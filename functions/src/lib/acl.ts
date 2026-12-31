// SPDX-License-Identifier: Apache-2.0
// Access decisions for documents and folders (SPEC §2, §8, §17).

import { createHash, timingSafeEqual } from "crypto";

/**
 * These functions MUST mirror firestore.rules. The rules are the real boundary
 * for anything a client reads directly; these are the boundary for everything
 * the endpoints do with the Admin SDK, which bypasses rules entirely. If the two
 * disagree, one of them is wrong, and which one is wrong is not obvious from
 * either side. `functions/test/access.test.js` and `rules-tests/` assert the
 * same decision table against both.
 */

export type Visibility = "private" | "unlisted" | "public";

/** The subset of a stored document these decisions actually read. */
export interface DocAclData {
  ownerUid?: string | null;
  ownerEmail?: string | null;
  members?: unknown;
  suggesters?: unknown;
  suggesterMembers?: unknown;
  editors?: unknown;
  editorMembers?: unknown;
  approvers?: unknown;
  approverMembers?: unknown;
  visibility?: unknown;
  publicEdit?: unknown;
  expiresAt?: unknown;
  linkToken?: unknown;
  /** The folder it is filed in, whose reach may open it to a stranger (SPEC §13). */
  folderId?: unknown;
  /** Set while it is in the Trash (SPEC §4): `{ at, by, batch, with? }`. */
  trashed?: unknown;
  /** `false` when its owner keeps sharing to themselves; absent means its editors and approvers may share it (SPEC §2). */
  reshare?: unknown;
}

function includesEmail(list: unknown, emailLower: string): boolean {
  return Array.isArray(list) && list.includes(emailLower);
}

/**
 * Expiry, in epoch milliseconds, or null when the document does not expire.
 *
 * Accepts both shapes deliberately. Firestore hands back a `Timestamp`; an
 * endpoint receives a number over JSON; and a document written before this
 * field existed has neither. Normalising in one place is what stops each caller
 * inventing its own idea of what an absent or malformed value means — and the
 * answer that matters is that anything it cannot read is NOT an expiry, so a
 * corrupt field can never lock a document away.
 */
export function expiryMs(doc: DocAclData | null | undefined): number | null {
  const v = doc?.expiresAt;
  if (v == null) return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const toMillis = (v as { toMillis?: () => number }).toMillis;
  if (typeof toMillis === "function") {
    const ms = toMillis.call(v);
    return Number.isFinite(ms) ? ms : null;
  }
  return null;
}

/**
 * Has the owner's expiry passed?
 *
 * Expiry is NOT part of the ACL, and keeping it out of `canRead` is deliberate.
 * `canRead` mirrors `firestore.rules canRead`, and the rules cannot carry this
 * one: the workspace list rule has to be statically provable from the query's
 * constraints (SPEC §5), and a query cannot filter on a field most documents do
 * not have without dropping every document that does not have it.
 *
 * So the record stays readable and the CONTENT stops being served by the
 * functions. RTDB separately enforces the mirrored expiry on shared draft
 * bytes with its own server clock (SPEC §16, §17).
 */
export function isExpired(
  doc: DocAclData | null | undefined,
  nowMs: number,
): boolean {
  const at = expiryMs(doc);
  return at !== null && at <= nowMs;
}

/**
 * Is it in the Trash? (SPEC §4)
 *
 * Unlike expiry, the Trash IS in the membership: a trashed document's members
 * are its owner alone (`computeMembership`), so the rules refuse everyone else
 * the record itself. This predicate is for every way in that is not a
 * membership: a link, a link grant, a folder's reach, open editing, the public
 * mirror and the Admin SDK's own reads.
 */
export function isTrashed(doc: { trashed?: unknown } | null | undefined): boolean {
  // A map and nothing else, as the rules test it (`is map`): Restore writes
  // null, and the server never writes anything but those two.
  const t = doc?.trashed;
  return t != null && typeof t === "object" && !Array.isArray(t);
}

/**
 * Why an update or a restyle of a template's copy not published yet is
 * refused (§26): its first version is made by its owner's first publish, from
 * what they filled in, and anything else would make version 1 of the
 * template's example content and leave the copy half published.
 */
export const UNPUBLISHED_WRITE =
  "this copy of a template is not published yet: its owner publishes it first, in the browser or with commit_draft. To make a document from the template with your own content, use publish_document with template";

/**
 * A copy of a template not published yet (§26): its owner's alone until its
 * first publish, which writes null, as Restore does for `trashed`.
 */
export function isUnpublished(doc: object | null | undefined): boolean {
  const u = (doc as { unpublished?: unknown } | null | undefined)?.unpublished;
  return u != null && typeof u === "object" && !Array.isArray(u);
}

/**
 * Whether a record's derived sets hold its owner alone: in the Trash, or not
 * published yet. Every membership computation asks this, never `isTrashed`
 * alone. Must agree with ownerAlone in scripts/lib/membership.mjs.
 */
export function ownerAlone(doc: object | null | undefined): boolean {
  return isTrashed(doc as { trashed?: unknown } | null | undefined) || isUnpublished(doc);
}

/** The batch a trashed item shares with what went to the Trash with it, or null (SPEC §4). */
export function batchOf(doc: { trashed?: unknown } | null | undefined): string | null {
  const t = doc?.trashed as { batch?: unknown } | null | undefined;
  return t && typeof t.batch === "string" ? t.batch : null;
}

/** When a trashed item went to the Trash, epoch ms, or null. */
export function trashedAtMs(doc: { trashed?: unknown } | null | undefined): number | null {
  const at = (doc?.trashed as { at?: { toMillis?: () => number } } | null | undefined)?.at;
  return typeof at?.toMillis === "function" ? at.toMillis() : null;
}

/**
 * Deleted forever: the record is a tombstone, `{ purgedAt }` and nothing else
 * (lib/purge.ts, ADR 0025). It names no owner and no member, so every gate
 * refuses it as it refuses a document nobody may read, and it stays so its id
 * is never given to another document. Ask this where a path would otherwise
 * write to a record merely because it exists.
 */
export function isPurged(doc: { purgedAt?: unknown } | null | undefined): boolean {
  return doc?.purgedAt != null;
}

/**
 * Expired or in the Trash: FROZEN, read-only and visible only to its owner.
 *
 * One sentence, enforced at every read and write path (SPEC §4 "Trash", §17
 * "Expiry"), because expiry is not in the rules at all (see `isExpired`), and
 * the Trash is in them only through membership, which a link, a link grant
 * and a folder's reach all bypass (see `isTrashed`).
 * The owner keeps reading it because they are the one who froze it and the
 * one who can thaw it; locking them out of their own document would make it
 * unrecoverable rather than reversible. Everybody else gets the same 404 a
 * document they may not read gives them, so neither state becomes a way to
 * confirm that a slug exists.
 *
 * Writing is refused for EVERYONE, the owner included. Thawing is one action
 * rather than a special case in every write path: lifting the date for an
 * expiry, Restore for the Trash. The single exception asks `frozenForReader`
 * instead of `isFrozen`: `saveThumbs`, because a stored cover is not the
 * document, and the owner is the one reader it has left (SPEC §17).
 */
export function isFrozen(doc: DocAclData | null | undefined, nowMs: number): boolean {
  return isTrashed(doc) || isExpired(doc, nowMs);
}

/** Frozen (`isFrozen`), and the caller is not the owner who may still read it. */
export function frozenForReader(
  doc: DocAclData,
  caller: { uid: string; emailLower: string } | null,
): boolean {
  if (!isFrozen(doc, Date.now())) return false;
  return !(caller && canManageSharing(doc, caller.emailLower));
}

/** What a write path says to a frozen document, which has to say how to undo it. */
export const EXPIRED_WRITE = "this document has expired — change or clear its expiry to edit it";
export const TRASHED_WRITE = "this document is in the Trash — restore it to edit it";

/**
 * The 409 body a write path answers a frozen document with, or null. The
 * Trash is named first: restoring an expired document leaves it expired, and
 * the message says the first thing to do.
 */
export function frozenWrite(
  doc: DocAclData | null | undefined,
  nowMs: number,
): { trashed: true; error: string } | { expired: true; error: string } | null {
  if (isTrashed(doc)) return { trashed: true, error: TRASHED_WRITE };
  if (isExpired(doc, nowMs)) return { expired: true, error: EXPIRED_WRITE };
  return null;
}

/** Absent `visibility` means private. That is what keeps the default unchanged. */
export function visibilityOf(doc: DocAclData | null | undefined): Visibility {
  const v = doc?.visibility;
  return v === "public" || v === "unlisted" ? v : "private";
}

export function isNonPrivate(doc: DocAclData | null | undefined): boolean {
  return visibilityOf(doc) !== "private";
}

/** Owner by uid, or an email present in the effective read set. */
export function isMember(
  doc: DocAclData | undefined | null,
  uid: string,
  emailLower: string,
): boolean {
  if (!doc) return false;
  if (doc.ownerUid != null && uid === doc.ownerUid) return true;
  return includesEmail(doc.members, emailLower);
}

/**
 * What a caller brings besides their identity to read an UNLISTED document:
 * the key from the link (`k`), and the token their account's link grant was
 * issued under (`docs/{id}/linkGrants/{uid}`, read by `lib/linkgrant.ts`).
 * Neither opens anything on a private or public document.
 */
export interface LinkProof {
  k?: string | null;
  grantToken?: string | null;
}

export const NO_PROOF: LinkProof = Object.freeze({});

/**
 * Constant-time comparison of a presented token against the stored one.
 *
 * Both must be non-empty strings: an absent stored token must never match an
 * absent or empty key. Byte lengths are compared first because timingSafeEqual
 * throws on unequal buffers, and a key of multi-byte characters can match the
 * token's length in characters while differing in bytes. The length itself is
 * not secret; every token is 22 characters.
 */
export function tokenMatches(stored: unknown, presented: unknown): boolean {
  if (typeof stored !== "string" || typeof presented !== "string") return false;
  if (stored.length === 0 || presented.length === 0) return false;
  const a = Buffer.from(stored, "utf8");
  const b = Buffer.from(presented, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * On what basis may this caller read the document's CONTENT? Null means not at
 * all, and every caller that gets null answers exactly as for an id that does
 * not exist (SPEC §1.4b, §17).
 *
 *   member  owner or effective member, at any visibility
 *   public  anyone, anonymous included
 *   link    unlisted, and the request carries the link's key
 *   grant   unlisted, and this account presented the key before, under the
 *           token the document holds NOW — rotating the link revokes it
 *
 * The distinction matters beyond yes/no: only `public` and `link` are decided
 * by the URL alone, so only they may be cached at a shared URL.
 *
 * A null caller is anonymous. Anonymous may read the bytes and nothing else —
 * no member list, no reviewer identity, no reading statistic. Those live behind
 * an account even on a public document, because publishing a document must not
 * publish the people who reviewed it.
 */
export type ReadBasis = "member" | "public" | "link" | "grant";

export function readBasis(
  doc: DocAclData | undefined | null,
  caller: { uid: string; emailLower: string } | null,
  proof: LinkProof = NO_PROOF,
): ReadBasis | null {
  if (!doc) return null;
  if (caller && isMember(doc, caller.uid, caller.emailLower)) return "member";
  // In the Trash, membership (its owner alone) is the only way in (SPEC §4).
  if (isTrashed(doc)) return null;
  const visibility = visibilityOf(doc);
  if (visibility === "public") return "public";
  if (visibility !== "unlisted") return null;
  if (tokenMatches(doc.linkToken, proof.k)) return "link";
  if (caller && tokenMatches(doc.linkToken, proof.grantToken)) return "grant";
  return null;
}

/**
 * May this caller read the document's CONTENT? Without a proof, an unlisted
 * document is unreadable to anyone but its members, so a call site that forgets
 * to pass one fails closed.
 */
export function canRead(
  doc: DocAclData | undefined | null,
  caller: { uid: string; emailLower: string } | null,
  proof: LinkProof = NO_PROOF,
): boolean {
  return readBasis(doc, caller, proof) !== null;
}

/**
 * May its editors and approvers share it (SPEC §2, ADR 0017)? Absent means
 * yes, so every document made before the setting existed is on, as its owner
 * chose (2026-12-03); only an explicit `false` keeps sharing to its owner.
 */
export function reshareOn(doc: DocAclData | null | undefined): boolean {
  return doc?.reshare !== false;
}

/**
 * The role this caller holds as a member, or null when they are not one.
 *
 * Membership only: never open editing, a link or a folder's reach, which let
 * somebody read or edit without being anybody the document was given to.
 */
export type MemberRole = "owner" | "approver" | "editor" | "suggester" | "viewer";

export function memberRole(
  doc: DocAclData | undefined | null,
  uid: string,
  emailLower: string,
): MemberRole | null {
  if (!doc) return null;
  if (canManageSharing(doc, emailLower) || (doc.ownerUid != null && uid === doc.ownerUid)) return "owner";
  if (isTrashed(doc)) return null;
  if (isDocApprover(doc, uid, emailLower)) return "approver";
  if (isDocEditor(doc, uid, emailLower)) return "editor";
  if (includesEmail(doc.suggesters, emailLower) || includesEmail(doc.suggesterMembers, emailLower)) return "suggester";
  return includesEmail(doc.members, emailLower) ? "viewer" : null;
}

/**
 * Who may change who has access, and up to which role (SPEC §2): the owner
 * every grant; an editor or approver, while the owner lets them, every grant
 * but the owner's up to their own role. Null for everyone else.
 */
export function shareCap(
  doc: DocAclData | undefined | null,
  uid: string,
  emailLower: string,
): "owner" | "editor" | "approver" | null {
  const role = memberRole(doc, uid, emailLower);
  if (role === "owner") return "owner";
  if ((role === "editor" || role === "approver") && reshareOn(doc)) return role;
  return null;
}

/** Owner-only: the gate for sharing, trust, visibility and marking changes. */
export function canManageSharing(
  doc: DocAclData | undefined | null,
  emailLower: string,
): boolean {
  if (!doc) return false;
  return (
    typeof doc.ownerEmail === "string" &&
    doc.ownerEmail.toLowerCase() === emailLower
  );
}

/**
 * The REAL editor set: owner, direct editors, or effective editors (folder and
 * team grants, expanded server-side).
 *
 * Kept separate from `canEdit` because open editing on a public document must
 * not hand a stranger the per-person reading history of everyone who opened it.
 * This — not canEdit — gates the stats subcollections and the activity feed.
 */
export function isDocEditor(
  doc: DocAclData | undefined | null,
  uid: string,
  emailLower: string,
): boolean {
  if (!doc) return false;
  if (doc.ownerUid != null && uid === doc.ownerUid) return true;
  if (
    typeof doc.ownerEmail === "string" &&
    doc.ownerEmail.toLowerCase() === emailLower
  ) {
    return true;
  }
  // The direct lists are kept on a trashed record for Restore, and count for
  // nothing until then; the derived sets already hold its owner alone.
  if (isTrashed(doc)) return false;
  if (includesEmail(doc.editors, emailLower)) return true;
  // An approver edits: accepting a suggestion is replayed as an edit in their
  // own session (SPEC §13). `editorMembers` already holds them; the direct list
  // is checked too, as `editors` is, for a record written before that set was.
  if (includesEmail(doc.approvers, emailLower)) return true;
  return includesEmail(doc.editorMembers, emailLower);
}

/**
 * May this person decide on a suggestion — accept or reject it (SPEC §13)?
 *
 * The owner, and approvers direct or inherited. Never widened by open editing
 * or by a link: deciding what someone else proposed is a role somebody was
 * given, not something reachable by holding a URL.
 */
export function isDocApprover(
  doc: DocAclData | undefined | null,
  uid: string,
  emailLower: string,
): boolean {
  if (!doc) return false;
  if (doc.ownerUid != null && uid === doc.ownerUid) return true;
  if (
    typeof doc.ownerEmail === "string" &&
    doc.ownerEmail.toLowerCase() === emailLower
  ) {
    return true;
  }
  if (isTrashed(doc)) return false;
  if (includesEmail(doc.approvers, emailLower)) return true;
  return includesEmail(doc.approverMembers, emailLower);
}

/**
 * May this caller propose a change for someone else to decide on?
 *
 * Suggesters, and everyone who may edit — including an open editor, who could
 * make the change outright and so loses nothing by being allowed to propose it.
 */
export function canSuggest(
  doc: DocAclData | undefined | null,
  caller: { uid: string; emailLower: string } | null,
  proof: LinkProof = NO_PROOF,
): boolean {
  if (!doc || !caller) return false;
  if (isTrashed(doc)) return canEdit(doc, caller, proof);
  if (includesEmail(doc.suggesters, caller.emailLower)) return true;
  if (includesEmail(doc.suggesterMembers, caller.emailLower)) return true;
  return canEdit(doc, caller, proof);
}

/**
 * May this caller EDIT the content?
 *
 * `publicEdit` widens WHO to "any verified account". It never widens to
 * "anyone": a null caller is always refused, so anonymous stays read-only
 * everywhere, on every document, whatever its owner chose.
 */
export function canEdit(
  doc: DocAclData | undefined | null,
  caller: { uid: string; emailLower: string } | null,
  proof: LinkProof = NO_PROOF,
): boolean {
  if (!doc || !caller) return false;
  if (isDocEditor(doc, caller.uid, caller.emailLower)) return true;
  // Open editing widens who may edit among those who may READ: on an unlisted
  // document that is still only the people holding its link.
  return (
    doc.publicEdit === true &&
    isNonPrivate(doc) &&
    readBasis(doc, caller, proof) !== null
  );
}

/**
 * Does open editing reach an account nobody can name in advance — the realtime
 * `*` key? Only on a PUBLIC document. The realtime rules cannot see a link's
 * key, so an unlisted document's link holders edit through the draft endpoints,
 * which can (SPEC §16, §17).
 */
export function opensEditingToAnyAccount(
  doc: DocAclData | undefined | null,
): boolean {
  return doc?.publicEdit === true && visibilityOf(doc) === "public" && !isTrashed(doc);
}

// --- Folders ---------------------------------------------------------------
// Folders mirror documents: `members` is the effective read set (self + every
// ancestor's grants) and `editorMembers` the effective editor set.

export interface FolderAclData {
  ownerUid?: string | null;
  ownerEmail?: string | null;
  members?: unknown;
  editorMembers?: unknown;
  visibility?: unknown;
  expiresAt?: unknown;
  linkToken?: unknown;
  /** Its own reach and every ancestor's, root first (`ReachEntry`). */
  reach?: unknown;
  /** Set while it is in the Trash (SPEC §4), as on a document. */
  trashed?: unknown;
}

export function canReadFolder(
  folder: FolderAclData | undefined | null,
  uid: string,
  emailLower: string,
): boolean {
  if (!folder) return false;
  if (folder.ownerUid != null && uid === folder.ownerUid) return true;
  return includesEmail(folder.members, emailLower);
}

/**
 * May the caller change what is INSIDE the folder — create a child, move items
 * in, rename it? Authorizes createFolder and organize against a destination.
 */
export function canEditFolder(
  folder: FolderAclData | undefined | null,
  uid: string,
  emailLower: string,
): boolean {
  if (!folder) return false;
  if (folder.ownerUid != null && uid === folder.ownerUid) return true;
  if (
    typeof folder.ownerEmail === "string" &&
    folder.ownerEmail.toLowerCase() === emailLower
  ) {
    return true;
  }
  return includesEmail(folder.editorMembers, emailLower);
}

/** May the caller change the folder's OWN sharing? Owner by email only. */
export function canManageFolder(
  folder: FolderAclData | undefined | null,
  emailLower: string,
): boolean {
  if (!folder) return false;
  return (
    typeof folder.ownerEmail === "string" &&
    folder.ownerEmail.toLowerCase() === emailLower
  );
}

// --- Folder reach ----------------------------------------------------------
// A folder may be unlisted or public, as a document may, and what that opens
// is everything beneath it: its documents and every subfolder's, whatever each
// document's own visibility (SPEC §13, §17; ADR 0019). It opens them to READ
// and nothing else. That is why none of this feeds `readBasis`, `canRead` or
// `canEdit`: every write path asks those, so a folder's key cannot authorize a
// write without someone first routing a write path through `readAccess`.
//
// Like `members`, reach is denormalized down the tree rather than walked: each
// folder stores its own entry plus its parent's whole `reach`, so a document
// needs only its own folder's record to know every folder that opens it.

/** One folder whose link or public level opens what is beneath it. */
export interface ReachEntry {
  folderId: string;
  visibility: "unlisted" | "public";
  /**
   * sha256 of the folder's link token, unlisted only. Never the token: a
   * folder's record is readable by its members, and a member of a subfolder
   * must not learn the key to an ancestor they cannot open.
   */
  keyHash?: string;
  /** When this folder's reach ends, epoch ms; null when it does not. */
  expiresAt: number | null;
}

export function keyHashOf(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("base64url");
}

/**
 * Does a presented key hash to the stored one? Constant time, and neither side
 * may be empty, for `tokenMatches`' reason: an absent key must never match.
 */
export function keyMatchesHash(storedHash: unknown, presented: unknown): boolean {
  if (typeof storedHash !== "string" || storedHash.length === 0) return false;
  if (typeof presented !== "string" || presented.length === 0) return false;
  const a = Buffer.from(storedHash, "utf8");
  const b = Buffer.from(keyHashOf(presented), "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** A stored `reach`, read defensively: a malformed entry opens nothing. */
export function reachOf(folder: FolderAclData | null | undefined): ReachEntry[] {
  const raw = folder?.reach;
  if (!Array.isArray(raw)) return [];
  const out: ReachEntry[] = [];
  for (const e of raw as Record<string, unknown>[]) {
    if (!e || typeof e !== "object" || typeof e.folderId !== "string") continue;
    const expiresAt = typeof e.expiresAt === "number" && Number.isFinite(e.expiresAt) ? e.expiresAt : null;
    if (e.visibility === "public") {
      out.push({ folderId: e.folderId, visibility: "public", expiresAt });
    } else if (e.visibility === "unlisted" && typeof e.keyHash === "string" && e.keyHash) {
      out.push({ folderId: e.folderId, visibility: "unlisted", keyHash: e.keyHash, expiresAt });
    }
  }
  return out;
}

/** The entry a folder's OWN settings contribute to its reach, or null when private. */
export function ownReachEntry(folderId: string, folder: FolderAclData): ReachEntry | null {
  const visibility = visibilityOf(folder);
  const expiresAt = expiryMs(folder);
  if (visibility === "public") return { folderId, visibility, expiresAt };
  if (visibility === "unlisted" && typeof folder.linkToken === "string" && folder.linkToken) {
    return { folderId, visibility, keyHash: keyHashOf(folder.linkToken), expiresAt };
  }
  return null;
}

function isCurrent(e: ReachEntry, nowMs: number): boolean {
  return e.expiresAt === null || e.expiresAt > nowMs;
}

/**
 * Every entry of a folder's reach this request opens, root first: the public
 * ones, and the unlisted ones whose key it carries. With `includeEnded`, the
 * ones whose date has passed too, so a key holder can be told the link ended
 * rather than shown nothing.
 */
export function openedReach(
  folder: FolderAclData | null | undefined,
  k: string | null | undefined,
  nowMs: number,
  includeEnded = false,
): ReachEntry[] {
  return reachOf(folder).filter(
    (e) =>
      (includeEnded || isCurrent(e, nowMs)) &&
      (e.visibility === "public" || keyMatchesHash(e.keyHash, k)),
  );
}

/** The latest end among entries: null, never, if any of them does not end. */
export function latestEnd(entries: ReachEntry[]): number | null {
  let latest = 0;
  for (const e of entries) {
    if (e.expiresAt === null) return null;
    latest = Math.max(latest, e.expiresAt);
  }
  return latest;
}

export type FolderBasis = "folder-public" | "folder-link";
export type ReadAccessBasis = ReadBasis | FolderBasis;

/**
 * On what basis, and until when, may this caller read a document's content?
 * `until` is when a folder's reach ends (null for the document's own bases,
 * whose only end is its own expiry), so a cache window can be capped at it.
 */
export interface ReadAccess {
  basis: ReadAccessBasis;
  until: number | null;
}

export function isFolderBasis(basis: ReadAccessBasis | null | undefined): basis is FolderBasis {
  return basis === "folder-public" || basis === "folder-link";
}

/**
 * What a folder's reach opens to this request. Public wins over a key, as it
 * does for a document's own levels: a page anybody may read is not a page
 * decided by its URL, and `folder-link` is what marks a response noindex.
 */
export function folderAccess(
  folder: FolderAclData | null | undefined,
  k: string | null | undefined,
  nowMs: number,
): ReadAccess | null {
  const opened = openedReach(folder, k, nowMs);
  if (opened.length === 0) return null;
  const pub = opened.filter((e) => e.visibility === "public");
  return pub.length > 0
    ? { basis: "folder-public", until: latestEnd(pub) }
    : { basis: "folder-link", until: latestEnd(opened) };
}

/**
 * May this caller READ the document's content, counting what its folder opens?
 * For READ paths only — the bytes, a thumbnail, a download, a fork's copy, a
 * view, the reader projection. Every write path keeps `canRead`/`canEdit`.
 *
 * The document's own basis wins, so a link grant still lets its holder comment.
 * `folder` must be the record of the folder the document is filed in.
 */
export function readAccess(
  doc: DocAclData | undefined | null,
  caller: { uid: string; emailLower: string } | null,
  proof: LinkProof,
  folder: FolderAclData | null | undefined,
  nowMs: number = Date.now(),
): ReadAccess | null {
  if (!doc) return null;
  const own = readBasis(doc, caller, proof);
  if (own !== null) return { basis: own, until: null };
  // A trashed document's folder may still be shared; its reach opens nothing
  // in the Trash, as its own link does not (SPEC §4). Nor to a template's copy
  // not published yet, which is its owner's alone wherever it is filed (§26).
  if (ownerAlone(doc)) return null;
  return folderAccess(folder, proof.k, nowMs);
}

/** The earlier of two ends, either of which may be "never". */
export function earlierEnd(a: number | null, b: number | null): number | null {
  if (a === null) return b;
  if (b === null) return a;
  return Math.min(a, b);
}

// --- Teams -----------------------------------------------------------------

export interface TeamAclData {
  ownerEmail?: string | null;
  admins?: unknown;
  members?: unknown;
}

export function isTeamMember(
  team: TeamAclData | undefined | null,
  emailLower: string,
): boolean {
  if (!team) return false;
  return includesEmail(team.members, emailLower);
}

/** The team's owner, and nobody else. Gates handing it over and deleting it. */
export function ownsTeam(team: TeamAclData | undefined | null, emailLower: string): boolean {
  return typeof team?.ownerEmail === "string" && team.ownerEmail.toLowerCase() === emailLower;
}

/** Owner or an admin. Gates add/remove, make or remove an admin, and rename. */
export function canManageTeam(
  team: TeamAclData | undefined | null,
  emailLower: string,
): boolean {
  if (!team) return false;
  return ownsTeam(team, emailLower) || includesEmail(team.admins, emailLower);
}
