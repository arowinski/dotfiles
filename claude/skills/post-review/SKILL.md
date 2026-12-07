---
name: post-review
description: Post a review on someone else's PR: pick the findings worth posting ("anything worth posting/commenting on?") and post them as one review with inline comments.
argument-hint: [pr-number-or-url]
allowed-tools: Bash(gh-comments:*), Bash(gh api:*), Bash(gh pr view:*), Bash(gh pr diff:*), Bash(git diff:*), Bash(git log:*), Bash(claude-review-ledger:*), Read, Agent, SendMessage
---

# Post Review

**You do NOT:** post unsolicited reviews, post separate comment-per-finding, or post without an explicit user "post" or "approve" confirmation.

## Workflow

### Step 1: Resolve PR

Take the PR number or URL from $ARGUMENTS, or none for the current branch's PR:

1. `gh pr view <pr-or-empty> --json number,url -q '"\(.url | split("/") | .[3]) \(.url | split("/") | .[4]) \(.number) \(.url)"'`
2. If no PR is associated with the current branch and no arg given, stop and ask the user which PR

Capture: `{owner}`, `{repo}`, PR number. Owner and repo come out of the PR URL, which always names the base repo. Don't reach for `headRepository`: on a cross-fork PR the head repo is the fork, and the review API needs the base. (`gh pr view --json` has no `baseRepository` field.)

Then spawn the standby writer: a `writer` agent named `writer`, in the background, prompted to read this file's § Step 5 (absolute path) and wait for the brief. It reads while you gather findings; Step 5 sends the brief by `SendMessage`.

### Step 2: Gather findings

Source priority:

1. If the conversation has prior `/review` output, use those findings as input
2. Otherwise, gather context: `gh pr view <pr>`, `gh pr diff <pr>`, read changed files, then produce findings

For each finding capture: file path, line number on the PR head ref, category (security / bug / perf / etc., per Step 4) and severity (blocker / major / criteria / nit / polish / info), the claim, the suggested change or question. A `/review` Criteria finding posts as a question: the criterion, what the diff does, and its resolution.

`/review` produces structured findings (Claim / Evidence / Reasoning / Fix, plus the verifier verdict). Evidence and Reasoning go into the Step 5 brief as the evidence and the why. Keep each finding's report number and the run id `/review` printed when it recorded the run; Step 9 records against them.

### Step 3: Plausibility check

Before drafting any comment, double-check each finding against current state:

1. Confirm the line is actually in the diff and on the side you expect (RIGHT for added/modified, LEFT for deleted); reuse the `gh pr diff` from Step 2 if already fetched
2. Read the full file at the cited path; confirm the surrounding context doesn't already address the concern
3. Confirm the cited code actually says what the finding claims (no off-by-one, no misread)
4. Drop findings that don't survive this check. False positives erode trust faster than missing comments add value.

### Step 4: Value filter

For each surviving finding, ask: would the PR author thank you for this comment, or sigh? Categorize:

**KEEP** (real concerns; post these):
- Security: auth bypass, injection, secret exposure, SSRF, deserialization
- Correctness: logic that doesn't match stated behavior, contract violations, missing edge cases
- Bugs: off-by-one, nil/undefined access, race conditions, missing error handling on real failure paths
- Performance: N+1 queries, blocking I/O in hot paths, unbounded loops
- Architecture: cross-layer violations, broken abstractions, public API changes / regressions
- Accessibility: a11y violations (ARIA missing/wrong, contrast, semantic HTML gone wrong)
- Framework: React key-prop / hook-rule warnings, DOM API misuse
- Missing tests for new public behavior
- Polish: a cleanup that deletes code and keeps behaviour (a reimplemented codebase, stdlib, or library helper, dead or speculative code, handling for a state nothing produces). Every finding in `/review`'s Polish section lands here.

**DROP** (pure nits; author can ignore safely):
- Style/formatting a formatter (`mix format`, `rubocop`, `prettier`) would fix anyway
- Naming preference without a project-convention violation
- Swapping one working idiom for another of the same size
- Optional refactors ("worth extracting" without a third caller)
- Personal preference (prefer `case` over `cond`, `Map.get` over `[]`)
- Suggestions that duplicate what existing tests/types already guarantee
- "Consider refactoring" / "could be cleaner" with no concrete change

**FLAG** (ambiguous; you decide):
- Could be real or nit depending on team norms
- Borderline (naming slightly off but not rule-violating)
- Performance that may or may not matter at expected scale

Settle each FLAG item yourself as KEEP or DROP, then go straight to drafting; the value filter is your job. Drop a "confirm intent" finding when the code's default is already the sensible choice; a clarifying question earns a comment only when the default is genuinely ambiguous or likely wrong. The preview lists each dropped finding on its own line so the user can pull one back with `edit`.

If you can't write the comment in one sentence the author can act on, drop it. Better to post 2 strong findings than 8 mixed ones.

### Step 5: Draft each comment as a question

The standby writer drafts every comment body from a brief sent by `SendMessage`. The brief carries, per kept finding, its number, `path:line`, the claim, the evidence and the why, and the verifier's verdict, plus the PR URL and head SHA for links, and tells it to follow the comment rules in this step, which it read on standby. The writer sees nothing else of this session: what the brief leaves out, the comment leaves out.

Every redraft ("make it more concise", "shorter") goes to the standby writer by `SendMessage` with only the request; a finding pulled back from Dropped goes with it, in the brief's fields. A deletion the user names exactly ("drop the second one", "skip the last sentence") you make yourself. A revision changes length or content, never the rules. Comment text the user supplies is used verbatim, with no writer.

Then count each writer draft's words (`wc -w`), after the first draft and after every redraft: any comment over 100 goes back to the standby writer with its number and count, to cut it to the question and its one why sentence, before Step 6 or the re-shown preview.

Each comment must:

- Default shape: question first, then a sentence on WHY you're asking, grounded in concrete evidence. Examples:
  - "Should this also handle nil? `customer.plan` is nullable per schema L12, so `.price` would crash."
  - "Could this return `{:error, reason}` instead of `nil`? [The caller](https://github.com/<owner>/<repo>/blob/<sha>/lib/api.ex#L88) matches `{:error, _}` and would miss the failure."
  - "Would `cast_assoc` fit? Manual `put_assoc` skips validation; the parent changeset's `validate_required` won't see missing children."
  - Pure-question comments (no why) are OK only when the question itself is unambiguous from the cited code.
- The question carries the point itself ("Could the check read the `Moderator` rows?"); a real finding opens with the concrete question, never "intentional?" or "is this deliberate?".
- **Stop at the why.** Do NOT propose solutions, list alternatives, run tests inside the comment, paste analysis paragraphs, or recommend specific code. The reviewer asks; the author decides. A draft that includes "Consider X, Y, or Z" or "I ran the test suite and..." or a proposed code snippet is overreach; trim to the question + one why sentence.
- Acknowledge uncertainty when relevant: "Possibly a misread, but..."
- Reference concrete code with backticks; line numbers only when not obvious from inline placement
- Keep to 1–3 sentences

Avoid imperatives ("you should", "this must"), praise filler ("nice, but..."), and preambles before the question.

### Step 6: Check the drafts

The drafts get checked by fresh eyes before the preview: the session that kept a finding is the one least able to see it fail. One `review-specialist` agent gets the repo path, the PR URL, base and head, the ticket's text and comments when the PR names one, and per comment its number, `path:line` and full draft, plus this angle:

"Check of drafted PR review comments at the PR head. Return one verdict per comment, in place of the findings format: holds, moot, thin or unclear, each with evidence. Holds: every claim in the comment is true at the head and the author would thank you for it. Moot: a claim is false; the code follows a project rule or a sibling module's pattern (name it); the PR body, a PR thread (`gh-comments --all <pr>`, resolved threads included) or the ticket already raised or settled the point; or an open PR stacked on this branch already changes the code (`gh pr list --base <head branch>`). Thin: true, but the author would sigh: a naming or idiom preference, an optional refactor, a nit a formatter or an existing test covers, duplication confined to tests, a process ask (commit split, PR scope) where no code is wrong, a comment whose root cause another comment already raises, or a risk with no concrete failure. Unclear: what the author, reading it cold beside the diff, would misread or have to ask back. Read the cited code and its callers, and the `AGENTS.md` and `CLAUDE.md` files from the repo root up to `~` (you start without them). Evidence per verdict: `path:line`, the thread or ticket comment, or the command and its output. Non-scope: defects no comment raises."

A moot or thin comment goes to Dropped with its evidence. An unclear one goes back to the standby writer with its number and the verdict, and the redraft is checked again. Done when every comment in the preview holds.

### Step 7: Build the review payload

One payload, one POST. Not one POST per comment.

```json
{
  "event": "COMMENT",
  "comments": [
    {"path": "lib/foo.ex", "line": 42, "body": "<question text>"},
    {"path": "lib/bar.ex", "line": 17, "side": "LEFT", "body": "<question text>"}
  ]
}
```

The payload has no `body`: inline comments carry the content, and a summary is filler the author reads past. Add one only with text the user hands over.

`line` refers to the line on the PR head ref (RIGHT side, default). Set `"side": "LEFT"` only when commenting on a deleted line.

Check every body against human-writing's "Forbidden LLM tells" and "Linking to code" (no bare `file.ex:N`, a link captioned by what the reader finds there) and fix it now. The posting gate bounces the POST with the same rules, and a body it changes after the preview costs the user a second approval.

### Step 8: Preview (REQUIRED, STOP HERE)

Print the review in chat in this shape, ordered highest-severity first:

**Body:** only when the user supplied one, verbatim.

**Inline comments:**

- **[security]** `lib/foo.ex:42`: `<full body>`
- **[bug]** `lib/bar.ex:17` (LEFT): `<full body>`

**Dropped:** one line per dropped finding, then one per suspicion a `/review` agent raised that no finding carries (unchecked), with the probe that would settle it.

**Recommendation:** one line: whether every comment is worth posting (name the weakest and why it stays), and `approve` or `post` with the reason.

Then stop. The user replies one of:

- `post`: submit as shown
- `approve`: submit as shown with `"event": "APPROVE"`
- `edit`: user revises specific comments or pulls back a dropped one
- `skip`: don't post; the drafted comments above stay in the conversation as a dry run

Do not POST until the reply is `post` or `approve`.

### Step 9: Post

Pipe the JSON payload via heredoc and extract the review URL:

```bash
gh api repos/{owner}/{repo}/pulls/{pr}/reviews --input - <<'POST_REVIEW_PAYLOAD' | jq -r .html_url
{ "event": "COMMENT", "comments": [...] }
POST_REVIEW_PAYLOAD
```

Use a long, unique heredoc sentinel (`POST_REVIEW_PAYLOAD`) so comment bodies that happen to contain `EOF` don't terminate the heredoc early. Single-quoted (`<<'...'`) prevents shell expansion inside the JSON.

If the API rejects a comment because the line isn't part of the diff: the cited line wasn't changed in this PR. Move the comment to a line that was changed, or drop it and relay the point to the user in chat. Comments stay inline; a top-level PR comment is never the fallback.

Once the review is posted, record the comments that came from `/review` findings: `claude-review-ledger applied <run id> <n,n,...>` with their report numbers. A posted finding is the reviewer's equivalent of an applied one; without the record the ledger counts it as ignored. Findings Step 2 produced itself have no run and are not recorded.
