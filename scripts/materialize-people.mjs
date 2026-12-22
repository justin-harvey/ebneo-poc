// EBNEO CMS prebuild step: Supabase site_content 'people' -> src/data/people.json
//
// Usage (Node 22):
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/materialize-people.mjs [--out <dir>]

import { createClient } from '@supabase/supabase-js';
import { writeFile, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanPeople } from '../src/lib/people.mjs';

const outIdx = process.argv.indexOf('--out');
const OUT_DIR = outIdx !== -1 ? process.argv[outIdx + 1]
  : join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data');

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing env: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const { data, error } = await supabase.from('site_content').select('content').eq('key', 'people').maybeSingle();
if (error) { console.error('Fetch failed:', error.message); process.exit(1); }

const people = cleanPeople(data?.content);
const count = people.groups.reduce((n, g) => n + g.members.length, 0);
// Never legitimately empty; refuse to blank the Team page.
if (count === 0) { console.error('Refusing to continue: no people returned. Aborting the build.'); process.exit(1); }

await mkdir(OUT_DIR, { recursive: true });
await writeFile(join(OUT_DIR, 'people.json'), JSON.stringify(people, null, 2) + '\n', 'utf8');
console.log(`Materialized ${count} people in ${people.groups.length} groups -> people.json`);
