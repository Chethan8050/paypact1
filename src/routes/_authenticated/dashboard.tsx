import { createFileRoute } from "@tanstack/react-router";
import { DashboardPage } from "@/components/screens/dashboard";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Projects — PayPact" }, { name: "robots", content: "noindex" }] }),
  component: DashboardPage,
});
