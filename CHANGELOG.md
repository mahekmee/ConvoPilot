# Changelog

All notable changes to ConvoPilot are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- **Agent Desk v0** (`/app/agent-desk`): a supervision view showing AI runs (workflow, status,
  model, duration, tokens, cost) and everything waiting for approval (proposed tasks and proposed
  commitments with their evidence quotes). Approve/reject reuses the existing audited decision
  functions.
- **`agent_runs` table + `record_agent_run` RPC**: workspace-scoped, read-only for clients (RLS),
  written only through a validated SECURITY DEFINER function. Content-free (codes, counts, cost,
  links). Deleted with its workspace or erased conversation.
- `withAi` now records a best-effort `agent_runs` row on success and failure with the conversation
  link where one exists; recording failures are logged and never fail the user action.
- New pgTAP suite `supabase/tests/85_agent_runs.test.sql`, unit tests for Agent Desk formatting, and
  an Agent Desk entry in the authenticated navigation e2e test.
- **Benchmark tab** (`/app/benchmark`): a dated, source-linked comparison of ConvoPilot with Inbox
  Zero, NeatMail, Fyxer, Superhuman Mail, Shortwave, Microsoft 365 Copilot, Lindy and HumanLayer
  across open source, own AI key, approval gate, run & cost ledger, evidence links, promises, inbox
  sync and external agents. Includes four defensible differences and four honest places where
  competitors are ahead. Static data lives in `src/lib/services/benchmark.ts`, with unit tests and a
  nav/table check in the authenticated e2e test.
- **Open-source readiness:** Apache 2.0 `LICENSE`, `NOTICE`, rewritten `README.md`,
  `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md` disclosure policy, issue and pull request
  templates, `ROADMAP.md`, this changelog.
- **Documentation:** `docs/SELF_HOSTING.md`, `docs/POSITIONING.md` (landscape research and
  positioning recommendation), `docs/AGENT_DESK.md` (v0 design and MCP roadmap).
- **Bring-your-own Anthropic API key** (`Settings -> Your AI API key`): each workspace owner can
  save their own key. It is encrypted in the app with AES-256-GCM before storage (server secret
  `AI_KEY_ENCRYPTION_KEY`, optional), only the last 4 characters are shown, and `withAi` prefers
  the workspace's own key over the optional site-wide `ANTHROPIC_API_KEY` (billing goes to the
  user's Anthropic account). An unreadable saved key fails closed instead of falling back to the
  site key. The per-workspace daily cost cap still applies.
- New migration `20261224000100_workspace_ai_keys.sql` (two encrypted-key columns on
  `workspace_settings`, paired-null constraint, owner-only update grant), pgTAP suite
  `supabase/tests/86_workspace_ai_keys.test.sql` (13 tests), unit tests for the key vault and key
  validation, and `tests/unit/ops/supabase-setup.test.ts` coverage for the incremental upgrade.

### Changed

- `docs/POSITIONING.md` now includes the 2026-12-24 commercial and close-competitor scan (Inbox
  Zero as the real open-source benchmark, NeatMail, Fyxer, Superhuman, Shortwave, Microsoft 365
  Copilot, Lindy, HumanLayer) and the narrowed positioning around approval-first supervision.
- `docs/DATABASE.md` documents `agent_runs` and `record_agent_run`, and the personal-key columns
  (§2.7–§2.8).
- `docs/operations/supabase-setup.sql` regenerated with the new migrations (20 total);
  `docs/operations/supabase-check.sql` now expects 20 setup steps and 18 tables.
- New `docs/operations/supabase-upgrade-20261224.sql` (generated): incremental one-transaction
  upgrade for existing projects that applied migrations through `20261125000100`.
- `.env.example`, `docs/SELF_HOSTING.md` and `README.md` document `AI_KEY_ENCRYPTION_KEY` and the
  bring-your-own-key flow; CI pgTAP minimum raised from 278 to 313 tests.
- Deploy safety: until the 2026-12-24 database upgrade is applied, Settings and Agent Desk
  degrade gracefully (personal-key form hidden, empty run feed) instead of failing, via
  `src/lib/supabase/schema-compat.ts`.
- Scrubbed internal-only references from `CLAUDE.md`, `docs/PRD.md` and the launch playbook link;
  `docs/OPENCODE_PROMPTS.md` marked as historical.

## [0.1.0] — 2026-11-18

First locally verified feature-complete version (mock AI; real-model evaluation and hosted
deployment still pending at release time).

### Added

- Communication Studio: paste or import `.txt`/`.md`/`.eml` threads and WhatsApp chat exports;
  Zod-validated, cited thread analysis; reply drafts in the user's confirmed writing style; edit,
  save, copy and delete drafts.
- Contacts: save senders, link threads, contact detail pages with recent messages.
- Conversations: searchable list, keyword search, and "ask history" with a bounded read-only tool
  loop and citations (or an honest "no record").
- Commitments and tasks: AI proposals with required citations, explicit user confirmation or
  rejection, task approval/reopen/done/dismiss, and a dashboard of what needs attention.
- Invite-only passwordless (magic link) authentication with scanner-safe email link handling,
  private workspace per user, operator console for waitlist review and invitations.
- Waitlist landing page, privacy notice draft, account export and deletion.
- Pre-launch data lifecycle: soft delete, 30-day restore ("Recently deleted"), scheduled permanent
  erasure, operator account restore, time-zone-aware due dates.
- AI runtime guard rails: per-workspace consent opt-in, row-locked cost reservations, daily cost
  cap, per-request token budgets, deadlines, usage ledger, content-free logs.
- Database security foundation: RLS on every public table, composite workspace-scoped foreign keys,
  `app_private` schema, column/function grants, append-only audit log, fail-closed defaults.
- Testing and CI: Vitest unit tests, pgTAP database suites, Auth/RLS integration tests, Playwright
  end-to-end tests, model evaluation harness on synthetic threads, architecture/security guards,
  Gitleaks history scan.
