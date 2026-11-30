---
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
tags: [routing]
---

Two browser end-to-end test suites ran on my PC at the same time this afternoon. One of them failed with timeouts and 'Execution context was destroyed' on screens I had not touched, and when I reran it alone it passed. I do not know whether to trust the failure or the pass. How do I stop this from happening and how should I read a failure like that? The repo is not open in this session; it's a Playwright suite run from npm scripts. Tell me exactly what to set up.
