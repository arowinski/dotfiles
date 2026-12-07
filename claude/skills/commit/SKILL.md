---
name: commit
description: Make or change commits: commit, split, amend, fixup, absorb, squash, write or check the message, also as one step of a bigger ask (amend and push, commit and PR, rebase the stack).
allowed-tools: Bash(git-commit-context:*), Bash(git status:*), Bash(git diff:*), Bash(git log:*), Bash(git add:*), Bash(git commit:*), Bash(git absorb:*), Bash(git switch:*), Bash(git branch --show-current:*), Read
---

# Commit

1. **Read the context.** `git-commit-context` gives status, the staged diff, a stat of the unstaged changes, and the last 10 subjects. The log's `HEAD ->` names the branch: on the repo's default branch, outside dotfiles, `git switch -c` a branch first.
2. **Check the gate.** Formatter applied, pre-commit tests/lint green; if not, stop and report. A change that clears a failure is committed only after a run showed the failure and then shows it gone; lint, a typecheck or reading the code doesn't count. Otherwise report it as not proven and leave it uncommitted.
3. **Split by intent.** A fix, a rename, a feature, and a config bump are four commits even from one session. Stage and commit one group at a time; a subject joining intents with "and" means the split got skipped.
   - An index already holding one coherent intent is the user's split: commit exactly it. A staged deletion whose replacement sits untracked is half a rename: finish it.
   - Ask only when two intents overlap inside one file and the diff can't settle which lines belong where (no interactive staging here). Otherwise say how you grouped.
4. **Amend, absorb, or new commit.** Unless the request names amend or absorb, ask before either; a new commit needs no question:
   - Last commit unpushed and this belongs to it: amend.
   - Fixes an earlier unpushed commit on the branch: `git absorb --and-rebase` (stacked branch: `--base` is the parent branch's tip).
   - Pushed branch: new commit on top; amend or absorb only once the user accepts the force-push.
   - One-commit stack level: amend, pushed or not; the push waits for its own go.

   Before `--amend`, `git branch --show-current` is the branch the change belongs to: amending the wrong branch diverges it. Before an absorb, a squash, a stack repoint, or an amend inside a rebase, read [traps.md](traps.md).
5. **Write the message.**
   - Subject: the change at the altitude of someone scanning the log, not the process (`Address review feedback`), the file (`Update parser.ex`), or the diff (`Change timeout from 5 to 30 in uploader.rb`); a changed value: name the new one, the old goes in the body. Max 80 chars, plain ASCII (`->` for arrows).
   - Subject in imperative mood: `Retry failed uploads`, not `Uploader retries failed uploads` or `Failed uploads retried`.
   - Bare subject, no prefix (`feat(auth): ...`, `Claude - ...`), whatever the log carries.
   - Body only for what the diff can't show: why it was needed, a non-obvious constraint, what it breaks, a migration step, why the obvious alternative lost. One sentence at most, even when earlier commits run longer; wrap at 72. Every claim comes from the diff, the code, or the user.
   - The message describes the change alone: tests only when tests are the change; tickets (`JIRA-123`) and provenance ("per review") belong in the PR.
