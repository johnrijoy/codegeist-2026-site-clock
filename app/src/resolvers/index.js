/**
 * Site Clock: backend functions the panel and the project page call with invoke().
 *
 * All Jira calls here run as the signed-in user, so Jira checks they may see or change the work items involved.
 * Nothing leaves Atlassian: no external services, no LLM calls.
 */
import Resolver from '@forge/resolver';
import { jira, route, searchAll, jq } from '../lib/jira';
import { refs, addBusinessDays } from '../lib/rfi';
import { getSettings, saveSettings, todayIn, CONTRACT_FORMS } from '../lib/settings';
import {
  RFI_LABEL, ANSWERED_LABEL, DELAY_LABEL, PROP, RFI_FIELDS, clockFor, heldFor, rfiLog, checkProject, questionOf,
  propOf, delayFacts, markNoticeSent, recordAnswer, delayForRfi, setProp,
} from '../lib/model';
import { rfiLozenge } from '../lib/status';
import { matchesFor } from '../lib/match';
import { specFor, addSampleSpec } from '../lib/spec';
import { SAMPLE_LABEL, SAMPLE_ACTIVITIES, SAMPLE_RFIS, SAMPLE_DAMAGES_PER_DAY, SAMPLE_CONTRACT, adf } from '../lib/demo';

const resolver = new Resolver();

/** The Jira project key for wherever the UI is shown (an issue view or a project page). */
async function projectKeyOf(context) {
  if (context.extension.project?.key) return context.extension.project.key;
  const issue = await jira(route`/rest/api/3/issue/${context.extension.issue.key}?fields=project`);
  return issue.fields.project.key;
}

/** One issue with the fields and app property Site Clock needs. */
async function loadIssue(key) {
  return jira(route`/rest/api/3/issue/${key}?fields=${RFI_FIELDS.join(',')}&properties=${PROP}`);
}

/**
 * Everything the issue panel shows for one work item: whether it is an RFI, the references in its question,
 * earlier RFIs that probably ask the same thing (with their answers), the reply clock and what it holds up.
 */
resolver.define('getPanel', async ({ context }) => {
  const key = context.extension.issue.key;
  const issue = await loadIssue(key);
  const f = issue.fields;
  const projectKey = f.project.key;
  const labels = f.labels || [];
  const isRfi = labels.includes(RFI_LABEL);
  const settings = await getSettings(projectKey);

  // A delay event: its notice clock and the facts behind it.
  if (labels.includes(DELAY_LABEL) && propOf(issue).kind === 'delay') {
    const facts = await delayFacts(key, settings);
    return { key, kind: 'delay', projectKey, facts, draft: propOf(issue).noticeDraft || null, damagesPerDay: settings.damagesPerDay };
  }
  if (!isRfi) return { key, kind: 'other', isRfi, projectKey };

  const today = todayIn(settings.timeZone);
  const { question, answer } = questionOf(issue);
  const matches = await matchesFor(projectKey, key, question);
  const clock = clockFor(issue, settings, today);
  const held = await heldFor(issue, clock, settings, today);
  const delay = clock.answered ? null : await delayForRfi(projectKey, key, settings);
  const spec = clock.answered ? [] : await specFor(projectKey, question, 'user', labels.includes(SAMPLE_LABEL) ? settings : null);
  return {
    key, kind: 'rfi', isRfi, projectKey, today, refs: refs(question), matches, spec, clock, held, answer, delay,
    lozenge: rfiLozenge(clock, held), replyDays: settings.replyDays, damagesPerDay: settings.damagesPerDay,
  };
});

/** Write the answer into the RFI and mark it answered. */
resolver.define('recordAnswer', async ({ context, payload }) => recordAnswer(context.extension.issue.key, payload.answer));

/** Record that the delay notice on this delay event was sent today. */
resolver.define('markNoticeSent', async ({ context }) => {
  const key = context.extension.issue.key;
  const issue = await jira(route`/rest/api/3/issue/${key}?fields=project`);
  return markNoticeSent(key, await getSettings(issue.fields.project.key));
});

/** Add the "rfi" label to the current work item, so Site Clock treats it as an RFI. */
resolver.define('markAsRfi', async ({ context }) => {
  const key = context.extension.issue.key;
  await jira(route`/rest/api/3/issue/${key}`, {
    method: 'PUT',
    body: JSON.stringify({ update: { labels: [{ add: RFI_LABEL }] } }),
  });
  const issue = await jira(route`/rest/api/3/issue/${key}?fields=labels&properties=${PROP}`);
  await setProp(key, { ...propOf(issue), kind: 'rfi', state: 'open' });
  return { ok: true };
});

/** The RFI log for the project page. */
resolver.define('getLog', async ({ context }) => {
  const projectKey = await projectKeyOf(context);
  const settings = await getSettings(projectKey);
  const log = await rfiLog(projectKey, settings);
  return { projectKey, settings, ...log };
});

resolver.define('getSettings', async ({ context }) => {
  const projectKey = await projectKeyOf(context);
  return { projectKey, settings: await getSettings(projectKey), forms: CONTRACT_FORMS };
});

resolver.define('saveSettings', async ({ context, payload }) => {
  const projectKey = await projectKeyOf(context);
  return { projectKey, settings: await saveSettings(projectKey, payload.settings || {}) };
});

/** Run the project check now (the same check the daily trigger runs): overdue RFIs and new delay events. */
resolver.define('runOverdueCheck', async ({ context }) => {
  const projectKey = await projectKeyOf(context);
  return checkProject(projectKey, await getSettings(projectKey));
});

/**
 * Create the sample project content in the current project, dated relative to today:
 * three scheduled activities, eight RFIs (five answered), "blocks" links from the open RFIs to the work they
 * hold up, and (through the project check) the delay event for the held-up pour. Does nothing if the sample is
 * already there.
 */
resolver.define('addSampleRfis', async ({ context }) => {
  const projectKey = await projectKeyOf(context);
  const existing = await searchAll(`project = ${jq(projectKey)} AND labels = ${jq(SAMPLE_LABEL)}`, ['summary'], 'user', 1);
  if (existing.length) return { created: 0, note: 'The sample RFIs are already in this project.' };

  let settings = await getSettings(projectKey);
  // A new project gets the sample contract's delay damages rate, so the money at risk shows. Saved settings stay.
  if (!settings.saved) {
    settings = { ...(await saveSettings(projectKey, { ...settings, contractName: SAMPLE_CONTRACT, damagesPerDay: SAMPLE_DAMAGES_PER_DAY })), saved: true };
  }
  const today = todayIn(settings.timeZone);
  const bd = (n) => addBusinessDays(today, n, settings.holidays);

  const project = await jira(route`/rest/api/3/project/${projectKey}`);
  const types = (project.issueTypes || []).filter((t) => !t.subtask);
  const type = types.find((t) => t.name === 'Task') || types[0];
  if (!type) throw new Error('This project has no standard work-item type to create sample items with.');

  const bulk = async (issueUpdates) =>
    (await jira(route`/rest/api/3/issue/bulk`, { method: 'POST', body: JSON.stringify({ issueUpdates }) })).issues || [];

  // 1. The scheduled work. Its Due date is when the work needs the RFI answered.
  const acts = await bulk(
    SAMPLE_ACTIVITIES.map((a) => ({
      fields: {
        project: { key: projectKey }, issuetype: { id: type.id }, summary: a.summary, duedate: bd(a.neededBy),
        labels: [SAMPLE_LABEL, 'activity'],
      },
    }))
  );
  const actKey = Object.fromEntries(SAMPLE_ACTIVITIES.map((a, i) => [a.id, acts[i]?.key]));

  // 2. The RFIs, back-dated through the app property; the Due date shows the reply clock's date.
  const rfis = await bulk(
    SAMPLE_RFIS.map((r) => ({
      fields: {
        project: { key: projectKey }, issuetype: { id: type.id }, summary: r.summary,
        description: adf([r.question, r.answer ? `Answer: ${r.answer}` : null]),
        duedate: addBusinessDays(bd(r.raised), settings.replyDays, settings.holidays),
        labels: [RFI_LABEL, SAMPLE_LABEL, ...(r.answer ? [ANSWERED_LABEL] : [])],
      },
    }))
  );

  // 3. Raised dates, and "RFI blocks activity" links.
  for (const [i, r] of SAMPLE_RFIS.entries()) {
    const key = rfis[i]?.key;
    if (!key) continue;
    await setProp(key, { kind: 'rfi', raised: bd(r.raised), dueSetByApp: true });
    if (r.blocks && actKey[r.blocks]) {
      await jira(route`/rest/api/3/issueLink`, {
        method: 'POST',
        body: JSON.stringify({ type: { name: 'Blocks' }, outwardIssue: { key: actKey[r.blocks] }, inwardIssue: { key } }),
      });
    }
  }
  // 4. Run the project check once, so the overdue RFI is flagged and the held-up pour opens its delay event.
  const check = await checkProject(projectKey, settings);
  // 5. A short spec extract in Confluence, so the spec check has something to find (skipped without Confluence).
  const spec = await addSampleSpec(projectKey, settings);
  return { created: acts.length + rfis.length + check.opened.length, opened: check.opened, flagged: check.flagged, spec };
});

export const handler = resolver.getDefinitions();
