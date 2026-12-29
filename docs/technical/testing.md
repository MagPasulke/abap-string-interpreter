# Testing

Choose the test layer by the question you need to answer. ABAP Unit isolates a
decision, HTTP scenarios check what a client observes, and tests on SAP exercise
the deployed service in its target environment. A change to an error response
can warrant both a focused test for the decision and a shared scenario for the
public contract.

## Running tests and finding results

From the repository root, use Node.js with built-in TypeScript support, npm,
Git and network access to fetch dependencies. Run `npm ci` on a fresh checkout
or after the lockfile changes. The [scripts](../../package.json) print results
to the terminal. Choose the command for the question you want to answer:

- **Local checks:** `npm test` runs lint, TypeScript checks and transpiled ABAP
  Unit. Use `npm run unit` for just the build and Unit tests.
- **Local HTTP contract:** `npm run icf-test` reuses the build from `npm test`
  or `npm run unit`. Rebuild after ABAP changes.
- **Test effectiveness:** `npm run coverage` uses the same build for
  [line coverage](#line-coverage). `npm run mutation:icf` prepares its own build
  for [mutation testing](#mutation-testing).
- **Deployed HTTP contract:** After [SAP setup](#sap-test-setup), run
  `npm run sap-test` for all configured targets or `npm run sap-auth-test` for
  requests without credentials against the `sap` target.
- **Native ABAP Unit:** After syncing and activating the revision on SAP,
  select the package in ADT, choose **Run As → ABAP Unit Test** and inspect
  the ABAP Unit view.

For results attached to a commit, see
[PR checks and merge rules](cicd.md#pr-checks-and-merge-rules).

## ABAP Unit

`npm run unit` transpiles the selected ABAP sources and runs their ABAP Unit
tests in Node.js. Tests control the dependencies that matter to each decision.
For example, the interpreter can call a stand-in for an extension so the test
can inspect what it received.

The
[RuleSet factory tests](../../src/bo/zasis_cl_ruleset_factory.clas.testclasses.abap)
use ABAP SQL test doubles to supply records. An injected authorization checker
can deny access after the cache is populated, verifying that even a cache hit
requires read authorization. Tests of the default checker use
`CL_AUNIT_AUTHORITY_CHECK` to restrict permissions.

At the HTTP boundary, Unit tests cover
[request validation](../../src/srv/zasis_cl_http_requ_validator.clas.testclasses.abap),
[status handling in the core](../../src/srv/zasis_cl_http_handler_core.clas.testclasses.abap)
and
[the HTTP service adapter](../../src/srv/zasis_cl_http_handler_cld.clas.testclasses.abap)
without opening a network connection. Running ABAP Unit on SAP checks the code
in the native runtime; any doubles still control the dependencies they replace.

## HTTP integration

Put client-visible behavior in the
[shared scenarios](../../__test/integration/scenarios.mjs). Both runners call
`sharedTests` with a request helper and a RuleSet ID for their target. The same
assertions then check how routing, validation, RuleSet loading, interpretation
and serialization work together.

### ICF shim

`npm run icf-test` sends HTTP requests through the
[transpiled SICF handler](off-stack-development.md#icf-shim) using the build
from `npm run unit`. The [shim runner](../../__test/integration/icf.test.mjs)
owns its in-memory database. Keep cases that require inconsistent records or
changes to shared configuration here when the SAP runner cannot safely create
that state.

Account for state retained in the RuleSet cache across requests. The runner also
normalizes some unquoted values from the transpiled JSON serializer before
parsing. Verify exact wire formatting on SAP when it matters.

### SAP service

`npm run sap-test` runs the
[shared contract against SAP](../../__test/integration/sap.test.mjs) with the
configured user, client and data. This exercises the deployed endpoint, native
serialization and database access along the paths the requests take.

The [SAP-only authentication tests](../../__test/integration/sap-auth.test.mjs)
send requests **without credentials**. A `401` or `403` demonstrates rejection,
which can happen before the handler runs. To establish that a business
authorization is enforced, authenticate a user who can reach the service but
lacks the relevant permission, and verify the application denial against an
authorized control request.

### SAP test setup

- [Activate the HTTP service or SICF node](installation.md). In the gitignored
  `__test/http/http-client.env.json`, configure `sap` with `baseUrl` (including
  the service path), `client`, `user` and `password`. Use a test account and
  keep the file private. The
  [connection helper](../../__test/integration/helpers/sap-client.mjs) also
  accepts legacy `auth_b64` credentials. Base64 offers no secrecy.
- Set `ruleSetId` to select a different fixture. Additional `sap*` entries let
  the shared suite target other systems. If Node.js does not trust the server
  certificate, point `NODE_EXTRA_CA_CERTS` to the CA file.
- Check that the RuleSet matches the
  [seed definition](../../__test/integration/sap-seed.mjs) and that the client's
  effective `BULK_MAX` matches the boundary assumed by the
  [shared scenarios](../../__test/integration/scenarios.mjs). A custom limit can
  change which requests succeed.

### Seeding the test RuleSet

`sap-test` expects existing data. To create a missing fixture in the `sap`
environment, run `npm run sap-seed -- sap`. Replace the final `sap` with the
intended environment key. The command writes only to that environment through
the RuleSet OData service. It leaves an existing
active RuleSet with the same ID unchanged, even if its rules differ.

Seeding requires the published `ZASIS_UI_RULESET_O4` binding, service start
authorization and [create and display permissions](authorization.md) for
`ZASIS_GRL`. The attachment field also requires OData V4 virus scan
configuration even when no file is sent. Activate `/IWBEP/V4/ODATA_UPLOAD` in
`VSCANPROFILE` with a scanner. For a test system without a scanner, see SAP Note
3027559 on _Omit Exceptions for Virus Scan_ in `/IWFND/VIRUS_SCAN`.

## Line coverage

**Which code did the tests reach?** The
[coverage script](../../scripts/coverage-report.ts) maps JavaScript execution
back to ABAP with the transpiler's source maps. It reports Unit and ICF
separately and together. A line counts as covered if either suite executes any
mapped part of it. This can leave a branch untested or a result unchecked.

After `npm run unit`, `npm run coverage` writes `coverage/coverage.md` and
`coverage/coverage.json`. Use `--detail <file>` to locate missed lines. The
[coverage workflow](../../.github/workflows/coverage.yml) publishes the table in
the run summary and both files as an artifact. Pull requests are also
[compared with `main`](cicd.md#coverage-ratchet).

## Mutation testing

**Would the tests notice a change?** Mutation testing introduces small changes
to ABAP and checks the response of each suite. For example, a request well below
a limit can execute the comparison while leaving a change from `>` to `>=`
undetected. A request exactly at the limit distinguishes the two.

| Combined outcome | Interpretation |
| --- | --- |
| `Killed` | One or both suites detected the change. It counts once. |
| `Survived` | Tests reached the change but missed its effect. |
| `NoCoverage` | Neither suite reached the change. |
| `CompileError` | The mutant could not compile. Detection is unknown. |

`npm run mutation` measures Unit alone. A path exercised only through HTTP can
appear uncovered there. `npm run mutation:icf` adds the shim and saves local
work by skipping ICF reruns for mutants already killed by Unit. `NotRun` gives
no independent evidence about ICF. For the
[PR comparison](cicd.md#pull-request-mutation-check),
`npm run mutation:icf -- --full` tests every ICF-reachable mutant independently,
including Unit kills.

Open `reports/mutation/mutation.html` for the last run's source view and failing
tests. After a combined run, `mutation.json` retains the Unit results and
`combined.json` contains both suites' outcomes. Check that the run completed
before interpreting gaps. Only code included in the measurement can contribute,
and some changes are behaviorally equivalent.

Mutation runs share working files, so run one at a time per checkout. The
[mutation configuration](../../stryker.config.mjs) uses
[pinned libraries](../../scripts/mutation-libs.ts) fetched with Git. Keep the
mutation tooling and abaplint dependencies compatible when updating them so both
use the same transpiler and runtime.
