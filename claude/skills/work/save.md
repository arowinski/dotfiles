# Work: save

**Reference, don't restate.** Anything already durable (the design, the ticket, the PR description, a commit message) gets a path or a link, not a copy. An item that reproduces the transcript is the thing this skill exists to avoid.

### 1. Collect state

- `git rev-parse --abbrev-ref HEAD`, `git rev-parse --short HEAD`, `git status --porcelain`, `git log --oneline <base>..HEAD`
- `gh pr view --json number,url,state,isDraft` if the branch has a PR
- `work-item`, then read the item, or create it as `work-item.md` says

### 2. Edit the item

- **Steps**: this branch's line gains its PR number once there is one; rewrite its scope if the work pivoted.
- **Next**: replace this branch's line with `- <branch> @<short sha>: <action>`. The action is concrete enough to start on without re-deriving it; later steps go on indented lines under it, in order. Work on this branch finished → delete its line.
- **Decisions**: every decision settled in this session, as a fact attributed as `work-item.md` says.
- **Ruled out**: approaches tried that didn't work and options the user rejected, one line each with the reason. This is the section that stops the next session re-running a failed approach or re-raising a closed decision, and it is the one most often left out.
- **Open questions**: what genuinely needs the user or a spike, not things you didn't check.
- **Gotchas**: environment quirks, flaky tests, non-obvious file relationships.
- **Superseded lines**: every line already in Decisions, Ruled out and Gotchas is read against this session. A line it overtook (a layout chosen again, a canvas round since redone, a quirk since fixed) is rewritten to what holds now, or deleted, so each section reads as the current state.
- Real findings outside this item's scope, and fixes postponed as a large change or unrelated, go to `<ITEM>/follow-ups.md`, one line each with evidence and, for a postponed fix, which of the two.
- Nothing to change → `touch` the item: `/t fresh` clears only after the item's mtime moves.

Facts only. No status-report voice, no "we successfully implemented". A line whose status is genuinely unknown stays, marked unknown; an item padded with plausible-sounding detail is worse than a short one, because the next session acts on it. No secrets: a token, password, or personal detail that surfaced in output is redacted; the file is untracked, but it is plain text on disk.

### 3. Report

One line: the path, and this branch's Next line. Nothing else.
