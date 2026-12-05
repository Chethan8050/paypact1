import { cn } from "@/lib/utils";
import type { ButtonHTMLAttributes } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
};

export function Button({ className, variant = "primary", type = "button", ...props }: Props) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-sm px-4 text-sm font-semibold transition-colors duration-200 disabled:pointer-events-none disabled:opacity-50",
        variant === "primary" && "border border-accent bg-accent text-accent-foreground hover:brightness-110",
        variant === "secondary" && "border border-border bg-card text-foreground hover:border-accent hover:bg-muted",
        variant === "ghost" && "text-foreground hover:bg-muted",
        variant === "danger" && "bg-danger text-foreground hover:opacity-90",
        className,
      )}
      {...props}
    />
  );
}
