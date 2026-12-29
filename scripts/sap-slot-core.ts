// Reservation logic for the one shared SAP development system.
// Rules and commands: docs/agents/sap-slot.md. Command line: sap-slot.ts.
//
// Every operation is one SQLite transaction started with BEGIN IMMEDIATE, so
// concurrent processes run strictly one after the other. The operating system
// drops the file lock when a process dies, so there is no lock file to clean up.
// A unique index additionally makes a second holder impossible.

import { mkdirSync } from "node:fs"
import { userInfo } from "node:os"
import path from "node:path"
import { DatabaseSync } from "node:sqlite"

export const MINUTE = 60_000
/** A holder that does not renew for this long can be replaced by the next request. */
export const DEFAULT_LEASE_MINUTES = 30
export const MAX_LEASE_MINUTES = 240
/** How long a free slot is kept for the first request in the queue before the next one gets it. */
export const OFFER_MINUTES = 5

const SCHEMA_VERSION = 1
const SCHEMA = `
  CREATE TABLE reservations (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    state        TEXT NOT NULL,
    worktree     TEXT NOT NULL,
    session      TEXT NOT NULL,
    agent        TEXT NOT NULL,
    branch       TEXT NOT NULL,
    ref          TEXT NOT NULL,
    purpose      TEXT NOT NULL,
    lease_ms     INTEGER NOT NULL,
    requested_at INTEGER NOT NULL,
    offered_at   INTEGER,
    granted_at   INTEGER,
    expires_at   INTEGER,
    ended_at     INTEGER,
    base_state   TEXT,
    note         TEXT
  );
  CREATE UNIQUE INDEX one_holder ON reservations (state) WHERE state = 'held';
  CREATE UNIQUE INDEX one_active_per_caller ON reservations (worktree, session) WHERE state IN ('queued', 'held');
  PRAGMA user_version = ${SCHEMA_VERSION};
`

/**
 * queued/held are active. The others are final: released and left were ended by
 * the owner; expired, dropped and revoked were ended without the owner.
 */
export type State = "queued" | "held" | "released" | "left" | "expired" | "dropped" | "revoked"

/** What is known about abapGit on SAP: on refs/heads/main and pulled, explicitly not, or nobody said. */
export type BaseState = "base" | "not-base" | "unknown"

/** Who is calling. Two callers are the same only if worktree AND session match. */
export interface Caller {
  worktree: string
  /** Agent session id, "" if the agent product provides none */
  session: string
}

export interface RequestDetails {
  agent: string
  branch: string
  ref: string
  purpose: string
  leaseMinutes: number
}

export interface Reservation extends Caller, RequestDetails {
  id: number
  state: State
  requestedAt: string
  offeredAt: string | null
  grantedAt: string | null
  expiresAt: string | null
  endedAt: string | null
  baseState: BaseState | null
  note: string | null
}

/** held/queued/released/left/revoked: state of the reservation. none: there is none. lost: ended without the owner. */
export type Result = "held" | "queued" | "released" | "left" | "revoked" | "none" | "lost"

export interface Outcome {
  result: Result
  reservation: Reservation | null
  /** Set by request: this caller's previous reservation, if it was ended without the caller */
  previousLoss?: Reservation
}

export interface SlotStatus {
  holder: (Reservation & { expired: boolean }) | null
  queue: Reservation[]
  /** How the last holder left the system */
  system: { baseState: BaseState; note: string | null; reservationId: number | null; since: string | null }
  /** Most recently ended reservations, newest first */
  recent: Reservation[]
}

interface Row {
  id: number
  state: State
  worktree: string
  session: string
  agent: string
  branch: string
  ref: string
  purpose: string
  lease_ms: number
  requested_at: number
  offered_at: number | null
  granted_at: number | null
  expires_at: number | null
  ended_at: number | null
  base_state: BaseState | null
  note: string | null
}

const LOST: State[] = ["expired", "dropped", "revoked"]

const iso = (ms: number | null) => (ms === null ? null : new Date(ms).toISOString())

function toReservation(row: Row): Reservation {
  return {
    id: row.id,
    state: row.state,
    worktree: row.worktree,
    session: row.session,
    agent: row.agent,
    branch: row.branch,
    ref: row.ref,
    purpose: row.purpose,
    leaseMinutes: row.lease_ms / MINUTE,
    requestedAt: new Date(row.requested_at).toISOString(),
    offeredAt: iso(row.offered_at),
    grantedAt: iso(row.granted_at),
    expiresAt: iso(row.expires_at),
    endedAt: iso(row.ended_at),
    baseState: row.base_state,
    note: row.note,
  }
}

/**
 * Same directory for every worktree, clone and agent product of this user.
 * Deliberately ignores HOME and XDG_STATE_HOME: a session that has them set
 * differently would otherwise get its own, always free slot.
 */
export function defaultStateDir(): string {
  return path.join(userInfo().homedir, ".local", "state", "zasis-sap-slot")
}

export class SapSlot {
  readonly #db: DatabaseSync
  readonly #now: () => number

  constructor(stateDir: string, now: () => number = Date.now) {
    mkdirSync(stateDir, { recursive: true, mode: 0o700 })
    this.#db = new DatabaseSync(path.join(stateDir, "slot.db"))
    this.#now = now
    this.#db.exec("PRAGMA busy_timeout = 10000")
    this.#transaction(() => {
      const { user_version: version } = this.#db.prepare("PRAGMA user_version").get() as { user_version: number }
      if (version === 0) this.#db.exec(SCHEMA)
      else if (version !== SCHEMA_VERSION) {
        throw new Error(
          `${stateDir} has schema version ${version}, this checkout supports ${SCHEMA_VERSION}. Update the older checkout to origin/main.`,
        )
      }
    })
  }

  close(): void {
    this.#db.close()
  }

  /** Joins the queue (or keeps the existing place) and takes the slot if it is this caller's turn. */
  request(caller: Caller, details: RequestDetails): Outcome {
    return this.#transaction(() => {
      const now = this.#now()
      const latest = this.#latest(caller)
      const values = [details.agent, details.branch, details.ref, details.purpose, details.leaseMinutes * MINUTE]
      if (latest && (latest.state === "held" || latest.state === "queued")) {
        this.#db
          .prepare("UPDATE reservations SET agent = ?, branch = ?, ref = ?, purpose = ?, lease_ms = ? WHERE id = ?")
          .run(...values, latest.id)
        if (latest.state === "held") this.#extendLease(latest.id)
        else this.#grantIfNext(latest.id)
        return this.#outcome(latest.id)
      }
      const { lastInsertRowid } = this.#db
        .prepare(
          `INSERT INTO reservations (state, worktree, session, agent, branch, ref, purpose, lease_ms, requested_at)
           VALUES ('queued', ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(caller.worktree, caller.session, ...values, now)
      const id = Number(lastInsertRowid)
      this.#grantIfNext(id)
      const outcome = this.#outcome(id)
      if (latest && LOST.includes(latest.state)) outcome.previousLoss = toReservation(latest)
      return outcome
    })
  }

  /** One step of waiting: takes the slot if it is this reservation's turn. */
  poll(id: number): Outcome {
    return this.#transaction(() => {
      if (this.#row(id)?.state === "queued") this.#grantIfNext(id)
      return this.#outcome(id)
    })
  }

  /** Confirms that the caller still holds the slot and restarts the lease. */
  renew(caller: Caller, id?: number, leaseMinutes?: number): Outcome {
    return this.#onOwn(caller, id, (row) => {
      if (row.state !== "held") return
      if (leaseMinutes !== undefined) {
        this.#db.prepare("UPDATE reservations SET lease_ms = ? WHERE id = ?").run(leaseMinutes * MINUTE, row.id)
      }
      this.#extendLease(row.id)
    })
  }

  release(caller: Caller, baseState: "base" | "not-base", note: string | null, id?: number): Outcome {
    return this.#onOwn(caller, id, (row) => {
      if (row.state === "held") this.#end(row.id, "released", note, baseState)
    })
  }

  leave(caller: Caller, id?: number): Outcome {
    return this.#onOwn(caller, id, (row) => {
      if (row.state === "queued") this.#end(row.id, "left", null)
    })
  }

  /** Manual override: ends the active reservation of somebody else. */
  revoke(id: number, reason: string): Outcome {
    return this.#transaction(() => {
      const row = this.#row(id)
      if (row?.state !== "held" && row?.state !== "queued") return { result: "none", reservation: null }
      this.#end(id, "revoked", reason, row.state === "held" ? "unknown" : null)
      return { result: "revoked", reservation: toReservation(this.#row(id)!) }
    })
  }

  status(): SlotStatus {
    return this.#transaction(() => {
      const holder = this.#holder()
      const last = this.#db
        .prepare(
          "SELECT * FROM reservations WHERE granted_at IS NOT NULL AND ended_at IS NOT NULL ORDER BY ended_at DESC, id DESC LIMIT 1",
        )
        .get() as unknown as Row | undefined
      const recent = this.#db
        .prepare("SELECT * FROM reservations WHERE ended_at IS NOT NULL ORDER BY ended_at DESC, id DESC LIMIT 5")
        .all() as unknown as Row[]
      return {
        holder: holder ? { ...toReservation(holder), expired: this.#isExpired(holder) } : null,
        queue: this.#queue().map(toReservation),
        system: {
          baseState: last?.base_state ?? "unknown",
          note: last?.note ?? null,
          reservationId: last?.id ?? null,
          since: iso(last?.ended_at ?? null),
        },
        recent: recent.map(toReservation),
      }
    })
  }

  // --- helpers, all called inside a transaction ---

  #transaction<T>(body: () => T): T {
    this.#db.exec("BEGIN IMMEDIATE")
    try {
      const result = body()
      this.#db.exec("COMMIT")
      return result
    } catch (error) {
      this.#db.exec("ROLLBACK")
      throw error
    }
  }

  #row(id: number): Row | undefined {
    return this.#db.prepare("SELECT * FROM reservations WHERE id = ?").get(id) as unknown as Row | undefined
  }

  #latest(caller: Caller): Row | undefined {
    return this.#db
      .prepare("SELECT * FROM reservations WHERE worktree = ? AND session = ? ORDER BY id DESC LIMIT 1")
      .get(caller.worktree, caller.session) as unknown as Row | undefined
  }

  #holder(): Row | undefined {
    return this.#db.prepare("SELECT * FROM reservations WHERE state = 'held'").get() as unknown as Row | undefined
  }

  #queue(): Row[] {
    return this.#db.prepare("SELECT * FROM reservations WHERE state = 'queued' ORDER BY id").all() as unknown as Row[]
  }

  #isExpired(holder: Row): boolean {
    return holder.expires_at! <= this.#now()
  }

  #onOwn(caller: Caller, id: number | undefined, action: (row: Row) => void): Outcome {
    return this.#transaction(() => {
      const row = id === undefined ? this.#latest(caller) : this.#row(id)
      if (!row || row.ended_at !== null) {
        const lost = row !== undefined && LOST.includes(row.state)
        return { result: lost ? "lost" : "none", reservation: lost ? toReservation(row) : null }
      }
      action(row)
      return this.#outcome(row.id)
    })
  }

  #outcome(id: number): Outcome {
    const row = this.#row(id)!
    return { result: LOST.includes(row.state) ? "lost" : (row.state as Result), reservation: toReservation(row) }
  }

  #extendLease(id: number): void {
    this.#db.prepare("UPDATE reservations SET expires_at = ? + lease_ms WHERE id = ?").run(this.#now(), id)
    // The slot may have been on offer because the lease had run out.
    this.#db.exec("UPDATE reservations SET offered_at = NULL WHERE state = 'queued'")
  }

  #end(id: number, state: State, note: string | null, baseState: BaseState | null = null): void {
    this.#db
      .prepare("UPDATE reservations SET state = ?, ended_at = ?, note = ?, base_state = ? WHERE id = ?")
      .run(state, this.#now(), note, baseState, id)
    this.#offerToFirst()
  }

  /** Starts the offer period of the first request in the queue if the slot can be taken. */
  #offerToFirst(): void {
    const holder = this.#holder()
    if (holder && !this.#isExpired(holder)) return
    const first = this.#queue()[0]
    if (first && first.offered_at === null) {
      this.#db.prepare("UPDATE reservations SET offered_at = ? WHERE id = ?").run(this.#now(), first.id)
    }
  }

  #grantIfNext(id: number): void {
    const now = this.#now()
    const holder = this.#holder()
    if (holder && !this.#isExpired(holder)) return

    this.#offerToFirst()
    let first = this.#queue()[0]
    while (first.id !== id) {
      if (first.offered_at! + OFFER_MINUTES * MINUTE > now) return
      this.#end(first.id, "dropped", `did not take the free slot within ${OFFER_MINUTES} minutes`)
      first = this.#queue()[0]
    }
    if (holder) {
      this.#end(holder.id, "expired", `lease ran out without renewal, taken over by #${id}`, "unknown")
    }
    this.#db
      .prepare("UPDATE reservations SET state = 'held', granted_at = ?, expires_at = ? + lease_ms WHERE id = ?")
      .run(now, now, id)
  }
}
