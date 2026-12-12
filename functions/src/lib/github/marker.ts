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
 *
 * A document has one sync home (ruling R45). Its home folder is it when that
 * is in a synced tree; otherwise the oldest folder somebody else listed it in
 * that their listing gave access to, through a `folder:` grant, when that is
 * (ADR 0055). Then its marker says so with `via`, the listing's folder, which
 * is how the tree's walk finds it (lib/github/tree.ts). The folders a grant
 * names are read by the membership transaction already, so this too costs no
 * read of its own.
 */

import type { DocumentData, DocumentReference, Firestore, Query, Transaction } from "firebase-admin/firestore";
import { FieldPath, FieldValue, Timestamp } from "firebase-admin/firestore";
import { folderIdOf, grantLists, grantsOf } from "../access";
import { isTrashed } from "../acl";
import { storedPlacements } from "../audience";
import { githubSync } from "../../config";
import { kickRecord, Moved } from "./kicks";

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

/** A folder somebody listed a document in that their listing gave access to: the folder's record, and when it was listed (ms). */
export interface Granting {
  folderId: string;
  data: unknown;
  at: number;
}

/**
 * The `sync` part of a merge write: what a document's marker becomes, from
 * its home folder's record (`home`), the folders it is listed in that give
 * their people access (`granting`), and what it holds now (`existing`, its
 * patched record). The one place its sync home is chosen (ruling R45).
 *
 * A mapping root keeps its own marker wherever it is. A marked home gives the
 * item its `root` and `conn`, whatever lists it. Otherwise the oldest marked
 * listing does, by `at`, the lower folder id first when two are as old, and
 * `via` names it. Its own status fields say how it stands with one
 * connection, so it keeps them while its `conn` stays the same and loses them
 * when it goes to another; an `isRoot` that does not name it goes too, and a
 * `via` that no longer says where it syncs from. Each is deleted key by key,
 * which a merge needs said explicitly. With nothing marked, a marker it had is
 * deleted, and so is a folder's README pointer, and an item that had neither
 * and gets none is `{}`, so nothing is written. Who can read it is not asked:
 * a public repository is the send's to hold (ruling R47).
 *
 * Only a merge write may carry the result, since it can hold
 * `FieldValue.delete()`. A record being created has no `existing`, and then
 * the result never holds one.
 */
export function syncHome(selfId: string, home: unknown, granting: ReadonlyArray<Granting>, existing: unknown): Record<string, unknown> {
  if (isMappingRoot(selfId, existing)) return {};
  let from = markerOf(home);
  let via: string | null = null;
  if (!from) {
    let oldest: Granting | null = null;
    for (const g of granting) {
      if (!markerOf(g.data)) continue;
      if (!oldest || g.at < oldest.at || (g.at === oldest.at && g.folderId < oldest.folderId)) oldest = g;
    }
    if (oldest) [from, via] = [markerOf(oldest.data), oldest.folderId];
  }
  if (from) {
    const own = syncOf(existing) ?? {};
    const sameConn = own.conn === from.conn;
    const sync: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(own)) {
      if (key === "root" || key === "conn" || key === "via") continue;
      sync[key] = key === "isRoot" || !sameConn ? FieldValue.delete() : value;
    }
    if (via !== null) sync.via = via;
    else if (Object.hasOwn(own, "via")) sync.via = FieldValue.delete();
    return { sync: { ...sync, root: from.root, conn: from.conn } };
  }
  // A README pointer is a pass's, on a folder inside a tree: outside every tree it goes, with the marker.
  const gone = pointerGone(existing);
  if ((existing as { sync?: unknown } | null | undefined)?.sync !== undefined) return { sync: FieldValue.delete(), ...gone };
  return gone;
}

/**
 * A folder's README pointer, as a merge's delete of it when the record holds
 * one (lib/github/send.ts `writeReadmes`): nothing for every other record, so
 * an item outside every tree still writes nothing more (O3).
 */
function pointerGone(existing: unknown): Record<string, unknown> {
  return existing !== null && typeof existing === "object" && Object.hasOwn(existing, "readme") ? { readme: FieldValue.delete() } : {};
}

/**
 * The `sync` part of a merge write for an item under `parent` alone: a
 * folder, or a document as its home decides it. `syncHome` with no listing.
 */
export function inheritedMarker(selfId: string, parent: unknown, existing: unknown): Record<string, unknown> {
  return syncHome(selfId, parent, [], existing);
}

/** The folder a marker says a document syncs through, when somebody else's listing is its sync home. */
export function viaOf(data: unknown): string | null {
  const via = syncOf(data)?.via;
  return markerOf(data) && filled(via) ? via : null;
}

/** Where a document syncs from, as its marker says: its root, its connection, and the listing's folder when it is one. */
type SyncFrom = { root: string; conn: string; via: string | null } | null;

const syncFrom = (data: unknown): SyncFrom => {
  const m = markerOf(data);
  return m ? { root: m.root, conn: m.conn, via: viaOf(data) } : null;
};

/**
 * The connections to ask for a pass when merging `patch`, what `syncHome`
 * gave, onto `existing` moves a document's sync home: its root, connection
 * or `via` differs after the write (ruling R54). The one it left and the one
 * it went to, once each. None when it stays where it was, and none for a
 * document with no marker before or after, which costs nothing more (O3).
 */
export function syncHomeMoved(existing: unknown, patch: Record<string, unknown>): string[] {
  const was = syncFrom(existing);
  let now: SyncFrom = was;
  if (patch.sync instanceof FieldValue) now = null;
  else if (patch.sync && typeof patch.sync === "object") {
    const s = patch.sync as Record<string, unknown>;
    const via = filled(s.via) ? s.via : s.via instanceof FieldValue ? null : was?.via ?? null;
    now = filled(s.root) && filled(s.conn) ? { root: s.root, conn: s.conn, via } : null;
  }
  if (was?.root === now?.root && was?.conn === now?.conn && was?.via === now?.via) return [];
  return [...new Set([was?.conn, now?.conn].filter(filled))];
}

/**
 * The kick a write that may change whether a document can be in a public
 * repository adds to its own transaction: its visibility, its expiry, or its
 * date applied (ruling R61). Only for a document that syncs through somebody
 * else's listing, whose copy the send may have to take back (ruling R47); a
 * document at home in a synced tree goes with its folder, whose own check
 * covers it, and any other has no copy anywhere, so writes nothing (O3).
 * `event` names the change, so a transaction run again writes the same kick.
 */
export function publicKick(db: Firestore, docId: string, data: unknown, event: string): { ref: DocumentReference; data: DocumentData } | null {
  const marker = markerOf(data);
  if (!marker || viaOf(data) === null || githubSync() === "off") return null;
  return kickRecord(db, `sync-public:${docId}:${event}`, { conn: marker.conn, source: "doc", ref: docId, type: "sync.public", at: Timestamp.now() });
}

/**
 * The folders a document is listed in by other people whose listing gives
 * access there, a `folder:` grant naming it, with when each was listed (ms):
 * what `syncHome` chooses among, once each folder's record is read.
 */
export function grantingListings(data: unknown): { folderId: string; at: number }[] {
  const granted = new Set(grantLists(grantsOf(data as object)).flat().map(folderIdOf).filter((id): id is string => id !== null));
  return storedPlacements(data as object)
    .filter((p) => granted.has(p.folderId))
    .map((p) => {
      const ms = p.at?.toMillis?.();
      return { folderId: p.folderId, at: typeof ms === "number" && Number.isFinite(ms) ? ms : 0 };
    });
}

/** Does a patch from `inheritedMarker`, or a root's own, change what the record holds: a cleared README pointer with it among them. */
function changes(data: DocumentData, patch: Record<string, unknown>): boolean {
  if (patch.readme instanceof FieldValue && Object.hasOwn(data, "readme")) return true;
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

/**
 * A folder still to walk: its id, or, where a chunk stopped among its
 * documents, the folder and the last of them it settled; `placed` when it had
 * settled its own and was among those listed there by other people.
 */
type Inside = { folder: string; after?: string; placed?: true };
type Pending = string | Inside;

/** A folder a chunk stopped inside: settled already, its documents carrying on after `after`, or from the first. */
const isInside = (v: unknown): v is Inside => {
  if (!v || typeof v !== "object" || Array.isArray(v)) return false;
  const o = v as Record<string, unknown>;
  return isId(o.folder) && (o.after === undefined || isId(o.after)) && (o.placed === undefined || o.placed === true) && Object.keys(o).every((k) => k === "folder" || k === "after" || k === "placed");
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
 * Each folder a document's listings give access in, read through `tx` as the
 * membership transaction reads them: one in the Trash, or gone, gives nothing.
 */
async function readGranting(db: Firestore, tx: Transaction, data: DocumentData): Promise<Granting[]> {
  const out: Granting[] = [];
  for (const { folderId, at } of grantingListings(data)) {
    if (!isId(folderId)) continue;
    const snap = await tx.get(db.collection("folders").doc(folderId));
    if (snap.exists && !isTrashed(snap.data())) out.push({ folderId, data: snap.data(), at });
  }
  return out;
}

/** A tree being disconnected from one connection, as a document's walk sees it. */
interface Clearing {
  rootId: string;
  conn: string;
}

/**
 * Settle one document's marker in a transaction of its own, by `syncHome`
 * from its home and the folders its listings give access in as they stand
 * now, the latter read only when its home is in no tree. When `clearing`, only
 * a marker naming that tree's root and connection is touched, and no folder
 * of that tree counts, whatever it is marked with as the walk passes: what is
 * left is a listing's in a tree still synced, or nothing. Writes only what
 * changes, and never `updatedAt`, and hands `moved` each connection its copy
 * left or went to, as any attempt found them: one run again after its
 * commit's answer was lost finds nothing to move (ruling R62). Null when the
 * document is gone.
 */
async function settleDocument(db: Firestore, ref: DocumentReference, clearing: Clearing | null, moved: Moved): Promise<boolean | null> {
  const moving = new Set<string>();
  const wrote = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return null;
    const data = snap.data() ?? {};
    const mine = markerOf(data);
    if (clearing && (mine?.root !== clearing.rootId || mine.conn !== clearing.conn)) return false;
    const outside = (id: string, folder: unknown) => !clearing || (id !== clearing.rootId && !(Array.isArray((folder as DocumentData | undefined)?.ancestors) && (folder as DocumentData).ancestors.includes(clearing.rootId)));
    const homeId = data.folderId;
    const home = filled(homeId) ? await tx.get(db.collection("folders").doc(homeId)) : null;
    const homeData = home?.exists && outside(homeId, home.data()) ? home.data() : null;
    const granting = markerOf(homeData) ? [] : (await readGranting(db, tx, data)).filter((g) => outside(g.folderId, g.data));
    const patch = syncHome(ref.id, homeData, granting, data);
    if (!changes(data, patch)) return false;
    tx.set(ref, patch, { merge: true });
    for (const conn of syncHomeMoved(data, patch)) moving.add(conn);
    return true;
  });
  await moved.add(moving);
  return wrote;
}

/**
 * Settle one folder's marker in a transaction of its own: from `own` when it
 * is given, otherwise from its parent folder as it stands now. Writes only
 * what changes, and never `updatedAt`: connecting a folder is not an edit to
 * anything in it. Null when the record is gone, or `inTree` says it has left
 * the tree being walked.
 */
async function settle(
  db: Firestore,
  ref: DocumentReference,
  parentField: "parentId",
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
 * Settle the root with `root`, then every folder beneath it with `item` or
 * else from its parent, and every document in each, parents before children,
 * as `recomputeSubtree` walks (lib/folders.ts): each folder's own documents
 * in id order, read a page at a time, then likewise those other people listed
 * there, whose sync home it may be. A document is settled by `syncHome`, so
 * one leaving a tree takes the listing that still syncs, if any. Counts the
 * records written.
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
async function walkTree(db: Firestore, rootId: string, conn: string, root: Patch, item: Patch | undefined, clearing: Clearing | null, opts: WalkOptions = {}): Promise<WalkResult> {
  // This chunk's walk asks every other connection a copy left or went to for a pass, as each joins and once more as it hands
  // over or ends; its own connection's pass is the one walking (rulings R58, R62).
  const moved = new Moved(db, rootId, conn);
  const result = await walkChunk(db, rootId, root, item, clearing, opts, moved);
  await moved.finish();
  return result;
}

async function walkChunk(
  db: Firestore,
  rootId: string,
  root: Patch,
  item: Patch | undefined,
  clearing: Clearing | null,
  opts: WalkOptions,
  moved: Moved,
): Promise<WalkResult> {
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
    // Its own documents, then those listed here by others, each a page at a time in id order.
    for (const placed of typeof head === "object" && head.placed ? [true] : [false, true]) {
      let last = placed === (typeof head === "object" && head.placed === true) ? after : undefined;
      const field = placed ? "placedIn" : "folderId";
      for (;;) {
        let page: Query = db.collection("docs").where(field, placed ? "array-contains" : "==", folderId).orderBy(FieldPath.documentId()).limit(DOCUMENT_PAGE);
        if (last !== undefined) page = page.startAfter(last);
        const docs = (await page.get()).docs;
        for (const d of docs) {
          if (due()) return stop([{ folder: folderId, ...(placed ? { placed: true as const } : {}), ...(last !== undefined ? { after: last } : {}) }, ...queue]);
          last = d.id;
          // One at home here was settled with the folder's own.
          if (placed && d.data().folderId === folderId) continue;
          started += 1;
          if (await settleDocument(db, d.ref, clearing, moved)) count.documents += 1;
        }
        if (docs.length < DOCUMENT_PAGE) break;
      }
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
  return walkTree(db, rootFolderId, conn, (data) => rootMarker(rootFolderId, conn, data), undefined, null, opts);
}

/**
 * Take the marker of `rootFolderId`'s mapping on `conn` away from it and
 * everything beneath it: only a marker naming this root and this connection.
 * A removal retried after the folder was connected again, to another branch,
 * finds that connection's markers and leaves them, for that connection's own
 * walk. A document losing this tree's marker takes the marker of a listing of
 * it in a tree still synced, outside this one, when it has one. A folder's
 * README pointer goes with its marker: only a pass writes one, and only on a
 * folder in a connected tree (lib/github/send.ts `writeReadmes`).
 */
export function clearTreeMarkers(db: Firestore, rootFolderId: string, conn: string, opts: WalkOptions = {}): Promise<WalkResult> {
  const ours: Patch = (data) => {
    const sync = syncOf(data);
    if (!sync || sync.root !== rootFolderId || sync.conn !== conn) return {};
    return { sync: FieldValue.delete(), ...pointerGone(data) };
  };
  return walkTree(db, rootFolderId, conn, ours, ours, { rootId: rootFolderId, conn }, opts);
}
