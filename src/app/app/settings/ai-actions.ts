"use server";

import { refresh } from "next/cache";

import { requireRequestContext } from "@/lib/auth/context";
import { AiKeyError, removeWorkspaceAiKey, saveWorkspaceAiKey } from "@/lib/services/ai-keys";
import { anthropicApiKeySchema } from "@/lib/validation/settings";
import { reportActionError } from "@/lib/observability/log";

const INVALID_KEY = "That doesn't look like an Anthropic API key. It starts with sk-ant- and is longer than that.";

function keyMessage(error: unknown): string {
  if (error instanceof AiKeyError && error.code === "storage_unavailable") {
    return "Personal API keys can't be saved on this site yet. Ask the operator to finish the server setup (AI_KEY_ENCRYPTION_KEY and the latest database upgrade).";
  }
  return "Your API key could not be saved. Please try again.";
}

/** Saves the signed-in user's own Anthropic API key for their workspace (encrypted). */
export async function saveAiKeyAction(apiKey: string): Promise<{ error: string | null }> {
  const ctx = await requireRequestContext();
  const parsed = anthropicApiKeySchema.safeParse(typeof apiKey === "string" ? apiKey : "");
  if (!parsed.success) return { error: INVALID_KEY };
  try {
    await saveWorkspaceAiKey(ctx, parsed.data);
  } catch (error) {
    reportActionError("settings", error);
    return { error: keyMessage(error) };
  }
  refresh();
  return { error: null };
}

/** Removes the signed-in user's own API key from their workspace. */
export async function removeAiKeyAction(): Promise<{ error: string | null }> {
  const ctx = await requireRequestContext();
  try {
    await removeWorkspaceAiKey(ctx);
  } catch (error) {
    reportActionError("settings", error);
    return { error: "Your API key could not be removed. Please try again." };
  }
  refresh();
  return { error: null };
}
