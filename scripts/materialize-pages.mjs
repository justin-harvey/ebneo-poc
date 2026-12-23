// EBNEO CMS prebuild step: Supabase site_content 'page-*' -> src/data/pages.json
// (editors' changes to the wording in src/data/pageText.mjs).
//
// Usage (Node 22):
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/materialize-pages.mjs [--out <dir>]

import { createClient } from '@supabase/supabase-js';
import { writeFile, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAGES } from '../src/data/pageText.mjs';
import { dbKey, pageChanges } from '../src/lib/pages.mjs';

const outIdx = process.argv.indexOf('--out');
const OUT_DIR = outIdx !== -1 ? process.argv[outIdx + 1]
  : join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data');

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing env: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const { data, error } = await supabase.from('site_content').select('key,content').like('key', 'page-%');
if (error) { console.error('Fetch failed:', error.message); process.exit(1); }

// A missing row would quietly put the original wording back over an editor's changes.
const missing = PAGES.filter((p) => !data.some((r) => r.key === dbKey(p.key))).map((p) => p.key);
if (missing.length) { console.error(`Refusing to continue: no site_content row for ${missing.join(', ')}. Aborting the build.`); process.exit(1); }

const pages = Object.fromEntries(PAGES.map((p) =>
  [p.key, pageChanges(p.key, data.find((r) => r.key === dbKey(p.key)).content)]));
await mkdir(OUT_DIR, { recursive: true });
await writeFile(join(OUT_DIR, 'pages.json'), JSON.stringify(pages, null, 2) + '\n', 'utf8');
console.log(`Materialized page text (${Object.values(pages).reduce((n, c) => n + Object.keys(c).length, 0)} edited fields) -> pages.json`);
