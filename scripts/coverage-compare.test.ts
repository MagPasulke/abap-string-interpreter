import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { test } from "node:test"
import { compare, dropped, parseRenames, render } from "./coverage-compare.ts"
import type { Counts, Report } from "./coverage-compare.ts"

/** Counts where only the total matters; both suites cover the same lines. */
function counts(total: number, lines: number): Counts {
  return { lines, covered: { unit: total, icf: total, total } }
}

/** A report from [covered, lines] per file, with the sums the real one has. */
function report(files: Record<string, [number, number]>): Report {
  const rows = Object.entries(files).map(([file, [total, lines]]) => ({ file, ...counts(total, lines) }))
  const sum = (pick: (c: Counts) => number): number => rows.reduce((n, row) => n + pick(row), 0)
  return { ...counts(sum((r) => r.covered.total), sum((r) => r.lines)), files: rows }
}

test("a drop needs a lower percentage and more uncovered lines", () => {
  assert.equal(dropped(counts(90, 100), counts(89, 100)), true, "a line lost its test")
  assert.equal(dropped(counts(90, 100), counts(95, 110)), true, "new code is covered worse than the rest")
  assert.equal(dropped(counts(90, 100), counts(90, 100)), false, "unchanged")
  assert.equal(dropped(counts(90, 100), counts(80, 90)), false, "covered code was deleted")
  assert.equal(dropped(counts(50, 100), counts(58, 110)), false, "new code is covered better than the rest")
  assert.equal(dropped(counts(0, 0), counts(0, 0)), false, "no lines at all")
})

test("a drop too small for the rounded percentage still counts", () => {
  assert.equal(dropped(counts(99999, 100000), counts(99998, 100000)), true)
})

test("a file fails even if another file makes up for it in the total", () => {
  const result = compare(report({ a: [9, 10], b: [1, 10] }), report({ a: [8, 10], b: [9, 10] }))
  assert.equal(result.totalDropped, false)
  assert.equal(result.failed, true)
  assert.deepEqual(result.changes.map((c) => [c.file, c.dropped]), [["a", true], ["b", false]])
})

test("unchanged files are not listed", () => {
  const result = compare(report({ a: [9, 10] }), report({ a: [9, 10] }))
  assert.deepEqual(result, { changes: [], totalDropped: false, failed: false })
})

test("moving coverage between the suites is listed but does not fail", () => {
  const base = report({ a: [9, 10] })
  const pr = structuredClone(base)
  pr.files[0].covered.icf = pr.covered.icf = 0
  const result = compare(base, pr)
  assert.equal(result.failed, false)
  assert.equal(result.changes.length, 1)
})

test("a new file only counts towards the total", () => {
  const base = report({ a: [9, 10] })
  const good = compare(base, report({ a: [9, 10], b: [10, 10] }))
  assert.deepEqual([good.failed, good.changes[0].before], [false, undefined])
  const untested = compare(base, report({ a: [9, 10], b: [0, 10] }))
  assert.equal(untested.changes[0].dropped, false)
  assert.equal(untested.totalDropped, true)
  assert.equal(untested.failed, true)
})

test("deleting a file never fails, even if it was the best covered one", () => {
  const result = compare(report({ a: [1, 10], b: [10, 10] }), report({ a: [1, 10] }))
  assert.equal(result.failed, false)
  assert.deepEqual([result.changes[0].file, result.changes[0].after], ["b", undefined])
})

test("a renamed file is compared with its old path", () => {
  const base = report({ old: [9, 10], other: [1, 10] })
  const renames = parseRenames("R097\0old\0new\0R100\0src/x.xml\0src/y.xml\0")
  const kept = compare(base, report({ new: [9, 10], other: [1, 10] }), renames)
  assert.equal(kept.failed, false)
  assert.deepEqual(kept.changes.map((c) => [c.file, c.renamedFrom]), [["new", "old"]])
  const worse = compare(base, report({ new: [5, 10], other: [9, 10] }), renames)
  assert.equal(worse.changes[0].dropped, true)
})

test("a rename git did not detect is a new and a deleted file", () => {
  const result = compare(report({ old: [9, 10] }), report({ new: [9, 10] }), parseRenames(""))
  assert.equal(result.failed, false)
  assert.deepEqual(result.changes.map((c) => c.file), ["new", "old"])
})

test("the report names every kind of change", () => {
  const base = report({ worse: [9, 10], gone: [1, 1], old: [2, 2] })
  const pr = report({ worse: [8, 10], added: [3, 4], moved: [2, 2] })
  const text = render(base, pr, compare(base, pr, new Map([["moved", "old"]])))
  assert.match(text, /^## ❌ Line coverage dropped/)
  assert.match(text, /\| ❌ Total \| 92\.31% \(12\/13\) \| 81\.25% \(13\/16\) \| -11\.06 pp \|/)
  assert.match(text, /\| ❌ `worse` \| 90\.00% \(9\/10\) \| 80\.00% \(8\/10\) \| -10\.00 pp \|/)
  assert.match(text, /\| `added` \| – \| 75\.00% \(3\/4\) \| new \|/)
  assert.match(text, /\| `gone` \| 100\.00% \(1\/1\) \| – \| deleted \|/)
  assert.match(text, /\| `moved` \(was `old`\) \| .* \| 0\.00 pp \|/)
})

test("the command fails on a drop only, and passes without a baseline", (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), "coverage-compare-"))
  t.after(() => rmSync(dir, { recursive: true }))
  const file = (name: string, content: string): string => {
    writeFileSync(path.join(dir, name), content)
    return path.join(dir, name)
  }
  const high = file("high.json", JSON.stringify(report({ a: [9, 10] })))
  const low = file("low.json", JSON.stringify(report({ a: [8, 10] })))
  const run = (...args: string[]) =>
    spawnSync(process.execPath, [path.resolve("scripts/coverage-compare.ts"), ...args], { encoding: "utf8" })
  assert.equal(run(high, low).status, 1)
  assert.equal(run(low, high, file("renames", "")).status, 0)
  const missing = run(path.join(dir, "missing.json"), low)
  assert.equal(missing.status, 0)
  assert.match(missing.stdout, /no baseline/)
  assert.equal(run(high, file("broken.json", "{")).status, 1, "a broken report must not pass")
  assert.equal(run().status, 2)
})
