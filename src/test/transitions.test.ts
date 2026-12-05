import { describe, expect, it } from "vitest";
import {
  assertTransition,
  canTransition,
  TransitionError,
  type MilestoneAction,
} from "@/lib/shared/transitions";
import type { MilestoneStatus } from "@/lib/shared/types";

const ALLOWED: Array<[MilestoneStatus, MilestoneAction, MilestoneStatus]> = [
  ["PENDING", "FUND", "FUNDED"],
  ["FUNDED", "SUBMIT", "SUBMITTED"],
  ["SUBMITTED", "APPROVE", "APPROVED"],
  ["SUBMITTED", "REQUEST_REVISION", "REVISION_REQUESTED"],
  ["SUBMITTED", "REJECT", "DISPUTED"],
  ["SUBMITTED", "AUTO_APPROVE", "AUTO_APPROVED"],
  ["REVISION_REQUESTED", "RESUBMIT", "SUBMITTED"],
  ["REVISION_REQUESTED", "SUBMIT", "SUBMITTED"],
  ["APPROVED", "RELEASE", "RELEASED"],
  ["AUTO_APPROVED", "RELEASE", "RELEASED"],
];

describe("allowed transitions", () => {
  for (const [from, action, to] of ALLOWED) {
    it(`${from} + ${action} → ${to}`, () => {
      const ctx =
        action === "SUBMIT" || action === "RESUBMIT"
          ? { hasDeliverable: true }
          : action === "AUTO_APPROVE"
            ? {
                submittedAt: new Date(0),
                now: new Date(8 * 24 * 60 * 60 * 1000),
                autoApproveAfterSeconds: 7 * 24 * 60 * 60,
              }
            : action === "REQUEST_REVISION"
              ? { revisionCount: 0 }
              : {};
      const result = canTransition(from, action, ctx);
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.to).toBe(to);
    });
  }
});

describe("forbidden transitions", () => {
  const forbidden: Array<[MilestoneStatus, MilestoneAction]> = [
    ["PENDING", "SUBMIT"],
    ["PENDING", "APPROVE"],
    ["FUNDED", "APPROVE"],
    ["FUNDED", "RELEASE"],
    ["SUBMITTED", "FUND"],
    ["RELEASED", "APPROVE"],
    ["DISPUTED", "APPROVE"],
    ["APPROVED", "SUBMIT"],
    ["REVISION_REQUESTED", "APPROVE"],
  ];

  for (const [from, action] of forbidden) {
    it(`rejects ${from} + ${action}`, () => {
      const result = canTransition(from, action, { hasDeliverable: true });
      expect(result.ok).toBe(false);
    });
  }
});

describe("revision cap", () => {
  it("allows revision when count < 2", () => {
    expect(canTransition("SUBMITTED", "REQUEST_REVISION", { revisionCount: 0 }).ok).toBe(
      true,
    );
    expect(canTransition("SUBMITTED", "REQUEST_REVISION", { revisionCount: 1 }).ok).toBe(
      true,
    );
  });

  it("rejects when revisionCount >= 2 with REVISION_CAP_EXCEEDED", () => {
    const result = canTransition("SUBMITTED", "REQUEST_REVISION", {
      revisionCount: 2,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("REVISION_CAP_EXCEEDED");
    }
  });
});

describe("submit deliverable requirement", () => {
  it("requires file or link", () => {
    const result = canTransition("FUNDED", "SUBMIT", { hasDeliverable: false });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("MISSING_DELIVERABLE");
  });
});

describe("auto-approve window", () => {
  it("blocks before window", () => {
    const submittedAt = new Date("2026-01-01T00:00:00Z");
    const result = canTransition("SUBMITTED", "AUTO_APPROVE", {
      submittedAt,
      now: new Date("2026-01-01T00:00:10Z"),
      autoApproveAfterSeconds: 60,
    });
    expect(result.ok).toBe(false);
  });

  it("allows after window", () => {
    const submittedAt = new Date("2026-01-01T00:00:00Z");
    const result = canTransition("SUBMITTED", "AUTO_APPROVE", {
      submittedAt,
      now: new Date("2026-01-01T00:01:00Z"),
      autoApproveAfterSeconds: 60,
    });
    expect(result.ok).toBe(true);
  });
});

describe("assertTransition", () => {
  it("throws TransitionError on invalid", () => {
    expect(() => assertTransition("PENDING", "APPROVE")).toThrow(TransitionError);
  });
});