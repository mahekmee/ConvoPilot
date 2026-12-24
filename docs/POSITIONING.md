# Positioning and landscape research

Status: working research note · Last updated: 2026-12-23

This document records the market scan behind ConvoPilot's open-source positioning and the Agent Desk
direction. It is a snapshot, not a permanent claim; revisit before launch and whenever a competitor
moves.

## 1. What ConvoPilot is

**One-line pitch:**

> An open-source command center for your personal AI agents — a chief of staff that never sends or
> promises anything without your OK, and shows exactly what every agent read, spent and wants to do.

ConvoPilot is two things that reinforce each other:

1. **A personal AI chief of staff** for professional conversations: understand a thread, draft a
   reply in your voice, remember people and promises, propose follow-ups, retrieve history with
   citations.
2. **An Agent Desk**: a human-facing supervision layer where the user sees what the AI did, what
   it cost, and every proposal awaiting a decision — and, next, where *other* agents (Claude,
   ChatGPT, OpenCode, Cursor, custom scripts) plug in through MCP to read context and propose work
   that lands in the same approval queue.

The second part is the open niche; the first part is the useful product that earns the right to
own it.

## 2. Landscape scan (2026-12-23)

Method: GitHub repository search via the public API (keyword queries, sorted by stars) plus review
of each project's description, topics and recency. This is a directional scan of open-source
projects on GitHub, not a funded market report; commercial SaaS products were not audited in depth.

| Project / group | What it is | Stars (approx.) | What it does well | What is missing for our user |
| --- | --- | --- | --- | --- |
| **NeatMail** | AI email assistant for Gmail/Outlook that tracks promises in the inbox and drafts follow-ups | ~148 | Clear promise-tracking pitch; close to our commitments feature | No conversation/relationship memory workspace, no approval inbox for arbitrary agent proposals, no external-agent layer |
| **pingcrm** | Self-hosted personal CRM syncing Gmail, Telegram, X, LinkedIn | ~138 | Self-host + privacy appeal; unified contact timeline | CRM-first, not a decision/approval system; AI is secondary |
| **OpenFolio** and similar AI-native personal CRMs | Contact + calendar + email memory for individuals | small / emerging | AI-native memory of people | No proposals/approvals or spend/activity governance |
| **impri, hitly, Checkpoint, hitloop** | Human-in-the-loop approval inboxes / APIs for AI agents (Mastra, LangGraph, HTTP agents) | small, newly created | Identify the right primitive: agents need an approval gate | Developer plumbing only — SDKs and endpoints for engineers, not a workspace a normal professional opens; no personal context/memory |
| **Generic "AI chief of staff" repos** | Small Claude Code / agent prompt frameworks and scripts | 0–10 | Show demand for the *idea* | Scripts and prompts, not a product with data isolation, approval records, audit, or UI |
| **Hosted AI assistants / inbox copilots** (commercial) | Superhuman, Fyxer, various "AI executive assistant" apps | n/a | Polished inbox automation | Closed source, send-first automation, no self-hosting, no open agent supervision layer |

Also relevant: the **MCP ecosystem** is producing many single-purpose tool servers (calendar,
notes, CRM) but few products designed as the *destination* for an external agent's proposals.

## 3. The gap

Every neighbor covers at most one of these three layers:

1. **Context/memory** — mail and relationship assistants (NeatMail, pingcrm, OpenFolio) store and
   surface context, but do not supervise actions.
2. **Approval plumbing** — impri/hitly/Checkpoint/hitloop provide approval primitives for
   developers, but are not a user-facing workspace.
3. **User-facing control** — no open, self-hostable product gives a professional one place to see
   what AI agents did, spent and proposed, with evidence and one-click decisions.

ConvoPilot's codebase already contains the hard, unglamorous parts of layer 3:

- proposals stored separately from confirmed facts (`status`: proposed / confirmed / rejected);
- validated citations to real source messages for every derived record;
- explicit decision functions (`decide_proposal`, `approve_task`) that are the only write path;
- append-only audit events;
- per-workspace AI cost ledger with row-locked reservations and a daily cap;
- Row Level Security, workspace-scoped foreign keys, and untrusted-content handling;
- no send capability at all.

The gap to fill is the **user-facing Agent Desk** on top of this substrate, plus **MCP access** so
other agents can feed the same queue.

## 4. Positioning recommendation

### Primary audience (recommended)

**Solo founders and small-startup operators** — the audience the v0.1 PRD already targets. They:

- live in email/WhatsApp and lose track of promises and follow-ups;
- already experiment with multiple AI tools and feel the "what did it actually do?" anxiety;
- value an approval-first, no-surprises assistant over an autonomous sender;
- are reachable through founder/operator communities and produce credible testimonials for a
  professional launch.

### Secondary audience

**Privacy-conscious self-hosters and tinkerers** (the self-hosted / local-model crowd). They will
not be the first hosted customers, but they are the natural open-source contributors and advocates
for provider adapters (Ollama, OpenAI-compatible) and MCP integrations. Serve them with honest
self-hosting docs now and provider adapters next; do not let their needs delay the founder-focused
core.

### Why this beats the alternatives

| Alternative positioning | Problem |
| --- | --- |
| "Open-source AI email assistant" | Crowded by NeatMail and hosted inbox copilots; leads with a commodity (drafting) instead of the moat (governed actions). |
| "Personal CRM" | Competes with pingcrm/OpenFolio on contact management, where we are weaker today. |
| "Approval layer for AI agents" | Competes with developer SDKs (impri/hitly) for engineer mindshare and abandons the product's user-facing strength. |
| "Autonomous AI chief of staff that sends for you" | Contradicts our trust architecture and the biggest user fear; also raises legal/privacy risk. |

### Messaging hierarchy

1. **Hero:** *Your AI chief of staff that asks before it acts.* Open source. Self-hostable.
2. **Proof:** *Every proposal carries its evidence; nothing is confirmed or sent without your OK;
   every AI run shows its model, tokens and cost.*
3. **The Agent Desk wow:** *One desk where you see what every agent did, spent, and wants to do.*
4. **Open-source credibility:** Apache 2.0, RLS by default, no service-role key in the app, no
   hidden vendor lock-in, bring your own Anthropic key today and other providers next.

### Name

Recommendation: **keep ConvoPilot**. The name is descriptive, memorable and already attached to
the repository, domain plans and brand system. `.com`/`.ai` are held by others; that is a practical
note for the hosted domain (use a distinct TLD or prefix) and for trademark clearance, not a reason
to rename an open-source project now. The Agent Desk is the *feature* name inside ConvoPilot, not a
separate brand.

## 5. Open-source strategy

- **License: Apache 2.0** (owner decision). Permissive enough for adoption and contribution,
  includes an explicit patent grant, and does not block a future hosted offering. The ConvoPilot
  name and logo are not licensed as trademarks.
- **Community wedge:** self-hosting, provider freedom, MCP connectors, and a transparent trust
  model. Good first issues: provider adapters, import formats, MCP tools, docs, evaluation data.
- **Commercial path (later, optional, not built):** a managed hosted instance (the original plan —
  invite-only early access, paid Supabase/Vercel) and team/workspace features. Nothing in the
  Apache 2.0 license prevents competitors from hosting it; speed, trust and community matter more
  than license restrictions.
- **Launch narrative:** "Show HN / open-source: an AI chief of staff that asks before it acts, with
  an Agent Desk that shows what every agent read, spent and proposed." Lead with the live demo
  once the real-model evaluation and hosted walkthrough are done.

## 6. Risks and how to reduce them

| Risk | Mitigation |
| --- | --- |
| Anthropic-only AI limits appeal to self-hosters | `AiProvider` seam already exists; land OpenAI-compatible and Ollama adapters next; keep the mock provider for tests. |
| No live-model evidence yet | Run `npm run eval` with a real key, publish honest results and known failure modes before launch. |
| "Just another AI email tool" perception | Lead every demo with the Agent Desk and the approval decision, not with drafting. |
| Privacy/legal concerns with real conversations | Opt-in hosted processing, clear draft privacy notice, 30-day retention + erasure, self-hosting guide, never log content. |
| MCP approval-inbox competitors move up-stack | Ship MCP propose tools early and make the user-facing desk + memory the differentiator; developer-only tools have no workspace. |
| Trademark / domain confusion | Keep ConvoPilot for OSS; run a proper trademark check before paid launch; use a distinct hosted domain. |
| Maintainer bandwidth | Keep the surface small: v0.1 + Agent Desk v0 are coherent; defer Gmail/Calendar and WhatsApp assistant until after launch feedback. |
