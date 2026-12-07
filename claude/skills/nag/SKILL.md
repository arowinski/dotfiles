---
name: nag
description: Interview the user about a plan, decision, or idea until nothing that changes the build is left undecided, then write the decisions to the work item. Use on "nag me", "grill me", "interview me about X", "poke holes in this", "stress-test my thinking", "what am I missing", "question me before we build", including a plan laid out right in the message; a leading `one` asks one question at a time. Not for a question that has an answer (answer it), not for researching how to build (design), and not on a plan the user already called final.
allowed-tools: Bash(git rev-parse:*), Bash(git branch:*), Bash(mkdir:*), Bash(work-item:*), Read, Write, Edit, Agent, mcp__atlassian__getJiraIssue
argument-hint: [one] <plan, decision, or idea to be questioned about>
---

# Nag

Interview the user until you share one understanding of what gets built. Map the decisions as a **design tree**: each settled decision exposes the ones that hang off it.

**You do NOT:** answer your own questions, act on the plan, create branches, commit, or hand off to design or implementation. The session ends with the decisions written to the work item and shown to the user to confirm.

## Rounds and the frontier

Work in **rounds**. The **frontier** is every decision whose prerequisites are settled: the questions you can ask now without guessing at answers you haven't heard. Ask the whole frontier in one round, numbered, each with your recommended answer, then wait. A question whose answer depends on another question still open in this round belongs to the next round.

Each answer reshapes the tree: settled decisions push the frontier outward and unblock what depended on them. Recompute and ask the next round.

Before round 1, run `work-item`; on exit 0, read the item's `## Decisions` and `## Ruled out`: they are settled before the session starts, so never ask them again. Exit 1 means nothing is settled yet; the item gets created at the finish. On exit 2, ask which item. [`../work/work-item.md`](../work/work-item.md) has the item's path, how to find or create it, its format, and the rules for writing to it.

**One at a time.** When the argument starts with `one`, a round is a single question: the frontier decision the most others hang off, asked alone, in the same format as a round of one. The rest of the frontier waits for the answer. Assumptions accumulate and print once, at the finish, instead of after every question.

## What earns a question

Ask only where the answer changes what gets built: a different module, schema, interface, behaviour, or scope. Everything else you would otherwise ask, decide yourself and list under **Assumed** at the end of the round, one line each, so nothing is silently assumed and nothing trivial blocks the user. The user overrides an assumption by saying so.

## Facts are yours, decisions are theirs

Never ask for a fact you can look up: read the code, grep, check git. Spawn an Explore agent with `model: "haiku"` only when the lookup is a real exploration (many files, unknown location), and keep asking the rest of the frontier while it runs; only the questions downstream of it wait. Every decision that earns a question goes to the user, and you wait for the answer.

## Round format

Write every round out as prose (each question with its context and the reason it matters, choices inline, recommended one first):

```
**Q1 · <title>**
<question, with the choices if there are any>
Recommended: <answer, one line of why>

**Q2 · <title>**
...

**Assumed**
- <decision you made and why it doesn't need them>
```

## Finish

The session is done when the frontier is empty. Then:

1. Write the decisions to the work item (find, create or join it as `work-item.md` says). One line per settled decision under `## Decisions`, each stated as a fact ("Targeting lives in tags, not a join table") and attributed as `work-item.md` says, `assumed` for an assumption. Options the user rejected go to `## Ruled out` with the reason.
2. Show the lines you wrote and stop:

> Decisions saved at `<path>`. Confirm they match your understanding before /design or building.
