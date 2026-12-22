/**
 * The single source of truth for response hardening. next.config.mjs applies
 * these declaratively and the proxy merges the dynamic ones, so the list lives
 * here once instead of in two places that can drift.
 *
 * This is what "HELMET" means on a Next.js App Router project: the same set of
 * headers helmet would set, expressed where the framework can actually apply them.
 */

/** Content-hashed or derived-by-script assets. */
export const IMMUTABLE = "public, max-age=31536000, immutable";

export const NO_STORE = "private, no-store, max-age=0, must-revalidate";

/**
 * `key`/`value` shape matches Next's `headers()` config.
 * X-Frame-Options stays alongside frame-ancestors for older browsers.
 */
export const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "origin-when-cross-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
  { key: "Origin-Agent-Cluster", value: "?1" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const CSP_BASE = [
  "default-src 'self'",
  // Firebase auth loads Google's SDK and opens a popup to accounts.google.com
  "script-src 'self' 'unsafe-inline' https://apis.google.com https://accounts.google.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "media-src 'self' blob: https:",
  "connect-src 'self' https://*.supabase.co https://identitytoolkit.googleapis.com https://securetoken.google.com https://apis.google.com https://aigurulab.tech https://*.deepgram.com https://*.inngest.com",
  "frame-src 'self' https://accounts.google.com https://*.firebaseapp.com https://*.inngest.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
];

/**
 * `next dev` inlines scripts and opens a websocket, so the enforced policy needs
 * the dev allowances; without them the local app simply breaks.
 *
 * Report-only by default: a wrong directive on a deployed app is a blank screen,
 * so switch on enforcement with SECURITY_CSP=enforce once the report endpoint
 * (or the browser console) is clean.
 */
export function cspHeader(mode = process.env.SECURITY_CSP || "report-only") {
  const directives = [...CSP_BASE];

  if (process.env.NODE_ENV === "development") {
    directives[1] =
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://apis.google.com https://accounts.google.com";
    directives[6] =
      "connect-src 'self' ws: wss: https://*.supabase.co https://identitytoolkit.googleapis.com https://securetoken.google.com https://apis.google.com https://aigurulab.tech https://*.deepgram.com https://*.inngest.com";
  }

  if (process.env.SECURITY_CSP_REPORT_URI) {
    directives.push(`report-uri ${process.env.SECURITY_CSP_REPORT_URI}`);
  }

  const value = directives.join("; ");
  return {
    name: mode === "enforce" ? "Content-Security-Policy" : "Content-Security-Policy-Report-Only",
    value,
  };
}
