/**
 * Route-level security: CORS, payload limits, rate limiting, auth, RBAC and
 * uniform error responses, composed into one wrapper so no endpoint can forget a
 * step by hand.
 *
 * Response headers from lib/security-headers.mjs are applied declaratively in
 * next.config.mjs, so this module only adds the per-request ones (CORS, Vary,
 * rate-limit accounting) and never re-sets a hardened header — doing that would
 * emit the same header twice.
 */

import { NextResponse } from "next/server";

import {
  AuthenticationError,
  RateLimitError,
  handleApiError,
  PayloadTooLargeError,
  ValidationError,
} from "./error-handler";
import { clientIp, consume, hashIdentifier } from "./rate-limit";
import {
  enforceQuota,
  requirePermission,
  resolveSession,
  sessionCookie,
} from "./auth-guard";

/** Kept small on purpose: a JSON body here is user input, not an upload. */
export const BODY_LIMITS = {
  tiny: 8 * 1024,
  small: 32 * 1024,
  default: 96 * 1024,
  large: 512 * 1024,
};

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function envOrigins() {
  const configured = process.env.ALLOWED_ORIGINS || "";
  const fromApp = process.env.NEXT_PUBLIC_APP_URL || "";
  return new Set(
    [...configured.split(","), fromApp]
      .map((entry) => entry.trim().replace(/\/$/, ""))
      .filter(Boolean),
  );
}

function isDevOrigin(origin) {
  if (process.env.NODE_ENV === "production") return false;
  try {
    const { protocol, hostname } = new URL(origin);
    return (
      (protocol === "http:" || protocol === "https:") &&
      ["localhost", "127.0.0.1", "0.0.0.0", "::1"].includes(hostname)
    );
  } catch {
    return false;
  }
}

/**
 * The browser sends an `Origin` header on same-origin POSTs too, so this has to be
 * answered by comparing hosts rather than by consulting the cross-origin allowlist
 * - otherwise the app's own requests would be refused.
 */
function isSameOrigin(req, origin) {
  const host = req?.headers?.get?.("host") || reqURL(req)?.host || "";
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function reqURL(req) {
  try {
    return new URL(req?.url || "");
  } catch {
    return null;
  }
}

/**
 * Same-origin by default. A cross-origin caller must appear in ALLOWED_ORIGINS;
 * anything else gets no CORS headers, so the browser blocks the read.
 *
 * @returns {Record<string,string> | null} null means the origin is rejected.
 */
export function corsHeadersFor(req) {
  const origin = req?.headers?.get?.("origin");
  if (!origin) return {}; // same-origin/simple request: nothing to grant
  if (isSameOrigin(req, origin)) return {}; // the app talking to itself

  if (!isDevOrigin(origin) && !envOrigins().has(origin)) return null;

  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Credentials": "true",
    Vary: "Origin",
  };
}

const NO_STORE = "no-store";

/** Never reflect an arbitrary method/header pair; a preflight is a fixed answer. */
const ALLOW_METHODS = "GET,POST,PUT,PATCH,DELETE,OPTIONS";
const ALLOW_HEADERS = "Content-Type, Authorization, X-Requested-With";

export function preflightResponse(cors) {
  return new NextResponse(null, {
    status: 204,
    headers: {
      ...cors,
      "Access-Control-Allow-Methods": ALLOW_METHODS,
      "Access-Control-Allow-Headers": ALLOW_HEADERS,
      "Access-Control-Max-Age": "600",
      "Cache-Control": NO_STORE,
    },
  });
}

/**
 * Read and parse a JSON body with a real byte ceiling. Content-Length is only a
 * hint (it can be absent or a lie), so the stream itself is counted and aborted.
 */
export async function readJson(req, { maxBytes = BODY_LIMITS.default } = {}) {
  const declared = Number(req?.headers?.get?.("content-length") || 0);
  if (declared > maxBytes) throw new PayloadTooLargeError(maxBytes);

  if (!req?.body) throw new ValidationError("A JSON body is required", "body");

  const reader = req.body.getReader();
  const chunks = [];
  let total = 0;

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value?.byteLength || 0;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new PayloadTooLargeError(maxBytes);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock?.();
  }

  const raw = new TextDecoder("utf-8", { fatal: false }).decode(
    // One copy rather than N concatenations
    concat(chunks, total),
  );

  if (!raw.trim())
    throw new ValidationError("The request body is empty", "body");

  let parsed;
  try {
    // A reviver that refuses prototype-pollution keys before the object exists
    parsed = JSON.parse(raw, (key, value) =>
      DANGEROUS_KEYS.has(key) ? undefined : value,
    );
  } catch {
    throw new ValidationError("The request body is not valid JSON", "body");
  }

  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new ValidationError("Expected a JSON object", "body");
  }
  if (Object.keys(parsed).length > 40) {
    throw new ValidationError("Too many fields in the request body", "body");
  }

  return parsed;
}

function concat(chunks, total) {
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

/** Coarse per-IP window that applies to every API route. */
async function globalLimit(req, { limit, windowMs, name }) {
  const ip = clientIp(req);
  const key = await hashIdentifier(`${name}:${ip}`);
  return consume({ key, limit, windowMs });
}

/**
 * @param {{
 *   auth?: "required" | "optional" | "none",
 *   permission?: string,
 *   body?: number | false,
 *   methods?: string[],
 *   rateLimit?: { limit: number, windowMs?: number },
 *   devOnly?: boolean,
 * }} options
 * @param {(req, ctx: { body, session, params, ip, quota }) => any} handler
 */
export function withApi(options, handler) {
  const config = {
    auth: "required",
    body: BODY_LIMITS.default,
    methods: null,
    rateLimit: null,
    devOnly: false,
    ...options,
  };

  return async function routeHandler(req, ctx) {
    let session = null;

    try {
      const cors = corsHeadersFor(req);
      if (cors === null) {
        return NextResponse.json(
          { error: "Origin not allowed", code: "FORBIDDEN_ORIGIN" },
          { status: 403, headers: { Vary: "Origin" } },
        );
      }

      if (req.method === "OPTIONS") return preflightResponse(cors);

      if (config.methods && !config.methods.includes(req.method)) {
        return NextResponse.json(
          { error: "Method not allowed", code: "METHOD_NOT_ALLOWED" },
          {
            status: 405,
            headers: { ...cors, Allow: config.methods.join(", ") },
          },
        );
      }

      if (config.devOnly && process.env.NODE_ENV === "production") {
        // A missing probe is indistinguishable from a deleted route
        return NextResponse.json(
          { error: "Not found", code: "NOT_FOUND" },
          { status: 404, headers: cors },
        );
      }

      const ip = clientIp(req);

      // Anonymous abuse still has to be bounded, so this runs before any
      // expensive work and independently of the per-user quota below.
      if (config.rateLimit) {
        const gate = await globalLimit(req, {
          limit: config.rateLimit.limit,
          windowMs: config.rateLimit.windowMs || 60_000,
          name: `anon:${req.nextUrl?.pathname || ip}`,
        });
        if (!gate.ok) {
          throw new RateLimitError("Slow down a moment, then try again", {
            retryAfter: gate.retryAfter,
          });
        }
      }

      if (config.auth !== "none") {
        session = await resolveSession(req);
        if (!session && config.auth === "required") {
          throw new AuthenticationError("Sign in to use this");
        }
      }

      let quota = null;
      if (config.permission && session) {
        requirePermission(session, config.permission);
        quota = await enforceQuota(session, config.permission, ip);
      }

      const body =
        config.body === false || req.method === "GET" || req.method === "HEAD"
          ? undefined
          : await readJson(req, { maxBytes: config.body });

      const result = await handler(req, { body, session, ctx, ip, quota });

      return respond(result, { cors, session });
    } catch (error) {
      const handled = handleApiError(error, req);
      return NextResponse.json(handled.body, {
        status: handled.status,
        headers: { ...corsHeadersFor(req), ...handled.headers },
      });
    }
  };
}

/** Turn a handler result into a Response, adding CORS and any session refresh. */
function respond(result, { cors, session }) {
  const response =
    result instanceof Response
      ? result
      : NextResponse.json(result ?? { ok: true });

  for (const [name, value] of Object.entries(cors)) {
    if (value) response.headers.set(name, value);
  }
  // A request that proved who it was gets the cookie it did not have yet
  if (session?.via === "token" && session.refreshed) {
    response.headers.append("Set-Cookie", sessionCookie(session.refreshed));
  }
  return response;
}

export { clientIp, hashIdentifier };
