// SPDX-License-Identifier: Apache-2.0
// What a request names becomes the document it reaches; the addresses a document has had, and changing them (SPEC §4, ADR 0048).

import type { DocumentReference, DocumentSnapshot, Firestore, Transaction } from "firebase-admin/firestore";
import { FieldValue } from "firebase-admin/firestore";
import reserved from "../reserved-addresses.json";
import { canManageSharing, canRead, frozenWrite, isPurged, type DocAclData } from "./acl";
import type { Actor } from "./actor";
import type { Principal } from "./auth";
import { addEvent, eventActor } from "./events";
import { isValidDocId, randomSuffix, slugify } from "./folders";
import { linkProofFor } from "./linkgrant";
import { platformRootOf } from "./platform";
import { CREATE_ONLY, isPreconditionFailure } from "./publish";
import { syncPublicProjection } from "./publicdoc";

/**
 * A document's permanent id: the key of `docs/{id}` and everything beneath it,
 * of `public/{id}`, of its Storage objects, its presence keys and its change
 * cursors (SPEC §4).
 *
 * Branded, so a string a person or an agent sent cannot be passed where the
 * id is meant: the compiler refuses it. One comes from `resolveDoc`, which
 * turns what a request names into the document it reaches, or from
 * `asDocId`, for an id this server already holds as one.
 */
export type DocId = string & { readonly __brand: "DocId" };

/**
 * An id read from somewhere that already holds it as a document's id: a
 * snapshot or a reference, a stored record or event, a trigger's path, an id
 * this server allocated. Never a request's own string: that goes through
 * `resolveDoc`.
 */
export function asDocId(id: string): DocId {
  return id as DocId;
}

/** `docs/{id}`. */
export function docRef(db: Firestore, id: DocId): DocumentReference {
  return db.collection("docs").doc(id);
}

/** `public/{id}`, the document's public mirror (`publicdoc.ts`). */
export function publicRef(db: Firestore, id: DocId): DocumentReference {
  return db.collection("public").doc(id);
}

/**
 * The registry: one record per address a document has had besides its id,
 * `{ docId, at, by, retired? }`, its current one included, kept for good.
 * Server-only (firestore.rules): who holds which name is the server's to say,
 * one answer at a time. `docs/{docId}.address` alone says which is current.
 */
export const ADDRESSES = "addresses";

/** `addresses/{address}`. */
export function addressRef(db: Firestore, address: string): DocumentReference {
  return db.collection(ADDRESSES).doc(address);
}

/** A document a request named, found: its id, its reference and the snapshot just read. */
export interface ResolvedDoc {
  id: DocId;
  ref: DocumentReference;
  snap: DocumentSnapshot;
  /**
   * The address the request named, when it was not the document's id: an
   * address it has now or had before. Absent when the request named the id.
   */
  alias?: string;
}

/**
 * A string Firestore can hold as a document's id: not empty, no `/`, not `.`
 * or `..`, not reserved (`__…__`), at most 1,500 bytes.
 *
 * Wider than `isValidDocId`, on purpose. That is the rule for an id a
 * publisher asks for; ids already held are wider. `uniqueDocId` adds a
 * seven-character suffix to a slug of up to sixty, `slugify` can cut a slug at a
 * hyphen, and the operator's `publish.mjs` takes any `--doc`. Each of those
 * documents must go on resolving.
 */
function isDocIdShaped(raw: unknown): raw is string {
  return (
    typeof raw === "string" &&
    raw.length > 0 &&
    !raw.includes("/") &&
    raw !== "." &&
    raw !== ".." &&
    !/^__.*__$/.test(raw) &&
    Buffer.byteLength(raw, "utf8") <= 1500
  );
}

/** A registry record its owner has retired: it stays the document's, and reaches nothing. */
function isRetired(data: Record<string, unknown> | undefined): boolean {
  return data?.retired !== undefined && data.retired !== null && data.retired !== false;
}

/** The document a registry record still reaches, or null: absent, retired or not naming one. */
function reachedBy(entry: DocumentSnapshot): DocId | null {
  if (!entry.exists) return null;
  const data = entry.data();
  if (isRetired(data)) return null;
  return isDocIdShaped(data?.docId) ? asDocId(data.docId) : null;
}

/**
 * The document a request names, or null when it names none: not an id at all,
 * no document holds it, or an address its owner retired. Every request that
 * takes a document from a person or an agent comes through here once, and uses
 * the `id` it returns, never its own string, from then on.
 *
 * Its id first, then the registry, read together in one round trip, so an
 * absent name and a document the caller may not read take the same time to
 * refuse. An address costs one more read, of the document it names.
 */
export async function resolveDoc(db: Firestore, raw: unknown): Promise<ResolvedDoc | null> {
  if (!isDocIdShaped(raw)) return null;
  const id = asDocId(raw);
  const ref = docRef(db, id);
  const [snap, entry] = await db.getAll(ref, addressRef(db, raw));
  if (snap.exists) return { id, ref, snap };
  const target = reachedBy(entry);
  if (target === null) return null;
  const targetRef = docRef(db, target);
  const targetSnap = await targetRef.get();
  return targetSnap.exists ? { id: target, ref: targetRef, snap: targetSnap, alias: raw } : null;
}

/**
 * The document whose id this is, and only that: never an address. For the
 * paths whose URLs name the id by design and are never linked to by address,
 * `/content`, `/thumb` and `/download`, and for an id this server handed out
 * itself, such as a list's cursor (SPEC §4).
 */
export async function resolveDocById(db: Firestore, raw: unknown): Promise<ResolvedDoc | null> {
  if (!isDocIdShaped(raw)) return null;
  const id = asDocId(raw);
  const ref = docRef(db, id);
  const snap = await ref.get();
  return snap.exists ? { id, ref, snap } : null;
}

/**
 * `resolveDoc`, reading one record under the document in the same round trip,
 * so the answer takes as long whether or not the document exists: `/unlock`
 * reads the caller's link grant this way. Reached by an address, the record is
 * read again beside the document the address names.
 */
export async function resolveDocWith(
  db: Firestore,
  raw: unknown,
  beside: (ref: DocumentReference) => DocumentReference,
): Promise<{ doc: ResolvedDoc; beside: DocumentSnapshot } | null> {
  if (!isDocIdShaped(raw)) return null;
  const id = asDocId(raw);
  const ref = docRef(db, id);
  const [snap, entry, besideSnap] = await db.getAll(ref, addressRef(db, raw), beside(ref));
  if (snap.exists) return { doc: { id, ref, snap }, beside: besideSnap };
  const target = reachedBy(entry);
  if (target === null) return null;
  const targetRef = docRef(db, target);
  const [targetSnap, targetBeside] = await db.getAll(targetRef, beside(targetRef));
  return targetSnap.exists ? { doc: { id: target, ref: targetRef, snap: targetSnap, alias: raw }, beside: targetBeside } : null;
}

// --- The address a link names ----------------------------------------------------

/** The address a document is reached at now: the one it was given, or its id. */
export function addressOf(id: DocId, data: unknown): string {
  const address = (data as { address?: unknown } | null | undefined)?.address;
  return typeof address === "string" && address.length > 0 ? address : id;
}

/**
 * What a link to a document is made from: a record already read, never a bare
 * id, so a link names the address the record says is current. A listing that
 * read the record carries the address it found (`{ id, address }`).
 */
export type DocRecord =
  | ResolvedDoc
  | { readonly id: DocId; readonly data: unknown }
  | { readonly id: string; readonly address: string };

/** The address a record says is current. */
export function recordAddress(record: DocRecord): string {
  if ("address" in record && typeof record.address === "string" && record.address) return record.address;
  if ("snap" in record) return addressOf(record.id, record.snap.data());
  if ("data" in record) return addressOf(record.id as DocId, record.data);
  return record.id;
}

/**
 * A record this server has just created: a new document is reached at its id
 * until its owner gives it another address.
 */
export function bornRecord(id: DocId): DocRecord {
  return { id, data: {} };
}

/**
 * Where a person opens a document: `/d/<address>`, a version if named, the key
 * when the caller reached it by one, and a thread on that version. What is
 * copied or sent out names the current address; links inside the app keep the
 * id, which always resolves first (SPEC §4, ADR 0048).
 */
export function docUrl(
  origin: string,
  record: DocRecord,
  opts: { version?: string | null; k?: string | null; threadId?: string | null } = {},
): string {
  const path = `${origin}/d/${encodeURIComponent(recordAddress(record))}` + (opts.version ? `/${encodeURIComponent(opts.version)}` : "");
  const query = opts.k ? `?k=${encodeURIComponent(opts.k)}` : "";
  const thread = opts.version && opts.threadId ? `#comment=${encodeURIComponent(opts.threadId)}` : "";
  return `${path}${query}${thread}`;
}

// --- Which names are free --------------------------------------------------------

/** A document holds at most this many addresses in its life, its id not counted (ADR 0048). */
export const MAX_ADDRESSES = 10;

/** How many addresses one account may check in a day (`POST /address`). */
export const ADDRESS_CHECKS_PER_DAY = 300;

/** What a caller is told once today's checks are spent, by `POST /address`, a move and a fork alike. */
export const ADDRESS_BUDGET_SPENT = `you have checked ${ADDRESS_CHECKS_PER_DAY} addresses today; try again tomorrow`;

/**
 * Names no document may move to: the `/docs` shortcuts in `firebase.json` and
 * every built-in catalogue item's id, so a deployment's own guides and
 * catalogue can always be published where they belong.
 * `functions/test/address-change.test.js` holds the list to `content/`.
 */
const RESERVED: ReadonlySet<string> = new Set([...reserved.shortcuts, ...reserved.catalogue]);

export function isReservedAddress(address: string): boolean {
  return RESERVED.has(address);
}

/** The part of a Storage bucket an address's claim uses, so a test can stand in for it. */
export interface ClaimBucket {
  file(name: string): {
    save(data: Buffer, options: Record<string, unknown>): Promise<unknown>;
    getMetadata(): Promise<[{ metadata?: Record<string, unknown> | null } | undefined, ...unknown[]]>;
  };
}

/** The claim object a name is held by, as a new document's id is (`claimDocument`). */
function claimKey(name: string): string {
  return `docs/${name}/claim`;
}

/**
 * Hold `address` for `id` in Storage, the one arbiter between this and a new
 * document wanting the same name: the claim a create writes, created only if
 * absent, naming the document in its metadata. True when this document holds
 * it, by this write or an earlier attempt of its own; false when another does.
 */
async function claimAddress(bucket: ClaimBucket, address: string, id: DocId): Promise<boolean> {
  const file = bucket.file(claimKey(address));
  try {
    await file.save(Buffer.alloc(0), {
      contentType: "text/plain",
      resumable: false,
      metadata: { metadata: { docId: id } },
      ...CREATE_ONLY,
    });
    return true;
  } catch (e) {
    if (!isPreconditionFailure(e)) throw e;
  }
  return (await claimHolder(bucket, address)) === id;
}

/**
 * Who holds a name's claim: the document its metadata names, "" for a claim
 * that names none (a new document's), or null when there is no claim.
 */
async function claimHolder(bucket: ClaimBucket, name: string): Promise<string | null> {
  try {
    const [meta] = await bucket.file(claimKey(name)).getMetadata();
    const docId = meta?.metadata?.docId;
    return typeof docId === "string" ? docId : "";
  } catch (e) {
    if ((e as { code?: unknown } | null)?.code === 404) return null;
    throw e;
  }
}

/** One of a document's addresses, as the registry holds it. */
interface Entry {
  address: string;
  retired: boolean;
  at: number;
}

/** Every address the registry holds for a document, oldest first. */
async function entriesOf(db: Firestore, id: DocId, tx?: Transaction): Promise<Entry[]> {
  const query = db.collection(ADDRESSES).where("docId", "==", id).limit(MAX_ADDRESSES * 5);
  const snap = tx ? await tx.get(query) : await query.get();
  return snap.docs
    .map((s) => {
      const at = (s.data()?.at as { toMillis?: () => number } | undefined)?.toMillis;
      return { address: s.id, retired: isRetired(s.data()), at: typeof at === "function" ? at.call(s.data()?.at) : 0 };
    })
    .sort((a, b) => a.at - b.at || a.address.localeCompare(b.address));
}

/** What an owner is told about a document's addresses: the current one, and every other it has had. */
export interface AddressState {
  address: string;
  aliases: Array<{ address: string; retired: boolean }>;
}

function stateOf(id: DocId, data: unknown, entries: readonly Entry[]): AddressState {
  const address = addressOf(id, data);
  return {
    address,
    aliases: entries.filter((e) => e.address !== address && e.address !== id).map((e) => ({ address: e.address, retired: e.retired })),
  };
}

/** A document's addresses, read now. */
export async function addressState(db: Firestore, id: DocId, data: unknown): Promise<AddressState> {
  return stateOf(id, data, await entriesOf(db, id));
}

// --- Refusals --------------------------------------------------------------------

/** Why an address was not changed or checked, with the status the endpoint answers. */
export interface AddressRefusal {
  ok: false;
  status: 400 | 403 | 404 | 409 | 429;
  error: string;
  /** A refused read: answered as an id that does not exist, a bare 404 (SPEC §1.4b). */
  unreadable?: true;
  /** Joins `error` in the body, as `{ trashed: true }` does for the Trash's 409. */
  detail?: Record<string, unknown>;
}

const refusal = (status: AddressRefusal["status"], error: string, detail?: Record<string, unknown>): AddressRefusal =>
  ({ ok: false, status, error, ...(detail ? { detail } : {}) });

export const NOT_FOUND: AddressRefusal = Object.freeze({ ok: false, status: 404, error: "not found", unreadable: true }) as AddressRefusal;
/** What a taken name is answered with, the same whoever holds it. */
export const TAKEN = "taken";
export const BAD_ADDRESS = "an address may use lowercase letters, digits and hyphens between them, up to 60 characters";
export const RESERVED_ADDRESS = "that address is reserved for the deployment's own pages";
export const OWNER_ONLY = "only its owner can change a document's address";
export const BUILT_IN_ADDRESS = "a built-in keeps its catalogue address";
export const TOO_MANY_ADDRESSES = `a document may have ${MAX_ADDRESSES} addresses besides its id; move it back to one it has had`;

/** True when an outcome of `changeAddress` or `retireAddress` is a refusal. */
export function isAddressRefusal(x: unknown): x is AddressRefusal {
  return typeof x === "object" && x !== null && (x as { ok?: unknown }).ok === false;
}

/**
 * Null for the document's owner. Anyone else is told 403 if they can read it
 * and the absent id's 404 if not, as every write refuses (SPEC §1.4b).
 */
async function refuseUnlessOwner(found: ResolvedDoc, caller: Principal): Promise<AddressRefusal | null> {
  const data = found.snap.data() as DocAclData;
  if (canManageSharing(data, caller.emailLower)) return null;
  const proof = await linkProofFor(found.ref, data, caller, null);
  return canRead(data, caller, proof) ? refusal(403, OWNER_ONLY) : NOT_FOUND;
}

/** A document filed in a platform folder keeps the address the catalogue gave it (SPEC §26). */
async function isBuiltIn(db: Firestore, data: Record<string, unknown>): Promise<boolean> {
  return (await platformRootOf(db, typeof data.folderId === "string" ? data.folderId : null, { trashedToo: true })) !== null;
}

/** The refusals every change of a document's addresses shares: owner, the Trash and expiry, a built-in. */
async function refuseChange(db: Firestore, found: ResolvedDoc, caller: Principal): Promise<AddressRefusal | null> {
  const owner = await refuseUnlessOwner(found, caller);
  if (owner) return owner;
  const data = found.snap.data() ?? {};
  const frozen = frozenWrite(data as DocAclData, Date.now());
  if (frozen) return refusal(409, frozen.error, frozen);
  if (await isBuiltIn(db, data)) return refusal(409, BUILT_IN_ADDRESS);
  return null;
}

// --- Changing it -----------------------------------------------------------------

export interface ChangeInput {
  db: Firestore;
  bucket: ClaimBucket;
  caller: Principal;
  actor: Actor;
  /** The document, as `resolveDoc` found it from whatever the request named. */
  found: ResolvedDoc;
  /** The address asked for; the document's own id moves it back there. */
  address: unknown;
}

/**
 * Move a document to another address, its owner's act alone (SPEC §4, ADR 0048).
 *
 * The name is held in Storage first, as a new document's id is, so a create
 * and a move racing for one name cannot both have it; then one transaction
 * checks that no record, tombstone or other document's registry entry holds
 * it, records the address in the registry, makes it current and logs
 * `doc.addressed` for the people who see sharing change. The public mirror
 * follows. Every address it had before keeps reaching it until retired.
 *
 * Idempotent by state: asked for the address it already has, it answers what
 * it has and writes nothing. Its own id moves it back there, with no record:
 * the id always reaches it first.
 *
 * Cheap refusals come before the claim, so a name refused for the cap or for
 * being taken is not held for nothing. A claim left by a move refused after
 * it stays the document's: nothing stored is deleted on a refusal.
 */
export async function changeAddress(input: ChangeInput): Promise<AddressState | AddressRefusal> {
  const { db, bucket, caller, actor, found } = input;
  const id = found.id;
  const refused = await refuseChange(db, found, caller);
  if (refused) return refused;
  const wanted = typeof input.address === "string" ? input.address : "";
  if (wanted !== id && !isValidDocId(wanted)) return refusal(400, BAD_ADDRESS);
  if (wanted !== id && isReservedAddress(wanted)) return refusal(400, RESERVED_ADDRESS);
  const before = found.snap.data() ?? {};
  if (wanted === addressOf(id, before)) return addressState(db, id, before);
  // Reaching for a name is a check, whatever it finds: a move refused as taken
  // tells as much as POST /address does, so it spends from the same budget,
  // or the budget would bound nothing (SPEC §4, ADR 0048).
  if (wanted !== id && !(await spendAddressCheck(db, caller.uid))) return refusal(429, ADDRESS_BUDGET_SPENT);

  if (wanted !== id) {
    const [held, entry] = await Promise.all([docRef(db, asDocId(wanted)).get(), addressRef(db, wanted).get()]);
    if (held.exists || (entry.exists && entry.data()?.docId !== id)) return refusal(409, TAKEN);
    if (!entry.exists && (await entriesOf(db, id)).length >= MAX_ADDRESSES) return refusal(400, TOO_MANY_ADDRESSES);
    if (!(await claimAddress(bucket, wanted, id))) return refusal(409, TAKEN);
  }

  const outcome = await db.runTransaction(async (tx): Promise<AddressRefusal | { changed: boolean }> => {
    const snap = await tx.get(found.ref);
    const held = wanted === id ? null : await tx.get(docRef(db, asDocId(wanted)));
    const entry = wanted === id ? null : await tx.get(addressRef(db, wanted));
    const entries = await entriesOf(db, id, tx);
    const data = snap.data();
    if (!snap.exists || !data || isPurged(data)) return NOT_FOUND;
    if (!canManageSharing(data as DocAclData, caller.emailLower)) return refusal(403, OWNER_ONLY);
    const frozen = frozenWrite(data as DocAclData, Date.now());
    if (frozen) return refusal(409, frozen.error, frozen);
    // Where it is filed is what makes it a built-in, decided above; filed
    // somewhere else since, that decision is stale.
    if ((data.folderId ?? null) !== (before.folderId ?? null)) return refusal(409, "the document moved while its address was changing; try again");
    if (held?.exists || (entry?.exists && entry.data()?.docId !== id)) return refusal(409, TAKEN);
    const from = addressOf(id, data);
    if (from === wanted) return { changed: false };
    if (wanted !== id && !entry?.exists && entries.length >= MAX_ADDRESSES) return refusal(400, TOO_MANY_ADDRESSES);

    const record = { docId: id, at: FieldValue.serverTimestamp(), by: caller.uid };
    // The address being left keeps reaching it. Every address is recorded
    // when it is taken, so this finds one; an address set by hand would not.
    if (from !== id && !entries.some((e) => e.address === from)) tx.set(addressRef(db, from), record);
    if (wanted !== id) {
      if (!entry?.exists) tx.create(addressRef(db, wanted), record);
      // Moving back to an address it retired makes it reach the document again.
      else if (isRetired(entry.data())) tx.update(addressRef(db, wanted), { retired: FieldValue.delete() });
    }
    tx.update(found.ref, { address: wanted === id ? FieldValue.delete() : wanted });
    // For the people who see sharing change, as a visibility change is: an
    // address says who can reach the document as much as a level does.
    addEvent(tx, found.ref, { type: "doc.addressed", audience: "editors", actor: eventActor(actor), data: { from, to: wanted } });
    return { changed: true };
  });
  if (isAddressRefusal(outcome)) return outcome;
  // A public document's address is in its world-readable mirror.
  if (outcome.changed) await syncPublicProjection(db, id);
  return addressState(db, id, (await found.ref.get()).data());
}

/**
 * Stop an old address reaching the document, its owner's act alone. It stays
 * the document's for good, so nobody else can take it, and answers like an
 * absent id from now on. The current address cannot be retired: move first.
 * Retiring one already retired changes nothing.
 */
export async function retireAddress(input: {
  db: Firestore;
  caller: Principal;
  found: ResolvedDoc;
  retire: unknown;
}): Promise<AddressState | AddressRefusal> {
  const { db, caller, found } = input;
  const id = found.id;
  const refused = await refuseChange(db, found, caller);
  if (refused) return refused;
  const old = typeof input.retire === "string" ? input.retire : "";
  if (!old) return refusal(400, "retire names one of the document's old addresses");
  if (old === id) return refusal(400, "a document's own id always reaches it, and is not an address to retire");
  const entryRef = addressRef(db, old);
  const outcome = await db.runTransaction(async (tx): Promise<AddressRefusal | null> => {
    const snap = await tx.get(found.ref);
    const entry = await tx.get(entryRef);
    const data = snap.data();
    if (!snap.exists || !data || isPurged(data)) return NOT_FOUND;
    if (!canManageSharing(data as DocAclData, caller.emailLower)) return refusal(403, OWNER_ONLY);
    if (!entry.exists || entry.data()?.docId !== id) return refusal(400, `${old} is not one of this document's addresses`);
    if (addressOf(id, data) === old) return refusal(400, "that is its current address: move it to another first, then retire this one");
    if (!isRetired(entry.data())) tx.update(entryRef, { retired: FieldValue.serverTimestamp() });
    return null;
  });
  if (outcome) return outcome;
  return addressState(db, id, (await found.ref.get()).data());
}

// --- Checking one ----------------------------------------------------------------

export type AddressStatus = "available" | "taken" | "yours" | "reserved" | "invalid";

export interface AddressCheck {
  status: AddressStatus;
  /** With `yours`: whether it is one its owner retired. */
  retired?: boolean;
  /** A free address close to the one asked about, when that one cannot be had. */
  suggestion?: string;
}

/** Nobody holds the name: no record, no registry entry, no claim. Reserved names are never free. */
async function isFree(db: Firestore, bucket: ClaimBucket, name: string): Promise<boolean> {
  if (!isValidDocId(name) || isReservedAddress(name)) return false;
  const [held, entry] = await Promise.all([docRef(db, asDocId(name)).get(), addressRef(db, name).get()]);
  if (held.exists || entry.exists) return false;
  return (await claimHolder(bucket, name)) === null;
}

/**
 * A free address close to `asked`: its slug when that differs and is free,
 * else the slug with six random characters, as a taken id is given (SPEC §4).
 * Random rather than counted, so a suggestion says nothing about how many
 * near names are taken.
 */
async function suggestNear(db: Firestore, bucket: ClaimBucket, asked: string): Promise<string | undefined> {
  const slug = slugify(asked);
  if (slug !== asked && (await isFree(db, bucket, slug))) return slug;
  const stem = slug.slice(0, 53).replace(/-+$/, "") || "untitled";
  for (let i = 0; i < 3; i++) {
    const candidate = `${stem}-${randomSuffix()}`;
    if (await isFree(db, bucket, candidate)) return candidate;
  }
  return undefined;
}

/**
 * What one address is to the caller, for the check while an owner types
 * (`POST /address`, SPEC §4). `id`, when given, is a document the caller owns,
 * already checked: its own addresses and its id answer `yours`. Whether a
 * name is taken is learnable this way, within the daily budget, by the owner
 * of the product's choice (ADR 0048, threat model).
 */
export async function assessAddress(
  db: Firestore,
  bucket: ClaimBucket,
  candidate: unknown,
  id: DocId | null,
): Promise<AddressCheck> {
  const asked = typeof candidate === "string" ? candidate : "";
  const withSuggestion = async (status: AddressStatus): Promise<AddressCheck> => {
    const suggestion = asked ? await suggestNear(db, bucket, asked) : undefined;
    return suggestion ? { status, suggestion } : { status };
  };
  if (id !== null && asked === id) return { status: "yours", retired: false };
  if (!isValidDocId(asked)) return withSuggestion("invalid");
  if (isReservedAddress(asked)) return withSuggestion("reserved");
  const [held, entry] = await Promise.all([docRef(db, asDocId(asked)).get(), addressRef(db, asked).get()]);
  if (id !== null && entry.exists && entry.data()?.docId === id) return { status: "yours", retired: isRetired(entry.data()) };
  if (held.exists || entry.exists) return withSuggestion("taken");
  const holder = await claimHolder(bucket, asked);
  // A claim of this document's own, left by a move refused after it, is its to take.
  if (holder !== null && !(id !== null && holder === id)) return withSuggestion("taken");
  return { status: "available" };
}

/**
 * Count one check against the caller's daily budget, on their account record
 * (`users/{uid}.addressChecks: { day, n }`), which the rules keep out of the
 * client's reach. False once today's are spent. An abuse quota like
 * `verifyTargets`' daily record, not a traffic rate limiter (SPEC §4, §14).
 */
export async function spendAddressCheck(db: Firestore, uid: string, nowMs: number = Date.now()): Promise<boolean> {
  const ref = db.collection("users").doc(uid);
  const day = new Date(nowMs).toISOString().slice(0, 10);
  return db.runTransaction(async (tx) => {
    const had = (await tx.get(ref)).data()?.addressChecks as { day?: unknown; n?: unknown } | undefined;
    const n = had?.day === day && typeof had.n === "number" ? had.n : 0;
    if (n >= ADDRESS_CHECKS_PER_DAY) return false;
    tx.set(ref, { addressChecks: { day, n: n + 1 } }, { merge: true });
    return true;
  });
}

/**
 * `POST /address`: `{ candidate, id? }` checks one address within the budget;
 * `{ id }` alone answers a document's addresses to its owner. Answers a status
 * and body, which the handler sends as they are.
 */
export async function serveAddressCheck(input: {
  db: Firestore;
  bucket: ClaimBucket;
  caller: Principal;
  body: { candidate?: unknown; id?: unknown } | null;
}): Promise<{ status: number; body?: unknown }> {
  const { db, bucket, caller, body } = input;
  const hasCandidate = body?.candidate !== undefined;
  const hasId = body?.id !== undefined;
  if (!hasCandidate && !hasId) return { status: 400, body: { error: "send candidate, id or both" } };
  let found: ResolvedDoc | null = null;
  if (hasId) {
    found = await resolveDoc(db, body?.id);
    if (!found) return { status: 404 };
    const refused = await refuseUnlessOwner(found, caller);
    if (refused) return refused.unreadable ? { status: 404 } : { status: refused.status, body: { error: refused.error } };
  }
  if (!hasCandidate) return { status: 200, body: await addressState(db, found!.id, found!.snap.data()) };
  if (!(await spendAddressCheck(db, caller.uid))) {
    return { status: 429, body: { error: ADDRESS_BUDGET_SPENT } };
  }
  return { status: 200, body: await assessAddress(db, bucket, body?.candidate, found ? found.id : null) };
}

/** The status and body an address refusal is answered with: a refused read is a bare 404. */
export function refusalResponse(r: AddressRefusal): { status: number; body?: unknown } {
  return r.unreadable ? { status: 404 } : { status: r.status, body: { error: r.error, ...(r.detail ?? {}) } };
}

