// Tests of the SAP slot reservation. They never contact SAP and only use temporary state directories.

import assert from "node:assert/strict"
import { execFileSync, spawn } from "node:child_process"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { after, test } from "node:test"
import { DatabaseSync } from "node:sqlite"
import { pathToFileURL } from "node:url"
import { Worker } from "node:worker_threads"
import { DEFAULT_LEASE_MINUTES, MINUTE, OFFER_MINUTES, SapSlot, type Caller } from "./sap-slot-core.ts"

const root = mkdtempSync(path.join(tmpdir(), "sap-slot-test-"))
after(() => rmSync(root, { recursive: true, force: true }))

const newStateDir = () => mkdtempSync(path.join(root, "state-"))
const caller = (name: string): Caller => ({ worktree: `/worktrees/${name}`, session: `session-${name}` })
const details = (purpose = "pull and ABAP Unit") => ({
  agent: "test",
  branch: "feat/x",
  ref: "#1",
  purpose,
  leaseMinutes: DEFAULT_LEASE_MINUTES,
})
const [a, b, c] = ["a", "b", "c"].map(caller)

/** A store with a clock that the test moves. */
function setup() {
  const clock = { now: Date.UTC(2026, 0, 1) }
  const slot = new SapSlot(newStateDir(), () => clock.now)
  const pass = (minutes: number) => {
    clock.now += minutes * MINUTE
  }
  return { slot, pass }
}

test("the free slot is granted at once and records who holds it for what", () => {
  const { slot } = setup()
  assert.equal(slot.request(a, details("ATC")).result, "held")
  const { holder } = slot.status()
  assert.deepEqual(
    [holder?.worktree, holder?.session, holder?.branch, holder?.ref, holder?.purpose, holder?.expired],
    [a.worktree, a.session, "feat/x", "#1", "ATC", false],
  )
})

test("requests are served in the order they arrived", () => {
  const { slot } = setup()
  slot.request(a, details())
  const second = slot.request(b, details()).reservation!
  const third = slot.request(c, details()).reservation!
  slot.release(a, "base", null)

  assert.equal(slot.poll(third.id).result, "queued")
  assert.equal(slot.request(a, details()).result, "queued", "a new request must not overtake the queue")
  assert.equal(slot.poll(second.id).result, "held")
  slot.release(b, "base", null)
  assert.equal(slot.poll(third.id).result, "held")
})

test("repeating a request keeps the place in the queue and the held slot", () => {
  const { slot } = setup()
  const first = slot.request(a, details()).reservation!
  const second = slot.request(b, details()).reservation!
  slot.request(c, details())
  assert.equal(slot.request(b, details()).reservation!.id, second.id)
  assert.equal(slot.request(a, details()).reservation!.id, first.id)
  assert.deepEqual(slot.status().queue.map((r) => r.worktree), [b.worktree, c.worktree])
})

test("two sessions in one worktree are different holders", () => {
  const { slot } = setup()
  slot.request(a, details())
  const other = { ...a, session: "other" }
  assert.equal(slot.request(other, details()).result, "queued")
  slot.leave(other)
  assert.equal(slot.renew(other).result, "none")
})

test("a restarted session can continue with the reservation id", () => {
  const { slot } = setup()
  const { id } = slot.request(a, details()).reservation!
  const restarted = { ...a, session: "restarted" }
  assert.equal(slot.renew(restarted, id).result, "held")
  assert.equal(slot.release(restarted, "base", null, id).result, "released")
})

test("a request can leave the queue, the holder cannot", () => {
  const { slot } = setup()
  slot.request(a, details())
  slot.request(b, details())
  assert.equal(slot.leave(b).result, "left")
  assert.equal(slot.leave(a).result, "held")
  assert.equal(slot.release(b, "base", null).result, "none")
  assert.equal(slot.status().holder?.worktree, a.worktree)
})

test("release records whether the system is back in its base state", () => {
  const { slot } = setup()
  assert.equal(slot.status().system.baseState, "unknown")
  slot.request(a, details())
  slot.release(a, "not-base", "table ZASIS_X remains")
  slot.request(b, details())
  assert.deepEqual([slot.status().system.baseState, slot.status().system.note], ["not-base", "table ZASIS_X remains"])
  slot.release(b, "base", null)
  assert.equal(slot.status().system.baseState, "base")
})

test("renewing keeps the slot beyond the original lease", () => {
  const { slot, pass } = setup()
  slot.request(a, details())
  const waiting = slot.request(b, details()).reservation!
  for (let i = 0; i < 3; i++) {
    pass(DEFAULT_LEASE_MINUTES - 1)
    assert.equal(slot.renew(a).result, "held")
    assert.equal(slot.poll(waiting.id).result, "queued")
  }
  slot.renew(a, undefined, 120)
  pass(119)
  assert.equal(slot.poll(waiting.id).result, "queued")
})

test("a stale holder is replaced, and both sides are told", () => {
  const { slot, pass } = setup()
  const stale = slot.request(a, details()).reservation!
  const waiting = slot.request(b, details()).reservation!
  pass(DEFAULT_LEASE_MINUTES)
  assert.equal(slot.poll(waiting.id).result, "held")

  const { system, recent } = slot.status()
  assert.equal(system.baseState, "unknown")
  assert.deepEqual([recent[0].id, recent[0].state], [stale.id, "expired"])
  assert.match(recent[0].note!, new RegExp(`taken over by #${waiting.id}`))

  for (const outcome of [slot.renew(a), slot.release(a, "base", null), slot.leave(a)]) {
    assert.equal(outcome.result, "lost")
  }
  assert.equal(slot.status().holder?.id, waiting.id, "the former holder must not end the new reservation")
  const again = slot.request(a, details())
  assert.deepEqual([again.result, again.previousLoss?.id], ["queued", stale.id])
})

test("a late holder keeps the slot as long as nobody took it", () => {
  const { slot, pass } = setup()
  slot.request(a, details())
  pass(DEFAULT_LEASE_MINUTES * 3)
  assert.equal(slot.status().holder?.expired, true)
  assert.equal(slot.renew(a).result, "held")
  assert.equal(slot.request(b, details()).result, "queued")
})

test("an absent request does not block the queue", () => {
  const { slot, pass } = setup()
  slot.request(a, details())
  slot.request(b, details())
  const present = slot.request(c, details()).reservation!
  slot.release(a, "base", null)
  pass(OFFER_MINUTES - 1)
  assert.equal(slot.poll(present.id).result, "queued")
  pass(1)
  assert.equal(slot.poll(present.id).result, "held")
  assert.equal(slot.renew(b).result, "lost")
})

test("the offer period starts again after the holder came back", () => {
  const { slot, pass } = setup()
  slot.request(a, details())
  slot.request(b, details())
  const last = slot.request(c, details()).reservation!
  pass(DEFAULT_LEASE_MINUTES)
  slot.poll(last.id) // b is offered the slot
  slot.renew(a)
  pass(OFFER_MINUTES)
  slot.release(a, "base", null)
  assert.equal(slot.poll(last.id).result, "queued")
  assert.equal(slot.request(b, details()).result, "held")
})

test("revoke ends exactly the named reservation and is visible", () => {
  const { slot } = setup()
  const first = slot.request(a, details()).reservation!
  const second = slot.request(b, details()).reservation!
  assert.equal(slot.revoke(first.id, "session hangs").result, "revoked")
  assert.equal(slot.poll(second.id).result, "held")
  assert.equal(slot.revoke(first.id, "again").result, "none")
  const lost = slot.renew(a)
  assert.deepEqual([lost.result, lost.reservation?.note], ["lost", "session hangs"])
  assert.equal(slot.status().system.baseState, "unknown")
})

test("a state file of another tool version is refused", () => {
  const dir = newStateDir()
  new SapSlot(dir).close()
  const db = new DatabaseSync(path.join(dir, "slot.db"))
  db.exec("PRAGMA user_version = 99")
  db.close()
  assert.throws(() => new SapSlot(dir), /schema version 99/)
})

test("two sessions never hold the slot at the same time under heavy contention", async () => {
  // Every worker takes and releases the slot in a tight loop over its own database
  // connection. The shared counter sees any overlap while it happens.
  const dir = newStateDir()
  const [workers, rounds] = [6, 15]
  const counters = new Int32Array(new SharedArrayBuffer(12)) // [current holders, overlaps, unused]
  const code = `
    const { workerData: w } = require("node:worker_threads")
    import(w.core).then(({ SapSlot }) => {
      const slot = new SapSlot(w.dir)
      const me = { worktree: w.name, session: "" }
      for (let i = 0; i < w.rounds; i++) {
        let outcome = slot.request(me, w.details)
        while (outcome.result === "queued") {
          Atomics.wait(w.counters, 2, 0, 2) // sleeps 2 ms
          outcome = slot.poll(outcome.reservation.id)
        }
        if (outcome.result !== "held") throw new Error("unexpected result " + outcome.result)
        if (Atomics.add(w.counters, 0, 1) !== 0) Atomics.add(w.counters, 1, 1)
        slot.renew(me)
        Atomics.sub(w.counters, 0, 1)
        if (slot.release(me, "base", null).result !== "released") throw new Error("not released")
      }
      slot.close()
    })`
  const core = pathToFileURL(path.resolve("scripts/sap-slot-core.ts")).href
  const threads = Array.from({ length: workers }, (_, i) => {
    const workerData = { core, dir, counters, rounds, name: `w${i}`, details: details() }
    return new Worker(code, { eval: true, workerData })
  })
  try {
    await Promise.all(threads.map((t) => new Promise((resolve, reject) => t.on("error", reject).on("exit", resolve))))
  } finally {
    await Promise.all(threads.map((t) => t.terminate()))
  }
  assert.equal(counters[1], 0)
  const db = new DatabaseSync(path.join(dir, "slot.db"))
  const { grants } = db.prepare("SELECT count(*) AS grants FROM reservations WHERE state = 'released'").get()!
  db.close()
  assert.equal(grants, workers * rounds)
})

// --- command line, in real processes ---

const cli = path.resolve("scripts/sap-slot.ts")
const worktree = path.join(root, "worktree")
execFileSync("git", ["init", "--quiet", "--initial-branch=feat/cli", worktree])

function start(stateDir: string, session: string, ...args: string[]) {
  const child = spawn(process.execPath, [cli, ...args, "--json"], {
    cwd: worktree,
    env: { ...process.env, SAP_SLOT_DIR: stateDir, SAP_SLOT_SESSION: session },
    stdio: ["ignore", "pipe", "pipe"],
  })
  let stdout = ""
  let stderr = ""
  child.stdout.on("data", (chunk) => (stdout += chunk))
  const waiting = new Promise<void>((resolve) => {
    child.stderr.on("data", (chunk) => {
      stderr += chunk
      if (stderr.includes("Waiting as")) resolve()
    })
  })
  const done = new Promise<{ code: number | null; output: any }>((resolve, reject) => {
    child.on("close", (code) => {
      try {
        resolve({ code, output: stdout ? JSON.parse(stdout) : null })
      } catch {
        reject(new Error(`no JSON on stdout: ${stdout}\n${stderr}`))
      }
    })
  })
  return { child, waiting, done }
}

const run = (stateDir: string, session: string, ...args: string[]) => start(stateDir, session, ...args).done
const REQUEST = ["request", "--ref", "#1", "--purpose", "test"]

test("of many simultaneous requests exactly one gets the slot", async () => {
  const dir = newStateDir() // the processes also race to create the database
  const results = await Promise.all(Array.from({ length: 12 }, (_, i) => run(dir, `s${i}`, ...REQUEST)))
  assert.deepEqual(results.map((r) => r.code).sort(), [0, ...Array(11).fill(3)])
  const positions = results.filter((r) => r.code === 3).map((r) => r.output.position)
  assert.deepEqual(positions.sort((x, y) => x - y), Array.from({ length: 11 }, (_, i) => i + 1))
  const { output } = await run(dir, "s0", "status")
  assert.equal(output.status.queue.length, 11)
  assert.equal(output.status.holder.branch, "feat/cli")
})

test("simultaneous waiting requests take turns without overlap, in queue order", async () => {
  const dir = newStateDir()
  await run(dir, "holder", ...REQUEST)
  const names = ["s1", "s2", "s3", "s4"]
  const sessions = names.map(async (name) => {
    assert.equal((await run(dir, name, ...REQUEST, "--wait")).code, 0)
    assert.equal((await run(dir, name, "release", "--base-state", "base")).code, 0)
  })
  const store = new SapSlot(dir)
  while (store.status().queue.length < names.length) await new Promise((resolve) => setTimeout(resolve, 20))
  const order = store.status().queue.map((r) => r.session)
  await run(dir, "holder", "release", "--base-state", "base")
  await Promise.all(sessions)
  const turns = store.status().recent.reverse()
  store.close()
  assert.deepEqual(turns.map((r) => r.session), ["holder", ...order])
  for (let i = 1; i < turns.length; i++) {
    assert.ok(turns[i].grantedAt! >= turns[i - 1].endedAt!, "two sessions held the slot at the same time")
  }
})

test("a killed waiting process keeps its place", async () => {
  const dir = newStateDir()
  await run(dir, "holder", ...REQUEST)
  const { child, waiting, done } = start(dir, "waiter", ...REQUEST, "--wait")
  await waiting
  child.kill("SIGKILL")
  await done
  await run(dir, "later", ...REQUEST)
  const { code, output } = await run(dir, "waiter", ...REQUEST)
  assert.deepEqual([code, output.position], [3, 1])
})

test("exit codes tell an agent what to do", async () => {
  const dir = newStateDir()
  const code = async (session: string, ...args: string[]) => (await run(dir, session, ...args)).code
  assert.equal(await code("a", "status"), 0)
  assert.equal(await code("a", "renew"), 4)
  const { output } = await run(dir, "a", ...REQUEST)
  assert.equal(await code("a", "renew"), 0)
  assert.equal(await code("b", ...REQUEST), 3)
  assert.equal(await code("b", ...REQUEST, "--wait", "--timeout", "0.001"), 3)
  assert.equal(await code("b", "release", "--base-state", "base"), 3)
  assert.equal(await code("a", "leave"), 2)
  assert.equal(await code("b", "revoke", "--id", String(output.reservation.id), "--reason", "test"), 0)
  assert.equal(await code("a", "renew"), 5)
  assert.equal(await code("b", "leave"), 0)
})

test("incomplete commands are refused before they change anything", async () => {
  const dir = newStateDir()
  const wrong = [
    ["request", "--ref", "#1"],
    ["request", "--purpose", "test"],
    [...REQUEST, "--lease", "100000"],
    [...REQUEST, "--timeout", "1"],
    ["release"],
    ["release", "--base-state", "not-base"],
    ["revoke", "--reason", "test"],
    ["status", "--unknown"],
    ["reserve"],
  ]
  const results = await Promise.all(wrong.map((args) => run(dir, "a", ...args)))
  assert.deepEqual(results.map((r) => r.code), wrong.map(() => 2))
  const { output } = await run(dir, "a", "status")
  assert.deepEqual([output.status.holder, output.status.queue, output.status.recent], [null, [], []])
})
