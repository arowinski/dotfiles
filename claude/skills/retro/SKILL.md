---
name: retro
description: Retro analyzing Claude Code usage across projects since the last retro
argument-hint: [today|yesterday|YYYY-MM-DD]
disable-model-invocation: true
---

Run a retrospective on Claude Code usage.

1. Read `~/.claude/retro-log.md` (a summary of older retros, then the last 5 in full) for recurring issues and retired proposals, and `~/.claude/retro-pending.md` for applied fixes awaiting a verdict
2. Run `claude-retro $ARGUMENTS`. With no argument it covers the days after the last `## YYYY-MM-DD` retro entry through today, at most 7 (an entry marked `(out of retro` doesn't count); the output's `days` lists them.
3. Analyze the JSON output. If the days were clean, say so and stop.

A retro covers a full week. Fewer than 7 `days` is a look: explain the notable sessions in chat and stop there, with no verdict, fix or log entry, so the next retro still gets its whole week.

## Analysis

Open with `weekly`: this week's `swearing_per_1k` and `shorter_per_1k` beside the weeks before. They are what every fix here is for. Between 11-02 and 12-20 they moved by up to 9 from one week to the next, so a smaller move is no result, and a week under 500 `prompts` shows nothing. Report no other stats: find the 2-3 most notable sessions and explain what happened in plain language.

**Permission friction** — `permissions.top_ask` are real prompts: dippy asks with a `Confirm:` message, the deliberate gates. Report one only when it fired on something harmless. `permissions.top_classifier` are commands dippy handed to the auto-mode classifier — no prompt, but a classifier call each; for read-only or safe ones with 3+ hits, suggest a `permissions.allow` rule. `permissions.classifier_denial_samples` are classifier blocks: a block on legitimate work means the classifier lacked context (suggest an allow rule or a CLAUDE.md line); a block on something risky is the gate working — don't suggest allowing it. On the first retro of a month, add `--unused-allow` to the run, list `permissions.unused_allow` (Bash allow rules no command matched in 30 days) one line each and suggest removing them; the user confirms each removal.

**Corrections** — sessions with `corrections` > 0 are the highest-signal finding. Read the actual correction prompts, then explain: what did the user ask? What did Claude do instead? What rule, config, or workflow change would prevent it?

**Quality nags** — sessions with `quality_nags` > 0: mid-task "make it concise / use natural language / use the X skill" prompts, kept in `prompts`. Read each with the session's `skills`. A nag while that skill was already invoked is a behavior gap in the skill (fix its workflow, or move drafting to a fresh-context agent); a nag with no skill in the list is a trigger gap.

**Skill runs** — `skill_runs` on a session is one entry per user-initiated skill (a typed `/skill` or a model-invoked one), ending at the next real prompt, with minutes, tool calls, agents by model, tokens, nested skills, and `next`: what the prompt after it was (accept, correction, overact, nag, query, none). `summary.skill_runs` aggregates per skill. A run whose `next` is correction, overact, or nag is the finding: read `next_prompt` with the skill's body and pick from the fix menu, behavior fix first. Two runs of one skill whose minutes or tokens differ by a multiple: read `agents` and `tool_calls` for where the time went. `installed_skills` minus every skill that ran is the unused list; report it, and retire a skill only when it has appeared there three retros running.

**Agent effort** — run `claude-review-ledger stats --by-effort --since <30 days ago>`. Compare one agent's levels once each has 10+ runs: a level that costs more turns or minutes per agent without more `found`, `applied`, or `tested` is the finding, and the fix is the `effort:` line in `claude/agents/<agent>.md`. Under 10 runs for a level, say so in one line and move on.

**Review misses** — run `claude-review-ledger misses --since <last retro's date>` (it takes minutes). Judge only `missed seen` and `dropped` comments: a reviewer flagged a line /review read. `before` comments predate every run on the branch and `unseen` ones sit on code no run's patch held, so neither counts. `?` comments sit on runs from before 28/11, which kept no patch: read them like `seen`, tallied apart. Read each counted comment and name the angle whose scope owns it, or `none`; a bot's comment (coderabbit, gat-minion) counts only when the code shows its issue is real. Count the `unseen` comments that hold up as one more number, `unseen N`: code a later push or an applied fix added after the last run. Log the tally as one `Review misses:` bullet (`correctness 2, none 1, unseen 3`). An angle with 3+ across the logged tallies is the finding, and the fix is that angle's scope in `review-fanout.js`; a `none` pile of 3+ on one theme is a missing angle. A `raised` comment matched to an `info` or `weak` finding is a promotion miss: count it in the same bullet. A `dropped` comment on the same issue as its finding gets one more label from the printed claim and reason: `answers` (the reason meets the finding's own case) or `narrower` (it answers a smaller case, another fix, or another question); `narrower` is a wrong drop, counted in the bullet.

**Token use**: run `claude-usage` (this week against the week before). Totals follow workload, so judge by the per-call and share figures. Each figure tracks one lever:
- `interactive.share_input_over_200k`, `avg_context_k`, `session_peak_k`: how far sessions run before a handover
- `interactive.rebuilds_after_gap`: long sessions resumed after the 1h prompt cache expired, each one rewriting the whole context
- `interactive.first_call_k_p50`, `subagents.first_call_k`: fixed overhead per session and per agent type (CLAUDE.md, skill and agent listings, `omitClaudeMd`, agent `tools:` lists)
- `claude-review-ledger runs --since <date>`: per /review run, the main session's calls, cache reads, input growth and minutes, plus tester and second-pass coverage and the run's agent tokens, split by mode (`agents` before the review-fanout workflow, `workflow` after)

**Tools scan** — `ls -t "$(git -C "$(readlink ~/.claude/skills)" rev-parse --path-format=absolute --git-common-dir)"/claude/reports/Claude\ tools\ scan\ *.md | head -1`: when the newest is 30+ days old, or none exists, the scan runs as the retro's last step, after the Log: read [tools-scan.md](tools-scan.md) and follow it.

**Pending fixes** — a line of `retro-pending.md` gets its verdict once it is 14 days old, on all the data since it was written: its figure met the number it expected, or it didn't. Missed is the finding, and the fix gets reverted unless the retro names a reason to keep it. A younger line waits, whatever this week shows.
- The main model changed since the line was written (`summary.models`): its baseline is void. Judge the expected number on the new model's days alone, once there are 14 of them.
- No data after 28 days: close it unjudged, and say whether the change stays.

**Queries** — `query_samples` are "why did you X" prompts. Design questions as often as overreach, so read each one and classify it by hand; never report `query_signals` as a count.

**Churning** — flag sessions where `model_calls_per_prompt` is notably higher than others. Cross-reference with the prompt text and commit count to judge whether the high ratio was justified (complex task) or wasteful (simple task, Claude spinning). Compare the session's `intent` (first prompt) against what was actually committed.

**Session outcomes** — sessions with many prompts but no commits (`outcome: no-commit`) deserve a look. Was it a research/analysis session (fine) or did the user give up (problem)?

**Recurring issues** — if the retro log shows the same issue appearing in past entries (e.g., same permission friction, same type of correction), flag it explicitly: "This is the Nth time X has appeared — still not addressed."

**Manual workflow patterns (cross-session)** — aggregate the week's session `intent`s (the first prompt is the signal; later ones are follow-ups within the same task). Group by topic / verbs / target (e.g., "research module X", "write moduledoc for Y", "debug error Z").

Flag patterns repeated 3+ times where no skill auto-triggered and no slash command was invoked. For each pattern, identify the likely cause and suggest the cheapest viable fix. Default to non-skill solutions before proposing a new skill.

Fix menu, ordered cheapest first:
- **Trigger fix**: an existing skill should match the pattern but its description's keywords don't. Adjust the description.
- **Behavior fix**: an existing skill matches but does the wrong thing for this case. Tweak its workflow.
- **CLAUDE.md rule**: a one-liner instruction handles it (e.g., "when X, do Y first"). No skill needed.
- **Rule file** (`.claude/rules/*.md`): auto-loads on path glob, applies project-wide guidance.
- **Hook** (PreToolUse / PostToolUse): always-on automation tied to a tool event.
- **Bin script / shell alias**: handle the pattern outside Claude entirely (often the simplest fix).
- **New skill**: only when the pattern is non-trivial workflow that doesn't fit smaller fixes.
- **Accept manual**: sometimes the pattern is too vague or context-dependent to formalize. Do nothing.

## Output

**What went wrong** — narrate the friction. Use prompts as evidence.

**Verdicts** — each judged pending fix: number expected, number found, verdict.

**Recurring** — issues from past retros that are still showing up. Apply-or-drop: a fix
flagged in 3 prior retros gets applied in this session (ask go per change) or retired
from the log with the reason. Nothing carries past its third flag.

**Fixes** — concrete changes to config, rules, skills, or workflow. No vague suggestions. Each names the line it replaces or deletes, or why nothing can go. A rule that already exists and went unfollowed gets no new wording: change how it's enforced, or accept the miss. A reworded skill body or /review agent is replayed before it ships, old against new on 10+ past cases (`skill-eval ab`, `agent-replay`), and ships only if it wins.

**Manual workflow patterns** — patterns repeated 3+ times this week with no skill auto-trigger. Format per candidate:
- `<pattern summary>` (Nx, last seen <day>)
  - Cause: `<trigger gap | behavior gap | vague intent | no tool exists>`
  - Fix: `<trigger tweak | behavior tweak | CLAUDE.md rule | rule file | hook | bin script | new skill | accept manual>`
  - Why: `<one-line rationale for choosing this fix over alternatives>`

Be brief — bullet points, not paragraphs.

## Log

After presenting, append a summary to `~/.claude/retro-log.md`:

```
## YYYY-MM-DD

- [finding 1]
- [finding 2]
- Verdicts: [each judged pending fix: expected, found, verdict]
- Fixes proposed: [list]
- Dropped: [proposals retired at their third flag, one reason each]
```

Keep entries concise — 3-5 bullets max. The log is for future retros to reference, not a full report.

An applied fix goes into `~/.claude/retro-pending.md` as one pending line. One already proved by a run (a script bug, a renamed tool, a limit) gets none, nor does one with nothing to measure.

```
- YYYY-MM-DD [fix] → [figure that judges it], baseline [value], expect [number]
```

- Expect a number that stands without the baseline (`0`, `≤1 in 10`), never a direction: it still judges the fix after a model change.
- At most five lines are open. A sixth fix joins a line it shares a figure with, or waits until one closes.

Delete each pending line this retro judged. Then, past 5 retro entries in the log, fold the oldest into `## Summary` at the top: a recurring issue's flag count and last date, a dropped proposal and its reason, a caveat about reading `claude-retro` figures. The rest of that entry goes.
