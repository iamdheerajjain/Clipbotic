/**
 * Server-side identity. Nothing here trusts the client:
 *
 * - A bearer Firebase ID token is verified with Google's identity toolkit, which
 *   rejects a forged or expired token — the payload is never decoded and believed.
 * - A session cookie is an HMAC-SHA256 signed payload; a tampered body fails the
 *   constant-time signature compare.
 * - The Supabase user row (and therefore the owner id every later check compares
 *   against) is looked up *from the verified email*, never from `body.userId`.
 *
 * Only import this from `runtime = "nodejs"` code: it performs outbound fetches
 * and reads server environment secrets.
 */

import {
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  RateLimitError,
} from "./error-handler";
import { sha256Hex, signPayload, verifyPayload, randomToken } from "./crypto";
import {
  clientIp,
  consume,
  hashIdentifier,
  lockState,
  recordFailure,
  clearFailures,
} from "./rate-limit";
import { can, isOwner, quotaFor, roleFor } from "./rbac";
import { createTtlCache } from "./ttl-cache";

export const SESSION_COOKIE = "cb_session";
export const SESSION_MAX_AGE_MS = 60 * 60 * 1000;

/** Tokens are good for an hour; re-checking every request would add ~100 ms each. */
const tokenCache = createTtlCache({ ttl: 60_000, max: 256 });

let ephemeralSecret = "";
let warnedEphemeral = false;

function sessionSecret() {
  const configured = process.env.SESSION_SECRET;
  if (configured) return configured;

  if (!warnedEphemeral) {
    warnedEphemeral = true;
    console.warn(
      "SESSION_SECRET is not set — session cookies are signed with a per-process key and will not survive a restart.",
    );
  }
  if (!ephemeralSecret) ephemeralSecret = randomToken(32);
  return ephemeralSecret;
}

function bearer(req) {
  const header = req?.headers?.get?.("authorization") || "";
  const [scheme, value] = String(header).trim().split(/\s+/);
  return scheme?.toLowerCase() === "bearer" && value ? value : null;
}

function cookieValue(req, name) {
  const raw = req?.headers?.get?.("cookie") || "";
  for (const part of raw.split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) {
      return decodeURIComponent(part.slice(index + 1).trim());
    }
  }
  return null;
}

/**
 * Ask Google who this token belongs to. `accounts:lookup` validates the token
 * server-side and returns the account, so no service account or extra SDK is
 * needed and a client cannot talk its way into somebody else's uid.
 */
async function verifyFirebaseToken(idToken) {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!apiKey) {
    console.error(
      "Cannot verify ID token: NEXT_PUBLIC_FIREBASE_API_KEY is missing",
    );
    return null;
  }

  const fingerprint = await sha256Hex(idToken, "firebase-token");
  return tokenCache.wrap(fingerprint, async () => {
    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: "{}",
        signal: AbortSignal.timeout(5000),
        cache: "no-store",
      },
    );

    if (!response.ok) {
      if (response.status !== 400 && response.status !== 401) {
        console.error("Identity lookup failed:", response.status);
      }
      return null;
    }

    const account = (await response.json())?.users?.[0];
    if (!account?.localId) return null;

    return {
      uid: account.localId,
      email: account.email || "",
      emailVerified: !!account.email_verified,
      name: account.displayName || "",
      picture: account.photoURL || "",
    };
  });
}

/** Map a verified identity onto the application's own user record. */
async function loadUserProfile(identity) {
  // Required lazily so importing this module never pulls Supabase into a route
  // that only needs signature checking.
  const { supabaseService } = await import("./supabase-service");

  const row = identity.email
    ? await supabaseService.getUserByEmail(identity.email).catch(() => null)
    : null;

  return {
    userId: row?.id || null,
    firebaseUid: identity.uid,
    email: identity.email || row?.email || "",
    name: row?.name || identity.name,
    picture: row?.picture_url || identity.picture,
    credits: Number(row?.credits ?? 0),
    provisioned: !!row?.id,
  };
}

/** Signed cookie value for a resolved session. */
export async function createSessionToken(session) {
  return signPayload(
    sessionSecret(),
    {
      sid: session.userId,
      uid: session.firebaseUid,
      email: session.email,
      role: session.role,
    },
    { maxAgeMs: SESSION_MAX_AGE_MS },
  );
}

/** `Set-Cookie` string for the exchange route (also used to refresh on the fly). */
export function sessionCookie(token, { maxAgeMs = SESSION_MAX_AGE_MS } = {}) {
  const secure = process.env.NODE_ENV === "production";
  return [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    `Max-Age=${Math.floor(maxAgeMs / 1000)}`,
    secure ? "Secure" : "",
  ]
    .filter(Boolean)
    .join("; ");
}

export function clearedSessionCookie() {
  return sessionCookie("", { maxAgeMs: 0 });
}

/**
 * @param {{ allowCookie?: boolean }} options - pass `allowCookie: false` where
 *   only a freshly verified token should count (the session exchange).
 * @returns {Promise<null | { userId, firebaseUid, email, name, picture, credits,
 *   role, provisioned, via: "token" | "cookie", refreshed?: string }>}
 */
export async function resolveSession(req, { allowCookie = true } = {}) {
  const token = bearer(req);

  if (token) {
    const ip = clientIp(req);
    const lock = await lockState(ip);
    if (lock.locked) {
      throw new RateLimitError("Too many failed attempts, try again later", {
        retryAfter: lock.retryAfter,
      });
    }

    const identity = await verifyFirebaseToken(token);
    if (!identity) {
      await recordFailure(ip);
      return null;
    }

    await clearFailures(ip);

    const profile = await loadUserProfile(identity);
    const role = roleFor(profile);
    const session = { ...profile, role, via: "token" };
    // Hand back a fresh cookie so the next requests skip the round-trip to Google.
    session.refreshed = await createSessionToken(session);
    return session;
  }

  const cookie = allowCookie ? cookieValue(req, SESSION_COOKIE) : null;
  if (!cookie) return null;

  const payload = await verifyPayload(sessionSecret(), cookie);
  if (!payload?.uid) return null;

  // The cookie carries the identity; the profile is re-read so a revoked or
  // downgraded account cannot keep an old role inside a still-valid signature.
  const profile = await loadUserProfile({
    uid: payload.uid,
    email: payload.email,
    name: "",
    picture: "",
  });
  if (!profile.email) return null;

  const role = roleFor(profile);
  return { ...profile, role, via: "cookie" };
}

export async function requireSession(req) {
  const session = await resolveSession(req);
  if (!session?.userId) {
    throw new AuthenticationError("Sign in to use this");
  }
  return session;
}

export function requirePermission(session, permission) {
  if (!session?.userId) throw new AuthenticationError("Sign in to use this");
  if (!can(session.role, permission)) {
    throw new AuthorizationError("Not allowed to do this");
  }
}

/**
 * Both a capability check and its quota. `limit` is widened for higher tiers so
 * one table (lib/rbac.js) stays the source of truth.
 */
export async function enforceQuota(session, permission, ip) {
  const quota = quotaFor(session?.role, permission);
  if (!quota) return null;

  const identity = session?.userId || (await hashIdentifier(ip || "unknown"));
  const key = await hashIdentifier(`${permission}:${identity}`);
  const result = await consume({
    key,
    limit: quota.limit,
    windowMs: quota.windowMs,
  });

  if (!result.ok) {
    throw new RateLimitError("Slow down a moment, then try again", {
      retryAfter: result.retryAfter,
    });
  }
  return result;
}

/** Ownership gate: 404 rather than 403 so row ids cannot be probed. */
export function requireOwnership(session, row, message = "Not found") {
  if (!isOwner(session, row)) throw new NotFoundError(message);
  return true;
}

export { can, isOwner, roleFor };
