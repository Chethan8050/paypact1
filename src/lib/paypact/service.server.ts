import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";
import { assertTransition, TransitionError, type MilestoneAction } from "@/lib/shared/transitions";
import { computeFreelancerPayoutPaise } from "@/lib/shared/money";
import { bankDetailsSchema, createProjectSchema } from "@/lib/shared/schemas";
import type { MilestoneStatus } from "@/lib/shared/types";
import { AppError, badRequest, conflict, forbidden, notFound, unauthorized } from "./errors";
import { getConfig } from "./config.server";
import { decryptSecret, encryptSecret } from "./crypto.server";
import { createPaymentLink, createPayout, createRefund, paymentMode } from "./payments.server";
import type { BankSummary, MeResponse, Project, ProjectLog, Role } from "./dto";

type Tables = Database["public"]["Tables"];
type ProjectRow = Tables["projects"]["Row"];
type MilestoneRow = Tables["milestones"]["Row"];
type EventType = Database["public"]["Enums"]["event_type"];
type LedgerType = Database["public"]["Enums"]["ledger_entry_type"];

export type Actor = { id: string; email: string; name: string; role: Role };

const db = () => supabaseAdmin;

type DbRes = { data: unknown; error: { message: string } | null };

function maybe<R extends DbRes>(res: R): NonNullable<R["data"]> | null {
  if (res.error) {
    console.error("db_error", res.error.message);
    throw new AppError(500, "DB_ERROR", "Something went wrong saving that. Please try again.");
  }
  return (res.data ?? null) as NonNullable<R["data"]> | null;
}

/** Unwraps a query result; for writes without .select() the value is unused. */
function must<R extends DbRes>(res: R): NonNullable<R["data"]> {
  return maybe(res) as NonNullable<R["data"]>;
}

function transitionOrConflict(from: MilestoneStatus, action: MilestoneAction, ctx: Parameters<typeof assertTransition>[2] = {}) {
  try {
    return assertTransition(from, action, ctx);
  } catch (e) {
    if (e instanceof TransitionError) throw conflict(e.message, e.code);
    throw e;
  }
}

async function addEvent(projectId: string, actorId: string | null, type: EventType, message: string, meta?: Record<string, unknown>) {
  must(await db().from("project_events").insert({ project_id: projectId, actor_id: actorId, type, message, meta: (meta ?? null) as never }));
}

async function addLedger(row: {
  project_id: string;
  milestone_id?: string | null;
  type: LedgerType;
  amount_paise: bigint;
  provider_ref?: string | null;
  idempotency_key?: string | null;
  meta?: Record<string, unknown>;
}) {
  must(
    await db().from("ledger_entries").insert({
      ...row,
      amount_paise: Number(row.amount_paise),
      meta: (row.meta ?? null) as never,
    }),
  );
}

/* ---------------- identity ---------------- */

export async function getActor(userId: string): Promise<Actor | { id: string; email: string; name: string; role: null }> {
  const profile = maybe(await db().from("profiles").select("id,email,name,role").eq("id", userId).maybeSingle());
  if (!profile) throw unauthorized();
  return profile as Actor | { id: string; email: string; name: string; role: null };
}

export async function requireActor(userId: string): Promise<Actor> {
  const a = await getActor(userId);
  if (!a.role) throw forbidden("Choose whether you're a client or a freelancer first", "ROLE_REQUIRED");
  return a as Actor;
}

async function bankSummary(userId: string): Promise<BankSummary> {
  const b = maybe(
    await db().from("bank_details").select("account_holder_name,account_number_last4,ifsc,bank_name").eq("user_id", userId).maybeSingle(),
  );
  return b
    ? { accountHolderName: b.account_holder_name, accountNumberLast4: b.account_number_last4, ifsc: b.ifsc, bankName: b.bank_name }
    : null;
}

/**
 * Links an imported account from the old app to this verified Cloud account (matched by verified email),
 * then re-points their projects and bank details. Safe to call on every sign-in.
 */
export async function claimLegacyAccount(userId: string, email: string, emailVerified: boolean) {
  if (!emailVerified) return;
  const legacy = maybe(
    await db().from("legacy_users").select("*").ilike("email", email).is("auth_user_id", null).maybeSingle(),
  );
  if (!legacy) return;
  const claimed = must(
    await db()
      .from("legacy_users")
      .update({ auth_user_id: userId, claimed_at: new Date().toISOString() })
      .eq("legacy_id", legacy.legacy_id)
      .is("auth_user_id", null)
      .select("legacy_id"),
  );
  if (!claimed.length) return;
  must(await db().from("profiles").update({ role: legacy.role, name: legacy.name }).eq("id", userId));
  must(await db().from("projects").update({ client_id: userId }).eq("client_id", legacy.legacy_id));
  must(await db().from("projects").update({ freelancer_id: userId }).eq("freelancer_id", legacy.legacy_id));
  must(await db().from("project_events").update({ actor_id: userId }).eq("actor_id", legacy.legacy_id));
  must(await db().from("bank_details").update({ user_id: userId }).eq("user_id", legacy.legacy_id));
}

export async function getMe(userId: string): Promise<MeResponse> {
  const a = await getActor(userId);
  return { user: a, bank: a.role === "FREELANCER" ? await bankSummary(userId) : null };
}

export async function setRoleOnce(userId: string, role: Role) {
  const updated = must(await db().from("profiles").update({ role }).eq("id", userId).is("role", null).select("id"));
  if (!updated.length) throw conflict("Your account type is already set");
}

export async function upsertBankDetails(userId: string, raw: unknown) {
  const user = await requireActor(userId);
  if (user.role !== "FREELANCER") throw forbidden("Only freelancers can set bank details");
  const data = bankDetailsSchema.parse(raw);
  const row = {
    user_id: userId,
    account_holder_name: data.accountHolderName,
    account_number_enc: await encryptSecret(data.accountNumber),
    account_number_last4: data.accountNumber.slice(-4),
    ifsc: data.ifsc.toUpperCase(),
    bank_name: data.bankName,
    updated_at: new Date().toISOString(),
  };
  must(await db().from("bank_details").upsert(row, { onConflict: "user_id" }));
  return bankSummary(userId);
}

/* ---------------- projects ---------------- */

function toProject(
  p: ProjectRow,
  ms: MilestoneRow[],
  people?: Map<string, { id: string; name: string; email: string }>,
): Project {
  const client = people?.get(p.client_id);
  const freelancer = people?.get(p.freelancer_id);
  return {
    id: p.id,
    title: p.title,
    description: p.description,
    status: p.status,
    totalAmountPaise: String(p.total_amount_paise),
    clientId: p.client_id,
    freelancerId: p.freelancer_id,
    paymentLinkUrl: p.payment_link_url,
    terminationProposal: (p.termination_proposal as Project["terminationProposal"]) ?? null,
    milestones: ms
      .filter((m) => m.project_id === p.id)
      .sort((a, b) => a.order_index - b.order_index)
      .map((m) => ({
        id: m.id,
        title: m.title,
        description: m.description,
        amountPaise: String(m.amount_paise),
        status: m.status,
        orderIndex: m.order_index,
        revisionCount: m.revision_count,
        dueAt: m.due_at,
        deliverableUrl: m.deliverable_key ? `storage:${m.id}` : m.deliverable_url,
        submitNote: m.submit_note,
        revisionNote: m.revision_note,
        submittedAt: m.submitted_at,
      })),
    ...(client ? { client } : {}),
    ...(freelancer ? { freelancer } : {}),
  };
}

async function people(ids: string[]) {
  const uniq = [...new Set(ids)];
  const rows = uniq.length ? must(await db().from("profiles").select("id,name,email").in("id", uniq)) : [];
  return new Map(rows.map((r) => [r.id, r]));
}

/** Non-parties get 404 to avoid ID probing. */
async function loadProjectForUser(projectId: string, userId: string) {
  const p = maybe(await db().from("projects").select("*").eq("id", projectId).maybeSingle());
  if (!p || (p.client_id !== userId && p.freelancer_id !== userId)) throw notFound();
  return p;
}

export async function getProjectForUser(projectId: string, userId: string): Promise<Project> {
  await autoApproveDue({ projectId });
  const p = await loadProjectForUser(projectId, userId);
  const ms = must(await db().from("milestones").select("*").eq("project_id", projectId));
  return toProject(p, ms, await people([p.client_id, p.freelancer_id]));
}

export async function listProjectsForUser(userId: string): Promise<Project[]> {
  const user = await requireActor(userId);
  const col = user.role === "CLIENT" ? "client_id" : "freelancer_id";
  const ps = must(await db().from("projects").select("*").eq(col, userId).order("created_at", { ascending: false }));
  if (!ps.length) return [];
  const ms = must(await db().from("milestones").select("*").in("project_id", ps.map((p) => p.id)));
  const ppl = await people(ps.flatMap((p) => [p.client_id, p.freelancer_id]));
  return ps.map((p) => toProject(p, ms, ppl));
}

export async function createProject(userId: string, raw: unknown): Promise<Project> {
  const user = await requireActor(userId);
  if (user.role !== "CLIENT") throw forbidden("Only clients can create projects");
  const data = createProjectSchema.parse(raw);
  const freelancer = maybe(
    await db().from("profiles").select("id,role").ilike("email", data.freelancerEmail.trim()).maybeSingle(),
  );
  if (!freelancer || freelancer.role !== "FREELANCER") throw badRequest("Freelancer not found", "FREELANCER_NOT_FOUND");

  const p = must(
    await db()
      .from("projects")
      .insert({
        title: data.title,
        description: data.description ?? null,
        status: "DRAFT",
        total_amount_paise: Number(data.totalAmountPaise),
        client_id: userId,
        freelancer_id: freelancer.id,
      })
      .select("*")
      .single(),
  );
  must(
    await db().from("milestones").insert(
      data.milestones.map((m, i) => ({
        project_id: p.id,
        title: m.title,
        description: m.description ?? null,
        amount_paise: Number(m.amountPaise),
        order_index: i,
        due_at: m.dueAt ?? null,
        status: "PENDING" as const,
      })),
    ),
  );
  await addEvent(p.id, userId, "PROJECT_CREATED", `Project "${data.title}" created`);
  return getProjectForUser(p.id, userId);
}

export async function fundProject(projectId: string, userId: string, appOrigin: string) {
  const user = await requireActor(userId);
  if (user.role !== "CLIENT") throw forbidden();
  const p = await loadProjectForUser(projectId, userId);
  if (p.client_id !== userId) throw notFound();
  if (p.status !== "DRAFT" && p.status !== "PENDING_FUNDING") throw conflict("Project cannot be funded in current status");
  const link = await createPaymentLink({
    amountPaise: Number(p.total_amount_paise),
    description: `Fund project: ${p.title}`,
    customer: { name: user.name, email: user.email },
    referenceId: p.id,
    callbackUrl: `${appOrigin}/projects/${p.id}`,
    notes: { projectId: p.id },
  });
  const upd = must(
    await db()
      .from("projects")
      .update({ status: "PENDING_FUNDING", payment_link_id: link.id, payment_link_url: link.shortUrl })
      .eq("id", projectId)
      .in("status", ["DRAFT", "PENDING_FUNDING"])
      .select("id"),
  );
  if (!upd.length) throw conflict("Funding conflict");
  await addEvent(projectId, userId, "FUNDING_LINK_CREATED", "Payment link created for project funding", { paymentLinkId: link.id });
  return { paymentLinkId: link.id, url: link.shortUrl };
}

export async function simulateFunding(projectId: string, userId: string, appOrigin: string) {
  if (paymentMode() !== "fake") throw forbidden("Demo funding is available only in test payment mode");
  await fundProject(projectId, userId, appOrigin);
  await markProjectFunded(projectId, `pay_fake_${crypto.randomUUID()}`);
}

export async function markProjectFunded(projectId: string, providerPaymentId: string) {
  const p = maybe(await db().from("projects").select("*").eq("id", projectId).maybeSingle());
  if (!p) return { ok: false as const, reason: "missing" };
  if (p.status === "FUNDED") return { ok: true as const, duplicate: true };
  const upd = must(
    await db()
      .from("projects")
      .update({ status: "FUNDED", provider_payment_id: providerPaymentId })
      .eq("id", projectId)
      .in("status", ["DRAFT", "PENDING_FUNDING"])
      .select("id"),
  );
  if (!upd.length) return { ok: false as const, reason: "conflict" };
  must(await db().from("milestones").update({ status: "FUNDED" }).eq("project_id", projectId).eq("status", "PENDING"));
  await addLedger({ project_id: projectId, type: "FUND_RECEIVED", amount_paise: BigInt(p.total_amount_paise), provider_ref: providerPaymentId });
  await addEvent(projectId, null, "PROJECT_FUNDED", "Project funded before work starts", { providerPaymentId });
  return { ok: true as const, duplicate: false };
}

async function loadMilestone(milestoneId: string) {
  const m = maybe(await db().from("milestones").select("*").eq("id", milestoneId).maybeSingle());
  if (!m) throw notFound();
  const p = must(await db().from("projects").select("*").eq("id", m.project_id).single());
  return { m, p };
}

export async function storeUpload(prefix: string, file: File) {
  if (file.size > 20 * 1024 * 1024) throw badRequest("Files must be 20 MB or smaller");
  const safe = file.name.replace(/[^\w.-]+/g, "_").slice(-80) || "file";
  const key = `${prefix}/${crypto.randomUUID()}-${safe}`;
  const { error } = await db().storage.from("deliverables").upload(key, file, {
    contentType: file.type || "application/octet-stream",
  });
  if (error) {
    console.error("upload_failed", error.message);
    throw new AppError(500, "UPLOAD_FAILED", "The file couldn't be uploaded. Please try again.");
  }
  return key;
}

export async function submitMilestone(milestoneId: string, userId: string, input: { link?: string; note?: string; file?: File }) {
  const { m, p } = await loadMilestone(milestoneId);
  if (p.freelancer_id !== userId) throw notFound();
  if (p.status !== "FUNDED") throw conflict("Project is not accepting submissions");
  const from = m.status as MilestoneStatus;
  const action = from === "REVISION_REQUESTED" ? "RESUBMIT" : "SUBMIT";
  transitionOrConflict(from, action, { hasDeliverable: Boolean(input.link || input.file) });
  let key: string | null = null;
  if (input.file) key = await storeUpload(p.id, input.file);
  const upd = must(
    await db()
      .from("milestones")
      .update({
        status: "SUBMITTED",
        deliverable_url: key ? null : (input.link ?? null),
        deliverable_key: key,
        submit_note: input.note ?? null,
        submitted_at: new Date().toISOString(),
      })
      .eq("id", milestoneId)
      .eq("status", from)
      .select("id"),
  );
  if (!upd.length) throw conflict("Submit conflict");
  await addEvent(p.id, userId, "MILESTONE_SUBMITTED", `Deliverable submitted for "${m.title}"`);
}

export async function deliverableUrl(milestoneId: string, userId: string) {
  const { m, p } = await loadMilestone(milestoneId);
  if (p.client_id !== userId && p.freelancer_id !== userId) throw notFound();
  if (!m.deliverable_key) throw notFound();
  const { data, error } = await db().storage.from("deliverables").createSignedUrl(m.deliverable_key, 300);
  if (error || !data) throw notFound();
  return data.signedUrl;
}

export async function evidenceUrl(projectId: string, eventId: string, userId: string) {
  await loadProjectForUser(projectId, userId);
  const ev = maybe(await db().from("project_events").select("meta").eq("id", eventId).eq("project_id", projectId).maybeSingle());
  const key = (ev?.meta as { storageKey?: string } | null)?.storageKey;
  if (!key) throw notFound();
  const { data, error } = await db().storage.from("deliverables").createSignedUrl(key, 300);
  if (error || !data) throw notFound();
  return data.signedUrl;
}

export async function requestRevision(milestoneId: string, userId: string, note: string) {
  const { m, p } = await loadMilestone(milestoneId);
  if (p.client_id !== userId) throw notFound();
  transitionOrConflict(m.status as MilestoneStatus, "REQUEST_REVISION", { revisionCount: m.revision_count });
  const upd = must(
    await db()
      .from("milestones")
      .update({ status: "REVISION_REQUESTED", revision_count: m.revision_count + 1, revision_note: note })
      .eq("id", milestoneId)
      .eq("status", "SUBMITTED")
      .eq("revision_count", m.revision_count)
      .select("id"),
  );
  if (!upd.length) throw conflict("Revision conflict");
  await addEvent(p.id, userId, "MILESTONE_REVISION_REQUESTED", `Revision requested for "${m.title}"`, { note });
}

export async function rejectMilestone(milestoneId: string, userId: string) {
  const { m, p } = await loadMilestone(milestoneId);
  if (p.client_id !== userId) throw notFound();
  transitionOrConflict(m.status as MilestoneStatus, "REJECT");
  const upd = must(
    await db().from("milestones").update({ status: "DISPUTED" }).eq("id", milestoneId).eq("status", "SUBMITTED").select("id"),
  );
  if (!upd.length) throw conflict("Reject conflict");
  must(await db().from("projects").update({ status: "DISPUTED" }).eq("id", p.id).eq("status", "FUNDED"));
  await addLedger({ project_id: p.id, milestone_id: milestoneId, type: "DISPUTE_OPENED", amount_paise: BigInt(m.amount_paise) });
  await addEvent(p.id, userId, "DISPUTE_OPENED", `Milestone "${m.title}" rejected — dispute opened`);
}

export async function approveMilestone(milestoneId: string, userId: string) {
  const user = await requireActor(userId);
  const { p } = await loadMilestone(milestoneId);
  if (p.client_id !== userId || user.role !== "CLIENT") throw notFound();
  return releaseMilestone(milestoneId, { actorId: userId, auto: false });
}

/** Shared release path for manual approval and auto-approval. Conditional updates + idempotent payout. */
export async function releaseMilestone(milestoneId: string, opts: { actorId: string | null; auto: boolean }) {
  const cfg = getConfig();
  const now = new Date();
  const { m, p } = await loadMilestone(milestoneId);
  if (p.status === "TERMINATED" || p.status === "DISPUTED") throw conflict("Project accepts no further milestone actions");

  let status = m.status as MilestoneStatus;
  if (status === "SUBMITTED") {
    const next = transitionOrConflict(status, opts.auto ? "AUTO_APPROVE" : "APPROVE", {
      submittedAt: m.submitted_at ? new Date(m.submitted_at) : null,
      autoApproveAfterSeconds: cfg.autoApproveAfterSeconds,
      now,
    });
    const upd = must(
      await db().from("milestones").update({ status: next, approved_at: now.toISOString() }).eq("id", milestoneId).eq("status", "SUBMITTED").select("id"),
    );
    if (!upd.length) throw conflict("Milestone status conflict");
    await addEvent(
      p.id,
      opts.actorId,
      opts.auto ? "MILESTONE_AUTO_APPROVED" : "MILESTONE_APPROVED",
      opts.auto ? `Milestone "${m.title}" auto-approved` : `Milestone "${m.title}" approved`,
    );
    status = next;
  }
  if (status === "RELEASED") return { alreadyReleased: true };
  if (status !== "APPROVED" && status !== "AUTO_APPROVED") throw conflict(`Cannot release from status ${status}`);

  const payoutKey = `payout:${milestoneId}:v1`;
  await db().from("idempotency_keys").upsert({ key: payoutKey, project_id: p.id }, { onConflict: "key", ignoreDuplicates: true });
  const done = must(
    await db().from("ledger_entries").select("id").eq("milestone_id", milestoneId).eq("type", "PAYOUT_SUCCEEDED").limit(1),
  );
  if (done.length) return { alreadyReleased: true };

  const amount = BigInt(m.amount_paise);
  const { feePaise, payoutPaise } = computeFreelancerPayoutPaise(amount);
  await addLedger({ project_id: p.id, milestone_id: milestoneId, type: "PAYOUT_INITIATED", amount_paise: payoutPaise, idempotency_key: payoutKey });

  const bank = maybe(await db().from("bank_details").select("*").eq("user_id", p.freelancer_id).maybeSingle());
  if (!bank) {
    await addLedger({
      project_id: p.id, milestone_id: milestoneId, type: "PAYOUT_FAILED", amount_paise: payoutPaise,
      idempotency_key: payoutKey, meta: { reason: "missing_bank_details" },
    });
    throw conflict("Freelancer bank details required before payout", "BANK_REQUIRED");
  }

  let payoutRef: string;
  if (cfg.payoutsEnabled) {
    const payout = await createPayout({
      amountPaise: Number(payoutPaise),
      accountNumber: await decryptSecret(bank.account_number_enc),
      ifsc: bank.ifsc,
      accountHolderName: bank.account_holder_name,
      idempotencyKey: payoutKey,
      referenceId: milestoneId,
      notes: { milestoneId, projectId: p.id },
    });
    payoutRef = payout.providerRef;
    if (payout.status === "failed") {
      await addLedger({ project_id: p.id, milestone_id: milestoneId, type: "PAYOUT_FAILED", amount_paise: payoutPaise, provider_ref: payoutRef, idempotency_key: payoutKey });
      throw conflict("Payout failed");
    }
  } else {
    payoutRef = `simulated:${payoutKey}`;
  }

  const rel = must(
    await db()
      .from("milestones")
      .update({ status: "RELEASED", released_at: now.toISOString() })
      .eq("id", milestoneId)
      .in("status", ["APPROVED", "AUTO_APPROVED"])
      .select("id"),
  );
  if (!rel.length) return { alreadyReleased: true };

  await addLedger({ project_id: p.id, milestone_id: milestoneId, type: "MILESTONE_RELEASED", amount_paise: amount, provider_ref: payoutRef, idempotency_key: payoutKey });
  await addLedger({ project_id: p.id, milestone_id: milestoneId, type: "PLATFORM_FEE", amount_paise: feePaise, idempotency_key: `${payoutKey}:fee` });
  await addLedger({ project_id: p.id, milestone_id: milestoneId, type: "PAYOUT_SUCCEEDED", amount_paise: payoutPaise, provider_ref: payoutRef, idempotency_key: payoutKey });
  await addEvent(p.id, opts.actorId, "MILESTONE_RELEASED", `Milestone "${m.title}" released to freelancer`, {
    feePaise: feePaise.toString(), payoutPaise: payoutPaise.toString(),
  });

  const { count } = await db()
    .from("milestones")
    .select("id", { count: "exact", head: true })
    .eq("project_id", p.id)
    .not("status", "in", "(RELEASED,DISPUTED)");
  if (count === 0) must(await db().from("projects").update({ status: "COMPLETED" }).eq("id", p.id).eq("status", "FUNDED"));
  return { alreadyReleased: false, feePaise: feePaise.toString(), payoutPaise: payoutPaise.toString() };
}

/** Auto-approve submitted milestones whose review window has elapsed. */
export async function autoApproveDue(opts: { projectId?: string; batchSize?: number } = {}) {
  const cutoff = new Date(Date.now() - getConfig().autoApproveAfterSeconds * 1000).toISOString();
  let q = db().from("milestones").select("id").eq("status", "SUBMITTED").lte("submitted_at", cutoff).order("submitted_at").limit(opts.batchSize ?? 20);
  if (opts.projectId) q = q.eq("project_id", opts.projectId);
  const ids = must(await q);
  const results: Array<{ id: string; ok: boolean }> = [];
  for (const { id } of ids) {
    try {
      await releaseMilestone(id, { actorId: null, auto: true });
      results.push({ id, ok: true });
    } catch (err) {
      console.error("auto_approve_failed", id, err instanceof Error ? err.message : String(err));
      results.push({ id, ok: false });
    }
  }
  return results;
}

function remainingPaise(ms: MilestoneRow[]) {
  return ms.filter((m) => m.status !== "RELEASED").reduce((a, m) => a + BigInt(m.amount_paise), 0n);
}

export async function proposeTermination(projectId: string, userId: string, freelancerAmountPaise: bigint, note?: string) {
  const p = await loadProjectForUser(projectId, userId);
  if (p.status !== "FUNDED") throw conflict("Only funded projects can be terminated");
  const ms = must(await db().from("milestones").select("*").eq("project_id", projectId));
  if (freelancerAmountPaise > remainingPaise(ms)) throw badRequest("Freelancer amount exceeds remaining funded amount");
  must(
    await db()
      .from("projects")
      .update({ termination_proposal: { proposedBy: userId, freelancerAmountPaise: freelancerAmountPaise.toString(), note: note ?? null } })
      .eq("id", projectId),
  );
  await addEvent(projectId, userId, "TERMINATION_PROPOSED", "Mutual termination proposed", { freelancerAmountPaise: freelancerAmountPaise.toString() });
}

export async function confirmTermination(projectId: string, userId: string, freelancerAmountPaise: bigint) {
  const p = await loadProjectForUser(projectId, userId);
  const proposal = p.termination_proposal as { proposedBy?: string; freelancerAmountPaise?: string } | null;
  if (!proposal?.proposedBy || proposal.freelancerAmountPaise == null) throw conflict("No termination proposal");
  if (proposal.proposedBy === userId) throw conflict("Other party must confirm");
  if (proposal.freelancerAmountPaise !== freelancerAmountPaise.toString()) throw conflict("Confirmation amount does not match proposal");

  const ms = must(await db().from("milestones").select("*").eq("project_id", projectId));
  const refundPaise = remainingPaise(ms) - freelancerAmountPaise;
  const refundKey = `refund:terminate:${projectId}:v1`;

  const upd = must(await db().from("projects").update({ status: "TERMINATED" }).eq("id", projectId).eq("status", "FUNDED").select("id"));
  if (!upd.length) throw conflict("Termination conflict");
  await db().from("idempotency_keys").upsert({ key: refundKey, project_id: projectId }, { onConflict: "key", ignoreDuplicates: true });

  if (freelancerAmountPaise > 0n) {
    await addLedger({
      project_id: projectId, type: "MILESTONE_RELEASED", amount_paise: freelancerAmountPaise,
      idempotency_key: `terminate:freelancer:${projectId}:v1`, meta: { reason: "mutual_termination" },
    });
  }
  if (refundPaise > 0n && p.provider_payment_id) {
    await addLedger({ project_id: projectId, type: "REFUND_INITIATED", amount_paise: refundPaise, idempotency_key: refundKey });
    const refund = await createRefund({ paymentId: p.provider_payment_id, amountPaise: Number(refundPaise), idempotencyKey: refundKey });
    await addLedger({ project_id: projectId, type: "REFUND_SUCCEEDED", amount_paise: refundPaise, provider_ref: refund.providerRef, idempotency_key: refundKey });
  }
  await addEvent(projectId, userId, "TERMINATION_CONFIRMED", "Mutual termination confirmed — remaining funds settled", {
    freelancerAmountPaise: freelancerAmountPaise.toString(), refundPaise: refundPaise.toString(),
  });
}

export async function addDisputeEvidence(projectId: string, userId: string, input: { note?: string; link?: string; file?: File }) {
  const p = await loadProjectForUser(projectId, userId);
  if (p.status !== "DISPUTED") throw conflict("Evidence can be added only while a project is disputed");
  let url = input.link ?? null;
  let storageKey: string | null = null;
  if (input.file) {
    storageKey = await storeUpload(`${projectId}/evidence`, input.file);
    url = null;
  }
  if (!url && !storageKey && !input.note) throw badRequest("Add a note, file, or link");
  await addEvent(projectId, userId, "DISPUTE_OPENED", input.note?.trim() || "Evidence added to the dispute", {
    kind: "evidence", url, storageKey,
  });
}

export async function getProjectLog(projectId: string, userId: string): Promise<ProjectLog> {
  await loadProjectForUser(projectId, userId);
  const [ledger, events] = await Promise.all([
    db().from("ledger_entries").select("id,type,amount_paise,created_at").eq("project_id", projectId).order("created_at"),
    db().from("project_events").select("id,type,message,created_at").eq("project_id", projectId).order("created_at"),
  ]);
  return {
    ledger: must(ledger).map((e) => ({ id: e.id, type: e.type, amountPaise: String(e.amount_paise), createdAt: e.created_at })),
    events: must(events).map((e) => ({ id: e.id, type: e.type, message: e.message, createdAt: e.created_at })),
  };
}

export async function joinWaitlist(input: { email: string; role: Role; name?: string }) {
  const { error } = await db()
    .from("waitlist_entries")
    .upsert({ email: input.email.toLowerCase(), role: input.role, name: input.name ?? null }, { onConflict: "email,role", ignoreDuplicates: true });
  if (error) {
    console.error("waitlist_failed", error.message);
    throw new AppError(500, "WAITLIST_FAILED", "Couldn't join the waitlist. Please try again.");
  }
}

/* ---------------- webhook ---------------- */

export async function recordProcessedEvent(provider: string, eventId: string): Promise<boolean> {
  const { error } = await db().from("processed_events").insert({ provider, event_id: eventId });
  if (!error) return true;
  if (error.code === "23505") return false;
  throw new Error(error.message);
}
