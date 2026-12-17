// SPDX-License-Identifier: Apache-2.0
// The breaker, and a folder gone from GitHub: when GitHub's deletions wait for whoever manages a mapping, and what their two answers do (SPEC §27).

/**
 * A push that would remove many of a mapping's documents at once trips the
 * breaker (`trips`, lib/github/inbound.ts): nothing of it goes to the Trash,
 * and the mapping pauses `deletes`, keeping how many, the head that removed
 * them, the first 50 of them in path order, and `tree`, the SHA git names
 * the mapping's folder by on the branch then, which changes with anything
 * GitHub changes beneath it and with nothing elsewhere. Only its two ops end
 * that pause (lib/github/mappings.ts): no other pause takes its place, and
 * neither counts a removal held `removed-on-github`, which only its owner can
 * put in the Trash. Put them in the Trash leaves `allowDeletes`, and Put them
 * back on GitHub leaves `putBack`, each with the count and the tree. A pass
 * that reads the folder as that tree acts on it, while the deletions are no
 * more than its count: Put them in the Trash trashes them, and is cleared
 * once none of them waits for a later loop; Put them back on GitHub lets each
 * record of them go of its files, so the send adds them again, and is
 * cleared. Commits elsewhere in the repository, Bikeshed's own for another
 * folder among them, leave an answer standing. Once GitHub has changed the
 * folder, which may have removed others, either is spent, and the breaker
 * weighs every deletion afresh: it trips again if they still trip it, and
 * otherwise they go ahead as any would. More than either count asks again.
 *
 * Small pushes one after another add up. Each deletion about to go ahead is
 * first written on the mapping, in `removals`, the document with when, so a
 * pass that stops or plans it again counts it once; a day later it counts no
 * more (`tripsOverDay`). A push that brings the day's to more than five, and
 * to a fifth of what the folder held before them, trips like one that removed
 * them at once, and `deletes.earlier` says how many already went. Put them in
 * the Trash starts the count again. Put them back on GitHub doesn't: what went
 * before it still went.
 *
 * A mapping whose path on the branch is no longer a folder, gone or now a
 * file, while its records name files beneath it, pauses `path-gone` instead,
 * before anything of it is planned, so none of its documents is read as
 * removed. Each pass reads its path again, and resumes it once the folder is
 * back. Put them back on GitHub resumes it too, leaving `putBack` with
 * `every`, and the next pass that reads the branch, while the folder is still
 * gone there, lets every record of it go of its files before it decides
 * anything, so the send adds them all again. A folder back on GitHub by then
 * lets nothing go, and comes home as it is now. A path no record names files
 * beneath, a fresh mapping's, is neither. A record whose document GitHub
 * moved out of the folder, into another mapping of the same owner, keeps its
 * place there (`moved`): it was moved, never removed, so it names nothing of
 * the folder, and Put back leaves it as it is for the plan to follow (rulings
 * R85, 5a-R15). Records are only ever written under the lease, so no op races
 * a pass's own writes to them.
 */

import type { DocumentData, Firestore } from "firebase-admin/firestore";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { trips } from "./inbound";
import { connectionRef, ours, type LeaseRun } from "./lease";
import { LeaseLost, type ItemRecord, type Listed, type SendHooks } from "./send";

/** The most removed documents a `deletes` pause lists. */
export const DELETES_LISTED = 50;
/** Records changed per transaction. */
const CHUNK = 100;
const DELETE = FieldValue.delete();

/** What a pass does with a mapping's planned deletions: put them in the Trash, pause and ask, or put them back on GitHub. */
export type Verdict = "trash" | "trip" | "putBack";

/** How long a removal counts towards the next. */
export const DAY_MS = 24 * 60 * 60 * 1000;

/** The documents GitHub removed from a mapping in the day before `now`, each with when, from its `removals`. */
export function removalsOf(mapping: DocumentData, now: number): Map<string, number> {
  const kept = mapping.removals;
  if (kept === null || typeof kept !== "object") return new Map();
  return new Map(Object.entries(kept as Record<string, unknown>).filter((e): e is [string, number] => typeof e[1] === "number" && e[1] > now - DAY_MS));
}

/** How many of them are beside the ones planned now. */
export const earlierOf = (mapping: DocumentData, planned: ReadonlySet<string>, now: number) => [...removalsOf(mapping, now).keys()].filter((docId) => !planned.has(docId)).length;

/** Whether `count` deletions after `earlier` in the day are too many: more than five, and a fifth of what was there before them all. */
const tripsOverDay = (count: number, earlier: number, live: number) => count > 0 && earlier > 0 && count + earlier > 5 && (count + earlier) * 5 >= live + earlier;

/** The count a person's answer allowed, or null for none. */
const countOf = (v: unknown): number | null => {
  const count = (v as { count?: unknown } | null | undefined)?.count;
  return typeof count === "number" && Number.isSafeInteger(count) && count >= 0 ? count : null;
};

/**
 * The verdict on `count` planned deletions among `live` documents with a
 * record, the mapping's folder read as `tree`: with the folder as a person
 * answered about it, put back after Put them back on GitHub, or trashed after
 * Put them in the Trash, while no more than its count, and otherwise asked
 * again; changed since, or with no answer, trashed unless the breaker trips,
 * on them alone or with the `earlier` ones of the last day.
 */
export function verdict(count: number, live: number, mapping: DocumentData, tree: string | undefined, earlier = 0): Verdict {
  if (answers(mapping.putBack, tree)) return count <= countOf(mapping.putBack)! ? "putBack" : "trip";
  if (answers(mapping.allowDeletes, tree)) return count <= countOf(mapping.allowDeletes)! ? "trash" : "trip";
  return trips(count, live) || tripsOverDay(count, earlier, live) ? "trip" : "trash";
}

/** Whether an answer, `allowDeletes` or `putBack`, is about the folder as `tree` has it: it names that tree, and a count. */
export function answers(answer: unknown, tree: string | undefined): boolean {
  return countOf(answer) !== null && typeof tree === "string" && (answer as { tree?: unknown }).tree === tree;
}

/** A mapping's state on resuming: connected once its tree was marked, otherwise marking. */
export const resumed = (m: DocumentData) => (m.marked === true ? "connected" : "marking");

/** Change one mapping under the lease, as `decide` says; LeaseLost when the pass no longer holds it. */
async function settleUnderLease(p: LeaseRun, hooks: SendHooks, root: string, decide: (m: DocumentData) => Record<string, unknown> | null): Promise<DocumentData | null> {
  let held = true;
  const after = (await hooks.settleMapping(root, (m, c) => {
    held = ours(p, c.lease);
    return held ? decide(m) : null;
  })) as DocumentData | null;
  if (!held) throw new LeaseLost();
  return after;
}

/**
 * The breaker tripped: the mapping pauses `deletes`, any answer it had is spent, and it lists the first of them, the head read for
 * the words, and the folder's `tree` for the answer to stand on.
 */
export async function tripBreaker(
  p: LeaseRun,
  hooks: SendHooks,
  root: string,
  deletes: { count: number; earlier: number; items: { docId: string; path: string }[] },
  head: string,
  tree: string | undefined,
): Promise<void> {
  const record = { count: deletes.count, ...(deletes.earlier > 0 ? { earlier: deletes.earlier } : {}), head, ...(tree !== undefined ? { tree } : {}), at: Timestamp.fromMillis(p.now()), items: deletes.items.slice(0, DELETES_LISTED) };
  await settleUnderLease(p, hooks, root, (m) =>
    m.state === "connected" ? { state: "paused", reason: "deletes", deletes: record, allowDeletes: DELETE, putBack: DELETE, cursor: DELETE, walk: DELETE } : null,
  );
}

/**
 * Deletions about to go ahead: counted towards the day's before any of them is made, or, allowed by Put them in the Trash, the count
 * started again.
 */
export async function countRemovals(p: LeaseRun, hooks: SendHooks, root: string, docIds: string[], allowed: boolean): Promise<void> {
  await settleUnderLease(p, hooks, root, (m) => {
    if (allowed) return m.removals !== undefined ? { removals: DELETE } : null;
    const now = p.now();
    const kept = removalsOf(m, now);
    if (docIds.every((docId) => kept.has(docId))) return null;
    for (const docId of docIds) if (!kept.has(docId)) kept.set(docId, now);
    return { removals: Object.fromEntries(kept) };
  });
}

/** An answer spent: the mapping's `allowDeletes` or `putBack` is cleared. */
export async function spend(p: LeaseRun, hooks: SendHooks, root: string, field: "allowDeletes" | "putBack"): Promise<void> {
  await settleUnderLease(p, hooks, root, (m) => (m[field] !== undefined ? { [field]: DELETE } : null));
}

/**
 * Records let go of their files, so the send adds them again: Put them back
 * on GitHub. Each keeps its version; one that is gone is left gone. Only a
 * pass `p` writes it, under its lease, each chunk checking it first (ruling
 * R31); LeaseLost when it has lost it.
 */
export async function letGo(db: Firestore, connId: string, docIds: string[], p: LeaseRun): Promise<void> {
  const conn = connectionRef(db, connId);
  for (let i = 0; i < docIds.length; i += CHUNK) {
    const chunk = docIds.slice(i, i + CHUNK);
    const kept = await db.runTransaction(async (tx) => {
      const c = await tx.get(conn);
      if (!c.exists || !ours(p, c.data()?.lease)) return false;
      const snaps = await Promise.all(chunk.map((docId) => tx.get(conn.collection("items").doc(docId))));
      for (const snap of snaps) if (snap.exists) tx.update(snap.ref, { paths: {}, moved: DELETE });
      return true;
    });
    if (!kept) throw new LeaseLost();
  }
}

/** The same, in what a loop listed, so the send that follows reads the records as they are now. */
export function letGoListed(records: Map<string, ItemRecord>, docIds: Iterable<string>): void {
  for (const docId of docIds) {
    const rec = records.get(docId);
    if (!rec) continue;
    rec.paths = {};
    delete rec.moved;
  }
}

/**
 * Put them back on GitHub for a folder gone from GitHub, for each listed
 * mapping whose `putBack` says `every`, as the branch read now finds it
 * (`folders`, null when it couldn't be read): while the folder is still gone,
 * every record of it lets go of its files, under the lease, so the send adds
 * them all again. Back on GitHub by now, or with no record naming a file
 * there, nothing is let go, and the folder comes home as it is. Either way
 * the answer is spent; unread, it waits for a pass that can read the branch.
 * Done before anything is decided, so a folder put back no longer reads as
 * gone.
 */
export async function putBackEvery(
  p: LeaseRun & { db: Firestore; connId: string },
  hooks: SendHooks,
  mappings: [string, DocumentData][],
  listed: Listed,
  folders: ReadonlyMap<string, string> | null,
): Promise<void> {
  for (const [root, m] of mappings) {
    const path = listed.roots.get(root);
    if (path === undefined || (m.putBack as { every?: unknown } | undefined)?.every !== true) continue;
    const names = namesFiles(root, path, listed.records);
    if (names && folders === null) continue;
    if (names && !folders!.has(path)) {
      const docIds = [...listed.records].filter(([, rec]) => rec.root === root && !movedOut(rec, path)).map(([docId]) => docId);
      await letGo(p.db, p.connId, docIds, p);
      letGoListed(listed.records, docIds);
    }
    await spend(p, hooks, root, "putBack");
  }
}

/**
 * Put it back on GitHub for one document at a time (lib/github/mappings.ts
 * `putBackDoc`): each a listed mapping's `putBackDocs` names, still in that
 * mapping, that GitHub hasn't moved and holds none of the files of in `github`,
 * the branch as read now, lets go of its files under the lease, so the send
 * adds them again. One GitHub holds anything of by now is left as it is, to be
 * weighed again. Every ask read is spent either way.
 */
export async function putBackDocs(
  p: LeaseRun & { db: Firestore; connId: string },
  hooks: SendHooks,
  mappings: [string, DocumentData][],
  listed: Listed,
  github: ReadonlyMap<string, unknown>,
): Promise<void> {
  for (const [root, m] of mappings) {
    const asked = m.putBackDocs;
    if (asked === null || typeof asked !== "object") continue;
    const ids = Object.keys(asked as Record<string, unknown>);
    if (ids.length === 0) continue;
    const docIds = ids.filter((docId) => {
      const rec = listed.records.get(docId);
      return rec !== undefined && rec.root === root && rec.moved === undefined && Object.keys(rec.paths).length > 0 && Object.keys(rec.paths).every((path) => !github.has(path));
    });
    if (docIds.length > 0) {
      await letGo(p.db, p.connId, docIds, p);
      letGoListed(listed.records, docIds);
    }
    await settleUnderLease(p, hooks, root, (now) => {
      const still = now.putBackDocs as Record<string, unknown> | undefined;
      const spent = ids.filter((id) => still !== undefined && still !== null && Object.hasOwn(still, id));
      return spent.length > 0 ? Object.fromEntries(spent.map((id) => [`putBackDocs.${id}`, DELETE])) : null;
    });
  }
}

/** Whether GitHub moved a record's document out of its mapping's folder at `path`: its `moved` is somewhere else (ruling R85). */
const movedOut = (rec: ItemRecord, path: string) => rec.moved !== undefined && path !== "" && rec.moved !== path && !rec.moved.startsWith(`${path}/`);

/** Whether a mapping's records name files beneath its path: only then is a path that isn't a folder gone. One GitHub moved out names none. */
function namesFiles(root: string, path: string, records: Map<string, ItemRecord>): boolean {
  for (const rec of records.values()) {
    if (rec.root !== root || movedOut(rec, path)) continue;
    if (Object.keys(rec.paths).some((p) => path === "" || p.startsWith(`${path}/`))) return true;
  }
  return false;
}

/**
 * Each listed mapping's folder on the branch, settled under the lease: one
 * gone while its records name files there pauses `path-gone`, and one paused
 * so whose folder is back, or whose records name none, resumes. `folders` are
 * the paths the read found folders, or null when the branch wasn't read. A
 * mapping paused `path-gone` that this loop can't tell back is left out with
 * the rest it pauses. Answers the roots this loop leaves out, each also taken
 * out of `listed`. `pathGone`, when given, gets those of them its settle
 * found paused `path-gone` as it stands now, read in the settle's own
 * transaction: never one paused for anything else meanwhile, by hand say, as
 * a mapping it found no longer connected is (ruling 5a-R16).
 */
export async function settleGone(
  p: LeaseRun,
  hooks: SendHooks,
  mappings: [string, DocumentData][],
  listed: Listed,
  folders: ReadonlyMap<string, string> | null,
  pathGone?: Set<string>,
): Promise<Set<string>> {
  const out = new Set<string>();
  const isPathGone = (m: DocumentData | null) => m?.state === "paused" && m.reason === "path-gone";
  const states = new Map(mappings);
  for (const [root, path] of listed.roots) {
    const m = states.get(root) ?? {};
    const wasGone = m.state === "paused" && m.reason === "path-gone";
    const names = namesFiles(root, path, listed.records);
    // Unread, a folder whose records name files can't be told back: it stays as it is.
    if (names && folders === null) {
      if (wasGone) out.add(root);
      continue;
    }
    const gone = names && !folders!.has(path);
    if (gone) {
      const after = await settleUnderLease(p, hooks, root, (now) => (!wasGone && now.state === "connected" ? { state: "paused", reason: "path-gone", cursor: DELETE, walk: DELETE } : null));
      if (isPathGone(after)) pathGone?.add(root);
      out.add(root);
    } else if (wasGone) {
      const after = await settleUnderLease(p, hooks, root, (now) => (now.state === "paused" && now.reason === "path-gone" ? { state: resumed(now), reason: DELETE } : null));
      if (after?.state !== "connected") out.add(root);
    }
  }
  leaveOut(listed, out);
  return out;
}

/** Roots this loop leaves out: the send neither lists nor sends them, and their records stay as they are. */
export function leaveOut(listed: Listed, roots: ReadonlySet<string>): void {
  if (roots.size === 0) return;
  for (const root of roots) listed.roots.delete(root);
  listed.listings = listed.listings.filter((l) => !roots.has(l.root));
}
