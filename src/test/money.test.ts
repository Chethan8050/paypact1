import { describe, expect, it } from "vitest";
import {
  computeFreelancerPayoutPaise,
  computePlatformFeePaise,
  formatInrFromPaise,
  sumPaise,
} from "@/lib/shared/money";

describe("computePlatformFeePaise", () => {
  it("takes 2% floor for round amounts", () => {
    expect(computePlatformFeePaise(10000n)).toBe(200n); // ₹100 → ₹2
    expect(computePlatformFeePaise(100n)).toBe(2n);
  });

  it("floors at 1 paisa", () => {
    expect(computePlatformFeePaise(1n)).toBe(0n);
  });

  it("handles large boundary 99,999,999 paise", () => {
    // floor(99999999 * 2 / 100) = floor(1999999.98) = 1999999
    expect(computePlatformFeePaise(99999999n)).toBe(1999999n);
  });

  it("rejects negative", () => {
    expect(() => computePlatformFeePaise(-1n)).toThrow();
  });
});

describe("computeFreelancerPayoutPaise", () => {
  it("splits fee and payout", () => {
    const { feePaise, payoutPaise } = computeFreelancerPayoutPaise(10000n);
    expect(feePaise).toBe(200n);
    expect(payoutPaise).toBe(9800n);
  });

  it("keeps full amount when fee floors to 0", () => {
    const { feePaise, payoutPaise } = computeFreelancerPayoutPaise(1n);
    expect(feePaise).toBe(0n);
    expect(payoutPaise).toBe(1n);
  });
});

describe("formatInrFromPaise", () => {
  it("formats display only", () => {
    expect(formatInrFromPaise(10050n)).toBe("₹100.50");
    expect(formatInrFromPaise(1n)).toBe("₹0.01");
  });
});

describe("sumPaise", () => {
  it("sums integers", () => {
    expect(sumPaise([100n, 200n, 300n])).toBe(600n);
  });
});