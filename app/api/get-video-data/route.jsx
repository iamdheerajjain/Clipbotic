// Reads Supabase with the service client: server runtime only
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { supabaseService } from "@/lib/supabase-service";
import { BODY_LIMITS, withApi } from "@/lib/security";
import { requireOwnership } from "@/lib/auth-guard";
import { can } from "@/lib/rbac";
import { validators } from "@/lib/validation";
import { NotFoundError } from "@/lib/error-handler";

function resolveStatus(videoData) {
  if (
    videoData.images &&
    videoData.images.length > 0 &&
    (videoData.audio_url || videoData.caption_json)
  ) {
    return "ready";
  }
  // Has frames but no audio/captions yet
  if (videoData.images && videoData.images.length > 0) return "partial";
  return "generating";
}

export const POST = withApi(
  {
    auth: "required",
    permission: "video:read:own",
    body: BODY_LIMITS.tiny,
    methods: ["POST"],
  },
  async (req, { body, session }) => {
    // The id lands in a PostgREST filter, so it must be a UUID and nothing else:
    // anything shaped differently cannot be a row
    let videoId;
    try {
      videoId = validators.uid(body?.videoId, "videoId");
    } catch {
      throw new NotFoundError("Video not found");
    }

    const videoData = await supabaseService.getVideoById(videoId);

    // A row that does not exist and a row owned by someone else answer
    // identically: id enumeration over this endpoint returns nothing
    if (!videoData) throw new NotFoundError("Video not found");

    if (!can(session.role, "video:read:any")) {
      requireOwnership(session, videoData, "Video not found");
    }

    const status = resolveStatus(videoData);

    return NextResponse.json({
      videoData: {
        ...videoData,
        status,
        isReady: status === "ready",
        hasImages: !!(videoData.images && videoData.images.length > 0),
        hasAudio: !!videoData.audio_url,
        hasCaptions: !!videoData.caption_json,
      },
    });
  },
);
