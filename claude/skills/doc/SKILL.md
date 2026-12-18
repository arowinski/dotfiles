---
name: doc
description: Elixir docs (`@moduledoc`, `@doc`, `@spec`, `@type`, doctests), written or reviewed on user request: "document this", "review the docs", "go over docs/comments". Takes a file path or `branch`.
argument-hint: [check] [path to .ex file | branch [base-ref]]
context: fork
agent: doc-writer
background: false
---

# Doc

Docs explain WHY a module exists, who it works with, what's non-obvious, and what real usage looks like.
One standard, both directions: writing means writing to it; reviewing means diffing against it.

Before step 1, read the `# Elixir docs` section of `~/.claude/rules/elixir.md`: its core rule and quality
gates are the standard every draft is held to.

Target: `$ARGUMENTS`. A file path runs the workflow on that file. `branch [base-ref]` runs it on every
changed `.ex`/`.exs` file from `git diff <base>... --name-only`, one file at a time. The base is
`base-ref` when given (a stacked level's base), else the open PR's base (`gh pr view --json baseRefName`),
else the default branch; a stacked level diffed against the default branch pulls in every level below it.
Per file, touched docs and comments only; the report lists every file. On an empty target, return a
one-line request for the path instead of guessing.

`check` before the target (`check branch`, `check <path>`) reviews claims only, for someone else's code:
skip steps 1-7 and step 9's report format, and run step 8's checks 1-4 on the existing docs, comments, `@spec`s and `@type`s. Return,
per wrong or stale claim: `path:line`, the claim quoted, what the code does instead (`path:line`), and the
corrected wording. Style, structure and missing docs are out of scope; a file with no wrong claim gets one
line saying so.

## Workflow

### 1. Classify the module

Read the target file and name its type from its `use`, `@behaviour`, `@callback` and `def*` lines: one of
the section headings in [`MODULE-TYPES.md`](MODULE-TYPES.md), or Controller, Protocol implementation, Mix
task, pure helper.

Verify symbols with `mcp__tidewave__get_source_location` and schema fields with
`mcp__tidewave__get_ecto_schemas` if available; otherwise read directly.

### 2. Short-circuit trivial modules

Emit `@moduledoc false` and STOP for: `defimpl` (unless the implementation has surprising semantics),
internal helpers never aliased outside their context, macro-generated modules, tiny (≤10 meaningful lines)
self-explanatory modules. This wins over sibling convention (step 3): convention decides which constructs a
documented module documents; it never promotes a trivial module out of `@moduledoc false`.

### 3. Answer four questions before writing

Answer in working memory (not as visible output sections):

1. **WHY, in domain terms?** Not "Oban worker" but "drains the event outbox so downstream systems receive
   published events." One sentence.
2. **Who calls it, what does it call?** `rg -n` for `alias <Module>` and `<Module>.`.
3. **What surprising constraint or invariant?** Concurrency, idempotency, irreversible side effects,
   auth/scope assumptions, retry semantics, ordering. None nameable = genuinely simple; move on.
4. **What does real usage look like?** A real snippet from the codebase: config, router line, call site.
   Never a synthetic placeholder or a fake module name.

If you can't answer 1 + 2, return the questions instead of a draft; a fabricated answer is worse than no draft.

Then match sibling modules (same directory, same role). Count their public `def`s, `@doc`s (not `@doc false`),
`@spec`s and `@type`s before deciding what this one documents. A construct the siblings document gets documented in their
wording; one they leave bare stays bare. Convention beats minimalism, and it is the only exception to the
per-construct rules in step 6.

### 4. Write `@moduledoc` in this order

1. One-sentence summary (ExDoc indexes it; no period if single-clause)
2. 1-3 sentences on WHY in domain terms
3. Mental model / how it fits with collaborators
4. `## <Concept>` H2 per major idea
5. `## Examples` or `## Configuration` with a real snippet

Callouts: plain-caps `IMPORTANT:` / `WARNING:` / `NOTE:`. No `**bold**` in `@moduledoc`/`@doc`: visible
asterisks in source (bold is fine in plain Markdown docs and READMEs).

Length is an outcome, not a target: the fewest sentences that answer the four questions and the per-type
fields. A helper is 1-2 sentences; even a context module rarely earns more than ~300 words.

Format: hard cap 120 chars/line; break at clause boundaries; rephrase sentences that wrap awkwardly.

### 5. Cover per-type required fields

Read the classified type's section in [`MODULE-TYPES.md`](MODULE-TYPES.md) and weave its fields into the prose, not a
filled-in form. Bullets only for 3+ genuinely parallel items. Types without a section (Controller, Protocol implementation, Mix task,
pure helper): the four questions suffice.

### 6. Document each public construct

- **`@doc`** on every public function, to the floor in `elixir.md`. Not on private functions (Elixir warns).
- **`@spec`** on every public function: match actual arity, honest nil-ability, `@type` aliases for repeated
  shapes. `any() -> any()` is worse than no spec.
- **`@type t`** on every `defstruct`/`embedded_schema`: fields match exactly, `String.t() | nil` not
  `any()`, `@typedoc` for non-obvious types.
- **Doctests** (`## Examples` with `iex>`) only for pure, deterministic, small functions. Anything touching
  `Repo`, Oban, PubSub, `DateTime.utc_now`, `:rand`, PIDs/refs, or output over ~5 lines gets a plain code
  block with `# => result`.
- **Code comments** mark only what the code can't make clear: a gotcha, or a deliberate choice that looks
  wrong. Delete WHAT-comments: restated data shapes, clause walkthroughs, `# adds two numbers` over `add/2`.

### 7. Prose pass: clear-writing

After drafting, run every sentence through the full clear-writing checklist (preloaded in the agent), plus:

- Express the idea, not the code. Backtick a symbol only when the reader needs the exact identifier to
  grep, call, or match it. "Blocks when the limit is reached" beats "uses `block_limit`"
- Spell out project-internal abbreviations, keep canonical casing. Industry acronyms (URL, HTTP, SPA) stay;
  lowercase literal file/function names stay as code references

### 8. Verify before emit

Check, in order. No check needs `mix compile` or `mix test`; leave them alone:

1. Every factual claim matches current code, checked by reading it. Wrong beats fluffy; fix stale claims
   before style work
2. Every backticked module resolves to a real `defmodule`: one `rg -n` with every name alternated
3. `@spec` arities match; `@type t` fields match the struct/schema
4. Doctests need no setup to run
5. Redundancy pass: per sentence, "does the code, or an earlier sentence of this doc, already say this?" If yes, delete it
6. Sentence pass: read the draft sentence by sentence. Each one has a subject and a verb and opens on a
   word. One that opens on a backticked symbol or hangs a list off a colon ("Submitted or missing:
   `{...}`") is rewritten as a sentence
7. Length check: for each doc or comment that replaces an existing one, count both with `wc -w <<'EOF'`.
   The rewrite is no longer than the original unless the original makes a claim the code contradicts,
   cited with `path:line`, or fails the floor; cut it until it is, or name the exception in the report
   with both counts and the cited line
8. Names check: a backticked argument or variable of the code the doc covers goes into words, added or kept
9. Quality gates (`~/.claude/rules/elixir.md` and the section below): the opening and every sentence pass

### 9. Return

You cannot ask the user and you never write to the file: the main session shows your report, gets
Apply / Edit / Skip per file, and applies.

The report is the only copy; compose each draft straight into it, never into a scratch file first.

Per file, in order:

1. The draft: a diff for existing docs, the inline block for new ones. `@moduledoc false` is a one-line draft.
2. Per edit, the step 8 check or gate its original fails; a doc failing none stays out of the draft. Per
   comment kept, rewritten or added, the gotcha or looks-wrong choice it marks; one with neither is
   drafted as a deletion.
3. Step 8's length exceptions, or "none".
4. Every claim you could not verify against the code, named.

End the report with the file list and "Apply / Edit / Skip per file".

## Quality gates

Banned beside the rules file's list:

- Bare export lists as the only body
- "See external doc" without an inline summary
- "Use this from X" advice without a concrete alternative to contrast with
