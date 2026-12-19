/**
 * Typed application errors.
 *
 * Every failure that crosses a boundary (route handler, server action, repository)
 * is normalised into an `AppError` so callers can map it to a stable code and an
 * HTTP status without inspecting arbitrary `Error` messages.
 */

export const ERROR_CODES = [
  "configuration_error",
  "unauthorized",
  "forbidden",
  "not_found",
  "validation_error",
  "conflict",
  "rate_limited",
  "provider_error",
  "database_error",
  "internal_error",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

const DEFAULT_STATUS: Record<ErrorCode, number> = {
  configuration_error: 500,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  validation_error: 422,
  conflict: 409,
  rate_limited: 429,
  provider_error: 502,
  database_error: 500,
  internal_error: 500,
};

export interface AppErrorOptions {
  code: ErrorCode;
  message: string;
  status?: number;
  /** Safe, non-sensitive context for clients (field names, provider id, ...). */
  details?: Record<string, string>;
  cause?: unknown;
}

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details?: Record<string, string>;
  override readonly cause?: unknown;

  constructor(options: AppErrorOptions) {
    super(options.message);
    this.name = "AppError";
    this.code = options.code;
    this.status = options.status ?? DEFAULT_STATUS[options.code];
    this.details = options.details;
    this.cause = options.cause;
  }

  static configuration(message: string, cause?: unknown): AppError {
    return new AppError({ code: "configuration_error", message, cause });
  }

  static unauthorized(message = "You need to sign in to continue."): AppError {
    return new AppError({ code: "unauthorized", message });
  }

  static forbidden(message = "You do not have access to this resource."): AppError {
    return new AppError({ code: "forbidden", message });
  }

  static notFound(message = "The requested resource was not found."): AppError {
    return new AppError({ code: "not_found", message });
  }

  static validation(
    message = "The submitted data is invalid.",
    details?: Record<string, string>,
  ): AppError {
    return new AppError({ code: "validation_error", message, details });
  }

  static database(message: string, cause?: unknown): AppError {
    return new AppError({ code: "database_error", message, cause });
  }

  static provider(message: string, cause?: unknown): AppError {
    return new AppError({ code: "provider_error", message, cause });
  }

  static internal(message: string, cause?: unknown): AppError {
    return new AppError({ code: "internal_error", message, cause });
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

/**
 * Wraps any thrown value into an `AppError`. Unknown errors are treated as
 * internal so their message is never sent to a client.
 */
export function toAppError(error: unknown): AppError {
  if (isAppError(error)) {
    return error;
  }

  if (error instanceof Error) {
    return new AppError({
      code: "internal_error",
      message: "An unexpected error occurred.",
      cause: error,
    });
  }

  return new AppError({
    code: "internal_error",
    message: "An unexpected error occurred.",
    cause: error,
  });
}
