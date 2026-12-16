/**
 * Site Clock: per-project contract settings, stored in Forge key-value storage (data stays in Atlassian).
 *
 * One record per Jira project, key "settings:<PROJECT_KEY>". Anything not saved yet falls back to DEFAULTS.
 */
import { kvs } from '@forge/kvs';

/**
 * Standard contract forms and their delay-notice periods.
 * These are starting points the project team must check against their own contract (special conditions often
 * change them); the settings page says so. Site Clock never gives legal advice.
 */
export const CONTRACT_FORMS = {
  'AS 4000': { noticeDays: 28, clause: 'cl. 34.2', note: 'Claim for extension of time: within 28 days of when the delay should reasonably have become apparent.' },
  'FIDIC Red Book 2017': { noticeDays: 28, clause: 'Sub-Clause 20.2.1', note: 'Notice of Claim: within 28 days of becoming aware, or when the Contractor should have become aware.' },
  'NEC4 ECC': { noticeDays: 56, clause: 'cl. 61.3', note: 'Notify a compensation event within eight weeks of becoming aware of it.' },
  Custom: { noticeDays: 28, clause: '', note: 'Enter the notice period and clause from your contract.' },
};

export const DEFAULT_SETTINGS = {
  contractName: 'Tower 2 main contract',
  contractForm: 'AS 4000',
  // Business days the designer has to answer an RFI.
  replyDays: 7,
  // Calendar days to give notice of a delay, and the clause it comes from (from the contract form unless changed).
  noticeDays: CONTRACT_FORMS['AS 4000'].noticeDays,
  noticeClause: CONTRACT_FORMS['AS 4000'].clause,
  // Public holidays skipped by the reply clock (South Australia, over the build period).
  holidays: ['2026-12-25', '2026-12-28', '2027-01-01', '2027-01-26', '2027-03-08', '2027-03-26', '2027-03-29', '2027-04-05'],
  timeZone: 'Australia/Adelaide',
  // Business days of slack below which a held activity is shown as at risk.
  slackWarnDays: 2,
};

const keyFor = (projectKey) => `settings:${projectKey}`;

/** Settings for a project, with defaults filled in. */
export async function getSettings(projectKey) {
  const saved = (await kvs.get(keyFor(projectKey))) || {};
  return { ...DEFAULT_SETTINGS, ...saved };
}

/** Validate and save settings for a project. Returns the saved settings. */
export async function saveSettings(projectKey, input) {
  const clean = {
    contractName: String(input.contractName || DEFAULT_SETTINGS.contractName).slice(0, 120),
    contractForm: CONTRACT_FORMS[input.contractForm] ? input.contractForm : 'Custom',
    replyDays: clampInt(input.replyDays, 1, 60, DEFAULT_SETTINGS.replyDays),
    noticeDays: clampInt(input.noticeDays, 1, 365, DEFAULT_SETTINGS.noticeDays),
    noticeClause: String(input.noticeClause || '').slice(0, 60),
    holidays: parseHolidays(input.holidays),
    timeZone: DEFAULT_SETTINGS.timeZone,
    slackWarnDays: clampInt(input.slackWarnDays, 0, 30, DEFAULT_SETTINGS.slackWarnDays),
  };
  await kvs.set(keyFor(projectKey), clean);
  return clean;
}

function clampInt(v, min, max, fallback) {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

/** Accept an array or text with one date per line / comma; keep valid YYYY-MM-DD dates only, sorted. */
export function parseHolidays(v) {
  const list = Array.isArray(v) ? v : String(v || '').split(/[\s,;]+/);
  return [...new Set(list.map((s) => String(s).trim()).filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s)))].sort();
}

/** Today's date (YYYY-MM-DD) in the project's time zone. */
export function todayIn(timeZone) {
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date());
}
