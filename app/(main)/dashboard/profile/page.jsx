"use client";
import React, { useMemo, useState } from "react";
import { useAuthContext } from "@/app/providers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import SectionHeader from "@/components/ui/section-header";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import { useToast } from "@/components/ui/toast";
import { useSupabaseQuery } from "@/hooks/use-supabase";
import { supabaseService } from "@/lib/supabase-service";
import { estimateVideoDuration, formatRuntime } from "@/lib/video-meta";
import { haptic } from "@/lib/fluid-motion";
import Image from "next/image";

const locations = [
  "United States",
  "Canada",
  "United Kingdom",
  "Germany",
  "France",
  "Australia",
  "Japan",
  "India",
  "Brazil",
  "Mexico",
  "South Africa",
  "Singapore",
  "Other",
];

const timezones = [
  { value: "America/New_York", label: "Eastern Time (ET)" },
  { value: "America/Chicago", label: "Central Time (CT)" },
  { value: "America/Denver", label: "Mountain Time (MT)" },
  { value: "America/Los_Angeles", label: "Pacific Time (PT)" },
  { value: "America/Anchorage", label: "Alaska Time (AKT)" },
  { value: "Pacific/Honolulu", label: "Hawaii Time (HST)" },
  { value: "Europe/London", label: "Greenwich Mean Time (GMT)" },
  { value: "Europe/Paris", label: "Central European Time (CET)" },
  { value: "Europe/Berlin", label: "Central European Time (CET)" },
  { value: "Europe/Moscow", label: "Moscow Time (MSK)" },
  { value: "Asia/Tokyo", label: "Japan Standard Time (JST)" },
  { value: "Asia/Shanghai", label: "China Standard Time (CST)" },
  { value: "Asia/Kolkata", label: "India Standard Time (IST)" },
  { value: "Australia/Sydney", label: "Australian Eastern Time (AET)" },
  { value: "Pacific/Auckland", label: "New Zealand Standard Time (NZST)" },
];

const detectedTimezone = () => {
  try {
    return (
      Intl.DateTimeFormat().resolvedOptions().timeZone || "America/New_York"
    );
  } catch {
    return "America/New_York";
  }
};

const emptyProfile = {
  displayName: "",
  bio: "",
  location: "",
  timezone: "America/New_York",
};

function ProfileSettings() {
  const { user } = useAuthContext();
  const { addToast } = useToast();
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState({
    ...emptyProfile,
    timezone: detectedTimezone(),
  });

  const { data: userId, loading: userIdLoading } = useSupabaseQuery(
    () => (user?.email ? supabaseService.getUserIdByEmail(user.email) : null),
    [user?.email],
  );
  const { data: userVideos, loading: userVideosLoading } = useSupabaseQuery(
    () => (userId ? supabaseService.getUserVideos(userId) : []),
    [userId],
  );
  const { data: userData, loading: userDataLoading } = useSupabaseQuery(
    () => (user?.email ? supabaseService.getUserByEmail(user.email) : null),
    [user?.email],
  );

  const isLoading = userIdLoading || userVideosLoading || userDataLoading;

  const videos = Array.isArray(userVideos) ? userVideos : [];
  const totalSeconds = videos.reduce(
    (sum, video) => sum + estimateVideoDuration(video),
    0,
  );

  const memberSince = useMemo(() => {
    if (!userData?.created_at) return null;
    const date = new Date(userData.created_at);
    if (Number.isNaN(date.getTime())) return null;
    return date.toLocaleDateString(undefined, {
      month: "long",
      year: "numeric",
    });
  }, [userData]);

  const values = {
    displayName: draft.displayName || user?.displayName || "",
    bio: draft.bio,
    location: draft.location,
    timezone: draft.timezone,
  };
  const filled = Object.values(values).filter(
    (value) => value.trim() !== "",
  ).length;
  const completion = Math.round((filled / Object.keys(values).length) * 100);

  if (!user) {
    return (
      <Card className="p-6">
        <h1 className="text-[20px] leading-7 font-medium text-foreground">
          Sign in to open your profile
        </h1>
        <p className="mt-1 text-sm text-text-secondary">
          Your profile follows the account you signed in with.
        </p>
      </Card>
    );
  }

  const startEditing = () => {
    setDraft({
      displayName: user.displayName || "",
      bio: draft.bio,
      location: draft.location,
      timezone: draft.timezone,
    });
    setIsEditing(true);
  };

  const handleSave = () => {
    haptic(10);
    setIsEditing(false);
    addToast("Saved on this device", "success", 2500);
  };

  const handleCancel = () => {
    setIsEditing(false);
  };

  const set = (key) => (event) =>
    setDraft((prev) => ({ ...prev, [key]: event.target.value }));

  return (
    <div className="motion-enter space-y-6">
      <SectionHeader
        title="Profile"
        subtitle="How your account appears in Clipbotic"
        actions={
          <span
            key={isEditing ? "editing" : "viewing"}
            className="fade-in flex items-center gap-2"
          >
            {isEditing ? (
              <>
                <Button onClick={handleSave}>Save changes</Button>
                <Button variant="outline" onClick={handleCancel}>
                  Cancel
                </Button>
              </>
            ) : (
              <Button variant="outline" onClick={startEditing}>
                Edit profile
              </Button>
            )}
          </span>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[280px_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card className="flex flex-col items-center gap-4 p-5 text-center">
            <div className="relative">
              <Image
                src={user.photoURL || "/default-avatar.png"}
                alt=""
                width={88}
                height={88}
                className="size-22 rounded-full border border-border object-cover"
                onError={(e) => {
                  e.currentTarget.src = "/default-avatar.png";
                }}
              />
            </div>
            <div className="space-y-1">
              <h2 className="text-[15px] leading-5 font-medium text-foreground">
                {user.displayName || "Unnamed account"}
              </h2>
              <p className="break-all font-mono text-xs tabular text-text-muted">
                {user.email}
              </p>
            </div>
          </Card>

          <Card className="space-y-5 p-5">
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-text-secondary">
                  Profile complete
                </span>
                <span className="font-mono text-xs tabular text-foreground">
                  {isLoading ? "—" : `${completion}%`}
                </span>
              </div>
              <ProgressBar progress={isLoading ? 0 : completion} />
            </div>

            <dl className="divide-y divide-border border-t border-border text-sm">
              <div className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-text-muted">Videos</dt>
                <dd className="font-mono tabular text-foreground">
                  {isLoading ? "—" : videos.length}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-text-muted">Total runtime</dt>
                <dd className="font-mono tabular text-foreground">
                  {isLoading ? "—" : formatRuntime(totalSeconds)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-text-muted">Member since</dt>
                <dd className="text-foreground">{memberSince || "—"}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-text-muted">Timezone</dt>
                <dd className="truncate font-mono text-xs tabular text-foreground">
                  {values.timezone}
                </dd>
              </div>
            </dl>
          </Card>
        </div>

        <Card className="p-5">
          <h2 className="text-[15px] leading-5 font-medium text-foreground">
            Account details
          </h2>
          <p className="mt-1 text-sm text-text-secondary">
            Only the display name comes from your sign-in provider. The rest
            stays on this device until profile sync exists.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Field label="Display name" htmlFor="displayName">
              <Input
                id="displayName"
                value={values.displayName}
                onChange={set("displayName")}
                disabled={!isEditing}
                placeholder="Your name"
              />
            </Field>

            <Field label="Email" htmlFor="email">
              <Input id="email" value={user.email || ""} disabled />
              <p className="mt-1.5 text-xs text-text-muted">
                Email comes from the account you signed in with
              </p>
            </Field>
          </div>

          <div className="mt-4">
            <Field label="Bio" htmlFor="bio">
              <Textarea
                id="bio"
                value={draft.bio}
                onChange={set("bio")}
                disabled={!isEditing}
                rows={4}
                maxLength={200}
                placeholder="What you make, in a sentence"
                className="min-h-[104px]"
              />
              <p className="mt-1.5 text-end font-mono text-xs tabular text-text-muted">
                {draft.bio.length}/200
              </p>
            </Field>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Field label="Location" htmlFor="location">
              <Select
                id="location"
                value={draft.location}
                onChange={set("location")}
                disabled={!isEditing}
              >
                <option value="">Not set</option>
                {locations.map((location) => (
                  <option key={location} value={location}>
                    {location}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Timezone" htmlFor="timezone">
              <Select
                id="timezone"
                value={draft.timezone}
                onChange={set("timezone")}
                disabled={!isEditing}
              >
                {timezones.map((tz) => (
                  <option key={tz.value} value={tz.value}>
                    {tz.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          {isLoading ? (
            <p className="mt-5 flex items-center gap-2 text-xs text-text-muted">
              <LoadingSpinner size="sm" className="text-primary" />
              Reading your account
            </p>
          ) : null}
        </Card>
      </div>
    </div>
  );
}

function Field({ label, htmlFor, children }) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="mb-1.5 block text-xs text-text-secondary"
      >
        {label}
      </label>
      {children}
    </div>
  );
}

export default ProfileSettings;
