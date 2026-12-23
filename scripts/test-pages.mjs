import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { PAGES } from '../src/data/pageText.mjs';
import { dbKey, pageChanges, pageContent, pageValues, renderText, safeHref } from '../src/lib/pages.mjs';

test('every page has a database row in a migration, and field names are unique', () => {
  const dir = new URL('../supabase/migrations/', import.meta.url);
  const sql = readdirSync(dir).map((f) => readFileSync(new URL(f, dir), 'utf8')).join('\n');
  for (const p of PAGES) {
    assert.ok(sql.includes(`'${p.key}'`) || sql.includes(`'${dbKey(p.key)}'`), p.key);
    assert.match(dbKey(p.key), /^[a-z0-9-]{1,40}$/);
    assert.equal(new Set(p.fields.map((f) => f.name)).size, p.fields.length);
    assert.deepEqual(pageChanges(p.key, pageValues(p.key, {})), {}, `${p.key}: original wording is already tidy`);
  }
});

test('an empty or damaged row cannot blank a page', () => {
  const original = pageValues('home', {});
  for (const c of [undefined, null, {}, { heading: '' }, { heading: '  ' }, { heading: 5 }, { other: 'x' }, [], 'x'])
    assert.deepEqual(pageValues('home', c), original);
  assert.equal(pageValues('home', { latest: '' }).latest, '', 'an optional line can be hidden');
});

test('only changes are stored', () => {
  assert.deepEqual(pageChanges('home', { ...pageValues('home', {}), heading: ' New \n heading ', latest: '', extra: 'x' }),
    { heading: 'New heading', latest: '' });
});

test('counts and lists', () => {
  assert.match(pageContent('reviews', {}, { count: 196 }).intro, /filter 196 commentaries/);
  assert.match(pageContent('reviews', { intro: '{count} {other} {constructor}' }, { count: 1 }).intro, /1 \{other\} \{constructor\}/);
  assert.deepEqual(pageContent('shared', { goals: 'One\n\n Two ' }).goals, ['One', 'Two']);
});

test('text cannot carry HTML, scripts, pictures or odd links', () => {
  const html = renderText('<script>alert(1)</script>\n\nHi <img src=x onerror=alert(1)> [a](javascript:alert(1)) [b](//evil.example) ![c](https://x.org/a.png) [d](https://x.org/"onclick="x)\n\n    <b>indented</b>');
  assert.doesNotMatch(html, /<(script|img|b)\b/);
  assert.doesNotMatch(html, /href="(javascript|\/\/)/);
  assert.doesNotMatch(html, /<a[^>]*"\s*onclick/);
  assert.equal(safeHref('/\\evil.example'), '');
  assert.equal(safeHref('www.ebneo.org'), 'https://www.ebneo.org');
});

test('formatting', () => {
  assert.equal(renderText('One\ntwo'), '<p>One<br>two</p>\n');
  assert.equal(renderText('[Get it](/documents/a.pdf)'), '<p><a class="btn" href="/documents/a.pdf">Get it</a></p>\n');
  assert.equal(renderText('See [it](/vote/).'), '<p>See <a href="/vote/">it</a>.</p>\n');
  assert.match(renderText('# Big'), /^<h2>/);
});
