// SPDX-License-Identifier: Apache-2.0
// Recent: the designs a person applied last, newest first, written by the server when one is applied (SPEC §25).

import * as admin from "firebase-admin";

type Db = admin.firestore.Firestore;

/** How many designs Recent remembers. */
export const RECENT_DESIGNS = 12;

/** The ids Recent holds, as stored: strings, newest first, at most RECENT_DESIGNS. */
export function recentDesignIds(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string" && x.length > 0 && x.length <= 128).slice(0, RECENT_DESIGNS) : [];
}

/**
 * Remembers that a person applied a design: chose it for a new document, a
 * restyle or a folder. Written once the change is made, never for a preview,
 * so it means what they used and follows them to every device. The account
 * rules leave the field to its owner, so it needs no rule of its own.
 */
export async function rememberDesign(db: Db, uid: string, designId: string): Promise<void> {
  const ref = db.collection("users").doc(uid);
  await db.runTransaction(async (tx) => {
    const now = recentDesignIds((await tx.get(ref)).data()?.recentDesigns);
    tx.set(ref, { recentDesigns: [designId, ...now.filter((id) => id !== designId)].slice(0, RECENT_DESIGNS) }, { merge: true });
  });
}
