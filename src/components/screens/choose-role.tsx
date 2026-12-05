import { useState } from "react";
import { Button } from "@/components/pp/button";
import { useAuth } from "@/hooks/use-auth";
import { setRoleFn } from "@/lib/paypact/api.functions";

/** Shown once to accounts (e.g. new Google sign-ins) that haven't picked client or freelancer. */
export function ChooseRole() {
  const { refresh } = useAuth();
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function pick(role: "CLIENT" | "FREELANCER") {
    setPending(role);
    setError(null);
    const r = await setRoleFn({ data: { role } });
    if (!r.ok) setError(r.message);
    await refresh();
    setPending(null);
  }
  return (
    <section className="mx-auto flex max-w-xl flex-col gap-5 border border-border bg-card p-8">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-accent">One more step</p>
      <h1 className="font-serif text-4xl leading-tight">How will you use PayPact?</h1>
      <p className="text-sm text-muted-foreground">This can't be changed later.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Button disabled={pending !== null} onClick={() => void pick("CLIENT")}>{pending === "CLIENT" ? "Saving…" : "I'm a client"}</Button>
        <Button variant="secondary" disabled={pending !== null} onClick={() => void pick("FREELANCER")}>{pending === "FREELANCER" ? "Saving…" : "I'm a freelancer"}</Button>
      </div>
      {error ? <p className="text-sm text-danger" role="alert">{error}</p> : null}
    </section>
  );
}
