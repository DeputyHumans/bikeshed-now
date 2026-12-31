// SPDX-License-Identifier: Apache-2.0
// Typed Firestore reads and the two client write paths (SPEC §4, §5, §6).

import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc as fbGetDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
  type Unsubscribe,
} from "firebase/firestore";

import { db } from "./firebase";
import { isTrashed } from "./trash";
import { TOKENS } from "./brand/tokens";
import type {
  ProfileRecord,
  Actor,
  Anchor,
  Annotation,
  Comment,
  DocMeta,
  DocVersion,
  FolderMeta,
  Marking,
  PublicDoc,
  TeamMeta,
  TokenSummary,
  UserRecord,
  ViewerStat,
} from "./types";

/**
 * Reads go straight to the Web SDK and are gated by firestore.rules. The only
 * things a client WRITES here are annotations, comments, personal trust and its
 * own user record — everything else goes through an endpoint, because
 * firestore.rules denies it.
 */

// --- Workspace -------------------------------------------------------------

/**
 * Live list of documents the signed-in user may view.
 *
 * ONE query suffices, because the owner, every inherited folder grant and every
 * expanded team grant are already in `members`. The matching rule is only valid
 * because it is statically provable from this exact filter, so the filter value
 * must be the caller's own lowercased address and nothing else (SPEC §5).
 */
/**
 * Which records a listing delivers: the workspace (everything not in the
 * Trash), the Trash, or both. A trashed record's members are its owner alone
 * (SPEC §4), so the same query brings back the caller's own Trash and no one
 * else's; leaving it out of the workspace here means no view built on these
 * lists can show one by accident.
 */
export type Listing = "workspace" | "trash" | "all";

function keep(which: Listing): (item: Pick<DocMeta, "trashed">) => boolean {
  return which === "all" ? () => true : which === "trash" ? isTrashed : (item) => !isTrashed(item);
}

export function listMyDocs(
  emailLower: string,
  onData: (docs: DocMeta[]) => void,
  onError?: (err: Error) => void,
  which: Listing = "workspace",
): Unsubscribe {
  const q = query(
    collection(db, "docs"),
    where("members", "array-contains", emailLower),
    orderBy("createdAt", "desc"),
  );
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snap) => {
      // After ten seconds offline the SDK can emit an empty first cache.
      // Only a server answer can establish that nothing was shared. Metadata
      // changes matter when the server confirms the same empty result later.
      if (snap.metadata.fromCache && snap.docs.length === 0) return;
      onData(snap.docs.map((d) => ({ ...(d.data() as DocMeta), docId: d.id })).filter(keep(which)));
    },
    (err) => onError?.(err),
  );
}

/** Live list of folders. Same single array-contains shape as documents. */
export function listMyFolders(
  emailLower: string,
  onData: (folders: FolderMeta[]) => void,
  onError?: (err: Error) => void,
  which: Listing = "workspace",
): Unsubscribe {
  const q = query(
    collection(db, "folders"),
    where("members", "array-contains", emailLower),
    orderBy("createdAt", "desc"),
  );
  return onSnapshot(
    q,
    (snap) =>
      onData(snap.docs.map((d) => ({ ...(d.data() as FolderMeta), folderId: d.id })).filter(keep(which))),
    (err) => onError?.(err),
  );
}

/**
 * Live list of the teams this account belongs to.
 *
 * `fromCache` marks an answer the server has not confirmed: enough to draw a
 * team with, and not enough to say one does not exist. A team made a moment ago,
 * or a link to one opened in a tab with others cached, is missing from it.
 */
export function listMyTeams(
  emailLower: string,
  onData: (teams: TeamMeta[], fromCache: boolean) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, "teams"),
    where("members", "array-contains", emailLower),
    orderBy("createdAt", "desc"),
  );
  return onSnapshot(
    q,
    // The server confirming the same list is a metadata change, and the only word of it.
    { includeMetadataChanges: true },
    (snap) => onData(snap.docs.map((d) => ({ ...(d.data() as TeamMeta), teamId: d.id })), snap.metadata.fromCache),
    (err) => onError?.(err),
  );
}

// --- One document ----------------------------------------------------------

export async function getDoc(docId: string): Promise<DocMeta | null> {
  const snap = await fbGetDoc(doc(db, "docs", docId));
  return snap.exists() ? { ...(snap.data() as DocMeta), docId: snap.id } : null;
}

/**
 * The world-readable projection of a PUBLIC document.
 *
 * What an anonymous reader — and a signed-in non-member — gets instead of the
 * document record, which carries member lists and reading statistics that
 * Firestore rules cannot project away (SPEC §17).
 *
 * The rules refuse an absent id and a document that is not public with the
 * same permission error, so that is an answer here, not a failure: there is
 * no projection this reader may have.
 */
export async function getPublicDoc(docId: string): Promise<PublicDoc | null> {
  try {
    const snap = await fbGetDoc(doc(db, "public", docId));
    return snap.exists() ? (snap.data() as PublicDoc) : null;
  } catch (e) {
    if ((e as { code?: string }).code === "permission-denied") return null;
    throw e;
  }
}

/**
 * The caller's own document whose CURRENT address is `address`, or null: how
 * a member reaches a document at an address its owner gave it (ADR 0048).
 * The same array-contains filter as the workspace, so the list rule allows
 * it; with the address beside it, it needs a composite index. An old address
 * is no field of any record, so it is never found here.
 */
export async function findMyDocByAddress(emailLower: string, address: string): Promise<DocMeta | null> {
  const q = query(
    collection(db, "docs"),
    where("members", "array-contains", emailLower),
    where("address", "==", address),
    limit(1),
  );
  const snap = await getDocs(q);
  const found = snap.docs[0];
  return found ? { ...(found.data() as DocMeta), docId: found.id } : null;
}

/** Live document metadata: how the viewer notices a peer's save or publish. */
export function watchDoc(
  docId: string,
  onData: (meta: DocMeta | null) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, "docs", docId),
    (snap) => onData(snap.exists() ? { ...(snap.data() as DocMeta), docId: snap.id } : null),
    (err) => onError?.(err),
  );
}

/**
 * A one-shot read, oldest first. A version's content never changes; the only
 * field written after it is `words`, which the version trigger adds a moment
 * later, and the current version's count reaches the viewer sooner through
 * `latest` on the live record (readingTime.ts `wordsOf`).
 */
export async function listVersions(docId: string): Promise<DocVersion[]> {
  const q = query(
    collection(db, "docs", docId, "versions"),
    orderBy("publishedAt", "asc"),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ ...(d.data() as DocVersion), versionId: d.id }));
}

export async function getVersion(
  docId: string,
  versionId: string,
): Promise<DocVersion | null> {
  const snap = await fbGetDoc(doc(db, "docs", docId, "versions", versionId));
  return snap.exists() ? { ...(snap.data() as DocVersion), versionId: snap.id } : null;
}

// --- Annotations and comments ----------------------------------------------

export function listAnnotations(
  docId: string,
  versionId: string,
  onData: (anns: Annotation[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, "docs", docId, "versions", versionId, "annotations"),
    orderBy("createdAt", "asc"),
  );
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ ...(d.data() as Annotation), annId: d.id }))),
    (err) => onError?.(err),
  );
}

/**
 * The actor for a direct client write.
 *
 * `channel: "web"` is not a claim the client gets to make: firestore.rules PINS
 * it, because a rules-evaluated write IS the web channel by definition —
 * automation arrives through the Admin SDK, which bypasses rules entirely. Any
 * other value here is rejected (SPEC §17).
 */
function webActor(uid: string, emailLower: string): Actor {
  return { uid, email: emailLower, channel: "web" };
}

export async function createAnnotation(
  docId: string,
  versionId: string,
  anchor: Anchor,
  authorUid: string,
  authorEmail: string,
): Promise<string> {
  const ref = doc(
    collection(db, "docs", docId, "versions", versionId, "annotations"),
  );
  const emailLower = authorEmail.toLowerCase();
  await setDoc(ref, {
    annId: ref.id,
    anchor,
    authorUid,
    authorEmail: emailLower,
    actor: webActor(authorUid, emailLower),
    color: TOKENS.annotation,
    resolved: false,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function setResolved(
  docId: string,
  versionId: string,
  annId: string,
  resolved: boolean,
  uid: string,
  emailLower: string,
): Promise<void> {
  // The rules allow exactly these two fields to change, and `resolvedBy` must
  // be the caller: it is who the change log says resolved or reopened it.
  await updateDoc(
    doc(db, "docs", docId, "versions", versionId, "annotations", annId),
    { resolved, resolvedBy: webActor(uid, emailLower.toLowerCase()) },
  );
}

export async function deleteAnnotation(
  docId: string,
  versionId: string,
  annId: string,
): Promise<void> {
  await deleteDoc(doc(db, "docs", docId, "versions", versionId, "annotations", annId));
}

export function listComments(
  docId: string,
  versionId: string,
  annId: string,
  onData: (comments: Comment[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(
      db,
      "docs",
      docId,
      "versions",
      versionId,
      "annotations",
      annId,
      "comments",
    ),
    orderBy("createdAt", "asc"),
  );
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ ...(d.data() as Comment), commentId: d.id }))),
    (err) => onError?.(err),
  );
}

export async function addComment(
  docId: string,
  versionId: string,
  annId: string,
  body: string,
  authorUid: string,
  authorEmail: string,
): Promise<string> {
  const ref = doc(
    collection(db, "docs", docId, "versions", versionId, "annotations", annId, "comments"),
  );
  const emailLower = authorEmail.toLowerCase();
  await setDoc(ref, {
    commentId: ref.id,
    body,
    authorUid,
    authorEmail: emailLower,
    actor: webActor(authorUid, emailLower),
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

// --- Statistics and provenance ---------------------------------------------
// The AGGREGATE rides on DocMeta.stats and needs no query. These read the
// per-person detail, which the rules gate to owner and real editors — callers
// must only invoke them when the user can edit, or the read is rejected.

export async function listDocViewers(docId: string): Promise<ViewerStat[]> {
  const q = query(
    collection(db, "docs", docId, "viewers"),
    orderBy("lastViewedAt", "desc"),
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ ...(d.data() as ViewerStat), uid: d.id }));
}

/**
 * Your own reads, newest first, as docId → last read (epoch ms): the one
 * per-person query any reader may make, and only of their own rows (SPEC §5
 * "Your own reading", ADR 0027). A row can name a document you can no longer
 * open; the caller shows only what the workspace list also holds.
 */
export async function listMyReading(uid: string, max: number): Promise<Map<string, number>> {
  const q = query(
    collectionGroup(db, "viewers"),
    where("uid", "==", uid),
    orderBy("lastViewedAt", "desc"),
    limit(max),
  );
  const snap = await getDocs(q);
  const reads = new Map<string, number>();
  for (const row of snap.docs) {
    const docId = row.ref.parent.parent?.id;
    const at = (row.data().lastViewedAt as Timestamp | undefined)?.toMillis?.();
    if (docId && at) reads.set(docId, at);
  }
  return reads;
}

// --- Account ---------------------------------------------------------------

export function watchUser(
  uid: string,
  onData: (record: UserRecord | null) => void,
  onError: () => void = () => onData(null),
): Unsubscribe {
  return onSnapshot(
    doc(db, "users", uid),
    (snap) => onData(snap.exists() ? (snap.data() as UserRecord) : null),
    onError,
  );
}

/** Your own record, once, for a page that must not follow later changes to it. */
export async function readUser(uid: string): Promise<UserRecord | null> {
  const snap = await fbGetDoc(doc(db, "users", uid));
  return snap.exists() ? (snap.data() as UserRecord) : null;
}

/**
 * Follow an account's move to the address Google renamed it to (SPEC §14): its
 * job's `state`, or null while it cannot be read. Only the server writes it.
 */
export function watchAccountMove(
  jobId: string,
  onState: (state: string | null) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, "accountMoves", jobId),
    (snap) => onState(snap.exists() ? String(snap.data().state ?? "") : null),
    () => onState(null),
  );
}

/**
 * Write the client-settable part of the account record.
 *
 * Verification state and email cooldowns are absent on purpose: the rules
 * refuse them, because a user who can clear their own verification flag can
 * claim any address, and one who can clear their own cooldown can send
 * themselves unlimited mail.
 */
export async function saveUserProfile(
  uid: string,
  emailLower: string,
  fields: Partial<Pick<UserRecord, "displayName" | "photoURL" | "providers" | "emailNotifications" | "analyticsOptOut" | "defaultMarking" | "explorerOpen" | "view">>,
): Promise<void> {
  await setDoc(
    doc(db, "users", uid),
    { uid, email: emailLower, ...fields, updatedAt: serverTimestamp() },
    { merge: true },
  );
}

/**
 * The short name shown for a person, or null when they have none yet or the
 * caller may not read it: signed out, the rules refuse every profile (ADR 0040).
 */
export async function readProfile(uid: string): Promise<ProfileRecord | null> {
  const snap = await fbGetDoc(doc(db, "profiles", uid));
  return snap.exists() ? (snap.data() as ProfileRecord) : null;
}

/**
 * Write your own. A whole record every time, so a profile with no name drops
 * the one it had: the rules take exactly these keys and nothing else.
 */
export async function saveProfile(uid: string, profile: { name?: string; chosen: boolean }): Promise<void> {
  await setDoc(doc(db, "profiles", uid), {
    ...(profile.name ? { name: profile.name } : {}),
    chosen: profile.chosen,
    updatedAt: serverTimestamp(),
  });
}

/** Seed once; a stored choice, including explicit off, always wins (SPEC §20). */
export async function seedDefaultMarking(uid: string, emailLower: string, marking: Marking): Promise<void> {
  const ref = doc(db, "users", uid);
  await runTransaction(db, async (tx) => {
    const current = await tx.get(ref);
    if (current.exists() && current.data().defaultMarking !== undefined) return;
    tx.set(ref, { uid, email: emailLower, defaultMarking: marking, updatedAt: serverTimestamp() }, { merge: true });
  });
}

export function watchMyTokens(
  uid: string,
  onData: (tokens: TokenSummary[]) => void,
): Unsubscribe {
  const q = query(collection(db, "users", uid, "tokens"), orderBy("createdAt", "desc"));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ ...(d.data() as TokenSummary), tokenId: d.id }))),
    () => onData([]),
  );
}

// --- Formatting ------------------------------------------------------------

export function formatTimestamp(ts: Timestamp | number | null | undefined): string {
  // A pending server timestamp reads as null locally. An ellipsis is honest;
  // rendering "now" would be a lie that lasts until the write lands.
  if (ts == null) return "…";
  // A number is epoch milliseconds, as a server answer carries a time.
  return (typeof ts === "number" ? new Date(ts) : ts.toDate()).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

/** Compact duration for a stat tile: "just under a minute" reads as "<1m". */
export function formatDuration(ms: number | null | undefined): string {
  if (!ms || ms < 0) return "0m";
  const totalMinutes = Math.floor(ms / 60_000);
  if (totalMinutes < 1) return "<1m";
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
}

/** Relative "when" for card meta lines. Falls back to absolute past a week. */
export function formatRelative(ts: Timestamp | number | null | undefined): string {
  if (ts == null) return "never";
  // A number is epoch milliseconds, as a server answer carries a time.
  const then = typeof ts === "number" ? new Date(ts) : ts.toDate();
  const seconds = Math.floor((Date.now() - then.getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days <= 7) return `${days}d ago`;
  return then.toLocaleDateString(undefined, { dateStyle: "medium" });
}
