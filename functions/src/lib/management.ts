// SPDX-License-Identifier: Apache-2.0
// Shared owner access, visibility and folder management for HTTP and MCP (SPEC §13, §17, §19).

import type { Firestore, DocumentData, DocumentReference, DocumentSnapshot, Transaction } from "firebase-admin/firestore";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { randomBytes } from "crypto";
import type { Principal } from "./auth";
import type { Actor } from "./actor";
import { isUnpublished, canManageSharing, canManageFolder, canRead, canReadFolder, canEditFolder, isDocEditor, isTeamMember, isMember, frozenForReader, memberRole, reshareOn, shareCap, visibilityOf, expiryMs, isTrashed, isPurged, frozenWrite, opensEditingToAnyAccount, TRASHED_WRITE, type DocAclData, type FolderAclData } from "./acl";
import { applyAccessDelta, checkShareDelta, folderRef, grantsOf, invalidPrincipals, isFolderRef, normalizePrincipal, parseAccessDelta, parseExpiry, teamIdOf, withoutPrincipal, type Role, type ShareCap } from "./access";
import { filedIn, inheritedGrants, inheritedReach, folderAudience, placementFields, placementsOf, storedPlacements } from "./audience";
import { kindOf, membershipOf, persistFolderMembership, persistDocMembership, recomputeSubtree, resolveFolderTarget, slugify, wouldCycle, type Change, type FolderTarget, type Membership } from "./folders";
import { addEvent, eventActor, type EventInput } from "./events";
import { maintainsPlatform } from "./platform";
import { syncPresenceAccess } from "./presence";
import { syncPublicProjection } from "./publicdoc";
import { linkProofFor } from "./linkgrant";
import { safeSegment } from "./http";
import { docUrl, resolveDoc, type DocId } from "./address";
import { publicOrigin } from "../config";
import { isMappingRoot, markerOf, viaOf } from "./github/marker";
import { fileKeys, folderNameProblems, nameKey, portabilityProblem, renameFirst, shownName, whyNotPortable, type NamedFolder, type NameProblem } from "./github/names";
import { publicKick } from "./github/marker";
import { extensionProblem, FILE_NAME_EDITORS } from "./github/names";
import { formatOf } from "./github/laidout";

export interface ManagementContext { db: Firestore; caller: Principal; actor: Actor }
export type ResourceKind = "document" | "folder";
export class ManagementError extends Error {
  /**
   * `detail` joins `error` in the response body, as `{ trashed: true }` does
   * for the Trash's 409. A 403 is answered without a body unless it `speaks`:
   * only a member told why they may not change who has access is told, since
   * they already know the document and need to know what to ask for.
   */
  constructor(public readonly status: number, message: string, public readonly detail: Record<string, unknown> = {}, public readonly speaks = false) { super(message); }
}
/** A refusal a member is told in words (SPEC §2). */
export const said = (message: string) => new ManagementError(403, message, {}, true);
const bad = (message: string): never => { throw new ManagementError(400, message); };
/** A trashed folder is frozen as a trashed document is (SPEC §4): Restore first. */
const TRASHED_FOLDER = "this folder is in the Trash — restore it first";
/** Refuse a change to anything in the Trash, read inside the writing transaction, with the body every write path gives it. */
export function refuseTrashed(kind: ResourceKind, data: DocumentData): void {
  if (isTrashed(data)) throw new ManagementError(409, kind === "document" ? TRASHED_WRITE : TRASHED_FOLDER, { trashed: true });
}
const stamp = () => FieldValue.serverTimestamp();
/**
 * Who last renamed or moved a folder, and when, which moves every document beneath it on GitHub without any of them logging it:
 * a sync commit names them (lib/github/send.ts `placerOf`, SPEC §27). Never a sync pass following GitHub, whose move isn't sent.
 */
const placedBy = (ctx: ManagementContext): { placedBy?: { uid: string; at: FieldValue } } =>
  ctx.actor.channel !== "github" && typeof ctx.actor.uid === "string" && ctx.actor.uid !== "" ? { placedBy: { uid: ctx.actor.uid, at: stamp() } } : {};
/** A sync pass's judgement of what it writes, as the writing transaction reads it: words when it changed since the pass read it (ruling R87). */
function refuseChanged(unless: ((current: DocumentData) => string | null) | undefined, current: DocumentData): void {
  const changed = unless?.(current);
  if (changed) throw new ManagementError(409, changed, { changed: true });
}

/**
 * A document or folder the caller may manage (owner) or at least read; 404
 * alike for anything else. `unpublishedToo` lets a copy of a template not
 * published yet through, for the Trash alone: its owner puts away a copy made
 * by mistake as any document, without publishing it first (§4, §26).
 * `trash` is the Trash's own question, also asked of a platform root in the
 * Trash, so a superadmin restores a root and what went with it (§4, §26).
 */
export async function load<K extends ResourceKind>(ctx: ManagementContext, kind: K, asked: string, ownerOnly = true, { unpublishedToo = false, trash = false, member = false } = {}) {
  if (!asked || !safeSegment(asked)) bad("invalid or missing id");
  // A document's id is the one `resolveDoc` found, and only that is used from
  // here on; a folder's is its own.
  let found: { id: string; ref: DocumentReference; snap: DocumentSnapshot } | null;
  if (kind === "document") {
    found = await resolveDoc(ctx.db, asked);
  } else {
    const folderRef = ctx.db.collection("folders").doc(asked);
    const folderSnap = await folderRef.get();
    found = folderSnap.exists ? { id: asked, ref: folderRef, snap: folderSnap } : null;
  }
  if (!found) throw new ManagementError(404, `no ${kind} with id "${asked}"`);
  const { ref, snap } = found;
  const id = found.id as K extends "document" ? DocId : string;
  const data = snap.data()!;
  const ownerOf = kind === "document"
    ? canManageSharing(data as DocAclData, ctx.caller.emailLower)
    : canManageFolder(data as FolderAclData, ctx.caller.emailLower);
  // A superadmin manages what is in a platform folder as its owner does (§26).
  const maintainer = !ownerOf && await maintainsPlatform(ctx.db, ctx.caller.emailLower, kind === "folder" ? id : data.folderId, { trashedToo: trash });
  const owner = ownerOf || maintainer;
  const reads = kind === "document"
    ? canRead(data as DocAclData, ctx.caller, await linkProofFor(ref, data as DocAclData, ctx.caller, null))
    : canReadFolder(data as FolderAclData, ctx.caller.uid, ctx.caller.emailLower);
  if (!owner && !reads) throw new ManagementError(404, `no ${kind} with id "${asked}"`);
  if (ownerOnly && !owner) throw new ManagementError(403, `only the owner can manage this ${kind}`);
  // Its members, and only them, read and (as sharers) change who has access
  // (SPEC §2): never a link holder or an open editor, who were given nothing
  // by name. A frozen document is its owner's alone, as a read of it is (§17).
  if (member && !owner) {
    if (!isMember(data as DocAclData, ctx.caller.uid, ctx.caller.emailLower)) {
      throw new ManagementError(403, "only its owner and the people it is shared with can see who has access");
    }
    if (kind === "document" && frozenForReader(data as DocAclData, ctx.caller)) throw new ManagementError(404, `no ${kind} with id "${asked}"`);
  }
  // Who may read a template's copy is decided when it is published, the first time (§26).
  if (kind === "document" && !unpublishedToo && isUnpublished(data as DocAclData)) throw new ManagementError(409, "this copy of a template is not published yet: publish it first, then share it");
  return { id, ref, snap, data, maintainer };
}

/** Where a person opens it: a document at the address its record names now (SPEC §4), a folder at its id. */
function linkTo(kind: ResourceKind, id: string, data: DocumentData, key: string | null = null): string {
  return kind === "document"
    ? docUrl(publicOrigin(), { id: id as DocId, data }, { k: key })
    : `${publicOrigin()}/folder/${encodeURIComponent(id)}${key ? `?k=${encodeURIComponent(key)}` : ""}`;
}

function settings(kind: ResourceKind, id: string, data: DocumentData) {
  const visibility = visibilityOf(data as DocAclData);
  const key = visibility === "unlisted" && typeof data.linkToken === "string" ? data.linkToken : null;
  return {
    visibility,
    // A folder has no open editing: what its reach opens is read-only (ADR 0019).
    ...(kind === "document" ? { publicEdit: data.publicEdit === true } : {}),
    expiresAt: expiryMs(data as DocAclData),
    url: linkTo(kind, id, data, key),
  };
}

/**
 * Complete management state; no document bytes are loaded. A document's is
 * read by its members too, so each can see who owns it and who else reads it,
 * and what they themselves may change (SPEC §2); a folder's stays its owner's.
 */
export async function getAccess(ctx: ManagementContext, kind: ResourceKind, asked: string) {
  const { id, data, maintainer } = await load(ctx, kind, asked, kind === "folder", { member: kind === "document" });
  return accessAnswer(ctx, kind, id, data, maintainer);
}

/** What this caller may change about who has access, in the words of the answer. */
function permissions(ctx: ManagementContext, data: DocumentData, maintainer: boolean) {
  const owner = maintainer || canManageSharing(data as DocAclData, ctx.caller.emailLower);
  const cap: ShareCap | null = owner ? "owner" : shareCap(data as DocAclData, ctx.caller.uid, ctx.caller.emailLower);
  return {
    role: owner ? "owner" : memberRole(data as DocAclData, ctx.caller.uid, ctx.caller.emailLower),
    /** May add, change and remove grants: every one for the owner, and up to `upTo` for a sharer. */
    share: cap !== null,
    upTo: cap === null ? null : cap === "owner" ? "approver" : cap,
    /** The level, link, expiry and open editing, and whether editors may share: the owner's alone. */
    general: owner,
  };
}

async function accessAnswer(ctx: ManagementContext, kind: ResourceKind, id: string, data: DocumentData, maintainer: boolean) {
  const parent = kind === "document" ? data.folderId : data.parentId;
  const parentId = typeof parent === "string" ? parent : null;
  const base = {
    id, kind, owner: String(data.ownerEmail), direct: grantsOf(data),
    inherited: await inheritedGrants(ctx.db, ctx.caller, parentId),
    inheritedReach: await inheritedReach(ctx.db, ctx.caller, parentId),
    effective: membershipOf(data),
    ...settings(kind, id, data),
  };
  if (kind !== "document") return base;
  return {
    ...base,
    reshare: reshareOn(data as DocAclData),
    placements: await placementsOf(ctx.db, ctx.caller, data as DocAclData & Record<string, unknown>),
    may: permissions(ctx, data, maintainer),
  };
}

function roleOf(email: string, m: Membership): Role {
  return m.approverMembers.includes(email) ? "approver" : m.editorMembers.includes(email) ? "editor" : m.suggesterMembers.includes(email) ? "suggester" : "viewer";
}

/**
 * A team is granted only by somebody in it (SPEC §18). Granting expands it to
 * its people, emails each of them an invitation, and answers with the
 * effective members, so a stranger who knew a team's id could otherwise read
 * its roster and mail everybody in it under a title of their choosing. A team
 * already granted here may change role or be removed by the owner whether or
 * not they are still in it: that reaches nobody new. A team that does not
 * exist is refused in the same words as one the caller is not in.
 */
async function refuseStrangersTeams(ctx: ManagementContext, data: DocumentData, principals: string[]) {
  const granted = new Set(Object.values(grantsOf(data)).flat());
  for (const raw of principals) {
    const principal = normalizePrincipal(raw);
    const teamId = teamIdOf(principal);
    if (teamId === null || granted.has(principal)) continue;
    const team = (await ctx.db.collection("teams").doc(teamId).get()).data();
    if (!isTeamMember(team, ctx.caller.emailLower)) {
      throw new ManagementError(403, `you can share with a team only if you are in it: ${principal}`);
    }
  }
}

/** Why a member may not change who has access, in the words the share panel says it. */
function notASharer(data: DocumentData): ManagementError {
  return said(reshareOn(data as DocAclData)
    ? "only its owner, editors and approvers can change who has access"
    : "its owner keeps sharing it to themselves");
}

/**
 * Change who has access. The owner may change every grant; while the owner
 * lets them, an editor or approver may change every grant but the owner's, up
 * to their own role (SPEC §2, ADR 0017). The caps are decided inside the
 * writing transaction, against the record as it stands, so a role taken away
 * meanwhile cannot be used. Whether editors may share is the owner's alone.
 */
export async function setAccess(ctx: ManagementContext, kind: ResourceKind, asked: string, body: unknown) {
  const { id, ref, data, maintainer } = await load(ctx, kind, asked, kind === "folder", { member: kind === "document" });
  const parsed = parseAccessDelta(body);
  if ("error" in parsed) throw new ManagementError(400, parsed.error);
  const { delta, reshare } = parsed;
  const owner = maintainer || (kind === "document" ? canManageSharing(data as DocAclData, ctx.caller.emailLower) : canManageFolder(data as FolderAclData, ctx.caller.emailLower));
  if (reshare !== undefined && kind === "folder") bad("`reshare` is a document's setting");
  if (reshare !== undefined && !owner) throw said("only its owner decides whether its editors and approvers can share it");
  // A folder is shared with people and teams; only a document is given to a
  // folder's people, by being filed there (ADR 0055).
  if (kind === "folder" && delta.add.some((a) => isFolderRef(normalizePrincipal(a.principal)))) bad("a folder is shared with people and teams");
  const invalid = invalidPrincipals(delta);
  if (invalid.length) bad(`not a valid recipient: ${invalid.join(", ")}`);
  const sharing = delta.add.length > 0 || delta.remove.length > 0;
  if (sharing && !owner && shareCap(data as DocAclData, ctx.caller.uid, ctx.caller.emailLower) === null) throw notASharer(data);
  await refuseStrangersTeams(ctx, data, delta.add.map((a) => a.principal));
  let before = membershipOf(data);
  let next = grantsOf(data);
  let changed = false;
  let reshareFrom = reshareOn(data as DocAclData);
  const apply = (current: DocumentData) => {
    refuseTrashed(kind, current);
    const oldGrants = grantsOf(current);
    const cap: ShareCap | null = owner ? "owner" : shareCap(current as DocAclData, ctx.caller.uid, ctx.caller.emailLower);
    if (sharing && cap === null) throw notASharer(current);
    const refused = sharing && cap !== null ? checkShareDelta(oldGrants, String(current.ownerEmail), delta, cap) : null;
    if (refused) throw said(refused);
    next = applyAccessDelta(oldGrants, String(current.ownerEmail), delta);
    reshareFrom = reshareOn(current as DocAclData);
    changed = JSON.stringify(oldGrants) !== JSON.stringify(next) || (reshare !== undefined && reshare !== reshareFrom);
    return { ...next, ...(reshare !== undefined ? { reshare } : {}) };
  };
  let after: Membership;
  if (kind === "document") {
    after = await persistDocMembership(ctx.db, ref, apply, (m, _data, previous) => {
      before = previous;
      return changed ? [{
        type: "access.changed", audience: "editors", actor: eventActor(ctx.actor),
        data: { added: m.members.filter(e => !before.members.includes(e)), removed: before.members.filter(e => !m.members.includes(e)) },
      }] : [];
    });
  } else {
    const result = await persistFolderMembership(ctx.db, ref, apply);
    if (!result) throw new ManagementError(404, `no folder with id "${id}"`);
    before = result.before;
    after = result.membership;
    await recomputeSubtree(ctx.db, id);
  }
  if (changed) await ref.collection("acl").doc().create({
    at: stamp(), actor: ctx.actor,
    added: after.members.filter(e => !before.members.includes(e)),
    removed: before.members.filter(e => !after.members.includes(e)), ...next,
    ...(reshare !== undefined && reshare !== reshareFrom ? { reshare: { from: reshareFrom, to: reshare } } : {}),
  });
  const invitees = after.members.filter(e => !before.members.includes(e) && e !== ctx.caller.emailLower)
    .map(email => ({ email, role: roleOf(email, after) }));
  if (invitees.length) {
    const { sendInvitations } = await import("../email/notify");
    await sendInvitations(ctx.caller.emailLower, invitees, {
      title: String(data.title ?? data.name ?? id), kind,
      url: linkTo(kind, id, data),
    });
  }
  // Answered from the record as written, without asking again whether the
  // caller may read it: a sharer who removed themselves has done what they
  // asked, and a 404 after the change committed would say otherwise.
  return accessAnswer(ctx, kind, id, (await ref.get()).data() ?? data, maintainer);
}

/** Sparse patch: expiry omission never clears it, including on an expired document. */
export async function setVisibility(ctx: ManagementContext, asked: string, patch: Record<string, unknown>) {
  const { id, ref, maintainer } = await load(ctx, "document", asked);
  const fields = ["visibility", "publicEdit", "expiresAt"].filter(k => Object.hasOwn(patch, k));
  if (!fields.length) bad("provide visibility, publicEdit and/or expiresAt");
  if (Object.hasOwn(patch, "visibility") && (typeof patch.visibility !== "string" || !["private", "unlisted", "public"].includes(patch.visibility))) bad('visibility must be "private", "unlisted" or "public"');
  if (Object.hasOwn(patch, "publicEdit") && typeof patch.publicEdit !== "boolean") bad("publicEdit must be a boolean");
  if (Object.hasOwn(patch, "expiresAt") && patch.expiresAt !== null && typeof patch.expiresAt !== "number") bad("expiresAt must be epoch milliseconds or null");
  const expiry = Object.hasOwn(patch, "expiresAt") ? parseExpiry(patch.expiresAt) : undefined;
  if (expiry && "error" in expiry) bad(expiry.error);
  // One change: a transaction run again writes the same kick, if it writes one.
  const request = randomBytes(9).toString("hex");
  await ctx.db.runTransaction(async tx => {
    const data = (await tx.get(ref)).data()!;
    if (!maintainer && !canManageSharing(data as DocAclData, ctx.caller.emailLower)) throw new ManagementError(403, "only the owner can manage this document");
    // Not a thaw, as lifting an expiry is: only Restore brings it back.
    refuseTrashed("document", data);
    const visibility = (patch.visibility ?? visibilityOf(data as DocAclData)) as "private" | "unlisted" | "public";
    const publicEdit = visibility !== "private" && (patch.publicEdit ?? data.publicEdit) === true;
    const update: Record<string, unknown> = { visibility, publicEdit, updatedAt: stamp() };
    if (expiry && "value" in expiry) update.expiresAt = expiry.value === null ? FieldValue.delete() : Timestamp.fromMillis(expiry.value);
    update.linkToken = visibility === "unlisted"
      ? (typeof data.linkToken === "string" && data.linkToken.length >= 22 ? data.linkToken : randomBytes(16).toString("base64url"))
      : FieldValue.delete();
    tx.set(ref, update, { merge: true });
    const actor = eventActor(ctx.actor);
    if (visibilityOf(data as DocAclData) !== visibility || (data.publicEdit === true) !== publicEdit) addEvent(tx, ref, {
      type: "doc.visibility", audience: "editors", actor,
      data: { from: visibilityOf(data as DocAclData), to: visibility, publicEdit },
    });
    if (expiry && "value" in expiry && expiryMs(data as DocAclData) !== expiry.value) addEvent(tx, ref, {
      type: "doc.expiry", audience: "readers", actor,
      data: { from: expiryMs(data as DocAclData), to: expiry.value },
    });
    // Whether it may be in a public repository may have changed, and no trigger reads these events: a document syncing
    // through somebody else's listing asks its connection for a pass here (SPEC §27, ruling R61).
    const level = visibilityOf(data as DocAclData) !== visibility || (expiry !== undefined && "value" in expiry && expiryMs(data as DocAclData) !== expiry.value);
    const kick = level ? publicKick(ctx.db, id, data, request) : null;
    if (kick) tx.set(kick.ref, kick.data);
  });
  await syncPublicProjection(ctx.db, id);
  const data = (await ref.get()).data()!;
  const m = membershipOf(data);
  await syncPresenceAccess(id, m.members, m.editorMembers, opensEditingToAnyAccount(data as DocAclData));
  return { id, ...settings("document", id, data), linkToken: data.linkToken ?? null };
}

/**
 * A folder's own level and expiry: what its reach opens beneath it (SPEC §13,
 * §17). Sparse, as for a document. The token follows the document's rule —
 * kept while unlisted, minted on becoming unlisted, deleted otherwise — so
 * making the folder private and unlisted again revokes every link at once. The
 * expiry ends the reach only: members keep their access, and nothing beneath
 * is frozen (ADR 0019).
 */
export async function setFolderVisibility(ctx: ManagementContext, id: string, patch: Record<string, unknown>) {
  const { ref, maintainer } = await load(ctx, "folder", id);
  if (Object.hasOwn(patch, "publicEdit")) bad("a folder has no open editing: what its link opens is read-only");
  const fields = ["visibility", "expiresAt"].filter(k => Object.hasOwn(patch, k));
  if (!fields.length) bad("provide visibility and/or expiresAt");
  if (Object.hasOwn(patch, "visibility") && (typeof patch.visibility !== "string" || !["private", "unlisted", "public"].includes(patch.visibility))) bad('visibility must be "private", "unlisted" or "public"');
  if (Object.hasOwn(patch, "expiresAt") && patch.expiresAt !== null && typeof patch.expiresAt !== "number") bad("expiresAt must be epoch milliseconds or null");
  const expiry = Object.hasOwn(patch, "expiresAt") ? parseExpiry(patch.expiresAt) : undefined;
  if (expiry && "error" in expiry) bad(expiry.error);
  const before = await ctx.db.runTransaction(async tx => {
    const data = (await tx.get(ref)).data()!;
    if (!maintainer && !canManageFolder(data as FolderAclData, ctx.caller.emailLower)) throw new ManagementError(403, "only the owner can manage this folder");
    refuseTrashed("folder", data);
    const visibility = (patch.visibility ?? visibilityOf(data as DocAclData)) as "private" | "unlisted" | "public";
    const update: Record<string, unknown> = { visibility, updatedAt: stamp() };
    if (expiry && "value" in expiry) update.expiresAt = expiry.value === null ? FieldValue.delete() : Timestamp.fromMillis(expiry.value);
    update.linkToken = visibility === "unlisted"
      ? (typeof data.linkToken === "string" && data.linkToken.length >= 22 ? data.linkToken : randomBytes(16).toString("base64url"))
      : FieldValue.delete();
    tx.set(ref, update, { merge: true });
    return { visibility: visibilityOf(data as DocAclData), expiresAt: expiryMs(data as DocAclData), linkToken: data.linkToken ?? null };
  });
  // The folder's own entry and every descendant's inherited one, and the
  // public mirror of every document beneath it, in one pass.
  await recomputeSubtree(ctx.db, id);
  const data = (await ref.get()).data()!;
  const after = settings("folder", id, data);
  if (before.visibility !== after.visibility || before.expiresAt !== after.expiresAt || before.linkToken !== (data.linkToken ?? null)) {
    await ref.collection("acl").doc().create({
      at: stamp(), actor: ctx.actor,
      visibility: { from: before.visibility, to: after.visibility },
      expiresAt: { from: before.expiresAt, to: after.expiresAt },
      linkRotated: before.linkToken !== null && before.linkToken !== (data.linkToken ?? null),
    });
  }
  return { id, ...after, linkToken: data.linkToken ?? null };
}

const NESTED_MAPPING = "is synced with GitHub on its own, so it can't go inside another synced folder.";
/** A folder's name as a refusal says it. */
export const folderName = (data: DocumentData) => (typeof data.name === "string" && data.name ? data.name : "This folder");

/**
 * A mapping root anywhere beneath folder `id`, or null: one query, on the
 * `ancestors` and `sync.isRoot` index. Read through `tx` when a transaction
 * decides on it, so that connecting a folder conflicts with a connect that
 * makes a root beneath it (SPEC §27).
 */
export async function mappingRootBeneath(db: Firestore, id: string, tx?: Transaction): Promise<DocumentSnapshot | null> {
  const query = db.collection("folders").where("ancestors", "array-contains", id).where("sync.isRoot", "==", true).limit(1);
  const held = tx ? await tx.get(query) : await query.get();
  return held.empty ? null : held.docs[0];
}

/**
 * Mappings never nest (SPEC §27): a folder synced on its own, or one holding
 * such a folder, cannot go inside another synced tree, or one file would
 * belong to two mappings and could ping-pong between them. Its owner, the
 * only one who may move it, can read everything in it, so naming the folder
 * inside tells them nothing new.
 */
async function refuseNestedMapping(db: Firestore, id: string, data: DocumentData): Promise<void> {
  if (isMappingRoot(id, data)) throw new ManagementError(409, `${folderName(data)} ${NESTED_MAPPING}`);
  const held = await mappingRootBeneath(db, id);
  if (held) throw new ManagementError(409, `${folderName(data)} holds ${folderName(held.data() ?? {})}, which ${NESTED_MAPPING}`);
}

const PORTABLE = "Names inside a folder synced with GitHub have to work on every computer.";
const UNLIKE: Record<string, string> = {
  "folder folder": "Names inside a folder synced with GitHub must differ by more than capital letters.",
  "folder document": "Inside a folder synced with GitHub, a folder can't take a document's name, with or without its extension, in any letter case.",
  "document folder": "Inside a folder synced with GitHub, a document can't take a folder's name, with or without its extension, in any letter case.",
  "document document": "Inside a folder synced with GitHub, two documents can't share a name, with or without their extensions, in any letter case.",
  hidden: "Names inside a folder synced with GitHub can't match, with or without an extension, in any letter case.",
};

/** Something in a folder that already has a name: a folder by its name, a document by its file name. */
interface Namesake { kind: "folder" | "document"; name: string; /** Whether who is told may open it. */ open: boolean }
/** Who asks, and of which database. */
type Asking = Pick<ManagementContext, "db" | "caller">;

/**
 * What in `parentId` already holds one of `keys` (SPEC §27, N5): a folder
 * whose name is one, else a document whose file name or its directory form
 * is one, since a document becomes a directory once it holds more than its
 * page. A document listed there by somebody else, syncing through it, holds
 * its name there as one at home does (ruling R46). Neither in the Trash, and
 * not `self`. A document with no file name yet holds none: seeding steers
 * clear of what is there. Folders first, so a clash with one reads no
 * documents.
 */
async function namesakeIn({ db, caller }: Asking, parentId: string, keys: Set<string>, self: { folder?: string; document?: string }): Promise<Namesake | null> {
  const folders = await db.collection("folders").where("parentId", "==", parentId).get();
  for (const d of folders.docs) {
    const f = d.data();
    if (d.id !== self.folder && !isTrashed(f) && typeof f.name === "string" && keys.has(nameKey(f.name))) return { kind: "folder", name: f.name, open: canReadFolder(f as FolderAclData, caller.uid, caller.emailLower) };
  }
  const [home, listed] = await Promise.all([
    db.collection("docs").where("folderId", "==", parentId).get(),
    db.collection("docs").where("sync.via", "==", parentId).get(),
  ]);
  for (const d of [...home.docs, ...listed.docs]) {
    const x = d.data();
    if (d.id === self.document || isTrashed(x) || isPurged(x) || typeof x.fileName !== "string" || x.fileName === "") continue;
    if ([...fileKeys(x.fileName)].some((k) => keys.has(k))) return { kind: "document", name: x.fileName, open: canRead(x as DocAclData, caller) };
  }
  return null;
}

/** Of one the caller can't open: that the name is taken, which the refusal says anyway, and never what took it, or its name's spelling. */
const HIDDEN = "Something you can't open already has that name there.";
const already = (other: Namesake) => (other.open ? `there's already a ${other.kind} named “${shownName(other.name)}” there` : "something you can't open already has that name there");
/** A namesake refusal, naming the other item to somebody who can open it: an editor of one document may be nobody to those beside it. */
const clash = (kind: Namesake["kind"], other: Namesake) =>
  new ManagementError(409, other.open ? `There's already a ${other.kind} named “${shownName(other.name)}” there. ${UNLIKE[`${kind} ${other.kind}`]}` : `${HIDDEN} ${UNLIKE.hidden}`);

/**
 * A folder's name inside a synced tree (SPEC §27): one somebody typed must
 * work on every computer, and nothing else in `parentId` may have it in any
 * case, a folder by its name or a document by its file name with or without
 * its extension, since the two would be one entry in a clone on macOS or
 * Windows. A folder in the Trash is not in the way. A folder moving within
 * its own tree types no name, so only the second is asked of it: a name that
 * came from GitHub is kept as it came. Asked only when `parentId` carries a
 * marker, so a folder outside every tree reads nothing more (O3).
 */
export async function refuseSyncedName(asking: Asking, name: string, parentId: string, { self, typed = true }: { self?: string; typed?: boolean } = {}): Promise<void> {
  const problem = typed ? portabilityProblem(name) : null;
  if (problem) throw new ManagementError(409, `${problem} ${PORTABLE}`);
  const other = await namesakeIn(asking, parentId, new Set([nameKey(name)]), { folder: self });
  if (other) throw clash("folder", other);
}

/**
 * A document with a file name moving into a synced folder (SPEC §27, N5):
 * nothing there may hold its name or its directory form, in any case. Asked
 * only when the folder carries a marker and the document has a file name, so
 * a document outside every tree, or one never sent, reads nothing more (O3).
 */
export async function refuseDocumentNamesake(asking: Asking, fileName: string, folderId: string, self: string): Promise<void> {
  const other = await namesakeIn(asking, folderId, fileKeys(fileName), { document: self });
  if (other) throw clash("document", other);
}

/** What an agent is told when it moves a document it does not own; POST /organize says it in the browser's words. */
export const ONLY_OWNER_MOVES = "only its owner can move that document: moving it changes who can read it";

/**
 * Move a document's home into a folder, or with no folder out to its space's
 * root: what its owner's filing does (fileDocument, lib/placements.ts, which
 * POST /organize and `move_document` both call), and what a sync pass does
 * when GitHub moved its file (SPEC §13, §19, §27). Moving a home is sharing,
 * not editing: filing a document into a folder makes that folder's members
 * its members, and its link and public level reach it, so it is the owner's
 * alone, as setAccess is, and a superadmin's for a built-in. An editor who
 * could file the owner's private document into their own folder could then
 * share or publish that folder, and become an approver of it besides;
 * anybody else it is shared with lists it in a folder of theirs instead
 * (ADR 0055). A frozen document stays where it is; a folder of another space
 * refuses it; and a document with a file name going into a synced folder is
 * refused when anything there has its name (SPEC §27). A listing of it in
 * the folder it moves to is taken out, with that listing's grant: its home
 * holds it now, with everyone there at their own role. Its membership, sync
 * marker, presence mirror and public projection are recomputed together, and
 * `doc.moved` is logged for editors when its folder changed.
 *
 * `loaded` is the document as the caller already read it for its own gate,
 * so it is not read twice; without it, it is read here, and a caller who can
 * neither read nor manage it finds nothing. `target` is the folder as the
 * caller already resolved it, likewise. `write` is how filing writes the
 * move, so it can preview a dry run and record who gained access;
 * persistDocMembership otherwise. `notOwner` is the words a non-owner is
 * refused in. `fileName` is a name from GitHub, kept as it came, that the
 * same write gives its file, with its `file.renamed` event, so a sync pass
 * following GitHub's move and rename of it leaves no moment between the two
 * (ruling R88); only a sync pass passes it. `unless` is a sync pass's
 * judgement of the document as the writing transaction reads it, as the
 * Trash's is: words when it changed since the pass read it, a move made
 * meanwhile say, which refuse the move with a 409 that carries
 * `{ changed: true }` and writes nothing (ruling R87). Answers the folder it
 * went to, null for the root.
 */
export async function moveDocument(
  ctx: ManagementContext,
  docId: string,
  folderId: unknown,
  { loaded, target: resolved, notOwner = ONLY_OWNER_MOVES, write, fileName, unless }: {
    loaded?: { ref: DocumentReference; data: DocumentData };
    target?: Extract<FolderTarget, { ok: true }>;
    notOwner?: string;
    write?: (change: Change, events: () => EventInput[]) => Promise<void>;
    fileName?: string;
    unless?: (current: DocumentData) => string | null;
  } = {},
): Promise<{ folderId: string | null }> {
  const { ref, data } = loaded ?? (await load(ctx, "document", docId, false));
  if (!canManageSharing(data as DocAclData, ctx.caller.emailLower) && !(await maintainsPlatform(ctx.db, ctx.caller.emailLower, data.folderId))) {
    throw new ManagementError(403, notOwner);
  }
  const frozen = frozenWrite(data as DocAclData, Date.now());
  if (frozen) {
    const { error, ...detail } = frozen;
    throw new ManagementError(409, error, detail);
  }
  const from = typeof data.fileName === "string" && data.fileName !== "" ? data.fileName : null;
  const renamed = fileName === undefined ? null : untypedName(fileName, "a file's name");
  const name = renamed ?? from;
  const target = resolved ?? (await resolveFolderTarget(ctx.db, folderId, ctx.caller, kindOf(data)));
  if (!target.ok) throw new ManagementError(target.status, target.error);
  // Only a document with a file name, into a synced folder, whose marker the target read carries (SPEC §27): the name it will have there.
  if (target.marker && target.id && name !== null) {
    await refuseDocumentNamesake(ctx, name, target.id, ref.id);
  }
  // persistDocMembership, not a bare field write: a document's effective
  // membership is its own grants unioned with its folder's, so moving it
  // between folders changes who can read it. The presence mirror and the
  // public projection are recomputed in the same call, which is the whole
  // reason that helper exists.
  const fromFolder = typeof data.folderId === "string" ? data.folderId : null;
  const rename = renamed !== null && renamed !== from ? { fileName: renamed } : {};
  const change: Change = (current) => {
    refuseChanged(unless, current);
    const placements = storedPlacements(current);
    const kept = placements.filter((p) => p.folderId !== target.id);
    if (kept.length === placements.length || target.id === null) return { folderId: target.id, ...rename };
    return { folderId: target.id, ...rename, ...placementFields(kept), ...withoutPrincipal(grantsOf(current), folderRef(target.id)) };
  };
  const events = (): EventInput[] => {
    const out: EventInput[] = [];
    if (fromFolder !== target.id) out.push({ type: "doc.moved", audience: "editors", actor: eventActor(ctx.actor), data: { from: fromFolder, to: target.id } });
    if (rename.fileName !== undefined) out.push({ type: "file.renamed", audience: "editors", actor: eventActor(ctx.actor), data: { from, to: rename.fileName } });
    return out;
  };
  if (write) await write(change, events);
  else await persistDocMembership(ctx.db, ref, change, events);
  return { folderId: target.id };
}

/** A folder's change written by merge, or, judged by `unless` against the folder a transaction reads, in that transaction. */
async function written(db: Firestore, ref: DocumentReference, patch: Record<string, unknown>, unless?: (current: DocumentData) => string | null): Promise<void> {
  if (!unless) {
    await ref.set(patch, { merge: true });
    return;
  }
  await db.runTransaction(async (tx) => {
    const current = (await tx.get(ref)).data() ?? {};
    refuseChanged(unless, current);
    refuseTrashed("folder", current);
    tx.set(ref, patch, { merge: true });
  });
}

/** The folders beneath `id` that are not in the Trash, as `folderNameProblems` takes them: one query, on `ancestors`. */
export async function foldersBeneath(db: Firestore, id: string): Promise<NamedFolder[]> {
  const held = await db.collection("folders").where("ancestors", "array-contains", id).get();
  return held.docs
    .filter((d) => !isTrashed(d.data()))
    .map((d) => ({ id: d.id, name: String(d.data().name ?? ""), parentId: typeof d.data().parentId === "string" ? d.data().parentId : null }));
}

/** Refuse a tree holding names that won't work in a synced one, listing up to ten, which `names` carries too, raw (SPEC §27). */
export function refuseNameProblems(problems: NameProblem[]): void {
  if (problems.length === 0) return;
  const { error, names, folders } = renameFirst(problems);
  throw new ManagementError(409, error, { names, folders });
}

/**
 * A folder coming into a synced tree from outside it brings every name in
 * it: its own, which must work on every computer and be free in `parentId`,
 * and every folder's beneath it. Each problem is listed in one refusal, the
 * folder's own first, by its name.
 */
async function refuseIncoming(asking: Asking, id: string, name: string, parentId: string): Promise<void> {
  const problems: NameProblem[] = [];
  const why = whyNotPortable(name);
  if (why !== null) problems.push({ entry: name, why, folders: [{ id, name }] });
  const other = await namesakeIn(asking, parentId, new Set([nameKey(name)]), { folder: id });
  if (other) problems.push({ entry: name, why: already(other), folders: [{ id, name }] });
  problems.push(...folderNameProblems({ id, name }, await foldersBeneath(asking.db, id)));
  refuseNameProblems(problems);
}

/**
 * A name as it came from GitHub (SPEC §27, N2): kept exactly, untrimmed and
 * however it reads on another computer, so long as it is one name, not a
 * path, and fits in one: at most 255 bytes.
 */
export function untypedName(raw: unknown, what: string): string {
  const name = typeof raw === "string" ? raw : "";
  if (name === "" || name.includes("/") || name.includes("\0") || Buffer.byteLength(name, "utf8") > 255) {
    bad(`${what} from GitHub must be one name of at most 255 bytes`);
  }
  return name;
}

/**
 * Rename a document's file, its name in its folder and on GitHub (SPEC §27,
 * ADR 0053): metadata, so it mints no version, waits for nobody in the editor
 * and leaves trust as it was. Its editors may, never somebody open editing
 * lets in, unless it is in the Trash; anybody else who can read it is told
 * so in words. An expired document is renamed all the same: its date
 * freezes what it says, and a name is not that (N7). Nothing else in its
 * folder may hold the name or its directory form in any case (N5). A name
 * somebody typed must work on every computer, and a document's must end in
 * its format's extension, which its current version says; one from GitHub
 * is kept as it came (N2, N6). A template or a design is a directory, so its
 * version is never read.
 * The name and its `file.renamed` event, for editors, are one batch. The name
 * it already has changes nothing. `unless`, a sync pass's, is its judgement
 * of the document as a transaction reads it, which then writes the two
 * instead: words refuse the rename with a 409 carrying `{ changed: true }`
 * (ruling R87). It answers the name it now has.
 */
export async function renameFile(ctx: ManagementContext, docId: string, fileName: string, { typed, unless }: { typed: boolean; unless?: (current: DocumentData) => string | null }): Promise<string> {
  const { ref, data } = await load(ctx, "document", docId, false);
  // Told in words: whoever gets this far can read it, so they know it, and need to know whom to ask.
  if (!isDocEditor(data as DocAclData, ctx.caller.uid, ctx.caller.emailLower)) throw said(FILE_NAME_EDITORS);
  refuseTrashed("document", data);
  const name = typed ? (typeof fileName === "string" ? fileName.trim() : "") : untypedName(fileName, "a file's name");
  if (typed) {
    if (name === "" || name.includes("/")) bad("A file name can't be empty or hold a “/”.");
    const problem = portabilityProblem(name);
    if (problem) throw new ManagementError(409, `${problem} ${PORTABLE}`);
    if (kindOf(data) === "document" && typeof data.currentVersion === "string" && safeSegment(data.currentVersion)) {
      const version = await ref.collection("versions").doc(data.currentVersion).get();
      const wrong = version.exists ? extensionProblem(name, formatOf(version.data() ?? {})) : null;
      if (wrong) throw new ManagementError(409, wrong);
    }
  }
  const from = typeof data.fileName === "string" && data.fileName !== "" ? data.fileName : null;
  if (from === name) return name;
  if (typeof data.folderId === "string") await refuseDocumentNamesake(ctx, name, data.folderId, ref.id);
  // Listed by somebody else in the synced folder it syncs through: its name is that folder's too (ruling R46).
  const via = viaOf(data);
  if (via !== null && via !== data.folderId) await refuseDocumentNamesake(ctx, name, via, ref.id);
  if (unless) {
    await ctx.db.runTransaction(async (tx) => {
      const current = (await tx.get(ref)).data() ?? {};
      refuseChanged(unless, current);
      refuseTrashed("document", current);
      tx.update(ref, { fileName: name });
      addEvent(tx, ref, { type: "file.renamed", audience: "editors", actor: eventActor(ctx.actor), data: { from, to: name } });
    });
    return name;
  }
  const batch = ctx.db.batch();
  batch.update(ref, { fileName: name });
  addEvent(batch, ref, { type: "file.renamed", audience: "editors", actor: eventActor(ctx.actor), data: { from, to: name } });
  await batch.commit();
  return name;
}

/**
 * Rename or move a folder. A name somebody typed is trimmed, at most 120
 * characters, and inside a synced tree must work on every computer; with
 * `typed: false`, a name from GitHub is kept as it came (N2). Either way,
 * nothing beside it may have it in any case (N5). `name` with a move, which
 * only a sync pass passes, gives it GitHub's name in the same write as its
 * new parent, so a pass following GitHub's move and rename of it leaves no
 * moment between the two (ruling R88). `unless`, a sync pass's too, is its
 * judgement of the folder as a transaction reads it, which then writes the
 * change: words refuse it with a 409 carrying `{ changed: true }`, a parent
 * or a name Bikeshed gave it since the pass read it say (ruling R87).
 */
export async function organizeFolder(ctx: ManagementContext, id: string, op: "rename" | "move", args: Record<string, unknown> = {}, { typed = true, name: renameTo, unless }: { typed?: boolean; name?: string; unless?: (current: DocumentData) => string | null } = {}) {
  const { ref, data, maintainer } = await load(ctx, "folder", id, false);
  if (!maintainer && !canEditFolder(data as FolderAclData, ctx.caller.uid, ctx.caller.emailLower)) throw new ManagementError(403, "you cannot edit that folder");
  // Moving a folder is sharing everything in it: its new parent's members,
  // link and public level reach the whole subtree. So it is the folder's
  // owner's, as its sharing is; its editors may rename it (SPEC §13).
  if (op === "move" && !maintainer && !canManageFolder(data as FolderAclData, ctx.caller.emailLower)) {
    throw new ManagementError(403, "only its owner can move this folder: moving it changes who can read everything in it");
  }
  refuseTrashed("folder", data);
  if (op === "rename") {
    const name = typed ? (typeof args.name === "string" ? args.name.trim() : "") : untypedName(args.name, "a folder's name");
    if (typed && (!name || name.length > 120)) bad("folder name is required (up to 120 characters)");
    // Its own marker, read already, says it is inside a synced tree, so a rename outside every tree reads
    // nothing more. A mapped folder's own name is no name in the repository: its path is the mapping's (SPEC §27).
    if (markerOf(data) && !isMappingRoot(id, data) && typeof data.parentId === "string") await refuseSyncedName(ctx, name, data.parentId, { self: id, typed });
    await written(ctx.db, ref, { name, slug: slugify(name), updatedAt: stamp(), ...placedBy(ctx) }, unless);
  } else {
    const renamed = renameTo === undefined ? undefined : typed ? renameTo.trim() : untypedName(renameTo, "a folder's name");
    if (typed && renamed !== undefined && (!renamed || renamed.length > 120)) bad("folder name is required (up to 120 characters)");
    // A folder moves within its own space: its kind was set at its space's root (§26).
    const target = await resolveFolderTarget(ctx.db, args.parent, ctx.caller, kindOf(data));
    if (!target.ok) throw new ManagementError(target.status, target.error);
    if (target.id && await wouldCycle(ctx.db, id, target.id)) bad("cannot move a folder into itself or a descendant");
    // Asked only of a synced destination, so a move between unsynced folders reads nothing more (SPEC §27).
    if (target.marker && target.id) {
      await refuseNestedMapping(ctx.db, id, data);
      // A folder coming in from outside the tree brings its names, which must work there; one moving within it brings none,
      // but a name it takes on the way, which must work there as a rename's would.
      const name = renamed ?? String(data.name ?? "");
      if (markerOf(data)?.root !== target.marker.root) await refuseIncoming(ctx, id, name, target.id);
      else await refuseSyncedName(ctx, name, target.id, { self: id, typed: typed && renamed !== undefined });
    }
    await written(ctx.db, ref, { parentId: target.id, ...(renamed !== undefined ? { name: renamed, slug: slugify(renamed) } : {}), updatedAt: stamp(), ...placedBy(ctx) }, unless);
    await recomputeSubtree(ctx.db, id);
  }
  const fresh = await ref.get();
  const paths = await filedIn(ctx.db, ctx.caller, [id]);
  return { id, name: fresh.data()?.name, parent: fresh.data()?.parentId ?? null, path: paths.get(id)?.path ?? "…", access: (await folderAudience(ctx.db, ctx.caller, fresh)).audience };
}
