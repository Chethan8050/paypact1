import { createFileRoute, Navigate } from "@tanstack/react-router";
import { ProjectCreationPage } from "@/components/screens/project-creation";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/_authenticated/projects/new")({
  head: () => ({ meta: [{ title: "New project — PayPact" }, { name: "robots", content: "noindex" }] }),
  component: NewProject,
});

function NewProject() {
  const { me } = useAuth();
  if (me?.user.role !== "CLIENT") return <Navigate to="/dashboard" replace />;
  return <ProjectCreationPage />;
}
