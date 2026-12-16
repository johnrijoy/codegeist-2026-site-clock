# Site Clock

**RFIs, the work they hold up, and the contract notice clock that follows**: a Forge app for construction teams who run their projects in Jira and Confluence.

Built for Codegeist 2026 (Apps for Specialized Industries). Progress: [`docs/DEVLOG.md`](docs/DEVLOG.md).

## The problem in one minute

On a building site, the builder often can't go on until the designer answers a question. These questions are called **RFIs** (requests for information). Each RFI has a reply deadline in the contract, and the work waiting on it has a date.

When an answer comes late, the work stops. The contract then gives the builder a short window to **give notice of the delay**, often 28 days. Miss that window and the claim for extra time can be lost, and the builder pays **delay damages** for every day the job finishes late. That's often thousands of dollars a day.

Most teams track that chain (late answer → stopped work → notice deadline) in spreadsheets and email. Site Clock tracks it in Jira, where the work already lives.

## What it does

| Where | What you see |
|---|---|
| **RFI panel** (every work item labelled `rfi`) | **"Possibly answered before"**: earlier RFIs asking the same thing, with their answers, matched on wording plus shared spec sections and drawing numbers. **Reply clock** in business days, skipping weekends and public holidays. **Holds up**: the work this RFI blocks, its needed-by date, the slack left, and the delay damages per day if it slips. **Record answer** stops the clock. |
| **Project page: Site Clock** | **Delay events**, each with its notice clock and the damages so far. The **RFI log**, worst first: overdue RFIs and the work they hold up. **Contract settings**: reply window, contract form (AS 4000, FIDIC 2017, NEC4, custom) with its notice period and clause, delay damages per day, the Confluence space for drafts, and public holidays. |
| **Daily check** (scheduled trigger; also the "Check now" button) | Comments once on each newly overdue RFI. When an unanswered RFI holds up work past its needed-by date, it **opens a delay event**: a work item whose Due date is the notice deadline, linked to the RFI and the held work. |
| **Delay-event panel** | The notice clock ("26 days left to give notice"), the clause, "$12,000 per day at risk", what happened, and **Mark notice sent**. |
| **Rovo agent: Site Clock** | "Has this RFI been answered before?", "What is holding up work?", and **"Draft the delay notice"**. The agent writes the notice from the app's facts only, and saves it as an **unpublished Confluence draft page** linked from the delay event. |

## Try it (judges: about 3 minutes)

1. Install Site Clock from the installation link in **Jira and Confluence** on your site. Confluence is only needed for saving notice drafts; without it, drafts are saved as a comment on the delay event.
2. Create (or open) any Jira project, such as a blank business project.
3. In the project sidebar, open **Site Clock** and click **Add sample RFIs**. It creates a fictional six-storey build dated relative to today:
   - 3 scheduled activities and 8 RFIs, 5 of them answered;
   - Blocks links from the open RFIs to the work they hold up;
   - the delay event for a held-up slab pour.
4. Explore:
   - **Site Clock page:** the delay event (notice due in about 26 days, damages so far) and the RFI log.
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
| `rovo:agent`, `action` (×4) | Site Clock agent |
| Forge storage (`@forge/kvs`) | Contract settings per project |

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
npm test           # engine tests (Node's built-in test runner)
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
