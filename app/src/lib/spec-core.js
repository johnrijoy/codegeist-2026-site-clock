/**
 * Site Clock: "is it already in the spec?" Pure parts (no Forge), so they can be unit-tested.
 * A spec page is split into clauses (one per paragraph, under its section heading); an RFI's question is
 * matched against them with the same wording-plus-references score used for earlier RFIs.
 */
import { refs, similar } from './rfi.js';

/** Score at or above which a clause counts as "the spec may already answer this". */
export const SPEC_THRESHOLD = 0.3;

const decode = (s) =>
  s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

/** Clauses from a page in Confluence storage format: [{ id, section, heading, clause, text }]. */
export function clausesFrom(storage) {
  const out = [];
  let heading = '';
  const re = /<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>|<p[^>]*>([\s\S]*?)<\/p>|<li[^>]*>([\s\S]*?)<\/li>/gi;
  for (let m; (m = re.exec(String(storage || ''))); ) {
    if (m[1] !== undefined) { heading = decode(m[1]); continue; }
    const text = decode(m[2] ?? m[3] ?? '');
    if (!heading || text.length < 25) continue;
    const section = refs(heading).spec[0] || refs(text).spec[0] || '';
    const clause = (text.match(/^(\d+(?:\.\d+)+)/) || [])[1] || '';
    out.push({ id: `${section || heading}${clause ? ` cl. ${clause}` : ''}`, section, heading, clause, text });
  }
  return out;
}

/** The clauses that probably answer a question, best first (at most k). */
export function specHits(question, clauses, k = 2) {
  const corpus = clauses.map((c, i) => ({ ...c, id: String(i), label: c.id, text: `${c.heading}\n${c.text}` }));
  return similar(question, corpus, k)
    .filter((m) => m.score >= SPEC_THRESHOLD)
    .map((m) => {
      const c = clauses[Number(m.id)];
      return { label: c.id, section: c.section, heading: c.heading, text: c.text, score: m.score, shared: m.shared, pageTitle: c.pageTitle, url: c.url };
    });
}
