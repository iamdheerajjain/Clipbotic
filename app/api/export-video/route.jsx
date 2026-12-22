// Bundles and renders with headless Chrome: server runtime only
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import path from "path";
import fs from "fs";
import { promisify } from "util";

import { bundle } from "@remotion/bundler";
import { getCompositions, renderMedia } from "@remotion/renderer";

import { estimateVideoDuration } from "@/lib/video-meta";
import { supabaseService } from "@/lib/supabase-service";
import { BODY_LIMITS, withApi } from "@/lib/security";
import { requireOwnership } from "@/lib/auth-guard";
import { can } from "@/lib/rbac";
import { randomToken } from "@/lib/crypto";
import { validators } from "@/lib/validation";
import {
  NotFoundError,
  ServiceUnavailableError,
  ValidationError,
} from "@/lib/error-handler";

const unlink = promisify(fs.unlink);

const FPS = 30;
/** A render is minutes of CPU: never let a crafted row ask for more than this. */
const MAX_RENDER_SECONDS = Number(process.env.EXPORT_MAX_SECONDS || 180);
/** Bundling + rendering is the most expensive thing the app does, so it is serialised. */
const MAX_CONCURRENT = Math.max(
  1,
  Number(process.env.EXPORT_MAX_CONCURRENT || 1),
);

let inFlight = 0;

const EXPORTS_DIR = path.join(process.cwd(), "public", "exports");

export const POST = withApi(
  {
    auth: "required",
    permission: "video:export",
    // Only an id is accepted; the frames themselves come from the database
    body: BODY_LIMITS.tiny,
    methods: ["POST"],
  },
  async (req, { body, session }) => {
    let videoId;
    try {
      videoId = validators.uid(
        body?.videoData?.id ?? body?.videoData?._id,
        "videoId",
      );
    } catch {
      throw new ValidationError("A valid video id is required", "videoId");
    }

    // The client's copy of the video is never trusted: rendering someone else's
    // row would leak their media into somebody else's download
    const row = await supabaseService.getVideoById(videoId);
    if (!row) throw new NotFoundError("Video not found");
    if (!can(session.role, "video:read:any")) {
      requireOwnership(session, row, "Video not found");
    }

    if (!row.audio_url && !row.caption_json) {
      throw new ValidationError(
        "There is no audio or caption track to render yet",
        "videoData",
      );
    }
    if (!row.images || (Array.isArray(row.images) && row.images.length === 0)) {
      throw new ValidationError(
        "No frames have been rendered for this video yet",
        "images",
      );
    }

    const seconds = estimateVideoDuration(row);
    if (seconds > MAX_RENDER_SECONDS) {
      throw new ValidationError(
        `This video is longer than the ${MAX_RENDER_SECONDS}s export limit`,
        "duration",
      );
    }

    if (inFlight >= MAX_CONCURRENT) {
      // Cheaper than starting a second Chrome and thrashing both renders
      throw new ServiceUnavailableError(
        "An export is already running, try again in a moment",
      );
    }

    inFlight += 1;
    const outputFilename = `video-${Date.now()}-${randomToken(8)}.mp4`;
    const outputPath = path.join(EXPORTS_DIR, outputFilename);

    try {
      // Rendered files are transient, so the directory is not in git; Remotion
      // writes the file but does not create the parent path
      fs.mkdirSync(EXPORTS_DIR, { recursive: true });

      const bundled = await bundle(
        path.join(process.cwd(), "remotion/index.js"),
      );
      const compositions = await getCompositions(bundled);
      const composition = compositions.find(
        (comp) => comp.id === "MyComposition",
      );

      if (!composition) {
        throw new ServiceUnavailableError(
          "The render composition is unavailable",
        );
      }

      console.log("Render started", {
        userId: session.userId,
        id: row.id,
        frames: seconds * FPS,
      });

      let lastPercent = -1;
      await renderMedia({
        composition,
        serveUrl: bundled,
        codec: "h264",
        outputLocation: outputPath,
        inputProps: {
          videoData: {
            ...row,
            // The composition accepts the creation-flow names as well
            audioURL: row.audio_url,
            captionJson: row.caption_json,
            videoStyle: row.video_style || row.videoStyle,
            durationInFrames: seconds * FPS,
          },
        },
        onProgress: (progress) => {
          const percent = Math.round(progress * 100);
          if (percent !== lastPercent) {
            lastPercent = percent;
            console.log(`Rendering ${percent}%`);
          }
        },
      });

      if (!fs.existsSync(outputPath)) {
        throw new ServiceUnavailableError("The render produced no file");
      }

      const stats = fs.statSync(outputPath);
      if (stats.size === 0) {
        throw new ServiceUnavailableError("The render produced an empty file");
      }

      const videoBuffer = fs.readFileSync(outputPath);

      console.log("Render finished", { id: row.id, bytes: videoBuffer.length });

      return new Response(videoBuffer, {
        status: 200,
        headers: {
          "Content-Type": "video/mp4",
          // The filename is generated here, so it cannot carry quotes or paths
          "Content-Disposition": `attachment; filename="${outputFilename}"`,
          "Content-Length": String(videoBuffer.length),
          "Cache-Control": "private, no-store",
        },
      });
    } finally {
      inFlight -= 1;
      // A failed render must not leave an mp4 nobody will ever serve again
      if (fs.existsSync(outputPath)) {
        await unlink(outputPath).catch(() => {});
      }
    }
  },
);
