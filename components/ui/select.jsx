import * as React from "react";
import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";

/** Native select, matched to the Input control. */
function Select({ className, children, ...props }) {
  return (
    <div className="relative w-full">
      <select
        data-slot="select"
        className={cn(
          "peer h-10 w-full min-w-0 cursor-pointer appearance-none rounded-md border border-border bg-surface-raised pl-3 pr-9 text-sm text-foreground caret-primary outline-none transition-[color,border-color,box-shadow,background-color] duration-200 ease-fluid hover:border-border-strong active:bg-surface-sunken focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-60",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      {/* The control shows the menu is open, even though the OS draws it */}
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-text-muted transition-transform duration-200 ease-fluid peer-focus-visible:rotate-180 peer-focus-visible:text-primary"
        strokeWidth={1.5}
      />
    </div>
  );
}

export { Select };
