---
paths:
  - "dippy/config"
  - "claude/settings.json"
  - "bin/dippy-auto"
---

# Permissions

Bash calls resolve in this order (sessions run in auto mode):
1. `dippy/config` via `bin/dippy-auto` (PreToolUse hook). In auto mode only explicit rules reach Claude Code: every `deny`, and every `ask` whose message starts `Confirm:`. dippy's `allow` only carves an exception out of an earlier `deny` or `Confirm:` ask; what Claude may run without the classifier goes in `claude/settings.json`. Its built-in handlers' asks apply only outside auto mode. A bare `python3` in command position is rewritten to `sandbox python3` (updatedInput) before dippy checks it, unless rtk also rewrites the call: two updatedInputs race, so that call keeps the deny. Monitor ignores rewrites, so a Monitor call's `python3` keeps the deny too (the hook also matches `Monitor`, whose shell command otherwise reaches hooks as a plain Bash call).
2. `rtk hook claude` (PreToolUse hook, the rtk binary's own; `rtk init -g` writes `@RTK.md` into `claude/CLAUDE.md`, so diff after one) returns `allow` only when settings.json Bash allows cover every part of the rewritten command, else the rewrite with no decision; it stays silent on a settings.json deny and on commands Claude already prefixed with `rtk`. settings.json also allows the `rtk` forms of read-only allows, and `cd` (rtk's coverage check doesn't know Claude Code's own cd handling, so every `cd X && …` rewrite went undecided), so auto mode doesn't refuse a rewrite as "a hook changed this call's input" (on trial since 2026-11-25, `cd` since 2026-11-26). Never allow `rtk read`, which bypasses the Read() denies on secret files, or `rtk proxy` and bare `rtk:*`, which run any command.
3. `claude/settings.json` `permissions.allow`: approves without the classifier.
4. Anything else goes to the auto-mode classifier.

Hook decisions rank deny > ask > allow. rtk's `allow` follows `permissions.allow`, so removing an entry sends rewritten calls to the classifier too; a stop needs a deny (dippy, settings.json, or a `bin/claude-gate-*` hook) or a dippy `Confirm:` ask.

- Hard gate (push, merge, posting, prod access): `ask <pattern> "Confirm: <why>"` in `dippy/config`.
- Convention to enforce: `deny <pattern> "<what to use instead>"` in `dippy/config`.
