# CI/CD

ZASIS uses GitHub Actions for continuous integration, release management, and documentation maintenance. All workflows are defined in `.github/workflows/`.

---

## CI Workflow (`ci.yml`)

**Trigger:** Every push to `main` and every pull request.

**What it does:**

1. Checks out the repository and sets up Node.js
2. Installs dependencies via `npm ci`
3. Runs `npm test` — abaplint static analysis + TypeScript type-checking + transpiled ABAP Unit tests
4. Runs `npm run icf-test` — ICF shim integration tests (full HTTP handler stack in Node.js)

**Purpose:** This is the primary quality gate. A PR cannot be considered ready for merge unless all four checks pass. The CI run is deliberately kept fast (5-minute timeout) to preserve developer feedback loops.

The CI workflow intentionally does not connect to a SAP system. Off-stack testing covers everything that can be verified without one. SAP-specific validation (real auth, HANA, CDS) is a manual developer step: syncing the branch to a SAP system via abapGit (e.g. `adt_gitpull`) and running ABAP Unit tests there (e.g. `adt_rununit`). There is no CI integration with a SAP system.

---

## Pull request mutation check

`mutation-pr.yml` runs on every `pull_request`, including changes confined to tests. It replaces the scheduled Unit report. **New surviving ABAP mutants** compares the event's base SHA with GitHub's proposed merge commit. Two separate runners each execute `npm run mutation:icf -- --full`. Both use Node 26.14.0, `npm ci` with the base lockfile, the base Stryker configuration, open-abap commits and combined runner. Only `src/` and `__test/` vary. Toolchain changes take effect on the next base. For the installation PR only, bases without the comparator use the proposed comparator, tests and baseline-exporting runner. The jobs use read-only contents access, no persisted checkout credentials and no secrets.

Open **Actions → mutation-pr → the run → Summary**. The comparison links both artifacts and shows base, PR and delta for ABAP Unit, ICF and the combined result. Scores divide kills by compilable mutants, including uncovered code. The summary lists up to 20 findings per category. The comparison step log lists every finding.

The final job reads the `mutation-base` and `mutation-pr` artifacts on a fresh runner. For the interactive report, download either artifact from a trusted run, extract it and open **`mutation.html`**. The ABAP source view, mutator overview and filters use the combined outcomes. The Tests tab links Unit kills and the specific failing ICF scenarios. The artifact also contains the original Unit JSON, combined JSON, ICF baseline, mapping and preparation manifest.

A failed measurement, preparation warning, invalid baseline, missing mapping, incomplete suite or inconsistent result fails the check. The checker enumerates mutation candidates from each revision's ABAP using the pinned engine before checking the mapping, including compile errors. This catches omitted classes without fixing a minimum mutant count. Removing redundant code can legitimately reduce the total.

ICF runs every mutant its baseline reaches, even when Unit has already killed it. Only compile errors have `NotRun` in the ICF column. A kill by either or both suites counts once. The engine identifies a mutation by object, code unit, operator, statement, original text, replacement and occurrence index. Inserting lines above a method preserves IDs. Editing the statement can create a new ID; inserting identical statements can change their occurrence order.

- **Blocking:** Each new combined `Survived` ID fails individually, including `Killed → Survived` and `NoCoverage → Survived`. This includes tests that reach previously uncovered code without detecting the mutation. Other kills cannot offset it. Existing survivors can stay.
- **Also blocking:** `Killed → NoCoverage` means both suites now miss a previously detected mutation. The summary lists these lost detections separately. A removed mutation has no PR result and does not block the check.

Each finding lists the PR file and line, ID, operator, replacement (`""` means deletion), previous status and suite outcomes. Add a meaningful assertion or simplify the code. For an unavoidable equivalent mutation, document **each ID** in the PR with its original and replacement, why no observable behavior changes, and evidence. Distinguish runtime limitations from equivalence. Require explicit maintainer review of each case. The check stays red: no PR allowlist, inline Stryker suppression or automatic waiver. Any exceptional bypass must follow the repository's existing authorization and review process.

### Reproduce locally

Use Node 26.14.0 and trusted revisions only. From a checkout containing the checker, set `base` to the base SHA and `pr` to the proposed merge SHA (or use `HEAD` for a branch current with its base). The example uses the base toolchain for both runs, with the same installation fallback as CI. It requires Git, Bash and network access to the pinned dependencies.

```bash
set -euo pipefail
base=origin/main
pr=HEAD
work=$(mktemp -d)
for side in base pr; do
  mkdir "$work/$side"
  git archive "$base" | tar -x -C "$work/$side"
  if [[ ! -f "$work/$side/scripts/mutation-check.mjs" ]]; then
    git archive "$pr" scripts/{mutation-icf,mutation-html,mutation-check}.mjs | tar -x -C "$work/$side"
  fi
  if [[ $side == pr ]]; then
    rm -rf "$work/pr/src" "$work/pr/__test"
    git archive "$pr" src __test | tar -x -C "$work/pr"
  fi
  (cd "$work/$side" && npm ci && npm run mutation:icf -- --full)
done
node "$work/base/scripts/mutation-check.mjs" "$work/base" "$work/pr"
```

### Require the check on `main`

After a successful run, a maintainer can edit the active `main` ruleset under **Settings → Rules → Rulesets** (or the protection rule under **Settings → Branches**). Enable **Require status checks to pass**, add **New surviving ABAP mutants** from GitHub Actions and save. Require up-to-date branches to refresh the base before merging. Select the final comparison job; the two measurements alone do not enforce the policy. Require review of workflow and checker changes as well, since a PR can edit its own workflow. Adding the workflow does not change repository settings.

---

## Release Workflow (`release-please.yml`)

**Trigger:** Every push to `main`.

**What it does:** Uses [Release Please](https://github.com/googleapis/release-please) to automate version management and changelog generation. It reads the conventional commit history and determines the next version:

| Commit prefix | Version bump |
|---|---|
| `fix:` | Patch (0.0.x) |
| `feat:` | Minor (0.x.0) |
| `feat!:` or `BREAKING CHANGE:` | Major (x.0.0) |

When unreleased commits accumulate, Release Please opens a Release PR that updates:
- `package.json` — the `"version"` field
- `src/zasis_if_version.intf.abap` — the `version` constant used at ABAP runtime
- `CHANGELOG.md` — with an entry for each commit since the last release

Merging the Release PR triggers a GitHub Release with the corresponding tag.

**Do not manually bump versions.** Release Please manages both version files. Manual edits will conflict with its next automated update.

---

## User Manual Update Workflow (`update-user-manual.yml`)

**Trigger:** When a merged PR carries the `docs:user-manual` label, or manually via `workflow_dispatch` with a PR number.

**What it does:** Creates a GitHub Issue assigned to a Copilot SWE agent with instructions to update `docs/user/manual.md` based on the changes in the merged PR. The issue includes:
- The PR title and number
- The list of changed files
- A structured prompt for the agent describing what to update and how

An idempotency guard (keyed on the label `docs:user-manual-pending`) prevents duplicate issues from being created for the same PR. After creating the issue, a second step assigns it to the `copilot-swe-agent[bot]` using the `COPILOT_PAT` secret.

**Why this workflow?** The user manual documents behaviour from the end-user perspective. Rather than requiring developers to update it manually as part of every PR, this workflow decouples documentation updates from feature work. The label-based trigger means only PRs that change user-facing behaviour produce a docs issue.

**Retroactive backfill:** If the label was added after a PR was merged, the workflow can be triggered manually with the PR number and optionally the `force` flag to bypass the label check.

---

## Technical Docs Update Workflow (`update-technical-docs.yml`)

**Trigger:** When a merged PR carries the `docs:technical` label, or manually via `workflow_dispatch` with a PR number.

**What it does:** Creates a GitHub Issue assigned to a Copilot SWE agent with instructions to update the relevant files under `docs/technical/` based on the changes in the merged PR. The issue includes:
- The PR title and number
- The list of changed files
- A structured prompt for the agent describing which doc files to update (architecture, testing, CI/CD, installation, authorization, off-stack development) and how

An idempotency guard (keyed on the label `docs:technical-pending`) prevents duplicate issues from being created for the same PR. After creating the issue, a second step assigns it to the `copilot-swe-agent[bot]` using the `COPILOT_PAT` secret.

**Why this workflow?** Technical documentation covers contributor and integrator concerns: package architecture, test infrastructure, CI/CD pipelines, and installation procedures. Keeping it in sync with code changes is important but easily overlooked during PR review. This workflow automates the tracking of that obligation via a label-based trigger — if a PR changes something architecturally significant, the author labels it `docs:technical` and an issue is automatically created for the agent to update the relevant doc files.

**Label semantics:**
- `docs:technical` — applied to a PR to signal that technical documentation needs updating. Triggers issue creation on merge.
- `docs:technical-pending` — applied automatically to the generated issue. Used as the idempotency key to prevent duplicate issues for the same PR.

**Retroactive backfill:** If the label was added after a PR was merged, the workflow can be triggered manually with the PR number. The optional `force` flag bypasses the label check entirely, which is intended only for exceptional cases.
