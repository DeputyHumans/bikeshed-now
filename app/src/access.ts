// SPDX-License-Identifier: Apache-2.0
// Client for the sharing endpoint: who has access, for every member; changes, for its owner and sharers (SPEC §2, §18).

import { get, post } from "./api";
import type { InheritedGrant, InheritedReach, Role } from "./types";
import type { RoleGrants } from "./roles";

/**
 * Writes to docs/* are server-side only — firestore.rules denies client writes —
 * so the share panel calls this endpoint rather than the Firestore SDK. The
 * `__session` cookie rides along automatically on the same-origin request.
 */

export interface AccessState {
  viewers: string[];
  editors: string[];
  /** Always sent by a current server; optional so an older one still reads. */
  suggesters?: string[];
  approvers?: string[];
  members: string[];
  /** A document's: whether its editors may share it, where people filed it, and what the caller may do now. */
  reshare?: boolean;
  placements?: Placement[];
  may?: SharePermissions;
}

/**
 * A folder somebody other than its owner filed the document in (ADR 0055):
 * listed there for its people, and, when `role` is set, readable by them up to
 * that role, each no more than their own in that folder.
 */
export interface Placement {
  folderId: string;
  /** Its path, `…` for each level the caller may not open. */
  path: string;
  byUid: string;
  /** The filer's address now, or null when their account is gone. */
  by: string | null;
  at: number | null;
  role: Role | null;
  /** The folder's people who can read the document through it. Empty while that folder is in the Trash. */
  people: string[];
  mine: boolean;
  /** The caller may take it out of that folder: its filer, or someone who can edit the folder. */
  canRemove: boolean;
}

/** What the caller may change about who has access, as the server decides it. */
export interface SharePermissions {
  role: "owner" | Role | null;
  /** May add, change and remove grants, up to `upTo`. */
  share: boolean;
  upTo: Role | null;
  /** Its level, link, expiry, open editing, and whether editors share it: the owner's. */
  general: boolean;
}

/** Everything the share dialog shows about a document, read by any member. */
export interface DocAccess extends Inheritance {
  owner: string;
  direct: RoleGrants;
  placements: Placement[];
  /** Absent from an older server, which the dialog then reads off the record. */
  reshare?: boolean;
  may?: SharePermissions;
}

export interface AccessChange {
  /** A principal is a lowercased email or a `team:{teamId}` reference. */
  add?: { principal: string; role: Role }[];
  remove?: string[];
}

export function setAccess(docId: string, change: AccessChange): Promise<AccessState> {
  return post<AccessState>(
    "/access",
    { docId, ...change },
    { forbidden: "Only its owner, editors and approvers can change who has access.", speaks: true },
  );
}

/** Its owner's switch: whether its editors and approvers may share it. */
export function setReshare(docId: string, reshare: boolean): Promise<AccessState> {
  return post<AccessState>("/access", { docId, reshare }, { forbidden: "Only its owner decides who can share it.", speaks: true });
}

/** What a record inherits from the folders above it: their grants, and their reach (SPEC §2). */
export interface Inheritance {
  grants: InheritedGrant[];
  reach: InheritedReach[];
}

/**
 * Who has access to a document and how, for anyone it is shared with: what it
 * inherits from its folders, where other people filed it, and what the caller
 * may change (SPEC §2).
 */
export async function readAccess(docId: string): Promise<DocAccess> {
  const answer = await get<{
    owner: string;
    direct: RoleGrants;
    inherited: InheritedGrant[];
    inheritedReach?: InheritedReach[];
    reshare?: boolean;
    placements?: Placement[];
    may?: SharePermissions;
  }>("/access", { docId }, { forbidden: "Only its owner and the people it is shared with can see who has access.", speaks: true });
  return {
    owner: answer.owner,
    direct: answer.direct,
    grants: answer.inherited,
    reach: answer.inheritedReach ?? [],
    placements: answer.placements ?? [],
    reshare: answer.reshare,
    may: answer.may,
  };
}
