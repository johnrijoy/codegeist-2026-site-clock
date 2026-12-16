# Development log: Site Clock

Newest first. Public: what was built, measured and decided. No secrets, costs, account details or private strategy.

## 2026-12-16 (night): M2 done
- RFI model (`src/lib/model.js`): raised date from the app's issue property (or created), due date from the reply window in business days (or a hand-set Due date), answered by label or Done status, and "holds up" from Jira's standard Blocks links; the blocked work item's Due date is its needed-by date. Slack = business days from the expected answer (due date, or today if overdue) to needed-by; states held, will be late, at risk, ok.
- Contract settings per project in Forge storage (`@forge/kvs`): reply window, contract form (AS 4000, FIDIC 2017, NEC4, custom) with notice period and clause, public holidays. The page warns that special conditions change notice periods and that the app gives no legal advice.
- Project page (`jira:projectPage`): RFI log sorted worst first (overdue, holding up work), "Check overdue RFIs now", and the settings tab.
- Side panel (`jira:issueContext`) on every work item, so nobody has to add the panel by hand.
- Daily scheduled trigger: comments once on each newly overdue RFI with what it holds up, and labels it `rfi-overdue`.
- Sample project rebuilt relative to today: 3 activities, 8 RFIs (5 answered), Blocks links. Tested in the new T2 project: 11 items created; log shows 1 overdue and 1 holding up work; RFI-019 is 2 business days overdue, holding the Level 3 slab pour with 1 business day of slack (at risk); the overdue check commented on it once; settings save and reload.
- Fixed: hydraulic (H) and telecom (T) drawing numbers; readable dates in comments; duplicate page title.

## 2026-12-16 (evening): M1 done
- Forge app created (UI Kit issue panel), runtime Node 24, scopes read:jira-work and write:jira-work; deployed to development and installed on the dev site. Forge reports it eligible for Runs on Atlassian.
- `src/lib/rfi.js`: reference parser (MasterFormat sections, drawing numbers), TF-IDF plus shared-reference matcher, business-day clock with holidays, ADF to text. RFIs are work items with the `rfi` label; answered ones also carry `rfi-answered`, with the answer after an "Answer:" line.
- Panel: "Possibly answered before" with the earlier RFI's answer, reply clock, references; for non-RFIs, "Mark as RFI" and "Add sample RFIs" (7 sample RFIs for a fictional six-storey building).
- Tested on the dev site in project TWR (Tower 2 – Site): the button created 7 RFIs; RFI-022 (TWR-8) shows "Possibly answered before in TWR-2" (same 08 71 00 and A-301) with the answer, due Tue 29 Dec, 7 business days left. The unrelated sample RFIs don't match.

## 2026-12-16
- Project created from the template.
- Scope and milestones set (docs/TASKS.md).
- Earlier spike (reference parser plus similar-RFI finder, business-day clock) passed on a 12-RFI sample: both duplicates ranked first (0.88 and 0.75 against 0.04 or less for the rest). It gets ported in M1.
