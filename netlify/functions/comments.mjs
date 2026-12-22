// GET  /api/comments?slug=...  approved comments on one review
// POST /api/comments           send a comment; it stays hidden until an editor approves it in /studio
//
// Limits per sender are enforced in the database (submit_comment, migration 0007), because the
// site's Netlify rate-limit rules are used by the poll.
import { createHmac } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const SLUG_RE = /^[a-z0-9-]{1,200}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_BODY = 16000; // characters of JSON; the comment itself is limited to 3000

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

// Trims, and drops control characters except line breaks.
const clean = (v) =>
  (typeof v === 'string' ? v : '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim();
const oneLine = (v) => clean(v).replace(/\s+/g, ' ');

async function list(req) {
  const slug = new URL(req.url).searchParams.get('slug') || '';
  if (!SLUG_RE.test(slug)) return json({ error: 'bad_slug' }, { status: 400 });
  const { data, error } = await supabase
    .from('review_comments')
    .select('id,name,affiliation,body,created_at')
    .eq('slug', slug)
    .eq('status', 'approved')
    .order('created_at', { ascending: true });
  if (error) return json({ error: 'read_failed' }, { status: 500 });
  return json({ comments: data }, {
    headers: {
      'cache-control': 'public, max-age=0, must-revalidate',
      'netlify-cdn-cache-control': 'public, s-maxage=30',
      'netlify-vary': 'query=slug',
    },
  });
}

async function submit(req, context) {
  // Requiring JSON stops other websites from posting on a visitor's behalf (see vote.mjs).
  const type = (req.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') return json({ error: 'bad_content_type' }, { status: 415 });

  let p;
  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY) return json({ error: 'too_large' }, { status: 413 });
    p = JSON.parse(raw);
  } catch {
    return json({ error: 'bad_json' }, { status: 400 });
  }

  // Hidden field that only bots fill in. They get the normal answer and nothing is saved.
  if (p?.website) return json({ ok: true });

  const slug = String(p?.slug ?? '');
  const name = oneLine(p?.name);
  const affiliation = oneLine(p?.affiliation);
  const email = oneLine(p?.email);
  const body = clean(p?.body);
  if (!SLUG_RE.test(slug)) return json({ error: 'bad_slug' }, { status: 400 });
  // Count characters as the database does.
  const len = (s) => [...s].length;
  if (len(name) < 2 || len(name) > 80) return json({ error: 'bad_name' }, { status: 400 });
  if (len(affiliation) > 120) return json({ error: 'bad_affiliation' }, { status: 400 });
  if (email && (len(email) > 254 || !EMAIL_RE.test(email))) return json({ error: 'bad_email' }, { status: 400 });
  if (len(body) < 2 || len(body) > 3000) return json({ error: 'bad_comment' }, { status: 400 });

  const sender = createHmac('sha256', SUPABASE_SERVICE_ROLE_KEY).update(`comment:${context?.ip || 'unknown'}`).digest('hex');
  const { data, error } = await supabase.rpc('submit_comment', {
    p_slug: slug, p_name: name, p_affiliation: affiliation, p_email: email, p_body: body, p_sender: sender,
  });
  if (error) return json({ error: 'write_failed' }, { status: 500 });
  if (data === 'ok') return json({ ok: true });
  if (data === 'not_found') return json({ error: 'not_found' }, { status: 404 });
  if (data === 'limited') return json({ error: 'limited' }, { status: 429 });
  return json({ error: 'full' }, { status: 503 });
}

export default async (req, context) => {
  if (!['GET', 'POST'].includes(req.method)) return json({ error: 'method_not_allowed' }, { status: 405 });
  if (!supabase) return json({ error: 'not_configured' }, { status: 500 });
  return req.method === 'GET' ? list(req) : submit(req, context);
};

export const config = { path: '/api/comments' };
