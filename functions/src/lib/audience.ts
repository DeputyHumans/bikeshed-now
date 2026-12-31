// SPDX-License-Identifier: Apache-2.0
// Where a document is filed and who can read it there, for an agent and the share panel (SPEC §13, §19).

import type * as admin from "firebase-admin";
import type { Principal } from "./auth";
import { canEditFolder, canReadFolder, isTrashed, reachOf, visibilityOf, type DocAclData, type FolderAclData, type ReachEntry } from "./acl";
import { GRANT_LIST, ROLES, folderRef, grantLists, grantedRole, grantsOf, normalizeEmail, type Role } from "./access";
import { referencedTeamIds } from "./teams";

type Db = admin.firestore.Firestore;
type Snap = admin.firestore.DocumentSnapshot;

/**
 * Why this exists
 * ---------------
 * Filing a document into a folder shares it with everyone the folder is shared
 * with, and nobody is emailed: invitations go out only when sharing changes. So
 * the agent that filed it is the only party that can tell the person who just
 * gained access, and until this it could not see who that was.
 *
 * Nothing here discloses what the caller's browser could not already read. The
 * rules let a folder's members read its whole record, `members` included, and a
 * document's members read its own; a team's name is shown only to the team's
 * members, exactly as the share panel shows it.
 */

/** How many people are named before the rest are only counted. */
export const PEOPLE_SHOWN = 25;

/** What a hidden team is called: the share panel's words, never its size. */
export const UNNAMED_TEAM = "a team you are not in";

export interface FiledIn {
  id: string;
  path: string;
}

export interface Audience {
  /** Everyone in the effective read set, the owner included. */
  readers: number;
  /** The first PEOPLE_SHOWN of them, sorted. */
  people: string[];
  morePeople: number;
  /** Teams granted on the record or a folder above it, named only for their members. */
  teams: string[];
  /**
   * Set when a count would understate the audience: a public document is open to
   * anyone signed in, and an unlisted one to anyone holding its link. Through a
   * folder's public level it is anyone at all, signed in or not, to read only.
   */
  alsoReadableBy?: "anyone signed in" | "anyone with the link" | "anyone";
  /**
   * The folders whose link or public level opens this to people who are not
   * its members, nearest first, and when each ends (SPEC §17 "A folder's
   * reach"). For a folder, itself included. Absent when there are none.
   */
  throughFolders?: { folderId: string; path: string; visibility: "unlisted" | "public"; expiresAt: number | null }[];
}

/** The folders opening what is filed in this one that have not passed their date, outermost first. */
export function liveReach(folder: FolderAclData | null | undefined, nowMs: number): ReachEntry[] {
  return reachOf(folder).filter((e) => e.expiresAt === null || e.expiresAt > nowMs);
}

/** What the folders above a record let in beyond its members, from its folder's stored reach. */
async function reachAudience(
  db: Db,
  caller: Principal,
  folder: FolderAclData | undefined,
): Promise<Pick<Audience, "throughFolders">> {
  const live = liveReach(folder, Date.now());
  if (live.length === 0) return {};
  const paths = await filedIn(db, caller, live.map((e) => e.folderId));
  return {
    throughFolders: live.reverse().map((e) => ({
      folderId: e.folderId,
      path: paths.get(e.folderId)?.path ?? "…",
      visibility: e.visibility,
      expiresAt: e.expiresAt,
    })),
  };
}

/** The widest audience a record's own level and its folders' reach let in. */
export function widest(
  own: "private" | "unlisted" | "public",
  reach: { throughFolders?: readonly { visibility: "unlisted" | "public" }[] },
): Pick<Audience, "alsoReadableBy"> {
  if (own === "public") return { alsoReadableBy: "anyone signed in" };
  if (reach.throughFolders?.some((r) => r.visibility === "public")) return { alsoReadableBy: "anyone" };
  if (own === "unlisted" || reach.throughFolders?.length) return { alsoReadableBy: "anyone with the link" };
  return {};
}

function strings(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

/** A folder and every folder above it that still exists, nearest first. */
async function folderChain(db: Db, folderId: string): Promise<Snap[]> {
  const folders = db.collection("folders");
  const [own] = await db.getAll(folders.doc(folderId));
  if (!own.exists) return [];
  const ancestors = strings(own.data()?.ancestors);
  const above = ancestors.length ? await db.getAll(...ancestors.map((id) => folders.doc(id))) : [];
  // Stored ancestors are root first; inheritance is shown nearest first.
  return [own, ...above.filter((s) => s.exists).reverse()];
}

/**
 * The path of each folder, naming only the levels the caller may read.
 *
 * A level the caller cannot read is `…`, as in `list_folders`: membership flows
 * downward, so a document can be readable while the folder holding it is not,
 * and its name is then not the caller's to know.
 */
export async function filedIn(
  db: Db,
  caller: Principal,
  folderIds: ReadonlyArray<string | null | undefined>,
): Promise<Map<string, FiledIn>> {
  const ids = [...new Set(folderIds.filter((id): id is string => typeof id === "string" && id !== ""))];
  const out = new Map<string, FiledIn>();
  if (ids.length === 0) return out;
  const folders = db.collection("folders");
  const own = await db.getAll(...ids.map((id) => folders.doc(id)));
  const aboveIds = [...new Set(own.flatMap((s) => (s.exists ? strings(s.data()?.ancestors) : [])))];
  const above = aboveIds.length ? await db.getAll(...aboveIds.map((id) => folders.doc(id))) : [];
  const nameOf = new Map<string, string>();
  for (const s of [...own, ...above]) {
    if (s.exists && canReadFolder(s.data() as FolderAclData, caller.uid, caller.emailLower)) {
      nameOf.set(s.id, String(s.data()?.name ?? s.id));
    }
  }
  for (const s of own) {
    if (!s.exists) continue;
    const ancestors = strings(s.data()?.ancestors);
    const path = [...ancestors, s.id].map((id) => nameOf.get(id) ?? "…").join("/");
    out.set(s.id, { id: s.id, path });
  }
  return out;
}

/**
 * The folders among these that the caller can open, with their paths: where a
 * document is listed by people other than its owner, said only where the
 * caller could find it (`alsoIn`, SPEC §13, §19). A folder they cannot open
 * is left out, not masked: nothing there is theirs to go to.
 */
export async function listedIn(
  db: Db,
  caller: Principal,
  folderIds: ReadonlyArray<unknown>,
): Promise<FiledIn[]> {
  const ids = [...new Set(folderIds.filter((id): id is string => typeof id === "string" && id !== ""))];
  if (ids.length === 0) return [];
  const snaps = await db.getAll(...ids.map((id) => db.collection("folders").doc(id)));
  const open = snaps.filter((s) => s.exists && !isTrashed(s.data()) && canReadFolder(s.data() as FolderAclData, caller.uid, caller.emailLower)).map((s) => s.id);
  const paths = await filedIn(db, caller, open);
  return open.map((id) => paths.get(id)).filter((f): f is FiledIn => Boolean(f));
}

/** The teams these grant lists name, as the caller may see them. */
async function teamsNamed(db: Db, caller: Principal, lists: string[][]): Promise<string[]> {
  const ids = referencedTeamIds(...lists);
  if (ids.length === 0) return [];
  const snaps = await db.getAll(...ids.map((id) => db.collection("teams").doc(id)));
  const named: string[] = [];
  let hidden = 0;
  for (const s of snaps) {
    if (!s.exists) continue; // a deleted team grants nothing
    const v = s.data() ?? {};
    const isMember =
      normalizeEmail(String(v.ownerEmail ?? "")) === caller.emailLower ||
      strings(v.members).map(normalizeEmail).includes(caller.emailLower);
    if (isMember) named.push(String(v.name ?? s.id));
    else hidden++;
  }
  return [...named.sort(), ...Array<string>(hidden).fill(UNNAMED_TEAM)];
}

function people(members: string[]): Pick<Audience, "readers" | "people" | "morePeople"> {
  const sorted = [...new Set(members)].sort();
  return {
    readers: sorted.length,
    people: sorted.slice(0, PEOPLE_SHOWN),
    morePeople: Math.max(0, sorted.length - PEOPLE_SHOWN),
  };
}

/** Who can read a document, read from the record as it stands after a write. */
export async function documentAudience(
  db: Db,
  caller: Principal,
  data: DocAclData & Record<string, unknown>,
): Promise<Audience> {
  const folderId = typeof data.folderId === "string" ? data.folderId : null;
  const chain = folderId ? await folderChain(db, folderId) : [];
  const teams = await teamsNamed(db, caller, [
    ...grantLists(grantsOf(data)),
    ...chain.flatMap((s) => grantLists(grantsOf(s.data()))),
  ]);
  const reach = await reachAudience(db, caller, chain[0]?.data() as FolderAclData | undefined);
  return {
    ...people(strings(data.members)),
    teams,
    ...widest(visibilityOf(data), reach),
    ...reach,
  };
}

/**
 * Who can read a folder, the same way, for `get_folder`, and the records of
 * the folders above it that it read for that, so nothing reads them twice.
 */
export async function folderAudience(db: Db, caller: Principal, folder: Snap): Promise<{ audience: Audience; above: Snap[] }> {
  const ancestors = strings(folder.data()?.ancestors);
  const above = ancestors.length
    ? (await db.getAll(...ancestors.map((id) => db.collection("folders").doc(id)))).filter((s) => s.exists)
    : [];
  const teams = await teamsNamed(
    db,
    caller,
    [folder, ...above].flatMap((s) => grantLists(grantsOf(s.data()))),
  );
  // A folder's own level is in its reach, so a folder never adds itself twice.
  const reach = await reachAudience(db, caller, folder.data() as FolderAclData | undefined);
  return { audience: { ...people(strings(folder.data()?.members)), teams, ...widest("private", reach), ...reach }, above };
}

/** Every team a document is shared with, by its own grants or on a folder above it. */
export async function teamsSharedWith(db: Db, data: DocAclData & Record<string, unknown>): Promise<string[]> {
  const chain = typeof data.folderId === "string" ? await folderChain(db, data.folderId) : [];
  return referencedTeamIds(...grantLists(grantsOf(data)), ...chain.flatMap((s) => grantLists(grantsOf(s.data()))));
}

/** One grant a record inherits, and the folder it is made on. */
export interface InheritedGrant {
  folderId: string;
  /** That folder's path, `…` for each level the caller may not read. */
  path: string;
  /** An email, or a `team:{id}` the share panel names by its own rule. */
  principal: string;
  role: Role;
}

/**
 * The grants a record inherits from `folderId` and every folder above it,
 * nearest folder first and highest role first within each: what the share
 * panel lists under the record's own grants.
 *
 * Everyone named here is already in the record's effective sets, which the
 * owner asking can read; what this adds is which folder each grant is on, and
 * a folder the caller may not read is not named.
 */
export async function inheritedGrants(
  db: Db,
  caller: Principal,
  folderId: string | null,
): Promise<InheritedGrant[]> {
  if (!folderId) return [];
  const chain = await folderChain(db, folderId);
  if (chain.length === 0) return [];
  const paths = await filedIn(db, caller, chain.map((s) => s.id));
  return chain.flatMap((s) => {
    const grants = grantsOf(s.data());
    const path = paths.get(s.id)?.path ?? "…";
    return [...ROLES]
      .reverse()
      .flatMap((role) =>
        grants[GRANT_LIST[role]].map((principal) => ({ folderId: s.id, path, principal, role })),
      );
  });
}

/** One folder whose link or public level reaches a record beneath it. */
export interface InheritedReach {
  folderId: string;
  /** That folder's path, `…` for each level the caller may not read. */
  path: string;
  visibility: "unlisted" | "public";
  /** When that folder's reach ends; null when it does not. Past dates are kept, so a panel can say it ended. */
  expiresAt: number | null;
}

/**
 * The folders whose link or public level opens a record filed in `folderId`
 * to people who are not its members, nearest first (SPEC §13, §17). Read off
 * the folder's stored `reach`, which already folds in every ancestor; never
 * the key, which only the folder's own record carries.
 */
export async function inheritedReach(
  db: Db,
  caller: Principal,
  folderId: string | null,
): Promise<InheritedReach[]> {
  if (!folderId) return [];
  const snap = await db.collection("folders").doc(folderId).get();
  if (!snap.exists) return [];
  const entries = reachOf(snap.data() as FolderAclData);
  if (entries.length === 0) return [];
  const paths = await filedIn(db, caller, entries.map((e) => e.folderId));
  return entries.reverse().map((e) => ({
    folderId: e.folderId,
    path: paths.get(e.folderId)?.path ?? "…",
    visibility: e.visibility,
    expiresAt: e.expiresAt,
  }));
}

/** The first PEOPLE_SHOWN of a list, and how many more there are. */
export function firstPeople(list: unknown): { people: string[]; more: number } {
  const sorted = [...new Set(strings(list))].sort();
  return { people: sorted.slice(0, PEOPLE_SHOWN), more: Math.max(0, sorted.length - PEOPLE_SHOWN) };
}

/** One folder somebody other than its owner filed a document in (SPEC §13, ADR 0055). */
export interface PlacementInfo {
  folderId: string;
  /** That folder's path, `…` for each level the caller may not read. */
  path: string;
  /** Who filed it: their account, and their address now. */
  byUid: string;
  by: string | null;
  /** When, in epoch milliseconds. */
  at: number | null;
  /** What its people get there, or null when it is only listed there. */
  role: Role | null;
  /**
   * The people it reaches there: the folder's people who can read the
   * document, nobody else, so a listing that grants nothing names nobody new.
   * Empty while the folder is in the Trash.
   */
  people: string[];
  /** Filed by the caller. */
  mine: boolean;
  /** The caller may take it out of that folder: its filer, or someone who can edit the folder. */
  canRemove: boolean;
}

/** The placements stored on a document record, as written by `lib/placements.ts`. */
export interface StoredPlacement {
  folderId: string;
  byUid: string;
  at?: { toMillis?: () => number } | null;
}

export function storedPlacements(data: object | null | undefined): StoredPlacement[] {
  const raw = (data as { placements?: unknown } | null | undefined)?.placements;
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (p): p is StoredPlacement =>
      p != null && typeof p === "object" && typeof (p as StoredPlacement).folderId === "string" && typeof (p as StoredPlacement).byUid === "string",
  );
}

/** The fields a document's placements are stored in: the list, and its folder ids for the `placedIn` query. */
export function placementFields(placements: StoredPlacement[]): { placements: StoredPlacement[]; placedIn: string[] } {
  return { placements, placedIn: placements.map((p) => p.folderId) };
}

/**
 * Every folder a document is filed in by somebody other than its owner, for
 * its share panel (SPEC §13). Read by its members; names nothing they could
 * not already read: a folder they cannot open is `…`, and its people are only
 * those already among the document's own.
 */
export async function placementsOf(
  db: Db,
  caller: Principal,
  data: DocAclData & Record<string, unknown>,
): Promise<PlacementInfo[]> {
  const placed = storedPlacements(data);
  if (placed.length === 0) return [];
  const folders = db.collection("folders");
  const snaps = await db.getAll(...placed.map((p) => folders.doc(p.folderId)));
  const paths = await filedIn(db, caller, placed.map((p) => p.folderId));
  const uids = [...new Set(placed.map((p) => p.byUid))];
  const accounts = await db.getAll(...uids.map((uid) => db.collection("users").doc(uid)));
  const addressOf = new Map(accounts.map((a) => [a.id, typeof a.data()?.email === "string" ? String(a.data()?.email) : null]));
  const readers = new Set(strings(data.members));
  const grants = grantsOf(data);
  return placed.map((p, i) => {
    const folder = snaps[i].exists ? (snaps[i].data() as FolderAclData & Record<string, unknown>) : null;
    const role = grantedRole(grants, folderRef(p.folderId));
    const people = folder && !isTrashed(folder) && role !== null ? strings(folder.members).filter((e) => readers.has(e)).sort() : [];
    const at = p.at && typeof p.at.toMillis === "function" ? p.at.toMillis() : null;
    return {
      folderId: p.folderId,
      path: paths.get(p.folderId)?.path ?? "…",
      byUid: p.byUid,
      by: addressOf.get(p.byUid) ?? null,
      at,
      role,
      people,
      mine: p.byUid === caller.uid,
      canRemove: p.byUid === caller.uid || (folder !== null && canEditFolder(folder, caller.uid, caller.emailLower)),
    };
  });
}
