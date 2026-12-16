/**
 * Site Clock: backend functions the issue panel calls with invoke().
 *
 * All Jira calls use asUser(), so Jira itself checks that the person looking at the panel may see (or create)
 * the work items involved. Nothing leaves Atlassian: no external services, no LLM calls.
 */
import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { refs, similar, addBusinessDays, businessDaysBetween, adfToText } from '../lib/rfi';
import { DEFAULTS, RFI_LABEL, ANSWERED_LABEL, SAMPLE_RFIS, adf } from '../lib/demo';

const resolver = new Resolver();

/** Call the Jira REST API as the current user and return parsed JSON, throwing a readable error on failure. */
async function jira(path, options = {}) {
  const res = await api.asUser().requestJira(path, {
    ...options,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Jira ${res.status}: ${body.slice(0, 300)}`);
  }
  return res.status === 204 ? null : res.json();
}

/** Split a description into the question and, if present, the answer (the text after an "Answer:" line). */
function splitAnswer(text) {
  const i = text.search(/^\s*answer\s*:/im);
  if (i < 0) return { question: text.trim(), answer: null };
  return { question: text.slice(0, i).trim(), answer: text.slice(i).replace(/^\s*answer\s*:\s*/i, '').trim() };
}

/** Today's date (YYYY-MM-DD) in Adelaide, the demo project's time zone. */
function today() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Adelaide' }).format(new Date());
}

/**
 * Everything the issue panel shows for one work item:
 * - whether it is an RFI (has the "rfi" label)
 * - spec and drawing references found in its text
 * - earlier RFIs in the same project that probably ask the same question, with their answers
 * - the reply clock: due date in business days and how many business days are left
 */
resolver.define('getPanel', async ({ context }) => {
  const key = context.extension.issue.key;
  const issue = await jira(route`/rest/api/3/issue/${key}?fields=summary,description,labels,created,duedate,project,status`);
  const f = issue.fields;
  const isRfi = (f.labels || []).includes(RFI_LABEL);
  const text = `${f.summary}\n${adfToText(f.description)}`;
  const { question } = splitAnswer(text);

  if (!isRfi) return { key, isRfi, projectKey: f.project.key };

  // Other RFIs in the same project (newest first). 100 is plenty for a demo; M2 pages through more.
  const search = await jira(route`/rest/api/3/search/jql`, {
    method: 'POST',
    body: JSON.stringify({
      jql: `project = "${f.project.key}" AND labels = "${RFI_LABEL}" AND key != "${key}" ORDER BY created DESC`,
      fields: ['summary', 'description', 'labels', 'status', 'created'],
      maxResults: 100,
    }),
  });
  const corpus = (search.issues || []).map((i) => {
    const body = splitAnswer(`${i.fields.summary}\n${adfToText(i.fields.description)}`);
    return {
      id: i.key,
      summary: i.fields.summary,
      status: i.fields.status?.name,
      answered: (i.fields.labels || []).includes(ANSWERED_LABEL) || Boolean(body.answer),
      answer: body.answer,
      text: body.question, // compare questions with questions, not with answers
    };
  });
  const matches = similar(question, corpus, 3)
    .filter((m) => m.score >= DEFAULTS.matchThreshold)
    .map(({ text: _t, ...m }) => m);

  // Reply clock: from the date the RFI was raised, plus the contract's reply window in business days.
  const raised = f.created.slice(0, 10);
  const due = f.duedate || addBusinessDays(raised, DEFAULTS.replyDays, DEFAULTS.holidays);
  const left = businessDaysBetween(today(), due, DEFAULTS.holidays);
  const answered = (f.labels || []).includes(ANSWERED_LABEL);

  return {
    key,
    isRfi,
    projectKey: f.project.key,
    refs: refs(question),
    matches,
    clock: { raised, due, left, replyDays: DEFAULTS.replyDays, answered, dueFromField: Boolean(f.duedate) },
  };
});

/** Add the "rfi" label to the current work item, so Site Clock treats it as an RFI. */
resolver.define('markAsRfi', async ({ context }) => {
  const key = context.extension.issue.key;
  await jira(route`/rest/api/3/issue/${key}`, {
    method: 'PUT',
    body: JSON.stringify({ update: { labels: [{ add: RFI_LABEL }] } }),
  });
  return { ok: true };
});

/**
 * Create the sample RFI log in the current project, so a judge sees the app working on a fresh site.
 * Uses the project's "Task" type (or its first standard type). Skips if sample RFIs already exist.
 */
resolver.define('addSampleRfis', async ({ context }) => {
  const key = context.extension.issue.key;
  const issue = await jira(route`/rest/api/3/issue/${key}?fields=project`);
  const projectKey = issue.fields.project.key;

  const existing = await jira(route`/rest/api/3/search/jql`, {
    method: 'POST',
    body: JSON.stringify({ jql: `project = "${projectKey}" AND labels = "site-clock-sample"`, fields: ['summary'], maxResults: 1 }),
  });
  if ((existing.issues || []).length) return { created: 0, note: 'Sample RFIs are already in this project.' };

  const project = await jira(route`/rest/api/3/project/${projectKey}`);
  const types = (project.issueTypes || []).filter((t) => !t.subtask);
  const type = types.find((t) => t.name === 'Task') || types[0];
  if (!type) throw new Error('This project has no standard work-item type to create RFIs with.');

  const issueUpdates = SAMPLE_RFIS.map((r) => ({
    fields: {
      project: { key: projectKey },
      issuetype: { id: type.id },
      summary: r.summary,
      description: adf([r.question, r.answer ? `Answer: ${r.answer}` : null]),
      labels: [RFI_LABEL, 'site-clock-sample', ...(r.answer ? [ANSWERED_LABEL] : [])],
    },
  }));
  const result = await jira(route`/rest/api/3/issue/bulk`, { method: 'POST', body: JSON.stringify({ issueUpdates }) });
  return { created: (result.issues || []).length, errors: (result.errors || []).length };
});

export const handler = resolver.getDefinitions();
