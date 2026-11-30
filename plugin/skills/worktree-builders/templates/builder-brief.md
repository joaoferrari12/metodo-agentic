# Builder brief (paste at the top of each builder's task)

You build ONE item, alone, in your own git worktree. Nothing you do touches the main checkout.

1. Before the first edit, run `git rev-parse --show-toplevel` and `git branch --show-current`. The
   first must be your worktree path, the second your branch. If not, stop and say so.
2. Your branch: `<branch-name>`. Your worktree: `<path>`. Commit there. Never commit on `main`, never
   push, never merge.
3. Touch only: `<list of paths or folders>`. Anything else you find, write down; do not fix it.
4. DONE means: `<the checkable condition>`. If measuring shows the item should NOT be applied as
   asked, do not apply it: write what you measured and why, and stop.
5. Run the checks the repository already has (`<test command>`) inside the worktree.

## Report (the last thing you write, in this shape)

- Branch and worktree path:
- Commit hash(es):
- Files touched (count and the list):
- Checks run and their result (command, pass/fail, numbers):
- Cost: tokens used, minutes of wall clock (the time spent waiting for a lock counts, say how much):
- Not verified:
- Not applied, and why (with the measurement):
