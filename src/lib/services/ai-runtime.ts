import "server-only";

import { z } from "zod";

import type { RequestContext } from "@/lib/auth/context";
import { type AiWorkflow, DEFAULT_BUDGETS, TokenBudget, WORST_CASE_OUTPUT_TOKENS } from "@/lib/ai/budget";
import { AiError } from "@/lib/ai/errors";
import { AI_ACTION_DEADLINE_MS } from "@/lib/ai/limits";
import { costMicroUsd } from "@/lib/ai/pricing";
import type { AiProvider } from "@/lib/ai/provider";
import { createAnthropicProvider } from "@/lib/ai/providers/anthropic";
import type { ModelMetadata } from "@/lib/ai/types";
import { getAiEnv } from "@/lib/env/ai";
import { log } from "@/lib/observability/log";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { getWorkspaceAiKey, AiKeyError } from "./ai-keys";
import { getAiSettings, StudioError } from "./studio";

/**
 * Shared guard rails for every AI run (docs/AGENT_DESIGN.md §9): provider configured, the user's
 * consent to hosted processing, the per-workspace daily cost cap, a per-request token budget, and
 * usage recording (also for failed runs).
 */

/**
 * Picks the API key for this workspace's run: the user's own encrypted key if they saved one
 * (billing goes to their Anthropic account), otherwise the site-wide key from the environment.
 * A stored key that cannot be decrypted never falls back to the site key, so the site is not
 * charged for a run the user meant to pay for.
 */
async function providerForWorkspace(ctx: RequestContext): Promise<AiProvider> {
  let own;
  try {
    own = await getWorkspaceAiKey(ctx);
  } catch (error) {
    if (error instanceof AiKeyError) throw new StudioError("failed");
    throw error;
  }
  if (own.status === "unreadable") throw new AiError("not_configured");
  const env = getAiEnv();
  const apiKey = own.status === "ok" ? own.apiKey : env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new AiError("not_configured");
  return createAnthropicProvider({ apiKey, model: env.AI_MODEL, baseURL: env.ANTHROPIC_BASE_URL });
}

async function ensureAiAllowed(ctx: RequestContext): Promise<{ capUsd: number }> {
  const settings = await getAiSettings(ctx, "server-action");
  if (!settings.configured) throw new AiError("not_configured");
  if (!settings.optIn) throw new AiError("consent_required");
  if (settings.spentTodayUsd >= settings.capUsd) throw new AiError("daily_limit");
  return { capUsd: settings.capUsd };
}

/**
 * Reserves the run's worst case (its whole token budget priced as output) under a database row
 * lock, so concurrent requests cannot all slip under the daily cap (security review M1).
 */
async function reserve(ctx: RequestContext, amountMicroUsd: number, capUsd: number): Promise<string> {
  const supabase = await createSupabaseServerClient("server-action");
  const { data, error } = await supabase.rpc("reserve_ai_usage", {
    p_workspace_id: ctx.workspaceId,
    p_amount_micro_usd: amountMicroUsd,
    p_cap_micro_usd: Math.round(capUsd * 1_000_000),
  });
  if (error) throw new StudioError("failed");
  const result = z.object({ status: z.string(), reservation_id: z.uuid().optional() }).parse(data);
  if (result.status === "over_cap") throw new AiError("daily_limit");
  if (result.status !== "ok" || !result.reservation_id) throw new StudioError("failed");
  return result.reservation_id;
}

async function recordUsage(ctx: RequestContext, model: string, inputTokens: number, outputTokens: number, reservationId: string): Promise<void> {
  const supabase = await createSupabaseServerClient("server-action");
  const { error } = await supabase.rpc("record_ai_usage", {
    p_workspace_id: ctx.workspaceId,
    p_input_tokens: inputTokens,
    p_output_tokens: outputTokens,
    p_cost_micro_usd: costMicroUsd(model, inputTokens, outputTokens),
    p_reservation_id: reservationId,
  });
  if (error) throw new StudioError("failed");
}

export interface WithAiOptions {
  /** The conversation the run works on, so the Agent Desk can link the run to it. */
  conversationId?: string | null;
}

/**
 * Records one finished run for the Agent Desk (docs/AGENT_DESK.md). Best effort: a logging
 * failure must never turn a completed user action into an error, so it is logged and ignored.
 */
async function recordRun(
  ctx: RequestContext,
  input: {
    workflow: AiWorkflow;
    status: "succeeded" | "failed";
    errorCode: string | null;
    model: string | null;
    durationMs: number;
    inputTokens: number;
    outputTokens: number;
    costMicroUsd: number;
    conversationId: string | null;
  },
): Promise<void> {
  try {
    const supabase = await createSupabaseServerClient("server-action");
    const { data, error } = await supabase.rpc("record_agent_run", {
      p_workspace_id: ctx.workspaceId,
      p_agent: "convopilot",
      p_workflow: input.workflow,
      p_status: input.status,
      p_error_code: input.errorCode,
      p_model: input.model,
      p_duration_ms: Math.min(3_600_000, Math.max(0, Math.round(input.durationMs))),
      p_input_tokens: Math.min(100_000_000, Math.max(0, Math.round(input.inputTokens))),
      p_output_tokens: Math.min(100_000_000, Math.max(0, Math.round(input.outputTokens))),
      p_cost_micro_usd: Math.min(100_000_000, Math.max(0, Math.round(input.costMicroUsd))),
      p_conversation_id: input.conversationId ?? null,
    });
    if (error) throw error;
    const result = z.object({ status: z.enum(["ok", "not_found", "invalid"]) }).parse(data);
    if (result.status !== "ok") log("warn", { event: "action.failed", kind: "agent_run", code: "record_failed" });
  } catch {
    log("warn", { event: "action.failed", kind: "agent_run", code: "record_failed" });
  }
}

/**
 * Runs a workflow under the consent check, daily cap, per-request budget and an overall deadline
 * (below the page's maxDuration, so the reservation is always settled), always recording spend
 * and a content-free Agent Desk entry.
 */
export async function withAi<T extends { metadata: ModelMetadata }>(
  ctx: RequestContext,
  workflow: AiWorkflow,
  run: (provider: AiProvider, budget: TokenBudget) => Promise<T>,
  options: WithAiOptions = {},
): Promise<T> {
  const { capUsd } = await ensureAiAllowed(ctx);
  const provider = await providerForWorkspace(ctx);
  const budgetTokens = DEFAULT_BUDGETS[workflow];
  const outputTokens = WORST_CASE_OUTPUT_TOKENS[workflow];
  const reserved = Math.min(100_000_000, costMicroUsd(getAiEnv().AI_MODEL, budgetTokens - outputTokens, outputTokens));
  const reservationId = await reserve(ctx, reserved, capUsd);
  const budget = new TokenBudget(budgetTokens);
  const started = Date.now();
  const conversationId = options.conversationId ?? null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new AiError("timeout")), AI_ACTION_DEADLINE_MS);
  });
  try {
    const result = await Promise.race([run(provider, budget), deadline]);
    const { model, usage } = result.metadata;
    const cost = costMicroUsd(model, usage.inputTokens, usage.outputTokens);
    await recordUsage(ctx, model, usage.inputTokens, usage.outputTokens, reservationId);
    await recordRun(ctx, {
      workflow,
      status: "succeeded",
      errorCode: null,
      model,
      durationMs: Date.now() - started,
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      costMicroUsd: cost,
      conversationId,
    });
    log("info", { event: "ai.completed", workflow, durationMs: Date.now() - started, inputTokens: usage.inputTokens, outputTokens: usage.outputTokens });
    return result;
  } catch (error) {
    // Failed runs still cost money: record what was spent, priced conservatively as output tokens,
    // and always release the reservation.
    const model = getAiEnv().AI_MODEL;
    const code = error instanceof AiError ? error.code : "unexpected";
    await recordUsage(ctx, model, 0, budget.spent, reservationId).catch(() => undefined);
    await recordRun(ctx, {
      workflow,
      status: "failed",
      errorCode: code,
      model,
      durationMs: Date.now() - started,
      inputTokens: 0,
      outputTokens: budget.spent,
      costMicroUsd: costMicroUsd(model, 0, budget.spent),
      conversationId,
    });
    log("warn", { event: "ai.failed", workflow, code, durationMs: Date.now() - started });
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
