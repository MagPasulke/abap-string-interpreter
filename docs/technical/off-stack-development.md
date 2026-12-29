# Off-Stack Development

Developers and [CI](cicd.md) can check the same abapGit sources without
installing each change on SAP. This makes it possible to reproduce failures with
controlled inputs and review changes before deploying them to a shared system.

## From ABAP source to local tests

`npm test` combines [static analysis](../../abaplint.jsonc),
[TypeScript checks for project scripts](../../tsconfig.ci.json) and transpiled
ABAP Unit tests. The [transpiler configuration](../../abap_transpile.json)
selects the sources and pins the open-abap libraries. The transpiler emits
JavaScript in `output/`, where Node.js runs the tests using the abaplint
runtime's implementations of ABAP operations.

The [test scripts](../../package.json) reuse this build for HTTP integration and
line coverage. Rebuild after changing ABAP so the tests and source maps match
the checkout.

### Updating the open-abap libraries

[Renovate](../../renovate.json) checks the pinned commits once a month and opens
one pull request for all outdated libraries. It manages only the `ref` values in
`abap_transpile.json`; [Dependabot](../../.github/dependabot.yml) remains
responsible for GitHub Actions and npm security updates. A library added to
`libs` is covered automatically if its default branch is `main`.

[CI](cicd.md#continuous-integration) runs Unit and ICF tests with the new
commits. The [mutation check](cicd.md#pull-request-mutation-check) does not: it
uses the library pins of the base commit. To see their effect on mutation
results, run `npm run mutation:icf -- --full` on the pull request branch. When
changing a pin by hand, use the full commit SHA and run the same checks.

## ICF shim

The [local server](../../__test/integration/helpers/icf-server.mjs) uses Express
and `express-icf-shim` to present an HTTP request to the transpiled
[SICF handler](../../src/srv/zasis_cl_http_handler.clas.abap) through
`IF_HTTP_EXTENSION`. The handler wraps the request and response in ZASIS
adapters and delegates to the same core as the HTTP service entry point.

The core routes and validates requests. For RuleSet execution, the factory reads
fixture data from in-memory SQLite, the interpreter applies the rules, and the
handler returns the serialized result through the response adapter.
`npm run icf-test` drives this path automatically; `npm run icf-server` exposes
it for manual requests.

## What requires SAP

An off-stack test can control authorization outcomes and verify how the
application responds to denial. Actual user roles, service access and CDS access
controls depend on the target system. SQLite also differs from HANA, and the
shim exercises the classic handler without deploying an ICF node.

After syncing with abapGit, use native syntax checks and ABAP Unit to validate
the source on SAP. Choose targeted checks for the affected runtime behavior,
such as RAP draft handling or access under a particular role. The
[HTTP integration tests](testing.md#http-integration) establish only what their
requests and assertions exercise.
