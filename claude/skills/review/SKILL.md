---
name: review
description: Multi-agent review of a diff or PR, when the request is to review code (uncommitted changes, a branch, a PR number or link). Review comments: triage-review; posting a review: post-review; a quick question about a change: check it directly. Docs-only: clear-writing.
argument-hint: [PR number or link, path, ref range, or empty for uncommitted]
allowed-tools: Bash(git:*), Bash(gh:*), Bash(find:*), Bash(wc:*), Bash(mix:*), Bash(work-item:*), Write, Bash(bundle exec rspec:*), Bash(claude-review-ledger:*), Bash(review-callers:*), Agent, Workflow, Read, Edit, Skill, ToolSearch, mcp__atlassian__getJiraIssue, mcp__tidewave__project_eval
---

# Review

One run, one report; the orchestrator judges, and nothing is applied until the menu at the end.

## 1. Scope

Resolve `$ARGUMENTS` to a diff:

- PR number or link: `gh pr view` + `gh pr diff`, after branch alignment below
- path: `git diff` restricted to that path, plus the files there for context
- ref range (`main...feature`): `git diff <range>`
- empty: uncommitted changes (staged + unstaged); clean tree → commits ahead of upstream (`git diff @{upstream}...HEAD`); no upstream → `git diff HEAD~1`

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
- **Work item**: `work-item <branch>` for the reviewed branch (the PR's head branch for a PR); only exit 0 is an item, anything else leaves `item`, `design` and `step` null. From the item: its path, the branch's Steps line, and the design the line links (`<ITEM>/<branch>.md`). Read the item's `## Decisions` and `## Ruled out` for step 6.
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

  `wc -w` the list. Identical counts beside each other (`AGENTS.md` next to `CLAUDE.md`) are one file under two names: keep one. Always include `~/.claude/CLAUDE.md`, repo-root `CLAUDE.md`, every `CLAUDE.md` in a directory between the repo root and `~`, repo-root `README.md`, each `~/.claude/rules/*.md` without `paths:`, and each one whose `paths:` glob matches a changed file. If the corpus cannot sit beside the diff in one agent, say so in the report rather than letting an agent sample silently.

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
- `refs`: `<branch> <base sha>..<head sha>`, the commits the patch was cut from; `<branch> HEAD..working tree` for uncommitted changes
- `ticket`: the ticket file path or null; `pr`: the PR number or null
- `callers`: the callers file path or null
- `item`, `design`: the work item and design paths or null; `step`: the branch's Steps line or null, so agents judge the diff against this branch's part of the item
- `size`: `"small"` or `"not small"`; `languages`: the changed files' extensions
- `docs`: the doc list as `[{path, words}]`
- `rules`: the paths, as plain strings, of the doc list's rules files whose `paths:` glob matches a changed file, or `[]`
- `settled`: the settled decisions, or `[]`
- `angles`: every firing angle except docs
- `exercise`: `false` only when the user chose evidence only, with `skip_reason`

Only the merge sees `settled`, never the angles: a finding it matches to a decision comes back with `settled` and verdict `desk`, and step 6 drops it, where it is counted. When docs fires, invoke `Skill(doc, "branch")` right after the launch, or `Skill(doc, "check branch")` on someone else's PR; the doc fork runs in the foreground while the workflow runs in the background. Wait for the workflow's completion before step 4.

## 4. Gather

The completion notification cuts the workflow's `<result>` short. Read the `<output-file>` it names in one `Read` with `limit: 2000` and `allow_large: true` (a bounded read passes the 16KB read gate); its `.result` holds:

- `findings`: merged across angles (same file, line and claim), each with the `angles` that raised it, a `note` where angles converged from different directions (signal: say so in the finding), and its verdict
- `dropped`: cleanups whose fix conflicted with a correctness or security finding on the same line or mechanism; the defect wins
- `tester`: the setup line and one line per behaviour, `works` (via `ui` or `eval`), `broken`, or `untestable`; or `blocked` and no lines when it could not reach the app
- `coverage`: the conformance and discovery doc coverage, `failed_angles`, and the exercise and verdict tallies

A `blocked` tester → `failures.md` § Tester blocked. Each tester `broken` line becomes a finding, severity by its harm, angle `exercise`, verdict `confirmed`. Map the doc report: each per-file draft becomes one finding at nit severity (`[docs] path`, one line on what changed, draft attached); each unverifiable claim becomes one finding at info; from a `check` run, each wrong claim becomes one finding at nit severity (`[docs] path:line`, the corrected wording as its Fix). An angle in `failed_angles` returned nothing: name it in the Coverage line.

## 5. Verify by experiment

The workflow already ran it (verifier, tester recheck, mutation pass). Each finding carries `verdict`, `cause`, `command`, `output`, and `settled_by` (`verifier`, `tester`, `mutation`); a tester verdict cites what the tester saw. An experiment the orchestrator runs inline counts as none.

## 6. Skeptic pass

Orchestrator, no extra agents. For each finding, four checks:

- **Mechanical**: the cited file and line exist; the line sits on the right side of the diff (RIGHT for added or modified, LEFT for deleted); the quoted evidence matches the code or rule text.
- **Reasoning**: the chain from evidence to harm holds with no gap and no "could be exploited if" without a shown path.
- **Fix coherence**: the fix addresses the claim and leaves every other caller of the changed code behaving as before (name the caller check that shows it).
- **Reach and cost**: a caller in this repo produces the triggering input (name the caller check that shows it), and the fix costs less than the harm.

Everything the branch changes is in scope; "pre-existing" applies only to lines outside the diff. A 500 instead of a 4xx on malformed input to an authenticated internal route, a sub-second race, and a guard for an unreachable state fail reach; data-integrity and injection findings keep it. A finding carrying `settled` is Unlikely, citing its quote. A finding the PR thread already explains or marks WIP is Unlikely, citing the thread; so is one re-raising a decision the user already made (in memory, the work item's Decisions or Ruled out, or this session), citing where it was made; one an open thread raises cites that thread in its Evidence.

A convention finding cites the pattern in 3–5 sibling files. Where the tree and a guideline's example disagree, the tree wins; a guideline rule the tree already follows is enforced as written.

A cleanup (reuse, simplification, altitude) has no triggering input, so its fourth check is **behaviour kept** instead: the Fix's after form returns the same result as the before form for every input the code receives. A cleanup that removes a guard gets reach inverted: the cited guarantee holds, and no caller or boundary produces the guarded state. A cleanup passing all four is Polish; failing behaviour kept or the inverted reach is Failed.

Bucket:

| bucket | criteria | treatment |
|---|---|---|
| Strong | all four pass | present, numbered |
| Polish | passes all but the harm is small and the fix is a few lines that leave the code plainly better | present, numbered, own section |
| Weak | mechanical passes, reasoning has a gap | present with the gap named |
| Unlikely | reach fails: no caller reaches the input, the fix costs more than the harm, or the PR thread or a user decision already settles it | drop; one line each in a count so the user can disagree |
| Failed | mechanical fails, or the verifier refuted it | drop, count silently |

The verifier's verdict settles the reasoning check: `refuted` is Failed; `confirmed` passes it, and the finding is Strong or Polish by size unless reach fails. A probe can build an input no caller produces, so a finding can be confirmed and Unlikely at once. Pragmatism cuts both ways: a small real improvement is worth listing, a hypothetical that needs an input nothing produces is not, however elegant the argument.

## 7. Report

Open with one Coverage line: docs read, docs skipped with reason, then `changes exercised: N/B` over the tester's behaviours plus the `not exercised: <names>` its setup line carries, then the verifier tally over every deduped finding: `tested: N/M`, followed by the M−N not tested, counted by reason as `S static (grep/read only)`, `K desk (no command settles it)`, `J untestable (<cause>)`, `D desk (settled)`, or `M desk (verifier skipped: <reason>)`. The counts sum to M. Under it, the tester's lines as a short list: behaviour, then `works via UI`, `works via eval`, `broken → #N`, or `untestable (<cause>)`. Then numbered findings: **Blockers**, **Major**, **Nit**, **Polish**, **Info**, then **Weak** with each gap named, then `_(Unlikely: N, one line each)_` and `_(Failed: N)_`, both printed even at zero. Within a section, order by file path. Omit empty severity sections. Each finding:

- **N. [angle] path:line**: Claim; Evidence; Reasoning (Cost for a cleanup); Fix; verifier verdict and command, or `desk (<why not>)` when no experiment ran.

**Record the run** before printing the report: pipe one tab-separated row per deduped finding, Unlikely and Failed included, to `claude-review-ledger add --tree <review tree> --patch <scratchpad>/review-diff.patch`, plus `--pr <n>` when the scope is a PR. A row is: the report number (`-` for Unlikely and Failed), section (`blocker` `major` `nit` `polish` `info` `weak` `unlikely` `failed`), angle, `path:line`, verdict (`confirmed` `refuted` `static` `desk`, `desk (settled)` for a finding step 6 dropped by its `settled` decision, or `untestable (<cause>)` with the verifier's cause), the workflow `id`s the row covers (comma-separated when step 6 folded several into one; `-` for a docs or exercise finding), the claim in a few words, and for Unlikely and Failed the reason it was dropped (`-` otherwise). Every workflow finding gets a row; a refused row's error says what it needs. A clean run records too, with nothing on stdin: a reviewer's later comment on it is a miss. Keep the run id it prints for step 8.

Every specialist clean → "No findings", no menu. Once the report is printed, delete the patch and every `review-*.md` in the scratchpad, whichever way the run ends: one `rm -f <scratchpad>/<name>` per path, absolute (a `cd` plus a relative path prompts).

## 8. Apply menu

End with one line; the user types the key as the next message:

> Next: `[t]` apply every Strong and Polish finding · `[n]` apply by number · `[s]` /post-review

Your own diff or PR: `[t]` and `[n]`, no `[s]`. Someone else's PR (step 2's Author): `[s]` alone; "apply" is refused there, and its findings get no tickets or follow-up work. On your own branch with a work item, real findings outside the reviewed diff go to `<ITEM>/follow-ups.md` beside the item, one line each with evidence. On `t` or `n`: apply each chosen finding in the main session from its Fix field, doc drafts included, run the narrowest matching test after each, show one diff at the end, and record the fixes that landed with `claude-review-ledger applied <run id> <n,n,...>`. Skip a fix that would change intended behaviour or reach well outside the reviewed diff, and say which and why instead of arguing with the finding. A typed action word ("apply", "post") picks the matching key where the menu offers it.
