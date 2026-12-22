// Looks up studies in PubMed's free public service, for the vote builder in Studio.
const API = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/';

/** What the editor typed: { id } for a PMID or PubMed link, otherwise { term } to search for. */
export function parseQuery(text) {
  const s = String(text ?? '').trim();
  const id = /^(?:PMID:?\s*)?(\d{5,9})$/i.exec(s) || /pubmed(?:\.ncbi\.nlm\.nih\.gov|\/)\/?(\d{5,9})/i.exec(s);
  if (id) return { id: id[1] };
  let plain = s;
  try { plain = decodeURIComponent(s); } catch { /* not an encoded link */ }
  const doi = /\b(10\.\d{4,9}\/[^\s?#]+)/.exec(plain);
  if (doi) return { term: `"${doi[1].replace(/[.,;)]+$/, '')}"[doi]` };
  return { term: s };
}

// Titles can carry markup such as <i> or &lt;0.05. Keep the text only.
function plainText(html) {
  const s = String(html ?? '');
  const decode = (t) => t.replace(/&(lt|gt|quot|amp|#39);/g, (_, e) => ({ lt: '<', gt: '>', quot: '"', amp: '&', '#39': "'" }[e]));
  return decode(decode(s).replace(/<\/?(i|b|em|strong|sub|sup|u)>/gi, '')).trim();
}

/** A PubMed summary record in the shape a ballot stores. */
export function toStudy(r) {
  const names = (r.authors || []).filter((a) => a.authtype === 'Author').map((a) => a.name);
  return {
    title: plainText(r.title).replace(/\.$/, ''),
    authors: names.length > 1 ? `${names[0]}, et al.` : names[0] || '',
    journal: r.source || '',
    date: r.pubdate || '',
    url: `https://pubmed.ncbi.nlm.nih.gov/${r.uid}/`,
  };
}

async function get(tool, params) {
  const res = await fetch(`${API}${tool}.fcgi?${new URLSearchParams({ db: 'pubmed', retmode: 'json', ...params })}`,
    { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(res.status === 429 ? 'PubMed is busy. Wait a few seconds and try again.' : 'PubMed did not answer. Try again in a moment.');
  return res.json();
}

/** Up to 10 matching studies, best match first. */
export async function findStudies(text) {
  const { id, term } = parseQuery(text);
  let ids = id ? [id] : [];
  if (term) ids = (await get('esearch', { term, retmax: '10', sort: 'relevance' })).esearchresult?.idlist || [];
  if (!ids.length) return [];
  const { result } = await get('esummary', { id: ids.join(',') });
  return ids.map((i) => result?.[i]).filter((r) => r && !r.error && r.title).map(toStudy);
}
