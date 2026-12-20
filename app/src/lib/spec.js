/**
 * Site Clock: checks an open RFI against the project's specification in Confluence.
 * Pages: the sample spec page (if the sample was added) plus pages that mention the RFI's spec sections.
 * Returns [] when Confluence isn't available or nothing matches, so the RFI panel never fails because of it.
 */
import { kvs } from '@forge/kvs';
import { confluence, route } from './jira';
import { refs } from './rfi';
import { clausesFrom, specHits } from './spec-core';
import { findSpace } from './notice';
import { SAMPLE_SPEC_TITLE, sampleSpecStorage } from './demo';

const specKey = (projectKey) => `spec:${projectKey}`;

async function page(id, as) {
  const p = await confluence(route`/wiki/api/v2/pages/${id}?body-format=storage`, {}, as);
  return { id: p.id, title: p.title, storage: p?.body?.storage?.value || '', url: `${p?._links?.base || ''}${p?._links?.webui || ''}` };
}

export async function specFor(projectKey, question, as = 'user', sampleSettings = null) {
  try {
    const ids = new Set();
    let saved = await kvs.get(specKey(projectKey));
    // A sample RFI whose spec page couldn't be saved yet (a new Confluence site has no space): try again now.
    if (!saved?.pageId && sampleSettings) {
      const p = await addSampleSpec(projectKey, sampleSettings);
      if (p) saved = { pageId: p.id };
    }
    if (saved?.pageId) ids.add(String(saved.pageId));
    for (const section of refs(question).spec.slice(0, 2)) {
      const cql = `type = page AND text ~ "${section}"`;
      const res = await confluence(route`/wiki/rest/api/search?cql=${cql}&limit=3`, {}, as).catch(() => null);
      for (const r of res?.results || []) if (r?.content?.id) ids.add(String(r.content.id));
    }
    const pages = (await Promise.all([...ids].slice(0, 5).map((id) => page(id, as).catch(() => null)))).filter(Boolean);
    const clauses = pages.flatMap((p) => clausesFrom(p.storage).map((c) => ({ ...c, pageTitle: p.title, url: p.url })));
    return specHits(question, clauses);
  } catch {
    return [];
  }
}

/** Saves the sample spec extract as a Confluence page for the project. Returns the page, or null without Confluence. */
export async function addSampleSpec(projectKey, settings) {
  try {
    const space = await findSpace(settings.noticeSpaceKey);
    if (!space) return null;
    const p = await confluence(route`/wiki/api/v2/pages`, {
      method: 'POST',
      body: JSON.stringify({ spaceId: space.id, status: 'current', title: `${SAMPLE_SPEC_TITLE} ${projectKey}`, body: { representation: 'storage', value: sampleSpecStorage() } }),
    });
    await kvs.set(specKey(projectKey), { pageId: p.id });
    return { id: p.id, title: p.title };
  } catch {
    return null;
  }
}
