// Studio > Pages: the website's own text. The fields and their original wording come from
// src/data/pageText.mjs; the database stores only what has been changed.
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import DOMPurify from 'dompurify';
import { PAGES } from '../../data/pageText.mjs';
import { dbKey, pageChanges, pageValues, renderText } from '../../lib/pages.mjs';
import { loadContent, saveContent } from './siteContent.js';
import { confirmLeave, Info, snap, useUnsavedGuard } from './ui.jsx';

const FORMAT_HELP = 'Leave an empty line between paragraphs. A link on its own line, with empty lines around it, becomes a button.';

function FormatButtons({ area, onChange }) {
  function edit(make) {
    const el = area.current;
    const { selectionStart: a, selectionEnd: b, value } = el;
    const { text, from, to } = make(value.slice(a, b), value.slice(0, a));
    onChange(value.slice(0, a) + text + value.slice(b));
    // After React has put the new text in the box, select the part to type over.
    setTimeout(() => { el.focus(); el.setSelectionRange(a + from, a + to); }, 0);
  }
  const bold = (s) => { const t = s || 'bold text'; return { text: `**${t}**`, from: 2, to: 2 + t.length }; };
  const link = (s) => {
    const t = s || 'link text';
    const start = t.length + 3;
    return { text: `[${t}](https://)`, from: start, to: start + 8 };
  };
  const block = (mark, sample) => (s, before) => {
    const gap = !before || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
    const text = gap + (s || sample).split('\n').map((l) => (l.trim() ? mark + l : l)).join('\n');
    return { text, from: gap.length + mark.length, to: text.length };
  };
  return (
    <div className="st-toolbar" style={{ marginBottom: '.3rem' }}>
      <button type="button" className="st-btn" onClick={() => edit(bold)}><b>Bold</b></button>
      <button type="button" className="st-btn" onClick={() => edit(link)}>Link</button>
      <button type="button" className="st-btn" onClick={() => edit(block('- ', 'list item'))}>• List</button>
      <button type="button" className="st-btn" onClick={() => edit(block('## ', 'Heading'))}>Heading</button>
    </div>
  );
}

function TextField({ field, value, onChange }) {
  const id = useId();
  const area = useRef(null);
  const html = useMemo(() => (field.kind === 'text' ? DOMPurify.sanitize(renderText(value)) : ''), [field.kind, value]);
  const help = [
    field.kind === 'items' && 'One per line.',
    field.kind === 'text' && FORMAT_HELP,
    field.help,
    field.original.includes('{count}') && '{count} is replaced by the number of reviews.',
    field.optional ? 'Leave empty to hide it.' : 'If you leave this empty, the original wording comes back.',
  ].filter(Boolean).join(' ');
  const rows = Math.min(26, Math.max(field.kind === 'items' ? 5 : 4, Math.ceil(value.length / 80) + value.split('\n').length));

  return (
    <div className="st-card">
      <div className="st-toolbar">
        <label className="st-label" htmlFor={id} style={{ margin: 0 }}>{field.label}<Info text={help} /></label>
        <div className="st-spacer" />
        {value !== field.original && (
          <button type="button" className="st-btn" onClick={() => onChange(field.original)}
            aria-label={`Use the original wording for ${field.label}`}>Use the original wording</button>
        )}
      </div>
      <div style={{ marginTop: '.5rem' }}>
        {field.kind === 'line' && (
          <input id={id} className="st-input" value={value} onChange={(e) => onChange(e.target.value)} />
        )}
        {field.kind !== 'line' && (
          <>
            {field.kind === 'text' && <FormatButtons area={area} onChange={onChange} />}
            <textarea id={id} ref={area} className="st-input" rows={rows} style={{ lineHeight: 1.5, resize: 'vertical' }}
              value={value} onChange={(e) => onChange(e.target.value)} />
          </>
        )}
      </div>
      {field.kind === 'text' && (
        <>
          <p className="st-help" style={{ margin: '.6rem 0 .2rem' }}>Preview</p>
          <div className="st-preview" style={{ maxHeight: 320 }} dangerouslySetInnerHTML={{ __html: html }}
            onClick={(e) => { if (e.target.closest('a')) e.preventDefault(); }} />
        </>
      )}
    </div>
  );
}

function PageEditor({ page }) {
  const [values, setValues] = useState(null);
  const [saved, setSaved] = useState(null); // { snap, updated_at }
  const [msg, setMsg] = useState(null);
  const [saving, setSaving] = useState(false);

  // Compared by meaning, so typing something and putting it back is not a change.
  const now = values && snap(pageChanges(page.key, values));
  const dirty = Boolean(values && saved) && now !== saved.snap;
  useUnsavedGuard('pages', dirty);

  function show(row) {
    const v = pageValues(page.key, row.content);
    setValues(v);
    setSaved({ snap: snap(pageChanges(page.key, v)), updated_at: row.updated_at });
  }
  const load = () => loadContent(dbKey(page.key)).then(show, (e) => setMsg({ kind: 'err', text: e.message }));
  useEffect(() => { load(); }, []);

  async function save() {
    setSaving(true); setMsg(null);
    try {
      show(await saveContent(dbKey(page.key), pageChanges(page.key, values), saved.updated_at));
      setMsg({ kind: 'ok', text: 'Saved. The website updates in a minute or two.' });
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

  if (!values) return msg ? <div className={`st-note ${msg.kind}`}>{msg.text}</div> : <div className="st-card">Loading…</div>;

  return (
    <div>
      <div className="st-card st-savebar">
        <div className="st-toolbar">
          <button className="st-btn primary" onClick={save} disabled={!dirty || saving}>{saving ? 'Saving…' : 'Save'}</button>
          <button className="st-btn" onClick={undo} disabled={!dirty || saving}>Undo my changes</button>
          <span className="st-help" style={dirty ? { color: '#b45309', fontWeight: 600 } : undefined}>
            {dirty ? 'Unsaved changes' : 'Everything is saved'}
          </span>
          <div className="st-spacer" />
          <a className="st-link" href={page.path} target="_blank" rel="noopener">See the page</a>
        </div>
        <div role="status">{msg && <div className={`st-note ${msg.kind}`} style={{ marginBottom: 0 }}>{msg.text}</div>}</div>
      </div>
      {page.note && <p className="st-help" style={{ margin: '0 0 1rem' }}>{page.note}</p>}
      <fieldset disabled={saving} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
        {page.fields.map((f) => (
          <TextField key={f.name} field={f} value={values[f.name]}
            onChange={(v) => setValues((all) => ({ ...all, [f.name]: v }))} />
        ))}
      </fieldset>
    </div>
  );
}

export default function PagesManager() {
  const [key, setKey] = useState(PAGES[0].key);
  const id = useId();
  return (
    <div>
      <div className="st-note info" style={{ marginTop: 0 }} data-tour="pages">
        <b>Change the wording of the website here.</b> You can change the text but not the design, so you can’t break the layout.
        Button labels and menus are fixed.
      </div>
      <div className="st-card">
        <label className="st-label" htmlFor={id} style={{ marginTop: 0 }}>Which page?</label>
        <select id={id} className="st-select" value={key}
          onChange={(e) => { if (confirmLeave()) setKey(e.target.value); }}>
          {PAGES.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
        </select>
      </div>
      <PageEditor key={key} page={PAGES.find((p) => p.key === key)} />
    </div>
  );
}
