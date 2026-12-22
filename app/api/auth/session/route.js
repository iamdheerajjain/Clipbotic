// Server-side only: it reads secrets and sets cookies
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { withApi } from "@/lib/security";
import {
  clearedSessionCookie,
  createSessionToken,
  resolveSession,
  SESSION_MAX_AGE_MS,
  sessionCookie,
} from "@/lib/auth-guard";
import { AuthenticationError } from "@/lib/error-handler";

/**
 * Exchange a Firebase ID token for an HttpOnly session cookie.
 *
 * The client keeps its Firebase token in memory only — a script-injected cookie
 * is unreadable, so a stolen token cannot be replayed by reading document.cookie.
 * Every other API route also accepts the bearer token directly, which makes this
 * call an optimisation (later requests skip the round-trip to Google) rather than
 * a requirement that can desync.
 */
export const POST = withApi(
  {
    auth: "none",
    body: false,
    methods: ["POST"],
    // Brute-force ceiling on token guessing, on top of the lockout inside
    // resolveSession: this is the endpoint that mints credentials.
    rateLimit: { limit: 20, windowMs: 60_000 },
  },
  async (req) => {
    const session = await resolveSession(req, { allowCookie: false });
    if (!session?.userId) {
      throw new AuthenticationError("Sign in again to refresh your session");
    }

    const token = await createSessionToken(session);

    const response = NextResponse.json({
      ok: true,
      user: {
        id: session.userId,
        email: session.email,
        name: session.name,
        role: session.role,
        expiresAt: Date.now() + SESSION_MAX_AGE_MS,
      },
    });
    if (token) response.headers.append("Set-Cookie", sessionCookie(token));
    return response;
  },
);

/** Drop the session cookie; Firebase sign-out happens on the client. */
export const DELETE = withApi(
  {
    auth: "none",
    body: false,
    methods: ["DELETE"],
    rateLimit: { limit: 30, windowMs: 60_000 },
  },
  () => {
    const response = NextResponse.json({ ok: true });
    response.headers.append("Set-Cookie", clearedSessionCookie());
    return response;
  },
);
