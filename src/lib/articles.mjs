// The monthly articles list. Used by Studio when saving and by the build.
import { studyUrl } from './safeOutput.mjs';

export const MONTH_RE = /^20\d{2}-(0[1-9]|1[0-2])$/;
export const STUDY_FIELDS = ['title', 'authors', 'journal', 'date', 'url'];

const text = (v) => (typeof v === 'string' ? v.trim() : '');
const cleanStudy = (s) => Object.fromEntries(STUDY_FIELDS.map((k) => [k, text(s?.[k])]));

// Newest month first; months without articles are dropped.
export function cleanArticles(content) {
  const months = new Map();
  for (const m of Array.isArray(content?.months) ? content.months : []) {
    if (!MONTH_RE.test(m?.month) || !Array.isArray(m.studies) || !m.studies.length) continue;
    months.set(m.month, [...(months.get(m.month) || []), ...m.studies.map(cleanStudy)]);
  }
  return {
    months: [...months].sort(([a], [b]) => b.localeCompare(a)).map(([month, studies]) => ({ month, studies })),
  };
}

// The first thing an editor must fix before saving, or null.
export function articlesProblem(content, monthName) {
  for (const { month, studies } of cleanArticles(content).months) {
    const seen = new Set();
    for (const s of studies) {
      if (!s.title) return `An article in ${monthName(month)} has no title. Add it, or remove that article.`;
      if (!studyUrl(s.url)) return `“${s.title}” (${monthName(month)}) needs a link that starts with https:// and opens the article itself, not a home page.`;
      if (seen.has(s.url)) return `“${s.title}” is in ${monthName(month)} twice.`;
      seen.add(s.url);
    }
  }
  return null;
}

const pmidKey = (v) => v && `pmid:${v}`;
const doiKey = (v) => v && `doi:${v.toLowerCase()}`;

/** Finds the EBNEO reviews of an article. `reviews`: [{ slug, title, pmid, doi }]; a study can have several. */
export function reviewFinder(reviews) {
  const byId = new Map();
  for (const r of reviews) {
    for (const k of [pmidKey(r.pmid), doiKey(r.doi)].filter(Boolean)) byId.set(k, [...(byId.get(k) || []), r]);
  }
  return (url) => {
    let plain = String(url ?? '');
    try { plain = decodeURIComponent(plain); } catch { /* not an encoded link */ }
    const pmid = /pubmed(?:\.ncbi\.nlm\.nih\.gov)?\/(\d{5,9})/i.exec(plain)?.[1];
    const doi = /\b(10\.\d{4,9}\/[^\s?#]+)/.exec(plain)?.[1].replace(/\/+$/, '');
    return byId.get(pmidKey(pmid)) || byId.get(doiKey(doi)) || [];
  };
}
