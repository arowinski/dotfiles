# Voyager layout

ZSA Voyager, Oryx layout "ColemakDH" (firmware v25.0). Transcribed from the user's Oryx screenshots on 2026-10-10.

Notation: columns 1-12 in physical left-to-right order (1-6 left half, 7-12 right half). `X/Mod` = tap X, hold Mod. `·` = transparent (falls through to Main). `×` = blocked. Empty cell = no key. `osm` = one-shot modifier. Meh = Ctrl+Alt+Shift. Hyper = Ctrl+Alt+Shift+Cmd. Thumbs per side: left = outer small, inner big; right = inner big, outer small.

Main 0
| row | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| top | | prev track | stop | play | next track | | | mute | vol- | vol+ | | tap: Game 5 |
| upper | | Q | W | F | P | B | J | L | U | Y | - | |
| home | Tab | A/Cmd | R/Alt | S/Ctrl | T/Shift | G | M | N/Shift | E/Ctrl | I/Alt | O/Cmd | ' |
| lower | | Z | X/Meh | C/Hyper | D/Cmd | V | K | H/Cmd | ,/Hyper | ./Meh | / | |
Thumbs: Space/Nav 1, Esc/Num 2 | Enter/Mouse 4, Backspace/Sym 3 (hold = layer)

Nav 1 (hold Space)
| row | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| top | · | × | × | × | × | · | · | × | × | × | × | × |
| upper | · | × | WS-attach | WS-add | WS-rm | × | VSplit | WS-active | × | × | × | · |
| home | × | Cmd osm | Alt osm | Ctrl osm | Shift osm | × | HSplit | ← | ↓ | ↑ | → | × |
| lower | · | search (magnifier) | Meh osm | Hyper osm | F3 | × | × | Home | PgDn | PgUp | End | · |
Thumbs: all transparent

Num 2 (hold Esc)
| row | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| top | · | × | × | × | × | × | × | × | × | × | × | × |
| upper | · | × | × | × | × | × | - | 7 | 8 | 9 | / | · |
| home | × | Cmd osm | Alt osm | Ctrl osm | Shift osm | × | + | 4 | 5 | 6 | * | × |
| lower | · | × | Meh osm | Hyper osm | Ctrl+S | × | . | 1 | 2 | 3 | = | · |
Thumbs: transparent, transparent | Del, 0

Sym 3 (hold Backspace)
| row | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| top | · | × | × | × | × | × | × | × | × | × | × | × |
| upper | · | & | backtick | : | = | % | × | ? | ! | × | × | · |
| home | ~ | * | { | [ | ( | ; | × | Shift osm | Ctrl osm | Alt osm | Cmd osm | × |
| lower | · | ^ | } | ] | ) | \| | × | # | @ | + | $ | · |
Thumbs: Space, backslash (read from a rotated glyph, unconfirmed) | transparent, transparent

Mouse 4 (hold Enter)
| row | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| top | · | × | × | × | × | × | × | × | × | × | × | × |
| upper | · | wheel left | wheel down | mouse up | wheel up | wheel right | × | × | × | × | × | · |
| home | × | × | mouse left | mouse down | mouse right | × | × | Shift osm | Ctrl osm | Alt osm | Cmd osm | × |
| lower | · | × | × | × | × | middle click | × | × | screenshot | × | × | · |
Thumbs: left click, right click | transparent, transparent

Game 5 is a gaming layer: not mapped, ignore it. The Mouse layer is unused apart from its screenshot key; a physical mouse sits between the halves and is preferred, so don't propose keyboard-mouse workflows. The purple Nav keys (WS-*, VSplit, HSplit, search) are Oryx macros; what they send isn't recorded.

Before proposing a keybinding (tmux, nvim, Claude Code, any TUI), check it against this map:
- Modifiers are home-row holds (Ctrl on S and E), so Ctrl+key is easiest with the opposite hand's Ctrl.
- Space, Esc, Enter and Backspace are thumb taps and cheap. Holding them switches layers, so avoid bindings that need a long press on them.
- No number row and no F-keys apart from F3: digits need Esc held, so chords with digits or F-keys cost more.
- Arrows sit under N E I O on Nav (Space held); Meh and Hyper are one hold away on X/C and ,/. for global shortcuts.
