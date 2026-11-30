---
name: quiet-machine-battery
description: Runs a browser or end-to-end test battery only when the machine is quiet and no other battery is running, using a lock file every battery declares itself in, a wait for CPU load to fall, and one rerun alone before any failure is read as a bug. Use when two test suites or sessions share one PC, when a battery fails with timeouts or "execution context was destroyed" and passes when rerun, or before trusting a red result produced while other work was running.
---

# Battery on a quiet machine

A red result caused by load looks exactly like a red result caused by a bug. If the machine is not
quiet, the battery does not measure the code; it measures the machine. So the rule is: **one battery
at a time, and only when nothing else is loading the machine.** As a script, because as a promise it
gets broken the first busy afternoon.

**Why.** Two browser batteries shared one PC. The second one started a few minutes into the first and
failed with timeouts and "execution context was destroyed" on screens nobody had changed; the first
was killed by hand as soon as someone saw the overlap. On another day a battery reported a handful of
files as failed by timeout while several builders were installing dependencies and running tests on the
same machine; run again with the machine quiet, the same files passed. A third time, someone pressed
pause on the session and the tree of processes half-died: an orphaned test runner kept holding the
port, and every later stage "failed" without having measured anything. In all three the code was fine.
The cost was the reading of the logs and the doubt about every other result that day.

## Process

1. **One lock file for all batteries on the machine**, at a fixed path every session knows (for
   example `~/.batteries/lock.json`). The wrapper below writes it and removes it.
2. **Run every battery through the wrapper**, never bare:

   ```bash
   node ${CLAUDE_SKILL_DIR}/scripts/quiet-run.mjs --lock ~/.batteries/lock.json --name product-e2e \
     --max-busy 30 --calm 3 --wait-seconds 600 --rerun-on-fail -- npm run e2e
   ```

   - Another battery alive (pid in the lock file still running): it **refuses**, exit 3. With
     `--wait-lock` it waits for that one instead.
   - A lock whose process is dead, or older than `--lock-max-hours`, is stale and is removed, said out
     loud.
   - It samples CPU until the machine stays under `--max-busy` percent for `--calm` samples in a
     row; if that never happens inside `--wait-seconds` it **refuses**, exit 4, and says what the
     load was. It never "runs anyway".
   - With `--rerun-on-fail`, a failed run is repeated once, alone, after the machine is quiet again.
     Fail then pass is reported as **unstable (exit 5)**: not green, not yet a bug. The first result is
     never replaced by the second.
3. **Read a failure in this order**: was the machine quiet when it started (the wrapper printed the
   load)? Did anything else start during the run (the board, the process list)? Does it fail again
   alone? Only a failure that repeats alone is a bug report.
4. **After a pause, a crash or a killed session, look for orphans before reading any log**: leftover
   test-runner and dev-server processes, and the port they hold. A battery that starts against an
   occupied port fails everything and measures nothing.
5. **Say in the report what ran next to it.** "Green with two builders running" and "green on a quiet
   machine" are different sentences; write the one that is true.

## What is a script and what is the human

| Script (`quiet-run.mjs`) | Human |
|---|---|
| Refuses when another battery is alive | Deciding which battery goes first |
| Waits for calm CPU, refuses when it never comes | Closing what is loading the machine |
| Reruns a failure once, alone, and labels it unstable | Deciding whether "unstable" is acceptable or a ticket |
| Releases the lock on exit and on Ctrl+C | Killing a hung run and its orphans |

The script only sees batteries that declare themselves in the lock file, and load it can measure. A
heavy job that does not use the wrapper is invisible to it: the rule is that **every** battery uses it.

## Seen red and green

```bash
node ${CLAUDE_SKILL_DIR}/scripts/quiet-run.mjs --lock /tmp/l.json --name a -- node -e "console.log('ran')"      # exit 0
# with another process alive named in /tmp/l.json                                                                # exit 3, REFUSED
# with every core busy (one busy loop per core), --wait-seconds 6                                                # exit 4, REFUSED
# with a command that fails once and then passes, --rerun-on-fail                                                # exit 5, UNSTABLE
```

## Red flags

- "I'll start the other one while this runs, they are independent." They share a machine.
- Raising the timeout until it stops failing.
- Retrying until green and reporting the green.
- A failure read without knowing what else was running.
- A lock file nobody removes, or one that is checked by hand.
- A wrapper that falls back to "run anyway" when the machine is busy.
