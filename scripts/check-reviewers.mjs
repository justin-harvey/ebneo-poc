// Sanity check for src/lib/reviewers.mjs across the whole archive. Prints how many reviewers each
// commentary yields and the full de-duplicated name list, so parser changes can be eyeballed for
// false positives (place names, units) and misses. Usage: node scripts/check-reviewers.mjs
import fs from 'node:fs';
import path from 'node:path';
import { parseReviewers } from '../src/lib/reviewers.mjs';

const dir = new URL('../src/content/commentaries/', import.meta.url);
const hist = {};
const names = new Set();
const empty = [];
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.md')).sort()) {
  const r = parseReviewers(fs.readFileSync(path.join(dir.pathname, f), 'utf8'));
  hist[r.length] = (hist[r.length] ?? 0) + 1;
  if (!r.length) empty.push(f);
  r.forEach((p) => names.add(p.name));
}
console.log('reviewers per commentary:', hist);
console.log(`no reviewers parsed (${empty.length}):`, empty.join(', ') || 'none');
console.log(`\n${names.size} distinct names:\n${[...names].sort().join('\n')}`);
