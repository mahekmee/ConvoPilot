# Security Policy

## Reporting a vulnerability

Please **do not** open a public issue for a suspected security vulnerability.

Report it privately through GitHub's
[private vulnerability reporting](https://github.com/mahekmee/ConvoPilot/security/advisories/new)
(Security tab → "Report a vulnerability"). If that is unavailable, contact the maintainer
[@mahekmee](https://github.com/mahekmee) directly on GitHub.

Please include:

- a description of the issue and the affected component or file;
- steps to reproduce, or a proof of concept;
- the impact you believe it has (for example: cross-workspace read, privilege escalation,
  prompt-injection path, secret exposure);
- any suggested fix, if you have one.

Do not include real user data, real conversations, keys, tokens or other secrets in your report.
Redact them.

## What to expect

This is a volunteer-maintained project. We aim to acknowledge reports within a few days, keep you
updated as we investigate, and credit reporters in the fix notes unless you prefer otherwise. We
will agree on a disclosure timeline with you and ask that you give us a reasonable chance to ship
a fix before publishing details.

## Scope

- **In scope:** the code in this repository (the Next.js application, database migrations, SQL
  functions, RLS policies, Row Level Security, CI and client/server code). This includes
  cross-workspace data access, bypassing approval decisions, injecting instructions through
  imported content, bypassing AI spending limits, leaking secrets or private content through logs
  or errors, authenticated privilege escalation into `app_private`, and the invite-only sign-up
  gate.
- **Third-party services** (Supabase, Vercel, Anthropic, GitHub, email providers) are out of scope
  here; report those to the respective vendor.
- **Self-hosted and individually deployed instances** are operated by their own owners. Only test
  against an instance you own, or a hosted demo when its operator has published a testing policy.
  Never test against another person's deployment.

## Out of scope / known design choices

- The app has **no send capability** and no service-role key in the application runtime by design.
- Model output is untrusted by design and validated before storage; prompt-injection attempts that
  produce no stored or externally visible effect are not vulnerabilities. They are still welcome as
  test cases (see `tests/unit/ai/injection.test.ts` and `docs/EVALUATION.md`).
- Supabase's public Auth API can reveal whether an email has an account; this is an accepted,
  documented residual risk (`CLAUDE.md` §10).
- Reports that require a compromised browser, a compromised Supabase/Vercel account, or access to a
  user's own session token are usually out of scope.

## More information

The full threat model, layered security architecture and requirements checklist are in
[docs/SECURITY.md](docs/SECURITY.md). The engineering rules live in [AGENTS.md](AGENTS.md).
