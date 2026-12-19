import { z } from "zod";

import type {
  ChatChunk,
  ChatProvider,
  ChatRequest,
  ChatResponse,
  EmbedRequest,
} from "@/lib/ai/types";

import { postJson, ProviderRequestError, readSseData, requestStream } from "./http";
import { safeJsonParse } from "./openai-compatible";

const candidateSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z
          .object({
            parts: z.array(z.object({ text: z.string().optional() })).optional(),
          })
          .optional(),
        finishReason: z.string().nullish(),
      }),
    )
    .optional(),
  usageMetadata: z
    .object({
      promptTokenCount: z.number().optional(),
      candidatesTokenCount: z.number().optional(),
      totalTokenCount: z.number().optional(),
    })
    .optional(),
  promptFeedback: z.object({ blockReason: z.string().optional() }).optional(),
});

const embeddingSchema = z.object({
  embedding: z.object({ values: z.array(z.number()) }),
});

const DEFAULT_EMBEDDING_MODEL = "text-embedding-004";

export interface GeminiProviderOptions {
  model: string;
  baseUrl: string;
  apiKey: string;
  timeoutMs: number;
  embeddingModel?: string;
}

/** Google Gemini `generateContent` API. */
export class GeminiProvider implements ChatProvider {
  readonly id = "gemini";
  readonly model: string;
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly timeoutMs: number;
  private readonly embeddingModel: string;

  constructor(options: GeminiProviderOptions) {
    this.model = options.model;
    this.baseUrl = options.baseUrl;
    this.apiKey = options.apiKey;
    this.timeoutMs = options.timeoutMs;
    this.embeddingModel = options.embeddingModel ?? DEFAULT_EMBEDDING_MODEL;
  }

  private body(request: ChatRequest): Record<string, unknown> {
    const system = request.messages
      .filter((message) => message.role === "system")
      .map((message) => message.content)
      .join("\n\n");

    return {
      ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
      contents: request.messages
        .filter((message) => message.role !== "system")
        .map((message) => ({
          role: message.role === "assistant" ? "model" : "user",
          parts: [{ text: message.content }],
        })),
      generationConfig: {
        temperature: request.temperature,
        maxOutputTokens: request.maxTokens,
        ...(request.jsonMode ? { responseMimeType: "application/json" } : {}),
      },
    };
  }

  private extract(payload: z.infer<typeof candidateSchema>): {
    content: string;
    finishReason?: string;
  } {
    if (payload.promptFeedback?.blockReason) {
      throw new ProviderRequestError(
        `Gemini blocked the request (${payload.promptFeedback.blockReason}).`,
        { retryable: false },
      );
    }

    const candidate = payload.candidates?.[0];
    const content =
      candidate?.content?.parts
        ?.map((part) => part.text ?? "")
        .join("") ?? "";

    return {
      content,
      ...(candidate?.finishReason ? { finishReason: candidate.finishReason } : {}),
    };
  }

  async complete(request: ChatRequest): Promise<ChatResponse> {
    const payload = await postJson(candidateSchema, {
      url: `${this.baseUrl}/models/${encodeURIComponent(this.model)}:generateContent`,
      providerLabel: "Gemini",
      timeoutMs: this.timeoutMs,
      signal: request.signal,
      headers: { "x-goog-api-key": this.apiKey },
      body: this.body(request),
    });

    const { content, finishReason } = this.extract(payload);
    if (!content.trim()) {
      throw new ProviderRequestError("Gemini returned an empty response.", {
        retryable: true,
      });
    }

    return {
      content,
      provider: this.id,
      model: this.model,
      ...(payload.usageMetadata
        ? {
            usage: {
              promptTokens: payload.usageMetadata.promptTokenCount,
              completionTokens: payload.usageMetadata.candidatesTokenCount,
              totalTokens: payload.usageMetadata.totalTokenCount,
            },
          }
        : {}),
      ...(finishReason ? { finishReason } : {}),
    };
  }

  async *stream(request: ChatRequest): AsyncIterable<ChatChunk> {
    const reader = await requestStream({
      url: `${this.baseUrl}/models/${encodeURIComponent(this.model)}:streamGenerateContent?alt=sse`,
      providerLabel: "Gemini",
      timeoutMs: this.timeoutMs,
      signal: request.signal,
      headers: { "x-goog-api-key": this.apiKey },
      body: this.body(request),
    });

    for await (const data of readSseData(reader)) {
      const parsed = candidateSchema.safeParse(safeJsonParse(data));
      if (!parsed.success) {
        continue;
      }
      const { content, finishReason } = this.extract(parsed.data);
      if (content) {
        yield { delta: content, done: false };
      }
      if (finishReason) {
        yield { delta: "", done: true };
        return;
      }
    }
  }

  async embed(request: EmbedRequest): Promise<number[]> {
    const model = request.model ?? this.embeddingModel;

    const payload = await postJson(embeddingSchema, {
      url: `${this.baseUrl}/models/${encodeURIComponent(model)}:embedContent`,
      providerLabel: "Gemini",
      timeoutMs: this.timeoutMs,
      signal: request.signal,
      headers: { "x-goog-api-key": this.apiKey },
      body: { content: { parts: [{ text: request.input }] } },
    });

    return payload.embedding.values;
  }
}
