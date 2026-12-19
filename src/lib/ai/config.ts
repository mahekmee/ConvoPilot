import { z } from "zod";

import { AppError } from "@/lib/errors/app-error";

export const AI_PROVIDER_IDS = [
  "openai-compatible",
  "anthropic",
  "gemini",
  "ollama",
] as const;

export type AiProviderId = (typeof AI_PROVIDER_IDS)[number];

export interface AiConfig {
  provider: AiProviderId;
  model: string;
  baseUrl: string;
  apiKey?: string;
  embeddingModel?: string;
  timeoutMs: number;
}

const DEFAULT_BASE_URLS: Record<AiProviderId, string> = {
  "openai-compatible": "https://api.openai.com/v1",
  anthropic: "https://api.anthropic.com/v1",
  gemini: "https://generativelanguage.googleapis.com/v1beta",
  ollama: "http://127.0.0.1:11434/v1",
};

const DEFAULT_MODELS: Record<AiProviderId, string> = {
  "openai-compatible": "gpt-4.1-mini",
  anthropic: "claude-sonnet-4-5",
  gemini: "gemini-2.5-flash",
  ollama: "llama3.1",
};

const DEFAULT_TIMEOUT_MS = 30_000;

const rawEnvSchema = z.object({
  AI_PROVIDER: z.enum(AI_PROVIDER_IDS).default("ollama"),
  AI_MODEL: z.string().trim().min(1).optional(),
  AI_API_KEY: z.string().trim().min(1).optional(),
  AI_BASE_URL: z.url().optional(),
  AI_EMBEDDING_MODEL: z.string().trim().min(1).optional(),
  AI_TIMEOUT_MS: z.coerce
    .number()
    .int("AI_TIMEOUT_MS must be a whole number of milliseconds.")
    .min(1_000)
    .max(120_000)
    .default(DEFAULT_TIMEOUT_MS),
});

export type AiEnvInput = Record<string, string | undefined>;

/** Empty strings in `.env.local` (`AI_MODEL=`) mean "not set", not "invalid". */
function withoutEmptyValues(env: AiEnvInput): AiEnvInput {
  const result: AiEnvInput = {};
  for (const [key, value] of Object.entries(env)) {
    if (typeof value === "string" && value.trim() !== "") {
      result[key] = value.trim();
    }
  }
  return result;
}

/**
 * Resolves and validates AI provider configuration. Provider keys never leave the
 * server: this module is only imported by server-side code.
 */
export function resolveAiConfig(
  env: AiEnvInput = process.env as AiEnvInput,
): AiConfig {
  const parsed = rawEnvSchema.safeParse(withoutEmptyValues(env));

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw AppError.configuration(`Invalid AI configuration: ${details}`);
  }

  const values = parsed.data;
  const provider = values.AI_PROVIDER;

  if (provider !== "ollama" && !values.AI_API_KEY) {
    throw AppError.configuration(
      `AI_API_KEY is required when AI_PROVIDER=${provider}. Add it to .env.local (server-side only).`,
    );
  }

  return {
    provider,
    model: values.AI_MODEL ?? DEFAULT_MODELS[provider],
    baseUrl: (values.AI_BASE_URL ?? DEFAULT_BASE_URLS[provider]).replace(/\/+$/, ""),
    ...(values.AI_API_KEY ? { apiKey: values.AI_API_KEY } : {}),
    ...(values.AI_EMBEDDING_MODEL ? { embeddingModel: values.AI_EMBEDDING_MODEL } : {}),
    timeoutMs: values.AI_TIMEOUT_MS,
  };
}

/** Non-throwing status used by `/api/health`; never includes the API key. */
export function describeAiConfig(
  env: AiEnvInput = process.env as AiEnvInput,
): { configured: boolean; provider?: AiProviderId; model?: string; error?: string } {
  try {
    const config = resolveAiConfig(env);
    return {
      configured: true,
      provider: config.provider,
      model: config.model,
    };
  } catch (error) {
    return {
      configured: false,
      ...(error instanceof AppError ? { error: error.message } : {}),
    };
  }
}
