// Reserves the one shared SAP development system for one agent session at a time.
// Rules, workflow and design: docs/agents/sap-slot.md

import { execFileSync } from "node:child_process"
import { setTimeout as sleep } from "node:timers/promises"
import { parseArgs, type ParseArgsConfig } from "node:util"
import {
  DEFAULT_LEASE_MINUTES,
  MAX_LEASE_MINUTES,
  MINUTE,
  SapSlot,
  defaultStateDir,
  type Caller,
  type Outcome,
  type Reservation,
  type Result,
  type SlotStatus,
} from "./sap-slot-core.ts"

const USAGE = `Reserve the shared SAP development system (docs/agents/sap-slot.md)

  npm run -s sap-slot -- <command> [options]

  request --purpose <text> --ref <issue or PR>   join the queue, take the slot if it is free
          [--wait [--timeout <minutes>]]         block until granted (default: return at once)
          [--lease <minutes>]                    default ${DEFAULT_LEASE_MINUTES}, maximum ${MAX_LEASE_MINUTES}
  renew   [--lease <minutes>]                    confirm that you still hold the slot, restart the lease
  release --base-state base                      SAP is back on refs/heads/main, pulled and verified
  release --base-state not-base --note <text>    SAP is not: say what is left
  leave                                          leave the queue
  status                                         holder, queue, state of the system, last reservations
  revoke  --id <n> --reason <text>               manual override, only with the maintainer's OK

  --json      print one JSON object on stdout
  --id <n>    renew, release, leave: act for reservation n (after a session restart)

Exit codes: 0 done / you hold the slot, 1 error, 2 wrong usage, 3 queued,
            4 you have no reservation, 5 your reservation was ended without you`

const EXIT: Record<Result, number> = { held: 0, released: 0, left: 0, revoked: 0, queued: 3, none: 4, lost: 5 }

const POLL_MS = 500

/** Variables in which the agent products pass their session id to the shell. */
const SESSION_VARIABLES = [
  "SAP_SLOT_SESSION",
  "OPENCODE_SESSION_ID",
  "COPILOT_AGENT_SESSION_ID",
  "CLAUDE_CODE_SESSION_ID",
  "ORCA_AGENT_SESSION_ID",
]

type Command = "request" | "renew" | "release" | "leave" | "status" | "revoke"

const OPTIONS: Record<Command, NonNullable<ParseArgsConfig["options"]>> = {
  request: {
    purpose: { type: "string" },
    ref: { type: "string" },
    wait: { type: "boolean" },
    timeout: { type: "string" },
    lease: { type: "string" },
  },
  renew: { lease: { type: "string" }, id: { type: "string" } },
  release: { "base-state": { type: "string" }, note: { type: "string" }, id: { type: "string" } },
  leave: { id: { type: "string" } },
  status: {},
  revoke: { id: { type: "string" }, reason: { type: "string" } },
}

class UsageError extends Error {}

function git(...args: string[]): string {
  return execFileSync("git", args, { encoding: "utf-8", stdio: ["ignore", "pipe", "ignore"] }).trim()
}

function currentCaller(): Caller {
  let worktree: string
  try {
    worktree = git("rev-parse", "--show-toplevel")
  } catch {
    throw new UsageError("Run this inside your worktree: it identifies the holder.")
  }
  const session = SESSION_VARIABLES.map((name) => process.env[name]).find(Boolean) ?? ""
  return { worktree, session }
}

function required(value: string | undefined, option: string): string {
  if (!value?.trim()) throw new UsageError(`${option} is required.`)
  return value.trim()
}

function positive(value: string | undefined, option: string, max = Infinity): number | undefined {
  if (value === undefined) return undefined
  const number = Number(value)
  if (!(number > 0 && number <= max)) {
    throw new UsageError(`${option} must be a positive number${max === Infinity ? "" : ` up to ${max}`}.`)
  }
  return number
}

function reservationId(value: string | undefined): number | undefined {
  const id = positive(value, "--id")
  if (id !== undefined && !Number.isInteger(id)) throw new UsageError("--id must be a whole number.")
  return id
}

// --- output ---

const time = (value: string | null) => (value ? new Date(value).toLocaleString("sv-SE") : "-")

function describe(r: Reservation): string {
  const session = r.session ? `, session ${r.session}` : ""
  return `#${r.id} ${r.branch} (${r.ref}): ${r.purpose}\n      ${r.worktree}${session}`
}

function formatStatus(status: SlotStatus): string {
  const { holder, queue, system, recent } = status
  const lines: string[] = []
  if (holder) {
    const lease = holder.expired ? "LEASE RAN OUT, the next request takes over, was valid until" : "lease until"
    lines.push(`Holder: ${describe(holder)}`, `      since ${time(holder.grantedAt)}, ${lease} ${time(holder.expiresAt)}`)
  } else {
    lines.push("Holder: none")
  }
  lines.push(queue.length ? "Queue:" : "Queue: empty")
  queue.forEach((r, index) => {
    const offered = r.offeredAt ? `, slot offered since ${time(r.offeredAt)}` : ""
    lines.push(`  ${index + 1}. ${describe(r)}`, `      waiting since ${time(r.requestedAt)}${offered}`)
  })
  const source = system.reservationId ? ` (after #${system.reservationId}, ${time(system.since)})` : ""
  lines.push(`System before the current holder: ${system.baseState}${source}${system.note ? `: ${system.note}` : ""}`)
  if (recent.length) lines.push("Last ended:")
  for (const r of recent) {
    lines.push(`  #${r.id} ${r.state} ${time(r.endedAt)} ${r.branch} (${r.ref})${r.note ? `: ${r.note}` : ""}`)
  }
  return lines.join("\n")
}

function lossMessage(r: Reservation): string {
  const lost = r.grantedAt ? "YOU LOST THE SLOT. Stop working on SAP" : "You lost your place in the queue"
  return `${lost}: reservation #${r.id} was ${r.state} at ${time(r.endedAt)}: ${r.note}`
}

function message(command: Command, outcome: Outcome, status: SlotStatus, caller: Caller): string {
  const r = outcome.reservation
  const lines: string[] = []
  if (outcome.previousLoss) lines.push(lossMessage(outcome.previousLoss))
  switch (outcome.result) {
    case "held":
      if (command === "leave") lines.push("You hold the slot. Use release instead of leave.")
      lines.push(`You hold the slot (#${r!.id}) until ${time(r!.expiresAt)}. Run renew before every step on SAP.`)
      if (command === "request" && status.system.baseState !== "base") {
        lines.push(`WARNING: the system may not be in its base state (${status.system.baseState}). Check branch and leftovers first.`)
      }
      break
    case "queued":
      lines.push(`You do not hold the slot. Your request #${r!.id} is number ${position(status, r!)} in the queue.`)
      if (status.holder?.worktree === caller.worktree) {
        lines.push(
          `The holder #${status.holder.id} is another session in this worktree. If that was you before a restart, leave the queue and use --id ${status.holder.id}.`,
        )
      }
      break
    case "released":
      lines.push(`Slot released (#${r!.id}), system recorded as ${r!.baseState}.`)
      break
    case "left":
      lines.push(`Request #${r!.id} left the queue.`)
      break
    case "revoked":
      lines.push(`Reservation #${r!.id} revoked. Its owner is told on the next command.`)
      break
    case "none":
      lines.push(command === "revoke" ? "No active reservation with this id." : "You have no active reservation.")
      break
    case "lost":
      lines.push(lossMessage(r!))
      break
  }
  return lines.join("\n")
}

function position(status: SlotStatus, r: Reservation): number | null {
  const index = status.queue.findIndex((queued) => queued.id === r.id)
  return index < 0 ? null : index + 1
}

// --- commands ---

async function waitForSlot(slot: SapSlot, outcome: Outcome, timeoutMinutes: number | undefined): Promise<Outcome> {
  const deadline = Date.now() + (timeoutMinutes ?? Infinity) * MINUTE
  let reported = ""
  while (outcome.result === "queued" && Date.now() < deadline) {
    const status = slot.status()
    const holder = status.holder ? `held by #${status.holder.id} ${status.holder.branch}` : "free, offered to the first in the queue"
    const progress = `Waiting as #${outcome.reservation!.id}, number ${position(status, outcome.reservation!)} in the queue, slot ${holder}`
    if (progress !== reported) console.error(progress)
    reported = progress
    await sleep(Math.min(POLL_MS, Math.max(0, deadline - Date.now())))
    outcome = { ...slot.poll(outcome.reservation!.id), previousLoss: outcome.previousLoss }
  }
  return outcome
}

async function main(argv: string[], json: boolean): Promise<number> {
  const [name, ...rest] = argv
  if (name === undefined || name === "help" || argv.includes("--help")) {
    console.log(USAGE)
    return name === undefined ? 2 : 0
  }
  if (!Object.hasOwn(OPTIONS, name)) throw new UsageError(`Unknown command ${name}.`)
  const command = name as Command

  let values: ReturnType<typeof parseArgs>["values"]
  try {
    values = parseArgs({ args: rest, options: { ...OPTIONS[command], json: { type: "boolean" } } }).values
  } catch (error) {
    throw new UsageError((error as Error).message)
  }
  const text = (option: string) => values[option] as string | undefined // all but wait and json are strings

  // Validate everything before touching the shared state.
  const caller = currentCaller()
  const id = reservationId(text("id"))
  const lease = positive(text("lease"), "--lease", MAX_LEASE_MINUTES)
  const timeout = positive(text("timeout"), "--timeout")
  if (timeout !== undefined && !values.wait) throw new UsageError("--timeout needs --wait.")

  let run: (slot: SapSlot) => Outcome | Promise<Outcome> | null
  switch (command) {
    case "request": {
      const details = {
        agent: process.env.AI_AGENT ?? "",
        branch: git("branch", "--show-current") || "(detached HEAD)",
        ref: required(text("ref"), "--ref"),
        purpose: required(text("purpose"), "--purpose"),
        leaseMinutes: lease ?? DEFAULT_LEASE_MINUTES,
      }
      run = (slot) => {
        const outcome = slot.request(caller, details)
        return values.wait ? waitForSlot(slot, outcome, timeout) : outcome
      }
      break
    }
    case "renew":
      run = (slot) => slot.renew(caller, id, lease)
      break
    case "release": {
      const baseState = text("base-state")
      if (baseState !== "base" && baseState !== "not-base") {
        throw new UsageError("--base-state must be base or not-base.")
      }
      const note = baseState === "not-base" ? required(text("note"), "--note") : (text("note") ?? null)
      run = (slot) => slot.release(caller, baseState, note, id)
      break
    }
    case "leave":
      run = (slot) => slot.leave(caller, id)
      break
    case "revoke": {
      if (id === undefined) throw new UsageError("--id is required.")
      const reason = required(text("reason"), "--reason")
      run = (slot) => slot.revoke(id, `${reason} (revoked from ${caller.worktree})`)
      break
    }
    case "status":
      run = () => null
  }

  const slot = new SapSlot(process.env.SAP_SLOT_DIR || defaultStateDir())
  try {
    const outcome = await run(slot)
    const status = slot.status()
    if (!outcome) {
      console.log(json ? JSON.stringify({ result: "status", status }, null, 2) : formatStatus(status))
      return 0
    }
    // leave changes nothing for the holder; exit code 0 would hide that
    const refused = command === "leave" && outcome.result === "held"
    const exitCode = refused ? 2 : EXIT[outcome.result]
    const text = message(command, outcome, status, caller)
    if (json) {
      const queuePosition = outcome.reservation && position(status, outcome.reservation)
      console.log(JSON.stringify({ ...outcome, position: queuePosition, message: text, status }, null, 2))
    } else {
      console.log(`${text}\n\n${formatStatus(status)}`)
    }
    return exitCode
  } finally {
    slot.close()
  }
}

const args = process.argv.slice(2)
const json = args.includes("--json")
main(args, json).then(
  (exitCode) => {
    process.exitCode = exitCode
  },
  (error: Error) => {
    const usage = error instanceof UsageError
    if (json) console.log(JSON.stringify({ result: "error", message: error.message }, null, 2))
    else console.error(usage ? `${error.message}\n\n${USAGE}` : `ERROR: ${error.message}`)
    process.exitCode = usage ? 2 : 1
  },
)
