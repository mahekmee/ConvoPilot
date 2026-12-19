import { z } from "zod";

import { buildPromptMessages, getPrompt } from "@/lib/ai/prompts";
import { getChatProvider } from "@/lib/ai/providers";
import { generateStructured } from "@/lib/ai/structured";
import type { ChatProvider } from "@/lib/ai/types";

const providerCheckSchema = z.object({
  ok: z.literal(true),
  provider: z.string().min(1),
});

export interface AiVerification {
  providerId: string;
  reportedProvider: string;
  model: string;
  attempts: number;
}

/**
 * Round-trips a tiny structured request through the configured provider so the
 * setup screen can prove the AI layer works end to end.
 */
export async function verifyAiProvider(
  provider: ChatProvider = getChatProvider(),
): Promise<AiVerification> {
  const prompt = getPrompt("provider-check@1");
  const result = await generateStructured(provider, {
    schema: providerCheckSchema,
    messages: buildPromptMessages(prompt, {
      user: "Reply with the JSON object described in the system message.",
    }),
    promptId: prompt.id,
    maxTokens: 100,
  });

  return {
    providerId: result.provider,
    reportedProvider: result.data.provider,
    model: result.model,
    attempts: result.attempts,
  };
}
