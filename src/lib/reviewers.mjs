// Parse the free-form "## Reviewed By" section of a commentary into structured reviewers.
// The archive was migrated from WordPress, so the block varies a lot: names with titles ("Dr.",
// "A/Prof") or degrees ("MD, PhD"), several names on one line ("A and B", "Dr X, Dr Y"), the role
// on the same line as the name, emails, numbered lists, and shared "All: <affiliation>" footers.
// The parser is deliberately conservative: text only becomes a name if it looks like one, and
// anything else is treated as affiliation. Used for citation_author meta + ScholarlyArticle JSON-LD.
// Validate changes with: node scripts/check-reviewers.mjs

const AFFIL_WORDS = /\b(diseases|studies|doctor|specialty|women|kids|uk|usa|corresponding|kingdom|states|australia|canada|india|egypt|germany|sweden|italy|ireland|zealand|netherlands|pathologist|therapist|physiotherap|institutet|deanery|services|neonatal|dietitian|pharmacist|midwife|hospital|universit|department|dept|division|institut|centre|center|school|college|faculty|clinic|unit|health|medical|medicine|research|foundation|trust|service|program|professor|lecturer|fellow|registrar|consultant|trainee|resident|neonatolog|paediatric|pediatric|nurse|director|chief|head|attending|student|instructor|scientist|physician|specialist|team|section|ministry|laborator|theme|network|nicu|chair|editor|associate|assistant|senior|junior|clinical|postdoc|doctoral|candidate|biostatist|obstetric|gynae|gyneco|epidemiolog|statistic|infirmary|officer|newborn)/i;
// Words that make a two-word capitalised phrase a place, not a person ("North Adelaide").
const PLACE_WORDS = /^(north|south|east|west|northern|southern|new|royal|saint|st|the|united|greater|san|los|las|santa|great)$/i;
const PREFIX = /^(?:(?:dr|prof|professor|a\/prof|assoc\.?\s*prof|assist\.?\s*prof|mr|mrs|ms|miss)\.?\s+)+/i;
const DEGREE_RE = /^(?:md|phd|mbbs|mbchb|mbbch|mb|bs|bm|bch|frcpc|fracp|frcpch|mrcpch|frcp|mrcp|facp|faap|fase|mph|msc|ms|bsc|ma|mba|dm|dch|mrcs|rn|nnp|np|dphil|ccfp|fcps|mrcpi|frcpi|fcpaed|mmed|do|dnb|dcp|fhea|edd|pgdip|pgcert|mmsc|cct|fmh|scd|dsc|mdcm|bmedsci|bpharm|jr|sr|ii|iii|dr|prof|hons|msce|mscs|mas|mspH|pharmd|bcpps|bphysio|bsppath|dpt|bmbs|bmedsc|fasp|fnnp|ibclc|frcog|mrcog|mmed|mclinepi|ms|dnp|aprn|crnp|fwacp|msph)$/i;
// Role words that may follow a name in "Name, Role" lines (countries excluded on purpose).
const ROLE_WORDS = /\b(professor|lecturer|fellow|registrar|consultant|trainee|resident|neonatolog|pediatrician|paediatrician|nurse|director|chief|head|attending|student|instructor|scientist|physician|specialist|doctor|officer|physiotherap|therapist|pathologist|pharmacist|dietitian|midwife|research|clinical|senior|junior|associate|assistant)/i;
const isDegree = (w) => w.split('/').every((d) => DEGREE_RE.test(d.replace(/[.;]/g, '')));
const NAME_TOKEN = /^(?:[A-ZÀ-ÖØ-Þ][\p{L}'’.-]*|van|von|de|der|den|da|di|del|la|le|el|al|ter|ten|bin|ibn)$/u;

function clean(line) {
  return line
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1') // markdown links -> text
    .replace(/\\/g, '')
    .replace(/[*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Returns a cleaned display name for one fragment, or null if it does not look like a person. */
export function asName(raw) {
  let s = clean(raw)
    .replace(/\([^)]*\)/g, ' ')        // "(Assistant Professor)", "(1)", "(Hons)"
    .replace(/;/g, ',')                 // "Name; MBBCh, FWACP"
    .replace(/^\d+\.?\s+/, '')          // "1. Name"
    .replace(/[;:.,\s]+$/, '')
    .trim();
  if (!s || s.length > 70) return null;
  if (/[@:;\d]|https?\//i.test(s.replace(/(?<=\p{L})\d+\b/gu, ''))) return null; // allow "Rao1" footnotes only
  s = s.replace(/(?<=\p{L})\d+\b/gu, '');
  if (/^(and|&|all)\b/i.test(s)) return null;
  // "Clyde J. Wright, MD, PhD": every clause after the first comma must be degrees.
  const clauses = s.split(',').map((c) => c.trim()).filter(Boolean);
  if (clauses.slice(1).some((c) => !c.split(/\s+/).every(isDegree))) return null;
  s = clauses[0].replace(PREFIX, '');
  let words = s.split(/\s+/).map((w) => (/^[A-Z]\.$/.test(w) ? w : w.replace(/[.,;]+$/, '')));
  while (words.length > 2 && isDegree(words[words.length - 1])) words.pop();
  if (words.length && /^[A-Z]{2,}$/.test(words[0])) return null; // "JIPMER Puducherry", "SAHMRI ..." 
  if (AFFIL_WORDS.test(words.join(' '))) return null;
  if (words.length < 2 || words.length > 5) return null;
  if (words.some((w) => PLACE_WORDS.test(w))) return null;
  if (!words.every((w) => NAME_TOKEN.test(w))) return null;
  if (words.every((w) => w === w.toUpperCase())) return null; // ALL-CAPS headings
  return words.join(' ');
}

/**
 * Split one line into leading person names + leftover affiliation text.
 * "Dr X, Neonatal Fellow" -> names [X], rest "Neonatal Fellow"; "A, MD PhD and B, MD" -> [A, B].
 */
function splitLine(line) {
  const whole = asName(line);
  if (whole) return { names: [whole], rest: '' };
  const body = line.replace(/^name\s*,\s*title\s*:\s*/i, '');
  const segs = body.split(/\s*(?:,|;|\band\b|&|\s[–—-]\s)\s*/).filter(Boolean);
  const names = [];
  let i = 0;
  for (; i < segs.length; i++) {
    const seg = segs[i].replace(/\([^)]*\)/g, ' ').trim();
    if (!seg) continue;
    if (names.length && seg.split(/\s+/).every(isDegree)) continue; // degrees after a name
    const n = asName(seg);
    if (!n) break;
    names.push(n);
  }
  if (!names.length) return { names: [], rest: line };
  // Guard against "Little Rock, AR": a split line only counts if what follows the names is
  // nothing, a degree, or a role ("Neonatal Fellow"), never a bare place or unit.
  const next = segs.slice(i).find((x) => x.trim());
  if (next && !ROLE_WORDS.test(next) && !next.split(/\s+/).every(isDegree) && !/^(md|phd|mbbs)\b/i.test(next)) {
    return { names: [], rest: line };
  }
  // Leftover text after "Name, MD PhD. Role." style lines.
  const rest = segs.slice(i).join(', ').replace(/^[^A-Za-z]*(?:[A-Z]{2,}\s*)*\.\s*/, '').trim();
  return { names, rest };
}

/** Extract the raw "Reviewed By" (or fallback "Authors") block from a commentary's markdown body. */
export function reviewedByBlock(body) {
  const m = /^##\s+Reviewed By\s*\n([\s\S]*?)(?=^##\s|(?![\s\S]))/im.exec(body ?? '');
  if (m) return m[1].trim();
  const alt = /^#{2,3}\s+\*{0,2}Authors:?\*{0,2}\s*\n([\s\S]*?)(?=^#{2,3}\s|^Corresponding\s+Author\b|^\*{0,2}Type of investigation\b|(?![\s\S]))/im.exec(body ?? '');
  return alt ? alt[1].trim() : '';
}

/**
 * Parse reviewers: [{ name, affiliation: string[] }]. Affiliation lines drop emails/links.
 * A trailing "All: X" line is applied to every reviewer; parsing stops at a sub-heading
 * (e.g. "### Corresponding author") so contact blocks are not re-read as authors.
 */
export function parseReviewers(body) {
  const block = reviewedByBlock(body);
  if (!block) return [];
  const people = [];
  let shared = null;
  for (const rawLine of block.split('\n')) {
    if (/^\s*#/.test(rawLine)) break;
    const line = clean(rawLine);
    if (!line) continue;
    const all = /^all\s*:\s*(.+)$/i.exec(line);
    if (all) { shared = all[1].trim(); continue; }
    if (/^(corresponding|email|e-mail|telephone|tel|phone)\b/i.test(line)) continue;
    const { names, rest } = splitLine(line);
    for (const name of names) people.push({ name, affiliation: [] });
    const text = (names.length ? rest : line).replace(/^(?:institution|affiliations?)\s*:\s*/i, '').trim();
    if (!text || !people.length) continue;
    if (/@|https?:\/\//i.test(text)) continue; // emails, urls
    people[people.length - 1].affiliation.push(text);
  }
  if (shared) for (const p of people) if (!p.affiliation.length) p.affiliation.push(shared);
  // Shared trailing affiliation ("A and B \n Hospital") belongs to everyone on that line.
  for (let i = people.length - 2; i >= 0; i--) {
    if (!people[i].affiliation.length) people[i].affiliation = [...people[i + 1].affiliation];
  }
  const seen = new Set();
  return people.filter((p) => (seen.has(p.name) ? false : seen.add(p.name)));
}
