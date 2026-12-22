// Studio > People: who is on the Team page, in groups editors can name and order.
// Everything is one document (site_content 'people', migration 0009), saved in one go.
import React, { useEffect, useId, useState } from 'react';
import { supabase } from './supabaseClient.js';
import { cleanPeople, peopleProblem } from '../../lib/people.mjs';
import { confirmLeave, Field, snap, useUnsavedGuard } from './ui.jsx';

let nextId = 0;
const withId = (o) => ({ ...o, id: ++nextId }); // for React only; cleanPeople drops it
const forEditing = (content) => cleanPeople(content).groups.map((g) =>
  withId({ name: g.name, members: g.members.map(withId) }));

function swap(list, i, dir) {
  const next = [...list];
  [next[i], next[i + dir]] = [next[i + dir], next[i]];
  return next;
}

function GroupSelect({ groups, value, onChange }) {
  const id = useId();
  return (
    <div>
      <label className="st-label" htmlFor={id}>Group</label>
      <select id={id} className="st-select" value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {groups.map((g) => <option key={g.id} value={g.id}>{g.name || '(no name yet)'}</option>)}
      </select>
    </div>
  );
}

export default function PeopleManager() {
  const [groups, setGroups] = useState(null);
  const [saved, setSaved] = useState(null); // { snap, updated_at }
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState(null);
  const [saving, setSaving] = useState(false);

  const dirty = Boolean(groups && saved) && snap(groups) !== saved.snap;
  useUnsavedGuard('people', dirty);

  function show(row) {
    const g = forEditing(row.content);
    setGroups(g);
    setSaved({ snap: snap(g), updated_at: row.updated_at });
  }

  async function load() {
    const { data, error } = await supabase.from('site_content')
      .select('content,updated_at').eq('key', 'people').maybeSingle();
    if (error || !data) { setErr(error?.message || 'The list of people could not be found.'); return; }
    show(data);
  }
  useEffect(() => { load(); }, []);

  const setGroup = (id, change) => setGroups((gs) => gs.map((g) => (g.id === id ? { ...g, ...change(g) } : g)));
  const setMember = (gid, id, k, v) => setGroup(gid, (g) => ({
    members: g.members.map((m) => (m.id === id ? { ...m, [k]: v } : m)) }));
  const addPerson = (gid) => setGroup(gid, (g) => ({
    members: [...g.members, withId({ name: '', role: '', aff: '', x: '', linkedin: '' })] }));

  function removeGroup(g) {
    const n = g.members.length;
    if (n && !window.confirm(`Remove “${g.name}” and the ${n === 1 ? 'person' : `${n} people`} in it? To keep them, cancel and move them to another group first.`)) return;
    setGroups((gs) => gs.filter((x) => x.id !== g.id));
  }

  function moveTo(member, from, to) {
    setGroups((gs) => gs.map((g) => {
      if (g.id === from) return { ...g, members: g.members.filter((m) => m.id !== member.id) };
      if (g.id === to) return { ...g, members: [...g.members, member] };
      return g;
    }));
    const target = groups.find((g) => g.id === to);
    setMsg({ kind: 'info', text: `Moved ${member.name || 'this person'} to the end of “${target.name}”. Click Save to keep it.` });
  }

  async function save() {
    const problem = peopleProblem({ groups });
    if (problem) { setMsg({ kind: 'err', text: problem }); return; }
    setSaving(true); setMsg(null);
    // Matching updated_at stops this from overwriting a newer save by somebody else.
    const { data, error } = await supabase.from('site_content')
      .update({ content: cleanPeople({ groups }) })
      .eq('key', 'people').eq('updated_at', saved.updated_at)
      .select('content,updated_at').maybeSingle();
    setSaving(false);
    if (error) { setMsg({ kind: 'err', text: `Not saved: ${error.message}` }); return; }
    if (!data) {
      setMsg({ kind: 'err', text: 'Not saved: someone else has changed this page since you opened it. Note your changes, click “Undo my changes” to load the latest version, then make them again.' });
      return;
    }
    show(data);
    setMsg({ kind: 'ok', text: 'Saved. The Team page updates in a minute or two.' });
  }

  async function undo() {
    if (!confirmLeave()) return;
    setMsg(null);
    await load();
  }

  if (err) return <div className="st-note err">{err}</div>;
  if (!groups) return <div className="st-card">Loading…</div>;

  return (
    <div>
      <div className="st-note info" style={{ marginTop: 0 }} data-tour="people">
        <b>These are the people shown on the Team page (/team).</b> They appear in the groups below, in this order.
        A group with nobody in it stays hidden on the website.
      </div>
      <div className="st-card st-savebar" data-tour="people-save">
        <div className="st-toolbar">
          <button className="st-btn primary" onClick={save} disabled={!dirty || saving}>{saving ? 'Saving…' : 'Save'}</button>
          <button className="st-btn" onClick={undo} disabled={!dirty || saving}>Undo my changes</button>
          <span className="st-help" style={dirty ? { color: '#b45309', fontWeight: 600 } : undefined}>
            {dirty ? 'Unsaved changes' : 'Everything is saved'}
          </span>
          <div className="st-spacer" />
          <button className="st-btn" disabled={saving}
            onClick={() => setGroups((gs) => [...gs, withId({ name: '', members: [] })])}>+ Add group</button>
        </div>
        <div role="status">{msg && <div className={`st-note ${msg.kind}`} style={{ marginBottom: 0 }}>{msg.text}</div>}</div>
      </div>
      <fieldset disabled={saving} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
        {groups.map((g, gi) => (
          <section key={g.id} className="st-card" aria-label={g.name || 'New group'}>
            <Field label="Group name" value={g.name} placeholder="e.g. Contributors"
              onChange={(v) => setGroup(g.id, () => ({ name: v }))} />
            <div className="st-toolbar" style={{ margin: '.6rem 0' }}>
              <button className="st-btn" onClick={() => addPerson(g.id)}>+ Add person</button>
              <span className="st-help">{g.members.length === 1 ? '1 person' : `${g.members.length} people`}</span>
              <div className="st-spacer" />
              <button className="st-btn" disabled={gi === 0} onClick={() => setGroups(swap(groups, gi, -1))}>↑ Move group up</button>
              <button className="st-btn" disabled={gi === groups.length - 1} onClick={() => setGroups(swap(groups, gi, 1))}>↓ Move group down</button>
              <button className="st-btn danger" onClick={() => removeGroup(g)}>Remove group</button>
            </div>
            {g.members.map((m, i) => {
              const who = m.name || 'this person';
              const set = (k) => (v) => setMember(g.id, m.id, k, v);
              return (
                <div key={m.id} className="st-member">
                  <div className="st-member-move">
                    <button className="st-btn" disabled={i === 0} aria-label={`Move ${who} up`}
                      onClick={() => setGroup(g.id, () => ({ members: swap(g.members, i, -1) }))}>↑</button>
                    <span className="st-pos" title="Position in this group">#{i + 1}</span>
                    <button className="st-btn" disabled={i === g.members.length - 1} aria-label={`Move ${who} down`}
                      onClick={() => setGroup(g.id, () => ({ members: swap(g.members, i, 1) }))}>↓</button>
                  </div>
                  <div className="st-member-fields">
                    <div className="st-row3">
                      <Field label="Name" value={m.name} onChange={set('name')} />
                      <Field label="Role or title" value={m.role} onChange={set('role')} placeholder="e.g. Reviews Co-Lead" />
                      <Field label="Affiliation" value={m.aff} onChange={set('aff')} placeholder="Institution, Country" />
                    </div>
                    <div className="st-row3">
                      <Field label="X handle" value={m.x} onChange={set('x')} placeholder="(optional)" />
                      <Field label="LinkedIn" value={m.linkedin} onChange={set('linkedin')} placeholder="Paste their profile address (optional)" />
                      <GroupSelect groups={groups} value={g.id} onChange={(to) => moveTo(m, g.id, to)} />
                    </div>
                    <div className="st-toolbar" style={{ marginTop: '.4rem' }}>
                      <div className="st-spacer" />
                      <button className="st-btn danger" aria-label={`Remove ${who}`}
                        onClick={() => setGroup(g.id, () => ({ members: g.members.filter((x) => x.id !== m.id) }))}>Remove</button>
                    </div>
                  </div>
                </div>
              );
            })}
          </section>
        ))}
      </fieldset>
    </div>
  );
}
