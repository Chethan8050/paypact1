import { createFileRoute } from "@tanstack/react-router";
import { SignupPage } from "@/components/screens/signup";

export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "Create an account — PayPact" },
      { name: "description", content: "Join PayPact as a client or freelancer and run projects on funded milestones." },
      { property: "og:title", content: "Create an account — PayPact" },
      { property: "og:description", content: "Join PayPact as a client or freelancer." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SignupPage,
});
