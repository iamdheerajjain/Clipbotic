"use client";
import React, { useRef, useState, useEffect } from "react";
import Image from "next/image";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import SpeedControl from "@/components/ui/speed-control";
import { captionClasses, styleImage } from "@/lib/creation-options";

function Preview({
  videoUrl,
  placeholderImageUrl,
  title = "Preview",
  selectedVideoStyle,
  selectedCaption,
}) {
  const videoRef = useRef(null);
  const [playbackRate, setPlaybackRate] = useState(1);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, videoUrl]);

  const handleDownload = () => {
    if (!videoUrl) {
      return;
    }

    // Create a temporary anchor for downloading
    const link = document.createElement("a");
    link.href = videoUrl;
    link.download = "video.mp4"; // Name of the file when downloaded
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Style reference image shown until a real frame exists
  const stylePreview = styleImage(selectedVideoStyle);

  return (
    <div className="flex w-full flex-col gap-4">
      {videoUrl ? (
        <>
          <div className="relative w-full overflow-hidden rounded-lg border border-border bg-video-frame">
            <video
              ref={videoRef}
              src={videoUrl}
              controls
              preload="metadata"
              className="block h-auto w-full"
            />
            {/* Overlay speed selector bottom-right near controls */}
            <div className="absolute bottom-2 right-12 z-10">
              <SpeedControl value={playbackRate} onChange={setPlaybackRate} />
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" size="sm" onClick={handleDownload}>
              Download
            </Button>
            <a
              href={videoUrl}
              target="_blank"
              rel="noreferrer"
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
            >
              Open in new tab
            </a>
          </div>
        </>
      ) : (
        <div className="relative aspect-[9/16] w-full overflow-hidden rounded-lg border border-border bg-video-frame">
          {selectedVideoStyle && stylePreview ? (
            // Re-keyed so a new style arrives as a picture rather than a repaint
            <div
              key={selectedVideoStyle}
              className="fade-in relative h-full w-full"
            >
              <Image
                src={stylePreview}
                alt={selectedVideoStyle}
                fill
                sizes="(max-width: 1280px) 100vw, 320px"
                className="object-cover"
              />
              {selectedCaption && captionClasses(selectedCaption) && (
                <div
                  key={selectedCaption}
                  style={{ "--enter-y": "8px" }}
                  className="materialize absolute inset-x-0 bottom-0 flex items-end justify-center pb-20"
                >
                  <span className={captionClasses(selectedCaption)}>
                    {selectedCaption}
                  </span>
                </div>
              )}
            </div>
          ) : placeholderImageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={placeholderImageUrl}
              alt={title}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
            />
          ) : (
            <p className="absolute inset-x-0 bottom-4 text-center font-mono text-xs tabular text-text-muted">
              720 × 1280 · waiting for a style
            </p>
          )}
        </div>
      )}
    </div>
  );
}

// Style and caption are the only things that move while the form is typed in,
// so the preview can sit out the renders that change a title or a script.
export default React.memo(Preview);
