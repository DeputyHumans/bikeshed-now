// SPDX-License-Identifier: Apache-2.0
// Deleting forever: what leaves the Trash for good, and the tombstone that keeps a document's id (SPEC §4, ADR 0025).

import * as admin from "firebase-admin";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { TRASH_RETENTION_MS, bucketName } from "../config";
import { batchOf, isPurged, isTrashed, trashedAtMs } from "./acl";
import { FORKS } from "./fork";
import { kindOf, persistDocMembership, persistFolderMembership, recomputeSubtree, type Kind } from "./folders";
import { platformFolders } from "./platform";
import { forgetFolder } from "./placements";
import { clearPresence } from "./presence";
import { asDocId } from "./address";

type Db = admin.firestore.Firestore;
type Data = admin.firestore.DocumentData;
type Ref = admin.firestore.DocumentReference;

/**
 * What deleting forever is
 * ------------------------
 * Only something in the Trash is ever deleted, and only two ways: by the
 * daily job once it has been there for 30 days, or earlier by its owner in
 * the browser with a code emailed to them (`POST /purge`). No agent can do
 * either (ADR 0025).
 *
 * A document goes in two steps. First one transaction confirms it is still in
 * the Trash, and still the caller's or still old enough, and replaces its
 * record with a TOMBSTONE, `{ purgedAt, purgePending }`: no owner, no member,
 * no title, nothing any gate or query keys on. From that moment every read
 * refuses it as a document nobody may read, every write path refuses it, as
 * each refused it while it was in the Trash, and an upload that finished
 * early cannot land. Its fork record goes and its original's fork count drops
 * in the same transaction, so a rerun cannot count it twice. Then everything
 * else is deleted: every subcollection (versions with their threads and
 * comments, trust, viewers, views, acl, events, link grants), its public
 * mirror, its `bindings/{id}` record of the design it wears and the template
 * it came from, every Storage object under `docs/{id}/` (the slash matters: without
 * it `docs/plan` is also `docs/plan-2`), and its live-editing state. Last,
 * `purgePending` goes, and a run that stopped before that is finished by the
 * next daily one.
 *
 * The tombstone stays for good, so the id is never given to another
 * document: a stale link, a fork's lineage or an agent's saved cursor that
 * names it finds nothing, never a stranger's document.
 *
 * A folder's record is deleted outright. Its id is random, never reused, and
 * nothing outside it is keyed by it. What it held is decided per item: what
 * went to the Trash with it and is the purger's goes too; what is someone
 * else's stays in their Trash, to come back at their root; and anything
 * still live inside, which only a race with the Trash itself can leave, goes
 * to its owner's root rather than be stranded under a folder that is gone.
 */

/** Which items a purge may take. */
export interface PurgeScope {
  /** Only this account's own: the browser's early purge. Absent for the daily job, which takes anyone's. */
  ownerUid?: string;
  /** Only what has been in the Trash since this moment or before, epoch ms. */
  trashedBefore?: number;
  /** Only what went to the Trash together, with one folder. */
  batch?: string;
  /**
   * Only what is in these folders, a folder being in its own: the platform
   * trees, for a superadmin deleting one built-in early, whoever owns it
   * (SPEC §4, §26). Asked again in every transaction, as the rest is.
   */
  within?: ReadonlySet<string>;
}

/** `place` is where `within` looks: the folder a document is filed in, or a folder's own id. */
function inScope(data: Data, scope: PurgeScope, place?: unknown): boolean {
  if (!isTrashed(data)) return false;
  if (scope.within !== undefined && !(typeof place === "string" && scope.within.has(place))) return false;
  if (scope.ownerUid !== undefined && data.ownerUid !== scope.ownerUid) return false;
  if (scope.batch !== undefined && batchOf(data) !== scope.batch) return false;
  if (scope.trashedBefore !== undefined) {
    const at = trashedAtMs(data);
    if (at === null || at > scope.trashedBefore) return false;
  }
  return true;
}

export type DocumentOutcome = "purged" | "finished" | "skipped";

/**
 * Delete a document forever, when it is in the Trash and in scope. Returns
 * `purged` when this call made the tombstone, `finished` when it completed a
 * purge an earlier call began, and `skipped` when there was nothing to do.
 */
export async function purgeDocument(db: Db, id: string, scope: PurgeScope = {}): Promise<DocumentOutcome> {
  const ref = db.collection("docs").doc(id);
  const step = await db.runTransaction(async (tx): Promise<"tombstoned" | "pending" | "skipped"> => {
    const data = (await tx.get(ref)).data();
    if (!data) return "skipped";
    if (isPurged(data)) return data.purgePending === true ? "pending" : "skipped";
    if (!inScope(data, scope, data.folderId)) return "skipped";
    const fork = await tx.get(db.collection(FORKS).doc(id));
    const parentId = fork.exists ? fork.get("parentId") : null;
    const parent = typeof parentId === "string" && parentId ? await tx.get(db.collection("docs").doc(parentId)) : null;
    // A full overwrite, not a merge: nothing of the record survives but this.
    tx.set(ref, { purgedAt: FieldValue.serverTimestamp(), purgePending: true });
    if (fork.exists) tx.delete(fork.ref);
    const forks = Number((parent?.data()?.stats as { forks?: unknown } | undefined)?.forks ?? 0);
    if (parent?.exists && forks > 0) {
      tx.update(parent.ref, { "stats.forks": FieldValue.increment(-1) });
    }
    return "tombstoned";
  });
  if (step === "skipped") return "skipped";
  await finishDocument(db, ref);
  return step === "tombstoned" ? "purged" : "finished";
}

/**
 * Everything but the tombstone, idempotently, and all at once: none of it
 * depends on the rest, and how fast this goes is how much the daily job
 * reaches before its deadline. `purgePending` goes only once all of it has.
 */
async function finishDocument(db: Db, ref: Ref): Promise<void> {
  const collections = await ref.listCollections();
  await Promise.all([
    ...collections.map((collection) => db.recursiveDelete(collection)),
    db.collection("public").doc(ref.id).delete(),
    // Beside the record, not under it: which design it wears and which template it came from (SPEC §25, §26).
    db.collection("bindings").doc(ref.id).delete(),
    admin.storage().bucket(bucketName()).deleteFiles({ prefix: `docs/${ref.id}/` }),
    // A large download built for it lives beside the document's files (SPEC §24).
    admin.storage().bucket(bucketName()).deleteFiles({ prefix: `downloads/${ref.id}/` }),
    clearPresence(asDocId(ref.id)),
  ]);
  await ref.update({ purgePending: FieldValue.delete() });
}

export interface FolderOutcome {
  /** Folders deleted, this one included. */
  folders: number;
  /** Documents deleted forever. */
  documents: number;
}

/** A folder's part of the Trash, as one purge of it would find it. */
interface Subtree {
  /** The folders it would delete, parents first: the root, then what went with it. */
  folders: Ref[];
  /** The documents it would delete forever. */
  documents: Ref[];
  /** Those, counted by kind. */
  items: KindCounts;
  /** Documents that went with it but are someone else's, which stay in their Trash. */
  theirs: number;
  /** Those, counted by kind. */
  theirItems: KindCounts;
  /** Anything still out of the Trash inside it, which goes to its owner's root. */
  live: { documents: Ref[]; folders: Ref[] };
}

async function subtreeOf(db: Db, root: Ref, contents: PurgeScope): Promise<Subtree> {
  const tree: Subtree = { folders: [], documents: [], items: noKinds(), theirs: 0, theirItems: noKinds(), live: { documents: [], folders: [] } };
  const queue: Ref[] = [root];
  const seen = new Set<string>();
  while (queue.length > 0) {
    const folder = queue.shift() as Ref;
    if (seen.has(folder.id)) continue;
    seen.add(folder.id);
    tree.folders.push(folder);
    const [docs, children] = await Promise.all([
      db.collection("docs").where("folderId", "==", folder.id).get(),
      db.collection("folders").where("parentId", "==", folder.id).get(),
    ]);
    for (const d of docs.docs) {
      const data = d.data();
      if (!isTrashed(data)) tree.live.documents.push(d.ref);
      else if (inScope(data, contents, data.folderId)) {
        tree.documents.push(d.ref);
        tree.items[kindOf(data)] += 1;
      } else if (batchOf(data) === contents.batch) {
        tree.theirs += 1;
        tree.theirItems[kindOf(data)] += 1;
      }
    }
    for (const child of children.docs) {
      const data = child.data();
      if (!isTrashed(data)) tree.live.folders.push(child.ref);
      else if (inScope(data, contents, child.id)) queue.push(child.ref);
    }
  }
  return tree;
}

/** The folder in scope, and the scope of what went with it; null when it is not in scope. */
async function folderInScope(db: Db, id: string, scope: PurgeScope): Promise<{ root: Ref; data: Data; contents: PurgeScope } | null> {
  const root = db.collection("folders").doc(id);
  const data = (await root.get()).data();
  if (!data || !inScope(data, scope, id)) return null;
  // Everything in the batch went at the same moment, give or take the
  // seconds the walk took, so only the folder itself is held to the date.
  const contents: PurgeScope = { batch: batchOf(data) as string, ownerUid: scope.ownerUid, within: scope.within };
  return { root, data, contents };
}

/**
 * Delete a folder forever, when it is in the Trash and in scope, with what
 * went with it that the scope allows: for its owner's early purge, what is
 * theirs; for the daily job, everything in its batch. Null when the folder
 * was not in scope, so nothing was done.
 */
export async function purgeFolder(db: Db, id: string, scope: PurgeScope = {}): Promise<FolderOutcome | null> {
  const found = await folderInScope(db, id, scope);
  if (!found) return null;
  const tree = await subtreeOf(db, found.root, found.contents);
  const counts: FolderOutcome = { folders: 0, documents: 0 };
  for (const ref of tree.live.documents) await persistDocMembership(db, ref, () => ({ folderId: null }));
  for (const ref of tree.live.folders) {
    await persistFolderMembership(db, ref, () => ({ parentId: null }));
    await recomputeSubtree(db, ref.id);
  }
  for (const ref of tree.documents) {
    if ((await purgeDocument(db, ref.id, found.contents)) === "purged") counts.documents += 1;
  }
  // Deepest first, and each only while it is still what was decided on: a
  // folder restored in the meantime is left as its owner now has it.
  for (const folder of [...tree.folders].reverse()) {
    const held = folder.id === id ? scope : found.contents;
    const gone = await db.runTransaction(async (tx) => {
      const snap = await tx.get(folder);
      if (!snap.exists || !inScope(snap.data() as Data, held, folder.id)) return false;
      tx.delete(folder);
      return true;
    });
    if (!gone) continue;
    for (const collection of await folder.listCollections()) await db.recursiveDelete(collection);
    // Other people's documents filed in it are listed elsewhere still, and
    // never in a folder that is not there (ADR 0055).
    await forgetFolder(db, folder.id);
    counts.folders += 1;
  }
  return counts;
}

/**
 * How many of each kind a purge takes, so the dialog and the email say
 * "1 template, 1 design system and 1 folder" rather than call every one a
 * document (SPEC §4, §26).
 */
export type KindCounts = Record<Kind, number>;

function noKinds(): KindCounts {
  return { document: 0, template: 0, design: 0 };
}

/** One of each kind and more than one, in the product's words (the Trash's rows, app/src/workspace/spaces.ts). */
const NOUNS: Record<Kind, readonly [string, string]> = {
  document: ["document", "documents"],
  template: ["template", "templates"],
  design: ["design system", "design systems"],
};

/** What one item is, in a sentence: "template". */
export function nounOf(kind: Kind): string {
  return NOUNS[kind][0];
}

/**
 * "1 template, 1 design system and 1 folder": each kind counted, in the
 * order the spaces are listed, folders last, leaving out any kind there is
 * none of. Empty when there is nothing at all.
 */
export function countedByKind(items: KindCounts, folders = 0): string {
  const rows: Array<readonly [number, string, string]> = [
    ...(["document", "template", "design"] as const).map((k) => [items[k], ...NOUNS[k]] as const),
    [folders, "folder", "folders"],
  ];
  const parts = rows.filter(([n]) => n > 0).map(([n, one, many]) => `${n} ${n === 1 ? one : many}`);
  return parts.length <= 1 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/**
 * What a purge would take, said before anyone is asked for a code.
 * `documents` counts every kind together, as it always has; `items`, and a
 * folder's `theirItems`, count them by kind, and one item says its own.
 */
export type PurgeSummary =
  | { kind: "document"; item: Kind; title: string; versions: number; builtIn?: true }
  | { kind: "folder"; title: string; documents: number; folders: number; theirs: number; items: KindCounts; theirItems: KindCounts; builtIn?: true }
  | { kind: "all"; documents: number; folders: number; items: KindCounts };

/**
 * Who may delete early beyond their own Trash: a superadmin, who keeps the
 * built-ins, one at a time (SPEC §4, §26). Everything in a Trash at once is
 * never more than its own account's, a superadmin's included.
 */
export interface PurgeRights {
  keeps?: boolean;
}

/**
 * The scope one target is deleted in, and whether it is a built-in: its
 * owner's, or for a superadmin's built-in every owner's within the platform
 * trees, a root in the Trash included, as the daily job would take it.
 */
async function oneScope(db: Db, ownerUid: string, target: { kind: "document" | "folder"; id: string }, { keeps = false }: PurgeRights): Promise<{ scope: PurgeScope; builtIn: boolean }> {
  const within = new Set((await platformFolders(db)).map((s) => s.id));
  const place = target.kind === "folder" ? target.id : (await db.collection("docs").doc(target.id).get()).data()?.folderId;
  const builtIn = typeof place === "string" && within.has(place);
  return { scope: keeps && builtIn ? { within } : { ownerUid }, builtIn };
}

/**
 * What an early purge of `target` would delete, or null when the target is
 * not in this account's Trash, or for a superadmin not a built-in in the
 * Trash either. Counted as the purge will find it, so the dialog and the
 * email say what will actually go, and a built-in says it is one.
 */
export async function describePurge(db: Db, ownerUid: string, target: PurgeTarget, rights: PurgeRights = {}): Promise<PurgeSummary | null> {
  if ("all" in target) {
    const { docs, folders } = await ownTrash(db, ownerUid);
    const items = noKinds();
    for (const d of docs) items[kindOf(d.data())] += 1;
    return docs.length + folders.length === 0 ? null : { kind: "all", documents: docs.length, folders: folders.length, items };
  }
  const { scope, builtIn } = await oneScope(db, ownerUid, target, rights);
  const marked = builtIn ? { builtIn: true as const } : {};
  if (target.kind === "document") {
    const ref = db.collection("docs").doc(target.id);
    const data = (await ref.get()).data();
    if (!data || !inScope(data, scope, data.folderId)) return null;
    const versions = (await ref.collection("versions").count().get()).data().count;
    return { kind: "document", item: kindOf(data), title: String(data.title ?? target.id), versions, ...marked };
  }
  const found = await folderInScope(db, target.id, scope);
  if (!found) return null;
  const tree = await subtreeOf(db, found.root, found.contents);
  return {
    kind: "folder",
    title: String(found.data.name ?? "Untitled folder"),
    documents: tree.documents.length,
    folders: tree.folders.length - 1,
    theirs: tree.theirs,
    items: tree.items,
    theirItems: tree.theirItems,
    ...marked,
  };
}

/** One item, or everything: what a code is asked for and confirms. */
export type PurgeTarget = { all: true } | { kind: "document" | "folder"; id: string };

type Snap = admin.firestore.QueryDocumentSnapshot;

/** What one account owns that is in the Trash, by owner uid, so it is right across a change of address. */
export async function ownTrash(db: Db, ownerUid: string): Promise<{ docs: Snap[]; folders: Snap[] }> {
  const [docs, folders] = await Promise.all([
    db.collection("docs").where("ownerUid", "==", ownerUid).get(),
    db.collection("folders").where("ownerUid", "==", ownerUid).get(),
  ]);
  const trashed = (s: Snap) => isTrashed(s.data());
  return { docs: docs.docs.filter(trashed), folders: folders.docs.filter(trashed) };
}

/**
 * Is `target` in this account's Trash? What `describePurge` decides, without
 * counting: a confirm needs only the answer, and the purge walks again anyway.
 */
export async function inOwnTrash(db: Db, ownerUid: string, target: PurgeTarget, rights: PurgeRights = {}): Promise<boolean> {
  if ("all" in target) {
    const { docs, folders } = await ownTrash(db, ownerUid);
    return docs.length + folders.length > 0;
  }
  const { scope } = await oneScope(db, ownerUid, target, rights);
  if (target.kind === "folder") return (await folderInScope(db, target.id, scope)) !== null;
  const data = (await db.collection("docs").doc(target.id).get()).data();
  return !!data && inScope(data, scope, data.folderId);
}

/** Add what one purge took to a running count. */
function add(into: FolderOutcome, out: FolderOutcome | null): boolean {
  if (!out) return false;
  into.folders += out.folders;
  into.documents += out.documents;
  return true;
}

/** A document's purge as a count: one document, or nothing. */
const one = (outcome: DocumentOutcome): FolderOutcome | null => (outcome === "purged" ? { folders: 0, documents: 1 } : null);

/**
 * An early purge of `target`, which must be in this account's Trash, or for
 * a superadmin a built-in in the Trash. Everything at once is only ever the
 * account's own.
 */
export async function purgeOwn(db: Db, ownerUid: string, target: PurgeTarget, rights: PurgeRights = {}): Promise<FolderOutcome> {
  if ("all" in target) return purgeAllOwn(db, ownerUid);
  const { scope } = await oneScope(db, ownerUid, target, rights);
  if (target.kind === "document") return one(await purgeDocument(db, target.id, scope)) ?? { folders: 0, documents: 0 };
  return (await purgeFolder(db, target.id, scope)) ?? { folders: 0, documents: 0 };
}

/** Everything in one account's Trash, deleted forever: its folders with what of theirs went with them, then the rest. */
async function purgeAllOwn(db: Db, ownerUid: string): Promise<FolderOutcome> {
  const counts: FolderOutcome = { folders: 0, documents: 0 };
  const scope = { ownerUid };
  for (const f of (await ownTrash(db, ownerUid)).folders) add(counts, await purgeFolder(db, f.id, scope));
  // Read again: the folders took what of theirs went with them.
  for (const d of (await ownTrash(db, ownerUid)).docs) add(counts, one(await purgeDocument(db, d.id, scope)));
  return counts;
}

export interface DailyReport {
  /** Documents deleted forever by this run. */
  documents: number;
  /** Folders deleted by this run. */
  folders: number;
  /** Purges an earlier run began and this one finished. */
  finished: number;
  /** Stopped at its deadline with more to do; the next run carries on. */
  more: boolean;
}

/** How many records the daily job reads at a time. */
const PAGE = 100;

/**
 * The daily job: finish any purge a run left part way, then delete forever
 * everything that has been in the Trash for 30 days, until `deadline`. What
 * it does not reach today it reaches tomorrow; an item a day late is the
 * cost, and the report says so.
 */
/** How long a daily run works before it stops and leaves the rest: well inside its 540 s timeout. */
const DAILY_BUDGET_MS = 8 * 60_000;

export async function purgeExpired(db: Db, now = Date.now(), deadline = now + DAILY_BUDGET_MS): Promise<DailyReport> {
  const report: DailyReport = { documents: 0, folders: 0, finished: 0, more: false };
  const late = () => Date.now() > deadline;
  const pending = await db.collection("docs").where("purgePending", "==", true).limit(PAGE).get();
  for (const d of pending.docs) {
    if (late()) return { ...report, more: true };
    if ((await purgeDocument(db, d.id)) === "finished") report.finished += 1;
  }
  const scope = { trashedBefore: now - TRASH_RETENTION_MS };
  const cutoff = Timestamp.fromMillis(scope.trashedBefore);
  const purgers = [
    ["docs", async (id: string) => one(await purgeDocument(db, id, scope))],
    ["folders", (id: string) => purgeFolder(db, id, scope)],
  ] as const;
  for (const [kind, purge] of purgers) {
    for (;;) {
      const page = await db.collection(kind).where("trashed.at", "<=", cutoff).limit(PAGE).get();
      let progressed = false;
      for (const item of page.docs) {
        if (late()) return { ...report, more: true };
        if (add(report, await purge(item.id))) progressed = true;
      }
      // A page that took nothing would be read again forever.
      if (page.docs.length < PAGE || !progressed) break;
    }
  }
  return report;
}
