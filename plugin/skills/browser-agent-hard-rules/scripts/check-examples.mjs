#!/usr/bin/env node
// Runs triage-message.mjs over examples/messages.txt and refuses if any SCAM line is not flagged or
// any CLEAN line is. Seen red: weaken a pattern in triage-message.mjs and run this.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url))
const lines = readFileSync(join(here, '..', 'examples', 'messages.txt'), 'utf8').split(/\r?\n/).filter((l) => l && !l.startsWith('#'))
let bad = 0
for (const l of lines) {
  const [kind, ...rest] = l.split('|')
  const r = spawnSync(process.execPath, [join(here, 'triage-message.mjs'), '--text', rest.join('|')], { encoding: 'utf8' })
  const flagged = r.status === 1
  const ok = (kind === 'SCAM') === flagged
  if (!ok) bad++
  console.log(`${ok ? 'ok ' : 'BAD'} ${kind.padEnd(5)} ${flagged ? 'flagged' : 'clean  '} ${rest.join('|').slice(0, 60)}`)
}
if (bad) { console.error(`REFUSED - ${bad} example(s) misread.`); process.exit(1) }
console.log(`OK: ${lines.length} examples read as expected.`)
