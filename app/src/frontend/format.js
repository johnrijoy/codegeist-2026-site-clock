// Small formatting helpers shared by the Site Clock views.

/** Human date from an ISO date, e.g. "Thu 31 Dec 2026". */
export const fmt = (isoDate) =>
  isoDate
    ? new Date(`${isoDate}T00:00:00Z`).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    : '';

/** "1 business day", "3 business days". */
export const plural = (n, word) => `${n} ${word}${Math.abs(n) === 1 ? '' : 's'}`;

/** "$12,000" for a whole-dollar amount. */
export const money = (n) => `$${Math.round(Number(n) || 0).toLocaleString('en-AU')}`;

/** Short date for trackers and tables, e.g. "Mon 11 Jan". */
export const short = (isoDate) =>
  isoDate
    ? new Date(`${isoDate}T00:00:00Z`).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
    : '';

/** Plain-English meanings of the construction words, shown as tooltips. */
export const TIPS = {
  spec: 'Site Clock looks for this question in the project specification pages in Confluence (the sample adds one). An RFI the spec already answers needs no designer reply.',
  rfi: 'RFI (request for information): a written question from the builder to the designers when the drawings or specification are unclear or conflict.',
  reply: 'The reply clock counts business days (weekends and public holidays skipped) from when the RFI was raised to when the contract says the answer is due.',
  held: 'Work this RFI "blocks" in Jira. Its Due date is when the work needs the answer. Slack is the business days between the expected answer and that date.',
  before: 'Earlier RFIs in this project that ask the same thing, matched on wording plus shared spec sections and drawing numbers.',
  notice: 'Most construction contracts say the builder must give written notice of a delay within a set number of days, or may lose the right to claim more time or money. This is that deadline.',
  damages: 'Delay damages (liquidated damages): the fixed amount per day the contract charges the builder if completion is late. Set on the project page.',
};

/** A plain-English message for an error from the app's backend (Jira or Confluence status codes are common on a new site). */
export function plain(e) {
  const m = String(e?.message || e || '').replace(/^Error:\s*/, '');
  if (/(Jira|Confluence) 40[13]\b/.test(m)) return 'You don\'t have permission for this in Jira or Confluence. Ask an admin for Browse, Create and Edit permission on this project, then try again.';
  if (/Jira 404\b/.test(m)) return 'Jira couldn\'t find this work item or project. It may have been deleted or moved.';
  if (/(Jira|Confluence) 429\b/.test(m)) return 'Jira is busy right now. Wait a minute, then try again.';
  if (/(Jira|Confluence) 5\d\d\b/.test(m)) return 'Jira had a temporary problem. Try again in a moment.';
  if (/Jira 400\b/.test(m) && /issuetype|issue type/i.test(m)) return 'This project\'s work-item types don\'t accept the fields Site Clock sets. Try a business (work management) project.';
  return m.length > 240 ? `${m.slice(0, 237)}...` : m || 'Something went wrong. Try again.';
}

/** "16 Dec": for tight spaces such as the tracker labels. */
export function tiny(isoDate) {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}
