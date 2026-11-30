#!/usr/bin/env node
//
// Reads the shared board of a multi-session run and refuses when it shows a collision or a silence.
//
// WHY THIS EXISTS. Several agent sessions share one machine. The board is the only channel between
// them, so the board itself has to be checked: two sessions that claim the same repository are a
// collision waiting to happen, and a session whose last line says DOING hours ago is either stuck
// waiting for an approval or dead. Neither shows up unless something looks.
//
// Board format (see templates/board.md):
//   ## Session: <name>
//   Owns: <repo>, <repo>            (what this session may write to; "none" is allowed)
//   - 2026-03-04 10:12 DOING text   (states: DONE, DOING, BLOCKED, NEEDS-HUMAN)
//
// Run:  node board-check.mjs --board board.md [--stale-hours 2] [--now 2026-03-04T12:00]
// Exit: 0 clean, 1 something to act on (every finding printed), 2 the board could not be read.
// No dependencies, on purpose.

import { readFileSync, existsSync } from 'node:fs'

const args = process.argv.slice(2)
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d)
const boardPath = opt('--board')
const staleH = Number(opt('--stale-hours', '2'))
const now = opt('--now') ? new Date(opt('--now')) : new Date()

if (!boardPath || !existsSync(boardPath)) {
  console.error('REFUSED - give --board <file>; the file must exist (a check with no input is not a check).')
  process.exit(2)
}
const STATES = new Set(['DONE', 'DOING', 'BLOCKED', 'NEEDS-HUMAN'])
const sessions = []
let cur = null
for (const raw of readFileSync(boardPath, 'utf8').split(/\r?\n/)) {
  const h = raw.match(/^##\s+Session:\s*(.+?)\s*$/i)
  if (h) { cur = { name: h[1], owns: null, entries: [], bad: [] }; sessions.push(cur); continue }
  if (/^##\s/.test(raw)) { cur = null; continue }
  if (!cur) continue
  const o = raw.match(/^Owns:\s*(.+)$/i)
  if (o) { cur.owns = o[1].split(',').map((s) => s.trim().toLowerCase()).filter((s) => s && s !== 'none'); continue }
  const e = raw.match(/^-\s+(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})\s+([A-Z-]+)\s+(.*)$/)
  if (e) {
    if (!STATES.has(e[3])) cur.bad.push(`unknown state "${e[3]}"`)
    else cur.entries.push({ at: new Date(`${e[1]}T${e[2]}`), state: e[3], text: e[4] })
  }
}
if (sessions.length === 0) { console.error('REFUSED - no "## Session: <name>" sections found.'); process.exit(2) }

const findings = []
const owner = new Map()
for (const s of sessions) {
  if (s.owns === null) findings.push(`${s.name}: no "Owns:" line, so nobody can tell what it may touch`)
  for (const r of s.owns || []) {
    if (owner.has(r)) findings.push(`COLLISION: "${r}" is owned by both ${owner.get(r)} and ${s.name}`)
    else owner.set(r, s.name)
  }
  for (const b of s.bad) findings.push(`${s.name}: ${b}`)
  const last = s.entries.at(-1)
  if (!last) { findings.push(`${s.name}: no entries yet`); continue }
  const hours = (now - last.at) / 36e5
  if (last.state === 'DOING' && hours > staleH) findings.push(`SILENT: ${s.name} said DOING ${hours.toFixed(1)} h ago ("${last.text.slice(0, 50)}"); waiting for an approval, or dead`)
  if (last.state === 'NEEDS-HUMAN') findings.push(`HUMAN: ${s.name} waits for you: ${last.text}`)
  if (last.state === 'BLOCKED') findings.push(`BLOCKED: ${s.name}: ${last.text}`)
}
console.log('session'.padEnd(14) + 'last line'.padEnd(18) + 'state'.padEnd(13) + 'owns')
for (const s of sessions) {
  const l = s.entries.at(-1)
  console.log(s.name.padEnd(14) + (l ? l.at.toISOString().slice(0, 16).replace('T', ' ') : '-').padEnd(18) + (l ? l.state : '-').padEnd(13) + (s.owns || []).join(', '))
}
if (findings.length) { console.error('\n' + findings.map((f) => `- ${f}`).join('\n')); process.exit(1) }
console.log('\nOK: no collision, no silence, nobody waiting.')
