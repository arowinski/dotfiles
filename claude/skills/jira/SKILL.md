---
name: jira
description: New, rewritten or edited Jira tickets: file a ticket or bug, track this, backlog it, TODOs into tickets, add acceptance criteria, trim or update a ticket's description. "Jira" is usually unsaid.
allowed-tools: mcp__atlassian__createJiraIssue, mcp__atlassian__editJiraIssue, mcp__atlassian__getJiraIssue, mcp__atlassian__listJiraProjects, mcp__atlassian__getJiraIssueTypeMetaWithFields, mcp__atlassian__listJiraProjectIssueTypesMetadata, mcp__atlassian__createJiraIssueLink, mcp__atlassian__listJiraIssueLinkTypes, Read, Agent, SendMessage
---

# Jira

Create, rewrite and edit Jira tickets via Atlassian MCP.

## Before creating

1. Ask for **project key**; never assume
2. **Issue type**: default to **Task** if not specified (most feature/infra/cleanup work is a Task; reserve Story for larger POC/epic-ish items, Bug for defects)
3. Validate project with `mcp__atlassian__listJiraProjects` if unsure

## Drafting

The standby writer drafts all ticket text: the summary and description of a new or rewritten ticket, or a comment. Spawn it when the skill starts, unless the request has no text to draft (a label, priority, link or status change, or text the user supplied): a `writer` agent named `writer`, in the background, prompted to read § Writing good tickets in this file (absolute path) and wait for the brief, which you send by `SendMessage` once the facts are in. The brief carries the facts, never prose to polish: why the ticket exists and its driver ticket or PR, the outcome and each acceptance criterion, any risk that clears the Risks bar, deferred scope, and for a bug the repro steps, expected and actual. No files, modules, functions or approach unless the user asked for them. The writer sees nothing else of this session, so a fact missing from the brief is missing from the ticket; a `[?: ...]` gap goes back to the user before the draft is shown. A redraft goes to the standby writer by `SendMessage` with only the request; a deletion the user names exactly you make yourself. Count each comment draft's words (`wc -w`) before showing it: a comment over 60 goes once back to the standby writer with its count. Ticket text the user supplies is used verbatim. A review of a draft (a fact-checker or any other agent) changes only what it proves wrong; anything it would add is listed under the draft for the user to accept, not merged.

When drafting a new or rewritten ticket, an open choice of wording, scope or ticket shape with a clear pick is decided in the draft and listed under it, one line each, including any pick that drops something users see. A product or architecture trade-off is asked first. An epic audit keeps its per-decision answers (§ Updating tickets).

## Gate

- Show the full draft (summary, type, parent, body) and wait for a go before any create or edit; one ticket per go. Comments take an approved draft too.
- Touch only tickets the user reported or is assigned: never comment on, close, or repurpose anyone else's; link a replacement with Relates.
- A decision or follow-up from other work goes into an existing ticket only before it is in progress; after that, into a new ticket.
- Status changes only on request; new tickets stay in Backlog.
- When the `claude-gate-rules` hook (not the user) denies the first create or edit, check the approved payload against the rules it quotes. No change needed: re-send the identical payload once. A change the rules demand: show the revised draft and wait for a new go. Never alter a payload only to get past the hook.

## Creating tickets

Use `mcp__atlassian__createJiraIssue`.

Write descriptions in **markdown**; MCP server converts to ADF automatically.

### Field format gotchas

Priority/labels silently fail on wrong format. Use exact structures:

- **priority**: `{"name": "High"}` (not a bare string)
- **labels**: `["backend", "auth"]` (array of strings)
- **components**: `{"name": "API"}` (object with name field)
- **assignee**: accountId or email depending on MCP server

Unsure about format? Check fields with `mcp__atlassian__getJiraIssueTypeMetaWithFields` or `mcp__atlassian__listJiraProjectIssueTypesMetadata` first.

## Writing good tickets

### Summary

Short imperative, action-verb first. Say what needs to happen, not how important it is. No parenthetical glosses (`(GRE)`-style acronyms).

- Good: "Add rate limiting to /api/auth/login endpoint"
- Bad: "Implement crucial security enhancement for authentication system"

### Description structure

`###` headers, in this order, skip what doesn't apply:

**`### Context`**: 1-3 prose sentences on why this exists; link the driver ticket/PR.

**`### Acceptance criteria`**: `*` bullets (NOT numbered), terse fragments, backticked only for names a user or caller sees (field, flag, endpoint); never files, modules or functions. Each bullet is one concrete, testable assertion:
* `/api/auth/login` returns 429 after 5 failed attempts in 15 min
* blocked users get a clear error with retry time
* existing sessions unaffected

**`### Risks`**: left out unless a risk clears the bar: security exposure, PII/data leakage, compliance, customer-visible effects, irreversible ops, downtime. NOT impl choices, test gaps, refactor scope, or code quality (those go in Context/AC).

**`### Notes`** (optional): deferred scope, a concrete idea worth keeping, or an implementation detail only when it is very relevant. A hedge ("suggested shape, not decided", "decide during implementation") isn't one: leave Notes out.

A ticket states the outcome, not an implementation plan, and never cites unpushed local work. Every line decides something: a supporting figure (a data-dump count) only when it settles a choice, and a customer's name stays when who depends on a behaviour bears on the decision. Reference PRs inline as `#310`, tickets as `ENG-994`; link follow-ups with a Relates issue link. No bold `**callouts**` in ticket bodies. Skip sections that don't apply: a small bug fix uses the Bugs structure below instead.

### Bugs

- **Steps to reproduce**: numbered, specific
- **Expected vs actual**: what should happen, what happens instead
- **Environment**: only if relevant (browser, OS, API version)

## After creating

- Link to epic if mentioned
- Add to sprint if requested
- Report issue key + URL

## Updating tickets

Auditing an epic's tickets goes one ticket at a time: verdict, confirmed facts, corrections, numbered decisions each with your pick. The user answers per decision, then comes the draft, then the go.

Fetch current state with `mcp__atlassian__getJiraIssue` before editing (avoids clobbering fields you didn't mean to change).

- **Field edits** (summary, description, labels, priority): `mcp__atlassian__editJiraIssue`
- **Link related tickets** (blocks, relates to, parent/child): `mcp__atlassian__createJiraIssueLink`; discover link types with `mcp__atlassian__listJiraIssueLinkTypes` if unsure. Dependencies are Blocks links.
