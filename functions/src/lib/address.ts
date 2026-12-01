// SPDX-License-Identifier: Apache-2.0
// Where a document id from a request becomes the document's own id, and where references to its records are made (SPEC §4).

import type { DocumentReference, DocumentSnapshot, Firestore } from "firebase-admin/firestore";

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

/** A document a request named, found: its id, its reference and the snapshot just read. */
export interface ResolvedDoc {
  id: DocId;
  ref: DocumentReference;
  snap: DocumentSnapshot;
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

/**
 * The document a request names, or null when it names none: not an id at all,
 * or no document holds it. Every request that takes a document's id from a
 * person or an agent comes through here once, and uses the `id` it returns,
 * never its own string, from then on.
 *
 * Today it reads `docs/{raw}` and nothing else. The document's other
 * addresses will be a second lookup, `addresses/{raw}`, read in the same
 * round trip, so that an absent id and a document the caller may not read
 * still take the same time to refuse.
 */
export async function resolveDoc(db: Firestore, raw: unknown): Promise<ResolvedDoc | null> {
  if (!isDocIdShaped(raw)) return null;
  const id = asDocId(raw);
  const ref = docRef(db, id);
  const snap = await ref.get();
  return snap.exists ? { id, ref, snap } : null;
}

/**
 * `resolveDoc`, reading one record under the document in the same round trip,
 * so the answer takes as long whether or not the document exists: `/unlock`
 * reads the caller's link grant this way.
 */
export async function resolveDocWith(
  db: Firestore,
  raw: unknown,
  beside: (ref: DocumentReference) => DocumentReference,
): Promise<{ doc: ResolvedDoc; beside: DocumentSnapshot } | null> {
  if (!isDocIdShaped(raw)) return null;
  const id = asDocId(raw);
  const ref = docRef(db, id);
  const [snap, besideSnap] = await db.getAll(ref, beside(ref));
  return snap.exists ? { doc: { id, ref, snap }, beside: besideSnap } : null;
}
