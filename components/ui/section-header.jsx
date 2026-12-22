"use client";
import React from "react";
import { cn } from "@/lib/utils";

function SectionHeader({ title, subtitle, meta, actions = null, className }) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 md:flex-row md:items-end md:justify-between",
        className,
      )}
    >
      <div className="space-y-1">
        {/* Large type wants tighter tracking; the scale is size-specific */}
        <h1 className="text-[28px] leading-9 font-medium tracking-[-0.015em] text-foreground">
          {title}
        </h1>
        {subtitle ? (
          <p className="max-w-2xl text-sm leading-5 text-text-secondary">
            {subtitle}
          </p>
        ) : null}
        {meta ? (
          <p className="pt-1 font-mono text-xs tabular text-text-muted">
            {meta}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex items-center gap-2">{actions}</div>
      ) : null}
    </div>
  );
}

export default SectionHeader;
