"use client";
import React, { useEffect } from "react";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import { cn } from "@/lib/utils";

/**
 * A blocking status surface. Everything here is a transition rather than a
 * scripted animation, so if the work finishes mid-flight the panel reverses
 * from wherever it is instead of waiting for a sequence to end. `visibility`
 * is transitioned alongside `opacity` so the surface stays on screen for the
 * whole way out and then leaves the accessibility tree.
 */
export function LoadingOverlay({
  isVisible,
  message = "Generating your video",
}) {
  // Nothing behind the overlay scrolls or chains while it is up
  useEffect(() => {
    if (!isVisible) return undefined;

    const body = document.body;
    const prevOverflow = body.style.overflow;
    const prevOverscroll = body.style.overscrollBehavior;
    body.style.overflow = "hidden";
    body.style.overscrollBehavior = "none";

    return () => {
      body.style.overflow = prevOverflow;
      body.style.overscrollBehavior = prevOverscroll;
    };
  }, [isVisible]);

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "fixed inset-0 z-50 flex items-center justify-center p-6 transition-[opacity,visibility] duration-200 ease-out-quart",
        isVisible
          ? "visible opacity-100"
          : "invisible pointer-events-none opacity-0",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-0 bg-[var(--scrim)] transition-opacity duration-200 ease-out-quart",
          isVisible ? "opacity-100" : "opacity-0",
        )}
      />
      <div
        className={cn(
          "relative w-full max-w-sm rounded-lg border border-border bg-card p-6 shadow-float",
          "transition-[transform,opacity,filter] duration-[280ms] ease-fluid",
          isVisible
            ? "translate-y-0 scale-100 opacity-100 blur-0"
            : "translate-y-2.5 scale-[0.96] opacity-0 blur-[3px]",
        )}
      >
        <div className="flex items-center gap-3">
          <LoadingSpinner size="md" className="shrink-0 text-primary" />
          <h3 className="text-sm font-medium text-foreground">{message}</h3>
        </div>
        <p className="mt-3 text-sm leading-5 text-text-secondary">
          Images, audio and captions are rendered in order. Keep this tab open
          until it finishes.
        </p>
        <p className="mt-4 font-mono text-xs tabular text-text-muted">
          720 &times; 1280 &middot; 30 fps &middot; 9:16
        </p>
      </div>
    </div>
  );
}
