// SPDX-License-Identifier: Apache-2.0
// Sending a pass's changes to GitHub: what each synced document holds, one commit the App makes, the write-ahead record, and how each item stands afterwards (SPEC §27).

/**
 * Once per cycle, over every connected mapping of the connection at once:
 *
 * 1. **Gather.** List each tree (lib/github/tree.ts), or take ingest's
 *    listing when it wrote nothing since (lib/github/ingest.ts), give a
 *    document going out for the first time its file name, and lay out each
 *    live document's current version (lib/github/layout.ts), one its record
 *    has as a directory staying one. A mapping whose root folder is
 *    not public now, under a repository recorded as public or internal,
 *    pauses `visibility` before anything beneath it is read. A file's git
 *    SHA comes from the item's `gitOf` cache, then from the SHAs kept for the
 *    connection, read only for the files the layout sends that the cache
 *    doesn't name, then from its bytes. A file Bikeshed would send that lands
 *    as an AGENTS.md, CLAUDE.md or GEMINI.md, judged by its path on the
 *    branch, is read for a credential unless GitHub agreed it at that path.
 *    Before anything is laid out, a file a loose page shows that no record
 *    writes any more is handed, under the lease, to the first page here by
 *    path that holds it as a copy, from that copy's agreed hash
 *    (lib/github/shown.ts `handOver`), so the plan's own comparison decides
 *    whether anything goes. A loose page's copies are never sent, but each is
 *    hashed, so the plan can weigh it.
 * 2. **Plan** against the branch's head and each mapping's own part of its
 *    tree, read once a loop (lib/github/branch.ts; lib/github/outbound.ts),
 *    by ingest when it read the same paths, each document ingest couldn't
 *    bring home held for its reason, and each one the root's .bikeshedignore
 *    leaves alone refused `ignored`, or let go of what it leaves alone
 *    (`leftAlone`), one whose record it leaves alone refused `ignored`
 *    rather than stand in a conflict no pull request could settle, or be
 *    held by its own copy (decision 8), a loose page held `changed-on-github`
 *    for a copy GitHub changed to something else, or sent in part,
 *    `shared-file`, for one changed only in Bikeshed (`withCopies`), and take
 *    whole groups into this loop's commit within its budgets (`pack`); the
 *    rest wait for the next loop, which `dirty` asks for.
 * 3. **Execute.** Blobs, then the tree on `base_tree` with text inline and
 *    its deletions first, the repository's visibility read live before the
 *    first blob, every ten seconds of blobs and the tree; then read again,
 *    then the commit, with no author and no committer, so GitHub signs it as the
 *    App; each of these POSTs a second after the last ended. Then the
 *    write-ahead record `pending`, the visibility read live again, the lease
 *    checked, and the branch fast-forwarded. Only then is each version the
 *    commit carried for the first time named by it, with the connection's
 *    id (`github`), and the item records written, the last write letting the
 *    write-ahead record go; then each conflict the plan found carried in a
 *    pull request of its own, one open carried further, and one whose
 *    document no longer needs it closed (lib/github/pulls.ts); then each
 *    document's status and each mapping's attention list, saying what came
 *    of it.
 *
 * The lease is checked before every write to GitHub, and a pass that lost it
 * stops. A branch update GitHub refuses is judged by the head, never by its
 * words: moved, the loop starts over, from ingest when it read the branch
 * this loop, so GitHub's change comes home before anything is planned
 * against it, and otherwise from the new head, three times a pass at most;
 * not moved, the connection pauses `protected`. A read that finds another
 * head than ingest read starts the loop over the same way. A blob, tree or
 * commit GitHub refuses for good pauses it `write-refused`, judged by the
 * status alone. A mapping's part of the branch too large to read whole
 * pauses it `tree-too-large`, a branch GitHub doesn't have `branch-gone`, a
 * read of the branch or of a tree GitHub refuses for good `read-refused`, and
 * a .bikeshedignore over 1 MiB, or too costly to match, `ignore-too-large`.
 * Each is tried again by a later kick, or at once on Sync now
 * (`SEND_PAUSES`), and clears when that works: no request of ours GitHub
 * refuses for good is retried by the trigger; a retry that finds nothing
 * waiting to be sent clears the pause too. None of them removes anything.
 *
 * Every pass moves a commit forward, and the next keeps what it did: each git
 * SHA worked out, and whether the file is text, is kept by the file's own key
 * for a week (`hashes`) and in its item's record once it goes (`gitOf`), and
 * each blob uploaded is remembered (`blobs`) and named in the tree rather
 * than sent: it isn't sent again within 24 h, unless GitHub refuses the tree
 * once with no recent reset. A tree GitHub refuses with 422 while it names
 * remembered blobs may be GitHub no longer holding one, or anything else, and
 * its answer doesn't say which. So it forgets every remembered blob, notes
 * when (`blobsForgottenAt`) and sends them again, with no pause, unless the
 * last forgetting was under a day ago or every blob the tree named was
 * remembered since: then the connection pauses `write-refused`. Any push that
 * lands clears the note, and so does a loop that finds nothing to write.
 * Reading what Bikeshed holds stops 300 s after the invocation's start,
 * keeping what it worked out; no blob starts after the pass's deadline; and
 * no write starts that could run past 520 s: the pass hands over each time,
 * and a continuation carries on. A write has 10 s and a second more per
 * megabyte it sends, at most 240 s. A commit carries at most 300 paths,
 * 20 MiB of inline text and 200 MiB of blobs, every binary file and every
 * text file over 512 KiB counted, and documents whose records hold 4,000
 * entries between them, though a group larger than that goes alone;
 * a file over 100 MB stays home, `too-large`. Anything else no retry would
 * change skips sending this cycle with a log line. Nothing is read or
 * written outside a connected tree (O3), and no token, file, address or
 * commit body is ever logged.
 */

import type { DocumentData, DocumentReference, DocumentSnapshot, Firestore, QueryDocumentSnapshot } from "firebase-admin/firestore";
import { FieldPath, FieldValue, Timestamp } from "firebase-admin/firestore";
import { createHash } from "node:crypto";
import { isPurged, isTrashed, isUnpublished } from "../acl";
import { storedPlacements } from "../audience";
import { asDocId, docRef } from "../address";
import { credentialIn, isAgentInstructions } from "../credentials";
import { kindOf, type Kind } from "../folders";
import { safeSegment } from "../http";
import { versionFiles, type ListingBucket, type VersionFile } from "../storage";
import { versionCommit } from "../versions";
import { forgetInstallationToken, GithubError, installationApi, type GithubApi } from "./client";
import { descendsFrom, entryIn, Paused, READ_PAUSES, readHead, readMappingTrees, treeLister, type PauseReason, type TreeEntry } from "./branch";
import { closedPull, openPull as pullIsOpen, pullRecordOf, pullRefusedLately, type PullRecord } from "./conflicts";
import { publicByHome, publicNow, repoMayHold, visibilityOf } from "./connect";
import { perDirectory } from "./directories";
import { formatOf as gitFormatOf, gitBlobSha, isGitSha, isUtf8Text, type GitFormat } from "./gitsha";
import { IGNORE_FILE, IGNORE_MAX_BYTES, ignoring, parseIgnore, type IgnoreRules } from "./ignore";
import { directoryReading, isReadme } from "./classify";
import { IMPORTED_MODES, pageOfRecord, recordLeftAlone, shapeOf, type InboundHold } from "./inbound";
import { directoryOf, type LayoutOutput } from "./layout";
import { asUnit, chunkNames, fileNameIn, formatOf, layoutOfVersion, MAX_FILE_BYTES, pageOfVersion, SEED_CHUNK } from "./laidout";
import { buildTree, checkedCommit, checkedMove, forgetBlobs, HandOver, INLINE_FILE_BYTES, LeaseLost, MAX_INLINE_BYTES, TreeFault, type TreeWrite } from "./commit";
// What a pass writes to GitHub with, and the limits it keeps, as every reader of the send has always found them here.
export { BLOB_MEMORY_MS, FORGET_AGAIN_MS, forgetBlobs, forgetsRemembered, INLINE_FILE_BYTES, LeaseLost, MAX_INLINE_BYTES, POST_SPACING_MS, writeTimeoutMs } from "./commit";
import { connectionRef, leaseOf, ours, type LeaseRun } from "./lease";
import { markerOf } from "./marker";
import { changesOf, commitMessage, displayName, SOMEONE, usesConventional, type DocLine } from "./message";
import type { SeedFormat } from "./names";
import { attentionOf, commitGroups, keepsRecord, planOutbound, rollupOf, ROLLUP_FOLDERS_CAP, type Attention, type PageEntry, type Rollup, type Plan, type PlanFile, type PlanItem, type PlanRecord, type PlanWrite, type PlannedItem } from "./outbound";
import { copyStates, handOver, placedAt, rootOf, writesOf } from "./shown";
import { folderNameRefusals, listTree, type ListedDoc, type TreeListing } from "./tree";

/** The most paths one commit changes. */
export const MAX_PATHS = 300;
// What the send and connecting share of a document before it goes (lib/github/laidout.ts), as the send's readers have found it here.
export { MAX_FILE_BYTES, pageOfVersion };
/** How long a `protected` pause waits before any kick tries again; Sync now tries at once. */
export const PROTECTED_RETRY_MS = 10 * 60 * 1000;
/** How often a pass may start again from a head that moved, in one pass. */
export const MAX_RESTARTS = 3;
/** How long a branch too large to read waits before any kick tries again; Sync now tries at once. */
export const TREE_RETRY_MS = 60 * 60 * 1000;
/**
 * The connection's pauses sending makes, each with how long it waits before
 * any kick tries again; Sync now tries at once. A reach of the repository
 * never clears one: only sending again, or reading the branch whole, does. A
 * branch gone, and a .bikeshedignore too large, are read again on every kick:
 * either put right announces itself with a push, and their words don't ask
 * for Sync now.
 */
export const SEND_PAUSES: Readonly<Record<string, number>> = {
  protected: PROTECTED_RETRY_MS,
  "write-refused": PROTECTED_RETRY_MS,
  "tree-too-large": TREE_RETRY_MS,
  "branch-gone": 0,
  "read-refused": PROTECTED_RETRY_MS,
  "ignore-too-large": 0,
};
/** The most a commit sends as blobs, every binary file and every text file over 512 KiB counted; a group larger than this goes alone. */
export const MAX_COMMIT_BLOB_BYTES = 200 * 1024 * 1024;
/** No write starts that could run past this, from the invocation's start: the trigger stops the pass at 540 s. */
export const HARD_STOP_MS = 520 * 1000;
/** Reading what Bikeshed holds stops this long after the invocation's start, keeping what it worked out, and a continuation carries on. */
export const GATHER_STOP_MS = 300 * 1000;
/** Computed git SHAs are written this many at a time, and whatever is left when reading stops. */
const HASH_BATCH = 50;
/** How long a git SHA worked out from a file's bytes is kept for a file no item's record names yet (a TTL policy on `expireAt`). */
export const HASH_MEMORY_MS = 7 * 24 * 60 * 60 * 1000;
/** How long a reading of whether the branch writes conventional subjects is kept. */
const CONVENTIONAL_MS = 24 * 60 * 60 * 1000;
/**
 * The most record entries, a path and its git SHA each, the documents a commit
 * carries may hold between them: the write-ahead record names each one's whole
 * file list, and Firestore keeps a record to 1 MiB, which this holds it well
 * inside. A group larger than this goes alone; one document holds at most
 * 2,000 files (§24).
 */
export const MAX_COMMIT_RECORD_ENTRIES = 4000;
/**
 * What the documents a commit carries may weigh between them in the write-ahead
 * record, by `recordBytes` over their paths and each one's main path, which it
 * names beside them, and by `storedBytes` over a loose page's `shown`, which
 * names each copy it holds: a path's entry holds the path itself, so long
 * folder names weigh as much as many files. What the connection keeps of the
 * units it refused counts against it too, since the record is written on the
 * connection beside them. A group larger than what is left goes alone.
 */
export const MAX_COMMIT_RECORD_BYTES = 512 * 1024;
/**
 * A document whose own record would weigh more than this, by
 * `itemRecordBytes`, is refused `paths-too-long`: its old record stays. The
 * rest of a record, its root, main path, version, commit and time, and its
 * name in Firestore, comes to a few kilobytes at most, so this keeps every
 * record well inside Firestore's 1 MiB.
 */
export const MAX_ITEM_RECORD_BYTES = 768 * 1024;
/**
 * The same budget in a repository's format. A SHA-256 one names each file by
 * 24 more characters, in `paths` and in `gitOf` alike, so its budget is more
 * by that for the 2,000 files a version holds at most (§24), 96,000 bytes:
 * the same document fits in either format, and the record stays well inside
 * Firestore's 1 MiB.
 */
export const maxItemRecordBytes = (format: GitFormat): number => MAX_ITEM_RECORD_BYTES + (format === "sha256" ? 2000 * 2 * 24 : 0);
/** A git SHA's length in hex: 40 for SHA-1, 64 for SHA-256. */
const shaLength = (format: GitFormat) => (format === "sha256" ? 64 : 40);
/**
 * What an entry of `paths` weighs besides its path, in an item's record and in
 * the write-ahead record alike, as `storedBytes` counts it: the path is a key,
 * its bytes and 1, and its value a git SHA, its hex characters and 1: 42 for
 * SHA-1, 66 for SHA-256.
 */
const recordEntryOverhead = (format: GitFormat) => shaLength(format) + 2;
/** What an entry of `gitOf` weighs besides its key's bytes: the key's 1, and `{ gitSha, text }`, 7 + the SHA and 1 + 5 + 1, so 55 for SHA-1 and 79 for SHA-256. */
const gitOfEntryOverhead = (format: GitFormat) => shaLength(format) + 15;
/** The weight of the `paths` entries naming these repository paths: each path's UTF-8 bytes and its entry's overhead in `format`. */
export const recordBytes = (paths: Iterable<string>, format: GitFormat): number => {
  let n = 0;
  for (const p of paths) n += Buffer.byteLength(p) + recordEntryOverhead(format);
  return n;
};
/**
 * What an item's record weighs by `storedBytes` but for its few other fields
 * and its name: its `paths`, and its `gitOf`, one entry for each key, each
 * key's own bytes counted. A key is a file's SHA-256, 64 bytes, or, for a
 * version stored under its own prefix, its Storage key, which holds up to
 * 111 bytes of prefix (`docs/<60-character id>/bundles/<uuid>/`) and the 256
 * of its path in the version (§24): too long and too varied to estimate.
 */
export function itemRecordBytes(paths: Iterable<string>, gitOfKeys: Iterable<string>, format: GitFormat): number {
  let n = recordBytes(paths, format);
  for (const k of gitOfKeys) n += Buffer.byteLength(k) + gitOfEntryOverhead(format);
  return n;
}
/** Writes per transaction: well inside what Firestore takes in one. */
const RECORD_CHUNK = 200;
/** What one transaction of records may weigh, by `storedBytes`: well inside Firestore's 10 MiB request. */
export const RECORD_CHUNK_BYTES = 4 * 1024 * 1024;
const STATUS_CHUNK = 100;
/** Small files read while hashing are kept for the commit, up to this much in a pass. */
const KEPT_BYTES = 64 * 1024 * 1024;

const DELETE = FieldValue.delete();
const byString = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
/** Repository path parts joined with single slashes, as the layout joins them. */
const joinRepo = (...parts: string[]) => parts.flatMap((p) => p.split("/")).filter((p) => p !== "").join("/");
const dirOf = (p: string) => p.slice(0, Math.max(p.lastIndexOf("/"), 0));
/** A folder's name by its directory on the branch: as this pass knows it, else the directory's own last name, which a folder's name is. */
const folderNameAt = (g: Pick<Gathered, "dirNames">, dir: string): string | undefined => g.dirNames.get(dir) ?? (dir === "" ? undefined : dir.slice(dir.lastIndexOf("/") + 1));
const millisOf = (v: unknown): number | null => {
  const ms = (v as { toMillis?: () => number } | null | undefined)?.toMillis?.();
  return typeof ms === "number" && Number.isFinite(ms) ? ms : null;
};

/** What a pass needs of Storage: a version's listing, and a file's bytes. */
export interface SendBucket extends ListingBucket {
  file(name: string): { download(): Promise<[Buffer, ...unknown[]]> };
}

/** The attempt sending: its lease, its clock, and what it has done so far. */
export interface SendPass extends LeaseRun {
  db: Firestore;
  connId: string;
  /** How the repository names its objects, which every git SHA worked out from bytes is in (lib/github/gitsha.ts). */
  format: GitFormat;
  /** Whether the pass has done a chunk of work, so its deadline counts. */
  worked: boolean;
  /** How often this pass has started again from a head that moved. */
  restarts: number;
  /** When the pass stops starting work (ms): no blob starts after it. */
  deadline: number;
  /** When the invocation must be done with GitHub (ms): no write starts that could run past it. */
  hardStop: number;
  /** When reading what Bikeshed holds stops (ms), once it has worked out something to keep. */
  gatherStop: number;
  /** Waits `ms`: the timer in a deployment, a stand-in in tests. */
  sleep: (ms: number) => Promise<void>;
  /** When this pass's last content write to GitHub ended (ms), a blob, tree, commit or status POST or the branch's move, so the next waits its second. */
  lastPostAt?: number;
  /** Each .bikeshedignore this pass read, parsed, by its blob's git SHA: read once a pass, however many loops ask. */
  ignores?: Map<string, IgnoreRules>;
  /** The branch's tree at which matching its .bikeshedignore spent its budget: every other read of it this pass pauses for it too, whatever paths it is of. */
  unmatchable?: string;
  /** What the last loop that settled came to, for its commit status (lib/github/status.ts). */
  settled?: Settled;
}

/**
 * What a loop that settled came to: the head it read, the commit it made on it, if it made one, how each item it planned stands,
 * and the pages that don't come in, as its attention lists say.
 */
export interface Settled {
  head: string;
  commit?: string;
  items: Readonly<Record<string, PlannedItem>>;
  pages: PageEntry[];
}

/** What sending asks of the reconciler, which owns mappings and roots. */
export interface SendHooks {
  settleMapping(folderId: string, decide: (mapping: DocumentData, conn: DocumentData) => Record<string, unknown> | null): Promise<unknown>;
  refreshRoots(): Promise<void>;
  /** Past the pass's deadline, once it has done some work. */
  past(): boolean;
}

export interface Send {
  p: SendPass;
  conn: DocumentData;
  /** Every connected mapping, by its root folder's id, in a stable order. */
  mappings: [string, DocumentData][];
  bucket: () => SendBucket;
  hooks: SendHooks;
  /**
   * What ingest couldn't bring home, by document: each is held for it, or, `pullable`, may go in a pull request, `there` naming
   * GitHub's place for it (lib/github/ingest.ts).
   */
  holds?: Readonly<Record<string, { reason: InboundHold; detail?: string[]; pullable?: true; there?: string[] }>>;
  /** The trees and records ingest listed this loop, when it wrote nothing since: they are this loop's too. */
  listed?: Listed;
  /** The branch as ingest read it this loop, for the first plan when it read the same paths: ingest writes nothing to GitHub. */
  read?: BranchRead;
  /**
   * Per mapping, the pages GitHub has there that don't come in, for each mapping whose new files ingest planned this loop
   * (lib/github/arrive.ts). A mapping that planned none keeps the ones last written, so none flickers out for a loop.
   */
  notSynced?: Readonly<Record<string, PageEntry[]>>;
  /**
   * The connection's other mappings, which this pass sends nothing for: paused, not connected yet, or left out by ingest this loop.
   * Nothing beneath one is written or deleted (rulings 5a-R12, 5a-R13).
   */
  resting?: [string, DocumentData][];
  /**
   * What the loop that settles gathered and planned, at the head it read, its tree, and its own commit, if it made one, with the
   * branch's entries at that head: what the pulls step carries each conflict from (lib/github/pulls.ts).
   */
  planned?: { g: Gathered; plan: Plan; head: string; tree: string; commit?: string; github: ReadonlyMap<string, TreeEntry> };
  /**
   * The pulls step (lib/github/pulls.ts), run once a loop's records are written and before its statuses are, so each document's
   * status and each mapping's attention list say what came of its conflict, written once a loop: each pull request opened, carried
   * further or closed. The reconciler gives it. A wait GitHub asked for meanwhile comes back (`wait`): the statuses are written, and
   * then it is thrown, for the pass to keep, so nothing more is asked of GitHub until it is over.
   */
  pulls?: (s: Send, g: Gathered, plan: Plan) => Promise<{ wait?: unknown }>;
  /**
   * Each place ingest found a record at this loop beside what the record keeps, by document: GitHub's rename or move of it, and where
   * a mapping remembers a resting mapping's record went (ruling 5a-R15). A never-sent document's directory is read beside them as
   * ingest read it (`ownedByRecords`).
   */
  claimed?: readonly (readonly [string, string])[];
  /**
   * Each document whose pull request ingest saw closed but couldn't yet say how, its close in its grace say (lib/github/ingest.ts): read
   * as open, so it holds the send as an open one does, never sent beside the copy its close may keep (call 6).
   */
  unsure?: readonly string[];
}

/**
 * The connection's mappings a pass doesn't serve, by `served`: its other mappings and those it was given but left out, each once,
 * with its path and owner. Shared by ingest and the send, so the two never disagree about what rests (rulings 5a-R12, 5a-R13).
 */
export function restingOf(s: Pick<Send, "mappings" | "resting">, served: (id: string) => boolean): { folderId: string; path: string; ownerUid: string }[] {
  const out = new Map<string, { folderId: string; path: string; ownerUid: string }>();
  for (const [folderId, m] of [...(s.resting ?? []), ...s.mappings]) {
    if (served(folderId) || out.has(folderId)) continue;
    out.set(folderId, { folderId, path: typeof m.path === "string" ? m.path : "", ownerUid: String(m.ownerUid ?? "") });
  }
  return [...out.values()];
}

/** Strictly beneath a directory, the repository root `""` included, as the inbound plan reads a place. */
const beneathDir = (dir: string, p: string) => (dir === "" ? p !== "" : p.startsWith(`${dir}/`));

/** What a loop lists of Bikeshed: each connected tree, and every record of the connection. */
export interface Listed {
  /** Each connected mapping's path, by its root, but for any paused while it was listed. */
  roots: Map<string, string>;
  listings: { root: string; listing: TreeListing }[];
  /** Every record that names files, or a rename: a reservation is none, and is in `reservations`. */
  records: Map<string, ItemRecord>;
  /** Each id reserved for a document GitHub brings, with its mapping and its page's path (lib/github/arrive.ts). No plan counts one. */
  reservations: Map<string, { root: string; path: string }>;
}

/**
 * The branch as one read of it found it: its head, every entry beneath
 * `paths`, which of `paths` are folders there as spelled, with each one's
 * tree SHA, and what its .bikeshedignore leaves alone: a repository path,
 * a directory when `dir` says so, that it or any directory above it matches
 * (lib/github/ignore.ts). Nothing is left alone when there is no such file.
 */
export interface BranchRead {
  paths: string[];
  head: { sha: string; tree: string };
  github: Map<string, TreeEntry>;
  folders: ReadonlyMap<string, string>;
  ignored: (path: string, dir: boolean) => boolean;
}

export type SendOutcome = "done" | "deadline" | "lost";

/** What a file's bytes are, kept for good: they never change under the key they are kept by. */
interface Hashed {
  gitSha: string;
  text: boolean;
}

/**
 * What was last agreed for an item: `githubConnections/{conn}/items/{docId}`.
 * `gitOf` holds what its current version's files are, by SHA-256 or, for a
 * version stored under its own prefix, by Storage key, so a pass reads
 * nothing else for them. `moved` is ingest's: GitHub's place for a document
 * whose rename waits, or is under way; a record written with new paths has
 * none, and one held keeps it. `followed` is ingest's too, only beside
 * `moved`: where a pass took the document following GitHub before its record
 * caught up, kept once GitHub has it somewhere else again, so that place
 * still reads as GitHub's (ruling R93).
 *
 * `reserved` is a new document's id, reserved before any of its bytes are
 * stored, with the page it is for in `path` and no files and no version: no
 * record to any plan. Its document's own batch replaces it with the record
 * of what it agrees (lib/github/arrive.ts). `shown` is on every page that
 * came from GitHub loose: `base` is the repository directory its version's
 * root sits at, and `copies` the files it shows but doesn't write, each with
 * its agreed git SHA. It lays the page out as one file at its path, whatever
 * its version holds (ruling 4b-R19), and every record written for it after
 * keeps it.
 */
export interface ItemRecord {
  root: string;
  path?: string;
  paths: Record<string, string>;
  version: string | null;
  commit?: string;
  at?: unknown;
  gitOf?: Record<string, Hashed>;
  moved?: string;
  followed?: string;
  /**
   * A record agreed at a commit after the head its mapping compares from,
   * an import's or one Bikeshed's own commit agreed, sent or settled from a
   * write-ahead: that head. While the mapping still compares from there, it
   * hasn't finished the head this record agrees, so its compare starts from
   * the record's commit too (rulings R73, 5a-R10).
   */
  over?: string;
  /**
   * For a document somebody else listed here, who added the listing it was
   * sent through: its removal's line names them (ruling R77), and a folder's
   * pause finds by it what may no longer be in a public repository (ruling R76).
   */
  by?: string;
  reserved?: { at: unknown };
  shown?: { base: string; copies: Record<string, string> };
  /**
   * The pull request a conflict is carried in (lib/github/conflicts.ts), written ahead of each request that makes it, and kept by
   * every writer of the record, so a pass that dies part way finds its own branch and pull request again. A document never sent has
   * a record for it alone, naming no file.
   */
  pr?: PullRecord;
}

/** Where one file Bikeshed would send comes from, and whether it is text that may go inline. */
interface Source {
  key: string;
  gitSha: string;
  size?: number;
  text?: boolean;
}

/** A live document as gathered. */
interface Live {
  docId: string;
  root: string;
  /** Document, template or design, which decides what a design's build writes and is never its (lib/github/inbound.ts `leftOut`). */
  kind: Kind;
  version: DocumentData;
  sources: Map<string, Source>;
  /** The cache its record gets: its current version's files only, so it never grows past them. */
  gitOf: Record<string, Hashed>;
  /** Its page's repository path, the file a person reads and edits, as the layout names it, sent or not. */
  page: string;
  /** Every file it would send that holds what looks like a credential, by repository path: each refuses it while it would go. */
  credentials: string[];
  /** A loose page's copies its version holds, by repository path, with the git SHA of its bytes there, null for one too large to read (lib/github/shown.ts). */
  copies: Map<string, string | null>;
  /** A loose page's `shown` as its record keeps it once this pass agrees it: its copies as `copyStates` weighs them, or, moved into another synced folder, a root beside its page there and no copy. */
  shown?: { base: string; copies: Record<string, string> };
}

export interface Gathered {
  items: PlanItem[];
  records: Map<string, ItemRecord>;
  live: Map<string, Live>;
  /** Every document found in a connected tree, in the Trash or not: only these ever get a status. */
  listed: Map<string, DocumentData>;
  gone: Set<string>;
  /** Each connected mapping's path, by its root. */
  roots: Map<string, string>;
  /** The mapping paths the branch is read beneath: each mapping's this pass sends. */
  read: string[];
  /** Each folder beneath a connected root, by its parent, for the rollup. */
  parents: Map<string, string>;
  /** Each document listed in a folder here by somebody other than its owner: that folder's name, and who listed it there (ruling R48). */
  placed: Map<string, { folder: string; by: string | null }>;
  /** Each folder's name by its directory on the branch, as far as this pass's listings know them, for a commit line naming where a file went from. */
  dirNames: Map<string, string>;
  /** Each listed folder's README pointer, as its record holds it and as its listing says it should be (`readmesOf`). */
  readmes: ReadmePointer[];
}

/** Something no retry changes stops this cycle's sending, and only that: the reason is a word for the log. */
class Skip extends Error {
  readonly reason: string;
  constructor(reason: string) {
    super(`outbound skipped: ${reason}`);
    this.name = "Skip";
    this.reason = reason;
  }
}

const refused = (error: unknown): error is GithubError => error instanceof GithubError && error.permanent;

export function recordOf(data: DocumentData | undefined): ItemRecord | null {
  if (!data || typeof data.root !== "string") return null;
  // A reservation names its page, and no file yet.
  const reserved = data.reserved !== null && typeof data.reserved === "object" && !Array.isArray(data.reserved) && data.paths === undefined;
  if (reserved) return typeof data.path === "string" && data.path !== "" ? { root: data.root, path: data.path, paths: {}, version: null, gitOf: {}, reserved: { at: (data.reserved as { at?: unknown }).at ?? null } } : null;
  if (!data.paths || typeof data.paths !== "object" || Array.isArray(data.paths)) return null;
  const paths: Record<string, string> = {};
  for (const [k, v] of Object.entries(data.paths as Record<string, unknown>)) if (typeof v === "string") paths[k] = v;
  const gitOf: Record<string, Hashed> = {};
  if (data.gitOf && typeof data.gitOf === "object") {
    for (const [k, v] of Object.entries(data.gitOf as Record<string, unknown>)) {
      const h = v as { gitSha?: unknown; text?: unknown } | null;
      // Anything else, a bare SHA an earlier build wrote among them, is a miss: worked out again, and written in this shape.
      if (h && typeof h.gitSha === "string" && isGitSha(h.gitSha) && typeof h.text === "boolean") gitOf[k] = { gitSha: h.gitSha, text: h.text };
    }
  }
  return {
    root: data.root,
    ...(typeof data.path === "string" ? { path: data.path } : {}),
    paths,
    version: typeof data.version === "string" ? data.version : null,
    ...(typeof data.commit === "string" ? { commit: data.commit } : {}),
    ...(data.at !== undefined ? { at: data.at } : {}),
    gitOf,
    ...(typeof data.moved === "string" && data.moved !== "" ? { moved: data.moved } : {}),
    ...(typeof data.followed === "string" && data.followed !== "" ? { followed: data.followed } : {}),
    ...(typeof data.over === "string" && data.over !== "" ? { over: data.over } : {}),
    ...(typeof data.by === "string" && data.by !== "" ? { by: data.by } : {}),
    ...shownOf(data.shown),
    ...prOf(data.pr),
  };
}

/** A record's `pr`, as written, or nothing when it isn't one. */
function prOf(v: unknown): { pr?: PullRecord } {
  const pr = pullRecordOf(v);
  return pr ? { pr } : {};
}

/** A record's `shown`, as written, or nothing when it isn't one. */
function shownOf(v: unknown): { shown?: ItemRecord["shown"] } {
  const x = v as { base?: unknown; copies?: unknown } | null | undefined;
  if (!x || typeof x !== "object" || typeof x.base !== "string") return {};
  const copies: Record<string, string> = {};
  if (x.copies && typeof x.copies === "object") for (const [k, sha] of Object.entries(x.copies as Record<string, unknown>)) if (typeof sha === "string" && isGitSha(sha)) copies[k] = sha;
  return { shown: { base: x.base, copies } };
}

const sameMap = (a: Record<string, string>, b: Record<string, string>) => {
  const x = Object.keys(a);
  return x.length === Object.keys(b).length && x.every((k) => Object.hasOwn(b, k) && b[k] === a[k]);
};
const sameGitOf = (a: Record<string, Hashed>, b: Record<string, Hashed>) => {
  const x = Object.keys(a);
  return x.length === Object.keys(b).length && x.every((k) => Object.hasOwn(b, k) && b[k].gitSha === a[k].gitSha && b[k].text === a[k].text);
};
/** What an item's record says a file is, by the key its cache keeps it under. */
/** A git SHA kept for `key` in the record's `gitOf`, when it is in the repository's format: one worked out before the format was known is worked out again. */
const cachedIn = (record: ItemRecord | undefined, key: string, format: GitFormat): Hashed | undefined =>
  record?.gitOf && Object.hasOwn(record.gitOf, key) && gitFormatOf(record.gitOf[key].gitSha) === format ? record.gitOf[key] : undefined;

/**
 * How an item's record has it on GitHub (inbound.ts's `shapeOf`): what the
 * send's layout and ingest's plan both take as its `shape`, from here alone,
 * so the two never lay it out apart. Undefined with no record, or one that
 * names no file yet, which says nothing of one.
 */
export function recordShape(record: Pick<ItemRecord, "path" | "paths"> | undefined): "file" | "directory" | undefined {
  if (!record || Object.keys(record.paths).length === 0) return undefined;
  return shapeOf({ path: record.path ?? mainPath(Object.keys(record.paths)), paths: record.paths });
}

/** A path's directory when several files, the file when one: where an item without a recorded path is. */
export function mainPath(paths: string[]): string {
  if (paths.length === 0) return "";
  if (paths.length === 1) return paths[0];
  const split = paths.map((p) => p.split("/"));
  const common: string[] = [];
  for (let i = 0; split.every((s) => i < s.length - 1 && s[i] === split[0][i]); i++) common.push(split[0][i]);
  return common.join("/");
}

/** Bytes from Storage, the small ones kept for the commit that may follow. */
export class Reader {
  private kept = new Map<string, Buffer>();
  private size = 0;
  private opened: SendBucket | null = null;
  constructor(private readonly open: () => SendBucket) {}
  bucket(): SendBucket {
    return (this.opened ??= this.open());
  }
  async bytes(key: string): Promise<Buffer> {
    const hit = this.kept.get(key);
    if (hit) return hit;
    const [data] = await this.bucket().file(key).download();
    const bytes = Buffer.from(data);
    if (bytes.length <= INLINE_FILE_BYTES && this.size + bytes.length <= KEPT_BYTES) {
      this.kept.set(key, bytes);
      this.size += bytes.length;
    }
    return bytes;
  }
}

const missing = (error: unknown) => (error as { code?: unknown } | null)?.code === 404;

/** A file's key among the hashes kept: its SHA-256, or for a file of an older version, a hash of its Storage key, which never changes either. */
const hashKey = (f: VersionFile) => f.sha256 ?? `k-${createHash("sha256").update(f.key).digest("hex")}`;
/** A file's key in its item's `gitOf`: its SHA-256, or for a file of an older version, its Storage key. */
const cacheKeyOf = (f: VersionFile) => f.sha256 ?? f.key;

/**
 * The git SHAs worked out from a file's bytes, kept at
 * `githubConnections/{conn}/hashes/{key}` as each is computed, a few at a
 * time, so a pass that stops reading part way leaves them for the next, and
 * no file is read twice for its SHA. Each expires a week after it was worked
 * out (`expireAt`): by then its item's record holds it, or it is worked out
 * again.
 */
class Hashes {
  private known = new Map<string, Hashed>();
  private unsaved = new Map<string, Hashed & { expireAt: Timestamp }>();
  /** How many this pass has worked out from bytes. */
  computed = 0;
  constructor(
    private readonly db: Firestore,
    private readonly connId: string,
    private readonly now: () => number,
  ) {}
  private ref(key: string) {
    return connectionRef(this.db, this.connId).collection("hashes").doc(key);
  }
  /** Read those kept for `keys`, a hundred at a time. */
  async load(keys: string[]): Promise<void> {
    const wanted = [...new Set(keys)].filter((k) => !this.known.has(k));
    for (let i = 0; i < wanted.length; i += 100) {
      const chunk = wanted.slice(i, i + 100);
      const snaps = await this.db.getAll(...chunk.map((k) => this.ref(k)));
      snaps.forEach((snap, j) => {
        const v = snap.data();
        if (snap.exists && typeof v?.gitSha === "string" && isGitSha(v.gitSha) && typeof v.text === "boolean") this.known.set(chunk[j], { gitSha: v.gitSha, text: v.text });
      });
    }
  }
  /** The one kept for `key`, when it is in the repository's format. */
  get(key: string, format: GitFormat): Hashed | undefined {
    const h = this.known.get(key);
    return h && gitFormatOf(h.gitSha) === format ? h : undefined;
  }
  async put(key: string, value: Hashed): Promise<void> {
    this.known.set(key, value);
    this.unsaved.set(key, { ...value, expireAt: Timestamp.fromMillis(this.now() + HASH_MEMORY_MS) });
    this.computed += 1;
    if (this.unsaved.size >= HASH_BATCH) await this.flush();
  }
  async flush(): Promise<void> {
    while (this.unsaved.size > 0) {
      const batch = this.db.batch();
      const chunk = [...this.unsaved].slice(0, RECORD_CHUNK);
      for (const [key, value] of chunk) batch.set(this.ref(key), value);
      await batch.commit();
      for (const [key] of chunk) this.unsaved.delete(key);
    }
  }
}

// --- Gathering ------------------------------------------------------------------------

/**
 * Give each document here that has no file name its name, once, in its
 * folder's transaction (`chunkNames`): what its folder's other documents and
 * subfolders are called is read with it, so two seeded at once never
 * collide. A document listed here by somebody else, whose sync home this
 * folder is, is named and counted here as one at home is (ruling R46). A
 * name already there is kept. Never moves `updatedAt`: a name is not an
 * edit.
 */
async function seedFolder(db: Firestore, folderId: string, wanted: { id: string; format: SeedFormat }[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (let i = 0; i < wanted.length; i += SEED_CHUNK) {
    const chunk = wanted.slice(i, i + SEED_CHUNK);
    const named = await db.runTransaction(async (tx) => {
      const folders = await tx.get(db.collection("folders").where("parentId", "==", folderId));
      const home = await tx.get(db.collection("docs").where("folderId", "==", folderId));
      const listed = await tx.get(db.collection("docs").where("sync.via", "==", folderId));
      const docs = [...home.docs, ...listed.docs.filter((d) => d.data().folderId !== folderId)];
      const made = chunkNames({ folders: folders.docs.map((f) => f.data()), docs: docs.map((d) => ({ id: d.id, data: d.data() })) }, chunk);
      const byId = new Map(docs.map((d) => [d.id, d]));
      for (const [id, name] of made) {
        const snap = byId.get(id)!;
        if (fileNameIn(snap.data()) === null) tx.update(snap.ref, { fileName: name });
      }
      return made;
    });
    for (const [k, v] of named) out.set(k, v);
  }
  return out;
}

/**
 * Give each of `docs` that has no file name its name, folder by folder (`seedFolder`), the name landing on the listed document too,
 * so whatever reads the listing after sees it. A document's format, which its name's extension follows, is its current version's:
 * the one given, or one read here, a hundred a read; one with no version to read is not named.
 */
export async function seedNames(db: Firestore, docs: { doc: Pick<ListedDoc, "id" | "folderId" | "data">; version?: DocumentData }[]): Promise<void> {
  const unnamed = docs.filter(({ doc }) => !(typeof doc.data.fileName === "string" && doc.data.fileName !== ""));
  if (unnamed.length === 0) return;
  const formats = new Map<string, SeedFormat>();
  const unread: Pick<ListedDoc, "id" | "data">[] = [];
  for (const { doc, version } of unnamed) {
    if (version) formats.set(doc.id, formatOf(version));
    else if (typeof doc.data.currentVersion === "string" && safeSegment(doc.data.currentVersion)) unread.push(doc);
  }
  for (let i = 0; i < unread.length; i += 100) {
    const chunk = unread.slice(i, i + 100);
    const snaps = await db.getAll(...chunk.map((d) => docRef(db, asDocId(d.id)).collection("versions").doc(String(d.data.currentVersion))));
    snaps.forEach((snap, j) => {
      const v = snap.data();
      if (snap.exists && v && typeof v.entry === "string") formats.set(chunk[j].id, formatOf(v));
    });
  }
  const byFolder = new Map<string, Pick<ListedDoc, "id" | "folderId" | "data">[]>();
  for (const { doc } of unnamed) if (formats.has(doc.id)) byFolder.set(doc.folderId, [...(byFolder.get(doc.folderId) ?? []), doc]);
  for (const [folderId, list] of [...byFolder].sort(([a], [b]) => byString(a, b))) {
    const named = await seedFolder(db, folderId, list.map((d) => ({ id: d.id, format: formats.get(d.id)! })));
    for (const d of list) if (named.has(d.id)) d.data.fileName = named.get(d.id);
  }
}

/**
 * Name every document a loop's listing holds that the send would lay out and has no file name yet, before ingest plans what comes in
 * (call 11): live, in a tree served, listed once, as the send gathers them, and not waiting for a folder this pass leaves alone. So a
 * page GitHub has at exactly a document's path meets that document's name, never a twin of it.
 */
export async function seedListed(db: Firestore, mapped: Pick<Listed, "roots" | "listings" | "records">): Promise<void> {
  const atHome = new Set(mapped.listings.flatMap(({ listing }) => listing.docs.filter((d) => !d.placed).map((d) => d.id)));
  const seen = new Set<string>();
  const docs: { doc: ListedDoc }[] = [];
  for (const { root, listing } of mapped.listings) {
    for (const d of listing.docs) {
      if (d.placed && (atHome.has(d.id) || seen.has(d.id))) continue;
      seen.add(d.id);
      if (isTrashed(d.data) || isPurged(d.data) || isUnpublished(d.data)) continue;
      const rec = mapped.records.get(d.id);
      if (rec && rec.root !== root && !mapped.roots.has(rec.root)) continue;
      docs.push({ doc: d });
    }
  }
  await seedNames(db, docs);
}

interface Candidate {
  doc: ListedDoc;
  root: string;
  versionId: string;
  folderName?: string;
  /** Listed here by somebody else, and not public while the repository is: named, never read or sent. */
  withheld?: true;
}

/**
 * Each connected tree, listed whole (lib/github/tree.ts), and every record of
 * the connection: what ingest plans from and the send gathers from, read once
 * a loop when ingest writes nothing. A mapping whose root folder is not
 * public now, under a repository recorded as public or internal, pauses
 * `visibility` before anything beneath it is read. A listing that can't be
 * finished is no listing: `deadline` past the pass's deadline, else `skip`.
 */
export async function listMapped(s: Pick<Send, "p" | "conn" | "mappings" | "hooks">): Promise<Listed | "deadline" | "skip"> {
  const { p } = s;
  const roots = new Map(s.mappings.map(([id, m]) => [id, typeof m.path === "string" ? m.path : ""]));
  // As the cycle's start judges it: a public or internal repository takes only a folder public now. One made less public since that
  // check pauses here, before anything beneath it is read, so nothing it holds now is ever uploaded.
  const admit = (root: DocumentData) => s.conn.visibility === "private" || publicNow(root, p.now());
  const listings = [];
  for (const [root, path] of [...roots]) {
    const listing = await listTree(p.db, root, p.connId, path, s.hooks.past, admit);
    if (listing.closed) {
      // Its records stay as they are, owning their paths, and it is not sent this loop: the next cycle's check sees the pause.
      await s.hooks.settleMapping(root, (m, conn) => (ours(p, conn.lease) && m.state === "connected" ? { state: "paused", reason: "visibility", cursor: DELETE, walk: DELETE } : null));
      roots.delete(root);
      console.warn(`[github] outbound held: ${p.connId} visibility`);
      continue;
    }
    if (!listing.complete) return s.hooks.past() ? "deadline" : "skip";
    listings.push({ root, listing });
  }
  const records = new Map<string, ItemRecord>();
  const reservations = new Map<string, { root: string; path: string }>();
  for (const d of (await connectionRef(p.db, p.connId).collection("items").get()).docs) {
    const r = recordOf(d.data());
    if (r?.reserved) reservations.set(d.id, { root: r.root, path: r.path ?? "" });
    else if (r) records.set(d.id, r);
  }
  return { roots, listings, records, reservations };
}

async function gather(s: Send, reader: Reader, hashes: Hashes): Promise<Gathered | "deadline" | "skip"> {
  const { p } = s;
  const mapped = s.listed ?? (await listMapped(s));
  if (mapped === "deadline" || mapped === "skip") return mapped;
  const { roots, listings, records } = mapped;

  const listed = new Map<string, DocumentData>();
  const parents = new Map<string, string>();
  for (const { listing } of listings) for (const f of listing.folders) if (f.parentId !== null) parents.set(f.id, f.parentId);
  /** Documents accounted for in a connected tree: live, or kept as they are because they can't be read now. */
  const seen = new Set<string>();
  const candidates: Candidate[] = [];
  // One copy: a document at home in any tree here is that tree's alone, and one listed is listed once (ruling R45).
  const atHome = new Set(listings.flatMap(({ listing }) => listing.docs.filter((d) => !d.placed).map((d) => d.id)));
  const placed = new Map<string, { folder: string; by: string | null }>();
  /** The tree each listed document is in: one whose record is another tree's has left that tree (ruling R64). */
  const listedIn = new Map<string, string>();
  /** Listed documents a public repository may not hold: each stands held, and what it sent goes (ruling R47). */
  const withheld: { doc: ListedDoc; root: string }[] = [];
  /** Listed documents whose record is a folder's this pass leaves alone: each waits for it (rulings R65, R70). */
  const waiting: { doc: ListedDoc; root: string; rec: ItemRecord }[] = [];
  const isPublic = publicDoc(s);
  for (const { root, listing } of listings) {
    const refusals = folderNameRefusals(listing);
    const names = new Map(listing.folders.map((f) => [f.id, f.name]));
    for (const d of listing.docs) {
      if (d.placed && (atHome.has(d.id) || placed.has(d.id))) continue;
      listed.set(d.id, d.data);
      listedIn.set(d.id, root);
      if (d.placed) {
        const by = storedPlacements(d.data).find((x) => x.folderId === d.folderId)?.byUid;
        placed.set(d.id, { folder: names.get(d.folderId) ?? "", by: typeof by === "string" && by !== "" ? by : null });
      }
      // In the Trash, deleted for ever, or a template's copy never published: not here, so gone.
      if (isTrashed(d.data) || isPurged(d.data) || isUnpublished(d.data)) continue;
      // Its record is a folder's this pass leaves alone, paused or tripped: so is it, wherever it syncs from now, its record and
      // its files there as they were, until that folder is sent again (ruling R65). It says it waits for that folder (ruling R70).
      // A pause freezes its folder on GitHub, so even one that may not be in a public repository waits; once the folder is sent
      // again, no commit for it comes before its removal (ruling R76).
      const rec = records.get(d.id);
      if (rec && rec.root !== root && !roots.has(rec.root)) {
        waiting.push({ doc: d, root, rec });
        continue;
      }
      seen.add(d.id);
      const versionId = d.data.currentVersion;
      // One a public repository may not hold leaves it at once, whatever else would keep it (rulings R47, R56).
      const hold = d.placed && !(await isPublic(d.data));
      if (hold) withheld.push({ doc: d, root });
      if (typeof versionId !== "string" || !safeSegment(versionId)) continue;
      candidates.push({ doc: d, root, versionId, ...(refusals.has(d.id) ? { folderName: refusals.get(d.id) } : {}), ...(hold ? { withheld: true as const } : {}) });
    }
  }
  /**
   * A document listed in another tree than its record's, or in none, has left that tree: what its record names goes, wherever
   * GitHub moved it, whatever GitHub did to it (ruling R64). One in the Trash, put there itself or with its folder, has not:
   * GitHub's change to it is a conflict, which holds it, its record kept, for Restore to send it back (ruling R69). Nor has one
   * deleted for good, but nothing can be restored: GitHub's change to it lets its record go, and everything its record names stays
   * on GitHub, to come in as a new document (`forgotten`, call 8, ruling 5a-R11). One whose record keeps GitHub's place in a mapping
   * this pass doesn't serve, where nothing may be written or deleted, hasn't left yet either: it waits for that mapping, held
   * `folder-paused` naming its path, its record as it is, and leaves, or completes a move a pass stopped part way, once that mapping
   * is served (ruling 5a-R13).
   */
  const resting = restingOf(s, (id) => roots.has(id)).map((r) => r.path);
  const restingAt = (p: string | undefined) => (p === undefined ? undefined : resting.find((r) => beneathDir(r, p)));
  const leaving = (docId: string, listedRoot: string | undefined, data: DocumentData | undefined): Pick<PlanItem, "leaves" | "movedTo" | "hold"> => {
    const rec = records.get(docId);
    if (!rec || rec.root === listedRoot) return {};
    if (!data || isTrashed(data) || isPurged(data) || isUnpublished(data)) return {};
    const waits = restingAt(rec.moved) ?? restingAt(rec.followed);
    if (waits !== undefined) return { hold: { reason: "folder-paused", detail: [waits] } };
    const movedTo = movedFiles(rec);
    return { leaves: true, ...(movedTo.length > 0 ? { movedTo } : {}) };
  };
  const versions = new Map<string, DocumentData>();
  for (let i = 0; i < candidates.length; i += 100) {
    const chunk = candidates.slice(i, i + 100);
    const snaps = await p.db.getAll(...chunk.map((c) => docRef(p.db, asDocId(c.doc.id)).collection("versions").doc(c.versionId)));
    snaps.forEach((snap, j) => {
      const v = snap.data();
      if (snap.exists && v && typeof v.entry === "string") versions.set(chunk[j].doc.id, v);
    });
  }
  const live = candidates.filter((c) => versions.has(c.doc.id));
  // A file a loose page's version still writes, as its layout puts it, that its record doesn't name yet stays that page's: a page Put
  // back let go of its files (lib/github/breaker.ts `letGo`) sends them again as it wrote them, and so does one whose record lost a
  // file the line left out (ruling 4b-R46).
  const claims = new Map<string, string>();
  for (const c of [...live].sort((a, b) => byString(a.doc.id, b.doc.id))) {
    const rec = records.get(c.doc.id);
    const fileName = c.doc.data.fileName;
    if (!rec?.shown || rec.root !== c.root || typeof fileName !== "string" || fileName === "") continue;
    const v = versions.get(c.doc.id)!;
    const page = pageOfVersion(v);
    const rels = (Array.isArray(v.files) ? (v.files as unknown[]) : []).filter((rel): rel is string => typeof rel === "string" && !renderedIn(v, rel));
    for (const path of writesOf(rec, rels, page, joinRepo(c.doc.dir, fileName))) if (!claims.has(path)) claims.set(path, c.doc.id);
  }
  // A file a loose page shows that no record writes any more goes to the first page here holding it as a copy, before anything is
  // laid out, so that page sends it from the hash its copy agreed (lib/github/shown.ts), unless a page still writes it as above. One
  // .bikeshedignore leaves out goes to nobody, by the lines ingest read this loop; without them, the hand-over waits for a pass that
  // has them.
  const ignoredNow = s.read?.ignored;
  if (ignoredNow) {
    // A page whose record Put back let go of takes nothing over until its record names its page again: given a file meanwhile, it
    // would write it without its page.
    const holds = (docId: string) => seen.has(docId) && roots.has(records.get(docId)?.root ?? "") && Object.keys(records.get(docId)?.paths ?? {}).length > 0;
    const handed = handOver(records, holds, { writing: claims, skip: (path) => ignoredNow(path, false) });
    if (handed.size > 0) await handOverRecords(p, handed, records);
  }
  // Ingest named them before it planned what comes in (call 11); any it didn't reach, the listing being the send's own, is named here.
  await seedNames(p.db, live.map((c) => ({ doc: c.doc, version: versions.get(c.doc.id) })));

  // What each path is written by now, with the hash its record agrees, or a page whose version still writes it, with the hash GitHub
  // has there, if any: a loose page back from the Trash holds one as a copy (rulings 4b-R46, 4b-R47).
  const writtenBy = new Map<string, { docId: string; sha?: string }>();
  for (const docId of [...records.keys()].sort(byString)) for (const [path, sha] of Object.entries(records.get(docId)!.paths)) if (!writtenBy.has(path)) writtenBy.set(path, { docId, sha });
  for (const [path, docId] of claims) if (!writtenBy.has(path)) writtenBy.set(path, { docId, ...(s.read?.github.has(path) ? { sha: s.read.github.get(path)!.sha } : {}) });
  // Which pages show each path as a copy: a file one of them writes stays where it is for the others when its page moves (`layoutFor`).
  const copiedBy = new Map<string, string[]>();
  for (const [docId, rec] of records) for (const path of Object.keys(rec.shown?.copies ?? {})) copiedBy.set(path, [...(copiedBy.get(path) ?? []), docId]);
  /**
   * The base a loose page's marker keeps (`sync.base`), for one whose record keeps none, back from the Trash say: within its own
   * mapping's path (ruling 4b-R47). A base in another mapping, kept since GitHub moved the page into this one (ruling R85), is the
   * page's own directory, as a loose page moved into another synced folder is laid out: one file, what it shows beside it.
   */
  const restoredBase = (c: Candidate): string | undefined => {
    if (records.get(c.doc.id)?.shown) return undefined;
    const base = (c.doc.data.sync as { base?: unknown } | undefined)?.base;
    const path = roots.get(c.root);
    if (typeof base !== "string" || path === undefined) return undefined;
    return path === "" || base === path || base.startsWith(`${path}/`) ? base : c.doc.dir;
  };
  // Each version's files and where they go first. A file's SHA comes from its item's record; only the files it would send that
  // the record doesn't name are looked up among the SHAs kept, read at once, so only what is new is ever downloaded.
  const listedFiles: { c: Candidate; fileName: string; files: VersionFile[] }[] = [];
  for (const c of live) {
    if (s.hooks.past()) return "deadline";
    const fileName = c.doc.data.fileName;
    // Named where it would go, and nothing of it read.
    if (typeof fileName !== "string" || fileName === "" || c.withheld) continue;
    try {
      listedFiles.push({ c, fileName, files: await versionFiles(asDocId(c.doc.id), c.versionId, versions.get(c.doc.id)!, { getFiles: (q) => reader.bucket().getFiles(q) }) });
    } catch (error) {
      if (!(error instanceof Error && error.message.startsWith("invalid"))) throw error;
      console.warn(`[github] outbound: a version's files can't be read, ${c.doc.id}`);
    }
  }
  // Pages back from the Trash are laid out last, the first by its page's path first, each file one writes that nobody did then
  // written by it for the rest: of two that show one, the first writes it and the other holds a copy (`assignWriters`, ruling 4b-R47).
  const back = (x: { c: Candidate }) => restoredBase(x.c) !== undefined;
  const pageAt = (x: { c: Candidate; fileName: string }) => joinRepo(x.c.doc.dir, x.fileName);
  const layouts = new Map<string, Laid>();
  for (const x of [...listedFiles.filter((x) => !back(x)), ...listedFiles.filter(back).sort((a, b) => byString(pageAt(a), pageAt(b)) || byString(a.c.doc.id, b.c.doc.id))]) {
    const layout = layoutFor(x.c, versions.get(x.c.doc.id)!, x.fileName, x.files, records.get(x.c.doc.id), restoredBase(x.c), writtenBy, copiedBy, s.read?.github);
    layouts.set(x.c.doc.id, layout);
    for (const path of layout.adopted ?? []) if (!writtenBy.has(path)) writtenBy.set(path, { docId: x.c.doc.id, ...(s.read?.github.has(path) ? { sha: s.read.github.get(path)!.sha } : {}) });
  }
  const toLay = listedFiles.map((x) => ({ ...x, layout: layouts.get(x.c.doc.id)! }));
  const unknown: string[] = [];
  for (const { c, files, layout } of toLay) {
    // Nothing of a document refused for its folder's name is read.
    if (c.folderName !== undefined) continue;
    const record = records.get(c.doc.id);
    const byRel = new Map(files.map((f) => [f.rel, f]));
    for (const rel of [...layout.paths.map((x) => x.rel), ...layout.copyAt.keys()]) {
      const f = byRel.get(rel)!;
      if ((f.size === undefined || f.size <= MAX_FILE_BYTES) && !cachedIn(record, cacheKeyOf(f), p.format)) unknown.push(hashKey(f));
    }
  }
  await hashes.load(unknown);
  /**
   * What the plan weighs of a conflict (call 2): a saved draft of the current version, Bikeshed's change the send never carries; a
   * pull request of Bikeshed's open for it, or seen closed while GitHub can't yet say how (`unsure`), its close in its grace say, which
   * holds it as an open one does, so a rename made meanwhile is never sent beside the copy its close keeps (call 6); and GitHub's
   * refusal of one within the hour.
   */
  const unsure = new Set(s.unsure ?? []);
  const pulling = (docId: string, data: DocumentData | undefined): Pick<PlanItem, "draft" | "pr" | "noPull"> => {
    const pr = records.get(docId)?.pr;
    const base = (data?.draft as { baseVersion?: unknown } | null | undefined)?.baseVersion;
    return {
      ...(typeof base === "string" && base !== "" && base === data?.currentVersion ? { draft: true as const } : {}),
      ...(pullIsOpen(pr) || (closedPull(pr) && unsure.has(docId)) ? { pr: pr.kind } : {}),
      ...(pullRefusedLately(s.conn, docId, p.now()) ? { noPull: true as const } : {}),
    };
  };
  const items: PlanItem[] = [];
  const gathered = new Map<string, Live>();
  for (const { c, fileName, files, layout } of toLay) {
    if (s.hooks.past()) return "deadline";
    const built = await laidOut(c, versions.get(c.doc.id)!, fileName, files, layout, records.get(c.doc.id), reader, hashes, s.p);
    if (!built) continue;
    const leave = leaving(c.doc.id, c.root, c.doc.data);
    // Staying in its tree with its record keeping where GitHub moved it: whether it goes there too is the plan's to weigh (ruling R87).
    const movedTo = leave.leaves ? [] : movedFiles(records.get(c.doc.id));
    items.push(withHold({ ...built.item, ...leave, ...(movedTo.length > 0 ? { movedTo } : {}), ...movedOf(records.get(c.doc.id)), ...pulling(c.doc.id, c.doc.data) }, s.holds));
    gathered.set(c.doc.id, built.live);
  }

  // A document gone from every tree listed here is read, so its own record says whether it is in the Trash, put there with its
  // folder perhaps, or left the tree (rulings R64, R69): only such a one costs a read.
  const away = new Map<string, DocumentData | undefined>();
  const unlisted = [...records].filter(([docId, rec]) => !seen.has(docId) && roots.has(rec.root) && !listed.has(docId)).map(([docId]) => docId);
  for (let i = 0; i < unlisted.length; i += 100) {
    const chunk = unlisted.slice(i, i + 100);
    const snaps = await p.db.getAll(...chunk.map((id) => docRef(p.db, asDocId(id))));
    snaps.forEach((snap, j) => away.set(chunk[j], snap.exists ? snap.data() : undefined));
  }
  const gone = new Set<string>();
  for (const [docId, rec] of records) {
    if (seen.has(docId) || !roots.has(rec.root)) continue;
    gone.add(docId);
    const data = listed.get(docId) ?? away.get(docId);
    const leave = leaving(docId, listedIn.get(docId), data);
    // In the Trash, with its record keeping where GitHub moved it: GitHub changed it, a conflict that keeps its record (ruling R72).
    const conflict = !leave.leaves && data && isTrashed(data) ? movedFiles(rec) : [];
    const forgotten = !leave.leaves && data !== undefined && isPurged(data);
    const keeps = keptBy(rec);
    items.push(
      withHold(
        { docId, root: rec.root, state: "gone", ...(rec.path !== undefined ? { path: rec.path } : {}), version: null, ...leave, ...(conflict.length > 0 ? { movedTo: conflict } : {}), ...movedOf(rec), ...(forgotten ? { forgotten: true as const } : {}), ...(keeps.length > 0 ? { keeps } : {}), ...pulling(docId, data) },
        s.holds,
      ),
    );
  }
  // Each waits held, naming the paused folder by its path on the branch, which its status's path lies in already; its record
  // stays as it was, and nothing of it is written or removed (ruling R70).
  const pausedPath = new Map<string, string | undefined>();
  for (const { doc: d, root, rec } of waiting) {
    if (!pausedPath.has(rec.root)) {
      const path = (await connectionRef(p.db, p.connId).collection("mappings").doc(rec.root).get()).data()?.path;
      pausedPath.set(rec.root, typeof path === "string" ? path : undefined);
    }
    const path = pausedPath.get(rec.root);
    items.push({ docId: d.id, root, folder: d.folderId, state: "gone", ...(rec.path !== undefined ? { path: rec.path } : {}), version: null, ...movedOf(rec), hold: { reason: "folder-paused", ...(path ? { detail: [path] } : {}) } });
  }
  for (const { doc: d, root } of withheld) {
    const fileName = d.data.fileName;
    const path = typeof fileName === "string" && fileName !== "" ? joinRepo(d.dir, fileName) : records.get(d.id)?.path ?? d.dir;
    const movedTo = movedFiles(records.get(d.id));
    const keeps = keptBy(records.get(d.id));
    items.push(withHold({ docId: d.id, root, folder: d.folderId, state: "gone", path, version: null, withheld: { reason: "public-repo" }, ...(movedTo.length > 0 ? { movedTo } : {}), ...(keeps.length > 0 ? { keeps } : {}) }, s.holds));
  }
  // Every item's record is a mapping's this pass sends, whose part of the branch is read already: one whose record is a mapping
  // it leaves alone waits above, a withheld one too, since a pause freezes its folder on GitHub (rulings R65, R76). No record
  // outlives its mapping: a removal forgets them first.
  const dirNames = new Map<string, string>();
  for (const { listing } of listings) for (const f of listing.folders) dirNames.set(f.dir, f.name);
  const readmes = listings.flatMap(({ root, listing }) => readmesOf(root, listing));
  return { items, records, live: gathered, listed, gone, roots, read: [...new Set(roots.values())], parents, placed, dirNames, readmes };
}

/** A listed folder's README pointer: its mapping's root, the document its record points at, and the one it should. */
export interface ReadmePointer {
  folderId: string;
  root: string;
  had?: string;
  want?: string;
}

/**
 * Each folder of `root`'s listing with the README its record points at and the one it should (N4): the live document at home
 * there, a document and never a template or a design, which are directories, whose file name is a README's (`isReadme`). Of two,
 * `README.md` in any case wins over `README.markdown`, then the lower id. A document somebody else listed there is at home
 * elsewhere, and is never one; nor is one in the Trash, deleted for ever, or a template's copy not published yet.
 */
export function readmesOf(root: string, listing: TreeListing): ReadmePointer[] {
  const best = new Map<string, { id: string; md: boolean }>();
  for (const d of listing.docs) {
    const name = d.data.fileName;
    if (d.placed || typeof name !== "string" || !isReadme(name)) continue;
    if (isTrashed(d.data) || isPurged(d.data) || isUnpublished(d.data) || kindOf(d.data) !== "document") continue;
    const md = /\.md$/i.test(name);
    const had = best.get(d.folderId);
    if (!had || (md && !had.md) || (md === had.md && byString(d.id, had.id) < 0)) best.set(d.folderId, { id: d.id, md });
  }
  return listing.folders.map((f) => ({ folderId: f.id, root, ...(f.readme !== undefined ? { had: f.readme } : {}), ...(best.has(f.id) ? { want: best.get(f.id)!.id } : {}) }));
}

/** What a loose page's record writes but never deletes: everything but its page (lib/github/outbound.ts `keeps`). */
function keptBy(record: ItemRecord | undefined): string[] {
  if (!record?.shown) return [];
  const page = record.path ?? mainPath(Object.keys(record.paths));
  return Object.keys(record.paths).filter((p) => p !== page);
}

/**
 * The records a hand-over changes, written under the lease (lib/github/shown.ts `handOver`): each only while its own record still
 * holds those copies with those hashes, so a record changed since is left for the next pass to weigh. `records` follows.
 */
export async function handOverRecords(p: SendPass, handed: Map<string, { paths: Record<string, string>; copies: Record<string, string> }>, records: Map<string, ItemRecord>): Promise<void> {
  const items = connectionRef(p.db, p.connId).collection("items");
  const ids = [...handed.keys()].sort(byString);
  for (let i = 0; i < ids.length; i += RECORD_CHUNK) {
    const chunk = ids.slice(i, i + RECORD_CHUNK);
    const kept = await p.db.runTransaction(async (tx) => {
      const c = await tx.get(connectionRef(p.db, p.connId));
      if (!c.exists || !ours(p, c.data()?.lease)) return null;
      const snaps = await Promise.all(chunk.map((docId) => tx.get(items.doc(docId))));
      const done: [string, ItemRecord][] = [];
      chunk.forEach((docId, j) => {
        const had = recordOf(snaps[j].data());
        const was = records.get(docId);
        const next = handed.get(docId)!;
        if (!had?.shown || !was?.shown || !sameMap(had.paths, was.paths) || !sameMap(had.shown.copies, was.shown.copies)) return;
        const record: ItemRecord = { ...had, paths: next.paths, shown: { base: had.shown.base, copies: next.copies } };
        tx.set(items.doc(docId), { ...snaps[j].data(), paths: next.paths, shown: record.shown });
        done.push([docId, record]);
      });
      return done;
    });
    if (kept === null) throw new LeaseLost();
    for (const [docId, record] of kept) records.set(docId, record);
    if (kept.length > 0) p.worked = true;
  }
}

/**
 * Whether a document listed here by somebody else may go to this
 * connection's repository, by the rule a filing's dry run answers too
 * (`repoMayHold`, rulings R47, R55), each home folder read for it alone.
 */
function publicDoc(s: Pick<Send, "p" | "conn">): (data: DocumentData) => Promise<boolean> {
  /** Each home folder read once for the whole of what this check is asked. */
  const homes = new Map<string, Promise<DocumentData | undefined>>();
  const home = (homeId: string) => {
    if (!homes.has(homeId)) homes.set(homeId, s.p.db.collection("folders").doc(homeId).get().then((snap) => snap.data()));
    return homes.get(homeId)!;
  };
  return (data) => repoMayHold(s.conn.visibility, data, home, s.p.now());
}

/** GitHub's place its record keeps for a move Bikeshed hasn't followed: a hold names it as where GitHub has it (`PlanItem.moved`). */
const movedOf = (record: ItemRecord | undefined): Pick<PlanItem, "moved"> => (record?.moved !== undefined ? { moved: record.moved } : {});

/**
 * The files a record names at the place GitHub moved its document to, by its
 * `moved`: each of its files at the same place relative to its main path, so
 * a one-file document's is `moved` itself and a directory's are beneath it.
 * None for a record GitHub moved nothing of.
 */
function movedFiles(record: ItemRecord | undefined): string[] {
  if (!record || record.moved === undefined) return [];
  const paths = Object.keys(record.paths);
  if (paths.length === 0) return [record.moved];
  const main = record.path ?? mainPath(paths);
  const out = paths.flatMap((p) => (p === main ? [record.moved!] : p.startsWith(`${main}/`) ? [`${record.moved}${p.slice(main.length)}`] : []));
  return [...new Set(out)].sort(byString);
}

/**
 * What .bikeshedignore leaves alone, applied to a pass's items and the records
 * the plan weighs them against (lib/github/outbound.ts), so the plan never
 * sees a path it matches: nothing there is compared, written or deleted.
 *
 * - An item whose own place matches, where it goes now or, for one gone from
 *   its tree, where its record has it, is refused `ignored`, nothing of it
 *   written or deleted and its record kept; so is one whose page matches,
 *   as the layout names it (`laid`), or for one gone whose record names
 *   anything that matches, as its current version names it (`gonePages`),
 *   since a directory without its page reads as no document at all (ruling
 *   4b-R16): one gone whose page can't be known, deleted for good or with no
 *   version, is refused too, so nothing is deleted on a guess. So is one with
 *   nothing left to send once what matches is left out. A refusal for anything else gives way to it, since none of it
 *   goes.
 * - In any other, each file it would send that matches is left out, and the
 *   item reads `partial` `ignored` naming them, unless it is partial for a
 *   reason of its own already, whose words and files it keeps, naming none of
 *   them (ruling 4b-R15). A credential
 *   refusal is decided again over what still goes: a credential found only in
 *   a file left out refuses nothing, and any other refuses it (`laid`).
 * - Each path its record names that matches, and each place GitHub moved it
 *   to that matches, is let go of in the plan: never deleted, and owned by
 *   nobody, so a document moved out of an ignored place goes to its new one
 *   (ruling 4b-R14). A matched file it still holds at the very path its record
 *   agreed, one it sends or one too large or misnamed to send, is `carried`:
 *   its record keeps what both sides last agreed there, so the line's removal
 *   resumes it from that record (ruling 4b-R52).
 * - A live item going where the line doesn't, whose record's place or page it
 *   matches, by the test ingest reads the record by (lib/github/inbound.ts
 *   `recordLeftAlone`), its current version's page given, is marked `alone`
 *   with that place: ingest plans nothing for such a record, so where it would
 *   stand in a conflict, or be held only by its own copy where its record
 *   keeps GitHub's place, the plan refuses it `ignored` there instead, and no
 *   pull request is opened or kept for it (decision 8, ruling 6a-R20).
 *
 * Not one that may not be on GitHub at all, whose files go whatever else
 * would keep them (ruling R56), nor one waiting for a paused folder, which
 * stays as it was (ruling R65). Every other record goes to the plan as it is.
 */
export function leftAlone(
  items: PlanItem[],
  records: ReadonlyMap<string, ItemRecord>,
  ignored: (path: string, dir: boolean) => boolean,
  laid: ReadonlyMap<string, Pick<Live, "page" | "credentials"> & { version?: DocumentData }> = new Map(),
  gonePages: ReadonlyMap<string, string | null> = new Map(),
): { items: PlanItem[]; records: Record<string, PlanRecord>; carried: Map<string, Record<string, string>> } {
  const weighed: Record<string, PlanRecord> = {};
  /** A loose page's record names its page, which its status says (ruling 4b-R50). */
  const pageOf = (r: ItemRecord) => (r.shown && typeof r.path === "string" && r.path !== "" ? { page: r.path } : {});
  for (const [docId, r] of records) weighed[docId] = { paths: r.paths, version: r.version, ...pageOf(r) };
  const carried = new Map<string, Record<string, string>>();
  const out = items.map((it): PlanItem => {
    if (it.withheld || it.hold?.reason === "folder-paused") return it;
    const rec = records.get(it.docId);
    const files = it.state === "live" ? it.layout!.paths : [];
    const matched = new Set(files.filter((f) => ignored(f.repoPath, false)).map((f) => f.repoPath));
    const recordedAt = rec ? rec.path ?? mainPath(Object.keys(rec.paths)) : "";
    const refused =
      it.state === "live"
        ? (it.path !== undefined && ignored(it.path, !files.some((f) => f.repoPath === it.path))) ||
          (laid.has(it.docId) && ignored(laid.get(it.docId)!.page, false)) ||
          (files.length > 0 && matched.size === files.length)
        : rec !== undefined &&
          recordedAt !== "" &&
          (ignored(recordedAt, !Object.hasOwn(rec.paths, recordedAt)) ||
            // Its page, from its current version (`pagesOfGone`): one that can't be known keeps everything, since a guess may delete.
            (Object.keys(rec.paths).some((p) => ignored(p, false)) &&
              ((page) => page == null || ignored(page, false))(gonePages.has(it.docId) ? gonePages.get(it.docId) : pageOfRecord({ path: recordedAt, paths: rec.paths }))));
    if (refused) {
      const { refuse: _refused, partial: _partial, ...rest } = it;
      return { ...rest, refuse: { reason: "ignored" } };
    }
    // Live where the line doesn't reach, its record left alone by the test ingest reads it by, its current version's page included: no
    // pull request carrying it could ever settle, so it stands in no conflict (decision 8, lib/github/outbound.ts `alone`).
    const version = laid.get(it.docId)?.version;
    const alone = it.state === "live" && rec !== undefined && recordLeftAlone({ path: recordedAt, paths: rec.paths, version: rec.version }, version ? pageOfVersion(version) : undefined, ignored);
    let next: PlanItem = alone ? { ...it, alone: recordedAt } : it;
    if (rec && Object.keys(rec.paths).some((p) => ignored(p, false))) {
      weighed[it.docId] = { paths: Object.fromEntries(Object.entries(rec.paths).filter(([p]) => !ignored(p, false))), version: rec.version, ...pageOf(rec) };
      // One it holds there but can't send, too large or by its name, is held all the same: its record keeps what was agreed of it
      // too, so the line's removal resumes it from there (ruling 4b-R52).
      const unsendable = new Set(it.state === "live" ? it.partial?.files ?? [] : []);
      const kept = Object.entries(rec.paths).filter(([p]) => matched.has(p) || (unsendable.has(p) && ignored(p, false)));
      if (kept.length > 0) carried.set(it.docId, Object.fromEntries(kept));
    }
    if (matched.size > 0) {
      const { refuse, partial, ...rest } = next;
      // A credential refusal stands for the first file still going that holds one, and for none when every such file is left out.
      const credential = (laid.get(it.docId)?.credentials ?? (refuse?.detail !== undefined ? [refuse.detail] : [])).find((p) => !matched.has(p));
      next = {
        ...rest,
        layout: { paths: files.filter((f) => !matched.has(f.repoPath)) },
        // Partial for a reason of its own already, it keeps that reason's words and files: what it leaves out stays out silently.
        partial: partial ?? { reason: "ignored", files: [...matched].sort(byString) },
        ...(refuse && refuse.reason !== "credential" ? { refuse } : {}),
        ...(refuse?.reason === "credential" && credential !== undefined ? { refuse: { reason: "credential", detail: credential } } : {}),
      };
    }
    const movedTo = (next.movedTo ?? []).filter((p) => !ignored(p, false));
    if (movedTo.length === (next.movedTo ?? []).length) return next;
    const { movedTo: _moved, ...rest } = next;
    return movedTo.length > 0 ? { ...rest, movedTo } : rest;
  });
  return { items: out, records: weighed, carried };
}

/**
 * The page of each item gone from its tree whose record names a path the
 * file matches, as the layout names it, from the document's current version
 * (`known` keeps each across a pass's loops): its record's own path for a
 * one-file record, else that page beneath its directory. Null when it can't
 * be known: the document deleted for good, or with no version to read.
 */
async function pagesOfGone(p: SendPass, g: Gathered, items: PlanItem[], ignored: (path: string, dir: boolean) => boolean, known: Map<string, string | null>): Promise<void> {
  for (const it of items) {
    if (it.state !== "gone" || it.withheld || it.hold?.reason === "folder-paused" || known.has(it.docId)) continue;
    const rec = g.records.get(it.docId);
    if (!rec || !Object.keys(rec.paths).some((path) => ignored(path, false))) continue;
    const path = rec.path ?? mainPath(Object.keys(rec.paths));
    const data = g.listed.get(it.docId) ?? (await docRef(p.db, asDocId(it.docId)).get()).data();
    const versionId = data?.currentVersion;
    if (!data || isPurged(data) || typeof versionId !== "string" || !safeSegment(versionId)) {
      known.set(it.docId, null);
      continue;
    }
    const v = (await docRef(p.db, asDocId(it.docId)).collection("versions").doc(versionId).get()).data();
    if (!v) {
      known.set(it.docId, null);
      continue;
    }
    const page = typeof v.sourceEntry === "string" ? v.sourceEntry : v.format === "markdown" ? "index.md" : typeof v.entry === "string" ? v.entry : "index.html";
    known.set(it.docId, Object.hasOwn(rec.paths, path) ? path : joinRepo(path, page));
  }
}

/**
 * Each item the plan sends keeps in its record what both sides last agreed
 * for a matched file it still holds where it was agreed (`leftAlone`'s
 * `carried`): the plan never saw the file, so it neither wrote nor deleted it.
 * A held or refused item's record stays whole anyway.
 */
function carry(plan: Plan, carried: ReadonlyMap<string, Record<string, string>>): void {
  for (const [docId, paths] of carried) {
    const planned = plan.items[docId];
    if (!planned || keepsRecord(planned) || Object.keys(planned.paths).length === 0) continue;
    planned.paths = Object.fromEntries(Object.entries({ ...planned.paths, ...paths }).sort(([a], [b]) => byString(a, b)));
  }
}

/**
 * Each live loose page's copies, weighed (lib/github/shown.ts `copyStates`):
 * one GitHub changed to something its version doesn't hold holds it
 * `changed-on-github`, naming them, as 4a's both-changed rule says, unless
 * something holds it already; one changed only in Bikeshed leaves it partial
 * `shared-file`, naming them, unless it is partial for a reason of its own;
 * one .bikeshedignore leaves out leaves it partial `ignored`, naming them
 * beside what it writes that the line leaves out, unless it is partial for
 * another reason (ruling 4b-R15). A refused or withheld one is none of
 * these. What its record keeps of its copies
 * once the pass agrees them goes on its live entry, for its record.
 */
function withCopies(items: PlanItem[], g: Gathered, github: ReadonlyMap<string, TreeEntry>, ignored: (path: string, dir: boolean) => boolean): PlanItem[] {
  let shas: Map<string, string> | null = null;
  return items.map((it) => {
    const rec = g.records.get(it.docId);
    const live = g.live.get(it.docId);
    if (it.state !== "live" || !rec?.shown || rec.root !== it.root || !live) return it;
    // Its base as the layout agreed it: the record's, or beside the page once its folder moved and its files with it (`layoutFor`).
    const base = live.shown?.base ?? rec.shown.base;
    // One Put back let go of its files is sent again whatever became of what it holds as copies, which are weighed once its record
    // names its page again (ruling 4b-R46): GitHub may have removed one with the folder, and nothing writes it until then.
    if (Object.keys(rec.paths).length === 0) {
      live.shown = { base, copies: rec.shown.copies };
      return it;
    }
    shas ??= new Map([...github].map(([path, e]) => [path, e.sha]));
    const { shared, changed, copies } = copyStates(rec.shown.copies, live.copies, shas, ignored);
    live.shown = { base, copies };
    if (it.refuse || it.withheld || it.hold) return it;
    // Where GitHub has it: the copies GitHub changed that it still holds, beside its page, which the plan adds from its record; none
    // once its page is gone, since a loose page is its page (ruling 4b-R50), and GitHub then holds nothing of it (ruling 5a-R57).
    const page = rec.path ?? mainPath(Object.keys(rec.paths));
    if (changed.length > 0) return { ...it, hold: { reason: "changed-on-github", detail: changed, there: shas.has(page) ? changed.filter((p) => shas!.has(p)) : [] } };
    if (shared.length > 0 && !it.partial) return { ...it, partial: { reason: "shared-file", files: shared } };
    // A copy .bikeshedignore leaves out stays as it is on each side, as a file it writes does, and the page says so (ruling 4b-R15).
    const left = Object.keys(rec.shown.copies).filter((p) => live.copies.has(p) && ignored(p, false));
    if (left.length === 0) return it;
    if (!it.partial) return { ...it, partial: { reason: "ignored", files: left.sort(byString) } };
    if (it.partial.reason === "ignored") return { ...it, partial: { reason: "ignored", files: [...new Set([...it.partial.files, ...left])].sort(byString) } };
    return it;
  });
}

/**
 * Each live directory item never sent, weighed against what GitHub holds
 * beneath its directory (lib/github/classify.ts `directoryReading`, rulings
 * 5a-R37, 5a-R39), beside what the records account for (`ownedByRecords`),
 * only for an item GitHub has anything beneath:
 *
 * - GitHub's directory the document's, every page there one it writes or the
 *   unit it comes back as holding pages more: each file there it doesn't
 *   write, one a unit there would hold, is `beneath` it, which the plan
 *   weighs as a difference, a pull request's to carry (ruling 5a-R33), as it
 *   weighs a file it writes that GitHub has with other bytes; what is the
 *   same is adopted;
 * - a page there it doesn't write, in a folder of pages or a unit of another
 *   kind (ruling 5a-R36): the item is held `taken-on-github`, naming those
 *   pages, and nothing of it is written there, so GitHub's pages stay
 *   theirs, waiting as arrivals weigh them, never taken into the document;
 * - one of its paths in another letter case only: held `taken-on-github`,
 *   naming GitHub's spellings, never adopted beside them;
 * - no page there, pictures alone say: no difference, and the item goes
 *   beside what GitHub holds (ruling 5a-R35).
 *
 * A document of one file never sent, whose exact path GitHub has where
 * another record claims it (`claimed`: where GitHub renamed or moved that
 * record's document, say), is held `taken-on-github` too, naming the path:
 * the file is that record's, so neither a pull request nor a settle may
 * make it this document's, and a pull request opened for it would be let go
 * of at each close only to open again (ruling 5a-R40's rule, for one file).
 * A pull request open for it already carries it on as before (call 5).
 *
 * The branch is walked once for all of them.
 */
function withBeneath(items: PlanItem[], g: Gathered, github: ReadonlyMap<string, TreeEntry>, ignored: (path: string, dir: boolean) => boolean, claimed: Send["claimed"]): PlanItem[] {
  const dirs = new Map<string, PlanItem>();
  const files = new Set<string>();
  for (const it of items) {
    const rec = g.records.get(it.docId);
    if (it.state !== "live" || it.path === undefined || it.hold || it.refuse || it.withheld || (rec && (Object.keys(rec.paths).length > 0 || rec.version !== null))) continue;
    if (!it.layout || it.layout.paths.length === 0) continue;
    if (it.layout.paths.some((f) => f.repoPath === it.path)) {
      if (github.has(it.path)) files.add(it.docId);
      continue;
    }
    dirs.set(it.path, it);
  }
  if (dirs.size === 0 && files.size === 0) return items;
  const found = new Map<string, [string, TreeEntry][]>();
  if (dirs.size > 0) {
    /** The item whose directory one is, or the nearest above it. */
    const itemAt = perDirectory<PlanItem | undefined>("", undefined, (above, d) => dirs.get(d) ?? above);
    for (const [path, e] of github) {
      const it = itemAt(dirOf(path));
      if (it) (found.get(it.docId) ?? found.set(it.docId, []).get(it.docId)!).push([path, e]);
    }
  }
  if (found.size === 0 && files.size === 0) return items;
  const owned = ownedByRecords(g.records, claimed ?? []);
  return items.map((it) => {
    if (files.has(it.docId)) return owned(it.docId).claimed(it.path!) ? { ...it, hold: { reason: "taken-on-github", detail: [it.path!] } } : it;
    const there = found.get(it.docId);
    const live = g.live.get(it.docId);
    if (!there || !live) return it;
    const reading = directoryReading({ dir: it.path!, kind: live.kind, unit: asUnit(live.kind, live.version), writes: it.layout!.paths.map((f) => f.repoPath), github: there, ignored, ...owned(it.docId) });
    if (reading.as === "clash") return { ...it, hold: { reason: "taken-on-github", detail: reading.pages } };
    if (reading.as === "case") return { ...it, hold: { reason: "taken-on-github", detail: reading.pairs.map((x) => x.theirs) } };
    return reading.as === "own" && reading.more.length > 0 ? { ...it, beneath: reading.more } : it;
  });
}

/**
 * What the records account for on the branch, as a never-sent document's directory is read beside them (lib/github/classify.ts
 * `directoryReading`): every place a record claims, as inbound claims them (lib/github/inbound.ts `claimsOf`, `parkedOf`), each with
 * everything beneath it. The send and ingest both read with this, so a file is GitHub's for both or for neither, and a file a record
 * claims is never GitHub's page more, which a pull request would take from that record (ruling 5a-R38). Two kinds:
 *
 * - `owned`: where a record has its files, each file it names and everything beneath a directory-shaped record's path. The send
 *   writes those from the record, moving them with the document or leaving them, so they are no part of the directory read;
 * - `claimed`: where a record waits for GitHub's copy of it and nothing writes, the place it keeps where GitHub renamed or moved it
 *   (`moved`), each file its pull request carries, open or waiting to settle, and `places`, each place ingest found a record at this
 *   loop beside its record: GitHub's rename of it before its record keeps it, and where a mapping remembers a resting mapping's record
 *   went (ruling 5a-R15). Such a file stays there, so it is in the way: the document never goes over it, nor beside it into a directory
 *   whose every file its record would claim.
 *
 * Answers both for the document whose directory is read, claims of other records only: its own, a pull request of its own say, are
 * never in its way. A place claimed both ways is `claimed`.
 */
export function ownedByRecords(
  records: Iterable<readonly [string, ItemRecord]>,
  places: Iterable<readonly [string, string]> = [],
): (docId: string) => { owned: (path: string) => boolean; claimed: (path: string) => boolean } {
  const named = new Map<string, Set<string>>();
  const kept = new Map<string, Set<string>>();
  const claim = (to: Map<string, Set<string>>, docId: string, p: string | undefined) => {
    if (p === undefined || p === "") return;
    const by = to.get(p);
    if (by) by.add(docId);
    else to.set(p, new Set([docId]));
  };
  for (const [docId, r] of records) {
    for (const p of Object.keys(r.paths)) claim(named, docId, p);
    if (recordShape(r) === "directory") claim(named, docId, r.path);
    claim(kept, docId, r.moved);
    if ((pullIsOpen(r.pr) || closedPull(r.pr)) && r.pr.paths) for (const p of Object.keys(r.pr.paths)) claim(kept, docId, p);
  }
  for (const [docId, p] of places) claim(kept, docId, p);
  const by = (to: Map<string, Set<string>>, docId: string) => (path: string) => {
    for (let at = path.length; at > 0; at = path.lastIndexOf("/", at - 1)) {
      const ids = to.get(path.slice(0, at));
      if (ids && (ids.size > 1 || !ids.has(docId))) return true;
    }
    return false;
  };
  return (docId) => ({ owned: by(named, docId), claimed: by(kept, docId) });
}

/** An item ingest couldn't bring home is held for it, or, `pullable`, may go in a pull request instead (lib/github/ingest.ts). */
function withHold(item: PlanItem, holds: Send["holds"]): PlanItem {
  const hold = holds && Object.hasOwn(holds, item.docId) ? holds[item.docId] : undefined;
  return hold
    ? { ...item, hold: { reason: hold.reason, ...(hold.detail ? { detail: [...hold.detail] } : {}), ...(hold.pullable ? { pullable: true as const } : {}), ...(hold.there ? { there: [...hold.there] } : {}) } }
    : item;
}

/** A layout, and for a loose page where its version's root sits now and the repository path of each copy, by its path in the version. */
type Laid = LayoutOutput & { root?: string; copyAt: Map<string, string>; restored?: Map<string, string | undefined>; adopted?: string[]; movedFrom?: string[] };

/** Whether a version's file is the rendering of its Markdown page, which the layout never sends. */
const renderedIn = (version: DocumentData, rel: string) =>
  rel === version.entry && rel !== pageOfVersion(version) && (typeof version.sourceEntry === "string" || version.format === "markdown");

/**
 * Where a live document's current version's files go (lib/github/layout.ts):
 * a document its record has as a directory stays one, so a version GitHub
 * shrank to its page never moves its file there. A page that came loose
 * stays one file at its path (ruling 4b-R19): its version's root sits where
 * its record laid it out from, or beside the page wherever Bikeshed moved it
 * when the page is at that root (lib/github/shown.ts `rootOf`). A file its
 * record writes moves with the page when the root moves, from its place beside
 * the old root to the same place beside the new, so what the page shows still
 * resolves on GitHub; one another page shows as a copy (`copiedBy`) stays where
 * it is for that page, and so does one the record has anywhere else. Each copy
 * is found in its version and never sent (`placedAt`).
 */
function layoutFor(
  c: Candidate,
  version: DocumentData,
  fileName: string,
  files: VersionFile[],
  record: ItemRecord | undefined,
  restoredBase?: string,
  writtenBy: ReadonlyMap<string, { docId: string; sha?: string }> = new Map(),
  copiedBy: ReadonlyMap<string, readonly string[]> = new Map(),
  github?: ReadonlyMap<string, TreeEntry>,
): Laid {
  const shape = recordShape(record);
  let loose: { base: string; copies: string[]; at: Record<string, string> } | undefined;
  const copyAt = new Map<string, string>();
  let restored: Map<string, string | undefined> | undefined;
  let adopted: string[] | undefined;
  let movedFrom: string[] | undefined;
  if (restoredBase !== undefined) {
    // Back from the Trash, its record gone, or settled without its `shown` by a pass that died: loose again from the base its marker
    // keeps, so it goes back to its old path with what it shows where it was. A file another record writes now is its copy, at the
    // hash that record agrees, and so is one a page Put back let go of still writes, at GitHub's hash, or its own where GitHub has
    // none; any other is its own to write, adopted as it stands where GitHub has it (rulings 4b-R46, 4b-R47).
    const page = pageOfVersion(version);
    const root = rootOf(restoredBase, page, joinRepo(c.doc.dir, fileName));
    const recordedPage = record ? (record.path ?? mainPath(Object.keys(record.paths))) : "";
    const writes = record ? Object.keys(record.paths).filter((p) => p !== recordedPage) : [];
    const others = files.map((f) => f.rel).filter((rel) => rel !== page && !renderedIn(version, rel));
    const placed = placedAt(writes, others, [restoredBase, root]);
    const at = Object.fromEntries([...placed].map(([p, rel]) => [rel, p]));
    restored = new Map();
    adopted = [];
    for (const rel of others) {
      if (Object.hasOwn(at, rel)) continue;
      const path = joinRepo(root, rel);
      const by = writtenBy.get(path);
      if (by === undefined || by.docId === c.doc.id) {
        adopted.push(path);
        continue;
      }
      copyAt.set(rel, path);
      restored.set(path, by.sha);
    }
    loose = { base: root, copies: [...copyAt.keys()], at };
  } else if (record?.shown && record.root !== c.root) {
    // Moved into another synced folder: one file there too, what it shows beside it, its own to write, the other folder's left as they are.
    loose = { base: c.doc.dir, copies: [], at: {} };
  } else if (record?.shown) {
    const page = pageOfVersion(version);
    const root = rootOf(record.shown.base, page, joinRepo(c.doc.dir, fileName));
    const recordedPage = record.path ?? mainPath(Object.keys(record.paths));
    const writes = Object.keys(record.paths).filter((p) => p !== recordedPage);
    const copies = Object.keys(record.shown.copies);
    const placed = placedAt([...writes, ...copies], files.map((f) => f.rel).filter((rel) => rel !== page), [record.shown.base, root]);
    for (const p of copies) if (placed.has(p)) copyAt.set(placed.get(p)!, p);
    const at: Record<string, string> = Object.fromEntries(writes.flatMap((p) => (placed.has(p) ? [[placed.get(p)!, p]] : [])));
    const pageNow = joinRepo(c.doc.dir, fileName);
    if (github && !record.pr && root !== record.shown.base && recordedPage !== pageNow && record.moved !== pageNow && record.followed !== pageNow) {
      // The page leaves its root in this send, its folder moved or renamed in Bikeshed: each file it writes beside the old root goes
      // to the same place beside the new one, unless another page shows it there. One GitHub moved is where GitHub put it already
      // (`moved`, `followed`), and what it left behind stays. Only a file GitHub holds as agreed moves, to a place GitHub has nothing
      // at: one GitHub changed is weighed where it is, as a page in a pull request is, and the move never carries GitHub's edit.
      movedFrom = [];
      for (const [rel, p] of Object.entries(at)) {
        if (p !== joinRepo(record.shown.base, rel) || (copiedBy.get(p) ?? []).some((id) => id !== c.doc.id)) continue;
        if (github.get(p)?.sha !== record.paths[p] || github.has(joinRepo(root, rel))) continue;
        delete at[rel];
        movedFrom.push(p);
      }
      if (movedFrom.length === 0) movedFrom = undefined;
    }
    loose = { base: root, copies: [...copyAt.keys()], at };
  }
  // The one reading of a version connecting and ingest share (lib/github/laidout.ts); a gathered version always names its entry.
  const { layout } = layoutOfVersion({ kind: kindOf(c.doc.data), version, fileName, dir: c.doc.dir, files, ...(shape ? { shape } : {}), ...(loose ? { loose } : {}) })!;
  return { ...layout, ...(loose ? { root: loose.base } : {}), copyAt, ...(restored ? { restored } : {}), ...(adopted ? { adopted } : {}), ...(movedFrom ? { movedFrom } : {}) };
}

/**
 * One live document as the plan takes it: its files by repository path with
 * their git SHAs, its main path, and why any of it stays home. A file over
 * 100 MB is never read, nor one of a document refused for its folder's name.
 * A SHA is read from its item's record, or from those kept, before any byte
 * is downloaded, and one worked out is kept at once. Past the reading's stop,
 * once this pass has worked out one, it hands over rather than read more.
 * Null when a file its version names is not in Storage.
 */
async function laidOut(
  c: Candidate,
  version: DocumentData,
  fileName: string,
  files: VersionFile[],
  layout: Laid,
  record: ItemRecord | undefined,
  reader: Reader,
  hashes: Hashes,
  p: SendPass,
): Promise<{ item: PlanItem; live: Live } | null> {
  const format = version.format === "markdown" ? "markdown" : "html";
  const entry = typeof version.entry === "string" ? version.entry : null;
  const sourceEntry = typeof version.sourceEntry === "string" ? version.sourceEntry : null;
  const stem = directoryOf(kindOf(c.doc.data), fileName);
  // As layout.ts names the page, so a file it leaves out is named where it would have gone.
  const page = sourceEntry ?? (format === "markdown" ? "index.md" : entry ?? "index.html");
  const placed = new Map(layout.paths.map((x) => [x.rel, x.repoPath]));
  const placeOf = (rel: string) =>
    placed.get(rel) ?? (!layout.directory && rel === page ? joinRepo(c.doc.dir, fileName) : layout.root !== undefined ? joinRepo(layout.root, rel) : joinRepo(c.doc.dir, stem, rel));
  const path = layout.directory ? joinRepo(c.doc.dir, stem) : joinRepo(c.doc.dir, fileName);
  const byRel = new Map(files.map((f) => [f.rel, f]));
  const agreedAt = (repoPath: string, gitSha: string) => !!record && Object.hasOwn(record.paths, repoPath) && record.paths[repoPath] === gitSha;
  const gitOf: Record<string, Hashed> = {};
  const sources = new Map<string, Source>();
  const tooLarge: string[] = [];
  const credentials: string[] = [];
  const copies = new Map<string, string | null>();
  const planFiles: PlanFile[] = [];
  let refuse: PlanItem["refuse"] = c.folderName !== undefined ? { reason: "folder-name", detail: c.folderName } : undefined;
  // One document's record is a whole path per file and a key per file's bytes; past this it would not fit in the write-ahead record
  // with anything else, nor in Firestore's megabyte. A file too large to send is kept by no key.
  const keys = new Set(layout.paths.map(({ rel }) => byRel.get(rel)!).filter((f) => f.size === undefined || f.size <= MAX_FILE_BYTES).map(cacheKeyOf));
  if (!refuse && itemRecordBytes(layout.paths.map((x) => x.repoPath), keys, p.format) > maxItemRecordBytes(p.format)) refuse = { reason: "paths-too-long" };
  try {
    for (const { repoPath, rel } of layout.paths) {
      const f = byRel.get(rel)!;
      if (f.size !== undefined && f.size > MAX_FILE_BYTES) {
        tooLarge.push(repoPath);
        continue;
      }
      if (refuse?.reason === "folder-name" || refuse?.reason === "paths-too-long") {
        // Nothing of it goes: its paths are listed only so a clash with them is seen.
        planFiles.push({ repoPath, gitSha: "" });
        continue;
      }
      const cacheKey = cacheKeyOf(f);
      const key = hashKey(f);
      let hashed = cachedIn(record, cacheKey, p.format) ?? hashes.get(key, p.format);
      let size = f.size;
      if (!hashed) {
        // Past the reading's stop, with something kept already: the next pass carries on from here.
        if (hashes.computed > 0 && p.now() >= p.gatherStop) throw new HandOver();
        const bytes = await reader.bytes(f.key);
        size = f.size ?? bytes.length;
        if (size > MAX_FILE_BYTES) {
          tooLarge.push(repoPath);
          continue;
        }
        hashed = { gitSha: gitBlobSha(bytes, p.format), text: isUtf8Text(bytes) };
        await hashes.put(key, hashed);
      }
      const gitSha = hashed.gitSha;
      gitOf[cacheKey] = { gitSha, text: hashed.text };
      // Judged by where it lands, not by its name in the version: a page stored as index.md lands as agents.md for a title of "Agents".
      // One agreed at this very path was read when it went; any other is read now, whatever the cache says. Every one is read, not
      // just the first: .bikeshedignore may leave one out of what is sent, and any other still refuses the document (`leftAlone`).
      if ((!refuse || refuse.reason === "credential") && isAgentInstructions(repoPath) && !agreedAt(repoPath, gitSha) && credentialIn((await reader.bytes(f.key)).toString("utf8"))) {
        credentials.push(repoPath);
        refuse ??= { reason: "credential", detail: repoPath };
      }
      planFiles.push({ repoPath, gitSha, ...(size !== undefined ? { size } : {}) });
      sources.set(repoPath, { key: f.key, gitSha, text: hashed.text, ...(size !== undefined ? { size } : {}) });
    }
    // A loose page's copies are never sent, but what its version holds of each is weighed against what was agreed (`copyStates`).
    for (const [rel, repoPath] of layout.copyAt) {
      const f = byRel.get(rel)!;
      if (f.size !== undefined && f.size > MAX_FILE_BYTES) {
        copies.set(repoPath, null);
        continue;
      }
      let hashed = cachedIn(record, cacheKeyOf(f), p.format) ?? hashes.get(hashKey(f), p.format);
      if (!hashed) {
        if (hashes.computed > 0 && p.now() >= p.gatherStop) throw new HandOver();
        const bytes = await reader.bytes(f.key);
        hashed = { gitSha: gitBlobSha(bytes, p.format), text: isUtf8Text(bytes) };
        await hashes.put(hashKey(f), hashed);
      }
      gitOf[cacheKeyOf(f)] = { gitSha: hashed.gitSha, text: hashed.text };
      copies.set(repoPath, hashed.gitSha);
    }
  } catch (error) {
    if (!missing(error)) throw error;
    console.warn(`[github] outbound: a version's file is missing from Storage, ${c.doc.id}`);
    return null;
  }
  const named = layout.left.filter((l) => l.why === "name").map((l) => placeOf(l.rel));
  const left = [...tooLarge, ...named].sort(byString);
  const partial: PlanItem["partial"] = left.length > 0 ? { reason: tooLarge.length > 0 ? "too-large" : "name", files: left } : undefined;
  // A loose page writes every file it sends but its page, and never deletes one, nor one its record writes (lib/github/shown.ts).
  // One it moved with its page (`layoutFor`) is deleted where it was.
  const moved = new Set(layout.movedFrom ?? []);
  const keeps = record?.shown || layout.restored ? [...new Set([...planFiles.map((f) => f.repoPath).filter((x) => x !== path), ...keptBy(record).filter((x) => !moved.has(x))])].sort(byString) : [];
  const item: PlanItem = {
    docId: c.doc.id,
    root: c.root,
    folder: c.doc.folderId,
    state: "live",
    layout: { paths: planFiles },
    path,
    version: c.versionId,
    ...(refuse ? { refuse } : {}),
    ...(partial ? { partial } : {}),
    ...(keeps.length > 0 ? { keeps } : {}),
  };
  // Moved into another synced folder, its record there is a loose page's beside it; back from the Trash, it is one again, from the
  // base its marker kept, holding as copies what other records write (`layoutFor`).
  const shown =
    layout.restored && layout.root !== undefined
      ? { shown: { base: layout.root, copies: Object.fromEntries([...layout.restored].flatMap(([at, sha]) => { const agreed = sha ?? copies.get(at); return agreed ? [[at, agreed]] : []; }).sort(([a], [b]) => byString(a, b))) } }
      : record?.shown && record.root !== c.root && layout.root !== undefined
        ? { shown: { base: layout.root, copies: {} } }
        : record?.shown && layout.movedFrom && layout.root !== undefined
          ? // Its root moved with its page, and so did the files it writes: its base follows, and its copies stay where they are.
            { shown: { base: layout.root, copies: record.shown.copies } }
          : {};
  return { item, live: { docId: c.doc.id, root: c.root, kind: kindOf(c.doc.data), version, sources, gitOf, page: placeOf(page), credentials, copies, ...shown } };
}

// --- GitHub's side ------------------------------------------------------------------------

export const repoRoute = (conn: DocumentData) => `/repositories/${encodeURIComponent(String(conn.repoId))}`;

/**
 * The branch's head and the part of it beneath each of `paths`, read whole
 * (lib/github/branch.ts), as one map of every entry that is not a directory:
 * a blob of any mode, a link or a submodule each stands at its path, so
 * nothing is ever written over one, and which of the paths are folders there
 * as spelled, with each one's tree SHA. Nothing outside the paths is read,
 * but the root's .bikeshedignore (`readIgnore`). A branch GitHub doesn't have
 * pauses the connection `branch-gone`; a part too large to read whole
 * `tree-too-large`, a read GitHub refuses for good `read-refused`, and an
 * ignore file over 1 MiB, or one that costs more to match than a reading may
 * (lib/github/ignore.ts), `ignore-too-large`. Read whole, its ignore file
 * within the limits, a pause reading made is over, whatever is sent.
 *
 * `beside` are the paths the caller will ask the ignore file about that may
 * not be on the branch (`askedBeside`): they are matched here with the tree's,
 * so a budget that runs out does so before anything is written.
 */
export async function readBranch(s: Pick<Send, "p" | "conn" | "hooks">, api: GithubApi, paths: Iterable<string>, beside: Iterable<string> = []): Promise<Omit<BranchRead, "paths">> {
  const { p, conn } = s;
  const head = await readHead(api, conn.repoId, String(conn.branch));
  if (!head) throw new Paused("branch-gone");
  if (p.unmatchable === head.tree) throw new Paused("ignore-too-large");
  // How the repository names its objects, by its head's name. SHA-1 is what a connection is without a word; SHA-256 is kept on it.
  const format = gitFormatOf(head.sha);
  if (format !== null && format !== p.format) p.format = format;
  if (format === "sha256" && conn.objectFormat !== "sha256") {
    if (!(await patchConnection(p, { objectFormat: "sha256" }))) throw new LeaseLost();
    conn.objectFormat = "sha256";
  }
  const github = new Map<string, TreeEntry>();
  const folders = new Map<string, string>();
  const list = treeLister(api, conn.repoId);
  const wanted = [...paths];
  for (const [path, view] of await readMappingTrees(api, conn.repoId, head.tree, wanted, list)) {
    if (view.tree !== null) folders.set(path, view.tree);
    for (const [at, e] of view.entries) github.set(at, e);
  }
  // A mapping at the root read the file with the rest; any other walked from the root's plain listing, which this shares.
  const ignored = await readIgnore(p, api, conn, wanted.includes("") ? github.get(IGNORE_FILE) : await entryIn(list, head.tree, IGNORE_FILE), { head: head.tree, tree: github.keys(), beside });
  if (conn.state === "paused" && READ_PAUSES.includes(String(conn.reason))) {
    if (!(await patchConnection(p, unpaused(conn)))) throw new LeaseLost();
    Object.assign(conn, { state: "active" });
    delete conn.reason;
    delete conn.triedAt;
    await s.hooks.refreshRoots();
  }
  return { head, github, folders, ignored };
}

/**
 * What the root's .bikeshedignore, `entry`, leaves alone (lib/github/ignore.ts).
 * None, or a link or a submodule, which git doesn't follow for an ignore file
 * either, leaves nothing alone. One GitHub lists, or serves, at over 1 MiB
 * pauses the connection `ignore-too-large`, since what it would leave alone
 * can't then be known, and a read GitHub refuses for good `read-refused`. Its
 * bytes are read with GitHub's raw media type once a pass by its git SHA.
 *
 * It is matched here against every path of the `tree` as read and every one
 * known to be asked `beside` it. One that costs more than its budget pauses
 * the connection the same way, here, before anything is written. A path
 * nobody knew of until later has a budget too, and running out then throws
 * the same pause, never an answer.
 */
async function readIgnore(
  p: SendPass,
  api: GithubApi,
  conn: DocumentData,
  entry: TreeEntry | undefined,
  reading: { head: string; tree: Iterable<string>; beside: Iterable<string> },
): Promise<(path: string, dir: boolean) => boolean> {
  if (!entry || entry.type !== "blob" || !IMPORTED_MODES.includes(entry.mode)) return () => false;
  if (entry.size !== undefined && entry.size > IGNORE_MAX_BYTES) throw new Paused("ignore-too-large");
  let rules = p.ignores?.get(entry.sha);
  if (!rules) {
    let bytes: Buffer;
    try {
      bytes = await api.raw(`${repoRoute(conn)}/git/blobs/${encodeURIComponent(entry.sha)}`, { maxBytes: IGNORE_MAX_BYTES });
    } catch (error) {
      if (error instanceof GithubError && error.tooLarge) throw new Paused("ignore-too-large");
      if (refused(error)) throw new Paused("read-refused", error.status);
      throw error;
    }
    rules = parseIgnore(bytes.toString("utf8"));
    (p.ignores ??= new Map()).set(entry.sha, rules);
  }
  const over = () => {
    p.unmatchable = reading.head;
    return new Paused("ignore-too-large");
  };
  return ignoring(rules, { tree: reading.tree, beside: reading.beside, over });
}

/**
 * The paths a pass will ask the ignore file about whatever is on the branch:
 * every one a record names, and where each listed document goes.
 */
export function* askedBeside(records: ReadonlyMap<string, ItemRecord>, docs: Iterable<Pick<ListedDoc, "dir" | "data">>): Generator<string> {
  for (const rec of records.values()) {
    yield* Object.keys(rec.paths);
    yield* Object.keys(rec.shown?.copies ?? {});
    for (const at of [rec.path, rec.moved, rec.followed]) if (at !== undefined && at !== "") yield at;
  }
  for (const d of docs) if (typeof d.data.fileName === "string" && d.data.fileName !== "") yield joinRepo(d.dir, d.data.fileName);
}

/** The same for a send's own plan: its records', and every file its items would write. */
function* askedBySend(g: Gathered): Generator<string> {
  yield* askedBeside(g.records, []);
  for (const it of g.items) {
    if (it.path !== undefined && it.path !== "") yield it.path;
    for (const f of it.layout?.paths ?? []) yield f.repoPath;
  }
}

/**
 * Whether the branch writes conventional subjects, read from its last 30 and
 * kept on the connection for a day, under the lease. A list GitHub refuses
 * for good reads as not conventional, kept a day as well, so it is not asked
 * on every commit.
 */
export async function conventional(s: Send, api: GithubApi, repo: string, branch: string): Promise<boolean> {
  const now = s.p.now();
  const kept = s.conn.conventional as { prefix?: unknown; at?: unknown } | undefined;
  const keptAt = millisOf(kept?.at);
  if (typeof kept?.prefix === "boolean" && keptAt !== null && keptAt <= now && now - keptAt < CONVENTIONAL_MS) return kept.prefix;
  let prefix: boolean;
  try {
    const list: unknown = await api.get(`${repo}/commits?sha=${encodeURIComponent(branch)}&per_page=30`);
    const subjects = (Array.isArray(list) ? list : []).slice(0, 30).map((c) => String((c as { commit?: { message?: unknown } })?.commit?.message ?? "").split("\n")[0]);
    prefix = usesConventional(subjects);
  } catch (error) {
    if (!refused(error)) throw error;
    prefix = false;
  }
  const reading = { prefix, at: Timestamp.fromMillis(now) };
  if (!(await patchConnection(s.p, { conventional: reading }))) throw new LeaseLost();
  s.conn.conventional = reading;
  return prefix;
}

// --- One loop's commit -----------------------------------------------------------------------

interface Loop {
  writes: PlanWrite[];
  /** Items whose records and status this loop settles: those in the commit, and those that need none. */
  applied: Set<string>;
  /** Items in the commit. */
  committed: Set<string>;
  /** Some group waits for the next loop. */
  deferred: boolean;
  /** The bytes the commit sends as blobs, by the plan: what makes a loop take minutes. */
  blobBytes: number;
}

/** The file an item would send at a path, from whichever of a write's owners holds it. */
function sourceOf(w: PlanWrite, g: Gathered): Source | undefined {
  for (const o of w.owners) {
    const src = g.live.get(o)?.sources.get(w.repoPath);
    if (src && src.gitSha === w.gitSha) return src;
  }
  return undefined;
}

/**
 * What the connection keeps of the units of new files it refused
 * (`refusedUnits`, lib/github/ingest.ts), by `storedBytes`, read as it is
 * now, since ingest may have added to it in this very loop: the write-ahead
 * record goes on the connection beside it, which Firestore keeps to 1 MiB.
 */
async function refusedWeight(p: SendPass): Promise<number> {
  const units = (await connectionRef(p.db, p.connId).get()).data()?.refusedUnits;
  return units === undefined || units === null ? 0 : storedBytes(units);
}

/** How many documents one commit moves before nobody is looked up: more at once is a folder's rename or move, which their own logs don't tell. */
const MOVERS_READ = 50;
/** How much of a document's log is read to find its move. */
const MOVE_EVENTS_READ = 20;

/**
 * Who renamed a document's file or moved it, for a commit that only moves
 * it from `was` to `now`: whoever the newest event in its change log of the
 * kind this move is names, a rename when its name changed and a move when the
 * directory it is in did, when that event is the one that put it there, a
 * rename to the name it has now or a move to the folder it is in. It may be
 * older than its record: a pass that took GitHub's edit in meanwhile agreed
 * the record without the move; but a move older than the record gives way to
 * a folder above it renamed or moved after it, since that one may have been
 * sent long ago. One that followed GitHub names nobody, since
 * GitHub's move is never sent. A directory that changed and no move in its
 * log is a folder above it renamed or moved: whoever did that last, after its
 * record, by the folder's `placedBy` (`placerOf`). Otherwise nobody is named:
 * the log says less than that.
 */
async function moverOf(db: Firestore, docId: string, record: ItemRecord, data: DocumentData | undefined, places: { was: string; now: string }, folders: FolderReads): Promise<string | null> {
  const since = record.at instanceof Timestamp ? record.at.toMillis() : null;
  if (since === null || !data) return null;
  const nameOf = (p: string) => p.slice(p.lastIndexOf("/") + 1);
  const renamed = nameOf(places.was) !== nameOf(places.now);
  const moved = dirOf(places.was) !== dirOf(places.now);
  const log = await docRef(db, asDocId(docId)).collection("events").orderBy("at", "desc").limit(MOVE_EVENTS_READ).get();
  for (const snap of log.docs) {
    const e = snap.data() as { type?: unknown; at?: unknown; actor?: { uid?: unknown; channel?: unknown } | null; data?: { to?: unknown } };
    if (!(e.at instanceof Timestamp)) return null;
    if (!((e.type === "file.renamed" && renamed) || (e.type === "doc.moved" && moved))) continue;
    if (e.data?.to !== (e.type === "file.renamed" ? data.fileName : data.folderId)) return null;
    if (e.actor?.channel === "github") return null;
    const uid = typeof e.actor?.uid === "string" && e.actor.uid !== "" ? e.actor.uid : null;
    // A move older than the record may have been sent long ago: a folder above renamed or moved since is the newer cause.
    if (e.type === "doc.moved" && e.at.toMillis() <= since) return (await placerOf(data, since, folders)) ?? uid;
    return uid;
  }
  return moved ? placerOf(data, since, folders) : null;
}

/** Folders read for `placerOf`, by id, once a commit. */
type FolderReads = { db: Firestore; read: Map<string, DocumentData | undefined> };

/**
 * Whoever renamed or moved, in Bikeshed, the folder a document is in or one
 * above it, the newest of them after `since`, by each folder's `placedBy`
 * (lib/management.ts): a folder renamed moves every document beneath it,
 * none of which logs it.
 */
async function placerOf(data: DocumentData, since: number, folders: FolderReads): Promise<string | null> {
  const folderId = typeof data.folderId === "string" && data.folderId !== "" ? data.folderId : null;
  if (folderId === null) return null;
  const read = async (ids: string[]) => {
    const missing = ids.filter((id) => !folders.read.has(id));
    if (missing.length === 0) return;
    const snaps = await folders.db.getAll(...missing.map((id) => folders.db.collection("folders").doc(id)));
    snaps.forEach((s, i) => folders.read.set(missing[i], s.data()));
  };
  await read([folderId]);
  const ancestors = folders.read.get(folderId)?.ancestors;
  const above = Array.isArray(ancestors) ? ancestors.filter((a): a is string => typeof a === "string" && a !== "") : [];
  await read(above);
  let best: { uid: string; at: number } | null = null;
  for (const id of [folderId, ...above]) {
    const placed = folders.read.get(id)?.placedBy as { uid?: unknown; at?: unknown } | undefined;
    if (!placed || typeof placed.uid !== "string" || placed.uid === "" || !(placed.at instanceof Timestamp)) continue;
    const at = placed.at.toMillis();
    if (at > since && (best === null || at > best.at)) best = { uid: placed.uid, at };
  }
  return best?.uid ?? null;
}

/**
 * This loop's commit: whole groups (`commitGroups`), in order, each taken
 * while the commit stays within 300 paths, 20 MiB of text that may go inline
 * and 200 MiB of blobs, every binary file and every text file over 512 KiB
 * counted, and a file the branch already has counting for nothing; and while
 * the records of the documents it carries hold 4,000 entries and 512 KiB
 * between them, their main paths and a loose page's `shown` counted too,
 * since the write-ahead record names every one, and `reserved`, what the
 * connection keeps beside it of the units it refused (`refusedUnits`), with
 * them, since the write-ahead record is written on the connection.
 * Groups are taken smallest first, by the bytes they send, then in their own
 * order, so a few pages are on GitHub in the first commit rather than waiting
 * behind a document of hundreds of pictures.
 * The first group always goes, however large; whatever doesn't fit waits for
 * the next loop. A group with no writes needs no commit, and is
 * settled with this one.
 */
function pack(plan: Plan, g: Gathered, onHead: Set<string>, reserved: number, format: GitFormat): Loop {
  const groups = commitGroups(plan);
  const groupOf = new Map<string, number>();
  groups.forEach((group, i) => group.forEach((d) => groupOf.set(d, i)));
  const writesOf = new Map<number, PlanWrite[]>();
  for (const w of plan.writes) {
    const i = groupOf.get(w.owners[0])!;
    writesOf.set(i, [...(writesOf.get(i) ?? []), w]);
  }
  /**
   * What a write sends, from the plan and what was worked out about each
   * file, never from what this pass happened to upload, so consecutive
   * passes choose the same groups: nothing for a delete or a file the branch
   * has, text of 512 KiB or less inline, anything else as a blob.
   */
  const sent = (w: PlanWrite): { inline: number; blob: number } => {
    if (w.gitSha === null || onHead.has(w.gitSha)) return { inline: 0, blob: 0 };
    const src = sourceOf(w, g);
    const size = src?.size ?? 0;
    return src?.text === true && size <= INLINE_FILE_BYTES ? { inline: size, blob: 0 } : { inline: 0, blob: size };
  };
  /** The paths a document's record will hold once this commit lands, which the write-ahead record names: none for one held or refused, whose record stays. */
  const pathsOf = (d: string): string[] => {
    const planned = plan.items[d];
    return planned && !keepsRecord(planned) ? Object.keys(planned.paths) : [];
  };
  /** Its main path, which the write-ahead record names beside them: as long as its file's own, for a document that is one file. */
  const mainOf = (d: string): string[] => (pathsOf(d).length > 0 ? [plan.items[d].path] : []);
  /** A loose page's `shown`, which the write-ahead record carries beside its paths, every copy it holds named in it (ruling 4b-R58). */
  const shownOf = (d: string): number => {
    if (pathsOf(d).length === 0) return 0;
    const shown = g.live.get(d)?.shown ?? g.records.get(d)?.shown;
    return shown ? storedBytes(shown) : 0;
  };
  const loop: Loop = { writes: [], applied: new Set(), committed: new Set(), deferred: false, blobBytes: 0 };
  let inline = 0;
  let blobBytes = 0;
  let recordEntries = 0;
  let recordWeight = reserved;
  const weighed = groups.map((group, i) => {
    const sizes = (writesOf.get(i) ?? []).map(sent);
    return { group, i, sizes, bytes: sizes.reduce((n, x) => n + x.inline + x.blob, 0) };
  });
  weighed.sort((a, b) => a.bytes - b.bytes || a.i - b.i);
  weighed.forEach(({ group, i, sizes }) => {
    const writes = writesOf.get(i) ?? [];
    if (writes.length > 0) {
      const text = sizes.reduce((n, x) => n + x.inline, 0);
      const blob = sizes.reduce((n, x) => n + x.blob, 0);
      const groupPaths = group.flatMap(pathsOf);
      const entries = groupPaths.length;
      const weight = recordBytes(groupPaths, format) + recordBytes(group.flatMap(mainOf), format) + group.reduce((n, d) => n + shownOf(d), 0);
      // A budget a group adds nothing to never keeps it out, even behind a lone group larger than the budget.
      const full =
        loop.writes.length + writes.length > MAX_PATHS ||
        (text > 0 && inline + text > MAX_INLINE_BYTES) ||
        (blob > 0 && blobBytes + blob > MAX_COMMIT_BLOB_BYTES) ||
        (entries > 0 && (recordEntries + entries > MAX_COMMIT_RECORD_ENTRIES || recordWeight + weight > MAX_COMMIT_RECORD_BYTES));
      if (loop.writes.length > 0 && full) {
        loop.deferred = true;
        return;
      }
      loop.writes.push(...writes);
      inline += text;
      blobBytes += blob;
      recordEntries += entries;
      recordWeight += weight;
      for (const d of group) loop.committed.add(d);
    }
    for (const d of group) if (plan.items[d]) loop.applied.add(d);
  });
  loop.writes.sort((a, b) => byString(a.repoPath, b.repoPath));
  loop.blobBytes = blobBytes;
  return loop;
}

/** What each committed document's line says, and the subject's note and place. */
async function describe(s: Send, g: Gathered, plan: Plan, loop: Loop, github: Map<string, unknown>, prefix: boolean): Promise<string> {
  const carried = [...new Set(loop.writes.flatMap((w) => w.owners))].filter((d) => plan.items[d]).sort(byString);
  const lines: { docId: string; path: string; what: string; uid: string | null; addedTo?: string; was?: string }[] = [];
  const moved: typeof lines = [];
  let updated: string | null = null;
  for (const docId of carried) {
    const planned = plan.items[docId];
    const old = g.records.get(docId);
    const live = g.live.get(docId);
    const hadPaths = old ? Object.keys(old.paths) : [];
    const publisher = (live?.version.publishedBy as { uid?: unknown } | undefined)?.uid;
    // A document somebody else listed here is theirs to answer for on GitHub, whoever wrote it: only they are named (ruling R48).
    const placed = g.placed.get(docId);
    const who = (uid: unknown): { uid: string | null; addedTo?: string } =>
      placed ? { uid: placed.by, addedTo: placed.folder } : { uid: typeof uid === "string" && uid !== "" ? uid : null };
    if (hadPaths.length === 0) {
      lines.push({ docId, path: planned.path, what: "added", ...who(publisher) });
    } else if (!live || Object.keys(planned.paths).length === 0) {
      const trashedBy = (g.listed.get(docId)?.trashed as { by?: unknown } | undefined)?.by;
      // The file that went: its own path, or where GitHub had moved it, which its record named (ruling R60).
      const went = loop.writes.filter((w) => w.gitSha === null && w.owners.includes(docId)).map((w) => w.repoPath);
      const path = went.length === 0 || went.some((p) => p === planned.path || p.startsWith(`${planned.path}/`)) ? planned.path : mainPath(went);
      // Named by its record: the folder it was sent from and whoever added it there, never the folder it is listed in now nor
      // whoever listed it there, who may be somebody else, or another connection's (ruling R77). One sent from home is named as
      // any document is.
      const from = old?.by !== undefined && old.path !== undefined ? folderNameAt(g, dirOf(old.path)) : undefined;
      if (old?.by !== undefined && from !== undefined) lines.push({ docId, path, what: "removed", uid: old.by, addedTo: from });
      else lines.push({ docId, path, what: "removed", uid: typeof trashedBy === "string" && trashedBy !== "" ? trashedBy : null });
    } else {
      const was = old!.path ?? mainPath(hadPaths);
      const newVersion = old!.version !== planned.version;
      if (newVersion) updated = docId;
      if (was !== planned.path) {
        const line = { docId, path: planned.path, was, what: newVersion ? `moved from ${was} and updated` : `moved from ${was}`, ...who(newVersion ? publisher : null) };
        lines.push(line);
        if (!newVersion && !placed) moved.push(line);
      } else lines.push({ docId, path: planned.path, what: "updated", ...who(publisher) });
    }
  }
  if (moved.length <= MOVERS_READ) {
    const folders: FolderReads = { db: s.p.db, read: new Map() };
    for (const l of moved) l.uid = await moverOf(s.p.db, l.docId, g.records.get(l.docId)!, g.listed.get(l.docId), { was: l.was ?? l.path, now: l.path }, folders);
  }
  const names = new Map<string, string>();
  for (const uid of new Set(lines.map((l) => l.uid).filter((u): u is string => u !== null))) {
    const profile = await s.p.db.collection("profiles").doc(uid).get();
    names.set(uid, displayName(profile.data()?.name));
  }
  const docs: DocLine[] = lines.map((l) => ({ path: l.path, what: l.what, by: l.uid ? names.get(l.uid) ?? SOMEONE : SOMEONE, ...(l.addedTo !== undefined ? { addedTo: l.addedTo } : {}) }));
  const note = carried.length === 1 && updated !== null ? g.live.get(updated)?.version.note : undefined;
  const roots = new Set(carried.map((d) => plan.items[d].root));
  const only = roots.size === 1 ? g.roots.get([...roots][0]) ?? "" : "";
  return commitMessage({
    changes: changesOf(loop.writes, (path) => github.has(path)),
    docs,
    ...(typeof note === "string" && note.trim() !== "" ? { note } : {}),
    where: only !== "" ? only : "the repository",
    prefix,
  });
}

/**
 * An item's record after this loop, or null for none, or undefined when it stays as it is. One agreed at `commit` keeps the head its
 * mapping compares from, when that is another (`bases`, `overOf`); one agreed where it was keeps what it had. Every one keeps its
 * pull request (`pr`): one that would go keeps it alone, naming no file, for the pulls step to find (lib/github/pulls.ts).
 */
function nextRecord(docId: string, plan: Plan, g: Gathered, commit: string, now: Timestamp, bases: ReadonlyMap<string, string | undefined>): ItemRecord | null | undefined {
  const planned = plan.items[docId];
  const old = g.records.get(docId);
  const gitOf = g.live.get(docId)?.gitOf;
  if (keepsRecord(planned)) {
    // What was agreed stays; only the cache moves, and only on a record there already is.
    if (!old || !gitOf || sameGitOf(old.gitOf ?? {}, gitOf)) return undefined;
    return { ...old, gitOf };
  }
  if (Object.keys(planned.paths).length === 0) {
    if (!old) return undefined;
    if (!old.pr) return null;
    const kept: ItemRecord = { root: old.root, ...(old.path !== undefined ? { path: old.path } : {}), paths: {}, version: null, gitOf: {}, pr: old.pr };
    return Object.keys(old.paths).length === 0 && old.version === null ? undefined : kept;
  }
  const by = g.placed.get(docId)?.by ?? undefined;
  const changed =
    !old || old.root !== planned.root || old.path !== planned.path || old.version !== planned.version || !sameMap(old.paths, planned.paths) || old.by !== by;
  // A loose page's `shown` as the pass agrees it (`withCopies`, `laidOut`): its base moves within its folder only with its page's root.
  const shown = g.live.get(docId)?.shown ?? old?.shown;
  const next: ItemRecord = {
    root: planned.root,
    path: planned.path,
    paths: planned.paths,
    version: planned.version,
    commit: changed ? commit : old!.commit ?? commit,
    at: changed ? now : old!.at ?? now,
    gitOf: gitOf ?? old?.gitOf ?? {},
    ...(by ? { by } : {}),
    ...(shown ? { shown } : {}),
    ...(changed ? overOf(bases, planned.root, commit) : old!.over !== undefined ? { over: old!.over } : {}),
    ...(old?.pr ? { pr: old.pr } : {}),
  };
  if (!changed && sameGitOf(old!.gitOf ?? {}, next.gitOf ?? {}) && sameJson(old!.shown ?? null, next.shown ?? null)) return undefined;
  return next;
}

/** A connection patch that ends a pause sending made, when there is one. */
const unpaused = (conn: DocumentData): Record<string, unknown> =>
  conn.state === "paused" && typeof conn.reason === "string" && Object.hasOwn(SEND_PAUSES, conn.reason) ? { state: "active", reason: DELETE, triedAt: DELETE } : {};

/**
 * A landed push's connection patch, which a loop that finds nothing to write
 * and a write-ahead record found on the branch make too: it ends a pause
 * sending made, and clears the note of when remembered blobs were last
 * forgotten, paused or not: the branch holds what was agreed, so what is
 * remembered is sound again.
 */
const landed = (conn: DocumentData): Record<string, unknown> => ({ ...unpaused(conn), ...(conn.blobsForgottenAt !== undefined ? { blobsForgottenAt: DELETE } : {}) });

/**
 * About what Firestore counts a value as weighing: a string its UTF-8 bytes
 * and one, a number or a time eight, a boolean or null one, a map each key's
 * bytes and one with its value, a list its values. Close enough to keep a
 * write well inside a limit.
 */
export function storedBytes(v: unknown): number {
  if (v === null || v === undefined || typeof v === "boolean") return 1;
  if (typeof v === "string") return Buffer.byteLength(v) + 1;
  if (typeof v === "number" || v instanceof Timestamp) return 8;
  if (Array.isArray(v)) return v.reduce((n: number, x: unknown) => n + storedBytes(x), 0);
  if (typeof v === "object") return Object.entries(v as Record<string, unknown>).reduce((n, [k, x]) => n + Buffer.byteLength(k) + 1 + storedBytes(x), 0);
  return 8;
}

/**
 * Records to write, cut into transactions of at most 200 that each weigh at
 * most 4 MiB by `storedBytes`, in order; a record heavier than that alone
 * goes alone. Never an empty list: a write with nothing to record still
 * changes the connection.
 */
export function recordChunks<T extends [string, unknown]>(changes: T[]): T[][] {
  const chunks: T[][] = [];
  let bytes = 0;
  for (const change of changes) {
    const weight = storedBytes(change[1]) + Buffer.byteLength(change[0]) + 128;
    const last = chunks[chunks.length - 1];
    if (last && last.length < RECORD_CHUNK && bytes + weight <= RECORD_CHUNK_BYTES) {
      last.push(change);
      bytes += weight;
    } else {
      chunks.push([change]);
      bytes = weight;
    }
  }
  if (chunks.length === 0) chunks.push([]);
  return chunks;
}

/**
 * Write records, in transactions that each check the lease first, the last
 * also changing the connection as `conn` says. False when the lease was lost:
 * whoever holds it now settles the write-ahead record. Answers whether a
 * pause sending made was ended.
 */
async function writeRecords(
  p: SendPass,
  changes: [string, ItemRecord | null][],
  conn: (had: DocumentData) => Record<string, unknown>,
): Promise<{ ours: boolean; cleared: boolean }> {
  const connRef = connectionRef(p.db, p.connId);
  const items = connRef.collection("items");
  const chunks = recordChunks(changes);
  let cleared = false;
  for (let i = 0; i < chunks.length; i++) {
    const last = i === chunks.length - 1;
    const kept = await p.db.runTransaction(async (tx) => {
      const snap = await tx.get(connRef);
      if (!snap.exists || !ours(p, snap.data()?.lease)) return false;
      for (const [docId, record] of chunks[i]) {
        if (record === null) tx.delete(items.doc(docId));
        else tx.set(items.doc(docId), record);
      }
      if (last) {
        const had = snap.data() ?? {};
        const patch = conn(had);
        cleared = "triedAt" in patch;
        if (Object.keys(patch).length > 0) tx.update(connRef, patch);
      }
      return true;
    });
    if (!kept) return { ours: false, cleared: false };
  }
  return { ours: true, cleared };
}

/** The reasons whose detail names something a person can act on; a name-clash's is another document's id, which is never written. */
const DETAILED: readonly string[] = [
  "changed-on-github",
  "taken-on-github",
  "credential",
  "too-large",
  "name",
  "folder-name",
  "paths-too-long",
  // The files .bikeshedignore leaves out of a document sent in part (ruling 4b-R15); a document refused for it names none.
  "ignored",
  // A loose page's copies Bikeshed changed, which stay in Bikeshed while another page writes them (lib/github/shown.ts).
  "shared-file",
  // The paused folder a document waits for, by its path on the branch (ruling R70).
  "folder-paused",
  // What ingest's holds name (lib/github/ingest.ts): the files of GitHub's change, the one at fault, or GitHub's new place.
  "editing",
  "suggestion",
  "accepted",
  "expired",
  "no-access",
  "credential-on-github",
  "too-large-on-github",
  "lfs-on-github",
  "link-on-github",
  "page-gone-on-github",
  "moved-on-github",
  "move-refused-on-github",
  "invalid-on-github",
  "unreadable-on-github",
];
/** How many entries a status's detail holds, and how long each is. */
const DETAIL_ENTRIES = 5;
const DETAIL_LENGTH = 300;

/** What a planned item's status says in `detail`: its paths or names, cut to what a banner can show; none for a reason that names no file. */
function detailOf(planned: Pick<PlannedItem, "reason" | "detail">): string[] {
  if (planned.reason === undefined || !DETAILED.includes(planned.reason) || !planned.detail) return [];
  return cutDetail(planned.detail);
}

/** A detail cut to what a banner can show. */
const cutDetail = (detail: readonly string[]): string[] => detail.slice(0, DETAIL_ENTRIES).map((d) => [...d].slice(0, DETAIL_LENGTH).join(""));

/**
 * The one path of where GitHub has a document that decides its words (app/src/workspace/sync.ts `itemWords`): one GitHub has at
 * its own place, its path or inside it, which keeps them "changed", else the first, where GitHub moved it, which they name.
 */
const decidingPath = (path: string, there: readonly string[]): string | undefined => there.find((p) => p === path || p.startsWith(`${path}/`)) ?? there[0];

/**
 * Where a planned item's status says GitHub has it (`there`): only where the plan says, for a reason that says so or a hold whose
 * record keeps GitHub's place (lib/github/outbound.ts `THERE_REASONS`), `[]` when GitHub removed it whole, and none for any other,
 * so a status never keeps one its hold no longer has (ruling 5a-R57). At most as many entries as its detail, but the one that
 * decides its words (`decidingPath`) is always among them, and whole: cut away, or shortened, a document changed in place would read
 * as renamed, and one renamed as removed. Any other entry over 300 characters is left out rather than shortened, since a shortened
 * path is one GitHub doesn't have.
 */
export function thereOf(planned: Pick<PlannedItem, "there" | "path">): string[] | undefined {
  if (!planned.there) return undefined;
  const decides = decidingPath(planned.path, planned.there);
  if (decides === undefined) return [];
  const rest = planned.there.filter((p) => p !== decides && [...p].length <= DETAIL_LENGTH).slice(0, DETAIL_ENTRIES - 1);
  return [decides, ...rest].sort(byString);
}

/** Deep equality of plain JSON, whatever order a map's keys come back in. */
export function sameJson(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false;
  const x = a as Record<string, unknown>;
  const y = b as Record<string, unknown>;
  const keys = Object.keys(x);
  return keys.length === Object.keys(y).length && keys.every((k) => Object.hasOwn(y, k) && sameJson(x[k], y[k]));
}

/**
 * Every field of a document's status: a conflict's pull request's number among them (`pr`), where GitHub has it (`there`), and how
 * its record has it on GitHub (`shape`).
 */
const STATUS_FIELDS = ["state", "reason", "path", "detail", "there", "shape", "version", "at", "pr"];

/**
 * How a planned item's record has it on GitHub once this pass agrees it (`recordShape`), which its status says (`shape`), so the app
 * never guesses a directory from its name: a template or a design named `notes.md` is a directory. Held or refused, its record is
 * the one it had; otherwise the plan's. None with no record, or one that names no file.
 */
const shapeOfPlanned = (planned: PlannedItem, had: ItemRecord | undefined): "file" | "directory" | undefined => recordShape(keepsRecord(planned) ? had : planned);

/**
 * Each document's status, written where it changed, in transactions that
 * each check the lease. Only a document found in a connected tree or one
 * that was and is gone from it, that still carries this connection's marker,
 * is written: one that went to another connection's is not touched (O3). A
 * document gone from the tree with nothing left on GitHub loses its status
 * and keeps its marker; one the walk did not list at all, a subfolder's
 * trashed with it for instance, is read by id under the lease to the same
 * end (M-7), and never gets a status. A document's first record also writes
 * `sent`, which no clear removes: the Trash says "Removed from GitHub" only of
 * what reached it. Never moves `updatedAt`. A document
 * whose record, as the tree's listing read it moments ago, needs nothing is
 * not read again: should it have changed since, the next pass sees it.
 */
async function writeStatuses(s: Send, g: Gathered, plan: Plan, ids: string[]): Promise<boolean> {
  const { p } = s;
  const connRef = connectionRef(p.db, p.connId);
  const now = Timestamp.fromMillis(p.now());
  /** What a document's status needs, judged on its record: to be cleared, to be set, or nothing. */
  const needs = (id: string, data: DocumentData | undefined): "clear" | "set" | null => {
    const marker = markerOf(data);
    if (!data || !marker || marker.conn !== p.connId) return null;
    const planned = plan.items[id];
    const had = (data.sync ?? {}) as Record<string, unknown>;
    const clears = STATUS_FIELDS.some((k) => k in had) ? "clear" : null;
    // Its first record says it was sent, once, for the Trash's words: a document synced before that is said at its next pass.
    const unsaid = typeof planned.version === "string" && planned.version !== "" && had.sent !== true;
    // Not in the tree any more, as far as the walk could say: whatever it planned, nothing of it is on GitHub to speak of.
    if (!g.listed.has(id)) return clears;
    // Gone from the tree, in the Trash for instance, with its files gone from the branch: there is nothing left to say. One GitHub
    // changed since is held, and keeps saying so: its files stay on GitHub until someone decides, which its status is for.
    if (g.gone.has(id) && planned.state === "synced") return clears;
    const detail = detailOf(planned);
    // A loose page's marker keeps its record's base, set where the send first sets or moves it (ruling 4b-R47).
    const base = baseOf(id);
    const unbased = base !== undefined && had.base !== base;
    // A status written before `there` was carried has none, and is written again once its reason says where GitHub has it; so is
    // one written before `shape` was.
    const placed = sameJson(had.there, thereOf(planned)) && had.shape === shapeOfPlanned(planned, g.records.get(id));
    return !unsaid && !unbased && placed && had.state === planned.state && had.reason === planned.reason && had.path === planned.path && had.version === (planned.version ?? undefined) && had.pr === planned.pr && sameJson(had.detail ?? [], detail) ? null : "set";
  };
  /** The base a loose page's record keeps once this pass agrees it, or none. */
  const baseOf = (id: string): string | undefined => (g.live.get(id)?.shown ?? g.records.get(id)?.shown)?.base;
  const targets = ids.filter((d) => plan.items[d] && (g.listed.has(d) ? needs(d, g.listed.get(d)) !== null : g.gone.has(d))).sort(byString);
  for (let i = 0; i < targets.length; i += STATUS_CHUNK) {
    const chunk = targets.slice(i, i + STATUS_CHUNK);
    const kept = await p.db.runTransaction(async (tx) => {
      const c = await tx.get(connRef);
      if (!c.exists || !ours(p, c.data()?.lease)) return false;
      const snaps: DocumentSnapshot[] = [];
      for (const id of chunk) snaps.push(await tx.get(docRef(p.db, asDocId(id))));
      chunk.forEach((id, j) => {
        const need = needs(id, snaps[j].data());
        if (need === "clear") {
          // What had reached GitHub keeps saying so, though its status goes: the Trash's line is for it alone.
          const had = (snaps[j].data()?.sync ?? {}) as Record<string, unknown>;
          const sent = had.sent === true || (typeof had.version === "string" && had.version !== "");
          tx.set(snaps[j].ref, { sync: { ...Object.fromEntries(STATUS_FIELDS.map((k) => [k, DELETE])), ...(sent ? { sent: true } : {}) } }, { merge: true });
        }
        else if (need === "set") {
          const planned = plan.items[id];
          const detail = detailOf(planned);
          const there = thereOf(planned);
          const shape = shapeOfPlanned(planned, g.records.get(id));
          const base = baseOf(id);
          tx.set(
            snaps[j].ref,
            {
              sync: {
                state: planned.state,
                reason: planned.reason ?? DELETE,
                path: planned.path,
                detail: detail.length > 0 ? detail : DELETE,
                there: there ?? DELETE,
                shape: shape ?? DELETE,
                version: planned.version ?? DELETE,
                pr: planned.pr ?? DELETE,
                at: now,
                ...(planned.version ? { sent: true } : {}),
                ...(base !== undefined ? { base } : {}),
              },
            },
            { merge: true },
          );
        }
      });
      return true;
    });
    if (!kept) return false;
  }
  return true;
}

/**
 * Each listed folder's README pointer (`folders/{id}.readme`), written where it changed, in transactions that each check the lease,
 * and only while the folder still carries the marker of the mapping that listed it: one that left the tree since is never given one,
 * nor one outside every tree (O2, O3). Pointing at none deletes the field. Never moves `updatedAt`, and changes nothing the folder
 * trigger looks at, so writing one never asks for another pass (endpoints/triggers.ts `githubFolderWrites`). A folder whose pointer
 * is as it should be is not read again: should it have changed since, the next pass sees it.
 */
async function writeReadmes(p: SendPass, pointers: readonly ReadmePointer[]): Promise<boolean> {
  const changed = pointers.filter((x) => x.had !== x.want).sort((a, b) => byString(a.folderId, b.folderId));
  const connRef = connectionRef(p.db, p.connId);
  for (let i = 0; i < changed.length; i += STATUS_CHUNK) {
    const chunk = changed.slice(i, i + STATUS_CHUNK);
    const kept = await p.db.runTransaction(async (tx) => {
      const c = await tx.get(connRef);
      if (!c.exists || !ours(p, c.data()?.lease)) return false;
      const snaps: DocumentSnapshot[] = [];
      for (const x of chunk) snaps.push(await tx.get(p.db.collection("folders").doc(x.folderId)));
      chunk.forEach((x, j) => {
        const data = snaps[j].data();
        const marker = markerOf(data);
        if (!data || marker?.conn !== p.connId || marker.root !== x.root) return;
        if (x.want === undefined ? !Object.hasOwn(data, "readme") : data.readme === x.want) return;
        tx.set(snaps[j].ref, { readme: x.want ?? DELETE }, { merge: true });
      });
      return true;
    });
    if (!kept) return false;
  }
  return true;
}

/**
 * One entry of a mapping's attention list: the document, how it stands, its path, and what its reason names, cut as its own
 * status's `detail` is, so the manage view names the file or folder at fault and never only the document's path, and where
 * GitHub has it (`attentionThere`), with beside it the shape its record has it in (`shapeOfPlanned`), by which the app tells a
 * directory named like a page, `notes.md`, from a page, as its status's `shape` does. A page that doesn't come in has no
 * document: its entry names its folder instead, and what its own reason names.
 */
export function attentionEntry(
  a: Attention,
  planned: Pick<PlannedItem, "reason" | "detail" | "pr" | "there"> | undefined,
  shape?: "file" | "directory",
): { docId?: string; state: string; reason: string; path: string; detail?: string[]; there?: string[]; shape?: "file" | "directory"; folder?: string; pr?: number } {
  if (a.docId === undefined) {
    const detail = cutDetail(a.detail ?? []);
    return { state: a.state, reason: a.reason, path: a.path, ...(detail.length > 0 ? { detail } : {}), ...(a.folder !== undefined ? { folder: a.folder } : {}) };
  }
  const detail = planned ? detailOf(planned) : [];
  const there = planned ? attentionThere(a.path, thereOf({ ...planned, path: a.path })) : undefined;
  return {
    docId: a.docId,
    state: a.state,
    reason: a.reason,
    path: a.path,
    ...(detail.length > 0 ? { detail } : {}),
    ...(there ? { there, ...(shape ? { shape } : {}) } : {}),
    ...(planned?.pr !== undefined ? { pr: planned.pr } : {}),
  };
}

/**
 * What of a document's `there` its attention entry carries (ruling 5a-R57). The manage view words an entry and never links it, so
 * it needs only the one path that decides its words (`decidingPath`), as the app decides them (app/src/workspace/sync.ts
 * `itemWords`): none when GitHub removed it whole. Where that path lies outside the document's own place and other entries lie
 * inside it, a directory GitHub moved, one of them goes beside it, the first: alone, the app can't tell a directory from a file in
 * it, and names neither as where the document went (app/src/github.ts `placeOnGitHub`, ruling 5b-R32). One path, or two, whole as
 * GitHub has them, weigh about what the entry's own `path` does, where all five of a status's would double what the list may weigh
 * beside a walk's cursor on the same record (lib/github/marker.ts `MAX_CURSOR_BYTES`).
 */
function attentionThere(path: string, there: string[] | undefined): string[] | undefined {
  if (there === undefined || there.length === 0) return there;
  const decides = decidingPath(path, there)!;
  const moved = decides !== path && !decides.startsWith(`${path}/`);
  const inside = moved ? there.find((p) => p.startsWith(`${decides}/`)) : undefined;
  return inside === undefined ? [decides] : [decides, inside];
}

/** A mapping's page entries as it last wrote them, read back from its attention list, for a loop that planned none. */
function pagesWritten(root: string, m: DocumentData): PageEntry[] {
  const out: PageEntry[] = [];
  for (const e of Array.isArray(m.attention) ? (m.attention as Record<string, unknown>[]) : []) {
    if (!e || typeof e !== "object" || e.docId !== undefined || typeof e.path !== "string" || typeof e.reason !== "string") continue;
    if (e.state !== "refused" && e.state !== "held") continue;
    const detail = Array.isArray(e.detail) ? e.detail.filter((d): d is string => typeof d === "string") : [];
    out.push({ root, path: e.path, state: e.state, reason: e.reason as PageEntry["reason"], ...(detail.length > 0 ? { detail } : {}), ...(typeof e.folder === "string" ? { folder: e.folder } : {}) });
  }
  return out;
}

/** The part of a mapping's rollup its pages make, as it last wrote it: what a loop that planned none keeps. */
function pagesRolledUp(m: DocumentData): Rollup | undefined {
  const x = (m.rollup as { notSynced?: { count?: unknown; folders?: unknown } } | undefined)?.notSynced;
  if (!x || typeof x.count !== "number" || x.count <= 0) return undefined;
  const folders: Record<string, number> = {};
  if (x.folders && typeof x.folders === "object") for (const [k, n] of Object.entries(x.folders as Record<string, unknown>)) if (typeof n === "number" && n > 0) folders[k] = n;
  return { count: x.count, folders };
}

/** Two rollups as one: counts added, each folder's too, the highest `ROLLUP_FOLDERS_CAP` kept, then by id. */
function addRollups(a: Rollup | undefined, b: Rollup | undefined): Rollup | undefined {
  if (!a || !b) return a ?? b;
  const folders = new Map(Object.entries(a.folders));
  for (const [k, n] of Object.entries(b.folders)) folders.set(k, (folders.get(k) ?? 0) + n);
  const kept = [...folders].sort((x, y) => y[1] - x[1] || byString(x[0], y[0])).slice(0, ROLLUP_FOLDERS_CAP);
  return { count: a.count + b.count, folders: Object.fromEntries(kept) };
}

/**
 * How many documents of each mapping the plan has files to write or delete on GitHub for, those `committed` carries left out: what
 * its folder says is still to go to GitHub (`sending`).
 */
function sendingOf(plan: Plan, committed: ReadonlySet<string> = new Set()): Map<string, number> {
  const docs = new Set<string>();
  for (const w of plan.writes) for (const o of w.owners) if (plan.items[o] && !committed.has(o)) docs.add(o);
  const out = new Map<string, number>();
  for (const d of docs) out.set(plan.items[d].root, (out.get(plan.items[d].root) ?? 0) + 1);
  return out;
}

/** A mapping's `sending` set to `n`, deleted at none; nothing when it says so already. */
const sendingPatch = (m: DocumentData, n: number): Record<string, unknown> => ((typeof m.sending === "number" ? m.sending : 0) === n ? {} : { sending: n > 0 ? n : DELETE });

/**
 * Each mapping's `sending`, before a commit's files go up: a first pass that uploads hundreds of pictures takes minutes, and its
 * folder says how many documents are on their way meanwhile, rather than only that it is connecting.
 */
async function writeSending(s: Send, counts: ReadonlyMap<string, number>, roots: Iterable<string>): Promise<void> {
  for (const root of roots) {
    const n = counts.get(root) ?? 0;
    await s.hooks.settleMapping(root, (m, conn) => {
      if (!ours(s.p, conn.lease)) return null;
      const patch = sendingPatch(m, n);
      return Object.keys(patch).length > 0 ? patch : null;
    });
  }
}

/**
 * Each mapping this loop sent for, its attention list, at most 50 items that aren't synced and pages that don't come in, and
 * the exact rollup beside it, written where they changed: one paused while gathering keeps its own. Its pages are those ingest
 * planned this loop (`Send.notSynced`); a mapping that planned none keeps the ones it last wrote, in its list and in its rollup,
 * whose `notSynced` is the part they make, so they never flicker out for a loop.
 */
async function writeAttention(
  s: Send,
  items: Readonly<Record<string, PlannedItem>>,
  parents: ReadonlyMap<string, string>,
  roots: Iterable<string>,
  shapes: (docId: string) => "file" | "directory" | undefined = () => undefined,
  sending: ReadonlyMap<string, number> = new Map(),
): Promise<PageEntry[]> {
  const rollups = rollupOf(items, parents);
  /** Each mapping's pages as its list now says them, which a transaction run again replaces. */
  const said = new Map<string, PageEntry[]>();
  for (const root of roots) {
    const mine = Object.fromEntries(Object.entries(items).filter(([, it]) => it.root === root));
    const fresh = s.notSynced !== undefined && Object.hasOwn(s.notSynced, root) ? s.notSynced[root] : undefined;
    await s.hooks.settleMapping(root, (m, conn) => {
      if (!ours(s.p, conn.lease)) return null;
      const pages = fresh ?? pagesWritten(root, m);
      said.set(root, pages);
      const paged = fresh ? rollupOf({}, parents, fresh).get(root) : pagesRolledUp(m);
      const list = attentionOf(mine, pages).map((a) => (a.docId === undefined ? attentionEntry(a, undefined) : attentionEntry(a, items[a.docId], shapes(a.docId))));
      const all = addRollups(rollups.get(root), paged);
      const rollup = all && paged ? { ...all, notSynced: paged } : all;
      const had = Array.isArray(m.attention) ? m.attention : [];
      const patch: Record<string, unknown> = {};
      if (!sameJson(had, list)) patch.attention = list.length > 0 ? list : DELETE;
      if (!sameJson(m.rollup, rollup)) patch.rollup = rollup ?? DELETE;
      Object.assign(patch, sendingPatch(m, sending.get(root) ?? 0));
      return Object.keys(patch).length > 0 ? patch : null;
    });
  }
  return [...said.values()].flat();
}

/**
 * Before the connection's head moves on to `next`, each mapping this loop
 * didn't serve (`served`; none, for a commit a pass left behind) that has no
 * `seenSha` of its own takes the head as it stands, under the lease. A
 * mapping's compare then never starts past a head it hasn't read: one paused
 * meanwhile, for the breaker, a folder gone from GitHub or any other reason,
 * still sees what GitHub renamed while it waited (SPEC §27).
 *
 * Answers, from the same reads, every mapping by id with the head its compare
 * starts from once this settles, its `seenSha`, or undefined for one with
 * none, which compares from the connection's head, `next`; null when the pass
 * no longer holds the lease. A record agreed at `next` keeps a head other than
 * that as `over` (`overOf`), since the connection's head, which covers the
 * files `next` wrote, moves on while a mapping no loop reads keeps its own.
 */
async function keepBases(p: SendPass, hooks: Pick<SendHooks, "settleMapping">, served: ReadonlySet<string> | null, next: string): Promise<Map<string, string | undefined> | null> {
  const docs = (await connectionRef(p.db, p.connId).collection("mappings").get()).docs.sort((a, b) => byString(a.id, b.id));
  const seenOf = (m: DocumentData | undefined) => (typeof m?.seenSha === "string" && m.seenSha !== "" ? m.seenSha : undefined);
  const bases = new Map<string, string | undefined>();
  for (const d of docs) {
    bases.set(d.id, seenOf(d.data()));
    if (served?.has(d.id)) continue;
    let held = true;
    await hooks.settleMapping(d.id, (m, c) => {
      held = ours(p, c.lease);
      const head = c.headSha;
      const patch = held && m.seenSha === undefined && typeof head === "string" && head !== "" && head !== next ? { seenSha: head } : null;
      bases.set(d.id, patch?.seenSha ?? seenOf(m));
      return patch;
    });
    if (!held) return null;
  }
  return bases;
}

/** What a record agreed at `commit` keeps as `over`: the head its mapping compares from, when that is another (ruling 5a-R10). */
const overOf = (bases: ReadonlyMap<string, string | undefined>, root: string, commit: string): { over?: string } => {
  const base = bases.get(root);
  return base !== undefined && base !== commit ? { over: base } : {};
};

/**
 * Settle this loop, read at `head`: each version the commit carried named, then the records, then statuses and attention, the
 * connection told the head it agrees with, and what it came to kept for the commit status (`settled`). The versions are named
 * while the write-ahead record is still there, since the records' last write lets it go: a pass that dies between the two leaves
 * them named, and one that dies before both leaves the record, which the next pass settles (`settlePending`).
 */
async function settleLoop(s: Send, g: Gathered, plan: Plan, loop: Loop, commit: string, head: string): Promise<boolean> {
  // A loop that moves no head agrees its records at the one every mapping it serves compares from already: ingest finished them there.
  const bases = s.conn.headSha !== commit ? await keepBases(s.p, s.hooks, new Set(s.mappings.map(([id]) => id)), commit) : new Map<string, string | undefined>();
  if (bases === null) return false;
  const now = Timestamp.fromMillis(s.p.now());
  const changes: [string, ItemRecord | null][] = [];
  for (const docId of [...loop.applied].sort(byString)) {
    const next = nextRecord(docId, plan, g, commit, now, bases);
    if (next !== undefined) changes.push([docId, next]);
  }
  if (!(await stampLoop(s.p, g, plan, loop, commit))) return false;
  const done = await writeRecords(s.p, changes, (had) => ({
    ...(had.pending !== undefined ? { pending: DELETE } : {}),
    ...(had.headSha !== commit ? { headSha: commit } : {}),
    ...(loop.deferred ? { dirty: true } : {}),
    ...landed(had),
  }));
  if (!done.ours) return false;
  if (done.cleared) await s.hooks.refreshRoots();
  // Each conflict goes in a pull request of its own, under the same lease and pacing, before its status says how it stands.
  const pulled = s.pulls ? await s.pulls(s, g, plan) : {};
  if (!(await writeStatuses(s, g, plan, [...loop.applied]))) return false;
  // Each folder's README with its documents' statuses, from the same listing: one that arrived from GitHub this pass included.
  if (!(await writeReadmes(s.p, g.readmes))) return false;
  // What waits for the next loop is still on its way: `sending` counts it, and none once everything has gone.
  const pages = await writeAttention(s, plan.items, g.parents, g.roots.keys(), (id) => (plan.items[id] ? shapeOfPlanned(plan.items[id], g.records.get(id)) : undefined), sendingOf(plan, loop.committed));
  // A wait GitHub asked for in the pulls step, kept by the pass once Firestore says how each document stands.
  if (pulled.wait !== undefined) throw pulled.wait;
  s.p.settled = { head, ...(commit !== head ? { commit } : {}), items: plan.items, pages };
  return true;
}

/** The documents a commit writes files of, which it carries. */
const carriedBy = (loop: Loop) => new Set(loop.writes.filter((w) => w.gitSha !== null).flatMap((w) => w.owners));

/**
 * The version a commit carried for the first time, when it did: one whose
 * document the commit writes files of, and whose record agreed another
 * version before it.
 */
function firstCarried(p: SendPass, docId: string, carried: boolean, had: ItemRecord | null | undefined, version: string | null | undefined): DocumentReference | null {
  if (!carried || typeof version !== "string" || !safeSegment(version) || had?.version === version) return null;
  return docRef(p.db, asDocId(docId)).collection("versions").doc(version);
}

/** Each version this loop's landed commit carried for the first time. */
async function stampLoop(p: SendPass, g: Gathered, plan: Plan, loop: Loop, commit: string): Promise<boolean> {
  const carried = carriedBy(loop);
  const refs: DocumentReference[] = [];
  for (const docId of [...loop.committed].sort(byString)) {
    const planned = plan.items[docId];
    if (!planned || keepsRecord(planned)) continue;
    const ref = firstCarried(p, docId, carried.has(docId), g.records.get(docId), planned.version);
    if (ref) refs.push(ref);
  }
  return stampVersions(p, refs, commit);
}

/**
 * Each version a landed commit carried for the first time names it, as
 * `github`, the commit with this connection's id, never the repository's
 * name (`versionCommit`, ruling 5a-R9), whether the pass that made it
 * settles it or the next one finds it landed (`settlePending`), and before
 * the write-ahead record goes. A version that names a commit already, the GitHub commit it
 * came from or an earlier one of Bikeshed's, keeps it, so naming one again
 * changes nothing. Under the lease, a hundred at a time; a loop with nothing
 * to write carried nothing. False when the lease was lost.
 */
async function stampVersions(p: SendPass, refs: DocumentReference[], commit: string): Promise<boolean> {
  const connRef = connectionRef(p.db, p.connId);
  const github = versionCommit(commit, p.connId);
  for (let i = 0; i < refs.length; i += STATUS_CHUNK) {
    const chunk = refs.slice(i, i + STATUS_CHUNK);
    const kept = await p.db.runTransaction(async (tx) => {
      const c = await tx.get(connRef);
      if (!c.exists || !ours(p, c.data()?.lease)) return false;
      const snaps: DocumentSnapshot[] = [];
      for (const ref of chunk) snaps.push(await tx.get(ref));
      for (const snap of snaps) if (snap.exists && snap.data()?.github === undefined) tx.update(snap.ref, { github });
      return true;
    });
    if (!kept) return false;
  }
  return true;
}

/**
 * Pause the connection for something sending met, while this pass holds the
 * lease. The write-ahead record goes, since the branch did not move; but not
 * for a branch that can't be read, which can't say whether it moved: the pass
 * that reads it settles the record.
 */
export async function pauseConnection(s: Pick<Send, "p" | "conn" | "hooks">, reason: PauseReason | "protected"): Promise<void> {
  const unread = reason === "branch-gone" || reason === "read-refused";
  if (!(await patchConnection(s.p, { state: "paused", reason, triedAt: Timestamp.fromMillis(s.p.now()), ...(unread ? {} : { pending: DELETE }) }))) throw new LeaseLost();
  // A token minted before the App's access changed would be refused again: the next try asks for a new one.
  if (reason === "write-refused" || reason === "read-refused") forgetInstallationToken(Number(s.conn.installationId), Number(s.conn.repoId));
  await s.hooks.refreshRoots();
  console.warn(`[github] outbound ${reason === "tree-too-large" || reason === "branch-gone" || reason === "ignore-too-large" ? "paused" : "refused"}: ${s.p.connId} ${reason}`);
}

/**
 * End a pause sending made, when a retry finds nothing waiting to be sent:
 * no connected mapping, or none with an item. The roots then show each
 * mapping's own state. `lost` when this pass no longer holds the lease.
 */
export async function clearSendPause(p: SendPass, conn: DocumentData, hooks: Pick<SendHooks, "refreshRoots">): Promise<"done" | "lost"> {
  if (Object.keys(unpaused(conn)).length === 0) return "done";
  const ref = connectionRef(p.db, p.connId);
  // Read again where it is changed: only a connection still paused for that same reason is cleared.
  const done = await p.db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || !ours(p, snap.data()?.lease)) return "lost" as const;
    const now = snap.data() ?? {};
    if (now.state !== "paused" || now.reason !== conn.reason) return "unchanged" as const;
    tx.update(ref, unpaused(now));
    return "cleared" as const;
  });
  if (done === "lost") return "lost";
  if (done === "unchanged") return "done";
  Object.assign(conn, { state: "active" });
  delete conn.reason;
  delete conn.triedAt;
  await hooks.refreshRoots();
  return "done";
}

/** The write-ahead record, written only while this pass holds the lease, which it extends. */
async function writePending(p: SendPass, pending: Record<string, unknown>): Promise<boolean> {
  const ref = connectionRef(p.db, p.connId);
  return p.db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || !ours(p, snap.data()?.lease)) return false;
    tx.update(ref, { pending, lease: leaseOf(p) });
    return true;
  });
}

/** Change the connection while this pass holds the lease. */
export async function patchConnection(p: SendPass, patch: Record<string, unknown>): Promise<boolean> {
  const ref = connectionRef(p.db, p.connId);
  return p.db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || !ours(p, snap.data()?.lease)) return false;
    tx.update(ref, patch);
    return true;
  });
}

/** The repository as GitHub has it now; one GitHub refuses for good skips the pass. */
async function readRepository(api: GithubApi, repo: string): Promise<{ archived?: unknown; visibility?: unknown; private?: unknown } | null> {
  try {
    return await api.get(repo);
  } catch (error) {
    if (refused(error)) throw new Skip(`repository-${error.status}`);
    throw error;
  }
}

/** Folders as they are now, a hundred a read, every read at once. */
async function readFolders(p: SendPass, ids: string[]): Promise<Map<string, DocumentData | undefined>> {
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += 100) chunks.push(ids.slice(i, i + 100));
  const read = await Promise.all(chunks.map((chunk) => p.db.getAll(...chunk.map((id) => p.db.collection("folders").doc(id)))));
  return new Map(read.flatMap((snaps, i) => snaps.map((snap, j): [string, DocumentData | undefined] => [chunks[i][j], snap.data()])));
}

/**
 * The repository as it is now, read just before the commit is made and again
 * just before the branch would move: when it is public or internal, every
 * mapping the commit carries something of must have a public folder. Each
 * that doesn't pauses `visibility`, no commit is made or the branch stays,
 * and the next loop sends the rest. One recorded as private that GitHub now
 * says isn't is recorded as it is, and nothing moves either: this loop chose
 * the documents listed in its folders for a private repository, and the next
 * chooses again (ruling R57). Every document whose files the commit carries
 * is read again too, 100 documents a read, and the first that may no longer
 * go stops it the same way: one somebody else filed here that such a
 * repository may no longer hold (`repoMayHold`), made private or past its
 * date since this loop chose it, which the next loop withholds; and one at
 * home in the tree that is no longer public by its own level or its home
 * folder's reach (`publicByHome`), moved into a private folder since the
 * loop listed it, which the next loop no longer lists there (ruling R92).
 * One at home past its date still goes, as the loop chose it. Archived,
 * nothing moves. The documents are read first; then the repository, and in
 * one read every root with the home folders that decide, each folder once,
 * together: those are the last reads before the commit, so a folder made
 * less public, or a repository made more public, while they run is never
 * committed to (ruling 4b-R51).
 */
export async function visibilityBlocks(s: Send, api: GithubApi, repo: string, roots: Set<string>, carried: Iterable<string>, placed: ReadonlyMap<string, unknown>): Promise<boolean> {
  const { p } = s;
  // A repository this loop chose for as private needs nothing of its documents: what GitHub says of it now decides (ruling R57).
  const checking = s.conn.visibility !== "private";
  // Each document the commit carries, at home here or filed, as it is now, read for this alone, a hundred a read.
  const ids = checking ? [...new Set(carried)].sort(byString) : [];
  const docs: [string, DocumentData | undefined][] = [];
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100);
    const snaps = await p.db.getAll(...chunk.map((id) => docRef(p.db, asDocId(id))));
    snaps.forEach((snap, j) => docs.push([chunk[j], snap.data()]));
  }
  // The home folders that decide, as the two rules ask for them: one public by its own level asks for none.
  const asked = new Set<string>();
  const ask = async (homeId: string) => {
    asked.add(homeId);
    return undefined;
  };
  for (const [docId, data] of docs) if (data) await (placed.has(docId) ? repoMayHold("public", data, ask, p.now()) : publicByHome(data, ask, p.now()));
  // The last reads, together: the repository, and every root with those home folders in one read. Only the lease's check comes
  // between them and the commit, so no folder made less public, nor a repository made more public, while they run is committed to
  // (ruling 4b-R51).
  const [now, folders] = await Promise.all([readRepository(api, repo), readFolders(p, [...new Set([...roots, ...asked])].sort(byString))]);
  if (now?.archived === true) throw new Skip("archived");
  const visibility = visibilityOf(now ?? {});
  if (visibility === "private") return false;
  const blocked = [...roots].sort(byString).filter((root) => {
    const folder = folders.get(root);
    return !folder || !publicNow(folder, p.now());
  });
  if (blocked.length === 0) {
    // Its roots may stay, but this loop chose which listed documents go by the repository being private (`publicDoc`):
    // what GitHub says now is kept, and the loop starts again, deciding on it (ruling R57).
    if (checking) {
      // Each document as it and its home folder were just read: a filed one by the rule its listing goes by, one at home by its own
      // level or its folder's reach (ruling R92).
      const home = async (homeId: string) => folders.get(homeId);
      for (const [docId, data] of docs) {
        const filed = placed.has(docId);
        if (data && (filed ? await repoMayHold(visibility, data, home, p.now()) : await publicByHome(data, home, p.now()))) continue;
        if (!(await patchConnection(p, { pending: DELETE, dirty: true }))) throw new LeaseLost();
        console.warn(`[github] outbound restarted: ${p.connId} ${filed ? "withheld" : "moved"}`);
        return true;
      }
      return false;
    }
    if (!(await patchConnection(p, { pending: DELETE, visibility, private: now?.private === true, dirty: true }))) throw new LeaseLost();
    console.warn(`[github] outbound restarted: ${p.connId} visibility`);
    return true;
  }
  for (const root of blocked) {
    await s.hooks.settleMapping(root, (m, conn) => (ours(p, conn.lease) && m.state === "connected" ? { state: "paused", reason: "visibility", cursor: DELETE, walk: DELETE } : null));
  }
  if (!(await patchConnection(p, { pending: DELETE, visibility, private: now?.private === true, dirty: true }))) throw new LeaseLost();
  console.warn(`[github] outbound held: ${p.connId} visibility`);
  return true;
}

/**
 * The branch moved after ingest read it this loop: the loop starts over, so
 * ingest brings home what GitHub changed before the send plans again, and a
 * commit only ever lands on a head ingest has read. It counts as one of the
 * pass's three restarts, and asks for the next loop with `dirty`.
 */
async function startOver(s: Send): Promise<SendOutcome> {
  if (s.p.restarts >= MAX_RESTARTS) return "deadline";
  s.p.restarts += 1;
  if (!(await patchConnection(s.p, { dirty: true }))) throw new LeaseLost();
  return "done";
}

/** Plan and send, from the head as it is, until a commit lands, nothing is left to send, or the head keeps moving. */
async function execute(s: Send, g: Gathered, reader: Reader): Promise<SendOutcome> {
  const { p, conn } = s;
  const api = installationApi(Number(conn.installationId), Number(conn.repoId));
  const repo = repoRoute(conn);
  const branch = String(conn.branch);
  // Ingest read the branch this loop: the first plan takes that read when it was of just these paths, and a restart reads again.
  let read = s.read && new Set(s.read.paths).size === new Set(g.read).size && g.read.every((path) => s.read!.paths.includes(path)) ? s.read : undefined;
  /** The page of each gone item whose record names what the file matches, read once a pass (`pagesOfGone`). */
  const gonePages = new Map<string, string | null>();
  for (;;) {
    const { head, github, ignored } = read ?? (await readBranch(s, api, g.read, askedBySend(g)));
    read = undefined;
    // GitHub moved since ingest read it this loop: what it changed comes home before anything is planned against it.
    if (s.read && head.sha !== s.read.head.sha) return startOver(s);
    // What .bikeshedignore leaves alone at this head is refused, its record kept, or let go of, never deleted (ruling 4b-R14).
    await pagesOfGone(p, g, g.items, ignored, gonePages);
    const left = leftAlone(g.items, g.records, ignored, g.live, gonePages);
    // A loose page's copies are weighed against what was agreed of each, never sent (lib/github/shown.ts).
    const items = withBeneath(withCopies(left.items, g, github, ignored), g, github, ignored, s.claimed);
    const plan = planOutbound({ items, records: left.records, github: Object.fromEntries([...github].map(([path, e]) => [path, e.sha])) });
    carry(plan, left.carried);
    // A conflict whose pull request has its number says it (call 5).
    for (const [docId, planned] of Object.entries(plan.items)) {
      const pr = g.records.get(docId)?.pr;
      if (planned.state === "conflict" && pullIsOpen(pr) && pr.number !== undefined) planned.pr = pr.number;
    }
    if (plan.unsettled) console.error(`[github] outbound unsettled: ${p.connId}`);
    // Every record goes to the plan, so its paths stay owned; only one of a connected mapping that names no document is news.
    const orphans = plan.orphans.filter((d) => g.roots.has(g.records.get(d)?.root ?? ""));
    if (orphans.length > 0) console.warn(`[github] outbound: ${orphans.length} records name no document here, on ${p.connId}`);
    const onHead = new Set([...github.values()].map((e) => e.sha));
    const loop = pack(plan, g, onHead, plan.writes.length > 0 ? await refusedWeight(p) : 0, p.format);
    if (loop.writes.length === 0) {
      s.planned = { g, plan, head: head.sha, tree: head.tree, github };
      if (!(await settleLoop(s, g, plan, loop, head.sha, head.sha))) throw new LeaseLost();
      return "done";
    }

    const modeOf = (path: string) => (github.get(path)?.mode === "100755" ? "100755" : "100644");
    // Each file a write sends, read from whichever owner holds it, only when GitHub must be sent its bytes (lib/github/commit.ts).
    const writes: TreeWrite[] = loop.writes.map((w) => {
      const src = w.gitSha === null ? undefined : sourceOf(w, g);
      return { path: w.repoPath, gitSha: w.gitSha, mode: modeOf(w.repoPath), ...(src ? { bytes: () => reader.bytes(src.key) } : {}) };
    });
    // Said only of a loop that uploads, or leaves some for the next: one of text alone is over in seconds, and writes no folder for it.
    if (loop.blobBytes > 0 || loop.deferred) await writeSending(s, sendingOf(plan), g.roots.keys());
    const roots = new Set(loop.writes.flatMap((w) => w.owners).filter((d) => plan.items[d]).map((d) => plan.items[d].root));
    // Every document whose files this commit carries, at home or filed: each read again, then its home folder with the roots, before
    // the blobs, the tree, the commit and the move.
    const carried = carriedBy(loop);
    // Read live before anything is sent, not only before the branch moves: GitHub serves a commit by its SHA, even one no branch
    // names, and a tree and the blobs it names by a few characters of its SHA, so none is ever made in a repository more people
    // can read than its folders (lib/github/commit.ts).
    const blocks = () => visibilityBlocks(s, api, repo, roots, carried, g.placed);
    let built: Awaited<ReturnType<typeof buildTree>>;
    try {
      built = await buildTree(p, api, repo, head.tree, writes, onHead, blocks);
    } catch (error) {
      if (error instanceof TreeFault) throw new Skip(error.reason);
      throw error;
    }
    if (built === "forgotten" || built === "blocked") return "done";
    const { tree, usedRemembered, uploaded } = built;
    const message = await describe(s, g, plan, loop, github, await conventional(s, api, repo, branch));
    const commit = await checkedCommit(p, api, repo, { message, tree, parents: [head.sha] }, blocks);
    if (commit === null) return "done";

    const now = Timestamp.fromMillis(p.now());
    const pendingItems: Record<string, unknown>[] = [];
    const removed: string[] = [];
    for (const docId of [...loop.committed].sort(byString)) {
      const planned = plan.items[docId];
      // A held or refused item agrees nothing new, so the record names only what this commit changes. What its mapping compares from
      // is read when the record is settled, never here (`over`).
      const next = planned && !keepsRecord(planned) ? nextRecord(docId, plan, g, commit, now, new Map()) : undefined;
      if (next === null) removed.push(docId);
      // Whether the commit writes its files, so a pass that finds the commit landed names it on the version it carried.
      // A loose page's `shown` with it, so a record settled from this alone is still a loose page's (ruling 4b-R58).
      else if (next) pendingItems.push({ docId, root: next.root, path: next.path ?? "", paths: next.paths, version: next.version, ...(next.by ? { by: next.by } : {}), ...(carried.has(docId) ? { carried: true } : {}), ...(next.shown ? { shown: next.shown } : {}) });
    }
    if (!(await writePending(p, { commit, parent: head.sha, items: pendingItems, removed, at: now }))) throw new LeaseLost();
    // The branch's move is a write like the rest, read live again just before it (lib/github/commit.ts).
    const moved = await checkedMove(p, api, conn.repoId, repo, branch, commit, blocks);
    if (moved === "blocked") return "done";
    if (moved !== "moved") {
      if (moved.refused?.sha !== head.sha) {
        if (s.read) return startOver(s);
        if (p.restarts >= MAX_RESTARTS) return "deadline";
        p.restarts += 1;
        continue;
      }
      await pauseConnection(s, "protected");
      return "done";
    }
    p.worked = true;
    s.planned = { g, plan, head: head.sha, tree: head.tree, commit, github };
    if (!(await settleLoop(s, g, plan, loop, commit, head.sha))) throw new LeaseLost();
    // On the branch now: what was remembered for this commit is no longer needed.
    await forgetBlobs(p, [...usedRemembered.keys(), ...uploaded]);
    return "done";
  }
}

/** Firestore refusing a query for an index it doesn't have yet: gRPC's FAILED_PRECONDITION. */
const indexMissing = (error: unknown): boolean => {
  const code = (error as { code?: unknown } | null)?.code;
  return code === 9 || code === "failed-precondition";
};

/**
 * A pause freezes its folder on GitHub: nothing a pass commits touches it,
 * not even a document that may no longer be in this public or internal
 * repository, whose copy there stays until the folder syncs again; no commit
 * for that document then comes before its removal (ruling R76). Meanwhile
 * such a document says so, held `folder-paused`, naming the paused folder by
 * its path on the branch, its record as it was, its shape, and GitHub's place
 * when its record keeps one (`there`). Only for a public or internal
 * repository, but then on every pass, the records of each paused folder that
 * name a listing (`by`) are read, a page at a time, through the index on
 * `items` (`root`, `by`), and their documents: a document at home there is as
 * public as its folder, whose own reach pauses it `visibility`, and its record
 * is never read. So a paused folder costs as many reads each pass as it holds
 * listings, however many documents are at home in it. The documents are read
 * a chunk at a time and each home folder once, stopping at the pass's
 * deadline once something is done, as every walk of a pass does; a status is
 * written, under the lease, only where it doesn't read so already, so a quiet
 * pass writes nothing. `lost` when the pass no longer holds the lease.
 */
export async function holdPausedWithheld(p: SendPass, conn: DocumentData, paused: [string, DocumentData][]): Promise<"done" | "deadline" | "lost"> {
  if (conn.visibility === "private" || paused.length === 0) return "done";
  const isPublic = publicDoc({ p, conn });
  const connRef = connectionRef(p.db, p.connId);
  const due = () => p.worked && p.now() >= p.deadline;
  for (const [root, m] of paused) {
    const path = typeof m.path === "string" ? m.path : "";
    let last: [string, string] | undefined;
    // Every record of the folder, as before the index, while Firestore still builds it: a deploy ships functions before indexes.
    let whole = false;
    let lastId: string | undefined;
    for (;;) {
      if (due()) return "deadline";
      let got: QueryDocumentSnapshot[];
      if (whole) {
        let all = connRef.collection("items").where("root", "==", root).orderBy(FieldPath.documentId()).limit(RECORD_CHUNK);
        if (lastId !== undefined) all = all.startAfter(lastId);
        got = (await all.get()).docs;
      } else {
        // Only the records naming who listed them: a record at home in the folder names nobody (firestore.indexes.json, items: root, by).
        let page = connRef.collection("items").where("root", "==", root).where("by", ">", "").orderBy("by").orderBy(FieldPath.documentId()).limit(RECORD_CHUNK);
        if (last !== undefined) page = page.startAfter(...last);
        try {
          got = (await page.get()).docs;
        } catch (error) {
          if (!indexMissing(error) || last !== undefined) throw error;
          console.warn(`[github] paused read: the items index is not ready, every record read: ${p.connId}`);
          whole = true;
          continue;
        }
      }
      const listings = got.flatMap((d) => {
        const rec = recordOf(d.data());
        return rec?.by !== undefined ? [[d.id, rec] as const] : [];
      });
      const snaps = listings.length > 0 ? await p.db.getAll(...listings.map(([docId]) => docRef(p.db, asDocId(docId)))) : [];
      for (const [j, [docId, rec]] of listings.entries()) {
        const data = snaps[j].data();
        if (!data || markerOf(data)?.conn !== p.connId || isTrashed(data) || isPurged(data) || isUnpublished(data) || (await isPublic(data))) continue;
        // Its record as it was, and where GitHub has it when that record keeps GitHub's place for a move it hasn't followed.
        const shape = recordShape(rec);
        const there = rec.moved !== undefined ? [rec.moved] : undefined;
        const want = { state: "held", reason: "folder-paused", path: rec.path ?? mainPath(Object.keys(rec.paths)), ...(path !== "" ? { detail: [path] } : {}), ...(rec.version !== null ? { version: rec.version } : {}) };
        const says = (now: DocumentData | undefined) => {
          const had = (now?.sync ?? {}) as Record<string, unknown>;
          return had.state === want.state && had.reason === want.reason && had.path === want.path && had.version === want.version && sameJson(had.detail ?? [], want.detail ?? []) && sameJson(had.there, there) && had.shape === shape;
        };
        // Already so, as most passes find it: nothing to write, and no transaction.
        if (says(data)) continue;
        const kept = await p.db.runTransaction(async (tx) => {
          const c = await tx.get(connRef);
          if (!c.exists || !ours(p, c.data()?.lease)) return false;
          const snap = await tx.get(docRef(p.db, asDocId(docId)));
          const now = snap.data();
          if (markerOf(now)?.conn !== p.connId || says(now)) return true;
          tx.set(snap.ref, { sync: { ...want, detail: want.detail ?? DELETE, there: there ?? DELETE, shape: shape ?? DELETE, version: want.version ?? DELETE, at: Timestamp.fromMillis(p.now()) } }, { merge: true });
          return true;
        });
        if (!kept) return "lost";
      }
      p.worked = true;
      if (got.length < RECORD_CHUNK) break;
      const end = got[got.length - 1];
      if (whole) lastId = end.id;
      else last = [String(end.get("by")), end.id];
    }
  }
  return "done";
}

/**
 * Send what the connected mappings hold that GitHub does not, in one commit
 * for this loop, and settle how each item stands. `deadline` hands the pass
 * over, and `lost` says another attempt holds the lease.
 */
export async function sendOutbound(s: Send): Promise<SendOutcome> {
  if (s.mappings.length === 0) return "done";
  const reader = new Reader(s.bucket);
  const hashes = new Hashes(s.p.db, s.p.connId, () => s.p.now());
  try {
    let g: Awaited<ReturnType<typeof gather>>;
    try {
      g = await gather(s, reader, hashes);
    } finally {
      // Whatever was worked out is kept, however the reading ended.
      await hashes.flush();
    }
    if (g === "deadline") return "deadline";
    if (g === "skip") {
      console.warn(`[github] outbound skipped: ${s.p.connId} listing`);
      return "done";
    }
    if (g.items.length === 0) {
      // Nothing of these mappings to send or settle, so GitHub is not asked: only lists that went stale are emptied,
      // and a pause sending made has nothing left waiting behind it.
      if ((await clearSendPause(s.p, s.conn, s.hooks)) === "lost") return "lost";
      // Nothing to send, but a README can still have gone: one never sent, put in the Trash, say.
      if (!(await writeReadmes(s.p, g.readmes))) return "lost";
      const pages = await writeAttention(s, {}, g.parents, g.roots.keys());
      // Nothing to plan, but its pages are still news, at the head ingest read.
      if (s.read) s.p.settled = { head: s.read.head.sha, items: {}, pages };
      return "done";
    }
    return await execute(s, g, reader);
  } catch (error) {
    return stopped(s, error);
  }
}

/**
 * What an error that stops a send or the pulls step after it comes to: a lease lost, out of time, a pause the connection takes,
 * or a cycle's sending skipped. Anything else is thrown, for the trigger to retry.
 */
async function stopped(s: Send, error: unknown): Promise<SendOutcome> {
  if (error instanceof LeaseLost) return "lost";
  if (error instanceof HandOver) return "deadline";
  if (error instanceof Paused) {
    try {
      await pauseConnection(s, error.reason);
    } catch (lost) {
      if (lost instanceof LeaseLost) return "lost";
      throw lost;
    }
    return "done";
  }
  if (error instanceof Skip) {
    console.warn(`[github] outbound skipped: ${s.p.connId} ${error.reason}`);
    return "done";
  }
  throw error;
}

// --- The write-ahead record, and a mapping removed ----------------------------------------------

interface Pending {
  commit: string;
  /** Each record the commit agrees, as the pass would have written it, who added a listing's included (ruling R77). */
  items: { docId: string; root: string; path: string; paths: Record<string, string>; version: string | null; by?: string; carried: boolean; shown?: { base: string; copies: Record<string, string> } }[];
  removed: string[];
}

function pendingOf(v: unknown): Pending | null {
  const x = v as { commit?: unknown; items?: unknown; removed?: unknown } | null | undefined;
  if (!x || typeof x.commit !== "string" || x.commit === "" || !Array.isArray(x.items) || !Array.isArray(x.removed)) return null;
  const items: Pending["items"] = [];
  for (const raw of x.items) {
    const i = raw as { docId?: unknown; root?: unknown; path?: unknown; paths?: unknown; version?: unknown; by?: unknown; carried?: unknown; shown?: unknown };
    if (typeof i?.docId !== "string" || i.docId === "" || i.docId.includes("/") || typeof i.root !== "string" || !i.paths || typeof i.paths !== "object") return null;
    const paths: Record<string, string> = {};
    for (const [k, s] of Object.entries(i.paths as Record<string, unknown>)) if (typeof s === "string") paths[k] = s;
    const sh = i.shown as { base?: unknown; copies?: unknown } | null | undefined;
    const shown = sh && typeof sh.base === "string" && sh.copies !== null && typeof sh.copies === "object" ? { base: sh.base, copies: Object.fromEntries(Object.entries(sh.copies as Record<string, unknown>).filter((e): e is [string, string] => typeof e[1] === "string")) } : undefined;
    items.push({ docId: i.docId, root: i.root, path: typeof i.path === "string" ? i.path : "", paths, version: typeof i.version === "string" ? i.version : null, ...(typeof i.by === "string" && i.by !== "" ? { by: i.by } : {}), carried: i.carried === true, ...(shown ? { shown } : {}) });
  }
  const removed = x.removed.filter((d): d is string => typeof d === "string" && d !== "" && !d.includes("/"));
  return { commit: x.commit, items, removed };
}

/**
 * At the start of a cycle, settle a write-ahead record a pass left: its
 * commit is the branch's head, or below it, GitHub having moved on since it
 * landed, so the branch moved and the records were never written, and they
 * are written now, each version the commit carried named by it as the pass
 * would have, and the connection's head is that commit, so what GitHub
 * changed after it, a file it added renamed say, comes home as any change
 * does; otherwise the record is dropped, since nothing it names reached the
 * branch. Whether it is below the head is GitHub's compare's to say, and one
 * GitHub can't give, other than a wait it asks for, drops it, logged, so a
 * failing compare never holds a connection up. Left as it is while GitHub
 * can't be asked, refuses to show the branch, or has no such branch: the
 * branch put back at the commit settles it. A record of a mapping removed
 * meanwhile is not brought back: its removal forgot what it agreed. `lost`
 * when this pass no longer holds the lease, and must stop.
 */
export async function settlePending(p: SendPass, conn: DocumentData, hooks: Pick<SendHooks, "refreshRoots" | "settleMapping">): Promise<"done" | "lost"> {
  const pending = pendingOf(conn.pending);
  if (!pending) {
    if (conn.pending !== undefined && !(await patchConnection(p, { pending: DELETE }))) return "lost";
    return "done";
  }
  let head: { sha: string } | null;
  const api = installationApi(Number(conn.installationId), Number(conn.repoId));
  try {
    head = await readHead(api, conn.repoId, String(conn.branch));
  } catch (error) {
    // GitHub refuses to show the branch: the record waits for a pass that can read it.
    if (error instanceof Paused) return "done";
    throw error;
  }
  // A branch gone can't say whether it moved: one put back at the commit still needs its records, and one made again elsewhere
  // has another head, which drops the record then.
  if (head === null) return "done";
  // A push since the commit landed: still the pass's own work, which only its records say Bikeshed made.
  let below = false;
  if (head.sha !== pending.commit) {
    try {
      below = await descendsFrom(api, conn.repoId, pending.commit, head.sha);
    } catch (error) {
      if (!(error instanceof GithubError) || (!error.permanent && (error.status === 429 || error.retryAfter !== undefined))) throw error;
      console.warn(`[github] outbound: a write-ahead record couldn't be compared, ${p.connId} ${error.status}`);
    }
  }
  if (head.sha !== pending.commit && !below) {
    const ref = connectionRef(p.db, p.connId);
    const kept = await p.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists || !ours(p, snap.data()?.lease)) return false;
      if ((snap.data()?.pending as { commit?: unknown } | undefined)?.commit === pending.commit) tx.update(ref, { pending: DELETE });
      return true;
    });
    return kept ? "done" : "lost";
  }
  const items = connectionRef(p.db, p.connId).collection("items");
  // Which mappings the pass that left it had read is not known: every one with no base of its own keeps the head as it stands, and
  // each record keeps the head its mapping compares from then, which the commit is after (`over`, ruling 5a-R10).
  const bases = await keepBases(p, hooks, null, pending.commit);
  if (!bases) return "lost";
  const now = Timestamp.fromMillis(p.now());
  const changes: [string, ItemRecord | null][] = [];
  const stamps: DocumentReference[] = [];
  for (const i of pending.items) {
    if (!bases.has(i.root)) continue;
    const had = recordOf((await items.doc(i.docId).get()).data());
    // A loose page's `shown` as the pass that made the commit agreed it, whatever record is here now: one back from the Trash has
    // none (ruling 4b-R58). A write-ahead from before it carried one keeps the record's, and one the commit took into another
    // synced folder is one there beside its page, as the pass would have written it.
    const shown = i.shown ? { shown: i.shown } : had?.shown ? { shown: had.root === i.root ? had.shown : { base: dirOf(i.path), copies: {} } } : {};
    changes.push([i.docId, { root: i.root, path: i.path, paths: i.paths, version: i.version, commit: pending.commit, at: now, gitOf: had?.gitOf ?? {}, ...(i.by ? { by: i.by } : {}), ...shown, ...overOf(bases, i.root, pending.commit), ...(had?.pr ? { pr: had.pr } : {}) }]);
    const ref = firstCarried(p, i.docId, i.carried, had, i.version);
    if (ref) stamps.push(ref);
  }
  // A record that goes keeps its pull request alone, naming no file, as the pass would have (`nextRecord`).
  for (const docId of pending.removed) {
    const had = recordOf((await items.doc(docId).get()).data());
    changes.push([docId, had?.pr ? { root: had.root, ...(had.path !== undefined ? { path: had.path } : {}), paths: {}, version: null, gitOf: {}, pr: had.pr } : null]);
  }
  // As the pass that made it would have: each version the commit carried for the first time names it, before the records' last
  // write lets the write-ahead record go, so dying between the two still leaves them named.
  if (!(await stampVersions(p, stamps, pending.commit))) return "lost";
  const done = await writeRecords(p, changes, (had) => ({
    ...((had.pending as { commit?: unknown } | undefined)?.commit === pending.commit ? { pending: DELETE } : {}),
    headSha: pending.commit,
    ...landed(had),
  }));
  if (!done.ours) return "lost";
  if (done.cleared) await hooks.refreshRoots();
  return "done";
}

/**
 * A mapping removed: the records of what its items last agreed with GitHub
 * go, and nothing is sent. What it sent stays on GitHub, and each document
 * keeps its file name, unused (O5).
 */
export async function forgetItems(db: Firestore, connId: string, folderId: string): Promise<number> {
  const got = await connectionRef(db, connId).collection("items").where("root", "==", folderId).get();
  for (let i = 0; i < got.docs.length; i += RECORD_CHUNK) {
    const batch = db.batch();
    for (const d of got.docs.slice(i, i + RECORD_CHUNK)) batch.delete(d.ref);
    await batch.commit();
  }
  return got.docs.length;
}
