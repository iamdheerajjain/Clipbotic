"use client";
import React, { useState } from "react";
import Image from "next/image";
import { Check, Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/fluid-motion";
import { VIDEO_STYLES } from "@/lib/creation-options";

function VideoStyle({
  value = "",
  onHandleInputChange,
  videoData,
  onDownload,
}) {
  const [isDownloading, setIsDownloading] = useState(false);

  const handleDownload = async () => {
    if (!videoData) {
      console.error("No video data available for download");
      return;
    }

    setIsDownloading(true);
    try {
      if (onDownload) {
        await onDownload(videoData);
      }
    } catch (error) {
      console.error("Download failed:", error);
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="space-y-4">
      {videoData ? (
        <div className="flex justify-end">
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownload}
            disabled={isDownloading || videoData.status !== "ready"}
          >
            {isDownloading ? (
              <Loader2 className="size-4 animate-spin" strokeWidth={1.5} />
            ) : (
              <Download className="size-4" strokeWidth={1.5} />
            )}
            {isDownloading ? "Downloading" : "Download MP4"}
          </Button>
        </div>
      ) : null}

      {/* Video Style Grid */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        {VIDEO_STYLES.map((option) => {
          const isSelected = value === option.name;
          return (
            <button
              key={option.name}
              type="button"
              onClick={() => {
                haptic(6);
                onHandleInputChange("videoStyle", option.name);
              }}
              aria-pressed={isSelected}
              className="press-wide group block text-left"
            >
              <div
                className={cn(
                  "relative aspect-[3/4] w-full overflow-hidden rounded-lg border transition-colors duration-200 ease-out-quart",
                  isSelected
                    ? "border-primary"
                    : "border-border group-hover:border-border-strong",
                )}
              >
                <Image
                  src={option.image}
                  alt={option.name}
                  fill
                  sizes="(max-width: 768px) 50vw, 33vw"
                  className={cn(
                    "object-cover transition-[opacity,transform] duration-[280ms] ease-fluid group-hover:scale-[1.02]",
                    isSelected
                      ? "opacity-100"
                      : "opacity-90 group-hover:opacity-100",
                  )}
                  priority={option.name === "Realistic"}
                />

                {isSelected ? (
                  <span className="pop-in absolute left-2 top-2 inline-flex h-6 items-center gap-1.5 rounded-sm bg-background/90 px-2 text-xs text-foreground">
                    <Check className="size-3.5 text-primary" strokeWidth={2} />
                    Kept
                  </span>
                ) : null}
              </div>

              <p
                className={cn(
                  "mt-2 text-sm transition-colors duration-200 ease-out-quart",
                  isSelected ? "text-foreground" : "text-text-secondary",
                )}
              >
                {option.name}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// The six style tiles only depend on the chosen style, not on what is being
// typed into the title field.
export default React.memo(VideoStyle);
