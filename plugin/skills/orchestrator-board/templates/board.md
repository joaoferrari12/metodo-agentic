# Board

One file, one section per session. A session writes ONLY in its own section, at the end of each block
of work. The orchestrator reads this file and `git log`; it does not build.

## Rules (the orchestrator edits this part, nobody else)
- Boundaries: each repository has one owner session (the `Owns:` line). Another session that needs a
  change there writes it under "Notes from the orchestrator" and waits; it does not edit.
- Browser: a session uses only the tabs it opened itself, and closes them when it is done with them.
  It never closes, reloads or navigates a tab it did not open.
- Shared resources (the local database, the test port, a lock file): take the lock, or wait. Never
  kill a process you did not start.
- Decisions that belong to the human (money, accounts, scope cut, naming): write NEEDS-HUMAN, stop
  that thread, keep working on something else.
- A session that is getting long writes a HANDOFF entry (below) and tells the human to open the next one.

## Session: api
Owns: shop-api
- 2026-03-04 09:40 DONE rate limit on the orders endpoint, branch `rate-limit`, commit 3f9a1c2, tests green
- 2026-03-04 10:15 DOING moving the pricing rules out of the controller
- 2026-03-04 10:50 NEEDS-HUMAN two valid designs for coupons: stack them or take the best one

## Session: web
Owns: shop-web
- 2026-03-04 09:55 DONE cart page at 360 px, screenshot in `shots/cart-360.png`
- 2026-03-04 10:30 BLOCKED the end-to-end battery needs the shared port, the other session holds the lock

## Session: freelance
Owns: none
- 2026-03-04 09:10 DOING reading the inbox of the marketplace profile, own tabs only

## Notes from the orchestrator
- 2026-03-04 10:05 web: you need the pricing change from api before the checkout page; do the cart first.

## HANDOFF (written by a session that is full; the next session starts here)
Where I stopped, the exact next step, what is running, which locks I hold, what I did NOT verify.
