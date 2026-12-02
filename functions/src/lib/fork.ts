// SPDX-License-Identifier: Apache-2.0
// Forks: a copy the caller owns, and a lineage only its readers may follow (SPEC §21).

/**
 * Why the parent is not named on the fork's own record
 * ----------------------------------------------------
 * Every member of a fork reads `docs/{forkId}` directly, and a docId is the
 * slug of the title its document was first published under. A pointer there
 * would hand the original's address — and so, near enough, its first title —
 * to everybody the fork is later shared with, including people who hold no link
 * to an unlisted original. That is the leak SPEC §17 exists to prevent.
 *
 * So the pointer lives in `forks/{forkId}`, which no client can read or write,
 * and the record itself says only `forked: true`. Lineage is answered here,
 * one hop at a time, and each hop is told only to a caller who could open it.
 *
 * The pointer pins the parent's content hash as well as its version id,
 * because a withdrawn version's id is re-minted by the next commit (SPEC §4):
 * the id alone can come to name different bytes.
 */

import { blobKey, versionFiles, type VersionFile } from "./storage";
import { randomUUID } from "node:crypto";
import { sha256Hex, type ListedFile } from "./hash";
import { storedRecord } from "./blobs";
import { addEvent } from "./events";
import * as admin from "firebase-admin";
import { FieldValue } from "firebase-admin/firestore";
import { isUnpublished,
  canManageSharing,
  frozenForReader,
  isMember,
  isPurged,
  visibilityOf,
  type DocAclData,
  type Visibility,
} from "./acl";
import type { Actor } from "./actor";
import { publishedViaOf } from "./versions";
import { emptyGrants } from "./access";
import { computeDocMembership, isValidDocId, kindField, kindOf, resolveFolderTarget, slugify } from "./folders";
import { safeSegment } from "./http";
import { linkProofFor } from "./linkgrant";
import { syncPublicProjection } from "./publicdoc";
import { loadReadAccess } from "./reach";
import { resolveMarking } from "./marking";
import { syncPresenceAccess } from "./presence";
import { inheritedMarker } from "./github/marker";
import { CREATE_ONLY, NameTaken, claimDocument, isPreconditionFailure, placeNewDocument } from "./publish";
import { ADDRESS_BUDGET_SPENT, BAD_ADDRESS, RESERVED_ADDRESS, TAKEN, addressOf, asDocId, docRef as docRefOf, isReservedAddress, resolveDoc, spendAddressCheck, type DocId, type ResolvedDoc } from "./address";

type Db = admin.firestore.Firestore;
type Caller = { uid: string; emailLower: string };
type Stored = DocAclData & Record<string, unknown>;

/** The server-only collection a fork's parent is recorded in. */
export const FORKS = "forks";

/**
 * How far up a lineage is walked. Nothing can make a cycle — a parent exists
 * before its fork, and a fork's record is written once — so this bounds the
 * cost of one request, not a loop.
 */
export const MAX_LINEAGE_HOPS = 20;

/** The same limit a rename has. */
const MAX_TITLE = 200;

/** The part of a Storage bucket a fork uses, so a test can stand in for it. */
export interface ForkBucket {
  getFiles(query: { prefix: string }): Promise<[Array<{ name: string; metadata?: { size?: unknown } }>, ...unknown[]]>;
  file(name: string): {
    copy(destination: string, options: typeof CREATE_ONLY): Promise<unknown>;
    download(): Promise<[Buffer, ...unknown[]]>;
    save(data: Buffer, options: Record<string, unknown>): Promise<unknown>;
  };
}

/**
 * Put a version's files into a new document's stored files and return its
 * list. A stored file is copied once, server-side, however many paths name
 * it. A version from before files were stored once is read, since its files
 * have no recorded digest; it was published under the 25 MB cap.
 */
export async function copyFilesInto(
  docId: DocId,
  files: readonly VersionFile[],
  bucket: ForkBucket,
  /** Hashes the document already stores: named, not copied again (a design applied twice). */
  held: ReadonlySet<string> = new Set(),
): Promise<ListedFile[]> {
  const listing: ListedFile[] = [];
  const copied = new Set<string>(held);
  for (const f of files) {
    let sha256 = f.sha256;
    let size = f.size;
    if (sha256 && size !== undefined) {
      if (!copied.has(sha256)) {
        try { await bucket.file(f.key).copy(blobKey(docId, sha256), CREATE_ONLY); }
        catch (e) { if (!isPreconditionFailure(e)) throw e; }
      }
    } else {
      const [data] = await bucket.file(f.key).download();
      sha256 = sha256Hex(data);
      size = data.length;
      if (!copied.has(sha256)) {
        try { await bucket.file(blobKey(docId, sha256)).save(data, { resumable: false, ...CREATE_ONLY }); }
        catch (e) { if (!isPreconditionFailure(e)) throw e; }
      }
    }
    copied.add(sha256);
    listing.push({ rel: f.rel, size, sha256 });
  }
  return listing;
}

export type Refusal = {
  ok: false;
  status: 400 | 403 | 404 | 409 | 429;
  error: string;
  /**
   * A refused READ. It must be answered exactly as an id that does not exist —
   * a bare 404 — so the caller cannot tell "not yours" from "not there"
   * (SPEC §1.4b). Every other refusal is about the request, and says why.
   */
  unreadable?: true;
};

const NOT_FOUND: Refusal = { ok: false, status: 404, error: "not found", unreadable: true };

function refuse(status: Refusal["status"], error: string): Refusal {
  return { ok: false, status, error };
}

function str(v: unknown, fallback: string): string {
  return typeof v === "string" && v ? v : fallback;
}

function millis(v: unknown): number | null {
  const toMillis = (v as { toMillis?: () => number } | null)?.toMillis;
  return typeof toMillis === "function" ? toMillis.call(v) : null;
}

/**
 * The document, if this caller may read it now; null otherwise, which every
 * caller answers exactly as for an id that does not exist (SPEC §1.4b).
 */
async function openReadable(
  db: Db,
  found: ResolvedDoc | null,
  caller: Caller,
  k: string | null,
): Promise<{ id: DocId; ref: admin.firestore.DocumentReference; data: Stored } | null> {
  if (!found) return null;
  const { id, ref, snap } = found;
  const data = snap.data() as Stored;
  const proof = await linkProofFor(ref, data, caller, k);
  // A read of the source, so a folder's reach counts (ADR 0019); the fork
  // itself is the caller's own document, which nothing here can widen.
  if ((await loadReadAccess(db, data, caller, proof)) === null) return null;
  // Forking reads every byte, so it is a read path: without this, copying an
  // expired document would get its content back out from behind the date.
  if (frozenForReader(data, caller)) return null;
  return { id, ref, data };
}

/** The document a request names, found as `resolveDoc` finds it. */
async function readNamed(db: Db, asked: string): Promise<ResolvedDoc | null> {
  return safeSegment(asked) ? resolveDoc(db, asked) : null;
}

/** A document by the id a record holds, a fork's parent: only ever `docs/{id}` itself. */
async function readHeld(db: Db, id: DocId): Promise<ResolvedDoc | null> {
  if (!safeSegment(id)) return null;
  const ref = docRefOf(db, id);
  const snap = await ref.get();
  return snap.exists ? { id, ref, snap } : null;
}

// --- Forking -----------------------------------------------------------------

export interface ForkInput {
  db: Db;
  bucket: ForkBucket;
  caller: Caller;
  actor: Actor;
  sourceId: string;
  /** An unlisted source's key, for a caller who holds no link grant. */
  k?: string | null;
  /** Which version to copy. Absent means current. */
  versionId?: string | null;
  folderId?: unknown;
  /** Absent means the original's title. */
  title?: unknown;
  /** "Copy it as a template": the copy is a template, filed in Templates (§26). */
  asTemplate?: boolean;
  /**
   * The address the fork is born at, as its id, through the same claim a
   * create makes. Taken, the fork is not made (`409`); absent, its id comes
   * from its title as any new document's does (SPEC §21).
   */
  address?: unknown;
}

export interface ForkResult {
  ok: true;
  docId: DocId;
  versionId: string;
  title: string;
}

/**
 * Copy one version of a document the caller can read into a new one they own.
 *
 * The fork is `trusted: false` even when its source was trusted: otherwise
 * forking a trusted deck, editing it and re-publishing would launder arbitrary
 * script into a document with somebody else's trust decision attached
 * (ADR 0002).
 *
 * Everything the fork is made of is committed in ONE batch — its record, its
 * v1, the server-only pointer and the original's fork count — so the count can
 * never disagree with the forks that exist.
 */
export async function forkDocument(input: ForkInput): Promise<ForkResult | Refusal> {
  const { db, caller } = input;
  if (!input.sourceId || !safeSegment(input.sourceId)) {
    return refuse(400, "invalid or missing docId");
  }
  const wantedTitle = typeof input.title === "string" ? input.title.trim() : "";
  if (wantedTitle.length > MAX_TITLE) {
    return refuse(400, `title is up to ${MAX_TITLE} characters`);
  }
  const born = input.address === undefined ? null : typeof input.address === "string" ? input.address : "";
  if (born !== null && !isValidDocId(born)) return refuse(400, BAD_ADDRESS);
  if (born !== null && isReservedAddress(born)) return refuse(400, RESERVED_ADDRESS);

  const source = await openReadable(db, await readNamed(db, input.sourceId), caller, input.k ?? null);
  if (!source) return NOT_FOUND;
  // The source's own id from here on: what its files are copied from and what
  // the fork records as its parent.
  const { id: sourceId, ref: srcRef, data: src } = source;

  const asked = typeof input.versionId === "string" ? input.versionId.trim() : "";
  const versionId = asked || str(src.currentVersion, "");
  if (!versionId || !safeSegment(versionId)) {
    return refuse(409, "the source document has no published version");
  }
  if (isUnpublished(src)) return refuse(409, "this copy of a template is not published yet: publish it first, then copy it");
  if (input.asTemplate && kindOf(src) === "design") return refuse(409, "a design system is copied as a design system, not as a template");
  const vSnap = await srcRef.collection("versions").doc(versionId).get();
  if (!vSnap.exists) return refuse(409, `the source has no version ${versionId}`);
  const v = vSnap.data() || {};

  // A copy is what it copies: a template's copy is a template, a design's a design (§26).
  const kind = input.asTemplate ? "template" : kindOf(src);
  const target = await resolveFolderTarget(db, input.folderId, caller, kind);
  if (!target.ok) return refuse(target.status, target.error);

  const files = await versionFiles(sourceId, versionId, v, input.bucket);
  if (files.length === 0) return refuse(409, "the source has no content to copy");

  const title = wantedTitle || str(src.title, "Untitled");
  // A fork born at a named address learns whether it was free, so it spends a
  // check as POST /address does (SPEC §4).
  if (born !== null && !(await spendAddressCheck(db, caller.uid))) return refuse(429, ADDRESS_BUDGET_SPENT);
  let listing: ListedFile[] = [];
  let docId: DocId;
  try {
    ({ docId } = await placeNewDocument(db, born ?? slugify(title), async (id) => {
      await claimDocument(id, input.bucket);
      listing = await copyFilesInto(id, files, input.bucket);
    }, { exact: born !== null }));
  } catch (e) {
    // Asked for an address somebody holds: nothing was made, and nothing is.
    if (e instanceof NameTaken) return refuse(409, TAKEN);
    throw e;
  }

  // The fork's export marking is its NEW owner's policy, seeded from their
  // account default as every new document's is (SPEC §20) — read here rather
  // than sent, so a one-click fork from any surface seeds it the same way.
  const account = await db.collection("users").doc(caller.uid).get();
  const marking = resolveMarking(account.exists ? account.get("defaultMarking") : null);

  const membership = computeDocMembership(caller.emailLower, emptyGrants(), target.membership);
  const now = () => FieldValue.serverTimestamp();
  const forkRef = docRefOf(db, docId);
  const batch = db.batch();
  batch.create(forkRef, {
    docId,
    title,
    slug: slugify(title),
    ownerUid: caller.uid,
    ownerEmail: caller.emailLower,
    currentVersion: "v1",
    ...emptyGrants(),
    ...membership,
    folderId: target.id,
    // Inside a synced tree, its marker from the same resolved target as its membership; outside one, nothing (SPEC §27).
    ...inheritedMarker(docId, { sync: target.marker }, null),
    ...kindField(kind),
    // A template made since its AGENTS.md's parts were tagged is told when they are not (§26, ADR 0049).
    ...(kind === "template" ? { agentsTagged: true } : {}),
    visibility: "private",
    publicEdit: false,
    trusted: false,
    forked: true,
    marking,
    createdAt: now(),
    updatedAt: now(),
    // Its first version is one of the versions published (SPEC §17).
    stats: { commits: 1 },
  });
  batch.create(forkRef.collection("versions").doc("v1"), {
    versionId: "v1",
    label: "v1",
    entry: str(v.entry, "index.html"),
    format: v.format === "markdown" ? "markdown" : "html",
    ...(typeof v.sourceEntry === "string" ? { sourceEntry: v.sourceEntry } : {}),
    ...(typeof v.rendererVersion === "string" ? { rendererVersion: v.rendererVersion } : {}),
    ...(typeof v.words === "number" ? { words: v.words } : {}), // the same bytes, so the same count
    // Its own list of the same bytes, hashed in v2 whatever the source was.
    ...storedRecord(listing, randomUUID()),
    parentVersion: null,
    origin: "fork",
    publishedVia: publishedViaOf("fork", input.actor),
    publishedByEmail: caller.emailLower,
    publishedBy: input.actor,
    publishedAt: now(),
  });
  batch.create(db.collection(FORKS).doc(docId), {
    parentId: sourceId,
    parentVersion: versionId,
    parentContentHash: str(v.contentHash, ""),
    forkedAt: now(),
  });
  // A nested map under merge, as every stats writer does, so this cannot
  // clobber the view counters; and no `updatedAt`, which means "published".
  batch.set(srcRef, { stats: { forks: FieldValue.increment(1) } }, { merge: true });
  // On the ORIGINAL's log, for its owner only, with no actor: who forked a
  // document is never told to its author (SPEC §21). Which version was forked
  // is about the document, not the person, so it is said.
  addEvent(batch, srcRef, { type: "fork.created", audience: "owner", version: versionId });
  await batch.commit();

  await syncPresenceAccess(docId, membership.members, membership.editorMembers);
  // Filed under a public folder, the fork is public through it (SPEC §13, §17).
  // A new document has no mirror to delete, so only a public reach needs one.
  if (target.reach.some((e) => e.visibility === "public")) await syncPublicProjection(db, docId);
  return { ok: true, docId, versionId: "v1", title };
}

// --- Lineage -----------------------------------------------------------------

export interface Ancestor {
  docId: string;
  /** Where it is reached now: told only for an ancestor the caller may open, as everything here is. */
  address: string;
  title: string;
  /** The parent's version the fork was made from. */
  versionId: string;
  /** Only to a member of that ancestor, who could read it off its record anyway. */
  ownerEmail?: string;
  /** First hop only: the parent's current content is not what was forked. */
  changed?: boolean;
}

export interface ForkListing {
  docId: string;
  address: string;
  title: string;
  visibility: Visibility;
  forkedAt: number | null;
  ownerEmail?: string;
}

export interface Lineage {
  forked: boolean;
  ancestors: Ancestor[];
  /** The walk stopped at a parent the caller cannot open. */
  hiddenAncestor: boolean;
  /** The walk stopped at a parent that has been deleted forever (lib/purge.ts). */
  deletedAncestor: boolean;
  /** The owner's inventory. Absent for everyone else. */
  forks?: { total: number; hidden: number; visible: ForkListing[] };
}

/**
 * Where a document came from, as far as this caller may see, and — for its
 * owner — what has been made from it.
 *
 * The walk STOPS at the first parent the caller cannot open rather than
 * skipping it. Skipping would tell them which document an unreadable one came
 * from, which is a fact about a document they were never shown.
 *
 * A link key opens only the document it was presented for. A parent is
 * readable through membership, public visibility or a link grant the caller
 * already holds, never through the child's key.
 */
export async function lineageFor(input: {
  db: Db;
  caller: Caller;
  docId: string;
  k?: string | null;
}): Promise<{ ok: true; id: DocId; lineage: Lineage } | Refusal> {
  const { db, caller } = input;
  const doc = await openReadable(db, await readNamed(db, input.docId), caller, input.k ?? null);
  if (!doc) return NOT_FOUND;

  const ancestors: Ancestor[] = [];
  let hiddenAncestor = false;
  let deletedAncestor = false;
  let childId: DocId = doc.id;
  for (let hop = 0; hop < MAX_LINEAGE_HOPS; hop++) {
    const rec = await db.collection(FORKS).doc(childId).get();
    if (!rec.exists) break;
    const recorded = rec.get("parentId");
    const parentId = typeof recorded === "string" ? asDocId(recorded) : null;
    const parent =
      parentId !== null ? await openReadable(db, await readHeld(db, parentId), caller, null) : null;
    if (!parent) {
      // Deleted forever is no secret about the original: whoever forked it
      // knew it existed, and a tombstone holds nothing else to tell.
      if (parentId !== null && isPurged((await docRefOf(db, parentId).get()).data())) deletedAncestor = true;
      else hiddenAncestor = true;
      break;
    }
    const entry: Ancestor = {
      docId: parent.ref.id,
      address: addressOf(parent.id, parent.data),
      title: str(parent.data.title, "Untitled"),
      versionId: str(rec.get("parentVersion"), ""),
    };
    if (isMember(parent.data, caller.uid, caller.emailLower) && typeof parent.data.ownerEmail === "string") {
      entry.ownerEmail = parent.data.ownerEmail;
    }
    if (hop === 0) {
      const changed = await changedSince(parent.ref, parent.data, rec.get("parentContentHash"));
      if (changed !== null) entry.changed = changed;
    }
    ancestors.push(entry);
    childId = parent.id;
  }

  const lineage: Lineage = { forked: doc.data.forked === true, ancestors, hiddenAncestor, deletedAncestor };
  if (canManageSharing(doc.data, caller.emailLower)) {
    lineage.forks = await forksOf(db, doc.id, caller);
  }
  return { ok: true, id: doc.id, lineage };
}

/**
 * Has the parent moved on from what was forked? Null when either side has no
 * hash to compare — a version written before hashes were recorded — because
 * "unknown" must not be reported as either answer.
 */
async function changedSince(
  ref: admin.firestore.DocumentReference,
  data: Stored,
  recorded: unknown,
): Promise<boolean | null> {
  if (typeof recorded !== "string" || !recorded) return null;
  const current = str(data.currentVersion, "");
  if (!current || !safeSegment(current)) return null;
  const v = await ref.collection("versions").doc(current).get();
  const hash = v.exists ? v.get("contentHash") : null;
  if (typeof hash !== "string" || !hash) return null;
  return hash !== recorded;
}

/**
 * Every fork made from this document: all of them counted, the ones the owner
 * can open listed.
 *
 * "Can open" is the same read access the content proxy uses, so an unlisted
 * fork appears only to an owner who holds its link grant or whose folder's
 * reach opens it, and an expired one not at all. A fork's owner is named only where the original's owner is a member of
 * that fork and could read the name off its record anyway.
 *
 * Costs N+1 reads plus a grant read per unlisted fork, on demand, with no
 * write. Past a few hundred forks a paginated panel is the fix (SPEC §21).
 */
async function forksOf(
  db: Db,
  docId: DocId,
  caller: Caller,
): Promise<{ total: number; hidden: number; visible: ForkListing[] }> {
  const recs = (await db.collection(FORKS).where("parentId", "==", docId).get()).docs;
  const forkedAt = new Map(recs.map((r) => [r.id, millis(r.get("forkedAt"))]));
  const visible: ForkListing[] = [];
  for (let i = 0; i < recs.length; i += 100) {
    const refs = recs.slice(i, i + 100).map((r) => docRefOf(db, asDocId(r.id)));
    for (const snap of await db.getAll(...refs)) {
      if (!snap.exists) continue;
      const data = snap.data() as Stored;
      const proof = await linkProofFor(snap.ref, data, caller, null);
      if (frozenForReader(data, caller) || (await loadReadAccess(db, data, caller, proof)) === null) continue;
      const listing: ForkListing = {
        docId: snap.id,
        address: addressOf(asDocId(snap.id), data),
        title: str(data.title, "Untitled"),
        visibility: visibilityOf(data),
        forkedAt: forkedAt.get(snap.id) ?? null,
      };
      if (isMember(data, caller.uid, caller.emailLower) && typeof data.ownerEmail === "string") {
        listing.ownerEmail = data.ownerEmail;
      }
      visible.push(listing);
    }
  }
  visible.sort((a, b) => (b.forkedAt ?? 0) - (a.forkedAt ?? 0));
  return { total: recs.length, hidden: recs.length - visible.length, visible };
}
