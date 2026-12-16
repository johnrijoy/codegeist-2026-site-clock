// Site Clock engine tests: plain Node, no Forge. Run with `npm test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { refs, similar, addBusinessDays, addCalendarDays, businessDaysBetween, adfToText } from '../src/lib/rfi.js';
import { calendarDaysBetween, newDelayEvent, noticeClock, exposure, money } from '../src/lib/delay.js';
import { SAMPLE_RFIS, adf } from '../src/lib/demo.js';
import { toStorage } from '../src/lib/storage-format.js';

// South Australian public holidays over the build period (same as the default settings).
const SA = ['2026-12-25', '2026-12-28', '2027-01-01', '2027-01-26', '2027-03-08', '2027-03-26', '2027-03-29', '2027-04-05'];
const text = (r) => `${r.summary}\n${r.question}`;

test('refs finds spec sections and drawing numbers in different spellings', () => {
  const r = refs('Door width at D3.12 on drawing A301: hardware spec section 087100; see H-301, S-203 and T-101.');
  assert.deepEqual(r.spec, ['08 71 00']);
  for (const d of ['A-301', 'H-301', 'S-203', 'T-101']) assert.ok(r.dwg.includes(d), `missing ${d}: ${r.dwg}`);
});

test('the duplicate RFI-022 matches RFI-004 strongly and nothing else', () => {
  const corpus = SAMPLE_RFIS.slice(0, 7).map((r) => ({ id: r.summary.slice(0, 7), text: text(r) }));
  const [top, ...rest] = similar(text(SAMPLE_RFIS[7]), corpus, 3);
  assert.equal(top.id, 'RFI-004');
  assert.ok(top.score > 1, `score ${top.score}`);
  assert.deepEqual(top.shared.sort(), ['08 71 00', 'A-301']);
  for (const m of rest) assert.ok(m.score < 0.3, `${m.id} scored ${m.score}`);
});

test('an unrelated RFI does not match', () => {
  const corpus = SAMPLE_RFIS.slice(0, 5).map((r) => ({ id: r.summary.slice(0, 7), text: text(r) }));
  const top = similar(text(SAMPLE_RFIS[5]), corpus, 1)[0];
  assert.ok(!top || top.score < 0.3);
});

test('business days skip weekends and public holidays', () => {
  // Fri 18 Dec + 7 business days, skipping Christmas and the Boxing Day holiday (Mon 28 Dec) and New Year's Day.
  assert.equal(addBusinessDays('2026-12-18', 7, SA), '2026-12-31');
  assert.equal(businessDaysBetween('2026-12-17', '2026-12-31', SA), 8);
  assert.equal(businessDaysBetween('2026-12-31', '2026-12-29', SA), -2);
  assert.equal(addBusinessDays('2026-12-16', -9, SA), '2026-12-03');
});

test('calendar days', () => {
  assert.equal(addCalendarDays('2026-12-14', 28), '2027-01-11');
  assert.equal(calendarDaysBetween('2026-12-16', '2027-01-11'), 26);
  assert.equal(calendarDaysBetween('2027-01-11', '2026-12-16'), -26);
});

test('a delay event gets its notice deadline from the contract settings', () => {
  const settings = { contractForm: 'AS 4000', noticeDays: 28, noticeClause: 'cl. 34.3' };
  const ev = newDelayEvent({ rfi: 'T2-10', activity: 'T2-2', aware: '2026-12-14', settings });
  assert.equal(ev.noticeDue, '2027-01-11');
  assert.equal(ev.clause, 'cl. 34.3');

  assert.deepEqual(
    (({ left, daysHeld, state }) => ({ left, daysHeld, state }))(noticeClock(ev, '2026-12-16')),
    { left: 26, daysHeld: 2, state: 'open' }
  );
  assert.equal(noticeClock(ev, '2027-01-05').state, 'soon');
  assert.equal(noticeClock(ev, '2027-01-12').state, 'passed');
  assert.equal(noticeClock({ ...ev, noticeSent: '2026-12-20' }, '2027-01-12').state, 'sent');
});

test('NEC4 counts eight weeks', () => {
  const ev = newDelayEvent({ rfi: 'X-1', activity: 'X-2', aware: '2026-12-14', settings: { contractForm: 'NEC4 ECC', noticeDays: 56, noticeClause: 'cl. 61.3' } });
  assert.equal(ev.noticeDue, '2027-02-08');
});

test('delay damages are the contract rate times the days held, and zero when no rate is set', () => {
  assert.deepEqual(exposure(3, 12000), { rate: 12000, days: 3, total: 36000 });
  assert.equal(exposure(3, 0).total, 0);
  assert.equal(money(36000), '$36,000');
});

test('ADF text keeps one line per paragraph', () => {
  assert.equal(adfToText(adf(['a line', 'Answer: x'])).trim().replace(/\n+/g, '\n'), 'a line\nAnswer: x');
});

test('notice text becomes Confluence storage format, escaped, with bold and line breaks', () => {
  assert.equal(
    toStorage('**Notice of Delay**\n\nTo: [Name]\n[Address]\n\nA < B & C'),
    '<p><strong>Notice of Delay</strong></p><p>To: [Name]<br/>[Address]</p><p>A &lt; B &amp; C</p>'
  );
  assert.equal(toStorage('# Notice'), '<h2>Notice</h2>');
});
