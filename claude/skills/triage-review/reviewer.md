# Triage review: reviewer side

For each comment the user left, decide the state from the code, not from the thread's tone:

- **Addressed**: the cited code changed and the change answers the concern. Name the commit or the current line that shows it.
- **Partly addressed**: some of the concern is handled, the rest isn't. Say which half is missing.
- **Answered, no change**: the author replied with a reason and no code change was needed. Say whether the reason holds.
- **Not addressed**: nothing moved and nothing was said.

Verify each one against the current head (`git log --oneline <base>..<head>`, `gh pr diff`, read the file). "The author replied 'done'" is not evidence.

Present as a table: `# | file:line | my comment (excerpt) | state | evidence`. The `line` gh-comments prints is the line as of the comment, not now; if the file shifted, give the current line in evidence and keep the original in the column. Then answer the approvability question directly (approve / changes still needed / blocked on a reply) in one line with the reason.

Stop there. The verdict is the deliverable. Submit only when the user's whole reply is the command ("approve", "approve it", "submit"): run `gh pr review <pr> --approve` with no body and no extra chat confirmation, and re-issue it unchanged if the gate hook bounces the first call. Any qualifier or opinion ("meh approve, let's trust", "looks approvable", "ok approve") makes it their verdict, and the turn ends. If they ask for reply text, draft it under the reviewer-facing text rule in SKILL.md.
