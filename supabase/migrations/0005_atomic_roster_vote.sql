-- EBNEO headless CMS: atomic roster save + atomic vote increment.
--
-- Two race/partial-failure fixes from the 2026-12-13 CMS audit:
--
--   1. replace_roster_group(grp, rows)
--      /studio used to save a roster list as two client round-trips
--      (DELETE the group, then INSERT the new rows). A network failure between
--      the two left that list EMPTY on the live Team page after the next build.
--      This RPC does both in one transaction: either the whole list is replaced
--      or nothing changes. SECURITY INVOKER, so the existing editor-only RLS on
--      roster_members still applies; it also checks is_editor() up front for a
--      clear error.
--
--   2. cast_vote(month, option)
--      /api/vote used to read poll_tallies, add 1 in JavaScript, and upsert the
--      whole JSON back. Two concurrent votes could read the same value and one
--      would be lost. This RPC increments in a single INSERT ... ON CONFLICT
--      statement, which Postgres serializes on the row. SECURITY DEFINER but
--      executable ONLY by service_role (the Netlify function); anon and
--      authenticated cannot call it. Poll open/closed + option bounds stay
--      validated in vote.mjs before the call.
--
-- Safe to re-run. The app code falls back to the old path if these functions
-- are missing (PostgREST PGRST202), so deploy order does not matter, but apply
-- this to get the atomic behaviour.

begin;

-- ---------------------------------------------------------------------------
-- 1. replace_roster_group
-- ---------------------------------------------------------------------------
create or replace function public.replace_roster_group(p_grp roster_group, p_rows jsonb)
returns setof public.roster_members
language plpgsql
security invoker
set search_path = public
as $$
begin
  if not public.is_editor() then
    raise exception 'Only invited editors can change the roster.' using errcode = '42501';
  end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'rows must be a JSON array' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_rows) r
    where coalesce(btrim(r->>'name'), '') = ''
  ) then
    raise exception 'Every person needs a name.' using errcode = '23514';
  end if;

  delete from public.roster_members where grp = p_grp;

  insert into public.roster_members (grp, name, role, aff, img, x, linkedin, sort_order)
  select p_grp,
         btrim(r->>'name'),
         coalesce(r->>'role', ''),
         coalesce(r->>'aff', ''),
         coalesce(r->>'img', ''),
         coalesce(r->>'x', ''),
         coalesce(r->>'linkedin', ''),
         (ord - 1)::int
  from jsonb_array_elements(p_rows) with ordinality as t(r, ord);

  return query
    select * from public.roster_members where grp = p_grp order by sort_order;
end;
$$;

revoke all on function public.replace_roster_group(roster_group, jsonb) from public, anon;
grant execute on function public.replace_roster_group(roster_group, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. cast_vote
-- ---------------------------------------------------------------------------
create or replace function public.cast_vote(p_month text, p_option int)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  k text := p_option::text;
  result jsonb;
begin
  if p_month !~ '^\d{4}-\d{2}$' or p_option is null or p_option < 0 then
    raise exception 'bad vote' using errcode = '22023';
  end if;

  insert into public.poll_tallies as pt (month, tallies)
  values (p_month, jsonb_build_object(k, 1))
  on conflict (month) do update
    set tallies = pt.tallies
      || jsonb_build_object(k, coalesce((pt.tallies->>k)::int, 0) + 1)
  returning pt.tallies into result;

  return result;
end;
$$;

revoke all on function public.cast_vote(text, int) from public, anon, authenticated;
grant execute on function public.cast_vote(text, int) to service_role;

commit;
