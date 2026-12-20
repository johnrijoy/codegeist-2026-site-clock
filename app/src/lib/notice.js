/**
 * Site Clock: save a delay-notice draft.
 *
 * Saves the notice as a Confluence draft page (status "draft", so nothing is published until a person reviews it)
 * in the project's notice space, or the first space the user can see. If Confluence isn't available (the app isn't
 * installed there, or the user can't create pages), the draft is added as a comment on the delay event instead, so
 * it is never lost. Either way the delay event gets a comment pointing to it.
 */
import { jira, confluence, route } from './jira';
import { PROP, propOf, human } from './model';
import { adf } from './demo';
import { todayIn } from './settings';
import { letterStorage } from './storage-format.js';

export async function findSpace(spaceKey) {
  // route`` escapes each value, so the query string is written out rather than passed in as one value.
  const res = spaceKey
    ? await confluence(route`/wiki/api/v2/spaces?keys=${spaceKey}&limit=1`)
    : await confluence(route`/wiki/api/v2/spaces?limit=25&status=current`);
  const spaces = res?.results || [];
  return spaces.find((s) => s.type === 'global') || spaces[0] || null;
}

export async function saveNoticeDraft({ key, title, text, settings }) {
  const today = todayIn(settings.timeZone);
  const ev = await jira(route`/rest/api/3/issue/${key}?fields=summary&properties=${PROP}`);
  const prop = propOf(ev);
  if (prop.kind !== 'delay') throw new Error(`${key} is not a Site Clock delay event.`);
  const pageTitle = (title || `Notice of delay: ${ev.fields.summary}`).slice(0, 200) + ` (${key}, draft ${today})`;

  let saved;
  try {
    const space = await findSpace(settings.noticeSpaceKey);
    if (!space) throw new Error('No Confluence space found.');
    const page = await confluence(route`/wiki/api/v2/pages`, {
      method: 'POST',
      body: JSON.stringify({ spaceId: space.id, status: 'draft', title: pageTitle, body: { representation: 'storage', value: letterStorage(text, {
        contract: [settings.contractName, prop.contractForm].filter(Boolean).join(', '),
        clause: prop.clause ? `${prop.clause} (${prop.noticeDays} days)` : '',
        delayEvent: `${key}: ${ev.fields.summary}`,
        rfi: prop.rfi, work: prop.activity, aware: human(prop.aware), noticeDue: human(prop.noticeDue),
      }) } }),
    });
    const base = page?._links?.base || '';
    const url = `${base}${page?._links?.editui || page?._links?.webui || ''}`;
    saved = { where: 'confluence', space: space.key, pageId: page.id, url, title: pageTitle };
  } catch (e) {
    await jira(route`/rest/api/3/issue/${key}/comment`, {
      method: 'POST',
      body: JSON.stringify({ body: adf([`Delay notice draft (${human(today)}), for review before sending:`, ...String(text).split(/\n\s*\n/)]) }),
    });
    saved = { where: 'jira-comment', reason: String(e.message || e).slice(0, 200) };
  }

  await jira(route`/rest/api/3/issue/${key}/properties/${PROP}`, { method: 'PUT', body: JSON.stringify({ ...prop, noticeDraft: { ...saved, savedOn: today } }) });
  if (saved.where === 'confluence') {
    await jira(route`/rest/api/3/issue/${key}/comment`, {
      method: 'POST',
      body: JSON.stringify({ body: adf([`Delay notice draft saved in Confluence (space ${saved.space}): ${saved.title}. ${saved.url}`, `Notice due by ${human(prop.noticeDue)}. Review it, send it, then use "Mark notice sent" on this work item.`]) }),
    });
  }
  return saved;
}
