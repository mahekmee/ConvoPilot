import { z } from "zod";

import { AppError } from "@/lib/errors/app-error";
import { logger } from "@/lib/logging/logger";

import { ProviderRequestError } from "./providers/http";
import type { ChatMessage, ChatProvider } from "./types";

const MAX_ATTEMPTS = 2;
const MAX_FEEDBACK_CHARS = 300;

export interface StructuredGenerationRequest<T> {
  schema: z.ZodType<T>;
  messages: ChatMessage[];
  /** Versioned prompt id, e.g. `provider-check@1`. Recorded in logs. */
  promptId: string;
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
}

export interface StructuredGenerationResult<T> {
  data: T;
  raw: string;
  attempts: number;
  provider: string;
  model: string;
}

/**
 * Best-effort JSON extraction: models sometimes wrap JSON in markdown fences or
 * add a sentence before/after the object.
 */
export function extractJson(raw: string): unknown {
  const trimmed = raw.trim();
  if (trimmed === "") {
    return undefined;
  }

  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/, "")
    .trim();

  const direct = tryParse(unfenced);
  if (direct !== undefined) {
    return direct;
  }

  const firstBrace = unfenced.indexOf("{");
  const lastBrace = unfenced.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return tryParse(unfenced.slice(firstBrace, lastBrace + 1));
  }

  return undefined;
}

function tryParse(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

function isRetryable(error: unknown): boolean {
  return error instanceof ProviderRequestError && error.retryable;
}

function describeIssues(error: z.ZodError): string {
  return error.issues
    .slice(0, 5)
    .map((issue) => {
      const path = issue.path.length > 0 ? issue.path.join(".") : "root";
      return `${path}: ${issue.message}`;
    })
    .join("; ")
    .slice(0, MAX_FEEDBACK_CHARS);
}

/**
 * Calls the provider and validates the response against a Zod schema.
 * Invalid output or a transient provider failure is retried once; anything still
 * invalid throws instead of being persisted.
 */
export async function generateStructured<T>(
  provider: ChatProvider,
  request: StructuredGenerationRequest<T>,
): Promise<StructuredGenerationResult<T>> {
  let messages = request.messages;
  let feedback: string | undefined;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    let content: string;
    let model = provider.model;

    try {
      const response = await provider.complete({
        messages,
        jsonMode: true,
        temperature: request.temperature ?? 0,
        ...(request.maxTokens ? { maxTokens: request.maxTokens } : {}),
        ...(request.signal ? { signal: request.signal } : {}),
      });
      content = response.content;
      model = response.model;
    } catch (error) {
      if (attempt < MAX_ATTEMPTS && isRetryable(error)) {
        logger.warn("ai.provider.retry", {
          promptId: request.promptId,
          provider: provider.id,
          attempt,
        });
        continue;
      }
      throw error;
    }

    const json = extractJson(content);
    if (json !== undefined) {
      const parsed = request.schema.safeParse(json);
      if (parsed.success) {
        return {
          data: parsed.data,
          raw: content,
          attempts: attempt,
          provider: provider.id,
          model,
        };
      }
      feedback = describeIssues(parsed.error);
    } else {
      feedback = "the reply was not valid JSON";
    }

    logger.warn("ai.structured.invalid", {
      promptId: request.promptId,
      provider: provider.id,
      attempt,
      feedback,
    });

    if (attempt < MAX_ATTEMPTS) {
      messages = [
        ...request.messages,
        { role: "assistant", content: content.slice(0, 2_000) },
        {
          role: "user",
          content: `Your previous reply was rejected by the schema validator (${feedback}). Reply again with only one valid JSON object and no extra text.`,
        },
      ];
    }
  }

  throw AppError.provider(
    "The AI provider did not return a valid structured response. Nothing was saved.",
  );
}
