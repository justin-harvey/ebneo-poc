// Search + citation metadata for one commentary page (go-live item "Search & citation metadata",
// roadmap M9 + the per-page half of M14). Produces:
//   - Google Scholar / Highwire `citation_*` meta tags for the EBNEO commentary itself
//   - a ScholarlyArticle + BreadcrumbList JSON-LD graph
//   - a page-specific meta description
// The DOI/PMID in the front-matter and "## Citation" section identify the STUDY being reviewed,
// not the commentary. They are deliberately NOT emitted as citation_doi/citation_pmid (Scholar
// would merge the commentary into the original paper); they go into JSON-LD `about` instead.
import { parseReviewers } from './reviewers.mjs';

const PUBLISHER = 'International Society for Evidence-Based Neonatology (EBNEO)';
const INSTITUTION = /hospital|univers|institut|centre|center|school|college|trust|infirmary|clinic/i;

function section(body, heading) {
  const re = new RegExp(`^##\\s+${heading}\\s*\\n([\\s\\S]*?)(?=^##\\s|(?![\\s\\S]))`, 'im');
  const m = re.exec(body ?? '');
  return m ? m[1].trim() : '';
}

/** Markdown -> single-line plain text. */
function plain(md) {
  return md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/[*_`#>]/g, '')
    .replace(/\\/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function truncate(s, n) {
  if (s.length <= n) return s;
  const cut = s.slice(0, n - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), n * 0.6)).replace(/[\s,;:.]+$/, '')}…`;
}

/** DOI + PMID of the reviewed study: front-matter first, then the Citation section text. */
export function studyIdentifiers(data, body) {
  const cite = section(body, 'Citation');
  const doi = (data.doi || (/\b(10\.\d{4,9}\/[^\s\])<>,;]+)/.exec(cite)?.[1] ?? ''))
    .replace(/[.)\]]+$/, '');
  const pmid = data.pmid || (/(?:PMID[:\s]*\[?|pubmed(?:\.ncbi\.nlm\.nih\.gov)?\/)(\d{6,9})/i.exec(cite)?.[1] ?? '');
  return { doi, pmid, citation: plain(cite).replace(/\s*PMID:?\s*\d+\s*$/i, '').trim() };
}

export function commentaryMeta({ entry, siteUrl }) {
  const d = entry.data;
  const body = entry.body ?? '';
  const url = `${siteUrl}/${entry.slug}/`;
  const title = d.title;
  const date = d.publish_date ? new Date(d.publish_date) : null;
  const iso = date ? date.toISOString().slice(0, 10) : null;
  const reviewers = parseReviewers(body);
  const { doi, pmid, citation } = studyIdentifiers(d, body);

  // PICO questions read "(P) In infants… (I) does X (C) compared to Y (O) affect Z".
  const question = plain(section(body, 'Question'))
    .replace(/^\(P\)\s*/, '')
    .replace(/[\s,]*\([PICOT]\)\s*/g, ', ');
  const description = truncate(
    question ? `EBNEO commentary. ${question}` : `EBNEO evidence-based commentary: ${title}`,
    160,
  );

  // Google Scholar inclusion guidelines: one citation_author per author, date as YYYY/MM/DD.
  const tags = [
    ['citation_title', title],
    ...reviewers.map((r) => ['citation_author', r.name]),
    ...(iso ? [['citation_publication_date', iso.replace(/-/g, '/')], ['citation_online_date', iso.replace(/-/g, '/')]] : []),
    ['citation_publisher', PUBLISHER],
    ['citation_language', 'en'],
    ['citation_abstract_html_url', url],
    ['citation_fulltext_html_url', url],
    ...(d.investigation ? [['citation_keywords', `${d.investigation}; neonatology; evidence-based medicine`]] : []),
    ...(iso ? [['article:published_time', iso, 'property']] : []),
    ...(d.investigation ? [['article:section', d.investigation, 'property']] : []),
  ].map(([name, content, attr = 'name']) => ({ attr, name, content }));

  const study = (doi || pmid || citation)
    ? {
        '@type': 'ScholarlyArticle',
        ...(citation && { description: citation }),
        ...(doi && { '@id': `https://doi.org/${doi}` }),
        sameAs: [doi && `https://doi.org/${doi}`, pmid && `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`].filter(Boolean),
        identifier: [
          doi && { '@type': 'PropertyValue', propertyID: 'DOI', value: doi },
          pmid && { '@type': 'PropertyValue', propertyID: 'PMID', value: pmid },
        ].filter(Boolean),
      }
    : null;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ScholarlyArticle',
        '@id': `${url}#article`,
        headline: truncate(title, 110),
        name: title,
        genre: 'Evidence-based commentary',
        description,
        url,
        mainEntityOfPage: url,
        inLanguage: 'en',
        ...(iso && { datePublished: iso }),
        ...(d.investigation && { articleSection: d.investigation }),
        author: reviewers.map((r) => {
          const inst = r.affiliation.find((a) => INSTITUTION.test(a));
          return {
            '@type': 'Person',
            name: r.name,
            ...(inst && { affiliation: { '@type': 'Organization', name: inst.replace(/[.,;\s]+$/, '') } }),
          };
        }),
        publisher: { '@id': `${siteUrl}/#organization` },
        isPartOf: { '@id': `${siteUrl}/#website` },
        image: `${siteUrl}/img/ebneo-logo.png`,
        ...(study && { about: study, citation: study['@id'] ?? study }),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${siteUrl}/` },
          { '@type': 'ListItem', position: 2, name: 'Reviews', item: `${siteUrl}/reviews/` },
          { '@type': 'ListItem', position: 3, name: title, item: url },
        ],
      },
    ],
  };

  return { tags, jsonLd, description, url, reviewers };
}
