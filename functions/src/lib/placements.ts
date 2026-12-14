// SPDX-License-Identifier: Apache-2.0
// Filing a document: its owner moves its home, anyone else it is shared with lists it in a folder of their own too (SPEC §13, ADR 0055).

import * as admin from "firebase-admin";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import {
  canEditFolder,
  canManageSharing,
  canRead,
  frozenWrite,
  isDocEditor,
  isPurged,
  memberRole,
  reshareOn,
  shareCap,
  type DocAclData,
  type FolderAclData,
} from "./acl";
import { folderRef, GRANT_LIST, grantedRole, grantsOf, isFolderRef, ROLES, roleRank, ROLE_WORDS, withoutPrincipal, type Role, type RoleGrants } from "./access";
import { placementFields, storedPlacements } from "./audience";
import { eventActor, type EventInput } from "./events";
import {
  findGrantsForFolder,
  kindOf,
  persistDocMembership,
  previewDocMembership,
  resolveFolderTarget,
  type Change,
  type Membership,
} from "./folders";
import { ManagementError, moveDocument, refuseDocumentNamesake, said, untypedName, type ManagementContext } from "./management";
import { maintainsPlatform, platformRootOf } from "./platform";
import { asDocId, docRef as docRefOf } from "./address";
import { githubSync } from "../config";
import { repoMayHold } from "./github/connect";
import { Moved } from "./github/kicks";
import { markerOf, type SyncMarker } from "./github/marker";
import { safeSegment } from "./http";
import { linkProofFor } from "./linkgrant";

type DocRef = admin.firestore.DocumentReference;
type Data = admin.firestore.DocumentData;

/**
 * Why this exists
 * ---------------
 * A document has one home, its owner's to choose, because filing it there
 * shares it with that folder's people and lets the folder's link and public
 * level reach it (SPEC §13, 0.32.0). Somebody it is shared with still has to
 * be able to put it with their own work. So they file it in a folder they can
 * edit as a PLACEMENT: it is listed there too, the home is untouched, and
 * nothing of that folder's link or public level reaches it (ADR 0055).
 *
 * A placement may also give that folder's people access, as a `folder:{id}`
 * grant, but only as a sharer could (ADR 0017): an editor or approver, while
 * its owner lets them, up to their own role. Anyone else's placement lists it
 * and gives nobody anything.
 */

/** The most folders a document is listed in by other people. */
export const MAX_PLACEMENTS = 200;

/**
 * The most of those that give their people access. Each is one more read in
 * every transaction that recomputes the document, and its people one more
 * share of a record that cannot pass 1 MiB.
 */
export const MAX_GRANTING = 20;

/** Somebody whose access a filing changes, from what to what. */
export interface AccessShift {
  email: string;
  from: Role | null;
  to: Role | null;
}

export interface FileRequest {
  /** Where it goes: a folder id, or empty for the root of its space. */
  folder?: unknown;
  /**
   * For a placement: what that folder's people get there, or null for none.
   * Absent means the filer's own role when they may share, none otherwise.
   */
  role?: unknown;
  /** Take its listing out of this folder instead. */
  removeFrom?: unknown;
  /** Say what would change, and change nothing. */
  dryRun?: boolean;
}

/**
 * How a sync pass files a listing GitHub moved (SPEC §27): the caller's own,
 * from `movedFrom`. It moves only while it is still there, and keeps its age,
 * so it stays the listing the document syncs through, as a role changed in
 * place does (ruling R59); a document's home is never moved so. `fileName`,
 * GitHub's name for it there, kept as it came, is given in the same write,
 * on the terms a rename has, so no moment lies between the move and the
 * rename (ruling R88). `fromName` is its file's name as the pass read it: a
 * name Bikeshed gave it since refuses the move as a listing moved meanwhile
 * does, with a 409 carrying `{ changed: true }` (ruling R87).
 */
export interface Following {
  movedFrom: string;
  fileName?: string;
  fromName?: string;
}

export interface FileOutcome {
  /** Its home moved, the caller's listing came, moved or went, or a listing was taken out. */
  kind: "home" | "placed" | "unplaced";
  /** The folder it is in now for the caller: its home for its owner, the caller's listing otherwise. */
  folder: string | null;
  /** What that folder's people get through a listing; null for a home, and for a listing that gives nothing. */
  role: Role | null;
  /** Who gains access or a higher role, and who loses one, sorted by address. */
  gains: AccessShift[];
  loses: AccessShift[];
  dryRun: boolean;
  /**
   * Only for a dry run, on any channel, into a synced folder: a home moving
   * there, or somebody else's document filed there while giving that folder's
   * people access. For a filing, `through`, the folder it would sync through
   * instead, its home or an older listing (ruling R45), or else whether that
   * folder's repository would withhold it (`public-repo`), as the send
   * decides it. For a home, `withheld` is always false and `through` never
   * there (`homeThere`). `paused` while the flag is off (SPEC §27).
   */
  github?: { withheld: boolean; paused?: true } | { through: string };
}

function roleIn(m: Membership, email: string): Role | null {
  if (m.approverMembers.includes(email)) return "approver";
  if (m.editorMembers.includes(email)) return "editor";
  if (m.suggesterMembers.includes(email)) return "suggester";
  return m.members.includes(email) ? "viewer" : null;
}

const rankOf = (role: Role | null) => (role === null ? -1 : roleRank(role));

/** Everyone whose role differs between two memberships. */
export function accessShifts(previous: Membership, next: Membership): { gains: AccessShift[]; loses: AccessShift[] } {
  const gains: AccessShift[] = [];
  const loses: AccessShift[] = [];
  for (const email of [...new Set([...previous.members, ...next.members])].sort()) {
    const from = roleIn(previous, email);
    const to = roleIn(next, email);
    if (rankOf(to) > rankOf(from)) gains.push({ email, from, to });
    else if (rankOf(to) < rankOf(from)) loses.push({ email, from, to });
  }
  return { gains, loses };
}

/** How many folders give their people access, by distinct `folder:` grant. */
function grantingFolders(grants: RoleGrants): number {
  return new Set(ROLES.flatMap((role) => grants[GRANT_LIST[role]].filter(isFolderRef))).size;
}

function parseRole(raw: unknown): Role | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null || raw === "none") return null;
  if (typeof raw === "string" && (ROLES as readonly string[]).includes(raw)) return raw as Role;
  throw new ManagementError(400, `role must be one of ${ROLES.join(", ")}, or "none"`, {}, true);
}

/** The address an account has now, for a refusal that names who filed it. */
async function addressOf(read: Parameters<Change>[1], db: admin.firestore.Firestore, uid: string): Promise<string> {
  const snap = await read(db.collection("users").doc(uid));
  const email = snap.data()?.email;
  return typeof email === "string" && email ? email : "someone else";
}

/** Commit a change, or only compute it, and say what it changes; a dry run also hands `previewed` what its marker would become. */
async function apply(
  ctx: ManagementContext,
  ref: DocRef,
  change: Change,
  events: (before: Data) => EventInput[],
  dryRun: boolean,
  previewed?: (sync: Record<string, unknown>) => void,
): Promise<{ gains: AccessShift[]; loses: AccessShift[] }> {
  if (dryRun) {
    const { previous, next, sync } = await previewDocMembership(ctx.db, ref, change);
    previewed?.(sync);
    return accessShifts(previous, next);
  }
  let shifts = { gains: [] as AccessShift[], loses: [] as AccessShift[] };
  await persistDocMembership(ctx.db, ref, change, (next, before, previous) => {
    shifts = accessShifts(previous, next);
    return events(before);
  });
  if (shifts.gains.length > 0 || shifts.loses.length > 0) {
    const after = (await ref.get()).data() ?? {};
    await ref.collection("acl").doc().create({
      at: FieldValue.serverTimestamp(),
      actor: ctx.actor,
      added: shifts.gains.filter((s) => s.from === null).map((s) => s.email),
      removed: shifts.loses.filter((s) => s.to === null).map((s) => s.email),
      ...grantsOf(after),
    });
  }
  return shifts;
}

/**
 * File a document where the caller asked: its owner (or, for a built-in, a
 * superadmin) moves its home; anybody else it is shared with sets, moves or
 * removes their own listing. `removeFrom` takes a listing out of a folder, for
 * its filer and for whoever can edit that folder.
 */
export async function fileDocument(
  ctx: ManagementContext,
  found: { id: string; ref: DocRef; data: Data },
  request: FileRequest,
  following?: Following,
): Promise<FileOutcome> {
  const { ref, data } = found;
  const { uid, emailLower } = ctx.caller;
  const dryRun = request.dryRun === true;
  const owner = canManageSharing(data as DocAclData, emailLower) || (await maintainsPlatform(ctx.db, emailLower, data.folderId));

  // Its people, and only them: a link or open editing gives nobody a place
  // to put it. Somebody who reads it is told so; anybody else is answered as
  // for an absent id (§1.4b).
  if (!owner && memberRole(data as DocAclData, uid, emailLower) === null) {
    if (canRead(data as DocAclData, ctx.caller, await linkProofFor(ref, data as DocAclData, ctx.caller, null))) {
      throw said("only the people it is shared with can file it in their folders");
    }
    throw new ManagementError(404, `no document with id "${found.id}"`);
  }
  // Frozen for everyone, its owner included, as every other write is (§4).
  const frozen = frozenWrite(data as DocAclData, Date.now());
  if (frozen) throw new ManagementError(409, frozen.error, "trashed" in frozen ? { trashed: true } : { expired: true }, true);

  if (request.removeFrom !== undefined) return unplace(ctx, found, request.removeFrom, dryRun);

  const target = await resolveFolderTarget(ctx.db, request.folder, ctx.caller, kindOf(data));
  if (!target.ok) throw new ManagementError(target.status, target.error, {}, true);

  if (owner) {
    if (following) throw new ManagementError(409, "its owner keeps it at home: only a listing follows GitHub", {}, true);
    if (request.role !== undefined) throw new ManagementError(400, "`role` is only for filing somebody else's document: share your own with set_document_access or bikeshed access", {}, true);
    // Its home moves as every home move does, a sync pass's too: its
    // synced folder's names and marker, and a listing there taken out
    // (moveDocument, SPEC §27). Written here, so a dry run only previews it.
    let shifts: { gains: AccessShift[]; loses: AccessShift[] } = { gains: [], loses: [] };
    await moveDocument(ctx, found.id, request.folder, {
      loaded: { ref, data },
      target,
      write: async (change, events) => { shifts = await apply(ctx, ref, change, events, dryRun); },
    });
    // Only into a folder in a synced tree, whose marker the target read carries: any other move reads and answers nothing more (O4).
    const github = dryRun && target.id !== null && target.marker ? await homeThere(ctx, target.marker) : undefined;
    return { kind: "home", folder: target.id, role: null, ...shifts, dryRun, ...(github ? { github } : {}) };
  }

  // Not into a built-in tree, and not a built-in: their keepers file them (§26).
  if (target.id !== null && (await platformRootOf(ctx.db, target.id)) !== null) {
    throw new ManagementError(409, "a built-in folder holds only what its keepers put there", {}, true);
  }
  if ((await platformRootOf(ctx.db, typeof data.folderId === "string" ? data.folderId : null)) !== null) {
    throw new ManagementError(409, "a built-in stays where its keepers file it", {}, true);
  }

  // Out of a folder of theirs it is in none of: so it is already, and
  // nothing is written (a write would stamp it and recompute its people).
  if (target.id === null && !storedPlacements(data).some((p) => p.byUid === uid)) {
    return { kind: "unplaced", folder: null, role: null, gains: [], loses: [], dryRun };
  }

  // GitHub's name for it where its listing moves: renamed as anybody who can edit it may rename it, and no name another item in its
  // home, or in the folder it syncs through now, has (renameFile).
  const named = following?.fileName === undefined ? undefined : untypedName(following.fileName, "a file's name");
  const was = typeof data.fileName === "string" && data.fileName !== "" ? data.fileName : null;
  const renameTo = named !== undefined && named !== was ? named : undefined;
  if (renameTo !== undefined) {
    if (!isDocEditor(data as DocAclData, uid, emailLower)) throw new ManagementError(403, "you cannot rename that document's file");
    if (typeof data.folderId === "string") await refuseDocumentNamesake(ctx.db, renameTo, data.folderId, ref.id);
    if (target.id !== null && target.marker) await refuseDocumentNamesake(ctx.db, renameTo, target.id, ref.id);
  }

  let asked = parseRole(request.role);
  let from: string | null = null;
  let gave: Role | null = null;
  const change: Change = async (current, read) => {
    const role = memberRole(current as DocAclData, uid, emailLower);
    if (role === null || role === "owner") throw new ManagementError(404, `no document with id "${found.id}"`);
    if (target.id !== null && target.id === current.folderId) {
      throw new ManagementError(409, "it is in that folder already: its owner keeps it there", {}, true);
    }
    const placements = storedPlacements(current);
    const mine = placements.find((p) => p.byUid === uid) ?? null;
    if (following) {
      // Moved, or renamed, in Bikeshed since the pass read it: Bikeshed's change, which the next pass reads afresh (ruling R87).
      if (mine?.folderId !== following.movedFrom) throw new ManagementError(409, "its listing is not where GitHub moved it from any more", { changed: true }, true);
      if (following.fromName !== undefined && current.fileName !== following.fromName) throw new ManagementError(409, "its file is not named as the pass read it any more", { changed: true }, true);
      // It keeps the role it gives there, as it stands now.
      asked = grantedRole(grantsOf(current), folderRef(following.movedFrom));
    }
    from = mine?.folderId ?? null;
    const there = target.id === null ? null : placements.find((p) => p.folderId === target.id) ?? null;
    if (there && there.byUid !== uid) {
      throw new ManagementError(409, `it is in that folder already: ${await addressOf(read, ctx.db, there.byUid)} added it there`, {}, true);
    }
    const others = placements.filter((p) => p.byUid !== uid);
    if (target.id !== null && !mine && others.length >= MAX_PLACEMENTS) {
      throw new ManagementError(409, `it is in ${MAX_PLACEMENTS} people's folders already, the most a document can be in`, {}, true);
    }
    // A listing's grant goes with it, whoever gave or changed it since.
    let grants = mine ? withoutPrincipal(grantsOf(current), folderRef(mine.folderId)) : grantsOf(current);
    const cap = shareCap(current as DocAclData, uid, emailLower);
    gave = target.id === null ? null : asked === undefined ? (cap === "owner" ? null : cap) : asked;
    if (gave !== null && target.id !== null) {
      if (cap === null) {
        throw said(reshareOn(current as DocAclData)
          ? "only its owner, editors and approvers can give people access to it: file it without giving anyone access"
          : "its owner keeps sharing it to themselves: file it without giving anyone access");
      }
      if (cap !== "owner" && roleRank(gave) > roleRank(cap)) throw said(`you can give access only up to your own: ${ROLE_WORDS[cap]}`);
      if (grantingFolders(grants) >= MAX_GRANTING) {
        throw new ManagementError(409, `${MAX_GRANTING} folders give people access to it already, the most it allows: file it without giving anyone access`, {}, true);
      }
      grants = { ...grants, [GRANT_LIST[gave]]: [...grants[GRANT_LIST[gave]], folderRef(target.id)].sort() };
    }
    // Filed again where it is listed already, with another role: the same listing, as old as it was. Its age decides which
    // listing it syncs through (SPEC §27, ruling R59), and a role is not a new filing. Nor is following GitHub's move of it.
    const next =
      target.id === null ? others
      : mine?.folderId === target.id ? placements
      : following && mine ? [...others, { ...mine, folderId: target.id }]
      : [...others, { folderId: target.id, byUid: uid, at: Timestamp.now() }];
    return { ...placementFields(next), ...grants, ...(renameTo !== undefined ? { fileName: renameTo } : {}) };
  };
  let next: Record<string, unknown> | undefined;
  const shifts = await apply(
    ctx,
    ref,
    change,
    () => [
      ...(from === target.id && gave === null ? [] : [{ type: "doc.placed" as const, audience: "editors" as const, actor: eventActor(ctx.actor), data: { from, to: target.id, role: gave } }]),
      ...(renameTo !== undefined ? [{ type: "file.renamed" as const, audience: "editors" as const, actor: eventActor(ctx.actor), data: { from: was, to: renameTo } }] : []),
    ],
    dryRun,
    (sync) => { next = sync; },
  );
  // What the Move dialog says of GitHub is the server's own decision, asked only of a folder in a synced tree (O3), and said
  // on every channel: a dry run is how an agent tells its person who gains access first, and a repository's readers are
  // among them. Outside every tree it reads and answers nothing, so an unsynced filing answers as it always did (O4).
  const github = dryRun && target.id !== null && gave !== null && target.marker ? await githubThere(ctx, target.id, target.marker, next, data) : undefined;
  return { kind: target.id === null ? "unplaced" : "placed", folder: target.id, role: gave, ...shifts, dryRun, ...(github ? { github } : {}) };
}

/**
 * What filing somebody else's document in a synced folder would do on
 * GitHub, as the write and the send decide it, so the Move dialog never
 * promises a send that won't happen, nor warns of one that will. One copy goes, through its sync home
 * (ruling R45): its home in a synced tree, or the oldest listing that gives
 * access. When that would be another folder, held or refused there or not,
 * nothing goes from this one: `through` names it, from the marker the dry run
 * worked out, unless that folder's sync is being removed: its markers go, and
 * the document then syncs from here. Otherwise, whether this folder's
 * repository would withhold it, by the rule the send holds it by
 * (`repoMayHold`, rulings R47, R55): its connection and its mapping are read
 * (`syncingConnection`), and the document's home folder only when that
 * decides; nothing where nothing goes any more. While the flag is off it adds
 * `paused`: the tree waits, as a paused one does.
 */
async function githubThere(
  ctx: ManagementContext,
  folderId: string,
  there: SyncMarker,
  next: Record<string, unknown> | undefined,
  data: Data,
): Promise<{ withheld: boolean; paused?: true } | { through: string } | undefined> {
  const marker = next?.sync;
  if (marker !== null && typeof marker === "object" && !(marker instanceof FieldValue)) {
    // A `via` it keeps or gains is the listing it syncs through; none, or one being deleted, means its home.
    const via = (marker as Record<string, unknown>).via;
    const through = typeof via === "string" ? via : typeof data.folderId === "string" ? data.folderId : null;
    if (through !== null && through !== folderId && (await syncingConnection(ctx, markerOf({ sync: marker })))) return { through };
  }
  const found = await syncingConnection(ctx, there);
  return found && sendWouldHold(ctx.db, found, data);
}

/**
 * What moving a document's home into a synced folder would do on GitHub: it
 * goes there with the folder. Never `through`, since a home in a synced tree
 * is the sync home whatever lists the document (ruling R45, `syncHome`), and
 * never `withheld`, since the send holds back from a public repository only a
 * document somebody filed (`d.placed`, `lib/github/send.ts`): one at home
 * goes with its folder, which pauses whole when it may not be there. Within
 * one tree the file moves; it still goes. Two reads, the connection and the
 * mapping, so nothing is said where nothing goes any more
 * (`syncingConnection`); `paused` while the flag is off, as for a filing.
 */
async function homeThere(ctx: ManagementContext, there: SyncMarker): Promise<{ withheld: false; paused?: true } | undefined> {
  if (!(await syncingConnection(ctx, there))) return undefined;
  return githubSync() === "off" ? { withheld: false, paused: true } : { withheld: false };
}

/**
 * The connection a marker names while its mapping still syncs, paused or not,
 * since a paused one sends once it is resumed; or undefined, for a connection
 * or a mapping that is gone, and for a mapping being removed, whose tree
 * keeps its markers until a pass has walked it and sends nothing meanwhile.
 */
async function syncingConnection(ctx: ManagementContext, marker: SyncMarker | null): Promise<Data | undefined> {
  if (!marker || !safeSegment(marker.conn) || !safeSegment(marker.root)) return undefined;
  const ref = ctx.db.collection("githubConnections").doc(marker.conn);
  const [connection, mapping] = await ctx.db.getAll(ref, ref.collection("mappings").doc(marker.root));
  return mapping.exists && mapping.data()?.state !== "removing" ? connection.data() : undefined;
}

/**
 * Whether a connection's repository would withhold a document, by the rule
 * the send holds it by (`repoMayHold`, rulings R47, R55), reading its home
 * folder only when that decides; and `paused` while the flag is off, since
 * turning it off pauses and deletes nothing and the tree waits. The filing
 * dry run's answer, and an agent's `access.github` after a write
 * (`lib/github/agents.ts`), so the two can't disagree.
 */
export async function sendWouldHold(db: admin.firestore.Firestore, connection: Data, data: Data): Promise<{ withheld: boolean; paused?: true }> {
  const home = async (folderId: string) => (await db.collection("folders").doc(folderId).get()).data();
  const withheld = !(await repoMayHold(connection.visibility, data, home, Date.now()));
  return githubSync() === "off" ? { withheld, paused: true } : { withheld };
}

/** Take a listing out of one folder: its filer, or anybody it is shared with who can edit that folder. */
async function unplace(ctx: ManagementContext, found: { id: string; ref: DocRef; data: Data }, raw: unknown, dryRun: boolean): Promise<FileOutcome> {
  const folderId = typeof raw === "string" ? raw.trim() : "";
  if (!folderId) throw new ManagementError(400, "`removeFrom` names the folder to take it out of", {}, true);
  const { uid, emailLower } = ctx.caller;
  const folderSnap = await ctx.db.collection("folders").doc(folderId).get();
  const folder = folderSnap.exists ? (folderSnap.data() as FolderAclData) : null;
  const change: Change = async (current) => {
    const placements = storedPlacements(current);
    const there = placements.find((p) => p.folderId === folderId);
    if (!there) throw new ManagementError(409, "it is not listed in that folder", {}, true);
    if (there.byUid !== uid && !canEditFolder(folder, uid, emailLower)) {
      throw said("only whoever added it there, and whoever can edit that folder, can take it out");
    }
    return { ...placementFields(placements.filter((p) => p !== there)), ...withoutPrincipal(grantsOf(current), folderRef(folderId)) };
  };
  const shifts = await apply(
    ctx,
    found.ref,
    change,
    () => [{ type: "doc.placed", audience: "editors", actor: eventActor(ctx.actor), data: { from: folderId, to: null, role: null } }],
    dryRun,
  );
  return { kind: "unplaced", folder: null, role: null, ...shifts, dryRun };
}

/**
 * A folder deleted forever lists nothing and gives nothing: take it out of
 * every document's listings and grants (SPEC §4). Nobody is told, as nobody
 * is told what a folder's Trash took with it; a document already gone is
 * passed over.
 */
export async function forgetFolder(db: admin.firestore.Firestore, folderId: string): Promise<number> {
  const [listing, granting] = await Promise.all([
    db.collection("docs").where("placedIn", "array-contains", folderId).get(),
    findGrantsForFolder(db, folderId),
  ]);
  const ids = [...new Set([...listing.docs.map((d) => d.id), ...granting])];
  let pruned = 0;
  // A listing that was a document's sync home goes with the folder: each connection a copy left or went to is kicked as it
  // joins and once more at the end (rulings R58, R62).
  const moved = new Moved(db, folderId);
  for (const id of ids) {
    const ref = docRefOf(db, asDocId(id));
    const snap = await ref.get();
    if (!snap.exists || isPurged(snap.data())) continue;
    await persistDocMembership(db, ref, (current) => ({
      ...placementFields(storedPlacements(current).filter((p) => p.folderId !== folderId)),
      ...withoutPrincipal(grantsOf(current), folderRef(folderId)),
    }), undefined, { moved });
    pruned += 1;
  }
  await moved.finish();
  return pruned;
}
