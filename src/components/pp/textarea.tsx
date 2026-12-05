import { cn } from "@/lib/utils";
import type { TextareaHTMLAttributes } from "react";

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "min-h-24 w-full rounded-sm border border-border bg-background px-3 py-2 text-base text-foreground placeholder:text-muted-foreground focus:border-accent",
        className,
      )}
      {...props}
    />
  );
}
