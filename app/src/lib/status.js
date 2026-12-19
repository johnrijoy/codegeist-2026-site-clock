/**
 * Site Clock: one-word states and status lozenges (pure functions, no Forge imports, so they can be unit-tested).
 *
 * The same words are used in three places: the lozenge beside "Site Clock" in a work item's side panel, the
 * project page, and the `state` value stored in the work item's "site-clock" property (which Jira indexes, so JQL
 * can find it: siteClockState = holding).
 */

const days = (n) => `${n} day${n === 1 ? '' : 's'}`;

/** An RFI's state: answered, holding (its work is held up or will be late), overdue, or open. */
export function rfiState(clock, held = []) {
  if (clock.answered) return 'answered';
  if (held.some((h) => h.state === 'held' || h.state === 'late')) return 'holding';
  if (clock.overdue) return 'overdue';
  return 'open';
}

/** A delay event's state: the notice clock's state (sent, open, soon, passed). */
export const delayState = (row) => row.state;

/** Lozenge (label + appearance) for an RFI. Appearances are Atlassian's: success, removed, moved, inprogress. */
export function rfiLozenge(clock, held = []) {
  const state = rfiState(clock, held);
  if (state === 'answered') return { label: 'Answered', type: 'success' };
  if (state === 'holding') return { label: 'Holding up work', type: 'removed' };
  if (state === 'overdue') return { label: `${days(-clock.left)} overdue`, type: 'removed' };
  if (clock.left <= 2) return { label: `${days(clock.left)} to reply`, type: 'moved' };
  return { label: `${days(clock.left)} to reply`, type: 'inprogress' };
}

/** Lozenge for a delay event, from its notice clock (noticeClock in delay.js). */
export function delayLozenge(row) {
  if (row.state === 'sent') return { label: 'Notice sent', type: 'success' };
  if (row.state === 'passed') return { label: 'Notice deadline passed', type: 'removed' };
  if (row.state === 'soon') return { label: `Notice in ${days(row.left)}`, type: 'removed' };
  return { label: `Notice in ${days(row.left)}`, type: 'moved' };
}

/**
 * The next thing to do about an RFI or a delay event, for the "Needs action" list, with a sort weight (lower first).
 * Money-at-risk items come first, then deadlines, soonest first.
 */
export function nextStep(item) {
  if (item.kind === 'delay') {
    if (item.state === 'passed') return { weight: 0, text: 'Notice deadline passed: check the contract with your adviser today' };
    if (item.state === 'sent') return null;
    return { weight: 10 + item.left, text: `Give notice by ${item.noticeDueText} (ask Rovo to draft it)` };
  }
  const state = rfiState(item, item.held);
  if (state === 'answered') return null;
  if (state === 'holding') return { weight: 100 - Math.min(99, -item.left), text: `Chase the designer: ${item.heldText}` };
  if (state === 'overdue') return { weight: 200 - Math.min(99, -item.left), text: `Chase the designer: ${days(-item.left)} overdue` };
  const risk = (item.held || []).find((h) => h.state === 'risk');
  if (risk) return { weight: 300 + (risk.slack ?? 0), text: `Watch: only ${days(risk.slack)} of slack before ${risk.key} needs it` };
  return null;
}
