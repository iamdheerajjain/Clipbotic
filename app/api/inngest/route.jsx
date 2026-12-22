// Executes generation steps with service-role access: server runtime only
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { serve } from "inngest/next";
import { inngest } from "@/inngest/client";
import { GenerateVideoData, helloWorld } from "@/inngest/function";

/**
 * Without a signing key, anyone who learns the URL can post events to this
 * endpoint and trigger paid image/audio generations. Inngest Cloud always signs;
 * `INNGEST_SIGNING_KEY` must be set so the handler verifies it (the local dev
 * server is exempted by the SDK while `INNGEST_DEV=1`).
 */
export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [helloWorld, GenerateVideoData],
  streaming: true,
  signingKey: process.env.INNGEST_SIGNING_KEY || undefined,
});
