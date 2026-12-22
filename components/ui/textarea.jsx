import * as React from "react";

import { cn } from "@/lib/utils";

function Textarea({ className, ...props }) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex min-h-24 w-full resize-y caret-primary rounded-md border border-border bg-surface-raised px-3 py-2.5 text-sm leading-6 text-foreground shadow-none outline-none transition-[color,border-color,box-shadow] duration-200 ease-fluid placeholder:text-text-muted selection:bg-accent-soft focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
