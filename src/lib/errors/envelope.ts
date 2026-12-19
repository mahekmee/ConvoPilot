import {
  type AppError,
  type ErrorCode,
  isAppError,
  toAppError,
} from "@/lib/errors/app-error";

export interface ErrorEnvelope {
  error: {
    code: ErrorCode;
    message: string;
    requestId?: string;
    details?: Record<string, string>;
  };
}

export interface SuccessEnvelope<T> {
  data: T;
}

export interface ErrorResult {
  status: number;
  body: ErrorEnvelope;
}

/**
 * Codes whose messages are written for humans and safe to return to the client.
 * Database/internal failures fall back to a generic message so SQL details, stack
 * traces, and provider payloads never reach the browser.
 */
const CLIENT_SAFE_CODES: ReadonlySet<ErrorCode> = new Set<ErrorCode>([
  "configuration_error",
  "unauthorized",
  "forbidden",
  "not_found",
  "validation_error",
  "conflict",
  "rate_limited",
  "provider_error",
]);

const GENERIC_MESSAGE = "Something went wrong. Please try again.";

export function successEnvelope<T>(data: T): SuccessEnvelope<T> {
  return { data };
}

export function errorEnvelope(
  error: AppError,
  options: { requestId?: string } = {},
): ErrorResult {
  const safe = CLIENT_SAFE_CODES.has(error.code);

  return {
    status: error.status,
    body: {
      error: {
        code: error.code,
        message: safe ? error.message : GENERIC_MESSAGE,
        ...(options.requestId ? { requestId: options.requestId } : {}),
        ...(safe && error.details ? { details: error.details } : {}),
      },
    },
  };
}

/** Normalises anything thrown at a boundary into an error envelope. */
export function toErrorResult(
  error: unknown,
  options: { requestId?: string } = {},
): ErrorResult {
  return errorEnvelope(isAppError(error) ? error : toAppError(error), options);
}
