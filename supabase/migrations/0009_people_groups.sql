-- EBNEO CMS: people in groups that editors name and order themselves, without photos.
--
-- site_content holds one JSON document per key. 'people' is the Team page:
--   {"groups": [{"name", "members": [{"name", "role", "aff", "x", "linkedin"}]}]}
-- A document is saved whole, so order, removals and moves between groups are one write.
--
-- Copies the current lists from roster_members. That table is left alone: the site code
-- live before this one still reads it, and it keeps the old photo addresses.
-- Apply before deploying the site code that goes with it. Safe to re-run.

begin;
set local lock_timeout = '5s';

create table if not exists public.site_content (
  key        text primary key check (key ~ '^[a-z0-9-]{1,40}$'),
  content    jsonb not null check (jsonb_typeof(content) = 'object' and pg_column_size(content) < 500000),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

-- The Team page is never legitimately empty.
alter table public.site_content drop constraint if exists site_content_people_check;
alter table public.site_content add constraint site_content_people_check check (
  key <> 'people' or coalesce(jsonb_typeof(content -> 'groups') = 'array' and content -> 'groups' <> '[]'::jsonb, false));

insert into public.site_content (key, content)
select 'people', jsonb_build_object('groups', jsonb_agg(
         jsonb_build_object('name', g.name, 'members', g.members) order by g.pos))
  from (
    select case r.grp::text when 'board' then 1 else 2 end as pos,
           case r.grp::text when 'board' then 'Executive Board' else 'Founders & Past Board Chairs' end as name,
           jsonb_agg(jsonb_build_object('name', r.name, 'role', r.role, 'aff', r.aff, 'x', r.x, 'linkedin', r.linkedin)
                     order by r.sort_order) as members
      from public.roster_members r
     group by r.grp
  ) g
having count(*) > 0
on conflict (key) do nothing;

-- Who saved, and when. Set here so the browser cannot claim otherwise. Studio also uses
-- updated_at to notice that somebody else saved first.
create or replace function public.stamp_site_content()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := clock_timestamp();
  new.updated_by := auth.uid();
  return new;
end;
$$;

-- Always asks for a rebuild. trigger_deploy_always() skips one within 60 seconds of the
-- last, which could leave a second quick save off the site.
create or replace function public.deploy_site_content()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  hook text;
begin
  update public.deploy_control set last_triggered_at = now()
   where id = 1 and hook_url <> '' returning hook_url into hook;
  if hook is not null then
    perform net.http_post(url => hook, body => '{}'::jsonb);
  end if;
  return new;
end;
$$;

drop trigger if exists site_content_stamp on public.site_content;
create trigger site_content_stamp
  before insert or update on public.site_content
  for each row execute function public.stamp_site_content();

drop trigger if exists site_content_deploy on public.site_content;
create trigger site_content_deploy
  after update on public.site_content
  for each row when (old.content is distinct from new.content)
  execute function public.deploy_site_content();

-- Access: editors read and change documents; only migrations add or delete them.
alter table public.site_content enable row level security;
revoke all on public.site_content from anon, authenticated;
grant select on public.site_content to authenticated, service_role;
grant update (content) on public.site_content to authenticated;

drop policy if exists site_content_editor_read on public.site_content;
create policy site_content_editor_read on public.site_content
  for select to authenticated using (public.is_editor());
drop policy if exists site_content_editor_update on public.site_content;
create policy site_content_editor_update on public.site_content
  for update to authenticated using (public.is_editor()) with check (public.is_editor());

revoke execute on function public.stamp_site_content(), public.deploy_site_content()
  from public, anon, authenticated;

commit;
