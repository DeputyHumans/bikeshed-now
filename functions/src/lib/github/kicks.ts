// SPDX-License-Identifier: Apache-2.0
// The kick: one idempotent record asking a connection to be reconciled, written by the central triggers (SPEC §27).

import type { DocumentReference, Firestore } from "firebase-admin/firestore";
import { Timestamp } from "firebase-admin/firestore";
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
