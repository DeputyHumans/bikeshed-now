// SPDX-License-Identifier: Apache-2.0
// Connecting a folder that isn't empty: the folder compared with what its path holds on the branch, and what connecting then brings in, matches and sends, counted (SPEC §27).

/**
 * Connecting never starts with a conflict (call 10). A folder that isn't
 * empty is compared with the branch before connecting, by exact path and git
 * SHA, each of its documents laid out as the send lays it out
 * (lib/github/laidout.ts) under the file name its first pass will give it:
 * what is the same is adopted by the first pass with no commit and no
 * version, each side's other items go to the other, and a path that differs
 * refuses, by name. Connect and the preview both ask here, through
 * connect.ts `judge`, so the two never disagree.
 *
 * Connect is a request behind Hosting, which cuts it at 60 s, so the work is
 * bounded per request, across every mapping it holds: a version's files are
 * listed only for a document GitHub has something at, by key, as a file or a
 * directory of its name; and at most `CONNECT_COMPARE_DOCS` documents, and
 * `CONNECT_COMPARE_BYTES` of their bytes, are compared. A tree is listed only
 * to `CONNECT_LIST_DOCS` documents, every record each query reads counted,
 * and one holding more refuses. Listings and reads run a few at a time. And
 * the whole request, every mapping it holds, has `CONNECT_DEADLINE_MS` from
 * its start: past it, what isn't reached refuses (`CONNECT_TOO_LONG`).
 */

import * as admin from "firebase-admin";
import { FieldPath, type DocumentData, type Firestore } from "firebase-admin/firestore";
import { bucketName } from "../../config";
import { isPurged, isTrashed, isUnpublished } from "../acl";
import { asDocId, docRef } from "../address";
import { isLeftOut } from "../bundle";
import { kindOf, type Kind } from "../folders";
import { safeSegment } from "../http";
import { versionFiles, type ListingBucket, type VersionFile } from "../storage";
import { planArrivals, type ArrivalInput } from "./arrivals";
import { classify, directoryReading, type Classified, type Unit, type UnitKind } from "./classify";
import type { BranchView, VerifiedRepo } from "./connect";
import { perDirectory, SortedPaths } from "./directories";
import { gitBlobSha } from "./gitsha";
import { IMPORTED_MODES, type InboundEntry } from "./inbound";
import { asUnit, fileNameIn, formatOf, layoutOfVersion, MAX_FILE_BYTES, pageOfVersion, seededNames } from "./laidout";
import { directoryOf } from "./layout";
import { grantingListings, isOtherRoot, markerOf } from "./marker";
import { nameKey } from "./names";
import { eligibility, shownDirectories } from "./shown";

/** The most documents one connect, or one preview, compares with what GitHub has at their paths, and the most of their bytes it reads (call 10, ruling 5a-R32). */
export const CONNECT_COMPARE_DOCS = 100;
export const CONNECT_COMPARE_BYTES = 50 * 1024 * 1024;
/**
 * The most documents connecting lists in one tree, at home in it or filed there, the Trash's included, before it compares anything: one
 * more refuses, so a tree too large to list in time never runs a connect past Hosting's minute (ruling 5a-R56).
 */
export const CONNECT_LIST_DOCS = 2000;
/** How many listings or reads of Storage connecting has in flight at once. */
const AT_ONCE = 8;
/**
 * How long one connect, or one preview, may spend from its start, across every mapping it holds, before what it hasn't reached
 * refuses: well inside Hosting's minute, with room left for the transaction that connects.
 */
export const CONNECT_DEADLINE_MS = 40_000;
/** What a mapping not reached by the deadline is refused with, in connect and in each of the preview's rows. */
export const CONNECT_TOO_LONG = "Checking these folders against GitHub takes too long. Connect fewer at a time, or connect an empty folder.";

let clock: () => number = () => Date.now();
/** The clock connecting's deadline is kept by, in milliseconds; null puts back the real one. For tests. */
export function setConnectClock(next: (() => number) | null): void {
  clock = next ?? (() => Date.now());
}
/** The time now, by connecting's clock. */
export const connectNow = (): number => clock();
/** Whether `deadline`, an absolute time by connecting's clock, has passed. */
export const pastDeadline = (deadline: number): boolean => clock() > deadline;

/** What a mapping's path holds, by what each comes into Bikeshed as, as a pass's classification reads it (lib/github/classify.ts). */
export interface PreviewCounts {
  markdown: number;
  markdownBundles: number;
  html: number;
  htmlBundles: number;
  folders: number;
  templates: number;
  designs: number;
  notSynced: number;
  /** Other files a loose page there may show, so they come in only with a page that shows them (lib/github/shown.ts `eligibility`). */
  ifShown: number;
  /** Other files no page may show: left alone. */
  leftAlone: number;
  /** Documents here the path holds exactly as they are, which the first pass adopts with no commit and no version. */
  matched: number;
  /** Documents here the path holds nothing of, or not all of, which the first pass sends. */
  sent: number;
}

/** What connecting a folder to a path would do: what comes in, matches and goes, counted, the pages that won't sync, and connect's refusal in its words, or null. */
export interface Judged {
  counts: PreviewCounts;
  /** In path order. */
  notSynced: { path: string; reason: string }[];
  refusal: string | null;
}

/** What one connect, or one preview, has compared so far, across its mappings: the documents whose files it listed, their bytes as their versions say, and the bytes read. */
export interface CompareBudget {
  docs: number;
  bytes: number;
  read: number;
}
export const newBudget = (): CompareBudget => ({ docs: 0, bytes: 0, read: 0 });

const COUNTED: Record<UnitKind, keyof PreviewCounts> = {
  markdown: "markdown",
  "markdown-bundle": "markdownBundles",
  html: "html",
  "html-bundle": "htmlBundles",
  template: "templates",
  design: "designs",
};

/**
 * A classification counted: each unit by its kind, and each file no unit holds as coming in only if shown, by `eligible`, or left
 * alone; and the documents here that are the same on both sides, and that go (`both`), none for an empty folder.
 */
export function countsOf(
  c: Pick<Classified, "units" | "folders" | "leftAlone"> & { notSynced: unknown[] },
  eligible: (path: string) => boolean,
  both: Pick<PreviewCounts, "matched" | "sent"> = { matched: 0, sent: 0 },
): PreviewCounts {
  const ifShown = c.leftAlone.filter(eligible).length;
  const counts: PreviewCounts = {
    markdown: 0, markdownBundles: 0, html: 0, htmlBundles: 0, folders: c.folders.length, templates: 0, designs: 0,
    notSynced: c.notSynced.length, ifShown, leftAlone: c.leftAlone.length - ifShown, ...both,
  };
  for (const u of c.units) counts[COUNTED[u.kind]] += 1;
  return counts;
}

const byString = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const byId = (a: { id: string }, b: { id: string }) => byString(a.id, b.id);
/** Repository path parts joined with single slashes, as the layout joins them. */
const joinRepo = (...parts: string[]) => parts.flatMap((p) => p.split("/")).filter((p) => p !== "").join("/");
const dirOf = (p: string) => p.slice(0, Math.max(p.lastIndexOf("/"), 0));
/** A repository path as a clone on macOS or Windows compares it (connect.ts `pathKey`). */
const pathKey = (path: string): string => nameKey(path);
const within = (p: string, root: string) => root === "" || p === root || p.startsWith(`${root}/`);
/** A repository path as a sentence names it, the root by the repository's name. */
const named = (path: string, repo: string) => (path !== "" ? path : `the root of ${repo}`);
const isLive = (data: DocumentData) => !isTrashed(data) && !isPurged(data) && !isUnpublished(data);
const imported = (e: InboundEntry) => e.type === "blob" && IMPORTED_MODES.includes(e.mode);

/** Each of `items` through `run`, at most `AT_ONCE` at a time, until `stop` says so: whether every one was run. */
async function inTurns<T>(items: T[], run: (item: T) => Promise<void>, stop: () => boolean = () => false): Promise<boolean> {
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < items.length && !stop()) await run(items[next++]);
  };
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, items.length) }, worker));
  return next >= items.length;
}

/**
 * The branch beneath a mapping's path as connecting compares it, by key, so
 * a spelling only letter case or Unicode form tells apart meets its other:
 * each file, each directory with every spelling the branch has of it, and
 * every file beneath each directory. What every folder leaves out and what
 * .bikeshedignore matches are no part of it, since nothing is sent there or
 * taken from there.
 */
function branchBeneath(view: BranchView, root: string) {
  const files = new Map<string, string[]>();
  const dirs = new Map<string, string[]>();
  const add = (m: Map<string, string[]>, k: string, p: string) => {
    const list = m.get(k);
    if (!list) m.set(k, [p]);
    else list.push(p);
  };
  const rootKey = pathKey(root);
  const depth = root === "" ? 0 : root.split("/").length;
  /** How deep a directory is, each one beneath the mapping's noted as it is first met. */
  const depthAt = perDirectory("", 0, (above, d) => {
    if (above >= depth) add(dirs, pathKey(d), d);
    return above + 1;
  });
  /** Each file, with its place in the tree's own order. */
  const order = new Map<string, number>();
  for (const p of view.tree.keys()) {
    const k = pathKey(p);
    if (k === rootKey || !within(k, rootKey)) continue;
    if (isLeftOut(p.split("/").slice(depth).join("/")) || view.ignored(p, false)) continue;
    add(files, k, p);
    order.set(p, order.size);
    depthAt(dirOf(p));
  }
  for (const list of [...files.values(), ...dirs.values()]) list.sort(byString);
  const sorted = new SortedPaths(order.keys());
  return { files, dirs, under: (dir: string) => sorted.beneath(dir).sort((a, b) => order.get(a)! - order.get(b)!) };
}
type Beneath = ReturnType<typeof branchBeneath>;

/** A live folder of the tree being connected, with its directory on the branch, its root's the mapping's path. */
interface TreeFolder {
  id: string;
  parentId: string | null;
  name: string;
  dir: string;
}

/** A document laid out as the send lays it out, under the name its first pass gives it, compared because GitHub has something of its name. */
interface LaidDoc {
  id: string;
  kind: Kind;
  /** The unit it comes back from GitHub as when it is a directory (lib/github/laidout.ts `asUnit`). */
  unit: { kind: UnitKind; page: string };
  /** Its main path: its file, or its directory. */
  path: string;
  directory: boolean;
  /** Each file it would send, by repository path, where its bytes are and how many there are. */
  files: Map<string, VersionFile>;
}

type Listed = { id: string; data: DocumentData };
/** What `treeOf` answers for a tree holding more than `CONNECT_LIST_DOCS` documents: connecting refuses it. */
const TOO_MANY_LISTED = "too-many-listed" as const;
/** The request's deadline passed before the tree was listed. */
const PAST_DEADLINE = "past-deadline" as const;

/**
 * The tree being connected, read as a pass will list it once it is marked
 * (lib/github/tree.ts): every live folder beneath the root, stopping at
 * another mapping's root, each at its directory, and every document at home
 * in one. Then every document filed in one by somebody (ADR 0055), listed in
 * the first in walk order: every one counts in the compare, so a refusal
 * errs towards refusing (call 10).
 *
 * Names are given as seeding will give them (lib/github/laidout.ts
 * `seededNames`), from exactly what seeding reads in a folder: its
 * subfolders, its documents at home, and the documents whose sync home is a
 * listing in it, which by the marker's own rule (lib/github/marker.ts
 * `syncHome`) is one at home in no synced tree whose oldest listing that
 * gives access, through a `folder:` grant, is in that folder of this tree or
 * of no other synced one. A filed document syncing from elsewhere is
 * compared all the same, under the name it has, or would be given there
 * beside what the folder holds.
 *
 * A document's version's files are listed only when GitHub has something at
 * a path of its name, a file or a directory, by key (`gh`): one GitHub has
 * nothing at goes, and is counted `sent` by its name alone (ruling 5a-R32).
 * A tree holding more than `CONNECT_LIST_DOCS` documents, every record each
 * query reads counted, so a document filed in many folders counts once for
 * each, is listed no further (`TOO_MANY_LISTED`). More documents GitHub has
 * something at than `budget` has room to compare refuses before any is
 * listed (`over`, with the folders, which can still refuse by name), and
 * every one that is listed is charged to it; so does the request's `deadline`
 * passing, checked between its steps and its listings (`PAST_DEADLINE`).
 */
async function treeOf(
  db: Firestore,
  root: { id: string; data: DocumentData; path: string },
  gh: Beneath,
  ignored: BranchView["ignored"],
  bucket: () => ListingBucket,
  budget: CompareBudget,
  deadline: number,
) {
  const children = new Map<string, Listed[]>();
  for (const d of (await db.collection("folders").where("ancestors", "array-contains", root.id).get()).docs) {
    const parent = d.data().parentId;
    if (typeof parent === "string") (children.get(parent) ?? children.set(parent, []).get(parent)!).push({ id: d.id, data: d.data() });
  }
  const folders: TreeFolder[] = [{ id: root.id, parentId: null, name: String(root.data.name ?? ""), dir: root.path }];
  const seen = new Set([root.id]);
  for (let i = 0; i < folders.length; i++) {
    const at = folders[i];
    for (const c of [...(children.get(at.id) ?? [])].sort(byId)) {
      if (seen.has(c.id) || isTrashed(c.data) || isPurged(c.data) || isOtherRoot(root.id, c.data)) continue;
      seen.add(c.id);
      const name = String(c.data.name ?? "");
      folders.push({ id: c.id, parentId: at.id, name, dir: joinRepo(at.dir, name) });
    }
  }
  const inTree = new Set(folders.map((x) => x.id));
  const home = new Map<string, Listed[]>();
  const ids = folders.map((x) => x.id);
  // Each query asks only for what is left of the cap and one more, so a tree past it reads no more than that before it refuses.
  let listed = 0;
  for (let i = 0; i < ids.length; i += 30) {
    if (pastDeadline(deadline)) return PAST_DEADLINE;
    const got = await db.collection("docs").where("folderId", "in", ids.slice(i, i + 30)).limit(CONNECT_LIST_DOCS + 1 - listed).get();
    listed += got.size;
    if (listed > CONNECT_LIST_DOCS) return TOO_MANY_LISTED;
    for (const d of got.docs) {
      const at = String(d.data().folderId);
      (home.get(at) ?? home.set(at, []).get(at)!).push({ id: d.id, data: d.data() });
    }
  }
  for (const list of home.values()) list.sort(byId);
  const atHome = new Set([...home.values()].flat().map((d) => d.id));
  /** Each filed document, in the first folder of the tree it is filed in, by walk order: what the compare weighs. */
  const filed = new Map<string, Listed[]>();
  const counted = new Set<string>();
  for (let i = 0; i < folders.length; i += 10) {
    if (pastDeadline(deadline)) return PAST_DEADLINE;
    const chunk = folders.slice(i, i + 10);
    // Every record read counts, once for each folder it is filed in and beside its home's count. The chunk's queries share what is
    // left of the cap and one more between them, and a folder that fills its share is then asked, one at a time, for the rest of it,
    // so a tree reads at most the cap, one more, and a record more for each folder of a chunk before it refuses.
    const filedIn = (x: TreeFolder) => db.collection("docs").where("placedIn", "array-contains", x.id).orderBy(FieldPath.documentId());
    const share = Math.ceil((CONNECT_LIST_DOCS + 1 - listed) / chunk.length);
    const got = await Promise.all(chunk.map((x) => filedIn(x).limit(share).get()));
    for (const g of got) listed += g.size;
    if (listed > CONNECT_LIST_DOCS) return TOO_MANY_LISTED;
    const read = got.map((g) => g.docs);
    for (const [j, g] of got.entries()) {
      if (g.size < share) continue;
      if (pastDeadline(deadline)) return PAST_DEADLINE;
      const rest = await filedIn(chunk[j]).startAfter(g.docs[g.size - 1].id).limit(CONNECT_LIST_DOCS + 1 - listed).get();
      listed += rest.size;
      if (listed > CONNECT_LIST_DOCS) return TOO_MANY_LISTED;
      read[j] = [...read[j], ...rest.docs];
    }
    chunk.forEach((x, j) => {
      const here = read[j].map((d) => ({ id: d.id, data: d.data() })).filter((d) => !atHome.has(d.id) && !counted.has(d.id)).sort(byId);
      for (const d of here) counted.add(d.id);
      if (here.length > 0) (filed.get(x.id) ?? filed.set(x.id, []).get(x.id)!).push(...here);
    });
  }

  // Each filed document's sync home once this tree is marked: its home folder's marker first, else its oldest granting listing in a
  // marked folder, this tree's folders all being marked by then (lib/github/marker.ts `syncHome`).
  const filedDocs = [...filed.values()].flat();
  const outside = new Set<string>();
  for (const d of filedDocs) {
    if (typeof d.data.folderId === "string" && safeSegment(d.data.folderId)) outside.add(d.data.folderId);
    for (const g of grantingListings(d.data)) if (!inTree.has(g.folderId) && safeSegment(g.folderId)) outside.add(g.folderId);
  }
  const records = new Map<string, DocumentData | undefined>();
  const wanted = [...outside].filter((id) => !inTree.has(id));
  for (let i = 0; i < wanted.length; i += 100) {
    const chunk = wanted.slice(i, i + 100);
    const snaps = await db.getAll(...chunk.map((id) => db.collection("folders").doc(id)));
    snaps.forEach((snap, j) => records.set(chunk[j], snap.exists ? snap.data() : undefined));
  }
  const via = new Map<string, string>();
  for (const d of filedDocs) {
    if (markerOf(records.get(String(d.data.folderId)))) continue;
    let oldest: { folderId: string; at: number } | null = null;
    for (const g of grantingListings(d.data)) {
      const marked = inTree.has(g.folderId) || (() => {
        const f = records.get(g.folderId);
        return !!f && !isTrashed(f) && !!markerOf(f);
      })();
      if (marked && (!oldest || g.at < oldest.at || (g.at === oldest.at && g.folderId < oldest.folderId))) oldest = g;
    }
    if (oldest && inTree.has(oldest.folderId)) via.set(d.id, oldest.folderId);
  }
  /** What seeding reads in each folder: its documents at home, then those whose sync home is a listing there, each by id. */
  const naming = new Map<string, Listed[]>();
  for (const x of folders) naming.set(x.id, [...(home.get(x.id) ?? []), ...filedDocs.filter((d) => via.get(d.id) === x.id).sort(byId)]);

  const live = [...home.values(), ...filed.values()].flat().filter((d) => isLive(d.data) && typeof d.data.currentVersion === "string" && safeSegment(d.data.currentVersion));
  const versions = new Map<string, DocumentData>();
  for (let i = 0; i < live.length; i += 100) {
    if (pastDeadline(deadline)) return PAST_DEADLINE;
    const chunk = live.slice(i, i + 100);
    const snaps = await db.getAll(...chunk.map((d) => docRef(db, asDocId(d.id)).collection("versions").doc(String(d.data.currentVersion))));
    snaps.forEach((snap, j) => {
      const v = snap.data();
      if (snap.exists && v && typeof v.entry === "string") versions.set(chunk[j].id, v);
    });
  }

  /** Each folder's live documents' names, and its live subfolders': what a unit coming in beside them meets, as ingest weighs it. */
  const names: ArrivalInput["names"] = {};
  const namesIn = (id: string) => (names[id] ??= { documents: [], folders: [], unsent: [] });
  for (const x of folders) if (x.parentId !== null) namesIn(x.parentId).folders.push(x.name);
  const toLay: { d: Listed; x: TreeFolder; fileName: string; version: DocumentData }[] = [];
  let unlisted = 0;
  for (const x of folders) {
    const holds = naming.get(x.id) ?? [];
    const subfolders = (children.get(x.id) ?? []).map((c) => c.data);
    const unnamed = holds.filter((d) => isLive(d.data) && versions.has(d.id) && fileNameIn(d.data) === null).map((d) => ({ id: d.id, format: formatOf(versions.get(d.id)!) }));
    const given = unnamed.length > 0 ? seededNames({ folders: subfolders, docs: holds }, unnamed) : new Map<string, string>();
    for (const d of holds) {
      const fileName = isLive(d.data) ? fileNameIn(d.data) ?? given.get(d.id) : undefined;
      if (fileName !== undefined) namesIn(x.id).documents.push(fileName);
    }
    const named = holds.map((d) => (given.has(d.id) && fileNameIn(d.data) === null ? { id: d.id, data: { ...d.data, fileName: given.get(d.id) } } : d));
    for (const d of [...(home.get(x.id) ?? []), ...(filed.get(x.id) ?? [])]) {
      const version = versions.get(d.id);
      if (!isLive(d.data) || !version) continue;
      // One syncing from elsewhere is weighed under the name it has, or would be given here beside what the folder holds.
      const fileName =
        fileNameIn(d.data) ?? given.get(d.id) ?? seededNames({ folders: subfolders, docs: [...named, d] }, [{ id: d.id, format: formatOf(version) }]).get(d.id);
      if (fileName === undefined) continue;
      const asFile = joinRepo(x.dir, fileName);
      const asDir = joinRepo(x.dir, directoryOf(kindOf(d.data), fileName));
      const has = (p: string) => gh.files.has(pathKey(p)) || gh.dirs.has(pathKey(p));
      if (has(asFile) || has(asDir)) toLay.push({ d, x, fileName, version });
      else if (!(ignored(asFile, false) && ignored(asDir, true))) unlisted += 1;
    }
  }

  // Every one GitHub has something at may be compared, so more than the request has room for refuses before any is listed; one that
  // turns out not to be compared, refused by name or left alone, counts all the same, erring towards refusing (call 10).
  if (budget.docs + toLay.length > CONNECT_COMPARE_DOCS) return { over: true as const, folders };
  budget.docs += toLay.length;
  // Only what GitHub has something at is listed and laid out, a few at a time.
  const laid: LaidDoc[] = [];
  const listedAll = await inTurns(toLay, async ({ d, x, fileName, version }) => {
    let files: VersionFile[];
    try {
      files = await versionFiles(asDocId(d.id), String(d.data.currentVersion), version, { getFiles: (q) => bucket().getFiles(q) });
    } catch (error) {
      // One whose version names no file it could hold sends nothing, as the send finds it.
      if (error instanceof Error && error.message.startsWith("invalid")) return;
      throw error;
    }
    const kind = kindOf(d.data);
    const out = layoutOfVersion({ kind, version, fileName, dir: x.dir, files });
    if (!out) return;
    const { layout } = out;
    const path = layout.directory ? joinRepo(x.dir, directoryOf(kind, fileName)) : joinRepo(x.dir, fileName);
    const page = pageOfVersion(version);
    const pageAt = layout.paths.find((l) => l.rel === page)?.repoPath;
    // Refused `ignored` where it goes, or by its page: nothing of it goes (lib/github/send.ts `leftAlone`).
    if (ignored(path, layout.directory) || (pageAt !== undefined && ignored(pageAt, false))) return;
    const sends = new Map<string, VersionFile>();
    // GitHub can't hold one over 100 MB, so it never goes; nor does one .bikeshedignore matches.
    for (const [repoPath, v] of out.files) if ((v.size === undefined || v.size <= MAX_FILE_BYTES) && !ignored(repoPath, false)) sends.set(repoPath, v);
    if (sends.size > 0) laid.push({ id: d.id, kind, unit: asUnit(kind, version), path, directory: layout.directory, files: sends });
  }, () => pastDeadline(deadline));
  // Listed, but with the comparing still to do: not reached.
  if (!listedAll || pastDeadline(deadline)) return PAST_DEADLINE;
  laid.sort(byId);
  return { folders, names, laid, unlisted };
}

/**
 * A folder that isn't empty compared with what its path holds (call 10), by
 * exact path and git SHA, each document laid out as the send lays it out
 * under the name its first pass gives it (`treeOf`):
 *
 * - a document, or a folder, GitHub has only in another letter case or
 *   Unicode form, or has as a file where Bikeshed has a folder or the other
 *   way round, or a directory document whose directory GitHub holds a page
 *   in that it doesn't write (lib/github/classify.ts `directoryReading`),
 *   refuses, naming the first by Bikeshed's path;
 * - a document none of whose paths GitHub has is sent;
 * - a tree holding more than `CONNECT_LIST_DOCS` documents refuses before
 *   anything is compared;
 * - one GitHub has is compared, its bytes read for each file both sides have
 *   at one path; more than `CONNECT_COMPARE_DOCS` documents GitHub has
 *   something at, in the whole request (`budget`), each charged as it is
 *   listed whatever comes of it, refuse before any version's files are
 *   listed, unless a folder refuses by name first; and more than
 *   `CONNECT_COMPARE_BYTES` of their bytes refuse before any is read;
 * - the request's `deadline` passing before the tree is listed, or before
 *   its bytes are all read, refuses in `CONNECT_TOO_LONG`'s words;
 * - one whose file GitHub has with other bytes, or as a link or a submodule,
 *   or whose directory GitHub has a file more in that a unit would hold
 *   where every page there is its own, differs, and refuses, naming the first by path and counting the rest;
 *   every other is the same on both sides, or the same but for files GitHub
 *   lacks, which it sends.
 *
 * What is the same is adopted by the send with no commit and no version
 * (lib/github/outbound.ts), and what GitHub has at no document's path comes
 * in; the counts are what that leaves: the classification of the path once
 * every document here has a record, weighed against the names this folder
 * holds as the arrivals plan weighs it (lib/github/arrivals.ts). They take
 * every document as carried: one the send withholds, refuses or sends from
 * another folder is counted all the same.
 */
export async function compared(
  db: Firestore,
  repo: VerifiedRepo,
  branch: string,
  view: BranchView,
  f: { id: string; data: DocumentData; path: string; space: Kind; name: string },
  budget: CompareBudget,
  deadline: number,
): Promise<Judged | string> {
  const { name } = f;
  const gh = branchBeneath(view, f.path);
  const bucket = (): ListingBucket & { file(key: string): { download(): Promise<[Buffer]> } } =>
    admin.storage().bucket(bucketName()) as unknown as ListingBucket & { file(key: string): { download(): Promise<[Buffer]> } };
  const tooMany = `${name} and ${named(f.path, repo.fullName)} on ${branch} share too many pages to compare while connecting. Connect an empty folder, or move some documents out first.`;
  const tree = await treeOf(db, f, gh, view.ignored, bucket, budget, deadline);
  if (tree === TOO_MANY_LISTED) return `${name} holds too many documents to compare with ${named(f.path, repo.fullName)} on ${branch} while connecting, counting those in the Trash. Connect an empty folder, or first move some documents out or delete some in the Trash for good.`;
  if (tree === PAST_DEADLINE) return CONNECT_TOO_LONG;

  /** What refuses by name, by Bikeshed's path: the first in path order is said. */
  const byName: { at: string; words: string }[] = [];
  const letterCase = (mine: string, theirs: string) => byName.push({ at: mine, words: `${mine} in ${name} and ${theirs} on ${branch} differ only in letter case. Rename one of them.` });
  const kindAt = (path: string) => byName.push({ at: path, words: `${path} is a folder on one side and a document on the other. Rename one of them.` });
  const first = () => byName.sort((a, b) => byString(a.at, b.at))[0].words;
  // Folders first, which need no listing: a tree with more to compare than the request has room for still names one. The mapping's
  // own path is judged in connect.ts.
  for (const x of tree.folders.slice(1)) {
    const k = pathKey(x.dir);
    const spelt = gh.dirs.get(k);
    if (gh.files.has(k)) kindAt(x.dir);
    else if (spelt && !spelt.includes(x.dir)) letterCase(x.dir, spelt[0]);
  }
  if ("over" in tree && tree.over) return byName.length > 0 ? first() : tooMany;
  const { folders, names, laid, unlisted } = tree;
  const known = new Set(folders.map((x) => x.dir));
  type Pair = { path: string; entry: InboundEntry & { size?: number } };
  const both: { doc: LaidDoc; pairs: Pair[]; differs: boolean; partial: boolean }[] = [];
  const sent: LaidDoc[] = [];
  for (const d of laid) {
    const k = pathKey(d.path);
    if (d.directory ? gh.files.has(k) : gh.dirs.has(k)) {
      kindAt(d.path);
      continue;
    }
    const spelt = (d.directory ? gh.dirs : gh.files).get(k);
    if (!spelt) {
      sent.push(d);
      continue;
    }
    if (!spelt.includes(d.path)) {
      letterCase(d.path, spelt[0]);
      continue;
    }
    if (!d.directory) {
      both.push({ doc: d, pairs: [{ path: d.path, entry: view.tree.get(d.path)! }], differs: false, partial: false });
      continue;
    }
    // What GitHub holds in its directory, read as the send and the arrivals read it (lib/github/classify.ts `directoryReading`): a page
    // it doesn't write, where the directory is not the unit it comes back as, is the other kind (ruling 5a-R36); one of its paths in
    // another letter case refuses as letter case does; a file more, one a unit there would hold, never a link, a submodule, `_design/`
    // or what a design's build writes, differs (rulings 5a-R33, 5a-R39); with no page there, what GitHub holds is no difference, and it
    // goes beside it (ruling 5a-R35).
    const under = gh.under(d.path);
    const reading = directoryReading({ dir: d.path, kind: d.kind, unit: d.unit, writes: d.files.keys(), github: under.map((q) => [q, view.tree.get(q)] as const), ignored: view.ignored });
    if (reading.as === "clash") {
      kindAt(d.path);
      continue;
    }
    if (reading.as === "case") {
      for (const { mine, theirs } of reading.pairs) letterCase(mine, theirs);
      continue;
    }
    const mine = new Map([...d.files.keys()].map((p) => [pathKey(p), p]));
    const met = new Set<string>();
    const pairs: Pair[] = [];
    const differs = reading.as === "own" && reading.more.length > 0;
    for (const q of under) {
      if (d.files.has(q)) {
        met.add(q);
        pairs.push({ path: q, entry: view.tree.get(q)! });
        continue;
      }
      // A link or a submodule at one of its paths in another letter case, which the reading doesn't count: a clone holds one of the two.
      const p = mine.get(pathKey(q));
      if (p !== undefined && !imported(view.tree.get(q)!)) letterCase(p, q);
    }
    both.push({ doc: d, pairs, differs, partial: [...d.files.keys()].some((p) => !met.has(p)) });
  }
  if (byName.length > 0) return first();

  const weight = both.reduce((n, c) => n + c.pairs.reduce((m, x) => m + (c.doc.files.get(x.path)!.size ?? 0), 0), 0);
  // Counted over the whole request, every mapping it holds, before anything is read (ruling 5a-R32). Its documents were charged when
  // they were listed (`treeOf`).
  if (budget.bytes + weight > CONNECT_COMPARE_BYTES) return tooMany;
  budget.bytes += weight;
  for (const c of both) {
    for (const { path, entry } of c.pairs) {
      const size = c.doc.files.get(path)!.size;
      // A link, a submodule, or another size: not the same file, whatever its bytes.
      if (!imported(entry) || (entry.size !== undefined && size !== undefined && entry.size !== size)) c.differs = true;
    }
  }
  const reads = both.filter((c) => !c.differs).flatMap((c) => c.pairs.map((x) => ({ c, ...x })));
  const readAll = await inTurns(
    reads,
    async (r) => {
      if (r.c.differs) return;
      let bytes: Buffer;
      try {
        [bytes] = await bucket().file(r.c.doc.files.get(r.path)!.key).download();
      } catch (error) {
        // Missing from Storage: the send carries nothing of it, so it is not the same as GitHub's.
        if ((error as { code?: unknown } | null)?.code !== 404) throw error;
        r.c.differs = true;
        return;
      }
      budget.read += bytes.length;
      if (gitBlobSha(bytes) !== r.entry.sha) r.c.differs = true;
    },
    () => budget.read > CONNECT_COMPARE_BYTES || pastDeadline(deadline),
  );
  // Sizes the version didn't say: what was read is what counts.
  if (budget.read > CONNECT_COMPARE_BYTES) return tooMany;
  // Stopped by the deadline with bytes still to read: not reached. Every byte read, the answer stands, however late.
  if (!readAll) return CONNECT_TOO_LONG;
  const differing = both.filter((c) => c.differs).map((c) => c.doc.path).sort(byString);
  if (differing.length === 1) return `${differing[0]} is in ${name} and on ${branch}, and they differ. Make them the same, rename one, or connect an empty folder.`;
  if (differing.length > 1) return `${differing[0]} and ${differing.length - 1} more are in ${name} and on ${branch}, and they differ. Make them the same, rename them, or connect an empty folder.`;

  // Once the first passes are done, every document here laid out has a record: what each holds on the branch is its, and what is
  // left is what comes in, or doesn't, beside the names this folder holds. One GitHub has nothing at claims nothing there.
  const claimed = new Set(laid.flatMap((d) => [...d.files.keys(), ...(d.directory ? [d.path] : [])]));
  const after = classify({ root: f.path, space: f.space, entries: view.tree, ignored: view.ignored, known: { folders: known, claimed } });
  const plan = planArrivals({
    mapping: { folderId: f.id, path: f.path, space: f.space },
    classified: after,
    folders: Object.fromEntries(folders.map((x) => [x.id, { parentId: x.parentId, name: x.name, dir: x.dir }])),
    names,
    reservations: {},
    claimed: [...claimed].filter((p) => !view.ignored(p, view.directories.has(p))).sort(byString),
  });
  const coming = plan.actions.flatMap((a) => (a.kind === "create" ? [a.unit] : []));
  const directories = shownDirectories(after, claimed, (d) => view.directories.has(d));
  const counts = countsOf({ ...after, units: coming, folders: madeFor(coming, f.path, known), notSynced: plan.notSynced }, eligibility({ root: f.path, entries: view.tree, ignored: view.ignored, directories }), {
    matched: both.filter((c) => !c.partial).length,
    sent: unlisted + sent.length + both.filter((c) => c.partial).length,
  });
  return { counts, notSynced: plan.notSynced.map((n) => ({ path: n.path, reason: n.reason })), refusal: null };
}

/** The folders bringing `units` in makes: every directory on the way to one, beneath the mapping's path, that no folder here is at. */
function madeFor(units: Unit[], root: string, known: ReadonlySet<string>): string[] {
  const prefix = root === "" ? "" : `${root}/`;
  const made = new Set<string>();
  const met = new Set<string>();
  for (const u of units) {
    for (let d = u.dir; d.length > root.length && d.startsWith(prefix) && !met.has(d); d = dirOf(d)) {
      met.add(d);
      if (!known.has(d)) made.add(d);
    }
  }
  return [...made].sort(byString);
}
