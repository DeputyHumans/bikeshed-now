// SPDX-License-Identifier: Apache-2.0
// The sync marker on every folder and document inside a tree synced with GitHub, and how it follows a move (SPEC §27).

/**
 * `sync` on an item's own record says it lies inside a tree mapped to a
 * GitHub repository: `root` is the mapped folder and `conn` the connection,
 * one repository and branch. Only the mapped folder itself carries
 * `isRoot: true`, with `root` its own id. Everything else in the tree copies
 * `root` and `conn` from its parent, never the parent's status fields, and an
 * item outside every tree has no `sync` field at all.
 *
 * It is derived where membership is derived, from the parent record the
 * membership transaction already reads (lib/folders.ts), so a move, a share,
 * a team change, an account move and the Trash carry it with no read of
 * their own. And for an item no tree holds, `inheritedMarker` is `{}`: its
 * writes carry no `sync` key and cost exactly what they cost before (O3).
 */

import type { DocumentData, DocumentReference, Firestore } from "firebase-admin/firestore";
import { FieldValue } from "firebase-admin/firestore";

export type SyncMarker = { root: string; conn: string; isRoot?: true };

const filled = (v: unknown): v is string => typeof v === "string" && v.length > 0;

function syncOf(data: unknown): Record<string, unknown> | null {
  const sync = (data as { sync?: unknown } | null | undefined)?.sync;
  return sync && typeof sync === "object" ? (sync as Record<string, unknown>) : null;
}

/** The marker a record carries, when both `root` and `conn` are there; its status fields are not part of it. */
export function markerOf(data: unknown): SyncMarker | null {
  const sync = syncOf(data);
  if (!sync || !filled(sync.root) || !filled(sync.conn)) return null;
  return { root: sync.root, conn: sync.conn, ...(sync.isRoot === true ? { isRoot: true as const } : {}) };
}

/** Is this record the mapped folder itself: `isRoot`, and `root` naming it. */
export function isMappingRoot(selfId: string, data: unknown): boolean {
  const marker = markerOf(data);
  return marker?.isRoot === true && marker.root === selfId;
}

/**
 * The `sync` part of a merge write: what an item's marker becomes under
 * `parent`, given what it holds now (`existing`, its patched record).
 *
 * A mapping root keeps its own marker wherever it is. Under a marked parent,
 * the item takes the parent's `root` and `conn`. Its own status fields say how
 * it stands with one connection, so it keeps them while its `conn` stays the
 * same and loses them when a move takes it to another; an `isRoot` that does
 * not name it goes too. Each is deleted key by key, which a merge needs said
 * explicitly. Under an unmarked parent, a marker it had is deleted. An item
 * that had none and gets none is `{}`, so nothing is written.
 *
 * Only a merge write may carry the result, since it can hold
 * `FieldValue.delete()`. A record being created has no `existing`, and then
 * the result never holds one.
 */
export function inheritedMarker(selfId: string, parent: unknown, existing: unknown): Record<string, unknown> {
  if (isMappingRoot(selfId, existing)) return {};
  const from = markerOf(parent);
  if (from) {
    const own = syncOf(existing) ?? {};
    const sameConn = own.conn === from.conn;
    const sync: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(own)) {
      if (key === "root" || key === "conn") continue;
      sync[key] = key === "isRoot" || !sameConn ? FieldValue.delete() : value;
    }
    return { sync: { ...sync, root: from.root, conn: from.conn } };
  }
  if ((existing as { sync?: unknown } | null | undefined)?.sync !== undefined) return { sync: FieldValue.delete() };
  return {};
}

/** Does a patch from `inheritedMarker`, or a root's own, change what the record holds. */
function changes(data: DocumentData, patch: Record<string, unknown>): boolean {
  if (!("sync" in patch)) return false;
  if (patch.sync instanceof FieldValue) return true;
  const had = syncOf(data) ?? {};
  return Object.entries(patch.sync as Record<string, unknown>).some(([k, v]) => v instanceof FieldValue || had[k] !== v);
}

/**
 * Settle one record's marker in a transaction of its own: from `own` for the
 * tree's root, otherwise from its parent folder as it stands now. Writes only
 * what changes, and never `updatedAt`: connecting a folder is not an edit to
 * anything in it. Null when the record is gone.
 */
async function settle(
  db: Firestore,
  ref: DocumentReference,
  parentField: "parentId" | "folderId",
  own?: (data: DocumentData) => Record<string, unknown>,
): Promise<boolean | null> {
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return null;
    const data = snap.data() ?? {};
    let patch: Record<string, unknown>;
    if (own) patch = own(data);
    else {
      const parentId = data[parentField];
      const parent = filled(parentId) ? await tx.get(db.collection("folders").doc(parentId)) : null;
      patch = inheritedMarker(ref.id, parent?.exists ? parent.data() : null, data);
    }
    if (!changes(data, patch)) return false;
    tx.set(ref, patch, { merge: true });
    return true;
  });
}

/**
 * Settle the root with `root`, then every folder and document beneath it from
 * its parent, parents before children, as `recomputeSubtree` walks
 * (lib/folders.ts). Counts the records written.
 */
async function walkTree(
  db: Firestore,
  rootId: string,
  root: (data: DocumentData) => Record<string, unknown>,
): Promise<{ folders: number; documents: number }> {
  const count = { folders: 0, documents: 0 };
  const queue: string[] = [rootId];
  const visited = new Set<string>();
  while (queue.length > 0) {
    const folderId = queue.shift() as string;
    if (visited.has(folderId)) continue;
    visited.add(folderId);
    const wrote = await settle(db, db.collection("folders").doc(folderId), "parentId", folderId === rootId ? root : undefined);
    if (wrote === null) continue;
    if (wrote) count.folders += 1;
    const docs = await db.collection("docs").where("folderId", "==", folderId).get();
    for (const d of docs.docs) if (await settle(db, d.ref, "folderId")) count.documents += 1;
    const children = await db.collection("folders").where("parentId", "==", folderId).get();
    for (const child of children.docs) queue.push(child.id);
  }
  return count;
}

/**
 * A mapping root's own marker on `conn`, as a merge patch. Its status fields
 * say how it stands with one connection, so, as `inheritedMarker` does for a
 * child, it keeps them while `conn` stays the same and each is deleted when
 * the root is marked for another.
 */
function rootMarker(rootFolderId: string, conn: string, existing: unknown): Record<string, unknown> {
  const own = syncOf(existing) ?? {};
  const sync: Record<string, unknown> = {};
  if (own.conn !== conn) {
    for (const key of Object.keys(own)) if (key !== "root" && key !== "conn" && key !== "isRoot") sync[key] = FieldValue.delete();
  }
  return { sync: { ...sync, root: rootFolderId, conn, isRoot: true } };
}

/**
 * Make `rootFolderId` a mapping root on `conn` and mark everything beneath it.
 * Whoever calls it has already checked that no other mapping sits above or
 * below it: mappings never nest.
 */
export function setTreeMarkers(db: Firestore, rootFolderId: string, conn: string): Promise<{ folders: number; documents: number }> {
  return walkTree(db, rootFolderId, (data) => rootMarker(rootFolderId, conn, data));
}

/** Take `rootFolderId`'s own marker away and with it the marker of everything beneath it. */
export function clearTreeMarkers(db: Firestore, rootFolderId: string): Promise<{ folders: number; documents: number }> {
  return walkTree(db, rootFolderId, (data) => (data.sync !== undefined ? { sync: FieldValue.delete() } : {}));
}
