// POST /api/vote  — record one vote for an option in a monthly poll.
// Tallies live in Supabase (public.poll_tallies), written with the service-role
// key (server-side only, same key the build uses). One vote per browser per month
// via a cookie — this matches the current site's no-login behavior and is
// intentionally not fraud-proof. Body: { month: "2026-11", option: 0 }.
//
// Replaces the former Netlify Blobs store (S6 consolidation onto Supabase). The
// public request/response contract and the cookie dedupe are unchanged, so the
// /vote page front-end is untouched.
import { createClient } from '@supabase/supabase-js';

const MONTH_RE = /^20\d{2}-(0[1-9]|1[0-2])$/;
const MAX_OPTIONS = 10; // guardrail; real ballots are 2–4 options
const MAX_BODY = 1024; // characters; a real vote is about 30

const json = (body, init = {}) =>
  new Response(JSON.stringify(body), {
    ...init,
    headers: {
      'content-type': 'application/json',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      ...(init.headers || {}),
    },
  });

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
const supabase =
  SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY
    ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
    : null;

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, { status: 405 });
  if (!supabase) return json({ error: 'not_configured' }, { status: 500 });

  // Requiring JSON makes browsers block other websites from casting a visitor's vote:
  // a cross-site JSON request needs a CORS preflight, which this endpoint never grants.
  const type = (req.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') return json({ error: 'bad_content_type' }, { status: 415 });

  let payload;
  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY) return json({ error: 'too_large' }, { status: 413 });
    payload = JSON.parse(raw);
  } catch {
    return json({ error: 'bad_json' }, { status: 400 });
  }

  const month = String(payload?.month ?? '');
  const option = payload?.option;
  if (!MONTH_RE.test(month)) return json({ error: 'bad_month' }, { status: 400 });
  if (!Number.isInteger(option) || option < 0 || option >= MAX_OPTIONS)
    return json({ error: 'bad_option' }, { status: 400 });

  // Verify the poll exists, is currently open, and the chosen option index is in bounds.
  const { data: poll, error: pollErr } = await supabase
    .from('polls')
    .select('status,options,closes_on')
    .eq('month', month)
    .maybeSingle();
  if (pollErr) return json({ error: 'read_failed' }, { status: 500 });
  if (!poll) return json({ error: 'poll_not_found' }, { status: 404 });
  // The hourly job closes the vote shortly after its last day (UTC); refuse votes until it does.
  const ended = poll.closes_on && poll.closes_on < new Date().toISOString().slice(0, 10);
  if (poll.status !== 'open' || ended) return json({ error: 'poll_closed' }, { status: 409 });
  const optionCount = Array.isArray(poll.options) ? poll.options.length : 0;
  if (option >= optionCount) return json({ error: 'bad_option' }, { status: 400 });

  const readTallies = async () => {
    const { data, error } = await supabase
      .from('poll_tallies')
      .select('tallies')
      .eq('month', month)
      .maybeSingle();
    return { tallies: data?.tallies || {}, error };
  };

  // Already voted this month from this browser? Return current tallies, don't double-count.
  const voteCookie = `ebneo_voted_${month}`;
  const cookie = req.headers.get('cookie') || '';
  const already = cookie
    .split(';')
    .some((c) => c.trim().startsWith(`${voteCookie}=`));
  if (already) {
    const { tallies, error } = await readTallies();
    if (error) return json({ error: 'read_failed' }, { status: 500 });
    return json({ already: true, tallies });
  }

  // Atomic increment in one SQL statement (migration 0005), so concurrent votes
  // can't overwrite each other.
  const { data: tallies, error: writeErr } = await supabase.rpc('cast_vote', {
    p_month: month,
    p_option: option,
  });
  if (writeErr) return json({ error: 'write_failed' }, { status: 500 });

  // 180-day cookie, SameSite=Lax, Secure (Netlify serves HTTPS).
  const setCookie = `${voteCookie}=1; Path=/; Max-Age=15552000; SameSite=Lax; Secure`;
  return json({ ok: true, tallies }, { headers: { 'set-cookie': setCookie } });
};

// Per IP address. High enough for a department or conference room sharing one address;
// it slows a script down but does not make the poll fraud-proof. Over the limit = 429.
export const config = {
  path: '/api/vote',
  rateLimit: { windowLimit: 30, windowSize: 180, aggregateBy: ['ip', 'domain'] },
};
