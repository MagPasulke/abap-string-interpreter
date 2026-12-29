# CI/CD

GitHub Actions checks changes off-stack, gives reviewers evidence about test
effectiveness and automates release preparation. The
[workflow definitions](../../.github/workflows) specify when each check runs.

## PR checks and merge rules

Open the pull request's **Checks** tab and select the run for the revision
under review. Job logs show which command or assertion failed. Open the run
in **Actions** for the coverage or mutation summary and downloadable artifacts.
Local and SAP test results stay with the [test runner](testing.md#running-tests-and-finding-results).

A failing test or validation marks its check as failed on the PR. Review the
log, correct the cause and verify the next run. A failed check blocks merging
when the target branch's rules require it to pass. An optional check still
reports the failure to reviewers but does not itself prevent merging. The PR
merge box shows which requirements remain unmet.

## Continuous integration

The [CI workflow](../../.github/workflows/ci.yml) runs `npm test` for ABAP
linting, TypeScript checks on project scripts and transpiled ABAP Unit tests. It
then runs `npm run icf-test` to check the HTTP contract across components and
`npm run sap-slot-test` to check the [SAP slot](../agents/sap-slot.md) tool. These
[off-stack checks](off-stack-development.md) leave native runtime and deployment
validation to SAP.

The [coverage workflow](../../.github/workflows/coverage.yml) shows where Unit
and ICF reach the same code and where one suite fills a gap. Review the
[line coverage report](testing.md#line-coverage) for missed paths. The workflow
reports coverage without imposing a percentage threshold.

The [PR title check](../../.github/workflows/pr-title.yml) enforces Conventional
Commits so a squash commit can carry the change type into release automation.
[Workflow checks](../../.github/workflows/workflow-lint.yml) use actionlint to
catch invalid workflow definitions and zizmor to flag security risks in GitHub
Actions.

## Pull request mutation check

The [mutation workflow](../../.github/workflows/mutation-pr.yml) compares the
PR's base commit with GitHub's proposed merge. Using the base toolchain for both
measurements isolates the effect of changes to application code and tests. Each
revision gets
[independent Unit and ICF measurements](testing.md#mutation-testing), so
reviewers can see when one suite stops detecting a change that the other still
catches.

The [comparison](../../scripts/mutation-check.mjs) matches mutants by identity
across revisions and evaluates their combined outcomes. Moving a statement can
preserve its identity; editing it can produce a new mutant. Improvements
elsewhere cannot offset either of these failures:

- **New survivor:** A mutant survives in the proposed merge and did not survive
  in the base. This includes a new mutant, `Killed → Survived` and
  `NoCoverage → Survived`. In the last case, tests now reach the change but
  still miss its effect.
- **Lost detection:** `Killed → NoCoverage` means neither suite reaches a change
  that a test previously detected. Removing the mutant from the source is a
  different case and does not trigger this finding.

An unchanged survivor does not fail the comparison. Incomplete or inconsistent
measurements also fail the check because they cannot support a reliable
comparison. Resolve measurement errors before interpreting the results.

The Actions run summary compares the suites and links the base and proposed
merge artifacts. Open `mutation.html` from a trusted artifact to inspect the
source and failing tests. The comparison log lists all findings. For each one,
consider a missing assertion, a boundary case or simpler production code. If a
mutation is equivalent, document its ID, original and replacement expressions,
and evidence that behavior is unchanged for maintainer review. A runtime
limitation alone cannot establish equivalence.

## Releases

[Release Please](../../.github/workflows/release-please.yml) uses conventional
commits and the [release configuration](../../release-please-config.json) to
prepare a release PR with changelog and version updates. This keeps package
metadata and the ABAP runtime version aligned. Leave version edits to release
automation. Merging the release PR publishes a tag and GitHub release;
[installation on SAP](installation.md) is a separate operation.

## Documentation follow-up

Use `docs:user-manual` for changes to user-facing behavior and `docs:technical`
for changes affecting contributors or integrators. The
[manual](../../.github/workflows/update-user-manual.yml) and
[technical documentation](../../.github/workflows/update-technical-docs.yml)
workflows create follow-up issues from labeled, merged PRs and guard against
duplicates. Manual dispatch by PR number supports retrospective updates. Use
`force` only when deliberately bypassing the label check.
