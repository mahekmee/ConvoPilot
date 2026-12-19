import { z } from "zod";

import { AppError } from "@/lib/errors/app-error";

/** A provider call that failed. `retryable` marks transient failures (5xx, timeout). */
export class ProviderRequestError extends AppError {
  readonly retryable: boolean;

  constructor(
    message: string,
    options: { retryable: boolean; status?: number; cause?: unknown } = {
      retryable: false,
    },
  ) {
    super({
      code: options.status === 429 ? "rate_limited" : "provider_error",
      message,
      cause: options.cause,
      ...(options.status ? { details: { providerStatus: String(options.status) } } : {}),
    });
    this.name = "ProviderRequestError";
    this.retryable = options.retryable;
  }
}

export interface JsonRequestOptions {
  url: string;
  body: unknown;
  headers?: Record<string, string>;
  timeoutMs: number;
  signal?: AbortSignal;
  /** Human-readable provider name for error messages. */
  providerLabel: string;
}

function combineSignals(timeoutMs: number, signal?: AbortSignal): AbortSignal {
  const timeout = AbortSignal.timeout(timeoutMs);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

function isTimeoutError(error: unknown): boolean {
  return error instanceof Error && error.name === "TimeoutError";
}

/**
 * Performs a JSON POST and validates the response shape with Zod.
 * Provider response bodies are never surfaced to callers: they can echo prompts.
 */
export async function postJson<T>(
  schema: z.ZodType<T>,
  options: JsonRequestOptions,
): Promise<T> {
  let response: Response;

  try {
    response = await fetch(options.url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        ...options.headers,
      },
      body: JSON.stringify(options.body),
      signal: combineSignals(options.timeoutMs, options.signal),
      cache: "no-store",
    });
  } catch (error) {
    if (isTimeoutError(error)) {
      throw new ProviderRequestError(
        `${options.providerLabel} did not respond within ${options.timeoutMs}ms.`,
        { retryable: true, cause: error },
      );
    }
    if (isAbortError(error)) {
      throw new ProviderRequestError("The AI request was cancelled.", {
        retryable: false,
        cause: error,
      });
    }
    throw new ProviderRequestError(
      `Could not reach ${options.providerLabel}. Check AI_BASE_URL and your network connection.`,
      { retryable: true, cause: error },
    );
  }

  if (!response.ok) {
    throw new ProviderRequestError(
      providerErrorMessage(options.providerLabel, response.status),
      {
        retryable: response.status >= 500,
        status: response.status,
      },
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch (error) {
    throw new ProviderRequestError(
      `${options.providerLabel} returned a response that was not valid JSON.`,
      { retryable: true, cause: error },
    );
  }

  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new ProviderRequestError(
      `${options.providerLabel} returned an unexpected response shape.`,
      { retryable: false, cause: parsed.error },
    );
  }

  return parsed.data;
}

export function providerErrorMessage(label: string, status: number): string {
  if (status === 401 || status === 403) {
    return `${label} rejected the configured credentials. Check AI_API_KEY.`;
  }
  if (status === 404) {
    return `${label} did not recognise the model or endpoint. Check AI_MODEL and AI_BASE_URL.`;
  }
  if (status === 429) {
    return `${label} rate limit reached. Try again shortly.`;
  }
  if (status >= 500) {
    return `${label} is temporarily unavailable (status ${status}).`;
  }
  return `${label} rejected the request (status ${status}).`;
}

export interface StreamRequestOptions extends Omit<JsonRequestOptions, "body"> {
  body: unknown;
}

/** Opens an SSE/NDJSON stream and returns the response body reader. */
export async function requestStream(
  options: StreamRequestOptions,
): Promise<ReadableStreamDefaultReader<Uint8Array>> {
  let response: Response;

  try {
    response = await fetch(options.url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "text/event-stream",
        ...options.headers,
      },
      body: JSON.stringify(options.body),
      signal: combineSignals(options.timeoutMs, options.signal),
      cache: "no-store",
    });
  } catch (error) {
    if (isTimeoutError(error)) {
      throw new ProviderRequestError(
        `${options.providerLabel} did not respond within ${options.timeoutMs}ms.`,
        { retryable: true, cause: error },
      );
    }
    throw new ProviderRequestError(
      `Could not reach ${options.providerLabel}.`,
      { retryable: true, cause: error },
    );
  }

  if (!response.ok || !response.body) {
    throw new ProviderRequestError(
      providerErrorMessage(options.providerLabel, response.status),
      { retryable: response.status >= 500, status: response.status },
    );
  }

  return response.body.getReader();
}

/**
 * Yields complete SSE `data:` payloads. Handles chunk boundaries and multi-line
 * events without buffering the whole stream.
 */
export async function* readSseData(
  reader: ReadableStreamDefaultReader<Uint8Array>,
): AsyncGenerator<string> {
  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) {
        break;
      }
      buffer += decoder.decode(value, { stream: true });

      let boundary = buffer.indexOf("\n\n");
      while (boundary !== -1) {
        const event = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        const dataLines = event
          .split("\n")
          .filter((line) => line.startsWith("data:"))
          .map((line) => line.slice(5).trim());
        if (dataLines.length > 0) {
          yield dataLines.join("\n");
        }
        boundary = buffer.indexOf("\n\n");
      }
    }
  } finally {
    reader.releaseLock();
  }
}
