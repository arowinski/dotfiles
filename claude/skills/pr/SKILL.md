---
name: pr
description: Create or edit a pull request: "open/draft a PR", "update/improve the PR description".
allowed-tools: Bash(git fetch:*), Bash(git diff:*), Bash(git log:*), Bash(git branch:*), Bash(git remote:*), Bash(git push:*), Bash(git symbolic-ref:*), Bash(git rev-parse:*), Bash(gh pr create:*), Bash(gh pr edit:*), Bash(gh pr view:*), Bash(gh repo view:*), Read, Agent, SendMessage, mcp__atlassian__getJiraIssue, mcp__atlassian__getAccessibleAtlassianResources
---

# PR

## Workflow

### Step 0: Create or edit?

`gh pr view --json number,state,title,body,url` on the current branch.

- Errors, or `state` is `MERGED`/`CLOSED` → **create mode**. Steps 1-6. `gh pr view` returns the branch's
  most recent PR whatever its state, so check `state`, not just whether the call succeeded.
- `state` is `OPEN` → **edit mode**. Capture the number and the current title and body, then steps 1-6. Read
  the existing body before regenerating: it may hold template sections or reviewer-facing notes a human
  wrote, and those survive unless the user says otherwise.

An explicit PR number or URL in the request overrides this: run the same `gh pr view` on it and edit that one.

Then spawn the standby writer: a `writer` agent named `writer`, in the background, prompted to read `body.md` in this skill's folder (absolute path) and wait for the brief. It reads while you gather facts; Step 4 sends the brief by `SendMessage`.

### Step 1: Analyze changes

1. Resolve `<base>`, the branch this PR targets. Repo default: `git symbolic-ref --short refs/remotes/origin/HEAD` (strip the `origin/` prefix); if that ref is unset, `gh repo view --json defaultBranchRef -q .defaultBranchRef.name`. If the PR stacks on another branch, ask the user for the target. Reuse this `<base>` in the diff/log below and in Step 6.
2. `git diff origin/<base>...HEAD`: all changes
3. `git log origin/<base>..HEAD`: commit history
4. **Identify the single most important change**: the PR's primary purpose

### Step 2: Find the ticket

Extract the ticket from the branch name; found, fetch Jira for motivation/rationale.

### Step 3: Check for PR template

1. Check `.github/pull_request_template.md` (or `PULL_REQUEST_TEMPLATE.md`) from repo root; use `git rev-parse --show-toplevel`, don't rely on cwd.
2. Found? Its path goes in the writer's brief (Step 4); `body.md` says how its sections are filled.

### Step 4: Generate title and body

1. Title:
   - **Mention single most important thing in PR**
   - The shortest phrase that names it: verb, object, at most one qualifier. A list or an "and" collapses to what the parts share ("Remove CSV export endpoints and UI code nothing uses" → "Remove dead CSV export code"); the source, the how and the reason go in the body ("Copy invoice files from the legacy proxy into order attachments" → "Move invoice files into order attachments")
   - Plain imperative ("Add feature", "Fix bug"), bare: no `feat(x):`, ticket id or stack marker (`[ENG-1150 1/3]`), whatever recent PRs carry
   - No code identifiers: file paths, atoms, module/function names, snake_case, backtick tokens. Paraphrase to prose (`:retry_outbox` → "the outbox retry flag"); code tokens belong in the body where context exists

2. Body: the standby writer drafts it from a brief sent by `SendMessage`. Context unclear? Ask the user first. The brief carries the facts, never prose to polish, and only the ones the body may use: what was wrong or missing and who it hit, what is different now in outline, a choice a reviewer would report as a bug if there is one, a break someone outside the PR has to act on, the ticket link, the head SHA for any code link, the template's path (Step 3) with no word on its sections unless the user gave one (`body.md` decides which are filled and which are deleted), and in edit mode the current body with the human-written parts to keep. Tell it to follow `body.md`, which it read on standby. The writer sees nothing else of this session, so a fact missing from the brief is missing from the body; it marks a gap `[?: ...]` instead of guessing, and a gap goes back to the user or the diff before Step 5. Then read the draft sentence by sentence against `body.md`: each one is the problem, the outline of the solution, or the one extra it allows. Delete any other yourself before Step 5.

### Step 5: Interactive confirmation (REQUIRED, DO NOT SKIP)

**STOP. Do NOT create or edit the PR yet.** This gate applies to `gh pr edit` exactly as to
`gh pr create`: an updated body is a new draft and needs its own confirmation.

1. Display generated title and body. When editing an existing PR, show the full proposed body (not a
   description of the changes). A deploy order, a data migration someone runs by hand, or a step that
   can't be undone goes in one line under the draft, for the user: the body leaves it out.
2. Ask in text, one line: "Draft ready. Reply `create` to open it." (create mode) / "Reply `update` to
   apply it." (edit mode). Not a yes/no question: a plain "yes" has no defined meaning here.
   An explicit imperative ("create", "update", "go", "push it", "do it") = confirmed.
   Assent ("ok", "sure", "yes", "looks fine") is not a go; ask once more.
   Any other reply = edit request: a title edit, or a deletion the user names exactly ("skip last para"), you make; any other body edit goes to the standby writer by `SendMessage` with only the request. Re-show, return to 2.

### Step 6: Create or update the PR (WAIT for Step 5 explicit confirmation; DO NOT accept empty responses)

**Only after an explicit imperative in Step 5.**

Creating:
1. Push branch with `-u` if not tracking remote.
2. `gh pr create`:
   - `--title` (generated)
   - `--body-file <file>` (the confirmed body, written to a scratch file)
   - `--base <base>` only if `<base>` differs from the repo default (a stacked PR); omit otherwise so gh defaults correctly
   - `--assignee @me`
   - `--draft`
3. `--base` was passed: link the new PR through the stack skill in this turn.

Editing: `gh pr edit <number>` with the confirmed values only, using the number captured in Step 0. Pass
only the fields that changed; a body goes through a scratch file and `--body-file <file>`, never sed or an
inline `--body`.
