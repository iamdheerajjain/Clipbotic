/**
 * Rate limiting and lockout tracking.
 *
 * Two backends, same contract:
 * - Upstash Redis over its REST API (plain fetch, no dependency) when
 *   UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN are set. This is the only
 *   mode that holds across serverless instances.
 * - An in-process fixed window otherwise. Correct for `next dev` and a single
 *   long-lived node process, advisory everywhere else — which is why every
 *   expensive route also keys on the verified user id, and an authenticated
 *   bucket cannot be rotated by changing headers.
 *
 * Keys are always digested (see `hashIdentifier`) so limit state never contains
 * a raw IP address or token.
 */

import { sha256Hex } from "./crypto";

const windows = new Map();
const failures = new Map();

const SWEEP_AT = 5000;

function sweep(now) {
  for (const [key, entry] of windows) {
    if (entry.resetAt <= now) windows.delete(key);
  }
  for (const [key, entry] of failures) {
    // A streak only goes when both the cooldown and the counting window are past
    if (entry.until <= now && (entry.windowEnd || 0) <= now)
      failures.delete(key);
  }
}

function envFlag(name, fallback = true) {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  return !["0", "false", "no"].includes(raw.toLowerCase());
}

function redisConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : null;
}

/** Stable, non-reversible bucket name for whatever identifies the caller. */
export async function hashIdentifier(raw, namespace = "rl") {
  return sha256Hex(String(raw ?? "unknown"), namespace);
}

/**
 * Best available client address. `x-forwarded-for` is client-controlled, so this
 * is only meaningful behind a proxy that rewrites it (Vercel, every mainstream
 * host). Set TRUST_PROXY_HEADERS=false when the app is exposed directly.
 */
export function clientIp(req) {
  if (!envFlag("TRUST_PROXY_HEADERS", true)) return "unknown";

  const forwarded = req?.headers?.get?.("x-forwarded-for") ?? "";
  const first = String(forwarded).split(",")[0]?.trim();
  if (first) return first;

  return (
    req?.headers?.get?.("x-real-ip") ||
    req?.headers?.get?.("cf-connecting-ip") ||
    "unknown"
  );
}

async function consumeRedis({ url, token }, key, limit, windowMs, cost) {
  const seconds = Math.max(1, Math.ceil(windowMs / 1000));
  const response = await fetch(`${url.replace(/\/$/, "")}/MULTI`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify([
      ["INCRBY", key, cost],
      ["EXPIRE", key, seconds, "NX"],
      ["TTL", key],
    ]),
    cache: "no-store",
    signal: AbortSignal.timeout(1500),
  });

  if (!response.ok) throw new Error(`redis ${response.status}`);

  const results = await response.json();
  const count = Number(
    Array.isArray(results?.[0]) ? results[0][1] : results?.[0]?.result,
  );
  const ttlRow = Array.isArray(results?.[2])
    ? results[2][1]
    : results?.[2]?.result;
  const ttlSeconds = Number(ttlRow);

  const resetAt =
    Date.now() +
    (Number.isFinite(ttlSeconds) && ttlSeconds > 0 ? ttlSeconds : seconds) *
      1000;

  return {
    count: Number.isFinite(count) ? count : cost,
    resetAt,
  };
}

function consumeMemory(key, limit, windowMs, cost, now) {
  const existing = windows.get(key);
  if (!existing || existing.resetAt <= now) {
    const entry = { count: cost, resetAt: now + windowMs };
    windows.set(key, entry);
    if (windows.size > SWEEP_AT) sweep(now);
    return entry;
  }

  existing.count += cost;
  // Refresh recency so the sweep walks the hot end first.
  windows.delete(key);
  windows.set(key, existing);
  return existing;
}

/**
 * @returns {Promise<{ok: boolean, limit: number, remaining: number, resetAt: number, retryAfter: number, backend: string}>}
 */
export async function consume({ key, limit, windowMs = 60_000, cost = 1 }) {
  const redis = redisConfig();
  const now = Date.now();
  let count = 0;
  let resetAt = now + windowMs;
  let backend = "memory";

  if (redis) {
    try {
      const result = await consumeRedis(redis, key, limit, windowMs, cost);
      count = result.count;
      resetAt = result.resetAt;
      backend = "redis";
    } catch (error) {
      // A limiter that takes the site down when Redis blips is worse than a
      // per-instance one, so fall through to the in-process window.
      console.warn(
        "Rate limit store unavailable, using local window:",
        error?.message,
      );
      const entry = consumeMemory(key, limit, windowMs, cost, now);
      count = entry.count;
      resetAt = entry.resetAt;
      backend = "memory-fallback";
    }
  } else {
    const entry = consumeMemory(key, limit, windowMs, cost, now);
    count = entry.count;
    resetAt = entry.resetAt;
  }

  const retryAfter = Math.max(0, Math.ceil((resetAt - Date.now()) / 1000));

  return {
    ok: count <= limit,
    limit,
    remaining: Math.max(0, limit - count),
    resetAt,
    retryAfter,
    backend,
  };
}

/* --------------------------- brute-force lockout ------------------------------ */

/**
 * Exponential cooldown keyed on the thing being guessed at (an account, a
 * token-verifying endpoint). Returns the current lock state after the failure.
 *
 * Failures accumulate inside a counting window; a locked caller then sits out a
 * cooldown that doubles with each further attempt. Both windows are kept on the
 * entry so `lockState` can tell "still counting" apart from "cooldown expired" -
 * clearing the streak on an expired cooldown would make the lock unreachable.
 */
export async function recordFailure(
  rawKey,
  {
    threshold = 5,
    baseMs = 15_000,
    maxMs = 15 * 60_000,
    streakMs = 15 * 60_000,
  } = {},
) {
  const key = await hashIdentifier(rawKey, "lock");
  const now = Date.now();
  const entry = failures.get(key) || { count: 0, until: 0, windowEnd: 0 };

  // A long quiet period resets the streak: old suspicions are not held forever
  if (entry.windowEnd <= now) {
    entry.count = 0;
    entry.until = 0;
  }

  entry.count += 1;
  entry.windowEnd = now + streakMs;

  if (entry.count >= threshold) {
    const steps = Math.min(entry.count - threshold, 10);
    entry.until = now + Math.min(baseMs * 2 ** steps, maxMs);
  }
  failures.set(key, entry);

  if (failures.size > SWEEP_AT) sweep(now);

  return {
    count: entry.count,
    locked: entry.until > now,
    retryAfter: Math.max(0, Math.ceil((entry.until - now) / 1000)),
  };
}

/** Whether the caller is currently sitting out a cooldown. */
export async function lockState(rawKey) {
  const key = await hashIdentifier(rawKey, "lock");
  const entry = failures.get(key);
  if (!entry) return { locked: false, count: 0, retryAfter: 0 };

  const now = Date.now();

  // The counting window lapsed without ever locking: forget the streak
  if (entry.windowEnd <= now) {
    failures.delete(key);
    return { locked: false, count: 0, retryAfter: 0 };
  }

  if (entry.until > now) {
    return {
      locked: true,
      count: entry.count,
      retryAfter: Math.ceil((entry.until - now) / 1000),
    };
  }

  // Past the cooldown but still inside the window: the count carries over, so the
  // next failure escalates instead of starting again from one
  return { locked: false, count: entry.count, retryAfter: 0 };
}

/** A success clears the streak, so honest users never inherit an attacker's lock. */
export async function clearFailures(rawKey) {
  failures.delete(await hashIdentifier(rawKey, "lock"));
}
