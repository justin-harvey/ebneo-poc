-- EBNEO CMS: reader comments on reviews, held for approval in /studio.
--
-- Readers never touch these tables. The site's /api/comments function writes through
-- submit_comment() and reads approved rows, using the service role. Editors read
-- everything and can only change a comment's status, never its wording.
--
-- Safe to re-run.

begin;
set local lock_timeout = '5s';

do $$ begin
  create type public.comment_status as enum ('pending', 'approved', 'rejected');
exception when duplicate_object then null; end $$;

create table if not exists public.review_comments (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null references public.commentaries (slug) on update cascade on delete cascade,
  name        text not null check (char_length(name) between 2 and 80),
  affiliation text not null default '' check (char_length(affiliation) <= 120),
  email       text not null default '' check (char_length(email) <= 254), -- for editors only, never published
  body        text not null check (char_length(body) between 2 and 3000),
  status      public.comment_status not null default 'pending',
  created_at  timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users (id) on delete set null
);
create index if not exists review_comments_slug_idx on public.review_comments (slug, status, created_at);
create index if not exists review_comments_status_idx on public.review_comments (status, created_at);

-- Recent submissions per sender, for the limit below. The sender is a keyed hash of the
-- IP address, and rows are deleted after a day.
create table if not exists public.comment_attempts (
  sender     text not null,
  created_at timestamptz not null default now()
);
create index if not exists comment_attempts_idx on public.comment_attempts (sender, created_at);

-- Who decided, and when. Set here so the browser cannot claim otherwise.
create or replace function public.stamp_comment_review()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    new.reviewed_at := case when new.status = 'pending' then null else now() end;
    new.reviewed_by := case when new.status = 'pending' then null else auth.uid() end;
  end if;
  return new;
end;
$$;

drop trigger if exists review_comments_stamp on public.review_comments;
create trigger review_comments_stamp
  before update on public.review_comments
  for each row execute function public.stamp_comment_review();

-- Returns ok | not_found | limited | full. A repeat of a waiting comment reports ok
-- without adding a second copy.
create or replace function public.submit_comment(
  p_slug text, p_name text, p_affiliation text, p_email text, p_body text, p_sender text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- One at a time, so parallel requests cannot slip past the limits.
  perform pg_advisory_xact_lock(hashtext('ebneo_submit_comment'));

  if not exists (select 1 from public.commentaries c where c.slug = p_slug and c.status = 'published') then
    return 'not_found';
  end if;

  delete from public.comment_attempts where created_at < now() - interval '1 day';
  if (select count(*) from public.comment_attempts a
       where a.sender = p_sender and a.created_at > now() - interval '1 hour') >= 5 then
    return 'limited';
  end if;
  insert into public.comment_attempts (sender) values (p_sender);

  if exists (select 1 from public.review_comments r
              where r.slug = p_slug and r.body = p_body and r.name = p_name and r.status = 'pending') then
    return 'ok';
  end if;
  -- Stops a flood from burying real comments.
  if (select count(*) from public.review_comments r where r.status = 'pending') >= 300 then
    return 'full';
  end if;

  insert into public.review_comments (slug, name, affiliation, email, body)
  values (p_slug, p_name, p_affiliation, p_email, p_body);
  return 'ok';
end;
$$;

-- Access ---------------------------------------------------------------------
alter table public.review_comments enable row level security;
alter table public.comment_attempts enable row level security; -- no policies: nobody but the functions

revoke all on public.review_comments, public.comment_attempts from anon, authenticated;
grant select, delete on public.review_comments to authenticated;
grant update (status) on public.review_comments to authenticated;
grant select on public.review_comments to service_role;

drop policy if exists review_comments_editor_all on public.review_comments;
create policy review_comments_editor_all
  on public.review_comments
  for all
  to authenticated
  using (public.is_editor())
  with check (public.is_editor());

revoke execute on function public.submit_comment(text, text, text, text, text, text),
  public.stamp_comment_review() from public, anon, authenticated;
grant execute on function public.submit_comment(text, text, text, text, text, text) to service_role;

commit;
