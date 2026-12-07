---
name: triage-review
description: PR review comments: on your PR, weigh which to fix ("see comments on PR"); as reviewer, check the author's update ("addressed?", "approvable?").
allowed-tools: Bash(gh-comments:*), Bash(gh pr view:*), Bash(gh pr diff:*), Bash(git diff:*), Bash(git log:*), Bash(git status:*), Read, Edit, Write, Agent, SendMessage
---

# Triage Review

## Workflow

### 0. Pick the side

- **Author side**: the comments are on my PR and the ask is to act on them. Step 1, then read `author.md` in this skill's folder (steps 2–8).
- **Reviewer side**: I left the comments and the ask is whether the author addressed them ("are my comments addressed?", "anything left?", "approvable?"). Step 1, then read `reviewer.md` in this skill's folder; it buckets by its own states.

When the PR author is the user, it's author side. Otherwise, filter to the comments the user wrote and go reviewer side. Someone else's PR with no comments from the user fits neither side: ask what they want (summary, review, reply draft), and never start /review unasked. A later turn on the other side, or one whose side file has left context after compaction, reads that side's file first.

### 1. Fetch comments

`gh-comments <pr-number>` returns three sections: `==CONVERSATION==` (top-level PR thread), `==REVIEWS==` (inline review comments), `==STANDALONE==` (inline, no review). It needs the PR number: with none named, take the current branch's open PR from `gh pr view --json number`.

**Reviewer side uses `gh-comments --all <pr-number>`.** The default hides resolved threads, which are usually the handled ones, so the plain call biases the answer toward "not addressed".

Then check whether HEAD is the PR's head branch (`gh pr view <pr> --json baseRefName,headRefName,headRefOid`, compare against the branch `git status` reports):

- **Author side**: must match, since steps 3 and 6 read and edit the working tree. If it doesn't and `git status --porcelain` is empty, `git switch <headRefName>` (after `git fetch`, so a missing local branch is created from `origin/<headRefName>`), confirm `git rev-parse HEAD` equals the PR's `headRefOid`, and announce the switch in one line. A dirty tree, a branch checked out in another worktree, or a HEAD that doesn't equal `headRefOid`: stop and say which.
- **Reviewer side**: a checkout is nice, not required. Off the branch, work from `gh pr diff` and `gh pr view` and say so in the evidence column; don't read working-tree files and present them as the PR's state.

## Reply drafts

Push-back and clarify reasoning in the table stays terse notes. Every reply draft the user asks for comes from one `writer` agent named `writer`, spawned for the first draft and kept as the standby writer, whose brief carries per reply the thread (comment text, author, `path:line`, earlier replies), the verdict with its evidence, what the reply must say (a Clarify reply is a question back to the reviewer), and the PR URL and head SHA for links; a redraft goes to the standby writer by `SendMessage` with only the request, and a deletion the user names exactly you make yourself. The writer sees nothing else of this session. Count each draft reply's words (`wc -w`) before showing it, first draft or redraft: a reply over 40 goes once back to the standby writer with its count, to cut it to what the reply must say, keeping the evidence the verdict rests on. This skill never posts replies or comments; it only drafts the text for the user. Reply text the user supplies is used verbatim. Replies live inside inline threads; a point with no thread gets its answer in chat, never as a top-level PR comment.
