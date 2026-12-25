# ConvoPilot Roadmap

This is the public roadmap. Detailed engineering milestones and decisions live in
[CLAUDE.md](CLAUDE.md) and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md); the Agent Desk and MCP
plan lives in [docs/AGENT_DESK.md](docs/AGENT_DESK.md); the competitive reasoning is in
[docs/POSITIONING.md](docs/POSITIONING.md).

## Where we are (December 2026)

- **v0.1 product** — feature-complete and verified locally with a deterministic mock model:
  Communication Studio (paste, `.txt`/`.md`/`.eml`, WhatsApp export), cited analysis, reply drafts
  in the user's style, contacts, conversations + "ask history" with citations, commitments/tasks
  with approval, dashboard, settings, invite-only magic-link auth, operator console, waitlist
  landing page, 30-day retention/restore/erasure, data export, account deletion.
- **Agent Desk v0** — `/app/agent-desk` shows pending approvals (tasks and promises) and a
  content-free feed of AI runs with model, duration, tokens, cost and daily cap.
- **Open-source readiness** — Apache 2.0 license, README, contributing guide, code of conduct,
  security policy, issue/PR templates, self-hosting guide, positioning research.
- **Hosted and BYOK** — deployed at [convopilot-three.vercel.app](https://convopilot-three.vercel.app)
  (invite-only; each person saves their own encrypted Anthropic key in Settings).
- **Benchmark** — `/app/benchmark` compares ConvoPilot with eight alternatives from dated public
  sources, including where competitors are ahead.
- **CI** — runs pgTAP, Auth/RLS integration and Playwright e2e suites with minimum test-count gates
  (the `agent_runs` and BYOK suites are included).

### Gates before a public launch

These are open and honestly tracked in [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md) §6:

1. Run the model evaluation (`npm run eval`) against a real Anthropic key and publish results.
2. Apply the hosted database upgrade (`docs/operations/supabase-upgrade-20261224.sql`) and complete
   a manual walkthrough of BYOK and Agent Desk on the live site.
3. Privacy notice / legal review.
4. Add Agent Desk browser coverage (approve/reject from the desk) and a BYOK e2e test (save/remove
   key in Settings).
5. Optional but valuable: screenshots/GIFs for the README and a public demo.

## Next (v0.1.x → v0.2)

- **Agent Desk follow-through**
  - E2E test: approve a proposed task and confirm/reject a promise from `/app/agent-desk`.
  - Recent decisions on the desk (from the append-only audit log).
  - Per-run "what it read/wrote" summary (conversation link, proposal counts) without storing
    content.
- **Provider freedom** (the most-requested gap for self-hosters)
  - `openai-compatible` adapter (OpenAI, OpenRouter, LM Studio, Groq, local vLLM).
  - `ollama` adapter for fully local models.
  - `gemini` adapter.
  - Per-provider cost table for the daily cap; cheaper default model for self-hosters.
  - Provider selection in Settings with clear "where your data goes" copy.
- **Self-hosting polish**
  - One-command local start (`docker compose` for app + Supabase or Postgres).
  - First-run operator bootstrap helper and optional open-signup mode for private instances.
  - Demo seed script.
- **Import and trust polish**
  - More import formats and parser edge cases.
  - Per-IP / bot protection for the public waitlist before a big launch.
  - Search terms kept out of URLs.

## Planned (v0.3 → v0.5)

- **MCP server + scoped personal API tokens** (see [docs/AGENT_DESK.md](docs/AGENT_DESK.md) §3):
  read tools and propose-only tools for Claude, ChatGPT, Cursor, OpenCode and custom agents, with
  every proposal landing in the Agent Desk approval queue.
- **Scheduled agents with visible runs**: daily briefing, follow-up nudges, unanswered-thread watch
  — each run appears in Agent Desk and respects the same approval queue and cost cap.
- **Memory proposals** (`proposeMemories` workflow + review UI).
- **Read-only connectors**: Gmail and Google Calendar/ICS import, with deduplication and citation
  links. Sending stays out until an explicit Execute-tier milestone is approved.
- **Better review actions**: edit a proposal before deciding; user-authored commitments.

## Later / exploratory

- WhatsApp assistant on its own number (design in [docs/WHATSAPP.md](docs/WHATSAPP.md); needs a
  Meta Business account).
- Hosted offering with paid tiers (the original go-live plan); nothing in the Apache 2.0 license
  blocks other hosts.
- Team/shared workspaces (explicitly out of scope for v0.1 — every workspace is private).
- Embeddings/pgvector retrieval once keyword search limits are felt.

## Not planned

- Autonomous sending of email or messages without explicit per-action approval.
- An unrestricted autonomous agent loop; ConvoPilot stays a deterministic, bounded orchestrator.
- Storing prompts, model output or message content in activity logs.

## How to help

Pick a roadmap item, open an issue to agree on the approach, and read
[CONTRIBUTING.md](CONTRIBUTING.md). Provider adapters, MCP tools, docs, tests and UI polish are all
valuable contributions.
