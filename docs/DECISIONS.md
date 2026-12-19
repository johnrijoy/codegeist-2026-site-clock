# Decisions: Site Clock

Format: date, decision, why, alternatives considered.

## 2026-12-16: idea and scope
- **Decision:** build Site Clock. Three connected parts: construction RFIs ("answered before" detection plus the reply clock), the scheduled work an RFI holds up, and the contract notice clock for the delay that follows, with Rovo drafting the notice from the app's facts.
- **Why:** an empty niche (no RFI or delay-notice entry in about 570 GitHub and 442 Devpost entries); one connected demo chain from a late answer to a drafted notice; a narrow audience (a contractor's project manager) in the least crowded track; $0, with Rovo as the only AI.
- **Alternatives:**
  - Tripwire: two finished entries with the same name and idea.
  - RFI Desk alone or Time Bar alone: each is a subset of this.
  - Withholding: hard to believe farms run Jira.
  - Claim Check: same mechanism as Tripwire and StillTrue.

## 2026-12-16: platform choices
- **Decision:**
  - Data in Jira work items plus Forge storage. The contract settings are in the app; the spec book is in a Confluence page.
  - No Forge LLM calls; Rovo actions return facts and Rovo writes.
  - Teamwork Graph is out.
- **Why:**
  - Forge LLM calls cost money.
  - Teamwork Graph connectors are for outside data and need an admin to set them up.
  - Keeping data in Atlassian fits "Runs on Atlassian".

## 2026-12-16: delay events, Rovo and Confluence (M3)
- **Decision:** a delay event opens when an unanswered RFI's held work reaches its needed-by date. That date counts as "became aware". The notice deadline is that date plus the notice period in calendar days.
- **Why:** it's the simplest rule a judge can check by eye. The standard forms count from awareness, in calendar days.
- **Alternatives:** counting from the RFI due date (too early, because work may not be held yet); asking the user for the awareness date (an extra step on a judge's site). The deadline stays editable through the settings.
- **Decision:** delay events are ordinary work items with a label and an issue property, not a custom work-item type.
- **Why:** it works on any project with no admin setup, and Jira's own Due date, links and search all work on them.
- **Decision:** Rovo writes the notice; the app supplies only facts and never calls an LLM. Saving is a CREATE action, so Rovo asks the user to confirm. The draft is an unpublished Confluence page, and a Jira comment if Confluence isn't available.
- **Why:** $0 (no Forge LLM), every figure traceable to the engine, nothing sent without a person reviewing it.
- **Decision:** the sample sets $12,000 a day in delay damages only when a project has no saved settings.
- **Why:** money on screen for judges, without overwriting a real project's settings.

## 2026-12-17: Agent prompt in a file
The production deploy rejected the agent with an inline prompt ("Agent not allowed"); a prompt in a resource file deploys. Keep the prompt in `app/src/prompts/agent-prompt.txt`.

## 2026-12-19: App state in an indexed issue property
- **Decision:** each RFI and delay event keeps its state (`kind`, `state`, `replyDue`, `noticeDue`, `rfi`) in the `site-clock` issue property, indexed for JQL. The project check and each action keep it current; the side-panel lozenge reads the same rules (`src/lib/status.js`).
- **Why:** teams can filter, build boards and dashboards, and set up automation on the app's state with Jira's own tools, with no custom fields or admin setup.
- **Alternatives:** custom fields (need an admin, and differ by project type); labels only (already used for rfi and delay-event, but they can't hold dates).

## 2026-12-19: Deploy retries
"Agent not allowed" was not always the manifest: the same manifest failed and then deployed. Retry a failed deploy 3-4 times, a minute apart, before changing the manifest.
