-- EBNEO CMS: drafts, scheduling and automatic closing for the monthly vote.
--
--   draft      being prepared; never built into the site
--   scheduled  opens by itself on opens_on
--   open       the live ballot; at most one
--   closed     archived, with the final count saved in results
--
-- advance_polls() runs every hour. Dates are UTC and closes_on is the last voting day.
-- Apply before deploying the site code that goes with it. Safe to re-run.

begin;
set local lock_timeout = '5s';

-- New enum values cannot be used in the transaction that adds them, so the constraint
-- below compares text, and the functions only use them when they run.
alter type public.poll_status add value if not exists 'draft';
alter type public.poll_status add value if not exists 'scheduled';

alter table public.polls
  add column if not exists opens_on  date,
  add column if not exists closes_on date;

alter table public.polls drop constraint if exists polls_dates_check;
alter table public.polls add constraint polls_dates_check check (
  (opens_on is null or closes_on is null or closes_on >= opens_on)
  and (status::text <> 'scheduled' or opens_on is not null));

create unique index if not exists polls_one_open on public.polls ((true)) where status = 'open';

-- Votes are stored by position, so the list must not change length once someone has voted.
create or replace function public.guard_poll_votes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    -- Otherwise a new ballot for the same month would start with the old votes.
    delete from public.poll_tallies t where t.month = old.month;
    return old;
  end if;
  if (new.month <> old.month or jsonb_array_length(new.options) <> jsonb_array_length(old.options))
     and exists (select 1 from public.poll_tallies t where t.month = old.month and t.tallies <> '{}'::jsonb) then
    raise exception 'People have already voted, so the month and the number of studies cannot change.'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists polls_guard_votes on public.polls;
create trigger polls_guard_votes
  before update or delete on public.polls
  for each row execute function public.guard_poll_votes();

-- Internal: close one ballot and save its final count, with 0 for studies nobody chose.
create or replace function public.finish_poll(p_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.polls p
     set status = 'closed',
         results = (
           select jsonb_object_agg((i - 1)::text, coalesce((t.tallies ->> (i - 1)::text)::int, 0))
             from generate_series(1, jsonb_array_length(p.options)) i
             left join public.poll_tallies t on t.month = p.month)
   where p.id = p_id and p.status = 'open';
$$;

create or replace function public.close_poll(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_editor() then
    raise exception 'Only invited editors can change votes.' using errcode = '42501';
  end if;
  update public.deploy_control set last_triggered_at = null where id = 1; -- always rebuild for this
  perform public.finish_poll(p_id);
end;
$$;

-- Opens a ballot now. The ballot that was open is closed and its count saved.
create or replace function public.open_poll(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'utc')::date;
  p public.polls;
begin
  if not public.is_editor() then
    raise exception 'Only invited editors can change votes.' using errcode = '42501';
  end if;
  select * into p from public.polls where id = p_id for update;
  if not found then
    raise exception 'That vote no longer exists.' using errcode = 'P0002';
  end if;
  if p.status = 'open' then return; end if;
  if jsonb_array_length(p.options) < 2 then
    raise exception 'A vote needs at least two studies.' using errcode = '23514';
  end if;
  if p.closes_on < today then
    raise exception 'The closing date has passed. Choose a later one first.' using errcode = '23514';
  end if;
  update public.deploy_control set last_triggered_at = null where id = 1;
  perform public.finish_poll(o.id) from public.polls o where o.status = 'open';
  update public.polls set status = 'open', results = null, opens_on = least(opens_on, today) where id = p_id;
end;
$$;

-- Hourly: close what has ended, open what is due.
create or replace function public.advance_polls()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'utc')::date;
  due uuid;
begin
  select id into due from public.polls
   where status = 'scheduled' and opens_on <= today and (closes_on is null or closes_on >= today)
   order by opens_on desc, month desc limit 1;

  if due is null and not exists (
    select 1 from public.polls
     where (status = 'open' and closes_on < today) or (status = 'scheduled' and closes_on < today)) then
    return;
  end if;

  update public.deploy_control set last_triggered_at = null where id = 1;
  perform public.finish_poll(o.id) from public.polls o
   where o.status = 'open' and (o.closes_on < today or due is not null);
  -- Scheduled ballots whose turn was missed go back to draft for an editor to look at.
  update public.polls set status = 'draft'
   where status = 'scheduled' and opens_on <= today and id is distinct from due;
  update public.polls set status = 'open', results = null where id = due;
end;
$$;

revoke execute on function public.guard_poll_votes(), public.finish_poll(uuid), public.advance_polls(),
  public.open_poll(uuid), public.close_poll(uuid) from public, anon, authenticated;
grant execute on function public.open_poll(uuid), public.close_poll(uuid) to authenticated;

do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('ebneo-advance-polls', '2 * * * *', 'select public.advance_polls()');
  else
    raise warning 'pg_cron is not available: votes will not open and close by themselves.';
  end if;
end $$;

commit;
