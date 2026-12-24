import "server-only";

import { z } from "zod";

import type { RequestContext } from "@/lib/auth/context";
import { openApiKey, sealApiKey } from "@/lib/ai/key-vault";
import { log } from "@/lib/observability/log";
import { isMissingColumn } from "@/lib/supabase/schema-compat";
import { createSupabaseServerClient, type SupabaseServerContext } from "@/lib/supabase/server";

/**
 * Per-workspace bring-your-own Anthropic API keys (docs/DATABASE.md §2.8).
 *
 * The plaintext key is encrypted in the app (src/lib/ai/key-vault.ts) before it reaches
 * Postgres; only ciphertext and the last 4 characters are stored. It is never logged, never
 * returned to the browser, and is used only by `withAi` for this workspace's runs.
 */
export class AiKeyError extends Error {
  constructor(readonly code: "storage_unavailable" | "failed") {
    super(`AI key ${code}`);
    this.name = "AiKeyError";
  }
}

/** Saves an already validated Anthropic API key for this workspace, encrypted. */
export async function saveWorkspaceAiKey(ctx: RequestContext, apiKey: string): Promise<{ last4: string }> {
  const sealed = sealApiKey(apiKey);
  if (!sealed) throw new AiKeyError("storage_unavailable");
  const supabase = await createSupabaseServerClient("server-action");
  const { data, error } = await supabase
    .from("workspace_settings")
    .update({ ai_api_key_ciphertext: sealed.ciphertext, ai_api_key_last4: sealed.last4 })
    .eq("workspace_id", ctx.workspaceId)
    .select("workspace_id");
  if (error && isMissingColumn(error)) throw new AiKeyError("storage_unavailable");
  if (error || !data?.length) throw new AiKeyError("failed");
  return { last4: sealed.last4 };
}

/** Removes this workspace's own API key. AI runs then fall back to the site key, if any. */
export async function removeWorkspaceAiKey(ctx: RequestContext): Promise<void> {
  const supabase = await createSupabaseServerClient("server-action");
  const { data, error } = await supabase
    .from("workspace_settings")
    .update({ ai_api_key_ciphertext: null, ai_api_key_last4: null })
    .eq("workspace_id", ctx.workspaceId)
    .select("workspace_id");
  if (error && isMissingColumn(error)) throw new AiKeyError("storage_unavailable");
  if (error || !data?.length) throw new AiKeyError("failed");
}

export type WorkspaceAiKey =
  | { status: "none" }
  | { status: "ok"; apiKey: string }
  | { status: "unreadable" };

/**
 * Reads and decrypts this workspace's own API key for one AI run. `unreadable` means a key is
 * stored but cannot be decrypted with this server's encryption key (for example after rotating
 * AI_KEY_ENCRYPTION_KEY): callers must not silently fall back to a site-wide key in that case.
 */
export async function getWorkspaceAiKey(
  ctx: RequestContext,
  context: SupabaseServerContext = "server-action",
): Promise<WorkspaceAiKey> {
  const supabase = await createSupabaseServerClient(context);
  const { data, error } = await supabase
    .from("workspace_settings")
    .select("ai_api_key_ciphertext")
    .eq("workspace_id", ctx.workspaceId)
    .single();
  if (error && isMissingColumn(error)) return { status: "none" };
  if (error) throw new AiKeyError("failed");
  const { ai_api_key_ciphertext: ciphertext } = z
    .object({ ai_api_key_ciphertext: z.string().nullable() })
    .parse(data);
  if (!ciphertext) return { status: "none" };
  const apiKey = openApiKey(ciphertext);
  if (!apiKey) {
    log("warn", { event: "action.failed", kind: "ai_key", code: "decrypt_failed" });
    return { status: "unreadable" };
  }
  return { status: "ok", apiKey };
}
