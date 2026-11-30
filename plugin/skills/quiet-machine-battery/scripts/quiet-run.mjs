#!/usr/bin/env node
//
// Runs a test battery only when the machine is quiet, and never next to another battery.
//
// WHY THIS EXISTS. Two browser batteries on one PC started minutes apart. The second one failed with
// timeouts and "Execution context was destroyed" on screens nobody had touched; run alone later, it
// passed. The failure was the load (and a dev server reloading), not the code. The rule "do not run
// two batteries at once" depends on remembering, and a red result caused by load looks exactly like
// a red result caused by a bug. So the rule is a script.
//
//   1. LOCK. Every battery declares itself in one lock file (pid, name, start time). If the file names
//      a process that is still alive, this run REFUSES (exit 3), or waits for it with --wait-lock.
//      A lock whose process is dead, or older than --lock-max-hours, is stale and is removed.
//   2. QUIET. It samples CPU use until it stays under --max-busy percent for --calm samples in a row
//      (so a single dip does not count). If that does not happen within --wait-seconds it REFUSES
//      (exit 4): a battery on a busy machine produces numbers nobody can read.
//   3. RUN, then release the lock, whatever happens (also on Ctrl+C).
//   4. With --rerun-on-fail: a failed run is repeated ONCE, alone, after the machine is quiet again.
//      Fail then pass is reported as "UNSTABLE under load or by timing: not green, not a bug yet"; the
//      first result is never silently replaced by the second.
//
// Run:  node quiet-run.mjs --lock <file> --name <battery> [--max-busy 30] [--calm 3] [--wait-seconds 600]
//                          [--wait-lock] [--rerun-on-fail] -- <command> [args...]
// Exit: the command's own exit code; 3 another battery is alive; 4 the machine never got quiet;
//       5 failed, then passed on the rerun (unstable); 2 bad usage.
// No dependencies, on purpose.

import { spawn } from 'node:child_process'
import { cpus } from 'node:os'
import { existsSync, readFileSync, writeFileSync, unlinkSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

const argv = process.argv.slice(2)
const dd = argv.indexOf('--')
const flags = dd === -1 ? argv : argv.slice(0, dd)
const cmd = dd === -1 ? [] : argv.slice(dd + 1)
const opt = (n, d) => (flags.includes(n) ? flags[flags.indexOf(n) + 1] : d)
const has = (n) => flags.includes(n)

const lockPath = opt('--lock') && resolve(opt('--lock'))
const name = opt('--name', 'battery')
const maxBusy = Number(opt('--max-busy', '30'))
const calm = Number(opt('--calm', '3'))
const waitS = Number(opt('--wait-seconds', '600'))
const lockMaxH = Number(opt('--lock-max-hours', '6'))
if (!lockPath || cmd.length === 0) {
  console.error('usage: quiet-run.mjs --lock <file> --name <battery> [--max-busy 30] [--calm 3] [--wait-seconds 600] [--wait-lock] [--rerun-on-fail] -- <command> [args...]')
  process.exit(2)
}

const log = (m) => console.error(`[quiet-run ${new Date().toISOString().slice(11, 19)}] ${m}`)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const alive = (pid) => { try { process.kill(pid, 0); return true } catch (e) { return e.code === 'EPERM' } }

const snap = () => cpus().reduce((a, c) => { const t = c.times; a.idle += t.idle; a.total += t.user + t.nice + t.sys + t.idle + t.irq; return a }, { idle: 0, total: 0 })
async function busyPct(ms = 1000) {
  const a = snap(); await sleep(ms); const b = snap()
  const total = b.total - a.total
  return total <= 0 ? 0 : 100 * (1 - (b.idle - a.idle) / total)
}

function readLock() {
  if (!existsSync(lockPath)) return null
  try { return JSON.parse(readFileSync(lockPath, 'utf8')) } catch { return { pid: -1, name: '?', startedAt: 0 } }
}
function holder() {
  const l = readLock()
  if (!l) return null
  const ageH = (Date.now() - l.startedAt) / 36e5
  if (!alive(l.pid) || ageH > lockMaxH) { log(`stale lock removed (${l.name}, pid ${l.pid}, ${ageH.toFixed(1)} h old)`); try { unlinkSync(lockPath) } catch {} return null }
  return l
}
function release() { const l = readLock(); if (l && l.pid === process.pid) { try { unlinkSync(lockPath) } catch {} } }
process.on('SIGINT', () => { release(); process.exit(130) })
process.on('SIGTERM', () => { release(); process.exit(143) })

async function takeLock() {
  const deadline = Date.now() + waitS * 1000
  for (;;) {
    const h = holder()
    if (!h) break
    if (!has('--wait-lock') || Date.now() > deadline) {
      log(`REFUSED - another battery is alive: "${h.name}" (pid ${h.pid}) since ${new Date(h.startedAt).toISOString()}. Not starting "${name}" next to it.`)
      process.exit(3)
    }
    log(`waiting for "${h.name}" (pid ${h.pid}) to finish`)
    await sleep(5000)
  }
  mkdirSync(dirname(lockPath), { recursive: true })
  writeFileSync(lockPath, JSON.stringify({ pid: process.pid, name, startedAt: Date.now() }), { flag: 'wx' })
}

async function waitQuiet() {
  const deadline = Date.now() + waitS * 1000
  let ok = 0, last = 0
  while (ok < calm) {
    last = await busyPct()
    ok = last <= maxBusy ? ok + 1 : 0
    if (ok >= calm) break
    if (Date.now() > deadline) {
      log(`REFUSED - the machine never got quiet: ${last.toFixed(0)}% busy, wanted <= ${maxBusy}% for ${calm} samples in a row, waited ${waitS} s. Close what is running or raise --max-busy on purpose.`)
      release(); process.exit(4)
    }
  }
  log(`machine quiet: ${last.toFixed(0)}% busy (limit ${maxBusy}%)`)
  return last
}

const runOnce = () => new Promise((res) => {
  // On Windows a bare name (claude, npm, tsx) is usually a .cmd/.ps1 shim, not an .exe, and spawn() without a
  // shell cannot start it (ENOENT). So npm and friends, and any bare name with no .exe/.com on PATH, go through
  // the shell; everything else starts directly, so arguments keep their quoting.
  const exeOnPath = (n) => (process.env.PATH || '').split(';').some((d) => d && ['.exe', '.com'].some((x) => existsSync(`${d}\\${n}${x}`)))
  const shim = process.platform === 'win32' &&
    (/^(npm|npx|pnpm|yarn)$|\.(cmd|bat)$/i.test(cmd[0]) || (!/[\\/.]/.test(cmd[0]) && !exeOnPath(cmd[0])))
  const q = (a) => (/[\s"]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a)
  const p = shim ? spawn(cmd.map(q).join(' '), { stdio: 'inherit', shell: true }) : spawn(cmd[0], cmd.slice(1), { stdio: 'inherit' })
  p.on('exit', (code, sig) => res(code ?? (sig ? 1 : 1)))
  p.on('error', (e) => { log(`could not start: ${e.message}`); res(127) })
})

await takeLock()
try {
  await waitQuiet()
  log(`starting "${name}": ${cmd.join(' ')}`)
  let code = await runOnce()
  if (code !== 0 && has('--rerun-on-fail')) {
    log(`FAILED (exit ${code}). Rerunning once, alone, when the machine is quiet. The first result stays on record.`)
    await waitQuiet()
    const again = await runOnce()
    if (again === 0) { log('UNSTABLE: failed first, passed alone on the rerun. Not green, not yet a bug: log it as unstable (load or timing) and look at the load.'); code = 5 }
    else log(`FAILED AGAIN (exit ${again}) on a quiet machine: now it is more likely the code.`)
    if (again !== 0) code = again
  }
  release()
  process.exit(code)
} catch (e) {
  release(); console.error(e); process.exit(1)
}
