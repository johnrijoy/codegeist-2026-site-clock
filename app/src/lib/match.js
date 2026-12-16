/**
 * Site Clock: "possibly answered before". Compares one RFI's question with the other RFIs in the project
 * (text similarity plus shared spec sections and drawing numbers; see src/lib/rfi.js). Used by the panel and Rovo.
 */
import { searchAll, jq } from './jira';
import { similar, adfToText } from './rfi';
import { RFI_LABEL, ANSWERED_LABEL, splitAnswer } from './model';
import { MATCH_THRESHOLD } from './demo';

export async function matchesFor(projectKey, key, question, as = 'user', k = 3) {
  const others = await searchAll(
    `project = ${jq(projectKey)} AND labels = ${jq(RFI_LABEL)}${key ? ` AND key != ${jq(key)}` : ''} ORDER BY created DESC`,
    ['summary', 'description', 'labels', 'status'],
    as,
    500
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
  return similar(question, corpus, k)
    .filter((m) => m.score >= MATCH_THRESHOLD)
    .map(({ text: _t, ...m }) => ({ ...m, strength: m.shared.length >= 2 || m.textScore >= 0.5 ? 'High' : 'Medium' }));
}
