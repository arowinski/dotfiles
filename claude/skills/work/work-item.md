# Work item

One file per piece of work, across all its branches: `<git-common-dir>/claude/work/<ITEM>.md`. `<ITEM>` is the ticket ID in capitals (`ENG-1480`), or a kebab-case slug when there is no ticket. `<git-common-dir>` is `git rev-parse --git-common-dir`, so every worktree of a repo reads and writes the same file. The directory is untracked and has no history: change lines with Edit, and use Write only to create the file.

## Find it

`work-item [branch]` (current branch by default) exits 0 with the item's path, 1 when there is none, 2 when several items list the branch (it prints each).

Reading (resume, review, test, the questions before a /nag round): only exit 0 is an item. Exit 1 means there is nothing settled yet, whatever it prints; exit 2, ask which.

Writing:

- Exit 1 with a path printed: the branch starts with something shaped like a ticket ID. Fetch that ticket; if it exists, create the item at the path, and if it doesn't (`release-2026-10`), the branch has no ticket.
- No ticket, on `main`, `master` or a detached HEAD: ask for a ticket or a slug, and write no Steps line for that branch. The exception is a repo whose work all happens on `main` or `master` (dotfiles): one item lists that branch in Steps, holds one indented line per topic under that branch's Next line, and keeps each topic's detail in `<ITEM>/<topic>.md`.
- No ticket on any other branch: `ls` the directory and ask whether to join an open item or start one with the branch name as the slug.
- Exit 2: ask which.

Once the file exists, a branch with no Steps line in it gets one before anything else is written: the branch, its scope in a few words.

## Format

```markdown
# ENG-1480 Draft schedules for launches

Ticket: https://<host>/browse/ENG-1480

## Decisions
- Drafts live on `schedules` (state = draft), no separate table (user 10-12: "keep it on schedules")

## Steps
- eng-1480-model: draft state and migration · PR #1501 · design: eng-1480-model.md
- eng-1480-wizard: save-as-draft button · PR #1508

## Next
- eng-1480-wizard @a1b2c3d: address #1508 review, reuse `ScheduleForm` validations

## Open questions
- Purge after 30 days or 90? Product hasn't answered

## Ruled out
- Separate `schedule_drafts` table: run_at, cron_syntax and state already cover it

## Gotchas
- `ws restart ant` after the migration: the oban queue caches schedule states
```

- Without a ticket, `Goal: <one line>` takes the Ticket line's place.
- Stacked branches add `Stack: <base> > <branch> > <branch>` under the Ticket or Goal line.
- Steps carry the branch, its scope, the PR number once there is one, and its design once there is one; never a status. State comes from `gh pr view <branch>` and git when it's needed.
- Next has one line per active branch, `- <branch> @<short sha>: <action>`, with any later steps on indented lines under it. No status in it either: commits since the sha and PR state come from git and gh.
- Decisions are facts ending in `(<who> MM-DD)`: `user` with the user's words that settled it (`(user 10-12: "keep it on schedules")`); `assumed` for a recommendation the user didn't answer, or answered with a bare "ok"/"go"; otherwise the source named (`plan`, the ticket, a person, another item). Decisions and Ruled out are settled: anything that proposes work reads both first and never proposes their opposite.
- Beside the file, under `<ITEM>/`: one design per branch (`<branch>.md`, written by /design) and `follow-ups.md` (findings outside every branch's scope and postponed fixes, one line each with evidence; the item stays until `/work list` triage has cleared them, then closes).

## Writing to it

- Touch only your own branch's lines in Steps and Next; other branches' lines belong to other sessions.
- A decision already in Decisions isn't added again; one that contradicts a line replaces that line.
- Delete what has been settled (an answered question, a gotcha no longer true) and leave out a section with nothing in it.
