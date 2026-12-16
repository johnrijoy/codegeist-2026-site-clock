# Site Clock: privacy policy

Last updated: 17 December 2026

Site Clock is a Forge app for Jira and Confluence, built for the Atlassian Codegeist 2026 hackathon. It runs on Atlassian's own platform ("Runs on Atlassian"): it has no servers of its own and sends no data outside your Atlassian site.

## What the app reads
- Jira work items in the project you open it in: summary, description, labels, status, due date, links and comments. It uses them to match RFIs, work out reply clocks and find held-up work.
- Confluence spaces (names and keys only), to find the space where you want notice drafts saved.

## What the app stores
- **Project settings** (contract name and form, reply period, notice period, clause, delay damages per day, Confluence space key) in Forge app storage on Atlassian's platform.
- **A `site-clock` property on work items** it manages: dates (raised, aware, notice due, notice sent), the contract form and clause, and a link to a saved notice draft.
- **Work items, comments, labels and links** that it creates in your Jira project (delay events, overdue comments, sample data when you click "Add sample RFIs"), and **draft Confluence pages** when you ask the Rovo agent to save a notice.

It stores no personal data of its own: no names, email addresses or account IDs beyond what Jira and Confluence record themselves for the changes it makes.

## AI
The Site Clock Rovo agent runs inside Atlassian Rovo. The app's own code calls no AI service; Rovo's handling of chat data is covered by Atlassian's terms and privacy policy.

## Deleting data
Uninstalling the app removes its app storage. Work items, comments, properties and Confluence pages it created stay in your site until you delete them.

## Contact
Open an issue at https://github.com/johnrijoy/codegeist-2026-site-clock/issues.
