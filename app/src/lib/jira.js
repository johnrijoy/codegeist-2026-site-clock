/**
 * Site Clock: small helpers around the Jira REST API.
 *
 * jira(path, options, as): as = 'user' (default; Jira checks the viewer's permissions) or 'app' (used only by the
 * scheduled overdue check, which runs with no user).
 */
import api, { route } from '@forge/api';

export { route };

export async function jira(path, options = {}, as = 'user') {
  const client = as === 'app' ? api.asApp() : api.asUser();
  const res = await client.requestJira(path, {
    ...options,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Jira ${res.status}: ${body.slice(0, 300)}`);
  }
  // Some calls (204 No Content, issue links) return an empty body.
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

/** Run a JQL search and return all matching issues (pages of 100, up to `limit`). */
export async function searchAll(jql, fields, as = 'user', limit = 500) {
  const issues = [];
  let nextPageToken;
  do {
    const page = await jira(route`/rest/api/3/search/jql`, {
      method: 'POST',
      body: JSON.stringify({ jql, fields, maxResults: 100, ...(nextPageToken ? { nextPageToken } : {}) }),
    }, as);
    issues.push(...(page.issues || []));
    nextPageToken = page.nextPageToken;
  } while (nextPageToken && issues.length < limit);
  return issues;
}

/** Quote a value for use inside JQL. */
export const jq = (s) => `"${String(s).replace(/["\\]/g, '\\$&')}"`;
