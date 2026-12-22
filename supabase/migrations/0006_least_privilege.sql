-- EBNEO headless CMS: least-privilege grants + figure upload limits.
--
-- Row Level Security already blocks non-editors. This adds a second layer, so a
-- future mistake in one policy does not expose a table by itself:
--   1. Browser roles keep only the table privileges the app uses.
--   2. New tables/functions in public start with no browser access; each future
--      migration must GRANT what it needs.
--   3. Internal functions are not callable by browser roles.
--   4. The figures bucket accepts common image types up to 10 MB, and only
--      editors can list it. Public image URLs keep working (public bucket).
--
-- Safe to re-run.

begin;
set local lock_timeout = '5s';

-- 1. Table grants -----------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;

-- Row-less for anon under RLS; kept only so the keep-alive ping gets a clean 200.
grant select on public.commentaries to anon;

grant select, insert, update, delete
  on public.commentaries, public.roster_members, public.polls, public.editors
  to authenticated;
-- deploy_control and poll_tallies: service role and definer functions only.

-- 2. Defaults for future objects --------------------------------------------
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated;
-- The built-in PUBLIC execute default can only be revoked globally.
alter default privileges for role postgres
  revoke execute on functions from public;

-- 3. Functions --------------------------------------------------------------
revoke execute on function public.trigger_deploy(), public.trigger_deploy_always(),
  public.set_updated_at() from public, anon, authenticated;
revoke execute on function public.is_editor(), public.is_admin(),
  public.request_deploy() from public, anon;
-- RLS policies and /studio call these as the signed-in user.
grant execute on function public.is_editor(), public.is_admin(),
  public.request_deploy() to authenticated;
alter function public.set_updated_at() set search_path = '';

-- 4. Figure storage ---------------------------------------------------------
update storage.buckets
   set file_size_limit = 10485760,
       allowed_mime_types = array['image/png','image/jpeg','image/gif','image/webp','image/avif']
 where id = 'figures';

drop policy if exists figures_public_read on storage.objects;
drop policy if exists figures_editor_read on storage.objects;
create policy figures_editor_read
  on storage.objects for select
  to authenticated
  using (bucket_id = 'figures' and public.is_editor());

commit;
