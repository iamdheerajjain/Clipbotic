"use client";
import React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/fluid-motion";

const voiceOptions = [
  { value: "hf_alpha", name: "Alpha", gender: "female" },
  { value: "af_sarah", name: "Sarah", gender: "female" },
  { value: "hm_omega", name: "Omega", gender: "male" },
  { value: "am_eric", name: "Eric", gender: "male" },
];

function Voice({ value = "", onHandleInputChange }) {
  return (
    <div className="space-y-3">
      <div>
        <h4 className="text-sm text-foreground">Voice</h4>
        <p className="mt-1 text-sm leading-5 text-text-secondary">
          One narrator for the whole short
        </p>
      </div>

      {/* Voice Options */}
      <div className="space-y-2">
        {voiceOptions.map((voice) => {
          const isSelected = value === voice.value;
          return (
            <button
              key={voice.value}
              type="button"
              onClick={() => {
                haptic(6);
                onHandleInputChange("voice", voice.value);
              }}
              aria-pressed={isSelected}
              className={cn(
                "press-wide flex h-16 w-full items-center gap-3 rounded-md border px-4 text-start",
                isSelected
                  ? "border-primary bg-accent-soft"
                  : "border-border bg-surface hover:bg-surface-raised",
              )}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-foreground">
                  {voice.name}
                </span>
                <span className="mt-0.5 block truncate font-mono text-xs tabular text-text-muted">
                  {voice.gender} · {voice.value}
                </span>
              </span>
              {isSelected ? (
                <Check
                  className="pop-in size-4 shrink-0 text-primary"
                  strokeWidth={1.5}
                />
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Voice depends on one value and a stable setter, so it stays put while the
// rest of the creation form re-renders.
export default React.memo(Voice);
