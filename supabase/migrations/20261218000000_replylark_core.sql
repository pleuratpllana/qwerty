
begin;

-- ============================================================
-- REPLYLARK
-- COMPLETE SUPABASE DATABASE SCHEMA
-- HYBRID SECURITY HARDENED VERSION
-- ============================================================


-- ============================================================
-- 1. DAILY RECORDING USAGE
-- ============================================================

create table if not exists public.daily_recording_usage (
  user_id uuid not null
    references auth.users(id) on delete cascade,

  usage_date date not null,

  used_count integer not null default 0
    check (used_count >= 0),

  primary key (user_id, usage_date)
);

alter table public.daily_recording_usage
  enable row level security;

revoke all on table public.daily_recording_usage
  from public, anon, authenticated;


-- ============================================================
-- 2. CONVERSATIONS
-- ============================================================

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),

  user_id uuid not null
    references auth.users(id) on delete cascade,

  title text not null default 'New topic',

  created_at timestamptz not null default now(),

  updated_at timestamptz not null default now(),

  unique (id, user_id)
);

-- Enforce title validation.

alter table public.conversations
  drop constraint if exists conversations_title_check;

alter table public.conversations
  drop constraint if exists conversations_title_trim_check;

alter table public.conversations
  add constraint conversations_title_trim_check
  check (char_length(trim(title)) between 1 and 120);

alter table public.conversations
  enable row level security;

-- Remove all existing table-level permissions.

revoke all on table public.conversations
  from public, anon, authenticated;

-- Read and delete owned conversations.

grant select, delete
  on public.conversations
  to authenticated;

-- Users can create conversations with their own user_id.

grant insert (user_id, title)
  on public.conversations
  to authenticated;

-- Users can edit only the title.

grant update (title)
  on public.conversations
  to authenticated;


-- ============================================================
-- 3. RECORDINGS
-- ============================================================

create table if not exists public.recordings (
  id uuid primary key default gen_random_uuid(),

  user_id uuid not null
    references auth.users(id) on delete cascade,

  conversation_id uuid not null,

  user_text text not null,

  assistant_text text not null,

  input_object_path text not null,

  output_object_path text not null,

  created_at timestamptz not null default now(),

  foreign key (conversation_id, user_id)
    references public.conversations(id, user_id)
    on delete cascade,

  -- Input storage path must belong to the row owner.

  constraint recordings_input_path_owner_check
    check (
      input_object_path like user_id::text || '/%'
    ),

  -- Output storage path must belong to the row owner.

  constraint recordings_output_path_owner_check
    check (
      output_object_path like user_id::text || '/%'
    ),

  -- Input path format validation.

  constraint recordings_input_path_format_check
    check (
      char_length(input_object_path) > 37
      and input_object_path !~ '^/|/$'
      and input_object_path !~ '//'
      and input_object_path !~ '(^|/)\.\.?(/|$)'
    ),

  -- Output path format validation.

  constraint recordings_output_path_format_check
    check (
      char_length(output_object_path) > 37
      and output_object_path !~ '^/|/$'
      and output_object_path !~ '//'
      and output_object_path !~ '(^|/)\.\.?(/|$)'
    )
);

alter table public.recordings
  enable row level security;

revoke all on table public.recordings
  from public, anon, authenticated;

-- Users can read and delete their own recordings.

grant select, delete
  on public.recordings
  to authenticated;

-- Users can insert recordings with explicitly allowed columns.

grant insert (
  user_id,
  conversation_id,
  user_text,
  assistant_text,
  input_object_path,
  output_object_path
)
  on public.recordings
  to authenticated;

-- Users can update recording content and move recordings
-- between their own conversations.
-- They cannot update user_id, id, or created_at.

grant update (
  conversation_id,
  user_text,
  assistant_text,
  input_object_path,
  output_object_path
)
  on public.recordings
  to authenticated;


-- ============================================================
-- 4. INDEXES
-- ============================================================

create index if not exists conversations_user_updated_idx
  on public.conversations (
    user_id,
    updated_at desc
  );

create index if not exists recordings_conversation_created_idx
  on public.recordings (
    conversation_id,
    created_at
  );

create index if not exists recordings_user_created_idx
  on public.recordings (
    user_id,
    created_at desc
  );


-- ============================================================
-- 5. CONVERSATION RLS POLICIES
-- ============================================================

drop policy if exists "owners manage conversations"
  on public.conversations;

drop policy if exists "owners read conversations"
  on public.conversations;

drop policy if exists "owners insert conversations"
  on public.conversations;

drop policy if exists "owners update conversations"
  on public.conversations;

drop policy if exists "owners delete conversations"
  on public.conversations;


-- Read own conversations.

create policy "owners read conversations"
  on public.conversations
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    and (select auth.jwt() ->> 'is_anonymous')
      is distinct from 'true'
  );


-- Insert own conversations.

create policy "owners insert conversations"
  on public.conversations
  for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and (select auth.jwt() ->> 'is_anonymous')
      is distinct from 'true'
  );


-- Update own conversations.

create policy "owners update conversations"
  on public.conversations
  for update
  to authenticated
  using (
    user_id = (select auth.uid())
    and (select auth.jwt() ->> 'is_anonymous')
      is distinct from 'true'
  )
  with check (
    user_id = (select auth.uid())
    and (select auth.jwt() ->> 'is_anonymous')
      is distinct from 'true'
  );


-- Delete own conversations.

create policy "owners delete conversations"
  on public.conversations
  for delete
  to authenticated
  using (
    user_id = (select auth.uid())
    and (select auth.jwt() ->> 'is_anonymous')
      is distinct from 'true'
  );


-- ============================================================
-- 6. RECORDINGS RLS POLICIES
-- ============================================================

drop policy if exists "owners manage recordings"
  on public.recordings;

drop policy if exists "owners read recordings"
  on public.recordings;

drop policy if exists "owners insert recordings"
  on public.recordings;

drop policy if exists "owners update recordings"
  on public.recordings;

drop policy if exists "owners delete recordings"
  on public.recordings;


-- Read own recordings.

create policy "owners read recordings"
  on public.recordings
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    and (select auth.jwt() ->> 'is_anonymous')
      is distinct from 'true'
  );


-- Insert own recordings.

create policy "owners insert recordings"
  on public.recordings
  for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and (select auth.jwt() ->> 'is_anonymous')
      is distinct from 'true'
  );


-- Update own recordings.

create policy "owners update recordings"
  on public.recordings
  for update
  to authenticated
  using (
    user_id = (select auth.uid())
    and (select auth.jwt() ->> 'is_anonymous')
      is distinct from 'true'
  )
  with check (
    user_id = (select auth.uid())
    and (select auth.jwt() ->> 'is_anonymous')
      is distinct from 'true'
  );


-- Delete own recordings.

create policy "owners delete recordings"
  on public.recordings
  for delete
  to authenticated
  using (
    user_id = (select auth.uid())
    and (select auth.jwt() ->> 'is_anonymous')
      is distinct from 'true'
  );


-- ============================================================
-- 7. CONVERSATION UPDATED_AT TRIGGER FUNCTION
-- ============================================================

create or replace function public.set_conversation_updated_at()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.set_conversation_updated_at()
  from public, anon, authenticated;


-- Remove and recreate trigger.

drop trigger if exists conversations_updated_at
  on public.conversations;

create trigger conversations_updated_at
  before update on public.conversations
  for each row
  execute function public.set_conversation_updated_at();


-- ============================================================
-- 8. RECORDING CONVERSATION TOUCH TRIGGER FUNCTION
-- ============================================================

create or replace function public.touch_recording_conversation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin

  -- Update the new conversation.

  update public.conversations
  set updated_at = now()
  where id = new.conversation_id
    and user_id = new.user_id;

  -- If an existing recording moves to another conversation,
  -- also update the previous conversation timestamp.

  if tg_op = 'UPDATE'
     and old.conversation_id is distinct from new.conversation_id
  then
    update public.conversations
    set updated_at = now()
    where id = old.conversation_id
      and user_id = old.user_id;
  end if;

  return new;
end;
$$;

revoke all on function public.touch_recording_conversation()
  from public, anon, authenticated;


-- Remove and recreate trigger.

drop trigger if exists recording_touches_conversation
  on public.recordings;

create trigger recording_touches_conversation
  after insert or update on public.recordings
  for each row
  execute function public.touch_recording_conversation();


-- ============================================================
-- 9. GET DAILY RECORDING QUOTA
-- ============================================================

create or replace function public.get_daily_recording_quota()
returns table (
  daily_limit integer,
  used_count integer,
  remaining integer,
  reset_date date,
  is_guest boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare

  v_user_id uuid := (select auth.uid());

  v_today date :=
    (now() at time zone 'UTC')::date;

  v_guest boolean :=
    coalesce(
      (select auth.jwt() ->> 'is_anonymous') = 'true',
      false
    );

  v_limit integer :=
    case
      when v_guest then 5
      else 10
    end;

  v_used integer := 0;

begin

  if v_user_id is null then
    raise exception 'Authentication required'
      using errcode = '28000';
  end if;

  select coalesce(u.used_count, 0)
  into v_used
  from (select 1) as seed
  left join public.daily_recording_usage as u
    on u.user_id = v_user_id
    and u.usage_date = v_today;

  return query
  select
    v_limit,
    v_used,
    greatest(v_limit - v_used, 0),
    v_today,
    v_guest;

end;
$$;


-- ============================================================
-- 10. CONSUME DAILY RECORDING QUOTA
-- ============================================================

create or replace function public.consume_daily_recording()
returns table (
  allowed boolean,
  daily_limit integer,
  used_count integer,
  remaining integer,
  reset_date date,
  is_guest boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare

  v_user_id uuid := (select auth.uid());

  v_today date :=
    (now() at time zone 'UTC')::date;

  v_guest boolean :=
    coalesce(
      (select auth.jwt() ->> 'is_anonymous') = 'true',
      false
    );

  v_limit integer :=
    case
      when v_guest then 5
      else 10
    end;

  v_used integer;

  v_allowed boolean := true;

begin

  if v_user_id is null then
    raise exception 'Authentication required'
      using errcode = '28000';
  end if;

  -- Atomic quota consumption.
  -- Concurrent requests cannot exceed the daily limit.

  insert into public.daily_recording_usage as usage (
    user_id,
    usage_date,
    used_count
  )
  values (
    v_user_id,
    v_today,
    1
  )
  on conflict (user_id, usage_date)
  do update
    set used_count = usage.used_count + 1
    where usage.used_count < v_limit
  returning used_count into v_used;

  -- If the quota is already exhausted,
  -- the UPDATE returns no row.

  if v_used is null then

    v_allowed := false;

    select usage.used_count
    into v_used
    from public.daily_recording_usage as usage
    where usage.user_id = v_user_id
      and usage.usage_date = v_today;

  end if;

  return query
  select
    v_allowed,
    v_limit,
    v_used,
    greatest(v_limit - v_used, 0),
    v_today,
    v_guest;

end;
$$;


-- ============================================================
-- 11. QUOTA RPC EXECUTION PRIVILEGES
-- ============================================================

revoke all on function public.get_daily_recording_quota()
  from public, anon, authenticated;

revoke all on function public.consume_daily_recording()
  from public, anon, authenticated;

grant execute on function public.get_daily_recording_quota()
  to authenticated;

grant execute on function public.consume_daily_recording()
  to authenticated;


-- ============================================================
-- 12. PRIVATE STORAGE BUCKET
-- ============================================================

insert into storage.buckets (
  id,
  name,
  public
)
values (
  'replylark-recordings',
  'replylark-recordings',
  false
)
on conflict (id)
do update
  set public = false;


-- ============================================================
-- 13. STORAGE RESTRICTIVE SECURITY BOUNDARY
-- ============================================================

drop policy if exists "replylark recording boundary"
  on storage.objects;

create policy "replylark recording boundary"
  on storage.objects
  as restrictive
  for all
  to anon, authenticated
  using (
    bucket_id <> 'replylark-recordings'
    or (
      (storage.foldername(name))[1]
        = (select auth.uid())::text
      and (select auth.jwt() ->> 'is_anonymous')
        is distinct from 'true'
    )
  )
  with check (
    bucket_id <> 'replylark-recordings'
    or (
      (storage.foldername(name))[1]
        = (select auth.uid())::text
      and (select auth.jwt() ->> 'is_anonymous')
        is distinct from 'true'
    )
  );


-- ============================================================
-- 14. STORAGE READ POLICY
-- ============================================================

drop policy if exists "users read own recordings"
  on storage.objects;

create policy "users read own recordings"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'replylark-recordings'
    and (storage.foldername(name))[1]
      = (select auth.uid())::text
    and (select auth.jwt() ->> 'is_anonymous')
      is distinct from 'true'
  );


-- ============================================================
-- 15. STORAGE UPLOAD POLICY
-- ============================================================

drop policy if exists "users upload own recordings"
  on storage.objects;

create policy "users upload own recordings"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'replylark-recordings'
    and (storage.foldername(name))[1]
      = (select auth.uid())::text
    and (select auth.jwt() ->> 'is_anonymous')
      is distinct from 'true'
  );


-- ============================================================
-- 16. STORAGE DELETE POLICY
-- ============================================================

drop policy if exists "users delete own recordings"
  on storage.objects;

create policy "users delete own recordings"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'replylark-recordings'
    and (storage.foldername(name))[1]
      = (select auth.uid())::text
    and (select auth.jwt() ->> 'is_anonymous')
      is distinct from 'true'
  );


-- ============================================================
-- 17. COMMIT
-- ============================================================

commit;
