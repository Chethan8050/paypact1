import { useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { AuthFrame } from "@/components/layout/auth-frame";
import { Button } from "@/components/pp/button";
import { Input } from "@/components/pp/input";
import { Label } from "@/components/pp/label";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Choose a new password — PayPact" },
      { name: "description", content: "Set a new password for your PayPact account." },
      { property: "og:title", content: "Choose a new password — PayPact" },
      { property: "og:description", content: "Set a new password for your PayPact account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    const password = String(new FormData(e.currentTarget).get("password"));
    const { error: err } = await supabase.auth.updateUser({ password });
    setPending(false);
    if (err) return setError("This reset link has expired. Request a new one from the log in page.");
    void navigate({ to: "/dashboard" });
  }
  return (
    <AuthFrame kicker="Account" title={<em>New password</em>}>
      <form className="flex flex-col gap-3" onSubmit={(e) => void onSubmit(e)}>
        <Label htmlFor="password">New password</Label>
        <Input id="password" name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" />
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save password"}</Button>
        {error ? <p className="text-sm text-danger" role="alert">{error}</p> : null}
      </form>
    </AuthFrame>
  );
}
