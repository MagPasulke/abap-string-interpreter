# Syncing to SAP

Agents sync a branch to the SAP development system and test it there through the
`sap-trial` MCP server ([ARC-1](https://github.com/arc-mcp/arc-1)). There is no
other path. Switching the branch, pulling and testing need the
[SAP slot](sap-slot.md).

## Prerequisites

The repository does not configure the MCP server. Every agent product needs
`sap-trial` in its own **user-level** configuration, so that it is available in
every worktree. The tool names below are the ones the server provides; a product
may add a prefix. If your session does not have them, say so and stop. Do not look
for another way into the system.

The server's own configuration needs:

- `SAP_ALLOW_WRITES` and `SAP_ALLOW_GIT_WRITES` for branch switch and pull
- `SAP_ALLOW_DATA_PREVIEW` to read table `ZABAPGIT`
- `SAP_ALLOWED_PACKAGES` with the whole package tree, for example `$ZASIS/**`

These switches also permit direct edits. They do not replace the maintainer's OK.
What the SAP system itself needs is in the
[installation guide](../technical/installation.md#optional-agent-access-through-arc-1).

## Sync the branch

1. **Push.** SAP pulls from GitHub, not from your worktree.
2. **Find the repository.** `SAPGit` with `action: list_repos` shows the repository
   of package `$ZASIS` and its key. Use the key as `repoId`. If `SAPGit` reports
   abapGit as unavailable, SAP was started after the MCP server: run `SAPManage`
   with `action: probe` and try again.
3. **Switch.** `SAPGit` with `action: switch_branch` and
   `branch: refs/heads/<branch>`. Use the full ref: a short name is accepted but
   changes nothing.
4. **Pull.** `SAPGit` with `action: pull` and the same branch. Always pull after
   switching, because `switch_branch` does not refresh the stored `.abapgit.xml`.
5. **Verify.** Switch and pull report `incomplete` even when they succeeded, so the
   answer proves nothing. Check all three:
   - The branch in table `ZABAPGIT` is yours (`SAPRead`, `type: TABLE_QUERY`).
   - `SAPGit` with `action: stage` shows no differences.
   - There are no inactive objects (`SAPRead`, `type: INACTIVE_OBJECTS`).

## Test

| Check | Call |
| --- | --- |
| Syntax of the changed objects | `SAPDiagnose`, `action: syntax`, `objects` |
| ATC | `SAPDiagnose`, `action: atc`, `type: DEVC`, `name: $ZASIS` |
| ABAP Unit | `SAPDiagnose`, `action: unittest`, `type: DEVC`, `name: <package>` |
| HTTP integration | `npm run sap-test`, see [Testing](../technical/testing.md#sap-service) |

- The syntax check finds errors that abaplint cannot see, such as unknown types,
  missing methods and behavior definition issues.
- ABAP Unit for `$ZASIS` with `includeSubpackages` can return `incomplete` with
  0 tests when objects of another branch remain in the system. That is not a pass.
  Run it package by package.
- `sap-test` needs `NODE_EXTRA_CA_CERTS` with the path of the system's CA
  certificate if Node.js does not trust it. Do not disable certificate checks.

## Restore the base state

1. Remove the test data you created.
2. Switch to `refs/heads/main`, pull and verify as above.
3. List the objects that exist only on your branch. Switching back does not remove
   them. Name them in the pull request and in the `--note` of
   [`release`](sap-slot.md#workflow). Delete nothing that your session did not
   create.

`/sap/public/ping` returns 403 on this system. It is not a health check.
