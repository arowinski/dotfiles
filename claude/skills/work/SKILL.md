---
name: work
description: Work items, the state a fresh session needs: save or update a handover, resume one, or list and close them.
allowed-tools: Bash(git rev-parse:*), Bash(git status:*), Bash(git log:*), Bash(mkdir:*), Bash(gh pr view:*), Bash(work-item:*), Read, Write, Edit, mcp__atlassian__getJiraIssue
argument-hint: [save | read | list | <what the next session is for>]
---

# Work

The state lives in the branch's work item. Read [`work-item.md`](work-item.md) first: it holds the file's path, how to find or create it, its format, and the rules for writing to it.

**You do NOT:** commit or push in any mode, or start implementing after a read.

## Which mode

- **Save**: the ask is to record state ("write a handover", "hand this off"), or context is about to run out mid-task.
- **Read**: the ask is to pick work up ("read the handoff", "where did we leave off").
- **List**: the ask is a survey across items, closing finished ones, or triaging their follow-ups ("what's parked", "list the handovers", "what follow-ups are open", "triage the follow-ups").

When the ask names no mode: read if there is no argument and the branch's item has a Next line for it, otherwise save, with any argument text as what the next session is for.

Then read the mode's steps from this skill's folder: [`save.md`](save.md), [`read.md`](read.md) or [`list.md`](list.md). A later turn in another mode (a read, then "update the handover"), or one whose mode file has left context after compaction, reads that mode's file first.
