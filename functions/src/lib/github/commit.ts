// SPDX-License-Identifier: Apache-2.0
// Making a commit on GitHub under the lease: each write paced and timed, the blobs it sends remembered, its tree, and the commit and the branch's move, each after a live read (SPEC §27).

/**
 * The send (lib/github/send.ts) and a conflict's pull request
 * (lib/github/pulls.ts) make their commits the same way, here, so the
 * ordering that carries Bikeshed's guarantees lives in one place:
 *
 * - **Every write is paced and timed.** It starts at least a second after
 *   the pass's last content write ended, as GitHub asks, and only when the
 *   time it needs is left before the hard stop; otherwise the pass hands over
 *   (`HandOver`). The lease is checked right before each (`guard`).
 * - **A tree** (`buildTree`) names a file GitHub has by its SHA, sends text
 *   of 512 KiB or less inline within 20 MiB, and uploads anything else as a
 *   blob, none once the pass's deadline has come, each checked against the
 *   SHA it was meant to be and remembered for a day, so a pass that stops
 *   before its commit sends none twice. Deletions come first. A 422 for a
 *   tree naming remembered blobs forgets them all, unless that was done under
 *   a day ago or all were remembered since, and the tree is left for the next
 *   loop (`forgotten`).
 * - **Nothing goes up on a stale read.** GitHub hands out a tree, and the
 *   blobs it names, to anybody who tries a few characters of its SHA, so the
 *   caller's live read of who may read what is sent comes before the first
 *   blob of a tree, again once `RECHECK_MS` has passed since the last while
 *   blobs go up, and before the tree itself, each in the order the commit's
 *   is: the second waited out, the read, the lease, the POST (`readFirst`).
 *   A read that stops it leaves the tree unmade (`blocked`), having said why
 *   itself.
 * - **The commit** (`checkedCommit`) waits its second first, then the
 *   caller's live read of who may read what it carries, then the lease, then
 *   the POST, with nothing between: GitHub serves any commit by its SHA, so
 *   none is made in a repository more people can read than it may hold.
 * - **The branch's move** (`checkedMove`) does the same, forward only, and
 *   when GitHub refuses it answers with the branch's head as GitHub then has
 *   it, since GitHub's words are undocumented and the head alone says what
 *   happened.
 */

import { Timestamp } from "firebase-admin/firestore";
import { GithubError, type GithubApi } from "./client";
import { Paused, readHead } from "./branch";
import { branchPath } from "./connect";
import { isBlob, isUtf8Text } from "./gitsha";
import { connectionRef, ours, stillOurs } from "./lease";
import type { SendPass } from "./send";

/** The most text one commit carries inline; past it, text goes as blobs. */
export const MAX_INLINE_BYTES = 20 * 1024 * 1024;
/** The largest file sent inline in the tree, when it is text. */
export const INLINE_FILE_BYTES = 512 * 1024;
/**
 * One write's time: 10 s for the request itself, and at most 240 s however
 * much it sends. A commit whose blobs take longer than one pass is still
 * made: each blob uploaded is remembered, so the next pass sends only the
 * rest (`BLOB_MEMORY_MS`).
 */
const WRITE_BASE_MS = 10 * 1000;
const WRITE_MAX_MS = 240 * 1000;
/** How long a blob uploaded for a commit not made yet is taken for being on GitHub: past it, it is uploaded again. */
export const BLOB_MEMORY_MS = 24 * 60 * 60 * 1000;
/** After remembered blobs are forgotten for a tree GitHub refused, this long passes before another such refusal forgets them again. */
export const FORGET_AGAIN_MS = 24 * 60 * 60 * 1000;
/** How long after one blob, tree or commit POST ends the next may start: GitHub asks for a second between requests that make content. */
export const POST_SPACING_MS = 1000;
/** How long blobs go up after the live read that let them before the next blob reads again (see the top of this file). */
export const RECHECK_MS = 10 * 1000;

/** How long a write of `bytes` may take: 10 s, and 1 s more per megabyte, at most 240 s. */
export function writeTimeoutMs(bytes: number): number {
  return Math.min(WRITE_MAX_MS, WRITE_BASE_MS + Math.ceil(Math.max(0, bytes) / 1_000_000) * 1000);
}

/** Remembered blobs are forgotten this many in a transaction. */
const BLOB_CHUNK = 200;

const refused = (error: unknown): error is GithubError => error instanceof GithubError && error.permanent;
const millisOf = (v: unknown): number | null => {
  const ms = (v as { toMillis?: () => number } | null | undefined)?.toMillis?.();
  return typeof ms === "number" && Number.isFinite(ms) ? ms : null;
};

/** The pass lost its lease: it stops, and moves nothing. */
export class LeaseLost extends Error {
  constructor() {
    super("the lease was lost");
    this.name = "LeaseLost";
  }
}

/** The pass is out of time for the next write: it hands over, and a continuation sends. */
export class HandOver extends Error {
  constructor() {
    super("out of time for the next write");
    this.name = "HandOver";
  }
}

/** A write's time, when there is that much left before the hard stop; otherwise the pass hands over before starting it. */
export function within(p: SendPass, ms: number): number {
  if (p.hardStop - p.now() < ms) throw new HandOver();
  return ms;
}

/** The lease is still this pass's, or it stops. */
export async function guard(p: SendPass): Promise<void> {
  if (!(await stillOurs(p.db, p.connId, p))) throw new LeaseLost();
}

/**
 * Wait out what is left of the second after this pass's last content POST
 * ended, the wait counting against the hard stop with the time a write of
 * `bytes` needs: one that could not finish after it is never started.
 */
export async function pace(p: SendPass, bytes: number): Promise<void> {
  const wait = p.lastPostAt === undefined ? 0 : Math.max(0, p.lastPostAt + POST_SPACING_MS - p.now());
  within(p, wait + writeTimeoutMs(bytes));
  if (wait > 0) await p.sleep(wait);
}

/**
 * A write to GitHub with the time its body needs, started only when that
 * much is left before the hard stop, and at least a second after this pass's
 * last one ended: GitHub asks that requests making content be spaced so.
 * One GitHub refuses for good, judged by its status alone, is thrown as
 * `Paused("write-refused")`, for each caller to say what it comes to: the
 * send pauses the connection, and a pull request holds its document alone.
 */
export async function write(p: SendPass, api: GithubApi, path: string, body: unknown, bytes: number): Promise<any> {
  await pace(p, bytes);
  const timeoutMs = writeTimeoutMs(bytes);
  try {
    return await api.post(path, body, { timeoutMs });
  } catch (error) {
    if (refused(error)) throw new Paused("write-refused", error.status);
    throw error;
  } finally {
    p.lastPostAt = p.now();
  }
}

const blobsOf = (p: SendPass) => connectionRef(p.db, p.connId).collection("blobs");

/** Of `shas`, those uploaded for a commit not made yet, under a day ago, with when: GitHub has them, so they are not sent again. */
export async function rememberedBlobs(p: SendPass, shas: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  const wanted = [...new Set(shas)];
  const now = p.now();
  for (let i = 0; i < wanted.length; i += 100) {
    const chunk = wanted.slice(i, i + 100);
    const snaps = await p.db.getAll(...chunk.map((sha) => blobsOf(p).doc(sha)));
    snaps.forEach((snap, j) => {
      const at = millisOf(snap.data()?.at);
      if (snap.exists && at !== null && at <= now && now - at < BLOB_MEMORY_MS) out.set(chunk[j], at);
    });
  }
  return out;
}

/** Remember a blob just uploaded, under the lease, for a day: a pass that hands over before its commit leaves it for the next. */
export async function rememberBlob(p: SendPass, sha: string): Promise<void> {
  const ref = connectionRef(p.db, p.connId);
  const now = p.now();
  const kept = await p.db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || !ours(p, snap.data()?.lease)) return false;
    tx.set(blobsOf(p).doc(sha), { at: Timestamp.fromMillis(now), expireAt: Timestamp.fromMillis(now + BLOB_MEMORY_MS) });
    return true;
  });
  if (!kept) throw new LeaseLost();
}

/**
 * Forget remembered blobs, in transactions that each check the lease first:
 * `shas`, once a commit holds them, or every one, when GitHub may no longer
 * have one. The last transaction also changes the connection as `conn` says.
 * The rest expire on their own. Throws `LeaseLost`, having forgotten nothing
 * more, when this pass no longer holds the lease.
 */
export async function forgetBlobs(p: SendPass, shas?: Iterable<string>, conn: Record<string, unknown> = {}): Promise<void> {
  const connRef = connectionRef(p.db, p.connId);
  const refs = shas ? [...new Set(shas)].map((sha) => blobsOf(p).doc(sha)) : (await blobsOf(p).get()).docs.map((d) => d.ref);
  const chunks: (typeof refs)[] = [];
  for (let i = 0; i < refs.length; i += BLOB_CHUNK) chunks.push(refs.slice(i, i + BLOB_CHUNK));
  if (chunks.length === 0 && Object.keys(conn).length > 0) chunks.push([]);
  for (let i = 0; i < chunks.length; i++) {
    const last = i === chunks.length - 1;
    const kept = await p.db.runTransaction(async (tx) => {
      const snap = await tx.get(connRef);
      if (!snap.exists || !ours(p, snap.data()?.lease)) return false;
      for (const r of chunks[i]) tx.delete(r);
      if (last && Object.keys(conn).length > 0) tx.update(connRef, conn);
      return true;
    });
    if (!kept) throw new LeaseLost();
  }
}

/**
 * Whether a tree GitHub refused with 422, naming blobs remembered at
 * `rememberedAt`, forgets every remembered blob to send them again. Not when
 * the last forgetting (`lastMs`) was under a day ago, nor when every one of
 * them was remembered since it: GitHub's answer doesn't say why it refused,
 * and a refusal that outlasts sending them again is not about them.
 */
export function forgetsRemembered(lastMs: number | null, rememberedAt: Iterable<number>, nowMs: number): boolean {
  if (lastMs === null) return true;
  if (nowMs - lastMs < FORGET_AGAIN_MS) return false;
  return [...rememberedAt].some((at) => at < lastMs);
}

/** One path of a commit's tree: a file at its git SHA, whose bytes `bytes` reads when GitHub must be sent them, or with a null SHA a deletion. */
export interface TreeWrite {
  path: string;
  gitSha: string | null;
  mode: "100644" | "100755";
  bytes?: () => Promise<Buffer | undefined>;
}

/**
 * Why a tree wasn't made, for its caller to say: no bytes for a file (`no-source`), bytes that are no longer what was planned
 * (`bytes-changed`), or GitHub naming another SHA for a blob it was sent (`blob-sha`).
 */
export class TreeFault extends Error {
  readonly reason: "no-source" | "bytes-changed" | "blob-sha";
  constructor(reason: TreeFault["reason"]) {
    super(`the tree wasn't made: ${reason}`);
    this.name = "TreeFault";
    this.reason = reason;
  }
}

/**
 * Wait out the second GitHub asks for, then read live who may read what is sent, so nothing comes between the read and the
 * write that follows it but the lease check. True when `blocks` stops it, having said why itself.
 */
async function readFirst(p: SendPass, bytes: number, blocks: () => Promise<boolean>): Promise<boolean> {
  await pace(p, bytes);
  p.lastPostAt = undefined;
  return blocks();
}

/**
 * A tree on `base` holding `writes` (see the top of this file): its SHA, the remembered blobs it names with when each was
 * remembered, and the blobs it uploaded; `forgotten`, when GitHub refused a tree naming remembered blobs and they were
 * forgotten to be sent again; or `blocked`, when `blocks`, read live before the first blob, every `RECHECK_MS` of blobs and
 * the tree, stops it. `onGithub` holds every blob GitHub has, which is named rather than sent, and gains each one uploaded.
 * A refusal for good is thrown as `Paused("write-refused")`, by `write`.
 */
export async function buildTree(
  p: SendPass,
  api: GithubApi,
  repo: string,
  base: string,
  writes: readonly TreeWrite[],
  onGithub: Set<string>,
  blocks: () => Promise<boolean>,
): Promise<{ tree: string; usedRemembered: Map<string, number>; uploaded: Set<string> } | "forgotten" | "blocked"> {
  let readAt: number | undefined;
  const entries: Record<string, unknown>[] = [];
  let inline = 0;
  // A blob an earlier pass uploaded for this commit is taken to be on GitHub still: it is named rather than sent.
  const remembered = await rememberedBlobs(p, writes.filter((w) => w.gitSha !== null && !onGithub.has(w.gitSha)).map((w) => w.gitSha as string));
  const usedRemembered = new Map<string, number>();
  const uploaded = new Set<string>();
  for (const w of writes) {
    const at = { path: w.path, mode: w.mode, type: "blob" };
    if (w.gitSha === null || onGithub.has(w.gitSha)) {
      entries.push({ ...at, sha: w.gitSha });
      continue;
    }
    if (remembered.has(w.gitSha)) {
      usedRemembered.set(w.gitSha, remembered.get(w.gitSha)!);
      entries.push({ ...at, sha: w.gitSha });
      continue;
    }
    const bytes = w.bytes ? await w.bytes() : undefined;
    if (!bytes) throw new TreeFault("no-source");
    if (!isBlob(bytes, w.gitSha)) throw new TreeFault("bytes-changed");
    if (bytes.length <= INLINE_FILE_BYTES && inline + bytes.length <= MAX_INLINE_BYTES && isUtf8Text(bytes)) {
      inline += bytes.length;
      entries.push({ ...at, content: bytes.toString("utf8") });
      continue;
    }
    // A blob is the long part of a commit: none starts once the pass's deadline has come.
    if (p.now() >= p.deadline) throw new HandOver();
    const content = bytes.toString("base64");
    if (readAt === undefined || p.now() - readAt >= RECHECK_MS) {
      readAt = p.now();
      if (await readFirst(p, content.length + 64, blocks)) return "blocked";
    }
    await guard(p);
    const made = await write(p, api, `${repo}/git/blobs`, { content, encoding: "base64" }, content.length + 64);
    if (made?.sha !== w.gitSha) throw new TreeFault("blob-sha");
    await rememberBlob(p, w.gitSha);
    // The caller's set, which may be the whole loop's: a later commit in it, another conflict's pull request say, names this blob by
    // its SHA rather than sending it again, and counts it for nothing against its budgets, as GitHub has it now.
    onGithub.add(w.gitSha);
    uploaded.add(w.gitSha);
    entries.push({ ...at, sha: w.gitSha });
  }
  // Deletions first, then the rest in path order: a path given up is gone before one that needs its place is added.
  const treeBody = { base_tree: base, tree: [...entries.filter((e) => e.sha === null), ...entries.filter((e) => e.sha !== null)] };
  if (await readFirst(p, Buffer.byteLength(JSON.stringify(treeBody)), blocks)) return "blocked";
  await guard(p);
  let tree: { sha?: unknown } | null;
  try {
    tree = await write(p, api, `${repo}/git/trees`, treeBody, Buffer.byteLength(JSON.stringify(treeBody)));
  } catch (error) {
    // A 422 for a tree that names remembered blobs may be GitHub not having one any more: forget them all and send them again,
    // with no pause, unless they were forgotten under a day ago or all remembered since. Then it is a refusal, and pauses.
    if (!(error instanceof Paused && error.status === 422 && usedRemembered.size > 0)) throw error;
    const last = millisOf((await connectionRef(p.db, p.connId).get()).data()?.blobsForgottenAt);
    if (!forgetsRemembered(last, usedRemembered.values(), p.now())) throw error;
    await forgetBlobs(p, undefined, { blobsForgottenAt: Timestamp.fromMillis(p.now()), dirty: true });
    console.warn(`[github] outbound: remembered blobs forgotten, ${p.connId}`);
    return "forgotten";
  }
  if (typeof tree?.sha !== "string" || tree.sha === "") throw new GithubError("GitHub named no tree", 0, false);
  return { tree: tree.sha, usedRemembered, uploaded };
}

/**
 * The commit of `tree` on `parents`, read live first (see the top of this file): the second GitHub asks for is waited out, then
 * `blocks` reads who may read what it carries, then the lease is checked, then it is made, so nothing comes between the read and
 * the commit. Its SHA, or null when `blocks` stops it, having said why itself.
 */
export async function checkedCommit(p: SendPass, api: GithubApi, repo: string, commit: { message: string; tree: string; parents: string[] }, blocks: () => Promise<boolean>): Promise<string | null> {
  const bytes = Buffer.byteLength(commit.message) + 256;
  if (await readFirst(p, bytes, blocks)) return null;
  await guard(p);
  const made = await write(p, api, `${repo}/git/commits`, { message: commit.message, tree: commit.tree, parents: commit.parents }, bytes);
  const sha = made?.sha;
  if (typeof sha !== "string" || sha === "") throw new GithubError("GitHub named no commit", 0, false);
  return sha;
}

/**
 * Move `branch` to `commit`, forward only, read live first as the commit is: the second waited out, then `blocks`, then the lease,
 * then the move. `moved`; `blocked` when `blocks` stops it; or, GitHub refusing it, the branch's head as GitHub has it then, null for
 * a branch gone (a head at `commit` is a move GitHub made after all).
 */
export async function checkedMove(
  p: SendPass,
  api: GithubApi,
  repoId: number | string,
  repo: string,
  branch: string,
  commit: string,
  blocks: () => Promise<boolean>,
): Promise<"moved" | "blocked" | { refused: { sha: string; tree: string } | null }> {
  await pace(p, 256);
  if (await blocks()) return "blocked";
  await guard(p);
  try {
    // GitHub names a branch in a ref's path with its slashes as they are, each part encoded. A write like the rest, whatever
    // follows it, the commit status included, waits its second after it ended.
    await api.patch(`${repo}/git/refs/heads/${branchPath(branch)}`, { sha: commit, force: false }, { timeoutMs: within(p, writeTimeoutMs(256)) }).finally(() => (p.lastPostAt = p.now()));
    return "moved";
  } catch (error) {
    if (!refused(error)) throw error;
    // GitHub's words are undocumented: the head alone says what happened.
    const after = await readHead(api, repoId, branch);
    return after?.sha === commit ? "moved" : { refused: after };
  }
}
