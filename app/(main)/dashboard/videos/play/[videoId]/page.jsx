"use client";
import React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import VideoInfo from "../_components/VideoInfo";
import { useVideoById } from "@/hooks/use-supabase";
import SectionHeader from "@/components/ui/section-header";
import LoadingSpinner from "@/components/ui/LoadingSpinner";

// The player pulls in the whole Remotion runtime. Loading it on demand keeps
// that out of the route's first paint, so the title and info show immediately.
const RemotionPlayer = dynamic(() => import("../_components/RemotionPlayer"), {
  ssr: false,
  loading: () => (
    <div className="fade-in flex h-64 items-center justify-center gap-3 text-sm text-text-secondary">
      <LoadingSpinner size="sm" className="text-primary" />
      Starting the player
    </div>
  ),
});

function PlayVideoPage() {
  const { videoId } = useParams();
  const { data: videoData, loading, error } = useVideoById(videoId);

  const isLoading = !!videoId && (loading || (!videoData && !error));

  if (isLoading) {
    return (
      <div className="motion-enter flex h-64 items-center gap-3 text-sm text-text-secondary">
        <LoadingSpinner size="sm" className="text-primary" />
        Loading video
      </div>
    );
  }

  if (!videoData) {
    return (
      <div className="space-y-3">
        <h1 className="text-[20px] leading-7 font-medium">
          {error ? "This video could not be loaded" : "No video here"}
        </h1>
        <p className="text-sm leading-6 text-text-secondary">
          {error
            ? "Check that you are signed in to the account that made it, then reload."
            : "Open a video from your list to play it."}
        </p>
        <Link
          href="/dashboard/videos"
          className="press group inline-flex h-8 items-center gap-2 rounded-md text-sm text-text-secondary hover:text-foreground"
        >
          <ArrowLeft
            className="size-4 transition-transform duration-200 ease-fluid group-hover:-translate-x-0.5"
            strokeWidth={1.5}
          />
          Back to videos
        </Link>
      </div>
    );
  }

  return (
    <div className="motion-enter space-y-6">
      <div>
        <Link
          href="/dashboard/videos"
          className="press group -ml-2 inline-flex h-8 items-center gap-2 rounded-md px-2 text-sm text-text-secondary hover:bg-surface-raised hover:text-foreground"
        >
          <ArrowLeft
            className="size-4 transition-transform duration-200 ease-fluid group-hover:-translate-x-0.5"
            strokeWidth={1.5}
          />
          Back to videos
        </Link>
        <SectionHeader
          className="mt-2"
          title={videoData.title || "Untitled"}
          meta={`${videoData.video_style || "Style not set"} · 720 × 1280`}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="overflow-hidden rounded-lg border border-border bg-video-frame">
          <RemotionPlayer videoData={videoData} />
        </div>

        <div className="xl:sticky xl:top-6 xl:self-start">
          <VideoInfo videoData={videoData} />
        </div>
      </div>
    </div>
  );
}

export default React.memo(PlayVideoPage);
