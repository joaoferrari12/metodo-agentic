---
max_turns: 12
allowed_tools: [Read, Glob, Grep, Skill]
tags: [routing]
---

I let Claude subagents build three changes in parallel inside the same checkout of my repo. One of them overwrote edits another had just made, and afterwards I could not tell who changed what or what each one cost me. How should I set up parallel builders so the main branch stays safe and I know what each one produced? The repo is not open in this session; it's a Node project on git. Tell me exactly what to set up.
