# PR body rules

The body exists to make review faster and to answer WHY when someone reaches this PR via git blame later. The diff shows WHAT; the body may contain only what the diff can't show:
- The problem and why now (mandatory, 1-3 sentences; this opens the body)
- An approach decision and its tradeoff
- Breaking change + migration path
- Deliberate non-goals ("X deferred to follow-up"), but only a design choice a reader would be surprised by from the diff; "not built yet" / placeholders are scope the diff already shows, cut them
- For big diffs, a reading guide ("the real change is `foo.ex`; the rest is mechanical rename")

Banned:
- File-by-file change inventories, restating the diff, implementation narration ("first extracted, then...")
- "Also updates tests/formatting": never mention tests unless they're the main change
- Meta-headers that address the reviewer ("Worth a reviewer's eye", "Note for reviewers", "Please pay attention to"). State the decision directly. The reading guide is the one exception, written as a plain fact, never as a heading aimed at the reviewer.
- A leading H1 (`# Title`) that repeats the PR title: GitHub renders the title already; open with the first real section
- "Part N / roadmap" sequencing ("Part 2 adds X, Part 3 wires it in") and "Stacked on #N" / base-branch plumbing: name the concrete consumer instead, once its PR is open ("the importer will map them to…"); stacking goes in `--base`, not the body
- Private/local/spike branch names reviewers can't see: describe the design without anchoring it to the branch
- Pre-defence against review comments nobody made, and notes on where the diff departs from the user's own ticket (they update the ticket)
- Justifying an established feature (a legacy port, a roadmap item): reviewers know the product; cite a precedent PR instead
- `cc @person` and heads-up mentions, unless the user asks for one
- Work with no PR yet: a later stack level, a planned consumer, "none yet" under related PRs

Example:
- Not: "This PR adds FooWorker, updates the schema, refactors bar.ex, and adds tests."
- Yes, the problem and the approach as separate blocks:

  ```markdown
  Events stuck in the outbox after deploys because the drain job died with the pod.

  This moves draining to `FooWorker` (Oban, unique per aggregate), so retries survive restarts. The schema change is additive; safe to roll back.
  ```

Form:
- Default ~100 words; exceed only for breaking changes, migration notes, or the reading guide
- Bullets only when 3+ of the facts above exist; otherwise prose
- Third person, present tense ("This adds...", not "I added...")
- Backticks for code refs
- One block per role: the problem, the approach. One paragraph = one line (GitHub renders a single newline as a break), and a blank line between every two blocks (paragraphs, lists, headings, images); adjacent lines render as one wall.
- Jira fetched? Don't restate the ticket; the link carries it. Describe what the diff actually did and why, not what the ticket assumed would be done: when the implementation diverged from the ticket's planned approach or ACs, the body follows the diff, not the ticket.
- A PR template: the problem, why, the approach and its decisions go in the motivation/context section; reference lines (ticket ref, related PRs) stay. Delete a section that would restate the diff (a "Changes" list) or has nothing true to say (Visual QA with no frontend changes).
