// SPDX-License-Identifier: Apache-2.0
// The Trash: moving a document or a folder out of everyone's reach, and back (SPEC §4, ADR 0024).

import * as admin from "firebase-admin";
import { FieldValue } from "firebase-admin/firestore";
import { randomBytes } from "crypto";
import { TRASH_RETENTION_MS } from "../config";
import { batchOf, canManageSharing, canManageFolder, isTrashed, trashedAtMs, type DocAclData, type FolderAclData } from "./acl";
import { eventActor, type EventInput } from "./events";
import { findGrantsForFolder, kindOf, persistDocMembership, persistFolderMembership, SPACE_NAME, type Change } from "./folders";
import { Moved } from "./github/kicks";
import { load, ManagementError, type ManagementContext } from "./management";
import { isSuperadmin, platformFolders, platformTrash } from "./platform";
import { ownTrash } from "./purge";
import { asDocId, docRef as docRefOf } from "./address";

type Db = admin.firestore.Firestore;
type Data = admin.firestore.DocumentData;

/**
 * What the Trash is
 * -----------------
 * A document in the Trash is its owner's alone and frozen: its members are
 * the owner (computeMembership), so the rules refuse everyone else the record,
 * and every read and write path refuses it as it refuses an expired document
 * (acl.ts isFrozen), the public mirror and every link included. Nothing is
 * deleted: its versions, feedback, grants and links stay where they are, so
 * Restore gives back exactly what it took.
 *
 * `trashed` on the record says so: `{ at, by, batch, with? }`. `by` is the
 * uid of whoever moved it there, never an address: its owner, the owner of
 * the folder it went with, or, for a built-in, a superadmin (`maintainer`,
 * SPEC §26), whose uid it then is while the item stays its owner's.
 * `batch` is shared by everything trashed together, which
 * is what restoring a folder brings back. `with` names the folder a document
 * or subfolder went with, as it was named then, because its owner may not be
 * able to read that folder once it is in the Trash. Where an item was is its
 * `folderId` or `parentId`, unchanged while it is trashed. Restore writes
 * `trashed: null`.
 *
 * A folder takes everything in it, other people's documents included, and
 * each owner can bring back their own: it comes back at their root while the
 * folder stays in the Trash. Nothing here deletes anything: an item leaves
 * the Trash for good only through lib/purge.ts, 30 days after it arrived or
 * earlier from the browser with an emailed code.
 */

interface TrashMark {
  at: FieldValue;
  by: string;
  batch: string;
  with?: { folderId: string; name: string };
}

function newBatch(): string {
  return randomBytes(9).toString("base64url");
}

/** The folder an item went to the Trash with, by id, or null. */
function withOf(data: Data | undefined): string | null {
  const t = data?.trashed as { with?: { folderId?: unknown } } | null | undefined;
  return t && typeof t.with?.folderId === "string" ? t.with.folderId : null;
}

function mark(ctx: ManagementContext, batch: string, along?: { folderId: string; name: string }): TrashMark {
  return { at: FieldValue.serverTimestamp(), by: ctx.caller.uid, batch, ...(along ? { with: along } : {}) };
}

function event(ctx: ManagementContext, type: "doc.trashed" | "doc.restored", data: Record<string, unknown>): EventInput {
  return { type, audience: "editors", actor: eventActor(ctx.actor), data };
}

/**
 * Where a restored item goes: back into `folderId` while that folder exists
 * and is not in the Trash itself, otherwise its owner's root. Read inside the
 * restoring transaction, so a folder trashed a moment earlier is seen.
 */
async function placeFor(db: Db, read: Parameters<Change>[1], folderId: unknown): Promise<string | null> {
  if (typeof folderId !== "string" || !folderId) return null;
  const snap = await read(db.collection("folders").doc(folderId));
  return snap.exists && !isTrashed(snap.data()) ? folderId : null;
}

/**
 * The document's owner moves it to the Trash. Idempotent: already there, it
 * says so. `unless` is a caller's judgement of the document as the writing
 * transaction reads it, a sentence when it must stay out: a sync pass that
 * decided on what it read earlier refuses, 409 with `changed`, a document
 * changed since (SPEC §27).
 */
export async function trashDocument(
  ctx: ManagementContext,
  asked: string,
  { unless }: { unless?: (current: Data) => string | null } = {},
): Promise<{ id: string; batch: string }> {
  const { id, ref, data, maintainer } = await load(ctx, "document", asked, false, { unpublishedToo: true, trash: true });
  if (!maintainer && !canManageSharing(data as DocAclData, ctx.caller.emailLower)) {
    throw new ManagementError(403, "only the owner can move a document to the Trash");
  }
  const fresh = newBatch();
  let batch = fresh;
  const change: Change = (current) => {
    if (isTrashed(current)) {
      batch = batchOf(current) ?? fresh;
      return {};
    }
    const refused = unless?.(current);
    if (refused) throw new ManagementError(409, refused, { changed: true });
    return { trashed: mark(ctx, fresh) };
  };
  await persistDocMembership(ctx.db, ref, change, (_m, before) => (isTrashed(before) ? [] : [event(ctx, "doc.trashed", { batch: fresh })]));
  return { id, batch };
}

/** The document's owner brings it back, into its folder while that folder is still there. */
export async function restoreDocument(ctx: ManagementContext, asked: string): Promise<{ id: string; folderId: string | null }> {
  const { id, ref, data, maintainer } = await load(ctx, "document", asked, false, { unpublishedToo: true, trash: true });
  if (!maintainer && !canManageSharing(data as DocAclData, ctx.caller.emailLower)) {
    throw new ManagementError(403, "only the owner can restore a document");
  }
  let folderId: string | null = typeof data.folderId === "string" ? data.folderId : null;
  const change: Change = async (current, read) => {
    if (!isTrashed(current)) {
      folderId = typeof current.folderId === "string" ? current.folderId : null;
      return {};
    }
    folderId = await placeFor(ctx.db, read, current.folderId);
    return { trashed: null, folderId };
  };
  await persistDocMembership(ctx.db, ref, change, (_m, before) =>
    isTrashed(before) ? [event(ctx, "doc.restored", { batch: batchOf(before), to: folderId })] : [],
  );
  return { id, folderId };
}

/**
 * Walk a folder's subtree, parents before children, applying `folder` and
 * `doc`, each given the node's id, to each node in its own membership transaction, as recomputeSubtree
 * does. `descend` decides whether a folder's contents are visited at all, and
 * `enter` whether a subfolder is, as its listing reads it.
 * Counts what each change actually changed, by id, so a transaction retried
 * is not counted twice and a node left as it was is not counted at all, and
 * decides `descend` from the record as its transaction left it, not a re-read.
 */
async function walk(
  db: Db,
  rootId: string,
  folder: (id: string) => Change,
  doc: (id: string) => Change,
  docEvents: (before: Data) => EventInput[],
  descend: (data: Data | undefined) => boolean,
  enter: (folder: { id: string; data: Data }) => boolean = () => true,
): Promise<{ folders: number; documents: number }> {
  const changed = { folders: new Set<string>(), documents: new Set<string>() };
  const written = new Map<string, Data>();
  const counted = (into: Set<string>, id: string, change: Change): Change => async (data, read) => {
    const patch = await change(data, read);
    if (Object.keys(patch).length > 0) into.add(id);
    else into.delete(id);
    written.set(id, { ...data, ...patch });
    return patch;
  };
  const queue = [rootId];
  const seen = new Set<string>();
  // Every connection a document's copy left or went to, as a folder in the Trash stops giving access and one restored gives it
  // again: kicked as it joins and once more when the walk is done, never once for each document (rulings R58, R62).
  const moved = new Moved(db, rootId);
  while (queue.length > 0) {
    const id = queue.shift() as string;
    if (seen.has(id)) continue;
    seen.add(id);
    const ref = db.collection("folders").doc(id);
    const result = await persistFolderMembership(db, ref, counted(changed.folders, id, folder(id)));
    if (!result || !descend(written.get(id))) continue;
    const [docs, children, granting] = await Promise.all([
      db.collection("docs").where("folderId", "==", id).get(),
      db.collection("folders").where("parentId", "==", id).get(),
      findGrantsForFolder(db, id),
    ]);
    for (const d of docs.docs) {
      await persistDocMembership(db, d.ref, counted(changed.documents, d.id, doc(d.id)), (_m, before) => docEvents(before), { moved });
    }
    // Documents somebody else filed here, giving this folder's people access:
    // a folder in the Trash gives nothing, and one restored gives it again
    // (ADR 0055). They are not in the Trash themselves, so neither counted
    // nor changed but for who can read them.
    const home = new Set(docs.docs.map((d) => d.id));
    for (const docId of granting) {
      if (!home.has(docId)) await persistDocMembership(db, docRefOf(db, asDocId(docId)), undefined, undefined, { moved });
    }
    for (const child of children.docs) if (enter({ id: child.id, data: child.data() })) queue.push(child.id);
  }
  await moved.finish();
  return { folders: changed.folders.size, documents: changed.documents.size };
}

/**
 * The folder's owner moves it to the Trash with everything in it, other
 * people's documents too. Anything already in the Trash keeps its own batch,
 * so restoring this folder later does not bring it back.
 *
 * `unless` is a caller's judgement of each document inside, and
 * `unlessFolder` of the folder itself and each folder inside that is not in
 * the Trash, a sentence when the folder must stay where it is: a sync pass
 * that decided on what it read earlier refuses a folder moved, or holding
 * anything changed, since (SPEC §27).
 * Each judges everything inside once before anything is written, so a
 * refusal then writes nothing, and again in each item's own write, so no
 * change between the two goes to the Trash: one refused there brings back
 * what already went, and the folder is left as it was. Either refusal, and a
 * folder already in the Trash, is 409 with `changed`. A folder inside that
 * `leave` names is no part of it: neither judged nor moved, it stays where it
 * is with everything in it.
 */
export async function trashFolder(
  ctx: ManagementContext,
  id: string,
  {
    unless,
    unlessFolder,
    leave = () => false,
  }: {
    unless?: (doc: { id: string; data: Data }) => string | null;
    unlessFolder?: (folder: { id: string; data: Data }) => string | null;
    leave?: (folder: { id: string; data: Data }) => boolean;
  } = {},
): Promise<{ id: string; batch: string; folders: number; documents: number }> {
  const { data, maintainer } = await load(ctx, "folder", id, false, { trash: true });
  if (!maintainer && !canManageFolder(data as FolderAclData, ctx.caller.emailLower)) {
    throw new ManagementError(403, "only the owner can move a folder to the Trash");
  }
  const judged = unless !== undefined || unlessFolder !== undefined;
  if (judged) {
    // Never finished on a caller's judgement: whoever put it there may be part way.
    if (isTrashed(data)) throw new ManagementError(409, "it is in the Trash already", { changed: true });
    const refused = unlessFolder?.({ id, data }) ?? (await firstRefused(ctx.db, id, { doc: unless, folder: unlessFolder, leave }));
    if (refused) throw new ManagementError(409, refused, { changed: true });
  }
  // Already in the Trash: finish with its own batch. A walk that stopped part
  // way, a timeout on a large folder, is completed by asking again.
  const batch = batchOf(data) ?? newBatch();
  const along = { folderId: id, name: typeof data.name === "string" ? data.name : "Untitled folder" };
  const set = (withFolder: boolean): Change => (current) =>
    isTrashed(current) ? {} : { trashed: mark(ctx, batch, withFolder ? along : undefined) };
  /** An item, judged where its own write reads it when a caller asked: every document, and each folder not in the Trash, this one included. */
  const judgedSet = (judge: ((item: { id: string; data: Data }) => string | null) | undefined, itemId: string, folder: boolean): Change => (current, read) => {
    const refused = folder && isTrashed(current) ? null : judge?.({ id: itemId, data: current });
    if (refused) throw new ManagementError(409, refused, { changed: true });
    // Everything but the folder itself names the folder it went with.
    return set(!folder || itemId !== id)(current, read);
  };
  try {
    const counts = await walk(
      ctx.db,
      id,
      (folderId) => judgedSet(unlessFolder, folderId, true),
      (docId) => judgedSet(unless, docId, false),
      (before) => (isTrashed(before) ? [] : [event(ctx, "doc.trashed", { batch, with: along })]),
      // A subfolder already in the Trash took its contents with it then.
      (current) => batchOf(current) === batch,
      (folder) => !leave(folder),
    );
    return { id, batch, ...counts };
  } catch (error) {
    if (!(judged && error instanceof ManagementError && error.detail.changed === true)) throw error;
    // Something inside changed as the walk reached it: what already went comes back with the folder, as it was.
    await restoreFolder(ctx, id);
    throw error;
  }
}

/**
 * The first sentence a judgement gives an item in a folder's subtree, as a
 * Trash walk would reach it, or null: every document of the folder and of
 * each folder beneath it that is not in the Trash on its own, each such
 * folder too, and nothing in a folder `leave` names. Reads only.
 */
async function firstRefused(
  db: Db,
  rootId: string,
  judge: {
    doc?: (doc: { id: string; data: Data }) => string | null;
    folder?: (folder: { id: string; data: Data }) => string | null;
    leave: (folder: { id: string; data: Data }) => boolean;
  },
): Promise<string | null> {
  const queue = [rootId];
  const seen = new Set<string>();
  while (queue.length > 0) {
    const at = queue.shift() as string;
    if (seen.has(at)) continue;
    seen.add(at);
    const [docs, children] = await Promise.all([
      db.collection("docs").where("folderId", "==", at).get(),
      db.collection("folders").where("parentId", "==", at).get(),
    ]);
    for (const d of docs.docs) {
      const refused = judge.doc?.({ id: d.id, data: d.data() });
      if (refused) return refused;
    }
    for (const child of children.docs) {
      const folder = { id: child.id, data: child.data() };
      if (isTrashed(folder.data) || judge.leave(folder)) continue;
      const refused = judge.folder?.(folder);
      if (refused) return refused;
      queue.push(child.id);
    }
  }
  return null;
}

/**
 * The folder's owner brings it back with everything that went into the Trash
 * with it and has not come back on its own since. It returns to its parent
 * while that is still there, otherwise to the owner's root.
 */
export async function restoreFolder(ctx: ManagementContext, id: string): Promise<{ id: string; parentId: string | null; folders: number; documents: number }> {
  const { data, maintainer } = await load(ctx, "folder", id, false, { trash: true });
  if (!maintainer && !canManageFolder(data as FolderAclData, ctx.caller.emailLower)) {
    throw new ManagementError(403, "only the owner can restore a folder");
  }
  // Its batch while it is still in the Trash. Once it is out, whatever a
  // restore that stopped part way left behind still names it as the folder it
  // went with, so asking again finishes the job.
  const batch = batchOf(data);
  const inBatch = (current: Data | undefined) => (batch ? batchOf(current) === batch : withOf(current) === id);
  let parentId: string | null = typeof data.parentId === "string" ? data.parentId : null;
  const counts = await walk(
    ctx.db,
    id,
    (folderId) => async (current, read) => {
      if (!inBatch(current)) return {};
      if (folderId !== id) return { trashed: null };
      parentId = await placeFor(ctx.db, read, current.parentId);
      return { trashed: null, parentId };
    },
    () => (current) => (inBatch(current) ? { trashed: null } : {}),
    (before) => (inBatch(before) ? [event(ctx, "doc.restored", { batch: batchOf(before) })] : []),
    // A folder that stays in the Trash keeps its contents there with it.
    (current) => !isTrashed(current),
  );
  return { id, parentId, ...counts };
}

export interface TrashedItem {
  kind: "document" | "folder";
  /**
   * Which space it is in, named as list_documents and list_folders name it:
   * the Trash is one for every space, so a template and a design system say
   * what they are, as does a folder of either (SPEC §26).
   */
  space: string;
  id: string;
  title: string;
  /** When it went, in epoch milliseconds. */
  trashedAt: number | null;
  /** When the daily job deletes it forever, in epoch milliseconds. */
  deletesAt: number | null;
  batch: string | null;
  /** The folder it went with, as it was named then; null when it went on its own. */
  with: { folderId: string; name: string } | null;
  /** The folder it was in, which Restore puts it back into while that is still there. */
  was: string | null;
  /**
   * Built in: filed in a platform tree, or a folder of one (SPEC §26). A
   * superadmin's Trash lists every one of them, whoever owns it.
   */
  builtIn: boolean;
}

type Snapshot = admin.firestore.DocumentSnapshot;

/** Each item once, the caller's own first. */
function once(own: Snapshot[], more: Snapshot[]): Snapshot[] {
  const seen = new Set(own.map((s) => s.id));
  return [...own, ...more.filter((s) => !seen.has(s.id))];
}

/**
 * What is in the caller's Trash: what they own and is in it, and for a
 * superadmin every built-in in the Trash too, whoever owns it or moved it
 * there, a platform root included (SPEC §4, §26); newest first, each once.
 * By owner uid, so it is right across an account's change of address, and
 * with no index beyond the single-field ones.
 */
export async function listTrash(ctx: ManagementContext): Promise<{ documents: TrashedItem[]; folders: TrashedItem[] }> {
  const own = await ownTrash(ctx.db, ctx.caller.uid);
  const keeps = isSuperadmin(ctx.caller.emailLower);
  // What makes something built in, asked only when there is something to ask it of.
  const trees = keeps || own.docs.length + own.folders.length > 0 ? await platformFolders(ctx.db) : [];
  const inTree = new Set(trees.map((s) => s.id));
  const kept = keeps ? await platformTrash(ctx.db, trees) : { docs: [], folders: [] };
  const docs = once(own.docs, kept.docs);
  const folders = once(own.folders, kept.folders);
  const item = (kind: TrashedItem["kind"], id: string, d: Data): TrashedItem => {
    const t = d.trashed as { with?: { folderId?: unknown; name?: unknown } };
    const along = t.with && typeof t.with.folderId === "string" ? { folderId: t.with.folderId, name: String(t.with.name ?? "") } : null;
    const was = kind === "document" ? d.folderId : d.parentId;
    const at = trashedAtMs(d);
    return {
      kind,
      space: SPACE_NAME[kindOf(d)],
      id,
      title: String((kind === "document" ? d.title : d.name) ?? id),
      trashedAt: at,
      deletesAt: at === null ? null : at + TRASH_RETENTION_MS,
      batch: batchOf(d),
      with: along,
      was: typeof was === "string" && was ? was : null,
      builtIn: inTree.has(kind === "document" ? String(d.folderId ?? "") : id),
    };
  };
  const newest = (a: TrashedItem, b: TrashedItem) => (b.trashedAt ?? 0) - (a.trashedAt ?? 0);
  return {
    documents: docs.map((s) => item("document", s.id, s.data() ?? {})).sort(newest),
    folders: folders.map((s) => item("folder", s.id, s.data() ?? {})).sort(newest),
  };
}
