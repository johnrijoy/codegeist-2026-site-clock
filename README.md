# Site Clock

Site Clock follows a construction RFI from the question, to the work a late answer holds up, to the contract notice deadline that follows. It's a Forge app for construction teams who plan their work in Jira and Confluence.

Built for Codegeist 2026 (Apps for Specialized Industries). Progress: [`docs/DEVLOG.md`](docs/DEVLOG.md).

**Demo video (4:35):** https://youtu.be/MzPcPDYCnFg

> **Judges, start here.** Install, open any Jira project, click **Site Clock → Add sample project**. In about a minute you see **$24,000 of delay damages at risk**, the **delay notice due in 26 days**, and the RFI that caused it. [Try it](#try-it-judges-about-3-minutes) has the 3-minute tour.

| Project page | RFI panel | Delay-event panel |
|---|---|---|
| ![Project page: money at risk, Needs action](docs/screenshots/project-page.jpg) | ![RFI panel: status, tracker, held work](docs/screenshots/rfi-panel.jpg) | ![Delay panel: 26 days to give notice](docs/screenshots/delay-panel.jpg) |

**Why not the RFI tool you already use?** Procore, Aconex and Autodesk Build track an RFI until it's answered. They don't follow a late answer into the contract: the work it stopped, the notice deadline that starts, and what each day costs. Site Clock does that part, in Jira, next to the schedule. It's meant for the construction phase, up to handover, and it sits beside your RFI tool rather than replacing it.

## The problem in one minute

On a building site, the builder often can't go on until the designer answers a question. These questions are called **RFIs** (requests for information). Each RFI has a reply deadline in the contract, and the work waiting on it has a date.

When an answer comes late, the work stops. The contract then gives the builder a short window to **give notice of the delay**, often 28 days. Miss that window and the claim for extra time can be lost, and the builder pays **delay damages** for every day the job finishes late. That's often thousands of dollars a day.

This happens a lot. A 2013 Navigant Construction Forum study of 1,362 projects found close to 800 RFIs on a typical project, a median of 9.7 days to answer one, and about one in five never answered. Most teams track the chain from late answer to stopped work to notice deadline in spreadsheets and email. Site Clock tracks it in Jira, where the work already is.

## What it does

| Where | What you see |
|---|---|
| **Status at a glance** (side panel, every work item) | A label beside the Site Clock title, without opening it: "Holding up work", "2 days overdue", "5 days to reply", "Notice in 26 days", "Notice sent". |
| **RFI panel** (every work item labelled `rfi`) | A status line and a tracker (raised → reply due → work needs it → notice). **"Possibly answered before"**: earlier RFIs asking the same thing, with their answers, matched on wording plus shared spec sections and drawing numbers. **Reply clock** in business days, skipping weekends and public holidays. **Holds up**: the work this RFI blocks, its needed-by date, the slack left, and the delay damages per day if it slips. **Record answer** stops the clock. |
| **Project page: Site Clock** | **Delay damages at risk so far**, and counts of notices to give, RFIs holding up work, overdue and open. **Needs action**: what to do next, in order (notices past their deadline, notices due soonest, RFIs holding up work, overdue RFIs). A chart of RFIs by state. **Delay events**, each with its notice clock and the damages so far. The **RFI log**, worst first: overdue RFIs and the work they hold up. **Contract settings**: reply window, contract form (AS 4000, FIDIC 2017, NEC4, custom) with its notice period and clause, delay damages per day, the Confluence space for drafts, and public holidays. |
| **Daily check** (scheduled trigger; also the "Check now" button) | Comments once on each newly overdue RFI. When an unanswered RFI holds up work past its needed-by date, it **opens a delay event**: a work item whose Due date is the notice deadline, linked to the RFI and the held work. |
| **Delay-event panel** | A countdown ("26 days to give notice"), the clause, "$12,000 per day at risk", what happened, and **Mark notice sent**. |
| **In the spec already?** | On an open RFI, the clause in the project's Confluence spec pages that probably answers it ("05 52 00 cl. 2.3"), quoted with a link. The sample adds a spec page. |
| **Jira search (JQL)** | The app's state is searchable, so filters, boards, dashboards and automation can use it: `siteClockState = holding`, `siteClockKind = delay AND siteClockNoticeDue <= 7d`, `siteClockRfi = RFI-KEY`, `siteClockReplyDue < now()`. |
| **MCP tools** | The agent's four actions are also MCP tools (`rovo:mcp`), for Claude, IDEs and other MCP clients through Atlassian's MCP server. See [`app/mcp/skill.md`](app/mcp/skill.md). |
| **Rovo agent: Site Clock** | "Has this RFI been answered before?", "What is holding up work?", and **"Draft the delay notice"**. The agent writes the notice from the app's facts only, and saves it as an **unpublished Confluence draft page** linked from the delay event. |

## Try it (judges: about 3 minutes)

1. Install Site Clock from [this installation link](https://developer.atlassian.com/console/install/d19f7ce1-bda5-47f2-9173-938353dfe9d4?signature=AYABeGu5YAYNMHUnSoQWAAXFkIIAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB5kZ3H78kTshKh3nnGYxVSAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDIJWsx3287YfF%2FdSEgIBEIA7PBG0bGHHZREwpx%2B1zEfyJr7oeMVBd0yHaukD92HcOOJXGc2Hed%2BZgM344%2Bmq5B5ZUxlb0OosQtBUq34AB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgEW%2FMtI4mBfok9sJ4Qqs8%2BPAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMbCto1CWkJGXcNeakAgEQgDvZepmsEvn4kX39%2BuWVVsB8RYVm1Sq%2BCK1CYjaPjHIBGB0LIYes8SLb6O77Na7AMeSy1LbjRatyRTsEPgAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAaDSzGCvRoYOfAij2FwkTMsAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAxtcgxI1XTgRJm%2BtOICARCAO%2BA4xrIfekf2HM9y45XgvNo5uk%2Fkj%2BiY4shPZgD33TXQ%2FR99zD4V1aVZuKBiEeE2tgvJMkevTjOXzaZIAgAAAAAMAAAQAAAAAAAAAAAAAAAAAHJ3EWAPAbd9udXQokkwgHD%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKj9MnihcimwSS2G8LRQ%2BELh1ZeANXXpilLoSujN3LK3HaCDB%2FZE%2FaH2ITLelbB%2B2gM8qe8Yh0f3GBJNUHuywN72DQ%3D&product=jira&product=confluence) in **Jira and Confluence** on your site. If the install fails, open the link again: a second try usually works. Confluence is used for the spec check and notice drafts; on a new Confluence site, **create a space first** (Confluence → Create → Space). Without Confluence, drafts are saved as a comment on the delay event.
   - The Rovo agent needs a site with Rovo (Codegeist developer sites have it; a new free site may not).
   - Rovo may list **Site Clock twice**: one agent comes with the Jira install and one with the Confluence install. They are the same agent; either works.
2. Create (or open) any Jira project, such as a business project (Task tracking).
3. In the project's tabs, open **Site Clock** (it may be under **More**) and click **Add sample project**. It creates Tower 3, a fictional six-storey building, dated relative to today:
   - 3 scheduled activities and 8 RFIs, 5 of them answered;
   - Blocks links from the open RFIs to the work they hold up;
   - the delay event for a held-up slab pour.
4. Explore:
   - **Site Clock page:** $24,000 at risk, and **Needs action**: give the delay notice, then chase the RFI holding up the slab pour. The **All RFIs** tab has the chart and the log.
   - **RFI-021** (balustrade height): **In the spec already?** quotes clause 05 52 00 cl. 2.3 from the sample spec page in Confluence.
   - **Jira search:** `siteClockState = holding` finds the RFI holding up work.
   - **RFI-022** (the newest RFI): the side panel under **Apps → Site Clock** says it was **answered before in RFI-004**, and shows that answer.
   - **The delay event** ("Delay: Level 3 slab pour…"): its panel shows the notice clock and the money at risk.
   - **Rovo → Site Clock agent:** with the delay event open, ask "Draft the delay notice for this delay event", then say yes to save it as a Confluence draft.

Nothing to configure. The sample sets the contract to AS 4000 (28 days, cl. 34.3) and $12,000 a day. Change both on the Contract settings tab.

## How it works

- **The engine is deterministic** (`app/src/lib/rfi.js`, `delay.js`, `model.js`):
  - Spec sections (MasterFormat style, such as `08 71 00` or `087100`) and drawing numbers (such as `A-301` or `S2.01`) are pulled from the RFI text.
  - Matching uses TF-IDF cosine similarity plus 0.25 for each shared reference.
  - Business days skip weekends and the holidays from the settings. Notice periods are calendar days.
- **Data stays in Atlassian:**
  - RFIs and delay events are ordinary Jira work items, found by label (`rfi`, `rfi-answered`, `rfi-overdue`, `delay-event`, `notice-sent`), so there's nothing to set up on a new site.
  - Dates and facts sit in an issue property (`site-clock`).
  - Contract settings are in Forge storage.
  - No external services. Forge reports the app eligible for **Runs on Atlassian**.
- **Rovo writes; Site Clock decides.** Each Rovo action returns facts computed by the engine. The agent is told to use only those facts and to leave names as placeholders. The save action asks the user to confirm first. The app makes no LLM calls itself.
- **Permissions:** the panels, the project page and Rovo run as the signed-in user, so Jira and Confluence check what each person may see and change. Only the daily check runs as the app.
- **Scale:**
  - One search per view, with the app property in the same request.
  - The held-up work for the whole log is loaded in one batched query.
  - The log reads up to 500 RFIs and says so when a project has more.

| Forge module | Used for |
|---|---|
| `jira:issuePanel`, `jira:issueContext` | RFI and delay-event panels |
| `jira:projectPage` | Delay events, RFI log, contract settings |
| `scheduledTrigger` | Daily overdue and delay check |
| `jira:issueContext` `dynamicProperties` | Status label on the side panel |
| `jira:entityProperty` | JQL search on the app's state |
| `rovo:agent`, `action` (×4) | Site Clock agent |
| `rovo:mcp` | The same four actions as MCP tools |
| Forge storage (`@forge/kvs`) | Contract settings per project |

## Limits

- It doesn't give legal advice. Amendments to the standard forms often change notice periods, so check them against the signed contract.
- RFIs have to be Jira work items. There's no import from Procore or Aconex yet (it's the next thing on the list).
- The delay is treated as apparent from the held work's needed-by date. Real disputes often argue about that date, so treat the deadline as a starting point to check.
- The Rovo agent needs a site with Rovo. Everything else works without it.

## Glossary

- **RFI (request for information):** a builder's written question to the designers about the drawings or specification.
- **Reply window:** the business days the designer has to answer, set by the contract or consultant agreement.
- **Needed-by date:** when the work waiting on the answer must start. In Site Clock, it's the held work item's Due date.
- **Slack:** business days between when the answer is expected and when it's needed.
- **Delay event / notice of delay:** the contract notice a builder gives when work is delayed, to keep the right to claim more time.
- **Time bar:** a contract rule that can cancel a claim if the notice is late.
- **Delay damages (liquidated damages):** a fixed amount per day the builder pays if the job finishes late.
- **AS 4000, FIDIC, NEC4:** standard construction contracts (Australian, international, and UK and international).

Site Clock tracks dates from the project's settings; it does not give legal advice. Check notice periods and clauses against the signed contract, since amendments often change them.

## Develop

```bash
cd app
npm install
npm test           # 17 tests: dates, matching, notice clocks, spec check, status words (Node's built-in test runner)
npm run lint
forge deploy && forge install --upgrade   # needs the Forge CLI and your own developer space
```

## What's new for this hackathon

Everything in this repo was written from 2026-12-16 on, during Codegeist 2026.

## Contributing safely

Secrets live only in `.env`. Enable the secret-scanning hooks once per clone:

```bash
git config core.hooksPath scripts/git-hooks
```

## License

MIT. See [`LICENSE`](LICENSE).
