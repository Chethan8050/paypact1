import type { Result } from "@/lib/paypact/errors";
import * as fns from "@/lib/paypact/api.functions";

export type { PublicUser, BankSummary, Milestone, Project, MeResponse, ProjectLog, Health } from "@/lib/paypact/dto";

export class ApiError extends Error {
  code: string;
  status: number;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function unwrap<T>(r: Result<T>): T {
  if (r.ok) return r.data;
  throw new ApiError(r.status, r.code, r.message);
}

function jsonBody(init: RequestInit): Record<string, unknown> {
  return typeof init.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : {};
}

function withId(fd: FormData, id: string) {
  fd.set("id", id);
  return fd;
}

/**
 * Keeps the original app's `api(path, init)` call sites working by routing each
 * former REST endpoint to its server function.
 */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const seg = path.replace(/^\/api\//, "").split("/");
  const [a, id, b, c] = seg;
  try {
    if (a === "health") return (await fns.healthFn()) as T;
    if (a === "auth" && id === "me") return unwrap(await fns.getMeFn()) as T;
    if (a === "me" && id === "bank") return { bank: unwrap(await fns.saveBankFn({ data: jsonBody(init) })) } as T;
    if (a === "projects" && !id) {
      if (method === "GET") return unwrap(await fns.listProjectsFn()) as T;
      return unwrap(await fns.createProjectFn({ data: jsonBody(init) })) as T;
    }
    if (a === "projects" && id) {
      if (!b) return unwrap(await fns.getProjectFn({ data: { id } })) as T;
      if (b === "log") return unwrap(await fns.getProjectLogFn({ data: { id } })) as T;
      if (b === "fund" && c === "simulate") return unwrap(await fns.simulateFundingFn({ data: { id } })) as T;
      if (b === "fund") return unwrap(await fns.fundProjectFn({ data: { id } })) as T;
      if (b === "terminate" && c === "propose")
        return unwrap(await fns.proposeTerminationFn({ data: { id, ...jsonBody(init) } as never })) as T;
      if (b === "terminate" && c === "confirm")
        return unwrap(await fns.confirmTerminationFn({ data: { id, ...jsonBody(init) } as never })) as T;
      if (b === "dispute" && c === "evidence" && init.body instanceof FormData)
        return unwrap(await fns.disputeEvidenceFn({ data: withId(init.body, id) })) as T;
    }
    if (a === "milestones" && id) {
      if (b === "approve") return unwrap(await fns.approveMilestoneFn({ data: { id } })) as T;
      if (b === "reject") return unwrap(await fns.rejectMilestoneFn({ data: { id } })) as T;
      if (b === "revision") return unwrap(await fns.revisionMilestoneFn({ data: { id, ...jsonBody(init) } as never })) as T;
      if (b === "submit" && init.body instanceof FormData)
        return unwrap(await fns.submitMilestoneFn({ data: withId(init.body, id) })) as T;
    }
    if (a === "waitlist") return unwrap(await fns.joinWaitlistFn({ data: jsonBody(init) as never })) as T;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    const msg = e instanceof Error ? e.message : "";
    if (msg.startsWith("Unauthorized")) throw new ApiError(401, "UNAUTHORIZED", "Please sign in again.");
    throw new ApiError(400, "REQUEST_FAILED", "That request didn't go through. Please try again.");
  }
  throw new ApiError(404, "NOT_FOUND", `Unknown endpoint ${path}`);
}

/** Opens an uploaded deliverable through a short-lived signed link. */
export async function openDeliverable(milestoneId: string) {
  const { url } = unwrap(await fns.deliverableUrlFn({ data: { id: milestoneId } }));
  window.open(url, "_blank", "noopener,noreferrer");
}

export async function openEvidence(projectId: string, eventId: string) {
  const { url } = unwrap(await fns.evidenceUrlFn({ data: { projectId, eventId } }));
  window.open(url, "_blank", "noopener,noreferrer");
}
