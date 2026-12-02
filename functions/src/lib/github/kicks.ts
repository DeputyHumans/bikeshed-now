// SPDX-License-Identifier: Apache-2.0
// The kick: one idempotent record asking a connection to be reconciled, written by the central triggers (SPEC §27).

import type { Firestore } from "firebase-admin/firestore";
import { Timestamp } from "firebase-admin/firestore";

/** A kick expires, by the TTL policy on `githubKicks.expireAt`, a day after it is made. */
const DAY_MS = 24 * 60 * 60 * 1000;

export type Kick = {
  conn: string;
  source: "doc" | "folder";
  /** The document or folder id that changed. */
  ref: string;
  /** The event type, or `folder.write`. Never a payload or content. */
  type: string;
  at: Timestamp;
};

/** One kick per event and connection, so a redelivery names the same record. */
export const kickId = (eventId: string, conn: string): string => `${eventId}~${conn}`;

/**
 * Ask the reconciler to look at `conn`. `create()` makes it idempotent: a
 * redelivered event finds its kick there, keeps its first `at`, and writes
 * nothing. ALREADY_EXISTS is that case; anything else is thrown and the
 * trigger retried, as `recordTriggered` does (lib/events.ts).
 */
export async function kick(db: Firestore, eventId: string, k: Kick): Promise<void> {
  try {
    await db
      .collection("githubKicks")
      .doc(kickId(eventId, k.conn))
      .create({ ...k, expireAt: Timestamp.fromMillis(Date.now() + DAY_MS) });
  } catch (err) {
    const code = (err as { code?: unknown }).code;
    if (code === 6 || /already exists/i.test(String((err as Error).message))) return;
    throw err;
  }
}
