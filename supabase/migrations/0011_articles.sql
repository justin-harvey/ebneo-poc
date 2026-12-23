-- EBNEO CMS: the lasting list of monthly articles, edited in Studio's Articles tab.
--
-- One site_content document (migration 0009): {"months": [{"month": "2026-12", "studies": [
-- {"title", "authors", "journal", "date", "url"}]}]}. Plus the row for the Articles page's text.
-- Apply before deploying the site code that goes with it. Safe to re-run.

insert into public.site_content (key, content)
values ('articles', '{"months": []}'), ('page-articles', '{}')
on conflict (key) do nothing;
