import { PLATFORM_FEE_BPS } from "./types";

/** Platform fee = floor(amountPaise * 2 / 100). Never use floats. */
export function computePlatformFeePaise(amountPaise: bigint): bigint {
  if (amountPaise < 0n) {
    throw new Error("amountPaise must be non-negative");
  }
  return (amountPaise * BigInt(PLATFORM_FEE_BPS)) / 10000n;
}

export function computeFreelancerPayoutPaise(amountPaise: bigint): {
  feePaise: bigint;
  payoutPaise: bigint;
} {
  const feePaise = computePlatformFeePaise(amountPaise);
  return { feePaise, payoutPaise: amountPaise - feePaise };
}

/** Format paise as INR for display only. */
export function formatInrFromPaise(amountPaise: bigint | number | string): string {
  const n = typeof amountPaise === "bigint" ? amountPaise : BigInt(amountPaise);
  const negative = n < 0n;
  const abs = negative ? -n : n;
  const rupees = abs / 100n;
  const paise = abs % 100n;
  const formatted = `${rupees.toString()}.${paise.toString().padStart(2, "0")}`;
  return negative ? `-₹${formatted}` : `₹${formatted}`;
}

export function sumPaise(amounts: readonly bigint[]): bigint {
  return amounts.reduce((acc, a) => acc + a, 0n);
}