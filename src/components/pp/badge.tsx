import { cn } from "@/lib/utils";

const tone: Record<string, string> = {
  DRAFT: "text-muted-foreground border-border",
  PENDING_FUNDING: "text-warning border-warning",
  PENDING: "text-muted-foreground border-border",
  FUNDED: "text-info border-info",
  SUBMITTED: "text-warning border-warning",
  REVISION_REQUESTED: "text-warning border-warning",
  APPROVED: "text-success border-success",
  AUTO_APPROVED: "text-success border-success",
  RELEASED: "text-success border-success",
  COMPLETED: "text-success border-success",
  DISPUTED: "text-danger border-danger",
  TERMINATED: "text-muted-foreground border-border",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex min-h-7 items-center rounded-sm border px-2 font-sans font-medium text-[10px] uppercase tracking-[0.12em]",
        tone[status] ?? "text-muted-foreground border-border",
      )}
    >
      {status.replaceAll("_", " ")}
    </span>
  );
}
