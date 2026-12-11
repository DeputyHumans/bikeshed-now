// SPDX-License-Identifier: Apache-2.0
// How a pull request of Bikeshed's ends: closed by Bikeshed when its document no longer needs it, seen merged or closed on GitHub for settling, and let go of once settled (SPEC §27).

/**
 * **Closed by Bikeshed** (call 7): one whose document is in the Trash, or
 * stops syncing, withheld, refused, left alone by .bikeshedignore or moved
 * out of the tree, is read first, then closed with a comment saying why,
 * its branch deleted while Bikeshed's commit is still its head, and its `pr`
 * let go of; the document then stands as it would have with none.
 * `closing`, written once the comment is made, says it once however many
 * passes GitHub's failures take, and marks the close as Bikeshed's own, so
 * it is never settled as a person's or a bot's. A mapping's removal, or its
 * connection's, closes its pull requests the same way first, waiting for
 * GitHub unless it can never be asked (`closeRemoved`, ruling 5a-R23).
 *
 * **Seen closed on GitHub** (call 6): each loop that any record has a pull
 * request open, the pulls step lists those open into the connected branch,
 * once, and reads each one the list leaves out (`seeClosed`). Merged, or
 * closed by a person, it is marked `closed`, for ingest to settle: the
 * document becomes exactly GitHub's copy at its place (lib/github/ingest.ts).
 * What it carried is first read from what its head held at the close, when
 * its record holds a commit written ahead (`next`, lib/github/pulls.ts).
 * Closed by a bot, by the `pull_request` webhook's sender at that close
 * (`closers`), it changes nothing in Bikeshed: it is let go of, its branch
 * deleted while still Bikeshed's own, and the document, still changed on
 * both sides, gets a new one. A close whose webhook was missed, or whose
 * kept closer is from an earlier close, is a person's. One Bikeshed is
 * closing itself is never seen so.
 *
 * A pull request retargeted to another branch and merged or closed there is
 * let go of as a bot's close is: the connected branch never had that answer.
 * So is one GitHub has no more, answering 404, or refuses for good to show:
 * closed by nobody, nothing of it is settled or dropped.
 *
 * **Let go of** (`settledPull`): settled, or found changed in Bikeshed since
 * it was carried, or its record left alone by .bikeshedignore, for which a
 * pass plans nothing (decision 8), ingest writes `closing` beside `closed`,
 * with what a merge left where Bikeshed has the document as its record's
 * GitHub side (ruling 6a-R20), and the pulls step deletes its branch while
 * Bikeshed's commit is still its head, or, merged, the head GitHub merged, so
 * a branch a person pushed to after closing stays, and lets `pr` go
 * (`finishSettled`).
 */

import type { DocumentData } from "firebase-admin/firestore";
import { FieldValue } from "firebase-admin/firestore";
import { asDocId, docRef } from "../address";
import { GithubError, installationApi, type GithubApi } from "./client";
import { Paused, readHead } from "./branch";
import { closerOf, closingComment, pullRecordOf, samePull, type PullRecord } from "./conflicts";
import { connectionRef, ours } from "./lease";
import type { PlannedItem } from "./outbound";
import { closePull, commentOn, deleteBranch, getPull, listOpenPulls, readPull, type Pull } from "./pullio";
import { guard, HandOver, LeaseLost, pace } from "./commit";
import { recordOf, type SendPass } from "./send";

const DELETE = FieldValue.delete();
const byString = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const baseName = (p: string) => p.slice(p.lastIndexOf("/") + 1);
/** GitHub refusing for good. */
export const refused = (error: unknown): error is GithubError => error instanceof GithubError && error.permanent;
/** GitHub asking Bikeshed to wait: a 429, or a transient refusal naming how long. */
export const rateLimited = (error: unknown): boolean => error instanceof GithubError && !error.permanent && (error.status === 429 || error.retryAfter !== undefined);

const millisOf = (v: unknown): number | null => {
  const ms = (v as { toMillis?: () => number } | null | undefined)?.toMillis?.();
  return typeof ms === "number" && Number.isFinite(ms) ? ms : null;
};

/** What a request about one pull request needs: the pass, GitHub as the App, the repository, and the connected branch's name. */
export interface Gh {
  p: SendPass;
  api: GithubApi;
  repoId: number | string;
  branch: string;
}

/** Where a record for a document never sent goes: its mapping's root and the path the plan has for it. */
export type Place = Pick<PlannedItem, "root" | "path">;

/**
 * A request that makes something on GitHub: paced as the send's are, at least a second after the last ended and never past the hard
 * stop, the lease checked just before it.
 */
export async function paced<T>(p: SendPass, bytes: number, call: () => Promise<T>): Promise<T> {
  await pace(p, bytes);
  await guard(p);
  try {
    return await call();
  } finally {
    p.lastPostAt = p.now();
  }
}

/**
 * Write a document's `pr` ahead of a request, or with `next` null let it go, under the lease and only while its record still holds
 * `expect`, or whatever it holds (`any`): a record changed since leaves the document for the next loop. A document never sent gets a
 * record for it alone, naming no file, at `at`; one let go of with nothing else in it goes.
 */
export async function keepPr(p: SendPass, docId: string, at: Place, expect: PullRecord | undefined | "any", next: PullRecord | null): Promise<boolean> {
  const connRef = connectionRef(p.db, p.connId);
  const ref = connRef.collection("items").doc(docId);
  const kept = await p.db.runTransaction(async (tx) => {
    const c = await tx.get(connRef);
    if (!c.exists || !ours(p, c.data()?.lease)) return "lost" as const;
    const snap = await tx.get(ref);
    const had = recordOf(snap.data());
    if (expect !== "any" && !samePull(had?.pr, expect)) return "moved" as const;
    if (next !== null && !had) tx.set(ref, { root: at.root, path: at.path, paths: {}, version: null, gitOf: {}, pr: next });
    else if (next !== null) tx.update(ref, { pr: next });
    else if (had && Object.keys(had.paths).length === 0 && had.version === null) tx.delete(ref);
    else if (had) tx.update(ref, { pr: DELETE });
    return "kept" as const;
  });
  if (kept === "lost") throw new LeaseLost();
  return kept === "kept";
}

/** The name a pull request says a document by: its file name, or the last part of its path when it has none. */
export const fileNameOf = (data: DocumentData | undefined, path: string): string => (typeof data?.fileName === "string" && data.fileName !== "" ? data.fileName : baseName(path));

/**
 * Delete `pr`'s branch while it is still Bikeshed's own, its head one of `heads`: a branch a person pushed to stays. A branch GitHub
 * won't show or delete is left as it is. Whether it was deleted.
 */
export async function deleteOwn(gh: Gh, pr: PullRecord, heads: (string | undefined)[]): Promise<boolean> {
  let there: { sha: string } | null;
  try {
    there = await readHead(gh.api, gh.repoId, pr.branch);
  } catch (error) {
    if (error instanceof Paused) return false;
    throw error;
  }
  if (!there || !heads.includes(there.sha)) return false;
  try {
    await paced(gh.p, 256, () => deleteBranch(gh.api, gh.repoId, pr.branch));
    return true;
  } catch (error) {
    if (!refused(error)) throw error;
    return false;
  }
}

/** Let a document's `pr` go, whatever its record holds, deleting `pr`'s branch when that is still its own: at its start or at its commit. */
export async function drop(gh: Gh, docId: string, at: Place, pr: PullRecord, ours_: boolean): Promise<void> {
  if (ours_) await deleteOwn(gh, pr, [pr.base, pr.head, pr.next]);
  await keepPr(gh.p, docId, at, "any", null);
}

/**
 * Close a pull request of Bikeshed's that its document no longer needs (call 7), from as far as a pass got before. One seen closed
 * already (`closed`) is only let go of (`finishSettled`), its branch deleted while still Bikeshed's own or, merged, while its head
 * is still the one GitHub merged, as GitHub's own Delete branch does (ruling 5a-R56). Otherwise it is read
 * first: one a person or GitHub closed or merged meanwhile is not Bikeshed's to close, and is left as it is, `pr` and all, for
 * settling to read (`settles`); a removal, which leaves nothing to settle, lets it go. A read GitHub refuses for good says nothing,
 * and the close goes on. Otherwise a comment says why, then `closing` is written, so a pass that stops part way finishes without
 * saying it again and settling knows the close for Bikeshed's own; then the close, the branch deleted while its head is Bikeshed's
 * own (`head`, or a commit written ahead, `next`), so a branch a person pushed to stays, and `pr` let go of, under the lease. GitHub
 * refusing the comment, the close or the deletion for good does what else it can, and failing the deletion for now leaves the
 * branch: either way the record lets go. A wait GitHub asks for is thrown, `closing` kept. One not opened yet is let go of as a
 * refusal lets go: its branch deleted while still its own. `left` when nothing was closed and `pr` stays; `refused` when GitHub
 * refused the close for good and the branch is still there, so the pull request may still be open.
 */
export async function closeOne(gh: Gh, docId: string, at: Place, pr: PullRecord, why: "trash" | "stopped", fileName: string, settles = true): Promise<"closed" | "left" | "refused"> {
  const { p, api, repoId } = gh;
  const n = pr.number;
  if (n === undefined) {
    await drop(gh, docId, at, pr, true);
    return "closed";
  }
  if (pr.closed !== undefined) {
    await finishSettled(gh, docId, at, pr);
    return "closed";
  }
  let now = pr;
  let closing = pr.closing === true;
  if (!closing) {
    let seen: Awaited<ReturnType<typeof getPull>> | "unknown";
    try {
      seen = await getPull(api, repoId, n);
    } catch (error) {
      if (!refused(error)) throw error;
      seen = "unknown";
    }
    if (seen !== "unknown" && seen?.state === "closed" && settles) return "left";
    closing = seen === "unknown" || seen?.state === "open";
    if (closing) {
      const comment = closingComment(fileName, why, gh.branch);
      await paced(p, Buffer.byteLength(comment) + 256, () => commentOn(api, repoId, n, comment));
      now = { ...pr, closing: true };
      if (!(await keepPr(p, docId, at, pr, now))) return "left";
    }
  }
  let refusedClose = false;
  if (closing) {
    try {
      await paced(p, 256, () => closePull(api, repoId, n));
    } catch (error) {
      if (!refused(error)) throw error;
      refusedClose = true;
      console.warn(`[github] pull request #${n} wasn't closed: ${p.connId} ${error.status}`);
    }
  }
  let deleted = false;
  try {
    deleted = await deleteOwn(gh, now, [now.head ?? now.base, now.next]);
  } catch (error) {
    if (!(error instanceof GithubError) || rateLimited(error)) throw error;
    console.warn(`[github] a closed pull request's branch is left: ${p.connId} ${error.status}`);
  }
  await keepPr(p, docId, at, "any", null);
  return refusedClose && !deleted ? "refused" : "closed";
}

/** The pauses under which GitHub can never be asked about the repository again: the App removed, or the repository gone. */
const UNASKABLE: readonly string[] = ["app-removed", "repo-gone"];

/**
 * A mapping removed, or its connection disconnected (lib/github/reconcile.ts): each pull request of Bikeshed's its records name is
 * closed as a document that no longer syncs closes its own (call 7), its `pr` let go of, before the records go, and nothing in
 * Bikeshed is touched. The removal waits for it (ruling 5a-R23): `waiting`, nothing asked, while GitHub asks for a wait; and GitHub
 * failing a close for now is `retry`, with that failure, for this mapping alone, the rest of the pass going on before it is tried
 * again. A wait GitHub asks for meanwhile is thrown, for the pass to keep. It goes ahead without closing them only when GitHub can
 * never be asked about the repository, the App removed or the repository gone, or refuses one's close for good, and then logs each
 * pull request it leaves open, by its number. `deadline` when the pass's time ran out first.
 */
export async function closeRemoved(p: SendPass, folderId: string): Promise<"done" | "deadline" | "waiting" | { retry: GithubError }> {
  const connRef = connectionRef(p.db, p.connId);
  const conn = (await connRef.get()).data();
  if (!conn) return "done";
  const open: [string, Place, PullRecord][] = [];
  for (const d of (await connRef.collection("items").where("root", "==", folderId).get()).docs) {
    // One seen closed, settled or not, has only its branch to delete: nothing is left to settle once the mapping goes.
    const pr = pullRecordOf(d.data().pr);
    if (pr) open.push([d.id, { root: folderId, path: typeof d.data().path === "string" ? d.data().path : "" }, pr]);
  }
  if (open.length === 0) return "done";
  open.sort(([a], [b]) => byString(a, b));
  const leave = (prs: PullRecord[]) => {
    // By number alone: a branch holds the document's file name, which a log's readers may not see.
    const said = prs.map((pr) => (pr.number !== undefined ? `#${pr.number}` : "(no number)")).join(", ");
    console.warn(`[github] a removed mapping left ${prs.length} pull request${prs.length === 1 ? "" : "s"} open: ${said}, ${p.connId}`);
  };
  if (conn.state === "paused" && UNASKABLE.includes(String(conn.reason))) {
    const still = open.map(([, , pr]) => pr).filter((pr) => pr.closed === undefined);
    if (still.length > 0) leave(still);
    return "done";
  }
  if ((millisOf(conn.retryAt) ?? 0) > p.now()) return "waiting";
  const gh: Gh = { p, api: installationApi(Number(conn.installationId), Number(conn.repoId)), repoId: conn.repoId, branch: String(conn.branch) };
  const left: PullRecord[] = [];
  for (const [docId, at, pr] of open) {
    if (p.worked && p.now() >= p.deadline) return "deadline";
    try {
      const data = (await docRef(p.db, asDocId(docId)).get()).data();
      if ((await closeOne(gh, docId, at, pr, "stopped", fileNameOf(data, at.path), false)) === "refused") left.push(pr);
      p.worked = true;
    } catch (error) {
      if (error instanceof HandOver) return "deadline";
      if (rateLimited(error)) throw error;
      // GitHub failing it for now: this mapping waits, and the rest of the pass goes on.
      if (error instanceof GithubError && !error.permanent) {
        console.warn(`[github] a removed mapping's pull request waits: ${p.connId} ${error.status}`);
        if (left.length > 0) leave(left);
        return { retry: error };
      }
      // Refused for good, the token say: GitHub will never close it for Bikeshed.
      if (!refused(error)) throw error;
      left.push(pr);
    }
  }
  if (left.length > 0) leave(left);
  return "done";
}

/**
 * What GitHub made of each open pull request of Bikeshed's in `open`, those whose records the pass serves, each numbered (call 6): one
 * paged list of those open into the connected branch, then each it leaves out read alone. Merged, or closed by a person, it is marked
 * `closed`, for ingest to settle, with what it carried as `carried` reads it from the head GitHub closed it at, for a record holding a
 * commit written ahead (`next`); closed by a bot, it is let go of, its branch deleted while still Bikeshed's own, so its document gets
 * a new one. One closed with no closer kept for it is marked too, for ingest to ask again (`closerOf`). One GitHub has no more, or
 * refuses for good to show, is closed by nobody, and let go of as a bot's close is: nothing settles and nothing is dropped, and a read
 * that will never say more holds nothing for good (decision 6, ruling 6a-R9). One still open is left as it is. Answers what each record
 * it changed now holds, null for one let go of. A wait GitHub asks for stops it, what was seen kept; GitHub failing otherwise leaves
 * the rest for a later loop, `blind`: what it couldn't read may have closed.
 */
export async function seeClosed(
  gh: Gh,
  conn: DocumentData,
  open: [string, Place, PullRecord][],
  carried?: (docId: string, pr: PullRecord, head: string) => Promise<PullRecord>,
): Promise<{ seen: Map<string, PullRecord | null>; wait?: GithubError; blind?: true }> {
  const seen = new Map<string, PullRecord | null>();
  if (open.length === 0) return { seen };
  const { p, api, repoId } = gh;
  const stopped = (error: unknown): { wait?: GithubError; blind?: true } => {
    if (rateLimited(error)) return { wait: error as GithubError };
    if (!(error instanceof GithubError)) throw error;
    console.warn(`[github] pull requests not read: ${p.connId} ${error.status}`);
    return { blind: true };
  };
  let listed: Set<number>;
  try {
    listed = new Set((await listOpenPulls(api, repoId, gh.branch)).map((x) => x.number));
  } catch (error) {
    return { seen, ...stopped(error) };
  }
  for (const [docId, at, pr] of open) {
    if (listed.has(pr.number!)) continue;
    let pull: Pull | "gone";
    try {
      pull = await readPull(api, repoId, pr.number!);
    } catch (error) {
      return { seen, ...stopped(error) };
    }
    if (pull !== "gone" && pull.state === "open") continue;
    if (pull === "gone" || pull.baseRef !== gh.branch || (!pull.merged && closerOf(conn.closers, pull, p.now()) === "bot")) {
      // A bot's close changes nothing in Bikeshed, and nor does a merge or a close into another branch, the pull request retargeted
      // there: the connected branch never had that answer (ruling 5a-R56); nor one GitHub has no more or won't ever show, closed by
      // nobody (decision 6). The document, still changed on both sides, gets a new one.
      try {
        await finishSettled(gh, docId, at, pr);
      } catch (error) {
        const why = stopped(error);
        if (why.wait) return { seen, ...why };
        continue;
      }
      seen.set(docId, null);
      continue;
    }
    // A commit written ahead whose record never caught up: what the head GitHub closed it at holds says what it carried (decision 7).
    let now = pr;
    if (pr.next !== undefined && carried) {
      try {
        now = await carried(docId, pr, pull.headSha);
      } catch (error) {
        return { seen, ...stopped(error) };
      }
    }
    const marked: PullRecord = { ...now, closed: { merged: pull.merged, at: pull.closedAt ?? p.now(), bot: false, ...(pull.merged && pull.headSha !== "" ? { head: pull.headSha } : {}) } };
    if (await keepPr(p, docId, at, pr, marked)) seen.set(docId, marked);
  }
  return { seen };
}

/**
 * Let go of a pull request seen closed, settled or let go of in Bikeshed: its branch deleted while Bikeshed's commit is still its head,
 * or, merged, while its head is still the one GitHub merged, a person's commit included, as GitHub's own Delete branch does, the pull
 * request keeping every commit it merged (ruling 5a-R56); so a branch a person pushed to after the close or the merge stays. `pr`
 * dropped under the lease. GitHub failing the deletion for now leaves the branch, logged; a wait it asks for is thrown.
 */
export async function finishSettled(gh: Gh, docId: string, at: Place, pr: PullRecord): Promise<void> {
  try {
    await deleteOwn(gh, pr, [pr.head ?? pr.base, pr.next, pr.closed?.merged ? pr.closed.head : undefined]);
  } catch (error) {
    if (!(error instanceof GithubError) || rateLimited(error)) throw error;
    console.warn(`[github] a settled pull request's branch is left: ${gh.p.connId} ${error.status}`);
  }
  await keepPr(gh.p, docId, at, pr, null);
}
