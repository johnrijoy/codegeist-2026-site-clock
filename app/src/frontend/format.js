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
