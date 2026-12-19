// Site Clock status words and lozenges: plain Node, no Forge.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rfiState, rfiLozenge, delayLozenge, nextStep } from '../src/lib/status.js';

const open = { answered: false, overdue: false, left: 5 };
const late = { answered: false, overdue: true, left: -2 };

test('RFI state: answered beats everything; held work beats overdue', () => {
  assert.equal(rfiState({ ...late, answered: true, overdue: false }, [{ state: 'held' }]), 'answered');
  assert.equal(rfiState(late, [{ state: 'held' }]), 'holding');
  assert.equal(rfiState(open, [{ state: 'late' }]), 'holding');
  assert.equal(rfiState(late, [{ state: 'ok' }]), 'overdue');
  assert.equal(rfiState(open, [{ state: 'risk' }]), 'open');
});

test('RFI lozenge words and colours', () => {
  assert.deepEqual(rfiLozenge(late, []), { label: '2 days overdue', type: 'removed' });
  assert.deepEqual(rfiLozenge({ ...late, left: -1 }, []), { label: '1 day overdue', type: 'removed' });
  assert.deepEqual(rfiLozenge(late, [{ state: 'held' }]), { label: 'Holding up work', type: 'removed' });
  assert.deepEqual(rfiLozenge({ ...open, left: 2 }, []), { label: '2 days to reply', type: 'moved' });
  assert.deepEqual(rfiLozenge(open, []), { label: '5 days to reply', type: 'inprogress' });
});

test('delay lozenge follows the notice clock', () => {
  assert.equal(delayLozenge({ state: 'open', left: 26 }).label, 'Notice in 26 days');
  assert.equal(delayLozenge({ state: 'soon', left: 1 }).type, 'removed');
  assert.equal(delayLozenge({ state: 'passed', left: -3 }).label, 'Notice deadline passed');
  assert.equal(delayLozenge({ state: 'sent', left: 10 }).type, 'success');
});

test('needs-action order: passed notice, then notices due soonest, then held-up work, then overdue, then slack', () => {
  const items = [
    { kind: 'rfi', key: 'R-slack', ...open, held: [{ key: 'A', state: 'risk', slack: 1 }] },
    { kind: 'rfi', key: 'R-late', ...late, held: [] },
    { kind: 'rfi', key: 'R-held', ...late, held: [{ key: 'P', state: 'held' }], heldText: 'Level 3 slab pour' },
    { kind: 'delay', key: 'D-26', state: 'open', left: 26, noticeDueText: 'Mon 11 Jan 2027' },
    { kind: 'delay', key: 'D-3', state: 'soon', left: 3, noticeDueText: 'Tue 22 Dec 2026' },
    { kind: 'delay', key: 'D-past', state: 'passed', left: -1 },
    { kind: 'delay', key: 'D-sent', state: 'sent', left: 5 },
    { kind: 'rfi', key: 'R-done', ...open, answered: true, held: [] },
  ];
  const order = items.map((it) => ({ key: it.key, s: nextStep(it) })).filter((x) => x.s).sort((a, b) => a.s.weight - b.s.weight).map((x) => x.key);
  assert.deepEqual(order, ['D-past', 'D-3', 'D-26', 'R-held', 'R-late', 'R-slack']);
  assert.match(nextStep(items[2]).text, /Level 3 slab pour/);
});
