import { Download, Loader2 } from "lucide-react";
import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { apiFetch, describeApiError } from "@/lib/api-client";
import {
  estimateVideoDuration,
  formatDuration,
  isVideoReady,
  parseVideoArray,
  videoStyle,
} from "@/lib/video-meta";

function VideoInfo({ videoData }) {
  const [isDownloading, setIsDownloading] = useState(false);
  const { addToast } = useToast();

  const isReady = isVideoReady(videoData);

  const handleDownloadVideo = async () => {
    if (!videoData || !isReady) return;

    setIsDownloading(true);

    try {
      // The server renders from its own row, so only the id is sent
      const response = await apiFetch("/api/export-video", {
        method: "POST",
        body: { videoData: { id: videoData.id ?? videoData._id } },
        raw: true,
      });

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${videoData.title || "video"}.mp4`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      addToast("MP4 downloaded", "success", 3000);
    } catch (error) {
      addToast(
        describeApiError(error, "The render did not finish"),
        "error",
        5000,
      );
    } finally {
      setIsDownloading(false);
    }
  };

  if (!videoData) {
    return (
      <div className="fade-in flex h-64 items-center gap-3 text-sm text-text-secondary">
        <Loader2 className="size-4 animate-spin" strokeWidth={1.5} />
        Loading video info
      </div>
    );
  }

  const facts = [
    { label: "Title", value: videoData?.title || "Untitled" },
    { label: "Topic", value: videoData?.topic || "Not set" },
    { label: "Style", value: videoStyle(videoData) },
    { label: "Voice", value: videoData?.voice || "Not set", mono: true },
    { label: "Captions", value: videoData?.caption?.style || "Not set" },
    {
      label: "Length",
      value: formatDuration(estimateVideoDuration(videoData)),
      mono: true,
    },
  ];

  const statusMessage = !parseVideoArray(videoData?.images).length
    ? "Images are still rendering"
    : !videoData.audio_url && !videoData.caption_json
      ? "Audio is still rendering"
      : "Exports as a 720 × 1280 MP4";

  return (
    <div className="motion-enter space-y-6">
      {/* Video Information */}
      <dl className="divide-y divide-border rounded-lg border border-border">
        {facts.map((fact) => (
          <div key={fact.label} className="flex items-baseline gap-4 px-4 py-3">
            <dt className="w-20 shrink-0 text-xs text-text-muted">
              {fact.label}
            </dt>
            <dd
              className={
                fact.mono
                  ? "min-w-0 flex-1 truncate font-mono text-xs tabular text-foreground"
                  : "min-w-0 flex-1 truncate text-sm text-foreground"
              }
            >
              {fact.value}
            </dd>
          </div>
        ))}
      </dl>

      {videoData?.script ? (
        <div>
          <h2 className="text-xs text-text-muted">Script</h2>
          <p className="mt-2 text-sm leading-6 text-text-secondary">
            {videoData.script}
          </p>
        </div>
      ) : null}

      {/* Action Button */}
      <div className="space-y-3">
        <Button
          className="w-full"
          onClick={handleDownloadVideo}
          disabled={isDownloading || !isReady}
        >
          {isDownloading ? (
            <Loader2 className="size-4 animate-spin" strokeWidth={1.5} />
          ) : (
            <Download className="size-4" strokeWidth={1.5} />
          )}
          {isDownloading ? "Rendering MP4" : "Download MP4"}
        </Button>

        {statusMessage ? (
          <p className="fade-in font-mono text-xs tabular text-text-muted">
            {statusMessage}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export default React.memo(VideoInfo);
