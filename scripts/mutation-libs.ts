// Provides the open-abap libraries for the mutation tests (`npm run mutation`).
//
// stryker-abap transpiles src/ itself and does not read "libs" of
// abap_transpile.json. Without the libraries, the classes that need them are
// left out of the run with only a warning, so stryker.config.mjs calls
// ensureMutationLibs() and a run cannot start without them.
//
// The library list comes from abap_transpile.json, the commits from COMMITS
// below: a mutation score is only comparable if the libraries stay the same.

import { execFileSync } from "node:child_process"
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync } from "node:fs"
import path from "node:path"

const LIBS_DIR = ".stryker-abap/deps"

/** Not listed in COMMITS: stryker-abap clones it at the commit its release was tested with. */
const OPEN_ABAP_CORE = "https://github.com/open-abap/open-abap-core"

/** Pinned commit per library URL of abap_transpile.json. */
const COMMITS: Record<string, string> = {
  "https://github.com/open-abap/express-icf-shim": "974041b5188a98a323c795d98f0d9a2cc9989b17",
  "https://github.com/open-abap/open-abap-rap": "756508b6c36e03f55aa003778ffc10714b95565d",
  "https://github.com/open-abap/open-abap-sadl": "8786897b858c082a253d5a1c78e0463c98e8a493",
}

/** The part of abap_transpile.json this script reads. */
interface TranspileConfig {
  /** Libraries the transpiler clones for the regular unit tests */
  libs: { url: string }[]
}

/**
 * Clones the libraries that are missing in .stryker-abap/deps/.
 *
 * @returns The source folder of each library, relative to the project
 * @throws If abap_transpile.json has a library without a pinned commit, or if git fails
 */
export function ensureMutationLibs(): string[] {
  const { libs } = JSON.parse(readFileSync("abap_transpile.json", "utf8")) as TranspileConfig
  return libs.filter(({ url }) => url !== OPEN_ABAP_CORE).map(({ url }) => {
    const commit = COMMITS[url]
    if (!commit) throw new Error(`${url} has no pinned commit, add it to COMMITS in scripts/mutation-libs.ts`)
    // The commit is part of the path because stryker-abap does not hash files
    // below .stryker-abap/: with a fixed path, a new commit would reuse the old build
    const dir = `${LIBS_DIR}/${path.posix.basename(url)}-${commit}`
    if (!existsSync(dir)) clone(url, commit, dir)
    return `${dir}/src`
  })
}

/**
 * Fetches a single commit of a repository. The folder gets its final name last,
 * so an interrupted clone is not taken for a complete one.
 *
 * @param url - Repository URL
 * @param commit - Full commit hash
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
