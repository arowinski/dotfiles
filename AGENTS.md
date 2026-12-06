## Project

Dotbot links `~/.claude/*`, `~/.bin`, `~/.dippy/config` and the rest into this repo (`install.conf.yaml`): edit the repo path, and add a link entry with each new config file. `dotbot/` is a submodule; leave it untouched.

Tests live only in `claude/mods/*/hooks/*.test.ts`, run with `claude plugin test claude/mods/<mod>`; nothing else here has tests or linters.

Log each change meant to improve Claude's behaviour or token use in `~/.claude/retro-pending.md` the day it lands, as a pending line in `claude/commands/retro.md`'s Log format, so the next `/retro` can judge it.

New script in `bin/`: a `permissions.allow` entry in `claude/settings.json` to skip the classifier, plus an `allow` in `dippy/config` for Manual mode.
Before proposing any keybinding (tmux, nvim, Claude Code, a TUI), read `keyboard/voyager-layout.md`: Voyager on Colemak-DH with home-row mods.

## Commits

Commit prefix names the tool the change serves, as in `git log` (`Claude -` covers `claude/`, `dippy/`, and Claude's `bin/` scripts); a new prefix needs the user's OK. The prefix beats the commit skill's bare-subject rule: a local convention, not a clash to flag.

A change with a pending verdict (an experiment) stays uncommitted: leave it out of commit and push lists. One already committed stays, with no history rewrite to pull it out.
