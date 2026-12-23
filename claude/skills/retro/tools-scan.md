# Tools scan

The retro's monthly last step. Scan what changed around Claude Code since the last scan and judge each item against this setup. One research agent does the reading; this session writes its files, since an agent's report-file writes are refused.

1. **Window.** `D=$(git -C "$(readlink ~/.claude/skills)" rev-parse --path-format=absolute --git-common-dir)/claude; ls -t "$D"/reports/Claude\ tools\ scan\ *.md | head -1` names the last scan. The date in its filename opens the window, today closes it.

2. **Spawn** one `general-purpose` agent and wait for its report. The brief carries:
   - the window, plus the last report and the newest `$D/research_notes/claude-tools-*/findings.md`, read first so nothing gets reported twice
   - every source below, each one checked; an item counts only once its date is seen inside the window
   - the setup to judge against, read only: `claude/settings.json`, `claude/{skills,agents,commands,mods,workflows}`, `bin/`, `~/.claude/retro-pending.md`, and the Ruled out section of `$D/work/dotfiles.md`
   - read-only everywhere, installs nothing, writes no files
   - the reply: up to 8 items to try or watch, one line each (name, date, what it does, what it fits or overlaps); changelog entries that change how this setup works, by version; sources empty this window; new sources worth adding; then the full text of `findings.md` (URL, date and detail per item) and of the report (Try, Re-probe and Watch paragraphs, under 200 words)

3. **Write** the two files from the reply: `$D/research_notes/claude-tools-<mon>-<yyyy>/findings.md` and `$D/reports/Claude tools scan <YYYY-MM-DD>.md`.

4. **Present** the items and changelog entries as the agent gave them, then the empty and proposed sources, one line each. The source list below changes only on the user's go.

## Sources

Releases and repos:
- anthropics/claude-code releases (`gh api`)
- anthropics/claude-plugins-official and anthropics/skills commits since the window opened
- obra/superpowers, trailofbits/skills, wshobson/agents, oliver-kriska/claude-elixir-phoenix releases
- prime-radiant-inc/shipped: a weekly digest of Prime Radiant's repos
- HN: `https://hn.algolia.com/api/v1/search_by_date?query=claude%20code&tags=story&numericFilters=created_at_i%3EEPOCH,points%3E30`, EPOCH being the window's start

Practice and ideas:
- claude.dev/blog (no feed: fetch the index)
- anthropic.com/engineering
- simonwillison.net/tags/claude-code.atom
- lucumr.pocoo.org/feed.atom: agentic coding, rarely naming Claude Code, so judge by title
- hamel.dev/index.xml: evals

Dropped after an empty 29/11 scan: awesome-claude-code (bot commits), claude-plugin-stats (scrape stalled), code.claude.com whats-new (stale).
