---
name: stack
description: GitHub stacked PRs through `gh stack`: "stack" or "unstack" PRs, or a PR opened on top of another PR's branch.
allowed-tools: Bash(gh stack link:*), Bash(gh pr view:*)
---

A **stack** is a chain of PRs, each based on the branch below it, registered as one stack on GitHub by the `gh stack` extension. PR bases that chain correctly are a stack only once they are linked. This skill runs `link` and `unstack`, with `gh stack <command> --help` as their reference; commits into a level and rebasing the levels above it belong to the commit skill.

## Link

Every PR opened on top of another PR's branch gets linked, in the same turn it is opened:

1. `gh stack link <args>` with PR numbers, bottom to top. A branch name as an argument gets pushed and, lacking a PR, gets one opened, so pass numbers.
   - Stack number known (the one GitHub's stack UI shows): `gh stack link <stack number> <new PR numbers>`.
   - Otherwise: every PR below the new ones, merged ones included, then the new ones. A PR left out makes link refuse ("this would remove #…"), and so does a new PR placed below the top ("new PRs must be added to the top of the existing stack").
2. `gh pr view <n> --json baseRefName` for each open PR in the stack: its base is the branch of the level below, or the default branch for the bottom level. Link also tries to rechain merged PRs' bases and GitHub answers 422 for those; that error is expected.

Linked when link exits clean apart from that 422 and every open PR's base checks out; a base that differs is reported with its PR number.

## Unstack

On a request to unstack: `gh stack unstack <stack number>`, which removes the stack on GitHub. Unstacked when it exits clean; PRs queued for merge or with auto-merge on stay stacked and are reported.
