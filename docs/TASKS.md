# Tasks: Site Clock

**Submitted 2026-12-23 (ACDT).** Only open item: keep the installs and the install link live to Feb 4, 2027; no deploys after Jan 5 without the app.rovo fix.

Submission deadline: **Tue Dec 22, 2026, 12:00 PM PST = Wed Dec 23, 06:30 ACDT**. Target: final submit by **Tue Dec 22, 20:00 ACDT** (10.5 h buffer).
Budget: about 24 build hours (4+ h/day). Track: Apps for Specialized Industries. Bonus: Rovo agents (or Rovo MCP if time).

## Before building (you)
- [x] Join Codegeist 2026 on Devpost (2026-12-16) (registration closes with submissions)
- [x] `npm i -g @forge/cli` (14.2.0; 16.x needs Node 22.23+), then `forge login` (2026-12-16)
- [x] `forge site provision`: one-atlas-gexr.atlassian.net, expires 2027-03-16 (free Codegeist dev site with Rovo, 90 days)

## Milestones (ACDT)
- [x] **M1 (done Wed Dec 16): the risky part works.** Hello-world deployed to the dev site. RFI work-item type plus an issue panel showing parsed spec and drawing references and "possibly answered in RFI-xxx" (port `research/spikes/rfi_parse.mjs`).
- [x] **M2 (done Wed Dec 16): clocks.** Reply clock in business days with holidays (from a Contract settings page). Daily scheduled trigger: overdue flag plus comment. "Holding <activity>" via Jira "blocks" links, with the activity's dates.
- [x] **M3 (done Wed Dec 16, ahead of Sun Dec 20): the chain end to end.** Overdue RFI plus slipped activity opens a Delay Event with its notice deadline (clause and days from settings). Rovo agent "Site Clock" with actions: findSimilarRfis, whatIsHeldUp, draftDelayNotice (facts from the app, Rovo writes, saved as a Confluence draft). Seed-demo button (Tower 2 project, 12 RFIs, 6 activities, contract page). First Devpost draft saved.
- [x] (2026-12-23) **M4 Mon Dec 21 – Tue Dec 22: ship.** Project overview page, empty states, a second-site install test, video (under 5 min), write-up, install link (production deploy, distribution on). Submit by Tue 20:00.

## Cut order (if behind)
1. Rovo MCP → 2. "Slack left" calculation (show "held" only) → 3. overview page (use a JQL filter) → 4. Confluence draft (Rovo replies in chat only).
Never cut: the "answered before" panel, the reply clock, the Delay Event notice clock, the seed-demo button.

## Facts to verify (before M3)
- [x] (2026-12-16) Notice periods from public summaries; AS 4000's 28-day claim is cl. 34.3 (34.2 = prompt notice), preset corrected: FIDIC 2017 cl. 20.2.1 (28 days), NEC4 cl. 61.3 (8 weeks), AS 4000 cl. 34.2 (28 days). Shown as editable per-contract settings, never as legal advice.

## Next cycle (from the latest judge review, 2026-12-16)
- [x] M3 chain: delay event + notice clock + Rovo agent (4 actions) + Confluence draft (tested on T3, 2026-12-16)
- [x] Money on screen: "Delay damages per day" setting; "$X/day at risk" on held-up work and delay events
- [x] Batched searches: properties in /search/jql; one `key in (...)` for held work; cap message (500)
- [x] Engine tests in the repo: `npm test`, 10 tests
- [x] "Record answer" button; the answer in its own panel section
- [x] (2026-12-23) Pitch: name the audience (consultants, owner's PMs, fit-out contractors on Jira); "works alongside Procore/Aconex" (in the submission draft; check in the video)

## Next cycle (from the judge review, 2026-12-18)
- [x] (2026-12-20) Clean install from the link on a second site (Jira-only and Jira+Confluence; fallback; duplicate agent)
- [x] (2026-12-19) Chain strip at the top of the RFI and delay-event panels
- [x] (2026-12-21) README screenshots (4) + "installs from the link" line
- [x] (2026-12-23) Record the video (cold open with money; audience line; "during construction, before handover")
- [-] Not done (cut): optional: about 15 more engine tests + 1,000-RFI timing line in the README

## From the rival teardown (2026-12-19; event folder research/rival-teardown-2026-12-19.md)
- [x] (2026-12-19) Status lozenge on the side panel (issueContext dynamicProperties)
- [x] (2026-12-19) rovo:mcp for the 4 actions, in development and production (production 2.2.0)
- [x] (2026-12-19) mcp/skill.md (how an MCP client should use the 4 tools)
- [x] (2026-12-19) JQL index (jira:entityProperty) + RFI state in the property (checked: siteClockState = holding)
- [x] (2026-12-19) README for judges: start here, screenshot grid, why-not, JQL and MCP
- [-] Not done (cut): optional: about 20 golden date tests computed with Python
- [-] Not done (cut): optional: workflow validator "delay notice still owed"

## Plan to submission, fitted to the usage limit (set 2026-12-19)
The weekly limit was 81% used on Sat Dec 19 and resets Sun Dec 20 23:30 ACDT. Before the reset, essentials only; after it, the freeze work.
- [x] Sat: G1 spec check built and deployed (fitted in the Saturday budget)
- [x] Sat: plain error messages; video slides (event folder research/video-slides.html)
- [x] Sat: README for judges, MCP guide, video script and submission draft updated for the new screens
- [x] (2026-12-20) Second-site test on sc-test-2 (production 3.2.0, free Jira + Confluence): install worked on the 2nd try; sample, panels, labels (about 10 s on first load), spec check, JQL all work. Found: new Confluence has no space, so the spec page wasn't saved (fixed: retried when an RFI is opened; message tells the judge to create a space); Site Clock tab sits under More; no Rovo on a free site. README and Devpost Try-it updated.
- [x] ~~Sun (you): create a second Atlassian site, open the install link, install in Jira (+ Confluence). Check: Site Clock page, Add sample project, panels, Rovo agent (listed once or twice?)
- [x] (2026-12-22) Mon morning (after the reset): switch the dev site to the production install (uninstall development, install production) so the video has no DEV badges; final QA on a fresh project (4k); fix only what breaks
- [x] (2026-12-23) Mon by 16:00: freeze. Then you record the video on a fresh project (script: event folder research/video-script.md), upload to YouTube (Public or Unlisted)
- [x] (2026-12-23) Tue: gallery images (the 3 README screenshots), paste the submission (research/submission-draft.md), you submit by 20:00 ACDT
- Cut unless time is left after Mon QA: G2, 4e, 4f, 4h/4i beyond fixes, golden tests, validator, remove-sample button

## Judge review 2026-12-22: next cycle (34/50 now, 37 with the video)
- [x] (2026-12-23) Video made from live screenshots with a narrated problem section (Kokoro voice), public at https://youtu.be/MzPcPDYCnFg. Was: record and upload the video (you; cold open on "What waiting costs"; one-click sample on T3D; Rovo letter to Confluence; say Agents + MCP)
- [x] (2026-12-23) Add the video link to README and the submission draft (me)
- [x] (2026-12-23) Gallery: 4 README screenshots (+ Rovo/Confluence shot) with captions from the draft (you)
- [x] (2026-12-23) Paste submission draft v3, category Specialized Industries, bonuses Agents + MCP, submit by 20:00 ACDT, latest safe 18:30 (you)
- [ ] After submitting: keep both production installs and the link live to Feb 4; no deploys after Jan 5 without the app.rovo fix

## Design polish pass (asked 2026-12-20; do Mon Dec 21 morning after the limit resets, before the 16:00 freeze)
Ranked by what a judge notices first. Re-shoot the README screenshots after it.
- [x] (2026-12-20) Guided tour tab on the project page ("Start here: tour" with the sample): every feature in one line, where to find it, links to the sample items
- [x] (2026-12-20) D1 Project page header: app icon + name + tagline + one line of how it works, not a bare heading
- [x] (2026-12-20) D2 Tracker labels short ("Raised 16 Dec", "Reply due 29 Dec") so they don't wrap; same date format everywhere
- [x] (2026-12-20) D3 Needs action rows: a clear next-step button or link per row (Open, Draft notice in Rovo, Chase)
- [x] (2026-12-20) D4 RFI panel (order: status, holds up, spec, asked before, answer, references): fixed section order and spacing; hide empty sections; references as tags; one primary button
- [x] (2026-12-20) D5 Settings tab: grouped (Contract, Clocks, Money, Confluence, Holidays) with helper text and a saved confirmation
- [x] (2026-12-20) D6 Dark mode check (project page, settings, RFI panel on sc-test-2) (tiles, danger tile, lozenges) on the dev site
- [x] (2026-12-20) D7 Confluence notice draft laid out as a letter (heading, reference table, body, signature placeholders) (was 4e)
- [x] (2026-12-20) D8 Rovo starters and "Based on:" keys in answers (was 4f)
- [x] (2026-12-20) D10 New logo (stopwatch + hard hat), project page charts (what runs out first, what waiting costs), reply and notice window bars in the panels (production 3.7.0)
- [x] (2026-12-23) D9 (you, Mon after freeze; shot list in research/submission-draft.md) Gallery: 4-5 images at 3:2 with captions; README hero image

## Game-changers and polish (2026-12-19; event folder research/m4-plan-2026-12-19.md). Feature freeze Mon Dec 21 16:00 ACDT
- [x] (2026-12-19) G3 Money meter on the project page + Needs action list (ranked: notices, then held work, then overdue)
- [x] (2026-12-19) G1 Spec check: sample spec page in Confluence; panel and agent cite the clause (production 3.0.0)
- [-] Not done (cut): optional: G2 claim-ready delay record (Confluence page per delay event)
- [x] (2026-12-19) Polish 4a: own icon (panel, project page) + tagline in the app. Still to use the tagline in README, Devpost, video; agent icon not allowed (lint)
- [x] (2026-12-19) Polish 4b: chain tracker (ProgressTracker), headline line, fixed section order, one primary button, confirm modal, tooltips on jargon
- [x] (2026-12-19) Polish 4c: project page stat tiles + $ chart + tabs (Needs action / All RFIs / Delays / Settings) + contract Select + first-run EmptyState
- [x] (2026-12-19) Polish 4d: delay panel countdown, money line, draft card
- [x] (2026-12-20) Polish 4e (P2): Confluence notice as a letter (done as D7)
- [x] (2026-12-20) Polish 4f (P2): starters and "Based on:" keys (done as D8); agent icon not allowed by CLI 14.2 lint
- [x] (2026-12-19) Polish 4g: one sample story (Tower 3, a made-up six-storey building); contract name follows the project
- [x] (2026-12-19) Polish 4h: plain error messages (permission, not found, busy, project type); wording pass done with the new screens
- [x] (2026-12-21) Polish 4i: robustness reviewed in code: no Blocks link shows a hint, permission errors are plain English, a missing Confluence space falls back, team-managed (business) project tested on sc-test-2
- [x] (2026-12-23) Polish 4j: README header and grid; Devpost gallery (3:2, captions); video polish
- [x] (2026-12-21) Polish 4k: final QA pass (sc-test-2 JT project, production; Rovo on the dev site) on a fresh project from the production install (Mon before 16:00)
- [-] Not done (cut): optional (P3): Remove sample project button

## Found while building
- [x] Panel shown automatically: `jira:issueContext` (Apps section of the side panel) on every work item.
- [x] (2026-12-19) Glance or badge: superseded by the status lozenge (B1, polish 4b).
- [x] Match strength shown as High / Medium.
- [x] Node 24 runtime (the template's nodejs26.x is rejected by CLI 14.2).
- [x] "Check now" acts as the clicking user; the daily trigger acts as the app (README says so).
- [x] (2026-12-21) Confirmed on the dev site and noted in the README Try-it steps: Rovo lists the Site Clock agent twice (not checkable on sc-test-2: no Rovo there) when installed in Jira and Confluence (one per installation). Check whether the production install link behaves the same; mention in the README or the video.
- [x] (2026-12-19) Sample contract name: "Tower 3 main works" for the sample; real projects default to "Main contract".
- [-] Not done (cut): optional: CSV import of a Procore/Aconex RFI log ("works alongside") if M4 has time.

## M4 progress
- [x] (2026-12-17) Production deploy (prompt moved to a file; see DEVLOG)
- [x] (2026-12-17) PRIVACY.md and TERMS.md
- [x] (2026-12-17) Video script drafted (event folder: research/video-script.md)
- [x] (2026-12-17) Public GitHub repo: https://github.com/johnrijoy/codegeist-2026-site-clock
- [x] (2026-12-17) Distribution on (sharing with anyone; Jira + Confluence); link in the event folder research/install-link.txt and the submission draft
- [x] (noted) Forge deploys fail at random ("Agent not allowed", "errors in the app code") with an unchanged manifest: retry, up to 3-4 times, a minute apart
- [x] (2026-12-20) Second-site install test from the link (both apps; check the duplicate agent)
- [x] (2026-12-23) Record the video; README screenshots

## Submission checklist (HACKATHON_BRIEF.md)
- [x] (2026-12-23) Installation link: production deploy plus distribution on; installs and works on a judge's site; stays live to Feb 4, 2027 ACDT
- [x] (2026-12-23) Detailed setup steps (seed-demo button) in the description
- [x] (2026-12-23) Video under 5 min (4:35), public on YouTube, shows it working in Jira and Confluence, no copyrighted music
- [x] (2026-12-23) Text: features, plus how it meets the tech requirement (Forge plus Jira, Confluence, Rovo)
- [x] (2026-12-23) Category: Specialized Industries; bonus: Rovo agents (and MCP if built)
- [x] (2026-12-17) Public repo with LICENSE: github.com/johnrijoy/codegeist-2026-site-clock
- [x] (2026-12-17) No secrets in git history (scanned)
- [x] Submission text drafted (event folder: research/submission-draft.md), first version 2026-12-16
