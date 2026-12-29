// Provides the open-abap libraries for the mutation tests (`npm run mutation`).
//
// stryker-abap transpiles src/ itself and does not read "libs" of
// abap_transpile.json. Without the libraries, the classes that need them are
// left out of the run with only a warning, so stryker.config.mjs calls
// mutationLibs() and a run cannot start without them.
//
// The libraries and their commits come from abap_transpile.json, so the
// mutation tests use the same ones as `npm run unit`.

import { execFileSync } from "node:child_process"
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync } from "node:fs"
import path from "node:path"

const LIBS_DIR = ".stryker-abap/deps"

/** Not cloned here: stryker-abap does that itself and only needs the commit. */
const OPEN_ABAP_CORE = "https://github.com/open-abap/open-abap-core"

/** The part of abap_transpile.json this script reads. */
interface TranspileConfig {
  /** Libraries of the regular unit tests; `ref` is optional for the transpiler, but not here */
  libs: { url: string, ref?: string }[]
}

/** The options of stryker-abap that name the libraries. */
interface MutationLibs {
  /** Source folder of each library except open-abap-core, relative to the project */
  dependencyDirs: string[]
  /** Commit of open-abap-core */
  openAbap: { commit: string }
}

/**
 * Reads the libraries from abap_transpile.json and clones those that are
 * missing in .stryker-abap/deps/.
 *
 * @returns The library options for the `abap` section of stryker.config.mjs
 * @throws If a library has no full commit SHA as `ref`, if open-abap-core is missing, or if git fails
 */
export function mutationLibs(): MutationLibs {
  const { libs } = JSON.parse(readFileSync("abap_transpile.json", "utf8")) as TranspileConfig
  const dependencyDirs: string[] = []
  let coreCommit: string | undefined
  for (const { url, ref } of libs) {
    // A branch or tag can move, but an existing folder is never fetched again
    if (!ref || !/^[0-9a-f]{40}$/.test(ref)) {
      throw new Error(`${url} needs a full commit SHA as "ref" in abap_transpile.json`)
    }
    if (url === OPEN_ABAP_CORE) {
      coreCommit = ref
      continue
    }
    // The commit is part of the path because stryker-abap does not hash files
    // below .stryker-abap/: with a fixed path, a new commit would reuse the old build
    const dir = `${LIBS_DIR}/${path.posix.basename(url)}-${ref}`
    if (!existsSync(dir)) clone(url, ref, dir)
    dependencyDirs.push(`${dir}/src`)
  }
  if (!coreCommit) throw new Error(`${OPEN_ABAP_CORE} is missing in "libs" of abap_transpile.json`)
  return { dependencyDirs, openAbap: { commit: coreCommit } }
}

/**
 * Fetches a single commit of a repository. The folder gets its final name last,
 * so an interrupted clone is not taken for a complete one.
 *
 * @param url - Repository URL
 * @param commit - Full commit SHA
 * @param dir - Target folder, must not exist
 */
function clone(url: string, commit: string, dir: string): void {
  console.log(`Fetching ${url} at ${commit.slice(0, 7)}`)
  const temp = `${dir}.tmp`
  rmSync(temp, { recursive: true, force: true })
  mkdirSync(temp, { recursive: true })
  const git = (...args: string[]) => execFileSync("git", args, { cwd: temp, stdio: ["ignore", "ignore", "inherit"] })
  git("init", "--quiet")
  git("fetch", "--quiet", "--depth", "1", url, commit)
  git("-c", "advice.detachedHead=false", "checkout", "--quiet", commit)
  renameSync(temp, dir)
}
