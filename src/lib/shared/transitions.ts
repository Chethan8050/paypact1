import { MAX_REVISIONS, type MilestoneStatus } from "./types";

export type TransitionErrorCode =
  | "INVALID_TRANSITION"
  | "REVISION_CAP_EXCEEDED"
  | "MISSING_DELIVERABLE";

export class TransitionError extends Error {
  readonly code: TransitionErrorCode;

  constructor(code: TransitionErrorCode, message: string) {
    super(message);
    this.name = "TransitionError";
    this.code = code;
  }
}

export type MilestoneAction =
  | "FUND"
  | "SUBMIT"
  | "APPROVE"
  | "REQUEST_REVISION"
  | "REJECT"
  | "AUTO_APPROVE"
  | "RELEASE"
  | "RESUBMIT";

const ALLOWED: Record<MilestoneStatus, Partial<Record<MilestoneAction, MilestoneStatus>>> = {
  PENDING: { FUND: "FUNDED" },
  FUNDED: { SUBMIT: "SUBMITTED" },
  SUBMITTED: {
    APPROVE: "APPROVED",
    REQUEST_REVISION: "REVISION_REQUESTED",
    REJECT: "DISPUTED",
    AUTO_APPROVE: "AUTO_APPROVED",
  },
  REVISION_REQUESTED: { RESUBMIT: "SUBMITTED", SUBMIT: "SUBMITTED" },
  APPROVED: { RELEASE: "RELEASED" },
  AUTO_APPROVED: { RELEASE: "RELEASED" },
  RELEASED: {},
  DISPUTED: {},
};

export type TransitionContext = {
  revisionCount?: number;
  hasDeliverable?: boolean;
  now?: Date;
  submittedAt?: Date | null;
  autoApproveAfterSeconds?: number;
};

export function canTransition(
  from: MilestoneStatus,
  action: MilestoneAction,
  ctx: TransitionContext = {},
): { ok: true; to: MilestoneStatus } | { ok: false; error: TransitionError } {
  const to = ALLOWED[from]?.[action];
  if (!to) {
    return {
      ok: false,
      error: new TransitionError(
        "INVALID_TRANSITION",
        `Cannot ${action} from milestone status ${from}`,
      ),
    };
  }

  if ((action === "SUBMIT" || action === "RESUBMIT") && ctx.hasDeliverable === false) {
    return {
      ok: false,
      error: new TransitionError(
        "MISSING_DELIVERABLE",
        "Submission requires an uploaded file or a link",
      ),
    };
  }

  if (action === "REQUEST_REVISION") {
    const count = ctx.revisionCount ?? 0;
    if (count >= MAX_REVISIONS) {
      return {
        ok: false,
        error: new TransitionError(
          "REVISION_CAP_EXCEEDED",
          `Revision cap of ${MAX_REVISIONS} reached`,
        ),
      };
    }
  }

  if (action === "AUTO_APPROVE") {
    const after = ctx.autoApproveAfterSeconds ?? 7 * 24 * 60 * 60;
    const submittedAt = ctx.submittedAt;
    const now = ctx.now ?? new Date();
    if (!submittedAt) {
      return {
        ok: false,
        error: new TransitionError(
          "INVALID_TRANSITION",
          "AUTO_APPROVE requires submittedAt",
        ),
      };
    }
    const due = submittedAt.getTime() + after * 1000;
    if (now.getTime() < due) {
      return {
        ok: false,
        error: new TransitionError(
          "INVALID_TRANSITION",
          "Auto-approve window has not elapsed",
        ),
      };
    }
  }

  return { ok: true, to };
}

export function assertTransition(
  from: MilestoneStatus,
  action: MilestoneAction,
  ctx: TransitionContext = {},
): MilestoneStatus {
  const result = canTransition(from, action, ctx);
  if (!result.ok) throw result.error;
  return result.to;
}

export function isTerminalMilestone(status: MilestoneStatus): boolean {
  return status === "RELEASED" || status === "DISPUTED";
}