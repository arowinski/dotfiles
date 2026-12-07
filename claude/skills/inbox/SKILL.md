---
name: inbox
description: What waits for you across the org's PRs: your PRs with new feedback, reviews requested of you, re-reviews ("my PRs need anything?", "anything waiting for me?").
allowed-tools: Bash(gh-prs:*), Skill
---

# Inbox

1. Run `gh-prs`. Show every row under its section (`MINE`, `REQUESTED`, `REREVIEW`) with its reason, and an empty section as "nothing". A repo the user named keeps only that repo's rows. Then stop: the user picks.
2. Each PR the user picks goes to triage-review, one at a time: a `MINE` row on the author side, a `REREVIEW` row on the reviewer side, a `REQUESTED` row as someone else's PR with no comments from the user. A `REREVIEW` "head moved" can be a restack with no change: `git range-diff` between the reviewed commit (`commit.oid` of the user's last review in `gh pr view <pr> --json reviews`) and the head settles it before calling it new work. It needs that repo's checkout; without one, say the check was not run.
