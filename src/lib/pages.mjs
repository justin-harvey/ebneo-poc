// The website's own text (src/data/pageText.mjs) with editors' changes on top.
// Used by the build and by Studio, so the preview matches the site.
import { Marked } from 'marked';
import { PAGES } from '../data/pageText.mjs';

export const dbKey = (key) => `page-${key}`;

const escape = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Web, email and same-site addresses only. '' for anything else.
export function safeHref(href) {
  const s = String(href ?? '').trim();
  if (/^www\./i.test(s)) return `https://${s}`;
  return /^(https?:\/\/|mailto:|\/(?![/\\])|#)/i.test(s) ? s : '';
}

function link(renderer, token, className) {
  const inner = renderer.parser.parseInline(token.tokens);
  const href = safeHref(token.href);
  if (!href) return inner;
  return `<a${className ? ` class="${className}"` : ''} href="${escape(href)}"${/^http/i.test(href) ? ' rel="noopener"' : ''}>${inner}</a>`;
}

// Paragraphs, headings, lists, bold, italics and links. HTML is shown as typed, and pictures
// are left out. A link alone in its paragraph becomes a button.
const marked = new Marked({
  breaks: true,
  tokenizer: { code() { return undefined; } }, // indented text is not code
  renderer: {
    html: ({ text }) => escape(text),
    image: ({ text }) => escape(text),
    link(token) { return link(this, token); },
    paragraph(token) {
      const only = token.tokens.length === 1 && token.tokens[0].type === 'link';
      return `<p>${only ? link(this, token.tokens[0], 'btn') : this.parser.parseInline(token.tokens)}</p>\n`;
    },
    heading({ tokens, depth }) {
      const h = Math.min(Math.max(depth, 2), 4); // the page has its own h1
      return `<h${h}>${this.parser.parseInline(tokens)}</h${h}>\n`;
    },
  },
});

export const renderText = (value) => marked.parse(String(value ?? ''));

const pageOf = (key) => {
  const page = PAGES.find((p) => p.key === key);
  if (!page) throw new Error(`Unknown page: ${key}`);
  return page;
};
const tidy = (field, value) => {
  const s = value.replace(/\r\n?/g, '\n').trim();
  return field.kind === 'line' ? s.replace(/\s+/g, ' ') : s;
};

// The full wording of a page: what editors changed, otherwise the original.
export function pageValues(key, changes) {
  return Object.fromEntries(pageOf(key).fields.map((f) => {
    const own = changes && Object.hasOwn(changes, f.name) ? changes[f.name] : undefined;
    const value = typeof own === 'string' ? tidy(f, own) : f.original;
    return [f.name, value || f.optional ? value : f.original];
  }));
}

// Only what differs from the original, which is what the database stores.
export function pageChanges(key, values) {
  const full = pageValues(key, values);
  return Object.fromEntries(pageOf(key).fields
    .filter((f) => full[f.name] !== f.original).map((f) => [f.name, full[f.name]]));
}

// Ready for a template: HTML for 'text', a list for 'items', a string for 'line'.
export function pageContent(key, changes, vars = {}) {
  const values = pageValues(key, changes);
  return Object.fromEntries(pageOf(key).fields.map((f) => {
    const value = values[f.name].replace(/\{(\w+)\}/g, (all, v) => (Object.hasOwn(vars, v) ? String(vars[v]) : all));
    if (f.kind === 'text') return [f.name, value && renderText(value)];
    if (f.kind === 'items') return [f.name, value.split('\n').map((s) => s.trim()).filter(Boolean)];
    return [f.name, value];
  }));
}
