export const USER_ROLES = ["CLIENT", "FREELANCER"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const PROJECT_STATUSES = [
  "DRAFT",
  "PENDING_FUNDING",
  "FUNDED",
  "COMPLETED",
  "TERMINATED",
  "DISPUTED",
] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const MILESTONE_STATUSES = [
  "PENDING",
  "FUNDED",
  "SUBMITTED",
  "REVISION_REQUESTED",
  "APPROVED",
  "AUTO_APPROVED",
  "RELEASED",
  "DISPUTED",
] as const;
export type MilestoneStatus = (typeof MILESTONE_STATUSES)[number];

export const LEDGER_ENTRY_TYPES = [
  "FUND_RECEIVED",
  "MILESTONE_RELEASED",
  "PLATFORM_FEE",
  "PAYOUT_INITIATED",
  "PAYOUT_SUCCEEDED",
  "PAYOUT_FAILED",
  "REFUND_INITIATED",
  "REFUND_SUCCEEDED",
  "DISPUTE_OPENED",
] as const;
export type LedgerEntryType = (typeof LEDGER_ENTRY_TYPES)[number];

export const PLATFORM_FEE_BPS = 200; // 2%
export const MAX_REVISIONS = 2;
export const DEFAULT_AUTO_APPROVE_AFTER_SECONDS = 7 * 24 * 60 * 60;