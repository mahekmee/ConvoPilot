/**
 * Provider-agnostic AI contracts (see docs/ARCHITECTURE.md §3).
 *
 * Business logic must depend on these types only — never on a provider SDK or
 * provider-specific request/response shapes.
 */

export type ChatRole = "system" | "user" | "assistant";

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface ChatRequest {
  messages: ChatMessage[];
  /** Ask the provider for a JSON object when the provider supports it. */
  jsonMode?: boolean;
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
}

export interface ChatUsage {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

export interface ChatResponse {
  content: string;
  provider: string;
  model: string;
  usage?: ChatUsage;
  finishReason?: string;
}

export interface ChatChunk {
  delta: string;
  done: boolean;
}

export interface EmbedRequest {
  input: string;
  model?: string;
  signal?: AbortSignal;
}

export interface ChatProvider {
  readonly id: string;
  readonly model: string;
  /** Non-streaming completion. */
  complete(request: ChatRequest): Promise<ChatResponse>;
  /** Streaming completion. */
  stream(request: ChatRequest): AsyncIterable<ChatChunk>;
  /** Optional capability — only providers with an embedding endpoint implement it. */
  embed?(request: EmbedRequest): Promise<number[]>;
}
