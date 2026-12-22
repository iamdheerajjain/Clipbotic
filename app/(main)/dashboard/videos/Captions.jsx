"use client";
import React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/fluid-motion";
import { CAPTION_STYLES, captionClasses } from "@/lib/creation-options";

function Captions({ value = "", onHandleInputChange }) {
  return (
    <div className="space-y-3">
      <div>
        <h4 className="text-sm text-foreground">Captions</h4>
        <p className="mt-1 text-sm leading-5 text-text-secondary">
          Burned into the render, not added afterwards
        </p>
      </div>

      {/* Caption Options Grid */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {CAPTION_STYLES.map((name) => {
          const isSelected = value === name;
          return (
            <button
              key={name}
              type="button"
              onClick={() => {
                haptic(6);
                onHandleInputChange("caption", { style: name });
              }}
              aria-pressed={isSelected}
              className={cn(
                "press-wide relative h-24 overflow-hidden rounded-md border bg-video-frame",
                isSelected
                  ? "border-primary"
                  : "border-border hover:border-border-strong",
              )}
            >
              <span className="flex h-full items-center justify-center p-3">
                <span className={captionClasses(name, "swatch")}>{name}</span>
              </span>

              {isSelected ? (
                <span className="pop-in absolute right-2 top-2 flex size-5 items-center justify-center rounded-sm bg-background/95">
                  <Check className="size-3.5 text-primary" strokeWidth={2} />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Same reasoning as Voice: one value, one stable setter.
export default React.memo(Captions);
