// Shared pieces of Studio's screens.
import React, { useEffect, useId } from 'react';

// ---------------------------------------------------------------------------
// Unsaved-changes guard. Each editing view registers whether it has unsaved
// edits; navigation inside Studio (tabs, Back buttons, Guide, Sign out) asks
// confirmLeave() first, and closing/reloading the browser tab gets the
// browser's own "Leave site?" prompt.
// ---------------------------------------------------------------------------
export const dirtyViews = new Set();

function onBeforeUnload(e) {
  if (dirtyViews.size === 0) return;
  e.preventDefault();
  e.returnValue = '';
}
if (typeof window !== 'undefined') window.addEventListener('beforeunload', onBeforeUnload);

export function useUnsavedGuard(key, isDirty) {
  useEffect(() => {
    if (isDirty) dirtyViews.add(key); else dirtyViews.delete(key);
    return () => { dirtyViews.delete(key); };
  }, [key, isDirty]);
}

export function confirmLeave() {
  if (dirtyViews.size === 0) return true;
  const ok = window.confirm('You have unsaved changes. Leave without saving them?');
  if (ok) dirtyViews.clear();
  return ok;
}

// Stable comparison of an editable row against its last-saved snapshot.
export const snap = (v) => JSON.stringify(v ?? null);

export const BRAND_GREEN = '#70b030';
export const BRAND_BLUE = '#0070c0';

// A small "?" badge with a hover/focus tooltip. Dependency-free; used inline next
// to tab labels and non-obvious fields. tabIndex=-1 when nested inside another
// focusable control (the tabs), so it doesn't add a second tab stop.
export function Info({ text, tabIndex = 0 }) {
  return (
    <span className="st-info" tabIndex={tabIndex} role="img" aria-label={`Help: ${text}`}>
      ?<span className="st-tip">{text}</span>
    </span>
  );
}

export function Field({ label, value, onChange, type = 'text', placeholder, list, help, info }) {
  const id = useId();
  return (
    <div>
      <label className="st-label" htmlFor={id}>{label}{info && <Info text={info} />}</label>
      <input
        id={id} className="st-input" type={type} list={list} value={value ?? ''}
        placeholder={placeholder} onChange={(e) => onChange(e.target.value)}
      />
      {help && <p className="st-help">{help}</p>}
    </div>
  );
}

// Save and undo for a tab that saves as one document. `children` go on the right.
export function SaveBar({ dirty, saving, onSave, onUndo, msg, children, ...rest }) {
  return (
    <div className="st-card st-savebar" {...rest}>
      <div className="st-toolbar">
        <button className="st-btn primary" onClick={onSave} disabled={!dirty || saving}>{saving ? 'Saving…' : 'Save'}</button>
        <button className="st-btn" onClick={onUndo} disabled={!dirty || saving}>Undo my changes</button>
        <span className="st-help" style={dirty ? { color: '#b45309', fontWeight: 600 } : undefined}>
          {dirty ? 'Unsaved changes' : 'Everything is saved'}
        </span>
        <div className="st-spacer" />
        {children}
      </div>
      <div role="status">{msg && <div className={`st-note ${msg.kind}`} style={{ marginBottom: 0 }}>{msg.text}</div>}</div>
    </div>
  );
}
