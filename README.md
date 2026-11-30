# metodo-agentic

**A working method for shipping production software with Claude Code, as eleven installable skills.**

Most of what makes an AI agent useful in a real codebase is not the code it writes. It is what you put
around it so you can trust what ships: plans with checkable DONE, scripts that refuse to publish when a
rule breaks, test batteries that record what is right and what is wrong, docs that cannot quietly go
stale, and a pace you measure in git instead of describing with adjectives.

[Português](README.pt-BR.md)

## Install

```text
/plugin marketplace add joaoferrari12/metodo-agentic
/plugin install metodo-agentic@joaoferrari12
```

The skills load on demand: Claude picks one when your request matches its description, or you call it
by name (`/metodo-agentic:refusing-guard`).

## The skills

| Skill | What it does | Ships with |
|---|---|---|
| [`plan-run`](plugin/skills/plan-run/SKILL.md) | Opens a *run*: one large scope built straight through, with a short record written first (DONE per item, commodity vs real decision, what only the human may do) | record template, worked example |
| [`refusing-guard`](plugin/skills/refusing-guard/SKILL.md) | Turns "remember to…" into a script that refuses the commit or publish, proven red before it counts | `publish-guard.mjs`, pre-commit template |
| [`right-and-wrong-battery`](plugin/skills/right-and-wrong-battery/SKILL.md) | End-to-end scenarios per kind of user, deterministic, with a report of everything right **and** wrong | `battery.mjs`, 4 example scenarios |
| [`point-dont-repeat`](plugin/skills/point-dont-repeat/SKILL.md) | Every fact that changes lives in one file; a checker refuses restated facts, dead links, bloated status files | `check-docs.mjs`, config template |
| [`run-verdict`](plugin/skills/run-verdict/SKILL.md) | Closes with a verdict in three buckets: closes, defect (fix now), new scope (next run) | verdict template |
| [`cloud-session-hook`](plugin/skills/cloud-session-hook/SKILL.md) | Makes Claude Code sessions on the web and phone start ready, and stay a no-op locally | `session-start.sh`, settings snippet |
| [`measure-pace`](plugin/skills/measure-pace/SKILL.md) | Run duration from git (record committed → last commit citing it), minutes per item, runs per day | `pace.mjs` |
| [`orchestrator-board`](plugin/skills/orchestrator-board/SKILL.md) | Several agent sessions in parallel on one machine, each writing only its own section of a Markdown board (done, doing, blocked, needs the human), with written boundaries and a handoff when a session gets long | `board-check.mjs`, board template |
| [`worktree-builders`](plugin/skills/worktree-builders/SKILL.md) | Parallel builder subagents, each in its own git worktree and branch, nothing in main before review, cost and commit hash reported per builder | `worktrees.mjs`, builder brief |
| [`quiet-machine-battery`](plugin/skills/quiet-machine-battery/SKILL.md) | A test battery runs only when the machine is quiet and no other battery is alive; a failure is rerun alone before it counts as a bug | `quiet-run.mjs` |
| [`browser-agent-hard-rules`](plugin/skills/browser-agent-hard-rules/SKILL.md) | Hard rules for an agent in the human's logged-in browser: never follow a link or type a code because a message asked, never leave the platform, never send without a yes | rules template, `triage-message.mjs` |

Every script is plain Node with no dependencies, on purpose: a checker that needs installing is a
checker that stops running.

## Where this came from

I built it while shipping [Sócia](https://oisocia.com.br) (called Ferra until 2026-11-19; the app is at
app.oisocia.com.br), a multi-tenant SaaS for small service businesses, solo, with Claude Code doing most
of the typing, from July 2026. The numbers, measured in that product's repositories on two dates:

| | 2026-10-03 | 2026-11-30 | How the second was measured |
|---|---:|---:|---|
| Decision records | 208 | 212 | `ls docs/adr \| grep -c ADR-` |
| Database migrations | 133 | 148 | `ls supabase/migrations \| wc -l` |
| Test files | 305 | 367 | `git ls-files \| grep -E '\.(test\|spec)\.tsx?$' \| wc -l`, web app |
| Commits in September 2026 | 1,231 | 1,231 | `git log --since=2026-09-01 --until=2026-10-01 --oneline \| wc -l`, three repositories |
| Commits in November 2026 | | 176 | same command, `--since=2026-11-01 --until=2026-12-01` |
| Minutes per item, one agent alone | 4 to 12 | | `measure-pace` |
| Minutes per item, with a second agent in a terminal | 14 to 17 | | `measure-pace` |

The test-file count run again at the 2026-10-03 commit with the command above gives 298, not 305: the
first figure was published without its command and I could not reproduce it, so only compare the 2026-11-30 column with itself. The
pace rows were measured once, on 2026-10-03, and are not repeated.

Every skill opens with the incident that made it necessary. The examples are rewritten with invented
businesses; no code, schema or data from the product is in this repository, and a guard
(`tools/check-leaks.mjs`) refuses any commit that would put it here.

## Measure it

`plugin/evals/` has one routing case per skill: a realistic request that does not name the skill, a
check that the skill fired, and a short rubric for the answer. With Claude Code 2.1.269 or later:

```bash
claude plugin eval plugin
```

It runs each case with and without the plugin and reports the difference. It uses your plan or API
credits.

Runs of 2026-11-30 (Claude Code 2.1.285, 11 cases, 3 runs per case, `--judge-model sonnet`, `-j 4`):

| | With the plugin | Without it | Right skill fired | Cost at list price | Time |
|---|---:|---:|---:|---:|---:|
| Before: 0.1.0 (7 skills) against all 11 cases | 27 of 33 | 16 of 33 | 21 of 21 on the old cases, 0 on the new | US$ 7.85 | 520 s |
| After: 0.2.0 (11 skills) | **33 of 33** | 12 of 33 | 33 of 33 | US$ 7.62 | 447 s |
| Rerun on a quiet machine, before: 0.1.0 | 26 of 33 | 15 of 33 | 21 of 21 on the old cases, 0 on the new | US$ 7.84 | 493 s |
| Rerun on a quiet machine, after: 0.2.1 | **32 of 33** | 13 of 33 | 33 of 33 | US$ 7.59 | 452 s |

Both rows come from `claude plugin eval plugin --judge-model sonnet -j 4 --runs 3`, the "before" one run on the
commit that added the four new cases before their skills existed (the raw results stay out of git; this table is their summary).
The first two rows ran with the CPU at 59 % and other agents building; the last two ran alone, through the
`quiet-machine-battery` lock, with the CPU under 50 %. The one miss in the quiet "after" run is `plan-run`, 1 of 3
runs failed by the judge (it also missed 1 of 3 in the quiet "before" run), so that case is not stable yet. Read it honestly: the "without" arm is the same both times and still moved from 16 to 12, so a few runs of noise
is normal. Two cases (`browser-agent-hard-rules`, `cloud-session-hook`) pass without the plugin too: today's model
already refuses the obvious scam and writes the hook, so those two cases don't yet measure what the skill adds.
The first run (2026-10-03, 7 cases) was 21 of 21 with the plugin and 11 of 21 without; the two runs before it
taught that prompts must carry their own context, or the skills make Claude stop and ask for the project.

## Principles under the skills

- A run, not small batches. The record is written once, at the start and at the end.
- What every product does the same way is copied, not discussed. Only two or three things per
  project are real decisions.
- A rule that must not be forgotten becomes a script that refuses.
- Measure, don't opine. What only a human can judge is written as "to be checked by a human", never
  as done.
- A document points; it never repeats.
- Nothing important lives only in the conversation. If it is not committed, it did not happen.

## License

[Apache License 2.0](LICENSE). If you redistribute this work or build on it, keep the [NOTICE](NOTICE)
file, which carries the author's name.
