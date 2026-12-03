// SPDX-License-Identifier: Apache-2.0
// Managing a connection: its status for a reader, and pause, resume, remove, sync now and disconnect for whoever manages each folder's mapping (SPEC §27).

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
import { canManageFolder, type FolderAclData } from "../acl";
import { folderName, load, ManagementError, type ManagementContext } from "../management";
import { kick } from "./kicks";
import { markerOf } from "./marker";
import { connectionRef, effectiveState, mappingRef, settleMapping, type MappingState } from "./reconcile";

export type ManageOp = "pause" | "resume" | "remove" | "syncNow";
const DELETE = FieldValue.delete();
const notSynced = () => new ManagementError(404, "this folder isn't synced with GitHub");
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

/** Does this caller manage the mapping: they connected it, or they own its folder now. */
const manages = (ctx: ManagementContext, mapping: DocumentData, folder: DocumentData): boolean =>
  mapping.ownerUid === ctx.caller.uid || canManageFolder(folder as FolderAclData, ctx.caller.emailLower);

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

/** Why a pause the system made is there, and what to fix before choosing Sync now, in words. */
function why(reason: unknown, conn: DocumentData, name: string): string {
  const repo = typeof conn.repoFullName === "string" ? conn.repoFullName : "The repository";
  switch (reason) {
    case "flag-off":
      return "GitHub sync was turned off on this Bikeshed. Wait until it's back on, then choose Sync now.";
    case "app-removed":
      return `Bikeshed's GitHub App can't reach ${repo} any more: it was uninstalled, or lost access. Install it again for ${repo}, then choose Sync now.`;
    case "repo-gone":
      return `${repo} was deleted, or Bikeshed's GitHub App can't see it any more. Bring it back, then choose Sync now; if it's gone for good, remove this folder's sync.`;
    case "archived":
      return `${repo} is archived on GitHub. Unarchive it, then choose Sync now.`;
    case "protected":
      return `GitHub refused Bikeshed's push to ${typeof conn.branch === "string" ? conn.branch : "the branch"}. Let Bikeshed's App bypass the branch's rules, or connect another branch.`;
    case "write-refused":
      return `GitHub refused Bikeshed's write to ${repo}. Check that Bikeshed's App can still write to it, then choose Sync now.`;
    case "tree-too-large":
      return "The branch holds more files than Bikeshed can read at once. Bikeshed tries again every hour; connecting a smaller folder of the repository avoids it.";
    case "visibility":
      return `${repo} is ${conn.visibility === "internal" ? "internal" : "public"} on GitHub, and ${name} isn't public here. Make ${name} public, or the repository private, then choose Sync now.`;
    case "trashed":
      return `${name} is in the Trash. Restore it, then choose Sync now.`;
    case "owner":
      return `${name} syncs as the account that connected it, which no longer owns it, or can't sign in or use GitHub sync. Put that right, then choose Sync now; or remove this folder's sync and connect it again yourself.`;
    default:
      return `${name} is paused.`;
  }
}

/**
 * `status`: the mapping's repository, branch and path, and its state, a
 * removal first, then the connection's pause, with the reason. Whoever
 * manages it also gets `owner` and every mapping of the connection they
 * manage; a mapping they neither connected nor own the folder of is never
 * listed, since that folder may be private to someone else.
 */
export async function mappingStatus(ctx: ManagementContext, folderId: unknown): Promise<Record<string, unknown>> {
  const f = await mappingOf(ctx, folderId);
  const out = { repoFullName: f.conn.repoFullName, branch: f.conn.branch, path: f.mapping.path, ...effectiveState(f.conn, f.mapping) };
  if (!manages(ctx, f.mapping, f.root)) return out;
  const mappings = (await managedOn(ctx, f.connId)).map((m) => ({ folderId: m.id, name: folderName(m.folder), path: m.data.path, ...effectiveState(f.conn, m.data) }));
  return { ...out, owner: true, mappings };
}

/** What each op writes on the mapping, read in its transaction; a refusal is a 409 in words. */
function decideFor(op: ManageOp, name: string) {
  const removing = () => new ManagementError(409, `${name} is being disconnected from GitHub.`);
  return (m: DocumentData, conn: DocumentData): Record<string, unknown> | null => {
    const state = m.state as MappingState;
    if (op === "remove") return state === "removing" ? null : { state: "removing", reason: DELETE, cursor: DELETE, walk: DELETE };
    if (state === "removing") throw removing();
    if (op === "pause") return state === "paused" && m.reason === "by-owner" ? null : { state: "paused", reason: "by-owner", cursor: DELETE, walk: DELETE };
    if (op === "resume") {
      if (conn.state === "paused") throw new ManagementError(409, why(conn.reason, conn, name));
      if (state === "paused" && m.reason !== "by-owner") throw new ManagementError(409, why(m.reason, conn, name));
      return state === "paused" ? { state: m.marked === true ? "connected" : "marking", reason: DELETE } : null;
    }
    // Sync now: a connected tree is walked once more, which the reconciler finds here, whichever pass holds the lease. A paused one
    // is only kicked: the pass checks its pause, and the connection's, again, so one whose cause was put right clears.
    return state === "connected" && m.walk == null ? { walk: { round: 1, changed: false } } : null;
  };
}

async function kickFor(ctx: ManagementContext, connId: string, conn: DocumentData, type: string): Promise<void> {
  await kick(ctx.db, `op:${randomBytes(16).toString("hex")}`, { conn: connId, source: "op", ref: String(conn.repoId ?? ""), type, at: Timestamp.now() });
}

/**
 * `pause`, `resume`, `remove` and `syncNow`, for whoever manages the mapping.
 * Pause makes it `paused` with `by-owner`, which no pass clears. Resume
 * clears that, back to `connected` once marked or else `marking`, and refuses
 * a pause the system made, saying why. Remove makes it `removing`; the
 * reconciler then clears every marker and deletes the mapping. Sync now asks
 * for one more walk of a connected tree, and for a paused one, a pass that
 * checks its cause again. All but pause kick the reconciler. Answers the
 * mapping's state as `status` gives it.
 */
export async function manageMapping(ctx: ManagementContext, op: ManageOp, folderId: unknown): Promise<{ state: string; reason?: string }> {
  const f = await ownMapping(ctx, folderId);
  const mapping = await settleMapping(ctx.db, f.connId, f.rootId, decideFor(op, folderName(f.root)));
  if (!mapping) throw notSynced();
  if (op !== "pause") await kickFor(ctx, f.connId, f.conn, op);
  return effectiveState(f.conn, mapping);
}

/** `disconnect`: remove every mapping of this connection that the caller manages, and nobody else's. */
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
