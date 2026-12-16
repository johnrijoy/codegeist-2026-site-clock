/**
 * Site Clock: the RFI model shared by the panel, the project page and the daily check.
 *
 * An RFI is a Jira work item with the "rfi" label.
 * - Raised date: the app's issue property "site-clock".raised if set (sample data uses it to back-date RFIs),
 *   otherwise the work item's created date.
 * - Due date: the work item's Due date if someone set one by hand, otherwise raised + reply window
 *   (business days, skipping weekends and the project's holidays).
 * - Answered: the "rfi-answered" label, or the work item is in a Done status.
 * - Holds up: work items this RFI "blocks" (Jira's standard Blocks link). Their Due date is read as the date the
 *   work needs the answer ("needed by").
 */
import { jira, route, searchAll, jq } from './jira';
import { addBusinessDays, businessDaysBetween, adfToText } from './rfi';
import { todayIn } from './settings';
import { adf } from './demo';

export const RFI_LABEL = 'rfi';
export const ANSWERED_LABEL = 'rfi-answered';
export const OVERDUE_LABEL = 'rfi-overdue';
export const PROP = 'site-clock';
/** Readable date for comments, e.g. "Mon 14 Dec 2026". */
const human = (isoDate) =>
  new Date(`${isoDate}T00:00:00Z`).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export const RFI_FIELDS = ['summary', 'description', 'labels', 'created', 'duedate', 'status', 'project', 'issuelinks'];

/** Split a description into the question and, if present, the answer (the text after an "Answer:" line). */
export function splitAnswer(text) {
  const i = text.search(/^\s*answer\s*:/im);
  if (i < 0) return { question: text.trim(), answer: null };
  return { question: text.slice(0, i).trim(), answer: text.slice(i).replace(/^\s*answer\s*:\s*/i, '').trim() };
}

/** Keys of the work items this issue blocks (outward side of a "Blocks" link). */
export function blockedKeys(issue) {
  return (issue.fields.issuelinks || [])
    .filter((l) => l.type?.name === 'Blocks' && l.outwardIssue)
    .map((l) => l.outwardIssue.key);
}

/** The reply clock for one RFI issue (as returned by the REST API with RFI_FIELDS and the PROP property). */
export function clockFor(issue, settings, today) {
  const f = issue.fields;
  const prop = issue.properties?.[PROP] || {};
  const raised = prop.raised || f.created.slice(0, 10);
  const computedDue = addBusinessDays(raised, settings.replyDays, settings.holidays);
  const due = f.duedate && f.duedate !== computedDue && !prop.dueSetByApp ? f.duedate : computedDue;
  const answered = (f.labels || []).includes(ANSWERED_LABEL) || f.status?.statusCategory?.key === 'done';
  const left = businessDaysBetween(today, due, settings.holidays);
  return { raised, due, left, answered, overdue: !answered && left < 0, dueFromField: due !== computedDue };
}

/**
 * What an RFI holds up: each blocked work item with its needed-by date and the slack between the expected answer
 * (the due date, or today if already overdue) and the needed-by date, in business days.
 */
export async function heldFor(issue, clock, settings, today, as = 'user') {
  const keys = blockedKeys(issue);
  if (!keys.length) return [];
  const items = await searchAll(`key in (${keys.map(jq).join(',')})`, ['summary', 'duedate', 'status'], as, 50);
  const expected = clock.due > today ? clock.due : today;
  return items.map((i) => {
    const neededBy = i.fields.duedate || null;
    const slack = neededBy ? businessDaysBetween(expected, neededBy, settings.holidays) : null;
    let state = 'ok';
    if (clock.answered) state = 'clear';
    else if (neededBy && today >= neededBy) state = 'held';
    else if (slack !== null && slack < 0) state = 'late';
    else if (slack !== null && slack < settings.slackWarnDays) state = 'risk';
    return { key: i.key, summary: i.fields.summary, status: i.fields.status?.name, neededBy, slack, state };
  });
}

/** One row of the RFI log. */
export async function rfiRow(issue, settings, today, as = 'user') {
  const clock = clockFor(issue, settings, today);
  const held = await heldFor(issue, clock, settings, today, as);
  return { key: issue.key, summary: issue.fields.summary, status: issue.fields.status?.name, ...clock, held };
}

/** All RFIs in a project, newest first, with their clocks and what they hold up. */
export async function rfiLog(projectKey, settings, as = 'user') {
  const today = todayIn(settings.timeZone);
  const issues = await searchAll(
    `project = ${jq(projectKey)} AND labels = ${jq(RFI_LABEL)} ORDER BY created DESC`,
    RFI_FIELDS,
    as,
    300
  ).then((list) => withProps(list, as));
  const rows = [];
  for (const issue of issues) rows.push(await rfiRow(issue, settings, today, as));
  return { today, rows };
}

/** Load the app's issue property onto each issue (the search API returns it only when asked for by key). */
export async function withProps(issues, as = 'user') {
  for (const issue of issues) {
    try {
      const p = await jira(route`/rest/api/3/issue/${issue.key}/properties/${PROP}`, {}, as);
      issue.properties = { [PROP]: p?.value || {} };
    } catch {
      issue.properties = { [PROP]: {} }; // no property yet
    }
  }
  return issues;
}

/**
 * The overdue check: comment once on every open RFI that has passed its due date, and label it "rfi-overdue".
 * Run daily by the scheduled trigger (as the app) and on demand from the project page (as the user).
 * Returns the keys it flagged.
 */
export async function flagOverdue(projectKey, settings, as = 'user') {
  const today = todayIn(settings.timeZone);
  const open = await searchAll(
    `project = ${jq(projectKey)} AND labels = ${jq(RFI_LABEL)} AND statusCategory != Done ORDER BY created ASC`,
    RFI_FIELDS,
    as,
    300
  ).then((list) => withProps(list, as));
  const flagged = [];
  for (const issue of open) {
    const labels = issue.fields.labels || [];
    if (labels.includes(OVERDUE_LABEL) || labels.includes(ANSWERED_LABEL)) continue;
    const clock = clockFor(issue, settings, today);
    if (!clock.overdue) continue;
    const held = await heldFor(issue, clock, settings, today, as);
    const lines = [
      `Site Clock: this RFI is ${-clock.left} business day${clock.left === -1 ? '' : 's'} overdue. The answer was due ${human(clock.due)} (${settings.replyDays} business days from ${human(clock.raised)}).`,
      ...held.map((h) => `It holds up ${h.key} ${h.summary}${h.neededBy ? `, needed by ${human(h.neededBy)}` : ''}.`),
    ];
    await jira(route`/rest/api/3/issue/${issue.key}/comment`, { method: 'POST', body: JSON.stringify({ body: adf(lines) }) }, as);
    await jira(route`/rest/api/3/issue/${issue.key}`, {
      method: 'PUT',
      body: JSON.stringify({ update: { labels: [{ add: OVERDUE_LABEL }] } }),
    }, as);
    flagged.push(issue.key);
  }
  return flagged;
}

/** Question text of an issue (summary plus description, without the answer). */
export function questionOf(issue) {
  return splitAnswer(`${issue.fields.summary}\n${adfToText(issue.fields.description)}`);
}
