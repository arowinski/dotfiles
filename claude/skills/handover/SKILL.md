---
name: handover
description: Write, resume, or list work items, the state a fresh session needs to pick work up. Use on "write a handover", "hand this off", before context runs out; on "where did we leave off", "read the handover", "resume this branch"; on "what's parked".
allowed-tools: Bash(git:*), Bash(mkdir:*), Bash(gh pr view:*), Bash(work-item:*), Read, Write, Edit, mcp__atlassian__getJiraIssue
argument-hint: [read | write | list | <what the next session is for>]
---

# Handover

The state lives in the branch's work item. Read [`work-item.md`](work-item.md) first: it holds the file's path, how to find or create it, its format, and the rules for writing to it.

**You do NOT:** commit, push, or start implementing off the back of a read.

## Which mode

- **Write**: the ask is to record state ("write a handover", "hand this off"), or context is about to run out mid-task.
- **Read**: the ask is to pick work up ("read the handoff", "where did we leave off").
- **List**: the ask is a survey across items ("what's parked", "list the handovers").

No argument and the branch's item has a Next line for it → read. Otherwise → write.

**Reference, don't restate.** Anything already durable (the design, the ticket, the PR description, a commit message) gets a path or a link, not a copy. An item that reproduces the transcript is the thing this skill exists to avoid.

## Write

### 1. Collect state

- `git rev-parse --abbrev-ref HEAD`, `git rev-parse --short HEAD`, `git status --porcelain`, `git log --oneline <base>..HEAD`
- `gh pr view --json number,url,state,isDraft` if the branch has a PR
- `work-item`, then read the item, or create it as `work-item.md` says

### 2. Edit the item

- **Steps**: this branch's line gains its PR number once there is one; rewrite its scope if the work pivoted.
- **Next**: replace this branch's line with `- <branch> @<short sha>: <action>`. The action is concrete enough to start on without re-deriving it; later steps go on indented lines under it, in order. Work on this branch finished → delete its line.
- **Decisions**: every decision the user stated in this session, as a fact with `(user, MM-DD)`.
- **Ruled out**: approaches tried that didn't work and options the user rejected, one line each with the reason. This is the section that stops the next session re-running a failed approach or re-raising a closed decision, and it is the one most often left out.
- **Open questions**: what genuinely needs the user or a spike, not things you didn't check.
- **Gotchas**: environment quirks, flaky tests, non-obvious file relationships.
- Real findings outside this item's scope go to `<ITEM>/follow-ups.md`, one line each with evidence.

Facts only. No status-report voice, no "we successfully implemented". A line whose status is genuinely unknown stays, marked unknown; an item padded with plausible-sounding detail is worse than a short one, because the next session acts on it. No secrets: a token, password, or personal detail that surfaced in output is redacted; the file is untracked, but it is plain text on disk.

### 3. Report

One line: the path, and this branch's Next line. Nothing else.

## Read

### 1. Locate

`work-item`. Exit 1 → say the branch has no item, `ls` the work directory for the user, and stop. Exit 2 → ask which. Don't guess between two candidates.

### 2. Check it's still true

For this branch's Next line: `git log --oneline <sha>..HEAD` and `git status --porcelain`. For every branch in Steps: `gh pr view <branch> --json number,state`. Check that the paths the item cites still exist. Anything that moved, say so: commits since the SHA, a PR merged, the tree dirty, a cited file gone. An item that predates several commits is a lead, not a source of truth. Then check each open question against the item's Decisions and Ruled out, the linked design, and project memory: one they already answer is settled, with the source that settles it.

### 3. Report and stop

- **Where we are**: the item, this branch, each Steps branch's PR state, and any drift found in step 2
- **Next**: this branch's line, adjusted if the drift invalidates it. No line for this branch: its design is the next step when Steps links one; otherwise give the other branches' Next lines and say this one has none
- **Open questions**: each one in full as the file words it, with those step 2 found settled, by drift or by a source, marked so and the source named

Open the branch's design when the next step is in it. Then stop and wait for a go. Reading an item is not authorization to start the work in it.

## List

One row per `*.md` in `<git-common-dir>/claude/work/`. For each, read the Steps branches and the Next lines, then check every Steps branch: `git rev-parse --verify --quiet <branch>` and `git branch -r --list origin/<branch>`.

| Item | Branches | Next |
|---|---|---|

**Branches** lists each Steps branch with its PR number, marked `gone` when it has no local or remote branch. **Next** is the first Next line of a branch that isn't gone. Sort items with a live branch first, items whose branches are all gone last.

An item whose branches are all gone is finished or abandoned; name them and offer to remove each file with its `<ITEM>/` folder. Delete only on a yes, one confirmation for the whole set.

Stop after the table. Reading one of the listed items is the read mode, on request.
