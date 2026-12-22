"use client";
import React from "react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";

/**
 * A stat is a label, a figure and what it compares to. No sparkline,
 * no icon, no mini bar.
 */
function StatCard({ label, value, change, tone = "default", className }) {
  const toneClass =
    tone === "positive"
      ? "text-positive"
      : tone === "negative"
        ? "text-destructive"
        : "text-text-muted";

  return (
    <Card className={cn("p-5", className)}>
      <p className="text-xs text-text-muted">{label}</p>
      <p className="mt-2 font-mono text-[28px] leading-8 font-medium tracking-[-0.02em] tabular text-foreground">
        {value}
      </p>
      {change ? (
        <p className={cn("mt-1 text-xs tabular", toneClass)}>{change}</p>
      ) : null}
    </Card>
  );
}

export default StatCard;
