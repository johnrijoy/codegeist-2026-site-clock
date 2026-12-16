/**
 * Site Clock: backend functions the panel and the project page call with invoke().
 *
 * All Jira calls here run as the signed-in user, so Jira checks they may see or change the work items involved.
 * Nothing leaves Atlassian: no external services, no LLM calls.
 */
import Resolver from '@forge/resolver';
import { jira, route, searchAll, jq } from '../lib/jira';
import { refs, similar, addBusinessDays } from '../lib/rfi';
import { getSettings, saveSettings, todayIn, CONTRACT_FORMS } from '../lib/settings';
import {
  RFI_LABEL, ANSWERED_LABEL, PROP, RFI_FIELDS, clockFor, heldFor, rfiLog, flagOverdue, questionOf, splitAnswer,
} from '../lib/model';
import { MATCH_THRESHOLD, SAMPLE_LABEL, SAMPLE_ACTIVITIES, SAMPLE_RFIS, adf } from '../lib/demo';
import { adfToText } from '../lib/rfi';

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
  const isRfi = (f.labels || []).includes(RFI_LABEL);
  if (!isRfi) return { key, isRfi, projectKey };

  const settings = await getSettings(projectKey);
  const today = todayIn(settings.timeZone);
  const { question } = questionOf(issue);

  // Earlier RFIs in the same project, compared question to question.
  const others = await searchAll(
    `project = ${jq(projectKey)} AND labels = ${jq(RFI_LABEL)} AND key != ${jq(key)} ORDER BY created DESC`,
    ['summary', 'description', 'labels', 'status'],
    'user',
    300
  );
  const corpus = others.map((i) => {
    const body = splitAnswer(`${i.fields.summary}\n${adfToText(i.fields.description)}`);
    return {
      id: i.key,
      summary: i.fields.summary,
      status: i.fields.status?.name,
      answered: (i.fields.labels || []).includes(ANSWERED_LABEL) || Boolean(body.answer),
      answer: body.answer,
      text: body.question,
    };
  });
  const matches = similar(question, corpus, 3)
    .filter((m) => m.score >= MATCH_THRESHOLD)
    .map(({ text: _t, ...m }) => ({ ...m, strength: m.shared.length >= 2 || m.textScore >= 0.5 ? 'High' : 'Medium' }));

  const clock = clockFor(issue, settings, today);
  const held = await heldFor(issue, clock, settings, today);
  return { key, isRfi, projectKey, today, refs: refs(question), matches, clock, held, replyDays: settings.replyDays };
});

/** Add the "rfi" label to the current work item, so Site Clock treats it as an RFI. */
resolver.define('markAsRfi', async ({ context }) => {
  await jira(route`/rest/api/3/issue/${context.extension.issue.key}`, {
    method: 'PUT',
    body: JSON.stringify({ update: { labels: [{ add: RFI_LABEL }] } }),
  });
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

/** Run the overdue check now (the same check the daily trigger runs). */
resolver.define('runOverdueCheck', async ({ context }) => {
  const projectKey = await projectKeyOf(context);
  const flagged = await flagOverdue(projectKey, await getSettings(projectKey));
  return { flagged };
});

/**
 * Create the sample project content in the current project, dated relative to today:
 * three scheduled activities, eight RFIs (five answered), and "blocks" links from the open RFIs to the work they
 * hold up. Does nothing if the sample is already there.
 */
resolver.define('addSampleRfis', async ({ context }) => {
  const projectKey = await projectKeyOf(context);
  const existing = await searchAll(`project = ${jq(projectKey)} AND labels = ${jq(SAMPLE_LABEL)}`, ['summary'], 'user', 1);
  if (existing.length) return { created: 0, note: 'The sample RFIs are already in this project.' };

  const settings = await getSettings(projectKey);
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
    await jira(route`/rest/api/3/issue/${key}/properties/${PROP}`, {
      method: 'PUT',
      body: JSON.stringify({ raised: bd(r.raised), dueSetByApp: true }),
    });
    if (r.blocks && actKey[r.blocks]) {
      await jira(route`/rest/api/3/issueLink`, {
        method: 'POST',
        body: JSON.stringify({ type: { name: 'Blocks' }, outwardIssue: { key: actKey[r.blocks] }, inwardIssue: { key } }),
      });
    }
  }
  return { created: acts.length + rfis.length };
});

export const handler = resolver.getDefinitions();
