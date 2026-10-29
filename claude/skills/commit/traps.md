# Absorb and amend traps

- "Some file modifications did not have an available commit": absorb left hunks unplaced. Commit each with `--fixup=<target sha>`, then autosquash.
- After absorbing, `git diff --cached --stat` is empty and `git show HEAD:<file>` holds the change before any test or push.
- Stacked branches: absorb into the branch at hand only. A hunk for a lower level is fixed on that level's branch, never by rebasing the whole stack from its tip.
- Repoint the levels above once, when the user says push: each rebase rewrites SHAs and reruns CI. Style-only churn stays where it landed; amending an approved commit for it costs the approval.
- Squash with `git reset --soft $(git merge-base origin/main HEAD)`, then check `git diff --cached --stat`. Resetting to `origin/main` once main has moved stages a reversal of everything merged since.
- Amend only at a clean `edit` stop, never a conflict stop. Clear a stale `rebase-merge` with `git rebase --quit`.
