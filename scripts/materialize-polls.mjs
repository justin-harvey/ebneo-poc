// EBNEO CMS — prebuild materialize: Supabase -> src/content/polls/*.md (S6)
//
// Regenerates one markdown file per poll, reproducing the exact frontmatter shape
// the `polls` content collection and vote.astro already consume, so the voting
// render pipeline is untouched. Supabase is the source of truth; the .md files
// become a build artifact. Byte-identical to the hand-authored seed files.
//
// Usage (Node 22):
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
//   node scripts/materialize-polls.mjs [--out <dir>] [--no-clean]

import { createClient } from '@supabase/supabase-js';
import { readdir, writeFile, unlink, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pollFile, serializePoll } from './lib/serialize.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const outIdx = argv.indexOf('--out');
const OUT_DIR = outIdx !== -1 ? argv[outIdx + 1] : join(__dirname, '..', 'src', 'content', 'polls');
const NO_CLEAN = argv.includes('--no-clean');

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing env: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.');
  process.exit(1);
}

async function main() {
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  const { data: rows, error } = await supabase
    .from('polls')
    .select('month,question,status,closes_on,options,results,body')
    .in('status', ['open', 'closed']); // drafts and scheduled votes stay private

  if (error) { console.error('Fetch failed:', error.message); process.exit(1); }

  // No public votes is a valid state (all drafts, or none yet): the Vote page then says so.

  // Serialize everything first, so a bad row stops the build before any file changes.
  const files = rows.map((r) => [pollFile(r), serializePoll(r)]);

  await mkdir(OUT_DIR, { recursive: true });

  if (!NO_CLEAN) {
    const existing = (await readdir(OUT_DIR)).filter((f) => f.endsWith('.md'));
    const keep = new Set(files.map(([name]) => name));
    for (const f of existing) {
      if (!keep.has(f)) { await unlink(join(OUT_DIR, f)); console.log(`  removed stale ${f}`); }
    }
  }

  for (const [name, text] of files) {
    await writeFile(join(OUT_DIR, name), text, 'utf8');
  }

  console.log(`Materialized ${rows.length} polls -> ${OUT_DIR}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
