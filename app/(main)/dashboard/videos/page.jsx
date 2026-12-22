"use client";
import React, {
  useState,
  useMemo,
  useCallback,
  useDeferredValue,
  useTransition,
} from "react";
import Link from "next/link";
import { useSupabaseQuery, useSupabaseMutation } from "@/hooks/use-supabase";
import { usePerformance } from "@/hooks/use-performance";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useInfiniteLoader } from "@/hooks/use-infinite-loader";
import { supabaseService } from "@/lib/supabase-service";
import { useAuthContext } from "@/app/providers";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import SectionHeader from "@/components/ui/section-header";
import Badge from "@/components/ui/badge";
import { Play, Trash2, AlertTriangle, Search } from "lucide-react";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import ConfirmDialog, {
  useConfirmDialog,
} from "@/components/ui/confirm-dialog";
import { cn } from "@/lib/utils";
import { formatDuration, videoFacts, videoStatus } from "@/lib/video-meta";
import { VIDEO_STYLES } from "@/lib/creation-options";

// Cards appear a page at a time; this is how many exist in the DOM at once.
const PAGE_SIZE = 24;

// Memoized Video Card Component
const VideoCard = React.memo(({ video, onDeleteClick }) => {
  // One cached read of the row instead of four separate derivations per render
  const facts = videoFacts(video);
  const status = videoStatus(video);

  return (
    <Card className="group/vid flex h-full flex-col overflow-hidden transition-transform duration-[280ms] ease-fluid hover:-translate-y-0.5">
      {facts.thumbnail ? (
        <div className="relative aspect-[9/16] w-full shrink-0 overflow-hidden border-b border-border bg-video-frame">
          {/* Frames live on the image host, whose hosts are not known at build time */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={facts.thumbnail}
            alt={video.title || "Video thumbnail"}
            className="h-full w-full object-cover transition-transform duration-[400ms] ease-fluid group-hover/vid:scale-[1.03]"
            loading="lazy"
            decoding="async"
            fetchPriority="low"
          />
        </div>
      ) : (
        <div className="relative flex aspect-[9/16] w-full shrink-0 items-end justify-center overflow-hidden border-b border-border bg-video-frame pb-6">
          <span className="font-mono text-xs tabular text-text-muted">
            no frame yet
          </span>
        </div>
      )}
      <CardHeader className="flex-none gap-1 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <CardTitle className="line-clamp-2 text-sm">
              {video.title || "Untitled video"}
            </CardTitle>
            <CardDescription className="line-clamp-1 text-xs">
              {video.topic}
            </CardDescription>
          </div>
          <Badge variant={status.tone}>{status.label}</Badge>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-end gap-3 px-4 pb-4">
        <p className="font-mono text-xs tabular text-text-muted">
          {formatDuration(facts.duration)} · {facts.style}
        </p>

        <div className="flex gap-2">
          {facts.ready ? (
            <Button size="sm" variant="outline" className="flex-1" asChild>
              <Link href={`/dashboard/videos/play/${video.id}`}>
                <Play className="size-4" strokeWidth={1.5} />
                Play
              </Link>
            </Button>
          ) : null}
          <button
            type="button"
            onClick={() => onDeleteClick(video)}
            aria-label={`Delete ${video.title || "video"}`}
            className={cn(
              "press hit-pad flex size-8 shrink-0 items-center justify-center rounded-md text-text-muted",
              "hover:bg-destructive/10 hover:text-destructive",
            )}
          >
            <Trash2 className="size-4" strokeWidth={1.5} />
          </button>
        </div>
      </CardContent>
    </Card>
  );
});

VideoCard.displayName = "VideoCard";

function VideosPage() {
  const { measureAsync } = usePerformance("VideosPage");
  const { user } = useAuthContext();
  const { addToast } = useToast();
  const deleteDialog = useConfirmDialog();
  const openDeleteDialog = deleteDialog.open;
  const closeDeleteDialog = deleteDialog.close;
  const [deleting, setDeleting] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [styleFilter, setStyleFilter] = useState("all");

  // Two stages between typing and filtering. The debounce stops the filter
  // running on every keystroke; the deferred value keeps the keystroke itself
  // painting at full priority, so the field never stutters on a big library.
  const settledSearch = useDebouncedValue(searchTerm, 200);
  const deferredSearch = useDeferredValue(settledSearch);
  const searchPending = deferredSearch !== settledSearch;

  // Changing a dropdown is not urgent compared to what the user just tapped,
  // so React may keep showing the old grid while it builds the new one.
  const [isFiltering, startFilterTransition] = useTransition();
  const gridStale = searchPending || isFiltering;

  // Get videos for the current user
  const {
    data: videos,
    loading: videosLoading,
    error,
  } = useSupabaseQuery(
    () => (user?._id ? supabaseService.getUserVideos(user._id) : []),
    [user?._id],
    {
      cacheTime: 2 * 60 * 1000, // 2 minutes
      staleTime: 1 * 60 * 1000, // 1 minute
    },
  );

  // Delete mutation
  const deleteVideo = useSupabaseMutation(
    supabaseService.deleteVideoData.bind(supabaseService),
    {
      onSuccess: () => {
        // Invalidate and refetch videos after successful deletion
        // The query will automatically refetch, no need for page reload
      },
      onError: (error) => {
        addToast("That video could not be deleted", "error");
      },
    },
  );

  // Filtered videos based on search and filters. Rows are read straight from
  // the query result - the derived facts each filter needs are cached per row,
  // so there is no point copying the whole list into new objects first.
  const filteredVideos = useMemo(() => {
    if (!Array.isArray(videos)) return [];
    const term = deferredSearch.trim().toLowerCase();

    return videos.filter((video) => {
      const { ready, style } = videoFacts(video);

      // Status filter
      if (statusFilter === "ready" && !ready) return false;
      if (statusFilter === "processing" && ready) return false;

      // Style filter
      if (styleFilter !== "all" && style !== styleFilter) return false;

      // Search filter
      if (!term) return true;
      return (
        video.title?.toLowerCase().includes(term) ||
        video.topic?.toLowerCase().includes(term) ||
        video.script?.toLowerCase().includes(term)
      );
    });
  }, [videos, deferredSearch, statusFilter, styleFilter]);

  const librarySize = useMemo(
    () => (Array.isArray(videos) ? videos.length : 0),
    [videos],
  );

  // Pagination: only a page of cards is in the DOM until the sentinel scrolls in
  const {
    visible: visibleVideos,
    hasMore,
    loaded: loadedCount,
    total: shownCount,
    sentinelRef,
  } = useInfiniteLoader(filteredVideos, { pageSize: PAGE_SIZE });

  const handleDeleteClick = useCallback(
    (video) => openDeleteDialog(video),
    [openDeleteDialog],
  );

  const videoToDelete = deleteDialog.payload;
  const mutateDelete = deleteVideo.mutate;

  const handleDeleteConfirm = useCallback(async () => {
    if (!videoToDelete || !user) return;

    setDeleting(true);
    try {
      await measureAsync("video-deletion", () =>
        mutateDelete({
          videoId: videoToDelete.id,
          userId: user._id || user.supabaseId,
        }),
      );
      addToast("Video deleted", "success");
      closeDeleteDialog();
    } catch (error) {
      addToast("That video could not be deleted", "error");
    } finally {
      setDeleting(false);
    }
  }, [
    videoToDelete,
    closeDeleteDialog,
    user,
    mutateDelete,
    measureAsync,
    addToast,
  ]);

  if (videosLoading) {
    return (
      <div className="motion-enter flex min-h-[400px] items-center gap-3 text-sm text-text-secondary">
        <LoadingSpinner className="text-primary" />
        Loading videos
      </div>
    );
  }

  if (!user) {
    return (
      <div className="py-8 text-center">
        <h2 className="text-[20px] leading-7 font-medium">
          Sign in to see your videos
        </h2>
      </div>
    );
  }

  if (error) {
    return (
      <Card className="p-6">
        <div className="flex items-start gap-3">
          <AlertTriangle
            className="mt-0.5 size-4 shrink-0 text-warning"
            strokeWidth={1.5}
          />
          <div>
            <h2 className="text-[15px] font-medium leading-5">
              Your videos could not be loaded
            </h2>
            <p className="mt-1 text-sm leading-6 text-text-secondary">
              {error.message}
            </p>
            <Button
              onClick={() => window.location.reload()}
              variant="outline"
              size="sm"
              className="mt-4"
            >
              Try again
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <div>
      <SectionHeader
        title="Videos"
        subtitle="Every render you have started, newest first"
        actions={
          <Button asChild>
            <Link href="/dashboard/create">New video</Link>
          </Button>
        }
      />

      <div className="mt-8">
        {/* Search and Filters */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted"
              strokeWidth={1.5}
            />
            <Input
              type="search"
              placeholder="Search title, topic or script"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex shrink-0 gap-2">
            <div className="w-[152px]">
              <Select
                aria-label="Status"
                value={statusFilter}
                onChange={(e) =>
                  startFilterTransition(() => setStatusFilter(e.target.value))
                }
              >
                <option value="all">All status</option>
                <option value="ready">Ready</option>
                <option value="processing">Rendering</option>
              </Select>
            </div>
            <div className="w-[152px]">
              <Select
                aria-label="Visual style"
                value={styleFilter}
                onChange={(e) =>
                  startFilterTransition(() => setStyleFilter(e.target.value))
                }
              >
                <option value="all">All styles</option>
                {VIDEO_STYLES.map((style) => (
                  <option key={style.name} value={style.name}>
                    {style.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </div>

        {searchTerm || statusFilter !== "all" || styleFilter !== "all" ? (
          <div className="mt-3 flex items-center gap-3">
            <p
              className="font-mono text-xs tabular text-text-muted"
              aria-live="polite"
            >
              {shownCount} of {librarySize} shown
              {gridStale ? " …" : ""}
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchTerm("");
                startFilterTransition(() => {
                  setStatusFilter("all");
                  setStyleFilter("all");
                });
              }}
              className="press rounded-sm text-xs text-text-secondary underline-offset-4 hover:text-foreground hover:underline"
            >
              Clear
            </button>
          </div>
        ) : null}

        <div className="mt-6">
          {filteredVideos.length === 0 ? (
            <div className="motion-enter rounded-lg border border-dashed border-border p-8">
              <p className="font-mono text-xs tabular text-text-muted">
                0 videos
              </p>
              <h3 className="mt-3 text-[15px] font-medium leading-5">
                {librarySize === 0
                  ? "Nothing rendered yet"
                  : "No videos match this filter"}
              </h3>
              <p className="mt-1 max-w-[38rem] text-sm leading-6 text-text-secondary">
                {librarySize === 0
                  ? "Write a topic and two drafts come back before the render starts."
                  : "Widen the status or style filter to see the rest of them."}
              </p>
              {librarySize === 0 ? (
                <Button asChild size="sm" className="mt-4">
                  <Link href="/dashboard/create">New video</Link>
                </Button>
              ) : null}
            </div>
          ) : (
            /* The grid keeps its size while a transition renders so cards do
               not jump a frame early */
            <div
              className={`motion-enter grid grid-cols-2 gap-5 lg:grid-cols-3 2xl:grid-cols-4 transition-opacity duration-[160ms] ease-out-quart ${
                gridStale ? "opacity-60" : "opacity-100"
              }`}
            >
              {visibleVideos.map((video) => (
                <div
                  key={video.id || `video-${video.title}`}
                  className="h-full"
                >
                  <VideoCard video={video} onDeleteClick={handleDeleteClick} />
                </div>
              ))}
            </div>
          )}

          {hasMore ? (
            /* Sentinel a page away from the viewport, so the next page is
               already there by the time the scroll reaches it */
            <div
              ref={sentinelRef}
              className="flex h-12 items-center justify-center font-mono text-xs tabular text-text-muted"
            >{`${loadedCount} of ${shownCount} cards`}</div>
          ) : null}
        </div>
      </div>

      <ConfirmDialog
        dialog={deleteDialog}
        icon={<AlertTriangle className="size-4" strokeWidth={1.5} />}
        title="Delete this video"
        description={`\u201C${videoToDelete?.title || "Untitled video"}\u201D and its render are removed for good.`}
        busy={deleting}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}

export default React.memo(VideosPage);
