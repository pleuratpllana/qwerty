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
  returning usage.used_count into v_used;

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
