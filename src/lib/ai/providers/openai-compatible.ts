import { z } from "zod";

import { AppError } from "@/lib/errors/app-error";
import type {
  ChatChunk,
  ChatProvider,
  ChatRequest,
  ChatResponse,
  EmbedRequest,
} from "@/lib/ai/types";

import {
  postJson,
  ProviderRequestError,
  readSseData,
  requestStream,
} from "./http";

const completionSchema = z.object({
  model: z.string().optional(),
  choices: z
    .array(
      z.object({
        message: z.object({
          content: z.string().nullable().optional(),
        }),
        finish_reason: z.string().nullish(),
      }),
    )
    .min(1),
  usage: z
    .object({
      prompt_tokens: z.number().optional(),
      completion_tokens: z.number().optional(),
      total_tokens: z.number().optional(),
    })
    .optional(),
});

const streamChunkSchema = z.object({
  choices: z
    .array(
      z.object({
        delta: z
          .object({
            content: z.string().nullable().optional(),
          })
          .optional(),
        finish_reason: z.string().nullish(),
      }),
    )
    .optional(),
});

const embeddingSchema = z.object({
  data: z.array(z.object({ embedding: z.array(z.number()) })).min(1),
});

export interface OpenAiCompatibleOptions {
  id?: string;
  label?: string;
  model: string;
  baseUrl: string;
  apiKey?: string;
  timeoutMs: number;
  embeddingModel?: string;
}

/**
 * Works with any OpenAI-compatible chat API (OpenAI, OpenRouter, Groq,
 * LM Studio, Ollama's /v1 endpoint, ...). Base URLs are normalised to include
 * `/chat/completions` at call time.
 */
export class OpenAiCompatibleProvider implements ChatProvider {
  readonly id: string;
  readonly model: string;
  private readonly label: string;
  private readonly baseUrl: string;
  private readonly apiKey?: string;
  private readonly timeoutMs: number;
  private readonly embeddingModel?: string;

  constructor(options: OpenAiCompatibleOptions) {
    this.id = options.id ?? "openai-compatible";
    this.label = options.label ?? "The AI provider";
    this.model = options.model;
    this.baseUrl = options.baseUrl;
    this.apiKey = options.apiKey;
    this.timeoutMs = options.timeoutMs;
    this.embeddingModel = options.embeddingModel;
  }

  private headers(): Record<string, string> {
    return this.apiKey ? { authorization: `Bearer ${this.apiKey}` } : {};
  }

  async complete(request: ChatRequest): Promise<ChatResponse> {
    const payload = await postJson(completionSchema, {
      url: `${this.baseUrl}/chat/completions`,
      providerLabel: this.label,
      timeoutMs: this.timeoutMs,
      signal: request.signal,
      headers: this.headers(),
      body: {
        model: this.model,
        messages: request.messages,
        temperature: request.temperature,
        max_tokens: request.maxTokens,
        ...(request.jsonMode ? { response_format: { type: "json_object" } } : {}),
      },
    });

    const choice = payload.choices[0];
    const content = choice?.message.content ?? "";
    if (!content.trim()) {
      throw new ProviderRequestError(`${this.label} returned an empty response.`, {
        retryable: true,
      });
    }

    return {
      content,
      provider: this.id,
      model: payload.model ?? this.model,
      ...(payload.usage
        ? {
            usage: {
              promptTokens: payload.usage.prompt_tokens,
              completionTokens: payload.usage.completion_tokens,
              totalTokens: payload.usage.total_tokens,
            },
          }
        : {}),
      ...(choice?.finish_reason ? { finishReason: choice.finish_reason } : {}),
    };
  }

  async *stream(request: ChatRequest): AsyncIterable<ChatChunk> {
    const reader = await requestStream({
      url: `${this.baseUrl}/chat/completions`,
      providerLabel: this.label,
      timeoutMs: this.timeoutMs,
      signal: request.signal,
      headers: this.headers(),
      body: {
        model: this.model,
        messages: request.messages,
        temperature: request.temperature,
        max_tokens: request.maxTokens,
        stream: true,
      },
    });

    for await (const data of readSseData(reader)) {
      if (data === "[DONE]") {
        yield { delta: "", done: true };
        return;
      }
      const parsed = streamChunkSchema.safeParse(safeJsonParse(data));
      if (!parsed.success) {
        continue;
      }
      const choice = parsed.data.choices?.[0];
      const delta = choice?.delta?.content ?? "";
      if (delta) {
        yield { delta, done: false };
      }
      if (choice?.finish_reason) {
        yield { delta: "", done: true };
        return;
      }
    }
  }

  async embed(request: EmbedRequest): Promise<number[]> {
    if (!this.embeddingModel) {
      throw AppError.configuration(
        `Embeddings are not configured for ${this.id}. Set AI_EMBEDDING_MODEL in .env.local.`,
      );
    }

    const payload = await postJson(embeddingSchema, {
      url: `${this.baseUrl}/embeddings`,
      providerLabel: this.label,
      timeoutMs: this.timeoutMs,
      signal: request.signal,
      headers: this.headers(),
      body: {
        model: request.model ?? this.embeddingModel,
        input: request.input,
      },
    });

    return payload.data[0].embedding;
  }
}

export function safeJsonParse(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}
