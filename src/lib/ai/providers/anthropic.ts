import { z } from "zod";

import type {
  ChatChunk,
  ChatProvider,
  ChatRequest,
  ChatResponse,
} from "@/lib/ai/types";

import { postJson, ProviderRequestError, readSseData, requestStream } from "./http";
import { safeJsonParse } from "./openai-compatible";

const messageSchema = z.object({
  model: z.string().optional(),
  content: z.array(
    z.object({
      type: z.string(),
      text: z.string().optional(),
    }),
  ),
  stop_reason: z.string().nullish(),
  usage: z
    .object({
      input_tokens: z.number().optional(),
      output_tokens: z.number().optional(),
    })
    .optional(),
});

const streamEventSchema = z.object({
  type: z.string(),
  delta: z.object({ text: z.string().optional() }).optional(),
  error: z.object({ message: z.string().optional() }).optional(),
});

const ANTHROPIC_VERSION = "2023-06-01";
const DEFAULT_MAX_TOKENS = 1_024;

export interface AnthropicProviderOptions {
  model: string;
  baseUrl: string;
  apiKey: string;
  timeoutMs: number;
}

/**
 * Anthropic's Messages API. Anthropic has no JSON mode; structured output is
 * enforced by the prompt plus Zod validation in `generateStructured`.
 */
export class AnthropicProvider implements ChatProvider {
  readonly id = "anthropic";
  readonly model: string;
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly timeoutMs: number;

  constructor(options: AnthropicProviderOptions) {
    this.model = options.model;
    this.baseUrl = options.baseUrl;
    this.apiKey = options.apiKey;
    this.timeoutMs = options.timeoutMs;
  }

  private headers(): Record<string, string> {
    return {
      "x-api-key": this.apiKey,
      "anthropic-version": ANTHROPIC_VERSION,
    };
  }

  private body(request: ChatRequest, stream: boolean): Record<string, unknown> {
    const system = request.messages
      .filter((message) => message.role === "system")
      .map((message) => message.content)
      .join("\n\n");

    return {
      model: this.model,
      max_tokens: request.maxTokens ?? DEFAULT_MAX_TOKENS,
      temperature: request.temperature ?? 1,
      ...(system ? { system } : {}),
      messages: request.messages
        .filter((message) => message.role !== "system")
        .map((message) => ({ role: message.role, content: message.content })),
      ...(stream ? { stream: true } : {}),
    };
  }

  async complete(request: ChatRequest): Promise<ChatResponse> {
    const payload = await postJson(messageSchema, {
      url: `${this.baseUrl}/messages`,
      providerLabel: "Anthropic",
      timeoutMs: this.timeoutMs,
      signal: request.signal,
      headers: this.headers(),
      body: this.body(request, false),
    });

    const content = payload.content
      .filter((block) => block.type === "text")
      .map((block) => block.text ?? "")
      .join("");

    if (!content.trim()) {
      throw new ProviderRequestError("Anthropic returned an empty response.", {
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
              promptTokens: payload.usage.input_tokens,
              completionTokens: payload.usage.output_tokens,
            },
          }
        : {}),
      ...(payload.stop_reason ? { finishReason: payload.stop_reason } : {}),
    };
  }

  async *stream(request: ChatRequest): AsyncIterable<ChatChunk> {
    const reader = await requestStream({
      url: `${this.baseUrl}/messages`,
      providerLabel: "Anthropic",
      timeoutMs: this.timeoutMs,
      signal: request.signal,
      headers: this.headers(),
      body: this.body(request, true),
    });

    for await (const data of readSseData(reader)) {
      const parsed = streamEventSchema.safeParse(safeJsonParse(data));
      if (!parsed.success) {
        continue;
      }
      if (parsed.data.type === "error") {
        throw new ProviderRequestError(
          "Anthropic reported an error while streaming.",
          { retryable: true },
        );
      }
      const delta = parsed.data.delta?.text;
      if (delta) {
        yield { delta, done: false };
      }
      if (parsed.data.type === "message_stop") {
        yield { delta: "", done: true };
        return;
      }
    }
  }
}
