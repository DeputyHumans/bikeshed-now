// SPDX-License-Identifier: Apache-2.0
// The commit status `bikeshed/sync`: how Bikeshed took each push, counted, worded, and posted on the head a pass read and on its own commit (SPEC §27).

/**
 * At the end of each loop that has something certain to say, a pass tells
 * GitHub how it took the branch, as the commit status `bikeshed/sync`. It
 * counts only: never a name, and never a document's path.
 *
 * **What it says** (`statusFor`), the first row that applies: a mapping
 * paused is `error`, "Bikeshed paused docs" or "Bikeshed paused 3 folders";
 * anything refused, sent in part, not synced, changed on GitHub or taken
 * there is `failure`, "Bikeshed: 2 not synced, 1 waiting"; anything that
 * waits for something to pass on its own, or pages still coming in, is
 * `pending`, "Bikeshed: 1 waiting" or "Bikeshed is bringing in 40 more";
 * otherwise `success`, "Synced with Bikeshed". When an import from that head
 * left open threads on the versions it replaced, "; 2 open comments stay on
 * earlier versions" follows, and a later pass at the same head keeps the
 * count it posted. What is kept off GitHub on purpose is not counted at all:
 * a document withheld from a public repository, one .bikeshedignore leaves
 * alone, whole or in part, and a loose page's copy changed in Bikeshed, which
 * stays there by design while another page sends that file (rulings 4b-R15,
 * 4b-R40). The description is at most 140 characters, as GitHub takes it:
 * the comments go first, then the waiting count, and a path still too long
 * is cut where a folder's name or a word ends.
 *
 * **Where.** On the head the loop read, and on the commit it made, if it
 * made one, each with the tally as it stands then, its own commit carrying
 * no comments, since no import came from it. A loop that settled nothing,
 * having only brought files in or met a pause, posts only what it knows for
 * certain: a mapping paused, or pages still arriving. With no mapping left
 * to send for, the branch's head is read to say a mapping is paused.
 *
 * **When not.** Nothing is posted while the connection itself is paused,
 * since GitHub may be what refuses; nor when the head, state and words are
 * those it posted last (`status` on the connection, kept only once GitHub
 * took one). GitHub refusing it for good, 403 or 404, as an installation
 * from before the App asked for statuses does, pauses nothing: it is noted
 * (`statusRefusedAt`) and not asked again for an hour. Any other failure is
 * logged and left for the next loop. A post is a content POST like the
 * send's, a second after the last one ended and never past the hard stop,
 * and nothing about it changes how the pass ends. `target_url` links to the
 * folder in Bikeshed when the connection has one mapping, and never names
 * GitHub's own site.
 */

import type { DocumentData } from "firebase-admin/firestore";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { publicOrigin } from "../../config";
import { GithubError, installationApi, type GithubApi } from "./client";
import { readHead } from "./branch";
import { connectionRef, ours } from "./lease";
import { POST_SPACING_MS, writeTimeoutMs, type SendPass, type Settled } from "./send";

/** The context every status Bikeshed posts is under. */
export const STATUS_CONTEXT = "bikeshed/sync";
/** The longest description GitHub takes. */
export const DESCRIPTION_MAX = 140;
/** After GitHub refuses a status for good, how long before it is asked again. */
export const STATUS_REFUSED_MS = 60 * 60 * 1000;

/** How a loop took the branch, counted. `paused` holds each paused mapping's path, `""` for the repository's root. */
export interface Tally {
  synced: number;
  waiting: number;
  notSynced: number;
  arriving: number;
  paused: string[];
  leftBehind: number;
}

export type StatusState = "success" | "pending" | "failure" | "error";

export interface CommitStatus {
  state: StatusState;
  description: string;
}

/**
 * Why a document waits for something that passes on its own or in Bikeshed: someone in the editor, a suggestion, an expiry,
 * access, GitHub's removal or move its owner decides, a paused folder, or a file GitHub hasn't handed over yet.
 */
const WAITS: ReadonlySet<string> = new Set([
  "editing",
  "suggestion",
  "accepted",
  "expired",
  "no-access",
  "removed-on-github",
  "moved-on-github",
  "move-refused-on-github",
  "folder-paused",
  "unreadable-on-github",
]);

/** How an item or a page counts: synced, waiting, not synced, or, kept off GitHub on purpose, not at all. */
export function countAs(it: { state: string; reason?: string }): "synced" | "waiting" | "notSynced" | null {
  if (it.state === "synced") return "synced";
  if (it.reason === "public-repo" || it.reason === "ignored") return null;
  if (it.state === "partial" && it.reason === "shared-file") return null;
  // A page that doesn't come in is refused, but for one GitHub didn't hand over in time, held: it comes in later.
  if (it.state === "held" && WAITS.has(String(it.reason))) return "waiting";
  return "notSynced";
}

/** The items and pages a loop settled, counted. */
export function countOf(items: Iterable<{ state: string; reason?: string }>, pages: Iterable<{ state: string; reason?: string }> = []): Pick<Tally, "synced" | "waiting" | "notSynced"> {
  const out = { synced: 0, waiting: 0, notSynced: 0 };
  for (const it of [...items, ...pages]) {
    const as = countAs(it);
    if (as) out[as] += 1;
  }
  return out;
}

/** The comments clause, after which the description is matched to read a count back. */
const comments = (c: number) => (c === 1 ? "; 1 open comment stays on an earlier version" : `; ${c} open comments stay on earlier versions`);
const COMMENTS = /; (\d+) open comments? stays? on (?:an )?earlier versions?$/;

/** How many open comments a description says stay behind: 0 when it says none. */
export function commentsIn(description: unknown): number {
  const m = typeof description === "string" ? COMMENTS.exec(description) : null;
  return m ? Number(m[1]) : 0;
}

/**
 * `head`, with the clauses after it while all fit in 140 characters, the last dropped first. A head still too long is cut where
 * a folder's name or a word ends, an ellipsis after it: never inside a word, and never inside a character.
 */
function fit(head: string, ...clauses: string[]): string {
  for (let n = clauses.length; n >= 0; n--) {
    const whole = head + clauses.slice(0, n).join("");
    if (whole.length <= DESCRIPTION_MAX) return whole;
  }
  for (let i = DESCRIPTION_MAX - 1; i > 0; i--) {
    if (head[i] === "/" && i + 2 <= DESCRIPTION_MAX) return `${head.slice(0, i + 1)}…`;
    if (head[i] === " ") return `${head.slice(0, i)}…`;
  }
  // Every head here has a space after "Bikeshed", so this is never reached.
  return `${head.slice(0, DESCRIPTION_MAX - 1)}…`;
}

/** What the status says, by the first row that applies (see the top of this file). */
export function statusFor(t: Tally): CommitStatus {
  const left = t.leftBehind > 0 ? [comments(t.leftBehind)] : [];
  if (t.paused.length > 0) {
    const what = t.paused.length === 1 ? (t.paused[0] === "" ? "/" : t.paused[0]) : `${t.paused.length} folders`;
    return { state: "error", description: fit(`Bikeshed paused ${what}`, ...left) };
  }
  if (t.notSynced > 0) {
    const waiting = t.waiting > 0 ? [`, ${t.waiting} waiting`] : [];
    // The comments are dropped before the waiting count: the clauses go from the last.
    return { state: "failure", description: fit(`Bikeshed: ${t.notSynced} not synced`, ...waiting, ...left) };
  }
  if (t.arriving > 0) return { state: "pending", description: fit(`Bikeshed is bringing in ${t.arriving} more`, ...left) };
  if (t.waiting > 0) return { state: "pending", description: fit(`Bikeshed: ${t.waiting} waiting`, ...left) };
  return { state: "success", description: fit("Synced with Bikeshed", ...left) };
}

const SHA = /^[0-9a-f]{40}$/;
const millis = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
/** GitHub refused a status within the hour, so it isn't asked. */
const refusedLately = (conn: DocumentData, nowMs: number): boolean => {
  const at = millis(conn.statusRefusedAt);
  return at !== null && nowMs - at < STATUS_REFUSED_MS;
};

/**
 * Post `status` on `sha` for the connection as `conn` holds it, unless it says what was posted last, the connection is paused,
 * this pass no longer holds its lease, GitHub refused one within the hour, or there is no time left before the hard stop. Never
 * throws: what GitHub answers is kept on the connection, a refusal for good as `statusRefusedAt`, and anything else logged.
 */
export async function postStatus(p: SendPass, api: GithubApi, conn: DocumentData, sha: string, status: CommitStatus & { targetUrl?: string }): Promise<void> {
  if (!SHA.test(sha) || conn.state === "paused" || !ours(p, conn.lease) || refusedLately(conn, p.now())) return;
  const had = conn.status as { sha?: unknown; state?: unknown; description?: unknown } | undefined;
  if (had?.sha === sha && had.state === status.state && had.description === status.description) return;
  const body = { state: status.state, description: status.description, context: STATUS_CONTEXT, ...(status.targetUrl ? { target_url: status.targetUrl } : {}) };
  const timeoutMs = writeTimeoutMs(Buffer.byteLength(JSON.stringify(body)));
  const wait = p.lastPostAt === undefined ? 0 : Math.max(0, p.lastPostAt + POST_SPACING_MS - p.now());
  if (p.hardStop - p.now() < wait + timeoutMs) return;
  if (wait > 0) await p.sleep(wait);
  const ref = connectionRef(p.db, p.connId);
  const keep = (patch: Record<string, unknown>) =>
    p.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists && ours(p, snap.data()?.lease)) tx.update(ref, patch);
    });
  try {
    try {
      await api.post(`/repositories/${encodeURIComponent(String(conn.repoId))}/statuses/${sha}`, body, { timeoutMs });
    } finally {
      p.lastPostAt = p.now();
    }
    await keep({ status: { sha, state: status.state, description: status.description, at: Timestamp.fromMillis(p.now()) }, ...(conn.statusRefusedAt !== undefined ? { statusRefusedAt: FieldValue.delete() } : {}) });
  } catch (error) {
    if (error instanceof GithubError && error.permanent && (error.status === 403 || error.status === 404)) {
      // The App may not post statuses here: nothing pauses, and it isn't asked again for an hour.
      await keep({ statusRefusedAt: p.now() }).catch(() => undefined);
      console.warn(`[github] status refused: ${p.connId} ${error.status}`);
      return;
    }
    console.warn(`[github] status not posted: ${p.connId} ${error instanceof GithubError ? error.status : ((error as Error)?.name ?? "error")}`);
  }
}

/**
 * What a loop leaves for its status: what the send settled; the head a loop read that settled nothing, which says only what is
 * certain; or, with no mapping left to send for, nothing but a mapping's pause, said on the branch's head.
 */
export type Report = { kind: "sent"; settled: Settled } | { kind: "read"; head: string } | { kind: "paused" };

/** A pass as its status reads it: the connection's status as the pass found it, and what ingest took in at which head. */
export interface StatusPass extends SendPass {
  /** `status` on the connection when the pass started: the comments a head was said to leave are read back from it. */
  foundStatus?: unknown;
  ingested?: { head: string; leftBehind?: number };
}

/** The open threads imports from `sha` left: those said already at that head when the pass started, and those this pass's imports left there. */
function leftBehindAt(p: StatusPass, sha: string): number {
  const found = p.foundStatus as { sha?: unknown; description?: unknown } | undefined;
  const said = found?.sha === sha ? commentsIn(found.description) : 0;
  return said + (p.ingested?.head === sha ? (p.ingested.leftBehind ?? 0) : 0);
}

/** Tell GitHub how this loop took the branch (see the top of this file). Never throws. */
export async function reportStatus(p: StatusPass, report: Report): Promise<void> {
  try {
    const ref = connectionRef(p.db, p.connId);
    const conn = (await ref.get()).data();
    if (!conn || conn.state === "paused" || !ours(p, conn.lease) || refusedLately(conn, p.now())) return;
    const mappings = (await ref.collection("mappings").get()).docs.map((d) => ({ id: d.id, m: d.data() }));
    const paused = mappings.filter(({ m }) => m.state === "paused").map(({ m }) => (typeof m.path === "string" ? m.path : "")).sort();
    const arriving = mappings.reduce((n, { m }) => n + (Number.isSafeInteger(m.arriving) && m.arriving > 0 ? (m.arriving as number) : 0), 0);
    // Settling nothing, a loop knows for certain only that a mapping is paused or that pages are still coming in.
    if (report.kind !== "sent" && paused.length === 0 && (report.kind === "paused" || arriving === 0)) return;
    const api = installationApi(Number(conn.installationId), Number(conn.repoId));
    let head: string;
    if (report.kind === "paused") {
      const read = await readHead(api, conn.repoId, String(conn.branch));
      if (!read) return;
      head = read.sha;
    } else head = report.kind === "sent" ? report.settled.head : report.head;
    const counts = report.kind === "sent" ? countOf(Object.values(report.settled.items), report.settled.pages) : countOf([]);
    const commit = report.kind === "sent" ? report.settled.commit : undefined;
    const origin = publicOrigin();
    const targetUrl = mappings.length === 1 && origin !== "" ? `${origin}/folder/${encodeURIComponent(mappings[0].id)}` : undefined;
    // The head read first, then the commit made on it, so the branch's own head is the one the connection keeps.
    for (const sha of commit !== undefined && commit !== head ? [head, commit] : [head]) {
      const status = statusFor({ ...counts, arriving, paused, leftBehind: sha === head ? leftBehindAt(p, sha) : 0 });
      const now = (await ref.get()).data();
      if (!now) return;
      await postStatus(p, api, now, sha, { ...status, ...(targetUrl ? { targetUrl } : {}) });
    }
  } catch (error) {
    console.warn(`[github] status not posted: ${p.connId} ${error instanceof GithubError ? error.status : ((error as Error)?.name ?? "error")}`);
  }
}

