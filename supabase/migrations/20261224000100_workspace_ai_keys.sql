-- Bring-your-own Anthropic API key per workspace (Settings -> Your AI API key).
-- The key is encrypted in the app before it reaches Postgres (AES-256-GCM, src/lib/ai/key-vault.ts);
-- the database stores only the ciphertext and the last 4 characters for display. Each user has a
-- private workspace, so only that workspace's owner can set or read these columns (RLS on
-- workspace_settings); no API role can read another workspace's row. No new function or table is
-- added: the columns are ordinary workspace settings and are deleted with the workspace.

alter table public.workspace_settings
  add column ai_api_key_ciphertext text
    check (ai_api_key_ciphertext is null or char_length(ai_api_key_ciphertext) between 40 and 2000),
  add column ai_api_key_last4 text
    check (ai_api_key_last4 is null or ai_api_key_last4 ~ '^[A-Za-z0-9_-]{4}$'),
  add constraint workspace_settings_ai_key_pair
    check ((ai_api_key_ciphertext is null) = (ai_api_key_last4 is null));

-- Table-level SELECT is already granted to authenticated (members read their own row). Only the
-- owner may update, and only these two columns are writable; writes go through the app's
-- validated, encrypting server action.
grant update (ai_api_key_ciphertext, ai_api_key_last4) on public.workspace_settings to authenticated;
