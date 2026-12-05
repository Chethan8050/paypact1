import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const payloadSchema = z.object({
  event: z.string().max(100).optional(),
  id: z.string().min(1).max(255).optional(),
  payload: z
    .object({
      payment_link: z.object({ entity: z.object({ id: z.string().optional(), reference_id: z.string().optional() }).optional() }).optional(),
      payment: z.object({ entity: z.object({ id: z.string().optional() }).optional() }).optional(),
    })
    .optional(),
});

export const Route = createFileRoute("/api/public/webhooks/razorpay")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { getConfig } = await import("@/lib/paypact/config.server");
        const { hmacSha256Hex, safeEqual } = await import("@/lib/paypact/crypto.server");
        const secret = getConfig().razorpayWebhookSecret;
        const raw = await request.text();
        const sig = request.headers.get("x-razorpay-signature") ?? "";
        if (!secret || !sig || !safeEqual(await hmacSha256Hex(secret, raw), sig)) {
          return Response.json({ error: { code: "INVALID_SIGNATURE", message: "Invalid webhook signature" } }, { status: 400 });
        }
        let parsed;
        try {
          parsed = payloadSchema.safeParse(JSON.parse(raw));
        } catch {
          return Response.json({ error: { code: "BAD_REQUEST", message: "Malformed payload" } }, { status: 400 });
        }
        if (!parsed.success) return Response.json({ error: { code: "BAD_REQUEST", message: "Invalid payload" } }, { status: 400 });
        const p = parsed.data;
        const eventId = p.id ?? request.headers.get("x-razorpay-event-id") ?? "";
        if (!eventId) return Response.json({ error: { code: "BAD_REQUEST", message: "Missing event id" } }, { status: 400 });

        const svc = await import("@/lib/paypact/service.server");
        const fresh = await svc.recordProcessedEvent("razorpay", eventId);
        if (!fresh) return Response.json({ ok: true, duplicate: true });

        const event = p.event ?? "";
        if (event === "payment_link.paid" || event === "payment.captured" || event.endsWith(".paid")) {
          const projectId = p.payload?.payment_link?.entity?.reference_id;
          const paymentId = p.payload?.payment?.entity?.id ?? `pay_${eventId}`;
          if (projectId && /^[0-9a-f-]{36}$/i.test(projectId)) await svc.markProjectFunded(projectId, paymentId);
          else console.warn("webhook_missing_project_ref");
        }
        return Response.json({ ok: true, duplicate: false });
      },
    },
  },
});
