import { describe, expect, it } from "vitest";
import {
  createProjectSchema,
  googleAuthSchema,
  terminateProposeSchema,
} from "@/lib/shared/schemas";

const validProject = {
  title: "Website",
  freelancerEmail: "freelancer@example.test",
  totalAmountPaise: "10000",
  milestones: [{ title: "First draft", amountPaise: "10000" }],
};

describe("paise input bounds", () => {
  it("accepts string paise values without converting through floating point", () => {
    expect(createProjectSchema.parse(validProject).totalAmountPaise).toBe("10000");
  });

  describe("Google auth input", () => {
    it("allows sign-in without a role for an existing Google account", () => {
      expect(googleAuthSchema.parse({ credential: "signed-id-token" })).toEqual({
        credential: "signed-id-token",
      });
    });

    it("accepts a role for new accounts and rejects invalid roles", () => {
      expect(
        googleAuthSchema.parse({ credential: "signed-id-token", role: "FREELANCER" }).role,
      ).toBe("FREELANCER");
      expect(
        googleAuthSchema.safeParse({ credential: "signed-id-token", role: "ADMIN" }).success,
      ).toBe(false);
      expect(googleAuthSchema.safeParse({ credential: "" }).success).toBe(false);
    });
  });

  it("rejects amounts that cannot be represented safely by payment providers", () => {
    const unsafe = (BigInt(Number.MAX_SAFE_INTEGER) + 1n).toString();
    expect(
      createProjectSchema.safeParse({
        ...validProject,
        totalAmountPaise: unsafe,
        milestones: [{ title: "First draft", amountPaise: unsafe }],
      }).success,
    ).toBe(false);
    expect(
      terminateProposeSchema.safeParse({ freelancerAmountPaise: unsafe }).success,
    ).toBe(false);
  });

  it("requires milestone allocations to equal the full project total", () => {
    expect(
      createProjectSchema.safeParse({
        ...validProject,
        milestones: [{ title: "First draft", amountPaise: "9999" }],
      }).success,
    ).toBe(false);
  });
});
