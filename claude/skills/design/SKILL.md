---
name: design
description: Plan how to build a change before building it: "design/plan/scope this", "how should we approach/tackle X", "which way should we go, A or B?", "what would change if we moved X".
allowed-tools: Bash(git rev-parse:*), Bash(git fetch:*), Bash(git branch:*), Bash(git switch:*), Bash(mkdir:*), Bash(work-item:*), Read, Agent, Write, Edit, mcp__atlassian__getJiraIssue, mcp__atlassian__getAccessibleAtlassianResources
argument-hint: [Jira URL, description, or empty]
---

# Design

Produce a one-page design for a feature or change. Three architect agents design under opposing constraints; this skill orchestrates input, branch setup, the comparison, and the design file. The design sits beside the branch's work item; [`../work/work-item.md`](../work/work-item.md) has the item's path, how to find or create it, and its format.

**You do NOT:** create branches without asking, commit anything, push, or hand off to an implementation skill. The user reads the design and starts implementing.

## Workflow

### 1. Parse input

- **Jira URL** in argument or conversation (e.g., `https://<host>/browse/ENG-555`): extract ticket ID, fetch via `mcp__atlassian__getJiraIssue` if available (title, description, acceptance criteria, comments). Otherwise, ask the user to paste ticket details.
- **Free text**: use as the task description
- **Empty**: ask the user for the task description or Jira link

### 2. Scope decomposition pre-flight

If the task spans multiple independent subsystems (e.g., "build a platform with chat, file storage, billing, and analytics"), stop and propose a split. Each subsystem gets its own /design run. Ask which to design first.

For single-subsystem tasks, skip.

### 3. Branch handling

Run `git rev-parse --abbrev-ref HEAD`.

- If on `main` or `master`: ask "Create new branch? (y/n)"
  - If yes: derive name (Jira: lowercase ticket ID like `eng-555`, no suffix; non-Jira: kebab-case from description, 3-5 words). If a branch with that name already exists locally or on origin, ask user how to proceed (use existing, pick new name, or stay).
  - If no: stay on current branch.
- If on a feature branch: stay. Assume user prepped.

When creating: `git fetch origin && git switch -c <name> origin/main` (or `origin/master`).

### 4. Mine invariants (reworks only)

A task that changes existing behaviour (refactor, port, migration, consolidation) must keep what the code guarantees today. New features skip this step.

Spawn one read-only agent (`Explore`) to mine the affected areas before any design. Its reading budget, per area: start at the entry points (a context's public functions, controllers), expand one call level per behaviour found, and stop at a system edge (Repo, HTTP, a queue), after three files that add nothing new, or at 15 files; list what is left as `deferred:`. It returns invariants, one line each: the guarantee, the `path:line` that enforces it, and the test that covers it or `untested`. Sources are guard clauses, changeset validations, DB constraints, authorization checks, state transitions, and emitted events; for UI reworks, also route paths, form field names, and element ids that tests or analytics select on.

Mined behaviour includes bugs. Mark each invariant keep or drop; a drop, or one you cannot call, goes to Open questions for the user. Kept invariants go to all three architects as input.

### 5. Spawn three architects

Design it twice, then once more: the first idea is rarely the best, and one agent asked for alternatives produces strawmen. Spawn three `architect` agents in parallel (one message, three Agent calls) with the same brief and one differing constraint each:

- **Minimal interface**: 1–3 entry points, the most behaviour per entry point.
- **Common caller first**: the default case is trivial for the caller who hits it most.
- **Smallest diff**: reuse existing seams and patterns, fewest new modules and files.

Each prompt must include:

- Full task description (and Jira details if any: title, description, AC verbatim)
- **Decisions already made**: every choice the user stated in this conversation, the work item's `## Decisions` and `## Ruled out` (run `work-item` for its path), the ticket, or project memory (storage location, module placement, naming, what stays as is). Quote each in one line, a Ruled out entry as the option not to propose. The architect must not propose their opposite; a design that contradicts one is rejected at self-review.
- Current branch
- **Invariants** from step 4, when it ran: "Every kept invariant holds after the change; name where the design re-establishes each."
- Its constraint, then: "Design under this constraint only; two other designs run in parallel and the comparison happens upstream."
- "Cover: high-level approach, files to touch, what stays out of scope, key risks, the end-to-end check that proves the change works, open questions you can't resolve from the code."
- "For every file: the one existing example it should copy for naming, error handling, data access, or tests, as `path:line` (a guideline doc section counts, e.g. the testing guide's rule for the kind of test being written), and the narrowest command that proves the file done (`mix test path:line`, `bundle exec rspec path:line`). If nothing similar exists, say so; an invented pattern is a defect."
- "Be concrete. Cite file paths. Flag blockers explicitly."

Wait for all three. If any reports a blocker (missing info, broken assumption), present it to the user and ask how to proceed before comparing.

### 6. Compare, pick, self-review

Contrast the three by **depth** (behaviour a caller gets per unit of interface learned), **locality** (where change and future bugs concentrate), and **change size**. Pick one, or a hybrid when parts combine cleanly. Be opinionated: the design carries one approach. The two not chosen go to the item's Ruled out, with the real reason each lost.

Then scan the chosen design for:

- **Placeholders**: TBD, TODO, XXX, "fill in later", a Files line without VALIDATE, or without MIRROR where the architect did not say nothing similar exists
- **Invariant gaps** (reworks only): a kept invariant the design does not re-establish
- **Contradictions**: sections that say opposite things, or an approach that reverses a decision already made
- **Vague requirements**: "handle errors appropriately", "as needed"
- **AC gaps** (Jira tasks only): every acceptance criterion should map to something in the approach or sit under Out of scope

Fix these inline before showing the user. Don't punt them downstream.

### 7. Write the design and the item

Run `work-item`, then find, create or join the item and add this branch's Steps line as `work-item.md` says; the ticket fetched in step 1 is the one to check. Then edit the item: this branch's Steps line gains `design: <branch>.md`, the two designs not chosen go to Ruled out, and the open questions go to Open questions.

The design goes to `<ITEM>/<branch>.md` beside the item (`mkdir -p` the folder). It has these sections in this order:

- **Title** (H1): task title or Jira ticket ID, and the branch
- **## Goal**: what this branch achieves, one paragraph
- **## Approach**: high-level strategy, 3-7 sentences, including the why
- **## Out of scope**: what this branch leaves alone that a reader would expect it to touch, one line each with the reason
- **## Invariants** (reworks only): one line per kept invariant: the guarantee, enforcing `path:line`, test or `untested`
- **## Files**: one line per file to create or modify: `` `path`: what changes · MIRROR: `path:line` (what to copy) · VALIDATE: `<command>` ``. The pattern sits on the file it applies to, so the implementer meets it at the moment of the edit. Characterization tests for `untested` invariants come first.
- **## Risks**: what could break, edge cases, assumptions, things to watch
- **## Verify**: the end-to-end check that proves the branch done: what a user or caller does and what they see, or the one command that runs the whole path

For Jira tasks, include the ticket's verbatim description and AC near the top so context survives session compression.

### 8. Present

Show the design, then the lines it added to the item's Ruled out and Open questions. End with:

> Design saved at `<design path>`, work item `<item path>`. Ready to implement when you are.

No commit. No chain handoff.
