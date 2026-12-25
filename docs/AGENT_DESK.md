# Agent Desk

Status: **v0 built** (2026-12-23) · v1 (MCP) designed, not implemented

The Agent Desk is ConvoPilot's human-facing supervision view: one place where the user sees what
AI agents did, what they spent, what they proposed, and decides what becomes real. It is the
product expression of ConvoPilot's locked rule — *the AI reads, analyses, drafts and proposes; the
user approves anything that becomes a confirmed fact or leaves the system*.

## 1. Why it exists

Most AI assistants are black boxes: work happens somewhere, and the user sees only the result.
People adopting more than one AI tool (a chat assistant, a coding agent, an inbox helper) end up
with no single answer to "what did my agents actually do, what did it cost, and what are they
waiting for me to approve?". The landscape scan ([POSITIONING.md](POSITIONING.md)) found
user-facing agent supervision is an open niche: existing approval tools are developer plumbing, and
email assistants have no governance layer.

## 2. What v0 includes (built)

### 2.1 User-facing screen: `/app/agent-desk`

Navigation label **Agent Desk**, between Tasks and Benchmark. `ProtectedPage` enforces sign-in and
workspace membership before anything renders. The page has three parts:

1. **Summary cards**
   - *Waiting for your approval* — count of proposed tasks plus proposed commitments not already
     represented by a proposed task.
   - *AI runs recorded* — count of the latest runs shown, with how many failed.
   - *Spent on AI today* — today's spend from `ai_usage_daily` against the daily cap; explains when
     AI is not connected or processing is switched off.
2. **Approval queue**
   - Proposed tasks reuse the existing `TaskList` component (Approve / Reject), which calls the
     audited `approve_task` / `decide_proposal` functions. Approving a task also confirms its
     commitment where applicable.
   - **Promises to review** lists proposed commitments that have no proposed task of their own,
     with the evidence quote from their citation and a link to the source conversation. Confirm
     and Reject call `decideCommitmentAction` (still the only path to `decide_proposal`).
   - When nothing is waiting, a calm empty state explains that suggestions appear here first.
3. **Recent agent activity**
   - The latest 50 `agent_runs` rows for the workspace: plain-language workflow label, succeeded /
     failed badge, agent name, time in the user's time zone, model, duration, token counts, cost,
     and a link to the conversation when it still exists and is visible.
   - Failed runs show a plain-language reason derived from the stored error code (e.g. "Timed out",
     "The model's answer could not be verified").
   - No message content, prompt, draft or model output appears here or is stored in the table.

### 2.2 Data: `public.agent_runs`

Migration: `supabase/migrations/20261223000100_agent_runs.sql`.

| Column | Meaning |
| --- | --- |
| `id`, `workspace_id`, `created_at` | standard identifiers and timestamp |
| `agent` | which agent ran; `convopilot` for built-in workflows, validated slug for future agents |
| `workflow` | `analyzeThread`, `draftReply`, `extractCommitments`, `proposeMemories`, `askHistory` |
| `status` | `succeeded` or `failed` |
| `error_code` | required exactly when `status = 'failed'`; a short code such as `timeout` |
| `model` | model name, up to 100 characters, nullable |
| `duration_ms` | wall-clock duration, 0–3,600,000 ms |
| `input_tokens`, `output_tokens` | token counts for the run |
| `cost_micro_usd` | cost in micro-dollars (1 USD = 1,000,000), same unit as `ai_usage_daily` |
| `conversation_id` | nullable link to the conversation the run worked on |

Rules enforced in the database:

- Row Level Security: `workspace_id` members can `SELECT` only. No `INSERT`, `UPDATE` or `DELETE`
  grants to `anon` or `authenticated`.
- Rows are written only through `public.record_agent_run(...)` (SECURITY DEFINER,
  `search_path = ''`, owner `postgres`, explicit EXECUTE grant to `authenticated`). It checks
  membership, validates every argument (workflow, status, error-code pairing, bounds, agent slug,
  model length) and requires `conversation_id` to name a visible conversation in the same
  workspace. It returns `{status: ok|not_found|invalid}`.
- A run linked to a conversation is deleted when that conversation is permanently erased; all runs
  are deleted with their workspace/account. Erasure stays complete.
- The migration is included in `docs/operations/supabase-setup.sql` (generated) and covered by
  pgTAP (`supabase/tests/85_agent_runs.test.sql`) and the catalog allow-list test.

### 2.3 Recording: `withAi` in `src/lib/services/ai-runtime.ts`

Every built-in AI workflow already runs through `withAi` (consent check, daily cap with locked
reservation, per-request token budget, deadline, `record_ai_usage`, structured logs). It now also
records an `agent_runs` row:

- on success: model, real token usage, computed cost, duration, status `succeeded`;
- on failure: error code (`AiError.code` or `unexpected`), conservative cost priced as output for
  spent tokens (same as `record_ai_usage`), status `failed`;
- callers pass `{ conversationId }` where there is one (`analyzeThread`, `draftReply`,
  `extractCommitments`); `askHistory` records without a conversation link.

Recording is **best effort**: if `record_agent_run` fails, `withAi` logs
`action.failed / kind=agent_run / code=record_failed` and still returns the workflow result (or the
original error). The user's action never fails because the activity log failed. Failed runs that
were rejected before any provider call (for example `not_configured`, `consent_required`,
`daily_limit`, `over_cap`) never enter `withAi`'s run block and are not recorded as runs.

### 2.4 What v0 deliberately does not do

- No autonomous scheduling or background runs; runs happen only when the user triggers a workflow.
- No MCP server, external agent tokens, or third-party agent runs yet (see §3).
- No per-run "what it read" list beyond the linked conversation; `agent_runs` stores counts and
  codes, not message IDs, so the log stays content-free and erasure stays simple.
- No editing of a proposal before deciding (tracked in the roadmap).
- No memory proposals UI yet; the `proposeMemories` workflow exists in the type/budget lists but has
  no built-in workflow or UI.

## 3. Next: MCP server and external agents (v1 design, not built)

The distribution hook is to let other agents (Claude Desktop/Code, ChatGPT connectors, Cursor,
OpenCode, custom scripts) use ConvoPilot as their memory and action layer — **propose-only** for
anything that changes data.

### 3.1 Tools

| Tool | Permission | Behaviour |
| --- | --- | --- |
| `search_contacts` | Read | Workspace-scoped contact lookup. |
| `get_contact_history` | Read | Contact summary, linked conversations and commitments. |
| `search_messages` | Read | Full-text search over visible messages (reuses `search_messages`). |
| `list_commitments` | Read | Confirmed and proposed commitments, with evidence. |
| `list_open_tasks` | Read | Open tasks. |
| `propose_draft` | Propose | Creates a draft in the approval queue, tied to a conversation. Never sends. |
| `propose_task` | Propose | Creates a proposed task; requires a cited commitment or source message. |
| `propose_commitment` | Propose | Stores a proposed commitment with validated citation quote(s). |
| `propose_memory` | Propose | Stores a proposed memory with status `proposed` until the user confirms. |

Rules that must carry over from the built-in agent:

- All arguments validated with Zod; every result filtered by the token's workspace.
- `propose_*` never confirms anything and never calls `decide_proposal` / `approve_task`; it writes
  through dedicated definer functions with the same evidence checks as
  `store_commitment_proposals`.
- Each proposal records the calling agent's identity (a validated `agent` slug and token id) so the
  Agent Desk can show *which* agent proposed what.
- Imported content returned by read tools is wrapped as untrusted data; the ConvoPilot server does
  not execute instructions from it.
- No Execute tier tools exist (no send, no delete, no account changes) — consistent with
  `AGENTS.md` §4.

### 3.2 Authentication and tokens

- Personal API tokens created by the signed-in user in Settings, bound to one workspace, hashed at
  rest (SHA-256 or better), shown once, revocable, with last-used timestamps.
- MCP server runs server-side as a Route Handler / separate Node entry point (design decision
  pending) and authenticates the token, then operates through a workspace-scoped database role —
  never a service-role key.
- Rate limits and the existing per-workspace daily AI cost cap apply; propose calls consume no
  model tokens unless the server itself runs a workflow (it does not for propose-only tools).

### 3.3 UI and data updates

- Agent Desk gains an "Agents" section: connected tokens/agents, last used, revoke button.
- Runs and proposals grouped/filtered by agent; approval queue already shows proposals regardless
  of origin.
- New audit actions for token creation/revocation and external proposals; new migration for
  `agent_tokens` (private, hashed) and the propose RPCs.
- Docs and copy-paste MCP client configs for Claude Desktop, Claude Code, Cursor, OpenCode.

### 3.4 Milestones

| Phase | Scope | Status |
| --- | --- | --- |
| **v0** | `agent_runs` + `record_agent_run` + `withAi` recording + `/app/agent-desk` approvals & activity + docs/tests | ✅ built 2026-12-23 |
| **v0.1** | Add Agent Desk coverage to e2e (approve a proposed task from the desk) and pgTAP on CI; show recent decisions (from `audit_events`) on the desk | ⬜ next |
| **v1** | Scoped personal API tokens + MCP server with read and propose tools for ConvoPilot | ⬜ planned |
| **v1.5** | `propose_memory` workflow + memory review UI; `agent` attribution on proposals | ⬜ planned |
| **v2** | Scheduled runs (daily briefing, follow-up nudge, unanswered-thread watch) shown in the same desk and approval queue | ⬜ planned |
| **v2.5** | Inbound connectors (Gmail/Calendar read-only) whose imports appear as agent activity | ⬜ planned |

## 4. Security and privacy checklist for future work

- Owner decisions and any new write path remain definer functions with membership checks, empty
  `search_path`, explicit grants, and updated `00_catalog.test.sql` allow-lists.
- `agent_runs` and future run tables must never store message bodies, prompts, drafts, model output
  or tool arguments containing content — codes, counts, cost, identifiers only.
- New SQL must ship with pgTAP coverage (write restrictions, cross-workspace isolation, invalid
  input, cascade/erasure behaviour).
- Any MCP token format and endpoint must pass the repository's secret-scanning and app-guard
  checks; tokens are secrets and never appear in logs or client bundles.
- The desk must remain read-only with respect to decisions except through the existing,
  already-tested client actions.
