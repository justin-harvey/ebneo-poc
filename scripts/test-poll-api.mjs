// Checks the poll functions against a stubbed database. No network, no real votes.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

process.env.SUPABASE_URL = 'https://db.example';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test';

let calls;
let status;
let closes_on;
globalThis.fetch = async (url) => {
  const path = new URL(url instanceof Request ? url.url : url).pathname;
  calls.push(path);
  const body = path.endsWith('/polls') ? [{ status, closes_on, options: [{}, {}] }]
    : path.endsWith('/poll_tallies') ? [{ tallies: { 0: 4 } }]
    : { 0: 5 };
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
};

const { default: vote } = await import('../netlify/functions/vote.mjs');
const { default: results } = await import('../netlify/functions/results.mjs');

const cast = (body, headers = {}) =>
  vote(new Request('https://site.example/api/vote', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  }));
const wrote = () => calls.some((p) => p.endsWith('/cast_vote'));

beforeEach(() => { calls = []; status = 'open'; closes_on = null; });

test('a valid vote is counted once per browser', async () => {
  const res = await cast({ month: '2026-11', option: 1 });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true, tallies: { 0: 5 } });
  assert.match(res.headers.get('set-cookie'), /^ebneo_voted_2026-11=1/);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.ok(wrote());

  calls = [];
  const again = await cast({ month: '2026-11', option: 1 }, { cookie: 'ebneo_voted_2026-11=1' });
  assert.deepEqual(await again.json(), { already: true, tallies: { 0: 4 } });
  assert.ok(!wrote());
});

test('bad votes are refused before the database is touched', async () => {
  const ok = { month: '2026-11', option: 0 };
  for (const [body, headers, code] of [
    [ok, { 'content-type': 'text/plain' }, 415],
    [ok, { 'content-type': 'application/x-www-form-urlencoded' }, 415],
    [{ ...ok, pad: 'x'.repeat(2000) }, {}, 413],
    ['{', {}, 400],
    ['null', {}, 400],
    [{ ...ok, month: '2026-13' }, {}, 400],
    [{ ...ok, option: null }, {}, 400],
    [{ ...ok, option: 99 }, {}, 400],
  ]) {
    assert.equal((await cast(body, headers)).status, code, JSON.stringify(body).slice(0, 60));
  }
  assert.deepEqual(calls, []);
});

test('closed polls and unknown options are refused', async () => {
  assert.equal((await cast({ month: '2026-11', option: 2 })).status, 400);
  closes_on = '2020-01-31';
  assert.equal((await cast({ month: '2026-11', option: 0 })).status, 409);
  closes_on = '2999-01-31';
  assert.equal((await cast({ month: '2026-11', option: 0 })).status, 200);
  calls = [];
  status = 'closed';
  assert.equal((await cast({ month: '2026-11', option: 0 })).status, 409);
  assert.ok(!wrote());
});

test('results are cached briefly, errors are not', async () => {
  const get = (q) => results(new Request(`https://site.example/api/results?${q}`));
  const res = await get('month=2026-11');
  assert.deepEqual(await res.json(), { month: '2026-11', tallies: { 0: 4 } });
  assert.equal(res.headers.get('netlify-cdn-cache-control'), 'public, s-maxage=15');
  assert.equal(res.headers.get('netlify-vary'), 'query=month');
  const bad = await get('month=0000-00');
  assert.equal(bad.status, 400);
  assert.equal(bad.headers.get('cache-control'), 'no-store');
});
