---
paths:
  - "**/*_test.exs"
  - "**/*_spec.rb"
  - "**/*.spec.ts"
  - "**/*.spec.tsx"
  - "**/*.test.ts"
  - "**/*.test.tsx"
  - "**/*.test.js"
  - "**/test_*.py"
  - "**/*_test.py"
---

# Tests

Each test pins one behaviour reachable through the public API (behind a facade, through the facade); never reach a private method with `send` or reflection. Leave out tests for config or allowlist entries an existing test already covers, and library round-trips.
Deleted or moved code takes its tests with it: a removed branch or threshold loses the test at its old boundary, even when a bot flags mutation coverage, and a check moved to another layer gets tests there only for what that layer itself decides. Test names state the expectation, not the removed condition.
Values asserted from a fake's response are set inline in that test and differ from the fake's defaults.
A failing test is fixed in the code under test. Never comment out, skip, or weaken the test.
