// Studio > Articles: the articles EBNEO posts each month, shown on /articles/.
// All months are one document (site_content 'articles', migration 0011), saved in one go.
import React, { useEffect, useState } from 'react';
import { articlesProblem, cleanArticles } from '../../lib/articles.mjs';
import { loadContent, saveContent } from './siteContent.js';
import { addMonths, EMPTY_STUDY, monthName, StudyFields, StudyFinder, today } from './studies.jsx';
import { confirmLeave, SaveBar, snap, useUnsavedGuard } from './ui.jsx';

const MONTHS_BACK = 60;
const toList = (byMonth) => cleanArticles({ months: Object.entries(byMonth).map(([month, studies]) => ({ month, studies })) });

export default function ArticleManager() {
  const thisMonth = today().slice(0, 7);
  const [byMonth, setByMonth] = useState(null); // { '2026-12': [study] }
  const [saved, setSaved] = useState(null); // { snap, updated_at }
  const [month, setMonth] = useState(thisMonth);
  const [msg, setMsg] = useState(null);
  const [saving, setSaving] = useState(false);

  const dirty = Boolean(byMonth && saved) && snap(toList(byMonth)) !== saved.snap;
  useUnsavedGuard('articles', dirty);

  function show(row) {
    const { months } = cleanArticles(row.content);
    setByMonth(Object.fromEntries(months.map((m) => [m.month, m.studies])));
    setSaved({ snap: snap({ months }), updated_at: row.updated_at });
  }
  const load = () => loadContent('articles').then(show, (e) => setMsg({ kind: 'err', text: e.message }));
  useEffect(() => { load(); }, []);

  async function save() {
    const list = toList(byMonth);
    const problem = articlesProblem(list, monthName);
    if (problem) { setMsg({ kind: 'err', text: problem }); return; }
    setSaving(true); setMsg(null);
    try {
      show(await saveContent('articles', list, saved.updated_at));
      setMsg({ kind: 'ok', text: 'Saved. The Articles page updates in a minute or two.' });
    } catch (e) {
      setMsg({ kind: 'err', text: e.message });
    }
    setSaving(false);
  }

  function undo() {
    if (!confirmLeave()) return;
    setMsg(null);
    load();
  }

  if (!byMonth) return msg ? <div className={`st-note ${msg.kind}`}>{msg.text}</div> : <div className="st-card">Loading…</div>;

  const studies = byMonth[month] || [];
  const change = (make) => { setMsg(null); setByMonth((all) => ({ ...all, [month]: make(all[month] || []) })); };
  const swap = (i, j) => change((list) => { const l = [...list]; [l[i], l[j]] = [l[j], l[i]]; return l; });
  // Next month, the last five years, and any older month already in use.
  const months = [...new Set([
    ...Array.from({ length: MONTHS_BACK + 2 }, (_, i) => addMonths(thisMonth, 1 - i)), ...Object.keys(byMonth),
  ])].sort().reverse();

  return (
    <div>
      <div className="st-note info" style={{ marginTop: 0 }} data-tour="articles">
        <b>The articles EBNEO posts each month.</b> They stay on the Articles page (/articles) for good, by year and month. The page joins
        the website’s menu once the first article is saved. If EBNEO has reviewed an article, a link to the review is added by itself.
      </div>
      <SaveBar dirty={dirty} saving={saving} onSave={save} onUndo={undo} msg={msg}>
        <a className="st-link" href="/articles/" target="_blank" rel="noopener">See the page</a>
      </SaveBar>
      <fieldset disabled={saving} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
        <div className="st-card">
          <label className="st-label" htmlFor="articles-month" style={{ marginTop: 0 }}>Month</label>
          <select id="articles-month" className="st-select" value={month} onChange={(e) => setMonth(e.target.value)}>
            {months.map((m) => <option key={m} value={m}>{monthName(m)}{byMonth[m]?.length ? ` (${byMonth[m].length})` : ''}</option>)}
          </select>
          <p className="st-help">You can fill in several months before saving.</p>
        </div>
        <div className="st-card">
          <h2 className="st-h2">{monthName(month)}: {studies.length === 1 ? '1 article' : `${studies.length} articles`}</h2>
          <StudyFinder taken={studies.map((s) => s.url)} onAdd={(s) => change((list) => [...list, { ...EMPTY_STUDY, ...s }])} />
          {studies.map((s, i) => (
            <div key={i} className="st-study">
              <div className="st-member-move">
                <span className="st-pos">#{i + 1}</span>
                <button className="st-btn" aria-label={`Move article ${i + 1} up`} disabled={i === 0} onClick={() => swap(i, i - 1)}>↑</button>
                <button className="st-btn" aria-label={`Move article ${i + 1} down`} disabled={i === studies.length - 1} onClick={() => swap(i, i + 1)}>↓</button>
              </div>
              <div className="st-member-fields">
                <StudyFields study={s} onChange={(k, v) => change((list) => list.map((x, j) => (j === i ? { ...x, [k]: v } : x)))} />
                <button className="st-btn danger" style={{ marginTop: '.6rem' }} aria-label={`Remove article ${i + 1}`}
                  onClick={() => change((list) => list.filter((_, j) => j !== i))}>Remove</button>
              </div>
            </div>
          ))}
          <button className="st-btn" style={{ marginTop: '.8rem' }} onClick={() => change((list) => [...list, EMPTY_STUDY])}>+ Add an article by hand</button>
        </div>
      </fieldset>
    </div>
  );
}
