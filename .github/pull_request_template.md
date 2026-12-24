## What changed

<!-- A short description of the change and the problem it solves. Link related issues. -->

## Why

<!-- Context, trade-offs, and anything the reviewer should know. -->

## How it was verified

<!-- List the checks you actually ran, and anything you could not run (e.g. no local Supabase). -->

- [ ] `npm run lint`
- [ ] `npm run typecheck`
- [ ] `npm test`
- [ ] `node scripts/ci/app-guards.mjs` and `bash scripts/ci/ai-guards.sh`
- [ ] `npm run build`
- [ ] `npm run db:test` (if migrations or SQL functions changed)
- [ ] `npm run test:integration` / `npm run test:e2e` (if relevant)

## Checklist

- [ ] Tests cover the change (or a note explains why not).
- [ ] Docs updated if behaviour, schema, env vars or workflows changed.
- [ ] No real emails, conversations, keys, tokens or personal data are included.
- [ ] Database changes are in a new migration; `00_catalog.test.sql` allow-lists and
      `docs/operations/supabase-setup.sql` are updated.
- [ ] The change keeps the human-in-the-loop rules: AI proposes, users approve, nothing is sent.
