"use client";
import React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Fill is a transform, not an animated width, so it stays on the
 * compositor. It travels to the new value instead of jumping there —
 * a status that teleports reads as broken, not as finished.
 */
export function ProgressBar({ progress = 0, className = "" }) {
  const ratio = Math.max(0, Math.min(1, progress / 100));
  return (
    <div
      className={cn(
        "h-1 w-full overflow-hidden rounded-full bg-surface-sunken dark:bg-surface-raised",
        className,
      )}
      role="progressbar"
      aria-valuenow={Math.round(progress)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full origin-left rounded-full bg-primary transition-transform duration-[320ms] ease-fluid motion-reduce:transition-none"
        style={{ transform: `scaleX(${ratio})` }}
      />
    </div>
  );
}

const fields = [
  { key: "title", label: "Title" },
  { key: "topic", label: "Topic" },
  { key: "script", label: "Script" },
  { key: "videoStyle", label: "Style" },
  { key: "voice", label: "Voice" },
  { key: "caption", label: "Captions" },
];

export function FormProgress({ formData }) {
  const isDone = (field) =>
    field.key === "caption"
      ? !!formData?.caption?.style?.trim()
      : !!formData?.[field.key]?.trim();

  const completed = fields.filter(isDone).length;

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between">
        <span className="text-sm text-text-secondary">Setup</span>
        <span className="font-mono text-xs tabular text-text-muted">
          {completed} of {fields.length}
        </span>
      </div>

      <ProgressBar progress={(completed / fields.length) * 100} />

      <ul className="grid grid-cols-2 gap-x-4 gap-y-2">
        {fields.map((field) => {
          const done = isDone(field);
          return (
            <li key={field.key} className="flex items-center gap-2 text-xs">
              <span
                aria-hidden="true"
                className={cn(
                  "flex size-4 shrink-0 items-center justify-center rounded-sm border transition-[background-color,border-color,color] duration-200 ease-fluid",
                  done
                    ? "border-transparent bg-primary text-primary-foreground"
                    : "border-border text-transparent",
                )}
              >
                <Check
                  className={cn(
                    "size-3 transition-transform duration-200 ease-fluid",
                    done ? "scale-100" : "scale-50",
                  )}
                  strokeWidth={2}
                />
              </span>
              <span
                className={cn(
                  "transition-colors duration-200 ease-fluid",
                  done ? "text-foreground" : "text-text-muted",
                )}
              >
                {field.label}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
