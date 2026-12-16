/**
 * Site Clock: the RFI engine. Pure functions, no Forge calls, so they can be unit-tested with plain Node.
 *
 * 1. refs(text): pulls construction references out of free RFI text:
 *    - spec sections in MasterFormat style ("08 71 00", "087100", "Section 08 71 00.13")
 *    - drawing numbers ("A-301", "S2.01", "FP-201")
 * 2. similar(text, corpus): ranks earlier RFIs that ask the same question.
 *    Score = TF-IDF cosine similarity of the words + 0.25 for every shared spec or drawing reference.
 * 3. addBusinessDays / businessDaysBetween: the contract reply clock, skipping weekends and holidays.
 *
 * No AI here on purpose: every number the panel shows can be traced back to this code.
 */

// MasterFormat section: two-digit division, then two pairs of digits, optional ".nn" suffix.
const SPEC = /\b(?:section\s*)?(\d{2})[\s.]?(\d{2})[\s.]?(\d{2})(?:\.(\d{2}))?\b/gi;
// Drawing number: discipline letter(s) (A architectural, S structural, M mechanical, E electrical, H hydraulic, ...),
// optional dash or space, sheet number, e.g. A-301, S2.01, M-101, H-301.
const DWG = /\b([ACEFGHLMPST]|FP|ID)[-\s]?(\d{1,2})[.-]?(\d{2,3})\b/g;

/** Extract spec-section and drawing references from text. Returns { spec: [...], dwg: [...] }. */
export function refs(text = '') {
  const spec = new Set();
  const dwg = new Set();
  for (const m of text.matchAll(SPEC)) {
    const division = Number(m[1]);
    if (division < 1 || division > 49) continue; // MasterFormat divisions run 00-49; skip dates and other numbers
    spec.add(`${m[1]} ${m[2]} ${m[3]}${m[4] ? '.' + m[4] : ''}`);
  }
  for (const m of text.matchAll(DWG)) dwg.add(`${m[1].toUpperCase()}-${m[2]}${m[3]}`);
  return { spec: [...spec], dwg: [...dwg] };
}

// Words that appear in almost every RFI and so say nothing about which question is being asked.
const STOP = new Set(
  ('the a an of to in on for at is are be and or with by from as this that it which what please confirm ' +
    'clarify shown show shows per drawing drawings spec section level detail rfi we our can you your ' +
    'has have was were will would should there their them than then into not but all any')
    .split(' ')
);

/** Lower-case word tokens, without stop words, pure numbers or very short words. */
function tokens(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w));
}

/**
 * Rank earlier RFIs by how likely they ask the same thing as `text`.
 * corpus: [{ id, text, ...anything }]. Returns the top k as { ...item, score, textScore, shared }.
 */
export function similar(text, corpus, k = 3) {
  if (!corpus.length) return [];
  const docs = corpus.map((r) => tokens(r.text));
  const query = tokens(text);

  // Document frequency of each word across the corpus plus the query.
  const df = new Map();
  for (const d of [...docs, query]) for (const w of new Set(d)) df.set(w, (df.get(w) || 0) + 1);
  const n = docs.length + 1;

  // Weighted word vector: term count x inverse document frequency.
  const vector = (d) => {
    const v = new Map();
    for (const w of d) v.set(w, (v.get(w) || 0) + 1);
    for (const [w, c] of v) v.set(w, c * Math.log(1 + n / df.get(w)));
    return v;
  };
  const cosine = (a, b) => {
    let dot = 0;
    let na = 0;
    let nb = 0;
    for (const [w, x] of a) {
      na += x * x;
      if (b.has(w)) dot += x * b.get(w);
    }
    for (const [, y] of b) nb += y * y;
    return dot / (Math.sqrt(na * nb) || 1);
  };

  const qv = vector(query);
  const qr = refs(text);
  return corpus
    .map((item, i) => {
      const r = refs(item.text);
      const shared = [...qr.spec.filter((s) => r.spec.includes(s)), ...qr.dwg.filter((d) => r.dwg.includes(d))];
      const textScore = cosine(qv, vector(docs[i]));
      return { ...item, score: Number((textScore + 0.25 * shared.length).toFixed(3)), textScore: Number(textScore.toFixed(3)), shared };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

/** ISO date (YYYY-MM-DD) of a Date, in UTC. */
const iso = (d) => d.toISOString().slice(0, 10);

/** Is this ISO date a business day (not Saturday, Sunday or a listed holiday)? */
function isBusinessDay(d, holidays) {
  const wd = d.getUTCDay();
  return wd !== 0 && wd !== 6 && !holidays.has(iso(d));
}

/**
 * The date `n` business days after `start` (an ISO date), or before it when `n` is negative. Returns an ISO date.
 */
export function addBusinessDays(start, n, holidays = []) {
  const hol = new Set(holidays);
  const d = new Date(`${String(start).slice(0, 10)}T00:00:00Z`);
  const step = n < 0 ? -1 : 1;
  let left = Math.abs(n);
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + step);
    if (isBusinessDay(d, hol)) left -= 1;
  }
  return iso(d);
}

/** The date `n` calendar days after `start` (an ISO date). Contract notice periods are usually calendar days. */
export function addCalendarDays(start, n) {
  const d = new Date(`${String(start).slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
}

/**
 * Business days from `from` to `to` (ISO dates). Positive when `to` is later, negative when overdue.
 * Counts the business days after `from` up to and including `to`.
 */
export function businessDaysBetween(from, to, holidays = []) {
  const hol = new Set(holidays);
  const a = new Date(`${from.slice(0, 10)}T00:00:00Z`);
  const b = new Date(`${to.slice(0, 10)}T00:00:00Z`);
  const sign = b >= a ? 1 : -1;
  const [lo, hi] = sign === 1 ? [a, b] : [b, a];
  let count = 0;
  const d = new Date(lo);
  while (d < hi) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (isBusinessDay(d, hol)) count += 1;
  }
  return sign * count;
}

/** Plain text from a Jira description in Atlassian Document Format (ADF), or from a plain string. */
export function adfToText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.type === 'text') return node.text || '';
  const inner = (node.content || []).map(adfToText).join(node.type === 'doc' ? '\n' : '');
  return ['paragraph', 'heading', 'listItem'].includes(node.type) ? `${inner}\n` : inner;
}
