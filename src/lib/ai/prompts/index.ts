import type { ChatMessage } from "@/lib/ai/types";

import { UNTRUSTED_DATA_POLICY, wrapUntrusted } from "./untrusted";

/**
 * Prompts are versioned. Bump the version whenever the wording changes so stored
 * model output can be traced back to the prompt that produced it.
 */
export interface PromptDefinition {
  readonly id: `${string}@${number}`;
  readonly version: number;
  readonly description: string;
  readonly system: string;
}

export const prompts = {
  /**
   * Connectivity check for the configured provider. Used by `/api/health` and by
   * the Phase 1 provider tests; it has no product behaviour.
   */
  "provider-check@1": {
    id: "provider-check@1",
    version: 1,
    description: "Confirms the configured AI provider answers in the expected shape.",
    system: [
      "You are a connectivity probe for ConvoPilot.",
      'Reply with a single JSON object: {"ok": true, "provider": "<your provider name>"}.',
      "Do not add commentary, markdown, or extra keys.",
    ].join(" "),
  },
} as const satisfies Record<string, PromptDefinition>;

export type PromptId = keyof typeof prompts;

export function getPrompt(id: PromptId): PromptDefinition {
  return prompts[id];
}

export interface PromptContextBlock {
  label: string;
  content: string;
}

export interface BuildMessagesOptions {
  /** Trusted operator instructions for this specific call. */
  user: string;
  /** Untrusted third-party content (emails, messages, pasted threads). */
  untrustedContext?: PromptContextBlock[];
}

export function buildPromptMessages(
  prompt: PromptDefinition,
  options: BuildMessagesOptions,
): ChatMessage[] {
  const parts = [options.user];

  for (const block of options.untrustedContext ?? []) {
    parts.push(wrapUntrusted(block.label, block.content));
  }

  const userContent =
    (options.untrustedContext?.length ?? 0) > 0
      ? `${parts.join("\n\n")}\n\n${UNTRUSTED_DATA_POLICY}`
      : parts.join("\n\n");

  return [
    { role: "system", content: prompt.system },
    { role: "user", content: userContent },
  ];
}
