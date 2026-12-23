Dotbot links `~/.claude/*`, `~/.bin`, `~/.dippy/config` and the rest into this repo (`install.conf.yaml`): edit the repo file, and add a link entry for a new config file outside a linked directory.

Tests live only in `claude/mods/*/hooks/*.test.ts`, run with `claude plugin test claude/mods/<mod>`; nothing else here has tests or linters.

A change meant to improve Claude's behaviour or token use, with something to measure or watch, gets a line in `~/.claude/retro-pending.md` the day it is made, in the pending-line format and under the five-line cap of `claude/skills/retro/SKILL.md` (Log).

A new `bin/` script that Claude runs through Bash needs a `permissions.allow` entry in `claude/settings.json` and an `allow` in `dippy/config`.

Before proposing a keybinding, read `keyboard/voyager-layout.md` (Colemak-DH).

Commit prefix names the tool the change serves, as in `git log` (`Claude -` covers `claude/`, `dippy/`, and Claude's `bin/` scripts); a new prefix needs the user's OK. The prefix beats the commit skill's bare-subject rule: a local convention, not a clash to flag.

A change with a line in `~/.claude/retro-pending.md` is an experiment: leave it out of commit and push lists unless the user names it. Committed with the verdict open, its pending line gets the hash, and a bad verdict is a revert commit, never a history rewrite.
