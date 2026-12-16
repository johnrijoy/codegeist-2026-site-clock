/**
 * Site Clock: the delay-notice clock (pure functions, no Forge imports, so they can be unit-tested).
 *
 * A delay event is opened when an overdue RFI is holding up work that has reached its needed-by date: from that
 * day the delay has become apparent, and the contract's notice period starts. Notice periods are calendar days
 * (AS 4000 cl. 34.3, FIDIC 2017 Sub-Clause 20.2.1 and NEC4 cl. 61.3 all count calendar days from awareness).
 */
import { addCalendarDays } from './rfi.js';

/** Whole calendar days from one ISO date to another (negative if `to` is earlier). */
export function calendarDaysBetween(from, to) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
}

/** The facts stored on a new delay event, from the RFI, the held activity and the contract settings. */
export function newDelayEvent({ rfi, activity, aware, settings }) {
  return {
    kind: 'delay',
    rfi,
    activity,
    aware,
    contractForm: settings.contractForm,
    noticeDays: settings.noticeDays,
    clause: settings.noticeClause,
    noticeDue: addCalendarDays(aware, settings.noticeDays),
    noticeSent: null,
  };
}

/**
 * The notice clock for a delay event on a given day.
 * state: 'sent' | 'open' (more than 7 days left) | 'soon' (7 days or fewer) | 'passed' (the notice period is over).
 */
export function noticeClock(event, today) {
  const left = calendarDaysBetween(today, event.noticeDue);
  const daysHeld = Math.max(0, calendarDaysBetween(event.aware, today));
  let state = 'open';
  if (event.noticeSent) state = 'sent';
  else if (left < 0) state = 'passed';
  else if (left <= 7) state = 'soon';
  return { ...event, left, daysHeld, state };
}

/**
 * What the delay could cost if it pushes out completion: the contract's delay damages per day times the days held
 * so far. Zero when no daily rate is set. The figure is the project's own contract rate, not an estimate.
 */
export function exposure(daysHeld, damagesPerDay) {
  const rate = Number(damagesPerDay) || 0;
  return { rate, days: daysHeld, total: rate * daysHeld };
}

/** "$12,000" style money for a whole-dollar amount. */
export function money(n) {
  return `$${Math.round(Number(n) || 0).toLocaleString('en-AU')}`;
}
