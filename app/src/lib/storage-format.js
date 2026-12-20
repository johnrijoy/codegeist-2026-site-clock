/**
 * Site Clock: plain text (as Rovo writes it) to Confluence storage format. Pure, so it can be unit-tested.
 * Paragraphs are separated by blank lines; single line breaks are kept; **bold** becomes bold; "# Heading" lines
 * become headings. Everything else is escaped.
 */
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

export function toStorage(text) {
  return String(text)
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const h = p.match(/^(#{1,3})\s+(.*)$/);
      if (h && !p.includes('\n')) return `<h${h[1].length + 1}>${inline(h[2])}</h${h[1].length + 1}>`;
      return `<p>${p.split('\n').map(inline).join('<br/>')}</p>`;
    })
    .join('');
}

/** A notice draft laid out as a letter: a review banner, a reference table of the facts, then the notice text. */
export function letterStorage(text, facts = {}) {
  const rows = [
    ['Contract', facts.contract],
    ['Notice under', facts.clause],
    ['Delay event', facts.delayEvent],
    ['Caused by RFI', facts.rfi],
    ['Work held up', facts.work],
    ['Delay apparent from', facts.aware],
    ['Notice due by', facts.noticeDue],
  ].filter(([, v]) => v);
  const banner = '<ac:structured-macro ac:name="info"><ac:rich-text-body><p><strong>Draft for review.</strong> Prepared by Site Clock from the project\'s facts. Check names, dates and the clause against the signed contract, then send it and use "Mark notice sent" on the delay event.</p></ac:rich-text-body></ac:structured-macro>';
  const table = rows.length
    ? `<table><tbody>${rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table>`
    : '';
  return `${banner}${table}<hr/>${toStorage(text)}`;
}
