import { createFileRoute, Navigate } from "@tanstack/react-router";
import { BankPage } from "@/components/screens/bank";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/_authenticated/bank")({
  head: () => ({ meta: [{ title: "Payout account — PayPact" }, { name: "robots", content: "noindex" }] }),
  component: Bank,
});

function Bank() {
  const { me } = useAuth();
  if (me?.user.role !== "FREELANCER") return <Navigate to="/dashboard" replace />;
  return <BankPage />;
}
