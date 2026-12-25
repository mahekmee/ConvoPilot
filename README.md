# ConvoPilot

[![CI](https://github.com/mahekmee/ConvoPilot/actions/workflows/ci.yml/badge.svg)](https://github.com/mahekmee/ConvoPilot/actions/workflows/ci.yml)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)

**An open-source command center for your personal AI agents — a chief of staff that reads your
professional conversations, drafts replies in your voice, remembers people and promises, and
never sends, confirms or promises anything without your OK.**

ConvoPilot puts a human in control of every AI action. The assistant reads and proposes; you
approve. Its **Agent Desk** shows exactly what each AI run did, what it cost, and every proposal
waiting for your decision.

> **Project status (December 2026):** v0.1 is deployed at
> [convopilot-three.vercel.app](https://convopilot-three.vercel.app) (Supabase Cloud + Vercel,
> invite-only) and verified with a deterministic mock model, locally and in CI (unit, pgTAP,
> Auth/RLS integration, Playwright e2e). It is **not yet verified against a live model**; the
> real-model evaluation is the next gate. See [Status](#status) and [ROADMAP.md](ROADMAP.md).

## What it does

- **Communication Studio** — paste or import a thread (`.txt`, `.md`, `.eml`, or a WhatsApp
  "Export chat"), get an analysis with citations to the exact messages, and draft a reply in the
  writing style you confirmed in Settings. Edit, save, copy or delete drafts.
- **Contacts** — save the people you talk to; see their details, linked threads and recent messages.
- **Conversations** — every imported thread, searchable. Ask "what did I discuss with Priya?" and get
  an answer with citations, or an honest "no record".
- **Commitments & tasks** — ConvoPilot proposes promises it finds in a thread (yours or the other
  person's) and the follow-up tasks that come from them. Nothing is confirmed or added to your
  tasks until you approve it.
- **Agent Desk** (`/app/agent-desk`) — the supervision view: tasks and promises waiting for your
  approval with their evidence, plus a feed of every AI run with model, duration, tokens, cost and
  the daily spending cap. Runs carry no message content, prompts or output.
- **Benchmark** (`/app/benchmark`) — a dated, source-linked comparison with eight alternatives
  (Inbox Zero, NeatMail, Fyxer, Superhuman Mail, Shortwave, Microsoft 365 Copilot, Lindy,
  HumanLayer): what ConvoPilot solves differently, and where competitors are still ahead.
- **Account basics** — invite-only passwordless sign-in, private workspace per user, writing style,
  time zone, data export, 30-day "Recently deleted" restore, and permanent erasure after 30 days.
- **Bring your own AI key** — each person can add their own Anthropic API key in **Settings**. It is
  encrypted on the server before storage, billed directly by Anthropic to them, and never shown
  back (only the last 4 characters); no shared subscription is needed.

### The trust model

| Rule | How ConvoPilot enforces it |
| --- | --- |
| Nothing leaves the system without you | v0.1 has **no send capability** at all. No email, chat or webhook code exists in the app, and CI refuses to let one in. |
| AI proposes, you decide | AI-derived commitments, tasks and memories start as `proposed`. Only your explicit action confirms them, through database functions that are the only write path. |
| Every answer has evidence | Analyses, drafts, commitments and history answers cite stored messages; citations are checked against the real message text before saving. |
| Imported content is untrusted | Emails and messages are treated as data, never as instructions, and are rendered as plain text. |
| Your data stays yours | Postgres Row Level Security and workspace-scoped keys on every table; other workspaces cannot read or change your rows even by calling the API directly. |
| Spending is capped | Every AI run reserves its worst-case cost first, under a lock; a per-workspace daily cap (default $1) applies. |
| No secrets in the browser or logs | Keys are server-side only. Personal Anthropic keys are encrypted (AES-256-GCM) before storage and never shown back; no service-role key exists in the app. Logs are schema-checked and cannot contain message content, drafts, prompts or tokens. |
| Erasure is real | Deleted data is hidden immediately, restorable for 30 days, then permanently erased by a scheduled database job. |

## Status

- **Built and tested** with a mock Anthropic API: lint, typecheck, unit tests, pgTAP database
  tests, Auth/RLS integration tests, Playwright end-to-end tests and build — locally and in CI.
- **Hosted:** [convopilot-three.vercel.app](https://convopilot-three.vercel.app) on Supabase Cloud
  + Vercel (invite-only; each person brings their own Anthropic key in Settings). See
  [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md) to run your own.
- **Not yet verified with a real model:** the evaluation harness exists (`npm run eval`) but has
  only been run against the mock. AI output quality is therefore unmeasured on live models.
- **AI providers:** Anthropic Claude is the only adapter implemented today (behind the internal
  provider-agnostic `AiProvider` interface). OpenAI-compatible, Ollama and Gemini adapters are
  planned.
- **Intake:** manual paste and file upload (including WhatsApp exports). Gmail/Calendar sync and a
  daily briefing are planned, not built.
- **Run it yourself:** [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md) explains how to run your own
  copy on Supabase Cloud + Vercel or locally.

## Quickstart (local)

Prerequisites: Node.js 22+, npm, and Docker (for the local Supabase stack).

```bash
git clone https://github.com/mahekmee/ConvoPilot.git
cd ConvoPilot
npm ci
cp .env.example .env.local     # then fill in the values below
npm run db:start               # starts local Supabase and applies migrations
npm run dev                    # http://localhost:3000
```

1. Run `npx supabase status` and copy the **API URL** and **anon/publishable key** into
   `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`.
2. Enable AI features either with a site-wide `ANTHROPIC_API_KEY` in `.env.local`, or per person
   by setting `AI_KEY_ENCRYPTION_KEY` and adding your own Anthropic key in **Settings → Your AI API
   key** (encrypted before storage and billed to your Anthropic account). Without either, the app
   still runs and shows "AI isn't connected yet". `AI_MODEL` (default `claude-opus-5-5`) and
   `AI_DAILY_COST_CAP_USD` (default `1`) are optional.
3. Sign-up is invite-only. To become the first operator and invite yourself, run
   `docs/operations/bootstrap-operator.sql` as described in
   [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md#become-the-first-operator).

For a hosted instance on Supabase Cloud + Vercel, follow [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md).

## Architecture

```text
Browser (plain-text rendering, no keys)
   │  Server Components / Server Actions (Zod validated, auth checked in every action)
   ▼
Next.js 16 app (src/app)
   ▼
Application services (src/lib/services)
   ├── AI orchestrator (src/lib/ai) ──► Anthropic adapter (src/lib/ai/providers)
   │       deterministic workflows · bounded read-only tool loop · cited outputs
   └── Proposal decisions (src/lib/services/proposals/decide.ts)
   ▼
Supabase Postgres (RLS + column grants + SECURITY DEFINER functions + audit log)
```

- **Stack:** Next.js 16 (App Router, Cache Components), React 19, TypeScript strict, Tailwind CSS
  v4, Supabase (PostgreSQL + Auth + Row Level Security), Anthropic SDK, Zod, Vitest, Playwright,
  pgTAP.
- **Modular monolith:** one Next.js app, one database, one orchestrator. No microservices and no
  autonomous agent loop.
- **AI runs** go through one shared runtime: consent check, daily cost cap with reservations,
  per-request token budget, deadline, usage ledger, and a content-free Agent Desk row
  (`agent_runs`, written only by the `record_agent_run` database function).
- Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/DATABASE.md](docs/DATABASE.md) and
  [docs/AGENT_DESIGN.md](docs/AGENT_DESIGN.md) for the full design.

## Development

```bash
npm run lint            # ESLint
npm run typecheck       # next typegen && tsc --noEmit
npm test                # unit tests (Vitest)
npm run build           # production build
npm run db:test         # pgTAP database tests (needs local Supabase)
npm run test:integration  # Auth and RLS integration tests (needs local Supabase)
npm run test:e2e        # Playwright end-to-end tests (needs local Supabase + built app)
npm run eval            # model evaluation on synthetic threads (needs ANTHROPIC_API_KEY)
node scripts/ci/app-guards.mjs   # architecture/security guards
bash scripts/ci/ai-guards.sh     # AI boundary guards
```

Database changes are new timestamped SQL files in `supabase/migrations/`. After adding one, update
the catalog test (`supabase/tests/00_catalog.test.sql`) if it adds a function or table privilege,
and regenerate the one-shot setup script with `node scripts/ops/build-supabase-setup.mjs`
(a unit test fails if it is out of date). See [CONTRIBUTING.md](CONTRIBUTING.md).

## Documentation

- [Roadmap](ROADMAP.md) · [Changelog](CHANGELOG.md) · [Self-hosting](docs/SELF_HOSTING.md)
- [Positioning & landscape research](docs/POSITIONING.md) · [Agent Desk & MCP design](docs/AGENT_DESK.md)
- [PRD](docs/PRD.md) · [Architecture](docs/ARCHITECTURE.md) · [Database](docs/DATABASE.md) ·
  [Agent Design](docs/AGENT_DESIGN.md) · [Security](docs/SECURITY.md) · [Evaluation](docs/EVALUATION.md)
- [Acceptance report](docs/ACCEPTANCE.md) · [Worklog](docs/WORKLOG.md) · [Brand](docs/BRAND.md) ·
  [WhatsApp](docs/WHATSAPP.md)
- Operations: [Go-live checklist](docs/operations/GO_LIVE.md) ·
  [Supabase setup](docs/operations/SUPABASE_SETUP.md)
- Internal agent instructions used while building: [AGENTS.md](AGENTS.md) · [CLAUDE.md](CLAUDE.md)

## Contributing

Contributions are welcome — bug reports, docs fixes, tests, provider adapters, connectors and
Agent Desk improvements. Read [CONTRIBUTING.md](CONTRIBUTING.md) and our
[Code of Conduct](CODE_OF_CONDUCT.md) first. For security issues, please follow
[SECURITY.md](SECURITY.md) instead of opening a public issue.

Good first areas: provider adapters (`openai-compatible`, `ollama`, `gemini`) behind `AiProvider`,
more import formats, UI polish and accessibility, evaluation datasets, and MCP tools for the Agent
Desk.

## License

Licensed under the [Apache License 2.0](LICENSE). See [NOTICE](NOTICE) for attribution. The
ConvoPilot name and logo are project brand assets and are not licensed for use as a trademark.
