import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { AuthFrame } from "@/components/layout/auth-frame";
import { GoogleSignInButton } from "@/components/layout/google-sign-in-button";
import { Button } from "@/components/pp/button";
import { Input } from "@/components/pp/input";
import { Label } from "@/components/pp/label";

export function LoginPage() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // Google sign-in returns here; continue once the session exists.
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/dashboard", replace: true });
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) void navigate({ to: "/dashboard", replace: true });
    });
    return () => data.subscription.unsubscribe();
  }, [navigate]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setPending(true);
    const fd = new FormData(e.currentTarget);
    const { error: err } = await supabase.auth.signInWithPassword({
      email: String(fd.get("email")).trim(),
      password: String(fd.get("password")),
    });
    setPending(false);
    if (err) setError(err.message.includes("confirm") ? "Please confirm your email first — check your inbox." : "Email or password is incorrect.");
  }

  async function forgot() {
    const input = document.getElementById("email") as HTMLInputElement | null;
    const email = input?.value.trim();
    if (!email) return setError("Enter your email above first.");
    await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
    setNotice("If that email has an account, a reset link is on its way.");
  }

  return (
    <AuthFrame kicker="Workspace" title={<><span className="pp-auth-title-sans">Log</span> <em>in</em></>}>
      <div className="flex flex-col gap-4">
        <GoogleSignInButton onError={setError} />
        <div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
        <form className="flex flex-col gap-3" onSubmit={(e) => void onSubmit(e)}>
          <div className="flex flex-col gap-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" autoComplete="email" required />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="password">Password</Label>
            <Input id="password" name="password" type="password" autoComplete="current-password" required minLength={8} />
          </div>
          <Button type="submit" disabled={pending}>{pending ? "Signing in…" : "Log in"}</Button>
          <button type="button" className="w-fit text-sm text-muted-foreground underline underline-offset-4" onClick={() => void forgot()}>
            Forgot password?
          </button>
        </form>
        {error ? <p className="text-sm text-danger" role="alert">{error}</p> : null}
        {notice ? <p className="text-sm text-success" role="status">{notice}</p> : null}
        <p className="text-sm text-muted-foreground">
          Had an account on the previous PayPact? Sign in with the same Google account, or create a password with the same email — your projects come with you once your email is confirmed.
        </p>
        <p className="text-sm text-muted-foreground">
          New to PayPact? <Link className="text-accent" to="/signup">Create an account</Link> and choose your role.
        </p>
      </div>
    </AuthFrame>
  );
}
