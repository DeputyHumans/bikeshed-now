// SPDX-License-Identifier: Apache-2.0
// Managing a connection: its status for a reader, and pause, resume, remove, sync now, the breaker's two answers and disconnect for whoever manages each folder's mapping (SPEC §27).

/**
 * Every op names a folder, and is about the mapping that folder lies in. Its
 * status is for anyone who can read that folder, wherever it lies in the
 * tree: a reader of a synced item is told where it syncs. The marker itself
 * stays opaque; it is this answer that names the repository. The rest is for
 * whoever manages the mapping: the person who connected it, or whoever owns
 * its folder now, since a mapping belongs to its folder's owner. 403 to
 * another reader, 404 to anyone who cannot read it, both bare
 * (lib/management.ts). Managing it is not taking it over: it still syncs as
 * the person who connected it, and a new owner who wants it as their own
 * removes it and connects it again.
 *
 * Each change is a transaction on the mapping that writes its root folder's
 * status with it (`settleMapping`), and each but pause kicks the reconciler,
 * whose pass does the work.
 */

import { randomBytes } from "node:crypto";
import type { DocumentData } from "firebase-admin/firestore";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { canEdit, canManageFolder, canReadFolder, type DocAclData, type FolderAclData } from "../acl";
import { folderName, load, ManagementError, refuseTrashed, type ManagementContext } from "../management";
import { DELETES_LISTED, resumed } from "./breaker";
import { kick, kickRecord, type Kick } from "./kicks";
import { markerOf } from "./marker";
import { ANSWERED, connectionRef, effectiveState, mappingRef, settleMapping, type MappingState } from "./reconcile";

export type ManageOp = "pause" | "resume" | "remove" | "syncNow" | "applyDeletes" | "putBack";
const DELETE = FieldValue.delete();
const notSynced = () => new ManagementError(404, "this folder isn't synced with GitHub");
/** A pause the system made refuses Resume: the sentence is fixed, and `reason` says which pause it is, with no names in it. */
const paused = (reason: unknown) =>
  new ManagementError(409, "This folder's sync is paused by Bikeshed. Choose Sync now once its cause is put right.", { reason: typeof reason === "string" ? reason : "unknown" });
const notYours = () => new ManagementError(403, "only the folder's owner, or the person who connected it, can manage its sync");

interface Found {
  connId: string;
  conn: DocumentData;
  rootId: string;
  root: DocumentData;
  mapping: DocumentData;
}

/** The mapping `folderId` lies in, for a caller who can read that folder. */
async function mappingOf(ctx: ManagementContext, folderId: unknown): Promise<Found> {
  const { id, data } = await load(ctx, "folder", typeof folderId === "string" ? folderId : "", false);
  const marker = markerOf(data);
  if (!marker) throw notSynced();
  const root = marker.root === id ? data : (await ctx.db.collection("folders").doc(marker.root).get()).data();
  if (!root) throw notSynced();
  const conn = await connectionRef(ctx.db, marker.conn).get();
  const mapping = await mappingRef(ctx.db, marker.conn, marker.root).get();
  if (!conn.exists || !mapping.exists) throw notSynced();
  return { connId: marker.conn, conn: conn.data() ?? {}, rootId: marker.root, root, mapping: mapping.data() ?? {} };
}

/**
 * Does this caller manage the mapping: they own its folder now, or they connected it and can still read the folder. Someone who
 * gave the folder away and lost sight of it manages nothing there, though the mapping goes on syncing as them.
 */
const manages = (ctx: ManagementContext, mapping: DocumentData, folder: DocumentData): boolean =>
  canManageFolder(folder as FolderAclData, ctx.caller.emailLower) ||
  (mapping.ownerUid === ctx.caller.uid && canReadFolder(folder as FolderAclData, ctx.caller.uid, ctx.caller.emailLower));

/** The same, for whoever manages it alone. */
async function ownMapping(ctx: ManagementContext, folderId: unknown): Promise<Found> {
  const found = await mappingOf(ctx, folderId);
  if (!manages(ctx, found.mapping, found.root)) throw notYours();
  return found;
}

/** Every mapping of the connection this caller manages, with its folder, in a stable order. */
async function managedOn(ctx: ManagementContext, connId: string): Promise<{ id: string; data: DocumentData; folder: DocumentData }[]> {
  const got = await connectionRef(ctx.db, connId).collection("mappings").get();
  const out = [];
  for (const d of [...got.docs].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const folder = (await ctx.db.collection("folders").doc(d.id).get()).data() ?? {};
    if (manages(ctx, d.data(), folder)) out.push({ id: d.id, data: d.data(), folder });
  }
  return out;
}

/**
 * `status`: the mapping's repository, branch and path, and its state, a
 * removal first, then the connection's pause, with the reason. Whoever
 * manages it also gets `owner` and every mapping of the connection they
 * manage, each with its capped `attention` list and the exact `attentionCount`, and while one is paused `deletes`, how many documents GitHub
 * removed, the head that removed them and the paths of the first 50 (`items`): paths, never titles, since a listing's title may be
 * a document the manager can't open. One whose own folder is gone from GitHub says so with `gone`, whatever the connection's pause
 * says over it, so its answer, Put them back on GitHub, is still offered. A mapping they neither connected nor own the folder of is never
 * listed, since that folder may be private to someone else.
 */
export async function mappingStatus(ctx: ManagementContext, folderId: unknown): Promise<Record<string, unknown>> {
  const f = await mappingOf(ctx, folderId);
  const out = { repoFullName: f.conn.repoFullName, branch: f.conn.branch, path: f.mapping.path, ...effectiveState(f.conn, f.mapping) };
  if (!manages(ctx, f.mapping, f.root)) return out;
  const mappings = (await managedOn(ctx, f.connId)).map((m) => ({
    folderId: m.id, name: folderName(m.folder), path: m.data.path, ...effectiveState(f.conn, m.data),
    attention: Array.isArray(m.data.attention) ? m.data.attention : [],
    attentionCount: typeof m.data.rollup?.count === "number" ? m.data.rollup.count : 0,
    ...arrivingOf(m.data),
    ...sendingOf(m.data),
    ...removedOf(m.data),
    ...goneOf(m.data),
  }));
  return { ...out, owner: true, mappings };
}

/** How many documents are still to go to GitHub, when any are. */
function sendingOf(m: DocumentData): { sending?: number } {
  return typeof m.sending === "number" && m.sending > 0 ? { sending: m.sending } : {};
}

/** How many units of new files wait for a later loop, when any do. */
function arrivingOf(m: DocumentData): { arriving?: number } {
  return typeof m.arriving === "number" && m.arriving > 0 ? { arriving: m.arriving } : {};
}

/**
 * While a mapping is paused `deletes`: how many documents GitHub removed, the head that removed them, and the paths of the first
 * `DELETES_LISTED` of them, as the breaker stored them (lib/github/breaker.ts), and how many went to the Trash in the day before
 * (`earlier`), when any did.
 */
function removedOf(m: DocumentData): { deletes?: { count: number; earlier?: number; head: string; items: string[] } } {
  const d = m.deletes as { count?: unknown; earlier?: unknown; head?: unknown; items?: unknown } | undefined;
  if (m.state !== "paused" || m.reason !== "deletes" || typeof d?.count !== "number" || typeof d.head !== "string") return {};
  const items = (Array.isArray(d.items) ? d.items : []).flatMap((i) => (typeof (i as { path?: unknown })?.path === "string" ? [(i as { path: string }).path] : [])).slice(0, DELETES_LISTED);
  return { deletes: { count: d.count, ...(typeof d.earlier === "number" ? { earlier: d.earlier } : {}), head: d.head, items } };
}

/** A mapping whose own folder is gone from GitHub, which a paused connection's state says nothing of: Put back answers it. */
function goneOf(m: DocumentData): { gone?: true } {
  return m.state === "paused" && m.reason === "path-gone" ? { gone: true } : {};
}

/** What each op writes on the mapping, read in its transaction; a refusal is a 409 whose `reason` is the code the app words. */
function decideFor(op: ManageOp, name: string) {
  const removing = () => new ManagementError(409, `${name} is being disconnected from GitHub.`);
  return (m: DocumentData, conn: DocumentData): Record<string, unknown> | null => {
    const state = m.state as MappingState;
    if (op === "remove") return state === "removing" ? null : { state: "removing", reason: DELETE, cursor: DELETE, walk: DELETE };
    if (state === "removing") throw removing();
    // A pause by hand leaves one of its own as it is, and a question the breaker asked: only its two answers end that.
    if (op === "pause") return state === "paused" && ANSWERED.includes(String(m.reason)) ? null : { state: "paused", reason: "by-owner", cursor: DELETE, walk: DELETE };
    if (op === "resume") {
      if (conn.state === "paused") throw paused(conn.reason);
      if (state === "paused" && m.reason !== "by-owner") throw paused(m.reason);
      return state === "paused" ? { state: m.marked === true ? "connected" : "marking", reason: DELETE } : null;
    }
    if (op === "applyDeletes" || op === "putBack") {
      // The breaker's two answers, each only to the pause it asks: the count it saw goes with it, for the next pass to spend.
      const asked = state === "paused" && m.reason === "deletes" ? (m.deletes as { count?: unknown; tree?: unknown } | undefined) : undefined;
      const removed = typeof asked?.tree === "string" ? asked.count : undefined;
      // A folder gone from GitHub: every record of it, which the next pass lets go of its files under the lease.
      if (op === "putBack" && state === "paused" && m.reason === "path-gone") return { state: resumed(m), reason: DELETE, putBack: { every: true, at: Timestamp.now() }, allowDeletes: DELETE };
      if (typeof removed !== "number") return null;
      const at = Timestamp.now();
      return {
        state: resumed(m), reason: DELETE, deletes: DELETE,
        // Either stands only while GitHub leaves the folder as it was asked about (lib/github/breaker.ts).
        ...(op === "applyDeletes" ? { allowDeletes: { count: removed, tree: asked!.tree, at }, putBack: DELETE } : { putBack: { count: removed, tree: asked!.tree, at }, allowDeletes: DELETE }),
      };
    }
    // Sync now: a connected tree is walked once more, which the reconciler finds here, whichever pass holds the lease. A paused one
    // is only kicked: the pass checks its pause, and the connection's, again, so one whose cause was put right clears.
    return state === "connected" && m.walk == null ? { walk: { round: 1, changed: false } } : null;
  };
}

/**
 * Kick the reconciler for an op. Sync now is the person asking it to try
 * again, so in the same write it clears what GitHub couldn't give
 * (`unreadable`, lib/github/ingest.ts) and the new units refused for their
 * bytes (`refusedUnits`, ruling 4b-R53), and the pass it starts asks GitHub
 * for every such file and compare again, and weighs each such unit again.
 */
async function kickFor(ctx: ManagementContext, connId: string, conn: DocumentData, type: string): Promise<void> {
  const eventId = `op:${randomBytes(16).toString("hex")}`;
  const k: Kick = { conn: connId, source: "op", ref: String(conn.repoId ?? ""), type, at: Timestamp.now() };
  if (type !== "syncNow") return kick(ctx.db, eventId, k);
  const { ref, data } = kickRecord(ctx.db, eventId, k);
  const connRef = connectionRef(ctx.db, connId);
  await ctx.db.runTransaction(async (tx) => {
    const c = await tx.get(connRef);
    tx.create(ref, data);
    if (c.exists && (c.data()?.unreadable !== undefined || c.data()?.refusedUnits !== undefined)) tx.update(connRef, { unreadable: DELETE, refusedUnits: DELETE });
  });
}

/**
 * `pause`, `resume`, `remove`, `syncNow`, `applyDeletes` and `putBack`, for
 * whoever manages the mapping. Pause makes it `paused` with `by-owner`, which
 * no pass clears. Resume clears that, back to `connected` once marked or else
 * `marking`, and refuses a pause the system made, saying why. Remove makes it
 * `removing`; the reconciler then clears every marker, closes each pull
 * request of Bikeshed's its documents had open, and deletes the mapping,
 * changing nothing else in Bikeshed. Sync now asks for one more walk of a connected tree, and for a
 * paused one, a pass that checks its cause again, and clears the
 * connection's memory of what GitHub couldn't give and of the new units it
 * refused for their bytes. The breaker's answers end a
 * `deletes` pause, and nothing else does: Pause leaves it as it is, and
 * Resume refuses it. Put them in the Trash (`applyDeletes`) leaves
 * `allowDeletes`, and Put them back on GitHub (`putBack`) leaves `putBack`,
 * each with the count it saw and the folder's tree on GitHub then, for the
 * next pass (lib/github/breaker.ts).
 * Put back also ends a `path-gone` pause, leaving `putBack` with `every`: the
 * next pass lets every record of the mapping go of its files, under the
 * lease, so the send adds them all again. No op writes an item record.
 * Either does nothing to any other state. All but pause kick the reconciler. Answers the
 * mapping's state as `status` gives it.
 */
export async function manageMapping(ctx: ManagementContext, op: ManageOp, folderId: unknown): Promise<{ state: string; reason?: string }> {
  const f = await ownMapping(ctx, folderId);
  const mapping = await settleMapping(ctx.db, f.connId, f.rootId, decideFor(op, folderName(f.root)));
  if (!mapping) throw notSynced();
  if (op !== "pause") await kickFor(ctx, f.connId, f.conn, op);
  return effectiveState(f.conn, mapping);
}

/** How many documents a mapping holds asked to be put back at once: each is spent by the next pass. */
export const PUT_BACK_DOCS_MAX = 200;

/**
 * `putBackDoc`: a document GitHub removed whole after Bikeshed last sent it,
 * changed here since, so held `changed-on-github` with nothing of it on
 * GitHub (`there` empty), goes back to GitHub. Whoever may edit it asks; the
 * mapping keeps the ask (`putBackDocs`), and the next pass, under its lease,
 * lets the document's record go of its files while GitHub still holds none
 * of them, so the send adds them again from its current version, as Put them
 * back on GitHub does for a folder (lib/github/breaker.ts `putBackDocs`). 404
 * to anyone who can't read it, 403 to a reader who can't edit it, and a 409
 * whose `reason` the app words for one that isn't held so.
 */
export async function putBackDoc(ctx: ManagementContext, docId: unknown): Promise<{ asked: true }> {
  const { id, data } = await load(ctx, "document", typeof docId === "string" ? docId : "", false);
  if (!canEdit(data as DocAclData, ctx.caller)) throw new ManagementError(403, "only someone who can edit this document can put it back on GitHub");
  refuseTrashed("document", data);
  const marker = markerOf(data);
  if (!marker) throw new ManagementError(404, "this document isn't synced with GitHub");
  const sync = data.sync as { state?: unknown; reason?: unknown; there?: unknown } | undefined;
  const removed = sync?.state === "held" && sync.reason === "changed-on-github" && Array.isArray(sync.there) && sync.there.length === 0;
  if (!removed) throw new ManagementError(409, "Only a document removed on GitHub and changed here since can be put back there.", { reason: "not-removed" });
  const ref = mappingRef(ctx.db, marker.conn, marker.root);
  await ctx.db.runTransaction(async (tx) => {
    const m = await tx.get(ref);
    if (!m.exists) throw notSynced();
    const asked = (m.data()?.putBackDocs ?? {}) as Record<string, unknown>;
    if (!Object.hasOwn(asked, id) && Object.keys(asked).length >= PUT_BACK_DOCS_MAX) throw new ManagementError(409, "Too many documents wait to be put back on GitHub. Try again in a minute.", { reason: "busy" });
    tx.update(ref, { [`putBackDocs.${id}`]: Timestamp.now() });
  });
  const conn = await connectionRef(ctx.db, marker.conn).get();
  await kickFor(ctx, marker.conn, conn.data() ?? {}, "putBackDoc");
  return { asked: true };
}

/**
 * `nudge`: a reader opened a document, and asks for a pass over the connection it syncs with, so what GitHub changed since
 * is brought in even when no push was seen. For a document the caller can read that carries a marker whose connection
 * exists, and for nothing else, which is a bare `false` that says nothing of why. One kick a minute per connection,
 * whoever asks: its id holds the minute, and `create` keeps the first. Never a write to the document or the mapping.
 */
export async function nudge(ctx: ManagementContext, docId: unknown): Promise<boolean> {
  let loaded: Awaited<ReturnType<typeof load<"document">>>;
  try {
    loaded = await load(ctx, "document", typeof docId === "string" ? docId : "", false);
  } catch (error) {
    if (error instanceof ManagementError) return false;
    throw error;
  }
  const marker = markerOf(loaded.data);
  if (!marker) return false;
  const conn = await connectionRef(ctx.db, marker.conn).get();
  if (!conn.exists) return false;
  const now = Date.now();
  await kick(ctx.db, `nudge:${Math.floor(now / 60000)}`, {
    conn: marker.conn,
    source: "open",
    ref: loaded.id,
    type: "open",
    at: Timestamp.fromMillis(now),
  });
  return true;
}

/**
 * `disconnect`: remove every mapping of this connection that the caller manages, and nobody else's, each as Remove does: its pull
 * requests closed, and nothing else in Bikeshed changed.
 */
export async function disconnect(ctx: ManagementContext, folderId: unknown): Promise<{ mappings: { folderId: string; state: string }[] }> {
  const f = await ownMapping(ctx, folderId);
  const mappings = [];
  for (const m of await managedOn(ctx, f.connId)) {
    const after = await settleMapping(ctx.db, f.connId, m.id, decideFor("remove", ""));
    if (after) mappings.push({ folderId: m.id, state: String(after.state) });
  }
  await kickFor(ctx, f.connId, f.conn, "disconnect");
  return { mappings };
}
