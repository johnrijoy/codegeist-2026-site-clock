/**
 * Site Clock: the daily overdue check (scheduled trigger).
 *
 * Runs once a day as the app (there is no signed-in user). Finds every project with open RFIs and, for each RFI
 * past its due date, posts one comment saying how late it is and what it holds up, then labels it "rfi-overdue"
 * so it is not commented on again. Where an unanswered RFI holds up work past its needed-by date, it opens a delay
 * event with the contract's notice deadline (once per RFI and work item).
 */
import { searchAll, jq } from './lib/jira';
import { getSettings } from './lib/settings';
import { checkProject, RFI_LABEL } from './lib/model';

export async function run() {
  const open = await searchAll(`labels = ${jq(RFI_LABEL)} AND statusCategory != Done`, ['project'], 'app', 1000);
  const projects = [...new Set(open.map((i) => i.fields.project.key))];
  const flagged = {};
  for (const projectKey of projects) {
    try {
      flagged[projectKey] = await checkProject(projectKey, await getSettings(projectKey), 'app');
    } catch (e) {
      console.error(`Site Clock: overdue check failed for ${projectKey}: ${e.message}`);
    }
  }
  console.log(`Site Clock: overdue check done ${JSON.stringify(flagged)}`);
  // Scheduled triggers must answer with a status code.
  return { statusCode: 204 };
}
