// Studio > Votes: put a monthly ballot together, schedule it, and see past results.
// Opening, closing and saving the final count happen in the database (migration 0008).
import React, { useEffect, useState } from 'react';
import { supabase } from './supabaseClient.js';
import { studyUrl } from '../../lib/safeOutput.mjs';
import { findStudies } from '../../lib/pubmed.mjs';
import { BRAND_BLUE, confirmLeave, dirtyViews, Field, Info, snap, useUnsavedGuard } from './ui.jsx';

const QUESTION = 'Which study is most likely to impact neonatal care?';
const EMPTY_STUDY = { title: '', authors: '', journal: '', date: '', url: '' };
const MONTH_RE = /^20\d{2}-(0[1-9]|1[0-2])$/;
const STATUS = {
  draft: { label: 'Draft', badge: 'draft' },
  scheduled: { label: 'Scheduled', badge: 'scheduled' },
  open: { label: 'Open', badge: 'published' },
  closed: { label: 'Closed', badge: 'closed' },
};

const today = () => new Date().toISOString().slice(0, 10); // UTC, like the database
const addMonths = (month, n) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};
const monthDates = (month) => {
  const [y, m] = month.split('-').map(Number);
  return { opens_on: `${month}-01`, closes_on: new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10) };
};
const say = (value, options) => new Date(value).toLocaleDateString('en-US', { timeZone: 'UTC', ...options });
const monthName = (m) => (MONTH_RE.test(m) ? say(`${m}-01`, { month: 'long', year: 'numeric' }) : 'No month');
const dayName = (d) => say(d, { day: 'numeric', month: 'long', year: 'numeric' });
const sum = (tallies) => Object.values(tallies || {}).reduce((a, b) => a + Number(b || 0), 0);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

async function liveVotes(month) {
  const r = await fetch('/api/results?month=' + encodeURIComponent(month));
  if (!r.ok) throw new Error('results');
  return (await r.json()).tallies || {};
}

// What still has to be done. `going` = the ballot is about to be, or already is, public.
function problems(e, going) {
  const out = [];
  if (!MONTH_RE.test(e.month)) out.push('Choose a month.');
  if (e.opens_on && e.closes_on && e.closes_on < e.opens_on) out.push('The closing date is before the opening date.');
  if (e.options.some((o) => o.url.trim() && !studyUrl(o.url))) out.push('Study links must start with https:// and open the study itself, not a home page.');
  const links = e.options.map((o) => o.url.trim()).filter(Boolean);
  if (new Set(links).size < links.length) out.push('The same study is on the list twice.');
  if (e.options.length > 10) out.push('A vote can have up to 10 studies.');
  if (going) {
    if (e.options.length < 2) out.push('Add at least two studies.');
    if (e.options.some((o) => !o.title.trim())) out.push('Every study needs a title.');
    if (!e.question.trim()) out.push('Write the question.');
    if (e.status !== 'closed') {
      if (e.options.some((o) => !o.url.trim())) out.push('Every study needs a link.');
      if (e.closes_on && e.closes_on < today()) out.push('The closing date has passed.');
    }
  }
  return out;
}

// ---------------------------------------------------------------- find a study
function StudyFinder({ onAdd, taken }) {
  const [q, setQ] = useState('');
  const [found, setFound] = useState(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function search(ev) {
    ev.preventDefault();
    if (!q.trim()) return;
    setBusy(true); setMsg(''); setFound(null);
    try {
      const studies = await findStudies(q);
      setFound(studies);
      if (!studies.length) setMsg('PubMed found nothing for that. Try other words, or add the study by hand.');
    } catch (e) {
      setMsg(/PubMed/.test(e.message) ? e.message : 'Could not reach PubMed. Try again, or add the study by hand.');
    }
    setBusy(false);
  }

  return (
    <div className="st-card" style={{ background: '#f8fafc' }} data-tour="study-finder">
      <form onSubmit={search}>
        <label className="st-label" htmlFor="study-q" style={{ marginTop: 0 }}>Find a study on PubMed</label>
        <div className="st-toolbar" style={{ flexWrap: 'nowrap' }}>
          <input id="study-q" className="st-input" value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Words from the title, a PubMed link, a PMID or a DOI" />
          <button className="st-btn blue" type="submit" disabled={busy}>{busy ? 'Searching…' : 'Search'}</button>
        </div>
      </form>
      <div role="status">{msg && <p className="st-help">{msg}</p>}</div>
      {found?.map((s) => {
        const added = taken.includes(s.url);
        return (
          <div key={s.url} className="st-found">
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600 }}>{s.title}</div>
              <div className="st-help">
                {[s.authors, s.journal, s.date].filter(Boolean).join(' · ')} ·{' '}
                <a className="st-link" href={s.url} target="_blank" rel="noopener">Open in PubMed</a>
              </div>
            </div>
            <button className="st-btn" disabled={added} onClick={() => onAdd(s)}>{added ? 'Added' : '+ Add'}</button>
          </div>
        );
      })}
    </div>
  );
}

function Preview({ e }) {
  return (
    <div className="st-card">
      <h2 className="st-h2">Preview</h2>
      <p style={{ fontWeight: 700 }}>{e.question}</p>
      {e.options.map((o, i) => (
        <div key={i} className="st-ballot">
          <input type="radio" disabled aria-label={o.title || 'Untitled study'} />
          <div>
            <div style={{ fontWeight: 600 }}>{o.title || '(no title yet)'}</div>
            <div className="st-help">{[o.authors, o.journal, o.date].filter(Boolean).join(' · ')}</div>
            {studyUrl(o.url) && <a className="st-link" style={{ fontSize: '.82rem' }} href={studyUrl(o.url)} target="_blank" rel="noopener">Read the study →</a>}
          </div>
        </div>
      ))}
      {e.options.length === 0 && <p className="st-help">Studies you add appear here as voters will see them.</p>}
      {e.closes_on && e.status !== 'closed' && <p className="st-help">Voting closes at the end of {dayName(e.closes_on)} (UTC).</p>}
    </div>
  );
}

// ---------------------------------------------------------------- one vote
function VoteEditor({ initial, usedMonths, openPoll, onDone, onBack }) {
  const [e, setE] = useState(initial);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [votes, setVotes] = useState(undefined); // undefined = checking, null = could not check
  const isNew = !e.id;
  const past = e.status === 'closed';
  const running = e.status === 'open';
  useUnsavedGuard('poll', snap(e) !== snap(initial));

  useEffect(() => {
    if (!initial.id || !['open', 'closed'].includes(initial.status)) { setVotes({}); return; }
    liveVotes(initial.month).then(setVotes).catch(() => setVotes(null));
  }, [initial]);

  // An old error message should not outlive the edit that fixes it.
  useEffect(() => { setMsg(null); }, [e]);

  // Votes are stored by position, so the list is fixed once anyone has voted (or if we can't tell).
  const locked = votes === undefined || votes === null || sum(votes) > 0;

  const set = (patch) => setE((x) => ({ ...x, ...patch }));
  const setMonth = (month) => set({ month, ...(past || running ? {} : monthDates(month)) });
  const setStudy = (i, k, v) => setE((x) => ({ ...x, options: x.options.map((o, j) => (j === i ? { ...o, [k]: v } : o)) }));
  const add = (s) => setE((x) => ({ ...x, options: [...x.options, { ...EMPTY_STUDY, ...s }] }));
  // `order` lists old positions in their new order; typed-in results move with their study.
  const arrange = (order) => setE((x) => ({
    ...x,
    options: order.map((i) => x.options[i]),
    results: x.results && Object.fromEntries(order.flatMap((i, n) => (x.results[i] == null ? [] : [[n, x.results[i]]]))),
  }));
  const all = e.options.map((_, i) => i);
  const remove = (i) => arrange(all.filter((j) => j !== i));
  const swap = (i, j) => { const o = [...all]; [o[i], o[j]] = [o[j], o[i]]; arrange(o); };
  const setResult = (i, v) => setE((x) => {
    const results = { ...x.results };
    if (v === '') delete results[i]; else results[i] = Math.max(0, Math.floor(Number(v)) || 0);
    return { ...x, results };
  });

  // Saves as `status`, then opens or closes the vote if asked.
  async function save(status, then) {
    const going = status !== 'draft' || then === 'open_poll';
    const todo = problems({ ...e, status: then === 'open_poll' ? 'open' : status }, going);
    if (status === 'scheduled' && !e.opens_on) todo.push('Choose an opening date.');
    if (todo.length) { setMsg({ kind: 'err', text: todo.join(' ') }); return; }
    if (then === 'open_poll' && !window.confirm(openPoll && openPoll.id !== e.id
      ? `Open the ${monthName(e.month)} vote now? The ${monthName(openPoll.month)} vote will close and its result will be saved.`
      : `Open the ${monthName(e.month)} vote now?`)) return;
    if (then === 'close_poll' && !window.confirm(`Close the ${monthName(e.month)} vote now? Its final count will be saved and shown under past polls.`)) return;

    setBusy(true); setMsg(null);
    const row = {
      month: e.month, question: e.question.trim() || QUESTION, status, body: e.body || '',
      opens_on: e.opens_on || null, closes_on: e.closes_on || null,
      options: e.options.map((o) => Object.fromEntries(Object.keys(EMPTY_STUDY).map((k) => [k, (o[k] || '').trim()]))),
      results: status === 'closed' && Object.keys(e.results || {}).length ? e.results : null,
    };
    const { data, error } = isNew
      ? await supabase.from('polls').insert(row).select('id')
      : await supabase.from('polls').update(row).eq('id', e.id).select('id');
    if (error || !data?.length) {
      setBusy(false);
      setMsg({ kind: 'err', text: error?.code === '23505' ? 'There is already a vote for that month.' : error?.message || 'Nothing was saved. Reload the page and try again.' });
      return;
    }
    let note = { draft: 'Draft saved. Only editors can see it.', scheduled: e.opens_on > today() ? `Scheduled. It opens by itself on ${dayName(e.opens_on)}.` : 'Scheduled. It opens by itself within the hour.' }[status]
      || 'Saved. The Vote page updates in a minute or two.';
    let kind = 'ok';
    if (then) {
      const { error: failed } = await supabase.rpc(then, { p_id: data[0].id });
      if (failed) { kind = 'err'; note = `Your changes were saved, but the vote was not ${then === 'open_poll' ? 'opened' : 'closed'}: ${failed.message}`; }
      else note = then === 'open_poll' ? 'Voting is open. The Vote page updates in a minute or two.' : 'Voting is closed and the final count is saved.';
    }
    setBusy(false);
    dirtyViews.delete('poll');
    onDone({ kind, text: note });
  }

  const now = today().slice(0, 7);
  const months = Array.from({ length: past ? 36 : 13 }, (_, i) => addMonths(now, past ? -i : i))
    .filter((m) => m === e.month || !usedMonths.includes(m));
  if (e.month && !months.includes(e.month)) months.unshift(e.month);
  const going = past || e.options.length > 0;
  const todo = problems(e, going);

  return (
    <div>
      <div className="st-toolbar" style={{ marginBottom: '1rem' }}>
        <button className="st-btn" onClick={onBack}>← Back to votes</button>
        <span className={`st-badge ${STATUS[e.status].badge}`}>{isNew ? 'New' : STATUS[e.status].label}</span>
        <div className="st-spacer" />
        {(e.status === 'draft' || e.status === 'scheduled') && <>
          <button className="st-btn" disabled={busy} onClick={() => save('draft')}>{e.status === 'draft' ? 'Save draft' : 'Move back to draft'}</button>
          <button className="st-btn" disabled={busy} onClick={() => save(e.status, 'open_poll')}>Open now</button>
          <button className="st-btn primary" disabled={busy} onClick={() => save('scheduled')}>{e.status === 'draft' ? 'Schedule' : 'Save changes'}</button>
        </>}
        {running && <>
          <button className="st-btn danger" disabled={busy} onClick={() => save('open', 'close_poll')}>Close vote now</button>
          <button className="st-btn primary" disabled={busy} onClick={() => save('open')}>Save changes</button>
        </>}
        {past && <button className="st-btn primary" disabled={busy} onClick={() => save('closed')}>Save result</button>}
      </div>
      <div role="status">{msg && <div className={`st-note ${msg.kind}`}>{msg.text}</div>}</div>

      <div className="st-grid-edit">
        <div>
          <div className="st-card">
            <div className="st-row3">
              <div>
                <label className="st-label" htmlFor="vote-month">Month<Info text="There is one vote per month. Choosing a month fills in the dates." /></label>
                <select id="vote-month" className="st-select" value={e.month} disabled={running || (!isNew && past && locked)}
                  onChange={(ev) => setMonth(ev.target.value)}>
                  {!e.month && <option value="">Choose…</option>}
                  {months.map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
                </select>
              </div>
              {!past && !running && <Field label="Opens" type="date" value={e.opens_on} onChange={(v) => set({ opens_on: v })} />}
              {!past && <Field label="Last day to vote" type="date" value={e.closes_on} onChange={(v) => set({ closes_on: v })} />}
            </div>
            {!past && <p className="st-help">
              Voting opens and closes by itself on these dates (UTC). When a new vote opens, the previous one closes.
              {running && !e.closes_on && ' This vote has no closing date, so it stays open until you close it or the next one opens.'}
            </p>}
            <Field label="Question" value={e.question} onChange={(v) => set({ question: v })} />
          </div>

          <div className="st-card">
            <h2 className="st-h2">Studies ({e.options.length})</h2>
            {locked
              ? <div className="st-note info">{votes === undefined ? 'Checking for votes…' : votes === null
                ? 'Could not check for votes, so the list is locked for now. Reload the page to try again.'
                : `${plural(sum(votes), 'vote')} so far. You can correct details, but not add, remove or reorder studies.`}</div>
              : <StudyFinder onAdd={add} taken={e.options.map((o) => o.url)} />}
            {e.options.map((o, i) => (
              <div key={i} className="st-study">
                <div className="st-member-move">
                  <span className="st-pos">#{i + 1}</span>
                  {!locked && <>
                    <button className="st-btn" aria-label={`Move study ${i + 1} up`} disabled={i === 0} onClick={() => swap(i, i - 1)}>↑</button>
                    <button className="st-btn" aria-label={`Move study ${i + 1} down`} disabled={i === e.options.length - 1} onClick={() => swap(i, i + 1)}>↓</button>
                  </>}
                </div>
                <div className="st-member-fields">
                  <Field label="Title" value={o.title} onChange={(v) => setStudy(i, 'title', v)} />
                  <div className="st-row3">
                    <Field label="Authors" value={o.authors} onChange={(v) => setStudy(i, 'authors', v)} />
                    <Field label="Journal" value={o.journal} onChange={(v) => setStudy(i, 'journal', v)} />
                    <Field label="Date" value={o.date} onChange={(v) => setStudy(i, 'date', v)} />
                  </div>
                  <Field label="Link to the study" value={o.url} onChange={(v) => setStudy(i, 'url', v)} placeholder="https://" />
                  {past && <Field label="Final votes" type="number" value={e.results?.[i] ?? ''} onChange={(v) => setResult(i, v)} />}
                  {!locked && <button className="st-btn danger" style={{ marginTop: '.6rem' }} onClick={() => remove(i)}>Remove</button>}
                </div>
              </div>
            ))}
            {!locked && <button className="st-btn" style={{ marginTop: '.8rem' }} onClick={() => add(EMPTY_STUDY)}>+ Add a study by hand</button>}
          </div>

          <div className="st-card">
            <label className="st-label" htmlFor="vote-notes" style={{ marginTop: 0 }}>Notes for editors</label>
            <textarea id="vote-notes" className="st-input" rows={3} value={e.body} onChange={(ev) => set({ body: ev.target.value })} />
            <p className="st-help">Not shown on the site.</p>
          </div>
        </div>
        <div>
          <Preview e={e} />
          {todo.length > 0 && <div className="st-card">
            <h2 className="st-h2">Still to do</h2>
            <ul className="st-todo">{todo.map((t) => <li key={t}>{t}</li>)}</ul>
          </div>}
        </div>
      </div>
    </div>
  );
}
// ---------------------------------------------------------------- list
function Result({ p }) {
  const total = sum(p.results);
  if (!p.results) return <div className="st-help">No final count saved.</div>;
  if (!total) return <div className="st-help">No votes were cast.</div>;
  const top = Math.max(...Object.values(p.results));
  const winners = p.options.filter((_, i) => p.results[i] === top).map((o) => o.title);
  return <div className="st-help">{winners.length > 1 ? 'Tie' : 'Winner'}: {winners.join(' / ')} ({top} of {plural(total, 'vote')})</div>;
}

export default function VoteManager() {
  const [polls, setPolls] = useState(null);
  const [msg, setMsg] = useState(null);
  const [editing, setEditing] = useState(null);
  const [count, setCount] = useState(null); // votes so far in the open ballot

  async function load() {
    const { data, error } = await supabase.from('polls').select('*').order('month', { ascending: false });
    if (error) { setMsg({ kind: 'err', text: error.message }); setPolls([]); return; }
    setPolls(data);
    setCount(null);
    const open = data.find((p) => p.status === 'open');
    if (open) liveVotes(open.month).then((t) => setCount(sum(t))).catch(() => {});
  }
  useEffect(() => { load(); }, []);

  if (!polls) return <div className="st-card">Loading…</div>;
  const usedMonths = polls.map((p) => p.month);
  const openPoll = polls.find((p) => p.status === 'open');

  function start(status) {
    let month = addMonths(today().slice(0, 7), status === 'closed' ? -1 : 0);
    while (usedMonths.includes(month)) month = addMonths(month, status === 'closed' ? -1 : 1);
    setMsg(null);
    setEditing({ id: null, month, question: QUESTION, status, options: [], results: null, body: '', opens_on: '', closes_on: '',
      ...(status === 'draft' && monthDates(month)) });
  }
  function edit(p) {
    setMsg(null);
    setEditing({ ...p, opens_on: p.opens_on || '', closes_on: p.closes_on || '',
      options: (p.options || []).map((o) => ({ ...EMPTY_STUDY, ...o })) });
  }
  async function remove(p) {
    if (!window.confirm(`Delete the ${monthName(p.month)} vote${['open', 'closed'].includes(p.status) ? ' and its votes' : ''}? This cannot be undone.`)) return;
    const { data, error } = await supabase.from('polls').delete().eq('id', p.id).select('id');
    setMsg(error || !data?.length ? { kind: 'err', text: error?.message || 'Nothing was deleted. Reload the page.' }
      : { kind: 'ok', text: `Deleted the ${monthName(p.month)} vote.` });
    load();
  }

  if (editing) {
    return <VoteEditor initial={editing} usedMonths={usedMonths} openPoll={openPoll}
      onBack={() => { if (confirmLeave()) setEditing(null); }}
      onDone={(m) => { setEditing(null); setMsg(m); load(); }} />;
  }

  const groups = [
    { title: 'Open now', rows: polls.filter((p) => p.status === 'open'), empty: 'No vote is open.' },
    { title: 'Coming up', rows: polls.filter((p) => p.status === 'draft' || p.status === 'scheduled').reverse(), empty: 'Nothing is planned. Create next month’s vote.' },
    { title: 'Past votes', rows: polls.filter((p) => p.status === 'closed'), empty: 'No past votes.' },
  ];
  return (
    <div>
      <div className="st-toolbar" style={{ marginBottom: '1rem' }}>
        <div className="st-spacer" />
        <button className="st-btn" onClick={() => start('closed')}>Add a past result</button>
        <button className="st-btn primary" data-tour="new-poll" onClick={() => start('draft')}>+ New vote</button>
      </div>
      <div role="status">{msg && <div className={`st-note ${msg.kind}`}>{msg.text}</div>}</div>
      {groups.map((g) => (
        <div key={g.title} className="st-card">
          <h2 className="st-h2">{g.title}</h2>
          {g.rows.length === 0 && <div className="st-help">{g.empty}</div>}
          {g.rows.map((p) => (
            <div key={p.id} className="st-list-item" style={{ cursor: 'default', gap: '.8rem' }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600 }}>{monthName(p.month)}</div>
                {p.status === 'closed' ? <Result p={p} /> : (
                  <div className="st-help">
                    {p.options.length === 1 ? '1 study' : `${p.options.length} studies`}
                    {p.status === 'open' && count !== null && ` · ${plural(count, 'vote')} so far`}
                    {p.status === 'scheduled' && ` · opens ${dayName(p.opens_on)}`}
                    {p.status !== 'draft' && (p.closes_on ? ` · closes after ${dayName(p.closes_on)}` : ' · no closing date')}
                  </div>
                )}
              </div>
              <span className={`st-badge ${STATUS[p.status].badge}`}>{STATUS[p.status].label}</span>
              <button className="st-btn" aria-label={`Edit ${monthName(p.month)}`} onClick={() => edit(p)}>Edit</button>
              <button className="st-btn danger" aria-label={`Delete ${monthName(p.month)}`} onClick={() => remove(p)}>Delete</button>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
