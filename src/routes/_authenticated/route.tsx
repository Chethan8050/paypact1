import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/layout/app-shell";
import { ChooseRole } from "@/components/screens/choose-role";
import { Button } from "@/components/pp/button";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/login" });
  },
  component: AuthedLayout,
});

function AuthedLayout() {
  const { me, loading, error, refresh } = useAuth();
  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-background px-4" aria-live="polite">
        <div className="text-center">
          <p className="font-mono text-xs uppercase tracking-[0.22em] text-accent">PayPact</p>
          <p className="mt-3 text-sm text-muted-foreground">Loading your workspace…</p>
        </div>
      </main>
    );
  }
  if (error || !me) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-3 px-6" role="alert">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-danger">Session error</p>
        <h1 className="font-serif text-4xl">We couldn't verify your session.</h1>
        <p className="text-sm text-muted-foreground">{error ?? "Please sign in again."}</p>
        <Button onClick={() => void refresh()}>Try again</Button>
      </main>
    );
  }
  return <AppShell>{me.user.role ? <Outlet /> : <ChooseRole />}</AppShell>;
}
