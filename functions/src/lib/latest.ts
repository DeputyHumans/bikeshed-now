// SPDX-License-Identifier: Apache-2.0
// The current version, summarized on its document: when, by whom, through what, how it arrived and how long it is (SPEC §4, §17).

import { readFacets, type DesignFacets } from "./design/facets";
import * as admin from "firebase-admin";
import type { Timestamp } from "firebase-admin/firestore";
import { bucketName } from "../config";
import { WORDS_SCAN_CHARS, countWords } from "./head";
import { safeRelPath } from "./http";
import { originOf } from "./versions";
import { versionObjectKey } from "./storage";
import { docRef as docRefOf, type DocId } from "./address";
import { readSwatch, type DesignSwatch } from "./design/vocabulary";

type Db = admin.firestore.Firestore;
type Data = Record<string, unknown>;

/**
 * Why a summary, and why written here
 * -----------------------------------
 * A workspace card says when a document was last updated, by whom, through
 * what and how long it takes to read, and a card cannot read the version it
 * describes: the list is one query over documents. `updatedAt` is no answer,
 * because renaming, re-sharing, trust and every folder recompute move it too.
 *
 * So the document carries `latest`, a summary of its current version, and the
 * version-write trigger keeps it: every way a version is made (the browser,
 * the CLI, an agent, a fork, the operator scripts) writes a version record, so
 * one place sees them all, and a withdrawal, which deletes one, moves the
 * summary back to whatever is current. It is written only while that version
 * is current, read inside the transaction, so it can lag a publish by a moment
 * but never names a version that is not the head.
 *
 * The word count needs the version's bytes, which only Storage has; it is
 * counted once, here, and kept on the version too, for the Details sheet of a
 * version that is no longer current.
 */
interface Latest {
  version: string;
  at: Timestamp | null;
  byEmail: string | null;
  channel: string;
  via?: string;
  origin: "upload" | "edit" | "fork" | null;
  words?: number;
  /** What the version says it is (lib/describe.ts): a template's card reads it here, with no bytes. */
  description?: string;
  /** A design's colours and heading family, as its version recorded them: a picker draws it from here (§25). */
  swatch?: DesignSwatch;
  /** And what a picker filters it by, and what its Purpose says, as the version recorded them. */
  facets?: DesignFacets;
  purpose?: string;
}

/** The summary of one version, as its record says. */
function latestOf(versionId: string, v: Data): Latest {
  const by = v.publishedBy as { channel?: unknown; via?: unknown } | undefined;
  const design = v.design as { swatch?: unknown; facets?: unknown; purpose?: unknown } | undefined;
  const swatch = readSwatch(design?.swatch);
  const facets = readFacets(design?.facets);
  const purpose = typeof design?.purpose === "string" && design.purpose ? design.purpose.slice(0, 300) : null;
  return {
    version: versionId,
    at: (v.publishedAt as Timestamp | undefined) ?? null,
    byEmail: typeof v.publishedByEmail === "string" ? v.publishedByEmail : null,
    channel: typeof by?.channel === "string" ? by.channel : "web",
    ...(typeof by?.via === "string" && by.via ? { via: by.via } : {}),
    origin: originOf(v),
    ...(typeof v.words === "number" ? { words: v.words } : {}),
    ...(typeof v.description === "string" && v.description ? { description: v.description } : {}),
    // Only a design system's version records a design, so only a design's summary has a swatch.
    ...(swatch ? { swatch } : {}),
    ...(facets ? { facets } : {}),
    ...(purpose ? { purpose } : {}),
  };
}

function sameLatest(a: unknown, b: Latest): boolean {
  if (!a || typeof a !== "object") return false;
  const x = a as Partial<Latest>;
  const millis = (t: unknown) => (t && typeof (t as Timestamp).toMillis === "function" ? (t as Timestamp).toMillis() : null);
  return (
    x.version === b.version &&
    millis(x.at) === millis(b.at) &&
    (x.byEmail ?? null) === b.byEmail &&
    x.channel === b.channel &&
    (x.via ?? undefined) === b.via &&
    (x.origin ?? null) === b.origin &&
    (x.words ?? undefined) === b.words &&
    (x.description ?? undefined) === b.description &&
    JSON.stringify(readSwatch(x.swatch)) === JSON.stringify(b.swatch ?? null) &&
    JSON.stringify(readFacets(x.facets)) === JSON.stringify(b.facets ?? null) &&
    (x.purpose ?? undefined) === b.purpose
  );
}

/**
 * When the current version was published and how long it is, as every reader
 * is told it: from `latest` while it names the head, else the record's own
 * time, which a rename also moves, for a document not summarized yet or in
 * the moment between a publish and its summary.
 */
export function summaryOf(data: Data): { at: Timestamp | null; words: number | null } {
  const latest = data.latest as { version?: unknown; at?: Timestamp | null; words?: unknown } | undefined;
  const current = latest && latest.version === data.currentVersion ? latest : undefined;
  return {
    at: current?.at ?? (data.updatedAt as Timestamp | undefined) ?? (data.createdAt as Timestamp | undefined) ?? null,
    words: typeof current?.words === "number" ? current.words : null,
  };
}

/**
 * The version's entry, read from Storage as far as a count reads and counted;
 * null when it cannot be read. A ranged read, since an entry may be as large
 * as a bundle and only its first WORDS_SCAN_CHARS are counted.
 */
async function countEntryWords(docId: DocId, versionId: string, v: Data): Promise<number | null> {
  const entry = safeRelPath(typeof v.entry === "string" ? v.entry : "index.html");
  if (!entry) return null;
  const key = versionObjectKey(docId, versionId, v, entry);
  if (!key) return null;
  const file = admin.storage().bucket(bucketName()).file(key);
  try {
    const [bytes] = await file.download({ start: 0, end: WORDS_SCAN_CHARS - 1, validation: false });
    return countWords(bytes.toString("utf8"));
  } catch (err) {
    const code = (err as { code?: unknown }).code;
    if (code === 404) return null;
    // A range on an empty object is unsatisfiable: it has no words.
    if (code === 416) return 0;
    throw err;
  }
}

/**
 * Count a version written without its words, and bring its document's summary
 * to the version that is current now. Idempotent: a redelivered or repeated
 * call finds the words and the summary already in place and writes nothing.
 * Returns the document as it was read when the summary moved, so the caller
 * can bring its public mirror in line, and null when nothing moved.
 */
export async function refreshLatest(db: Db, docId: DocId, versionId: string, after: Data | undefined): Promise<Data | null> {
  const docRef = docRefOf(db, docId);
  let version = after;
  if (version && typeof version.words !== "number") {
    const words = await countEntryWords(docId, versionId, version);
    if (words !== null) {
      try {
        await docRef.collection("versions").doc(versionId).update({ words });
        version = { ...version, words };
      } catch (err) {
        // Withdrawn while it was being counted: nothing to summarize.
        if ((err as { code?: unknown }).code === 5) return null;
        throw err;
      }
    }
  }

  return db.runTransaction(async (tx) => {
    const doc = await tx.get(docRef);
    const data = doc.data();
    const current = data?.currentVersion;
    if (!data || typeof current !== "string" || !current) return null;
    const record = current === versionId && version ? version : (await tx.get(docRef.collection("versions").doc(current))).data();
    if (!record) return null;
    const next = latestOf(current, record);
    if (sameLatest(data.latest, next)) return null;
    tx.update(docRef, { latest: next });
    return data;
  });
}
