// EBNEO CMS prebuild step: Supabase site_content 'articles' -> src/data/articles.json
//
// Usage (Node 22):
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/materialize-articles.mjs [--out <dir>]

import { createClient } from '@supabase/supabase-js';
import { writeFile, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanArticles } from '../src/lib/articles.mjs';

const outIdx = process.argv.indexOf('--out');
const OUT_DIR = outIdx !== -1 ? process.argv[outIdx + 1]
  : join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data');

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing env: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const { data, error } = await supabase.from('site_content').select('content').eq('key', 'articles').maybeSingle();
if (error) { console.error('Fetch failed:', error.message); process.exit(1); }
// An empty list is fine (the page stays hidden); a missing or damaged row is not.
if (!Array.isArray(data?.content?.months)) { console.error('Refusing to continue: no articles row. Aborting the build.'); process.exit(1); }

const articles = cleanArticles(data.content);
await mkdir(OUT_DIR, { recursive: true });
await writeFile(join(OUT_DIR, 'articles.json'), JSON.stringify(articles, null, 2) + '\n', 'utf8');
console.log(`Materialized ${articles.months.length} months of articles -> articles.json`);
