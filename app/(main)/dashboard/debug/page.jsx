"use client";
import React, { useCallback, useMemo, useRef } from "react";
import { useSupabaseQuery } from "@/hooks/use-supabase";
import { useVirtualWindow } from "@/hooks/use-virtual-window";
import { supabaseService } from "@/lib/supabase-service";
import { useAuthContext } from "@/app/providers";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Badge from "@/components/ui/badge";
import SectionHeader from "@/components/ui/section-header";
import StatCard from "@/components/ui/stat-card";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import { RefreshCw } from "lucide-react";

const shortId = (value) =>
  value && typeof value === "string" && value.length > 12
    ? `${value.slice(0, 8)}…${value.slice(-4)}`
    : value || "none";

// Virtualized rows are a fixed height so the window math stays exact.
const ROW_HEIGHT = 56;

// A shared empty array keeps the memos downstream from these queries from
// recomputing on every render while the query has no result yet.
const EMPTY = [];

const formatDate = (value) => {
  if (!value) return "no date";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "no date";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

function DebugPage() {
  const { user } = useAuthContext();

  const allVideosQuery = useSupabaseQuery(
    () => supabaseService.getAllVideos(),
    [],
  );
  const allUsersQuery = useSupabaseQuery(
    () => supabaseService.getAllUsers(),
    [],
  );
  const byIdQuery = useSupabaseQuery(
    () => (user?._id ? supabaseService.getUserVideos(user._id) : []),
    [user?._id],
  );
  const byEmailQuery = useSupabaseQuery(
    () => (user?.email ? supabaseService.getVideosByEmail(user.email) : []),
    [user?.email],
  );
  const analysisQuery = useSupabaseQuery(
    () => supabaseService.getDetailedAnalysis(),
    [],
  );

  const refetchVideos = allVideosQuery.refetch;
  const refetchUsers = allUsersQuery.refetch;
  const refetchById = byIdQuery.refetch;
  const refetchByEmail = byEmailQuery.refetch;
  const refetchAnalysis = analysisQuery.refetch;

  // The query objects are rebuilt each render but their refetch functions are
  // stable, so the callback only changes when a query key does.
  const refetchAll = useCallback(() => {
    [
      refetchVideos,
      refetchUsers,
      refetchById,
      refetchByEmail,
      refetchAnalysis,
    ].forEach((refetch) => refetch?.());
  }, [
    refetchVideos,
    refetchUsers,
    refetchById,
    refetchByEmail,
    refetchAnalysis,
  ]);

  const videosArray = Array.isArray(allVideosQuery.data)
    ? allVideosQuery.data
    : EMPTY;
  const usersArray = Array.isArray(allUsersQuery.data)
    ? allUsersQuery.data
    : EMPTY;
  const byIdArray = Array.isArray(byIdQuery.data) ? byIdQuery.data : EMPTY;
  const byEmailArray = Array.isArray(byEmailQuery.data)
    ? byEmailQuery.data
    : EMPTY;
  const analysis = analysisQuery.data;

  const isLoading =
    allVideosQuery.loading ||
    allUsersQuery.loading ||
    byIdQuery.loading ||
    byEmailQuery.loading ||
    analysisQuery.loading;

  // Only the rows near the viewport are in the DOM however large video_data is
  const allRowsRef = useRef(null);
  const { start, end, padTop, padBottom } = useVirtualWindow(allRowsRef, {
    count: videosArray.length,
    itemHeight: ROW_HEIGHT,
    overscan: 6,
  });

  // A Set turns the "is this row also found by id" test from a scan of the
  // other result into a lookup.
  const asList = useMemo(() => {
    const seen = new Set(byIdArray.map((row) => row.id));
    return [...byIdArray, ...byEmailArray.filter((row) => !seen.has(row.id))];
  }, [byIdArray, byEmailArray]);

  if (!user) {
    return (
      <Card className="p-6">
        <h1 className="text-[20px] leading-7 font-medium text-foreground">
          Sign in to read the database
        </h1>
        <p className="mt-1 text-sm text-text-secondary">
          Debug compares your session with what Supabase returns for it.
        </p>
      </Card>
    );
  }

  const account = [
    { label: "User id", value: user._id, mono: true },
    { label: "Email", value: user.email, mono: true },
    { label: "Name", value: user.name || user.displayName },
    { label: "Credits", value: user.credits },
    { label: "Picture", value: shortId(user.pictureURL), mono: true },
  ];

  return (
    <div className="motion-enter space-y-6">
      <SectionHeader
        title="Database debug"
        subtitle="What the app reads back from Supabase for this session"
        meta={`${videosArray.length} rows in video_data · ${usersArray.length} in users`}
        actions={
          <Button variant="outline" onClick={refetchAll} disabled={isLoading}>
            {isLoading ? (
              <RefreshCw className="size-4 animate-spin" strokeWidth={1.5} />
            ) : (
              <RefreshCw className="size-4" strokeWidth={1.5} />
            )}
            Reload queries
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Users"
          value={isLoading ? "—" : usersArray.length}
          change="rows in users"
        />
        <StatCard
          label="Videos"
          value={isLoading ? "—" : videosArray.length}
          change="rows in video_data"
        />
        <StatCard
          label="By user id"
          value={isLoading ? "—" : byIdArray.length}
          change={byIdArray.length ? "uid matched" : "no uid matched"}
        />
        <StatCard
          label="By email"
          value={isLoading ? "—" : byEmailArray.length}
          change={
            byEmailArray.length === byIdArray.length
              ? "same as by id"
              : `${Math.abs(byEmailArray.length - byIdArray.length)} different`
          }
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-[15px] leading-5 font-medium text-foreground">
            Session
          </h2>
          <dl className="mt-3 divide-y divide-border">
            {account.map((row) => (
              <div
                key={row.label}
                className="flex items-baseline justify-between gap-4 py-2.5"
              >
                <dt className="shrink-0 text-xs text-text-muted">
                  {row.label}
                </dt>
                <dd
                  className={
                    row.mono
                      ? "min-w-0 truncate font-mono text-xs tabular text-foreground"
                      : "min-w-0 truncate text-sm text-foreground"
                  }
                >
                  {row.value || "not set"}
                </dd>
              </div>
            ))}
          </dl>
        </Card>

        <Card className="p-5">
          <h2 className="text-[15px] leading-5 font-medium text-foreground">
            Referential integrity
          </h2>
          {analysis ? (
            <dl className="mt-3 divide-y divide-border">
              {[
                {
                  label: "Valid uid",
                  value: analysis.videosWithValidUid,
                  tone: "success",
                },
                {
                  label: "Invalid uid",
                  value: analysis.videosWithInvalidUid,
                  tone: "warning",
                },
                {
                  label: "Orphaned",
                  value: analysis.orphanedVideos,
                  tone: "warning",
                },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between gap-4 py-2.5"
                >
                  <dt className="text-xs text-text-muted">{row.label}</dt>
                  <dd className="flex items-center gap-3">
                    <span className="font-mono text-sm tabular text-foreground">
                      {row.value}
                    </span>
                    <Badge
                      variant={row.value === 0 ? "success" : row.tone}
                      dot={row.value !== 0}
                    >
                      {row.value === 0 ? "clean" : "check"}
                    </Badge>
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="mt-3 flex items-center gap-2 text-sm text-text-secondary">
              {isLoading ? (
                <>
                  <LoadingSpinner size="sm" className="text-primary" />
                  Analysing rows
                </>
              ) : (
                "Analysis could not run"
              )}
            </p>
          )}
        </Card>
      </div>

      <Card className="p-5">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-[15px] leading-5 font-medium text-foreground">
            Your videos
          </h2>
          <p className="font-mono text-xs tabular text-text-muted">
            {byIdArray.length} by id · {byEmailArray.length} by email
          </p>
        </div>

        {asList.length === 0 ? (
          <p className="mt-4 text-sm text-text-secondary">
            Neither lookup returned a row for this session.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-border rounded-md border border-border">
            {asList.map((video) => {
              const audioDone = Boolean(video.audio_url || video.audioURL);
              return (
                <li
                  key={video.id}
                  className="flex min-h-14 items-center gap-4 px-4 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-foreground">
                      {video.title || "Untitled"}
                    </p>
                    <p className="mt-0.5 truncate font-mono text-xs tabular text-text-muted">
                      {shortId(video.uid)} · {formatDate(video.created_at)} ·{" "}
                      {video.topic || "no topic"}
                    </p>
                  </div>
                  <Badge variant={audioDone ? "success" : "warning"}>
                    {audioDone ? "Audio" : "No audio"}
                  </Badge>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card className="p-5">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-[15px] leading-5 font-medium text-foreground">
            Every video row
          </h2>
          <p className="font-mono text-xs tabular text-text-muted">
            {videosArray.length} rows
          </p>
        </div>

        {videosArray.length === 0 ? (
          <p className="mt-4 text-sm text-text-secondary">
            video_data returned nothing, which usually means the table is empty
            or row-level security is blocking the read.
          </p>
        ) : (
          <ul
            ref={allRowsRef}
            className="scroll-contained mt-3 max-h-[480px] overflow-y-auto rounded-md border border-border"
          >
            {padTop > 0 ? (
              <li aria-hidden="true" style={{ height: padTop }} />
            ) : null}
            {videosArray.slice(start, end).map((video) => (
              <li
                key={video.id}
                className="flex items-center gap-4 px-4"
                style={{ height: ROW_HEIGHT }}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-foreground">
                    {video.title || "Untitled"}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-xs tabular text-text-muted">
                    uid {shortId(video.uid)} · {formatDate(video.created_at)} ·{" "}
                    {video.video_style || "style not set"}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-xs tabular text-text-muted">
                  {video.uid === user._id ? "yours" : "other"}
                </span>
              </li>
            ))}
            {padBottom > 0 ? (
              <li aria-hidden="true" style={{ height: padBottom }} />
            ) : null}
          </ul>
        )}
      </Card>
    </div>
  );
}

export default DebugPage;
