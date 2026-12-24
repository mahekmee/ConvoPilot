-- Agent Desk v0 (docs/AGENT_DESK.md): one row per AI run so the user can see what each agent
-- did, when, and what it cost. The API can only SELECT this table (workspace-scoped by RLS);
-- rows are written only through the audited-by-design definer function record_agent_run().
-- The row holds no message content, prompts, drafts or model output: codes, counts and costs only.
-- A run is deleted with its workspace; a run linked to a conversation is deleted when that
-- conversation is permanently erased (retention job), so erasure stays complete.

create table public.agent_runs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  agent text not null default 'convopilot' check (agent ~ '^[a-z0-9][a-z0-9._-]{0,39}$'),
  workflow text not null check (workflow in ('analyzeThread', 'draftReply', 'extractCommitments', 'proposeMemories', 'askHistory')),
  status text not null check (status in ('succeeded', 'failed')),
  error_code text check (error_code is null or error_code ~ '^[a-z_]{1,40}$'),
  model text check (model is null or char_length(model) between 1 and 100),
  duration_ms int not null check (duration_ms between 0 and 3600000),
  input_tokens int not null default 0 check (input_tokens between 0 and 100000000),
  output_tokens int not null default 0 check (output_tokens between 0 and 100000000),
  cost_micro_usd bigint not null default 0 check (cost_micro_usd between 0 and 100000000),
  conversation_id uuid,
  created_at timestamptz not null default now(),
  unique (workspace_id, id),
  foreign key (workspace_id, conversation_id) references public.conversations (workspace_id, id) on delete cascade,
  check ((status = 'failed') = (error_code is not null))
);
create index agent_runs_workspace_created on public.agent_runs (workspace_id, created_at desc);

alter table public.agent_runs enable row level security;
revoke all on public.agent_runs from public, anon, authenticated;
grant select on public.agent_runs to authenticated;

create policy agent_runs_select on public.agent_runs for select to authenticated
  using ((select app_private.is_workspace_member(workspace_id)));

-- Records one finished run (success or failure). status: ok (+ id) | not_found | invalid.
-- p_conversation_id must name a visible conversation of the same workspace (or be null).
create function public.record_agent_run(
  p_workspace_id uuid,
  p_workflow text,
  p_status text,
  p_error_code text,
  p_model text,
  p_duration_ms int,
  p_input_tokens int,
  p_output_tokens int,
  p_cost_micro_usd bigint,
  p_conversation_id uuid default null,
  p_agent text default 'convopilot'
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_agent text := coalesce(nullif(pg_catalog.btrim(p_agent), ''), 'convopilot');
  v_model text := nullif(pg_catalog.btrim(p_model), '');
  v_id uuid;
begin
  if p_workspace_id is null or not app_private.is_workspace_member(p_workspace_id) then
    return jsonb_build_object('status', 'not_found');
  end if;
  if p_workflow is null or p_workflow not in ('analyzeThread', 'draftReply', 'extractCommitments', 'proposeMemories', 'askHistory')
     or p_status is null or p_status not in ('succeeded', 'failed')
     or (p_status = 'failed' and (p_error_code is null or p_error_code !~ '^[a-z_]{1,40}$'))
     or (p_status = 'succeeded' and p_error_code is not null)
     or v_agent !~ '^[a-z0-9][a-z0-9._-]{0,39}$'
     or (v_model is not null and char_length(v_model) not between 1 and 100)
     or p_duration_ms is null or p_duration_ms not between 0 and 3600000
     or p_input_tokens is null or p_input_tokens not between 0 and 100000000
     or p_output_tokens is null or p_output_tokens not between 0 and 100000000
     or p_cost_micro_usd is null or p_cost_micro_usd not between 0 and 100000000 then
    return jsonb_build_object('status', 'invalid');
  end if;
  if p_conversation_id is not null and not exists (
       select 1 from public.conversations c
        where c.id = p_conversation_id and c.workspace_id = p_workspace_id and c.deleted_at is null) then
    return jsonb_build_object('status', 'invalid');
  end if;

  insert into public.agent_runs (workspace_id, agent, workflow, status, error_code, model, duration_ms,
                                 input_tokens, output_tokens, cost_micro_usd, conversation_id)
  values (p_workspace_id, v_agent, p_workflow, p_status, p_error_code, v_model, p_duration_ms,
          p_input_tokens, p_output_tokens, p_cost_micro_usd, p_conversation_id)
  returning id into v_id;
  return jsonb_build_object('status', 'ok', 'id', v_id);
end;
$$;
revoke execute on function public.record_agent_run(uuid, text, text, text, text, int, int, int, bigint, uuid, text) from public, anon, authenticated;
grant execute on function public.record_agent_run(uuid, text, text, text, text, int, int, int, bigint, uuid, text) to authenticated;
