---
name: worktree-builders
description: Runs parallel builder subagents each in its own git worktree and branch, with nothing touching main until a review, a cost measured per builder (tokens, minutes) and a report that ends in a commit hash - and includes a script that lists open worktrees and flags the forgotten ones. Use when the user wants several changes built at the same time, when parallel agents overwrote each other's edits in one checkout, or when old worktrees and branches have piled up.
---

# Builders in worktrees

Parallel builders in one checkout step on each other, and when the work is merged nobody can say who
did what. A **git worktree** gives each builder its own folder and its own branch from the same
repository, so "nothing reaches main before review" stops being a promise and becomes a fact about
folders.

**Why.** Three builders ran in parallel on one repository, each in its own worktree, each told to
touch only its own paths. One of them was asked for a mass cleanup of comments. It wrote the script,
then **measured instead of applying**: the planned rule ("remove every block with a history marker")
would have removed a large share of all comment lines, and a sample showed that many of those blocks
were the only place that said *why* a past defect had been fixed. It stopped, reported the measurement
and the sample, and the item was redesigned as a rewrite with a verifier. A builder that only applies
what it is told would have shipped the loss. The same day another builder edited the main checkout by
mistake for about half an hour; a test battery running there failed because files moved under it. The
fix became step 2 below. Each builder also reported tokens and minutes, and similar-sized items cost
several times more in one builder than in another, which is why cost is measured per builder, not
estimated.

## Process

1. **One item, one builder, one worktree.** From the repository root:

   ```bash
   git worktree add ../<repo>-lot/<item> -b <item>
   ```

   Two builders in the same repository only when their paths do not overlap.
2. **First action of every builder: confirm where it is.** `git rev-parse --show-toplevel` must print
   the worktree path and `git branch --show-current` the branch. If either is the main checkout, stop.
   Paste this into the brief with `${CLAUDE_SKILL_DIR}/templates/builder-brief.md`.
3. **Nothing in main until the review.** The builder commits on its branch only; no push, no merge.
   The reviewer (a person, or a separate session) reads the diff and the report, then merges.
4. **Give the builder the right to refuse.** "If measuring shows this should not be applied as asked,
   do not apply it; report the measurement." The most valuable report is sometimes "I did not do it,
   and here is why".
5. **Every report ends the same way**: branch, commit hash, files touched, checks run with their
   numbers, **tokens and minutes**, what was not verified, what was not applied. A report without a
   hash is a story, not a result.
6. **Shared resources need a lock** (the local database, a test port, a build cache): worktrees give
   separate files, not separate ports. See `quiet-machine-battery`.
7. **Clean up on a schedule you did not have to remember:**

   ```bash
   node ${CLAUDE_SKILL_DIR}/scripts/worktrees.mjs --repo . --main main --days 3
   ```

   It lists every worktree beyond the primary checkout and flags `MERGED` (everything on the branch is
   already in main: it can go), `STALE` (unmerged, last commit older than the limit), `DIRTY`
   (uncommitted work that exists only on disk). Exit 1 when anything is flagged. It never deletes;
   `git worktree remove <path>` is the decision.

## What is a script and what is the human

| Script | Human or reviewer |
|---|---|
| Lists worktrees, flags merged, stale and dirty ones | Deciding to finish, merge or drop |
| Builder confirms its own toplevel and branch | Reading the diff before merge |
| Report shape (hash, files, checks, cost) | Judging whether "not applied" was right |

## Seen red and green

Make a throwaway repository with one merged branch, one stale branch with a commit older than the
limit, and one worktree with an uncommitted file; the script prints the flags and exits 1. Remove them
and it prints `OK` and exits 0. A script that was never seen refusing is not a guard.

## Red flags

- Two builders in one checkout "because the files are different".
- A builder that commits on main "just this once".
- A report without a commit hash, or without cost.
- Costs estimated from the size of the item.
- A list of worktrees nobody has looked at in a week.
- A builder that applies a destructive change without measuring it on a sample first.
