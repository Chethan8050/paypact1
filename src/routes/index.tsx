import { createFileRoute } from "@tanstack/react-router";
import { LandingPage } from "@/components/site/LandingPage";

// The home route ships no og:image, so serve-time hosting can inject the project's social preview.
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "PayPact — Fund the work. Release by milestone." },
      { name: "description", content: "Milestone payments for Indian freelance projects: clients fund up front, freelancers get paid as each milestone is approved." },
      { property: "og:title", content: "PayPact — Fund the work. Release by milestone." },
      { property: "og:description", content: "Clients fund up front. Freelancers get paid as each milestone is approved." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LandingPage,
});
