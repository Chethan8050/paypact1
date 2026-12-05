<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## PayPact (migrated from Express/Prisma monorepo)
- Money is integer paise (bigint columns, BigInt in TS); never floats. Why: avoids rounding in INR.
- Milestone rules live in src/lib/shared (transitions, money, schemas) with tests in src/test. Why: single source for allowed state changes.
- All writes go through server functions in src/lib/paypact/api.functions.ts → service.server.ts using the admin client after party checks; tables only expose SELECT policies to parties. Why: money transitions must not be client-writable.
- Writes use conditional updates (`.eq("status", from)`) instead of transactions. Why: Supabase JS has no multi-statement transactions.
- src/lib/api.ts keeps the original `api(path)` call sites by mapping paths to server functions. Why: minimal changes to ported screens.
- Razorpay via REST (payments.server.ts); fake mode when RAZORPAY_KEY_ID/SECRET are missing. Webhook: /api/public/webhooks/razorpay (HMAC verified). Auto-approve: managed schedule → /api/public/jobs/auto-approve, plus lazy check on project read.
- Bank account numbers: AES-GCM with key = SHA-256(BANK_ENCRYPTION_KEY). Deliverables: private `deliverables` bucket, signed URLs only.
- Imported users go in public.legacy_users; claimLegacyAccount links them on verified sign-in and re-points project/bank ids.
- PayPact UI primitives are in src/components/pp (shadcn stays in src/components/ui).
- Typography follows the landing hero: Inter body, Playfair Display (weight 400, tight tracking) for h1–h3 via base styles, `kicker` utility for eyebrows; no mono labels. Why: one consistent type system across site and app.
- Disputes were removed from the product (no reject/evidence flow); DISPUTED enum values stay in the database only for old records. Why: owner request.
