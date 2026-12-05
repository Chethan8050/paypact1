import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { ZodError } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { revisionSchema, terminateConfirmSchema, terminateProposeSchema, waitlistSchema } from "@/lib/shared/schemas";
import { AppError, type Result } from "./errors";

async function run<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    if (e instanceof AppError) return { ok: false, status: e.status, code: e.code, message: e.message };
    if (e instanceof ZodError) {
      return { ok: false, status: 400, code: "VALIDATION_ERROR", message: e.issues[0]?.message ?? "Invalid input" };
    }
    console.error("server_error", e);
    return { ok: false, status: 500, code: "SERVER_ERROR", message: "Something went wrong. Please try again." };
  }
}

const svc = () => import("./service.server");
const origin = () => new URL(getRequest().url).origin;
const idInput = (d: unknown) => z.object({ id: z.string().uuid() }).parse(d);
const auth = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]);

export const getMeFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) =>
    run(async () => {
      const s = await svc();
      const email = String(context.claims.email ?? "");
      const user = await context.supabase.auth.getUser();
      const verified = Boolean(user.data.user?.email_confirmed_at);
      await s.claimLegacyAccount(context.userId, email, verified);
      return s.getMe(context.userId);
    }),
  );

export const setRoleFn = auth
  .inputValidator((d) => z.object({ role: z.enum(["CLIENT", "FREELANCER"]) }).parse(d))
  .handler(async ({ data, context }) => run(async () => (await svc()).setRoleOnce(context.userId, data.role)));

export const saveBankFn = auth
  .inputValidator((d) => z.record(z.string(), z.unknown()).parse(d))
  .handler(async ({ data, context }) => run(async () => (await svc()).upsertBankDetails(context.userId, data)));

export const healthFn = createServerFn({ method: "GET" }).handler(async () => {
  const { getConfig } = await import("./config.server");
  const c = getConfig();
  return {
    payments: c.useFakePayments ? ("fake" as const) : ("razorpay" as const),
    payoutsEnabled: c.payoutsEnabled,
    autoApproveAfterSeconds: c.autoApproveAfterSeconds,
  };
});

export const listProjectsFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => run(async () => ({ projects: await (await svc()).listProjectsForUser(context.userId) })));

export const getProjectFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(idInput)
  .handler(async ({ data, context }) => run(async () => ({ project: await (await svc()).getProjectForUser(data.id, context.userId) })));

export const getProjectLogFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(idInput)
  .handler(async ({ data, context }) => run(async () => (await svc()).getProjectLog(data.id, context.userId)));

export const createProjectFn = auth
  .inputValidator((d) => z.record(z.string(), z.unknown()).parse(d))
  .handler(async ({ data, context }) => run(async () => ({ project: await (await svc()).createProject(context.userId, data) })));

export const fundProjectFn = auth
  .inputValidator(idInput)
  .handler(async ({ data, context }) => run(async () => (await svc()).fundProject(data.id, context.userId, origin())));

export const simulateFundingFn = auth
  .inputValidator(idInput)
  .handler(async ({ data, context }) => run(async () => (await svc()).simulateFunding(data.id, context.userId, origin())));

export const approveMilestoneFn = auth
  .inputValidator(idInput)
  .handler(async ({ data, context }) => run(async () => (await svc()).approveMilestone(data.id, context.userId)));

export const revisionMilestoneFn = auth
  .inputValidator((d) => z.object({ id: z.string().uuid() }).merge(revisionSchema).parse(d))
  .handler(async ({ data, context }) => run(async () => (await svc()).requestRevision(data.id, context.userId, data.note)));

export const rejectMilestoneFn = auth
  .inputValidator(idInput)
  .handler(async ({ data, context }) => run(async () => (await svc()).rejectMilestone(data.id, context.userId)));

type UploadInput = { id: string; link?: string; note?: string; file?: File };

function withFile(d: unknown): UploadInput {
  if (!(d instanceof FormData)) throw new Error("Expected form data");
  const str = (k: string) => {
    const v = d.get(k);
    return typeof v === "string" && v.trim() ? v.trim() : undefined;
  };
  const link = str("link");
  const note = str("note");
  const base = z
    .object({ id: z.string().uuid(), link: z.string().url().max(2000).optional(), note: z.string().max(2000).optional() })
    .parse({ id: str("id"), ...(link ? { link } : {}), ...(note ? { note } : {}) });
  const out: UploadInput = { id: base.id };
  if (base.link) out.link = base.link;
  if (base.note) out.note = base.note;
  const f = d.get("file");
  if (f instanceof File && f.size > 0) out.file = f;
  return out;
}

export const submitMilestoneFn = auth
  .inputValidator(withFile)
  .handler(async ({ data, context }) =>
    run(async () => {
      const { badRequest } = await import("./errors");
      if (!data.file && !data.link) throw badRequest("Provide a file or link");
      await (await svc()).submitMilestone(data.id, context.userId, {
        ...(data.link ? { link: data.link } : {}),
        ...(data.note ? { note: data.note } : {}),
        ...(data.file ? { file: data.file } : {}),
      });
    }),
  );

export const disputeEvidenceFn = auth
  .inputValidator(withFile)
  .handler(async ({ data, context }) =>
    run(async () => {
      const s = await svc();
      await s.addDisputeEvidence(data.id, context.userId, {
        ...(data.link ? { link: data.link } : {}),
        ...(data.note ? { note: data.note } : {}),
        ...(data.file ? { file: data.file } : {}),
      });
      return s.getProjectLog(data.id, context.userId);
    }),
  );

export const deliverableUrlFn = auth
  .inputValidator(idInput)
  .handler(async ({ data, context }) => run(async () => ({ url: await (await svc()).deliverableUrl(data.id, context.userId) })));

export const evidenceUrlFn = auth
  .inputValidator((d) => z.object({ projectId: z.string().uuid(), eventId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) =>
    run(async () => ({ url: await (await svc()).evidenceUrl(data.projectId, data.eventId, context.userId) })),
  );

export const proposeTerminationFn = auth
  .inputValidator((d) => z.object({ id: z.string().uuid() }).merge(terminateProposeSchema).parse(d))
  .handler(async ({ data, context }) =>
    run(async () => (await svc()).proposeTermination(data.id, context.userId, BigInt(data.freelancerAmountPaise), data.note)),
  );

export const confirmTerminationFn = auth
  .inputValidator((d) => z.object({ id: z.string().uuid() }).merge(terminateConfirmSchema).parse(d))
  .handler(async ({ data, context }) =>
    run(async () => (await svc()).confirmTermination(data.id, context.userId, BigInt(data.freelancerAmountPaise))),
  );

export const joinWaitlistFn = createServerFn({ method: "POST" })
  .inputValidator((d) => waitlistSchema.parse(d))
  .handler(async ({ data }) =>
    run(async () =>
      (await svc()).joinWaitlist({ email: data.email, role: data.role, ...(data.name ? { name: data.name } : {}) }),
    ),
  );
