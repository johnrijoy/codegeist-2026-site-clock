# Development log: Site Clock

Newest first. Public: what was built, measured and decided. No secrets, costs, account details or private strategy.

## 2026-12-16 (evening): M1 done
- Forge app created (UI Kit issue panel), runtime Node 24, scopes read:jira-work and write:jira-work; deployed to development and installed on the dev site. Forge reports it eligible for Runs on Atlassian.
- `src/lib/rfi.js`: reference parser (MasterFormat sections, drawing numbers), TF-IDF plus shared-reference matcher, business-day clock with holidays, ADF to text. RFIs are work items with the `rfi` label; answered ones also carry `rfi-answered`, with the answer after an "Answer:" line.
- Panel: "Possibly answered before" with the earlier RFI's answer, reply clock, references; for non-RFIs, "Mark as RFI" and "Add sample RFIs" (7 sample RFIs for a fictional six-storey building).
- Tested on the dev site in project TWR (Tower 2 – Site): the button created 7 RFIs; RFI-022 (TWR-8) shows "Possibly answered before in TWR-2" (same 08 71 00 and A-301) with the answer, due Tue 29 Dec, 7 business days left. The unrelated sample RFIs don't match.

## 2026-12-16
- Project created from the template.
- Scope and milestones set (docs/TASKS.md).
- Earlier spike (reference parser plus similar-RFI finder, business-day clock) passed on a 12-RFI sample: both duplicates ranked first (0.88 and 0.75 against 0.04 or less for the rest). It gets ported in M1.
