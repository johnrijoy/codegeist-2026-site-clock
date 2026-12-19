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
