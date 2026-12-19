/**
 * Site Clock: the RFI and delay-event model shared by the panels, the project page, the daily check and Rovo.
 *
 * An RFI is a Jira work item with the "rfi" label.
 * - Raised date: the app's issue property "site-clock".raised if set (sample data uses it to back-date RFIs),
 *   otherwise the work item's created date.
 * - Due date: the work item's Due date if someone set one by hand, otherwise raised + reply window
 *   (business days, skipping weekends and the project's holidays).
 * - Answered: the "rfi-answered" label, or the work item is in a Done status. The answer itself is the text after
 *   an "Answer:" line in the description (the panel's "Record answer" button writes both).
 * - Holds up: work items this RFI "blocks" (Jira's standard Blocks link). Their Due date is read as the date the
 *   work needs the answer ("needed by").
 *
 * A delay event is a work item with the "delay-event" label, opened when an unanswered RFI holds up work past its
 * needed-by date. Its Due date is the contract's notice deadline; its "site-clock" property keeps the facts.
 */
import { jira, route, searchAll, jq } from './jira';
import { addBusinessDays, businessDaysBetween, adfToText } from './rfi';
import { newDelayEvent, noticeClock, exposure, money } from './delay';
import { todayIn } from './settings';
import { adf, SAMPLE_LABEL } from './demo';
import { rfiState } from './status';

export const RFI_LABEL = 'rfi';
export const ANSWERED_LABEL = 'rfi-answered';
export const OVERDUE_LABEL = 'rfi-overdue';
export const DELAY_LABEL = 'delay-event';
export const NOTICE_SENT_LABEL = 'notice-sent';
export const PROP = 'site-clock';
/** The most RFIs read at once (the log says so when a project has more). */
export const LOG_LIMIT = 500;

/** Readable date for comments, e.g. "Mon 14 Dec 2026". */
export const human = (isoDate) =>
  new Date(`${isoDate}T00:00:00Z`).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export const RFI_FIELDS = ['summary', 'description', 'labels', 'created', 'duedate', 'status', 'project', 'issuelinks', 'issuetype'];
const DELAY_FIELDS = ['summary', 'labels', 'duedate', 'status'];
const BLOCKED_FIELDS = ['summary', 'duedate', 'status'];

export const propOf = (issue) => issue.properties?.[PROP] || {};

/** Write the app property, merged with what it held (Jira replaces the whole value on PUT). */
export async function setProp(key, prop, as = 'user') {
  await jira(route`/rest/api/3/issue/${key}/properties/${PROP}`, { method: 'PUT', body: JSON.stringify(prop) }, as);
}

/** Keep the stored state in step (Jira indexes it for JQL); writes only when something changed. */
async function syncState(issue, fields, as) {
  const prop = propOf(issue);
  if (Object.entries(fields).every(([k, v]) => prop[k] === v)) return;
  await setProp(issue.key, { ...prop, ...fields }, as);
}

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
  const prop = propOf(issue);
  const raised = prop.raised || f.created.slice(0, 10);
  const computedDue = addBusinessDays(raised, settings.replyDays, settings.holidays);
  const due = f.duedate && f.duedate !== computedDue && !prop.dueSetByApp ? f.duedate : computedDue;
  const answered = (f.labels || []).includes(ANSWERED_LABEL) || f.status?.statusCategory?.key === 'done';
  const left = businessDaysBetween(today, due, settings.holidays);
  return { raised, due, left, answered, overdue: !answered && left < 0, dueFromField: due !== computedDue };
}

/** Load work items by key in batches of 100, as a Map key -> issue. */
export async function loadByKeys(keys, fields, as = 'user') {
  const list = [...new Set(keys.filter(Boolean))];
  const map = new Map();
  for (let i = 0; i < list.length; i += 100) {
    const chunk = list.slice(i, i + 100);
    const items = await searchAll(`key in (${chunk.map(jq).join(',')})`, fields, as, chunk.length);
    for (const it of items) map.set(it.key, it);
  }
  return map;
}

/**
 * What an RFI holds up: each blocked work item with its needed-by date and the slack between the expected answer
 * (the due date, or today if already overdue) and the needed-by date, in business days. `blocked` is a Map of the
 * blocked work items (from loadByKeys), so a whole log needs one lookup, not one per RFI.
 */
export function heldFrom(issue, clock, settings, today, blocked) {
  const expected = clock.due > today ? clock.due : today;
  return blockedKeys(issue).map((k) => blocked.get(k)).filter(Boolean).map((i) => {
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

/** heldFrom for a single RFI (loads its blocked work). */
export async function heldFor(issue, clock, settings, today, as = 'user') {
  const keys = blockedKeys(issue);
  if (!keys.length) return [];
  return heldFrom(issue, clock, settings, today, await loadByKeys(keys, BLOCKED_FIELDS, as));
}

/** RFIs in a project (newest first), with the app property, in one paged search. */
export function searchRfis(projectKey, extraJql, as = 'user', limit = LOG_LIMIT) {
  return searchAll(
    `project = ${jq(projectKey)} AND labels = ${jq(RFI_LABEL)}${extraJql ? ` AND ${extraJql}` : ''} ORDER BY created DESC`,
    RFI_FIELDS,
    as,
    limit,
    [PROP]
  );
}

/** All RFIs in a project with their clocks and what they hold up, plus the project's delay events. */
export async function rfiLog(projectKey, settings, as = 'user') {
  const today = todayIn(settings.timeZone);
  const issues = await searchRfis(projectKey, '', as);
  const blocked = await loadByKeys(issues.flatMap(blockedKeys), BLOCKED_FIELDS, as);
  const rows = issues.map((issue) => {
    const clock = clockFor(issue, settings, today);
    return { key: issue.key, summary: issue.fields.summary, status: issue.fields.status?.name, ...clock, held: heldFrom(issue, clock, settings, today, blocked) };
  });
  const delays = await delayEvents(projectKey, settings, today, as);
  return { today, rows, capped: issues.capped, limit: LOG_LIMIT, delays };
}

/** One delay event's row: the stored facts, its notice clock and the delay damages so far. */
export function delayRow(issue, settings, today) {
  const prop = propOf(issue);
  const sentLabel = (issue.fields.labels || []).includes(NOTICE_SENT_LABEL);
  const clock = noticeClock({ ...prop, noticeSent: prop.noticeSent || (sentLabel ? 'yes' : null) }, today);
  return {
    key: issue.key,
    summary: issue.fields.summary,
    status: issue.fields.status?.name,
    ...clock,
    exposure: exposure(clock.daysHeld, settings.damagesPerDay),
  };
}

/** The project's delay events, soonest notice deadline first. */
export async function delayEvents(projectKey, settings, today, as = 'user') {
  const issues = await searchAll(
    `project = ${jq(projectKey)} AND labels = ${jq(DELAY_LABEL)} ORDER BY duedate ASC`,
    DELAY_FIELDS,
    as,
    200,
    [PROP]
  );
  return issues.filter((i) => propOf(i).kind === 'delay').map((i) => delayRow(i, settings, today));
}

/**
 * The project check, run daily by the scheduled trigger (as the app) and on demand from the project page (as the
 * user):
 * 1. comment once on every open RFI past its due date, and label it "rfi-overdue";
 * 2. open a delay event for every piece of work an unanswered RFI is holding up past its needed-by date, with the
 *    notice deadline from the contract settings (once per RFI and work item).
 * Returns the RFI keys it flagged and the delay events it opened.
 */
export async function checkProject(projectKey, settings, as = 'user') {
  const today = todayIn(settings.timeZone);
  const open = await searchRfis(projectKey, 'statusCategory != Done', as);
  const blocked = await loadByKeys(open.flatMap(blockedKeys), BLOCKED_FIELDS, as);
  const delays = (await searchAll(`project = ${jq(projectKey)} AND labels = ${jq(DELAY_LABEL)}`, DELAY_FIELDS, as, 500, [PROP]))
    .filter((i) => propOf(i).kind === 'delay');
  const existing = new Set(delays.map(propOf).map((p) => `${p.rfi}|${p.activity}`));
  const flagged = [];
  const opened = [];
  for (const issue of open) {
    const labels = issue.fields.labels || [];
    const clock = clockFor(issue, settings, today);
    const held = heldFrom(issue, clock, settings, today, blocked);
    await syncState(issue, { kind: 'rfi', state: rfiState(clock, held), replyDue: clock.due }, as);
    if (labels.includes(ANSWERED_LABEL)) continue;

    if (clock.overdue && !labels.includes(OVERDUE_LABEL)) {
      const lines = [
        `Site Clock: this RFI is ${-clock.left} business day${clock.left === -1 ? '' : 's'} overdue. The answer was due ${human(clock.due)} (${settings.replyDays} business days from ${human(clock.raised)}).`,
        ...held.map((h) => `It holds up ${h.key} ${h.summary}${h.neededBy ? `, needed by ${human(h.neededBy)}` : ''}.`),
      ];
      await jira(route`/rest/api/3/issue/${issue.key}/comment`, { method: 'POST', body: JSON.stringify({ body: adf(lines) }) }, as);
      await jira(route`/rest/api/3/issue/${issue.key}`, { method: 'PUT', body: JSON.stringify({ update: { labels: [{ add: OVERDUE_LABEL }] } }) }, as);
      flagged.push(issue.key);
    }

    for (const h of held) {
      if (h.state !== 'held' || existing.has(`${issue.key}|${h.key}`)) continue;
      opened.push(await openDelayEvent(projectKey, issue, clock, h, settings, today, as));
      existing.add(`${issue.key}|${h.key}`);
    }
  }
  // Delay events: the notice clock's state moves with the calendar (open -> soon -> passed).
  for (const ev of delays) await syncState(ev, { state: delayRow(ev, settings, today).state }, as);
  return { flagged, opened };
}

/** Create one delay event for an RFI holding up a piece of work, link it to both, and note it on the RFI. */
async function openDelayEvent(projectKey, rfi, clock, h, settings, today, as) {
  const facts = newDelayEvent({ rfi: rfi.key, activity: h.key, aware: h.neededBy, settings });
  const row = noticeClock(facts, today);
  const labels = [DELAY_LABEL, ...((rfi.fields.labels || []).includes(SAMPLE_LABEL) ? [SAMPLE_LABEL] : [])];
  const rate = Number(settings.damagesPerDay) || 0;
  const lines = [
    `${h.key} ${h.summary} needed the answer to ${rfi.key} by ${human(h.neededBy)}. The RFI was due ${human(clock.due)} and is still unanswered, so the work is held up.`,
    `Under ${settings.contractName} (${settings.contractForm}${facts.clause ? `, ${facts.clause}` : ''}), notice of the delay is due within ${facts.noticeDays} calendar days: by ${human(facts.noticeDue)}.`,
    rate ? `Delay damages under the contract: ${money(rate)} per day if this pushes out completion.` : null,
    'Ask the Site Clock agent in Rovo to draft the notice. Site Clock tracks dates; check the clause against your own contract.',
  ];
  const created = await jira(route`/rest/api/3/issue`, {
    method: 'POST',
    body: JSON.stringify({
      fields: {
        project: { key: projectKey },
        issuetype: { id: rfi.fields.issuetype.id },
        summary: `Delay: ${h.summary} held by ${rfi.key}`.slice(0, 250),
        description: adf(lines),
        duedate: facts.noticeDue,
        labels,
      },
    }),
  }, as);
  const key = created.key;
  await setProp(key, { ...facts, state: row.state }, as);
  for (const other of [rfi.key, h.key]) {
    await jira(route`/rest/api/3/issueLink`, {
      method: 'POST',
      body: JSON.stringify({ type: { name: 'Relates' }, inwardIssue: { key }, outwardIssue: { key: other } }),
    }, as).catch(() => null); // a site without the Relates link type still gets the event
  }
  await jira(route`/rest/api/3/issue/${rfi.key}/comment`, {
    method: 'POST',
    body: JSON.stringify({ body: adf([`Site Clock opened delay event ${key}: ${h.key} is held up. Notice due by ${human(facts.noticeDue)} (${row.left} days from today).`]) }),
  }, as);
  return key;
}

/** Record that the delay notice was sent today. */
export async function markNoticeSent(key, settings, as = 'user') {
  const today = todayIn(settings.timeZone);
  const issue = await jira(route`/rest/api/3/issue/${key}?fields=labels&properties=${PROP}`, {}, as);
  const prop = propOf(issue);
  if (prop.kind !== 'delay') throw new Error(`${key} is not a Site Clock delay event.`);
  await setProp(key, { ...prop, noticeSent: today, state: 'sent' }, as);
  await jira(route`/rest/api/3/issue/${key}`, { method: 'PUT', body: JSON.stringify({ update: { labels: [{ add: NOTICE_SENT_LABEL }] } }) }, as);
  await jira(route`/rest/api/3/issue/${key}/comment`, {
    method: 'POST',
    body: JSON.stringify({ body: adf([`Site Clock: delay notice recorded as sent on ${human(today)} (deadline ${human(prop.noticeDue)}).`]) }),
  }, as);
  return { noticeSent: today };
}

/** Write an answer into an RFI (an "Answer:" paragraph at the end of its description) and label it answered. */
export async function recordAnswer(key, answer, as = 'user') {
  const text = String(answer || '').trim();
  if (!text) throw new Error('Type the answer first.');
  const issue = await jira(route`/rest/api/3/issue/${key}?fields=description,labels&properties=${PROP}`, {}, as);
  if (!(issue.fields.labels || []).includes(RFI_LABEL)) throw new Error(`${key} is not an RFI.`);
  const doc = issue.fields.description || { type: 'doc', version: 1, content: [] };
  const body = { ...doc, content: [...(doc.content || []), ...adf([`Answer: ${text.slice(0, 5000)}`]).content] };
  await jira(route`/rest/api/3/issue/${key}`, {
    method: 'PUT',
    body: JSON.stringify({ fields: { description: body }, update: { labels: [{ add: ANSWERED_LABEL }, { remove: OVERDUE_LABEL }] } }),
  }, as);
  await setProp(key, { ...propOf(issue), kind: 'rfi', state: 'answered' }, as);
  return { ok: true };
}

/** Question text of an issue (summary plus description, without the answer). */
export function questionOf(issue) {
  return splitAnswer(`${issue.fields.summary}\n${adfToText(issue.fields.description)}`);
}

/**
 * Everything needed to write a delay notice, as plain facts: the contract, the clause and deadline, the RFI and its
 * dates, the held work, and the damages rate. Used by the delay-event panel and by the Rovo action.
 * Returns null if the key is not a delay event.
 */
export async function delayFacts(key, settings, as = 'user') {
  const today = todayIn(settings.timeZone);
  const ev = await jira(route`/rest/api/3/issue/${key}?fields=${DELAY_FIELDS.join(',')}&properties=${PROP}`, {}, as);
  const prop = propOf(ev);
  if (prop.kind !== 'delay') return null;
  const row = delayRow(ev, settings, today);
  const act = (await loadByKeys([prop.activity], BLOCKED_FIELDS, as)).get(prop.activity);
  let rfi = null;
  try {
    const full = await jira(route`/rest/api/3/issue/${prop.rfi}?fields=${RFI_FIELDS.join(',')}&properties=${PROP}`, {}, as);
    const clock = clockFor(full, settings, today);
    rfi = {
      key: prop.rfi, summary: full.fields.summary, question: questionOf(full).question,
      raised: clock.raised, due: clock.due, businessDaysOverdue: Math.max(0, -clock.left), answered: clock.answered,
    };
  } catch {
    rfi = { key: prop.rfi };
  }
  return {
    today,
    delayEvent: {
      key, summary: ev.fields.summary, becameApparent: row.aware, noticeDue: row.noticeDue,
      daysLeftToGiveNotice: row.left, noticeState: row.state, noticeSent: row.noticeSent, calendarDaysHeldSoFar: row.daysHeld,
    },
    contract: { name: settings.contractName, form: row.contractForm || settings.contractForm, clause: row.clause, noticeDays: row.noticeDays },
    rfi,
    heldWork: act ? { key: prop.activity, summary: act.fields.summary, neededBy: act.fields.duedate, status: act.fields.status?.name } : { key: prop.activity },
    delayDamages: row.exposure.rate
      ? { perDay: money(row.exposure.rate), soFar: money(row.exposure.total), note: 'Contract rate; applies only if the delay pushes out the date for completion.' }
      : null,
    disclaimer: 'Site Clock tracks dates from the project settings. Check the clause and notice period against the signed contract.',
  };
}

/** The delay event an RFI opened, if any (its notice clock), for the RFI panel's tracker. */
export async function delayForRfi(projectKey, rfiKey, settings, as = 'user') {
  const today = todayIn(settings.timeZone);
  const evs = await searchAll(`project = ${jq(projectKey)} AND labels = ${jq(DELAY_LABEL)}`, DELAY_FIELDS, as, 200, [PROP]);
  const ev = evs.find((i) => propOf(i).kind === 'delay' && propOf(i).rfi === rfiKey);
  return ev ? delayRow(ev, settings, today) : null;
}
