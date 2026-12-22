// GET /api/results?month=2026-11  — current tallies for a poll (index -> votes).
// Reads from Supabase (public.poll_tallies) with the service-role key. Replaces
// the former Netlify Blobs store (S6). Response contract unchanged.
import { createClient } from '@supabase/supabase-js';

const MONTH_RE = /^20\d{2}-(0[1-9]|1[0-2])$/;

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
  if (req.method !== 'GET') return json({ error: 'method_not_allowed' }, { status: 405 });
  const month = new URL(req.url).searchParams.get('month') || '';
  if (!MONTH_RE.test(month)) return json({ error: 'bad_month' }, { status: 400 });
  if (!supabase) return json({ error: 'not_configured' }, { status: 500 });

  const { data, error } = await supabase
    .from('poll_tallies')
    .select('tallies')
    .eq('month', month)
    .maybeSingle();
  if (error) return json({ error: 'read_failed' }, { status: 500 });

  // Netlify's CDN keeps a good answer for 15 seconds, so a flood does not reach the database.
  // Vary on `month` only, so extra query parameters cannot skip the cache.
  return json(
    { month, tallies: data?.tallies || {} },
    {
      headers: {
        'cache-control': 'public, max-age=0, must-revalidate',
        'netlify-cdn-cache-control': 'public, s-maxage=15',
        'netlify-vary': 'query=month',
      },
    },
  );
};

export const config = {
  path: '/api/results',
  rateLimit: { windowLimit: 120, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
