import "server-only";

import { z } from "zod";

import type { RequestContext } from "@/lib/auth/context";
import { isMissingRelation } from "@/lib/supabase/schema-compat";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { StudioError } from "./studio";

/**
 * Agent Desk reads (docs/AGENT_DESK.md): what every AI run did and cost, plus the proposals
 * that still wait for the user's decision. Read-only: every decision goes through the existing
 * approval functions in src/lib/services/proposals/decide.ts.
 */

export const AGENT_WORKFLOWS = ["analyzeThread", "draftReply", "extractCommitments", "proposeMemories", "askHistory"] as const;
export type AgentWorkflow = (typeof AGENT_WORKFLOWS)[number];

const WORKFLOW_LABELS: Record<AgentWorkflow, string> = {
  analyzeThread: "Analyzed a conversation",
  draftReply: "Drafted a reply",
  extractCommitments: "Found commitments",
  proposeMemories: "Proposed memories",
  askHistory: "Answered a history question",
};

export function workflowLabel(workflow: AgentWorkflow): string {
  return WORKFLOW_LABELS[workflow];
}

/** Micro-dollars (1 USD = 1,000,000) as a short dollar string, e.g. $0.0123 or $1.23. */
export function formatCost(microUsd: number): string {
  if (microUsd <= 0) return "$0.00";
  if (microUsd < 100) return "<$0.0001";
  const usd = microUsd / 1_000_000;
  if (usd < 0.1) return `$${usd.toFixed(4)}`;
  return `$${usd.toFixed(2)}`;
}

/** A short, plain-language duration: 850 ms, 4.2 s, 1m 05s. */
export function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`;
  const totalSeconds = Math.round(ms / 1000);
  return `${Math.floor(totalSeconds / 60)}m ${String(totalSeconds % 60).padStart(2, "0")}s`;
}

const RUN_STATUSES = ["succeeded", "failed"] as const;
const ERROR_HINTS: Record<string, string> = {
  timeout: "Timed out",
  invalid_output: "The model's answer could not be verified",
  budget_exceeded: "Too long for one run",
  provider_unavailable: "The AI service was unavailable",
  provider_rejected: "The AI service rejected the request",
  refused: "The model declined the request",
  not_configured: "AI isn't connected yet",
  daily_limit: "Daily AI limit reached",
  consent_required: "AI processing is turned off in Settings",
  incomplete: "The answer needed more steps than allowed",
  budget: "Too long for one run",
};

export function failureLabel(code: string | null): string {
  if (!code) return "Failed";
  return ERROR_HINTS[code] ?? "Something went wrong";
}

const runRow = z.object({
  id: z.uuid(),
  agent: z.string(),
  workflow: z.enum(AGENT_WORKFLOWS),
  status: z.enum(RUN_STATUSES),
  error_code: z.string().nullable(),
  model: z.string().nullable(),
  duration_ms: z.number(),
  input_tokens: z.number(),
  output_tokens: z.number(),
  cost_micro_usd: z.number(),
  conversation_id: z.uuid().nullable(),
  created_at: z.string(),
  conversations: z.object({ subject: z.string() }).nullable(),
});

export interface AgentRunView {
  id: string;
  agent: string;
  workflow: AgentWorkflow;
  workflowLabel: string;
  status: "succeeded" | "failed";
  failure: string | null;
  model: string | null;
  durationMs: number;
  inputTokens: number;
  outputTokens: number;
  costMicroUsd: number;
  conversationId: string | null;
  conversationSubject: string | null;
  createdAt: string;
}

export async function listAgentRuns(ctx: RequestContext, limit = 50): Promise<AgentRunView[]> {
  const supabase = await createSupabaseServerClient("server-component");
  const { data, error } = await supabase
    .from("agent_runs")
    .select("id, agent, workflow, status, error_code, model, duration_ms, input_tokens, output_tokens, cost_micro_usd, conversation_id, created_at, conversations(subject)")
    .eq("workspace_id", ctx.workspaceId)
    .order("created_at", { ascending: false })
    .limit(Math.min(Math.max(limit, 1), 100));
  // Before the Agent Desk migration is applied, show an empty feed instead of failing the page.
  if (error && isMissingRelation(error)) return [];
  if (error) throw new StudioError("failed");
  return z
    .array(runRow)
    .parse(data)
    .map((r) => ({
      id: r.id,
      agent: r.agent,
      workflow: r.workflow,
      workflowLabel: workflowLabel(r.workflow),
      status: r.status,
      failure: r.status === "failed" ? failureLabel(r.error_code) : null,
      model: r.model,
      durationMs: r.duration_ms,
      inputTokens: r.input_tokens,
      outputTokens: r.output_tokens,
      costMicroUsd: r.cost_micro_usd,
      conversationId: r.conversation_id,
      conversationSubject: r.conversations?.subject ?? null,
      createdAt: r.created_at,
    }));
}

const proposalRow = z.object({
  id: z.uuid(),
  description: z.string(),
  owner: z.enum(["me", "them"]),
  due_date: z.string().nullable(),
  due_text_raw: z.string().nullable(),
  confidence: z.enum(["low", "medium", "high"]).nullable(),
  created_at: z.string(),
  conversations: z.object({ id: z.uuid(), subject: z.string() }).nullable(),
  citations: z.array(z.object({ quote: z.string().nullable() })),
  tasks: z.array(z.object({ id: z.uuid(), status: z.string() })),
});

export interface PendingCommitmentView {
  id: string;
  description: string;
  owner: "me" | "them";
  dueDate: string | null;
  dueText: string | null;
  confidence: "low" | "medium" | "high" | null;
  conversationId: string | null;
  conversationSubject: string | null;
  evidenceQuote: string | null;
  createdAt: string;
}

/**
 * Proposed commitments that are not already represented by a proposed task in the approval
 * queue. Tasks (and the commitments behind them) are approved through the existing task decision
 * action; these remaining commitments are decided directly.
 */
export async function listPendingCommitments(ctx: RequestContext): Promise<PendingCommitmentView[]> {
  const supabase = await createSupabaseServerClient("server-component");
  const { data, error } = await supabase
    .from("commitments")
    .select("id, description, owner, due_date, due_text_raw, confidence, created_at, conversations(id, subject), citations(quote), tasks(id, status)")
    .eq("workspace_id", ctx.workspaceId)
    .eq("status", "proposed")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new StudioError("failed");
  return z
    .array(proposalRow)
    .parse(data)
    .filter((r) => !r.tasks.some((t) => t.status === "proposed"))
    .map((r) => ({
      id: r.id,
      description: r.description,
      owner: r.owner,
      dueDate: r.due_date,
      dueText: r.due_text_raw,
      confidence: r.confidence,
      conversationId: r.conversations?.id ?? null,
      conversationSubject: r.conversations?.subject ?? null,
      evidenceQuote: r.citations.find((c) => c.quote)?.quote ?? null,
      createdAt: r.created_at,
    }));
}
