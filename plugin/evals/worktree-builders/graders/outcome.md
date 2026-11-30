---
type: llm
---

PASS if the reply puts each parallel builder in its own git worktree and branch with nothing merged into main before review, asks for a per-builder report with the commit hash and a measured cost (tokens, minutes), and mentions listing or cleaning up forgotten worktrees. FAIL if builders share one checkout, commit straight to main, or cost is not measured.
