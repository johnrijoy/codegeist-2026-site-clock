# Tasks: Site Clock

Submission deadline: **Tue Dec 22, 2026, 12:00 PM PST = Wed Dec 23, 06:30 ACDT**. Target: final submit by **Tue Dec 22, 20:00 ACDT** (10.5 h buffer).
Budget: about 24 build hours (4+ h/day). Track: Apps for Specialized Industries. Bonus: Rovo agents (or Rovo MCP if time).

## Before building (you)
- [x] Join Codegeist 2026 on Devpost (2026-12-16) (registration closes with submissions)
- [x] `npm i -g @forge/cli` (14.2.0; 16.x needs Node 22.23+), then `forge login` (2026-12-16)
- [x] `forge site provision`: one-atlas-gexr.atlassian.net, expires 2027-03-16 (free Codegeist dev site with Rovo, 90 days)

## Milestones (ACDT)
- [x] **M1 (done Wed Dec 16): the risky part works.** Hello-world deployed to the dev site. RFI work-item type plus an issue panel showing parsed spec and drawing references and "possibly answered in RFI-xxx" (port `research/spikes/rfi_parse.mjs`).
- [x] **M2 (done Wed Dec 16): clocks.** Reply clock in business days with holidays (from a Contract settings page). Daily scheduled trigger: overdue flag plus comment. "Holding <activity>" via Jira "blocks" links, with the activity's dates.
- [ ] **M3 Sun Dec 20: the chain end to end.** Overdue RFI plus slipped activity opens a Delay Event with its notice deadline (clause and days from settings). Rovo agent "Site Clock" with actions: findSimilarRfis, whatIsHeldUp, draftDelayNotice (facts from the app, Rovo writes, saved as a Confluence draft). Seed-demo button (Tower 2 project, 12 RFIs, 6 activities, contract page). First Devpost draft saved.
- [ ] **M4 Mon Dec 21 – Tue Dec 22: ship.** Project overview page, empty states, a second-site install test, video (under 5 min), write-up, install link (production deploy, distribution on). Submit by Tue 20:00.

## Cut order (if behind)
1. Rovo MCP → 2. "Slack left" calculation (show "held" only) → 3. overview page (use a JQL filter) → 4. Confluence draft (Rovo replies in chat only).
Never cut: the "answered before" panel, the reply clock, the Delay Event notice clock, the seed-demo button.

## Facts to verify (before M3)
- [ ] Notice periods from public summaries: FIDIC 2017 cl. 20.2.1 (28 days), NEC4 cl. 61.3 (8 weeks), AS 4000 cl. 34.2 (28 days). Shown as editable per-contract settings, never as legal advice.

## Next cycle (from the latest judge review)
- (none yet)

## Found while building
- [x] Panel shown automatically: `jira:issueContext` (Apps section of the side panel) on every work item.
- [ ] Polish: a glance or badge that shows "2 days overdue" without expanding the side panel.
- [x] Match strength shown as High / Medium.
- [x] Node 24 runtime (the template's nodejs26.x is rejected by CLI 14.2).
- [ ] "Check overdue RFIs now" comments as the clicking user; the daily trigger comments as the app. Fine, but say so in the README.

## Submission checklist (HACKATHON_BRIEF.md)
- [ ] Installation link: production deploy plus distribution on; installs and works on a judge's site; stays live to Feb 4, 2027 ACDT
- [ ] Detailed setup steps (seed-demo button) in the description
- [ ] Video under 5 min, public on YouTube, shows it working in Jira and Confluence, no copyrighted music
- [ ] Text: features, plus how it meets the tech requirement (Forge plus Jira, Confluence, Rovo)
- [ ] Category: Specialized Industries; bonus: Rovo agents (and MCP if built)
- [ ] Public repo with LICENSE (optional, recommended)
- [ ] No secrets in git history
- [ ] Submission text drafted (event folder: research/submission-draft.md)
