# Triage review: author side

### 2. Triage each comment

Classify into one of four buckets:

- **Already-replied**: the comment author or someone else already responded in the thread
- **Already-fixed**: the cited line changed since the comment was posted. gh-comments gives no commit SHA, only the `at=` timestamp, which is UTC: `git log --since='<at> UTC' -- <path>`, then read the file. Keep the `UTC` suffix; git reads a bare timestamp as local time and would shift the window by your offset
- **Stale**: the cited line no longer exists in the current file
- **Actionable**: none of the above

Drop Stale. The other three go to step 3: a reply or a later change is a claim to verify, not a reason to skip.

### 3. Verify each comment

Settle inline the comments whose text is its own evidence: typo, naming, wording. Send the rest to one `review-specialist` agent. Its prompt carries the repo path, the PR base and head, and per comment its bucket, author, `path:line`, full text, `at=` timestamp, and any replies, plus this angle:

"Verification of PR review comments at the current head. Return one verdict per comment you were given, in place of the findings format: a comment the reviewer got wrong carries its evidence too, since that evidence is the push-back. Actionable: is the reviewer's claim true (right, partly right, or wrong), and for one that holds, does a caller in this repo produce the input that triggers it (name the caller check) and what would the fix add. Already-fixed: does the change since `at=` answer the concern (addressed, partly, or not). Already-replied: does the reply's reasoning hold (holds or not). Read the cited code, its callers, and the history of the lines; for a claim about a project rule, or before running a command, read the `CLAUDE.md` files from the repo root up to `~` (you start without them). Settle a runtime claim with a read-only command (test, eval) rather than by reading. Evidence per verdict: `path:line`, or the command and its output. Non-scope: defects no comment raises."

Done when every non-stale comment has a verdict with evidence. Already-fixed that's addressed and already-replied that holds count as handled; the rest go to step 4 as actionable.

### 4. Categorize the action

First read the branch's work item (`work-item <branch>`; only its exit 0 names one): its Decisions, its Ruled out, and the design its Steps line links. A fix those rule out is not an option, and a reviewer asking for a ruled-out approach gets a push back citing the item. Then, per actionable comment, pick one:

- **Fix**: reviewer is right, and a caller reaches the case or the fix is a few lines that leave the code plainly better; apply a code change
- **Push back**: reviewer is wrong or missing context, or right about a case no caller reaches where the fix only adds code for it (a guard for a state nothing produces); needs a reply explaining. Its reasoning cites evidence: a run (eval, test, schema dump) for a runtime claim, the `path:line` read otherwise
- **Clarify**: comment is ambiguous; needs a question back to the reviewer

Only **Fix** produces action in this skill.

**Reviewer-facing text**: before writing any push-back/clarify reasoning, or any reply draft the user asks for mid-flow, load `Skill(clear-writing)` + `Skill(human-writing)` first, for peer voice, question-shaped wording, no AI tells. This skill never posts replies or comments; it only drafts the text for the user. Reply text the user supplies is used verbatim. Replies live inside inline threads; a point with no thread gets its answer in chat, never as a top-level PR comment.

### 5. Present the action plan

Show one table:

| # | file:line | reviewer | comment (excerpt) | category | reasoning |
|---|-----------|----------|-------------------|----------|-----------|
| 1 | lib/x.ex:42 | @alice | "should validate input" | fix | input flows from public API; alice is right |
| 2 | lib/y.ex:88 | @bob | "use let_it_be" | push back | already memoized via @cache; bob missed it |

Plus a one-line summary: "X actionable (Y fix, Z push back, W clarify). N verified handled, S stale."

### 6. User selects fixes

Ask in prose which Fix items to apply: "all", specific numbers, or "skip".

### 7. Apply each fix with accept gate

For each selected Fix:
1. Show the proposed diff inline
2. Ask in prose: apply, edit, or skip
3. Apply only on "Apply". On "Edit", take the user's revision and re-show the diff. On "Skip", move on.

An explicit imperative or assent in the reply ("go", "go on", "ok", "apply", "do it") is the Apply selection for that one
change; don't re-ask it. The next change gets its own gate; one "go" never covers the rest.

### 8. Re-review

A next step the user already named ("when done amend, rebase") replaces this step and step 9: go straight to it once the fixes are applied.

After all approved fixes are applied, run the `review-specialist` agent on the uncommitted diff. Its prompt carries the repo path, the comments the fixes answer (author, `path:line`, text, and the fix you applied for each), and this angle:

"Re-review of fixes made in response to PR review comments. For each comment, does the diff address the concern it raises; one that is only partly addressed or answered by a different change is a finding. Then, only in lines the diff changes, any new defect the fixes introduced. Non-scope: code the diff leaves untouched, and comments marked push back or clarify."

Present the agent's output verbatim under a "## Re-review" heading.

### 9. Stop

> Fixes applied and re-reviewed. Push back / clarify items are still open. Decide on replies and commits when ready.

No commit. No reply posting. No thread resolution. The user handles those.
