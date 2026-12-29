// Coverage ratchet: compares two coverage.json files written by
// scripts/coverage-report.ts and fails when a file or the total lost coverage.
//
// Only the "total" column (Unit and ICF together) can fail. Moving a check from
// one suite to the other is not a loss.
//
// Coverage dropped when the percentage fell AND more lines are uncovered than
// before. The percentage alone would punish deleting covered code: 90 of 100
// lines becoming 80 of 90 is a lower percentage, but no line lost its test.
//
// Run:
//   node scripts/coverage-compare.ts <base.json> <pr.json> [<renames>]
//
// <base.json> may be missing: the check then passes with a warning.
// <renames> is the output of `git diff --name-status -z --diff-filter=R`.
//
// Prints the Markdown report to stdout. Exit code 1 = coverage dropped.

import { existsSync, readFileSync } from "node:fs"
import path from "node:path"

/** Covered lines per suite, plus "total" for the union of all suites. */
export interface Covered {
  unit: number
  icf: number
  total: number
}

/** Line counts of one ABAP file or of all files together. */
export interface Counts {
  /** Number of ABAP lines that count for coverage */
  lines: number
  /** How many of them ran */
  covered: Covered
}

/** The content of coverage.json. */
export interface Report extends Counts {
  /** Counts per ABAP file; `file` is the repository-relative path */
  files: (Counts & { file: string })[]
}

/** An ABAP file whose counts differ between the two reports. */
export interface Change {
  file: string
  /** Path in the base report if the file was renamed */
  renamedFrom?: string
  /** Counts in the base report; missing for a new file */
  before?: Counts
  /** Counts in the PR report; missing for a deleted file */
  after?: Counts
  /** Whether this file fails the check */
  dropped: boolean
}

/** The result of comparing two reports. */
export interface Comparison {
  changes: Change[]
  /** Whether the total fails the check */
  totalDropped: boolean
  /** Whether the check fails at all */
  failed: boolean
}

/**
 * Decides whether coverage was lost, see the file header for the rule.
 * Works on line counts, so that rounding can neither hide nor invent a drop.
 *
 * @param before - Counts in the base report
 * @param after - Counts in the PR report
 * @returns `true` if the percentage fell and more lines are uncovered
 */
export function dropped(before: Counts, after: Counts): boolean {
  const lowerShare = after.covered.total * before.lines < before.covered.total * after.lines
  return lowerShare && after.lines - after.covered.total > before.lines - before.covered.total
}

/**
 * Compares two coverage reports.
 *
 * New and deleted files have no counterpart and only count towards the total.
 *
 * @param base - Report of the commit on main
 * @param pr - Report of the pull request
 * @param renames - Old path per new path of the files the pull request renamed
 * @returns All files with different counts, and whether the check fails
 */
export function compare(base: Report, pr: Report, renames = new Map<string, string>()): Comparison {
  const old = new Map(base.files.map((f) => [f.file, f]))
  const changes: Change[] = []
  for (const after of pr.files) {
    const renamedFrom = old.has(after.file) ? undefined : renames.get(after.file)
    const before = old.get(renamedFrom ?? after.file)
    if (before) old.delete(before.file)
    const same = before && before.lines === after.lines
      && (["unit", "icf", "total"] as const).every((k) => before.covered[k] === after.covered[k])
    if (same && !renamedFrom) continue
    changes.push({
      file: after.file,
      renamedFrom: before && renamedFrom,
      before,
      after,
      dropped: before !== undefined && dropped(before, after),
    })
  }
  for (const before of old.values()) changes.push({ file: before.file, before, dropped: false })
  changes.sort((a, b) => Number(b.dropped) - Number(a.dropped) || (a.file < b.file ? -1 : 1))
  const totalDropped = dropped(base, pr)
  return { changes, totalDropped, failed: totalDropped || changes.some((c) => c.dropped) }
}

/**
 * Parses the renames of a pull request.
 *
 * @param text - Output of `git diff --name-status -z --diff-filter=R`:
 *               status, old path and new path, each terminated by NUL
 * @returns Old path per new path
 */
export function parseRenames(text: string): Map<string, string> {
  const fields = text.split("\0")
  const renames = new Map<string, string>()
  for (let i = 0; i + 2 < fields.length; i += 3) renames.set(fields[i + 2], fields[i + 1])
  return renames
}

/** Percentage from 0 to 100; 100 if there are no lines. */
function pct(counts: Counts, column: keyof Covered): number {
  return counts.lines ? (100 * counts.covered[column]) / counts.lines : 100
}

/** Formats counts as e.g. "84.31% (43/51)", or a dash if there are none. */
function cell(counts: Counts | undefined, column: keyof Covered): string {
  return counts ? `${pct(counts, column).toFixed(2)}% (${counts.covered[column]}/${counts.lines})` : "–"
}

/** Formats the change between two counts in percentage points. */
function delta(before: Counts, after: Counts, column: keyof Covered): string {
  const change = pct(after, column) - pct(before, column)
  return `${change > 0 ? "+" : ""}${change.toFixed(2)} pp`
}

/**
 * Renders a comparison as Markdown for the job summary and the PR comment.
 *
 * @param base - Report of the commit on main, or `undefined` if there is none
 * @param pr - Report of the pull request
 * @param result - The comparison of both; ignored without a base report
 * @returns The Markdown text
 */
export function render(base: Report | undefined, pr: Report, result?: Comparison): string {
  if (!base || !result) {
    return [
      "## ⚠️ Line coverage: no baseline", "",
      `No coverage report of \`main\` is available, so nothing was compared. This pull request: ${cell(pr, "total")}.`,
      "Re-run the coverage workflow on `main`, then this one, to get a comparison.", "",
    ].join("\n")
  }
  const lines = [
    `## ${result.failed ? "❌ Line coverage dropped" : "✅ Line coverage did not drop"}`, "",
    "| All files | `main` | PR | Δ |", "|---|---:|---:|---:|",
  ]
  for (const [column, title] of [["unit", "Unit"], ["icf", "ICF"], ["total", "Total"]] as const) {
    const mark = column === "total" && result.totalDropped ? "❌ " : ""
    lines.push(`| ${mark}${title} | ${cell(base, column)} | ${cell(pr, column)} | ${delta(base, pr, column)} |`)
  }
  lines.push("")
  if (!result.changes.length) {
    lines.push("No file changed its coverage.", "")
    return lines.join("\n")
  }
  lines.push("| Changed file (Unit and ICF together) | `main` | PR | Δ |", "|---|---:|---:|---:|")
  for (const c of result.changes) {
    const name = `${c.dropped ? "❌ " : ""}\`${c.file}\`${c.renamedFrom ? ` (was \`${c.renamedFrom}\`)` : ""}`
    const change = !c.before ? "new" : !c.after ? "deleted" : delta(c.before, c.after, "total")
    lines.push(`| ${name} | ${cell(c.before, "total")} | ${cell(c.after, "total")} | ${change} |`)
  }
  lines.push("")
  if (result.failed) {
    lines.push("❌ = lower percentage and more uncovered lines than on `main`. "
      + "List them with `npm run unit && npm run coverage -- --detail <file>`.", "")
  }
  return lines.join("\n")
}

// not import.meta.main: tsc treats this file as CommonJS
if (path.basename(process.argv[1] ?? "") === "coverage-compare.ts") {
  const [basePath, prPath, renamesPath] = process.argv.slice(2)
  if (!basePath || !prPath) {
    console.error("Usage: node scripts/coverage-compare.ts <base.json> <pr.json> [<renames>]")
    process.exit(2)
  }
  const read = (file: string): Report => JSON.parse(readFileSync(file, "utf8")) as Report
  const pr = read(prPath)
  if (existsSync(basePath)) {
    const base = read(basePath)
    const result = compare(base, pr, parseRenames(renamesPath ? readFileSync(renamesPath, "utf8") : ""))
    console.log(render(base, pr, result))
    if (result.failed) process.exitCode = 1
  } else {
    console.log(render(undefined, pr))
  }
}
