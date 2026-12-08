// Line coverage of the ABAP sources in src/, per file.
//
// Adapted from abap2UI5's .github/scripts/coverage-report.mjs
// (https://github.com/abap2UI5/abap2UI5, MIT License, Copyright (c) abap2UI5
// contributors); the downport handling of the original is not needed here,
// because ZASIS transpiles src/ directly.
//
// How it works: `npm run unit` transpiles src/ to JavaScript (output/), and the
// transpiler writes a source map per file that points back at the .abap file.
// This script runs the transpiled ABAP Unit tests and the ICF shim integration
// tests with NODE_V8_COVERAGE, i.e. V8's own execution counters, and maps the
// executed JavaScript lines back to ABAP lines through those source maps.
//
// Why not c8: c8 maps through v8-to-istanbul, which over-reports with the maps
// @abaplint/transpiler-cli writes - e.g. zasis_cl_ev_producer_resolver at 100%
// although the unit tests only ever call a mock of it. In V8's raw data a
// function that never ran has count 0 over its whole range, and a block that
// never ran inside a function that did has a zero-count range of its own.
//
// A "line" is an ABAP line the source map names: declarations and comments
// have no mapping and are not counted. An ABAP line is covered when ANY
// JavaScript line mapped to it ran. Files of src/ that no test loads at all
// are listed with 0%, test classes are not counted.
//
// It is a report, not a gate: the useful question is which file is low and
// whether that matters.
//
// Run:
//   npm run unit                                  (builds output/ first)
//   npm run coverage                              table per file
//   npm run coverage -- --detail src/bo/zasis_cl_interpreter.clas.abap
//                                                 uncovered lines of one file
//
// Writes coverage/coverage.md (Markdown table) and coverage/coverage.json.

import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"
import path from "node:path"

const ROOT = process.cwd()
const OUTPUT_DIR = "output/project"
const REPORT_DIR = "coverage"
const V8_DIR = `${REPORT_DIR}/v8`

interface Suite {
  name: string
  args: string[]
}

const SUITES: Suite[] = [
  { name: "unit", args: ["output/index.mjs"] },
  { name: "icf", args: ["--test", "__test/integration/icf.test.mjs"] },
]

interface V8Range {
  startOffset: number
  endOffset: number
  count: number
}

interface V8Function {
  functionName: string
  ranges: V8Range[]
}

interface V8Script {
  url: string
  functions: V8Function[]
}

interface FileCoverage {
  /** ABAP lines the source map names */
  lines: Set<number>
  /** covered ABAP lines per suite */
  hot: Map<string, Set<number>>
}

interface Row {
  source: string
  total: number
  covered: Record<string, number>
  missing: number[]
}

/* ---- run the suites -------------------------------------------------------- */

if (!existsSync("output/index.mjs")) {
  console.error("output/index.mjs is not built.\n\nRun:  npm run unit")
  process.exit(1)
}

const detailArg = ((): string | null => {
  const i = process.argv.indexOf("--detail")
  return i === -1 ? null : process.argv[i + 1] ?? null
})()

rmSync(REPORT_DIR, { recursive: true, force: true })
for (const suite of SUITES) {
  const dir = path.resolve(V8_DIR, suite.name)
  mkdirSync(dir, { recursive: true })
  const run = spawnSync(process.execPath, suite.args, {
    stdio: ["ignore", "ignore", "inherit"],
    env: { ...process.env, NODE_V8_COVERAGE: dir },
  })
  if (run.status !== 0) {
    console.error(`the ${suite.name} suite failed - fix that first`)
    process.exit(run.status ?? 1)
  }
}

/* ---- the source map: JS line -> ABAP lines --------------------------------- */

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"

/** The "mappings" of a v3 source map, decoded to one array per generated line
 *  holding the original line (1-based) of every segment on it. Every field is
 *  a delta to the previous segment's; only the original line is accumulated. */
function decodeMappings(mappings: string): number[][] {
  const lines: number[][] = []
  let origLine = 0
  for (const line of mappings.split(";")) {
    const out: number[] = []
    for (const seg of line.split(",")) {
      if (!seg) continue
      const fields: number[] = []
      let shift = 0
      let value = 0
      for (const ch of seg) {
        const digit = B64.indexOf(ch)
        value += (digit & 31) << shift
        if (digit & 32) {
          shift += 5
        } else {
          fields.push(value & 1 ? -(value >> 1) : value >> 1)
          shift = 0
          value = 0
        }
      }
      if (fields.length > 2) {
        origLine += fields[2]
        out.push(origLine + 1)
      }
    }
    lines.push(out)
  }
  return lines
}

/** JS lines that carry code: false for blank lines and for the one-line
 *  instance wrapper the transpiler emits for every static method
 *  (`async m(INPUT) { return cls.m(INPUT); }`). The wrapper maps onto the
 *  METHOD line but never runs when callers use the static, so it does not vote. */
function codeLines(source: string): boolean[] {
  const lines = source.split("\n")
  const code = lines.map((line) => line.trim() !== "")
  lines.forEach((line, i) => {
    if (/^\s+async [a-z0-9_$]+\(INPUT\) \{$/.test(line)
      && /^\s+return [a-z0-9_]+\.[a-z0-9_$]+\(INPUT\);$/.test(lines[i + 1] ?? "")
      && /^\s+\}$/.test(lines[i + 2] ?? "")) {
      code[i] = false
      code[i + 1] = false
      code[i + 2] = false
    }
  })
  return code
}

/** Which JS lines ran. V8's ranges nest (a function, blocks inside it,
 *  functions inside those), so they are applied from the widest to the
 *  narrowest and the innermost range decides a character's count. A line ran
 *  when any non-blank character of it is not in a zero-count range. */
function hotLines(source: string, functions: V8Function[]): boolean[] {
  const ranges: V8Range[] = []
  for (const fn of functions) for (const range of fn.ranges) ranges.push(range)
  ranges.sort((a, b) => (b.endOffset - b.startOffset) - (a.endOffset - a.startOffset))
  const cold = new Uint8Array(source.length)
  for (const range of ranges) cold.fill(range.count === 0 ? 1 : 0, range.startOffset, range.endOffset)
  const hot: boolean[] = []
  let offset = 0
  for (const line of source.split("\n")) {
    const end = offset + line.length
    let ran = false
    for (let k = offset; k < end; k++) {
      if (source[k] === " " || source[k] === "\t" || source[k] === "\r") continue
      if (!cold[k]) { ran = true; break }
    }
    hot.push(ran)
    offset = end + 1
  }
  return hot
}

/* ---- the universe: every mapped ABAP line of src/ -------------------------- */

interface Module {
  abap: string
  source: string
  mapped: number[][]
  code: boolean[]
}

/** transpiled module path -> its ABAP file and decoded map */
const modules = new Map<string, Module>()
const files = new Map<string, FileCoverage>()

for (const name of readdirSync(OUTPUT_DIR)) {
  if (!name.endsWith(".mjs")) continue
  const jsPath = path.resolve(OUTPUT_DIR, name)
  const mapPath = `${jsPath}.map`
  if (!existsSync(mapPath)) continue
  const map = JSON.parse(readFileSync(mapPath, "utf8")) as { sources?: string[], mappings: string }
  if (!map.sources || map.sources.length !== 1) continue
  const abap = path.relative(ROOT, path.resolve(path.dirname(jsPath), map.sources[0])).split(path.sep).join("/")
  if (!abap.startsWith("src/") || abap.includes(".testclasses.")) continue
  const source = readFileSync(jsPath, "utf8")
  const module: Module = { abap, source, mapped: decodeMappings(map.mappings), code: codeLines(source) }
  modules.set(jsPath, module)
  const file = files.get(abap) ?? { lines: new Set<number>(), hot: new Map<string, Set<number>>() }
  module.mapped.forEach((abapLines, jsLine) => {
    if (module.code[jsLine]) for (const l of abapLines) file.lines.add(l)
  })
  files.set(abap, file)
}

/* ---- the measurement: which of them ran, per suite ------------------------- */

for (const suite of SUITES) {
  // a module reported by more than one process: a range that ran anywhere ran
  const scripts = new Map<string, V8Script[]>()
  const dir = path.join(V8_DIR, suite.name)
  for (const name of readdirSync(dir)) {
    const json = JSON.parse(readFileSync(path.join(dir, name), "utf8")) as { result: V8Script[] }
    for (const script of json.result) {
      if (!script.url.startsWith("file://")) continue
      const jsPath = fileURLToPath(script.url)
      if (!modules.has(jsPath)) continue
      scripts.set(jsPath, [...(scripts.get(jsPath) ?? []), script])
    }
  }
  for (const [jsPath, reports] of scripts) {
    const module = modules.get(jsPath)
    const file = module ? files.get(module.abap) : undefined
    if (!module || !file) continue
    const hot = file.hot.get(suite.name) ?? new Set<number>()
    for (const report of reports) {
      const ran = hotLines(module.source, report.functions)
      module.mapped.forEach((abapLines, jsLine) => {
        if (!module.code[jsLine] || !ran[jsLine]) return
        for (const l of abapLines) hot.add(l)
      })
    }
    file.hot.set(suite.name, hot)
  }
}

/* ---- the report ------------------------------------------------------------ */

const COLUMNS = [...SUITES.map((s) => s.name), "total"]

const rows: Row[] = []
for (const [source, file] of files) {
  if (file.lines.size === 0) continue
  const all = new Set<number>()
  const covered: Record<string, number> = {}
  for (const suite of SUITES) {
    const hot = file.hot.get(suite.name) ?? new Set<number>()
    covered[suite.name] = hot.size
    for (const l of hot) all.add(l)
  }
  covered.total = all.size
  const missing = [...file.lines].filter((l) => !all.has(l)).sort((a, b) => a - b)
  rows.push({ source, total: file.lines.size, covered, missing })
}

const pct = (covered: number, total: number): number => (total ? (100 * covered) / total : 100)
const fmt = (value: number): string => `${value.toFixed(1)}%`

if (detailArg) {
  detail(detailArg)
  process.exit(0)
}

rows.sort((a, b) => pct(a.covered.total, a.total) - pct(b.covered.total, b.total) || b.total - a.total)

const sums: Record<string, number> = {}
let lines = 0
for (const row of rows) {
  lines += row.total
  for (const col of COLUMNS) sums[col] = (sums[col] ?? 0) + row.covered[col]
}

// console
console.log("Lines of src/ covered by the tests, least covered first:\n")
console.log(`${COLUMNS.map((c) => c.padStart(7)).join("  ")}  ${"lines".padStart(5)}  file`)
for (const row of rows) {
  const cells = COLUMNS.map((c) => fmt(pct(row.covered[c], row.total)).padStart(7))
  console.log(`${cells.join("  ")}  ${String(row.total).padStart(5)}  ${row.source}`)
}
const totals = COLUMNS.map((c) => `${c} ${fmt(pct(sums[c], lines))} (${sums[c]}/${lines})`)
console.log(`\n${totals.join(", ")} - ${rows.length} files`)

// markdown, for the job summary
const md = [
  "| File | Lines | Unit | ICF | Total |",
  "|---|---:|---:|---:|---:|",
  ...rows.map((row) => `| \`${row.source}\` | ${row.total} | ${COLUMNS.map((c) => fmt(pct(row.covered[c], row.total))).join(" | ")} |`),
  `| **All ${rows.length} files** | **${lines}** | ${COLUMNS.map((c) => `**${fmt(pct(sums[c], lines))}**`).join(" | ")} |`,
]
writeFileSync(`${REPORT_DIR}/coverage.md`, `${md.join("\n")}\n`)

// json, for later comparisons
writeFileSync(`${REPORT_DIR}/coverage.json`, `${JSON.stringify({
  lines,
  covered: sums,
  files: rows.map((row) => ({ file: row.source, lines: row.total, covered: row.covered })),
}, null, 2)}\n`)

/** The uncovered line ranges of one ABAP file, with the source. */
function detail(wanted: string): void {
  const file = wanted.replace(/^\.\//, "")
  const row = rows.find((r) => r.source === file)
  if (!row) {
    console.error(`no coverage for ${wanted}.\n\n`
      + "Give a path as the report prints it, e.g.\n"
      + "  npm run coverage -- --detail src/bo/zasis_cl_interpreter.clas.abap")
    process.exit(1)
  }
  if (!row.missing.length) {
    console.log(`${file}: every mapped line is covered`)
    return
  }
  const source = readFileSync(file, "utf8").split("\n")
  console.log(`${file} - ${row.missing.length} of ${row.total} line(s) no test runs:\n`)
  let from = row.missing[0]
  let prev = row.missing[0]
  const flush = (): void => {
    console.log(from === prev ? `  line ${from}` : `  lines ${from}-${prev}`)
    for (let l = from; l <= prev; l++) console.log(`    ${String(l).padStart(4)}  ${source[l - 1] ?? ""}`)
    console.log("")
  }
  for (const l of row.missing.slice(1)) {
    if (l === prev + 1) { prev = l; continue }
    flush()
    from = l
    prev = l
  }
  flush()
}
