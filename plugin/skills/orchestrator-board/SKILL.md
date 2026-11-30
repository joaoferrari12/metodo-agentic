---
name: orchestrator-board
description: Coordinates several Claude Code sessions running in parallel on one machine through a shared Markdown board - one section per session (done, doing, blocked, needs the human), written boundaries for who may touch which repository and which browser tabs, and a handoff entry when a session gets long - plus an orchestrator that reads the board and git instead of building. Use when the user runs more than one agent session at once, when two sessions touched the same repository or browser tab, or when sessions go silent and nobody knows why.
---

# Orchestrator with a board

**Sessions do not talk to each other. A file does.** The coordination layer for parallel agent
sessions is not a smarter prompt; it is a board every session writes to and one session reads.

**Why.** One afternoon, several sessions ran at once on a single PC, each on its own workstream. Within
the hour two of them had edited the same repository, one session closed a browser tab that another was
driving, and a long-running test run was killed by a session that did not know whose it was. Nobody
noticed until something broke, because the only place that knew what each session was doing was each
session's own conversation. The next day a session that had grown too long stopped mid-task; the one
that replaced it started from the board, and the board was the only reason it knew the exact next step.

## Process

1. **Create the board** from `${CLAUDE_SKILL_DIR}/templates/board.md`, in a folder every session can
   read and that is not a repository anyone builds in (a scratch folder, not `main`).
2. **One section per session**, with an `Owns:` line: the repositories that session may write to.
   Every repository has at most one owner. A session that needs a change in another's repository writes
   the request on the board and waits; it does not edit.
3. **Each session writes only in its own section**, at the end of each block of work, one line:
   `- YYYY-MM-DD HH:MM STATE text` with STATE one of `DONE` (with the commit hash), `DOING`, `BLOCKED`,
   `NEEDS-HUMAN`. No state, no line. Tell each session to read "Notes from the orchestrator" before
   it starts its next block.
4. **Write the boundaries into the board's Rules part**, not into each prompt: who touches which
   repository, "a session uses only the browser tabs it opened and closes them when done", "take the
   lock before the shared database or port, never kill a process you did not start", and "a decision
   about money, accounts, scope or names is the human's: write `NEEDS-HUMAN`, stop that thread, keep
   working on another".
5. **Name one orchestrator** (a session that does not build). Its job: read the board and `git log`,
   run the checker, and tell the human in three lines what moved, what is stuck and what needs them.
6. **Run the checker** on every round:

   ```bash
   node ${CLAUDE_SKILL_DIR}/scripts/board-check.mjs --board path/to/board.md --stale-hours 2
   ```

   It exits 1 and prints a line for each collision (two owners for one repository), each session that
   said `DOING` and went silent past the limit, each `NEEDS-HUMAN` and `BLOCKED`. Exit 2 means the
   board itself could not be read; treat that as a failure, not as "nothing to report".
7. **Handoff before the session is full.** A long session writes a `HANDOFF` entry (where it stopped,
   the exact next step, what is still running, which locks it holds, what it did not verify) and tells
   the human to open the next one. The orchestrator does the same when it gets long.

## What is a script and what is the human

| Script (`board-check.mjs`) | Human or orchestrator |
|---|---|
| Two sessions claim the same repository | Deciding who keeps it |
| A session said `DOING` and went silent | Finding out why (approval prompt, crash, quota) |
| Lists every `NEEDS-HUMAN` and `BLOCKED` | Deciding what is theirs to decide |
| Refuses a board it cannot read | Opening or closing a session |

## Seen red and green

```bash
node ${CLAUDE_SKILL_DIR}/scripts/board-check.mjs --board ${CLAUDE_SKILL_DIR}/examples/board-collision.md --now 2026-03-04T11:00   # exit 1: COLLISION, no Owns line
node ${CLAUDE_SKILL_DIR}/scripts/board-check.mjs --board ${CLAUDE_SKILL_DIR}/examples/board-clean.md --now 2026-03-04T11:00       # exit 0
node ${CLAUDE_SKILL_DIR}/scripts/board-check.mjs --board ${CLAUDE_SKILL_DIR}/examples/board-clean.md --now 2026-03-04T14:00       # exit 1: SILENT
```

## Red flags

- Sessions told to "coordinate" in chat. They cannot.
- A repository with two owners, or an owner that is "everyone".
- A section written by someone other than its session.
- A session silent for hours and nobody asked why.
- A board that only the orchestrator reads, so the sessions never see the notes addressed to them.
- Decisions that belong to the human taken by a session "to keep moving".
