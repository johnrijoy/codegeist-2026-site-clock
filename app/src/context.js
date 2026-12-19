/**
 * Site Clock: the status lozenge beside "Site Clock" in a work item's side panel (jira:issueContext
 * dynamicProperties). Shown without opening the panel: "Holding up work", "2 days overdue", "Notice in 26 days".
 *
 * Runs as the app (Jira calls it with no user), reads only the work item, its blocked work and the project's
 * settings, and returns no lozenge for work items Site Clock doesn't track.
 */
import { jira, route } from './lib/jira';
import { getSettings, todayIn } from './lib/settings';
import { PROP, RFI_FIELDS, RFI_LABEL, DELAY_LABEL, propOf, clockFor, heldFor, delayRow } from './lib/model';
import { rfiLozenge, delayLozenge } from './lib/status';

const BASE = { title: 'Site Clock' };

export async function contextStatus(payload) {
  const key = payload?.extension?.issue?.key ?? payload?.context?.extension?.issue?.key;
  if (!key) return BASE;
  try {
    const issue = await jira(route`/rest/api/3/issue/${key}?fields=${RFI_FIELDS.join(',')}&properties=${PROP}`, {}, 'app');
    const labels = issue.fields.labels || [];
    const settings = await getSettings(issue.fields.project.key);
    const today = todayIn(settings.timeZone);
    let lz = null;
    if (labels.includes(DELAY_LABEL) && propOf(issue).kind === 'delay') {
      lz = delayLozenge(delayRow(issue, settings, today));
    } else if (labels.includes(RFI_LABEL)) {
      const clock = clockFor(issue, settings, today);
      lz = rfiLozenge(clock, await heldFor(issue, clock, settings, today, 'app'));
    }
    return lz ? { ...BASE, status: { type: 'lozenge', value: { label: lz.label, type: lz.type } } } : BASE;
  } catch (err) {
    console.error(`contextStatus ${key}: ${err.message}`);
    return BASE;
  }
}
