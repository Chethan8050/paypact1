import { DEFAULT_AUTO_APPROVE_AFTER_SECONDS } from "@/lib/shared/types";

/** Read env at call time: process.env is undefined at module scope on Workers. */
export function getConfig() {
  const env = process.env;
  const keyId = env["RAZORPAY_KEY_ID"] ?? "";
  const keySecret = env["RAZORPAY_KEY_SECRET"] ?? "";
  const forceFake = (env["FORCE_FAKE_PAYMENTS"] ?? "false").toLowerCase() === "true";
  const auto = Number(env["AUTO_APPROVE_AFTER_SECONDS"] ?? "");
  return {
    razorpayKeyId: keyId,
    razorpayKeySecret: keySecret,
    razorpayWebhookSecret: env["RAZORPAY_WEBHOOK_SECRET"] ?? "",
    razorpayAccountNumber: env["RAZORPAY_ACCOUNT_NUMBER"] ?? "",
    useFakePayments: forceFake || !keyId || !keySecret,
    payoutsEnabled: (env["PAYOUTS_ENABLED"] ?? "false").toLowerCase() === "true",
    autoApproveAfterSeconds:
      Number.isFinite(auto) && auto > 0 ? auto : DEFAULT_AUTO_APPROVE_AFTER_SECONDS,
    bankEncryptionKey: env["BANK_ENCRYPTION_KEY"] ?? "",
  };
}
