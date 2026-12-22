"use client";
import React from "react";

/**
 * The shape a route shows while its client chunk arrives. It mirrors the real
 * page's measurements so the content swaps in without the layout moving.
 */
export default function RouteLoading({
  label = "Loading",
  rows = 3,
  wide = false,
}) {
  return (
    <div className="fade-in space-y-8" aria-busy="true" aria-live="polite">
      <div className="space-y-3">
        <div className="h-7 w-44 rounded-md bg-surface-raised/70" />
        <div className="h-4 w-72 rounded-md bg-surface-raised/40" />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-24 rounded-lg border border-border bg-surface-raised/30"
          />
        ))}
      </div>

      <div
        className={
          wide
            ? "grid grid-cols-1 gap-6"
            : "grid grid-cols-2 gap-5 lg:grid-cols-3 2xl:grid-cols-4"
        }
      >
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="overflow-hidden rounded-lg border border-border bg-surface-raised/20"
          >
            <div className="aspect-[9/16] w-full bg-surface-raised/40" />
            <div className="space-y-2 p-4">
              <div className="h-4 w-3/4 rounded bg-surface-raised/50" />
              <div className="h-3 w-1/2 rounded bg-surface-raised/35" />
            </div>
          </div>
        ))}
      </div>

      <p className="font-mono text-xs tabular text-text-muted">{label}</p>
    </div>
  );
}
