// Months and studies, shared by the Articles and Votes tabs.
import React, { useEffect, useState } from 'react';
import { cleanArticles, MONTH_RE, STUDY_FIELDS } from '../../lib/articles.mjs';
import { findStudies } from '../../lib/pubmed.mjs';
import { loadContent } from './siteContent.js';
import { Field } from './ui.jsx';

export const EMPTY_STUDY = Object.fromEntries(STUDY_FIELDS.map((k) => [k, '']));

export const today = () => new Date().toISOString().slice(0, 10); // UTC, like the database
export const addMonths = (month, n) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};
const say = (value, options) => new Date(value).toLocaleDateString('en-US', { timeZone: 'UTC', ...options });
export const monthName = (m) => (MONTH_RE.test(m) ? say(`${m}-01`, { month: 'long', year: 'numeric' }) : 'No month');
export const dayName = (d) => say(d, { day: 'numeric', month: 'long', year: 'numeric' });

function FoundStudy({ s, added, onAdd }) {
  return (
    <div className="st-found">
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 600 }}>{s.title}</div>
        <div className="st-help">
          {[s.authors, s.journal, s.date].filter(Boolean).join(' · ')} ·{' '}
          <a className="st-link" href={s.url} target="_blank" rel="noopener">Open the study</a>
        </div>
      </div>
      <button className="st-btn" disabled={added} onClick={() => onAdd(s)}>{added ? 'Added' : '+ Add'}</button>
    </div>
  );
}

export function StudyFinder({ onAdd, taken }) {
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
      {found?.map((s) => <FoundStudy key={s.url} s={s} added={taken.includes(s.url)} onAdd={onAdd} />)}
    </div>
  );
}

// Picks studies for a vote from the Articles tab. Shows nothing while there are no articles.
export function ArticlePicker({ month, onAdd, taken }) {
  const [months, setMonths] = useState([]);
  const [chosen, setChosen] = useState('');
  useEffect(() => {
    // Only a shortcut, so a failure to load just leaves the PubMed search.
    loadContent('articles').then((row) => setMonths(cleanArticles(row.content).months), () => {});
  }, []);
  if (!months.length) return null;
  const list = months.find((m) => m.month === (chosen || month)) || months[0];
  return (
    <div className="st-card" style={{ background: '#f8fafc' }}>
      <label className="st-label" htmlFor="article-month" style={{ marginTop: 0 }}>Choose from the monthly articles</label>
      <select id="article-month" className="st-select" value={list.month} onChange={(e) => setChosen(e.target.value)}>
        {months.map((m) => <option key={m.month} value={m.month}>{monthName(m.month)} ({m.studies.length})</option>)}
      </select>
      {list.studies.map((s) => <FoundStudy key={s.url} s={s} added={taken.includes(s.url)} onAdd={onAdd} />)}
    </div>
  );
}

export function StudyFields({ study, onChange }) {
  return (
    <>
      <Field label="Title" value={study.title} onChange={(v) => onChange('title', v)} />
      <div className="st-row3">
        <Field label="Authors" value={study.authors} onChange={(v) => onChange('authors', v)} />
        <Field label="Journal" value={study.journal} onChange={(v) => onChange('journal', v)} />
        <Field label="Date" value={study.date} onChange={(v) => onChange('date', v)} />
      </div>
      <Field label="Link to the study" value={study.url} onChange={(v) => onChange('url', v)} placeholder="https://" />
    </>
  );
}
