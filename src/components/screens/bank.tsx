import { FormEvent, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/pp/button";
import { Input } from "@/components/pp/input";
import { Label } from "@/components/pp/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/pp/card";

export function BankPage() {
  const { me, refresh } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const bank = me?.bank;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    const data = new FormData(event.currentTarget);
    try {
      await api("/api/me/bank", {
        method: "PUT",
        body: JSON.stringify({
          accountHolderName: String(data.get("accountHolderName")),
          accountNumber: String(data.get("accountNumber")),
          ifsc: String(data.get("ifsc")).toUpperCase(),
          bankName: String(data.get("bankName")),
        }),
      });
      await refresh();
      toast.success("Bank details saved");
      navigate({ to: "/dashboard" });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not save bank details");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
    <header className="mb-7 border-b border-border pb-6">
      <p className="font-mono text-xs uppercase tracking-[0.18em] text-accent">Payout settings</p>
      <h1 className="mt-3 font-serif text-5xl leading-none tracking-tight">Your payout account.</h1>
      <p className="mt-3 max-w-xl text-sm text-muted-foreground">Securely set where approved milestone funds should be sent.</p>
    </header>
    <Card>
      <CardHeader>
        <CardTitle className="font-serif text-2xl">Bank details</CardTitle>
        <CardDescription>
          Approved milestones are released to this account. We store the number encrypted and only show the last 4 digits.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {bank ? (
          <p className="mb-4 text-sm text-muted-foreground">
            Current account ending {bank.accountNumberLast4} · {bank.bankName} · {bank.ifsc}
          </p>
        ) : null}
        <form className="flex flex-col gap-4" onSubmit={onSubmit}>
          <div className="flex flex-col gap-2">
            <Label htmlFor="accountHolderName">Account holder</Label>
            <Input id="accountHolderName" name="accountHolderName" required defaultValue={bank?.accountHolderName} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="accountNumber">Account number</Label>
            <Input id="accountNumber" name="accountNumber" inputMode="numeric" required minLength={8} autoComplete="off" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="ifsc">IFSC</Label>
            <Input id="ifsc" name="ifsc" required minLength={11} maxLength={11} defaultValue={bank?.ifsc} placeholder="HDFC0001234" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="bankName">Bank name</Label>
            <Input id="bankName" name="bankName" required defaultValue={bank?.bankName} />
          </div>
          {error ? <p className="text-sm text-danger" role="alert">{error}</p> : null}
          <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save bank details"}</Button>
        </form>
      </CardContent>
    </Card>
    </div>
  );
}
