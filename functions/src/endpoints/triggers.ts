// SPDX-License-Identifier: Apache-2.0
// The functions nobody calls: Firestore triggers and the two schedules (SPEC §2, §4, §14, §19, §27).

import { onDocumentCreated, onDocumentWritten } from "firebase-functions/v2/firestore";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { logger } from "firebase-functions/v2";
import { withMonitor } from "@sentry/node";
import { GITHUB_APP_PRIVATE_KEY, REGION, RESEND_API_KEY, githubSync } from "../config";
import { Timestamp, type DocumentReference, type Firestore } from "firebase-admin/firestore";
import { inheritedMarker, isMappingRoot, markerOf } from "../lib/github/marker";
import { emailEnabled } from "../email/send";
import { kick } from "../lib/github/kicks";
import { runPass } from "../lib/github/reconcile";
import { runMove, type MoveJob } from "../lib/accountmove";
import { purgeExpired } from "../lib/purge";
import { expireDue } from "../lib/expire";
import { recordExpiries, recordPurge } from "../lib/metrics";
import { flushReports } from "../lib/report";
import { normalizeEmail } from "../lib/access";
import { actedThrough, type Actor } from "../lib/actor";
import { refreshLatest } from "../lib/latest";
import { membershipOf } from "../lib/folders";
import { syncPublicProjection } from "../lib/publicdoc";
import { annotationEvents, commentEvents, recordTriggered, versionEvents } from "../lib/events";
import { db } from "./runtime";
import { asDocId, docRef as docRefOf } from "../lib/address";
import { isPurged } from "../lib/acl";

// ---------------------------------------------------------------------------
// Comment notifications — the only non-HTTP function in the codebase
// ---------------------------------------------------------------------------

/**
 * Tell the people in a thread that somebody replied.
 *
 * Bounded BY CONSTRUCTION rather than by infrastructure: one trigger, a
 * recipient set of owner plus prior participants minus the author, and a
 * per-(recipient, document) cooldown stored on the user record. No queue, no
 * scheduler, no cron — because the moment this needs any of those, it has become
 * a notification system, and this product does not have one.
 */
export const onCommentCreated = onDocumentCreated(
  {
    document:
      "docs/{docId}/versions/{versionId}/annotations/{annId}/comments/{commentId}",
    region: REGION,
    secrets: [RESEND_API_KEY],
  },
  async (event) => {
    const comment = event.data?.data();
    if (!comment) return;
    const { versionId, annId } = event.params;
    const docId = asDocId(event.params.docId);

    const authorEmail = normalizeEmail(String(comment.authorEmail || ""));
    const actor = comment.actor as Actor | undefined;

    const docRef = docRefOf(db(), docId);
    const [docSnap, annSnap, siblingSnap] = await Promise.all([
      docRef.get(),
      docRef
        .collection("versions")
        .doc(versionId)
        .collection("annotations")
        .doc(annId)
        .get(),
      docRef
        .collection("versions")
        .doc(versionId)
        .collection("annotations")
        .doc(annId)
        .collection("comments")
        .get(),
    ]);
    if (!docSnap.exists) return;
    const doc = docSnap.data() || {};

    const recipients = new Set<string>();
    const owner = normalizeEmail(String(doc.ownerEmail || ""));
    if (owner) recipients.add(owner);
    // A new suggestion is for the people who can decide it: only they can
    // clear it, and until they do it holds back the next version (SPEC §22).
    const suggestion = comment.opensSuggestion === true ? annSnap.data()?.suggestion : null;
    const deciders = suggestion ? membershipOf(doc).approverMembers : [];
    for (const e of deciders) recipients.add(normalizeEmail(e));
    // People are found by account where a comment names one, and by address
    // only where it does not: an address somebody has since moved from (SPEC
    // §14) finds nobody, so they would stop hearing about the thread, and the
    // author's own stale address would not exclude them from their own notice.
    const uidOf = (c: Record<string, unknown>): string | null => {
      const uid = c.authorUid ?? (c.actor as { uid?: unknown } | undefined)?.uid;
      return typeof uid === "string" && uid ? uid : null;
    };
    const authorUid = uidOf(comment);
    const uids = new Set<string>(authorUid ? [authorUid] : []);
    for (const c of siblingSnap.docs) {
      const d = c.data() ?? {};
      const uid = uidOf(d);
      if (uid) {
        uids.add(uid);
        continue;
      }
      const e = normalizeEmail(String(d.authorEmail || ""));
      if (e) recipients.add(e);
    }
    const accounts = uids.size
      ? await db().getAll(...[...uids].map((uid) => db().collection("users").doc(uid)))
      : [];
    let authorNow = "";
    for (const account of accounts) {
      const e = normalizeEmail(String(account.data()?.email || ""));
      if (!e) continue;
      if (account.id === authorUid) authorNow = e;
      else recipients.add(e);
    }
    recipients.delete(authorEmail);
    if (authorNow) recipients.delete(authorNow);
    if (recipients.size === 0) return;

    const quote = String(annSnap.data()?.anchor?.exact ?? "").slice(0, 300);
    // A generated opener restates the change, which the notice shows as the
    // change itself; only a note the author wrote is worth repeating.
    const body =
      suggestion && comment.generated === true ? "" : String(comment.body ?? "").slice(0, 2000);
    const title = typeof doc.title === "string" ? doc.title : docId;
    // What it came through, in the words stored with it (lib/actor.ts).
    const via = actedThrough(actor).via;

    const { claimCommentCooldown, sendCommentNotice, uidForEmail } = await import("../email/notify");
    for (const email of recipients) {
      const uid = await uidForEmail(db(), email);
      // No account yet means no cooldown record and no preference to honour.
      // Staying silent is the right default: they were never told about the
      // document either.
      if (!uid) continue;
      if (!(await claimCommentCooldown(db(), uid, docId, suggestion ? "suggestion" : "comment"))) continue;
      await sendCommentNotice(email, {
        authorEmail,
        docTitle: title,
        quote,
        body,
        via,
        // As read above, so the link names the address it has now (SPEC §4).
        doc: { id: docId, data: doc },
        versionId,
        // "Reply in context" opens the document on this thread (SPEC §14).
        threadId: annId,
        ...(suggestion
          ? { suggestion: { replacement: String(suggestion.replacement ?? "").slice(0, 300) } }
          : {}),
      });
    }
  },
);

// ---------------------------------------------------------------------------
// Moving an account (SPEC §14, ADR 0020)
// ---------------------------------------------------------------------------

/**
 * Finish moving an account to the address Google renamed it to.
 *
 * Fires when a job becomes `pending`, and on nothing else: its own `done` or
 * `blocked` is a write to the same record. `retry: true` because a move left
 * half done is the one outcome worse than not starting, and `runMove` resumes
 * from wherever a failed attempt stopped. The long timeout is the point of
 * being a trigger: the work is a recompute of everything the person can see.
 */
export const moveAccount = onDocumentWritten(
  { document: "accountMoves/{jobId}", region: REGION, retry: true, timeoutSeconds: 540, memory: "512MiB" },
  async (event) => {
    const before = event.data?.before?.data();
    const after = event.data?.after?.data() as MoveJob | undefined;
    if (!after || after.state !== "pending" || before?.state === "pending") return;
    await runMove(db(), event.params.jobId, after);
  },
);

// ---------------------------------------------------------------------------
// The Trash's daily job (SPEC §4, ADR 0025)
// ---------------------------------------------------------------------------

/**
 * Once a day, delete forever whatever has been in the Trash for 30 days, and
 * finish any purge a run left part way. One of two scheduled jobs here, with
 * the hourly expiry below: every notice is still decided when something is
 * read or written, and this exists only because nothing reads a Trash nobody
 * opens. A run stops short of its timeout and says `more`, and the next
 * carries on.
 *
 * Its counts go to its own log as `trash_purge`, the event
 * docs/operations/monitoring.md names. Private: Cloud Scheduler calls it
 * with its own identity, and setup grants no one else the invoker role.
 *
 * Each run checks in with Sentry as the `purge-expired-trash` monitor, which
 * says when a day passes with no run or a run fails, and sends its counts as
 * metrics (`lib/metrics.ts`, ADR 0059). Without a DSN the check-ins and the
 * counts go nowhere and the job runs as before.
 */
export const purgeExpiredTrash = onSchedule(
  { schedule: "every day 03:17", timeZone: "Etc/UTC", region: REGION, timeoutSeconds: 540, retryCount: 0 },
  () =>
    withMonitor(
      "purge-expired-trash",
      async () => {
        const started = Date.now();
        const report = await purgeExpired(db(), started);
        logger.info("trash_purge", { event: "trash_purge", ...report, ms: Date.now() - started });
        recordPurge(report);
        await flushReports();
      },
      { schedule: { type: "crontab", value: "17 3 * * *" }, timezone: "Etc/UTC", checkinMargin: 15, maxRuntime: 10, failureIssueThreshold: 1, recoveryThreshold: 1 },
    ),
);

// ---------------------------------------------------------------------------
// The hourly expiry (SPEC §17, ADR 0029)
// ---------------------------------------------------------------------------

/**
 * Once an hour, make private every document and folder whose date has passed,
 * and clear the date (lib/expire.ts). Until it runs, a passed date freezes as
 * it always has, owner-only, so the hour can delay access but never widen it.
 * No minimum instances: an idle hour costs nothing.
 *
 * Its counts go to its own log as `expiry_applied`, the event
 * docs/operations/monitoring.md names. Private, as the Trash's job is: Cloud
 * Scheduler calls it with its own identity. It checks in with Sentry as the
 * `apply-expiries` monitor, an interval of an hour rather than a minute of
 * the hour, because Cloud Scheduler picks the minute, and sends its counts as
 * metrics (`lib/metrics.ts`).
 */
export const applyExpiries = onSchedule(
  { schedule: "every 60 minutes", timeZone: "Etc/UTC", region: REGION, timeoutSeconds: 540, retryCount: 0 },
  () =>
    withMonitor(
      "apply-expiries",
      async () => {
        const started = Date.now();
        const report = await expireDue(db(), started);
        logger.info("expiry_applied", { event: "expiry_applied", ...report, ms: Date.now() - started });
        recordExpiries(report);
        await flushReports();
      },
      { schedule: { type: "interval", value: 1, unit: "hour" }, timezone: "Etc/UTC", checkinMargin: 15, maxRuntime: 10, failureIssueThreshold: 2, recoveryThreshold: 1 },
    ),
);

// ---------------------------------------------------------------------------
// The change log (SPEC §4, §19, ADR 0016)
// ---------------------------------------------------------------------------

/**
 * Three triggers record the changes that many paths make: a version (every
 * publisher, the in-app commit, the operator's withdrawal), a thread (the
 * browser directly, and the server), and a comment. A trigger on the
 * collection catches every writer, including ones added later.
 *
 * `retry: true`, which `onCommentCreated` does not have: a thrown error there
 * loses an email, which it would rather do than send one twice, but a lost
 * event here is the one failure the log cannot report. Retrying is safe
 * because recording is idempotent: each event is created under the
 * CloudEvent's id, so a redelivery finds it and writes nothing.
 */
export const recordVersionEvent = onDocumentWritten(
  { document: "docs/{docId}/versions/{versionId}", region: REGION, retry: true },
  async (event) => {
    const { versionId } = event.params;
    const docId = asDocId(event.params.docId);
    const before = event.data?.before?.data();
    const after = event.data?.after?.data();
    // The count refreshLatest writes back onto the version moves nothing more.
    if (before && after && typeof before.words !== "number" && typeof after.words === "number") return;
    await recordTriggered(db(), docId, event.id, versionEvents(versionId, before, after));
    // The same write moves what the document says about its current version:
    // the card's "Updated", by whom and through what, and its reading time.
    const moved = await refreshLatest(db(), docId, versionId, after);
    // And what its public mirror says of when and how long. A document neither
    // public nor in a folder, whose reach might be public, has no mirror.
    if (moved && (moved.visibility === "public" || (typeof moved.folderId === "string" && moved.folderId))) {
      await syncPublicProjection(db(), docId);
    }
  },
);

export const recordThreadEvent = onDocumentWritten(
  { document: "docs/{docId}/versions/{versionId}/annotations/{annId}", region: REGION, retry: true },
  async (event) => {
    const { versionId, annId } = event.params;
    const docId = asDocId(event.params.docId);
    await recordTriggered(
      db(),
      docId,
      event.id,
      annotationEvents(versionId, annId, event.data?.before?.data(), event.data?.after?.data()),
    );
  },
);

export const recordCommentEvent = onDocumentCreated(
  {
    document: "docs/{docId}/versions/{versionId}/annotations/{annId}/comments/{commentId}",
    region: REGION,
    retry: true,
  },
  async (event) => {
    const { versionId, annId, commentId } = event.params;
    const docId = asDocId(event.params.docId);
    await recordTriggered(db(), docId, event.id, commentEvents(versionId, annId, commentId, event.data?.data()));
  },
);

// ---------------------------------------------------------------------------
// GitHub sync: what changed inside a synced tree (SPEC §27)
// ---------------------------------------------------------------------------

/** What a document does that GitHub has to follow: a file renamed in Bikeshed among them, since a name travels (N1). */
const SYNC_EVENTS = new Set(["version.published", "version.withdrawn", "doc.moved", "doc.placed", "doc.trashed", "doc.restored", "file.renamed"]);

/** The events whose `from` is a folder the document left, whose tree may have held its copy: a move of its home, and of a listing (ADR 0055). */
const LEAVES_A_FOLDER = new Set(["doc.moved", "doc.placed"]);

const idOf = (v: unknown): string | null => (typeof v === "string" && v !== "" ? v : null);

/**
 * A document's first version: the connection to kick, from its own marker or,
 * when it has none, from its folder's, which it is then given. The document
 * and its folder are read in the transaction that writes the marker, so one
 * moved out of the tree, or deleted forever, while this runs is read again and
 * left alone, never handed the marker of a folder it has left; and the
 * transaction's read is the only read of the document, so it is still two.
 */
async function firstVersion(firestore: Firestore, docRef: DocumentReference): Promise<string | null> {
  return firestore.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    const data = snap.data();
    const own = markerOf(data);
    if (own) return own.conn;
    const folderId = idOf(data?.folderId);
    if (!snap.exists || isPurged(data) || !folderId) return null;
    const folder = (await tx.get(firestore.collection("folders").doc(folderId))).data();
    const marker = markerOf(folder);
    if (!marker) return null;
    // Merge, and not `updatedAt`: marking a document is not an edit to it.
    tx.set(docRef, inheritedMarker(docRef.id, folder, data), { merge: true });
    return marker.conn;
  });
}

/**
 * Every version, move, Trash, restore and file rename already writes an
 * event to the document's log, so one trigger on the log sees every path
 * that does it, the ones added later included, and no write path carries a
 * hook. It turns what it sees inside a tree into a kick for that tree's
 * connection (lib/github/kicks.ts). Whether to look at all is settled from
 * the event alone, with no read: the flag, the event's type and who made it.
 * A change GitHub itself made (`channel: "github"`) is not news. An event it
 * does look at costs one read of the document, and writes nothing outside a
 * tree.
 *
 * A move reads the folder it left too, since the document now says only where
 * it is, and so does a listing somebody else added, moved or took out
 * (`doc.placed`), whose tree may have been where it synced from (ruling R45):
 * at most two reads. And a document's first version (`v1`) with no marker,
 * from a path that made it without one (the operator's
 * `scripts/publish.mjs --folder`), is settled from its folder in a
 * transaction, `firstVersion` above.
 *
 * `retry: true`: a lost kick is a tree that stays behind. Retrying is safe
 * because a kick is created under the event and the connection, and a
 * redelivery finds it.
 */
export const githubDocEvents = onDocumentCreated(
  { document: "docs/{docId}/events/{eventId}", region: REGION, retry: true },
  async (event) => {
    if (githubSync() === "off") return;
    const ev = event.data?.data() as { type?: unknown; version?: unknown; actor?: { channel?: unknown }; data?: { from?: unknown } } | undefined;
    if (!ev || typeof ev.type !== "string" || !SYNC_EVENTS.has(ev.type)) return;
    if (ev.actor?.channel === "github") return;
    const docId = asDocId(event.params.docId);
    const type = ev.type;
    const firestore = db();
    const docRef = docRefOf(firestore, docId);
    const done = new Set<string>();
    const ask = async (conn: string) => {
      if (done.has(conn)) return;
      done.add(conn);
      await kick(firestore, event.id, { conn, source: "doc", ref: docId, type, at: Timestamp.now() });
    };
    // A document is made with `v1`, so the event itself says it is the first version: the folder is read for no other.
    if (type === "version.published" && ev.version === "v1") {
      const conn = await firstVersion(firestore, docRef);
      if (conn) await ask(conn);
      return;
    }
    const own = markerOf((await docRef.get()).data());
    if (own) await ask(own.conn);
    if (LEAVES_A_FOLDER.has(type)) {
      const from = idOf(ev.data?.from);
      if (from) {
        const left = markerOf((await firestore.collection("folders").doc(from).get()).data());
        if (left) await ask(left.conn);
      }
    }
  },
);

/**
 * The pauses nobody is mailed about: a person chose `by-owner`, its owner put
 * the folder in the Trash for `trashed`, and `flag-off` is the deployment's,
 * which the trigger never sees anyway, returning while the flag is off.
 */
const UNMAILED_PAUSES: readonly string[] = ["by-owner", "trashed", "flag-off"];

/** A mapping's root that has just gone to `paused` from anything else, for a pause its owner is told of. A new reason while it stays paused is not a new pause. */
function pausedNow(folderId: string, before: Record<string, unknown> | undefined, after: Record<string, unknown> | undefined): boolean {
  if (!isMappingRoot(folderId, after)) return false;
  const now = (after?.sync ?? {}) as Record<string, unknown>;
  const had = (before?.sync ?? {}) as Record<string, unknown>;
  return now.state === "paused" && had.state !== "paused" && !UNMAILED_PAUSES.includes(String(now.reason));
}

/**
 * Mail the folder's owner, at the address their account has now, once a day
 * at most for each folder (email/notify.ts `claimPauseMail`), and nobody else.
 * With email off nothing is claimed and the renderer is never loaded. The
 * claim is spent before the send, so a send that fails costs that day's
 * message; the caller catches whatever this throws, so it never retries the
 * trigger or holds up the folder's kicks.
 */
async function mailPause(folderId: string, folder: Record<string, unknown>): Promise<void> {
  if (!emailEnabled()) return;
  const ownerUid = typeof folder.ownerUid === "string" ? folder.ownerUid : "";
  if (!ownerUid) return;
  const { claimPauseMail, sendSyncPaused } = await import("../email/notify");
  const to = await claimPauseMail(db(), ownerUid, folderId);
  if (!to) return;
  const sync = (folder.sync ?? {}) as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === "string" && v !== "" ? v : undefined);
  await sendSyncPaused(to, {
    folderId,
    folder: text(folder.name) ?? "A folder",
    repo: text(sync.repo),
    branch: text(sync.branch),
    reason: text(sync.reason),
  });
}

/**
 * A folder inside a tree changes name, place, Trash state, reach or owner, or
 * gains or loses the tree's marker: its tree needs another look, and so does
 * the tree it left. A new owner is a mapping's owner check to make again, as
 * when an account moves to a new address. Compared on the two sides of the
 * write with no read, and a folder in no tree, before or after, costs nothing.
 *
 * It is also where every pause Bikeshed makes becomes visible, the
 * connection's or the mapping's, since each is written to the mapping's root
 * (lib/github/reconcile.ts `rootStatus`): a root that goes to `paused` from
 * anything else mails its owner (`mailPause`). It binds the email key for that
 * alone, and reads nothing more for any other write.
 */
export const githubFolderWrites = onDocumentWritten(
  { document: "folders/{folderId}", region: REGION, retry: true, secrets: [RESEND_API_KEY] },
  async (event) => {
    if (githubSync() === "off") return;
    const before = event.data?.before?.data();
    const after = event.data?.after?.data();
    const was = markerOf(before);
    const is = markerOf(after);
    if (!was && !is) return;
    const folderId = event.params.folderId;
    if (pausedNow(folderId, before, after)) {
      // The email never holds up sync: a claim, an import or a send that fails is logged and the kicks still go.
      try {
        await mailPause(folderId, after ?? {});
      } catch (e) {
        console.warn(`[email] sync paused notice failed: ${(e as Error).message}`);
      }
    }
    const same = (k: string) => JSON.stringify(before?.[k] ?? null) === JSON.stringify(after?.[k] ?? null);
    const moved = ["name", "parentId", "trashed", "reach", "ownerEmail"].some((k) => !same(k)) || JSON.stringify(was) !== JSON.stringify(is);
    if (!moved) return;
    const firestore = db();
    for (const conn of new Set([was?.conn, is?.conn])) {
      if (conn) await kick(firestore, event.id, { conn, source: "folder", ref: folderId, type: "folder.write", at: Timestamp.now() });
    }
  },
);

/**
 * One pass of the reconciler for each kick (lib/github/reconcile.ts), which
 * holds the connection's lease, so one branch has one pass at a time and a
 * kick that finds it held leaves `dirty` for the holder to loop on. The lease
 * is `{ holder, run, until }`: the holder is the event's id, which a retry
 * keeps, and the run is each attempt's own. A pass that died without letting
 * go, at the timeout or out of memory, is retried. While its lease is live,
 * the retry finds the same holder in another run, and throws, so the platform
 * delivers again with backoff; once the lease expires, ten minutes being
 * longer than the 540-second timeout, the retry takes it. A second delivery of
 * the event, or a timed-out instance still running beside its retry, is
 * refused the same way, so the lease stays with one pass. Only the attempt
 * whose holder and run it names lets it go or hands it over.
 *
 * `retry: true`: a transient failure, GitHub's or Firestore's, is thrown, and
 * the retried pass carries on, since every step writes only what changes; a
 * lasting one from GitHub is a pause, never a retry. 540 seconds, of which a
 * pass uses 480 before a continuation kick carries on, and 2 GiB, the size
 * sending to GitHub needs (lib/github/send.ts). One pass to an instance: a
 * commit may hold 200 MiB of files, so the platform's own 80 sharing those
 * 2 GiB could end one another. Twenty instances at most; past them an event
 * waits with the platform, and the alert on event delivery says so when it
 * waits long. It binds the App's private key alone: it acts as the App, never
 * as a person, and needs neither the webhook's secret nor the client's. Like
 * every trigger that retries, it deploys by name only with `--force`, which
 * the deploy passes (functions/test/wiring.test.js).
 */
export const githubReconcile = onDocumentCreated(
  { document: "githubKicks/{id}", region: REGION, retry: true, timeoutSeconds: 540, memory: "2GiB", concurrency: 1, maxInstances: 20, secrets: [GITHUB_APP_PRIVATE_KEY] },
  async (event) => {
    const k = event.data?.data() as { conn?: unknown; source?: unknown; ref?: unknown; type?: unknown } | undefined;
    if (!k || typeof k.conn !== "string") return;
    await runPass(db(), k.conn, { kick: { source: k.source, ref: k.ref, type: k.type }, holder: event.id });
  },
);
