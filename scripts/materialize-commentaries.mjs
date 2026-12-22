// EBNEO CMS — prebuild materialize: Supabase -> markdown (plan S2)
//
// Fetches every status='published' commentary and writes one
// src/content/commentaries/<slug>.md file, reproducing the exact frontmatter
// shape the archive already uses, so the downstream Astro content-collection /
// [slug].astro / Pagefind / facet / sitemap pipeline is untouched. The markdown
// files become a build artifact, not hand-edited source.
//
// Runs before `astro build` (see package.json "build"). Supabase is the source
// of truth; this step regenerates the files the site builds from.
//
// Usage (Node 22):
//   SUPABASE_URL=https://xxxx.supabase.co \
//   SUPABASE_SERVICE_ROLE_KEY=eyJ... \
//   node scripts/materialize-commentaries.mjs [--out <dir>] [--no-clean]
//
// --out <dir>   write to <dir> instead of src/content/commentaries (for diffing)
// --no-clean    do not delete existing .md first (used by the byte-diff test)
//
// The service-role key bypasses RLS and is build-env only. Never ship to a browser.

import { createClient } from '@supabase/supabase-js';
import { readdir, readFile, writeFile, unlink, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { commentaryFile, serializeCommentary } from './lib/serialize.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DEFAULT_OUT = join(__dirname, '..', 'src', 'content', 'commentaries');

const argv = process.argv.slice(2);
const outIdx = argv.indexOf('--out');
const OUT_DIR = outIdx !== -1 ? argv[outIdx + 1] : DEFAULT_OUT;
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
    .from('commentaries')
    .select('slug,title,publish_date,investigation,pmid,doi,reviewer_email,status,body')
    .eq('status', 'published');

  if (error) {
    console.error('Fetch failed:', error.message);
    process.exit(1);
  }

  // Safety guard: a published archive is never legitimately empty. If the query
  // returns zero rows (e.g. a transient issue or misconfiguration), do NOT proceed
  // to the cleanup step below, which would delete every .md and ship an empty site.
  if (rows.length === 0) {
    console.error('Refusing to continue: 0 published commentaries returned. ' +
      'This would wipe the archive. Aborting the build.');
    process.exit(1);
  }

  // Serialize everything first, so a bad row stops the build before any file changes.
  const files = rows.map((r) => [commentaryFile(r), serializeCommentary(r)]);

  await mkdir(OUT_DIR, { recursive: true });

  // Keep the output dir an exact mirror of published rows: remove .md files that
  // no longer correspond to a published commentary (e.g. unpublished/renamed).
  if (!NO_CLEAN) {
    const existing = (await readdir(OUT_DIR)).filter((f) => f.endsWith('.md'));
    const keep = new Set(files.map(([name]) => name));
    for (const f of existing) {
      if (!keep.has(f)) {
        await unlink(join(OUT_DIR, f));
        console.log(`  removed stale ${f}`);
      }
    }
  }

  for (const [name, text] of files) {
    await writeFile(join(OUT_DIR, name), text, 'utf8');
  }

  console.log(`Materialized ${rows.length} published commentaries -> ${OUT_DIR}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
