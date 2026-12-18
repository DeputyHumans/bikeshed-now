// SPDX-License-Identifier: Apache-2.0
// The kick: one idempotent record asking a connection to be reconciled, written by the central triggers (SPEC §27).

import { randomBytes } from "node:crypto";
import type { DocumentReference, Firestore } from "firebase-admin/firestore";
import { Timestamp } from "firebase-admin/firestore";
import { githubSync } from "../../config";
import { kickId } from "./ids";

/** A kick expires, by the TTL policy on `githubKicks.expireAt`, a day after it is made. */
const DAY_MS = 24 * 60 * 60 * 1000;

export type Kick = {
  conn: string;
  source: "doc" | "folder" | "webhook" | "connect" | "op" | "continue" | "open";
  /** The document or folder id that changed, or for `open` the document a reader opened; for the other sources, the repository id. */
  ref: string;
  /** The event type, `folder.write`, `connect`, the op's name or `continue`. Never a payload or content. */
  type: string;
  at: Timestamp;
};

/** Where the kick for one event and connection lives, and what it holds: never a payload or content. */
export function kickRecord(db: Firestore, eventId: string, k: Kick): { ref: DocumentReference; data: Kick & { expireAt: Timestamp } } {
  return {
    ref: db.collection("githubKicks").doc(kickId(eventId, k.conn)),
    data: { ...k, expireAt: Timestamp.fromMillis(Date.now() + DAY_MS) },
  };
}

/**
 * Ask the reconciler to look at `conn`. `create()` makes it idempotent: a
 * redelivered event finds its kick there, keeps its first `at`, and writes
 * nothing. ALREADY_EXISTS is that case; anything else is thrown and the
 * trigger retried, as `recordTriggered` does (lib/events.ts).
 */
export async function kick(db: Firestore, eventId: string, k: Kick): Promise<void> {
  const { ref, data } = kickRecord(db, eventId, k);
  try {
    await ref.create(data);
  } catch (err) {
    const code = (err as { code?: unknown }).code;
    if (code === 6 || /already exists/i.test(String((err as Error).message))) return;
    throw err;
  }
}

/**
 * The connections a cascade moved copies away from or to: a folder's move,
 * Trash, restore or deletion, or a walk marking or clearing a tree. Each is
 * kicked as it first joins, outside any transaction, so a cascade that
 * throws or runs out of time has asked for it already (ruling R62), and all
 * of them again once the cascade is done, so a pass that ran meanwhile looks
 * once more and finds every document where it went (ruling R58). One kick
 * each time, never one for each document. `except` is a walk's own
 * connection, whose pass is the one walking. Nothing while sync is off, as
 * the triggers write nothing then, and nothing for a cascade that moves no
 * copy, which costs nothing more (O3).
 */
export class Moved {
  /** Each connection seen, with its first kick: a document's write that finds it already seen waits for that kick too, as documents are written side by side. */
  private readonly seen = new Map<string, Promise<void>>();
  private readonly event: string;

  constructor(
    private readonly db: Firestore,
    /** The folder the cascade started from: the kicks' `ref`. */
    private readonly folderId: string,
    private readonly except: string | null = null,
  ) {
    this.event = `sync-home:${folderId}:${randomBytes(9).toString("hex")}`;
  }

  /** Take in connections a committed write moved a copy between, kicking each the first time it is seen. */
  async add(conns: Iterable<string>): Promise<void> {
    for (const conn of conns) {
      if (conn === this.except) continue;
      let asked = this.seen.get(conn);
      if (asked === undefined) {
        asked = this.ask(conn, "first");
        this.seen.set(conn, asked);
      }
      await asked;
    }
  }

  /** The cascade is done: every connection seen is asked again. */
  async finish(): Promise<void> {
    for (const conn of [...this.seen.keys()].sort()) await this.ask(conn, "end");
  }

  private async ask(conn: string, when: "first" | "end"): Promise<void> {
    if (githubSync() === "off") return;
    await kick(this.db, `${this.event}:${when}`, { conn, source: "folder", ref: this.folderId, type: "sync.home", at: Timestamp.now() });
  }
}
