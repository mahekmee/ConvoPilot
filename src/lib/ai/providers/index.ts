import { resolveAiConfig, type AiConfig } from "@/lib/ai/config";
import type { ChatProvider } from "@/lib/ai/types";
import { AppError } from "@/lib/errors/app-error";

import { AnthropicProvider } from "./anthropic";
import { GeminiProvider } from "./gemini";
import { OpenAiCompatibleProvider } from "./openai-compatible";

function requireApiKey(config: AiConfig): string {
  if (!config.apiKey) {
    throw AppError.configuration(
      `${config.provider} requires AI_API_KEY in .env.local.`,
    );
  }
  return config.apiKey;
}

export function createChatProvider(config: AiConfig): ChatProvider {
  const common = {
    model: config.model,
    baseUrl: config.baseUrl,
    timeoutMs: config.timeoutMs,
    ...(config.embeddingModel ? { embeddingModel: config.embeddingModel } : {}),
  };

  switch (config.provider) {
    case "openai-compatible":
      return new OpenAiCompatibleProvider({
        ...common,
        label: "The OpenAI-compatible provider",
        ...(config.apiKey ? { apiKey: config.apiKey } : {}),
      });
    case "anthropic":
      return new AnthropicProvider({ ...common, apiKey: requireApiKey(config) });
    case "gemini":
      return new GeminiProvider({ ...common, apiKey: requireApiKey(config) });
    case "ollama":
      return new OpenAiCompatibleProvider({
        ...common,
        id: "ollama",
        label: "Ollama",
      });
  }
}

let cachedProvider: ChatProvider | null = null;

/** Returns the process-wide provider. Configuration is validated on first use. */
export function getChatProvider(): ChatProvider {
  if (!cachedProvider) {
    cachedProvider = createChatProvider(resolveAiConfig());
  }
  return cachedProvider;
}

/** Test hook — never called from application code. */
export function resetChatProvider(): void {
  cachedProvider = null;
}
