/**
 * Site Clock: small helpers around the Jira REST API.
 *
 * jira(path, options, as): as = 'user' (default; Jira checks the viewer's permissions) or 'app' (used only by the
 * scheduled overdue check, which runs with no user).
 */
import api, { route } from '@forge/api';

export { route };

export async function jira(path, options = {}, as = 'user') {
  return call('requestJira', path, options, as);
}

/** The same for the Confluence REST API (used to save delay-notice drafts). */
export async function confluence(path, options = {}, as = 'user') {
  return call('requestConfluence', path, options, as);
}

async function call(method, path, options, as) {
  const client = as === 'app' ? api.asApp() : api.asUser();
  const res = await client[method](path, {
    ...options,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  if (!res.ok) {
    const body = await res.text();
    const err = new Error(`${method === 'requestJira' ? 'Jira' : 'Confluence'} ${res.status}: ${body.slice(0, 300)}`);
    err.status = res.status;
    throw err;
  }
  // Some calls (204 No Content, issue links) return an empty body.
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

/**
 * Run a JQL search and return the matching issues (pages of 100, up to `limit`).
 * `properties` names issue properties to return with each issue (Jira allows up to 5), so callers don't need one
 * request per issue. The returned array has `capped = true` when there were more results than `limit`.
 */
export async function searchAll(jql, fields, as = 'user', limit = 500, properties = []) {
  const issues = [];
  let nextPageToken;
  do {
    const page = await jira(route`/rest/api/3/search/jql`, {
      method: 'POST',
      body: JSON.stringify({
        jql, fields, maxResults: Math.min(100, limit),
        ...(properties.length ? { properties } : {}),
        ...(nextPageToken ? { nextPageToken } : {}),
      }),
    }, as);
    issues.push(...(page.issues || []));
    nextPageToken = page.nextPageToken;
  } while (nextPageToken && issues.length < limit);
  const out = issues.slice(0, limit);
  out.capped = Boolean(nextPageToken) || issues.length > limit;
  return out;
}

/** Quote a value for use inside JQL. */
export const jq = (s) => `"${String(s).replace(/["\\]/g, '\\$&')}"`;
