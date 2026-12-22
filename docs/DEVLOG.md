# Development log: Site Clock

Newest first. Public: what was built, measured and decided. No secrets, costs, account details or private strategy.

## 2026-12-23 (before the deadline): Submitted and checked
- Submitted on Devpost (Apps for Specialized Industries; bonus: Best Agents, Rovo). Gallery: 4 framed screenshots with headlines and captions.
- Final checks: install link, repo, Privacy and Terms, video all load; the same install link on Devpost and in the README (README now links it directly). Old video uploads deleted.
- Both sites checked on production 3.11.0: project page and delay panel on one-atlas-gexr (T3D), delay panel on sc-test-2 (JT).

## 2026-12-23 (late)
- Removed the location from the sample project ("Tower 3 main works") and the app text; default time zone now UTC. Deployed 3.11.0 to production. 17 tests pass, lint clean.
- README, DEVLOG and TASKS no longer name a city. Devpost screenshots re-framed with headlines, names blurred.
- Video re-rendered without the location (v4) and re-uploaded: https://youtu.be/MzPcPDYCnFg (replaces QiPXxq_DU98). Devpost video link updated.

## 2026-12-23 (1 am): Writing pass
- App: shorter, plainer sentences in the project page's tour and first-run text. Production 3.10.0 (deployed first try; checked on the dev site with a fresh sample: tiles, charts, tour).
- Demo video re-recorded with one narration fix ("is usually kept in" instead of "lives in", which the voice mispronounced).
- New public video link: https://youtu.be/QiPXxq_DU98 (README and Devpost updated; YouTube cannot replace a file behind an existing link).
- README: plainer opening and "why not your RFI tool" answer, the Navigant figures in the problem section, and a Limits section (no legal advice, no Procore/Aconex import yet, how the awareness date is chosen, Rovo needed only for the agent).
- Devpost story rewritten in the first person, with a worked example, a "Who it's for" section, the real problems hit during the build, and the same limits.

## 2026-12-23 (just after midnight): Demo video and Devpost draft
- Devpost draft project saved (not submitted): plainer story, thumbnail from the logo, 4 captioned screenshots, additional info. Devpost caps "Try it out" links at 255 characters, so the install link is in the story and the judges' install field. Only one bonus prize can be chosen: Best Agents.
- Demo video (4:35): a problem section (RFIs, Navigant 2013 figures, the notice time bar, the gap), then live screens with highlights, then the Forge build. Offline Kokoro narration; rendered in the browser and converted to MP4 with ffmpeg. Public on YouTube: https://youtu.be/b23X4pXIK9A, and added to the Devpost draft.

## 2026-12-20 (late): Design pass
- **Project page:** a header with the promise ("No claim lost to a missed date") and the chain (RFI reply clock → held-up work → notice deadline → Rovo drafts the notice); Needs action rows each get a link to act on; amounts at stake in bold; tiles narrower so they sit in one row.
- **RFI panel:** reordered so the stakes come first: status and tracker, the work it holds up (with the delay event), the spec check, earlier RFIs, then the answer box. References show only when there are some.
- **Contract settings:** grouped into Contract, RFI reply clock, Money at stake and Confluence cards, with a short explanation each and a saved confirmation.
- **Notice drafts** in Confluence open with a "draft for review" banner and a reference table (contract, clause, delay event, RFI, held work, dates) before the letter.
- **Rovo:** new conversation starters; answers lead with the answer and end with "Based on:" and the work item keys.
- Checked in dark mode on the second site. Production 3.6.0.

## 2026-12-20 (evening): Guided tour
- **"Start here: tour"** tab on the project page (first when the sample is there; "How it works" last otherwise): the seven features in one line each, where to find them, and links to the sample work item that shows each one, plus a ready-made JQL search.
- Tracker labels shortened ("Raised 16 Dec", "Needed 4 Jan") so they no longer wrap in the side panel.
- Checked on the second site (dark mode). Production 3.4.0.

## 2026-12-20: Second-site install test
- Installed from the production link on a new free site (Jira + Confluence). The first install failed and the second worked.
- Business project "Judge test": Add sample project, the stat tiles, Needs action, the RFI and delay panels, the status labels (about 10 seconds on the first, cold load), the spec check and `siteClockState = holding` all work.
- **Fixed:** a new Confluence site has no space, so the sample's spec page couldn't be saved. The app now saves it the next time a sample RFI is opened, and the sample message says to create a Confluence space. Production 3.2.0.
- The new site has no Rovo, so the agent was tested on the developer site only. The README says Rovo needs a site that has it.

## 2026-12-19 (afternoon): Spec check
- **"In the spec already?"** (`src/lib/spec-core.js`, `src/lib/spec.js`): an open RFI is checked against the project's specification pages in Confluence: the sample's spec page, plus pages that mention the RFI's spec sections (Confluence search). Each page is split into clauses under their section headings and scored with the same wording-plus-references match used for earlier RFIs. The RFI panel quotes the best clause ("05 52 00 cl. 2.3") with a link to the page; the Rovo action find-similar-rfis returns it as `specClauses`.
- **Sample:** "Add sample project" also saves a short spec extract to Confluence. RFI-021 (terrace balustrade above planters) is answered by clause 05 52 00 cl. 2.3; RFI-019 (riser sleeves) matches nothing, as it should.
- New scopes `read:page:confluence` and `search:confluence` (a major version: development 5.0.0, production 3.0.0). Without Confluence the section is hidden.
- Tested on the dev site in project TW4. 17 tests pass (3 new).
- **Plain error messages:** permission, not-found, busy and project-type errors from Jira or Confluence now read as what to do next, instead of a status code. Development 5.1.0, production 3.1.0.

## 2026-12-19: Status at a glance, the money meter, JQL and MCP
- **Status lozenge** (`src/context.js`, `src/lib/status.js`): the Site Clock entry in the side panel shows the state without being opened: "Holding up work", "2 days overdue", "5 days to reply", "Answered", "Notice in 26 days", "Notice deadline passed", "Notice sent".
- **JQL** (`jira:entityProperty`): the `site-clock` property is indexed, so Jira search finds the app's state: `siteClockState = holding`, `siteClockKind = delay AND siteClockNoticeDue <= 7d`, `siteClockRfi = TW3-9`. The project check keeps `state`, `replyDue` and `noticeDue` current; recording an answer or marking a notice sent updates them at once.
- **MCP** (`rovo:mcp`): the agent's four actions are also MCP tools, for Claude, IDEs and other MCP clients through Atlassian's MCP server.
- **Project page:** stat tiles led by delay damages at risk so far, a Needs action list (what to do next, in order: notices whose deadline has passed, notices due soonest, RFIs holding up work, overdue RFIs, then RFIs with little slack), a chart of RFIs by state, separate tabs for all RFIs and for delays and notices, and a first-run screen with "Add sample project".
- **RFI panel:** a status line, a tracker (raised, reply due, work needs it, notice), one primary button, a confirm dialog and tooltips on the jargon. **Delay panel:** a countdown in days, the money line, what happened, and a notice-draft card.
- **Own icon**, and one sample story: Tower 3, a made-up six-storey building.
- **Tested** on the dev site with a fresh project (TW3): sample added, the tiles show $24,000 at risk, Needs action lists the delay notice then the RFI to chase, the lozenges show on the RFI and the delay event, the JQL searches return the right items. 14 unit tests pass (4 new for the status words and the Needs action order).
- **Deploys:** development 4.7.0 and production 2.2.0. Forge deploys failed at random ("Agent not allowed", "errors in the app code") with an unchanged manifest and passed on a retry. Lint warns that `app.rovo` will be required for `rovo:mcp` from 5 Jan 2027, but CLI 14.2 rejects that field today.

## 2026-12-16 (late night): M3 done, plus the judge-review fixes
- **Delay events** (`src/lib/delay.js`, `src/lib/model.js`): when an unanswered RFI holds up work past its needed-by date, the project check opens a delay event. It is a work item labelled `delay-event`, linked (Relates) to the RFI and the held work. Its Due date is the notice deadline (calendar days from when the delay became apparent, with the period and clause from the contract settings), and the facts sit in its `site-clock` property. Each RFI and work-item pair opens one event only. The daily trigger and "Check now" both run the check.
- **Notice periods checked** against public sources:
  - AS 4000: the 28-day written claim is cl. 34.3; cl. 34.2 is the prompt notice of delay. The preset was corrected from 34.2.
  - FIDIC 2017 Sub-Clause 20.2.1: 28 days.
  - NEC4 cl. 61.3: eight weeks.
  - The settings note says amendments often change these.
- **Delay-event panel:**
  - the notice clock (open, soon, passed or sent);
  - "$X per day at risk", with the damages so far;
  - what happened (the RFI and the held work);
  - the next step (ask Rovo, or the saved draft link);
  - "Mark notice sent" (label `notice-sent`, date in the property, a comment).
- **Money on screen:** a "Delay damages per day" setting. "Add sample RFIs" sets it to $12,000 only if the project has no saved settings yet. Held-up work in the RFI panel shows "$X per day if this pushes out completion".
- **Rovo agent "Site Clock"** (`rovo:agent`) with 4 actions in `src/rovo.js`:
  - `find-similar-rfis`, `what-is-held-up` and `get-delay-notice-facts` (GET);
  - `save-notice-draft` (CREATE).
  - The engine computes every fact; the agent only writes the words. No LLM calls from app code.
- **Confluence drafts** (`src/lib/notice.js`): the notice is saved as an unpublished draft page (v2 API, `status: draft`) in the project's notice space, or the first global space. If Confluence fails, it falls back to a comment on the delay event. New scopes: `read:space:confluence`, `write:page:confluence`. The app must also be installed in Confluence.
- **Judge-review fixes:**
  - searches now ask Jira for the app property in the same request, replacing one request per RFI;
  - held-up work is loaded in one batched `key in (...)` query for the whole log;
  - the log says when it's capped (500 RFIs);
  - "Record answer" on the panel writes an "Answer:" paragraph, adds `rfi-answered` and removes `rfi-overdue`; the answer shows in its own section;
  - the "answered before" matcher is shared by the panel and Rovo (`src/lib/match.js`).
- **Tests in the repo:** `npm test` (Node's built-in runner), 10 tests covering:
  - the reference parser;
  - the duplicate match, and no match for an unrelated RFI;
  - business and calendar days across Christmas;
  - the AS 4000 and NEC4 notice deadlines, and the clock states;
  - damages;
  - ADF text;
  - the Confluence storage format.
- **Tested on the dev site in the new project T3.** "Add sample RFIs" created 11 items and opened delay event T3-12. The pour was needed Mon 14 Dec. Notice due Mon 11 Jan 2027 under AS 4000 cl. 34.3, 26 days left; $24,000 so far (2 days × $12,000).
  - Asked the Site Clock agent in Rovo to "Draft the delay notice for this delay event". It wrote the notice with the correct dates, clause and RFI, using [placeholders] for names, then asked before saving.
  - Saving: the first try fell back to a Jira comment. The cause was a query string passed into `route` (Forge's path-manipulation guard). After the fix, it saved Confluence draft page 4554753 in space ITO, linked from the event.
  - "Mark notice sent" and "Record answer" work.
- **Known:** with the app installed in both Jira and Confluence, Rovo lists the Site Clock agent twice (one per installation).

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

## 2026-12-17: M4 started (production deploy)
- Committed M3 (6398d96).
- `forge deploy -e production` failed with "Manifest validation failed: Agent not allowed" (site-clock-agent). Development had accepted the same manifest. Fix: moved the agent prompt from the manifest into `app/src/prompts/agent-prompt.txt` (`prompt: resource:agent-prompts;agent-prompt.txt`), the fix suggested in the Atlassian Community. Production then deployed (production 2.0.0); development redeployed (4.3.0). Tests 10/10.
- Added PRIVACY.md and TERMS.md (needed for the distribution page's privacy policy and terms links).
- Video script drafted (kept outside the repo, in the event's research folder).
- Waiting on the user: distribution details (support contact, policy links, which apps: Jira and Confluence), a public GitHub repo for those links, and a second free Atlassian site for the install test.
- Public repo created at the user's request: https://github.com/johnrijoy/codegeist-2026-site-clock (pushed main).
- Repo renamed to codegeist-2026-site-clock at the user's request.
- Distribution turned on at the user's request: sharing with anyone, Jira and Confluence; support contact = repo Issues page; personal data: No. Install link generated.

## 2026-12-20 night: new logo and charts (production 3.7.0)
- New logo: a stopwatch wearing a hard hat (amber wedge = reply time used, red hand = deadline). Chosen from 6 options drawn at 16-96 px (event folder research/logo-and-design.html); the old drawing-sheet icon blurred at 16 px.
- Project page: two charts under the figures. "What runs out first" (horizontal bars: days left on each reply and notice clock, overdue as days late) and "What waiting costs" (line: delay damages over the next 14 days if nothing changes, one line per delay event plus a total).
- Panels: a filling bar for the reply window (RFI) and the notice window (delay event), with "3 of 28 days used" beside it.
- Checked on sc-test-2 in dark mode. Note: UI Kit's HorizontalBarChart takes the category as xAccessor and the value as yAccessor.

## 2026-12-21 morning
- Deadlines chart: fixed colours (late red, reply blue, notice amber) through colorPalette. Production 3.9.0, development 5.8.0.
- Robustness (4i) reviewed in code; no changes needed.
- Rovo end to end on one-atlas-gexr (development 5.8.0, same code as production): new starters show; "Draft the delay notice for TW4-12" gave a full notice ending "Based on: TW4-12, TW4-9, TW4-1"; confirm-to-save created the Confluence draft with the letter layout (banner, facts table, letter). The agent is listed twice (Jira and Confluence installs); README now says so.
- README screenshots re-shot on sc-test-2 (production, dark mode, 1280x800): project page with charts, RFI panel with the reply window bar, delay panel with the notice window bar, spec check.

## 2026-12-22: dev site on the production build
- one-atlas-gexr: uninstalled the development install (Jira, Confluence) and installed production 3 for both with `forge install -e production`. New project T3D "Tower 3 demo" for the video, left at the first-run screen (Add sample project to be clicked on camera). Rovo lists Site Clock twice, no DEV label.
