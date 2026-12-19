// Site Clock spec check: plain Node, no Forge.
import test from 'node:test';
import assert from 'node:assert/strict';
import { clausesFrom, specHits } from '../src/lib/spec-core.js';
import { SAMPLE_RFIS, sampleSpecStorage } from '../src/lib/demo.js';

const clauses = clausesFrom(sampleSpecStorage());
const q = (prefix) => SAMPLE_RFIS.find((r) => r.summary.startsWith(prefix));
const ask = (r) => `${r.summary}\n${r.question}`;

test('the sample spec splits into clauses under their sections', () => {
  assert.equal(clauses.length, 6);
  assert.ok(clauses.some((c) => c.id === '05 52 00 cl. 2.3'));
});

test('the balustrade RFI finds spec clause 05 52 00 cl. 2.3', () => {
  const hits = specHits(ask(q('RFI-021')), clauses);
  for (const h of hits) console.log('RFI-021', h.label, h.score.toFixed(2));
  assert.equal(hits[0]?.label, '05 52 00 cl. 2.3');
});

test('the door RFI finds the hardware clause; the riser sleeve RFI finds nothing', () => {
  assert.equal(specHits(ask(q('RFI-022')), clauses)[0]?.label, '08 71 00 cl. 1.4');
  const sleeves = specHits(ask(q('RFI-019')), clauses);
  for (const h of sleeves) console.log('RFI-019', h.label, h.score.toFixed(2));
  assert.equal(sleeves.length, 0);
});
