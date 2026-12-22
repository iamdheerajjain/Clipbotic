// Input validation utilities
export class ValidationError extends Error {
  constructor(message, field) {
    super(message);
    this.name = "ValidationError";
    this.field = field;
  }
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Control characters, zero-width joiners and bidi overrides: none of them belong
// in a title, a topic or a script, and all of them are used to hide prompt
// injection or markup from a length/keyword check.
const INVISIBLE_RE =
  /[^\P{Cc}\n\t\r]|\u200B|\u200C|\u200D|\u2060|[\u202A-\u202E\u2066-\u2069]/gu;

/** Strip the characters that only exist to fool a validator. */
export function sanitizeText(value) {
  if (typeof value !== "string") return value;
  return value.replace(INVISIBLE_RE, "");
}

export const validators = {
  // String validation
  string: (value, fieldName, options = {}) => {
    if (typeof value !== "string") {
      throw new ValidationError(`${fieldName} must be a string`, fieldName);
    }

    const trimmed = sanitizeText(value).trim();

    if (options.required && trimmed.length === 0) {
      throw new ValidationError(`${fieldName} is required`, fieldName);
    }

    if (options.minLength && trimmed.length < options.minLength) {
      throw new ValidationError(
        `${fieldName} must be at least ${options.minLength} characters`,
        fieldName,
      );
    }

    if (options.maxLength && trimmed.length > options.maxLength) {
      throw new ValidationError(
        `${fieldName} must be no more than ${options.maxLength} characters`,
        fieldName,
      );
    }

    if (options.pattern && !options.pattern.test(trimmed)) {
      throw new ValidationError(`${fieldName} format is invalid`, fieldName);
    }

    return trimmed;
  },

  // Supabase/Postgres UUID - the only shape an id may take
  uid: (value, fieldName) =>
    validators.string(value, fieldName, {
      required: true,
      maxLength: 36,
      pattern: UUID_RE,
    }),

  // Enumerated values: never let a free-form string reach a lookup or a prompt
  oneOf: (allowed, fieldName) => (value) => {
    const normalized = validators.string(value, fieldName, { maxLength: 100 });
    if (!allowed.includes(normalized)) {
      throw new ValidationError(
        `${fieldName} is not one of the allowed values`,
        fieldName,
      );
    }
    return normalized;
  },

  integer: (
    value,
    fieldName,
    { min = 0, max = Number.MAX_SAFE_INTEGER } = {},
  ) => {
    const number =
      typeof value === "number" ? value : Number(String(value).trim());
    if (!Number.isInteger(number) || number < min || number > max) {
      throw new ValidationError(
        `${fieldName} must be a whole number`,
        fieldName,
      );
    }
    return number;
  },

  // Email validation
  email: (value, fieldName) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return validators.string(value, fieldName, {
      required: true,
      pattern: emailRegex,
      maxLength: 254,
    });
  },

  // ID validation (for Supabase UUIDs)
  id: (value, fieldName) => {
    if (typeof value !== "string" || value.length < 20) {
      throw new ValidationError(`${fieldName} must be a valid ID`, fieldName);
    }
    return value;
  },

  // Absolute or https URL only - blocks javascript:, data: and file: schemes
  url: (value, fieldName) => {
    const raw = validators.string(value, fieldName, { maxLength: 2048 });
    let parsed;
    try {
      parsed = new URL(raw);
    } catch {
      throw new ValidationError(`${fieldName} must be a valid URL`, fieldName);
    }
    if (!/^https?:$/.test(parsed.protocol)) {
      throw new ValidationError(
        `${fieldName} must be an http(s) URL`,
        fieldName,
      );
    }
    return parsed.href;
  },

  // Object validation
  object: (value, fieldName, schema) => {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      throw new ValidationError(`${fieldName} must be an object`, fieldName);
    }

    const validated = {};
    for (const [key, validator] of Object.entries(schema)) {
      if (value[key] !== undefined) {
        validated[key] = validator(value[key], key);
      }
    }

    return validated;
  },

  // Array validation
  array: (value, fieldName, itemValidator, options = {}) => {
    if (!Array.isArray(value)) {
      throw new ValidationError(`${fieldName} must be an array`, fieldName);
    }

    if (options.minLength && value.length < options.minLength) {
      throw new ValidationError(
        `${fieldName} must have at least ${options.minLength} items`,
        fieldName,
      );
    }

    if (options.maxLength && value.length > options.maxLength) {
      throw new ValidationError(
        `${fieldName} must have no more than ${options.maxLength} items`,
        fieldName,
      );
    }

    return value.map((item, index) =>
      itemValidator(item, `${fieldName}[${index}]`),
    );
  },

  // Optional validation
  optional: (validator) => {
    return (value, fieldName) => {
      if (value === undefined || value === null) {
        return undefined;
      }
      return validator(value, fieldName);
    };
  },
};

// Sanitization utilities
export const sanitizers = {
  // Remove HTML tags and dangerous characters
  html: (value) => {
    if (typeof value !== "string") return value;
    return value.replace(/[<>]/g, "");
  },

  // Remove script tags and dangerous content
  script: (value) => {
    if (typeof value !== "string") return value;
    return value.replace(
      /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
      "",
    );
  },

  // Normalize whitespace
  whitespace: (value) => {
    if (typeof value !== "string") return value;
    return value.replace(/\s+/g, " ").trim();
  },
};

/**
 * Validate a body against a field map.
 *
 * `strict` refuses keys the schema never mentioned, so a caller cannot smuggle
 * extra columns into a database write by adding them to the JSON body.
 */
export function validateSchema(data, schema, { strict = true } = {}) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new ValidationError("A JSON object is required", "body");
  }

  const validated = {};
  const errors = [];

  for (const [fieldName, validator] of Object.entries(schema)) {
    try {
      if (data[fieldName] !== undefined) {
        validated[fieldName] = validator(data[fieldName], fieldName);
      }
    } catch (error) {
      if (error instanceof ValidationError) {
        errors.push(error);
      } else {
        errors.push(
          new ValidationError(`Validation failed for ${fieldName}`, fieldName),
        );
      }
    }
  }

  if (strict) {
    const unexpected = Object.keys(data).filter((key) => !(key in schema));
    if (unexpected.length > 0) {
      errors.push(
        new ValidationError(
          `Unsupported field${unexpected.length > 1 ? "s" : ""}: ${unexpected.slice(0, 5).join(", ")}`,
          unexpected[0],
        ),
      );
    }
  }

  if (errors.length > 0) {
    // Keep the first failure typed as a ValidationError so the API layer maps it
    // to 400 with a generic message instead of leaking internals.
    throw errors[0];
  }

  return validated;
}
