// Builds the site with deliberately awkward CMS rows and checks what reaches the HTML.
// Uses a temporary copy of the site and no database. Run: npm test
//   KEEP=1 npm test   keeps the temporary build for inspection
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before, test } from 'node:test';
import matter from 'gray-matter';
import { parse } from 'parse5';
import { studyUrl } from '../src/lib/safeOutput.mjs';
import { commentaryFile, dropTemplatePrompt, pollFile, serializeCommentary, serializePoll } from './lib/serialize.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const EVIL = '</script><script>window.pwned=1</script><img src=x onerror="window.pwned=1">';

const commentary = {
  slug: 'test-hostile-review',
  title: `Trial "A" ${EVIL}`,
  publish_date: '2026-01-02',
  investigation: `Treatment ${EVIL}`,
  pmid: '123"><script>window.pwned=1</script>',
  doi: `10.1/x${EVIL}`,
  reviewer_email: '',
  status: 'published',
  body: `## Citation

Smith J. ${EVIL}

## Question

<svg onload="window.pwned=1"></svg><iframe src="https://example.com"></iframe>
<a href="javascript:window.pwned=1" onclick="window.pwned=1">raw link</a>
[md link](javascript:window.pwned=1) [data link](data:text/html,x)
<form action="https://example.com"><input name="password"></form>
<p style="position:fixed">styled</p><style>body{display:none}</style>

## Methods

Normal **bold**, H<sub>2</sub>O, x<sup>2</sup>, p<0.05, [PubMed](https://pubmed.ncbi.nlm.nih.gov/1/).

    1. An indented reference

| A | B |
|---|---|
| 1 | 2 |

![Figure](/img/ebneo-mark.png)
`,
};

const poll = {
  month: '2099-01',
  question: `Which? ${EVIL}`,
  status: 'open',
  options: [
    { title: `One ${EVIL}`, url: 'javascript:window.pwned=1' },
    { title: 'Two', url: 'https://pubmed.ncbi.nlm.nih.gov/2/' },
  ],
};

let dir;
const page = (p) => readFileSync(join(dir, 'dist', p, 'index.html'), 'utf8');

function elements(html) {
  const out = [];
  (function walk(n) {
    if (n.tagName) out.push({ tag: n.tagName, attrs: Object.fromEntries(n.attrs.map((a) => [a.name, a.value])), node: n });
    (n.childNodes ?? []).forEach(walk);
  })(parse(html));
  return out;
}

function assertInert(html) {
  for (const { tag, attrs, node } of elements(html)) {
    for (const [k, v] of Object.entries(attrs)) {
      assert.ok(!/^on/i.test(k), `<${tag}> has ${k}`);
      if (['href', 'src', 'action'].includes(k)) assert.doesNotMatch(v, /^\s*(javascript|data|vbscript):/i);
    }
    if (tag === 'script') {
      const text = node.childNodes.map((c) => c.value).join('');
      if (attrs.type === 'application/ld+json') JSON.parse(text);
      else assert.ok(!text.includes('pwned'), 'injected script');
    }
  }
}

before(() => {
  dir = mkdtempSync(join(tmpdir(), 'ebneo-safe-output-'));
  for (const f of ['src', 'public', 'astro.config.mjs', 'package.json']) {
    cpSync(join(ROOT, f), join(dir, f), { recursive: true });
  }
  // Link packages one by one so the build caches (.astro, .vite) stay out of the real node_modules.
  mkdirSync(join(dir, 'node_modules'));
  for (const f of readdirSync(join(ROOT, 'node_modules'))) {
    if (!['.astro', '.vite'].includes(f)) symlinkSync(join(ROOT, 'node_modules', f), join(dir, 'node_modules', f));
  }
  writeFileSync(join(dir, 'src/content/commentaries', commentaryFile(commentary)), serializeCommentary(commentary));
  writeFileSync(join(dir, 'src/content/polls', pollFile(poll)), serializePoll(poll));
  execFileSync('npm', ['run', 'build'], {
    cwd: dir,
    stdio: 'pipe',
    env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1', PUBLIC_SUPABASE_URL: 'https://example.supabase.co', PUBLIC_SUPABASE_ANON_KEY: 'test' },
  });
});

after(() => {
  if (process.env.KEEP) console.log(`Kept ${dir}`);
  else if (dir) rmSync(dir, { recursive: true, force: true });
});

test('review page carries no active content', () => {
  const html = page(commentary.slug);
  assertInert(html);
  const article = html.slice(html.indexOf('<article'), html.indexOf('</article>'));
  for (const { tag, attrs } of elements(article)) {
    assert.ok(!['script', 'iframe', 'form', 'style'].includes(tag), `<${tag}> in review`);
    // Markdown task lists render as disabled checkboxes; no other input is allowed.
    if (tag === 'input') assert.deepEqual([attrs.type, 'disabled' in attrs], ['checkbox', true]);
    if (!('class' in attrs)) assert.ok(!/fixed/.test(attrs.style ?? ''), 'inline style in review');
  }
});

test('normal review formatting survives', () => {
  const html = page(commentary.slug);
  for (const s of ['<strong>bold</strong>', '<sub>2</sub>', '<sup>2</sup>', '<table>', 'src="/img/ebneo-mark.png"',
    'href="https://pubmed.ncbi.nlm.nih.gov/1/"', '<li>An indented reference</li>', 'p&#x3C;0.05']) {
    assert.ok(html.includes(s), `missing ${s}`);
  }
  assert.ok(!html.includes('<pre'));
});

test('listing, home and vote pages carry no active content', () => {
  for (const p of ['', 'reviews', 'vote']) assertInert(page(p));
  assert.ok(page('vote').includes('href="https://pubmed.ncbi.nlm.nih.gov/2/"'));
});

test('no page has inline scripts, which the security policy would block', () => {
  const dist = join(dir, 'dist');
  for (const f of readdirSync(dist, { recursive: true }).filter((n) => n.endsWith('.html'))) {
    for (const { tag, attrs } of elements(readFileSync(join(dist, f), 'utf8'))) {
      if (tag === 'script' && attrs.type !== 'application/ld+json') assert.ok(attrs.src, `inline script in ${f}`);
      for (const k of Object.keys(attrs)) assert.ok(!/^on/i.test(k), `${k} handler in ${f}`);
    }
  }
});

test('a study link must point past the home page', () => {
  assert.equal(studyUrl('https://pubmed.ncbi.nlm.nih.gov/'), '');
  assert.equal(studyUrl('https://pubmed.ncbi.nlm.nih.gov/39986385/'), 'https://pubmed.ncbi.nlm.nih.gov/39986385/');
  assert.equal(studyUrl('javascript:alert(1)'), '');
});

test('leftover template prompts are removed', () => {
  const all = 'Choose from one of the following: prevention, treatment, diagnosis, prognosis, etiology, or systematic review.';
  assert.equal(dropTemplatePrompt('Choose from one of the following: Treatment.'), 'Treatment.');
  assert.equal(dropTemplatePrompt(all), '');
  assert.equal(dropTemplatePrompt(`## Investigation\n\n${all}\n\n## Question`, 'Not specified.'), '## Investigation\n\nNot specified.\n\n## Question');
  assert.equal(dropTemplatePrompt('Prevention, treatment'), 'Prevention, treatment');
});

test('a row cannot add frontmatter fields', () => {
  const row = { ...commentary, title: 'x"\nstatus: draft\n---\n# body', investigation: 'a\\' };
  const { data } = matter(serializeCommentary(row));
  assert.equal(data.title, row.title);
  assert.equal(data.investigation, 'a\\');
  assert.equal(data.status, 'published');
});

test('a row cannot choose its file path or smuggle raw values', () => {
  for (const slug of ['../../pages/index', 'a/b', '', null, 'A b', 'x\n']) {
    assert.throws(() => commentaryFile({ slug }), /Invalid/);
  }
  assert.throws(() => pollFile({ month: '../2026-11' }), /Invalid/);
  assert.throws(() => serializeCommentary({ ...commentary, status: 'published\nx: 1' }), /Invalid/);
  assert.throws(() => serializePoll({ ...poll, results: { 0: '1\nx: 1' } }), /Invalid/);
});
