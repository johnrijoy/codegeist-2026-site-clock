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
