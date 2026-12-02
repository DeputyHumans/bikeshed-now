// SPDX-License-Identifier: Apache-2.0
// Managing a connection: its status for a reader, and pause, resume, remove, sync now and disconnect for the person who connected each folder (SPEC §27).

/**
 * Every op names a folder, and is about the mapping that folder lies in. Its
 * status is for anyone who can read the folder and the mapping's root, which
 * alone names the repository: a reader of a folder deeper in the tree who
 * cannot read the root learns no more than its opaque marker says. The rest
 * is for the mapping's owner, the person who connected it: 403 to another
 * reader, 404 to anyone who cannot read it, both bare (lib/management.ts).
 *
 * Each change is a transaction on the mapping that writes its root folder's
 * status with it (`settleMapping`), and each but pause kicks the reconciler,
 * whose pass does the work.
 */

import { randomBytes } from "node:crypto";
import type { DocumentData } from "firebase-admin/firestore";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { canReadFolder, type FolderAclData } from "../acl";
import { folderName, load, ManagementError, type ManagementContext } from "../management";
import { kick } from "./kicks";
import { markerOf } from "./marker";
import { connectionRef, effectiveState, mappingRef, settleMapping, type MappingState } from "./reconcile";

export type ManageOp = "pause" | "resume" | "remove" | "syncNow";
const DELETE = FieldValue.delete();
const notSynced = () => new ManagementError(404, "this folder isn't synced with GitHub");
const notYours = () => new ManagementError(403, "only the person who connected this folder can manage its sync");

interface Found {
  connId: string;
  conn: DocumentData;
  rootId: string;
  root: DocumentData;
  mapping: DocumentData;
}

/** The mapping `folderId` lies in, for a caller who can read the folder and the mapping's root. */
async function mappingOf(ctx: ManagementContext, folderId: unknown): Promise<Found> {
  const { id, data } = await load(ctx, "folder", typeof folderId === "string" ? folderId : "", false);
  const marker = markerOf(data);
  if (!marker) throw notSynced();
  const root = marker.root === id ? data : (await ctx.db.collection("folders").doc(marker.root).get()).data();
  if (!root || !canReadFolder(root as FolderAclData, ctx.caller.uid, ctx.caller.emailLower)) throw notSynced();
  const conn = await connectionRef(ctx.db, marker.conn).get();
  const mapping = await mappingRef(ctx.db, marker.conn, marker.root).get();
  if (!conn.exists || !mapping.exists) throw notSynced();
  return { connId: marker.conn, conn: conn.data() ?? {}, rootId: marker.root, root, mapping: mapping.data() ?? {} };
}

/** The same, for its owner alone. */
async function ownMapping(ctx: ManagementContext, folderId: unknown): Promise<Found> {
  const found = await mappingOf(ctx, folderId);
  if (found.mapping.ownerUid !== ctx.caller.uid) throw notYours();
  return found;
}

/** The ids of every mapping of the connection this caller connected, in a stable order. */
async function mineOn(ctx: ManagementContext, connId: string): Promise<{ id: string; data: DocumentData }[]> {
  const got = await connectionRef(ctx.db, connId).collection("mappings").where("ownerUid", "==", ctx.caller.uid).get();
  return got.docs.map((d) => ({ id: d.id, data: d.data() })).sort((a, b) => (a.id < b.id ? -1 : 1));
}

/** Why a pause the system made is there, and what clears it, in words. */
function why(reason: unknown, conn: DocumentData, name: string): string {
  const repo = typeof conn.repoFullName === "string" ? conn.repoFullName : "The repository";
  switch (reason) {
    case "flag-off":
      return "GitHub sync is turned off on this Bikeshed for now. Syncing carries on by itself when it's turned back on.";
    case "app-removed":
      return `Bikeshed's GitHub App can't reach ${repo} any more: it was uninstalled, or lost access. Install it again for ${repo}, and syncing carries on by itself.`;
    case "repo-gone":
      return `${repo} was deleted, or Bikeshed's GitHub App can't see it any more. If it comes back, syncing carries on by itself; if not, remove this folder's sync.`;
    case "archived":
      return `${repo} is archived on GitHub. Unarchive it, and syncing carries on by itself.`;
    case "visibility":
      return `${repo} is ${conn.visibility === "internal" ? "internal" : "public"} on GitHub, and ${name} isn't public here. Make ${name} public, or the repository private, and syncing carries on by itself.`;
    case "trashed":
      return `${name} is in the Trash. Restore it, and syncing carries on by itself.`;
    case "owner":
      return `${name} can't sync now: the account that connected it must still own it, with the same verified address it connected with.`;
    default:
      return `${name} is paused.`;
  }
}

/**
 * `status`: the mapping's repository, branch and path, and its state, the
 * connection's pause first, with the reason. Its owner also gets `owner` and
 * every mapping of the connection they connected; another person's mapping is
 * never listed, since that folder may be private to them.
 */
export async function mappingStatus(ctx: ManagementContext, folderId: unknown): Promise<Record<string, unknown>> {
  const f = await mappingOf(ctx, folderId);
  const out = { repoFullName: f.conn.repoFullName, branch: f.conn.branch, path: f.mapping.path, ...effectiveState(f.conn, f.mapping) };
  if (f.mapping.ownerUid !== ctx.caller.uid) return out;
  const mappings = [];
  for (const m of await mineOn(ctx, f.connId)) {
    const folder = (await ctx.db.collection("folders").doc(m.id).get()).data() ?? {};
    mappings.push({ folderId: m.id, name: folderName(folder), path: m.data.path, ...effectiveState(f.conn, m.data) });
  }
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
    // Sync now: a connected tree is walked once more, which the reconciler finds here, whichever pass holds the lease.
    return state === "connected" && m.walk == null ? { walk: { round: 1, changed: false } } : null;
  };
}

async function kickFor(ctx: ManagementContext, connId: string, conn: DocumentData, type: string): Promise<void> {
  await kick(ctx.db, `op:${randomBytes(16).toString("hex")}`, { conn: connId, source: "op", ref: String(conn.repoId ?? ""), type, at: Timestamp.now() });
}

/**
 * `pause`, `resume`, `remove` and `syncNow`, the mapping's owner's alone.
 * Pause makes it `paused` with `by-owner`, which no pass clears. Resume
 * clears that, back to `connected` once marked or else `marking`, and refuses
 * a pause the system made, saying why. Remove makes it `removing`; the
 * reconciler then clears every marker and deletes the mapping. Sync now asks
 * for one more walk of a connected tree. All but pause kick the reconciler.
 * Answers the mapping's state as `status` gives it.
 */
export async function manageMapping(ctx: ManagementContext, op: ManageOp, folderId: unknown): Promise<{ state: string; reason?: string }> {
  const f = await ownMapping(ctx, folderId);
  const mapping = await settleMapping(ctx.db, f.connId, f.rootId, decideFor(op, folderName(f.root)));
  if (!mapping) throw notSynced();
  if (op !== "pause") await kickFor(ctx, f.connId, f.conn, op);
  return effectiveState(f.conn, mapping);
}

/** `disconnect`: remove every mapping of this connection that the caller connected, and nobody else's. */
export async function disconnect(ctx: ManagementContext, folderId: unknown): Promise<{ mappings: { folderId: string; state: string }[] }> {
  const f = await ownMapping(ctx, folderId);
  const mappings = [];
  for (const m of await mineOn(ctx, f.connId)) {
    const after = await settleMapping(ctx.db, f.connId, m.id, decideFor("remove", ""));
    if (after) mappings.push({ folderId: m.id, state: String(after.state) });
  }
  await kickFor(ctx, f.connId, f.conn, "disconnect");
  return { mappings };
}
