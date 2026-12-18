// SPDX-License-Identifier: Apache-2.0
// Bringing home what a push changed in documents Bikeshed already syncs: each mapping's part of the branch read, the change planned, and written through Bikeshed's own paths as the folder's owner (SPEC §27).

/**
 * Once per loop, before sending, over every connected mapping of the
 * connection at once:
 *
 * 1. **Read.** Each connected tree and every record, listed as the send
 *    lists them (`listMapped`, shared with the send when nothing here wrote);
 *    then, when a record lies in one, the branch's head and each mapping's
 *    own part of its tree (`readBranch`, shared with the send's first plan),
 *    and GitHub's compare from the head each mapping last read (`seenSha`)
 *    and from the head the connection last agreed (`headSha`), where they
 *    differ from this one: the first keeps what a mapping couldn't take yet,
 *    the second sees a file Bikeshed's own commit made renamed since; one
 *    GitHub fails three times to give is none, so that loop follows no rename
 *    from it, and nothing stalls (ruling R86), and it is remembered on the
 *    connection (`unreadable`), so for an hour, or until Sync now clears it
 *    (lib/github/mappings.ts), no loop asks for it again (ruling R89). A
 *    mapping only ever compares from a head it has read: one the breaker
 *    paused waits at the head that paused it, and one no loop reads, paused
 *    for any reason or gone from GitHub, keeps the head it had, which the
 *    send writes on it before the connection's moves on (lib/github/send.ts).
 *    A document whose files on GitHub are exactly what its record agreed has
 *    nothing to bring home, so only the others' versions are read.
 * 2. **Plan** (lib/github/inbound.ts). A mapping whose folder on the branch
 *    is gone while its records name files there pauses `path-gone` first, and
 *    is planned no part of; one paused so whose folder is back resumes. A
 *    mapping whose deletions trip the breaker pauses `deletes` and puts
 *    nothing in the Trash, and an answer its manager gave is spent
 *    (lib/github/breaker.ts). The send leaves a mapping paused here alone.
 *    A pull request of Bikeshed's the pulls step saw merged or closed by a
 *    person (lib/github/closes.ts) is asked about once more first: reopened,
 *    nothing settles; still closed, the plan settles it, its document made
 *    exactly GitHub's copy as one revise onto the version it carried, the
 *    draft it carried let go of with it (`dropDraft`), or none when the bytes
 *    are the same, its record agreeing GitHub's head either way (call 6).
 *    Settled, or let go of, `closing` joins `closed`, for the pulls step to
 *    delete its branch.
 * 3. **Take** at most 100 documents and 200 MiB of GitHub's files a loop, by
 *    the sizes GitHub lists, in the plan's order; a file GitHub lists no size
 *    for counts once read. The rest waits for the next loop, which `dirty`
 *    asks for, and nothing is sent until it has been taken: what the send
 *    would say of it now is not so. What a document came to earlier in the
 *    pass, held or left for later, is kept for the next loop only while the
 *    head is the one it was read at.
 * 4. **Read GitHub's files** before anything is written, so what they are
 *    decides before any of a document's change is made, and a file Bikeshed
 *    won't take holds all of it, a rename included. A gate in Bikeshed is met
 *    only as the change is written, and a rename, which is no edit, comes in
 *    even when one then holds the edit (step 5). A file over 20 MB, of any
 *    kind, holds it `too-large-on-github`, by the size GitHub lists or the
 *    read's cap, and so does a change whose files come to more than a version
 *    holds, weighed by the sizes GitHub lists before any is read; an
 *    AGENTS.md, CLAUDE.md or GEMINI.md holding a credential
 *    `credential-on-github`; a file that is an LFS pointer `lfs-on-github`;
 *    and a file GitHub refuses, fails three times to serve in the time its
 *    size needs, or serves as other bytes `unreadable-on-github`, so one file
 *    never holds up the rest of the connection (ruling R86). Each such file
 *    is remembered as a compare is, and for an hour holds every document
 *    needing it at once, none of their files read. A read that
 *    could run past the hard stop is not started: when the loop has tried no
 *    document yet, the pass hands over to a continuation, and otherwise that
 *    document and every one after it wait for the next loop, while what the
 *    tried ones came to stands, so a continuation never spends its time on
 *    them again (ruling R89). A Markdown document's rendering is Bikeshed's
 *    to make, so one found on GitHub is never taken. A page that came from
 *    GitHub loose, whose page or a stylesheet it shows GitHub changed, is
 *    read again for what it shows (`rescan`, lib/github/shown.ts): a copy it
 *    no longer shows leaves it, and a file it newly shows comes in, its to
 *    write unless another page writes it or comes before it by path, while
 *    a file it writes stays as long as GitHub has it. Its import agrees what
 *    it writes and the copies it holds, each where it is.
 * 5. **Write** in the plan's order, folders moved, documents moved, renamed,
 *    revised, folders put in the Trash, then documents, each as the
 *    mapping's owner on channel `github`, through the same functions and
 *    gates as any change, the lease checked before each. A revise is
 *    `reviseDocument` with the files that differ and those GitHub removed,
 *    editors only, naming GitHub's head and the open threads it leaves on
 *    its base, which the connection counts for that head in the same write
 *    (`leftBehind`), and never over a draft saved since this pass read the
 *    document. Its record, what it agrees with GitHub, is written in the
 *    transaction that makes the version current, under the lease: GitHub's
 *    place for it and each of its files there at GitHub's head, so a pass
 *    that stops after it, a mapping the breaker pauses in the same loop or
 *    a move Bikeshed made meanwhile never reads the import as Bikeshed's
 *    change. Whatever refuses it holds it: someone in the editor
 *    `editing`, a pending suggestion `suggestion`, accepted suggestions in a
 *    draft `accepted`, its expiry `expired`, edit rights `no-access`, a
 *    version over Bikeshed's caps `too-large-on-github`, and anything else
 *    about what GitHub's files are, a DESIGN.md that won't compile for
 *    instance, `invalid-on-github`, naming the file. A version or a draft
 *    Bikeshed made meanwhile holds nothing: the next pass decides again. A
 *    move or rename refused for expiry is `expired`, for edit rights on the
 *    item itself `no-access`, and for anything else, a name taken there or a
 *    folder the owner can't put it in, `move-refused-on-github`, naming
 *    GitHub's place, logged. A move that comes with a new name, a document's, a
 *    listing's or a folder's, is one write (ruling R88). A move into another
 *    mapping of the same owner goes into that mapping's folder there, and once
 *    it is made its record, and every record a folder moved so holds, is that
 *    mapping's (ruling R85); one a pass took there and stopped before that
 *    becomes that mapping's first, and while such a mapping takes no changes,
 *    a move into it waits for it (rulings 5a-R12, 5a-R13). A move out of such
 *    a mapping into a served one is claimed and remembered there, never new
 *    there, until it follows; and a mapping whose folder is gone from GitHub
 *    keeps its tree and records for the loop only to follow what GitHub
 *    moved out of it into another of the same owner (ruling 5a-R15). A
 *    folder GitHub
 *    names that Bikeshed lacks is made with GitHub's name, but only once
 *    everything that would refuse the move wherever it went has been asked,
 *    so a move refused for the document itself makes none, however often it
 *    is planned again (ruling 4b-R7); one made for a move that then doesn't
 *    happen is deleted again, never put in the Trash, while nothing has
 *    reached it. A document goes to the Trash only as the Trash's own
 *    transaction finds it, unchanged since this pass read it, and a folder
 *    only while nothing inside it changed so; one Bikeshed changed meanwhile
 *    stays, held by nothing, so the send sees the change. A document somebody
 *    else listed here is only ever that listing (ADR 0055): GitHub's move
 *    moves the owner's own listing, keeping its role and age, and GitHub's
 *    deletion takes it out of the folder, each through `fileDocument` as any
 *    filing is, only while it is still listed where this pass read it, and
 *    GitHub's rename renames it only while it is still listed there under the
 *    name this pass read; one moved or taken out meanwhile stays as Bikeshed
 *    has it, and anything else refusing
 *    it holds it as a move's refusal does. Its home is never moved, and it is
 *    never put in the Trash.
 * 6. **Remember** each imported file's git SHA under the SHA-256 of its bytes
 *    (`hashes`), so the send reads none of them back; GitHub's place on the
 *    record of a document whose rename waits, or that left its tree (`moved`,
 *    ruling R64), or that GitHub moved to where Bikeshed has it already, until
 *    the send agrees it there, written before a move is made so a pass that
 *    stops part way never reads it as gone, and cleared once nothing of it is
 *    there; beside it, while a document waits, the place a pass took it to
 *    following GitHub before its record caught up (`followed`, ruling R93),
 *    written ahead with a move from there and cleared once the move is made;
 *    and, for
 *    each mapping whose every document was decided and taken this loop, the
 *    breaker's paused one included, the head read (`seenSha`), unless its
 *    compare starts there already; one with something left pins the head it
 *    compared from, so the send moving the connection's head loses nothing of
 *    it.
 *
 * The send that follows in the same loop finds an import already agreed, and
 * sends only what Bikeshed changed besides, a move it made, with every file
 * GitHub has of the document; the holds go to it, and it holds each document
 * for its reason. A send that
 * meets another head than the one read here starts the loop over, so a
 * commit only ever lands on a head whose changes came home first. Nothing is
 * written to GitHub here, and no token, file or address is logged.
 */

import * as admin from "firebase-admin";
import type { DocumentData, DocumentSnapshot, Firestore } from "firebase-admin/firestore";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { createHash } from "node:crypto";
import { bucketName, githubAppSlug, MAX_BUNDLE_BYTES, MAX_BUNDLE_FILES, MAX_VERSION_BYTES } from "../../config";
import { canManageSharing, frozenWrite, isPurged, isTrashed, isUnpublished, type DocAclData } from "../acl";
import { githubActor, githubVia } from "../actor";
import { asDocId, docRef } from "../address";
import { placementFields, storedPlacements } from "../audience";
import { credentialIn, isAgentInstructions } from "../credentials";
import { createFolderRecord, kindOf, resolveFolderTarget, type Kind } from "../folders";
import { safeSegment } from "../http";
import { load, ManagementError, moveDocument, ONLY_OWNER_MOVES, organizeFolder, refuseDocumentNamesake, refuseSyncedName, renameFile, untypedName, type ManagementContext } from "../management";
import { fileDocument, type FileRequest, type Following } from "../placements";
import { reviseDocument, type DroppedDraft } from "../publish";
import { isStageable } from "../staging";
import { isStoredLayout, storedFiles, versionFiles, versionObjectKey, type VersionFile } from "../storage";
import { trashDocument, trashFolder } from "../trash";
import { bringIn, type ArriveContext, type Made, type PageEntry, type ReadFile, type WholeRead } from "./arrive";
import { planArrivals, type ArrivalPlan } from "./arrivals";
import { closedMark, closedPull, closerOf, currentDraftOf, keptCloser, markedFor, openPull as pullIsOpen, pullRefusedLately, samePull, type PullRecord } from "./conflicts";
import { pullFiles, readCommit, readPull, type Pull } from "./pullio";
import { compareCommits, descent, Paused, readMappingTrees, type TreeEntry } from "./branch";
import { answers, countRemovals, earlierOf, leaveOut, letGo, letGoListed, putBackDocs, putBackEvery, settleGone, spend, tripBreaker, verdict, type Verdict } from "./breaker";
import { classify, directoryReading } from "./classify";
import { repoMayHold } from "./connect";
import { GithubError, installationApi, type GithubApi } from "./client";
import { formatOf, gitBlobSha, isBlob, isUtf8Text } from "./gitsha";
import { IMPORTED_MODES, leftOut, planInbound, UNAGREED, type InboundAction, type InboundDoc, type InboundHold, type InboundHoldEntry, type InboundInput, type InboundPlan } from "./inbound";
import { directoryOf } from "./layout";
import { asUnit, layoutOfVersion } from "./laidout";
import { assignWriters, eligibility, placedAt, rootOf, scanShown, shownAgain, shownDirectories, textKindOf, versionRoom, writesOf } from "./shown";
import { connectionRef, ours, stillOurs } from "./lease";
import { isOtherRoot } from "./marker";

/** Whether a login is this deployment's own App's bot, `<slug>[bot]`, as GitHub spells it in any case. */
const isOwnBot = (login: string): boolean => {
  const slug = githubAppSlug();
  return slug !== "" && login.toLowerCase() === `${slug.toLowerCase()}[bot]`;
};
import { askedBeside, HASH_MEMORY_MS, LeaseLost, listMapped, mainPath, MAX_FILE_BYTES, ownedByRecords, pauseConnection, readBranch, recordOf, recordShape, restingOf, seedListed, writeTimeoutMs, type BranchRead, type ItemRecord, type Listed, type SendBucket, type SendHooks, type SendPass } from "./send";

/** The most documents, a folder counting as one, a loop of ingest takes; the rest wait for the next loop. */
export const INGEST_DOCUMENTS = 100;
/** The most of GitHub's files a loop of ingest reads, by the sizes GitHub lists. */
export const INGEST_BYTES = 200 * 1024 * 1024;
/** An LFS pointer: a blob this small at most, whose text begins so. */
const LFS_POINTER_BYTES = 1024;
const LFS_POINTER = "version https://git-lfs.github.com/spec/";
/** How many entries a hold's detail holds, and how long each is, as a status's. */
const DETAIL_ENTRIES = 5;
const DETAIL_LENGTH = 300;
/** Records changed per transaction. */
const CHUNK = 100;
/** How often a read GitHub fails for a moment is asked for, and how long apart. */
const READ_TRIES = 3;
const READ_WAITS_MS = [1000, 2000];
/** How long a read of a file of `bytes` may take, its body included: 10 s, and 1 s more per megabyte begun, at most 240 s, as a write's. */
export const readTimeoutMs = (bytes: number) => writeTimeoutMs(bytes);
/** No time left before the hard stop to ask GitHub. */
class Late extends Error {}
/** What one blob read came to. */
type BlobRead = { data: Buffer } | { late: true } | { failed: GithubError } | { refused: GithubError } | { tooLarge: true };
/** A wait GitHub asks for, a 429 or a refusal that names how long: kept on the connection as any is, never asked through. */
const asksToWait = (error: GithubError) => !error.permanent && (error.status === 429 || error.retryAfter !== undefined);
/** How long a file or a compare GitHub still couldn't give after its tries is not asked for again (ms). */
export const UNREADABLE_SKIP_MS = 3_600_000;
/** How many of those the connection remembers at most, the newest. */
export const UNREADABLE_KEPT = 200;

/** A new unit refused for its bytes alone, as the connection remembers it: when, its blobs' digest, and what it came to. */
export interface RefusedUnit {
  at: number;
  blobs: string;
  entry: PageEntry;
}

/** The connection's key for a unit, and the digest of its blobs: short, and safe as a map key. */
const digestOf = (text: string) => createHash("sha1").update(text).digest("hex");

/**
 * Remember on the connection, under the lease, what each unit refused for its bytes alone came to, keeping the newest
 * `UNREADABLE_KEPT`, so no pass at the same blobs reads it again within the hour (`ArriveContext.lasting`, ruling 4b-R53).
 */
export async function rememberRefused(p: SendPass, units: ReadonlyMap<string, RefusedUnit>): Promise<void> {
  if (units.size === 0) return;
  const ref = connectionRef(p.db, p.connId);
  const kept = await p.db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || !ours(p, snap.data()?.lease)) return false;
    const had = snap.data()?.refusedUnits;
    const all = new Map(Object.entries(had !== null && typeof had === "object" ? (had as Record<string, RefusedUnit>) : {}).filter(([, r]) => typeof r?.at === "number"));
    for (const [key, r] of units) all.set(key, r);
    const newest = [...all].sort(([ka, a], [kb, b]) => b.at - a.at || byString(ka, kb)).slice(0, UNREADABLE_KEPT);
    tx.update(ref, { refusedUnits: Object.fromEntries(newest) });
    return true;
  });
  if (!kept) throw new LeaseLost();
}

/**
 * Whether `key`, `blob:<git SHA>` or `compare:<base>...<head>`, failed less
 * than an hour before `now`, so it is not asked for again yet.
 */
export function skipsUnreadable(conn: { unreadable?: Record<string, number> }, key: string, now: number): boolean {
  const at = conn.unreadable?.[key];
  return typeof at === "number" && now - at < UNREADABLE_SKIP_MS;
}

/**
 * Remember on the connection, under the lease, that GitHub couldn't give
 * each of `keys` now, keeping the newest `UNREADABLE_KEPT`, so a pass that
 * comes after, a continuation among them, doesn't spend its time asking
 * again (ruling R89).
 */
export async function rememberUnreadable(p: SendPass, keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  const ref = connectionRef(p.db, p.connId);
  const at = p.now();
  const kept = await p.db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || !ours(p, snap.data()?.lease)) return false;
    const had = snap.data()?.unreadable;
    const all = new Map(Object.entries(had !== null && typeof had === "object" ? (had as Record<string, unknown>) : {}).filter((e): e is [string, number] => typeof e[1] === "number"));
    for (const key of keys) all.set(key, at);
    const newest = [...all].sort(([ka, a], [kb, b]) => b - a || byString(ka, kb)).slice(0, UNREADABLE_KEPT);
    tx.update(ref, { unreadable: Object.fromEntries(newest) });
    return true;
  });
  if (!kept) throw new LeaseLost();
}

const DELETE = FieldValue.delete();
const byString = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const join = (...parts: string[]) => parts.flatMap((p) => p.split("/")).filter((p) => p !== "").join("/");
const dirOf = (p: string) => p.slice(0, Math.max(p.lastIndexOf("/"), 0));
const imported = (e: TreeEntry | undefined): e is TreeEntry => !!e && e.type === "blob" && IMPORTED_MODES.includes(e.mode);
const cut = (detail: string[]) => detail.slice(0, DETAIL_ENTRIES).map((d) => [...d].slice(0, DETAIL_LENGTH).join(""));

/**
 * Why a document waits, and what that names, as the send is told it; `pullable` when a pull request may carry it instead (call 2);
 * `there`, GitHub's place for it, for a reason that says where GitHub has it (lib/github/inbound.ts `InboundHoldEntry`).
 */
export interface Hold {
  reason: InboundHold;
  detail?: string[];
  pullable?: true;
  there?: string[];
}

/** What a unit of work came to earlier in this pass, kept so a later loop goes on to the rest rather than trying it again. */
interface Outcome {
  holds: [string, InboundHoldEntry][];
}

export interface IngestPass {
  /**
   * The pass, and what each unit of work it refused came to across its loops, for the head it read then: a change to what a
   * mapping syncs, and a new file that didn't come in (lib/github/arrive.ts).
   */
  p: SendPass & { ingested?: { head: string; units: Map<string, Outcome>; arrived?: Map<string, PageEntry>; askedForNewFiles?: true } };
  conn: DocumentData;
  /** Every connected mapping, and every one paused `path-gone`, which is read again, by its root folder's id, in a stable order. */
  mappings: [string, DocumentData][];
  hooks: SendHooks;
  /** Storage, where a new document's id may be claimed already. */
  bucket?: () => SendBucket;
  /** The connection's other mappings, which this pass sends nothing for: paused, or not connected yet (rulings 5a-R12, 5a-R13). */
  resting?: [string, DocumentData][];
}

export interface Ingested {
  holds: Record<string, Hold>;
  outcome: "done" | "deadline" | "lost";
  /** The loop took less than all GitHub changed: `dirty` is set, and the next loop takes the rest, then sends. */
  waits?: true;
  /** What was listed, when nothing was written since: the send's too. */
  listed?: Listed;
  /** The branch as read. */
  read?: BranchRead;
  /** The mappings the send serves this loop: those connected, and one whose folder is back on GitHub, less any this loop paused. */
  mappings: [string, DocumentData][];
  /** Per mapping whose new files this loop planned, the pages GitHub has there that don't come in (lib/github/arrive.ts). */
  notSynced?: Record<string, PageEntry[]>;
  /** Each place this loop found a record at beside what its record keeps, which the send reads a never-sent directory beside too. */
  claimed?: [string, string][];
  /**
   * Each document whose pull request was seen closed but GitHub couldn't yet say how, its close in its grace say: read as open, it holds
   * the send as an open one does, so nothing of it goes beside the copy its close may keep (call 6).
   */
  unsure?: string[];
}

/** Bring home what GitHub changed, for every connected mapping (see the top of this file). `lost` says another attempt holds the lease. */
export async function ingestConnection(s: IngestPass): Promise<Ingested> {
  if (s.mappings.length === 0) return { holds: {}, outcome: "done", mappings: [] };
  const none = { holds: {}, mappings: [] };
  try {
    try {
      return await ingest(s);
    } catch (error) {
      // A path nobody knew of when the branch was read spent what was left to match .bikeshedignore with: what it leaves alone can't be
      // told, so the connection pauses as it does when the branch's read finds so, and this loop sends nothing.
      if (!(error instanceof Paused && error.reason === "ignore-too-large")) throw error;
      await pauseConnection(s, error.reason);
      return { ...none, outcome: "done" };
    }
  } catch (error) {
    if (error instanceof LeaseLost) return { ...none, outcome: "lost" };
    throw error;
  }
}

async function guard(p: SendPass): Promise<void> {
  if (!(await stillOurs(p.db, p.connId, p))) throw new LeaseLost();
}

/**
 * The key a record's `gitOf` keeps each file of a version under: a stored version's by its SHA-256, an older version's by its
 * object (lib/storage.ts), as the send keys them. Undefined for a file the version doesn't hold.
 */
function keysOf(docId: string, versionId: string, v: DocumentData): (rel: string) => string | undefined {
  const stored = isStoredLayout(v) ? new Map(storedFiles(asDocId(docId), v).map((f) => [f.rel, f.sha256 ?? f.key])) : null;
  return (rel) => {
    try {
      return stored ? stored.get(rel) : versionObjectKey(asDocId(docId), versionId, v, rel) ?? undefined;
    } catch {
      return undefined;
    }
  };
}

/** The files of a version too large for GitHub to hold, by their path in it, from the sizes its record lists. */
function tooLargeIn(docId: string, v: DocumentData): Set<string> {
  return new Set(isStoredLayout(v) ? storedFiles(asDocId(docId), v).filter((f) => (f.size ?? 0) > MAX_FILE_BYTES).map((f) => f.rel) : []);
}

/** A record's main path: its own, or for one written before it was kept, what its files say. */
const pathOf = (rec: ItemRecord) => rec.path ?? mainPath(Object.keys(rec.paths));
/** A record's shape, from where the send's layout takes it (`recordShape`); one naming no file yet reads as a directory, as `shapeOf` reads it. */
const shapeOfRecord = (rec: ItemRecord) => recordShape(rec) ?? "directory";

/** What a loose page writes beside its page and the copies it holds, each path to its path in the version, but those `gone` from it. */
function keptLoose(rec: ItemRecord, rels: Map<string, string>, gone: ReadonlySet<string>): { writes: Map<string, string>; copies: Map<string, string> } {
  const page = pathOf(rec);
  return {
    writes: new Map([...rels].filter(([p, rel]) => Object.hasOwn(rec.paths, p) && p !== page && !gone.has(rel))),
    copies: new Map([...rels].filter(([p, rel]) => Object.hasOwn(rec.shown?.copies ?? {}, p) && !gone.has(rel))),
  };
}

/** The page of a version: the file a one-file document is. */
const pageOf = (v: DocumentData) =>
  typeof v.sourceEntry === "string" ? v.sourceEntry : v.format === "markdown" ? "index.md" : typeof v.entry === "string" ? v.entry : "index.html";

/** A Markdown document's rendering, which Bikeshed makes from its Markdown and never takes from GitHub. */
const isRendering = (rel: string, v: DocumentData) =>
  typeof v.entry === "string" && rel === v.entry && rel !== pageOf(v) && (typeof v.sourceEntry === "string" || v.format === "markdown");

/**
 * Where each other file of a loose page is in version `v`: the files its record writes but its page, and the copies it holds, by
 * repository path, each with its path in the version (lib/github/shown.ts `placedAt`). One its version no longer holds has none.
 */
function looseRels(rec: ItemRecord, v: DocumentData): Map<string, string> {
  const page = pageOf(v);
  const rels = (Array.isArray(v.files) ? (v.files as unknown[]) : []).filter((rel): rel is string => typeof rel === "string" && rel !== page && !isRendering(rel, v));
  const path = pathOf(rec);
  const paths = [...Object.keys(rec.paths).filter((p) => p !== path), ...Object.keys(rec.shown?.copies ?? {})];
  return placedAt(paths, rels, [rec.shown?.base ?? dirOf(path), rootOf(rec.shown?.base ?? dirOf(path), page, path)]);
}

/** The branch's entries in path order, so what lies beneath a directory is found without walking them all. */
class Entries {
  private sorted: string[];
  constructor(readonly all: Map<string, TreeEntry>) {
    this.sorted = [...all.keys()].sort(byString);
  }
  beneath(dir: string): string[] {
    const prefix = dir === "" ? "" : `${dir}/`;
    let lo = 0;
    let hi = this.sorted.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (this.sorted[mid] < prefix) lo = mid + 1;
      else hi = mid;
    }
    const out: string[] = [];
    for (let i = lo; i < this.sorted.length && this.sorted[i].startsWith(prefix); i++) out.push(this.sorted[i]);
    return out;
  }
  /** Whether a place holds a document's files: its file, or anything it could own beneath its directory. */
  holds(place: string, shape: "file" | "directory"): boolean {
    if (shape === "file") return imported(this.all.get(place));
    return place !== "" && this.beneath(place).some((p) => imported(this.all.get(p)));
  }
  /** Whether GitHub holds exactly what a record agreed, at its place, and nothing else of it there: nothing to bring home. */
  agrees(rec: ItemRecord): boolean {
    if (rec.moved !== undefined) return false;
    const path = pathOf(rec);
    const same = (p: string, sha: string) => {
      const e = this.all.get(p);
      return imported(e) && e.sha === sha;
    };
    // A loose page agrees while every file it writes and every copy it holds does, wherever each is.
    if (rec.shown) return Object.hasOwn(rec.paths, path) && [...Object.entries(rec.paths), ...Object.entries(rec.shown.copies)].every(([p, sha]) => same(p, sha));
    if (Object.hasOwn(rec.paths, path)) return same(path, rec.paths[path]);
    if (path === "") return false;
    return Object.entries(rec.paths).every(([p, sha]) => same(p, sha)) && this.beneath(path).every((p) => Object.hasOwn(rec.paths, p));
  }
}

async function ingest(s: IngestPass): Promise<Ingested> {
  const { conn } = s;
  const connected = s.mappings.filter(([, m]) => m.state === "connected");
  const listed = await listMapped(s);
  if (listed === "deadline") return { holds: {}, outcome: "deadline", mappings: connected };
  // An unfinished listing is no listing: a document it missed would read as gone. The send finds the same.
  if (listed === "skip") return { holds: {}, outcome: "done", mappings: connected };
  const { roots, records } = listed;
  /** What the send serves: what is still listed once a folder gone from GitHub or a trip has left its mapping out. */
  const serving = () => s.mappings.filter(([id]) => roots.has(id));
  // GitHub is asked whenever a mapping is connected: what it has there may be new. With none, and no record in a tree, it isn't.
  // A pull request seen closed is settled here, one never sent that names no file included (call 6).
  const mine = new Map([...records].filter(([, r]) => roots.has(r.root) && (Object.keys(r.paths).length > 0 || r.moved !== undefined || closedPull(r.pr))));
  if (mine.size === 0 && !connected.some(([id]) => roots.has(id))) {
    // No record names a file: a folder put back from GitHub has nothing to let go.
    await putBackEvery(s.p, s.hooks, s.mappings, listed, null);
    await settleGone(s.p, s.hooks, s.mappings, listed, null);
    return { holds: {}, outcome: "done", listed, mappings: serving() };
  }
  const api = installationApi(Number(conn.installationId), Number(conn.repoId));
  const paths = [...roots.values()];
  let branch: Awaited<ReturnType<typeof readBranch>>;
  try {
    branch = await readBranch(s, api, paths, askedBeside(records, listed.listings.flatMap((l) => l.listing.docs)));
  } catch (error) {
    // The send reads it again, and pauses the connection for what it finds.
    if (!(error instanceof Paused)) throw error;
    await settleGone(s.p, s.hooks, s.mappings, listed, null);
    return { holds: {}, outcome: "done", listed, mappings: serving() };
  }
  const read: BranchRead = { paths, ...branch };
  // Put them back on GitHub for a folder still gone from GitHub: its records let go of their files before anything is decided.
  await putBackEvery(s.p, s.hooks, s.mappings, listed, branch.folders);
  // And for each document asked for one at a time, still gone from GitHub.
  await putBackDocs(s.p, s.hooks, s.mappings, listed, branch.github);
  // A mapping whose folder is gone from GitHub is planned no part of: none of its documents reads as removed. But one GitHub moved
  // into another mapping of the same owner follows it from there, since nothing else could ever answer that move (ruling 5a-R15): so
  // its tree, as listed, and its records stay with the loop, for the plan to decide only that.
  const before = { roots: new Map(roots), listings: [...listed.listings] };
  // Only a mapping its settle left paused `path-gone` departs: never one paused by hand meanwhile (ruling 5a-R16).
  const pathGone = new Set<string>();
  await settleGone(s.p, s.hooks, s.mappings, listed, branch.folders, pathGone);
  const departed: Departed[] = [];
  for (const root of [...pathGone].sort(byString)) {
    const listing = before.listings.find((l) => l.root === root)?.listing;
    const path = before.roots.get(root);
    if (listing && path !== undefined) departed.push({ root, path, listing });
  }
  const kept = (root: string) => roots.has(root) || departed.some((d) => d.root === root);
  for (const [docId, r] of mine) if (!kept(r.root) || (Object.keys(r.paths).length === 0 && r.moved === undefined && !closedPull(r.pr))) mine.delete(docId);
  // Every document here has its file name before what comes in is planned, so a page at exactly a document's path is that
  // document's, never its twin (call 11). Named in the listing too, which the send then lays out from.
  await seedListed(s.p.db, listed);
  const run = new Run(s, api, listed, mine, read, departed);
  return { ...(await run.go()), mappings: serving() };
}

/**
 * GitHub's files for a revise, read: what to lay over the version and remove from it, the paths the change names, and for a loose
 * page what it writes and the copies it holds once it lands, each with its path in the version (lib/github/shown.ts).
 */
interface Ready {
  overlay: { rel: string; data: Buffer }[];
  remove: string[];
  detail: string[];
  loose?: { writes: Map<string, string>; copies: Map<string, string> };
  /** The never-sent files a revise onto a newer version keeps, hashed from Bikeshed's bytes, by the key a record's cache keeps each under. */
  kept?: Record<string, { gitSha: string; text: boolean }>;
}

/**
 * The most bytes a file read from GitHub may have: the most Bikeshed syncs either way, for a file of any kind, since one it read
 * but would not send back could never take a change from Bikeshed; and no more than a version holds besides its media.
 */
const fileCap = (rel: string): number => (isStageable(rel) ? MAX_FILE_BYTES : Math.min(MAX_FILE_BYTES, MAX_BUNDLE_BYTES));

/** A unit of work: a document, or a folder moved or put in the Trash whole. */
const unitOf = (a: InboundAction) => ("docId" in a ? a.docId : `folder:${a.folderId}`);
/** A document or a folder put in the Trash, or a listing taken out of its folder: what the breaker weighs. */
const isDeletion = (a: InboundAction) => a.kind === "trash" || a.kind === "trashFolder" || a.kind === "unplace";

/** The most records of a resting mapping one mapping remembers waiting in it, the newest kept (ruling 5a-R15). */
export const PARKED_KEPT = 500;

/** What a mapping remembers of a resting mapping's records GitHub moved into it, by document: where, from which path, and since when. */
type Remembered = Record<string, { place: string; from: string; at: number }>;

/** A mapping's `parked`, what it remembers, read as it is stored, anything else dropped. */
function rememberedOf(m: DocumentData | undefined): Remembered {
  const out: Remembered = {};
  const raw = m?.parked as Record<string, unknown> | undefined;
  if (raw === null || typeof raw !== "object") return out;
  for (const [docId, v] of Object.entries(raw)) {
    const e = v as { place?: unknown; from?: unknown; at?: unknown } | null;
    if (e && typeof e.place === "string" && typeof e.from === "string" && typeof e.at === "number") out[docId] = { place: e.place, from: e.from, at: e.at };
  }
  return out;
}

/** A mapping whose folder is gone from GitHub this loop, paused `path-gone`, with its tree as the loop listed it (ruling 5a-R15). */
interface Departed {
  root: string;
  path: string;
  listing: Listed["listings"][number]["listing"];
}

/** A record with the place, files and GitHub's place a pull request let go of left it (`InboundPlan.left`): no `moved` when it has none. */
function leftRecord(rec: ItemRecord, left: NonNullable<InboundPlan["left"]>[string]): ItemRecord {
  const { moved: _moved, ...rest } = rec;
  return { ...rest, path: left.path, paths: left.paths, ...(left.moved !== undefined ? { moved: left.moved } : {}) };
}

/**
 * What settling a pull request weighs (call 6): the working copy it last carried, its kind, whether GitHub merged it, and whether it was
 * carried past the close, so is let go of as stale (`stale`).
 */
function settlingOf(pr: PullRecord, stale: boolean): NonNullable<InboundInput["records"][string]["settling"]> {
  return {
    version: pr.carried!.version,
    paths: pr.paths ?? {},
    kind: pr.kind,
    ...(pr.carried!.draft !== undefined ? { draft: pr.carried!.draft } : {}),
    ...(pr.closed?.merged ? { merged: true as const } : {}),
    ...(stale ? { stale: true as const } : {}),
  };
}

/** One loop's ingest, from what was listed and read. */
class Run {
  private readonly p: IngestPass["p"];
  private readonly db: Firestore;
  private readonly head: { sha: string; tree: string };
  private readonly entries: Entries;
  private readonly mappingData: Map<string, DocumentData>;
  /** Each listed document, with the root of the tree it was listed in, and whether it is a listing of somebody else's there. */
  private readonly docs = new Map<string, { data: DocumentData; folderId: string; root: string; placed?: true }>();
  /** Each listed folder, with the root of its tree. */
  private readonly folders = new Map<string, { parentId: string | null; name: string; dir: string; ownerUid: string; root: string }>();
  /** Each folder by its directory, as it is now: made and moved folders included. */
  private readonly atDir = new Map<string, string>();
  /** The current version of each document GitHub changed. */
  private readonly versions = new Map<string, DocumentData>();
  /** For each of those whose current version is newer than its record's, with no draft, the version its record agrees. */
  private readonly agreedVersions = new Map<string, DocumentData>();
  /** The current version of each loose page Put back let go of its files, which still writes them (ruling 4b-R46). */
  private readonly letGoVersions = new Map<string, DocumentData>();
  /** For each newer version that differs from its record only in files never sent, those with a place on GitHub, by version path. */
  private readonly unsentMarked = new Map<string, string[]>();
  /**
   * Each document never sent that the send would carry, laid out as a directory GitHub holds as its own shape: that directory's name,
   * so what GitHub has there is that document's (rulings 5a-R31, 5a-R37). Read once a loop, before what comes in is planned.
   */
  private readonly unsentDirs = new Map<string, string>();
  private readonly via: string;
  /** What this loop holds, by document. */
  private readonly holds = new Map<string, InboundHoldEntry>();
  /** Each record's `moved` as it now stands, where this loop wrote it. */
  private readonly movedNow = new Map<string, string | undefined>();
  /** GitHub's place for each document this loop moved or held with one. */
  private readonly movedWant = new Map<string, string>();
  /** Each record's `followed` as it now stands, where this loop wrote it. */
  private readonly followedNow = new Map<string, string | undefined>();
  /** Where a pass took each document following GitHub, for one GitHub has somewhere else again, while no move from there is made (ruling R93). */
  private readonly followedWant = new Map<string, string>();
  /** The git SHAs of the files brought in, by the SHA-256 of their bytes. */
  private readonly hashes = new Map<string, { gitSha: string; text: boolean }>();
  /** Mappings with something left for a later loop or pass: their `seenSha` stays. */
  private readonly unfinished = new Set<string>();
  /** Documents whose `moved` this loop leaves as it found it. */
  private readonly untouched = new Set<string>();
  /**
   * A listing this loop took out, or put in the Trash with its folder: the document may sync through another listing now, in a folder
   * its name holds in that the loop's listing doesn't know, so arrivals weigh names in a loop of their own (ruling 4b-R57). A listing
   * moved is moved in the loop's listing too, so its name already holds where it went.
   */
  private homesMoved = false;
  /** Mappings the breaker paused this loop: the send leaves them alone. */
  private readonly tripped = new Set<string>();
  private wrote = false;
  /** A relocation Bikeshed overtook during the pass: nothing is sent this loop, and the next decides it afresh (ruling R87). */
  private overtaken = false;
  /** What GitHub couldn't give and when, as the connection remembers it and as this loop added to it. */
  private readonly unreadable: Record<string, number>;
  /** New units refused for their bytes alone, as the connection remembers them, and those this loop refused (ruling 4b-R53). */
  private readonly refusedUnits: Record<string, RefusedUnit>;
  private readonly refusedNow = new Map<string, RefusedUnit>();
  /** Whether a record named a file in a connected tree when the loop began. */
  private readonly hadRecords: boolean;
  /** What a loose page of each mapping may show, worked out once a loop (`shownScope`). */
  private readonly scopes = new Map<string, (path: string) => boolean>();
  /** Who writes what loose pages show, worked out once a loop (`owners`). */
  private writers: ArriveContext["owners"] | null = null;
  /** Every path the records account for on the branch, as this loop's inbound plan has them (`InboundPlan.claims`). */
  private claimed: ReadonlySet<string> = new Set();
  /** Where each record of a resting mapping went, in a served mapping that claims it, as this loop's plan has it (ruling 5a-R15). */
  private parked: NonNullable<InboundPlan["parked"]> = {};
  /** Each loose page's copies Bikeshed changed, which no import of GitHub's touches (ruling 4b-R33). */
  private readonly keptCopies = new Map<string, Set<string>>();
  /** Each record whose pull request GitHub merged or a person closed, still closed now, which this loop settles (call 6). */
  private readonly settling = new Map<string, PullRecord>();
  /** Who merged or closed each pull request this loop settles, as the `pull_request` webhook kept them for that close (ruling 5a-R60). */
  private readonly settledBy = new Map<string, { act: "merged" | "closed"; login: string | null }>();
  /**
   * Each one GitHub couldn't say of for now, or whose read met a 401, a credential GitHub no longer takes, which the next pass's reach
   * of the repository turns into a pause (ruling 6a-R15); never one GitHub refuses for good to show, so it never waits for good: it
   * waits, its pull request read as open, GitHub's change to it not taken.
   */
  private readonly unsure = new Set<string>();
  /**
   * Of those in `settling`, each Bikeshed carried further after GitHub closed it, or that GitHub can't say for good it didn't: what
   * it carried last may never have been in what was closed, so the plan lets go of it as stale, never settled (call 6).
   */
  private readonly past = new Set<string>();
  /** What each never-sent document's claim names from now on, as this loop's plan has it (`InboundPlan.reclaimed`). */
  private reclaims: NonNullable<InboundPlan["reclaimed"]> = {};
  /** What the records claim as a settle reads them (`claimsAtSettle`), once a loop. */
  private settleClaims: ReturnType<typeof ownedByRecords> | null = null;

  constructor(
    private readonly s: IngestPass,
    private readonly api: GithubApi,
    private readonly listed: Listed,
    private readonly mine: Map<string, ItemRecord>,
    private readonly read: BranchRead,
    private readonly departed: Departed[] = [],
  ) {
    this.p = s.p;
    this.db = s.p.db;
    this.head = read.head;
    this.entries = new Entries(read.github);
    this.mappingData = new Map(s.mappings);
    this.hadRecords = mine.size > 0;
    for (const { root, listing } of listed.listings) {
      for (const f of listing.folders) {
        this.folders.set(f.id, { parentId: f.parentId, name: f.name, dir: f.dir, ownerUid: f.ownerUid, root });
        this.atDir.set(f.dir, f.id);
      }
      for (const d of listing.docs) this.docs.set(d.id, { data: d.data, folderId: d.folderId, root, ...(d.placed ? { placed: true as const } : {}) });
    }
    // A folder gone from GitHub: its tree as listed, for the plan to follow what GitHub moved out of it into another mapping. A document
    // a served tree lists is that tree's.
    for (const { root, listing } of departed) {
      for (const f of listing.folders) {
        this.folders.set(f.id, { parentId: f.parentId, name: f.name, dir: f.dir, ownerUid: f.ownerUid, root });
        this.atDir.set(f.dir, f.id);
      }
      for (const d of listing.docs) if (!this.docs.has(d.id)) this.docs.set(d.id, { data: d.data, folderId: d.folderId, root, ...(d.placed ? { placed: true as const } : {}) });
    }
    const push = s.conn.lastPush as { login?: unknown; after?: unknown } | undefined;
    // The head's pusher, unless it is this App's bot: what Bikeshed itself pushed brings nothing in, so an edit taken in at its head
    // was pushed by somebody before it, whom the push doesn't name.
    const pusher = push?.after === this.head.sha && typeof push.login === "string" && push.login !== "" && !isOwnBot(push.login) ? push.login : null;
    this.via = githubVia(pusher, this.head.sha);
    const remembered = s.conn.unreadable as Record<string, number> | undefined;
    this.unreadable = { ...(remembered !== null && typeof remembered === "object" ? remembered : {}) };
    const refused = s.conn.refusedUnits as Record<string, RefusedUnit> | undefined;
    this.refusedUnits = { ...(refused !== null && typeof refused === "object" ? refused : {}) };
  }

  /**
   * Each record whose pull request the pulls step saw merged or closed by a person (lib/github/closes.ts), asked about again before it
   * is settled (call 6):
   * - reopened since, it is open again and nothing settles;
   * - reopened since and merged or closed again before a pass saw it open, its record is marked first for the close this read finds,
   *   so a merge is weighed as one, whatever the first close was (ruling 5a-R56);
   * - merged or closed into a branch other than the connected one, retargeted there, it is let go of as a bot's close is: the
   *   connected branch never had that answer (ruling 5a-R56);
   * - closed by a bot, by who the webhook keeps closed it now (`closerOf`, read afresh), it is let go of, nothing changed in Bikeshed;
   *   closed with no closer kept for it yet, its webhook possibly on its way, it waits;
   * - carried further after GitHub closed it, Bikeshed's commit on its branch past the head GitHub closed it at, what the record says it
   *   carried was never in what was merged or closed: never settled, and the plan lets go of it as stale (`past`), what a merge left on
   *   GitHub becoming its record's GitHub side as for any document changed since; and so is one GitHub's compare can't place for good,
   *   whose carry may have been (`descent`), so nothing is dropped on a guess, and one whose record still holds a commit written ahead
   *   (`next`), which the pulls step, seeing it closed, couldn't show was the working copy as it is now (decision 7);
   * - GitHub having it no more, answering 404, or refusing for good to show it, it is closed by nobody: nothing settles and nothing is
   *   dropped, and it is let go of as a bot's close is, or, seen merged, as stale, so what that merge left is its record's GitHub side
   *   (decisions 4 and 6, ruling 6a-R9);
   * - otherwise still closed, this loop settles it, and the version it makes names who merged or closed it, as the webhook kept them
   *   for that close (ruling 5a-R60).
   * GitHub failing to say for now, it waits, read as open; a refusal for good is never waited on, since it never ends, and one in
   * listing a taken pull request's files or showing where it started lets it go, as a list it can't give whole does. One whose
   * document left the trees this pass reads, that carried nothing, or whose document a public or internal repository may no longer
   * hold, withheld, is let go of: a document no longer syncing has no copy on GitHub to become, and its copy there goes as any withheld
   * document's does, which settling would read as GitHub's removal (ruling 5a-R45). A wait GitHub asks for is thrown, for the pass to
   * keep.
   */
  private async seeSettling(): Promise<void> {
    let closers: unknown;
    let fresh = false;
    for (const [docId, rec] of [...this.mine].sort(([a], [b]) => byString(a, b))) {
      const pr = rec.pr;
      if (!closedPull(pr)) continue;
      if (!this.docs.has(docId) || pr.number === undefined || pr.carried === undefined || (await this.withheld(docId))) {
        await this.letGo(docId);
        continue;
      }
      let seen: Pull | "gone";
      // Bikeshed's head past the one GitHub closed it at, or GitHub unable to say for good: either way what it carried may never have
      // been in what was closed, so only a plain "not" settles.
      let past: Awaited<ReturnType<typeof descent>> = "not";
      try {
        seen = await readPull(this.api, this.s.conn.repoId, pr.number);
        if (seen !== "gone" && seen.state === "closed" && seen.headSha !== "" && pr.head !== undefined && seen.headSha !== pr.head) {
          past = await descent(this.api, this.s.conn.repoId, seen.headSha, pr.head);
        }
      } catch (error) {
        // GitHub failing for now: it waits, read as open. A refusal for good never ends, so it is never waited on (`readPull`).
        if (!(error instanceof GithubError) || asksToWait(error)) throw error;
        console.warn(`[github] a closed pull request waits: ${this.p.connId} ${error.status}`);
        this.unsure.add(docId);
        continue;
      }
      // GitHub has it no more, or refuses for good to show it: closed by nobody, nothing settles and nothing is dropped (decision 6).
      // Let go of as a bot's close is; one the pulls step saw merged as stale, so what that merge left on GitHub where it has the
      // document becomes its record's GitHub side, never a copy no record names (decision 4).
      if (seen === "gone") {
        if (pr.closed?.merged) {
          this.settling.set(docId, pr);
          this.past.add(docId);
        } else await this.letGo(docId);
        continue;
      }
      if (seen.state === "open") {
        const { closed: _closed, ...open } = pr;
        await this.writePr(docId, pr, open);
        continue;
      }
      if (seen.baseRef !== String(this.s.conn.branch)) {
        await this.letGo(docId);
        continue;
      }
      // Reopened since the pulls step marked it, and merged or closed again before a pass saw it open: the mark says the close this read
      // finds before anything is decided by it, so a merge settles or is let go of as a merge, what it left becoming its record's GitHub
      // side, and its branch is deleted at the head GitHub merged (decision 4, ruling 5a-R56; seeds 98000315, 98000695).
      let marked: PullRecord = pr;
      if (!markedFor(pr.closed, seen)) {
        await this.writePr(docId, pr, { ...pr, closed: closedMark(seen, this.p.now()) });
        const now = this.mine.get(docId)?.pr;
        if (!closedPull(now) || !markedFor(now.closed, seen)) {
          // Its record changed under the pass: the send holds it as one not yet settled until a pass reads it again (decision 5).
          this.unsure.add(docId);
          continue;
        }
        marked = now;
      }
      // Who closed it, as the webhook keeps it now: a delivery that came after the pulls step looked counts.
      if (!fresh) {
        closers = (await connectionRef(this.db, this.p.connId).get()).data()?.closers;
        fresh = true;
      }
      if (!seen.merged) {
        const by = closerOf(closers, seen, this.p.now());
        if (by === "bot") {
          await this.letGo(docId);
          continue;
        }
        if (by === "unknown") {
          this.unsure.add(docId);
          continue;
        }
      }
      // Carried past the close, or GitHub unable to say for good: never settled, but let go of as stale by the plan, so what a merge
      // left on GitHub where it has the document becomes its record's GitHub side, as for any document changed since (call 6). So is
      // one whose record still holds a commit written ahead (`next`): the pulls step, seeing it closed, found what its head held of
      // Bikeshed's copy is not the working copy now, a draft discarded since say, or couldn't read it, so what the record says it
      // carried may not be what was closed (decision 7, lib/github/pulls.ts `carriedAtClose`).
      if (past !== "not" || marked.next !== undefined) {
        this.settling.set(docId, marked);
        this.past.add(docId);
        continue;
      }
      // Asked only once nothing else lets it go: a bot's close, or one still in its grace, reads nothing more.
      let added: boolean;
      try {
        added = await this.addedBeneath(docId, rec, marked, seen.merged);
      } catch (error) {
        if (!(error instanceof GithubError) || asksToWait(error)) throw error;
        // GitHub refusing for good to list what it brought or show where it started can't say which files were the document's, as
        // when it can't list them whole: let go of, never waited on for good (ruling 6a-R9). Failing for now, it waits, read as open,
        // and so does a 401, a credential GitHub no longer takes, which says nothing of the pull request: the next pass's reach of
        // the repository pauses the connection for it (ruling 6a-R15).
        if (error.permanent && error.status !== 401) added = true;
        else {
          console.warn(`[github] a closed pull request waits: ${this.p.connId} ${error.status}`);
          this.unsure.add(docId);
          continue;
        }
      }
      if (added) {
        await this.letGo(docId);
        continue;
      }
      this.settling.set(docId, marked);
      this.settledBy.set(docId, { act: seen.merged ? "merged" : "closed", login: keptCloser(closers, seen)?.login || null });
    }
  }

  /**
   * Whether GitHub's place for a never-sent document's `taken` pull request, where the document is now, holds a file that is none of
   * the document's, so that settling would make it the document's (ruling 5a-R36):
   * - one another record claims there, at its files, where GitHub renamed or moved it, where a mapping remembers it went, or what its
   *   pull request carries (send.ts `ownedByRecords`), whatever the pull request brought: it is that record's, and the document waits
   *   beside it as the send holds it (rulings 5a-R40, 5a-R43);
   * - beneath a directory, one its pull request doesn't carry, didn't bring in its own changes when merged (GitHub's list of the pull
   *   request's files, its head against where it left the connected branch, so a file a person added on its branch counts and one the
   *   connected branch brought in by Update branch doesn't), and GitHub didn't have there when it opened (its `base`): a page pushed
   *   beside the pull request while it was open, say.
   * Let go of instead, nothing is dropped, and the send weighs the document as it weighs any never sent beside what GitHub holds there
   * (lib/github/classify.ts `directoryReading`). Only files a unit could hold count, as there. GitHub unable to list the pull request's
   * files whole, or to show its start, can't say which were the document's, and it is let go of all the same. Each is asked only while
   * some such file is left to place (rulings 5a-R42, 5a-R43).
   */
  private async addedBeneath(docId: string, rec: ItemRecord, pr: PullRecord, merged: boolean): Promise<boolean> {
    const d = this.docs.get(docId);
    const dir = d ? this.folders.get(d.folderId)?.dir : undefined;
    const shape = d ? this.carriedShape(d, rec) : undefined;
    if (pr.kind !== "taken" || !pr.paths || pr.number === undefined || !d || dir === undefined || shape === undefined) return false;
    const kind = kindOf(d.data);
    const fileName = String(d.data.fileName);
    const at = join(dir, shape === "directory" ? directoryOf(kind, fileName) : fileName);
    const here =
      shape === "directory"
        ? this.entries.beneath(at).filter((path) => imported(this.read.github.get(path)) && !leftOut(path.slice(at.length + 1), kind) && !this.read.ignored(path, false))
        : imported(this.read.github.get(at))
          ? [at]
          : [];
    const theirs = this.claimsAtSettle()(docId);
    if (here.some((path) => theirs.owned(path) || theirs.claimed(path))) return true;
    if (shape !== "directory") return false;
    let left = here.filter((path) => !Object.hasOwn(pr.paths!, path));
    if (left.length === 0) return false;
    if (merged) {
      const brought = await pullFiles(this.api, this.s.conn.repoId, pr.number);
      if (brought === null || brought.incomplete) return true;
      const own = new Set(brought.files.filter((f) => f.status !== "removed").map((f) => f.path));
      left = left.filter((path) => !own.has(path));
      if (left.length === 0) return false;
    }
    const there = await this.directoryAt(pr.base, at);
    if (there === null) return true;
    return left.some((path) => !there.has(path));
  }

  /**
   * What the records claim as a settle reads them, before this loop's plan: each record's own places, and where each mapping remembers
   * a resting mapping's record went (send.ts `ownedByRecords`), worked out once a loop.
   */
  private claimsAtSettle(): ReturnType<typeof ownedByRecords> {
    if (this.settleClaims) return this.settleClaims;
    const places: [string, string][] = [];
    for (const [, m] of [...this.s.mappings, ...(this.s.resting ?? [])]) for (const [docId, at] of Object.entries(rememberedOf(m))) places.push([docId, at.place]);
    this.settleClaims = ownedByRecords(this.listed.records, places);
    return this.settleClaims;
  }

  /** The entries beneath `at` in commit `sha`'s tree, or `null` when GitHub can't show that commit or that tree. */
  private async directoryAt(sha: string, at: string): Promise<Map<string, TreeEntry> | null> {
    const commit = await readCommit(this.api, this.s.conn.repoId, sha);
    if (!commit) return null;
    try {
      return (await readMappingTrees(this.api, this.s.conn.repoId, commit.tree, [at])).get(at)!.entries;
    } catch (error) {
      if (error instanceof Paused) return null;
      throw error;
    }
  }

  /**
   * Whether a document listed here by somebody else, filed, is one a public or internal repository may not hold now, as the send
   * withholds it (lib/github/send.ts, ruling R47): it no longer syncs. A document at home goes with its folder, and is never withheld.
   */
  private async withheld(docId: string): Promise<boolean> {
    const d = this.docs.get(docId);
    if (!d?.placed) return false;
    const home = (folderId: string) => this.db.collection("folders").doc(folderId).get().then((snap) => snap.data());
    return !(await repoMayHold(this.s.conn.visibility, d.data, home, this.p.now()));
  }

  /**
   * Let go of a pull request seen closed, settled or not: `closing` beside `closed`, and the pulls step deletes its branch and lets `pr`
   * go. `left`, the record's place, files and GitHub's place from now on, as the plan found them (`InboundPlan.left`), in the same write.
   */
  private async letGo(docId: string, left?: NonNullable<InboundPlan["left"]>[string]): Promise<void> {
    const pr = this.mine.get(docId)?.pr;
    if (pr) await this.writePr(docId, pr, { ...pr, closing: true }, left);
  }

  /**
   * A record's `pr` written under the lease, only while it still names `expect` as far as it has gone, and with it `left`'s place,
   * files and `moved` (none when it has none).
   */
  private async writePr(docId: string, expect: PullRecord, next: PullRecord, left?: NonNullable<InboundPlan["left"]>[string]): Promise<void> {
    const connRef = connectionRef(this.db, this.p.connId);
    const itemRef = connRef.collection("items").doc(docId);
    await guard(this.p);
    const kept = await this.db.runTransaction(async (tx) => {
      const c = await tx.get(connRef);
      if (!c.exists || !ours(this.p, c.data()?.lease)) return "lost" as const;
      const had = recordOf((await tx.get(itemRef)).data());
      if (!had || !samePull(had.pr, expect)) return "moved" as const;
      tx.update(itemRef, { pr: next, ...(left ? { path: left.path, paths: left.paths, moved: left.moved ?? DELETE } : {}) });
      return "kept" as const;
    });
    if (kept === "lost") throw new LeaseLost();
    if (kept === "moved") return;
    this.wrote = true;
    const rec = this.mine.get(docId);
    if (rec) this.mine.set(docId, { ...(left ? leftRecord(rec, left) : rec), pr: next });
    // The listing the send may take says the same of where the record has it.
    const listed = left ? this.listed.records.get(docId) : undefined;
    if (listed && left) this.listed.records.set(docId, leftRecord(listed, left));
  }

  /**
   * A never-sent document's record naming what a pull request let go of left on GitHub, which GitHub renamed or moved since
   * (`InboundPlan.reclaimed`): its place and files from now on, and no `moved`, written under the lease only while it still names no
   * version and the files this loop read (call 6, ruling 6a-R12).
   */
  private async reclaim(docId: string, claim: NonNullable<InboundPlan["reclaimed"]>[string]): Promise<void> {
    const had = this.mine.get(docId);
    if (!had) return;
    const connRef = connectionRef(this.db, this.p.connId);
    const itemRef = connRef.collection("items").doc(docId);
    const same = (a: Record<string, string>, b: Record<string, string>) => Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([p, sha]) => b[p] === sha);
    await guard(this.p);
    const kept = await this.db.runTransaction(async (tx) => {
      const c = await tx.get(connRef);
      if (!c.exists || !ours(this.p, c.data()?.lease)) return "lost" as const;
      const now = recordOf((await tx.get(itemRef)).data());
      if (!now || now.version !== null || !same(now.paths, had.paths)) return "moved" as const;
      tx.update(itemRef, { path: claim.path, paths: claim.paths, moved: DELETE });
      return "kept" as const;
    });
    if (kept === "lost") throw new LeaseLost();
    if (kept === "moved") return;
    this.wrote = true;
    this.mine.set(docId, leftRecord(had, claim));
    this.movedNow.set(docId, undefined);
    const listed = this.listed.records.get(docId);
    if (listed) this.listed.records.set(docId, leftRecord(listed, claim));
  }

  /** Whether GitHub couldn't give `key` under an hour ago: it isn't asked for again yet. */
  private skips(key: string): boolean {
    return skipsUnreadable({ unreadable: this.unreadable }, key, this.p.now());
  }

  /** GitHub still couldn't give `key` after its tries, or refused it for good: remembered, here and on the connection, so no pass spends its time on it again within the hour. */
  private async remember(key: string): Promise<void> {
    this.unreadable[key] = this.p.now();
    await rememberUnreadable(this.p, [key]);
  }

  private mapping(root: string) {
    const m = this.mappingData.get(root) ?? {};
    return { ownerUid: String(m.ownerUid ?? ""), ownerEmail: String(m.ownerEmail ?? "").toLowerCase() };
  }

  /**
   * The mapping's owner, acting through GitHub, settling a pull request: its version names who merged or closed it, by the webhook's
   * sender for that close, never by the push its merge made, and GitHub alone when no delivery named one (ruling 5a-R60).
   */
  private settleActor(root: string, docId: string): ManagementContext["actor"] {
    const by = this.settledBy.get(docId);
    return githubActor(this.mapping(root), root, githubVia(by?.login ?? null, this.head.sha, by?.act ?? "pushed"));
  }

  /** The mapping's owner, acting through GitHub. */
  private ctxOf(root: string): ManagementContext {
    const m = this.mapping(root);
    return { db: this.db, caller: { uid: m.ownerUid, emailLower: m.ownerEmail, channel: "github", tokenId: `github:${root}` }, actor: githubActor(m, root, this.via) };
  }

  async go(): Promise<Omit<Ingested, "mappings">> {
    await this.seeSettling();
    await this.readVersions();
    let input: InboundInput;
    try {
      input = await this.input();
    } catch (error) {
      if (error instanceof Late) return { holds: {}, outcome: "deadline" };
      throw error;
    }
    const plan = planInbound(input);
    this.claimed = new Set(plan.claims);
    // A pull request seen closed whose document Bikeshed changed since it was carried, or carried past the close, or that no longer
    // stands where it was carried, or whose record .bikeshedignore leaves alone, which the plan plans nothing for (decision 8): let go
    // of, nothing dropped, and the send weighs the document as it would with none, its record as the plan leaves it (call 6). What a
    // stale or forgotten one left on GitHub where it has the document becomes its record's GitHub side in the same write (ruling
    // 6a-R20), so none of it is ever new, in the document's way or written beside, and the document, changed on both sides, goes in a
    // new pull request, or waits where such a document waits, refused `ignored` while the line stands.
    for (const docId of plan.letGo ?? []) await this.letGo(docId, plan.left?.[docId]);
    // A never-sent document's claim of what a pull request let go of left on GitHub, which GitHub renamed or moved since: its record
    // names GitHub's place from now on where Bikeshed has it there already, and once its move there is made where the plan follows
    // GitHub (`relocate`), never before, so a move refused never reads as one of Bikeshed's (ruling 6a-R12).
    this.reclaims = plan.reclaimed ?? {};
    const moving = new Set(plan.actions.flatMap((a) => (a.kind === "move" || a.kind === "place" || a.kind === "rename" ? [a.docId] : [])));
    for (const [docId, claim] of Object.entries(this.reclaims)) if (!moving.has(docId)) await this.reclaim(docId, claim);
    // What .bikeshedignore leaves alone is none of this loop's: its record stays as it is, `moved` and `followed` included, and it
    // counts for nothing the breaker weighs (lib/github/inbound.ts).
    for (const docId of plan.alone ?? []) this.mine.delete(docId);
    // One whose record keeps a place in a mapping that takes no changes now stays exactly as it is, held for that mapping: nothing of
    // it there is read, and its `moved` must outlast this loop (ruling 5a-R13).
    for (const docId of plan.waiting ?? []) this.mine.delete(docId);
    // A folder gone from GitHub: only what the plan follows out of it is this loop's, and every other record of it stays exactly as it
    // is, its folder paused `path-gone` (ruling 5a-R15).
    // One the plan re-roots, a pass having stopped after taking it out of such a folder, is the plan's too (ruling 5a-R16).
    const departing = new Set([...(plan.departing ?? []), ...Object.keys(plan.rehome ?? {})]);
    for (const [docId, rec] of [...this.mine]) if (this.departed.some((d) => d.root === rec.root) && !departing.has(docId)) this.mine.delete(docId);
    for (const [docId, hold] of Object.entries(plan.holds)) this.hold(docId, hold);
    // A record of an open pull request's alone, for a document never sent, names no file, so it is none of this loop's until the plan
    // finds GitHub renamed the file it is taken by: then its record keeps GitHub's place, as any record whose rename waits (call 6).
    for (const [docId, hold] of Object.entries(plan.holds)) {
      const rec = this.listed.records.get(docId);
      if (hold.moved !== undefined && rec && !this.mine.has(docId) && pullIsOpen(rec.pr) && rec.version === null && Object.keys(rec.paths).length === 0) this.mine.set(docId, rec);
    }
    // Where a mapping remembered a record went, found again now that record's own mapping is served: written as its `moved` before the
    // memory is let go, so a loop that stops before the move, a wait GitHub asks for or the loop's budget, never loses the place
    // (ruling 5a-R16).
    const adopted = Object.entries(plan.adopted ?? {}).sort(([a], [b]) => byString(a, b));
    for (const [docId, place] of adopted) this.movedWant.set(docId, place);
    await this.writeMoved(adopted.map(([docId, place]) => [docId, place, Object.hasOwn(plan.followed, docId) ? plan.followed[docId] : this.followedOf(docId)]));
    this.parked = plan.parked ?? {};
    await this.rememberParked();
    // One a pass took into another mapping of the same owner and stopped before its record became that mapping's: it becomes it now,
    // before anything else, as the plan decided it (ruling R85).
    const rehomed = new Map<string, string[]>();
    for (const [docId, root] of Object.entries(plan.rehome ?? {})) rehomed.set(root, [...(rehomed.get(root) ?? []), docId]);
    for (const [root, docIds] of [...rehomed].sort(([a], [b]) => byString(a, b))) await this.rehome(docIds.sort(byString), root);
    // A document that left its tree: where GitHub has it, which its record keeps, so the send removes it there too (ruling R64).
    for (const [docId, place] of Object.entries(plan.leftAt)) this.movedWant.set(docId, place);
    // Where a pass took a document following GitHub, which its record keeps while it waits (ruling R93).
    for (const [docId, place] of Object.entries(plan.followed)) this.followedWant.set(docId, place);
    // GitHub's place for a document it moved to where Bikeshed has it, which its record keeps until the send agrees it there.
    for (const [docId, place] of Object.entries(plan.metAt)) this.movedWant.set(docId, place);

    // Each mapping's deletions go to the Trash only on the breaker's verdict (lib/github/breaker.ts).
    const verdicts = await this.breaker(plan);
    const actions = plan.actions.filter((a) => !isDeletion(a) || verdicts.get(this.rootOf(a)) === "trash");

    // What this loop takes: units in the plan's order, up to the budget. One this pass already tried keeps what it came to, but only
    // at the head it was tried at: another head may have moved on whatever it came to, and is decided afresh.
    if (this.p.ingested?.head !== this.head.sha) this.p.ingested = { head: this.head.sha, units: new Map(), arrived: new Map() };
    const memory = this.p.ingested.units;
    const units = [...new Set(actions.map(unitOf))];
    const revises = new Map(actions.flatMap((a) => (a.kind === "revise" ? [[a.docId, a] as const] : [])));
    const take = new Set<string>();
    let waits = false;
    for (const u of units) {
      const was = memory.get(u);
      if (was) {
        for (const [docId, hold] of was.holds) this.hold(docId, hold);
        continue;
      }
      if (waits || take.size >= INGEST_DOCUMENTS) {
        waits = true;
        this.wait(u);
        continue;
      }
      take.add(u);
    }
    /** GitHub's place for each document the plan moves or renames on its own. */
    const relocated = new Map<string, string>();
    for (const a of actions) if (a.kind === "move" || a.kind === "place" || a.kind === "rename") relocated.set(a.docId, this.targetOf(a, this.mine.get(a.docId)!));

    // GitHub's files, read before anything is written, within the loop's bytes.
    const ready = new Map<string, Ready>();
    let bytes = 0;
    /** Units this loop's reads came to something for, held or ready: only a loop that tried none hands over (ruling R89). */
    let tried = 0;
    for (const u of units) {
      if (!take.has(u)) continue;
      const revise = revises.get(u);
      if (!revise || this.holds.has(u)) continue;
      const sizeOf = (f: { repoPath: string }) => this.read.github.get(f.repoPath)?.size ?? 0;
      const put = revise.put.filter((f) => !isRendering(f.rel, this.versions.get(u) ?? {}));
      const listedBytes = put.reduce((n, f) => n + sizeOf(f), 0);
      // More than a version may hold, as GitHub lists it: it waits, naming its largest file, and nothing of it is read.
      if (listedBytes > MAX_VERSION_BYTES) {
        const largest = [...put].sort((x, y) => sizeOf(y) - sizeOf(x) || byString(x.repoPath, y.repoPath))[0];
        const moved = relocated.get(u);
        this.hold(u, { reason: "too-large-on-github", detail: [largest.repoPath], ...(moved !== undefined ? { moved } : {}) });
        memory.set(u, { holds: [[u, this.holds.get(u)!]] });
        tried += 1;
        continue;
      }
      // The first unit of a loop goes however large (but never past a version's cap); a later one waits for a loop of its own.
      if (bytes > 0 && bytes + listedBytes > INGEST_BYTES) {
        // This one and every unit after it wait.
        waits = true;
        for (const later of units.slice(units.indexOf(u))) if (take.delete(later)) this.wait(later);
        break;
      }
      const got = await this.fetch(revise);
      bytes += got.bytes;
      if (got.late) {
        // Too little time left before the hard stop to read it. With no unit tried yet, the pass hands over, and the continuation,
        // with time of its own, starts with it. Otherwise it and every unit after it wait for the next loop, and what the tried
        // ones came to stands, the ready written and the holds kept for the send, never thrown away for a continuation to pay
        // for again (ruling R89).
        if (tried === 0) {
          await this.flushHashes();
          return { holds: {}, outcome: "deadline" };
        }
        waits = true;
        for (const later of units.slice(units.indexOf(u))) if (take.delete(later)) this.wait(later);
        break;
      } else if (got.hold) {
        // Nothing of GitHub's change comes in, its move or rename included, which waits with it.
        const moved = relocated.get(u);
        this.hold(u, { ...got.hold, ...(moved !== undefined ? { moved } : {}) });
        memory.set(u, { holds: [[u, this.holds.get(u)!]] });
        tried += 1;
      } else if (got.ready) {
        ready.set(u, got.ready);
        tried += 1;
      }
    }

    // Each change, in the plan's order, the lease checked before each write.
    for (const a of actions) {
      const u = unitOf(a);
      if (!take.has(u)) continue;
      if ("docId" in a && this.holds.has(a.docId)) continue;
      if (this.s.hooks.past()) {
        await this.flushHashes();
        return { holds: {}, outcome: "deadline" };
      }
      if (a.kind === "moveFolder") await this.moveFolder(a, memory);
      else if (a.kind === "move" || a.kind === "place" || a.kind === "rename") await this.relocate(a, memory);
      else if (a.kind === "revise") await this.revise(a, ready.get(a.docId), memory);
      else if (a.kind === "trashFolder") await this.trashFolder(a);
      else if (a.kind === "unplace") await this.unplace(a, memory);
      else await this.trash(a);
    }

    await this.flushHashes();
    await this.settleMoved();
    // New files, for each mapping with nothing of its inbound plan left this loop (call 3; lib/github/arrive.ts).
    const arrived = await this.arrivals(plan, actions, take.size, { bytes, tried });
    await this.flushHashes();
    if (arrived.outcome !== "done") return { holds: {}, outcome: arrived.outcome };
    if (arrived.waits) waits = true;
    // What Bikeshed changed under a relocation is decided by the next loop, from both sides as they are then, before anything is sent:
    // sent now, it would be sent as Bikeshed's change alone, with nothing of GitHub's that this loop read.
    if (this.overtaken) waits = true;
    // Put them in the Trash is spent once none of the deletions it allowed waits for a later loop, and at once when GitHub has changed
    // the folder since: what a later push removed there was never asked about.
    const waiting = new Set(actions.filter((a) => isDeletion(a) && !take.has(unitOf(a))).map((a) => this.rootOf(a)));
    for (const [root, v] of verdicts) {
      const m = this.mappingData.get(root) ?? {};
      if (v === "trash" && m.allowDeletes !== undefined && (!waiting.has(root) || !answers(m.allowDeletes, this.treeOf(root)))) await spend(this.p, this.s.hooks, root, "allowDeletes");
    }
    // Each mapping whose every document was decided and taken now starts its compare from this head, and one that starts there
    // already writes nothing. One with something left keeps the head it compared from, even once the send moves the connection's.
    // One this loop paused for the breaker was decided here too, its edits and renames taken: it waits at this head, and no loop
    // reads it until it is answered. A loop that began with no record in any connected tree reads the branch only for its new
    // files, which come in agreed at this head: like one that didn't read it, it moves no compare's start, so the send's own first
    // commit is still where an unread mapping's compare starts once the connection's head moves on (`keepBases`, lib/github/send.ts).
    for (const root of this.hadRecords ? this.listed.roots.keys() : []) {
      const base = this.baseOf(root);
      const seen = this.unfinished.has(root) ? base : this.head.sha;
      if (seen === null || seen === this.mappingData.get(root)?.seenSha || (!this.unfinished.has(root) && base === this.head.sha)) continue;
      const tripped = this.tripped.has(root);
      await this.s.hooks.settleMapping(root, (m, c) =>
        ours(this.p, c.lease) && (m.state === "connected" || (tripped && m.state === "paused" && m.reason === "deletes")) && m.seenSha !== seen ? { seenSha: seen } : null,
      );
    }
    if (waits) await this.markDirty();
    leaveOut(this.listed, this.tripped);
    const holds: Record<string, Hold> = {};
    for (const [docId, h] of [...this.holds].sort(([a], [b]) => byString(a, b))) holds[docId] = { reason: h.reason, ...(h.detail && h.detail.length > 0 ? { detail: cut(h.detail) } : {}), ...(h.pullable ? { pullable: true as const } : {}), ...(h.there ? { there: [...h.there] } : {}) };
    return {
      holds,
      outcome: "done",
      ...(waits ? { waits: true as const } : {}),
      ...(this.wrote ? {} : { listed: this.listed }),
      read: this.read,
      notSynced: arrived.notSynced,
      claimed: this.claimedPlaces(),
      ...(this.unsure.size > 0 ? { unsure: [...this.unsure].sort(byString) } : {}),
    };
  }

  /**
   * New files, for each connected mapping this loop serves (call 3): one with
   * nothing of its inbound plan left this loop brings them in, within what
   * the loop has left of its documents and bytes, and keeps how many wait for
   * a later loop (`arriving`); one with something left brings in none, and
   * when GitHub has any asks for a loop of its own, in which its folders and
   * names are read fresh: once a pass at a head, so an action that never
   * goes, a Trash refused say, never keeps the pass looping, and the next
   * pass asks again. So does every mapping in a loop that took a listing out
   * or put one in the Trash with its folder: the document's sync home, and the
   * folder its name holds in, may have changed beneath what the loop listed
   * (ruling 4b-R57). Answers, for each mapping that brought them in, its
   * pages that don't come in.
   */
  private async arrivals(
    plan: InboundPlan,
    actions: InboundAction[],
    taken: number,
    spent: { bytes: number; tried: number },
  ): Promise<{ outcome: "done" | "deadline" | "lost"; waits: boolean; notSynced: Record<string, PageEntry[]> }> {
    const notSynced: Record<string, PageEntry[]> = {};
    let waits = false;
    const ingested = this.p.ingested!;
    // What the plan still has to do, but what this pass held already, which is a hold like any (call 3).
    const busy = new Set(actions.filter((a) => !ingested.units.has(unitOf(a))).map((a) => this.rootOfAction(a)));
    const claimed = new Set(plan.claims);
    const memory = (ingested.arrived ??= new Map());
    const used = { ...spent, units: 0 };
    await this.readUnsentDirs();
    for (const root of [...this.listed.roots.keys()].sort(byString)) {
      if (this.mappingData.get(root)?.state !== "connected" || this.tripped.has(root)) continue;
      const planned = this.arrivalPlan(root, claimed);
      if (busy.has(root) || this.unfinished.has(root) || this.homesMoved) {
        if (planned.actions.some((a) => a.kind === "create") && !ingested.askedForNewFiles) {
          ingested.askedForNewFiles = true;
          waits = true;
        }
        continue;
      }
      const budget = { documents: Math.max(INGEST_DOCUMENTS - taken - used.units, 0), bytes: Math.max(INGEST_BYTES - used.bytes, 0) };
      const got = await bringIn(this.arriveContext(root, used, memory, claimed), planned, budget);
      if (got.outcome !== "lost") await this.rememberRefused();
      if (got.outcome !== "done") return { outcome: got.outcome, waits, notSynced };
      notSynced[root] = [...got.notSynced, ...this.parkedPages(root)];
      await this.writeArriving(root, got.waiting);
      if (got.waiting > 0) waits = true;
    }
    return { outcome: "done", waits, notSynced };
  }

  /** What this loop's arrivals refused for their bytes alone, remembered on the connection once a mapping is done. */
  private async rememberRefused(): Promise<void> {
    await rememberRefused(this.p, this.refusedNow);
    this.refusedNow.clear();
  }

  /** The mapping an action of the inbound plan is in. */
  private rootOfAction(a: InboundAction): string {
    return (a.kind === "moveFolder" || a.kind === "trashFolder" ? this.folders.get(a.folderId)?.root : this.mine.get(a.docId)?.root) ?? "";
  }

  /**
   * Never sent: no record, or a pull request's alone, naming no file and no version, so a page GitHub has at exactly its path is its
   * own (call 11). Only one the send carries into a pull request, though: none whose status says something else keeps it home, a
   * refusal or a withholding say, nor one whose pull request GitHub refused lately. Such a page waits as any name in its way makes it
   * wait (ruling 5a-R20), and so does a directory (ruling 5a-R31).
   */
  private unsentCarried(docId: string, data: DocumentData): boolean {
    const rec = this.listed.records.get(docId);
    const state = (data.sync as { state?: unknown } | undefined)?.state;
    const carried = (state === undefined || state === "conflict") && !pullRefusedLately(this.s.conn, docId, this.p.now());
    return carried && (!rec || (Object.keys(rec.paths).length === 0 && rec.version === null));
  }

  /**
   * Each live document never sent that the send would carry (`unsentCarried`), whose directory GitHub has something in, and that the
   * send lays out as a directory there (lib/github/layout.ts): a template or a design always, a document by its current version's
   * files, read only for such a one, as the send reads them (`versionFiles`). When GitHub's directory, beside what the records account
   * for, is the document's (lib/github/classify.ts `directoryReading` reads it `own`, the send's own test with the send's own
   * `ownedByRecords`), every page there one its layout writes or the unit it comes back as holding pages more, its directory's name is
   * kept for this loop's arrivals, so what GitHub has there joins it as a page at a never-sent document's path does (rulings 5a-R31,
   * 5a-R37, 5a-R39).
   */
  private async readUnsentDirs(): Promise<void> {
    this.unsentDirs.clear();
    const reads: { docId: string; data: DocumentData; dir: string; name: string; fileName: string; kind: Kind }[] = [];
    for (const [docId, d] of [...this.docs].sort(([a], [b]) => byString(a, b))) {
      const fileName = d.data.fileName;
      if (typeof fileName !== "string" || fileName === "" || isTrashed(d.data) || isPurged(d.data) || isUnpublished(d.data)) continue;
      if (!this.listed.roots.has(d.root) || !this.unsentCarried(docId, d.data)) continue;
      const dir = this.folders.get(d.folderId)?.dir;
      if (dir === undefined) continue;
      const kind = kindOf(d.data);
      const name = directoryOf(kind, fileName);
      if (this.entries.beneath(join(dir, name)).length === 0) continue;
      if (typeof d.data.currentVersion === "string" && safeSegment(d.data.currentVersion)) reads.push({ docId, data: d.data, dir, name, fileName, kind });
    }
    const bucket = this.s.bucket ?? (() => admin.storage().bucket(bucketName()) as unknown as SendBucket);
    // What a record accounts for is its, never GitHub's in the way, as the send reads it: where this loop found GitHub moved one too.
    const owned = ownedByRecords(this.listed.records, this.claimedPlaces());
    for (let i = 0; i < reads.length; i += CHUNK) {
      const chunk = reads.slice(i, i + CHUNK);
      const snaps = await this.db.getAll(...chunk.map((r) => docRef(this.db, asDocId(r.docId)).collection("versions").doc(String(r.data.currentVersion))));
      for (const [j, snap] of snaps.entries()) {
        const v = snap.data();
        const r = chunk[j];
        if (!snap.exists || !v || typeof v.entry !== "string") continue;
        let files: VersionFile[];
        try {
          files = await versionFiles(asDocId(r.docId), String(r.data.currentVersion), v, { getFiles: (q) => bucket().getFiles(q) });
        } catch (error) {
          if (error instanceof Error && error.message.startsWith("invalid")) continue;
          throw error;
        }
        // The one reading of a version the send and connecting share (lib/github/laidout.ts), and of a directory against it.
        const laid = layoutOfVersion({ kind: r.kind, version: v, fileName: r.fileName, dir: r.dir, files });
        if (!laid?.layout.directory) continue;
        const at = join(r.dir, r.name);
        const github = this.entries.beneath(at).map((p) => [p, this.read.github.get(p)] as const);
        const reading = directoryReading({ dir: at, kind: r.kind, unit: asUnit(r.kind, v), writes: laid.layout.paths.map((x) => x.repoPath), github, ignored: this.read.ignored, ...owned(r.docId) });
        if (reading.as === "own") this.unsentDirs.set(r.docId, r.name);
      }
    }
  }

  /**
   * What of a mapping's part of the branch comes in, as the classifier reads
   * it, less what the records account for (`claims`), weighed against the
   * names its folders hold now: each live document's file name in the folder
   * it is listed in, at home or listed there by somebody else, since either
   * goes to GitHub under that name there, and each live subfolder's name;
   * and against each path a record holds on the branch, but what
   * .bikeshedignore leaves alone, whose name it holds beside it.
   * `made` are documents this loop just made, named and claimed as the next
   * pass will find them.
   */
  private arrivalPlan(root: string, claimed: ReadonlySet<string>, made: Made[] = []): ArrivalPlan {
    const path = this.listed.roots.get(root) ?? "";
    const space = kindOf({ kind: this.mappingData.get(root)?.space });
    const folders: Record<string, { parentId: string | null; name: string; dir: string }> = {};
    const names: Record<string, { documents: string[]; folders: string[]; unsent: string[]; unsentDirs: Record<string, string> }> = {};
    const namesIn = (id: string) => (names[id] ??= { documents: [], folders: [], unsent: [], unsentDirs: {} });
    for (const [id, f] of this.folders) {
      if (f.root !== root) continue;
      folders[id] = { parentId: f.parentId, name: f.name, dir: f.dir };
      if (f.parentId !== null) namesIn(f.parentId).folders.push(f.name);
    }
    for (const [docId, d] of this.docs) {
      if (d.root !== root || isTrashed(d.data) || isPurged(d.data) || isUnpublished(d.data)) continue;
      if (typeof d.data.fileName === "string" && d.data.fileName !== "") {
        namesIn(d.folderId).documents.push(d.data.fileName);
        if (this.unsentCarried(docId, d.data)) namesIn(d.folderId).unsent.push(d.data.fileName);
        const dir = this.unsentDirs.get(docId);
        if (dir !== undefined) namesIn(d.folderId).unsentDirs[dir] = d.data.fileName;
      }
    }
    for (const m of made) namesIn(m.folderId).documents.push(m.fileName);
    const reservations: Record<string, { path: string }> = {};
    for (const [docId, r] of this.listed.reservations) if (r.root === root) reservations[docId] = { path: r.path };
    const known = { folders: new Set(Object.values(folders).map((f) => f.dir)), claimed: new Set([...claimed, ...made.flatMap((m) => m.claims)]) };
    const classified = classify({ root: path, space, entries: this.read.github, ignored: this.read.ignored, known });
    // Each path a record holds holds its name beside it, whatever Bikeshed did with its document; what the line leaves alone, none.
    const held = [...known.claimed].filter((p) => !this.read.ignored(p, this.entries.beneath(p).length > 0)).sort();
    return planArrivals({ mapping: { folderId: root, path, space }, classified, folders, names, reservations, claimed: held });
  }

  /** What bringing a mapping's new files in needs of this loop (lib/github/arrive.ts). */
  private arriveContext(root: string, spent: ArriveContext["spent"], memory: ArriveContext["memory"], claimed: ReadonlySet<string>): ArriveContext {
    const owner = this.mapping(root);
    const ctx = this.ctxOf(root);
    return {
      p: this.p,
      db: this.db,
      conn: this.s.conn,
      head: this.head,
      read: this.read,
      root,
      mapping: { path: this.listed.roots.get(root) ?? "", space: kindOf({ kind: this.mappingData.get(root)?.space }), ownerUid: owner.ownerUid, ownerEmail: owner.ownerEmail },
      ctx,
      over: this.baseOf(root),
      bucket: this.s.bucket ?? (() => admin.storage().bucket(bucketName()) as unknown as SendBucket),
      past: () => this.s.hooks.past(),
      readWhole: (files) => this.readWhole(files, { where: "arrive" }),
      folderAt: (dir, made) => this.folderAt(dir, ctx, root, made),
      unmake: (made) => this.unmake(made, ctx),
      nearest: (dir) => this.nearestFolder(root, dir),
      hashed: (key, value) => {
        this.hashes.set(key, value);
      },
      wrote: () => {
        this.wrote = this.p.worked = true;
      },
      spent,
      memory,
      lasting: {
        get: (key, blobs) => {
          const r = this.refusedUnits[digestOf(key)];
          return r && r.blobs === digestOf(blobs) && this.p.now() - r.at < UNREADABLE_SKIP_MS ? r.entry : undefined;
        },
        set: (key, blobs, entry) => {
          const r = { at: this.p.now(), blobs: digestOf(blobs), entry };
          this.refusedUnits[digestOf(key)] = r;
          this.refusedNow.set(digestOf(key), r);
        },
      },
      replan: (made) => this.arrivalPlan(root, claimed, made),
      eligible: this.shownScope(root, claimed),
      fileCap,
      owners: this.owners(),
    };
  }

  /**
   * What a loose page of mapping `root` may show (lib/github/shown.ts `eligibility`): nothing inside a directory a unit, a page
   * that doesn't sync or a record accounts for, as the classifier reads the mapping beside what the records claim. Read once a
   * loop.
   */
  private shownScope(root: string, claimed: ReadonlySet<string>): (path: string) => boolean {
    const had = this.scopes.get(root);
    if (had) return had;
    const path = this.listed.roots.get(root) ?? "";
    const folders = new Set([...this.folders.values()].filter((f) => f.root === root).map((f) => f.dir));
    const classified = classify({ root: path, space: kindOf({ kind: this.mappingData.get(root)?.space }), entries: this.read.github, ignored: this.read.ignored, known: { folders, claimed: new Set(claimed) } });
    const directories = shownDirectories(classified, claimed, (d) => this.entries.beneath(d).length > 0);
    const scope = eligibility({ root: path, entries: this.read.github, ignored: this.read.ignored, directories });
    this.scopes.set(root, scope);
    return scope;
  }

  /**
   * Who writes what loose pages show, from every record of the connection: each path a record writes, by the lowest docId writing
   * it, and each loose page's own path and what it shows, the files it writes and its copies. Shared by the loop's mappings, and
   * added to as pages come in.
   */
  private owners(): ArriveContext["owners"] {
    if (this.writers) return this.writers;
    const writing = new Map<string, string>();
    const shows = new Map<string, { page: string; shown: string[] }>();
    for (const docId of [...this.listed.records.keys()].sort(byString)) {
      const rec = this.listed.records.get(docId)!;
      for (const p of Object.keys(rec.paths)) if (!writing.has(p)) writing.set(p, docId);
      if (rec.shown) shows.set(docId, { page: pathOf(rec), shown: [...Object.keys(rec.paths).filter((p) => p !== pathOf(rec)), ...Object.keys(rec.shown.copies)] });
    }
    // A loose page Put back let go of its files still writes them, as its version says, until its record names them again: a page that
    // comes in meanwhile showing one holds it as a copy (ruling 4b-R46).
    // One let go before this pass, or by this loop's own Put back, whose version was read for GitHub's change.
    for (const docId of [...this.listed.records.keys()].sort(byString)) {
      const rec = this.listed.records.get(docId)!;
      if (!rec.shown || rec.version === null || Object.keys(rec.paths).length > 0) continue;
      const v = this.letGoVersions.get(docId) ?? this.versions.get(docId);
      const d = this.docs.get(docId);
      const dir = d ? this.folders.get(d.folderId)?.dir : undefined;
      const fileName = d?.data.fileName;
      if (!v || dir === undefined || typeof fileName !== "string" || fileName === "") continue;
      const page = pageOf(v);
      const rels = (Array.isArray(v.files) ? (v.files as unknown[]) : []).filter((rel): rel is string => typeof rel === "string" && !isRendering(rel, v));
      for (const p of writesOf(rec, rels, page, join(dir, fileName))) if (!writing.has(p)) writing.set(p, docId);
    }
    this.writers = { writing, shows };
    return this.writers;
  }

  /** The folder of mapping `root` at `dir`, as Bikeshed has it now, or the nearest one above it, the mapping's root at the least. */
  private nearestFolder(root: string, dir: string): string {
    const path = this.listed.roots.get(root) ?? "";
    for (let d = dir; d !== path && d !== "" && (path === "" || d.startsWith(`${path}/`)); d = dirOf(d)) {
      const id = this.atDir.get(d);
      if (id !== undefined && this.folders.get(id)?.root === root) return id;
    }
    return root;
  }

  /**
   * What each served mapping remembers of a resting mapping's records GitHub moved into it, as this loop's plan found them, under the
   * lease: the newest `PARKED_KEPT`, each keeping when it was first remembered at the same place, deleted at none. One no longer found,
   * its record served now and following, gone, or its document deleted for good, is forgotten, and its file comes in as any new one
   * (ruling 5a-R15).
   */
  private async rememberParked(): Promise<void> {
    for (const root of [...this.listed.roots.keys()].sort(byString)) {
      const had = rememberedOf(this.mappingData.get(root));
      const now = this.p.now();
      const want: Remembered = {};
      for (const [docId, e] of Object.entries(this.parked)) {
        if (e.root !== root) continue;
        want[docId] = { place: e.place, from: e.from, at: had[docId]?.place === e.place ? had[docId].at : now };
      }
      const kept = Object.fromEntries(Object.entries(want).sort(([a, x], [b, y]) => y.at - x.at || byString(a, b)).slice(0, PARKED_KEPT));
      if (JSON.stringify(Object.entries(kept).sort(([a], [b]) => byString(a, b))) === JSON.stringify(Object.entries(had).sort(([a], [b]) => byString(a, b)))) continue;
      const after = await this.s.hooks.settleMapping(root, (_m, c) => (ours(this.p, c.lease) ? { parked: Object.keys(kept).length > 0 ? kept : DELETE } : null));
      if (after) this.mappingData.set(root, after as DocumentData);
    }
  }

  /**
   * Each place this loop found a record at beside what its record keeps, by document: GitHub's rename or move of it, which its record
   * keeps as `moved` once this loop writes it, and where a mapping remembers a resting mapping's record went (ruling 5a-R15). The send
   * reads a never-sent document's directory beside them as the arrivals do (lib/github/send.ts `ownedByRecords`).
   */
  private claimedPlaces(): [string, string][] {
    const out: [string, string][] = [...this.movedWant];
    for (const [docId, e] of Object.entries(this.parked)) out.push([docId, e.place]);
    return out.sort(([a, x], [b, y]) => byString(a, b) || byString(x, y));
  }

  /** The files a mapping claims for a resting mapping's records, each listed as waiting for that mapping, by its path (ruling 5a-R15). */
  private parkedPages(root: string): PageEntry[] {
    return Object.values(this.parked)
      .filter((e) => e.root === root)
      .map((e) => ({ root, path: e.place, state: "held" as const, reason: "folder-paused" as const, detail: [e.from], folder: this.nearestFolder(root, dirOf(e.place)) }))
      .sort((a, b) => byString(a.path, b.path));
  }

  /** A mapping's `arriving`: how many units of its new files wait for a later loop, deleted at none. */
  private async writeArriving(root: string, n: number): Promise<void> {
    await this.s.hooks.settleMapping(root, (m, c) => {
      if (!ours(this.p, c.lease) || m.state !== "connected") return null;
      return (typeof m.arriving === "number" ? m.arriving : 0) === n ? null : { arriving: n > 0 ? n : DELETE };
    });
  }

  /** A blob of `size` bytes as GitHub lists it: within the time its size needs, three tries at most, never past `cap` bytes. */
  private async blob(sha: string, size: number | undefined, cap: number): Promise<BlobRead> {
    try {
      const got = await this.patiently(readTimeoutMs(size ?? cap), (timeoutMs) =>
        this.api.raw(`/repositories/${encodeURIComponent(String(this.s.conn.repoId))}/git/blobs/${encodeURIComponent(sha)}`, { maxBytes: cap, timeoutMs }),
      );
      if ("late" in got) return { late: true };
      if ("failed" in got) return { failed: got.failed };
      return { data: got.value };
    } catch (error) {
      if (error instanceof GithubError && error.tooLarge) return { tooLarge: true };
      if (error instanceof GithubError && error.permanent) return { refused: error };
      throw error;
    }
  }

  /** Whether the plan decides a record as one of its tree's (lib/github/inbound.ts): its document is listed there, or in the Trash wherever it is. */
  private decides(docId: string, rec: ItemRecord): boolean {
    const d = this.docs.get(docId);
    return d !== undefined && (d.root === rec.root || isTrashed(d.data) || isPurged(d.data) || isUnpublished(d.data));
  }

  /** The SHA of a mapping's folder on the branch as this loop read it, which an answer to the breaker stands on. */
  private treeOf(root: string): string | undefined {
    const path = this.listed.roots.get(root);
    return path === undefined ? undefined : this.read.folders.get(path);
  }

  /** The mapping a deletion is in, or "" when it is in none listed. */
  private rootOf(a: InboundAction): string {
    return (a.kind === "trashFolder" ? this.folders.get(a.folderId)?.root : "docId" in a ? this.mine.get(a.docId)?.root : undefined) ?? "";
  }

  /**
   * Each mapping's verdict on the deletions planned for it, acted on: a trip
   * pauses it, and Put them back on GitHub lets each of their records go of its
   * files and of any hold, so the send adds them again, and is spent. Ones
   * that go ahead count towards the day's first.
   */
  private async breaker(plan: InboundPlan): Promise<Map<string, Verdict>> {
    const live = this.liveCounts();
    const out = new Map<string, Verdict>();
    for (const root of this.listed.roots.keys()) {
      const deletes = plan.deletes[root] ?? { count: 0, items: [] };
      const m = this.mappingData.get(root) ?? {};
      const tree = this.treeOf(root);
      const docIds = deletes.items.map((i) => i.docId);
      const earlier = earlierOf(m, new Set(docIds), this.p.now());
      const v = verdict(deletes.count, live.get(root) ?? 0, m, tree, earlier);
      out.set(root, v);
      // Put them back on GitHub about the folder before GitHub changed it: spent, and the deletions weighed as any are.
      if (v === "trash" && m.putBack !== undefined && !answers(m.putBack, tree) && (m.putBack as { every?: unknown }).every !== true) await spend(this.p, this.s.hooks, root, "putBack");
      if (v === "trip") {
        await tripBreaker(this.p, this.s.hooks, root, { ...deletes, earlier }, this.head.sha, tree);
        this.tripped.add(root);
      } else if (v === "trash" && docIds.length > 0) {
        await countRemovals(this.p, this.s.hooks, root, docIds, answers(m.allowDeletes, tree));
      } else if (v === "putBack") {
        await letGo(this.db, this.p.connId, docIds, this.p);
        letGoListed(this.listed.records, docIds);
        for (const docId of docIds) this.holds.delete(docId);
        await spend(this.p, this.s.hooks, root, "putBack");
      }
    }
    return out;
  }

  /** A document held, with GitHub's place when its rename waits. */
  private hold(docId: string, hold: InboundHoldEntry): void {
    this.holds.set(docId, { reason: hold.reason, ...(hold.detail ? { detail: hold.detail } : {}), ...(hold.moved !== undefined ? { moved: hold.moved } : {}), ...(hold.pullable ? { pullable: true as const } : {}), ...(hold.there ? { there: hold.there } : {}) });
    if (hold.moved !== undefined) this.movedWant.set(docId, hold.moved);
  }

  /** A document whose relocation was written ahead keeps that place while it is held for something else. */
  private keepMoved(docId: string): { moved?: string } {
    const moved = this.movedWant.get(docId);
    return moved !== undefined ? { moved } : {};
  }

  /** A unit left for a later loop: its mapping keeps the head it read, and its records their `moved`. */
  private wait(u: string): void {
    if (u.startsWith("folder:")) {
      const f = this.folders.get(u.slice("folder:".length));
      if (f) {
        this.unfinished.add(f.root);
        for (const [docId, rec] of this.mine) if (pathOf(rec).startsWith(`${f.dir}/`)) this.untouched.add(docId);
      }
    } else {
      this.unfinished.add(this.mine.get(u)?.root ?? "");
      this.untouched.add(u);
    }
  }

  /** Each mapping's live documents with a record, which the breaker counts against. */
  private liveCounts(): Map<string, number> {
    const out = new Map<string, number>();
    for (const [docId, d] of this.docs) {
      const rec = this.mine.get(docId);
      if (!rec || isTrashed(d.data) || isPurged(d.data) || isUnpublished(d.data)) continue;
      out.set(rec.root, (out.get(rec.root) ?? 0) + 1);
    }
    return out;
  }

  /** The current version of each listed document whose files GitHub changed; the rest have nothing to bring home. */
  private async readVersions(): Promise<void> {
    const wanted: [string, string][] = [];
    for (const [docId, rec] of this.mine) {
      const d = this.docs.get(docId);
      const v = d?.data.currentVersion;
      // A pull request being settled weighs GitHub's copy against the version it carried, whatever the record agrees.
      if (!d || typeof v !== "string" || !safeSegment(v) || (this.entries.agrees(rec) && !this.settling.has(docId))) continue;
      wanted.push([docId, v]);
    }
    // For one whose current version is newer than its record's and has no draft, the version its record agrees too, to tell a change
    // never sent from one that is (ruling 4b-R35).
    const agreed: [string, string][] = [];
    for (const [docId, v] of wanted) {
      const rec = this.mine.get(docId)!;
      const d = this.docs.get(docId)!;
      if (typeof rec.version === "string" && rec.version !== v && safeSegment(rec.version) && (d.data.draft === undefined || d.data.draft === null)) agreed.push([docId, rec.version]);
    }
    // A loose page whose record Put back let go of its files: its version says what it writes, until its record names it again.
    const letGo: [string, string][] = [];
    for (const [docId, rec] of this.listed.records) {
      const d = this.docs.get(docId);
      const v = d?.data.currentVersion;
      if (!rec.shown || rec.version === null || Object.keys(rec.paths).length > 0 || rec.moved !== undefined || !d || d.root !== rec.root) continue;
      if (isTrashed(d.data) || isPurged(d.data) || typeof v !== "string" || !safeSegment(v)) continue;
      letGo.push([docId, v]);
    }
    for (const [list, into] of [[wanted, this.versions], [agreed, this.agreedVersions], [letGo, this.letGoVersions]] as const) {
      for (let i = 0; i < list.length; i += CHUNK) {
        const chunk = list.slice(i, i + CHUNK);
        const snaps = await this.db.getAll(...chunk.map(([docId, v]) => docRef(this.db, asDocId(docId)).collection("versions").doc(v)));
        snaps.forEach((snap, j) => {
          const data = snap.data();
          if (snap.exists && data) into.set(chunk[j][0], data);
        });
      }
    }
  }

  /**
   * Whether a document's newer current version differs from the version its
   * record agrees only in files that are never sent (ruling 4b-R35): a loose
   * page's copy, a file .bikeshedignore leaves out, a Markdown page's
   * rendering, what every folder leaves out or a build writes. Answers the
   * copies among them, by repository path, and every such file that has a
   * place on GitHub, a copy or a file the line leaves out, by its path in the
   * version (`marked`); or null when a file it would send differs, its page
   * included, one is added that it would send, or either version isn't one of
   * stored files.
   */
  private unsentOf(docId: string, rec: ItemRecord, now: DocumentData, then: DocumentData): { copies: string[]; marked: string[] } | null {
    if (!isStoredLayout(now) || !isStoredLayout(then) || pageOf(now) !== pageOf(then) || now.format !== then.format) return null;
    const sums = (v: DocumentData) => new Map(storedFiles(asDocId(docId), v).map((f) => [f.rel, f.sha256]));
    const [before, after] = [sums(then), sums(now)];
    if (before.size === 0 || after.size === 0) return null;
    const kind = kindOf(this.docs.get(docId)?.data ?? {});
    const path = pathOf(rec);
    const page = pageOf(now);
    // Where each of its files is on GitHub: a loose page's where its record has it or beneath its version's root, a directory's
    // beneath it; a one-file document has no other file.
    const loose = rec.shown ? new Map([...looseRels(rec, then)].map(([p, rel]) => [rel, p])) : null;
    const root = rec.shown ? rootOf(rec.shown.base, page, path) : "";
    const copies: string[] = [];
    const marked: string[] = [];
    for (const rel of new Set([...before.keys(), ...after.keys()])) {
      if (before.get(rel) === after.get(rel) || isRendering(rel, now) || isRendering(rel, then) || leftOut(rel, kind)) continue;
      if (rel === page) return null;
      const at = loose ? loose.get(rel) ?? join(root, rel) : shapeOfRecord(rec) === "directory" ? join(path, rel) : null;
      if (at === null) return null;
      if (rec.shown && Object.hasOwn(rec.shown.copies, at)) copies.push(at);
      else if (!this.read.ignored(at, false)) return null;
      if (after.has(rel)) marked.push(rel);
    }
    return { copies: copies.sort(byString), marked: marked.sort(byString) };
  }

  /**
   * Each never-sent file a revise onto a newer version keeps (`unsentOf`'s
   * `marked`), hashed from the bytes Bikeshed stored for it, by the key a
   * record's cache keeps it under. The import's record then still reads each
   * as Bikeshed's change against the hash it agrees with GitHub, whatever
   * follows: a pass that hands over, a folder the breaker pauses, or a
   * `.bikeshedignore` line that goes, so GitHub's later change to it waits as
   * a change on both sides (rulings 4b-R33, 4b-R35). A file Storage doesn't
   * have is left to the send.
   */
  private async keptHashes(docId: string, v: DocumentData, rels: string[]): Promise<Record<string, { gitSha: string; text: boolean }>> {
    const files = new Map(storedFiles(asDocId(docId), v).map((f) => [f.rel, f]));
    const bucket = (this.s.bucket ?? (() => admin.storage().bucket(bucketName()) as unknown as SendBucket))();
    const out: Record<string, { gitSha: string; text: boolean }> = {};
    for (const rel of rels) {
      const f = files.get(rel);
      // One over what GitHub holds is never agreed, which `differs` knows by its size: never downloaded to be hashed (ruling 4b-R52).
      if (!f?.sha256 || (f.size ?? 0) > MAX_FILE_BYTES) continue;
      try {
        const [data] = await bucket.file(f.key).download();
        out[f.sha256] = { gitSha: gitBlobSha(data, this.p.format), text: isUtf8Text(data) };
      } catch (error) {
        if ((error as { code?: unknown } | null)?.code !== 404) throw error;
      }
    }
    return out;
  }

  /**
   * A loose page's record's `gitOf`, with what Bikeshed holds of each of its never-sent files in the current version that it
   * doesn't name, a copy or one .bikeshedignore leaves out, hashed from the bytes Bikeshed stored (`keptHashes`). A pass that dies
   * once its commit is in settles its records with the `gitOf` they had, so a copy Bikeshed changed would otherwise read as agreed,
   * and GitHub's change to it would come in over it (ruling 4b-R33). Only such a file is read, and only until a send names it.
   */
  private async knownBytes(docId: string, rec: ItemRecord, v: DocumentData, versionId: unknown): Promise<NonNullable<ItemRecord["gitOf"]>> {
    const gitOf = rec.gitOf ?? {};
    if (typeof versionId !== "string" || !safeSegment(versionId)) return gitOf;
    const keyOf = keysOf(docId, versionId, v);
    const rels = looseRels(rec, v);
    const never = [...Object.keys(rec.shown?.copies ?? {}), ...Object.keys(rec.paths).filter((p) => this.read.ignored(p, false))];
    const unknown = never.flatMap((p) => {
      const rel = rels.get(p);
      const key = rel === undefined ? undefined : keyOf(rel);
      return rel !== undefined && key !== undefined && !(Object.hasOwn(gitOf, key) && formatOf(gitOf[key].gitSha) === this.p.format) ? [rel] : [];
    });
    return unknown.length === 0 ? gitOf : { ...gitOf, ...(await this.keptHashes(docId, v, unknown)) };
  }

  /**
   * The files a record agrees whose bytes in the current version are something else, by the git SHA its `gitOf` keeps for the
   * version's file there: the send writes `gitOf` for every file of the version, a file .bikeshedignore left out included, so a
   * file sent while the line stood can't be one. A file `gitOf` names nothing for is taken as it was agreed, but one over what
   * GitHub holds, which the send never keys: that is never what was agreed, so it differs wherever GitHub no longer has the agreed
   * bytes, and GitHub's change to it waits as a change on both sides, while GitHub's change elsewhere still comes in beside it
   * (ruling 4b-R52). So does one in a directory that the record never named, since it was over that limit when the send first met
   * it (`large`, the document's `unnamedLarge`, worked out once for this and the plan's `tooLarge`): GitHub's file at its place is
   * never what Bikeshed holds there, so it differs once GitHub has an ordinary file there, known by its size alone and never
   * downloaded.
   */
  private differs(docId: string, rec: ItemRecord, v: DocumentData, versionId: unknown, large: readonly string[]): string[] {
    if (typeof versionId !== "string" || !safeSegment(versionId)) return [];
    const gitOf = rec.gitOf ?? {};
    const path = pathOf(rec);
    const file = shapeOfRecord(rec) === "file";
    const keyOf = keysOf(docId, versionId, v);
    const tooLarge = tooLargeIn(docId, v);
    // A loose page's other files and copies too: a copy Bikeshed changed is Bikeshed's change, whose GitHub side then waits.
    const loose = rec.shown ? looseRels(rec, v) : null;
    const out: string[] = [];
    for (const [p, sha] of [...Object.entries(rec.paths), ...Object.entries(rec.shown?.copies ?? {})]) {
      const rel = file ? (p === path ? pageOf(v) : loose?.get(p)) : p.startsWith(`${path}/`) ? p.slice(path.length + 1) : undefined;
      const key = rel === undefined ? undefined : keyOf(rel);
      // One worked out before the repository's format was known says nothing about these bytes there.
      const now = key !== undefined && Object.hasOwn(gitOf, key) && formatOf(gitOf[key].gitSha) === this.p.format ? gitOf[key].gitSha : undefined;
      // A file nothing was agreed for, which a pull request let go of left on GitHub, is no file Bikeshed changed (call 6).
      if (sha === UNAGREED) continue;
      if (now !== undefined ? now !== sha : rel !== undefined && tooLarge.has(rel) && this.read.github.get(p)?.sha !== sha) out.push(p);
    }
    // One the record never named, where the send lays it out in the directory: GitHub's file there is one the revise would take,
    // so it differs. A link there is never taken.
    for (const rel of large) if (imported(this.read.github.get(join(path, rel)))) out.push(join(path, rel));
    return out.sort(byString);
  }

  /**
   * A directory's files over what GitHub holds that its record never names, by their path in the version: none of them ever went,
   * so GitHub's file at one, wherever GitHub has the document, is never what Bikeshed holds there. What every folder leaves out, a
   * build writes, or a Markdown page's rendering is never taken from GitHub, and a one-file document's footprint holds only the
   * files its record names, so none of those is one; nor is any of a record naming no file yet, which the plan reads as one file.
   * Known by the sizes the version lists, never downloaded.
   */
  private unnamedLarge(docId: string, rec: ItemRecord, v: DocumentData): string[] {
    if (recordShape(rec) !== "directory") return [];
    const path = pathOf(rec);
    const kind = kindOf(this.docs.get(docId)?.data ?? {});
    return [...tooLargeIn(docId, v)].filter((rel) => !Object.hasOwn(rec.paths, join(path, rel)) && !leftOut(rel, kind) && !isRendering(rel, v)).sort(byString);
  }

  /**
   * Of a resting mapping's records that a served mapping may claim, by what it remembers or its compare names renamed from their
   * files, those whose documents are deleted for good, read a chunk at a time: none of them waits anywhere (ruling 5a-R15).
   */
  private async forgottenOf(resting: NonNullable<InboundInput["resting"]>, renames: InboundInput["renames"], parked: NonNullable<InboundInput["parked"]>): Promise<string[]> {
    const restingRoots = new Set(resting.map((r) => r.folderId));
    const renamedFrom = new Set(Object.values(renames).flatMap((list) => (list ?? []).map(([from]) => from)));
    const ids = [...this.listed.records]
      .filter(([docId, rec]) => restingRoots.has(rec.root) && (Object.hasOwn(parked, docId) || Object.keys(rec.paths).some((p) => renamedFrom.has(p))))
      .map(([docId]) => docId)
      .sort(byString);
    const out: string[] = [];
    for (let i = 0; i < ids.length; i += CHUNK) {
      const chunk = ids.slice(i, i + CHUNK);
      const snaps = await this.db.getAll(...chunk.map((id) => docRef(this.db, asDocId(id))));
      snaps.forEach((snap, j) => {
        const data = snap.data();
        if (!snap.exists || !data || isPurged(data)) out.push(chunk[j]);
      });
    }
    return out;
  }

  /**
   * A record of a pull request's alone names no file, so settling it reads the document's shape from what its pull request carried,
   * where the document is now: one file when that holds its file at its place, a directory when it holds files beneath its directory
   * there. Its record's own `path` was its place when the pull request opened, and a rename or move since leaves it behind, so it is
   * never read for this (ruling 5a-R33). Carried somewhere else, it is neither, and settling lets it go as it would.
   */
  private carriedShape(d: { data: DocumentData; folderId: string }, rec: ItemRecord): "file" | "directory" | undefined {
    const carried = rec.pr?.paths;
    const dir = this.folders.get(d.folderId)?.dir;
    const fileName = d.data.fileName;
    if (!carried || dir === undefined || typeof fileName !== "string" || fileName === "") return undefined;
    if (Object.hasOwn(carried, join(dir, fileName))) return "file";
    const at = join(dir, directoryOf(kindOf(d.data), fileName));
    return Object.keys(carried).some((p) => p.startsWith(`${at}/`)) ? "directory" : undefined;
  }

  /** The plan's input: every listed document and folder, every record, and GitHub's side with compare's renames. */
  private async input(): Promise<InboundInput> {
    const docs: Record<string, InboundDoc> = {};
    for (const [docId, d] of this.docs) {
      const rec = this.listed.records.get(docId);
      const v = this.versions.get(docId);
      docs[docId] = {
        root: d.root,
        folder: d.folderId,
        ownerUid: String(d.data.ownerUid ?? ""),
        live: !isTrashed(d.data) && !isPurged(d.data) && !isUnpublished(d.data),
        currentVersion: typeof d.data.currentVersion === "string" ? d.data.currentVersion : null,
        draft: d.data.draft !== undefined && d.data.draft !== null,
        page: v ? pageOf(v) : "",
        shape: recordShape(rec) ?? (rec && this.settling.has(docId) ? this.carriedShape(d, rec) : undefined) ?? "file",
        fileName: typeof d.data.fileName === "string" ? d.data.fileName : "",
        kind: kindOf(d.data),
        ...(d.placed ? { placedBy: storedPlacements(d.data).find((p) => p.folderId === d.folderId)?.byUid ?? "" } : {}),
        ...(rec?.shown && v ? { rels: Object.fromEntries(looseRels(rec, v)) } : {}),
        ...(this.settling.has(docId) && currentDraftOf(d.data) !== undefined ? { currentDraft: currentDraftOf(d.data) } : {}),
      };
      // Its files over GitHub's limit that its record never names, once, for `differs` and the plan alike, so the two never disagree.
      const large = rec && v ? this.unnamedLarge(docId, rec, v) : [];
      if (large.length > 0) docs[docId].tooLarge = large;
      const known = rec?.shown && v ? { ...rec, gitOf: await this.knownBytes(docId, rec, v, d.data.currentVersion) } : rec;
      const differs = known && v ? this.differs(docId, known, v, d.data.currentVersion, large) : [];
      if (differs.length > 0) docs[docId].differs = differs;
      // A newer version that differs from its record only in files never sent: GitHub's change to the rest is revised onto it
      // (ruling 4b-R35).
      const then = this.agreedVersions.get(docId);
      const unsent = rec && v && then ? this.unsentOf(docId, rec, v, then) : null;
      if (unsent) {
        docs[docId].unsent = unsent.copies;
        if (unsent.marked.length > 0) this.unsentMarked.set(docId, unsent.marked);
      }
      // A loose page's copies Bikeshed changed: GitHub's change to the rest comes in beside them (ruling 4b-R33).
      const kept = [...differs, ...(unsent?.copies ?? [])].filter((p) => !!rec?.shown && Object.hasOwn(rec.shown.copies, p));
      if (kept.length > 0) this.keptCopies.set(docId, new Set(kept));
    }
    const records: InboundInput["records"] = {};
    for (const [docId, rec] of this.listed.records) {
      records[docId] = {
        root: rec.root,
        path: pathOf(rec),
        paths: rec.paths,
        version: rec.version,
        ...(rec.moved !== undefined ? { moved: rec.moved } : {}),
        ...(rec.followed !== undefined ? { followed: rec.followed } : {}),
        ...(rec.shown ? { shown: rec.shown } : {}),
        ...(pullIsOpen(rec.pr) || this.unsure.has(docId) ? { pr: true as const } : {}),
        ...(this.settling.has(docId) ? { settling: settlingOf(this.settling.get(docId)!, this.past.has(docId)) } : {}),
        // What its pull request carries, open or waiting to settle, is this record's: merged, none of it is new (call 6).
        ...((pullIsOpen(rec.pr) || closedPull(rec.pr)) && rec.pr.paths ? { carries: Object.keys(rec.pr.paths) } : {}),
      };
    }
    const folders: InboundInput["folders"] = {};
    for (const [id, f] of this.folders) folders[id] = { parentId: f.parentId, name: f.name, dir: f.dir, ownerUid: f.ownerUid };
    const live = this.liveCounts();
    const mappings: InboundInput["mappings"] = [
      ...[...this.listed.roots].map(([folderId, path]) => ({ folderId, path, ownerUid: this.mapping(folderId).ownerUid, live: live.get(folderId) ?? 0 })),
      // Gone from GitHub this loop: planned only to follow what GitHub moved out of it into another mapping (ruling 5a-R15).
      ...this.departed.map((d) => ({ folderId: d.root, path: d.path, ownerUid: this.mapping(d.root).ownerUid, live: live.get(d.root) ?? 0, gone: true as const })),
    ];
    const resting = restingOf(this.s, (id) => this.listed.roots.has(id) || this.departed.some((d) => d.root === id));
    const renames = await this.renames();
    // What each mapping remembers of a resting one's records GitHub moved into it, and which of those documents are deleted for good.
    const parked: NonNullable<InboundInput["parked"]> = {};
    for (const [root, m] of [...this.s.mappings, ...(this.s.resting ?? [])]) {
      for (const [docId, at] of Object.entries(rememberedOf(m))) if (!Object.hasOwn(parked, docId)) parked[docId] = { root, place: at.place };
    }
    const forgotten = await this.forgottenOf(resting, renames, parked);
    return { mappings, docs, records, github: this.read.github, renames, folders, ignored: this.read.ignored, resting, parked, forgotten };
  }

  /**
   * Compare's renames for each mapping, from the head it last read
   * (`seenSha`) and from the head the connection last agreed (`headSha`), both
   * where they differ: the first sees what GitHub renamed while a send started
   * again from a head that moved, and the second what GitHub renamed of a file
   * Bikeshed's own commit made after ingest read the head. Null when neither
   * can say: no base yet, history rewritten, or too many files.
   *
   * A record its mapping hasn't finished is compared from the head it was
   * agreed at too, and only for its own files: one written while the mapping
   * compared from the head it still compares from (`over`), an import's, at
   * a head this mapping read and wrote with the import (rulings R42, R43,
   * R73), or one Bikeshed's own commit agreed, sent or settled from a
   * write-ahead, which only the connection's head covers until that moves on
   * while the mapping isn't read, paused say (ruling 5a-R10); when nothing of
   * it is where its record says, nor where a rename that waits put it, and
   * only for those of its files no compare from the mapping's bases lists, so
   * they came after those heads (ruling 4b-R48). A compare from an older head names the path GitHub renamed
   * first, never the one the record agrees. A record held over from a pass
   * its mapping finished, a removal waiting for its owner say, is never
   * compared so, however old its head. Only its own files' renames are
   * taken from such a compare, and the bases list none of those, so a range
   * in which a path was used twice can never cancel or replace a rename the
   * bases name.
   */
  private async renames(): Promise<Record<string, [string, string][] | null>> {
    const asked = new Map<string, Promise<{ usable: boolean; renames: [string, string][]; paths: string[] }>>();
    // A compare GitHub can't give, after three tries, is no compare: that loop follows no rename from that base, and one it would
    // have reads as a removal, behind the breaker, as after history rewritten (ruling R86). It is remembered, so for an hour no
    // loop asks for it again, from that base to that head, and each plans as if it had been asked and failed (ruling R89). Out of
    // time for the first try, the pass hands over instead, since a compare it never asked for says nothing.
    const COMPARE_TIMEOUT_MS = 10_000;
    const none = () => ({ usable: false, renames: [] as [string, string][], paths: [] as string[] });
    const ask = async (base: string) => {
      const key = `compare:${base}...${this.head.sha}`;
      if (this.skips(key)) return none();
      const got = await this.patiently(COMPARE_TIMEOUT_MS, () => compareCommits(this.api, this.s.conn.repoId, base, this.head.sha));
      if ("late" in got) throw new Late();
      if ("value" in got) return got.value;
      console.warn(`[github] ingest: GitHub's compare can't be had, ${this.p.connId} ${got.failed.status}`);
      await this.remember(key);
      return none();
    };
    const compare = (base: string) => {
      if (!asked.has(base)) asked.set(base, ask(base));
      return asked.get(base)!;
    };
    const out: Record<string, [string, string][] | null> = {};
    for (const root of this.listed.roots.keys()) {
      const bases = [...new Set([this.mappingData.get(root)?.seenSha, this.s.conn.headSha].filter((b): b is string => typeof b === "string" && b !== ""))];
      if (bases.length === 0) {
        out[root] = null;
        continue;
      }
      let usable = false;
      const found: [string, string][] = [];
      /** Every path the bases' compares list: one of them is a file those compares account for. */
      const listed = new Set<string>();
      for (const base of bases) {
        if (base === this.head.sha) {
          usable = true;
          continue;
        }
        const c = await compare(base);
        if (!c.usable) continue;
        usable = true;
        found.push(...c.renames);
        for (const path of c.paths) listed.add(path);
      }
      if (!usable) {
        out[root] = null;
        continue;
      }
      const base = this.baseOf(root);
      for (const rec of this.mine.values()) {
        if (rec.root !== root || rec.over === undefined || rec.over !== base) continue;
        if (typeof rec.commit !== "string" || rec.commit === this.head.sha || bases.includes(rec.commit)) continue;
        // Each of its files a base's compare lists is that compare's to account for: only the rest are looked for from its own head,
        // a picture that came with a page and stayed where it was beside the page GitHub renamed since, say (ruling 4b-R48).
        const own = Object.keys(rec.paths).filter((path) => !listed.has(path));
        if (own.length === 0) continue;
        const shape = shapeOfRecord(rec);
        if (this.entries.holds(pathOf(rec), shape) || (rec.moved !== undefined && this.entries.holds(rec.moved, shape))) continue;
        const c = await compare(rec.commit);
        if (!c.usable) continue;
        // Its own files' renames only, none of which the bases list, so none can cancel or replace a rename they name.
        const mine = new Set(own);
        found.push(...c.renames.filter(([from]) => mine.has(from)));
      }
      out[root] = found;
    }
    return out;
  }

  /** The head a mapping's compare starts from when it has read none of its own: the one the connection last agreed. */
  private baseOf(root: string): string | null {
    const seen = this.mappingData.get(root)?.seenSha;
    if (typeof seen === "string" && seen !== "") return seen;
    return typeof this.s.conn.headSha === "string" && this.s.conn.headSha !== "" ? this.s.conn.headSha : null;
  }

  /**
   * GitHub's files for a revise, every one of them, before anything is
   * written, the agent instructions first (`readWhole`). A Markdown
   * document's rendering is left out.
   */
  private async fetch(a: Extract<InboundAction, { kind: "revise" }>): Promise<{ bytes: number; hold?: Hold; late?: true; ready?: Ready }> {
    const v = this.versions.get(a.docId) ?? {};
    const put = a.put.filter((f) => !isRendering(f.rel, v));
    const rec = this.mine.get(a.docId)!;
    // A loose page's other files are where they are, not beneath its page.
    const loose = rec.shown ? looseRels(rec, v) : null;
    const pathAt = new Map([...(loose ?? [])].map(([p, rel]) => [rel, p]));
    const removed = (rel: string) => (shapeOfRecord(rec) === "file" ? pathAt.get(rel) ?? pathOf(rec) : join(pathOf(rec), rel));
    const detail = [...put.map((f) => f.repoPath), ...a.remove.map(removed)].sort(byString);
    // Settling a pull request with nothing to bring: its record still agrees GitHub's copy (call 6), a loose page's what it writes and
    // the copies it holds with it, as any revise of one agrees them.
    if (put.length === 0 && a.remove.length === 0) {
      if (!a.settle) return { bytes: 0 };
      return { bytes: 0, ready: { overlay: [], remove: [], detail: [], ...(loose ? { loose: keptLoose(rec, loose, new Set()) } : {}) } };
    }
    const order = [...put.filter((f) => isAgentInstructions(f.repoPath)), ...put.filter((f) => !isAgentInstructions(f.repoPath))];
    const read = await this.readWhole(order, { where: "ingest", unit: a.docId });
    if ("late" in read) return { bytes: read.bytes, late: true };
    if ("hold" in read) return { bytes: read.bytes, hold: read.hold };
    const ready: Ready = { overlay: put.map((f) => ({ rel: f.rel, data: read.got.get(f.repoPath)! })), remove: a.remove, detail };
    // Onto a newer version that differs only in files never sent: what Bikeshed holds of each is hashed now, before anything is
    // written, for the record the import agrees (ruling 4b-R35).
    const marked = this.unsentMarked.get(a.docId);
    if (marked) ready.kept = await this.keptHashes(a.docId, v, marked);
    if (!loose) return { bytes: read.bytes, ready };
    const again = await this.rescan(a, rec, v, loose, read.got);
    if ("late" in again) return { bytes: read.bytes + again.bytes, late: true };
    const dropped = new Set(again.remove);
    return {
      bytes: read.bytes + again.bytes,
      ready: { ...ready, overlay: [...ready.overlay.filter((f) => !dropped.has(f.rel)), ...again.overlay], remove: [...new Set([...a.remove, ...again.remove])].sort(byString), loose: again.loose },
    };
  }

  /**
   * A loose page whose page or a stylesheet it shows GitHub changed, read
   * again for what it shows (lib/github/shown.ts): a copy it no longer shows
   * leaves its version, and a file it newly shows comes in at its path from
   * where its version's root sits, its to write unless a record writes it
   * already or a page before it by path shows it too, read and judged as any
   * file, one that can't be carried skipped. A file outside that root can't be
   * held where the page finds it, so it doesn't come in. What the page writes
   * stays while GitHub has it, shown or not. Answers what it writes and the
   * copies it holds once the change lands, each with its path in the version,
   * whatever changed.
   */
  private async rescan(
    a: Extract<InboundAction, { kind: "revise" }>,
    rec: ItemRecord,
    v: DocumentData,
    rels: Map<string, string>,
    got: Map<string, Buffer>,
  ): Promise<{ bytes: number; late: true } | { bytes: number; overlay: { rel: string; data: Buffer }[]; remove: string[]; loose: NonNullable<Ready["loose"]> }> {
    const { writes, copies } = keptLoose(rec, rels, new Set(a.remove));
    const pageRel = pageOf(v);
    const changed = a.put.some((f) => f.rel === pageRel || textKindOf(f.rel) === "css");
    const none = { bytes: 0, overlay: [], remove: [], loose: { writes, copies } };
    if (!changed) return none;
    let bytes = 0;
    let late = false;
    const read = async (path: string): Promise<Buffer | null> => {
      if (got.has(path)) return got.get(path)!;
      const e = this.read.github.get(path);
      if (!imported(e) || late) return null;
      const one = await this.readWhole([{ repoPath: path, rel: path, sha: e.sha }], { where: "ingest", unit: a.docId });
      bytes += one.bytes;
      if ("late" in one) late = true;
      const data = "got" in one ? one.got.get(path)! : null;
      if (data) got.set(path, data);
      return data;
    };
    const at = this.placeOfRevise(a, rec, "file", pageRel);
    const text = await read(at);
    if (late) return { bytes, late: true };
    // A page that can't be read again keeps what it showed.
    if (text === null) return { ...none, bytes };
    const root = this.listed.roots.get(rec.root) ?? "";
    const base = rootOf(rec.shown!.base, pageRel, at);
    // What its version holds once GitHub's change lands, by the sizes GitHub lists where GitHub has the file and its stored size
    // where not: a file it newly shows comes in only within its own cap and what a version holds, in the order the page shows
    // them, and one that doesn't fit, or lies outside where its version's root sits, is never read (ruling 4b-R34).
    const listedAt = (path: string) => this.read.github.get(path)?.size;
    const stored = Array.isArray(v.sizes) ? (v.sizes as unknown[]) : [];
    const sizes = new Map((Array.isArray(v.files) ? (v.files as string[]) : []).map((rel, i) => [rel, typeof stored[i] === "number" ? (stored[i] as number) : 0]));
    for (const [p, rel] of rels) sizes.set(rel, listedAt(p) ?? sizes.get(rel) ?? 0);
    sizes.set(pageRel, listedAt(at) ?? sizes.get(pageRel) ?? 0);
    for (const rel of a.remove) sizes.delete(rel);
    for (const f of a.put) sizes.set(f.rel, listedAt(f.repoPath) ?? 0);
    const fits = versionRoom(sizes.size, [...sizes.values()].reduce((n, x) => n + x, 0), { files: MAX_BUNDLE_FILES, bytes: MAX_VERSION_BYTES, fileCap }, (path) => listedAt(path) ?? 0);
    const admit = (path: string) => writes.has(path) || copies.has(path) || ((base === "" || path.startsWith(`${base}/`)) && fits.admit(path));
    const shown = await scanShown(at, text.toString("utf8"), async (path) => (await read(path))?.toString("utf8") ?? null, this.read.github, root, this.shownScope(rec.root, this.claimed), admit);
    if (late) return { bytes, late: true };
    const owners = this.owners();
    const writers = assignWriters(Object.fromEntries([...owners.shows, [a.docId, { page: at, shown }]]), Object.fromEntries(owners.writing));
    const held = new Set([...(Array.isArray(v.files) ? (v.files as string[]) : []), ...writes.values(), ...copies.values()]);
    const found = shownAgain({ docId: a.docId, shown, root: base, writes, copies, held, writers });
    // A copy Bikeshed changed stays, shown or not: Bikeshed's change to it is never dropped by GitHub's (ruling 4b-R33).
    const kept = this.keptCopies.get(a.docId) ?? new Set<string>();
    const drop = found.drop.filter(([p]) => !kept.has(p));
    const add = found.add;
    for (const [p] of drop) copies.delete(p);
    // Each file it newly shows, read and judged as any file: one that can't be carried is skipped.
    const overlay: { rel: string; data: Buffer }[] = [];
    for (const { path, rel, copy } of add) {
      const data = await read(path);
      if (late) return { bytes, late: true };
      if (data === null) continue;
      overlay.push({ rel, data });
      if (copy) copies.set(path, rel);
      else {
        writes.set(path, rel);
        if (!owners.writing.has(path)) owners.writing.set(path, a.docId);
      }
    }
    owners.shows.set(a.docId, { page: at, shown: [...writes.keys(), ...copies.keys()] });
    return { bytes, overlay, remove: drop.map(([, rel]) => rel), loose: { writes, copies } };
  }

  /**
   * GitHub's files for one unit of work, a document's change or a new file
   * (lib/github/arrive.ts), every one read in the order given before
   * anything is written, and judged: held for a credential in an AGENTS.md,
   * CLAUDE.md or GEMINI.md, judged by its path on the branch, then an LFS
   * pointer, then a size, a file over 20 MB, of any kind, by the size GitHub
   * lists or the read's cap. Each read has
   * the time the size GitHub lists for it needs (`readTimeoutMs`), and none
   * starts that could run past the hard stop (`late`). A file GitHub refuses
   * for good, fails to serve three times, or whose bytes aren't the blob
   * named, holds it `unreadable-on-github`, naming it, and the rest of the
   * connection goes on (ruling R86); each of those is remembered, and for an
   * hour, or until Sync now, holds every unit needing it at once, reading
   * none of its files (ruling R89); a wait GitHub asks for is thrown, so the
   * connection waits as it asked. `bytes` is what was read, by the sizes
   * GitHub lists.
   * `where` and `unit` name it in the log, never a file or an address.
   */
  private async readWhole(files: ReadFile[], log: { where: string; unit?: string }): Promise<WholeRead> {
    const named = log.unit !== undefined ? `${this.p.connId} ${log.unit}` : this.p.connId;
    // A file GitHub couldn't give under an hour ago holds it at once, and none of its files is read (ruling R89).
    const remembered = files.find((f) => this.skips(`blob:${f.sha}`));
    if (remembered) return { bytes: 0, hold: { reason: "unreadable-on-github", detail: [remembered.repoPath] } };
    const got = new Map<string, Buffer>();
    let bytes = 0;
    let lfs: string | undefined;
    let large: string | undefined;
    for (const f of files) {
      const cap = fileCap(f.rel);
      const size = this.read.github.get(f.repoPath)?.size;
      if (size !== undefined && size > cap) {
        large ??= f.repoPath;
        continue;
      }
      const unreadable = { reason: "unreadable-on-github" as const, detail: [f.repoPath] };
      const blob = await this.blob(f.sha, size, cap);
      if ("late" in blob) return { bytes, late: true };
      if ("tooLarge" in blob) {
        large ??= f.repoPath;
        continue;
      }
      if ("failed" in blob || "refused" in blob) {
        console.warn(`[github] ${log.where}: a file can't be read, ${named} ${("failed" in blob ? blob.failed : blob.refused).status}`);
        // One GitHub failed to serve after its tries, or refused for good, isn't asked for again within the hour.
        await this.remember(`blob:${f.sha}`);
        return { bytes, hold: unreadable };
      }
      const data = blob.data;
      bytes += size ?? data.length;
      if (!isBlob(data, f.sha)) {
        console.warn(`[github] ${log.where}: a file is not the blob named, ${named}`);
        // Nor is one it served as other bytes, which it would serve so again.
        await this.remember(`blob:${f.sha}`);
        return { bytes, hold: unreadable };
      }
      if (isAgentInstructions(f.repoPath) && credentialIn(data.toString("utf8"))) return { bytes, hold: { reason: "credential-on-github", detail: [f.repoPath] } };
      if (data.length <= LFS_POINTER_BYTES && data.toString("utf8").startsWith(LFS_POINTER)) lfs ??= f.repoPath;
      got.set(f.repoPath, data);
    }
    if (lfs !== undefined) return { bytes, hold: { reason: "lfs-on-github", detail: [lfs] } };
    if (large !== undefined) return { bytes, hold: { reason: "too-large-on-github", detail: [large] } };
    return { bytes, got };
  }

  /**
   * A read GitHub may fail for a moment: asked up to three times, a second
   * and then two apart, each only while the time it may take is left before
   * the hard stop. A lasting refusal, or a wait GitHub asks for, is thrown at
   * once; `failed` when the third fails too, or the time for another runs
   * out, and `late` when there was no time for the first.
   */
  private async patiently<T>(timeoutMs: number, read: (timeoutMs: number) => Promise<T>): Promise<{ value: T } | { failed: GithubError } | { late: true }> {
    for (let attempt = 0; ; attempt++) {
      try {
        if (this.p.hardStop - this.p.now() < timeoutMs) throw new Late();
        return { value: await read(timeoutMs) };
      } catch (error) {
        if (error instanceof Late) return attempt === 0 ? { late: true } : { failed: new GithubError("out of time to ask GitHub again", 0, false) };
        if (!(error instanceof GithubError) || error.permanent || asksToWait(error)) throw error;
        if (attempt + 1 >= READ_TRIES) return { failed: error };
        await this.p.sleep(READ_WAITS_MS[attempt]);
      }
    }
  }

  /** Where a relocated document lands on GitHub: its main path, a rename's in the directory Bikeshed has it in now. */
  private targetOf(a: Extract<InboundAction, { kind: "move" | "place" | "rename" }>, rec: ItemRecord): string {
    const listed = this.docs.get(a.docId);
    const dir = a.kind === "rename" ? (this.folders.get(listed?.folderId ?? "")?.dir ?? dirOf(pathOf(rec))) : a.toDir;
    return join(dir, shapeOfRecord(rec) === "directory" ? directoryOf(kindOf(listed?.data ?? {}), a.fileName) : a.fileName);
  }

  /**
   * A move or rename Bikeshed refused waits, naming GitHub's place: for its
   * expiry `expired`, for edit rights on the item itself `no-access`, and for
   * anything else, the folder GitHub moved it to one the owner can't put it
   * in, or a name taken there, `move-refused-on-github`. Its record keeps
   * that place as `moved`, so its status says GitHub has it there (`there`,
   * lib/github/outbound.ts), whatever the reason, and its links go there.
   */
  private refusedPlace(docId: string, error: ManagementError, target: string): InboundHoldEntry {
    console.warn(`[github] ingest refused: ${this.p.connId} ${docId} ${error.status}`);
    const reason: InboundHold = error.detail.expired === true ? "expired" : error.status === 403 && error.detail.destination !== true ? "no-access" : "move-refused-on-github";
    return { reason, detail: [target], moved: target };
  }

  /**
   * The folder at a directory of a mapping, as `folderAt` finds or makes it,
   * and, when it isn't where the item is now, one the owner may put something
   * in: a refusal here is about where GitHub put it, never the item, and says
   * so as `destination`. Each folder made on the way is added to `made`.
   */
  private async destination(dir: string, ctx: ManagementContext, root: string, now: string | null, made: string[]): Promise<string> {
    try {
      const folderId = await this.folderAt(dir, ctx, root, made);
      if (folderId === now) return folderId;
      const target = await resolveFolderTarget(this.db, folderId, ctx.caller);
      if (!target.ok) throw new ManagementError(target.status, target.error);
      return folderId;
    } catch (error) {
      if (error instanceof ManagementError) throw new ManagementError(error.status, error.message, { ...error.detail, destination: true });
      throw error;
    }
  }

  private async relocate(a: Extract<InboundAction, { kind: "move" | "place" | "rename" }>, memory: Map<string, Outcome>): Promise<void> {
    const rec = this.mine.get(a.docId)!;
    const d = this.docs.get(a.docId)!;
    const target = this.targetOf(a, rec);
    const ctx = this.ctxOf(rec.root);
    // Written ahead: a pass that stops after the move still knows where GitHub put it, however far compare has moved on, and still
    // reads the place an earlier pass took it to, which it moves from, as GitHub's (ruling R93).
    this.movedWant.set(a.docId, target);
    await this.writeMoved([[a.docId, target, this.followedWant.get(a.docId)]]);
    // GitHub's new name, given in the same write as the move, so no moment lies between the two (ruling R88).
    let rename = a.fileName !== d.data.fileName ? a.fileName : undefined;
    // Where this pass read it, which each write checks in its own transaction: a move or a rename Bikeshed made meanwhile is never
    // overwritten (ruling R87). A document at home is where this pass read it while its home is that folder; a listing of somebody
    // else's, while it is still listed in that folder, its home no part of it, as filing checks `movedFrom`.
    const listedName = typeof d.data.fileName === "string" ? d.data.fileName : undefined;
    const listedIn = d.folderId;
    const unless = (cur: DocumentData) => {
      const there = d.placed ? storedPlacements(cur).some((p) => p.folderId === listedIn) : (cur.folderId ?? null) === listedIn;
      return !there || (cur.fileName ?? undefined) !== listedName ? "it moved or was renamed in Bikeshed since this pass read it" : null;
    };
    /** The folders made on the way to GitHub's place for it. */
    const made: string[] = [];
    try {
      if (a.kind !== "rename") {
        // Whatever refuses it wherever it goes is asked before any folder is made for it, so a move that keeps being refused makes no
        // folder at all, rather than one made and deleted again every pass, each write kicking the connection (ruling 4b-R7).
        await this.movable(a, d, ctx, rename, unless);
        // Into another mapping of the same owner, its folder there is found or made as that mapping's (ruling R85).
        const into = a.into ?? rec.root;
        const folderId = await this.destination(a.toDir, ctx, into, d.folderId, made);
        if (folderId !== d.folderId) {
          await guard(this.p);
          // A document at home moves its home; one listed here by somebody else, only the listing, its owner's own.
          if (a.kind === "move") await moveDocument(ctx, a.docId, folderId, { unless, ...(rename !== undefined ? { fileName: rename } : {}) });
          else await this.file(ctx, a.docId, { folder: folderId }, { movedFrom: d.folderId, ...(listedName !== undefined ? { fromName: listedName } : {}), ...(rename !== undefined ? { fileName: rename } : {}) });
          this.wrote = this.p.worked = true;
          // The same listing, in the folder it moved to under GitHub's name, as filing wrote it: a revise of it this loop agrees a
          // record naming who added it, whom its removal names (ruling R77).
          if (a.kind === "place") {
            const placements = storedPlacements(d.data).map((x) => (x.folderId === d.folderId ? { ...x, folderId } : x));
            d.data = { ...d.data, ...placementFields(placements), ...(rename !== undefined ? { fileName: rename } : {}) };
          }
          d.folderId = folderId;
          rename = undefined;
          if (into !== rec.root) await this.rehome([a.docId], into);
        }
      }
      if (rename !== undefined) {
        await guard(this.p);
        await renameFile(ctx, a.docId, rename, { typed: false, unless });
        this.wrote = this.p.worked = true;
      }
      // Where GitHub has it now: the place it moved from is nothing its record needs.
      this.followedWant.delete(a.docId);
      // A never-sent document's claim of GitHub's copy, which it follows there: its record names that place now (ruling 6a-R12).
      const claim = this.reclaims[a.docId];
      if (claim) await this.reclaim(a.docId, claim);
    } catch (error) {
      if (!(error instanceof ManagementError)) throw error;
      await this.unmake(made, ctx);
      if (error.detail.changed === true) return this.leftAsItIs(a.docId);
      this.hold(a.docId, this.refusedPlace(a.docId, error, target));
      memory.set(a.docId, { holds: [[a.docId, this.holds.get(a.docId)!]] });
    }
  }

  /**
   * Every refusal of a move that doesn't depend on where it goes, asked before
   * any folder is made for it, in the words the write itself would use, so it
   * holds the document the same way (ruling 4b-R7). GitHub's name first, which
   * both writes judge alike. A document at home: `moveDocument`'s checks
   * before it looks at the folder, who may move it and frozen, then where this
   * pass read it. A listing: `fileDocument`'s, run dry as if the listing
   * moved to the folder it is in, which judges nothing of another folder: who
   * may file it, frozen, its owner's own, a built-in, where this pass read it,
   * the role it keeps and whether its maker may still give that; then GitHub's
   * name against the document's home. The dry run is skipped when its maker
   * may no longer file in the folder it is in, which the move itself never
   * asks. Whatever only the folder can refuse is asked once it is there.
   */
  private async movable(a: Extract<InboundAction, { kind: "move" | "place" }>, d: { data: DocumentData; folderId: string; placed?: true }, ctx: ManagementContext, rename: string | undefined, unless: (cur: DocumentData) => string | null): Promise<void> {
    if (a.kind === "move" ? d.placed : !d.placed) throw new ManagementError(409, "it is no longer listed here as this pass read it");
    const named = rename === undefined ? undefined : untypedName(rename, "a file's name");
    if (a.kind === "move") {
      const { data, maintainer } = await load(ctx, "document", a.docId, false);
      if (!maintainer && !canManageSharing(data as DocAclData, ctx.caller.emailLower)) throw new ManagementError(403, ONLY_OWNER_MOVES);
      const frozen = frozenWrite(data as DocAclData, Date.now());
      if (frozen) {
        const { error, ...detail } = frozen;
        throw new ManagementError(409, error, detail);
      }
      const changed = unless(data);
      if (changed) throw new ManagementError(409, changed, { changed: true });
      return;
    }
    const ref = docRef(this.db, asDocId(a.docId));
    const snap = await ref.get();
    const data = snap.data();
    if (!snap.exists || !data) throw new ManagementError(404, `no document with id "${a.docId}"`, { gone: true });
    const fromName = typeof d.data.fileName === "string" ? d.data.fileName : undefined;
    if ((await resolveFolderTarget(this.db, d.folderId, ctx.caller, kindOf(data))).ok) {
      await fileDocument(ctx, { id: a.docId, ref, data }, { folder: d.folderId, dryRun: true }, { movedFrom: d.folderId, ...(fromName !== undefined ? { fromName } : {}) });
    }
    const was = typeof data.fileName === "string" && data.fileName !== "" ? data.fileName : null;
    if (named !== undefined && named !== was && typeof data.folderId === "string") await refuseDocumentNamesake(ctx, named, data.folderId, a.docId);
  }

  /**
   * A relocation Bikeshed overtook during the pass, a move or a rename made
   * there since this pass read it: Bikeshed's state stands, nothing holds
   * it, its record keeps GitHub's place written ahead and its mapping the
   * head it compared from, and nothing is sent this loop, so the next loop
   * reads both sides afresh (ruling R87).
   */
  private leftAsItIs(unit: string): void {
    console.warn(`[github] ingest: changed in Bikeshed during the pass, ${this.p.connId} ${unit.startsWith("folder:") ? "folder" : unit}`);
    this.wrote = true;
    this.overtaken = true;
    this.wait(unit);
  }

  private async moveFolder(a: Extract<InboundAction, { kind: "moveFolder" }>, memory: Map<string, Outcome>): Promise<void> {
    const f = this.folders.get(a.folderId)!;
    const ctx = this.ctxOf(f.root);
    const to = join(a.toDir, a.name);
    // What moves with it is what the plan decided in it: a record whose document left the tree is no part of it, and keeps the
    // place its own rename found (`leftAt`), so the send removes its files where GitHub has them (ruling R64).
    const members = [...this.mine]
      .filter(([docId, rec]) => pathOf(rec).startsWith(`${f.dir}/`) && this.decides(docId, rec))
      .map(([docId, rec]) => [docId, to + pathOf(rec).slice(f.dir.length)] as [string, string]);
    for (const [docId, target] of members) this.movedWant.set(docId, target);
    await this.writeMoved(members.map(([docId, target]) => [docId, target, undefined]));
    // Where this pass read it, which the write checks in its own transaction: a move or a rename Bikeshed made meanwhile stands (ruling R87).
    const listed = { parentId: f.parentId, name: f.name };
    const unless = (cur: DocumentData) => ((cur.parentId ?? null) !== listed.parentId || cur.name !== listed.name ? "it moved or was renamed in Bikeshed since this pass read it" : null);
    /** The folders made on the way to GitHub's place for it. */
    const made: string[] = [];
    /** The mapping it lands in: its own, or another of the same owner's, whose folder it then is with all it holds (ruling R85). */
    const from = f.root;
    const into = a.into ?? from;
    try {
      const parent = await this.destination(a.toDir, ctx, into, f.parentId, made);
      // Its new parent and GitHub's name for it are one write, so no moment lies between the two (ruling R88).
      const rename = a.name !== f.name ? a.name : undefined;
      if (parent !== f.parentId) {
        await guard(this.p);
        await organizeFolder(ctx, a.folderId, "move", { parent }, { typed: false, unless, ...(rename !== undefined ? { name: rename } : {}) });
        this.wrote = this.p.worked = true;
        f.parentId = parent;
      } else if (rename !== undefined) {
        await guard(this.p);
        await organizeFolder(ctx, a.folderId, "rename", { name: rename }, { typed: false, unless });
        this.wrote = this.p.worked = true;
      }
      if (rename !== undefined) f.name = rename;
      // Where it and everything in it are now, for a folder a later move names, and in which mapping.
      const inside = new Set<string>();
      for (const [id, g] of this.folders) {
        if (g.dir !== f.dir && !g.dir.startsWith(`${f.dir}/`)) continue;
        this.atDir.delete(g.dir);
        g.dir = to + g.dir.slice(f.dir.length);
        g.root = into;
        this.atDir.set(g.dir, id);
        inside.add(id);
      }
      if (into !== from) {
        for (const d of this.docs.values()) if (inside.has(d.folderId)) d.root = into;
        await this.rehome(members.map(([docId]) => docId), into);
      }
    } catch (error) {
      if (!(error instanceof ManagementError)) throw error;
      await this.unmake(made, ctx);
      if (error.detail.changed === true) return this.leftAsItIs(`folder:${a.folderId}`);
      const held: [string, InboundHoldEntry][] = [];
      for (const [docId, target] of members) {
        this.hold(docId, this.refusedPlace(docId, error, target));
        held.push([docId, this.holds.get(docId)!]);
      }
      memory.set(`folder:${a.folderId}`, { holds: held });
    }
  }

  /**
   * The folder at a directory of mapping `rootId`, as Bikeshed has it now,
   * made with GitHub's name, under the lease, wherever one is missing on the
   * way down from the deepest folder there is. A name Bikeshed refuses there
   * throws, and so does a directory outside that mapping: a move into another
   * mapping of the same owner names that mapping (ruling R85), and nothing
   * lands in a folder of a mapping it doesn't name. Each folder made is added
   * to `made`, in the order made, so the deepest is last.
   */
  private async folderAt(dir: string, ctx: ManagementContext, rootId: string, made: string[]): Promise<string> {
    const path = this.listed.roots.get(rootId);
    if (path === undefined || !(path === "" || dir === path || dir.startsWith(`${path}/`))) throw new ManagementError(404, "that directory is in no folder of this mapping");
    const found = this.atDir.get(dir);
    if (found !== undefined) return found;
    const root: [string, string] = [rootId, path];
    let at = root[1];
    let id = root[0];
    for (const name of (root[1] === "" ? dir : dir.slice(root[1].length + 1)).split("/").filter((n) => n !== "")) {
      const next = join(at, name);
      const there = this.atDir.get(next);
      if (there !== undefined) {
        [at, id] = [next, there];
        continue;
      }
      await guard(this.p);
      await refuseSyncedName(ctx, name, id, { typed: false });
      const target = await resolveFolderTarget(this.db, id, ctx.caller);
      if (!target.ok) throw new ManagementError(target.status, target.error);
      const { folderId } = await createFolderRecord(this.db, ctx.caller, name, target);
      this.wrote = this.p.worked = true;
      this.folders.set(folderId, { parentId: id, name, dir: next, ownerUid: ctx.caller.uid, root: root[0] });
      this.atDir.set(next, folderId);
      made.push(folderId);
      [at, id] = [next, folderId];
    }
    return id;
  }

  /**
   * The folders made for a move that then didn't happen, deleted outright,
   * the deepest first, as the mapping's owner, under the lease: each only
   * while its own transaction finds it as this pass made it, under the same
   * parent with the same name and owner and not in the Trash, and empty, no
   * document at home in it outside the Trash, no listing and no folder in it
   * outside the Trash. A folder nobody saw never reaches anybody's Trash, and
   * one Bikeshed reached meanwhile stays as it is.
   */
  private async unmake(made: string[], ctx: ManagementContext): Promise<void> {
    for (const id of [...made].reverse()) {
      const f = this.folders.get(id);
      if (!f) continue;
      const ref = this.db.collection("folders").doc(id);
      const gone = await this.db.runTransaction(async (tx) => {
        const c = await tx.get(connectionRef(this.db, this.p.connId));
        if (!c.exists || !ours(this.p, c.data()?.lease)) return "lost" as const;
        const snap = await tx.get(ref);
        const home = await tx.get(this.db.collection("docs").where("folderId", "==", id));
        const listed = await tx.get(this.db.collection("docs").where("placedIn", "array-contains", id));
        const inside = await tx.get(this.db.collection("folders").where("parentId", "==", id));
        const data = snap.data();
        if (!snap.exists || !data || isTrashed(data) || data.parentId !== f.parentId || data.name !== f.name || data.ownerUid !== ctx.caller.uid) return false;
        if (home.docs.some((d) => !isTrashed(d.data()) && !isPurged(d.data())) || !listed.empty || inside.docs.some((g) => !isTrashed(g.data()))) return false;
        tx.delete(ref);
        return true;
      });
      if (gone === "lost") throw new LeaseLost();
      if (!gone) continue;
      this.folders.delete(id);
      this.atDir.delete(f.dir);
    }
  }

  /**
   * What the document's history says of the draft this settle lets go. A settle has its pull request and how it ended together
   * (`seeSettling` sets both, and lets go of any pull request without a number), so a missing fact is a broken invariant: no entry is
   * written then, and it is logged, never made up.
   */
  private droppedBy(docId: string): DroppedDraft | null {
    const number = this.settling.get(docId)?.number;
    const by = this.settledBy.get(docId);
    if (typeof number !== "number" || !by) {
      console.warn(`[github] a dropped draft has no pull request to name: ${this.p.connId} ${docId}`);
      return null;
    }
    return { pr: number, merged: by.act === "merged", conn: this.p.connId, login: by.login };
  }

  private async revise(a: Extract<InboundAction, { kind: "revise" }>, ready: Ready | undefined, memory: Map<string, Outcome>): Promise<void> {
    if (!ready) return;
    const rec = this.mine.get(a.docId)!;
    const d = this.docs.get(a.docId)!;
    const m = this.mapping(rec.root);
    const ref = docRef(this.db, asDocId(a.docId));
    const itemRef = connectionRef(this.db, this.p.connId).collection("items").doc(a.docId);
    let agreed: ItemRecord | null = null;
    // Settling a pull request whose copy GitHub holds exactly, with no draft to let go of: no version, and the record agrees GitHub.
    if (a.settle && ready.overlay.length === 0 && ready.remove.length === 0 && a.settle.draft === undefined) {
      await this.agree(a, rec, ready, a.baseVersion);
      return;
    }
    await guard(this.p);
    const dropped = a.settle?.draft !== undefined ? this.droppedBy(a.docId) : null;
    const threads = (await ref.collection("versions").doc(a.baseVersion).collection("annotations").where("resolved", "==", false).count().get()).data().count;
    const result = await reviseDocument({
      db: this.db,
      docRef: ref,
      baseVersion: a.baseVersion,
      title: String(d.data.title ?? a.docId),
      overlay: { files: ready.overlay },
      ...(ready.remove.length > 0 ? { remove: ready.remove } : {}),
      actor: a.settle ? this.settleActor(rec.root, a.docId) : this.ctxOf(rec.root).actor,
      authorEmail: m.ownerEmail,
      editorsOnly: true,
      versionFields: { github: { commit: this.head.sha, conn: this.p.connId }, threadsLeftBehind: threads },
      // A draft saved since this pass read the document is Bikeshed's change: refused as stale, it is never replaced. Settling a pull
      // request, the draft it carried goes with it, accepted suggestions and all, and any other is refused so (call 6).
      ...(a.settle?.draft !== undefined ? { dropDraft: a.settle.draft } : { noDraft: true }),
      // The history says the draft went, in the transaction that drops it (`draft.dropped`, SPEC §27): how the pull request ended and
      // who closed it, as the settle saw them.
      ...(dropped ? { dropped } : {}),
      // What was agreed is written with the version, under the lease, so the import is never read as Bikeshed's own change; and so
      // are the open threads it leaves on its base, counted for this head on the connection, which its commit status says however
      // its posts fare (`leftBehind`, lib/github/status.ts). Another head's count starts again from these.
      alongside: async (tx, versionId) => {
        // Each attempt of the transaction decides afresh: one run again that finds no record keeps nothing of the one before.
        agreed = null;
        const connRef = connectionRef(this.db, this.p.connId);
        const c = await tx.get(connRef);
        if (!c.exists || !ours(this.p, c.data()?.lease)) throw new LeaseLost();
        const had = c.data()?.leftBehind as { head?: unknown; count?: unknown } | undefined;
        const counted = had?.head === this.head.sha && Number.isSafeInteger(had.count) ? (had.count as number) : 0;
        const left = threads > 0 ? { head: this.head.sha, count: counted + threads } : null;
        const item = await tx.get(itemRef);
        if (!item.exists) return left ? (t) => t.update(connRef, { leftBehind: left }) : null;
        agreed = this.agreement(a, rec, ready, versionId);
        const record = agreed;
        return (t) => {
          t.set(itemRef, record);
          if (left) t.update(connRef, { leftBehind: left });
        };
      },
    });
    if ("versionId" in result) {
      if (!result.deduped) this.wrote = this.p.worked = true;
      for (const f of ready.overlay) this.hashes.set(createHash("sha256").update(f.data).digest("hex"), { gitSha: gitBlobSha(f.data, this.p.format), text: isUtf8Text(f.data) });
      // Settled with the bytes it has already: no version, and the record agrees GitHub all the same (call 6).
      if (a.settle && result.deduped) {
        await this.agree(a, rec, ready, result.versionId);
        return;
      }
      if (agreed) {
        // Its place is settled: its record names where GitHub has it, so nothing of it is left for this loop's `moved`.
        this.mine.set(a.docId, agreed);
        this.untouched.add(a.docId);
      }
      return;
    }
    const refusal = result as Record<string, unknown>;
    const reason: InboundHold | "stale" | null =
      "pendingSuggestions" in refusal ? "suggestion"
      : "acceptedInDraft" in refusal ? "accepted"
      : "currentVersion" in refusal || refusal.trashed === true ? "stale"
      : refusal.status === 403 ? "no-access"
      : refusal.expired === true ? "expired"
      : refusal.status === 409 && !("matches" in refusal) ? "editing"
      // A version over Bikeshed's caps (SPEC §24), by the refusal's code, never its words.
      : refusal.code === "too-large" ? "too-large-on-github"
      : "invalid-on-github";
    // A version Bikeshed made meanwhile: the next pass decides again, from both sides as they are then. A pull request being settled is
    // let go of, the version or draft made since never dropped (call 6).
    if (reason === "stale") {
      if (a.settle) await this.letGo(a.docId);
      return;
    }
    // Refused for what GitHub's files are, a DESIGN.md that won't compile for instance: it waits, naming the file, and the next pass tries again.
    const detail = reason === "invalid-on-github" ? [this.invalidFile(a, ready, String(refusal.error ?? ""))] : ready.detail;
    if (reason === "invalid-on-github") console.warn(`[github] ingest refused: ${this.p.connId} ${a.docId}`);
    this.hold(a.docId, { reason, detail, ...this.keepMoved(a.docId) });
    memory.set(a.docId, { holds: [[a.docId, this.holds.get(a.docId)!]] });
  }

  /**
   * Settling a pull request that mints nothing (call 6): the record agrees GitHub's copy at the place the plan found it, at the version
   * as it is, written under the lease while the document is still at that version, its pull request let go of for the pulls step.
   */
  private async agree(a: Extract<InboundAction, { kind: "revise" }>, rec: ItemRecord, ready: Ready, versionId: string): Promise<void> {
    const connRef = connectionRef(this.db, this.p.connId);
    const itemRef = connRef.collection("items").doc(a.docId);
    const ref = docRef(this.db, asDocId(a.docId));
    const record = this.agreement(a, rec, ready, versionId);
    await guard(this.p);
    const kept = await this.db.runTransaction(async (tx) => {
      const c = await tx.get(connRef);
      if (!c.exists || !ours(this.p, c.data()?.lease)) return "lost" as const;
      const item = await tx.get(itemRef);
      const doc = (await tx.get(ref)).data();
      if (!item.exists || !samePull(recordOf(item.data())?.pr, rec.pr) || doc?.currentVersion !== versionId) return "moved" as const;
      tx.set(itemRef, record);
      return "kept" as const;
    });
    if (kept === "lost") throw new LeaseLost();
    if (kept === "moved") return;
    this.wrote = true;
    this.mine.set(a.docId, record);
    this.untouched.add(a.docId);
  }

  /**
   * The record an import agrees, as the send would write it on finding the
   * two sides equal: GitHub's place for the document, and each file of the
   * new version GitHub holds there with its git SHA, at GitHub's head. A
   * document Bikeshed moved keeps GitHub's place, so the send moves every
   * file GitHub has of it, one GitHub added included.
   */
  private agreement(a: Extract<InboundAction, { kind: "revise" }>, rec: ItemRecord, ready: Ready, versionId: string): ItemRecord {
    const v = this.versions.get(a.docId) ?? {};
    const shape = shapeOfRecord(rec);
    const page = pageOf(v);
    const place = this.placeOfRevise(a, rec, shape, page);
    const gone = new Set(ready.remove);
    const rels = new Set<string>([...(Array.isArray(v.files) ? (v.files as string[]) : [page]), ...ready.overlay.map((f) => f.rel)]);
    const paths: Record<string, string> = {};
    /** The cache keys of files .bikeshedignore leaves alone, whose entries stay with what was agreed for them. */
    const alone = new Set<string>();
    const keyOf = keysOf(a.docId, a.baseVersion, v);
    for (const rel of [...rels].sort(byString)) {
      if (gone.has(rel) || isRendering(rel, v) || leftOut(rel, kindOf(this.docs.get(a.docId)?.data ?? {}))) continue;
      // A loose page's other files are where they are, each weighed below.
      if (shape === "file" && rel !== page) continue;
      // Settled where GitHub moved its page, a file the merge left where it was is where GitHub has it: its record names it there, so
      // the send moves it to the rest, and nothing of GitHub's copy is left that no record names (call 6).
      const behind = a.settle && shape === "directory" ? a.put.find((f) => f.rel === rel && f.repoPath !== join(place, rel))?.repoPath : undefined;
      const at = behind ?? (shape === "file" ? place : join(place, rel));
      // A file .bikeshedignore leaves alone was never compared: what was agreed for it stands, whatever GitHub holds there now, and so
      // does what the cache says the version holds there, so a change Bikeshed made to it still reads as one once the line goes,
      // even when no send settles the document first: a pass that hands over, or a breaker that pauses the folder.
      if (this.read.ignored(at, false)) {
        if (Object.hasOwn(rec.paths, at)) paths[at] = rec.paths[at];
        const key = keyOf(rel);
        if (key !== undefined) alone.add(key);
        continue;
      }
      const e = this.read.github.get(at);
      if (imported(e)) paths[at] = e.sha;
    }
    // A loose page's other files and copies: each as GitHub has it where it is, while its version holds it; one .bikeshedignore
    // leaves alone keeps what was agreed for it, as any such file does.
    const copies: Record<string, string> = {};
    for (const [to, files, had] of [
      [paths, ready.loose?.writes, rec.paths],
      [copies, ready.loose?.copies, rec.shown?.copies ?? {}],
    ] as const) {
      for (const [p, rel] of [...(files ?? [])].sort(([x], [y]) => byString(x, y))) {
        if (gone.has(rel)) continue;
        // A copy Bikeshed changed keeps the key of Bikeshed's bytes beside what GitHub still has, so it still reads as changed here.
        if (this.keptCopies.get(a.docId)?.has(p)) {
          const key = keyOf(rel);
          if (key !== undefined) alone.add(key);
        }
        if (this.read.ignored(p, false)) {
          if (Object.hasOwn(had, p)) to[p] = had[p];
          const key = keyOf(rel);
          if (key !== undefined) alone.add(key);
          continue;
        }
        const e = this.read.github.get(p);
        if (imported(e)) to[p] = e.sha;
      }
    }
    const shas = new Set([...Object.values(paths), ...Object.values(copies)]);
    const gitOf = Object.fromEntries(Object.entries(rec.gitOf ?? {}).filter(([k, g]) => shas.has(g.gitSha) || alone.has(k)));
    // Bikeshed's bytes for each never-sent file kept from a newer version, beside the hash GitHub still has for it, so the next
    // pass reads it as Bikeshed's change (ruling 4b-R35).
    for (const [key, hashed] of Object.entries(ready.kept ?? {})) gitOf[key] = hashed;
    for (const f of ready.overlay) gitOf[createHash("sha256").update(f.data).digest("hex")] = { gitSha: gitBlobSha(f.data, this.p.format), text: isUtf8Text(f.data) };
    // Which head its mapping compared from: until it compares from another, this import is unfinished (ruling R73).
    const over = this.baseOf(rec.root);
    // Who added the listing at the place this record names, whom its removal names (ruling R77): the record's own, unless the
    // listing it is synced through now is the one at that place, when it is that listing's adder.
    const listing = this.docs.get(a.docId);
    const dir = listing?.placed ? this.folders.get(listing.folderId)?.dir : undefined;
    const fileName = typeof listing?.data.fileName === "string" ? listing.data.fileName : "";
    const listedHere = dir !== undefined && fileName !== "" && join(dir, shape === "directory" ? directoryOf(kindOf(listing!.data), fileName) : fileName) === place;
    const added = listedHere ? storedPlacements(listing!.data).find((x) => x.folderId === listing!.folderId)?.byUid : undefined;
    const by = listedHere ? (typeof added === "string" && added !== "" ? added : undefined) : rec.by;
    return {
      root: rec.root,
      path: place,
      paths,
      version: versionId,
      commit: this.head.sha,
      at: Timestamp.fromMillis(this.p.now()),
      gitOf,
      ...(over !== null ? { over } : {}),
      ...(by !== undefined ? { by } : {}),
      // A page that came loose stays one file at its path (ruling 4b-R19), its version's root where it was laid out from.
      ...(rec.shown ? { shown: { base: rec.shown.base, copies: Object.fromEntries(Object.entries(copies).sort(([x], [y]) => byString(x, y))) } } : {}),
      // Its pull request, which only settling lets go of (lib/github/conflicts.ts): settled, its branch is the pulls step's to delete.
      ...(rec.pr ? { pr: a.settle ? { ...rec.pr, closing: true as const } : rec.pr } : {}),
    };
  }

  /** Where GitHub has a document a revise brings home: where this loop moved it, where its changed files are, or of the places its record names, the one its page is at. */
  private placeOfRevise(a: Extract<InboundAction, { kind: "revise" }>, rec: ItemRecord, shape: "file" | "directory", page: string): string {
    // Settling a pull request: where the plan found GitHub's copy (call 6).
    if (a.settle) return a.settle.place;
    const moved = this.movedWant.get(a.docId);
    if (moved !== undefined) return moved;
    // A one-file document is where its page is, whatever a loose page's change brought beside it.
    const f = shape === "file" ? a.put.find((x) => x.rel === page) : a.put[0];
    if (f) return shape === "file" ? f.repoPath : f.repoPath.slice(0, f.repoPath.length - f.rel.length - 1);
    for (const at of [rec.moved, pathOf(rec)]) if (at !== undefined && imported(this.entries.all.get(shape === "file" ? at : join(at, page)))) return at;
    return pathOf(rec);
  }

  /**
   * The file a refusal Bikeshed has no reason for is about: one of the
   * change's files its words name, else the page when the change holds it,
   * else the change's first file.
   */
  private invalidFile(a: Extract<InboundAction, { kind: "revise" }>, ready: { overlay: { rel: string }[]; detail: string[] }, error: string): string {
    const sent = a.put.filter((f) => ready.overlay.some((o) => o.rel === f.rel));
    const named = (rel: string) => new RegExp(`(^|[\\s"'“(])${rel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[\\s"'”),.:;])`).test(error);
    const page = pageOf(this.versions.get(a.docId) ?? {});
    return (sent.find((f) => named(f.rel)) ?? sent.find((f) => f.rel === page))?.repoPath ?? ready.detail[0];
  }

  /**
   * File a document as the mapping's owner, as the Move dialog files it
   * (lib/placements.ts), from its record as it is now: a listing moved, or
   * taken out of a folder.
   */
  private async file(ctx: ManagementContext, docId: string, request: FileRequest, following?: Following): Promise<void> {
    const ref = docRef(this.db, asDocId(docId));
    const snap = await ref.get();
    const data = snap.data();
    // Deleted since this pass read it: Bikeshed's change, which the next pass sees, never a refusal of edit rights.
    if (!snap.exists || !data) throw new ManagementError(404, `no document with id "${docId}"`, { gone: true });
    await fileDocument(ctx, { id: docId, ref, data }, request, following);
  }

  /**
   * GitHub's deletion of a document somebody else listed here: the listing
   * is taken out of its folder, as its maker or whoever can edit that folder
   * may, and the document stays where its owner keeps it. One no longer
   * listed there, put in the Trash or deleted meanwhile, is Bikeshed's
   * change: it stays as Bikeshed has it, held by nothing, so the send sees
   * it, and its mapping keeps the head it compared from. Anything else
   * refusing it holds it: edit rights `no-access`, its expiry `expired`.
   */
  private async unplace(a: Extract<InboundAction, { kind: "unplace" }>, memory: Map<string, Outcome>): Promise<void> {
    const rec = this.mine.get(a.docId)!;
    const d = this.docs.get(a.docId)!;
    await guard(this.p);
    try {
      if (!d.placed) throw new ManagementError(409, "it is no longer listed here as this pass read it");
      await this.file(this.ctxOf(rec.root), a.docId, { removeFrom: d.folderId });
      this.wrote = this.p.worked = true;
      this.homesMoved = true;
    } catch (error) {
      if (!(error instanceof ManagementError)) throw error;
      console.warn(`[github] ingest refused: ${this.p.connId} ${a.docId} ${error.status}`);
      if ((error.status === 409 && error.detail.expired !== true) || error.detail.gone === true) {
        this.wait(a.docId);
        return;
      }
      this.hold(a.docId, { reason: error.detail.expired === true ? "expired" : "no-access", detail: [pathOf(rec)] });
      memory.set(a.docId, { holds: [[a.docId, this.holds.get(a.docId)!]] });
    }
  }

  /**
   * GitHub's deletion, as the Trash's own transaction reads the document: one
   * Bikeshed changed since this pass read it, a newer version, a draft, no
   * longer live, or in another folder, which may be no synced folder at all,
   * stays where it is, held by nothing, so the send sees Bikeshed's change,
   * and its mapping keeps the head it compared from (ruling R67). A listing of
   * somebody else's is never put in the Trash.
   */
  private async trash(a: Extract<InboundAction, { kind: "trash" }>): Promise<void> {
    const rec = this.mine.get(a.docId)!;
    const listed = this.docs.get(a.docId);
    // Settling a pull request, Bikeshed's side is weighed against what it carried, its draft included (call 6). That draft stays with the
    // document in the Trash, never dropped, for Restore to give back (ruling 5a-R28).
    const version = a.as?.version ?? rec.version;
    const drafted = (cur: DocumentData) => cur.draft !== undefined && cur.draft !== null && !(a.as?.draft !== undefined && (cur.draft as { storagePrefix?: unknown }).storagePrefix === a.as.draft);
    const changed = (cur: DocumentData) =>
      !listed || listed.placed || cur.folderId !== listed.folderId || cur.currentVersion !== version || drafted(cur) || isPurged(cur) || isUnpublished(cur)
        ? "it changed in Bikeshed since this pass read it"
        : null;
    await guard(this.p);
    try {
      await trashDocument(this.ctxOf(rec.root), a.docId, { unless: changed });
      this.wrote = this.p.worked = true;
      // A pull request settled by GitHub's removal: let go of now, its branch deleted by the pulls step in the same loop.
      if (a.as) await this.letGo(a.docId);
    } catch (error) {
      if (!(error instanceof ManagementError)) throw error;
      console.warn(`[github] ingest refused: ${this.p.connId} ${a.docId} ${error.status}`);
      this.wait(a.docId);
    }
  }

  /**
   * GitHub's removal of a folder, it and each document and folder inside
   * judged as the Trash's own writes read them: a document this pass read in
   * the same folder, live and still at its record's version with no draft and
   * live (one whose pull request this loop settles, still the version and the
   * draft that carried, which goes to the Trash with it), or in the Trash or
   * unpublished and still so; a folder this pass read
   * under the same parent, the removed one included. Anything else, one it
   * never read included, is Bikeshed's change, so the folder stays where it
   * is, held by nothing, the send sees the change, and its mapping keeps the
   * head it compared from. Another mapping's root inside, which mappings never
   * are, is no part of it, and stays.
   */
  private async trashFolder(a: Extract<InboundAction, { kind: "trashFolder" }>): Promise<void> {
    const f = this.folders.get(a.folderId)!;
    const live = (d: DocumentData) => !isTrashed(d) && !isPurged(d) && !isUnpublished(d);
    const drafted = (d: DocumentData) => d.draft !== undefined && d.draft !== null;
    const CHANGED = "something in it changed in Bikeshed since this pass read it";
    const changed = ({ id, data }: { id: string; data: DocumentData }) => {
      const listed = this.docs.get(id);
      const rec = this.mine.get(id);
      // A listing names somebody else's folder: the home this pass read it in is its own record's.
      const home = listed?.placed ? listed.data.folderId : listed?.folderId;
      // One whose pull request this loop settles is weighed as the settle weighs it: unchanged while it is still the version and the
      // draft its pull request carried, which goes to the Trash with it (call 6, ruling 5a-R28).
      const carried = this.settling.get(id)?.carried;
      const unchanged = (d: DocumentData) =>
        carried ? d.currentVersion === carried.version && currentDraftOf(d) === carried.draft && (carried.draft !== undefined || !drafted(d)) : !!rec && d.currentVersion === rec.version && !drafted(d);
      const same = !listed || data.folderId !== home
        ? false
        : live(listed.data)
          ? live(data) && unchanged(data)
          : !live(data) && isTrashed(data) === isTrashed(listed.data) && data.currentVersion === listed.data.currentVersion;
      return same ? null : CHANGED;
    };
    const moved = ({ id, data }: { id: string; data: DocumentData }) => {
      const listed = this.folders.get(id);
      return listed && data.parentId === listed.parentId ? null : CHANGED;
    };
    await guard(this.p);
    try {
      await trashFolder(this.ctxOf(f.root), a.folderId, { unless: changed, unlessFolder: moved, leave: ({ data }) => isOtherRoot(f.root, data) });
      this.wrote = this.p.worked = true;
      // A listing in it goes to the Trash with it, so the document it lists may sync through another now (ruling 4b-R57).
      const beneath = (dir: string) => dir === f.dir || dir.startsWith(`${f.dir}/`);
      if ([...this.docs.values()].some((d) => d.placed && beneath(this.folders.get(d.folderId)?.dir ?? ""))) this.homesMoved = true;
    } catch (error) {
      if (!(error instanceof ManagementError)) throw error;
      console.warn(`[github] ingest refused: ${this.p.connId} folder ${error.status}`);
      this.wait(`folder:${a.folderId}`);
    }
  }

  /**
   * Each decided record's `moved` as this loop leaves it: GitHub's place while
   * a rename waits or is under way, and none once nothing of it is there; and
   * its `followed`, the place a pass took it to following GitHub, only beside
   * a `moved` while it waits (ruling R93). GitHub's place at the record's own,
   * where a document GitHub moved back from a followed place was followed to,
   * is kept only beside such a place: without one, nothing moved. A record of
   * a document left for a later loop keeps what it has.
   */
  private async settleMoved(): Promise<void> {
    const changes: [string, string | undefined, string | undefined][] = [];
    for (const [docId, rec] of this.mine) {
      if (this.untouched.has(docId)) continue;
      const now = this.movedNow.has(docId) ? this.movedNow.get(docId) : rec.moved;
      // A record of a pull request's alone names no file: its shape is what its pull request carried, as the settle read it.
      const d = this.docs.get(docId);
      const shape = recordShape(rec) ?? (d && this.settling.has(docId) ? this.carriedShape(d, rec) : undefined) ?? shapeOfRecord(rec);
      const there = this.movedWant.get(docId) ?? (now !== undefined && !this.entries.holds(now, shape) ? undefined : now);
      const followed = there !== undefined && this.holds.has(docId) ? this.followedWant.get(docId) : undefined;
      const want = there === pathOf(rec) && followed === undefined ? undefined : there;
      if (want !== now || followed !== this.followedOf(docId)) changes.push([docId, want, followed]);
    }
    await this.writeMoved(changes);
  }

  /**
   * Records whose documents this loop moved into another mapping of the same
   * owner, following GitHub, its folder's included, or that a pass took there
   * and stopped before this write (the plan's `rehome`): each is that
   * mapping's from then on, written under the lease once the move is made, so
   * a move refused leaves it where it was (ruling R85). Its place there is the one
   * written ahead as `moved`, which the send agrees. It keeps the head it was
   * agreed at, and `over` becomes the head that mapping compares from, so
   * while that mapping still compares from there, it is compared from its own
   * head too, as a record agreed after its mapping's base is (ruling 5a-R10):
   * GitHub's next rename of it is followed even when that base is older than
   * the commit it was agreed at. A mapping with no base yet keeps none.
   */
  private async rehome(docIds: string[], root: string): Promise<void> {
    const over = this.baseOf(root);
    const items = connectionRef(this.db, this.p.connId).collection("items");
    for (let i = 0; i < docIds.length; i += CHUNK) {
      const chunk = docIds.slice(i, i + CHUNK);
      const kept = await this.db.runTransaction(async (tx) => {
        const c = await tx.get(connectionRef(this.db, this.p.connId));
        if (!c.exists || !ours(this.p, c.data()?.lease)) return false;
        const snaps: DocumentSnapshot[] = [];
        for (const docId of chunk) snaps.push(await tx.get(items.doc(docId)));
        for (const snap of snaps) if (snap.exists) tx.update(snap.ref, { root, over: over ?? DELETE });
        return true;
      });
      if (!kept) throw new LeaseLost();
      for (const docId of chunk) {
        for (const rec of new Set([this.mine.get(docId), this.listed.records.get(docId)])) {
          if (!rec) continue;
          rec.root = root;
          if (over !== null) rec.over = over;
          else delete rec.over;
        }
        const d = this.docs.get(docId);
        if (d) d.root = root;
      }
    }
  }

  /** A record's `followed` as it now stands, where this loop wrote it. */
  private followedOf(docId: string): string | undefined {
    return this.followedNow.has(docId) ? this.followedNow.get(docId) : this.mine.get(docId)?.followed;
  }

  /**
   * Write records' `moved` and `followed` under the lease, each only where its
   * record still is, and the listing the send may take says the same.
   */
  private async writeMoved(changes: [string, string | undefined, string | undefined][]): Promise<void> {
    const movedOf = (docId: string) => (this.movedNow.has(docId) ? this.movedNow.get(docId) : this.mine.get(docId)?.moved);
    const todo = changes.filter(([docId, moved, followed]) => movedOf(docId) !== moved || this.followedOf(docId) !== followed);
    const items = connectionRef(this.db, this.p.connId).collection("items");
    for (let i = 0; i < todo.length; i += CHUNK) {
      const chunk = todo.slice(i, i + CHUNK);
      const kept = await this.db.runTransaction(async (tx) => {
        const c = await tx.get(connectionRef(this.db, this.p.connId));
        if (!c.exists || !ours(this.p, c.data()?.lease)) return false;
        const snaps: DocumentSnapshot[] = [];
        for (const [docId] of chunk) snaps.push(await tx.get(items.doc(docId)));
        chunk.forEach(([docId, moved, followed], j) => {
          if (snaps[j].exists) tx.update(snaps[j].ref, { moved: moved ?? DELETE, ...(this.followedOf(docId) !== followed ? { followed: followed ?? DELETE } : {}) });
        });
        return true;
      });
      if (!kept) throw new LeaseLost();
      for (const [docId, moved, followed] of chunk) {
        this.movedNow.set(docId, moved);
        this.followedNow.set(docId, followed);
        const rec = this.listed.records.get(docId);
        if (!rec) continue;
        if (moved === undefined) delete rec.moved;
        else rec.moved = moved;
        if (followed === undefined) delete rec.followed;
        else rec.followed = followed;
      }
    }
  }

  /** Keep each imported file's git SHA where the send looks first, for a week, as the send keeps those it works out. */
  private async flushHashes(): Promise<void> {
    const all = [...this.hashes];
    this.hashes.clear();
    const expireAt = Timestamp.fromMillis(this.p.now() + HASH_MEMORY_MS);
    for (let i = 0; i < all.length; i += CHUNK) {
      const batch = this.db.batch();
      for (const [key, value] of all.slice(i, i + CHUNK)) batch.set(connectionRef(this.db, this.p.connId).collection("hashes").doc(key), { ...value, expireAt });
      await batch.commit();
    }
  }

  /** Ask for another loop, under the lease. */
  private async markDirty(): Promise<void> {
    const ref = connectionRef(this.db, this.p.connId);
    const kept = await this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists || !ours(this.p, snap.data()?.lease)) return false;
      if (snap.data()?.dirty !== true) tx.update(ref, { dirty: true });
      return true;
    });
    if (!kept) throw new LeaseLost();
  }
}
