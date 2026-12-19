# Site Clock MCP tools: how to use them

Site Clock exposes four tools through Atlassian's MCP server (`rovo:mcp`, key `site-clock-mcp`). They are the same actions the Rovo agent uses. Every figure comes from Site Clock's deterministic engine; the client writes words around them, never new numbers.

| Tool | Use it to | Inputs |
|---|---|---|
| `what-is-held-up` | See what needs action: one RFI's reply clock and the work it blocks, or (no RFI key) the project's open RFIs, held work and delay events | RFI key, or project key |
| `find-similar-rfis` | Check whether an RFI was answered before, with the earlier answers | RFI key |
| `get-delay-notice-facts` | Get the facts for a contract notice of delay: deadline, clause, dates, held work, delay damages | Delay event key (or its RFI key) |
| `save-notice-draft` | Save a written notice as an unpublished Confluence draft (or a comment) linked from the delay event | Delay event key, title, text |

## Good habits for a client

1. Start with `what-is-held-up` and a project key to find what matters today.
2. Before raising a new RFI, call `find-similar-rfis`: the answer may already exist.
3. To draft a notice, call `get-delay-notice-facts` first and use only its facts. Leave names, signatures and addresses as placeholders.
4. `save-notice-draft` changes data: show the user the draft and get a yes first. It never sends anything; a person reviews and sends the notice.
5. Site Clock tracks dates from the project's contract settings. It is not legal advice: tell the user to check the clause against the signed contract.

## Searching without the tools

The same state is in Jira search (JQL): `siteClockState = holding`, `siteClockKind = delay AND siteClockNoticeDue <= 7d`, `siteClockRfi = RFI-KEY`.
