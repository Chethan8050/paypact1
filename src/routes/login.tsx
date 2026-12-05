import { createFileRoute } from "@tanstack/react-router";
import { LoginPage } from "@/components/screens/login";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Log in — PayPact" },
      { name: "description", content: "Log in to your PayPact workspace to fund, deliver and release milestone payments." },
      { property: "og:title", content: "Log in — PayPact" },
      { property: "og:description", content: "Log in to your PayPact workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LoginPage,
});
