// Sends an Inngest event using a secret key: server runtime only
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { inngest } from "@/inngest/client";
import { BODY_LIMITS, withApi } from "@/lib/security";
import { validateSchema, validators } from "@/lib/validation";
import { ServiceUnavailableError, ValidationError } from "@/lib/error-handler";

/**
 * Only the fields listed here are forwarded to the worker; anything else in the
 * body is dropped. Identity is not part of the schema at all — it comes from the
 * verified session, which closes the hole where a client could post somebody
 * else's `userId`/`userEmail` and have a video recorded against them.
 */
const videoGenerationSchema = {
  title: (value) =>
    validators.string(value, "title", { required: true, maxLength: 200 }),
  topic: (value) =>
    validators.string(value, "topic", { required: true, maxLength: 200 }),
  script: (value) =>
    validators.string(value, "script", { required: true, maxLength: 5000 }),
  videoStyle: (value) =>
    validators.string(value, "videoStyle", { required: true, maxLength: 100 }),
  voice: (value) =>
    validators.string(value, "voice", { required: true, maxLength: 100 }),
  caption: (value) =>
    validators.object(value, "caption", {
      style: (v) => validators.string(v, "caption.style", { maxLength: 100 }),
    }),
  videoRecordId: (value) => validators.uid(value, "videoRecordId"),
};

// A script plus a caption object is nowhere near 32 kB of legitimate input
export const POST = withApi(
  {
    auth: "required",
    permission: "video:create",
    body: BODY_LIMITS.small,
    methods: ["POST"],
  },
  async (req, { body, session }) => {
    const validatedData = validateSchema(body, videoGenerationSchema, {
      // Non-strict: unknown keys are dropped instead of rejected, so an older or
      // richer client keeps working and still cannot reach the worker.
      strict: false,
    });

    for (const required of [
      "title",
      "topic",
      "script",
      "videoStyle",
      "voice",
    ]) {
      if (!validatedData[required]) {
        throw new ValidationError(`${required} is required`, required);
      }
    }

    if (!validatedData.videoRecordId) {
      // Without the row id the worker cannot write results back, and accepting the
      // request would burn audio/image credits on a job that can never finish
      throw new ServiceUnavailableError(
        "The video record is missing, start again",
      );
    }

    const result = await inngest.send({
      name: "generate-video-data",
      data: {
        ...validatedData,
        // Server-derived identity, always wins over anything in the body
        userId: session.userId,
        userEmail: session.email,
        timestamp: new Date().toISOString(),
      },
    });

    const eventId = result?.ids?.[0];
    if (!eventId) {
      console.error("Inngest accepted the event without an id:", result);
      throw new ServiceUnavailableError("The render could not be queued");
    }

    console.log("Video generation queued", {
      userId: session.userId,
      videoRecordId: validatedData.videoRecordId,
    });

    return NextResponse.json({
      success: true,
      message: "Video generation request sent successfully",
      eventId,
      data: {
        title: validatedData.title,
        topic: validatedData.topic,
        videoStyle: validatedData.videoStyle,
        status: "processing",
      },
    });
  },
);
