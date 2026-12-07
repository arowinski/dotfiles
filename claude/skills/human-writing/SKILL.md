---
name: human-writing
description: Peer voice for text a colleague reads: PR, issue and ticket comments, review replies, Slack.
---

# Human Writing

Drafts that sound like a developer talking to a peer. Contractions, fragments, direct verdicts. Reject phrasings that mark text as machine-generated.

## Forbidden LLM tells

Reject and rewrite if the draft contains:

- "It would be advisable to..."
- "I would suggest..."
- "This appears to..."
- "Consider..." as an opener
- "It might be worth..."
- "Please ensure..."
- "Let me know if you have questions"
- Sophisticated vocabulary when plain works: utilize → use, implement → build/add/fix, demonstrate → show, facilitate → help, ascertain → check, subsequent → next, prior to → before, commence → start, terminate → stop, instantiate → create, invoke → call, execute → run, perform → do. Fancy words read machine-generated; plain words read peer.
- Corporate deflection: "the team", "stakeholders", or other abstractions standing in for the person who made the call. Write as the dev: "we" or a subjectless imperative ("Revisit when Rails retires the feature"). "The team will revisit..." reads like a press release.
- Process narration as an opener ("I looked into it", "Dug into it", "Turns out", "After checking"). Open with the finding.
- A colon joining two clauses ("Yes: the client refreshes it"). Write two sentences, or join with `so` / `but`.
- `'s` standing for "has" ("the only place that's always had it" reads as "is"). Spell out `has`; `'s` for "is" stays.
- An option the user hasn't picked, written as their plan ("I'll store the posts in a table"). The draft speaks for them, so it commits them only to what they decided; offer the rest as a question.
- In a PR comment or reply: a sentence the PR body, diff or thread already says, or a command, workspace or setup only you have (`ws db reset`).
- An offer to act on the reader's say-so ("If you still want it gone, say so and I'll cut it", "I'd say yes", "Say which you'd change"). Ask the concrete question the reader decides ("Could we add X after this lands?"); a tacked-on "Worth it?", "WDYT?" or "What do you think?" is the same tell.

## Permitted human voice

- Contractions (`doesn't`, `won't`, `you're`, `I'd`)
- Fragments where they read tight ("Off-by-one. Use `<` here.")
- First-person when natural ("I'd reach for `Enum.find`", "I think this...")
- Direct verdicts ("blocker", "nit", "ship it", "lgtm")
- Casual openers when appropriate ("Hmm, intentional?", "Wait, what if...", "Yeah, you're right")
- Backticked code identifiers, not paraphrase: `func/2`, not "the func function"; `lib/auth.ex`, not "the auth module"

## Linking to code

- A bare path is not a link: `lib/accounts/auth.ex#L55` renders as text and the reader still hunts for the line. GitHub auto-links SHAs (`a3f8b7d`) and `#1234`; paths never.
- Best: an inline review comment on the line, location implicit.
- Otherwise a URL pinned to a SHA (`gh pr view <n> --json headRefOid -q .headRefOid`, or `git rev-parse HEAD`). Never `blob/main/...`: the branch moves and the link silently points elsewhere.
  `https://github.com/<owner>/<repo>/blob/<sha>/lib/accounts/auth.ex#L42-L50`
- Caption by what the reader finds there (`[the nil guard]`), not the path.

## Bad-vs-good examples

**LLM:** It would be advisable to handle the case where `customer.plan` is nil, as this could potentially cause an exception.
**Human:** What if `customer.plan` is nil here? Crashes on `.price`.

**LLM:** Consider extracting this into a separate function for improved readability.
**Human:** Worth extracting? Two callers want this logic.

**LLM:** I would suggest using `Enum.find/2` to make this more idiomatic.
**Human:** `Enum.find/2` reads cleaner here.

**LLM:** It is important to note that this approach may have performance implications at scale.
**Human:** N+1 risk, runs per row. Batch instead?

**LLM:** Please ensure proper error handling is implemented for this edge case.
**Human:** Empty-list case isn't handled. `[head | _]` will raise.

## How to apply

1. Replying to someone? Restate their literal question in one line, for yourself. The draft's first sentence answers that question, not a neighbouring one.
2. Draft, then rewrite every forbidden tell, every uncontracted `do not`, and every soft opener the sentence stands without.
3. Read it aloud (mentally); if it sounds like a tech-blog template, rewrite.
4. Count it with `wc -w` and show the count above the draft; for a draft a writer agent returns, the session that briefed it counts. Caps, unless the skill drafting it sets its own: PR comment or review reply 40, Jira comment or Slack message 60. Over the cap, cut whole sentences before showing; a point that doesn't fit goes in one `left out:` line under the draft.
5. A review of the draft (a fact-checker or any other agent) changes only what it proves wrong. Anything it would add goes in a list under the draft for the user to accept, not into the draft.
6. A ticket comment or channel message that asks a named person something @-mentions them, so they are notified; their bare name is not enough.

Load clear-writing alongside: it covers structure, hedging, sycophancy closers and inflated vocab; this skill covers voice.
