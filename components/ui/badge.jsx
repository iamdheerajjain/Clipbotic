"use client";
import React from "react";
import { cn } from "@/lib/utils";

const dotColor = {
  default: "bg-text-muted",
  outline: "bg-text-muted",
  success: "bg-positive",
  warning: "bg-warning",
  danger: "bg-destructive",
};

/**
 * Status is quiet text with a single dot, never a coloured pill.
 */
function Badge({ children, variant = "default", className, dot = true }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center gap-1.5 text-xs text-text-secondary",
        className,
      )}
    >
      {dot ? (
        <span
          aria-hidden="true"
          className={cn(
            "size-1.5 rounded-full transition-colors duration-200 ease-fluid",
            dotColor[variant],
          )}
        />
      ) : null}
      {children}
    </span>
  );
}

export default Badge;
