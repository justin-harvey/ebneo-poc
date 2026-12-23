-- EBNEO CMS: the website's own text, edited in Studio's Pages tab.
--
-- One site_content row (migration 0009) per page. A row holds only the fields an editor has
-- changed; the original wording is in the site code (src/data/pageText.mjs), so an empty row
-- means "as designed". A page added there needs a row added here, in a new migration.
-- Apply before deploying the site code that goes with it. Safe to re-run.

insert into public.site_content (key, content)
select 'page-' || k, '{}'::jsonb
  from unnest(array['home', 'about', 'team', 'reviews', 'vote', 'impact', 'authors',
                    'author-instructions', 'contact', 'shared']) k
on conflict (key) do nothing;
