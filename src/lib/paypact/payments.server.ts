import { getConfig } from "./config.server";

/** Razorpay over REST (the Node SDK does not run on Workers). Fake mode when keys are missing. */
async function rz<T>(path: string, body: unknown, headers: Record<string, string> = {}): Promise<T> {
  const c = getConfig();
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Basic ${btoa(`${c.razorpayKeyId}:${c.razorpayKeySecret}`)}`,
      ...headers,
    },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as T & { error?: { description?: string } };
  if (!res.ok) {
    console.error("razorpay_error", path, res.status, json.error?.description);
    throw new Error("Payment provider request failed");
  }
  return json;
}

export function paymentMode(): "fake" | "razorpay" {
  return getConfig().useFakePayments ? "fake" : "razorpay";
}

export async function createPaymentLink(input: {
  amountPaise: number;
  description: string;
  customer: { name: string; email: string };
  referenceId: string;
  callbackUrl: string;
  notes?: Record<string, string>;
}): Promise<{ id: string; shortUrl: string }> {
  if (getConfig().useFakePayments) {
    const id = `plink_fake_${crypto.randomUUID()}`;
    return { id, shortUrl: input.callbackUrl };
  }
  const link = await rz<{ id: string; short_url: string }>("/payment_links", {
    amount: input.amountPaise,
    currency: "INR",
    description: input.description,
    reference_id: input.referenceId.slice(0, 40),
    callback_url: input.callbackUrl,
    callback_method: "get",
    customer: input.customer,
    notes: input.notes,
  });
  return { id: String(link.id), shortUrl: String(link.short_url) };
}

export async function createPayout(input: {
  amountPaise: number;
  accountNumber: string;
  ifsc: string;
  accountHolderName: string;
  idempotencyKey: string;
  referenceId: string;
  notes?: Record<string, string>;
}): Promise<{ status: "processing" | "processed" | "failed"; providerRef: string }> {
  const c = getConfig();
  if (c.useFakePayments) return { status: "processed", providerRef: input.idempotencyKey };
  const p = await rz<{ id: string; status: string }>(
    "/payouts",
    {
      account_number: c.razorpayAccountNumber,
      amount: input.amountPaise,
      currency: "INR",
      mode: "NEFT",
      purpose: "payout",
      fund_account: {
        account_type: "bank_account",
        bank_account: { name: input.accountHolderName, ifsc: input.ifsc, account_number: input.accountNumber },
        contact: { name: input.accountHolderName, type: "vendor", reference_id: input.referenceId.slice(0, 40) },
      },
      queue_if_low_balance: true,
      notes: input.notes,
    },
    { "X-Payout-Idempotency": input.idempotencyKey },
  );
  const status = p.status === "processed" ? "processed" : p.status === "failed" ? "failed" : "processing";
  return { status, providerRef: p.id };
}

export async function createRefund(input: {
  paymentId: string;
  amountPaise: number;
  idempotencyKey: string;
}): Promise<{ providerRef: string }> {
  if (getConfig().useFakePayments) return { providerRef: input.idempotencyKey };
  const r = await rz<{ id: string }>(`/payments/${encodeURIComponent(input.paymentId)}/refund`, {
    amount: input.amountPaise,
    receipt: input.idempotencyKey.slice(0, 40),
  });
  return { providerRef: String(r.id) };
}
