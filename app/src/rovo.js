/**
 * Site Clock: the Rovo actions behind the "Site Clock" agent.
 *
 * Each action returns facts computed by Site Clock's own engine (reply clocks, matches, slack, notice deadlines);
 * the agent only words them. No LLM is called from app code. All Jira and Confluence calls run as the user talking
 * to the agent, so they only see and change what they're allowed to.
 *
 * Rovo passes the action's inputs in the payload; when the chat is opened on a work item, the key is also in
 * payload.context.jira.issueKey, so the inputs are optional there.
 */
import { jira, route } from './lib/jira';
import { getSettings, todayIn } from './lib/settings';
import {
  PROP, RFI_FIELDS, RFI_LABEL, DELAY_LABEL, propOf, clockFor, heldFor, questionOf, rfiLog, delayFacts,
} from './lib/model';
import { matchesFor } from './lib/match';
import { specFor } from './lib/spec';
import { saveNoticeDraft } from './lib/notice';

const keyFrom = (p) => String(p?.issueKey || p?.context?.jira?.issueKey || '').trim().toUpperCase();

async function load(key) {
  return jira(route`/rest/api/3/issue/${key}?fields=${RFI_FIELDS.join(',')}&properties=${PROP}`);
}

const fail = (message) => ({ error: message });

/** Earlier RFIs that probably ask the same question, with their answers. */
export async function findSimilarRfis(payload) {
  const key = keyFrom(payload);
  if (!key) return fail('Give the RFI work item key, for example T2-12.');
  const issue = await load(key);
  const projectKey = issue.fields.project.key;
  const { question } = questionOf(issue);
  const matches = await matchesFor(projectKey, key, question);
  const spec = await specFor(projectKey, question);
  return {
    rfi: { key, summary: issue.fields.summary, question },
    matches: matches.map((m) => ({ key: m.id, summary: m.summary, strength: m.strength, sharedReferences: m.shared, answered: m.answered, answer: m.answer })),
    specClauses: spec.map((c) => ({ clause: c.label, heading: c.heading, text: c.text, page: c.pageTitle, url: c.url })),
    note: matches.length ? 'Matched on wording plus shared spec sections and drawing numbers.' : 'No earlier RFI in this project asks the same thing.',
  };
}

/** For one RFI: its reply clock and the work it holds up. Without a key: the project's open RFIs and delay events. */
export async function whatIsHeldUp(payload) {
  const key = keyFrom(payload);
  if (key) {
    const issue = await load(key);
    const settings = await getSettings(issue.fields.project.key);
    const today = todayIn(settings.timeZone);
    if (!(issue.fields.labels || []).includes(RFI_LABEL)) return fail(`${key} is not an RFI (no "rfi" label).`);
    const clock = clockFor(issue, settings, today);
    const held = await heldFor(issue, clock, settings, today);
    return { today, rfi: { key, summary: issue.fields.summary, ...clock, replyDaysAllowed: settings.replyDays }, holdsUp: held, slackIsIn: 'business days' };
  }
  const projectKey = String(payload?.projectKey || payload?.context?.jira?.projectKey || '').trim().toUpperCase();
  if (!projectKey) return fail('Give an RFI key or a project key.');
  const settings = await getSettings(projectKey);
  const log = await rfiLog(projectKey, settings);
  const open = log.rows.filter((r) => !r.answered);
  return {
    today: log.today,
    project: projectKey,
    openRfis: open.map((r) => ({ key: r.key, summary: r.summary, due: r.due, businessDaysLeft: r.left, holdsUp: r.held.filter((h) => h.state !== 'clear') })),
    delayEvents: log.delays.map((d) => ({ key: d.key, summary: d.summary, noticeDue: d.noticeDue, daysLeft: d.left, state: d.state })),
  };
}

/** The facts for a delay notice. Accepts a delay event key, or an RFI key that has a delay event. */
export async function getDelayNoticeFacts(payload) {
  let key = keyFrom(payload);
  if (!key) return fail('Give the delay event (or RFI) work item key.');
  let issue = await jira(route`/rest/api/3/issue/${key}?fields=project,labels,issuelinks&properties=${PROP}`);
  const settings = await getSettings(issue.fields.project.key);
  if (propOf(issue).kind !== 'delay') {
    // An RFI: find a delay event linked to it.
    const linked = (issue.fields.issuelinks || []).map((l) => l.inwardIssue || l.outwardIssue).filter(Boolean).map((i) => i.key);
    let found = null;
    for (const k of linked) {
      const other = await jira(route`/rest/api/3/issue/${k}?fields=labels&properties=${PROP}`);
      if ((other.fields.labels || []).includes(DELAY_LABEL) && propOf(other).rfi === key) { found = k; break; }
    }
    if (!found) return fail(`${key} has no delay event yet. Site Clock opens one when the RFI holds up work past its needed-by date.`);
    key = found;
  }
  const facts = await delayFacts(key, settings);
  return {
    ...facts,
    howToWrite: 'Write a formal notice of delay from the contractor to the superintendent or contract administrator. Use only these facts; leave names, addresses and the contract reference as [placeholders]. Cite the clause. Say the delay is continuing and that details of the extension of time claimed will follow. Then offer to save it as a draft with saveNoticeDraft.',
  };
}

/** Save the notice the agent wrote as a Confluence draft page (or a comment, if Confluence isn't available). */
export async function saveNoticeDraftAction(payload) {
  const key = keyFrom(payload);
  if (!key) return fail('Give the delay event work item key.');
  if (!payload?.notice || String(payload.notice).trim().length < 40) return fail('Pass the full notice text to save.');
  const issue = await jira(route`/rest/api/3/issue/${key}?fields=project`);
  const settings = await getSettings(issue.fields.project.key);
  const saved = await saveNoticeDraft({ key, title: payload.title, text: payload.notice, settings });
  return saved.where === 'confluence'
    ? { saved: true, where: 'Confluence draft page (not published)', url: saved.url, title: saved.title }
    : { saved: true, where: `a comment on ${key} (Confluence wasn't available: ${saved.reason})` };
}
