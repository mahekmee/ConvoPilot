# Self-hosting ConvoPilot

ConvoPilot is a Next.js app backed by Supabase (Postgres + Auth). You can run it on Supabase Cloud
+ Vercel (recommended for a real instance), or entirely locally with Docker for development and
evaluation.

> **Before real users:** this project is pre-1.0 and has not yet passed a real-model evaluation or a
> hosted walkthrough (see [ACCEPTANCE.md](ACCEPTANCE.md) §6 and [ROADMAP.md](../ROADMAP.md)). Use a
> separate Supabase project for testing and never put real conversations into a shared demo.

## Option A — Supabase Cloud + Vercel (recommended)

This is the path the maintainers use. Two detailed documents walk through the dashboard clicks:

- [docs/operations/GO_LIVE.md](operations/GO_LIVE.md) — project, Vercel, domain, email.
- [docs/operations/SUPABASE_SETUP.md](operations/SUPABASE_SETUP.md) — database script, Auth hook,
  email templates, token lifetimes.

Summary:

1. **Create a Supabase project** (use a paid plan before inviting real users, so backups and
   inactivity pausing are covered).
2. **Create the schema.** In the Supabase dashboard SQL Editor, run the generated
   [`docs/operations/supabase-setup.sql`](operations/supabase-setup.sql) on a new, empty project
   (it applies every migration in one transaction and refuses a non-empty `public` schema). Then
   run [`docs/operations/supabase-check.sql`](operations/supabase-check.sql): all checks should
   read `PASS`.
3. **Configure Auth** as described in `SUPABASE_SETUP.md` Part 3:
   - Email provider on, confirm email on, anonymous sign-ins off, phone off.
   - **Before User Created** Postgres hook: schema `app_private`, function
     `before_user_created_hook` — this is the invite-only gate.
   - Copy the ConvoPilot email templates from `supabase/templates/` (`confirmation.html`,
     `magic_link.html`, `recovery.html`) into the Auth email templates. They keep the sign-in token
     in the URL fragment so link scanners cannot consume it.
   - Access token expiry 900 seconds; refresh token rotation on.
   - Data API: expose only the `public` schema (remove `graphql_public`).
4. **Deploy on Vercel** (or any Node 22 host) importing the repository. Set these environment
   variables for **Production only**:

   | Variable | Required | Notes |
   | --- | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL (public by design). |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Publishable/anon key (public by design; RLS enforces access). Never the secret/service-role key. |
   | `NEXT_PUBLIC_APP_URL` | yes in production | The public `https://` URL of the site; used for invitation and sign-in links. |
   | `ANTHROPIC_API_KEY` | for AI features | Server-only secret. Leave unset and the UI says "AI isn't connected yet". |
   | `AI_MODEL` | no | Defaults to `claude-opus-5-5`. |
   | `AI_DAILY_COST_CAP_USD` | no | Per-workspace daily cap, default `1`. |
   | `LOG_LEVEL` | no | `info` by default. |

   Pick the Vercel function region closest to your Supabase project. AI actions may use up to a
   300-second function duration (`maxDuration`); check your plan allows it. Keep deployment
   protection on for preview deployments so they cannot reach production data.
5. **Set Auth URLs:** set the Supabase **Site URL** and **Redirect URLs** to your deployed address
   (and custom domain if you add one).
6. **Become the first operator** (next section), then invite users from `/app/operator`.
7. **Email delivery:** Supabase's built-in email sender is rate-limited and meant for testing. For
   real invitations and sign-in links, configure custom SMTP (for example Resend) with your own
   domain — see `GO_LIVE.md`.

### Become the first operator

Sign-up is invite-only: every account needs an invitation issued by a platform operator. On a fresh
project there are no operators yet, so the first one is bootstrapped with SQL:

1. Edit [`docs/operations/bootstrap-operator.sql`](operations/bootstrap-operator.sql): replace the
   example email and `SITE_URL`, run step 1 in the SQL Editor, and open the invitation link it
   returns. Create your account with that email.
2. Edit and run step 2 (grants operator rights to your user), then reload the app. **Operator**
   appears in the navigation; from there you can invite people from the waitlist or create
   invitations directly.

Keep the operator list small — operator rights allow inviting users and managing the waitlist.

## Option B — Local development (Docker)

Requirements: Node.js 22+, npm, and Docker Desktop (or Docker Engine) running the Supabase CLI
stack.

```bash
npm ci
cp .env.example .env.local
npm run db:start                     # starts local Supabase (applies migrations, enables pg_cron)
npx supabase status                  # copy API URL + anon/publishable key into .env.local
npm run dev                          # http://localhost:3000
```

- To run the database test suite: `npm run db:test` (pgTAP), `npm run test:integration`,
  `npm run test:e2e`.
- To reset the local database: `npm run db:reset`.
- Invitation emails are captured by the local Supabase mail viewer (Inbucket / Mailpit, see the
  URL printed by `npx supabase status`), not sent.
- Add `ANTHROPIC_API_KEY` to `.env.local` if you want real AI calls. AI features also require the
  workspace opt-in switch in **Settings → AI processing**; by default no conversation is sent.
- `supabase start` is for local development. Do not expose the local stack to the internet, and
  do not run `next start` against it as a public instance without putting it behind TLS and access
  controls.

## AI configuration

- Only Anthropic is implemented today (`@anthropic-ai/sdk`, pinned). The internal `AiProvider`
  interface in `src/lib/ai/provider.ts` is the seam for adding other providers
  (`openai-compatible`, `ollama`, `gemini` are on the roadmap).
- Without `ANTHROPIC_API_KEY`, everything except AI calls works; AI features show "AI isn't connected
  yet".
- Hosted AI processing is **opt-in per workspace** (`Settings → AI processing`). Until the user
  enables it, `withAi` refuses to send anything to the model provider.
- Every AI run reserves its worst-case cost under a database lock against the daily cap
  (`AI_DAILY_COST_CAP_USD`, ledger `ai_usage_daily`). An administrator changing the cap affects the
  next run.
- Each finished run is recorded in `agent_runs` (workflow, status, model, duration, tokens, cost,
  optional conversation link) and shown on **Agent Desk** (`/app/agent-desk`). No message content,
  prompt or model output is stored in `agent_runs` or written to logs.

## Data, retention and deletion

- Users can export their workspace data and delete their account from Settings.
- Deleted conversations, contacts and drafts are hidden immediately, restorable for 30 days from
  **Recently deleted**, and then permanently erased by a `pg_cron` job scheduled in the database
  (`app_private.purge_expired`). Erasing a conversation also deletes its linked `agent_runs` rows.
- Workspaces and auth users cascade-delete through foreign keys.
- Backups (Supabase plan dependent) may keep deleted data until they expire; say so in your own
  privacy notice and keep backup retention short.

## Updating

- New migrations live in `supabase/migrations/`. Applied migrations are never edited.
- Applying to Supabase Cloud: use `npx supabase db push` with the CLI linked to your project, or
  paste the new migration file(s) into the SQL Editor in order.
- For a fresh install, regenerate the one-shot script after pulling new migrations:
  `node scripts/ops/build-supabase-setup.mjs` (the generated file is committed and checked by a
  unit test).
- Redeploy on Vercel after pulling the new `main`.

## Privacy and compliance

The `/privacy` page contains a plain-language draft notice. Before running a public instance you
are responsible for adapting it to your jurisdiction, the providers you use (Supabase, Vercel,
Anthropic), and your retention/backup practices, and for obtaining any required consent.
Self-hosters are the data controllers for their instances.
