// Database row -> markdown file, shared by the materialize scripts and their tests.
// Every value is quoted, escaped or checked, so a row can only ever produce its own fields
// in its own file. Anything unexpected throws, which stops the build and leaves the last
// good deploy live.

// Double-quote a YAML scalar exactly as the archive does. Escapes only fire when the
// content needs them, so existing files stay byte-identical.
export function q(v) {
  return '"' + String(v ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n') + '"';
}

function check(ok, what, value) {
  if (!ok) throw new Error(`Invalid ${what}: ${JSON.stringify(value)}. Fix it in the CMS, then rebuild.`);
}

export function commentaryFile(row) {
  check(/^[a-z0-9-]+$/.test(row.slug ?? ''), 'commentary web address (slug)', row.slug);
  return `${row.slug}.md`;
}

export function pollFile(row) {
  check(/^\d{4}-\d{2}$/.test(row.month ?? ''), 'poll month', row.month);
  return `${row.month}.md`;
}

// Postgres date (YYYY-MM-DD or ISO) -> unquoted YYYY-MM-DD; null/empty -> empty.
function dateOnly(v) {
  if (!v) return '';
  const m = String(v).match(/^(\d{4}-\d{2}-\d{2})(?:T.*)?$/);
  check(m, 'date', v);
  return m[1];
}

// Some authors leave the template's "Choose from one of the following:" prompt in place.
// Keep a real answer that follows it. If the whole list of choices was left in, there is no answer.
const PROMPT = /^Choose from one of the following:[ \t]*(.*)$/gim;
export function dropTemplatePrompt(text, whenUnanswered = '') {
  return String(text ?? '').replace(PROMPT, (_, rest) =>
    (/^prevention, treatment, diagnosis, prognosis/i.test(rest) || !rest.trim() ? whenUnanswered : rest));
}

// Reproduces the archive's frontmatter: key order + which fields are quoted. No blank line
// between the closing --- and the body; the body carries its own trailing newline.
export function serializeCommentary(row) {
  check(['published', 'draft'].includes(row.status), 'commentary status', row.status);
  const fm = [
    `title: ${q(row.title)}`,
    `slug: ${q(row.slug)}`,
    `publish_date: ${dateOnly(row.publish_date)}`,
    `investigation: ${q(dropTemplatePrompt(row.investigation))}`,
    `pmid: ${q(row.pmid)}`,
    `doi: ${q(row.doi)}`,
    `reviewer_email: ${q(row.reviewer_email)}`,
    `status: ${row.status}`,
  ].join('\n');
  return `---\n${fm}\n---\n${dropTemplatePrompt(row.body, 'Not specified.')}`;
}

// Quoted month/question, unquoted status, the options list (all five keys each), optional
// frozen results with quoted integer keys, one blank line, then the body.
export function serializePoll(row) {
  check(['open', 'closed'].includes(row.status), 'poll status', row.status);
  const lines = [
    `month: ${q(row.month)}`,
    `question: ${q(row.question)}`,
    `status: ${row.status}`,
    ...(row.closes_on ? [`closes_on: ${q(dateOnly(row.closes_on))}`] : []),
    'options:',
  ];
  for (const o of row.options || []) {
    lines.push(`  - title: ${q(o.title)}`);
    lines.push(`    authors: ${q(o.authors)}`);
    lines.push(`    journal: ${q(o.journal)}`);
    lines.push(`    date: ${q(o.date)}`);
    lines.push(`    url: ${q(o.url)}`);
  }
  if (row.results && Object.keys(row.results).length) {
    lines.push('results:');
    for (const k of Object.keys(row.results).sort((a, b) => Number(a) - Number(b))) {
      const n = row.results[k];
      check(typeof n === 'number' && Number.isFinite(n), 'poll result', n);
      lines.push(`  ${q(k)}: ${n}`);
    }
  }
  return `---\n${lines.join('\n')}\n---\n\n${row.body ?? ''}`;
}
