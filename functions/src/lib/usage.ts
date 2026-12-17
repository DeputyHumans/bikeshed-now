// SPDX-License-Identifier: Apache-2.0
// What one account holds: how much, how large, who can read it and how much it is read (SPEC §19).

import type * as admin from "firebase-admin";
import { canManageSharing, expiryMs, isExpired, isTrashed, isUnpublished, visibilityOf, type DocAclData, type FolderAclData } from "./acl";
import { asDocId, docUrl, recordAddress } from "./address";
import { liveReach, widest } from "./audience";
import { kindOf, SPACE_NAME } from "./folders";
import { documentSizes, type SizeBucket } from "./storage";
import { publicOrigin } from "../config";

type Db = admin.firestore.Firestore;
type Snap = admin.firestore.QueryDocumentSnapshot;

/**
 * Counted when somebody asks, and kept nowhere. A running total on the account
 * would be one more field for a publish, a fork, a draft, a withdrawal and a
 * purge to keep in step, to save a listing nobody waits on often.
 */

/** How many documents are named as the largest. */
export const LARGEST_SHOWN = 10;

/** Documents measured at once: each is a Storage listing, a count and a read. */
const AT_ONCE = 20;

/**
 * When to stop starting on another document. Hosting cuts a response at 60 s,
 * and an answer that says it is partial is worth more than none.
 */
const BUDGET_MS = 40_000;

export interface Usage {
  /** What is the account's own and not in the Trash. `versions` is of the documents measured. */
  owned: { documents: number; templates: number; designs: number; folders: number; versions: number };
  /**
   * In bytes. `stored` is everything kept for the documents: every version's
   * files once, drafts, covers, readings. `current` is the current versions
   * alone. `complete` is false when time ran out, and then `measured` of `of`
   * documents, the Trash's among them, are in every measured number.
   */
  sizes: { stored: number; current: number; complete: boolean; measured: number; of: number };
  /** Each item in exactly one, by its widest audience; `withEndDate` is of them all. */
  readableBy: { onlyYou: number; people: number; unlisted: number; public: number; withEndDate: number };
  /** Totals alone: who read what is each document's own, for its editors. */
  reading: { views: number; ms: number; agentReads: number };
  largest: { id: string; title: string; space: string; bytes: number; versions: number; address: string; url?: string }[];
  trash: { items: number; folders: number; bytes: number };
  sharedWithYou: { documents: number; folders: number };
}

interface Measure {
  stored: number;
  current: number;
  versions: number;
}

async function measure(snap: Snap, bucket: SizeBucket): Promise<Measure> {
  const id = asDocId(snap.id);
  const versionId = snap.data().currentVersion;
  const versions = snap.ref.collection("versions");
  const [count, current] = await Promise.all([
    versions.count().get(),
    typeof versionId === "string" && versionId ? versions.doc(versionId).get() : null,
  ]);
  const record = current?.data();
  const sizes = await documentSizes(id, current && record ? { versionId: current.id, record } : null, bucket);
  return { ...sizes, versions: count.data().count };
}

/** Each document's measure, until the time runs out: what it has not reached by then is not in the answer. */
async function measureAll(docs: Snap[], bucket: SizeBucket, now: () => number, until: number): Promise<Map<string, Measure>> {
  const out = new Map<string, Measure>();
  let next = 0;
  const worker = async () => {
    while (next < docs.length && now() < until) {
      const doc = docs[next++];
      try {
        out.set(doc.id, await measure(doc, bucket));
      } catch (e) {
        next = docs.length; // the answer has failed, so the other workers stop too
        console.error(`usage: ${doc.id} could not be measured:`, (e as Error)?.message ?? e);
        throw new Error("what you store could not be measured just now: try again in a minute");
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, docs.length) }, worker));
  return out;
}

/**
 * The records of the folders these documents are filed in, from those already
 * read. One the caller is not a member of is read by itself: its link or
 * public level opens their document all the same.
 */
async function homesOf(db: Db, docs: Snap[], known: Snap[]): Promise<Map<string, FolderAclData>> {
  const homes = new Map(known.map((f) => [f.id, f.data() as FolderAclData]));
  const missing = [...new Set(docs.map((d) => d.data().folderId))].filter((id): id is string => typeof id === "string" && id !== "" && !homes.has(id));
  if (missing.length > 0) {
    const folders = db.collection("folders");
    for (const f of await db.getAll(...missing.map((id) => folders.doc(id)))) if (f.exists) homes.set(f.id, f.data() as FolderAclData);
  }
  return homes;
}

/** The one group an item is in: what the Share panel would say is the most people who can read it. */
function groupOf(data: DocAclData, owner: string, home: FolderAclData | undefined, nowMs: number): "onlyYou" | "people" | "unlisted" | "public" {
  // Past its date, or a copy of a template not published yet: its owner's alone, whatever its level says (SPEC §17, §26).
  if (isExpired(data, nowMs) || isUnpublished(data)) return "onlyYou";
  const open = widest(visibilityOf(data), { throughFolders: liveReach(home, nowMs) }).alsoReadableBy;
  if (open === "anyone with the link") return "unlisted";
  if (open) return "public";
  return Array.isArray(data.members) && data.members.some((m) => m !== owner) ? "people" : "onlyYou";
}

const amount = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);
const sum = (values: number[]): number => values.reduce((n, v) => n + v, 0);

/**
 * Everything the caller is a member of, split by whose it is. An owner is
 * always a member, of what is in the Trash too (SPEC §4), and is named by
 * address: a document an operator published records no owner uid.
 */
export async function usageOf(
  db: Db,
  caller: { emailLower: string },
  { bucket, now = Date.now, budgetMs = BUDGET_MS }: { bucket: SizeBucket; now?: () => number; budgetMs?: number },
): Promise<Usage> {
  const until = now() + budgetMs;
  const mine = (s: Snap) => canManageSharing(s.data() as DocAclData, caller.emailLower);
  const live = (s: Snap) => !isTrashed(s.data());
  const [docs, folders] = await Promise.all(
    ["docs", "folders"].map(async (name) => (await db.collection(name).where("members", "array-contains", caller.emailLower).get()).docs),
  );

  const own = docs.filter(mine);
  const items = own.filter(live);
  const gone = own.filter((d) => !live(d));
  const ownFolders = folders.filter(mine);
  const [homes, measures] = await Promise.all([
    homesOf(db, items, folders),
    // What is in use first, so a partial answer leaves out the Trash before anything else.
    measureAll([...items, ...gone], bucket, now, until),
  ]);

  const of = (kind: ReturnType<typeof kindOf>) => items.filter((d) => kindOf(d.data()) === kind).length;
  const measured = items.flatMap((d) => {
    const m = measures.get(d.id);
    return m ? [{ doc: d, ...m }] : [];
  });
  const nowMs = Date.now();
  const readableBy = { onlyYou: 0, people: 0, unlisted: 0, public: 0, withEndDate: 0 };
  for (const d of items) {
    const data = d.data() as DocAclData;
    readableBy[groupOf(data, caller.emailLower, homes.get(String(data.folderId ?? "")), nowMs)] += 1;
    if (expiryMs(data) !== null && !isExpired(data, nowMs)) readableBy.withEndDate += 1;
  }
  const kept = (field: string) => sum(items.map((d) => amount((d.data().stats as Record<string, unknown> | undefined)?.[field])));
  const origin = publicOrigin();

  return {
    owned: {
      documents: of("document"),
      templates: of("template"),
      designs: of("design"),
      folders: ownFolders.filter(live).length,
      versions: sum(measured.map((m) => m.versions)),
    },
    sizes: {
      stored: sum(measured.map((m) => m.stored)),
      current: sum(measured.map((m) => m.current)),
      complete: measures.size === own.length,
      measured: measures.size,
      of: own.length,
    },
    readableBy,
    reading: { views: kept("views"), ms: kept("totalMs"), agentReads: kept("apiReads") },
    largest: measured
      .sort((a, b) => b.stored - a.stored)
      .slice(0, LARGEST_SHOWN)
      .map(({ doc, stored, versions }) => {
        const data = doc.data();
        const record = { id: asDocId(doc.id), data };
        return {
          id: doc.id,
          title: String(data.title ?? doc.id),
          space: SPACE_NAME[kindOf(data)],
          bytes: stored,
          versions,
          address: recordAddress(record),
          ...(origin ? { url: docUrl(origin, record) } : {}),
        };
      }),
    trash: {
      items: gone.length,
      folders: ownFolders.filter((f) => !live(f)).length,
      bytes: sum(gone.map((d) => measures.get(d.id)?.stored ?? 0)),
    },
    sharedWithYou: {
      documents: docs.filter((d) => !mine(d) && live(d) && !isExpired(d.data() as DocAclData, nowMs)).length,
      folders: folders.filter((f) => !mine(f) && live(f)).length,
    },
  };
}
