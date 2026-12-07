---
name: review
description: Multi-agent review of a diff or PR, when the request is to review code (uncommitted changes, a branch, a PR number or link). Review comments: triage-review; posting a review: post-review; a quick question about a change: check it directly. Docs-only: clear-writing.
argument-hint: [PR number or link, path, ref range, or empty for the current branch]
allowed-tools: Bash(git diff:*), Bash(git merge-base:*), Bash(git rev-parse:*), Bash(git status:*), Bash(git worktree list:*), Bash(git stash:*), Bash(git add:*), Bash(git rebase:*), Bash(gh pr view:*), Bash(gh pr diff:*), Bash(gh pr checkout:*), Bash(gh api:*), Bash(find:*), Bash(wc:*), Bash(mix:*), Bash(work-item:*), Write, Bash(bundle exec rspec:*), Bash(claude-review-ledger:*), Bash(review-callers:*), Agent, Workflow, Read, Edit, Skill, ToolSearch, mcp__atlassian__getJiraIssue, mcp__tidewave__project_eval
---

# Review

One report per run; the orchestrator judges.

## 1. Scope

Resolve `$ARGUMENTS` to a diff:

- PR number or link: `gh pr view` + `gh pr diff`, after branch alignment below
- path: `git diff` restricted to that path, plus the files there for context
- ref range (`main...feature`): `git diff <range>`
- empty: the branch since its fork point plus uncommitted changes, `git diff $(git merge-base <base> HEAD)`. `<base>` is the open PR's base branch (`gh pr view --json baseRefName`), else the branch before this one in the work item's Steps (`work-item <branch>`), else the default branch (`origin/HEAD`). On the default branch itself: uncommitted changes, or `git diff HEAD~1` on a clean tree

Your own stacked level, reviewed from its branch and behind its base branch's tip: rebase it and the levels above onto that tip, uncommitted changes carried along, and rerun the checks before cutting the diff.

Write the diff once to `<scratchpad>/review-diff.patch`; every agent reads that path instead of carrying a copy. Delete it in step 7.

**Branch alignment (PR only).** Agents read file content from a working tree, so the tree they read must be at the PR head or every citation is wrong:

1. `gh pr view <pr> --json headRefOid,headRefName` vs `git rev-parse HEAD`
2. On mismatch, `git worktree list`: a sibling worktree already on the PR's head branch becomes the review tree. Every command runs from that path and every agent prompt names it ("Repo: <path>, a git worktree; run all commands from there, never cd to another repo"); the current tree is left alone.
3. No such worktree: if `git status --porcelain` shows changes, `git stash push -m "auto-stash before /review of PR #<n>"` and tell the user to `git stash pop` when done; then `gh pr checkout <pr>`. In a workspace with a running app this swaps the code under it, so say so in the same line.
4. Re-verify HEAD in the review tree

## 2. Context, built once

- **Size**: added + removed lines in the patch. Under 50 is a *small* diff.
- **Languages**: extensions of changed files.
- **Callers**: with `.ex`/`.exs` in the diff, `review-callers <review tree> <patch> > <scratchpad>/review-callers.md`: the call sites of every Elixir function the diff changes or removes, so the specialists and verifiers stop searching for them one by one. Step 6's caller checks start from it too.
- **Work item**: `work-item <branch>` for the reviewed branch (the PR's head branch for a PR); only exit 0 is an item; exit 1 leaves `item`, `design` and `step` null; on exit 2, ask which. From the item: its path, the branch's Steps line, and the design the line links (`<ITEM>/<branch>.md`). Read the item's `## Decisions` and `## Ruled out` for step 6.
- **Ticket**: from the item's Ticket line, the PR title or body (`ENG-\d+` or the project's key), or the branch name (`eng-555`). If found, fetch title, description, acceptance criteria, and comments via Atlassian MCP and write them verbatim to `<scratchpad>/review-ticket.md`: agents read that file, since review-specialist and simplifier have no Atlassian tool.
- **PR thread**: when the scope is a PR, `gh-comments --all <pr>` (resolved threads included). Step 6 uses it.
- **Settled decisions**: every decision already made in the PR thread's replies (an author's "Leaving this as is" with its reason), memory, the item's Decisions and Ruled out, or this session, as `{topic, quote, by}`. A finding one covers skips the verifier.
- **Author**: when the scope is a PR, someone else's PR is one whose `gh pr view <pr> --json author -q .author.login` differs from `gh api user -q .login`. Steps 3 and 8 use it.
- **Doc inventory**, deterministic:

  ```
  find . \( -name node_modules -o -name vendor -o -name deps -o -name _build \
            -o -name worktrees -o -name .git \) -prune -o \
       \( -name 'CLAUDE.md' -o -name 'AGENTS.md' -o -name 'AGENT.md' \
          -o -path '*/.claude/rules/*.md' \
          -o -path '*docs/guidelines/*.md' -o -path '*docs/how-to/*.md' \) -print
  ```

  `wc -w` the list. Identical counts beside each other (`AGENTS.md` next to `CLAUDE.md`) are one file under two names: keep one. Always include `~/.claude/CLAUDE.md`, repo-root `AGENTS.md` or `CLAUDE.md`, every `AGENTS.md` or `CLAUDE.md` in a directory between the repo root and `~`, repo-root `README.md`, each `~/.claude/rules/*.md` without `paths:`, and each one whose `paths:` glob matches a changed file. If the corpus cannot sit beside the diff in one agent, say so in the report rather than letting an agent sample silently.

## 3. Preflight and launch

| angle | fires when |
|---|---|
| conformance | always |
| discovery | diff not small |
| architecture | diff not small |
| security | always |
| correctness | always |
| acceptance | ticket or design found |
| reuse | always |
| simplification | always |
| efficiency | always |
| altitude | always |
| docs | `.ex` in diff |

The `review-fanout` workflow (`~/.claude/workflows/review-fanout.js`) runs steps 3 to 5 for every angle but docs, which runs here through `/doc`.

**Preflight.** Experiments need a live app, and Tidewave binds to the workspace the session started in (its port expands from that worktree's env), so it only speaks for the session's own tree. A workflow takes no input once it runs, so check, in order, before the launch:

1. The review tree is the session's tree: `git rev-parse --show-toplevel` from the session cwd equals the review tree path. A sibling worktree fails this.
2. Elixir in the diff → Tidewave is loaded (`ToolSearch "select:mcp__tidewave__project_eval"` returns it) and live (`project_eval` of `System.version()` answers).
3. Rails in the diff → `bundle exec rspec --version` answers from the review tree.
4. Elixir or Rails in the diff → the test database is current: one test file covering a changed module (`mix test <path>`, `bundle exec rspec <path>`) runs to its assertions instead of failing on a pending migration or a missing table. If it fails that way, prepare the test database the way the project does (its justfile recipe first, else `MIX_ENV=test mix ecto.migrate` or `bin/rails db:test:prepare`) and rerun the check. The verifier may not migrate, so a stale test database left here turns every runtime experiment into `untestable`.

A check fails → read `failures.md` § Preflight in this skill's folder before restarting anything or asking. A non-Elixir, non-Rails diff skips the preflight.

**Launch.** Load the tool with `ToolSearch` `select:Workflow` first (the `defer-workflow` mod defers it), then call `Workflow({name: "review-fanout", args})`, with `args` as JSON values, not a string:

- `tree`, `patch`: the review tree and the patch path
- `refs`: `<branch> <base sha>..<head sha>`, the commits the patch was cut from; `<branch> <fork-point sha>..working tree` when the scope includes uncommitted changes
- `ticket`: the ticket file path or null; `pr`: the PR number or null
- `callers`: the callers file path or null
- `item`, `design`: the work item and design paths or null; `step`: the branch's Steps line or null, so agents judge the diff against this branch's part of the item
- `size`: `"small"` or `"not small"`; `languages`: the changed files' extensions
- `docs`: the doc list as `[{path, words}]`
- `rules`: the paths, as plain strings, of the doc list's rules files whose `paths:` glob matches a changed file, or `[]`
- `settled`: the settled decisions, or `[]`
- `angles`: every firing angle except docs
- `exercise`: `false` only when the user chose evidence only, with `skip_reason`

Only the merge sees `settled`, never the angles: a finding it matches to a decision comes back with `settled` and verdict `desk`, and step 6 drops it when the decision decides the finding's own claim, where it is counted. When docs fires, invoke `Skill(doc, "branch")` right after the launch, or `Skill(doc, "check branch")` on someone else's PR; the doc fork runs in the foreground while the workflow runs in the background. Wait for the workflow's completion before step 4.

## 4. Gather

The completion notification cuts the workflow's `<result>` short. Read the `<output-file>` it names in one `Read` with `limit: 2000` and `allow_large: true` (a bounded read passes the 16KB read gate); its `.result` holds:

- `findings`: merged across angles (same file, line and claim), each with the `angles` that raised it, a `note` where angles converged from different directions (signal: say so in the finding), and its verdict
- `dropped`: cleanups whose fix conflicted with a correctness or security finding on the same line or mechanism; the defect wins
- `tester`: the setup line and one line per behaviour, `works` (via `ui` or `eval`), `broken`, or `untestable`; or `blocked` and no lines when it could not reach the app; or null when the launch skipped it or it returned nothing, and the Coverage line says which
- `coverage`: the conformance and discovery doc coverage, `failed_angles`, and the exercise and verdict tallies

A `blocked` tester → `failures.md` § Tester blocked. Each tester `broken` line becomes a finding, severity by its harm, angle `exercise`, verdict `confirmed`. Map the doc report: each per-file draft becomes one finding at nit severity (`[docs] path`, one line on what changed, draft attached); each unverifiable claim becomes one finding at info; from a `check` run, each wrong claim becomes one finding at nit severity (`[docs] path:line`, the corrected wording as its Fix). An angle in `failed_angles` returned nothing: name it in the Coverage line.

## 5. Verify by experiment

The workflow already ran it (verifier, then a mutation pass over what stayed unsettled). Each finding carries `verdict`, `cause`, `command`, `output`, and `settled_by` (`verifier`, `mutation`). An experiment the orchestrator runs inline counts as none.

## 6. Skeptic pass

Orchestrator, no extra agents. For each finding, four checks:

- **Mechanical**: the cited file and line exist; the line sits on the right side of the diff (RIGHT for added or modified, LEFT for deleted); the quoted evidence matches the code or rule text.
- **Reasoning**: the chain from evidence to harm holds with no gap and no "could be exploited if" without a shown path.
- **Fix coherence**: the fix addresses the claim and leaves every other caller of the changed code behaving as before (name the caller check that shows it).
- **Reach and cost**: a caller in this repo, or an external API's response, produces the triggering input (name the caller check that shows it), and the fix costs less than the harm.

A drop reason opens with the finding's own case and harm in the claim's words, then why that case fails. One that fits only a narrower case, a different fix, or a different question is no reason: bucket the finding without it.

Everything the branch changes is in scope; "pre-existing" applies only to lines outside the diff. A 500 instead of a 4xx on malformed input to an authenticated internal route, a sub-second race, and a guard for an unreachable state fail reach; data-integrity and injection findings keep it, and so does a race on a single-use token or credential (one-time code, reset or exchange token), since a single-packet request burst lands inside a 1 ms window. A finding carrying `settled` is Unlikely, citing its quote, when the quote decides the finding's own claim; otherwise bucket it by the four checks, verdict `untestable (settled on a different claim)`. A finding the PR thread already explains or marks WIP is Unlikely, citing the thread; so is one re-raising a decision the user already made (in memory, the work item's Decisions or Ruled out, or this session), citing where it was made; one an open thread raises cites that thread in its Evidence. A finding that quotes a repo guideline rule outranks a decision: bucket it by the four checks and quote the decision beside the rule, so the user picks.

A criteria finding is one whose claim is that the diff disagrees with a ticket criterion or a ticket reviewer's concern, a design invariant, or the work item's line for this branch, whichever angle raised it. One that the work item's branch split, the PR thread or a user decision settles is Unlikely. One passing all four checks with a code Fix stays in its severity section. Every other goes to Criteria with a resolution: `code` (the Fix), `ticket` (the criterion is out of date and needs rewording), `ask` (only the ticket's owner can say), or `branch` (another branch carries it).

A convention finding cites the pattern in 3–5 sibling files. Where the tree and a guideline's example disagree, the tree wins; a rule the guideline states outright is enforced as written, and sibling code that breaks it is a second finding, never precedent.

A cleanup (reuse, simplification, altitude) has no triggering input, so its fourth check is **behaviour kept** instead: the Fix's after form returns the same result as the before form for every input the code receives. A cleanup that removes a guard gets reach inverted: the cited guarantee holds, and no caller or boundary produces the guarded state. A cleanup passing all four is Polish; failing behaviour kept or the inverted reach is Failed.

Bucket:

| bucket | criteria | treatment |
|---|---|---|
| Strong | all four pass | present, numbered |
| Polish | passes all but the harm is small and the fix is a few lines that leave the code plainly better | present, numbered, own section |
| Criteria | a criteria finding nothing settles and no code Fix carries through all four checks | present, numbered, own section, with its resolution |
| Weak | mechanical passes, reasoning has a gap, the verifier did not confirm it | present with the gap named |
| Unlikely | reach fails: no caller reaches the input, the fix costs more than the harm, or the PR thread or a user decision already settles it | drop; one line each in a count so the user can disagree |
| Failed | mechanical fails, or the verifier refuted it | drop, count silently |

The verifier's verdict settles the reasoning check: `refuted` is Failed when its `command` ran the case the claim names, otherwise the verdict is `untestable (probe ran <case>)`; `confirmed` passes it, and the finding is Strong or Polish by size unless reach fails; a confirmed finding is never Weak. A blocker, or a finding two angles raise at major or above, is never Weak either: with a reasoning gap it stays in its severity section with the gap named. A finding whose claim is a quoted guideline rule the diff breaks is settled by the quote: a `refuted` verdict on it counts as `desk`, unless a linter, Credo check or test enforces that rule. A probe can build an input no caller produces, so a finding can be confirmed and Unlikely at once. Pragmatism cuts both ways: a small real improvement is worth listing, a hypothetical that needs an input nothing produces is not, however elegant the argument.

## 7. Report

Open with one Coverage line: docs read, docs skipped with reason, then `changes exercised: N/B` over the tester's behaviours plus the `not exercised: <names>` its setup line carries, then the verifier tally over every deduped finding: `tested: N/M`, followed by the M−N not tested, counted by reason as `S static (grep/read only)`, `K desk (no command settles it)`, `J untestable (<cause>)`, `D desk (settled)`, or `M desk (verifier skipped: <reason>)`. The counts sum to M. Under it, the tester's lines as a short list: behaviour, then `works via UI`, `works via eval`, `broken → #N`, or `untestable (<cause>)`. Then numbered findings: **Blockers**, **Major**, **Criteria**, **Nit**, **Polish**, **Info**, then **Weak**, then `_(Unlikely: N, one line each)_` and `_(Failed: N)_`, both printed even at zero. Within a section, order by file path. Omit empty severity sections. Each Blocker, Major, Nit and Polish finding:

- **N. [angle] path:line**: Claim; Evidence; Reasoning (Cost for a cleanup); Fix; verifier verdict and command, or `desk (<why not>)` when no experiment ran.

Criteria, Info and Weak take one line each, their full fields kept for step 8: `N. [angle] path:line: claim`, then for Criteria `criterion vs what the diff does → resolution`, and for Weak the gap.

**Record the run** before printing the report: pipe one tab-separated row per deduped finding, Unlikely and Failed included, to `claude-review-ledger add --tree <review tree> --patch <scratchpad>/review-diff.patch`, plus `--pr <n>` when the scope is a PR. A row is: the report number (`-` for Unlikely and Failed), section (`blocker` `major` `criteria` `nit` `polish` `info` `weak` `unlikely` `failed`), angle, `path:line`, verdict (`confirmed` `refuted` `static` `desk`, `desk (settled)` for a finding step 6 dropped by its `settled` decision, or `untestable (<cause>)` with the verifier's cause), the workflow `id`s the row covers (comma-separated when step 6 folded several into one; `-` for a docs or exercise finding), the claim in a few words, and for Unlikely and Failed the reason it was dropped (`-` otherwise). Every workflow finding gets a row; a refused row's error says what it needs. A clean run records too, with nothing on stdin: a reviewer's later comment on it is a miss. Keep the run id it prints for step 8.

Every specialist clean → "No findings". Once the report is printed, delete the patch and every `review-*.md` in the scratchpad, whichever way the run ends: one `rm -f <scratchpad>/<name>` per path, absolute (a `cd` plus a relative path prompts).

## 8. Apply

Your own diff or PR: once the report is printed, apply every Blocker, Major, Nit and Polish finding and carry out each Criteria line's resolution. Weak and Info findings stay in the report. Someone else's PR (step 2's Author) with findings: continue into /post-review for that PR, where Criteria lines go as questions. A request to apply findings to that PR is refused, and its findings get no tickets or follow-up work. On your own branch with a work item, real findings outside the reviewed diff go to `<ITEM>/follow-ups.md` beside the item, one line each with evidence. Apply each finding in the main session from its Fix field, doc drafts included, run the narrowest matching test after each, show one diff at the end, and record the fixes that landed with `claude-review-ledger applied <run id> <n,n,...>`. A Criteria line carries out its resolution instead: `code` applies its Fix; `ticket` and `ask` print the rewording or the question as a draft for the user to send; `branch` corrects the work item's line or appends to `follow-ups.md`. Each one carried out is recorded as applied. Skip a fix that would change intended behaviour or reach well outside the reviewed diff, and say which and why instead of arguing with the finding.

**Apply check.** Applied fixes are new code no run has seen. Before the first fix, keep the output of `git stash create`, or `git rev-parse HEAD` when it prints nothing, as `<pre-apply>`. After recording the applied numbers, skip the check with one line saying so when every applied fix only renames, rewords, or edits a comment or a test name. Otherwise:

1. `git add -N` each file the fixes created, then write `git diff <pre-apply>` to `<scratchpad>/review-diff.patch`.
2. Write `<scratchpad>/review-applied.md` as the acceptance criteria: one line per applied finding (number, claim, Fix), then a last criterion, "the diff changes nothing beyond what these Fixes need".
3. Launch `review-fanout` as in step 3 with `angles: ["correctness", "conformance", "security", "acceptance"]`, `ticket` the applied file, `item`, `design` and `step` null, `settled: []`, `refs: "<branch> apply of <run id>"`, size from this diff, and `tester: false` unless the diff touches a template, component or LiveView.
4. Steps 4 to 7 run on its result as on any run, recorded with the same `--tree` and `--pr`. Its findings are applied the same way, once; fixes applied from it get no further check.
