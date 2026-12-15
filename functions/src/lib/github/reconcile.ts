// SPDX-License-Identifier: Apache-2.0
// The reconciler: one pass per connection at a time, which checks GitHub and each mapping, then marks or unmarks their trees (SPEC §27).

/**
 * A pass runs for each kick (`githubReconcile`), and takes the connection's
 * lease so that one branch has one pass at a time. A kick that finds the lease
 * held sets `dirty`, and the holder loops once more before it lets go, so no
 * kick's work is lost and none is done twice at once.
 *
 * In order: a kick for an item of a connection that no longer exists clears
 * that item's marker, which mops up an item made under a parent the removal
 * had not reached yet. The flag off pauses the connection and stops. A wait
 * GitHub's rate limit asked for that has not run out (`retryAt`) throws
 * before GitHub is asked anything, and one met during the pass is kept on
 * the connection before the pass throws. Then,
 * holding the lease, it asks GitHub for an installation token and for the
 * repository, finding the installation again by the repository when the App
 * was installed anew; checks each mapping's folder and owner; pauses or
 * resumes what those say; and works through each mapping by its state,
 * marking or unmarking its tree in chunks, a removal first closing the pull
 * requests of Bikeshed's that the mapping's documents had open, waiting for
 * GitHub unless it can never be asked. Then it brings home what GitHub
 * changed in documents both sides have (lib/github/ingest.ts), and sends
 * what the connected mappings hold to GitHub, in one commit for all of them
 * (lib/github/send.ts), holding what ingest couldn't take, and tells GitHub
 * how the loop took the branch, as the commit status `bikeshed/sync`, while
 * the connection itself isn't paused (lib/github/status.ts). A mapping whose
 * folder is gone from the branch pauses `path-gone`, and is read again by each
 * pass until it is back; one whose push would remove many documents at once
 * pauses `deletes` until whoever manages it answers (lib/github/breaker.ts).
 * The send leaves both alone.
 * It stops starting work at 480 seconds, and a continuation kick carries on
 * where it stopped.
 *
 * A kick its own writes, an edit or a continuation made, under a minute after
 * a check found the connection active, does not ask GitHub about it again.
 * A write-ahead record a pass left is settled before anything else is done
 * with GitHub. A pause sending made, `protected`, `write-refused`,
 * `tree-too-large`, `branch-gone`, `read-refused` or `ignore-too-large`,
 * tries again at most once in its wait (lib/github/send.ts `SEND_PAUSES`),
 * and at once on Sync now; a branch gone, and a .bikeshedignore too large or
 * too costly to match, are read again by every kick. Reading the branch
 * whole, its ignore file within the limits, clears the last four, and none of them removes anything.
 *
 * Every state change is made in a transaction that reads what it changes, and
 * a mapping's root folder shows its state as the person sees it, a removal
 * first and then the connection's pause. Nothing outside a connected tree is
 * read for its own sake or written (O3).
 */

import * as admin from "firebase-admin";
import type { DocumentData, DocumentReference, Firestore } from "firebase-admin/firestore";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { randomBytes } from "node:crypto";
import { bucketName, GITHUB_APP_PRIVATE_KEY, githubAppId, githubSync } from "../../config";
import { isAllowedEmail } from "../../generated/policy";
import { canManageFolder, isPurged, isTrashed, type FolderAclData } from "../acl";
import { asDocId, docRef } from "../address";
import { appApi, forgetInstallationToken, GithubError, installationApi, installationToken } from "./client";
import { publicNow, visibilityOf } from "./connect";
import { githubAllowed, secretValue } from "./flag";
import { pathId } from "./ids";
import { ingestConnection } from "./ingest";
import { connectionRef, handOver, LEASE_MS, loopOrRelease, ours, release, takeLease, type LeasePass } from "./lease";
import { clearTreeMarkers, markerOf, setTreeMarkers, type WalkOptions, type WalkResult } from "./marker";
import { clearSendPause, forgetItems, GATHER_STOP_MS, HARD_STOP_MS, holdPausedWithheld, SEND_PAUSES, sameJson, sendOutbound, settlePending, type Send, type SendBucket, type SendHooks, type Settled } from "./send";
import { closeRemoved } from "./closes";
import { runPulls } from "./pulls";
import { reportStatus, type Report } from "./status";
import { formatOfConnection, type GitFormat } from "./gitsha";

export { connectionRef, LEASE_MS, LeaseHeldElsewhere } from "./lease";

/** When a pass stops starting work: the trigger has 540 s, and the last chunk must finish inside it. */
export const BUDGET_MS = 480 * 1000;
/** A tree is walked again until a walk changes nothing, but no more than this many times in all. */
export const MAX_WALKS = 3;

export type ConnectionReason = "flag-off" | "app-removed" | "repo-gone" | "archived" | "protected" | "write-refused" | "tree-too-large" | "branch-gone" | "read-refused" | "ignore-too-large";
export type MappingReason = "visibility" | "trashed" | "owner" | "by-owner" | "path-gone" | "deletes";
export type MappingState = "marking" | "connected" | "paused" | "removing";
/**
 * The reasons the reconciler gives a mapping from what it checks first, and so clears. `path-gone` is cleared by reading the
 * branch (lib/github/breaker.ts).
 */
const SYSTEM: readonly string[] = ["visibility", "trashed", "owner"];
/**
 * The pauses only a person ends, which neither the reconciler nor a pause by hand replaces: `by-owner`, which only Resume ends,
 * and `deletes`, the breaker's question, which only its two answers end. What else stands in the way is found once it is over.
 */
export const ANSWERED: readonly string[] = ["by-owner", "deletes"];

const DELETE = FieldValue.delete();
const CONN_ID = /^[0-9a-f]{64}$/;
/** A check of the connection this recent is not run again for a kick of the pass's own making. */
export const CHECK_FRESH_MS = 60 * 1000;
/**
 * The kicks a pass's own marker writes, a person's edit and a continuation make, which never bring news of GitHub, and
 * a reader opening a document, which asks for it (`open`, lib/github/mappings.ts `nudge`) without knowing there is any.
 */
const QUIET_KICKS: readonly string[] = ["doc", "folder", "continue", "open"];
const isId = (v: unknown): v is string => typeof v === "string" && v !== "" && v.length <= 1500 && !v.includes("/");
/** Paused by something sending met: a push refused, a write refused, a tree too large to read, a branch gone, a read refused, or an ignore file too large. */
const sendPaused = (conn: DocumentData) => conn.state === "paused" && typeof conn.reason === "string" && Object.hasOwn(SEND_PAUSES, conn.reason);

export const mappingRef = (db: Firestore, connId: string, folderId: string): DocumentReference =>
  connectionRef(db, connId).collection("mappings").doc(folderId);

/**
 * The state a mapping is in as a person sees it: a removal first, since it
 * goes ahead under every pause of the connection but `flag-off`, and nothing
 * but waiting is left to do; then the connection's pause, when it has one;
 * then the mapping's own.
 */
export function effectiveState(conn: DocumentData | undefined, mapping: DocumentData): { state: MappingState; reason?: string } {
  if (mapping.state === "removing") return { state: "removing" };
  if (conn?.state === "paused") return { state: "paused", ...(typeof conn.reason === "string" ? { reason: conn.reason } : {}) };
  const state = mapping.state as MappingState;
  if (state === "paused" && typeof mapping.reason === "string") return { state, reason: mapping.reason };
  return { state };
}

/**
 * What the mapping's root folder must be told: its effective state and
 * reason, and the repository, branch and path, each only where it differs.
 * Null when there is nothing to write, or the folder is not this mapping's
 * root on this connection any more, which it then never becomes here: only a
 * folder that already carries the marker is written.
 */
function rootStatus(folderId: string, folder: DocumentData | undefined, connId: string, conn: DocumentData, mapping: DocumentData): Record<string, unknown> | null {
  const marker = markerOf(folder);
  if (!folder || !marker || marker.isRoot !== true || marker.root !== folderId || marker.conn !== connId) return null;
  const had = (folder.sync ?? {}) as Record<string, unknown>;
  const { state, reason } = effectiveState(conn, mapping);
  const want: Record<string, unknown> = { state, repo: conn.repoFullName, branch: conn.branch, path: mapping.path };
  const patch: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(want)) if (had[k] !== v) patch[k] = v;
  if (reason !== undefined && had.reason !== reason) patch.reason = reason;
  if (reason === undefined && had.reason !== undefined) patch.reason = DELETE;
  // Written beside the state for the screens: who can read the repository, and how many documents of the tree need attention.
  if (typeof conn.visibility === "string" && !sameJson(had.visibility, conn.visibility)) patch.visibility = conn.visibility;
  if (typeof conn.visibility !== "string" && had.visibility !== undefined) patch.visibility = DELETE;
  // Units of new files still to come in, for the folder's header: kept while paused, and the screen decides whether to say it.
  const arriving = typeof mapping.arriving === "number" && mapping.arriving > 0 ? mapping.arriving : undefined;
  if (arriving !== undefined && had.arriving !== arriving) patch.arriving = arriving;
  if (arriving === undefined && had.arriving !== undefined) patch.arriving = DELETE;
  // Documents still to go to GitHub, for the folder's header in the same way, but only while it syncs: a pause stops them going.
  const sending = (state === "connected" || state === "marking") && typeof mapping.sending === "number" && mapping.sending > 0 ? mapping.sending : undefined;
  if (sending !== undefined && had.sending !== sending) patch.sending = sending;
  if (sending === undefined && had.sending !== undefined) patch.sending = DELETE;
  const rollup = mapping.rollup as { count?: unknown; folders?: unknown } | undefined;
  if (typeof rollup?.count === "number" && rollup.count > 0) {
    const folders = (rollup.folders && typeof rollup.folders === "object" ? rollup.folders : {}) as Record<string, number>;
    const attention = { count: rollup.count, folders };
    if (!sameJson(had.attention, attention)) {
      // A merge keeps whatever it isn't told of, so a folder no longer named is deleted by name.
      const old = (had.attention as { folders?: Record<string, unknown> } | undefined)?.folders ?? {};
      patch.attention = { count: attention.count, folders: { ...Object.fromEntries(Object.keys(old).filter((k) => !(k in folders)).map((k) => [k, DELETE])), ...folders } };
    }
  } else if (had.attention !== undefined) patch.attention = DELETE;
  return Object.keys(patch).length > 0 ? { sync: patch } : null;
}

/** A record with a patch of top-level fields applied, deletes included. */
function applied(data: DocumentData, patch: Record<string, unknown>): DocumentData {
  const out: DocumentData = { ...data };
  for (const [k, v] of Object.entries(patch)) {
    if (v instanceof FieldValue) delete out[k];
    else out[k] = v;
  }
  return out;
}

/**
 * Change one mapping in a transaction, and with it what its root folder
 * shows. `decide` sees the mapping and the connection as they are now and
 * answers the fields to write, or null for none; without it, only the root is
 * brought up to date. Null when the connection or the mapping is gone.
 */
export async function settleMapping(
  db: Firestore,
  connId: string,
  folderId: string,
  decide?: (mapping: DocumentData, conn: DocumentData) => Record<string, unknown> | null,
): Promise<DocumentData | null> {
  const connRef = connectionRef(db, connId);
  const ref = mappingRef(db, connId, folderId);
  const folderRef = db.collection("folders").doc(folderId);
  return db.runTransaction(async (tx) => {
    const c = await tx.get(connRef);
    const m = await tx.get(ref);
    const f = await tx.get(folderRef);
    if (!c.exists || !m.exists) return null;
    const conn = c.data() ?? {};
    let mapping = m.data() ?? {};
    const patch = decide ? decide(mapping, conn) : null;
    if (patch && Object.keys(patch).length > 0) {
      tx.update(ref, patch);
      mapping = applied(mapping, patch);
    }
    const status = rootStatus(folderId, f.data(), connId, conn, mapping);
    // A merge, and never `updatedAt`: a root's status is not an edit to the folder.
    if (status) tx.set(folderRef, status, { merge: true });
    return mapping;
  });
}

/** Change the connection in a transaction; `decide` answers the fields to write, or null. Null when it is gone. */
async function settleConnection(db: Firestore, connId: string, decide: (conn: DocumentData) => Record<string, unknown> | null): Promise<DocumentData | null> {
  const ref = connectionRef(db, connId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return null;
    const conn = snap.data() ?? {};
    const patch = decide(conn);
    if (!patch || Object.keys(patch).length === 0) return conn;
    tx.update(ref, patch);
    return applied(conn, patch);
  });
}

/** Every mapping's id, in a stable order. */
async function mappingIds(db: Firestore, connId: string): Promise<string[]> {
  return (await connectionRef(db, connId).collection("mappings").get()).docs.map((d) => d.id).sort();
}

/** Each root of the connection shows its state again, after the connection's own changed. */
async function refreshRoots(db: Firestore, connId: string): Promise<void> {
  for (const id of await mappingIds(db, connId)) await settleMapping(db, connId, id);
}

const pauseWith = (reason: ConnectionReason) => (c: DocumentData) => (c.state === "paused" && c.reason === reason ? null : { state: "paused", reason });

/** The flag is off: the connection pauses, and its roots say so. Nothing is deleted. */
async function pauseForFlag(db: Firestore, connId: string): Promise<boolean> {
  const conn = await settleConnection(db, connId, pauseWith("flag-off"));
  if (!conn) return false;
  await refreshRoots(db, connId);
  return true;
}

// --- What GitHub says ------------------------------------------------------------

type Reach =
  | { reason: ConnectionReason }
  | { installationId: number; repo: { fullName?: string; visibility: "public" | "private" | "internal"; private: boolean } };

/**
 * The installation that holds the repository now, asked as the App by the
 * name the connection knows, or null. Installing the App again after an
 * uninstall makes a new installation, which no connection knows yet.
 *
 * Not installed is a 404, and the App's own credential refused, any other
 * lasting refusal. A repository renamed while the App was away is asked for by
 * its old name, which GitHub answers with a redirect the client never follows,
 * a lasting refusal too, so it is not found either. Each is null, and the
 * connection pauses. Anything transient, GitHub busy, a timeout or a reset,
 * is thrown, for the trigger to retry, as every transient failure is.
 */
async function installationNow(fullName: unknown): Promise<number | null> {
  const parts = typeof fullName === "string" ? fullName.split("/") : [];
  if (parts.length !== 2 || parts.some((p) => p === "")) return null;
  let found: { id?: unknown } | null;
  try {
    found = await appApi().get(`/repos/${encodeURIComponent(parts[0])}/${encodeURIComponent(parts[1])}/installation`);
  } catch (error) {
    if (error instanceof GithubError && error.permanent) return null;
    throw error;
  }
  const id = Number(found?.id);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/**
 * Ask GitHub, as the App, whether this connection can still be served: an
 * installation token first, on its own, since through the API a 404 could be
 * either; then the repository, by id, since a rename does not change it.
 *
 * The token refused with 401 or 404 is the App gone from the installation it
 * knew: the installation that holds the repository now is looked up, once,
 * and when there is another, its old token is dropped and the checks run
 * again under it. With none, or with any other lasting refusal, it is
 * `app-removed`; with 422, the repository gone from the installation. The
 * repository answering 404 or another lasting refusal is the repository gone;
 * `archived` is archived. A 401 there is a cached token GitHub revoked: it is
 * dropped, and the checks run once more with a new one. A transient failure
 * is thrown, for the trigger to retry. Reached, it answers the installation
 * it reached the repository through, for the connection to keep.
 */
async function reach(conn: DocumentData): Promise<Reach> {
  let installationId = Number(conn.installationId);
  const repoId = Number(conn.repoId);
  let lookedUp = false;
  let refreshed = false;
  for (;;) {
    try {
      await installationToken(installationId, repoId);
    } catch (error) {
      if (!(error instanceof GithubError && error.permanent)) throw error;
      if (error.status === 422) return { reason: "repo-gone" };
      if ((error.status === 401 || error.status === 404) && !lookedUp) {
        lookedUp = true;
        const now = await installationNow(conn.repoFullName);
        if (now !== null && now !== installationId) {
          forgetInstallationToken(installationId, repoId);
          installationId = now;
          continue;
        }
      }
      return { reason: "app-removed" };
    }
    let repo: { full_name?: unknown; archived?: unknown; visibility?: unknown; private?: unknown } | null;
    try {
      repo = await installationApi(installationId, repoId).get(`/repositories/${encodeURIComponent(String(repoId))}`);
    } catch (error) {
      if (error instanceof GithubError && error.status === 401) {
        forgetInstallationToken(installationId, repoId);
        if (!refreshed) {
          refreshed = true;
          continue;
        }
        return { reason: "app-removed" };
      }
      if (error instanceof GithubError && error.permanent) return { reason: "repo-gone" };
      throw error;
    }
    if (repo?.archived === true) return { reason: "archived" };
    return {
      installationId,
      repo: {
        ...(typeof repo?.full_name === "string" && repo.full_name !== "" ? { fullName: repo.full_name } : {}),
        visibility: visibilityOf(repo ?? {}),
        private: repo?.private === true,
      },
    };
  }
}

/**
 * The connection's state from what GitHub said: a pause with its reason, or
 * active and up to date with the installation, the repository's name and its
 * visibility, and when it was checked. A pause sending made is not GitHub's
 * reach to clear: only sending again, or reading the branch whole, ends it
 * (lib/github/send.ts).
 */
function fromReach(reached: Reach, nowMs: number) {
  return (c: DocumentData): Record<string, unknown> | null => {
    const checked = { checkedAt: Timestamp.fromMillis(nowMs) };
    if ("reason" in reached) return { ...(pauseWith(reached.reason)(c) ?? {}), ...checked };
    const patch: Record<string, unknown> = { ...checked };
    if (!sendPaused(c)) {
      if (c.state !== "active") patch.state = "active";
      if (c.reason !== undefined) patch.reason = DELETE;
      if (c.triedAt !== undefined) patch.triedAt = DELETE;
    }
    if (Number(c.installationId) !== reached.installationId) patch.installationId = reached.installationId;
    const { fullName, visibility, private: isPrivate } = reached.repo;
    if (fullName !== undefined && c.repoFullName !== fullName) patch.repoFullName = fullName;
    if (c.visibility !== visibility) patch.visibility = visibility;
    if (c.private !== isPrivate) patch.private = isPrivate;
    return patch;
  };
}

// --- Each mapping ----------------------------------------------------------------

type UserRecord = { email?: string; emailVerified?: boolean; disabled?: boolean };

/**
 * May this mapping's owner still sync it? The owner is the account that
 * connected it, followed by its uid rather than the address it connected
 * with, so an account that moves to a new address (lib/accountmove.ts) keeps
 * its mappings. As a personal access token's owner is checked on every use
 * (lib/tokens.ts): the account exists, is enabled and verified, and has an
 * address the gate lets in. Then the address it has now must own the folder,
 * and the flag must let it use GitHub sync. Answers that address, in lower
 * case, or null when the owner may not. Auth failing for any other reason is
 * thrown, so a pass retries rather than pausing on a hiccup.
 */
async function ownerNow(mapping: DocumentData, folder: DocumentData, users: Map<string, Promise<UserRecord | null>>): Promise<string | null> {
  const uid = typeof mapping.ownerUid === "string" ? mapping.ownerUid : "";
  if (!uid) return null;
  if (!users.has(uid)) {
    users.set(
      uid,
      admin
        .auth()
        .getUser(uid)
        .then((u) => u as UserRecord)
        .catch((err) => {
          if ((err as { code?: string })?.code === "auth/user-not-found") return null;
          throw err;
        }),
    );
  }
  const user = await users.get(uid);
  if (!user) return null;
  const email = typeof user.email === "string" ? user.email.toLowerCase() : "";
  if (user.disabled || user.emailVerified !== true || !email || !isAllowedEmail(email)) return null;
  return canManageFolder(folder as FolderAclData, email) && githubAllowed(email) ? email : null;
}

/** What stands in a mapping's way, and the address its owner has now when the owner was checked and passed. */
interface Obstacle {
  found: MappingReason | "gone" | null;
  ownerEmail?: string;
}

/**
 * What stands in a mapping's way now, by its root folder: gone for good, in
 * the Trash, an owner who can no longer sync it, or a folder not public under
 * a repository that is. `found` is null for nothing.
 */
async function obstacle(
  mapping: DocumentData,
  folder: DocumentData | undefined,
  conn: DocumentData,
  nowMs: number,
  users: Map<string, Promise<UserRecord | null>>,
): Promise<Obstacle> {
  if (!folder || isPurged(folder)) return { found: "gone" };
  if (isTrashed(folder)) return { found: "trashed" };
  const ownerEmail = await ownerNow(mapping, folder, users);
  if (ownerEmail === null) return { found: "owner" };
  if (conn.visibility !== "private" && !publicNow(folder, nowMs)) return { found: "visibility", ownerEmail };
  return { found: null, ownerEmail };
}

/**
 * The mapping's state for what stands in its way. A folder gone for good is
 * removed. A pause its owner made stays until Resume, and the breaker's
 * question until it is answered (`ANSWERED`); one the system made is
 * replaced by what stands in the way now, or, with nothing, resumed: to
 * `connected` once it has been marked, otherwise to `marking`. A walk in
 * progress is dropped with a change of state, and the next walk starts at the
 * root, which converges since a walk writes only what changes. An owner who
 * passed the check at another address than the mapping holds, having moved,
 * has it stored.
 */
function forObstacle({ found, ownerEmail }: Obstacle) {
  const state = (m: DocumentData): Record<string, unknown> | null => {
    if (found === "gone") return { state: "removing", reason: DELETE, cursor: DELETE, walk: DELETE };
    if (m.state === "paused" && ANSWERED.includes(String(m.reason))) return null;
    if (found) return m.state === "paused" && m.reason === found ? null : { state: "paused", reason: found, cursor: DELETE, walk: DELETE };
    if (m.state === "paused" && SYSTEM.includes(String(m.reason))) return { state: m.marked === true ? "connected" : "marking", reason: DELETE };
    return null;
  };
  return (m: DocumentData): Record<string, unknown> | null => {
    if (m.state === "removing") return null;
    const patch = { ...state(m) };
    if (ownerEmail !== undefined && m.ownerEmail !== ownerEmail) patch.ownerEmail = ownerEmail;
    return Object.keys(patch).length > 0 ? patch : null;
  };
}

// --- Walking a tree ----------------------------------------------------------------

interface Walk {
  round: number;
  changed: boolean;
}
const walkOf = (v: unknown): Walk | null => {
  const w = v as { round?: unknown; changed?: unknown } | null | undefined;
  return w && Number.isSafeInteger(w.round) && (w.round as number) >= 1 && typeof w.changed === "boolean" ? { round: w.round as number, changed: w.changed } : null;
};

/** One attempt of a pass: the lease it holds (lib/github/lease.ts), and its own clock and progress. */
interface Pass extends LeasePass {
  /** How the repository names its objects: as the connection's record keeps it, until the branch's head says otherwise (`readBranch`). */
  format: GitFormat;
  deadline: number;
  /** Whether this pass has walked or sent at all: each pass settles at least one record, so a chunk always makes progress. */
  worked: boolean;
  /** How often this pass has started sending again from a head that moved. */
  restarts: number;
  /** When the invocation must be done with GitHub: 520 s after it started, inside the trigger's 540. */
  hardStop: number;
  /** When reading what Bikeshed holds stops: 300 s after the invocation started. */
  gatherStop: number;
  /** The kick it runs for. */
  kick?: PassDeps["kick"];
  /** Storage, opened only when a version's files are read. */
  bucket: () => SendBucket;
  /** Waits, so content POSTs to GitHub are spaced (lib/github/send.ts). */
  sleep: (ms: number) => Promise<void>;
  /** When the last of them ended. */
  lastPostAt?: number;
  /** What this loop's send settled, and what its commit status is told from (lib/github/status.ts). */
  settled?: Settled;
  report?: Report;
  /** GitHub failing a removal's pull request close for now: thrown once the loop is done, for the trigger to try the pass again. */
  failed?: unknown;
}

const past = (p: Pass) => p.worked && p.now() >= p.deadline;

/**
 * Walk one mapping's tree in chunks, while it stays in `state`, until a walk
 * changes nothing or `rounds` walks have run. Where it stopped is kept on the
 * mapping, `cursor` and `walk`, so the next pass carries on: written only while
 * the mapping is still in `state`, since another state walks from the root.
 */
async function walkMapping(
  p: Pass,
  folderId: string,
  state: MappingState,
  mapping: DocumentData,
  rounds: number,
  run: (opts: WalkOptions) => Promise<WalkResult>,
): Promise<"finished" | "deadline"> {
  const had = { walk: walkOf(mapping.walk), cursor: typeof mapping.cursor === "string" ? mapping.cursor : undefined };
  let walk: Walk = had.walk ?? { round: 1, changed: false };
  let cursor = had.cursor;
  const keep = async () => {
    if (JSON.stringify(had) === JSON.stringify({ walk, cursor })) return;
    await settleMapping(p.db, p.connId, folderId, (m) => (m.state === state ? { walk, cursor: cursor ?? DELETE } : null));
  };
  for (;;) {
    if (past(p)) {
      await keep();
      return "deadline";
    }
    const done = await run({ deadline: p.deadline, cursor, now: p.now });
    p.worked = true;
    walk = { round: walk.round, changed: walk.changed || done.folders + done.documents > 0 };
    if (!done.done) {
      cursor = done.cursor;
      await keep();
      return "deadline";
    }
    cursor = undefined;
    if (!walk.changed || walk.round >= rounds) return "finished";
    walk = { round: walk.round + 1, changed: false };
  }
}

/**
 * The removal is done: delete the mapping and its claim, and the connection
 * with its last mapping, in one transaction that reads them all, so a connect
 * adding a mapping meanwhile keeps the connection. The claim goes only while
 * it still names this folder on this connection.
 */
async function finishRemoval(db: Firestore, connId: string, folderId: string): Promise<void> {
  const connRef = connectionRef(db, connId);
  const ref = mappingRef(db, connId, folderId);
  await db.runTransaction(async (tx) => {
    const c = await tx.get(connRef);
    const m = await tx.get(ref);
    if (!c.exists || !m.exists || m.data()?.state !== "removing") return;
    const conn = c.data() ?? {};
    const mapping = m.data() ?? {};
    const claimRef = db.collection("githubPaths").doc(pathId(String(conn.repoId), String(conn.branch), String(mapping.path)));
    const claim = await tx.get(claimRef);
    const others = (await tx.get(connRef.collection("mappings"))).docs.filter((d) => d.id !== folderId);
    tx.delete(ref);
    if (claim.exists && claim.data()?.folderId === folderId && claim.data()?.conn === connId) tx.delete(claimRef);
    if (others.length === 0) tx.delete(connRef);
  });
}

/**
 * One mapping's work for its state: marking or unmarking its tree, or walking it again when Sync now asked. A removal is `waiting`
 * while it waits out a wait GitHub asked for before closing its pull requests, and `retry`, with GitHub's failure, when a close
 * failed for now (ruling 5a-R23).
 */
async function work(p: Pass, folderId: string, mapping: DocumentData, connPaused: boolean): Promise<"done" | "deadline" | "waiting" | { retry: unknown }> {
  const { db, connId } = p;
  const state = mapping.state as MappingState;
  if (state === "removing") {
    // Unmarking asks nothing of GitHub, so a connection paused for GitHub's sake can still be disconnected; closing its pull requests
    // does, and waits for GitHub unless GitHub can never be asked.
    const walked = await walkMapping(p, folderId, state, mapping, MAX_WALKS, (o) => clearTreeMarkers(db, folderId, connId, o));
    if (walked === "deadline") return "deadline";
    // Its pull requests close first, each saying its document no longer syncs: the removal waits through a wait GitHub asked for, and
    // goes ahead without closing them only when GitHub can never be asked (ruling 5a-R23).
    const closed = await closeRemoved(p, folderId);
    if (closed !== "done") return closed;
    // What its items last agreed with GitHub goes too; nothing is sent, and what was sent stays there (O5).
    await forgetItems(db, connId, folderId);
    await finishRemoval(db, connId, folderId);
    return "done";
  }
  if (connPaused) return "done";
  if (state === "marking") {
    const walked = await walkMapping(p, folderId, state, mapping, MAX_WALKS, (o) => setTreeMarkers(db, folderId, connId, o));
    if (walked === "deadline") return "deadline";
    await settleMapping(db, connId, folderId, (m) => {
      if (m.state === "marking") return { state: "connected", marked: true, cursor: DELETE, walk: DELETE };
      // Paused while the last walk ran: marking did finish, so Resume goes back to connected.
      if (m.state === "paused") return { marked: true, cursor: DELETE, walk: DELETE };
      return null;
    });
    return "done";
  }
  if (state === "connected" && walkOf(mapping.walk)) {
    // Sync now asked for one more walk, which marks any item that missed its marker.
    const walked = await walkMapping(p, folderId, state, mapping, 1, (o) => setTreeMarkers(db, folderId, connId, o));
    if (walked === "deadline") return "deadline";
    await settleMapping(db, connId, folderId, (m) => (m.state === "connected" ? { cursor: DELETE, walk: DELETE } : null));
  }
  return "done";
}

/** What sending asks of this module: the mappings and their roots are kept here. */
function sendHooks(p: Pass): SendHooks {
  return {
    settleMapping: (folderId, decide) => settleMapping(p.db, p.connId, folderId, decide),
    refreshRoots: () => refreshRoots(p.db, p.connId),
    past: () => past(p),
  };
}

/** Was the connection found active under a minute ago, and does this kick bring no news of GitHub. */
function checkedRecently(p: Pass, conn: DocumentData): boolean {
  const at = (conn.checkedAt as { toMillis?: () => number } | undefined)?.toMillis?.();
  const now = p.now();
  return QUIET_KICKS.includes(String(p.kick?.source)) && conn.state === "active" && typeof at === "number" && at <= now && now - at < CHECK_FRESH_MS;
}

/** May a connection paused by sending try again: on Sync now, or once its pause's wait has passed since it last did. */
function retryDue(p: Pass, conn: DocumentData): boolean {
  if (p.kick?.source === "op") return true;
  const tried = (conn.triedAt as { toMillis?: () => number } | undefined)?.toMillis?.();
  return typeof tried !== "number" || p.now() - tried >= SEND_PAUSES[String(conn.reason)];
}

/** Can GitHub be asked about the branch: the connection is active, or paused only by something sending met, reading the branch included. */
const answering = (conn: DocumentData) => conn.state !== "paused" || sendPaused(conn);

/**
 * A loop while GitHub's wait is on the connection: each mapping being removed
 * is unmarked, since that asks GitHub nothing, and deleted unless it has a
 * pull request of Bikeshed's open, which it closes once the wait is over
 * (ruling 5a-R23); the rest waits. `waiting` when the connection is still
 * there to be waited for.
 */
async function removalsWhileWaiting(p: Pass): Promise<"done" | "deadline" | "waiting"> {
  const { db, connId } = p;
  for (const id of await mappingIds(db, connId)) {
    const mapping = (await mappingRef(db, connId, id).get()).data();
    if (mapping?.state !== "removing") continue;
    if (past(p)) return "deadline";
    if ((await work(p, id, mapping, false)) === "deadline") return "deadline";
  }
  return (await connectionRef(db, connId).get()).exists ? "waiting" : "done";
}

/** Is a mapping of the connection being removed. */
async function removing(db: Firestore, connId: string): Promise<boolean> {
  for (const id of await mappingIds(db, connId)) if ((await mappingRef(db, connId, id).get()).data()?.state === "removing") return true;
  return false;
}

/**
 * One loop of a pass, holding the lease: the flag, GitHub, a write-ahead
 * record left behind, each mapping's folder and owner, each mapping's work in
 * a stable order, then what GitHub changed, and then what the connected
 * mappings send.
 */
async function cycle(p: Pass): Promise<"done" | "deadline" | "flag-off" | "gone" | "lost" | "waiting"> {
  const { db, connId } = p;
  p.report = p.settled = p.failed = undefined;
  if (githubSync() === "off") return (await pauseForFlag(db, connId)) ? "flag-off" : "gone";
  const snap = await connectionRef(db, connId).get();
  if (!snap.exists) return "gone";
  const had = snap.data() ?? {};
  // GitHub asked for a wait that has not run out: nothing that asks GitHub anything runs, only the removals, which ask nothing.
  if ((millisOf(had.retryAt) ?? 0) > p.now()) return removalsWhileWaiting(p);
  const conn = checkedRecently(p, had) ? had : await settleConnection(db, connId, fromReach(await reach(had), p.now()));
  if (!conn) return "gone";
  if (conn.pending !== undefined && answering(conn) && (await settlePending(p, conn, sendHooks(p))) === "lost") return "lost";
  const retrying = sendPaused(conn) && retryDue(p, conn);
  const connPaused = conn.state === "paused" && !retrying;
  const users = new Map<string, Promise<UserRecord | null>>();
  const settled: [string, DocumentData][] = [];
  for (const id of await mappingIds(db, connId)) {
    let decide: ((m: DocumentData) => Record<string, unknown> | null) | undefined;
    const current = (await mappingRef(db, connId, id).get()).data();
    if (current && current.state !== "removing") {
      const folder = (await db.collection("folders").doc(id).get()).data();
      // A folder gone for good takes its mapping with it, paused by its owner or under a paused connection alike, or its claim and the
      // connection would stay for ever. Removing it asks nothing of GitHub.
      if (!folder || isPurged(folder)) decide = forObstacle({ found: "gone" });
      else if (!connPaused && !(current.state === "paused" && ANSWERED.includes(String(current.reason)))) decide = forObstacle(await obstacle(current, folder, conn, p.now(), users));
    }
    const mapping = await settleMapping(db, connId, id, decide);
    if (mapping) settled.push([id, mapping]);
  }
  for (const [id, mapping] of settled) {
    if (past(p)) return "deadline";
    const done = await work(p, id, mapping, connPaused);
    if (done === "deadline") return "deadline";
    // A removal GitHub failed for now waits alone: the rest of the loop goes on, and the pass is tried again after it.
    if (typeof done === "object") p.failed ??= done.retry;
  }
  if (connPaused) return "done";
  if (past(p)) return "deadline";
  // Every mapping connected now, one that finished marking in this loop included: one commit carries them all. One whose folder
  // was gone from GitHub is read again with them, and sent with them once it is back.
  const sending: [string, DocumentData][] = [];
  const paused: [string, DocumentData][] = [];
  /** Every other mapping, paused or not connected yet: GitHub's move into one waits for it, and nothing in it is written (rulings 5a-R12, 5a-R13). */
  const resting: [string, DocumentData][] = [];
  for (const id of await mappingIds(db, connId)) {
    const m = (await mappingRef(db, connId, id).get()).data();
    if (m?.state === "connected" || (m?.state === "paused" && m.reason === "path-gone")) sending.push([id, m]);
    else if (m) resting.push([id, m]);
    if (m?.state === "paused" && m.reason !== "path-gone") paused.push([id, m]);
  }
  // A paused folder is left as it is on GitHub; a listing in it that may no longer be in a public repository says it waits (ruling R76).
  const held = await holdPausedWithheld(p, conn, paused);
  if (held !== "done") return held;
  if (sending.length === 0) {
    // A retry with no mapping left to send for: the pause sending made has nothing behind it, and each root shows its own state.
    if (sendPaused(conn) && (await clearSendPause(p, conn, sendHooks(p))) === "lost") return "lost";
    // Nothing sends, so the branch's head is told only that a mapping is paused.
    if (paused.length > 0) p.report = { kind: "paused" };
    return "done";
  }
  const now = (await connectionRef(db, connId).get()).data();
  if (!now) return "gone";
  // What GitHub changed comes home first (lib/github/ingest.ts); the send then records it, and holds what couldn't.
  const send = { p, conn: now, mappings: sending, resting, bucket: p.bucket, hooks: sendHooks(p) };
  const brought = await ingestConnection(send);
  if (brought.outcome !== "done") return brought.outcome;
  const read: Report | undefined = brought.read ? { kind: "read", head: brought.read.head.sha } : undefined;
  // Some of it waits for the next loop, which `dirty` asks for: nothing is sent until all of it has been taken.
  if (brought.waits) {
    p.report = read;
    return "done";
  }
  // A mapping ingest paused, for a folder gone from GitHub or a push that would remove many documents, is left alone.
  // The pages GitHub has that don't come in, for each mapping whose new files ingest planned, go to its attention list with the rest.
  const out: Send = {
    ...send,
    mappings: brought.mappings,
    // What ingest paused or left out this loop rests too.
    resting: [...resting, ...sending.filter(([id]) => !brought.mappings.some(([b]) => b === id))],
    holds: brought.holds,
    ...(brought.listed ? { listed: brought.listed } : {}),
    ...(brought.read ? { read: brought.read } : {}),
    ...(brought.notSynced ? { notSynced: brought.notSynced } : {}),
    ...(brought.claimed ? { claimed: brought.claimed } : {}),
    ...(brought.unsure ? { unsure: brought.unsure } : {}),
    // Each conflict the send plans goes in a pull request of its own, under the same lease and pacing, once the send's records are
    // written and before its statuses say how each stands (lib/github/pulls.ts).
    pulls: runPulls,
  };
  const sent = await sendOutbound(out);
  if (sent === "done") p.report = p.settled ? { kind: "sent", settled: p.settled } : read;
  return sent;
}

// --- The pass ----------------------------------------------------------------------

/**
 * The connection is gone: a kick for an item still carrying its marker clears
 * it. An item made under a parent the removal had not reached yet took the
 * marker, and its kick is how it is found. Read in one transaction with the
 * connection, so a connect of the same branch meanwhile is never undone.
 */
async function mopUp(db: Firestore, connId: string, source: string, ref: string): Promise<"gone" | "here"> {
  const connRef = connectionRef(db, connId);
  const itemRef = source === "doc" || source === "open" ? docRef(db, asDocId(ref)) : db.collection("folders").doc(ref);
  return db.runTransaction(async (tx) => {
    if ((await tx.get(connRef)).exists) return "here";
    const item = await tx.get(itemRef);
    if (markerOf(item.data())?.conn === connId) tx.update(itemRef, { sync: DELETE });
    return "gone";
  });
}

export interface PassDeps {
  /** The kick this pass runs for. */
  kick?: { source?: unknown; ref?: unknown; type?: unknown };
  now?: () => number;
  /** How long after it starts a pass stops starting work; 480 s unless a test says otherwise. */
  deadlineMs?: number;
  leaseMs?: number;
  /** Who holds the lease: the trigger gives the event's id, so a retry finds what an earlier attempt left. Random otherwise. */
  holder?: string;
  /** Storage, for a test to stand in for; the deployment's bucket otherwise. */
  bucket?: SendBucket;
  /** When the invocation started (ms), which its deadline and hard stop count from; the pass's own start otherwise. */
  startedAt?: number;
  /** How a pass waits between content POSTs to GitHub, for a test to stand in for; a timer otherwise. */
  sleep?: (ms: number) => Promise<void>;
}

/** How long GitHub's rate limit is waited out at the least, and at the most, whatever its answer says. */
export const RETRY_MIN_MS = 60 * 1000;
export const RETRY_MAX_MS = 60 * 60 * 1000;

const millisOf = (v: unknown): number | null => {
  const ms = (v as { toMillis?: () => number } | null | undefined)?.toMillis?.();
  return typeof ms === "number" && Number.isFinite(ms) ? ms : null;
};

/** An answer from GitHub that asks Bikeshed to wait: a 429, or a transient refusal that names how long, `retry-after` or its limit's reset. */
const rateLimited = (error: unknown): error is GithubError => error instanceof GithubError && !error.permanent && (error.status === 429 || error.retryAfter !== undefined);

/**
 * Keep the wait GitHub asked for on the connection, `retryAt`, while this
 * pass holds the lease: at least a minute, at most an hour, so a nonsense
 * header can't hold a connection for good.
 */
async function waitForGithub(p: Pass, error: GithubError): Promise<void> {
  const ms = Math.min(RETRY_MAX_MS, Math.max(RETRY_MIN_MS, (error.retryAfter ?? 0) * 1000));
  const ref = connectionRef(p.db, p.connId);
  const kept = await p.db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || !ours(p, snap.data()?.lease)) return false;
    tx.update(ref, { retryAt: Timestamp.fromMillis(p.now() + ms) });
    return true;
  });
  if (kept) console.warn(`[github] rate limited: ${p.connId} waits ${Math.round(ms / 1000)} s`);
}

/** `lost`: another attempt took the lease mid-pass, and this one stopped without moving the branch. */
export type PassOutcome = "not-configured" | "gone" | "flag-off" | "busy" | "done" | "continued" | "lost";

/**
 * One pass over connection `connId` (see the top of this file). Answers what
 * it did and how many loops it ran. A transient failure is thrown, for the
 * trigger to retry; a lasting one from GitHub is a pause. With no App key or
 * id it says `[github] not configured` and touches nothing. It never logs a
 * token or a key.
 */
export async function runPass(db: Firestore, connId: string, deps: PassDeps = {}): Promise<{ outcome: PassOutcome; loops: number }> {
  const now = deps.now ?? Date.now;
  const started = deps.startedAt ?? now();
  if (secretValue(GITHUB_APP_PRIVATE_KEY) === "" || githubAppId() === "") {
    console.warn("[github] not configured");
    return { outcome: "not-configured", loops: 0 };
  }
  if (!CONN_ID.test(connId)) return { outcome: "gone", loops: 0 };
  const kick = deps.kick;
  if (kick && (kick.source === "doc" || kick.source === "open" || kick.source === "folder") && isId(kick.ref)) {
    if ((await mopUp(db, connId, kick.source, kick.ref)) === "gone") return { outcome: "gone", loops: 0 };
  }
  const before = (await connectionRef(db, connId).get()).data();
  if (!before) return { outcome: "gone", loops: 0 };
  if (githubSync() === "off") return { outcome: (await pauseForFlag(db, connId)) ? "flag-off" : "gone", loops: 0 };
  // GitHub asked for a wait that has not run out: thrown before anything asks it, so the platform's backoff waits instead.
  // A mapping being removed goes ahead meanwhile, so it takes the lease; with none, nothing is done and no lease is taken.
  const waitMs = (millisOf(before.retryAt) ?? 0) - now();
  const asked = () => new GithubError(`GitHub asked Bikeshed to wait ${Math.ceil(waitMs / 1000)} s more`, 429, false, Math.ceil(waitMs / 1000));
  if (waitMs > 0 && !(await removing(db, connId))) throw asked();

  let opened: SendBucket | undefined = deps.bucket;
  const p: Pass = {
    db,
    connId,
    holder: deps.holder ?? randomBytes(12).toString("hex"),
    run: randomBytes(8).toString("hex"),
    now,
    deadline: started + (deps.deadlineMs ?? BUDGET_MS),
    leaseMs: deps.leaseMs ?? LEASE_MS,
    format: formatOfConnection(before),
    worked: false,
    restarts: 0,
    hardStop: started + HARD_STOP_MS,
    gatherStop: started + GATHER_STOP_MS,
    ...(kick ? { kick } : {}),
    bucket: () => (opened ??= admin.storage().bucket(bucketName()) as unknown as SendBucket),
    sleep: deps.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms))),
  };
  const took = await takeLease(p);
  if (took !== "taken") return { outcome: took, loops: 0 };
  let loops = 0;
  try {
    for (;;) {
      loops += 1;
      const ran = await cycle(p);
      if (ran === "gone" || ran === "flag-off" || ran === "lost") return { outcome: ran, loops };
      // GitHub is told how the loop took the branch, while the pass still holds the lease; nothing it answers changes the outcome.
      if (ran === "done" && p.report) await reportStatus(p, p.report);
      // A removal waiting on GitHub's failure: the trigger tries the pass again, with its backoff, once the rest is done.
      if (ran === "done" && p.failed !== undefined) throw p.failed;
      // The wait was found, not met: it is thrown for the platform to retry, and it is not asked for again.
      if (ran === "waiting") break;
      if (ran !== "deadline" && (await loopOrRelease(p)) === "released") return { outcome: "done", loops };
      // Out of time, or asked again with none left: the next pass carries on.
      if (ran === "deadline" || p.now() >= p.deadline) {
        await handOver(p, loops);
        return { outcome: "continued", loops };
      }
    }
  } catch (error) {
    // GitHub's rate limit: the wait it asked for is kept, so no pass asks it anything until then, and the pass is retried.
    if (rateLimited(error)) await waitForGithub(p, error).catch((e) => console.warn(`[github] reconcile: the wait was not kept: ${(e as Error)?.name ?? "error"}`));
    throw error;
  } finally {
    await release(p).catch((error) => console.warn(`[github] reconcile: the lease was not released: ${(error as Error)?.name ?? "error"}`));
  }
  // Only a wait found leaves the loop by its end.
  throw asked();
}
