/**
 * Role-based access control.
 *
 * Roles are resolved server-side from the verified identity — never from a field
 * in the request body, which is the hole this closes: a client used to post its
 * own `userId`/`userEmail` and the server believed it.
 *
 * Add a role in ADMIN_EMAILS (comma separated) for support/debug access.
 */

export const ROLE_GUEST = "guest";
export const ROLE_MEMBER = "member";
export const ROLE_PREMIUM = "premium";
export const ROLE_ADMIN = "admin";

/** Higher rank implies every lower rank's permissions. */
const RANK = {
  [ROLE_GUEST]: 0,
  [ROLE_MEMBER]: 1,
  [ROLE_PREMIUM]: 2,
  [ROLE_ADMIN]: 3,
};

/** Minimum role for each capability, plus the per-role quota where it matters. */
const CAPABILITIES = {
  "script:generate": {
    min: ROLE_MEMBER,
    limit: { limit: 10, windowMs: 60_000 },
  },
  "video:create": {
    min: ROLE_MEMBER,
    limit: { limit: 3, windowMs: 5 * 60_000 },
  },
  "video:read:own": { min: ROLE_MEMBER },
  "video:update:own": { min: ROLE_MEMBER },
  "video:delete:own": { min: ROLE_MEMBER },
  "video:export": {
    min: ROLE_MEMBER,
    limit: { limit: 2, windowMs: 5 * 60_000 },
  },
  "video:read:any": { min: ROLE_ADMIN },
  "users:read:any": { min: ROLE_ADMIN },
};

/** Premium is a credits tier until there is a billing table to ask. */
const PREMIUM_CREDITS = Number(process.env.PREMIUM_CREDITS_THRESHOLD || 25);

function adminEmails() {
  return new Set(
    String(process.env.ADMIN_EMAILS || "")
      .split(",")
      .map((entry) => entry.trim().toLowerCase())
      .filter(Boolean),
  );
}

/**
 * @param {{ email?: string, credits?: number }} identity verified server-side
 */
export function roleFor(identity) {
  if (!identity) return ROLE_GUEST;

  const email = String(identity.email || "").toLowerCase();
  if (email && adminEmails().has(email)) return ROLE_ADMIN;

  const credits = Number(identity.credits);
  if (Number.isFinite(credits) && credits >= PREMIUM_CREDITS)
    return ROLE_PREMIUM;

  return ROLE_MEMBER;
}

export function hasRole(role, minimum) {
  return (RANK[role] ?? 0) >= (RANK[minimum] ?? 0);
}

export function can(role, permission) {
  const capability = CAPABILITIES[permission];
  if (!capability) return false;
  return hasRole(role, capability.min);
}

/** The quota that applies to a capability, widened for higher tiers. */
export function quotaFor(role, permission) {
  const base = CAPABILITIES[permission]?.limit;
  if (!base) return null;

  const multiplier = role === ROLE_ADMIN ? 5 : role === ROLE_PREMIUM ? 3 : 1;
  return { limit: base.limit * multiplier, windowMs: base.windowMs };
}

export function isOwner(session, row) {
  if (!session?.userId || !row) return false;
  const owner = row.uid ?? row.userId ?? row.ownerId;
  return String(owner || "") === String(session.userId);
}

export const ROLE_LIST = Object.keys(RANK);
