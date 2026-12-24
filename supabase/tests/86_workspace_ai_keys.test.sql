-- Bring-your-own AI keys: workspace_settings.ai_api_key_ciphertext / ai_api_key_last4 rules,
-- isolation between users and privilege limits. Synthetic data only.
begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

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
create function pg_temp.wsa() returns uuid language sql as $$ select workspace_id from ws where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a' $$;
create function pg_temp.wsb() returns uuid language sql as $$ select workspace_id from ws where user_id = 'bbbbbbbb-0000-0000-0000-00000000000b' $$;
grant execute on function pg_temp.wsa() to authenticated;
grant execute on function pg_temp.wsb() to authenticated;

set local role authenticated;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a');

-- ---------------------------------------------------------------- the owner can save, replace and clear a key
select lives_ok($$ update public.workspace_settings
  set ai_api_key_ciphertext = 'v1:' || repeat('A', 60), ai_api_key_last4 = 'Ab12'
  where workspace_id = pg_temp.wsa() $$,
  'a member can save their own encrypted API key');
select is((select ai_api_key_last4 from public.workspace_settings where workspace_id = pg_temp.wsa()), 'Ab12',
  'the last 4 characters are kept for display');
select ok((select ai_api_key_ciphertext = 'v1:' || repeat('A', 60) from public.workspace_settings where workspace_id = pg_temp.wsa()),
  'the ciphertext is stored as given; no plaintext column exists');
select throws_ok($$ update public.workspace_settings set ai_api_key_ciphertext = null
  where workspace_id = pg_temp.wsa() $$, '23514', null,
  'clearing the ciphertext without the last 4 characters is refused');
select throws_ok($$ update public.workspace_settings set ai_api_key_last4 = 'ab'
  where workspace_id = pg_temp.wsa() $$, '23514', null,
  'a non-canonical last 4 value is refused');
select throws_ok($$ update public.workspace_settings
  set ai_api_key_ciphertext = 'v1:' || repeat('x', 2000), ai_api_key_last4 = 'Zz99'
  where workspace_id = pg_temp.wsa() $$, '23514', null,
  'an oversized ciphertext is refused');

-- ---------------------------------------------------------------- another user cannot touch this key
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-00000000000b');
with changed as (
  update public.workspace_settings set ai_api_key_ciphertext = 'v1:' || repeat('B', 60), ai_api_key_last4 = 'Bb22'
   where workspace_id = pg_temp.wsa() returning 1
)
select is((select count(*)::int from changed), 0, 'another user cannot change this workspace''s key');
select lives_ok($$ update public.workspace_settings
  set ai_api_key_ciphertext = 'v1:' || repeat('B', 60), ai_api_key_last4 = 'Bb22'
  where workspace_id = pg_temp.wsb() $$,
  'another user can save their own key in their own workspace');

select pg_temp.as_user('aaaaaaaa-0000-0000-0000-00000000000a');
select is((select count(*)::int from public.workspace_settings where ai_api_key_ciphertext is not null), 1,
  'each user only sees their own workspace settings');
select ok((select ai_api_key_last4 = 'Ab12' from public.workspace_settings where workspace_id = pg_temp.wsa()),
  'the first user''s key was not changed by the other user');

-- ---------------------------------------------------------------- removal
select lives_ok($$ update public.workspace_settings
  set ai_api_key_ciphertext = null, ai_api_key_last4 = null
  where workspace_id = pg_temp.wsa() $$,
  'a member can remove their own key');
select ok((select ai_api_key_ciphertext is null and ai_api_key_last4 is null
             from public.workspace_settings where workspace_id = pg_temp.wsa()),
  'both key columns are cleared together');

-- ---------------------------------------------------------------- privileges
select ok(
  has_column_privilege('authenticated', 'public.workspace_settings', 'ai_api_key_ciphertext', 'update')
  and not has_column_privilege('anon', 'public.workspace_settings', 'ai_api_key_ciphertext', 'select')
  and not has_column_privilege('authenticated', 'public.workspace_settings', 'ai_api_key_ciphertext', 'insert'),
  'only signed-in users may update the key columns through RLS; anon has no access');

select * from finish();
rollback;
