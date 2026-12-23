# PR body rules

The body tells a reviewer why this change exists, and tells the same to someone who lands here from git blame later. The diff already shows what changed and how.

Two short paragraphs:

1. **The problem**, one sentence, a second only if it needs it: what was wrong or missing, and who it hit. Say only what the brief says went wrong; a consequence it does not name is invented.
2. **What is different now**, one or two sentences: the outline of the solution, the way you would say it to a teammate at their desk.

Then stop; most bodies end here. One more sentence is only for a choice a reviewer would report as a bug, or a break someone outside this PR has to act on (a changed API, a removed field).

The brief holds more than the body needs: the rest of it is there so these two paragraphs are right. Left out, even when the brief has it, unless it says the user asked for it:
- Files, modules, functions, columns and params, unless the PR is about that name
- What stays as it was, and the exceptions and edge cases the code handles
- Tradeoffs and rejected alternatives: a reviewer who wonders will ask
- Deploy order, migration mechanics, run time, irreversibility: the session tells the user, who decides
- What was or wasn't tested, Visual QA, screenshots
- Counts and measurements, unless the number is the problem
- Tests, renames and cleanups that came along
- Stack or roadmap position, private branch names, work with no PR yet, `cc` and @-mentions
- Answers to objections nobody raised, and where the diff departs from its ticket

Example:
- Not: "This PR adds `FooWorker`, updates the schema, refactors `bar.ex`, and adds tests. The old job stays until the next release. Deploy the worker first."
- Yes:

  ```markdown
  Events stuck in the outbox after deploys, because the drain job died with the pod.

  Draining is now a background job that survives restarts and runs once per aggregate.
  ```

Form:
- Prose. Bullets only for 3+ parallel changes a user of the product would notice
- Third person, present tense ("This adds...", not "I added..."), backticks for code
- One paragraph is one line, with a blank line between blocks: GitHub renders a single newline as a break
- A PR template: both paragraphs go in its motivation/context section, its reference lines (ticket, related PRs) stay, every other section is deleted. No H1 repeating the title, no heading aimed at the reviewer
- The body follows the diff, not the ticket: the link carries the ticket
