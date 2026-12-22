// Centralized error handling service
export class AppError extends Error {
  constructor(
    message,
    statusCode = 500,
    code = "INTERNAL_ERROR",
    details = null,
    options = {},
  ) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.timestamp = new Date().toISOString();
    // Response headers the caller must merge in (Retry-After, Allow, Vary)
    this.headers = options.headers || null;
    // Never show this error's message to a client; log it and answer generic
    this.opaque = Boolean(options.opaque);
  }
}

export class ValidationError extends AppError {
  constructor(message, details = null) {
    super(message, 400, "VALIDATION_ERROR", details);
    this.name = "ValidationError";
  }
}

export class AuthenticationError extends AppError {
  constructor(message = "Authentication required") {
    super(message, 401, "AUTHENTICATION_ERROR");
    this.name = "AuthenticationError";
  }
}

export class AuthorizationError extends AppError {
  constructor(message = "Access denied") {
    super(message, 403, "AUTHORIZATION_ERROR");
    this.name = "AuthorizationError";
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found") {
    super(message, 404, "NOT_FOUND");
    this.name = "NotFoundError";
  }
}

export class RateLimitError extends AppError {
  constructor(message = "Rate limit exceeded", { retryAfter = 60 } = {}) {
    super(message, 429, "RATE_LIMIT_EXCEEDED", null, {
      headers: { "Retry-After": String(Math.max(1, Math.ceil(retryAfter))) },
    });
    this.name = "RateLimitError";
    this.retryAfter = Math.max(1, Math.ceil(retryAfter));
  }
}

export class PayloadTooLargeError extends AppError {
  constructor(maxBytes) {
    super(
      `Request body must stay under ${Math.max(1, Math.round((maxBytes || 0) / 1024))} kB`,
      413,
      "PAYLOAD_TOO_LARGE",
    );
    this.name = "PayloadTooLargeError";
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message = "This service is temporarily unavailable") {
    super(message, 503, "SERVICE_UNAVAILABLE");
    this.name = "ServiceUnavailableError";
  }
}

// Error handler for API routes. Accepts a Web Request (headers.get) or a plain
// { url, method, headers } object so older callers keep working.
export function handleApiError(error, req) {
  const read = (name) =>
    req?.headers?.get?.(name) ??
    req?.headers?.[name.toLowerCase()] ??
    undefined;

  const isDev = process.env.NODE_ENV === "development";

  // Log with context. Ids and messages that belong to the caller's input are
  // kept; everything else stays in here rather than in the response.
  const errorContext = {
    timestamp: new Date().toISOString(),
    url: req?.url,
    method: req?.method,
    userAgent: read("user-agent"),
    ip: read("x-forwarded-for") || read("x-real-ip"),
    error: {
      name: error?.name,
      message: error?.message,
      stack: isDev ? error?.stack : undefined,
      code: error?.code,
      details: error?.details,
      cause: error?.cause,
    },
  };

  console.error("API Error:", errorContext);

  const headers = error?.headers ? { ...error.headers } : undefined;

  // Expected failures: the message was written for the user
  if (error instanceof AppError) {
    return {
      status: error.statusCode,
      headers,
      body: {
        error: error.opaque
          ? "The request could not be completed"
          : error.message,
        code: error.code,
        ...(isDev && error.details ? { details: error.details } : {}),
      },
    };
  }

  // Input validation coming from lib/validation.js
  if (error?.name === "ValidationError") {
    return {
      status: 400,
      headers,
      body: {
        error: "Invalid input data",
        code: "VALIDATION_ERROR",
        ...(isDev && { details: error.message }),
      },
    };
  }

  // Anything else is a bug or an upstream failure: answer generically so stack
  // traces, SQL fragments and third-party messages never reach the client.
  return {
    status: 500,
    headers,
    body: {
      error: "Something went wrong on our side, please try again",
      code: "INTERNAL_ERROR",
      ...(isDev && { details: error?.message }),
    },
  };
}

// Client-side error handler
export function handleClientError(error, context = "") {
  console.error(`Client Error${context ? ` in ${context}` : ""}:`, error);

  // Don't expose internal errors to users
  if (error.name === "AppError") {
    return {
      userMessage: error.message,
      code: error.code,
      canRetry: error.statusCode >= 500,
    };
  }

  return {
    userMessage: "Something went wrong. Please try again.",
    code: "UNKNOWN_ERROR",
    canRetry: true,
  };
}

// Async error wrapper for components
export function withErrorHandling(asyncFn) {
  return async (...args) => {
    try {
      return await asyncFn(...args);
    } catch (error) {
      const handled = handleClientError(error);
      throw new Error(handled.userMessage);
    }
  };
}
