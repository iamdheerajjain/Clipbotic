/**
 * The single way the client talks to its own API.
 *
 * Every request carries the Firebase ID token as a bearer credential, so the
 * server derives identity from a verified token instead of from a `userId` in the
 * request body. The token is held in memory by the auth provider and never read
 * back from a cookie here.
 *
 * Errors come back as `ApiError` with the message the server wrote for the user;
 * internal detail never reaches the UI because the API layer does not send any.
 */

/** Set by the auth provider once Firebase is ready. */
let tokenProvider = null;

export class ApiError extends Error {
  constructor(message, { status = 0, code = "UNKNOWN_ERROR" } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export function setAuthTokenProvider(provider) {
  tokenProvider = typeof provider === "function" ? provider : null;
}

async function bearer(forceRefresh) {
  if (!tokenProvider) return null;
  try {
    return await tokenProvider(forceRefresh);
  } catch (error) {
    console.warn("Could not read the auth token:", error?.message);
    return null;
  }
}

/**
 * @param {string} path - same-origin API path
 * @param {{ method?: string, body?: any, signal?: AbortSignal, headers?: Record<string,string>,
 *   raw?: boolean, forceRefresh?: boolean }} options
 * @returns {Promise<any>} parsed JSON, or the raw Response when `raw` is set
 */
export async function apiFetch(path, options = {}) {
  const {
    method = "GET",
    body,
    signal,
    headers = {},
    raw = false,
    forceRefresh = false,
  } = options;

  const send = async (token, retry) => {
    const response = await fetch(path, {
      method,
      // Same-origin cookies still ride along, so a page reload works before the
      // token provider has run
      credentials: "same-origin",
      signal,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    // An expired token is the one failure worth re-asking Firebase about
    if (response.status === 401 && !retry) {
      const fresh = await bearer(true);
      if (fresh && fresh !== token) return send(fresh, true);
    }

    return response;
  };

  const response = await send(await bearer(forceRefresh), false);

  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    throw new ApiError(detail?.error || `Request failed (${response.status})`, {
      status: response.status,
      code: detail?.code || "HTTP_ERROR",
    });
  }

  if (raw) return response;

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    return response.text();
  }
  return response.json();
}

/** POST with a JSON body. */
export function apiPost(path, body, options) {
  return apiFetch(path, { ...options, method: "POST", body });
}

/**
 * Turn a fetch rejection into the sentence to show the user. Aborts are not
 * errors, so the caller can bail out quietly.
 */
export function describeApiError(
  error,
  fallback = "The request did not go through",
) {
  if (error?.name === "AbortError") return null;
  if (error instanceof ApiError) {
    if (error.status === 429) {
      return "Rate limit reached, try again in a moment";
    }
    return error.message || fallback;
  }
  return fallback;
}

/**
 * Exchange the in-memory token for the HttpOnly session cookie, so later requests
 * are authenticated without another round-trip to Google. Failure is not fatal -
 * the bearer path still works.
 */
export async function syncSession() {
  if (!tokenProvider) return null;
  try {
    return await apiFetch("/api/auth/session", { method: "POST" });
  } catch (error) {
    console.warn("Session exchange failed:", error?.message);
    return null;
  }
}

/** Drop the session cookie on sign-out. */
export async function endSession() {
  try {
    await apiFetch("/api/auth/session", { method: "DELETE" });
  } catch {
    // The cookie is already useless without the token that minted it
  }
}
