"use client";
import React, { useCallback, useMemo, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Topic from "../topic";
import VideoStyle from "../../_components/VideoStyle";
import Voice from "../videos/Voice";
import Captions from "../videos/Captions";
import { Button } from "../../../../components/ui/button";
import Preview from "../../_components/Preview";
import { useAuthContext } from "@/app/providers";
import { useSupabaseMutation } from "@/hooks/use-supabase";
import { supabaseService } from "@/lib/supabase-service";
import { useToast } from "@/components/ui/toast";
import { FormProgress } from "@/components/ui/progress-bar";
import { useKeyboardShortcuts } from "@/hooks/use-keyboard-shortcuts";
import { LoadingOverlay } from "@/components/ui/loading-overlay";
import { apiFetch, describeApiError } from "@/lib/api-client";
import { Loader2 } from "lucide-react";

function CreateNewVideo() {
  const [formData, setFormData] = useState({
    title: "",
    topic: "",
    script: "",
    videoStyle: "",
    voice: "",
    caption: { style: "" },
  });
  const [generatedVideoData, setGeneratedVideoData] = useState(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const { mutate: CreateVideoData, loading: createVideoLoading } =
    useSupabaseMutation(supabaseService.createVideoData.bind(supabaseService));
  const { user } = useAuthContext();
  const router = useRouter();
  const { addToast } = useToast();

  // Prefetch videos page for instant navigation
  useEffect(() => {
    router.prefetch("/dashboard/videos");
  }, [router]);

  // Keyboard shortcuts
  const formComplete = useMemo(
    () =>
      !!(
        formData?.title?.trim() &&
        formData?.topic?.trim() &&
        formData?.script?.trim() &&
        formData?.videoStyle?.trim() &&
        formData?.voice?.trim() &&
        formData?.caption?.style?.trim()
      ),
    [formData],
  );

  // Functional update, so this never has to be rebuilt when the form changes -
  // which is what lets the pickers below stay memoized while a field is typing.
  const onHandleInputChange = useCallback((fieldName, fieldValue) => {
    setFormData((prev) => ({ ...prev, [fieldName]: fieldValue }));
  }, []);

  // Handle video download
  const handleDownload = useCallback(
    async (videoData) => {
      if (!videoData || !videoData._id) {
        return;
      }

      setIsDownloading(true);
      try {
        // Confirm the row is finished from the server's copy of it
        const fetched = await apiFetch("/api/get-video-data", {
          method: "POST",
          body: { videoId: videoData._id },
        });

        const actualVideoData = fetched?.videoData;
        if (!actualVideoData) {
          addToast("That video is no longer available", "error");
          return;
        }
        if (actualVideoData.status !== "ready") {
          addToast("Still rendering, try again in a moment", "error");
          return;
        }

        // Only the id is sent: the server renders from the row it owns, so a
        // tampered payload cannot put someone else's media in this file
        const response = await apiFetch("/api/export-video", {
          method: "POST",
          body: { videoData: { id: actualVideoData.id ?? videoData._id } },
          raw: true,
        });

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${actualVideoData.title || "video"}-${Date.now()}.mp4`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);

        addToast("MP4 downloaded", "success", 3000);
      } catch (error) {
        console.error("Download failed:", error?.code || error?.message);
        addToast(describeApiError(error, "The render did not finish"), "error");
      } finally {
        setIsDownloading(false);
      }
    },
    [addToast],
  );

  const GenerateVideo = useCallback(async () => {
    // Check if user exists and has required properties
    if (!user) {
      return;
    }

    // Check if user has a valid ID
    if (!user._id || typeof user._id !== "string" || user._id.trim() === "") {
      return;
    }

    // Additional validation for Supabase UUID format
    if (!user._id || user._id.length < 20) {
      return;
    }

    if (!formData?.title?.trim()) {
      addToast("Add a title", "error");
      return;
    }

    if (!formData?.topic?.trim()) {
      addToast("Add a topic", "error");
      return;
    }

    if (!formData?.script?.trim()) {
      addToast("Pick one of the drafts", "error");
      return;
    }

    if (!formData?.videoStyle?.trim()) {
      addToast("Pick a visual style", "error");
      return;
    }

    if (!formData?.voice?.trim()) {
      addToast("Pick a voice", "error");
      return;
    }

    if (!formData?.caption?.style?.trim()) {
      addToast("Pick a caption style", "error");
      return;
    }

    try {
      const userId = user._id;

      if (!userId) {
        return;
      }

      // Additional validation for userId
      if (typeof userId !== "string" || userId.trim() === "") return;

      // Validate form data is not empty
      if (!formData.title?.trim()) {
        return;
      }

      if (!formData.topic?.trim()) {
        return;
      }

      if (!formData.script?.trim()) {
        return;
      }

      if (!formData.videoStyle?.trim()) {
        return;
      }

      if (!formData.voice?.trim()) {
        return;
      }

      // First, create the video record in Supabase
      const videoRecordId = await CreateVideoData({
        title: formData.title.trim(),
        topic: formData.topic.trim(),
        script: formData.script.trim(),
        videoStyle: formData.videoStyle.trim(),
        caption: formData.caption || {},
        voice: formData.voice.trim(),
        userEmail: (
          user?.email ||
          user?.name ||
          user?.displayName ||
          "unknown"
        ).trim(),
        createdBy: (
          user?.email ||
          user?.name ||
          user?.displayName ||
          "unknown"
        ).trim(),
      });

      await apiFetch("/api/generate-video-data", {
        method: "POST",
        // userId/userEmail are gone: the server takes the identity from the
        // verified token, which is the only thing it trusts
        body: {
          ...formData,
          videoRecordId,
        },
      });

      // Store the generated video data for download
      // Note: This is just the metadata, the actual video generation happens in the background
      setGeneratedVideoData({
        _id: videoRecordId,
        images: formData.images || [],
        audioURL: formData.audioURL,
        captionJson: formData.captionJson,
        script: formData.script,
        videoStyle: formData.videoStyle,
        voice: formData.voice,
        caption: formData.caption,
        status: "generating", // Initial status, will be updated by the API
      });

      // Show success toast with instant navigation hint
      addToast("Rendering started", "success", 1500);

      // Redirect to videos page immediately after successful generation
      // Use replace for instant navigation (no back button)
      router.replace("/dashboard/videos", { scroll: false });
    } catch (error) {
      // Show error toast
      addToast(describeApiError(error, "The render could not start"), "error");
    }
  }, [user, formData, addToast, CreateVideoData, router]);

  const requestGenerate = useCallback(() => {
    if (formComplete && !createVideoLoading) {
      GenerateVideo();
    }
  }, [formComplete, createVideoLoading, GenerateVideo]);

  useKeyboardShortcuts({ onGenerateVideo: requestGenerate });

  return (
    <div>
      {/* Simple Page Header */}
      <div className="motion-enter mb-8">
        <h1 className="text-[28px] leading-9 font-medium tracking-[-0.015em] text-foreground">
          New video
        </h1>
        <p className="mt-1 text-sm leading-5 text-text-secondary">
          A topic, a look and a voice, then the render
        </p>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        {/* Left Column - Main Form */}
        <div className="min-w-0 space-y-4">
          {/* Project Title Card */}
          <section
            className="motion-enter rounded-lg border border-border bg-card p-5"
            style={{ animationDelay: "40ms" }}
          >
            <StepHeading
              index="01"
              title="Project details"
              hint="Topic and draft"
            />
            <Topic
              onHandleInputChange={onHandleInputChange}
              currentTopic={formData?.topic}
            />
          </section>

          {/* Video Style Card */}
          <section
            className="motion-enter rounded-lg border border-border bg-card p-5"
            style={{ animationDelay: "100ms" }}
          >
            <StepHeading
              index="02"
              title="Visual style"
              hint="Sets every scene"
            />
            <VideoStyle
              value={formData.videoStyle}
              onHandleInputChange={onHandleInputChange}
              videoData={generatedVideoData}
              onDownload={handleDownload}
            />
          </section>

          {/* Voice & Captions Card */}
          <section
            className="motion-enter rounded-lg border border-border bg-card p-5"
            style={{ animationDelay: "160ms" }}
          >
            <StepHeading
              index="03"
              title="Audio and text"
              hint="Voice and captions"
            />
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <Voice
                value={formData.voice}
                onHandleInputChange={onHandleInputChange}
              />
              <Captions
                value={formData.caption?.style}
                onHandleInputChange={onHandleInputChange}
              />
            </div>
          </section>

          {/* Generate Video Button */}
          <div className="flex flex-wrap items-center gap-4">
            <Button
              className="w-full sm:w-auto"
              size="lg"
              onClick={GenerateVideo}
              disabled={!formComplete || createVideoLoading}
            >
              {createVideoLoading ? (
                <Loader2 className="size-4 animate-spin" strokeWidth={1.5} />
              ) : null}
              {createVideoLoading ? "Starting render" : "Generate video"}
            </Button>
            <span className="flex items-center gap-1.5 text-xs text-text-muted">
              <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-border bg-surface-raised px-1.5 font-mono text-[11px] text-text-secondary">
                Ctrl
              </kbd>
              <span aria-hidden>&rarr;</span>
              <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-border bg-surface-raised px-1.5 font-mono text-[11px] text-text-secondary">
                Enter
              </kbd>
              from anywhere
            </span>
          </div>
        </div>

        {/* Right Column - Progress & Preview */}
        <div className="min-w-0 space-y-4 xl:col-span-1">
          {/* Progress Card */}
          <section
            className="motion-enter rounded-lg border border-border bg-card p-5 xl:sticky xl:top-6"
            style={{ animationDelay: "120ms" }}
          >
            <h3 className="text-[15px] font-medium leading-5 text-foreground">
              Setup
            </h3>
            <div className="mt-4">
              <FormProgress formData={formData} />
            </div>
          </section>

          {/* Preview Card */}
          <section
            className="motion-enter rounded-lg border border-border bg-card p-5"
            style={{ animationDelay: "180ms" }}
          >
            <h3 className="text-[15px] font-medium leading-5 text-foreground">
              Preview
            </h3>
            <div className="mt-4">
              <Preview
                videoUrl={formData?.previewUrl}
                placeholderImageUrl={
                  Array.isArray(formData?.images)
                    ? formData.images?.[0]
                    : undefined
                }
                selectedVideoStyle={formData?.videoStyle}
                selectedCaption={formData?.caption?.style}
              />
            </div>
            <p className="mt-4 text-xs leading-5 text-text-muted">
              The frame updates with your style and caption choice. The full
              render appears here once it is ready.
            </p>
          </section>
        </div>
      </div>

      <LoadingOverlay
        isVisible={createVideoLoading}
        message="Rendering your short"
      />
    </div>
  );
}

function StepHeading({ index, title, hint }) {
  return (
    <div className="mb-5 flex items-baseline gap-3 border-b border-border pb-4">
      <span className="font-mono text-xs tabular text-text-muted">{index}</span>
      <h2 className="text-[15px] font-medium leading-5 text-foreground">
        {title}
      </h2>
      <span className="ml-auto text-xs text-text-muted">{hint}</span>
    </div>
  );
}

export default CreateNewVideo;
