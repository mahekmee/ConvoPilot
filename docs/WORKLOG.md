# ConvoPilot — Worklog

Session-by-session report of what was worked on. Newest first.

---

## Session 2 — Phase 1 foundation (P2)

**Scope:** Prompt P2. Supabase integration + env config, auth, Phase 1 migration with RLS, dashboard shell for the five MVP screens, AI provider abstraction, typed errors, Vitest. No Gmail, calendar, or agent workflows.

### What was built

1. **Config & environment** — `src/lib/config/env.ts` exposes `isSupabaseConfigured`, `getSupabasePublicConfig`, `describeSupabaseSetup`, `getAppUrl`. Empty env strings count as unset so local placeholder files don't fail at runtime. `.env.example` rewritten to document Supabase, AI provider, app URL, and log level; no real values.
2. **Typed errors & logging** — `src/lib/errors/app-error.ts` (codes: `configuration_error`, `unauthorized`, `forbidden`, `not_found`, `validation_error`, `conflict`, `rate_limited`, `provider_error`, `database_error`, `internal_error`), `src/lib/errors/envelope.ts` for API/action results, `src/lib/logging/logger.ts` with a key-based redaction list. `database_error` and `internal_error` return a generic client message; details stay server-side.
3. **AI provider abstraction** — `src/lib/ai/`: `types.ts` (ChatProvider interface), `config.ts` (env → provider settings, defaults to Ollama), `providers/{openai-compatible,anthropic,gemini,http}.ts`, `structured.ts` (JSON extraction, Zod validation, one corrective retry, transient-failure retry), `health.ts` (provider reachability), `prompts/` with a versioned registry (`provider-check@1`) and `untrusted.ts`, which wraps imported content in sanitised `<<<UNTRUSTED_DATA …>>>` delimiters. Uses plain `fetch` + Zod — no AI SDK dependency.
4. **Supabase clients** — `src/lib/database/client.ts` (browser), `server.ts` (server components/actions, cookie-bound), `proxy.ts` (session refresh), `repositories/dashboard.ts` (workspace-scoped counts). `src/types/database.ts` is a hand-written subset of the generated types until `supabase gen types` is run against the live DB.
5. **Database** — `supabase/migrations/0001_phase1_foundation.sql`: all 15 v0.1 tables, indexes (including HNSW on `embeddings`), RLS policies for every table, `current_workspace_id()` and `handle_new_user()` security-definer helpers, updated-at trigger. `supabase/seed.sql` (synthetic) and `supabase/config.toml` added. Implementation decisions are recorded in `docs/DATABASE.md` §7.
6. **Auth** — `src/lib/auth/`: `session.ts` (`getSessionUser` via `auth.getUser()`, server-only `cache`, `requireUser`, `requireWorkspace`), `actions.ts` (login/signup/logout server actions with Zod validation and safe redirects), `redirects.ts` (`next` parameter sanitising), `form-state.ts`. `src/proxy.ts` refreshes the session and redirects unauthenticated page requests to `/login`; `/login`, `/signup`, `/auth/callback` are public. `src/app/auth/callback/route.ts` handles the email-confirmation code exchange.
7. **UI shell** — `(app)` layout with sidebar/mobile header, five MVP routes (`/dashboard`, `/studio`, `/contacts`, `/conversations`, `/tasks`) plus `/settings`; login/signup pages with client forms and pending/error states; root page redirects to the dashboard or login. Studio, Contacts, Conversations, and Tasks are honest placeholders naming the phase that will build them — no fake data. Dashboard reads real workspace counts; Settings shows account + workspace + setup state. A minimal in-repo UI kit (`components/ui/*`) replaces the shadcn CLI to keep dependencies small.
8. **Tests** — Vitest with 9 files / 64 tests covering env parsing, error envelopes, log redaction, auth schemas, redirect sanitising, tenant guards, AI config resolution, prompt/registry behaviour, and structured-output retries. `npm run typecheck`, `npm run test`, `npm run test:watch` added.

### Checks run

- `npm run lint` — passes.
- `npx tsc --noEmit` — passes.
- `npm test` — 9 files, 64 tests passing.
- `npm run build` — passes. `/dashboard` and `/settings` are partial-prerender (static shell + request-time data).

### Problems hit and how they were resolved

- **Build failed while prerendering `/dashboard`**: `getSessionUser` reads request cookies, so it threw `AppError: Supabase is not configured` during static generation. Resolved by calling `connection()` from `next/server` at the start of `getSessionUser`, which opts the consuming pages into request-time rendering. The app still builds without Supabase env vars and shows the setup notice instead of crashing.
- **`export const dynamic` is rejected** when `cacheComponents` is enabled in Next 16. Removed it from the health route rather than disabling cache components.
- **Next 16 conventions**: `src/proxy.ts` (not `middleware.ts`) is the auth boundary; `cacheComponents` stays enabled.

### Decisions made

- Pin Node types to `@types/node@^24` (Vitest 5 peer requirement).
- No service-role key in Phase 1; all data access runs as the signed-in user under RLS.
- `contacts.company` is normalised to `company_id` (`docs/DATABASE.md` §7).
- `audit_logs` is append-only from the client: insert + select policies, `update`/`delete` revoked.

### Not verified

- The migration, seed, and `supabase/config.toml` have **not** been applied to a live database — Docker and the Supabase CLI were unavailable here. RLS behaviour is reviewed by inspection only.
- `/api/health` has not been exercised against a real AI provider; only its config parsing and error paths are unit-tested.
- Email confirmation and the `/auth/callback` exchange were not tested end-to-end.

### Next steps

1. Owner: create/start Supabase (local or cloud), run `supabase db reset` (or apply `0001`), set `.env.local`, then sign up and confirm the dashboard loads with workspace data.
2. Verify RLS with a second account/workspace (expect zero cross-tenant rows; direct-by-id access should 404).
3. Hit `/api/health` with a configured provider to confirm a real round-trip.
4. On approval, run prompt **P3** (Phase 2 — Communication Studio).

---

## Session 1 — Project bootstrap & architecture planning

**Scope:** Bootstrap the repository and complete Prompt P1 (architecture & planning). No application feature code.

### What we worked on

1. **Environment verified** — Node 22, npm 10, git available.
2. **Project scaffolded** with `create-next-app` (Next 16, TypeScript, Tailwind v4, ESLint, App Router, `src/` dir, `@/*` alias). Git repo initialized by the scaffold.
3. **`AGENTS.md` written** — the master engineering instruction: locked architecture decisions (local-first, provider-agnostic AI, manual import first, workspace-aware multi-user-ready, internal calendar/tasks first, human-in-the-loop, MVP = 5 screens), stack, engineering principles, agent rules, memory rules, workflow, and phase order. The Next.js agent-rules block was preserved at the top.
4. **Prompt P1 deliverables created** (planning only, no feature code):
   - `docs/PRD.md` — problem, positioning ("AI Chief of Staff"), locked decisions, MVP v0.1 five-screen scope, 10 acceptance criteria, functional + non-functional requirements.
   - `docs/ARCHITECTURE.md` — system diagram, 7 key decisions (D1–D7), provider abstraction interface, orchestrator flow, folder structure, error handling, testing strategy, milestones.
   - `docs/DATABASE.md` — workspace-scoped schema for v0.1 (15 tables), deferred tables list, relationships, memory-integrity rules, indexes/pgvector, migration policy.
   - `docs/AGENT_DESIGN.md` — orchestrator model, 11 tool contracts with permission levels, memory write/read strategy, untrusted-input & prompt-injection policy, structured outputs.
   - `docs/SECURITY.md` — threat model, v0.1 security checklist, tenant isolation, injection defense, secrets policy, data lifecycle.
   - `docs/EVALUATION.md` — 8 evaluation criteria, dataset plan (incl. adversarial fixtures), scoring, v0.1 targets.
5. **Process artifacts created:**
   - `docs/OPENCODE_PROMPTS.md` — the prompt checklist/queue (P0–P8) with status, standing rules, and ready-to-use templates for P2 and P3.
   - `.env.example` — every planned variable documented, no real values.
   - `README.md` — project overview and quickstart.

### Checks run

- `npm run lint` — passes.
- `npx tsc --noEmit` — passes.
- `npm run build` — passes (scaffold baseline).

### Decisions made

- Kept the scaffold-generated Next.js agent-rules block in `AGENTS.md` (it is maintained by tooling).
- Deferred all feature implementation until the owner reviews the planning docs (per the master instruction: present the plan before Phase 1).

### Next steps

1. Owner reviews `docs/PRD.md` + `docs/ARCHITECTURE.md` + `docs/DATABASE.md`.
2. On approval, run prompt **P2** (foundation) from `docs/OPENCODE_PROMPTS.md`.
3. Before P2: create the Supabase project (dev) and fill `.env` from `.env.example`.

### Open questions for the owner

- Supabase project created yet, or should P2 start with local Supabase CLI?
- Preferred first AI provider for the abstraction (any OpenAI-compatible key, Gemini, or Ollama)?
