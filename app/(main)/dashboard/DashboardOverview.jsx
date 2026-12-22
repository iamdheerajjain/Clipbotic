"use client";
import React, { useCallback, useMemo, useState } from "react";
import { useSupabaseQuery, useSupabaseMutation } from "@/hooks/use-supabase";
import { supabaseService } from "@/lib/supabase-service";
import { useAuthContext } from "@/app/providers";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import SectionHeader from "@/components/ui/section-header";
import StatCard from "@/components/ui/stat-card";
import Badge from "@/components/ui/badge";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import { useToast } from "@/components/ui/toast";
import ConfirmDialog, {
  useConfirmDialog,
} from "@/components/ui/confirm-dialog";
import {
  AlertTriangle,
  ArrowRight,
  Clapperboard,
  Play,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import {
  estimateVideoDuration,
  formatDuration,
  isVideoReady,
  videoFacts,
} from "@/lib/video-meta";

const formatTimeAgo = (timestamp) => {
  if (!timestamp) return "unknown";
  const date = new Date(timestamp);
  const diffInSeconds = Math.floor((Date.now() - date.getTime()) / 1000);

  if (diffInSeconds < 60) return "just now";
  if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
  if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
  return `${Math.floor(diffInSeconds / 86400)}d ago`;
};

/** Videos made in the last seven days. */
const countThisWeek = (videos) => {
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  return videos.filter(
    (video) => new Date(video.created_at).getTime() >= weekAgo,
  ).length;
};

/**
 * One row of the recent list. Memoized, and reading its derived facts once, so
 * a re-render of the dashboard (a toast, the delete dialog) leaves the rows it
 * already drew alone.
 */
const RecentVideoRow = React.memo(function RecentVideoRow({ video, onDelete }) {
  const facts = videoFacts(video);

  return (
    <li className="flex h-16 items-center gap-4 px-4 transition-colors duration-200 ease-fluid hover:bg-surface-raised/50">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-foreground">
          {video.title || "Untitled video"}
        </p>
        <p className="mt-0.5 truncate font-mono text-xs tabular text-text-muted">
          {facts.style} · {formatDuration(facts.duration)} ·{" "}
          {formatTimeAgo(video.created_at)}
        </p>
      </div>

      <Badge
        variant={facts.ready ? "success" : "warning"}
        className="w-24 justify-start"
      >
        {facts.ready ? "Ready" : "Rendering"}
      </Badge>

      {facts.ready ? (
        <Link
          href={`/dashboard/videos/play/${video.id}`}
          aria-label={`Play ${video.title || "video"}`}
          className={cn(
            buttonVariants({ variant: "outline", size: "icon-sm" }),
          )}
        >
          <Play className="size-4" strokeWidth={1.5} />
        </Link>
      ) : null}

      <button
        type="button"
        onClick={() => onDelete(video)}
        aria-label={`Delete ${video.title || "video"}`}
        className="press hit-pad flex size-8 shrink-0 items-center justify-center rounded-md text-text-muted hover:bg-destructive/10 hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Trash2 className="size-4" strokeWidth={1.5} />
      </button>
    </li>
  );
});

function DashboardOverview() {
  const { user } = useAuthContext();
  const deleteDialog = useConfirmDialog();
  const openDeleteDialog = deleteDialog.open;
  const closeDeleteDialog = deleteDialog.close;
  const [deleting, setDeleting] = useState(false);
  const { addToast } = useToast();

  // Get videos for the current user
  const {
    data: videos,
    loading,
    error,
  } = useSupabaseQuery(
    () => supabaseService.getUserVideos(user?._id),
    [user?._id],
  );

  // Delete mutation (mutate is stable across renders, so the handlers below are too)
  const { mutate: runDelete } = useSupabaseMutation(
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

  // Ensure videos is always an array, then derive everything from it once.
  // Without this, every re-render (a toast, a dialog opening) walks the whole
  // array four times and re-parses the JSON columns of every row.
  const videosArray = useMemo(
    () => (Array.isArray(videos) ? videos : []),
    [videos],
  );

  const stats = useMemo(() => {
    const totalSeconds = videosArray.reduce(
      (sum, video) => sum + estimateVideoDuration(video),
      0,
    );
    let completed = 0;
    for (const video of videosArray) if (isVideoReady(video)) completed += 1;

    return {
      total: videosArray.length,
      completed,
      processing: videosArray.length - completed,
      recent: videosArray.slice(0, 3),
      thisWeek: countThisWeek(videosArray),
      totalSeconds,
      averageSeconds: videosArray.length
        ? Math.round(totalSeconds / videosArray.length)
        : 0,
    };
  }, [videosArray]);

  const handleDeleteClick = useCallback(
    (video) => openDeleteDialog(video),
    [openDeleteDialog],
  );

  const handleDeleteConfirm = useCallback(async () => {
    if (!deleteDialog.payload || !user) return;

    setDeleting(true);
    try {
      await runDelete({
        videoId: deleteDialog.payload.id,
        userId: user._id || user.supabaseId,
      });
      addToast("Video deleted", "success");
      closeDeleteDialog();
      // Data will be automatically refetched by the query
    } catch (error) {
      addToast("That video could not be deleted", "error");
    } finally {
      setDeleting(false);
    }
  }, [deleteDialog.payload, user, runDelete, addToast, closeDeleteDialog]);

  if (!user) {
    return null;
  }

  // Show loading state
  if (loading) {
    return (
      <div className="space-y-8">
        <SectionHeader
          title="Dashboard"
          subtitle="Everything you have made, newest first"
        />
        <div className="motion-enter flex h-24 items-center gap-3 text-sm text-text-secondary">
          <LoadingSpinner className="text-primary" />
          Loading videos
        </div>
      </div>
    );
  }

  // Show error state
  if (error) {
    return (
      <div className="space-y-8">
        <SectionHeader
          title="Dashboard"
          subtitle="Everything you have made, newest first"
        />
        <Card className="p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="mt-0.5 size-4 shrink-0 text-warning"
              strokeWidth={1.5}
            />
            <div>
              <p className="text-sm text-foreground">
                Your videos could not be loaded.
              </p>
              <p className="mt-1 text-sm text-text-secondary">
                {error.message}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.location.reload()}
                className="mt-4"
              >
                Try again
              </Button>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <SectionHeader
        title="Dashboard"
        subtitle="Everything you have made, newest first"
        meta={`${videosArray.length} ${videosArray.length === 1 ? "project" : "projects"} · 720 × 1280`}
        actions={
          <Button asChild>
            <Link href="/dashboard/create">New video</Link>
          </Button>
        }
      />

      <div className="motion-enter grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Videos"
          value={stats.total}
          change={`${stats.thisWeek} in the last 7 days`}
        />
        <StatCard
          label="Ready to play"
          value={stats.completed}
          change={
            stats.processing
              ? `${stats.processing} still rendering`
              : "every render finished"
          }
        />
        <StatCard
          label="Total runtime"
          value={formatDuration(stats.totalSeconds)}
          change={`${formatDuration(stats.averageSeconds)} per video`}
        />
      </div>

      {/* Recent Videos */}
      <Card className="motion-enter" style={{ animationDelay: "80ms" }}>
        <CardHeader className="flex-row items-center justify-between p-5">
          <CardTitle>Recent</CardTitle>
          <Link
            href="/dashboard/videos"
            className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
          >
            All videos
            <ArrowRight className="size-4" strokeWidth={1.5} />
          </Link>
        </CardHeader>

        <CardContent className="px-5 pb-5">
          {stats.recent.length === 0 ? (
            <div className="flex flex-col items-start gap-4 rounded-md border border-dashed border-border p-6">
              <Clapperboard
                className="size-5 text-text-muted"
                strokeWidth={1.5}
              />
              <div>
                <p className="text-sm text-foreground">No videos yet</p>
                <p className="mt-1 text-sm text-text-secondary">
                  Write a topic and two drafts come back.
                </p>
              </div>
              <Button asChild size="sm">
                <Link href="/dashboard/create">New video</Link>
              </Button>
            </div>
          ) : (
            <ul className="divide-y divide-border rounded-md border border-border">
              {stats.recent.map((video) => (
                <RecentVideoRow
                  key={video.id}
                  video={video}
                  onDelete={handleDeleteClick}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        dialog={deleteDialog}
        icon={<AlertTriangle className="size-4" strokeWidth={1.5} />}
        title="Delete this video"
        description={`\u201C${deleteDialog.payload?.title || "Untitled video"}\u201D and its render are removed for good.`}
        busy={deleting}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}

export default DashboardOverview;
