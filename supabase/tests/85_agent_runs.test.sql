-- Agent Desk v0: agent_runs RPC validation, write restrictions and workspace isolation.
-- Synthetic data only.
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

create function pg_temp.as_user(p_id uuid) returns void
language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated')::text, true);
$$;
grant execute on function pg_temp.as_user(uuid) to authenticated;

insert into app_private.invitations (email_normalized, token_hash, created_by, expires_at)
values ('a@example.com', extensions.digest('a-token', 'sha256'), gen_random_uuid(), now() + interval '1 day'),
       ('b@example.com', extensions.digest('b-token', 'sha256'), gen_random_uuid(), now() + interval '1 day');
insert into auth.users (id, email, aud, role, instance_id, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-00000000000a', 'a@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000', '{"invitation_token": "a-token"}'),
  ('bbbbbbbb-0000-0000-0000-00000000000b', 'b@example.com', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000', '{"invitation_token": "b-token"}');
create temp table ws on commit drop as
  select m.user_id, m.workspace_id from public.workspace_members m
   where m.user_id in ('aaaaaaaa-0000-0000-0000-00000000000a', 'bbbbbbbb-0000-0000-0000-00000000000b');
grant select on ws to authenticated;
create temp table ids (k text primary key, v uuid) on commit drop;
grant select, insert on ids to authenticated;
create function pg_temp.wsa() returns uuid language sql as $$ select workspace_id from ws where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a' $$;
create function pg_temp.wsb() returns uuid language sql as $$ select workspace_id from ws where user_id = 'bbbbbbbb-0000-0000-0000-00000000000b' $$;
create function pg_temp.id(p text) returns uuid language sql as $$ select v from ids where k = p $$;
grant execute on function pg_temp.wsa() to authenticated;
grant execute on function pg_temp.wsb() to authenticated;
grant execute on function pg_temp.id(text) to authenticated;

set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a');
insert into ids select 'conv', (public.import_conversation(pg_temp.wsa(), 'Deck', 'paste', null,
  '[{"sender_name":"Priya","sender_email":"priya@example.com","body":"Could you send the revised deck by Friday?","direction":"inbound"}]'::jsonb) ->> 'conversation_id')::uuid;
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-00000000000b');
insert into ids select 'conv_b', (public.import_conversation(pg_temp.wsb(), 'Other', 'paste', null,
  '[{"sender_name":"Sam","sender_email":"sam@example.com","body":"Can we move the call?","direction":"inbound"}]'::jsonb) ->> 'conversation_id')::uuid;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a');

-- ---------------------------------------------------------------- recording runs
select is(public.record_agent_run(pg_temp.wsa(), 'analyzeThread', 'succeeded', null, 'claude-opus-5-5', 1200, 100, 50, 42, pg_temp.id('conv')) ->> 'status',
  'ok', 'a member can record a finished run linked to a conversation');
select ok((select agent = 'convopilot' and workflow = 'analyzeThread' and status = 'succeeded' and error_code is null
             and model = 'claude-opus-5-5' and duration_ms = 1200 and input_tokens = 100 and output_tokens = 50
             and cost_micro_usd = 42 and conversation_id = pg_temp.id('conv')
             from public.agent_runs where conversation_id = pg_temp.id('conv')),
  'the run stores the default agent, workflow, model, tokens, cost and conversation');
select is(public.record_agent_run(pg_temp.wsa(), 'askHistory', 'failed', 'timeout', 'claude-opus-5-5', 30000, 0, 200, 7) ->> 'status',
  'ok', 'a failed run is recorded without a conversation');
select ok((select count(*) = 1 from public.agent_runs where status = 'failed' and error_code = 'timeout'
             and model = 'claude-opus-5-5' and conversation_id is null and cost_micro_usd = 7),
  'the failed run keeps its error code, tokens and cost');
select is(public.record_agent_run(pg_temp.wsa(), 'draftReply', 'succeeded', null, 'mock-model', 10, 1, 1, 1, null, 'claude-desktop') ->> 'status',
  'ok', 'another agent can record a run under its own label');
select ok((select agent = 'claude-desktop' from public.agent_runs where model = 'mock-model'),
  'the agent label is stored');

-- ---------------------------------------------------------------- invalid input changes nothing
select is(public.record_agent_run(pg_temp.wsa(), 'unknownWorkflow', 'succeeded', null, 'm', 1, 0, 0, 0) ->> 'status', 'invalid',
  'an unknown workflow is refused');
select is(public.record_agent_run(pg_temp.wsa(), 'draftReply', 'failed', null, 'm', 1, 0, 0, 0) ->> 'status', 'invalid',
  'a failed run without an error code is refused');
select is(public.record_agent_run(pg_temp.wsa(), 'draftReply', 'succeeded', 'timeout', 'm', 1, 0, 0, 0) ->> 'status', 'invalid',
  'a succeeded run with an error code is refused');
select is(public.record_agent_run(pg_temp.wsa(), 'draftReply', 'succeeded', null, 'm', 1, 0, 0, -1) ->> 'status', 'invalid',
  'a negative cost is refused');
select is(public.record_agent_run(pg_temp.wsa(), 'draftReply', 'running', null, 'm', 1, 0, 0, 0) ->> 'status', 'invalid',
  'an unknown status is refused');
select is(public.record_agent_run(pg_temp.wsa(), 'draftReply', 'succeeded', null, 'm', 1, 0, 0, 0, null, 'Bad Agent!') ->> 'status', 'invalid',
  'an invalid agent label is refused');
select is(public.record_agent_run(pg_temp.wsa(), 'draftReply', 'succeeded', null, 'm', 1, 0, 0, 0, pg_temp.id('conv_b')) ->> 'status', 'invalid',
  'a conversation from another workspace is refused');
select is(public.record_agent_run(pg_temp.wsa(), 'draftReply', 'succeeded', null, 'm', 1, 0, 0, 0, gen_random_uuid()) ->> 'status', 'invalid',
  'an unknown conversation is refused');
select is(public.record_agent_run(pg_temp.wsb(), 'draftReply', 'succeeded', null, 'm', 1, 0, 0, 0) ->> 'status', 'not_found',
  'another user cannot record into this workspace');

-- ---------------------------------------------------------------- direct writes are revoked
select throws_ok($$ insert into public.agent_runs (workspace_id, workflow, status, duration_ms)
  values (pg_temp.wsa(), 'draftReply', 'succeeded', 1) $$, '42501', null, 'agent_runs cannot be inserted directly');
select throws_ok($$ update public.agent_runs set status = 'failed' $$, '42501', null, 'agent_runs cannot be updated directly');
select throws_ok($$ delete from public.agent_runs $$, '42501', null, 'agent_runs cannot be deleted directly');

-- ---------------------------------------------------------------- isolation and deletion
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-00000000000b');
select is((select count(*)::int from public.agent_runs), 0, 'another user sees no agent runs');
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a');
select is((select count(*)::int from public.agent_runs), 3, 'the member sees all three of their runs');
select public.soft_delete_conversation(pg_temp.id('conv'));
select is(public.record_agent_run(pg_temp.wsa(), 'draftReply', 'succeeded', null, 'm', 1, 0, 0, 0, pg_temp.id('conv')) ->> 'status', 'invalid',
  'a soft-deleted conversation cannot receive new runs');
select is((select count(*)::int from public.agent_runs), 3, 'refused calls added no rows');

select * from finish();
rollback;
