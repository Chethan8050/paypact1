import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowUpRight, Check, Clock, FileArrowUp, WarningCircle } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { StatusBadge } from "@/components/pp/badge";
import { Button } from "@/components/pp/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/pp/card";
import { Input } from "@/components/pp/input";
import { Label } from "@/components/pp/label";
import { Textarea } from "@/components/pp/textarea";
import { useAuth } from "@/hooks/use-auth";
import { ApiError, api, openDeliverable, type Project } from "@/lib/api";
import { formatInrFromPaise } from "@/lib/shared/money";
import { rupeesToPaise } from "@/lib/money";

type ProjectLog = {
  ledger: Array<{
    id: string;
    type: string;
    amountPaise: string;
    createdAt: string;
  }>;
  events: Array<{
    id: string;
    type: string;
    message: string;
    createdAt: string;
  }>;
};

type Health = { payments: "fake" | "razorpay"; payoutsEnabled: boolean };
type TerminationProposal = NonNullable<Project["terminationProposal"]>;

const dateTime = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
});

function messageFrom(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

export function ProjectDetailPage({ projectId }: { projectId: string }) {
  const { me } = useAuth();
  const [actionError, setActionError] = useState<string | null>(null);
  const [paymentUrl, setPaymentUrl] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const projectQuery = useQuery({
    queryKey: ["project", projectId],
    queryFn: () => api<{ project: Project }>(`/api/projects/${projectId}`),
    enabled: Boolean(projectId),
  });
  const healthQuery = useQuery({
    queryKey: ["api-health"],
    queryFn: () => api<Health>("/api/health"),
    staleTime: 60_000,
  });
  const logQuery = useQuery({
    queryKey: ["project-log", projectId],
    queryFn: () => api<ProjectLog>(`/api/projects/${projectId}/log`),
    enabled: Boolean(projectId),
  });

  async function runAction(key: string, action: () => Promise<unknown>, success: string): Promise<boolean> {
    setPendingAction(key);
    setActionError(null);
    try {
      await action();
      await Promise.all([
        projectQuery.refetch({ throwOnError: true }),
        logQuery.refetch({ throwOnError: true }),
      ]);
      toast.success(success);
      return true;
    } catch (cause) {
      setActionError(messageFrom(cause, "That action didn’t complete. Please try again."));
      return false;
    } finally {
      setPendingAction(null);
    }
  }

  async function fundProject() {
    if (!projectId) return;
    if (healthQuery.data?.payments === "fake") {
      await runAction(
        "fund",
        () => api(`/api/projects/${projectId}/fund/simulate`, { method: "POST" }),
        "Test funding recorded",
      );
      return;
    }

    await runAction(
      "fund",
      async () => {
        const result = await api<{ url: string }>(`/api/projects/${projectId}/fund`, {
          method: "POST",
        });
        setPaymentUrl(result.url);
        await projectQuery.refetch();
      },
      "Payment link created",
    );
  }

  async function milestoneAction(
    milestoneId: string,
    action: "approve" | "revision" | "reject",
    body?: unknown,
  ) {
    await runAction(
      `${action}-${milestoneId}`,
      () =>
        api(`/api/milestones/${milestoneId}/${action}`, {
          method: "POST",
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        }),
      action === "approve"
        ? "Milestone approved and released"
        : action === "revision"
          ? "Revision requested"
          : "Dispute opened",
    );
  }

  async function submitMilestone(event: FormEvent<HTMLFormElement>, milestoneId: string) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get("file");
    const hasFile = file instanceof File && file.size > 0;
    if (!hasFile) data.delete("file");
    if (!hasFile && !String(data.get("link") ?? "").trim()) {
      setActionError("Add a deliverable link or choose a file before submitting.");
      return;
    }
    const submitted = await runAction(
      `submit-${milestoneId}`,
      () => api(`/api/milestones/${milestoneId}/submit`, { method: "POST", body: data }),
      "Deliverable submitted",
    );
    if (submitted) form.reset();
  }

  async function proposeTermination(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!projectId) return;
    const form = new FormData(event.currentTarget);
    const amount = rupeesToPaise(String(form.get("freelancerAmount") ?? ""));
    if (!amount) {
      setActionError("Enter a valid INR amount with up to two decimal places.");
      return;
    }
    await runAction(
      "termination-proposal",
      () =>
        api(`/api/projects/${projectId}/terminate/propose`, {
          method: "POST",
          body: JSON.stringify({
            freelancerAmountPaise: amount,
            note: String(form.get("note") ?? "").trim() || undefined,
          }),
        }),
      "Termination proposal sent",
    );
  }

  async function confirmTermination(proposal: TerminationProposal) {
    if (!projectId || !proposal.freelancerAmountPaise) return;
    await runAction(
      "termination-confirm",
      () =>
        api(`/api/projects/${projectId}/terminate/confirm`, {
          method: "POST",
          body: JSON.stringify({
            freelancerAmountPaise: proposal.freelancerAmountPaise,
          }),
        }),
      "Project termination confirmed",
    );
  }

  async function addEvidence(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!projectId) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const submitted = await runAction(
      "dispute-evidence",
      () =>
        api(`/api/projects/${projectId}/dispute/evidence`, {
          method: "POST",
          body: data,
        }),
      "Evidence added to the project log",
    );
    if (submitted) form.reset();
  }

  if (projectQuery.isLoading) {
    return (
      <main className="mx-auto max-w-4xl py-10" aria-live="polite">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-accent">Project workspace</p>
        <div className="mt-5 h-12 w-2/3 animate-pulse bg-muted" />
        <div className="mt-8 h-40 animate-pulse border border-border bg-card" />
      </main>
    );
  }
  if (projectQuery.isError || !projectQuery.data?.project) {
    return (
      <section className="mx-auto max-w-xl border border-border bg-card p-8 py-12" role="alert">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-danger">Unavailable</p>
        <h1 className="mt-3 font-serif text-4xl">Project unavailable</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This project may not exist or may not be available to your account.
        </p>
        <Link className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm text-accent" to="/dashboard">
          <ArrowLeft aria-hidden /> Back to projects
        </Link>
      </section>
    );
  }

  const project = projectQuery.data.project;
  const user = me?.user;
  const isClient = user?.id === project.clientId;
  const isFreelancer = user?.id === project.freelancerId;
  const isParty = isClient || isFreelancer;
  const proposal = project.terminationProposal;
  const remainingPaise = project.milestones
    .filter((milestone) => milestone.status !== "RELEASED")
    .reduce((sum, milestone) => sum + BigInt(milestone.amountPaise), 0n);
  const proposerIsCurrentUser = proposal?.proposedBy === user?.id;

  if (!isParty) {
    return (
      <section className="mx-auto max-w-xl border border-border bg-card p-8 py-12" role="alert">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-danger">Unavailable</p>
        <h1 className="mt-3 font-serif text-4xl">Project unavailable</h1>
        <p className="mt-2 text-sm text-muted-foreground">This project is not available to your account.</p>
        <Link className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm text-accent" to="/dashboard">
          <ArrowLeft aria-hidden /> Back to projects
        </Link>
      </section>
    );
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-7">
      <Link
        className="inline-flex min-h-11 w-fit items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-accent"
        to="/dashboard"
      >
        <ArrowLeft aria-hidden />
        Back to projects
      </Link>

      <header className="relative flex flex-wrap items-start justify-between gap-4 overflow-hidden border border-border bg-card px-5 py-6 sm:px-7">
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-accent">
              {isClient ? "Client view" : "Freelancer view"}
            </p>
            <StatusBadge status={project.status} />
          </div>
          <h1 className="break-words font-serif text-4xl leading-[0.98] tracking-tight sm:text-5xl">{project.title}</h1>
          <p className="text-sm text-muted-foreground">
            {isClient ? `Working with ${project.freelancer?.name ?? "freelancer"}` : `Client: ${project.client?.name ?? "client"}`}
            {" · "}
            {formatInrFromPaise(project.totalAmountPaise)}
          </p>
        </div>
        <div className="min-w-40 border-l border-accent/40 pl-4 py-2 text-right">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Project total</p>
          <p className="mt-1 font-serif text-3xl italic text-accent">{formatInrFromPaise(project.totalAmountPaise)}</p>
        </div>
      </header>

      {project.description ? (
        <p className="max-w-3xl whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
          {project.description}
        </p>
      ) : null}

      {actionError ? (
        <div className="flex items-start gap-3 rounded-sm border border-danger/60 bg-danger/10 p-4" role="alert">
          <WarningCircle className="mt-0.5 shrink-0 text-danger" aria-hidden />
          <div>
            <p className="text-sm font-medium">Action not completed</p>
            <p className="mt-1 text-sm">{actionError}</p>
          </div>
          <button
            type="button"
            className="ml-auto min-h-11 px-2 text-sm underline"
            onClick={() => setActionError(null)}
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {isClient && (project.status === "DRAFT" || project.status === "PENDING_FUNDING") ? (
        <Card>
          <CardHeader>
            <CardTitle className="font-serif text-2xl">Fund the project</CardTitle>
            <CardDescription>
              Work begins after the project is funded. The full amount is allocated across the milestones below.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            {project.status === "DRAFT" || healthQuery.data?.payments === "fake" ? (
              <Button
                onClick={() => void fundProject()}
                disabled={Boolean(pendingAction) || healthQuery.isLoading || !healthQuery.data}
              >
                {pendingAction === "fund"
                  ? "Processing…"
                  : healthQuery.data?.payments === "fake"
                    ? "Simulate funding"
                    : "Create payment link"}
              </Button>
            ) : null}
            {project.paymentLinkUrl || paymentUrl ? (
              <a
                className="inline-flex min-h-11 items-center gap-2 text-sm text-accent underline underline-offset-4"
                href={paymentUrl ?? project.paymentLinkUrl ?? undefined}
                target="_blank"
                rel="noreferrer"
              >
                Open payment link <ArrowUpRight aria-hidden />
              </a>
            ) : null}
            {healthQuery.isError ? (
              <p className="w-full text-sm text-danger" role="alert">
                Payment mode couldn’t be confirmed. Refresh before funding this project.
              </p>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {project.status === "FUNDED" && isFreelancer && !me?.bank ? (
        <div className="rounded-sm border border-warning/60 bg-warning/10 p-4 text-sm">
          Add payout details before a client approves a milestone.{" "}
          <Link className="underline underline-offset-4" to="/bank">Set up bank details</Link>
        </div>
      ) : null}

      <section className="flex flex-col gap-3" aria-labelledby="milestones-heading">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-accent">Work plan</p>
            <h2 id="milestones-heading" className="mt-1 font-serif text-3xl">Milestones</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            {project.milestones.length} milestone{project.milestones.length === 1 ? "" : "s"}
          </p>
        </div>
        {project.milestones.map((milestone, index) => (
          <Card key={milestone.id}>
            <CardContent className="flex flex-col gap-4 p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid size-9 shrink-0 place-items-center border border-border font-mono text-xs text-accent">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0">
                    <h3 className="break-words font-medium">{milestone.title}</h3>
                    {milestone.description ? (
                      <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{milestone.description}</p>
                    ) : null}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="text-sm">{formatInrFromPaise(milestone.amountPaise)}</span>
                  <StatusBadge status={milestone.status} />
                </div>
              </div>

              {milestone.dueAt ? (
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Clock aria-hidden />
                  Target {dateTime.format(new Date(milestone.dueAt))}
                </p>
              ) : null}
              {milestone.deliverableUrl ? (
                milestone.deliverableUrl.startsWith("storage:") ? (
                  <button
                    type="button"
                    className="inline-flex min-h-11 w-fit items-center gap-2 text-sm text-accent underline underline-offset-4"
                    onClick={() => void openDeliverable(milestone.id).catch(() => toast.error("Couldn't open the file."))}
                  >
                    View submitted deliverable <ArrowUpRight aria-hidden />
                  </button>
                ) : (
                  <a
                    className="inline-flex min-h-11 w-fit items-center gap-2 text-sm text-accent underline underline-offset-4"
                    href={milestone.deliverableUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View submitted deliverable <ArrowUpRight aria-hidden />
                  </a>
                )
              ) : null}
              {milestone.submitNote ? (
                <p className="whitespace-pre-wrap rounded-sm border border-border bg-muted p-3 text-sm">{milestone.submitNote}</p>
              ) : null}
              {milestone.revisionNote ? (
                <p className="whitespace-pre-wrap rounded-sm border border-warning/50 bg-warning/10 p-3 text-sm">
                  Revision requested: {milestone.revisionNote}
                </p>
              ) : null}

              {isFreelancer &&
              project.status === "FUNDED" &&
              (milestone.status === "FUNDED" || milestone.status === "REVISION_REQUESTED") ? (
                <form
                  className="grid gap-3 rounded-sm border border-border bg-background/60 p-4 sm:grid-cols-2"
                  onSubmit={(event) => void submitMilestone(event, milestone.id)}
                >
                  <div className="flex flex-col gap-2 sm:col-span-2">
                    <Label htmlFor={`deliverable-${milestone.id}`}>Deliverable link</Label>
                    <Input
                      id={`deliverable-${milestone.id}`}
                      name="link"
                      type="url"
                      inputMode="url"
                      placeholder="https://"
                    />
                    <p className="text-xs text-muted-foreground">Or upload a file (up to 25 MB).</p>
                  </div>
                  <div className="flex flex-col gap-2 sm:col-span-2">
                    <Label htmlFor={`file-${milestone.id}`}>File <span className="text-muted-foreground">(optional)</span></Label>
                    <Input
                      id={`file-${milestone.id}`}
                      name="file"
                      type="file"
                      accept=".pdf,.zip,.png,.jpg,.jpeg,.docx,.txt"
                    />
                  </div>
                  <div className="flex flex-col gap-2 sm:col-span-2">
                    <Label htmlFor={`submit-note-${milestone.id}`}>Note <span className="text-muted-foreground">(optional)</span></Label>
                    <Textarea id={`submit-note-${milestone.id}`} name="note" maxLength={2000} rows={2} />
                  </div>
                  <Button type="submit" className="sm:col-span-2" disabled={Boolean(pendingAction)}>
                    <FileArrowUp aria-hidden />
                    {pendingAction === `submit-${milestone.id}` ? "Submitting…" : "Submit deliverable"}
                  </Button>
                </form>
              ) : null}

              {isClient && project.status === "FUNDED" && milestone.status === "SUBMITTED" ? (
                <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
                  <Button
                    onClick={() => void milestoneAction(milestone.id, "approve")}
                    disabled={Boolean(pendingAction)}
                  >
                    <Check aria-hidden />
                    {pendingAction === `approve-${milestone.id}` ? "Releasing…" : "Approve & release"}
                  </Button>
                  <form
                    className="flex flex-1 flex-wrap items-center gap-2"
                    onSubmit={(event) => {
                      event.preventDefault();
                      const note = String(new FormData(event.currentTarget).get("note") ?? "").trim();
                      if (!note) {
                        setActionError("Add a note explaining what needs to change.");
                        return;
                      }
                      void milestoneAction(milestone.id, "revision", { note });
                    }}
                  >
                    <Label className="sr-only" htmlFor={`revision-${milestone.id}`}>Revision note</Label>
                    <Input
                      id={`revision-${milestone.id}`}
                      name="note"
                      required
                      maxLength={2000}
                      placeholder="What should change?"
                      className="min-w-40 flex-1"
                    />
                    <Button type="submit" variant="secondary" disabled={Boolean(pendingAction)}>
                      Request revision
                    </Button>
                  </form>
                  <Button
                    variant="danger"
                    onClick={() => void milestoneAction(milestone.id, "reject")}
                    disabled={Boolean(pendingAction)}
                    aria-label={`Reject ${milestone.title} and open a dispute`}
                  >
                    Reject & open dispute
                  </Button>
                </div>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </section>

      {project.status === "FUNDED" && isParty ? (
        <Card>
          <CardHeader>
            <CardTitle className="font-serif text-2xl">Mutual termination</CardTitle>
            <CardDescription>
              If both parties agree to end the project, propose the amount to release to the freelancer. The other party must confirm the same amount.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {proposal ? (
              <div className="flex flex-col gap-3">
                <p className="text-sm">
                  Proposed freelancer amount:{" "}
                  <strong>{formatInrFromPaise(proposal.freelancerAmountPaise ?? "0")}</strong>
                </p>
                {proposal.note ? <p className="whitespace-pre-wrap text-sm text-muted-foreground">{proposal.note}</p> : null}
                {proposerIsCurrentUser ? (
                  <p className="text-sm text-muted-foreground">Waiting for the other party to confirm.</p>
                ) : (
                  <Button
                    className="w-fit"
                    onClick={() => void confirmTermination(proposal)}
                    disabled={Boolean(pendingAction)}
                  >
                    {pendingAction === "termination-confirm" ? "Confirming…" : "Confirm termination"}
                  </Button>
                )}
              </div>
            ) : (
              <form className="grid gap-3 sm:grid-cols-2" onSubmit={(event) => void proposeTermination(event)}>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="freelancer-termination-amount">Freelancer amount (INR)</Label>
                  <Input
                    id="freelancer-termination-amount"
                    name="freelancerAmount"
                    inputMode="decimal"
                    required
                    placeholder="0.00"
                  />
                  <p className="text-xs text-muted-foreground">
                    Remaining milestone allocation: {formatInrFromPaise(remainingPaise)}
                  </p>
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="termination-note">Note <span className="text-muted-foreground">(optional)</span></Label>
                  <Input id="termination-note" name="note" maxLength={2000} />
                </div>
                <Button type="submit" className="sm:col-span-2" disabled={Boolean(pendingAction)}>
                  Propose termination
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      ) : null}

      {project.status === "DISPUTED" ? (
        <Card>
          <CardHeader>
            <CardTitle className="font-serif text-2xl">Dispute evidence</CardTitle>
            <CardDescription>Add a note, link, or file to the shared project log. This does not process a refund.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="grid gap-3 sm:grid-cols-2" onSubmit={(event) => void addEvidence(event)}>
              <div className="flex flex-col gap-2 sm:col-span-2">
                <Label htmlFor="evidence-note">Note</Label>
                <Textarea id="evidence-note" name="note" maxLength={2000} rows={3} />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="evidence-link">Link <span className="text-muted-foreground">(optional)</span></Label>
                <Input id="evidence-link" name="link" type="url" inputMode="url" placeholder="https://" />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="evidence-file">File <span className="text-muted-foreground">(optional)</span></Label>
                <Input id="evidence-file" name="file" type="file" accept=".pdf,.zip,.png,.jpg,.jpeg,.docx,.txt" />
              </div>
              <Button type="submit" className="sm:col-span-2" disabled={Boolean(pendingAction)}>
                Add evidence
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="font-serif text-2xl">Project activity</CardTitle>
          <CardDescription>Key events and ledger entries for this project.</CardDescription>
        </CardHeader>
        <CardContent>
          {logQuery.isLoading ? (
            <p className="text-sm text-muted-foreground" aria-live="polite">Loading activity…</p>
          ) : logQuery.isError ? (
            <p className="text-sm text-danger" role="alert">Couldn’t load the project activity.</p>
          ) : (
            <ol className="flex flex-col divide-y divide-border">
              {[...(logQuery.data?.events ?? []).map((item) => ({
                id: `event-${item.id}`,
                label: item.message,
                detail: item.type.replaceAll("_", " "),
                createdAt: item.createdAt,
              })), ...(logQuery.data?.ledger ?? []).map((item) => ({
                id: `ledger-${item.id}`,
                label: item.type.replaceAll("_", " "),
                detail: formatInrFromPaise(item.amountPaise),
                createdAt: item.createdAt,
              }))]
                .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                .map((item) => (
                  <li key={item.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                    <div className="flex items-start gap-3">
                      <span className="mt-1 size-2 rounded-full bg-accent" aria-hidden />
                      <div>
                        <p className="text-sm">{item.label}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{item.detail}</p>
                      </div>
                    </div>
                    <time className="text-xs text-muted-foreground" dateTime={item.createdAt}>
                      {dateTime.format(new Date(item.createdAt))}
                    </time>
                  </li>
                ))}
              {logQuery.data?.events.length === 0 && logQuery.data.ledger.length === 0 ? (
                <li className="py-3 text-sm text-muted-foreground">No activity yet.</li>
              ) : null}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
