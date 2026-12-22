// Checks the comments function against a stubbed database. No network, nothing saved.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

process.env.SUPABASE_URL = 'https://db.example';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test';

let calls;
let answer;
globalThis.fetch = async (url, init) => {
  const u = new URL(url instanceof Request ? url.url : url);
  calls.push({ path: u.pathname, query: u.searchParams, body: init?.body ? JSON.parse(init.body) : null });
  return new Response(JSON.stringify(u.pathname.endsWith('/submit_comment') ? answer : [{ id: '1', name: 'A' }]),
    { headers: { 'content-type': 'application/json' } });
};
const { default: comments } = await import('../netlify/functions/comments.mjs');

const good = { slug: 'a-review', name: 'Dr Test', affiliation: '', email: '', body: 'Useful, thank you.' };
const send = (body, type = 'application/json') =>
  comments(new Request('https://site.example/api/comments', {
    method: 'POST', headers: { 'content-type': type }, body: typeof body === 'string' ? body : JSON.stringify(body),
  }), { ip: '203.0.113.9' });

beforeEach(() => { calls = []; answer = 'ok'; });

test('a comment is cleaned and saved without the raw IP address', async () => {
  const res = await send({ ...good, name: '  Dr \n Test ', body: ' Line 1\r\nLine 2\u0000 ' });
  assert.deepEqual([res.status, await res.json()], [200, { ok: true }]);
  const { body } = calls[0];
  assert.equal(body.p_name, 'Dr Test');
  assert.equal(body.p_body, 'Line 1\nLine 2');
  assert.match(body.p_sender, /^[0-9a-f]{64}$/);
  assert.ok(!JSON.stringify(body).includes('203.0.113.9'));
});

test('bad comments are refused before the database is touched', async () => {
  for (const [body, type, code] of [
    [good, 'text/plain', 415],
    ['{', undefined, 400],
    ['null', undefined, 400],
    [{ ...good, pad: 'x'.repeat(17000) }, undefined, 413],
    [{ ...good, slug: '../x' }, undefined, 400],
    [{ ...good, name: 'x' }, undefined, 400],
    [{ ...good, name: { a: 1 } }, undefined, 400],
    [{ ...good, email: 'nope' }, undefined, 400],
    [{ ...good, body: '   ' }, undefined, 400],
    [{ ...good, body: 'x'.repeat(3001) }, undefined, 400],
  ]) assert.equal((await send(body, type)).status, code, JSON.stringify(body).slice(0, 60));
  assert.deepEqual(calls, []);
});

test('bots that fill the hidden field get a normal answer and nothing is saved', async () => {
  assert.equal((await send({ ...good, website: 'http://spam.example' })).status, 200);
  assert.deepEqual(calls, []);
});

test('database refusals reach the reader', async () => {
  for (const [a, code] of [['limited', 429], ['not_found', 404], ['full', 503]]) {
    answer = a;
    assert.equal((await send(good)).status, code);
  }
});

test('only approved comments are listed, without email addresses', async () => {
  const res = await comments(new Request('https://site.example/api/comments?slug=a-review'));
  assert.equal(res.status, 200);
  assert.equal(calls[0].query.get('status'), 'eq.approved');
  assert.equal(calls[0].query.get('slug'), 'eq.a-review');
  assert.doesNotMatch(calls[0].query.get('select'), /email|\*/);
  assert.equal((await comments(new Request('https://site.example/api/comments?slug=A%20B'))).status, 400);
  assert.equal((await comments(new Request('https://site.example/api/comments', { method: 'DELETE' }))).status, 405);
});
