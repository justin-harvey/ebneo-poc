// Helpers for putting CMS-entered values into HTML safely.

/** JSON for an inline <script>: "<" is escaped so no value can close the tag early. */
export function jsonForScript(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/** webUrl, but '' for a bare home page (e.g. PubMed's), which is a placeholder and not a study. */
export function studyUrl(value) {
  const s = webUrl(value);
  if (!s) return '';
  const u = new URL(s);
  return u.pathname === '/' && !u.search ? '' : s;
}

/** Returns the URL if it is a full http(s) address, otherwise ''. */
export function webUrl(value) {
  const s = String(value ?? '').trim();
  if (!/^https?:\/\//i.test(s)) return '';
  try {
    new URL(s);
    return s;
  } catch {
    return '';
  }
}
