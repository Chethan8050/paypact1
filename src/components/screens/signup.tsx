import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { AuthFrame } from "@/components/layout/auth-frame";
import { GoogleSignInButton } from "@/components/layout/google-sign-in-button";
import { Button } from "@/components/pp/button";
import { Input } from "@/components/pp/input";
import { Label } from "@/components/pp/label";
import { cn } from "@/lib/utils";

export function SignupPage() {
  const [role, setRole] = useState<"CLIENT" | "FREELANCER">("CLIENT");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email")).trim();
    const { error: err } = await supabase.auth.signUp({
      email,
      password: String(fd.get("password")),
      options: {
        emailRedirectTo: `${window.location.origin}/login`,
        data: { name: String(fd.get("name")).trim(), role },
      },
    });
    setPending(false);
    if (err) return setError(err.message);
    setSent(email);
  }

  return (
    <AuthFrame kicker="New account" title={<><span className="pp-auth-title-sans">Create your side of</span><br /><em>the pact</em></>}>
      {sent ? (
        <div className="flex flex-col gap-3" role="status">
          <p className="text-lg">Check your inbox.</p>
          <p className="text-sm text-muted-foreground">We sent a confirmation link to {sent}. Open it to finish creating your account.</p>
          <Link className="text-sm text-accent" to="/login">Back to log in</Link>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm">I am a</legend>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Role">
              {(["CLIENT", "FREELANCER"] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={role === item}
                  className={cn(
                    "min-h-11 rounded-sm border px-3 text-sm transition-colors",
                    role === item ? "border-accent bg-accent text-accent-foreground" : "border-border bg-background text-muted-foreground hover:border-accent hover:text-foreground",
                  )}
                  onClick={() => setRole(item)}
                >
                  {item === "CLIENT" ? "Client" : "Freelancer"}
                </button>
              ))}
            </div>
          </fieldset>
          <GoogleSignInButton label="Sign up with Google" onError={setError} />
          <p className="-mt-2 text-xs text-muted-foreground">With Google, you'll pick client or freelancer right after signing in.</p>
          <div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
          <form className="flex flex-col gap-3" onSubmit={(e) => void onSubmit(e)}>
            <div className="flex flex-col gap-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" name="name" required maxLength={120} autoComplete="name" />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" required autoComplete="email" />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="password">Password</Label>
              <Input id="password" name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" />
            </div>
            <Button type="submit" disabled={pending}>{pending ? "Creating…" : "Create account"}</Button>
          </form>
          {error ? <p className="text-sm text-danger" role="alert">{error}</p> : null}
          <p className="text-sm text-muted-foreground">
            Already have an account? <Link className="text-accent" to="/login">Log in</Link>
          </p>
        </div>
      )}
    </AuthFrame>
  );
}
