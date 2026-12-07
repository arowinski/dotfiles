# When a /review step fails

## Preflight

Check 2 fails with Tidewave loaded but silent, and `ws status` shows the workspace stopped → start it yourself: `ws run` with `run_in_background: true`, then re-run check 2 until `project_eval` answers. A running workspace whose app will not answer or compile (a reloader that demands a server restart after a config change) → restart only the app process, never the whole workspace, because `ws restart` on a live workspace can corrupt its postgres; say so in one line and carry on.

Check 2 fails with `ws status` showing the workspace running but the Tidewave tools absent from the session → its MCP connection gave up while the workspace was down, and only the user can reconnect it.

Any check still failing → ask in prose, one question: which is missing, and the choice between *continue on evidence only* (launch with `exercise: false`; the verifier and tester are skipped, every finding keeps its desk verdict and the report says so in the Coverage line) and *stop* (the user restarts the session in the right worktree, then reruns). In the Tidewave case above, offer *reconnect* first: the user runs `/mcp`, reconnects tidewave, and says go; then rerun check 2.

## Tester blocked

Ask the user, in one question, for the fix it names; once they say it is done, run the `tester` agent again with the launch's tree, patch, refs, PR, ticket, design, item and step, and take its lines. A second `blocked` → the Coverage line says the change went unexercised, with the cause.
