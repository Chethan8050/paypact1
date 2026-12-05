import { cn } from "@/lib/utils";
import type { InputHTMLAttributes } from "react";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "min-h-11 w-full rounded-sm border border-border bg-background px-3 text-base text-foreground placeholder:text-muted-foreground focus:border-accent",
        className,
      )}
      {...props}
    />
  );
}
