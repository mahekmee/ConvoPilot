/**
 * Competitor benchmark snapshot shown at /app/benchmark.
 *
 * This is static, public information only: no database reads and no outbound requests. Every claim
 * is meant to map to one of the public sources on the product. It is a dated snapshot, not a
 * permanent truth — re-check the sources before changing a row, and update BENCHMARK_VERIFIED.
 */

export const BENCHMARK_VERIFIED = "2026-12-24";

export type CapabilityId =
  | "openSource"
  | "ownKey"
  | "approval"
  | "ledger"
  | "evidence"
  | "commitments"
  | "sync"
  | "externalAgents";

export type BenchmarkState = "yes" | "partial" | "no" | "not-yet";

export interface CapabilityColumn {
  id: CapabilityId;
  label: string;
  hint: string;
}

export interface CapabilityCell {
  state: BenchmarkState;
  note?: string;
}

export interface BenchmarkSource {
  label: string;
  url: string;
}

export type ProductKind = "convopilot" | "open-source" | "source-available" | "commercial" | "developer";

export interface BenchmarkProduct {
  id: string;
  name: string;
  kind: ProductKind;
  kindLabel: string;
  tagline: string;
  bestFor: string;
  price: string;
  sources: BenchmarkSource[];
  cells: Record<CapabilityId, CapabilityCell>;
}

export interface Differentiator {
  title: string;
  body: string;
}

export interface CompetitorEdge {
  title: string;
  body: string;
}

export const STATE_LABEL: Record<BenchmarkState, string> = {
  yes: "Yes",
  partial: "Partial",
  no: "No",
  "not-yet": "Not yet",
};

export const BENCHMARK_METHOD =
  "Public information only, checked 24 December 2026 from the pricing pages, docs and repositories linked below. No hands-on trials. Yes = documented as available; Partial = limited, opt-in or only part of the workflow; No = not offered or not documented in those sources; Not yet = on ConvoPilot's public roadmap. Prices change — follow the source.";

export const CAPABILITIES: readonly CapabilityColumn[] = [
  { id: "openSource", label: "Open source", hint: "Source license and self-hosting" },
  { id: "ownKey", label: "Own AI key", hint: "Bring your own model-provider key" },
  { id: "approval", label: "Approval gate", hint: "Human OK before AI actions or facts take effect" },
  { id: "ledger", label: "Run & cost ledger", hint: "Per-run model, tokens, spend and status" },
  { id: "evidence", label: "Evidence links", hint: "Derived facts cite the source message" },
  { id: "commitments", label: "Promises", hint: "Tracks what each side promised and when it is due" },
  { id: "sync", label: "Inbox sync", hint: "Native Gmail/Outlook and calendar connection" },
  { id: "externalAgents", label: "External agents", hint: "Other agents can plug in (MCP or API)" },
];

/** Sorted by how close each product is to ConvoPilot's job: this project first, then open source. */
export const PRODUCTS: readonly BenchmarkProduct[] = [
  {
    id: "convopilot",
    name: "ConvoPilot",
    kind: "convopilot",
    kindLabel: "This project",
    tagline: "Approval-first AI chief of staff with an Agent Desk.",
    bestFor:
      "Operators who want AI to remember promises and show every run, cost and proposal before anything becomes a fact.",
    price: "Free (Apache-2.0) + your Anthropic usage",
    sources: [{ label: "Repository", url: "https://github.com/mahekmee/ConvoPilot" }],
    cells: {
      openSource: { state: "yes", note: "Apache-2.0; self-hostable" },
      ownKey: { state: "yes", note: "Per-workspace Anthropic key, encrypted; daily cap defaults to $1" },
      approval: { state: "yes", note: "No send capability; derived records stay proposed until you decide" },
      ledger: { state: "yes", note: "Agent Desk: model, tokens, latency, cost and status per run" },
      evidence: { state: "yes", note: "Validated citations on analyses, commitments, tasks and answers" },
      commitments: { state: "yes", note: "Promises from and to you, with due dates and approvals" },
      sync: { state: "not-yet", note: "Manual .txt/.md/.eml/WhatsApp import; Gmail + Calendar planned" },
      externalAgents: { state: "not-yet", note: "MCP is the next milestone; the desk and approval queue are ready" },
    },
  },
  {
    id: "inbox-zero",
    name: "Inbox Zero",
    kind: "open-source",
    kindLabel: "Open source",
    tagline: "AI email assistant and app for Gmail/Outlook.",
    bestFor: "Gmail/Outlook power users who want open-source, self-hostable inbox automation and rules.",
    price: "Free to self-host (AGPL-3.0); hosted from $20/user/mo annual ($25 monthly)",
    sources: [
      { label: "Pricing", url: "https://www.getinboxzero.com/pricing" },
      { label: "Docs", url: "https://docs.getinboxzero.com/llms.txt" },
    ],
    cells: {
      openSource: { state: "yes", note: "AGPL-3.0; self-host or hosted" },
      ownKey: { state: "yes", note: "Per email account: Anthropic, OpenAI, Gemini, Groq, OpenRouter and more" },
      approval: { state: "partial", note: "Confirms high-impact chat actions; enabled rules run automatically" },
      ledger: { state: "partial", note: "Usage view for your own key; no per-run cost ledger or daily cap" },
      evidence: { state: "no", note: "No citation chain documented" },
      commitments: { state: "partial", note: "Reply Zero tracks replies and follow-ups; not a promise ledger" },
      sync: { state: "yes", note: "Gmail, Outlook, calendar, Slack/Telegram" },
      externalAgents: { state: "yes", note: "MCP server for ChatGPT, Claude and Cursor" },
    },
  },
  {
    id: "neatmail",
    name: "NeatMail",
    kind: "source-available",
    kindLabel: "Source-available",
    tagline: "Promise tracking and follow-up drafts for Gmail/Outlook.",
    bestFor: "Solo professionals who want inbox promises tracked and follow-ups drafted.",
    price: "Free to self-host; hosted Pro $9/mo, Max $19/mo",
    sources: [
      { label: "Pricing", url: "https://www.neatmail.app/pricing" },
      { label: "Repository", url: "https://github.com/Lakshay1509/NeatMail" },
    ],
    cells: {
      openSource: { state: "partial", note: "ELv2 source-available (no competing SaaS); self-host free" },
      ownKey: { state: "partial", note: "Self-host with your OpenAI/Azure config; hosted bundles models" },
      approval: { state: "partial", note: "Drafts replies and nudges; auto-label/archive; approve drafts from Telegram" },
      ledger: { state: "no", note: "No per-run cost ledger documented" },
      evidence: { state: "no", note: "No citation chain documented" },
      commitments: { state: "yes", note: "Tracks promises you make and receive, with due dates and follow-up drafts" },
      sync: { state: "yes", note: "Gmail and Outlook via OAuth; calendar-aware scheduling" },
      externalAgents: { state: "no", note: "No external-agent queue documented" },
    },
  },
  {
    id: "fyxer",
    name: "Fyxer",
    kind: "commercial",
    kindLabel: "Commercial",
    tagline: "Inbox replies and follow-ups drafted in your tone.",
    bestFor: "Solo operators and teams wanting inbox replies and meeting follow-ups in Gmail/Outlook.",
    price: "Free; Pro $37/person/mo annual ($49 monthly); Team $64 annual ($99 monthly)",
    sources: [{ label: "Pricing", url: "https://www.fyxer.com/pricing" }],
    cells: {
      openSource: { state: "no", note: "Proprietary cloud" },
      ownKey: { state: "no", note: "Subscription + usage credits" },
      approval: { state: "partial", note: "Drafts replies in your tone and auto-labels; you send" },
      ledger: { state: "no", note: "No per-run cost ledger documented" },
      evidence: { state: "no", note: "No citation chain documented" },
      commitments: { state: "yes", note: "Follow-up list and promises from email and meetings" },
      sync: { state: "yes", note: "Gmail, Outlook, meetings" },
      externalAgents: { state: "no", note: "No external-agent queue documented" },
    },
  },
  {
    id: "superhuman",
    name: "Superhuman Mail",
    kind: "commercial",
    kindLabel: "Commercial",
    tagline: "Premium email client with AI writing and Auto Drafts.",
    bestFor: "Professionals who want a fast premium email client with AI assistance.",
    price: "From $25/member/mo billed annually (Starter); Business $33",
    sources: [{ label: "Plans", url: "https://superhuman.com/plans/mail" }],
    cells: {
      openSource: { state: "no", note: "Proprietary cloud" },
      ownKey: { state: "no", note: "Subscription" },
      approval: { state: "partial", note: "AI drafts and Auto Drafts; you send" },
      ledger: { state: "no", note: "No per-run cost ledger documented" },
      evidence: { state: "no", note: "No citation chain documented" },
      commitments: { state: "no", note: "No promise ledger documented" },
      sync: { state: "yes", note: "Gmail, Outlook, calendar" },
      externalAgents: { state: "no", note: "No external-agent queue documented" },
    },
  },
  {
    id: "shortwave",
    name: "Shortwave",
    kind: "commercial",
    kindLabel: "Commercial",
    tagline: "AI-native email client with search, filters and todos.",
    bestFor: "People who want an AI-native email client with search, filters and todos.",
    price: "From $30/seat/mo (Business); Premier $45; Max $120",
    sources: [{ label: "Pricing", url: "https://www.shortwave.com/pricing/" }],
    cells: {
      openSource: { state: "no", note: "Proprietary cloud" },
      ownKey: { state: "no", note: "Subscription" },
      approval: { state: "partial", note: "AI filters and Tasklet can act; drafts are reviewed before sending" },
      ledger: { state: "no", note: "No per-run cost ledger documented" },
      evidence: { state: "no", note: "No citation chain documented" },
      commitments: { state: "partial", note: "Turns emails into todos; not a promise ledger" },
      sync: { state: "yes", note: "Gmail and Google Calendar" },
      externalAgents: { state: "no", note: "No external-agent queue documented" },
    },
  },
  {
    id: "microsoft-copilot",
    name: "Microsoft 365 Copilot",
    kind: "commercial",
    kindLabel: "Commercial",
    tagline: "Copilot across Outlook, Teams and Office apps.",
    bestFor: "Microsoft 365 teams wanting AI in Outlook, Teams, Word and Excel.",
    price: "$30/user/mo annual subscription; usage-based billing for select advanced features",
    sources: [{ label: "Microsoft", url: "https://www.microsoft.com/en-us/microsoft-365/copilot/enterprise" }],
    cells: {
      openSource: { state: "no", note: "Proprietary cloud" },
      ownKey: { state: "no", note: "Subscription" },
      approval: { state: "partial", note: "Summarizes, prioritizes and drafts in Outlook; you send" },
      ledger: { state: "no", note: "No per-run cost ledger documented" },
      evidence: { state: "no", note: "No citation chain documented" },
      commitments: { state: "no", note: "No tracked promise ledger documented" },
      sync: { state: "yes", note: "Outlook, Teams, Office apps" },
      externalAgents: { state: "no", note: "No external-agent queue documented" },
    },
  },
  {
    id: "lindy",
    name: "Lindy",
    kind: "commercial",
    kindLabel: "Commercial",
    tagline: "Hosted AI agents that take work across connected apps.",
    bestFor: "Teams automating cross-app workflows with hosted AI agents on credits.",
    price: "Free with $50 credits; Team $49.99/mo for 5,000 credits",
    sources: [
      { label: "Pricing", url: "https://www.lindy.ai/pricing" },
      { label: "Docs", url: "https://docs.lindy.ai/llms.txt" },
    ],
    cells: {
      openSource: { state: "no", note: "Proprietary cloud" },
      ownKey: { state: "no", note: "Credit-based subscription" },
      approval: { state: "partial", note: "Drafts replies in your drafts folder; agents can execute connected work" },
      ledger: { state: "partial", note: "Credit usage per task; no USD cost ledger or daily cap" },
      evidence: { state: "no", note: "No citation chain documented" },
      commitments: { state: "partial", note: "Follow-up bumps and meeting follow-ups; not a promise ledger" },
      sync: { state: "yes", note: "Gmail/Outlook, calendars and meetings" },
      externalAgents: { state: "yes", note: "MCP server lets Claude, ChatGPT or Codex use Lindy" },
    },
  },
  {
    id: "humanlayer",
    name: "HumanLayer",
    kind: "developer",
    kindLabel: "Developer plumbing",
    tagline: "Open-source approval checkpoints for AI agents you build.",
    bestFor: "Developers adding human approval gates to their own agents in code.",
    price: "Open source (Apache-2.0), self-host; hosted service shut down in 2026",
    sources: [
      { label: "Site", url: "https://www.humanlayer.dev/" },
      { label: "Repository", url: "https://github.com/humanlayer/humanlayer" },
    ],
    cells: {
      openSource: { state: "yes", note: "Apache-2.0; self-host only (hosted shut down)" },
      ownKey: { state: "no", note: "No model layer; brings approvals to agents you build" },
      approval: { state: "yes", note: "Agents pause for a human decision through SDK/API" },
      ledger: { state: "no", note: "No AI run-cost ledger" },
      evidence: { state: "no", note: "Approval context is whatever your code sends" },
      commitments: { state: "no", note: "Not a personal promise workspace" },
      sync: { state: "no", note: "No email or calendar integration" },
      externalAgents: { state: "yes", note: "SDK/API for agents you build; not an MCP destination" },
    },
  },
];

/** The four claims ConvoPilot can defend from this snapshot. */
export const DIFFERENTIATORS: readonly Differentiator[] = [
  {
    title: "A desk, not a black box",
    body: "Agent Desk shows the model, tokens, latency, cost and outcome of every AI run, then lists every proposed task and promise waiting for your decision. No tool in this snapshot publishes a per-run cost ledger with a daily cap for a personal workspace.",
  },
  {
    title: "Evidence, or it stays a proposal",
    body: "Derived commitments, tasks and answers cite the exact source message, and citations are checked against the workspace before saving. Competitors draft useful replies, but none documents a citation chain from claim back to message.",
  },
  {
    title: "Nothing leaves by design",
    body: "ConvoPilot has no send capability at all: no email, chat or webhook action exists in the product. Drafts stay drafts and facts stay proposed until you confirm. Inbox Zero rules run automatically once enabled; Fyxer and Shortwave auto-label; Lindy agents execute connected work.",
  },
  {
    title: "Your key, your bill, your ceiling — under Apache-2.0",
    body: "Each workspace seals its own Anthropic key with AES-256-GCM, fails closed if it cannot be read, and enforces a daily cap (default $1). Inbox Zero is the only other tool here with real BYO keys; it is AGPL-3.0, NeatMail is ELv2 source-available, and the rest are proprietary seat subscriptions.",
  },
];

/** Honest counterweight: where a competitor is genuinely ahead of us today. */
export const COMPETITOR_EDGES: readonly CompetitorEdge[] = [
  {
    title: "Native inbox and calendar",
    body: "Inbox Zero, NeatMail, Fyxer, Superhuman, Shortwave and Microsoft Copilot connect to Gmail, Outlook or both; Inbox Zero and Shortwave also connect calendars. ConvoPilot takes pasted text or uploaded files today; read-only Gmail and Calendar import is planned.",
  },
  {
    title: "Provider choice",
    body: "Inbox Zero lets each email account choose from eight model providers with its own key. ConvoPilot supports Anthropic keys only; OpenAI-compatible, Ollama and Gemini adapters are the next provider milestone.",
  },
  {
    title: "MCP is already shipping elsewhere",
    body: "Inbox Zero exposes an MCP server so ChatGPT, Claude or Cursor can search mail, create drafts and manage rules; Lindy also exposes an MCP server. ConvoPilot's MCP surface is still on the roadmap, built on the Agent Desk approval queue.",
  },
  {
    title: "Some limits are deliberate",
    body: "We do not auto-label, archive, unsubscribe or send; Inbox Zero and Shortwave automate more of the inbox today. ConvoPilot is a chief-of-staff and approval layer, not a replacement email client.",
  },
];
