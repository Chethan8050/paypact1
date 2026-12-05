import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

export const Route = createFileRoute("/api/public/jobs/auto-approve")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { autoApproveDue } = await import("@/lib/paypact/service.server");
        const results = await autoApproveDue({ batchSize: 20 });
        return Response.json({ ok: true, processed: results.length });
      },
    },
  },
});
