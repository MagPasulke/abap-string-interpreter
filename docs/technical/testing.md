# Testing

ZASIS uses three complementary test layers. Each layer covers different concerns and runs in a different environment. Understanding which layer covers what is important for knowing where to add or update tests when making a change.

For the philosophy behind off-stack testing and the toolchain that enables it, see [Off-Stack Development](off-stack-development.md).

---

## Quick Reference

| | ABAP Unit Tests | ICF Shim Tests | HTTP Integration Tests |
|---|---|---|---|
| **Command** | `npm run unit` | `npm run icf-test` | `npm run sap-test` |
| **Runs where** | Node.js (transpiled) | Node.js (transpiled + Express) | Against live SAP system |
| **Needs SAP?** | No | No | Yes |
| **Speed** | ~2s | ~400ms | ~5s+ |
| **Scope** | Single class, mocked deps | Full HTTP stack, SQLite DB | Full system, real auth, HANA |

The first two run in CI on every push and PR. The HTTP integration tests run manually from a developer machine against a SAP system; they are not part of CI.

---

## Layer 1: ABAP Unit Tests

**Command:** `npm run unit`

**What runs:** ABAP Unit test classes decorated with `FOR TESTING`, transpiled to JavaScript and executed in Node.js via the abaplint transpiler.

**Test files:**

| File | What it covers |
|---|---|
| `src/bo/zasis_cl_interpreter.clas.testclasses.abap` | Interpreter logic — 34 test methods |
| `src/utils/zasis_cx_exc.clas.testclasses.abap` | Exception message text consistency |
| `src/bo/zasis_cx_ruleset_ui.clas.testclasses.abap` | RAP exception message text consistency |

**What is tested:**

The interpreter class is tested in complete isolation. All external dependencies are replaced by local mock implementations injected via constructor:

| Mock | Replaces |
|---|---|
| `ltcl_auth_checker_mock` | `ZASIS_IF_AUTH_CHECKER` |
| `ltcl_event_producer_mock` | `ZASIS_IF_EVENT_PRODUCER` |
| `ltcl_ev_producer_resolver_mock` | `ZASIS_IF_EV_PRODUCER_RESOLVER` |
| `ltcl_customlogic_mock` | `ZASIS_IF_CUSTOMLOGIC` |
| `ltcl_customlogic_resolver_mock` | `ZASIS_IF_CUSTOMLOGIC_RESOLVER` |

Scenarios covered include: Match and Replace extraction, no-match behaviour, invalid rule type exception, multiple items in a RuleSet, offset trimming, authorization denial, event producer invocation (on match, not on no-match, correct parameters, error swallowing, context forwarding, resolver routing), custom logic (positive case, class not found, context forwarding, combined with event producer, error swallowing), empty input string exception, context passthrough, and mixed item types.

**What is NOT tested:** HTTP layer, factory and database interaction, JSON serialization, real authorization, real database queries.

---

## Layer 2: ICF Shim Integration Tests

**Command:** `npm run icf-test`

**What runs:** A Node.js Express server hosting the transpiled `ZASIS_CL_HTTP_HANDLER_CORE`, seeded with an in-memory SQLite database. Real HTTP requests are sent against this server using Node's built-in test runner.

**Test files:**

| File | Role |
|---|---|
| `__test/integration/icf.test.mjs` | Test runner — sends HTTP requests, asserts responses |
| `__test/integration/scenarios.mjs` | Shared test scenarios (reused by SAP tests) |
| `__test/integration/helpers/icf-server.mjs` | Starts the Express + shim server, seeds SQLite |
| `__test/integration/serve.mjs` | Standalone server entry point for `npm run icf-server` |

**Full stack under test:**

```
HTTP request
  → Express
    → ICF shim (express-icf-shim)
      → ZASIS_CL_HTTP_HANDLER (SICF entry point, transpiled)
        → ZASIS_CL_HTTP_HANDLER_CORE (routing, validation, interpreter)
          → ZASIS_CL_RULESET_FACTORY (SQLite via @abaplint/database-sqlite)
            → ZASIS_CL_INTERPRETER (transpiled)
              → /UI2/CL_JSON (transpiled)
                → HTTP response
```

**Scenarios covered:**

| Scenario | What is verified |
|---|---|
| POST — successful extraction | Happy path end-to-end, result JSON structure |
| POST — no match for unknown tags | Interpreter no-match behaviour |
| POST — context returned in output | Context round-trip through the full stack |
| POST — empty string | Returns HTTP 400 with error envelope |
| POST — unknown RuleSet | Returns HTTP 400, factory exception handling |
| POST — wrong Content-Type | Returns HTTP 400, validation logic |
| GET — returns header and items | GET routing and RuleSet serialization |
| GET — unknown RuleSet | Returns HTTP 400 on GET path |
| PUT | Returns HTTP 405, unsupported method handling |

**Error response format:** All errors return a structured JSON envelope:

```json
{
  "ERROR": {
    "CODE": "ZASIS_MSGS/015",
    "MESSAGE": "String to interpret must not be empty",
    "STATUS": "400"
  }
}
```

**Known limitations in the shim environment:**

- `AUTHORITY-CHECK` is a no-op — authorization cannot be tested here
- `/UI2/CL_JSON` serializes integer-valued strings without quotes in some edge cases (unquoted hex values)
- The static RuleSet cache persists across test cases within a single server lifecycle; tests that depend on cache isolation must account for this
- ABAP class names in transpiled output follow a JS naming convention (`ZasisClRulesetFactory`) — this is relevant only when debugging transpiler output

**Running a local server for manual testing:**

```bash
npm run icf-server
# Server starts on http://localhost:3040
```

---

## Layer 3: HTTP Integration Tests (SAP)

**Command:** `npm run sap-test` / `npm run sap-auth-test`

**What runs:** The same shared scenarios from `scenarios.mjs` are executed against a real running SAP system. A separate auth test file covers 401/403 cases that cannot be replicated in the ICF shim.

Both runners call `sharedTests()` from `scenarios.mjs`, so they always cover the same scenarios. There are two exceptions: authorization runs only on SAP, and scenarios that need a system state `sap-test` cannot or must not create (duplicate RuleSet IDs, changing `BULK_MAX` values) run only in the ICF shim.

**Prerequisites:**

- A SAP system with ZASIS installed and the HTTP service or SICF node active (recommended: `/zasis/api`, see [Installation](installation.md))
- The RuleSet `MySample` in the target client, with two MATCH rules: `MaterialNo` = `<A7X>([^<]*)` (offset pre 5) and `DeliveryNo` = `<B52H>([^<]*)` (offset pre 6). `npm run sap-seed` creates it, see [Seeding the test RuleSet](#seeding-the-test-ruleset)
- A bulk item limit of 50: no `BULK_MAX` entry in the configuration (`ZASIS_CONFIG`), or the value `50`. With a higher limit, the scenario "More than 50 items" fails
- Connection config in `__test/http/http-client.env.json` (gitignored — never committed):

  ```json
  {
    "sap": {
      "baseUrl": "https://<host>:<port>/zasis/api",
      "client": "001",
      "user": "<user>",
      "password": "<password>",
      "ruleSetId": "MySample"
    }
  }
  ```

  The password is stored in plain text, so use a test user. Existing files with `auth_b64` (Base64 of `user:password`) instead of `user` and `password` still work.

  `ruleSetId` is optional (default `MySample`). Additional `sap*` keys run the scenarios against further systems.
- If the system's TLS certificate is not trusted by Node.js, point `NODE_EXTRA_CA_CERTS` to its CA file, e.g. `NODE_EXTRA_CA_CERTS=/path/to/ca.pem npm run sap-test`

### Seeding the test RuleSet

`npm run sap-seed -- <env>` creates the test RuleSet with the two rules above. `<env>` is a key in `http-client.env.json`, e.g. `sap`. The command writes only to that system; `sap-test` never creates data itself.

The script uses the OData V4 service of `ZASIS_UI_RULESET_O4` on the host from `baseUrl`, with the credentials and `ruleSetId` of the same entry. An existing active RuleSet with that ID is left unchanged, even if its rules differ.

The system needs:

- The service binding `ZASIS_UI_RULESET_O4` published
- A user with `ZASIS_GRL` for create (`01`) and display (`03`), plus the start authorization for the OData service (see [Authorization](authorization.md))
- The virus scan for OData V4 uploads configured. The RuleSet has an attachment field, so without this setup even a RuleSet without a file is rejected with "Virus scan profile /IWBEP/V4/ODATA_UPLOAD is not active". Either activate the profile in transaction `VSCANPROFILE` (needs a virus scanner), or, on a test system without a scanner, select *Omit Exceptions for Virus Scan* for V4 in transaction `/IWFND/VIRUS_SCAN` (see SAP note 3027559)

**What only this layer covers:**

- Real `AUTHORITY-CHECK` execution and 403 responses
- Real HANA database — actual SELECT against `ZASIS_RULESETHD` / `ZASIS_RULESETITM`
- CDS view access control (DCL)
- TLS and network handling
- Exact `/UI2/CL_JSON` behaviour on a real ABAP kernel (no shim quirks)

---

## Coverage Summary

| Concern | Unit | ICF Shim | HTTP/SAP |
|---|:---:|:---:|:---:|
| Interpreter logic (Match/Replace/offsets) | ✅ | ✅ | ✅ |
| Auth denial (403) | ✅ mock | — | ✅ |
| Event producer integration | ✅ mock | — | — |
| Custom logic integration | ✅ mock | — | — |
| HTTP routing | — | ✅ | ✅ |
| Request validation | — | ✅ | ✅ |
| JSON serialization | — | ✅* | ✅ |
| DB read (factory) | — | ✅ SQLite | ✅ HANA |
| Context round-trip | ✅ | ✅ | ✅ |
| Method not allowed (405) | — | ✅ | ✅ |
| HTTP status codes | — | ✅ | ✅ |
| Real auth infrastructure | — | — | ✅ |
| CDS / Access Control | — | — | ✅ implicit |
| Exception message texts | ✅ | — | — |

*JSON serialization in ICF shim has known quirks with unquoted hex values.

---

## Mutation Testing

**Command:** `npm run mutation`

Mutation testing checks the ABAP Unit tests themselves. [stryker-abap](https://github.com/tobiashofmann/stryker-abap) puts small bugs (mutants) into the code, e.g. `>` instead of `>=` or a removed statement, and runs the tests against each one:

| Status | Meaning |
|---|---|
| Killed | A test fails, the bug is noticed |
| Survived | Tests run the code, but none of them notices the bug: often a missing case or assertion |
| NoCoverage | No ABAP Unit test runs the code |
| CompileError | The mutant is not valid ABAP, it does not count |

The command prints every undetected mutant and a score per file, and writes the full report to `reports/mutation/mutation.html`. It takes about 15 seconds and needs `git` and network access on the first run, which clones the open-abap libraries to `.stryker-abap/`.

```bash
npm run mutation                    # all classes
npm run mutation -- --since main    # only methods changed since main, and objects whose tests changed
npx stryker-abap survivors          # undetected mutants of the last run, with the tests that cover them
```

The [pull request check](cicd.md#pull-request-mutation-check) compares individual survivors. The workflow summary shows ABAP Unit, ICF and combined deltas and links both interactive reports. Mutation testing runs separately from `npm test`.

**Reading the result:**

- `npm run mutation` runs only ABAP Unit. Code reached only by the ICF shim is listed as NoCoverage in that report.
- `ZBP_*` classes are missing, because `abap_transpile.json` excludes them.
- `AUTHORITY-CHECK` always succeeds in open-abap unless a test restricts the authorizations with `CL_AUNIT_AUTHORITY_CHECK`. Without such a test, mutants in the branch for a denied authorization stay undetected.
- Some mutants do not change the behavior (equivalent mutants), and no test can kill them. A score of 100 % is not a goal.
- If a class cannot be transpiled, it is left out with only a warning at the start of the output.

### Local combined Unit and ICF report

With `--full`, ICF also tests every reachable mutant killed by Unit. Only compile errors have `NotRun` in this mode. The faster default `npm run mutation:icf` uses the shortcut described below and suffices for local combined totals. The PR checker requires full results.

```bash
npm ci
npm run mutation:icf -- --full                # PR mode: run every ICF-covered mutant independently
node --test scripts/mutation-results.test.mjs  # aggregation and failure checks
node --test scripts/mutation-report.test.mjs   # verify generated reports and an ICF-only kill
node --test scripts/mutation-check.test.mjs    # verify identity, transitions and report integrity
```

Use Node.js 26. Run one mutation command at a time per checkout: the commands share `.stryker-abap/` and `reports/mutation/`. Both combined modes run Unit first. Open `reports/mutation/mutation.html` for the interactive combined result. `mutation.json` remains the original Unit report and `combined.json` supplies the final statuses. ICF links in the Tests tab identify scenarios that failed with the mutant active. Per-test coverage and timings come from Unit only. `npm run mutation` alone still produces a Unit-only page. No SAP connection or separate `npm run unit` build is needed.

Test inventories follow the checkout automatically. Adding, renaming or removing tests requires no count updates.

- **ABAP Unit:** The runner uses `@abaplint/core` to parse `*.clas.testclasses.abap` in the input folders selected by `abap_transpile.json`, respecting its include and exclude filters. It compares the global class, local test class and `FOR TESTING` method names with the Unit report, including methods inherited within the same test include. A missing or unexpected name is reported even if the total count stays the same.
- **ICF:** The baseline runs the shim scenarios with every original ABAP branch enabled. Each registered test and suite must finish. Every mutant run must match the baseline's ordered suite names and suite-qualified test names. Empty runs and skipped, cancelled or pending tests are rejected. A scenario absent from registration in the baseline and all reruns cannot be detected by this comparison.

The runner also checks ABAP source locations, loaded mutation IDs and HTTP class coverage. It switches one mapped guard at a time for mutants reached by ICF. The default mode skips Unit kills. Up to four fresh Node processes run concurrently, each with its own runtime, in-memory database and OS-assigned port.

`summary` counts outcomes by suite and overall. Each `mutants` entry has the original ABAP `file` and `location`, a shared `id`, `unit` and `icf` outcomes, and one combined `status`. `NotRun` means Unit already killed a covered mutant or compilation failed. ICF kills include failing test names. A kill by either suite wins; otherwise a reached mutant survives and an unreached one has `NoCoverage`. Count `CompileError` separately.

An invalid baseline stops the command before writing a combined report. Check `complete` before using results: a timeout (20 seconds per ICF process), incomplete run or unexpected error makes the command exit nonzero. Inspect `error` on affected rows. The runner depends on the pinned stryker-abap guard format.

### Maintenance

- `stryker.config.mjs` has the configuration. `scripts/mutation-libs.ts` fetches the open-abap libraries listed in `abap_transpile.json`, at the commits given there. A library without a commit stops the run with an error.
- The `@abap/stryker-*` versions are pinned exactly in `package.json`. They in turn need exact versions of `@abaplint/cli`, `@abaplint/runtime` and `@abaplint/transpiler-cli`. Update these packages together and check with `npm ls @abaplint/runtime @abaplint/transpiler-cli` that each is installed only once. Otherwise mutation testing uses a different transpiler than `npm run unit`.

---

## When to Add or Update Tests

| Change type | Update |
|---|---|
| New or modified interpreter logic | ABAP Unit tests |
| New event producer or custom logic behaviour | ABAP Unit tests (via mocks) |
| New HTTP route or method | Shared integration scenarios (ICF shim + HTTP/SAP) |
| Changed request or response JSON structure | Shared integration scenarios (ICF shim + HTTP/SAP) |
| Changed validation logic | Shared integration scenarios (ICF shim + HTTP/SAP) |
| New authorization rule | HTTP/SAP auth tests |
| Pre-merge confidence check (no SAP) | `npm test` + `npm run icf-test` |
| Final validation before release | HTTP/SAP tests + ABAP Unit on SAP via ADT |
