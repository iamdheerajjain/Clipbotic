"use client";
import React from "react";
import { Check, Gauge } from "lucide-react";
import { cn } from "@/lib/utils";
import { useFluidMenu } from "@/hooks/use-fluid-menu";
import { haptic } from "@/lib/fluid-motion";

export const PLAYBACK_SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

/**
 * Playback speed picker that sits on top of a video frame, so its trigger is
 * light-on-dark while its menu uses the app surface, like any other popover.
 * The menu grows out of the button it came from and retracts back into it.
 */
function SpeedControl({
  value,
  onChange,
  speeds = PLAYBACK_SPEEDS,
  className,
  align = "end",
}) {
  const { isOpen, closing, mounted, rootRef, triggerRef, toggle, hide } =
    useFluidMenu();

  return (
    <div className={cn("relative", className)} ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        onClick={toggle}
        aria-label="Playback speed"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        data-active={isOpen}
        className="press hit-pad flex size-8 items-center justify-center rounded-md text-white/75 hover:bg-white/10 hover:text-white data-[active=true]:bg-white/15 data-[active=true]:text-white"
      >
        <Gauge
          className={cn(
            "size-4 transition-transform duration-200 ease-fluid",
            isOpen && "rotate-45",
          )}
          strokeWidth={1.5}
        />
      </button>

      {mounted ? (
        <div
          role="menu"
          aria-label="Playback speed"
          style={{ "--enter-y": "6px" }}
          className={cn(
            "material-popover absolute bottom-11 z-10 w-[84px] rounded-md border border-border p-1",
            align === "end"
              ? "end-0 origin-bottom-right"
              : "start-0 origin-bottom-left",
            closing ? "materialize-out" : "materialize",
          )}
        >
          {speeds.map((rate) => {
            const selected = value === rate;
            return (
              <button
                key={rate}
                role="menuitemradio"
                aria-checked={selected}
                type="button"
                onClick={() => {
                  haptic(6);
                  onChange(rate);
                  hide();
                }}
                className={cn(
                  "press relative flex h-7 w-full items-center rounded-sm pe-6 ps-2 text-start font-mono text-xs tabular",
                  selected
                    ? "text-foreground"
                    : "text-text-secondary hover:text-foreground",
                )}
              >
                {rate}x
                {selected ? (
                  <Check
                    aria-hidden="true"
                    className="pop-in absolute end-2 top-1/2 size-3.5 -translate-y-1/2 text-primary"
                    strokeWidth={2}
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export default SpeedControl;
