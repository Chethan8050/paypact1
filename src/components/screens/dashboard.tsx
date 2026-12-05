import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { formatInrFromPaise } from "@/lib/shared/money";
import { Plus } from "@phosphor-icons/react";
import { api, type Project } from "@/lib/api";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/pp/card";
import { StatusBadge } from "@/components/pp/badge";
import { Skeleton } from "@/components/pp/skeleton";

export function DashboardPage() {
  const { me } = useAuth();
  const query = useQuery({
    queryKey: ["projects"],
    queryFn: () => api<{ projects: Project[] }>("/api/projects"),
  });

  const projects = query.data?.projects ?? [];
  const released = projects.reduce((sum, project) => {
    for (const milestone of project.milestones) {
      if (milestone.status === "RELEASED") sum += BigInt(milestone.amountPaise);
    }
    return sum;
  }, 0n);
  const waiting = projects.filter((project) =>
    project.milestones.some((m) =>
      me?.user.role === "CLIENT"
        ? m.status === "SUBMITTED"
        : m.status === "FUNDED" || m.status === "REVISION_REQUESTED",
    ),
  ).length;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="kicker text-accent">Workspace</p>
          <h1 className="mt-3 text-5xl tracking-[-0.03em]">Your <em>projects</em></h1>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">
            {me?.user.role === "CLIENT"
              ? "Fund work before it starts. Release each milestone when you approve it."
              : "Submit deliverables. Approved milestones are released to your bank account."}
          </p>
        </div>
        {me?.user.role === "CLIENT" ? (
          <Link className="inline-flex min-h-11 items-center justify-center gap-2 rounded-sm border border-accent bg-accent px-5 text-sm font-semibold text-accent-foreground transition hover:brightness-110" to="/projects/new">
              <Plus aria-hidden />
              New project
            </Link>
        ) : null}
      </div>

      <div className="grid gap-px overflow-hidden rounded-sm border border-border bg-border sm:grid-cols-3">
        <Card>
          <CardHeader><CardTitle className="kicker text-muted-foreground">Projects</CardTitle></CardHeader>
          <CardContent className="font-serif text-4xl italic">{query.isLoading ? "—" : projects.length}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="kicker text-muted-foreground">Needs you</CardTitle></CardHeader>
          <CardContent className="font-serif text-4xl italic text-accent">{query.isLoading ? "—" : waiting}</CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="kicker text-muted-foreground">Released</CardTitle></CardHeader>
          <CardContent className="font-serif text-4xl italic">{query.isLoading ? "—" : formatInrFromPaise(released)}</CardContent>
        </Card>
      </div>

      {query.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : query.isError ? (
        <p className="text-sm text-danger" role="alert">Could not load projects.</p>
      ) : projects.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-start gap-3 py-8">
            <p>No projects yet.</p>
            <p className="text-sm text-muted-foreground">
              {me?.user.role === "CLIENT"
                ? "Create a project, split it into milestones, and fund it before work starts."
                : "When a client adds you by email, the project shows up here."}
            </p>
            {me?.user.role === "CLIENT" ? (
              <Link className="inline-flex min-h-11 items-center justify-center gap-2 rounded-sm border border-accent bg-accent px-5 text-sm font-semibold text-accent-foreground transition hover:brightness-110" to="/projects/new">Create a project</Link>
            ) : null}
          </CardContent>
        </Card>
      ) : (
        <ul className="flex flex-col gap-3">
          {projects.map((project) => (
            <li key={project.id}>
              <Link
                to="/projects/$projectId"
                params={{ projectId: project.id }}
                className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-border bg-card p-5 transition-colors hover:border-accent/40 hover:bg-muted"
              >
                <div className="min-w-0">
                  <p className="truncate">{project.title}</p>
                  <p className="text-sm text-muted-foreground">
                    {me?.user.role === "CLIENT" ? project.freelancer?.name : project.client?.name}
                    {" · "}
                    {formatInrFromPaise(project.totalAmountPaise)}
                  </p>
                </div>
                <StatusBadge status={project.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
