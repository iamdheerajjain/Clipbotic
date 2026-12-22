/**
 * Edge proxy (Next 16's name for middleware) — the first line of defence for
 * every request. Deliberately cheap and stateless-friendly: no database, no
 * outbound calls. Identity and per-user quotas live in lib/security.js, inside
 * the route handlers, where a verified session is available.
 *
 * What happens here:
 * - Content-Security-Policy (report-only until SECURITY_CSP=enforce)
 * - CORS preflight answered, disallowed origins rejected before any handler runs
 * - Request bodies over the ceiling refused on Content-Length alone
 * - A coarse per-IP window on /api/* so a flood never reaches expensive code
 */

import { NextResponse } from "next/server";

import { cspHeader } from "./lib/security-headers.mjs";
import { BODY_LIMITS, corsHeadersFor, preflightResponse } from "./lib/security";
import { clientIp, consume, hashIdentifier } from "./lib/rate-limit";

/** Absolute ceiling for any JSON API body; the route may ask for less. */
const HARD_BODY_LIMIT = BODY_LIMITS.large;

async function handleProxy(request) {
  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith("/api/");

  const cors = isApi ? corsHeadersFor(request) : {};

  if (isApi && request.method === "OPTIONS") {
    if (cors === null) return new NextResponse(null, { status: 403 });
    return preflightResponse(cors);
  }

  if (isApi && cors === null) {
    return NextResponse.json(
      { error: "Origin not allowed", code: "FORBIDDEN_ORIGIN" },
      { status: 403, headers: { Vary: "Origin" } },
    );
  }

  // A declared oversize body is refused without reading it
  if (isApi && !["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    const declared = Number(request.headers.get("content-length") || 0);
    if (declared > HARD_BODY_LIMIT) {
      return NextResponse.json(
        {
          error: `Request body must stay under ${Math.round(HARD_BODY_LIMIT / 1024)} kB`,
          code: "PAYLOAD_TOO_LARGE",
        },
        { status: 413, headers: cors || {} },
      );
    }

    const ip = clientIp(request);
    const route = pathname.split("/")[2] || "root";
    const gate = await consume({
      key: await hashIdentifier(`edge:${route}:${ip}`),
      limit: Number(process.env.EDGE_RATE_LIMIT || 60),
      windowMs: 60_000,
    });

    if (!gate.ok) {
      return new NextResponse(
        JSON.stringify({
          error: "Too many requests, try again shortly",
          code: "RATE_LIMIT_EXCEEDED",
        }),
        {
          status: 429,
          headers: {
            ...(cors || {}),
            "Content-Type": "application/json",
            "Retry-After": String(gate.retryAfter || 1),
          },
        },
      );
    }
  }

  const response = NextResponse.next();
  const policy = cspHeader();

  // Cache-Control for /api/* is set declaratively in next.config.mjs; setting it
  // here as well would emit the header twice.
  response.headers.set(policy.name, policy.value);

  return response;
}

export default handleProxy;

export const config = {
  // Documents and API only: static assets keep their own caching path
  matcher: ["/((?!_next/static|_next/image|favicon.ico|opt/).*)"],
};
