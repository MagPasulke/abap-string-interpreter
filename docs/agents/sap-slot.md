# SAP slot

Several agent sessions work in parallel, but there is one SAP system (`a4h`) with
one ZASIS installation: one package, one abapGit repository, one tracked branch.
Whoever switches the branch, pulls, activates or tests there needs the **SAP
slot**. [`scripts/sap-slot.ts`](../../scripts/sap-slot.ts) hands it to one session
at a time. It works from any shell and never contacts SAP itself.

## What needs the slot

| Needs the slot | Does not need it |
| --- | --- |
| `switch_branch`, pull, activate | Reading source, metadata or table content |
| ABAP Unit, ATC, `sap-test`, `sap-seed`, `sap-auth-test` | Searching and navigating the system |
| Creating test data, reproducing a bug | |

Without the slot you may be reading another session's branch: `status` shows the
branch of the holder.

**The slot does not replace the maintainer's approval.** Syncing your branch and
testing it are allowed while you hold the slot. Direct edits on SAP, extra objects
such as temporary classes, and direct table changes still need the maintainer's
explicit OK each time.

## Workflow

1. **Before asking:** `npm test` passes and everything is pushed. To reproduce a
   bug, know the steps you will run.
2. **Request.** `--purpose` states what you will run, `--ref` the issue or PR
   (`none` if there is none).
   ```bash
   npm run -s sap-slot -- request --ref "#189" --purpose "pull, ABAP Unit, ATC" --wait
   ```
3. **Check the system.** abapGit must be on `refs/heads/main`. If the output warns
   about the base state, look at what the last holder left before you start.
4. **Renew before every step on SAP.** Continue only on exit code 0.
   ```bash
   npm run -s sap-slot -- renew
   ```
5. **Clean up.** Remove your own test data, switch back to `refs/heads/main`, pull
   and verify. List the objects that exist only on your branch and remain in the
   system. Delete nothing that your session did not create.
6. **Release**, also after a failure:
   ```bash
   npm run -s sap-slot -- release --base-state base
   npm run -s sap-slot -- release --base-state not-base --note "class ZASIS_CL_X remains"
   ```
   Remaining objects count as `not-base`.

Do not keep the slot while you wait for a review or an answer. Release it and
request it again.

If your worktree does not contain the tool yet, merge `origin/main`. You can also
run the script of another checkout from inside your worktree:
`node <checkout>/scripts/sap-slot.ts status`. The current directory identifies you,
so do not use `npm --prefix`.

## Commands

| Command | Effect |
| --- | --- |
| `request --ref <r> --purpose <p>` | Joins the queue and returns at once, with the slot or the queue position. Repeating it keeps your place. |
| `request … --wait [--timeout <min>]` | Returns when the slot is yours, or with exit code 3 after the timeout. |
| `renew [--lease <min>]` | Confirms that you still hold the slot and restarts the lease. |
| `release --base-state base\|not-base [--note <text>]` | Ends your reservation and records the state of the system. |
| `leave` | Leaves the queue. |
| `status` | Holder, queue, recorded state of the system, last ended reservations. |
| `revoke --id <n> --reason <text>` | Ends somebody else's reservation. Only the maintainer, or an agent with the maintainer's OK. |

Every command accepts `--json` and then prints one object on stdout. Its `result`
is `held`, `queued`, `released`, `left`, `revoked`, `none`, `lost`, `status` or
`error`. Progress while waiting goes to stderr. Keep the `-s` in `npm run -s`,
otherwise npm adds its own lines to stdout.

| Exit code | Meaning | What to do |
| --- | --- | --- |
| 0 | Done. After `request` and `renew`: you hold the slot | Continue |
| 1 | Unexpected error | You cannot assume that you hold the slot |
| 2 | Wrong usage, nothing changed | Correct the command |
| 3 | Queued, you do not hold the slot | Wait, or repeat `request` |
| 4 | You have no reservation | `request` |
| 5 | Your reservation was ended without you | Stop on SAP, read the reason, `request` again |

### Waiting

A shell command of an agent often has a time limit. Run `request --wait` in the
background if your product reports when it finishes. Otherwise use a `--timeout`
below the limit and repeat the command: your place stays.

A free slot is offered to the first request in the queue for 5 minutes. After that
the request is dropped, and the next one gets the slot. Without `--wait`, repeat
`request` more often than that.

## Holders that disappear

A reservation has a lease of 30 minutes (`--lease`, up to 240). `renew` restarts
it. After it has run out, the next request takes over. If nobody is waiting, a late
`renew` still succeeds.

- Choose a longer lease before a single step that can take longer than 30 minutes.
- The former holder gets exit code 5 with the reason on its next command. This is
  why `renew` comes before every step: without it you would notice too late.
- `status` lists the takeover, and the recorded state of the system becomes
  `unknown`. The new holder is warned.
- If a session is known to be gone, `revoke` is faster than waiting for the lease.

A session is identified by worktree and agent session id (`OPENCODE_SESSION_ID`,
`COPILOT_AGENT_SESSION_ID`, `CLAUDE_CODE_SESSION_ID` or `ORCA_AGENT_SESSION_ID`).
Set `SAP_SLOT_SESSION` for products that provide none. Without any id, two sessions
in the same worktree count as one. If a restart gave you a new session id, pass
`--id <reservation>` to `renew` and `release`.

## State and design

The state is the SQLite database `~/.local/state/zasis-sap-slot/slot.db`.

- **Outside the repository**, because the slot belongs to the SAP system on this
  machine and not to a clone. The path uses the home directory of the user account
  and ignores `HOME` and `XDG_STATE_HOME`, because a session with different values
  would get a second slot. `SAP_SLOT_DIR` overrides it, for tests only.
- **SQLite** (`node:sqlite`), because its transactions make every command atomic
  and its lock disappears with a crashed process. The queue order is the row id.
- **No process checks.** A process id says nothing about an agent session: sessions
  resume in new processes, and some products run all sessions in one process.

`npm run sap-slot-test` tests the logic without SAP.

## Notes on `a4h`

- `/sap/public/ping` returns 403 on this system. It is not a health check.
- If SAP was started after the MCP server, `SAPGit` reports abapGit as unavailable
  until `SAPManage` with action `probe` has run.
