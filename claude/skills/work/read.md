# Work: read

### 1. Locate

`work-item`. Exit 1 → say the branch has no item, `ls` the work directory for the user, and stop. Exit 2 → ask which. Don't guess between two candidates.

### 2. Check it's still true

For this branch's Next line: `git log --oneline <sha>..HEAD` and `git status --porcelain`. For every branch in Steps: `gh pr view <branch> --json number,state`. Check that the paths the item cites still exist. Anything that moved, say so: commits since the SHA, a PR merged, the tree dirty, a cited file gone. An item that predates several commits is a lead, not a source of truth. Then check each open question against the item's Decisions and Ruled out, the linked design, and project memory: one they already answer is settled, with the source that settles it.

### 3. Report and stop

- **Where we are**: the item, this branch, each Steps branch's PR state, and any drift found in step 2
- **Next**: this branch's line, adjusted if the drift invalidates it. No line for this branch: its design is the next step when Steps links one; otherwise give the other branches' Next lines and say this one has none
- **Open questions**: each one in full as the file words it, with those step 2 found settled, by drift or by a source, marked so and the source named

Open the branch's design when the next step is in it. Then stop and wait for a go. Reading an item is not authorization to start the work in it.
