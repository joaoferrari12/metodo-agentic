#!/usr/bin/env node
//
// Lists the git worktrees of a repository and flags the ones somebody forgot.
//
// WHY THIS EXISTS. Builders that each work in their own worktree leave a folder and a branch behind
// when they finish. Nothing removes them, and the list only grows: an old worktree is clutter at best
// and, at worst, a stale copy of the code that a later session edits by mistake. The rule "clean up
// after yourself" depends on remembering, so this script reads the list and says what is left.
//
// Flags:
//   MERGED   everything on the branch is already in the main branch (merged, or never used): it can go.
//   STALE    not merged, and the last commit is older than --days (default 3): finish it or drop it.
//   DIRTY    uncommitted changes inside it: somebody's work exists only on disk.
//
// Run:  node worktrees.mjs [--repo <path>] [--main main] [--days 3] [--now 2026-03-04T12:00]
// Exit: 0 nothing flagged, 1 something flagged (all printed), 2 could not read the repository.
// Read-only: it never removes anything; removing is a decision (`git worktree remove <path>`).
// No dependencies, on purpose.

import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'

const args = process.argv.slice(2)
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d)
const repo = resolve(opt('--repo', '.'))
const main = opt('--main', 'main')
const days = Number(opt('--days', '3'))
const now = opt('--now') ? new Date(opt('--now')) : new Date()

const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
let list
try { list = git(repo, 'worktree', 'list', '--porcelain') } catch (e) {
  console.error(`REFUSED - cannot read worktrees in ${repo}: ${String(e.stderr || e.message).trim()}`)
  process.exit(2)
}
try { git(repo, 'rev-parse', '--verify', main) } catch {
  console.error(`REFUSED - no branch "${main}" here; pass --main <name>.`)
  process.exit(2)
}

const trees = list.split(/\n\n+/).map((b) => {
  const t = {}
  for (const l of b.split('\n')) {
    const [k, ...v] = l.split(' ')
    t[k] = v.join(' ')
  }
  return t
}).filter((t) => t.worktree)

const rows = []
trees.forEach((t, i) => {
  if (i === 0) return // the primary checkout is not a builder's
  const branch = (t.branch || '').replace('refs/heads/', '') || '(detached)'
  const flags = []
  let ageD = NaN
  try { ageD = (now - new Date(Number(git(t.worktree, 'log', '-1', '--format=%ct')) * 1000)) / 864e5 } catch {}
  const ahead = Number(git(repo, 'rev-list', '--count', `${main}..${t.HEAD}`))
  const dirty = git(t.worktree, 'status', '--porcelain') !== ''
  if (ahead === 0) flags.push('MERGED')
  else if (ageD > days) flags.push('STALE')
  if (dirty) flags.push('DIRTY')
  rows.push({ path: t.worktree, branch, ahead, ageD, flags })
})

if (rows.length === 0) { console.log('No builder worktrees open.'); process.exit(0) }
for (const r of rows) {
  console.log(`${(r.flags.join(',') || 'ok').padEnd(14)} ${r.branch.padEnd(28)} +${r.ahead} commits  last ${Number.isNaN(r.ageD) ? '?' : r.ageD.toFixed(1)} d  ${r.path}`)
}
const flagged = rows.filter((r) => r.flags.length)
if (flagged.length) {
  console.error(`\n${flagged.length} of ${rows.length} worktrees need a decision (finish, merge, or: git worktree remove <path>).`)
  process.exit(1)
}
console.log(`\nOK: ${rows.length} worktrees open, none forgotten.`)
