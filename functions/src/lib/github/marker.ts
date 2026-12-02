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

import type { DocumentData, DocumentReference, Firestore, Query } from "firebase-admin/firestore";
import { FieldPath, FieldValue } from "firebase-admin/firestore";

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
 * Is this record the root of another mapping than `rootId`'s: `isRoot`, with a
 * `root` that is not `rootId`. Mappings never nest, but whatever reads or
 * writes a tree stops at such a folder all the same, so a tree nested by any
 * path stays its own mapping's alone.
 */
export function isOtherRoot(rootId: string, data: unknown): boolean {
  const marker = markerOf(data);
  return marker?.isRoot === true && marker.root !== rootId;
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

/** What a walk is asked: where to stop, where it stopped last, and the clock it stops by. */
export interface WalkOptions {
  /** Stop starting folders and documents at this time (ms), once at least one is begun; absent, walk to the end. */
  deadline?: number;
  /**
   * Where an earlier chunk of the same walk stopped: its pending folder queue,
   * as a JSON array of ids, headed by `{ folder, after? }` when it stopped
   * among that folder's documents, `after` the last of them it settled in id
   * order, or absent for none.
   */
  cursor?: string;
  now?: () => number;
  /** The largest cursor kept, in bytes of its JSON; `MAX_CURSOR_BYTES` unless a test makes it smaller. */
  maxCursorBytes?: number;
}

/** Records written, whether the walk reached its end, and where to carry on when it did not. */
export interface WalkResult {
  folders: number;
  documents: number;
  done: boolean;
  cursor?: string;
}

/**
 * The largest cursor kept, in bytes of its JSON: room for tens of thousands of
 * folder ids within a mapping record's 1 MiB, with the record's other fields
 * beside it. A longer queue is not kept, and the next chunk walks again from
 * the root, which a queue that long would rarely need.
 */
export const MAX_CURSOR_BYTES = 900_000;

/** A folder's documents are read this many at a time, so a huge folder is never read, or held, whole. */
const DOCUMENT_PAGE = 200;

const isId = (v: unknown): v is string => filled(v) && !v.includes("/");

/** A folder still to walk: its id, or, where a chunk stopped among its documents, the folder and the last of them it settled. */
type Pending = string | { folder: string; after?: string };

/** A folder a chunk stopped inside: settled already, its documents carrying on after `after`, or from the first. */
const isInside = (v: unknown): v is { folder: string; after?: string } => {
  if (!v || typeof v !== "object" || Array.isArray(v)) return false;
  const o = v as Record<string, unknown>;
  return isId(o.folder) && (o.after === undefined || isId(o.after)) && Object.keys(o).every((k) => k === "folder" || k === "after");
};

/** The queue a cursor names, or the root alone for none, or one that is not ours to read. */
function queueOf(cursor: string | undefined, rootId: string): Pending[] {
  if (typeof cursor !== "string") return [rootId];
  try {
    const parsed: unknown = JSON.parse(cursor);
    if (Array.isArray(parsed) && parsed.length > 0 && parsed.every((v, i) => isId(v) || (i === 0 && isInside(v)))) return parsed as Pending[];
  } catch {
    /* not a cursor: start from the root */
  }
  return [rootId];
}

type Patch = (data: DocumentData) => Record<string, unknown>;

/**
 * Settle one record's marker in a transaction of its own: from `own` when it
 * is given, otherwise from its parent folder as it stands now. Writes only
 * what changes, and never `updatedAt`: connecting a folder is not an edit to
 * anything in it. Null when the record is gone, or `inTree` says it has left
 * the tree being walked.
 */
async function settle(
  db: Firestore,
  ref: DocumentReference,
  parentField: "parentId" | "folderId",
  own?: Patch,
  inTree?: (data: DocumentData) => boolean,
): Promise<boolean | null> {
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return null;
    const data = snap.data() ?? {};
    if (inTree && !inTree(data)) return null;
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
 * Settle the root with `root`, then every folder and document beneath it,
 * with `item` or else from its parent, parents before children, as
 * `recomputeSubtree` walks (lib/folders.ts), each folder's documents in id
 * order, read a page at a time. Counts the records written.
 *
 * With a `deadline`, it starts no folder and no document once the time has
 * come, after at least one, so every chunk makes progress however many
 * documents one folder holds; it then answers `done: false` and the pending
 * queue as `cursor`, headed by the folder it stopped inside, if it did, and
 * the last document it settled there. A cursor whose JSON is over
 * `MAX_CURSOR_BYTES` is not kept, and the next chunk starts again from the
 * root. Settling writes only what changes, so walking a part again costs
 * reads and writes nothing.
 *
 * A walk touches only what lies inside its tree: a folder the queue names
 * that has since left the tree is not settled, nor anything beneath it, and
 * a folder that is another mapping's root is neither settled nor walked into.
 */
async function walkTree(db: Firestore, rootId: string, root: Patch, item: Patch | undefined, opts: WalkOptions = {}): Promise<WalkResult> {
  const now = opts.now ?? Date.now;
  const count = { folders: 0, documents: 0 };
  const queue = queueOf(opts.cursor, rootId);
  const visited = new Set<string>();
  const beyond = (data: DocumentData) => isOtherRoot(rootId, data);
  const inTree = (data: DocumentData) => Array.isArray(data.ancestors) && data.ancestors.includes(rootId) && !beyond(data);
  // Records begun in this chunk: a folder carried on inside was begun by the chunk before.
  let started = 0;
  const due = () => opts.deadline !== undefined && started > 0 && now() >= opts.deadline;
  const stop = (pending: Pending[]): WalkResult => {
    const cursor = JSON.stringify(pending);
    const fits = Buffer.byteLength(cursor, "utf8") <= (opts.maxCursorBytes ?? MAX_CURSOR_BYTES);
    return { ...count, done: false, ...(fits ? { cursor } : {}) };
  };
  while (queue.length > 0) {
    if (due()) return stop(queue);
    const head = queue.shift() as Pending;
    const { folder: folderId, after } = typeof head === "string" ? { folder: head, after: undefined } : head;
    if (visited.has(folderId)) continue;
    visited.add(folderId);
    if (typeof head === "string") started += 1;
    const isRoot = folderId === rootId;
    const wrote = await settle(db, db.collection("folders").doc(folderId), "parentId", isRoot ? root : item, isRoot ? undefined : inTree);
    if (wrote === null) continue;
    if (wrote) count.folders += 1;
    let last = after;
    for (;;) {
      let page: Query = db.collection("docs").where("folderId", "==", folderId).orderBy(FieldPath.documentId()).limit(DOCUMENT_PAGE);
      if (last !== undefined) page = page.startAfter(last);
      const docs = (await page.get()).docs;
      for (const d of docs) {
        if (due()) return stop([{ folder: folderId, ...(last !== undefined ? { after: last } : {}) }, ...queue]);
        started += 1;
        if (await settle(db, d.ref, "folderId", item)) count.documents += 1;
        last = d.id;
      }
      if (docs.length < DOCUMENT_PAGE) break;
    }
    const children = await db.collection("folders").where("parentId", "==", folderId).get();
    for (const child of children.docs) if (!beyond(child.data())) queue.push(child.id);
  }
  return { ...count, done: true };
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
export function setTreeMarkers(db: Firestore, rootFolderId: string, conn: string, opts: WalkOptions = {}): Promise<WalkResult> {
  return walkTree(db, rootFolderId, (data) => rootMarker(rootFolderId, conn, data), undefined, opts);
}

/**
 * Take the marker of `rootFolderId`'s mapping on `conn` away from it and
 * everything beneath it: only a marker naming this root and this connection.
 * A removal retried after the folder was connected again, to another branch,
 * finds that connection's markers and leaves them.
 */
export function clearTreeMarkers(db: Firestore, rootFolderId: string, conn: string, opts: WalkOptions = {}): Promise<WalkResult> {
  const ours: Patch = (data) => {
    const sync = syncOf(data);
    return sync && sync.root === rootFolderId && sync.conn === conn ? { sync: FieldValue.delete() } : {};
  };
  return walkTree(db, rootFolderId, ours, ours, opts);
}
