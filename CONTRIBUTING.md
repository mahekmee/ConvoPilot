# Contributing to ConvoPilot

Thanks for your interest! ConvoPilot is an open-source project under the Apache 2.0 license and we
welcome bug reports, documentation fixes, tests, provider adapters, connectors and Agent Desk
improvements.

By participating you agree to follow our [Code of Conduct](CODE_OF_CONDUCT.md). For security
vulnerabilities, follow [SECURITY.md](SECURITY.md) instead of opening a public issue.

## Before you start

- For anything larger than a small fix, open an issue first to agree on the approach.
- Read [AGENTS.md](AGENTS.md) (the engineering rulebook) and the relevant document in `docs/`.
  The rules that matter most in review:
  - **Human in the loop.** The AI may read, analyse, draft and propose. Only an explicit user
    action may confirm a commitment or task. Do not add send capabilities.
  - **Every AI-derived record carries validated citations** to sources in the same workspace.
  - **Imported content is untrusted data**, never instructions. Render it as plain text and never
    auto-load remote images or links.
  - **Workspace isolation is enforced in the database:** RLS on every `public` table, composite
    workspace-scoped foreign keys, explicit column/function grants, and a private `app_private`
    schema. Assume users can call the Supabase API directly.
  - **No `any`**, Zod validation at every boundary, no `console.*` in `src/`, no caching of private
    workspace data, no service-role key in `src/`.
  - **Never log** message bodies, drafts, prompts, model output, tokens, emails or secrets.
  - **Never commit real conversations, emails, keys or personal data.** Tests use synthetic data.
- Use `docs/WORKLOG.md` for a short note when you make a notable architectural decision.

## Development setup

```bash
npm ci
cp .env.example .env.local   # local Supabase URL + anon key; optionally ANTHROPIC_API_KEY
npm run db:start             # local Supabase (Docker)
npm run dev
```

Checks to run before opening a pull request:

```bash
npm run lint
npm run typecheck
npm test
node scripts/ci/app-guards.mjs
bash scripts/ci/ai-guards.sh
npm run build
```

With the local Supabase stack running (`npm run db:start`):

```bash
npm run db:test              # pgTAP database tests
npm run test:integration     # Auth / RLS integration tests
npm run test:e2e             # Playwright tests (build the app first)
```

CI runs the same gates plus a Gitleaks secret scan over the full history. New tests are welcome;
do not lower the minimum test counts in `.github/workflows/ci.yml` unless tests were genuinely
removed, and explain why in the PR.

## Changing the database

1. Add a new migration file to `supabase/migrations/` named `YYYYMMDDHHMMSS_short_name.sql`. Never
   edit a migration that has already been applied on `main`.
2. Follow the existing patterns:
   - `create table public.<name>` with `workspace_id uuid not null references public.workspaces (id)`,
     `unique (workspace_id, id)`, composite foreign keys, `enable row level security`, explicit
     `revoke all` then minimal `grant`, and a select/insert/update policy using
     `app_private.is_workspace_member(workspace_id)`.
   - Functions: `security definer`, `set search_path = ''`, owned by `postgres`, with
     `revoke execute ... from public, anon, authenticated;` followed by an explicit
     `grant execute ... to authenticated;`.
   - User decisions and other privileged writes go through audited definer functions, not direct
     table writes.
3. Update `supabase/tests/00_catalog.test.sql` if the migration adds an executable function or
   changes table privileges (its allow-lists are alphabetical).
4. Add pgTAP coverage for new tables/functions in `supabase/tests/`.
5. Regenerate the one-shot setup script: `node scripts/ops/build-supabase-setup.mjs`
   (a unit test fails if `docs/operations/supabase-setup.sql` is stale).
6. Update `docs/DATABASE.md`.

## AI changes

- Vendor SDKs are imported only under `src/lib/ai/providers/` (`scripts/ci/ai-guards.sh`).
- Business logic talks to the `AiProvider` interface only.
- Workflows use structured output validated by Zod, pass through `withAi` in
  `src/lib/services/ai-runtime.ts` (consent, cost reservations, budgets, deadline, usage and Agent
  Desk run recording), and tag every derived record with model metadata.
- Decision RPCs (`decide_proposal`, `approve_task`) may only be referenced from
  `src/lib/services/proposals/decide.ts`.
- New workflows must be added to the `agent_runs.workflow` check constraint in a new migration, to
  `WORKFLOWS` in `src/lib/ai/types.ts`, and to the Agent Desk labels.

## Server Actions and UI

- Every exported Server Action under `src/app/app/` must begin with `await requireRequestContext()`
  (enforced by `scripts/ci/app-guards.mjs`). `proxy.ts` is never an authorization boundary.
- Business logic belongs in `src/lib/services`, not in components.
- Use the existing Tailwind design tokens and components (`src/components/ui.tsx`, `cp-glass`,
  `cp-rise`, etc.); follow `docs/BRAND.md`.
- Always provide loading, empty, error and success states.

## Pull requests

- Keep changes focused and explain **what**, **why** and **how you verified it**.
- Include tests for behaviour changes and update docs when user-facing behaviour changes.
- Use clear, imperative commit messages.
- Do not include generated artefacts, secrets, `.env` files or personal data.
- By submitting a pull request you agree your contribution is licensed under Apache 2.0.

## Reporting bugs and requesting features

Use the issue templates on GitHub. Include steps to reproduce, what you expected and what
happened, and your environment (OS, Node version, local or hosted Supabase). Redact all private
information before posting.
