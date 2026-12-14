// SPDX-License-Identifier: Apache-2.0
// Client for the folder and organize endpoints (SPEC §2, §13).

import { get, post } from "./api";
import type { AccessChange, AccessState, Inheritance } from "./access";
import type { InheritedGrant, InheritedReach, Role } from "./types";
import type { Space } from "./workspace/spaces";

/**
 * folders/* is server-side only, so the workspace calls these endpoints rather
 * than the Firestore SDK. Sharing a folder cascades to its whole subtree
 * server-side, which is what keeps the doc-list query a single array-contains.
 */

/**
 * A folder made at a space's root names the space; one made inside another
 * takes its parent's, and says nothing (SPEC §26 "Three spaces").
 */
export function createFolder(
  name: string,
  parentId?: string | null,
  space?: Space["param"],
): Promise<{ folderId: string; name: string }> {
  return post("/folder", { name, parentId: parentId ?? null, ...(!parentId && space ? { space } : {}) });
}

export function setFolderAccess(
  folderId: string,
  change: AccessChange,
): Promise<Omit<AccessState, "members">> {
  return post(
    "/folder-access",
    { folderId, ...change },
    { forbidden: "Only the folder owner can change sharing." },
  );
}

/** What the folder inherits from the folders above it, for its owner's share panel. */
export async function inheritedFolderAccess(folderId: string): Promise<Inheritance> {
  const { inherited, inheritedReach } = await get<{ inherited: InheritedGrant[]; inheritedReach?: InheritedReach[] }>("/folder-access", { folderId });
  return { grants: inherited, reach: inheritedReach ?? [] };
}

export type OrganizeKind = "doc" | "folder";

function organize(payload: {
  kind: OrganizeKind;
  id: string;
  op: "move" | "rename" | "trash" | "restore";
  targetFolderId?: string | null;
  name?: string;
}): Promise<{ ok: true }> {
  return post("/organize", payload);
}

/** Move an item into `targetFolderId`, or to the root when null. */
export function moveItem(
  kind: OrganizeKind,
  id: string,
  targetFolderId: string | null,
): Promise<{ ok: true }> {
  return organize({ kind, id, op: "move", targetFolderId });
}

/** Somebody whose access a filing changes: what they had and what they get. */
export interface AccessShift {
  email: string;
  from: Role | null;
  to: Role | null;
}

/** What filing a document did, or would do with `dryRun` (ADR 0055). */
export interface FilingOutcome {
  /** Its home moved, the caller's listing came, moved or went, or a listing was taken out. */
  kind: "home" | "placed" | "unplaced";
  /** Where it is now for the caller: its home for its owner, their listing otherwise. */
  folder: string | null;
  /** What that folder's people get through a listing; null for a home, and for one that gives nothing. */
  role: Role | null;
  gains: AccessShift[];
  loses: AccessShift[];
  dryRun: boolean;
  /**
   * A dry run into a synced folder. Filing somebody else's document there,
   * giving its people access: `through`, the folder it would sync through
   * instead, its home or an older listing; or else whether that folder's
   * repository would withhold it, by the send's own rule. Moving one's own
   * there: `withheld: false`, since it goes with its folder; Move's own words
   * (`moveWords`) say that already, so it shows nothing of this answer.
   * `paused` while GitHub sync is turned off (SPEC §27).
   */
  github?: { withheld: boolean; paused?: true } | { through: string };
}

/**
 * Move a document: its owner moves its home, anyone else it is shared with
 * files it in a folder of theirs (`role`, up to their own; "none" lists it
 * only), and `removeFrom` takes it out of a folder they can edit. With
 * `dryRun`, nothing changes and the answer says who would gain and lose access.
 */
export function fileDocument(
  id: string,
  request: { targetFolderId?: string | null; role?: Role | "none"; removeFrom?: string; dryRun?: boolean },
): Promise<FilingOutcome> {
  return post(
    "/organize",
    { kind: "doc", id, op: "move", ...request },
    { forbidden: "You can't file that document there.", speaks: true },
  );
}

export function renameItem(
  kind: OrganizeKind,
  id: string,
  name: string,
): Promise<{ ok: true }> {
  return organize({ kind, id, op: "rename", name });
}

/**
 * Rename a synced document's file, its name in its folder here and on GitHub
 * (SPEC §27): the server judges the name and refuses one in its own words,
 * which the Rename dialog shows as they come; a 403 among them, which says
 * that only its editors may.
 */
export function renameFileOf(docId: string, name: string): Promise<{ fileName: string }> {
  return post("/organize", { kind: "doc", id: docId, op: "fileName", name }, { speaks: true });
}

/**
 * Move a document or a folder you own to the Trash (SPEC §4): a folder goes
 * with everything in it. Nothing is deleted yet: `restoreItem` brings it
 * back, and what is not brought back is deleted forever 30 days later.
 */
export function trashItem(kind: OrganizeKind, id: string): Promise<{ ok: true }> {
  return organize({ kind, id, op: "trash" });
}

/** Bring it back from the Trash, with every grant, where it was (SPEC §4). */
export function restoreItem(kind: OrganizeKind, id: string): Promise<{ ok: true }> {
  return organize({ kind, id, op: "restore" });
}

/** One line of a Trash as the server lists it (`list_trash`, functions/src/lib/trash.ts TrashedItem). */
export interface TrashedLine {
  kind: "document" | "folder";
  /** The space's name: Documents, Templates or Design systems. */
  space: string;
  id: string;
  title: string;
  trashedAt: number | null;
  deletesAt: number | null;
  batch: string | null;
  with: { folderId: string; name: string } | null;
  was: string | null;
  /** Filed in a platform tree, or a folder of one (SPEC §26). */
  builtIn: boolean;
}

/**
 * GET /organize: the caller's Trash as the server lists it, which says what
 * is built in and, for a superadmin, holds the built-ins that no rule lets
 * the page read itself (SPEC §4, §26).
 */
export function listTrash(): Promise<{ documents: TrashedLine[]; folders: TrashedLine[] }> {
  return get("/organize", {});
}
