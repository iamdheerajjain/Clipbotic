/**
 * Hashing and signing primitives.
 *
 * Web Crypto only, on purpose: the same module has to run inside the proxy
 * (edge runtime) and inside `runtime = "nodejs"` route handlers. Everything here
 * is async because `crypto.subtle` is async in both environments.
 *
 * What each helper is for in this app:
 * - sha256Hex        → fingerprinting bearer tokens before they are used as a
 *                      cache key, and hashing client IPs so rate-limit state
 *                      never stores a raw address.
 * - hmacHex          → keyed digests (session payload signature).
 * - signPayload /
 *   verifyPayload    → tamper-proof, readable session cookies.
 * - constantTimeEqual → comparing digests without leaking how early they differed.
 * - randomToken      → secrets (SESSION_SECRET) with OS entropy.
 */

const text = new TextEncoder();

const HEX = "0123456789abcdef";

function bytesToHex(bytes) {
  let out = "";
  for (const byte of bytes) out += HEX[byte >> 4] + HEX[byte & 15];
  return out;
}

function toArrayBuffer(value) {
  const encoded = text.encode(value);
  return encoded.buffer.slice(
    encoded.byteOffset,
    encoded.byteOffset + encoded.byteLength,
  );
}

/* ---------------------------------- base64url --------------------------------- */

function bytesToBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64UrlToBytes(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/* ----------------------------------- digest ----------------------------------- */

/** Lowercase hex SHA-256. Domain-separated so a fingerprint is never reusable
 *  as somebody else's digest. */
export async function sha256Hex(value, namespace = "clipbotic") {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    toArrayBuffer(`${namespace}|${value}`),
  );
  return bytesToHex(new Uint8Array(digest));
}

async function importHmacKey(secret) {
  return crypto.subtle.importKey(
    "raw",
    toArrayBuffer(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

/** HMAC-SHA256 as hex. Returns "" for an empty secret so callers can fall back
 *  to a stricter path instead of signing with nothing. */
export async function hmacHex(secret, value) {
  if (!secret) return "";
  const key = await importHmacKey(secret);
  const signature = await crypto.subtle.sign("HMAC", key, toArrayBuffer(value));
  return bytesToHex(new Uint8Array(signature));
}

/**
 * Compare two digests without early-exiting on the first mismatched character.
 * Length is compared up front (a length difference is not secret here) so the
 * loop always runs a fixed number of iterations for equal-length inputs.
 */
export function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  if (a.length !== b.length || a.length === 0) return false;

  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/** URL-safe random secret. 32 bytes is a full HMAC-SHA256 key. */
export function randomToken(bytes = 32) {
  const buffer = new Uint8Array(bytes);
  crypto.getRandomValues(buffer);
  return bytesToBase64Url(buffer);
}

/* ------------------------------ signed payloads ------------------------------- */

/** `base64url(json).base64url(hmac)` — readable, not encrypted. Never put a
 *  secret in it; the signature is what makes it tamper-evident. */
export async function signPayload(secret, payload, { maxAgeMs } = {}) {
  if (!secret || !payload || typeof payload !== "object") return "";

  const body = { ...payload, iat: Math.floor(Date.now() / 1000) };
  if (maxAgeMs) body.exp = body.iat + Math.floor(maxAgeMs / 1000);

  const encoded = bytesToBase64Url(text.encode(JSON.stringify(body)));
  const signature = await hmacHex(secret, encoded);
  if (!signature) return "";

  return `${encoded}.${bytesToBase64Url(hexToBytes(signature))}`;
}

/** Resolve to the payload, or null when the signature is bad or it expired. */
export async function verifyPayload(secret, signed) {
  if (!secret || typeof signed !== "string") return null;

  const dot = signed.lastIndexOf(".");
  if (dot <= 0) return null;

  const encoded = signed.slice(0, dot);
  const provided = signed.slice(dot + 1);

  let expectedHex = "";
  try {
    expectedHex = await hmacHex(secret, encoded);
  } catch {
    return null;
  }
  if (!expectedHex) return null;

  let signatureBytes;
  try {
    signatureBytes = base64UrlToBytes(provided);
  } catch {
    return null;
  }
  if (!constantTimeEqual(expectedHex, bytesToHex(signatureBytes))) return null;

  let payload;
  try {
    payload = JSON.parse(new TextDecoder().decode(base64UrlToBytes(encoded)));
  } catch {
    return null;
  }
  if (!payload || typeof payload !== "object") return null;

  const now = Math.floor(Date.now() / 1000);
  if (payload.exp && Number(payload.exp) <= now) return null;
  if (payload.iat && Number(payload.iat) > now + 60) return null;

  return payload;
}

function hexToBytes(hex) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}
