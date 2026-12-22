"use client";
import React, { useState } from "react";
import { Player } from "@remotion/player";
import RemotionComposition from "@/app/(main)/_components/RemotionComposition";
import { useVideoPerformance } from "@/hooks/use-video-performance";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import SpeedControl from "@/components/ui/speed-control";
import { estimateVideoDuration } from "@/lib/video-meta";

const FPS = 30;

function RemotionPlayer({ videoData }) {
  const [error, setError] = useState(null);
  const [playbackRate, setPlaybackRate] = useState(1);

  // Preloads the audio and images so the first frames are not blank
  const { preloadProgress, audio } = useVideoPerformance(videoData);

  // The played back audio sets the length once it reports; until then the player
  // uses the same estimate the videos list shows, so both always agree
  const audioFrames = audio?.duration ? Math.ceil(audio.duration * FPS) : 0;
  const durationInFrames =
    audioFrames || estimateVideoDuration(videoData) * FPS;

  // Show error state if there's an error
  if (error) {
    return (
      <div className="flex h-64 items-center justify-center rounded-lg bg-video-frame">
        <p className="text-sm text-text-secondary">{error}</p>
      </div>
    );
  }

  return (
    <div className="relative w-full">
      <Player
        component={RemotionComposition}
        durationInFrames={durationInFrames}
        compositionWidth={720}
        compositionHeight={1280}
        fps={FPS}
        controls
        data-remotion-player="true"
        style={{
          width: "100%",
          maxWidth: "100%",
          height: "auto",
          maxHeight: "80vh",
          aspectRatio: "9/16",
        }}
        inputProps={{
          videoData,
        }}
        // Preload the composition for instant display
        preload="auto"
        // Start paused to avoid autoplay issues
        autoPlay={false}
        // Add error boundary for Remotion errors
        onError={() => {
          setError("The player hit an error. Reload to try again.");
        }}
        // Optimize for faster audio start
        // The first frames are still assembling, so the spinner eases in
        // instead of punching the frame out
        renderLoading={() => (
          <div className="fade-in flex h-full items-center justify-center bg-video-frame">
            <LoadingSpinner size="sm" className="text-primary" />
          </div>
        )}
        // Add performance optimizations
        showVolumeControls={true}
        allowFullscreen={true}
        clickToPlay={true}
        // Playback speed
        playbackRate={playbackRate}
        // Reduce unnecessary re-renders
        key={videoData?.audioURL || "player"}
      />
      {/* While the narration is still downloading the player runs on the estimate */}
      {!audioFrames && preloadProgress > 0 && preloadProgress < 100 && (
        <div className="materialize pointer-events-none absolute left-3 top-3 z-10 rounded-md bg-black/55 px-2 py-1 font-mono text-[11px] tabular text-white/85 backdrop-blur-sm">
          Preparing {Math.round(preloadProgress)}%
        </div>
      )}
      {/* Playback speed controls - position just left of fullscreen icon */}
      <div className="pointer-events-none absolute bottom-8 right-10 z-10">
        <SpeedControl
          className="pointer-events-auto"
          value={playbackRate}
          onChange={setPlaybackRate}
        />
      </div>
    </div>
  );
}

export default RemotionPlayer;
