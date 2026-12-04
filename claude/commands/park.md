---
description: Park the repo on the latest main commit (detached HEAD) and clean up local branches
disable-model-invocation: true
---

Park the current repo on origin's latest main and prune local branches.

1. `git status --porcelain`: any output means uncommitted work. Stop and list it; parking never stashes or discards.
2. Main is `main`, or `master` when origin has no `main`. Run `git fetch --prune origin`, then fast-forward the local main branch to `origin/<main>`: `git fetch origin <main>:<main>` from another branch, `git merge --ff-only origin/<main>` when on main. A refusal (local main has commits origin lacks) stops here: report it.
3. `git switch --detach origin/<main>`. Detaching first lets the branch you left be cleaned too.
4. `git-clean-branches --yes`. It deletes merged, upstream-gone, and not-mine branches, and protects main and branches checked out in other worktrees.

Reply with the parked short SHA and the deleted branches, one line each.
