import { createFileRoute } from "@tanstack/react-router";
import { ProjectDetailPage } from "@/components/screens/project-detail";

export const Route = createFileRoute("/_authenticated/projects/$projectId")({
  head: () => ({ meta: [{ title: "Project — PayPact" }, { name: "robots", content: "noindex" }] }),
  component: ProjectRoute,
});

function ProjectRoute() {
  const { projectId } = Route.useParams();
  return <ProjectDetailPage projectId={projectId} />;
}
