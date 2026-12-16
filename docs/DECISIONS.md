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
