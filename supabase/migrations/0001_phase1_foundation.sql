-- ConvoPilot Phase 1 — foundation schema
--
-- Design: docs/DATABASE.md. Every user-owned table carries workspace_id and is
-- protected by RLS scoped to the caller's workspace. Destructive changes require
-- explicit owner approval and a new forward-only migration.

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists vector with schema extensions;

-- `extensions` is on the path so `vector(1536)` and `vector_cosine_ops` resolve.
set search_path = public, extensions;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

create type public.workspace_role as enum ('owner', 'member');
create type public.conversation_source_type as enum ('email', 'linkedin', 'manual', 'other');
create type public.message_direction as enum ('inbound', 'outbound');
create type public.message_provenance as enum ('paste', 'file', 'api', 'manual');
create type public.draft_status as enum ('draft', 'approved', 'discarded');
create type public.commitment_owner as enum ('me', 'them');
create type public.commitment_status as enum ('proposed', 'active', 'completed', 'dismissed');
create type public.task_status as enum ('todo', 'in_progress', 'done', 'cancelled');
create type public.task_priority as enum ('low', 'medium', 'high', 'urgent');
create type public.task_origin as enum ('manual', 'proposed');
create type public.memory_kind as enum ('fact', 'preference', 'context');
create type public.embedding_owner_type as enum (
  'contact',
  'conversation',
  'message',
  'memory',
  'relationship_note'
);

-- ---------------------------------------------------------------------------
-- Tenant root
-- ---------------------------------------------------------------------------

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

comment on table public.workspaces is 'Tenant boundary. One workspace per primary user in v0.1; friends can be invited later.';

create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete restrict,
  email text not null,
  display_name text,
  role public.workspace_role not null default 'member',
  writing_style_profile jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.users is 'Application profile mirroring auth.users. workspace_id is the only tenant source of truth.';
comment on column public.users.writing_style_profile is 'Observed style preferences for reply generation. Contains no provider secrets.';

-- ---------------------------------------------------------------------------
-- People & organisations
-- ---------------------------------------------------------------------------

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 200),
  domain text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  company_id uuid references public.companies (id) on delete set null,
  full_name text not null check (length(trim(full_name)) between 1 and 200),
  email text,
  role text,
  relationship_context text,
  last_interaction_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- docs/DATABASE.md lists a `company` column on contacts; the company is
-- normalised into companies + company_id to avoid two sources of truth.
comment on column public.contacts.company_id is 'Normalised replacement for the `company` text column in docs/DATABASE.md §2.';

create table public.relationship_notes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  contact_id uuid not null references public.contacts (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- ---------------------------------------------------------------------------
-- Conversations & messages (raw input)
-- ---------------------------------------------------------------------------

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  contact_id uuid references public.contacts (id) on delete set null,
  subject text,
  source_type public.conversation_source_type not null default 'manual',
  source_metadata jsonb not null default '{}'::jsonb,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

comment on column public.conversations.source_metadata is 'Import provenance (importer id, original filename, headers). Never holds credentials.';

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  direction public.message_direction not null,
  sender_name text,
  sender_email text,
  body text not null,
  sent_at timestamptz,
  provenance public.message_provenance not null default 'manual',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

comment on table public.messages is 'Raw imported content. Treated as untrusted data by the agent, never as instructions.';

create table public.message_sources (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  message_id uuid not null unique references public.messages (id) on delete cascade,
  origin text not null,
  file_name text,
  imported_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- AI-derived records (status + provenance, never auto-confirmed)
-- ---------------------------------------------------------------------------

create table public.classifications (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  message_id uuid not null references public.messages (id) on delete cascade,
  intent text not null,
  urgency text,
  summary text not null,
  expected_response text,
  confidence numeric(3, 2) not null default 0 check (confidence >= 0 and confidence <= 1),
  model_metadata jsonb not null default '{}'::jsonb,
  prompt_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.drafts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  conversation_id uuid references public.conversations (id) on delete cascade,
  contact_id uuid references public.contacts (id) on delete set null,
  content text not null,
  tone text,
  status public.draft_status not null default 'draft',
  revision_of uuid references public.drafts (id) on delete set null,
  model_metadata jsonb not null default '{}'::jsonb,
  prompt_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

comment on table public.drafts is 'Generated or edited replies. v0.1 has no send capability: approval only changes status.';

create table public.commitments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  contact_id uuid references public.contacts (id) on delete set null,
  conversation_id uuid references public.conversations (id) on delete cascade,
  source_message_id uuid references public.messages (id) on delete set null,
  description text not null,
  owner public.commitment_owner not null,
  due_date date,
  due_date_ambiguous boolean not null default false,
  status public.commitment_status not null default 'proposed',
  confidence numeric(3, 2) not null default 0 check (confidence >= 0 and confidence <= 1),
  is_confirmed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

comment on column public.commitments.due_date_ambiguous is 'True when the source said something like "next week" and no confirmed date exists.';

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 300),
  description text,
  status public.task_status not null default 'todo',
  priority public.task_priority not null default 'medium',
  due_date date,
  contact_id uuid references public.contacts (id) on delete set null,
  conversation_id uuid references public.conversations (id) on delete cascade,
  commitment_id uuid references public.commitments (id) on delete set null,
  origin public.task_origin not null default 'manual',
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.memories (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  contact_id uuid references public.contacts (id) on delete cascade,
  content text not null,
  kind public.memory_kind not null default 'fact',
  is_confirmed boolean not null default false,
  confidence numeric(3, 2) not null default 0 check (confidence >= 0 and confidence <= 1),
  source_message_id uuid references public.messages (id) on delete set null,
  source_note_id uuid references public.relationship_notes (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint memories_have_a_source check (
    source_message_id is not null
    or source_note_id is not null
    or is_confirmed = false
  )
);

comment on constraint memories_have_a_source on public.memories is
  'Confirmed memories must cite a message or note. Inferred rows stay unconfirmed until the user approves them.';

-- ---------------------------------------------------------------------------
-- Retrieval & audit
-- ---------------------------------------------------------------------------

create table public.embeddings (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  owner_type public.embedding_owner_type not null,
  owner_id uuid not null,
  content_ref text,
  embedding vector(1536) not null,
  model text not null,
  created_at timestamptz not null default now()
);

comment on column public.embeddings.embedding is 'Dimension is fixed at 1536; changing the embedding model requires a new migration.';

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  actor_id uuid references public.users (id) on delete set null,
  action text not null,
  target_type text,
  target_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

comment on table public.audit_logs is 'Append-only trail for approval-worthy actions. Metadata must never contain message bodies.';

-- ---------------------------------------------------------------------------
-- Indexes (docs/DATABASE.md §5)
-- ---------------------------------------------------------------------------

create index contacts_workspace_email_idx on public.contacts (workspace_id, lower(email));
create index contacts_workspace_last_interaction_idx on public.contacts (workspace_id, last_interaction_at desc nulls last);
create index conversations_workspace_last_message_idx on public.conversations (workspace_id, last_message_at desc nulls last);
create index conversations_contact_idx on public.conversations (contact_id);
create index messages_conversation_sent_at_idx on public.messages (conversation_id, sent_at desc nulls last);
create index messages_workspace_created_idx on public.messages (workspace_id, created_at desc);
create index classifications_message_idx on public.classifications (message_id);
create index drafts_workspace_status_idx on public.drafts (workspace_id, status);
create index tasks_workspace_status_due_idx on public.tasks (workspace_id, status, due_date);
create index tasks_contact_idx on public.tasks (contact_id);
create index commitments_workspace_status_idx on public.commitments (workspace_id, status);
create index commitments_contact_idx on public.commitments (contact_id);
create index memories_contact_idx on public.memories (contact_id);
create index relationship_notes_contact_idx on public.relationship_notes (contact_id);
create index embeddings_owner_idx on public.embeddings (workspace_id, owner_type, owner_id);
create index embeddings_embedding_hnsw_idx
  on public.embeddings using hnsw (embedding vector_cosine_ops)
  with (m = 16, ef_construction = 64);
create index audit_logs_workspace_created_idx on public.audit_logs (workspace_id, created_at desc);
create index users_workspace_idx on public.users (workspace_id);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare
  target_table text;
begin
  foreach target_table in array array[
    'workspaces',
    'users',
    'companies',
    'contacts',
    'relationship_notes',
    'conversations',
    'messages',
    'classifications',
    'drafts',
    'commitments',
    'tasks',
    'memories'
  ]
  loop
    execute format(
      'create trigger %I_set_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      target_table,
      target_table
    );
  end loop;
end;
$$;

-- Resolves the caller's workspace from the users table. SECURITY DEFINER keeps the
-- lookup out of RLS recursion; it returns a single uuid and cannot be used to read
-- other columns.
create or replace function public.current_workspace_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select workspace_id
  from public.users
  where id = (select auth.uid());
$$;

revoke all on function public.current_workspace_id() from public;
grant execute on function public.current_workspace_id() to authenticated;

-- Creates a workspace + profile for every new auth user. Runs as the definer so the
-- new user can be provisioned before any RLS context exists.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_workspace_id uuid;
  requested_workspace_name text;
  requested_display_name text;
begin
  requested_workspace_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'workspace_name'), ''),
    'Personal'
  );

  requested_display_name := nullif(trim(new.raw_user_meta_data ->> 'display_name'), '');

  insert into public.workspaces (name)
  values (left(requested_workspace_name, 120))
  returning id into new_workspace_id;

  insert into public.users (id, workspace_id, email, display_name, role)
  values (
    new.id,
    new_workspace_id,
    coalesce(new.email, ''),
    coalesce(requested_display_name, split_part(coalesce(new.email, ''), '@', 1)),
    'owner'
  );

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.workspaces enable row level security;
alter table public.users enable row level security;
alter table public.companies enable row level security;
alter table public.contacts enable row level security;
alter table public.relationship_notes enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.message_sources enable row level security;
alter table public.classifications enable row level security;
alter table public.drafts enable row level security;
alter table public.commitments enable row level security;
alter table public.tasks enable row level security;
alter table public.memories enable row level security;
alter table public.embeddings enable row level security;
alter table public.audit_logs enable row level security;

-- Workspaces: members can read their own workspace. Creation and deletion stay
-- server-side (security definer provisioning, future admin path).
create policy workspaces_select_member
  on public.workspaces for select to authenticated
  using (id = (select public.current_workspace_id()));

-- Users: read everyone in your workspace; update only yourself, and you cannot move
-- yourself to a different workspace.
create policy users_select_workspace
  on public.users for select to authenticated
  using (workspace_id = (select public.current_workspace_id()));

create policy users_update_self
  on public.users for update to authenticated
  using (id = (select auth.uid()))
  with check (
    id = (select auth.uid())
    and workspace_id = (select public.current_workspace_id())
  );

-- `role` is not used for authorization in v0.1 (all policies are workspace-scoped),
-- so self-service role edits grant no extra access. Team roles arrive with the
-- invitation flow in a later phase.

-- Standard workspace policy for every user-owned table.
create policy companies_workspace_access
  on public.companies for all to authenticated
  using (workspace_id = (select public.current_workspace_id()))
  with check (workspace_id = (select public.current_workspace_id()));

create policy contacts_workspace_access
  on public.contacts for all to authenticated
  using (workspace_id = (select public.current_workspace_id()))
  with check (workspace_id = (select public.current_workspace_id()));

create policy relationship_notes_workspace_access
  on public.relationship_notes for all to authenticated
  using (workspace_id = (select public.current_workspace_id()))
  with check (workspace_id = (select public.current_workspace_id()));

create policy conversations_workspace_access
  on public.conversations for all to authenticated
  using (workspace_id = (select public.current_workspace_id()))
  with check (workspace_id = (select public.current_workspace_id()));

create policy messages_workspace_access
  on public.messages for all to authenticated
  using (workspace_id = (select public.current_workspace_id()))
  with check (workspace_id = (select public.current_workspace_id()));

create policy message_sources_workspace_access
  on public.message_sources for all to authenticated
  using (workspace_id = (select public.current_workspace_id()))
  with check (workspace_id = (select public.current_workspace_id()));

create policy classifications_workspace_access
  on public.classifications for all to authenticated
  using (workspace_id = (select public.current_workspace_id()))
  with check (workspace_id = (select public.current_workspace_id()));

create policy drafts_workspace_access
  on public.drafts for all to authenticated
  using (workspace_id = (select public.current_workspace_id()))
  with check (workspace_id = (select public.current_workspace_id()));

create policy commitments_workspace_access
  on public.commitments for all to authenticated
  using (workspace_id = (select public.current_workspace_id()))
  with check (workspace_id = (select public.current_workspace_id()));

create policy tasks_workspace_access
  on public.tasks for all to authenticated
  using (workspace_id = (select public.current_workspace_id()))
  with check (workspace_id = (select public.current_workspace_id()));

create policy memories_workspace_access
  on public.memories for all to authenticated
  using (workspace_id = (select public.current_workspace_id()))
  with check (workspace_id = (select public.current_workspace_id()));

create policy embeddings_workspace_access
  on public.embeddings for all to authenticated
  using (workspace_id = (select public.current_workspace_id()))
  with check (workspace_id = (select public.current_workspace_id()));

-- Audit logs are append-only from the client's perspective: insert and read, never
-- update or delete.
create policy audit_logs_select_workspace
  on public.audit_logs for select to authenticated
  using (workspace_id = (select public.current_workspace_id()));

create policy audit_logs_insert_workspace
  on public.audit_logs for insert to authenticated
  with check (workspace_id = (select public.current_workspace_id()));

revoke update, delete on public.audit_logs from authenticated;

-- Nothing is readable anonymously, including enum/table metadata through the API.
revoke all on all tables in schema public from anon;
