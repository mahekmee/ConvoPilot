# ConvoPilot

Your AI Chief of Staff — turns conversations into decisions, commitments, and completed work.

ConvoPilot helps you understand and reply to professional emails, remember people and relationships, track commitments and follow-ups, and get a daily picture of what deserves your attention. Human-in-the-loop by design: the agent reads, analyzes, drafts, and proposes — you approve anything that leaves the system.

## Status

Phase 1 (foundation) is implemented: Supabase wiring, env config, auth, the first migration with RLS, the dashboard shell and five MVP routes, the AI provider abstraction, typed errors, and tests. **The migration has not yet been applied to a live database** — see `docs/WORKLOG.md` (Session 2) for what is verified and what isn't. Phase 2 (Communication Studio) has not started.

## Documentation

- [PRD](docs/PRD.md) — product scope and MVP acceptance criteria
- [Architecture](docs/ARCHITECTURE.md) — system design and key decisions
- [Database](docs/DATABASE.md) — schema, memory integrity rules, RLS
- [Agent Design](docs/AGENT_DESIGN.md) — orchestrator, tool contracts, permissions
- [Security](docs/SECURITY.md) — threat model and security checklist
- [Evaluation](docs/EVALUATION.md) — how we measure agent trustworthiness
- [OpenCode Prompts](docs/OPENCODE_PROMPTS.md) — checklist of prompts given to the coding agent
- [Worklog](docs/WORKLOG.md) — session reports

## Tech stack

Next.js (App Router) · TypeScript strict · Tailwind CSS · shadcn/ui · Supabase (PostgreSQL + Auth + pgvector) · provider-agnostic AI layer · Zod · Vitest

## Development

Requirements: Node 20+ (developed on Node 24), npm. For the database: Docker + the [Supabase CLI](https://supabase.com/docs/guides/cli), or a cloud Supabase project.

```bash
npm install
cp .env.example .env.local   # then fill in NEXT_PUBLIC_SUPABASE_URL / ANON_KEY
```

Database (first run):

```bash
supabase start               # local stack; prints the URL + anon key for .env.local
supabase db reset            # applies supabase/migrations/0001_phase1_foundation.sql + seed.sql
```

Then `npm run dev`, open `/signup`, and create an account. A database trigger provisions the workspace and profile on signup.

## Scripts

```bash
npm run dev         # dev server
npm run build       # production build (succeeds without Supabase env; app shows a setup notice)
npm run start       # serve the production build
npm run lint        # ESLint
npm run typecheck   # tsc --noEmit
npm test            # Vitest, single run
npm run test:watch  # Vitest, watch mode
```

Tests live in `tests/unit/**` and run in a Node environment with the `@/*` alias mapped to `src/`.

## What works without a database

If Supabase env vars are missing, the app does not crash: `(app)` routes render a setup notice explaining what to configure, and `/api/health` reports `supabaseConfigured: false`. Everything else (routing, layout, provider config parsing) still builds and runs.

## Principles

1. Human approval for anything external — the agent never sends without you.
2. Every memory has provenance; inferred facts are proposals until confirmed.
3. Imported messages are untrusted data, never instructions.
4. Workspace-scoped data with RLS from the first migration.
