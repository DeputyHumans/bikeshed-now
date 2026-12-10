// SPDX-License-Identifier: Apache-2.0
// A synced tree as a pass reads it to send: each folder's directory in the repository, each document beneath, and the folders whose names a clone can't hold (SPEC §27).

/**
 * Read-only. The walk goes down from the mapping's root by `parentId`, as
 * marking does (lib/github/marker.ts), and stops where marking stops: at a
 * folder that is another mapping's root (`isOtherRoot`), so a nested tree is
 * never sent twice, and at a folder in the Trash, which took everything in
 * it there. A folder's directory is the mapping's path and the names of the
 * folders down to it, exactly. Nothing outside the tree is read (O3).
 *
 * A listing that cannot be finished is `complete: false`, and nothing may be
 * planned from it: a document a partial listing missed would read as gone,
 * and its files would be deleted.
 *
 * A document somebody else listed in a folder here, giving that folder's
 * people access, is listed in that folder when it is its sync home: its
 * marker names this mapping, with `via` the folder (lib/github/marker.ts,
 * ruling R46). One equality query a folder finds them, a page at a time as
 * its own documents are. A document is listed once, at home when it is home
 * here too.
 */

import type { DocumentData, Firestore, Query } from "firebase-admin/firestore";
import { FieldPath } from "firebase-admin/firestore";
import { isPurged, isTrashed } from "../acl";
import { isOtherRoot, markerOf } from "./marker";
import { fileKeys, isPortableName, nameKey } from "./names";

export interface ListedFolder {
  id: string;
  /** Null for the mapping's root. */
  parentId: string | null;
  name: string;
  /** Its directory in the repository: the mapping's path for the root, `""` for the repository's root. */
  dir: string;
  /** Whose folder it is, for what only its owner's may do: ingest moves or trashes a folder whole only when it is the mapping owner's. */
  ownerUid: string;
  /** Its README pointer as its record holds it, when it holds one (lib/github/send.ts `writeReadmes`). */
  readme?: string;
}

export interface ListedDoc {
  id: string;
  /** The folder it is listed in: its home, or the folder somebody else listed it in. */
  folderId: string;
  /** Its folder's directory. */
  dir: string;
  data: DocumentData;
  /** Listed here by somebody other than its owner, its home elsewhere (ADR 0055). */
  placed?: true;
}

export interface TreeListing {
  complete: boolean;
  /** The root's own record failed `admit`: nothing beneath it was read, and nothing of it may be sent or planned. */
  closed?: true;
  folders: ListedFolder[];
  /** Every document beneath, in the Trash or not, folder by folder, each folder's in id order. */
  docs: ListedDoc[];
}

/** A folder's documents are read this many at a time, as marking reads them. */
const DOCUMENT_PAGE = 200;

const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const below = (dir: string, name: string) => (dir === "" ? name : `${dir}/${name}`);
const INCOMPLETE: TreeListing = { complete: false, folders: [], docs: [] };
/** A folder's README pointer, as its record holds it: a string, or nothing. */
const pointerOf = (data: DocumentData): { readme?: string } => (typeof data.readme === "string" ? { readme: data.readme } : {});

/**
 * Every folder and document in `rootId`'s tree on connection `connId`, whose
 * mapping is at `mappingPath`. Incomplete when the root is not this mapping's
 * root on this connection any more, or is gone or in the Trash, or when
 * `due` says the time is up. `closed`, with nothing beneath read, when
 * `admit` refuses the root's record as it is now, which is how sending holds
 * back a folder that turned less public than its repository.
 */
export async function listTree(
  db: Firestore,
  rootId: string,
  connId: string,
  mappingPath: string,
  due: () => boolean = () => false,
  admit: (root: DocumentData) => boolean = () => true,
): Promise<TreeListing> {
  const rootSnap = await db.collection("folders").doc(rootId).get();
  const root = rootSnap.data();
  const marker = markerOf(root);
  if (!rootSnap.exists || !root || isTrashed(root) || isPurged(root) || marker?.isRoot !== true || marker.root !== rootId || marker.conn !== connId) return INCOMPLETE;
  if (!admit(root)) return { complete: true, closed: true, folders: [], docs: [] };
  const first: ListedFolder = { id: rootId, parentId: null, name: String(root.name ?? ""), dir: mappingPath, ownerUid: String(root.ownerUid ?? ""), ...pointerOf(root) };
  /** A listing's marker names this mapping: one naming another is not this tree's to send. */
  const ours = (data: DocumentData) => {
    const m = markerOf(data);
    return m?.root === rootId && m.conn === connId;
  };
  const folders: ListedFolder[] = [first];
  const docs: ListedDoc[] = [];
  const queue = [first];
  const seen = new Set([rootId]);
  while (queue.length > 0) {
    if (due()) return INCOMPLETE;
    const at = queue.shift() as ListedFolder;
    // Its own documents, then those whose sync home is a listing here, by `sync.via`.
    for (const field of ["folderId", "sync.via"] as const) {
      let last: string | undefined;
      for (;;) {
        let page: Query = db.collection("docs").where(field, "==", at.id).orderBy(FieldPath.documentId()).limit(DOCUMENT_PAGE);
        if (last !== undefined) page = page.startAfter(last);
        const got = (await page.get()).docs;
        for (const d of got) {
          if (field === "folderId") docs.push({ id: d.id, folderId: at.id, dir: at.dir, data: d.data() });
          else if (ours(d.data())) docs.push({ id: d.id, folderId: at.id, dir: at.dir, data: d.data(), placed: true });
        }
        if (got.length < DOCUMENT_PAGE) break;
        last = got[got.length - 1].id;
        if (due()) return INCOMPLETE;
      }
    }
    const children = (await db.collection("folders").where("parentId", "==", at.id).get()).docs.map((c) => ({ id: c.id, data: c.data() }));
    for (const child of children.sort(byId)) {
      if (seen.has(child.id) || isTrashed(child.data) || isPurged(child.data) || isOtherRoot(rootId, child.data)) continue;
      seen.add(child.id);
      const name = String(child.data.name ?? "");
      const listed: ListedFolder = { id: child.id, parentId: at.id, name, dir: below(at.dir, name), ownerUid: String(child.data.ownerUid ?? ""), ...pointerOf(child.data) };
      folders.push(listed);
      queue.push(listed);
    }
  }
  // One copy: a document at home in this tree is listed there alone, however its marker reads.
  const home = new Set(docs.filter((d) => !d.placed).map((d) => d.id));
  return { complete: true, folders, docs: docs.filter((d) => !d.placed || !home.has(d.id)) };
}

/**
 * The documents a folder's name keeps at home (ruling 3b-S3-1), each with the
 * directory of the folder that does. A folder below the root whose name
 * won't work on every computer, or that shares a name in any case with a
 * folder beside it, or with a document beside it by its file name or its
 * directory form, refuses everything beneath it, at any depth, naming the
 * outermost such folder. The root's own name is never judged: its directory
 * is the mapping's path. A document in the Trash, or one not sent yet, holds
 * no name. Checks on the request path can be raced (a restore, a tree still
 * marking, a rename at connect time), so this is the last gate.
 */
export function folderNameRefusals(listing: TreeListing): Map<string, string> {
  const byParent = new Map<string, ListedFolder[]>();
  for (const f of listing.folders) if (f.parentId !== null) byParent.set(f.parentId, [...(byParent.get(f.parentId) ?? []), f]);
  const namesBeside = new Map<string, Set<string>>();
  for (const d of listing.docs) {
    const fileName = d.data.fileName;
    if (isTrashed(d.data) || isPurged(d.data) || typeof fileName !== "string" || fileName === "") continue;
    const keys = namesBeside.get(d.folderId) ?? new Set<string>();
    for (const key of fileKeys(fileName)) keys.add(key);
    namesBeside.set(d.folderId, keys);
  }
  const bad = new Set<string>();
  for (const [parentId, siblings] of byParent) {
    for (const f of siblings) {
      const key = nameKey(f.name);
      const twin = siblings.some((o) => o !== f && nameKey(o.name) === key);
      if (!isPortableName(f.name) || twin || namesBeside.get(parentId)?.has(key)) bad.add(f.id);
    }
  }
  const folderOf = new Map(listing.folders.map((f) => [f.id, f]));
  /** The outermost bad folder at or above `id`, or null. */
  const outermost = (id: string): ListedFolder | null => {
    let found: ListedFolder | null = null;
    for (let f = folderOf.get(id); f; f = f.parentId === null ? undefined : folderOf.get(f.parentId)) if (bad.has(f.id)) found = f;
    return found;
  };
  const refused = new Map<string, string>();
  if (bad.size === 0) return refused;
  for (const d of listing.docs) {
    const f = outermost(d.folderId);
    if (f) refused.set(d.id, f.dir);
  }
  return refused;
}
