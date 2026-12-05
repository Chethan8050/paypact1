import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Bank, Folder, Handshake, Plus, SignOut } from "@phosphor-icons/react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/pp/button";


export function AppShell({ children }: { children: React.ReactNode }) {
  const { me, refresh } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = me?.user;

  async function logout() {
    try {
      await queryClient.cancelQueries();
      queryClient.clear();
      await supabase.auth.signOut();
      void refresh;
      navigate({ to: "/login", replace: true });
    } catch {
      toast.error("Could not log out. Check your connection and try again.");
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex min-h-screen w-full max-w-[1500px] flex-col md:flex-row">
        <aside className="flex items-center justify-between gap-4 border-b border-border bg-card/70 px-4 py-3 md:w-60 md:flex-col md:items-stretch md:border-b-0 md:border-r md:px-5 md:py-6">
          <div className="flex flex-col gap-6">
            <Link to="/dashboard" className="flex h-10 items-center gap-3 text-[21px] font-bold tracking-[-0.02em]">
              <span className="grid size-9 place-items-center rounded-lg bg-accent text-accent-foreground">
                <Handshake size={20} weight="bold" aria-hidden />
              </span>
              PayPact
            </Link>
            {user ? (
              <nav className="flex flex-wrap gap-2 md:flex-col" aria-label="Workspace navigation">
                <Link to="/dashboard" className="inline-flex min-h-11 items-center gap-2 rounded-sm border px-3 text-sm transition-colors" activeProps={{ className: "border-accent/30 bg-accent/10 text-accent" }} inactiveProps={{ className: "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground" }}>
                  <Folder aria-hidden />
                  Projects
                </Link>
                {user.role === "CLIENT" ? (
                  <Link to="/projects/new" className="inline-flex min-h-11 items-center gap-2 rounded-sm border px-3 text-sm transition-colors" activeProps={{ className: "border-accent/30 bg-accent/10 text-accent" }} inactiveProps={{ className: "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground" }}>
                    <Plus aria-hidden />
                    New project
                  </Link>
                ) : (
                  <Link to="/bank" className="inline-flex min-h-11 items-center gap-2 rounded-sm border px-3 text-sm transition-colors" activeProps={{ className: "border-accent/30 bg-accent/10 text-accent" }} inactiveProps={{ className: "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground" }}>
                    <Bank aria-hidden />
                    Bank
                  </Link>
                )}
              </nav>
            ) : null}
          </div>
          <div className="flex items-center gap-2 border-border md:flex-col md:items-stretch md:border-t md:pt-5">
            {user ? (
              <>
                <div className="hidden min-w-0 md:block">
                  <p className="truncate text-sm text-foreground">{user.name}</p>
                  <p className="mt-1 font-sans font-medium text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{user.role === "CLIENT" ? "Client" : "Freelancer"}</p>
                </div>
                <Button variant="ghost" onClick={() => void logout()} aria-label="Log out">
                  <SignOut aria-hidden />
                  Log out
                </Button>
              </>
            ) : (
              <a className="text-sm text-muted-foreground" href="/">
                Marketing site
              </a>
            )}
          </div>
        </aside>
        <main className="min-w-0 flex-1 px-4 py-6 md:px-8 md:py-9">{children}</main>
      </div>
    </div>
  );
}
