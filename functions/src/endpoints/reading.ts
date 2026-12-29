// SPDX-License-Identifier: Apache-2.0
// Reading statistics: the activity feed, how each part was read, view heartbeats and unlocking (SPEC §2, §15).

import { onRequest, type Request } from "firebase-functions/v2/https";
import { FieldValue } from "firebase-admin/firestore";
import { MAX_BEAT_MS, MAX_SESSION_MS } from "../config";
import {
  canManageSharing,
  canRead,
  frozenForReader,
  isDocEditor,
  isMember,
  isTrashed,
  tokenMatches,
  type DocAclData,
} from "../lib/acl";
import { listReach, loadReadAccess } from "../lib/reach";
import { actorFrom, isAutomated, resolveCaller } from "../lib/actor";
import { activityPage, decodeFeedCursor } from "../lib/changefeed";
import { applyBeat, heldTotals, parseDetail, totalsWrite, DETAIL_VERSION, type StoredSession } from "../lib/engagement";
import { decodeSessionCursor, engagementReport, INPUT_FILTERS, versionAsked, type InputFilter } from "../lib/engagementReport";
import { linkGrantRef, linkProofFor, grantTokenOf, recordLinkGrant } from "../lib/linkgrant";
import { noteReader } from "../lib/presence";
import { readerProjection } from "../lib/publicdoc";
import { reportError } from "../lib/report";
import { badRequest, jsonBody, noStore, rejectMethod, safeSegment, strParam } from "../lib/http";
import { db, now, PLAIN } from "./runtime";
import { addressOf, resolveDoc, resolveDocWith } from "../lib/address";

// ---------------------------------------------------------------------------
// Reading statistics
// ---------------------------------------------------------------------------

/**
 * GET /activity?docId=…&before=… — one page of a document's Activity panel,
 * newest first: its change log and its reading sessions, each saying who acted
 * and through what (SPEC §17, ADR 0023).
 *
 * Editors only, as the panel always was: who read a document, and how, is a
 * different kind of fact from how many did. Somebody who cannot read the
 * document gets the absent id's 404; a reader who is not an editor, 403.
 */
async function serveActivity(req: Request, res: import("express").Response): Promise<void> {
  noStore(res);
  if (rejectMethod(req, res, ["GET"])) return;
  const caller = await resolveCaller(req);
  if (!caller) { res.status(401).end(); return; }
  const asked = strParam(req, "docId");
  if (!asked || !safeSegment(asked)) { badRequest(res, "invalid or missing docId"); return; }
  const cursor = decodeFeedCursor(strParam(req, "before"));
  if ("error" in cursor) { badRequest(res, cursor.error); return; }

  const found = await resolveDoc(db(), asked);
  const data = found?.snap.data();
  if (!found || !data || !canRead(data, caller) || frozenForReader(data, caller)) { res.status(404).end(); return; }
  if (!isDocEditor(data, caller.uid, caller.emailLower)) { res.status(403).end(); return; }
  res.status(200).json(await activityPage(db(), found.ref, data, caller, cursor));
}

/**
 * GET /engagement?docId=…&version=…&input=…&sessions=1&before=… — how each
 * part of a version was read, by every reader or by those reading with a mouse
 * or by touch (`input`, `all` when none is named), and on request one page of
 * its sessions, newest first (SPEC §4 "Engagement", ADR 0062). The current
 * version when none is named.
 *
 * The owner's alone, as sharing is: a reader who is not the owner gets 403,
 * editors included, and somebody who cannot read the document the absent id's
 * 404. No client reads these records from Firestore, so this, and the tool and
 * the command that share its report, are the only gate.
 */
async function serveEngagement(req: Request, res: import("express").Response): Promise<void> {
  noStore(res);
  if (rejectMethod(req, res, ["GET"])) return;
  const caller = await resolveCaller(req);
  if (!caller) { res.status(401).end(); return; }
  const asked = strParam(req, "docId");
  if (!asked || !safeSegment(asked)) { badRequest(res, "invalid or missing docId"); return; }
  const named = strParam(req, "version");
  if (named && !safeSegment(named)) { badRequest(res, "invalid version"); return; }
  const after = decodeSessionCursor(strParam(req, "before"));
  if (after && "error" in after) { badRequest(res, after.error); return; }
  const input = strParam(req, "input") || "all";
  if (!INPUT_FILTERS.includes(input as InputFilter)) { badRequest(res, "input is all, mouse or touch"); return; }

  const found = await resolveDoc(db(), asked);
  const data = found?.snap.data();
  if (!found || !data || !canRead(data, caller) || frozenForReader(data, caller)) { res.status(404).end(); return; }
  if (!canManageSharing(data, caller.emailLower)) { res.status(403).end(); return; }
  const current = typeof data.currentVersion === "string" && data.currentVersion ? data.currentVersion : null;
  const chosen = await versionAsked(found.ref, current, named);
  if ("error" in chosen) { res.status(404).json({ error: chosen.error }); return; }
  const sessions = strParam(req, "sessions") === "1";
  res.status(200).json(await engagementReport(db(), found.ref, current, chosen.version, { sessions, after: after as [number, number, string] | null, input: input as InputFilter }));
}

/** A client-supplied sessionId becomes a document id, so it is opaque and bounded. */
const SESSION_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;

/** gRPC's ABORTED: a transaction that ran out of attempts against others writing the same records. */
const ABORTED = 10;

/** A beat's detail, or null; one that cannot even be read is dropped, never the beat with it. */
function detailOf(raw: unknown): ReturnType<typeof parseDetail> {
  try {
    return parseDetail(raw);
  } catch (err) {
    console.warn("recordView: detail dropped unread", (err as Error)?.name);
    return null;
  }
}

/**
 * POST /view — a reading heartbeat.
 *
 * `ms` is the session's ABSOLUTE accumulated active time, never a delta. The
 * server derives the delta itself, so a retried, duplicated or reordered beat is
 * a no-op rather than a double count, and a dropped final beacon costs at most
 * one beat interval.
 *
 * Two branches that matter more than the arithmetic:
 *
 *  - ANONYMOUS readers of a non-private document are counted but never
 *    identified. The session records `uid: null` and is never rolled into
 *    `viewers/{uid}`, because there is no identity to roll into. No IP, no
 *    fingerprint, no unique-visitor estimation: sessions are counted, people are
 *    not (SPEC §17).
 *
 *  - AUTOMATED reads record `ms: 0` into `stats.apiReads` and never touch
 *    `stats.views` or `stats.totalMs`. An agent fetching a document forty times
 *    would otherwise make both meaningless, and reading *time* is not a concept
 *    that applies to a machine fetch at all.
 */
export const recordView = onRequest(PLAIN, async (req, res) => {
  // GET /activity rides on this function, as /thumb's reads ride on
  // contentProxy: one more route, not one more function whose public invoker
  // a deploy could fail to grant without any check noticing (SPEC §2).
  if (req.path === "/activity") {
    await serveActivity(req, res);
    return;
  }
  if (req.path === "/engagement") {
    await serveEngagement(req, res);
    return;
  }
  if (rejectMethod(req, res, ["POST"])) return;
  noStore(res); // before any branch can return — see noStore()
  const caller = await resolveCaller(req);

  const body = jsonBody(req) as {
    docId?: unknown;
    versionId?: unknown;
    sessionId?: unknown;
    ms?: unknown;
    k?: unknown;
    surface?: unknown;
    final?: unknown;
    detail?: unknown;
  } | null;
  const asked = typeof body?.docId === "string" ? body.docId : "";
  const versionId = typeof body?.versionId === "string" ? body.versionId : "";
  const sessionId = typeof body?.sessionId === "string" ? body.sessionId : "";
  if (!asked || !safeSegment(asked)) {
    badRequest(res, "invalid or missing docId");
    return;
  }
  if (!versionId || !safeSegment(versionId)) {
    badRequest(res, "invalid or missing versionId");
    return;
  }
  if (!SESSION_ID_RE.test(sessionId)) {
    badRequest(res, "invalid or missing sessionId");
    return;
  }
  // The embed page says it is one; the viewer says nothing (SPEC §4). Any
  // other value is a client this server does not know.
  if (body?.surface !== undefined && body.surface !== "embed") {
    badRequest(res, "invalid surface");
    return;
  }
  const embedded = body?.surface === "embed";

  const found = await resolveDoc(db(), asked);
  if (!found) {
    res.status(404).end();
    return;
  }
  const { ref: docRef, snap: docSnap } = found;
  const docData = docSnap.data() as DocAclData;
  // The same proof the content took: a view of an unlisted document without its
  // key is a view of nothing, and answering otherwise would confirm the id.
  const k = typeof body?.k === "string" ? body.k.trim() : null;
  const proof = await linkProofFor(docRef, docData, caller, k);
  const access = frozenForReader(docData, caller) ? null : await loadReadAccess(db(), docData, caller, proof);
  if (access === null) {
    res.status(404).end();
    return;
  }
  const basis = access.basis;

  const actor = caller ? actorFrom(caller, req) : null;
  const automated = isAutomated(actor);
  // A public folder's reader read a public page; a folder key's, an unlisted one.
  const via: "app" | "unlisted" | "public" =
    basis === "member" ? "app" : basis === "public" || basis === "folder-public" ? "public" : "unlisted";

  const rawMs = typeof body?.ms === "number" && Number.isFinite(body.ms) ? body.ms : 0;
  const claimedMs = automated
    ? 0
    : Math.min(Math.max(0, Math.floor(rawMs)), MAX_SESSION_MS);

  const sessionRef = docRef.collection("views").doc(sessionId);
  const viewerRef = caller ? docRef.collection("viewers").doc(caller.uid) : null;

  // How each part was read, for the owner alone (SPEC §4 "Engagement", ADR
  // 0062). Not an agent's, which reads no part, and not the owner's own, which
  // would drown their readers in their proofreading. A detail that is not
  // exactly one is dropped and the beat's time still counts.
  const detail = automated || (caller && canManageSharing(docData, caller.emailLower)) ? null : detailOf(body?.detail);
  const engagementRef = detail ? docRef.collection("engagement").doc(versionId) : null;
  // A reader who turned analytics off adds to the totals and is never listed.
  // Their account says so, not the beat: the app reads the switch a moment
  // after sign-in, and the embed page cannot read it at all.
  const accountRef = detail && caller ? db().collection("users").doc(caller.uid) : null;
  const listedRef = engagementRef?.collection("sessions").doc(sessionId) ?? null;
  const unlistedRef = engagementRef?.collection("unlisted").doc(sessionId) ?? null;
  // A version that is not current must exist, or a made-up id would grow totals nobody can reach.
  const versionRef = detail && versionId !== (docSnap.data() as { currentVersion?: unknown }).currentVersion ? docRef.collection("versions").doc(versionId) : null;
  // A native retry may follow a successful commit whose acknowledgement was
  // lost. One HTTP beat must not consume another cap on each callback attempt.
  let beatCeiling: number | undefined;

  // `withDetail` false is the same beat with its engagement left out: what
  // runs when the detail's part of it failed, so the visit and its time are
  // never lost to it (below).
  const beat = (withDetail: boolean) => db().runTransaction(async (tx) => {
    const sessionSnap = await tx.get(sessionRef);
    const viewerSnap = viewerRef ? await tx.get(viewerRef) : null;
    // Every read before any write, as a transaction must.
    const [totalsSnap, listedSnap, unlistedSnap, versionSnap, accountSnap] = withDetail && engagementRef
      ? await Promise.all([
          tx.get(engagementRef),
          tx.get(listedRef!),
          tx.get(unlistedRef!),
          versionRef ? tx.get(versionRef) : Promise.resolve(null),
          accountRef ? tx.get(accountRef) : Promise.resolve(null),
        ])
      : [null, null, null, null, null];

    // A session belongs to whoever opened it. Refuse to extend someone else's.
    const ownerUid = sessionSnap.exists ? (sessionSnap.data()?.uid ?? null) : null;
    if (sessionSnap.exists && ownerUid !== (caller?.uid ?? null)) {
      return { ok: false as const };
    }

    const isNewSession = !sessionSnap.exists;
    const isNewViewer = Boolean(viewerSnap && !viewerSnap.exists);
    const storedMs = isNewSession ? 0 : Number(sessionSnap.data()?.ms ?? 0);
    beatCeiling ??= storedMs + MAX_BEAT_MS;
    const delta = Math.max(0, Math.min(claimedMs, beatCeiling) - storedMs);
    const sessionMs = storedMs + delta;
    // A read is reading: a beat reporting no new time is a tab nobody is looking
    // at, which must not lift a document in Recent or clear "New since you read
    // it". Measured against what was claimed, not `delta`, because a session past
    // its ceiling adds nothing and its reader is still there (SPEC §4).
    const read = isNewSession || isNewViewer || rawMs > storedMs;

    tx.set(
      sessionRef,
      {
        sessionId,
        uid: caller?.uid ?? null,
        email: caller?.emailLower ?? null,
        versionId,
        ms: sessionMs,
        via,
        automated,
        ...(embedded ? { embedded: true } : {}),
        ...(actor ? { actor } : {}),
        ...(isNewSession ? { startedAt: now() } : {}),
        lastBeatAt: now(),
      },
      { merge: true },
    );

    if (viewerRef && caller && !automated) {
      tx.set(
        viewerRef,
        {
          uid: caller.uid,
          email: caller.emailLower,
          views: FieldValue.increment(isNewSession ? 1 : 0),
          totalMs: FieldValue.increment(delta),
          ...(isNewViewer ? { firstViewedAt: now() } : {}),
          ...(read ? { lastViewedAt: now() } : {}),
        },
        { merge: true },
      );
    }

    tx.set(
      docRef,
      {
        stats: {
          // Members receive this map. Reading identities belong only in the
          // editor-gated views/viewers records, including on legacy documents.
          lastViewedByEmail: FieldValue.delete(),
          ...(automated
          ? { apiReads: FieldValue.increment(isNewSession ? 1 : 0) }
          : {
              views: FieldValue.increment(isNewSession ? 1 : 0),
              viewers: FieldValue.increment(isNewViewer ? 1 : 0),
              totalMs: FieldValue.increment(delta),
              // How many of those visits came through an embed: a part of
              // `views`, never added to it.
              ...(embedded ? { embeds: FieldValue.increment(isNewSession ? 1 : 0) } : {}),
              ...(read ? { lastViewedAt: now() } : {}),
            }),
        },
        // `updatedAt` is deliberately NOT touched: it means "bumped on every
        // publish", and a read must not masquerade as a publish.
      },
      { merge: true },
    );

    if (withDetail && detail && engagementRef && (!versionSnap || versionSnap.exists)) {
      const stored = (snap: { exists: boolean; data: () => unknown } | null): StoredSession | null => {
        const data = snap?.exists ? (snap.data() as StoredSession | undefined) : undefined;
        return data?.v === DETAIL_VERSION ? data : null;
      };
      const held = stored(listedSnap) ?? stored(unlistedSnap);
      const applied = applyBeat(held, detail, delta, { sessionId, versionId });
      if (applied) {
        const listed = accountSnap?.data()?.analyticsOptOut !== true;
        const heldAt = held as (StoredSession & { startedAt?: unknown }) | null;
        tx.set(listed ? listedRef! : unlistedRef!, {
          ...applied.session,
          // Named only where listed, and by account alone: the owner's view
          // reads the address when it is asked for, so an account that moves
          // address reads under its new one and no second copy of it is kept.
          uid: listed ? (caller?.uid ?? null) : null,
          ...(embedded ? { embedded: true } : {}),
          startedAt: heldAt?.startedAt ?? now(),
          lastBeatAt: now(),
        });
        // A reader who turned analytics off mid-session leaves the list now; one who turned it on joins it.
        const other = listed ? unlistedSnap : listedSnap;
        if (other?.exists) tx.delete(listed ? unlistedRef! : listedRef!);
        const totals = totalsWrite(
          heldTotals(totalsSnap?.exists ? (totalsSnap.data() as Record<string, unknown>) : undefined),
          applied.session,
          applied.inc,
          (n) => FieldValue.increment(n),
          now(),
        );
        if (totals) tx.set(engagementRef, totals, { merge: true });
      }
    }

    return { ok: true as const, ms: sessionMs };
  });

  // How each part was read is worth less than whether it was read at all. A
  // detail that cannot be written, from a defect, a refused write or a totals
  // record too contended to take another beat, costs that beat its detail and
  // nothing else: the same beat runs again without it. The ceiling is the one
  // the first run set, so a first run that did commit, its answer lost, adds
  // no time twice (ADR 0062).
  let result: Awaited<ReturnType<typeof beat>>;
  try {
    result = await beat(detail !== null);
  } catch (err) {
    if (detail === null) throw err;
    const code = (err as { code?: unknown })?.code;
    console.warn("recordView: beat kept without its engagement detail", code ?? (err as Error)?.name);
    // Contention is load, not a defect; anything else is one.
    if (code !== ABORTED) await reportError(err, "recordView.engagement");
    result = await beat(false);
  }

  if (!result.ok) {
    res.status(409).json({ error: "sessionId belongs to another reader" });
    return;
  }
  // A reader who is not a member is counted for the members, never named
  // (SPEC §16, ADR 0061). A member is in presence by name already, and an
  // agent is not reading. `final` is the session's last beat, as a tab leaves.
  if (basis !== "member" && !automated) await noteReader(found.id, sessionId, body?.final === true);
  res.status(200).json({ ms: result.ms });
});

/**
 * POST /unlock — what a reader who is not a member is told about a document,
 * and the one place an unlisted document's link is exchanged for access.
 *
 * Body `{ docId, k? }`, where `docId` is the document's id or any address it
 * has had and has not retired (SPEC §4). 200 with the reader projection
 * (lib/publicdoc.ts), which carries the document's `docId` and current
 * `address`, when the caller may read it: a public document, an unlisted one
 * with its key, or an unlisted one this account holds a current link grant
 * for. A signed-in caller who presents the key is granted, because the
 * security rules cannot see a URL and that is how they let a link holder
 * comment (SPEC §17).
 *
 * A member of a private document who named it by an address is told
 * `{ docId, address }` and nothing more: enough for the viewer to open the
 * record it may read directly. Named by its id, that member gets the 404,
 * as before, since `docs/{docId}` is theirs to read.
 *
 * Everything else is one identical 404: absent, retired, private, unlisted
 * without the key or with a wrong one, and a grant from before the link was
 * rotated (SPEC §1.4b). The key travels in the body, never the query, so it
 * stays out of request logs.
 *
 * A document a folder's reach opens is answered too, marked `viaFolder`, and
 * never grants: that reader is read-only (ADR 0019). `{ folderId, k? }` in
 * place of `docId` answers what one level of such a folder holds
 * (`lib/reach.ts listReach`), with the same one 404 for every refusal.
 */
export const unlockDoc = onRequest(PLAIN, async (req, res) => {
  if (rejectMethod(req, res, ["POST"])) return;
  noStore(res); // every answer, the 200 included: it may have minted a grant
  const caller = await resolveCaller(req);

  const body = jsonBody(req) as { docId?: unknown; folderId?: unknown; k?: unknown } | null;
  const k = typeof body?.k === "string" ? body.k.trim() : null;
  if (body?.docId === undefined && body?.folderId !== undefined) {
    const folderId = typeof body.folderId === "string" ? body.folderId : "";
    if (!folderId || !safeSegment(folderId)) {
      badRequest(res, "invalid or missing folderId");
      return;
    }
    const listing = await listReach(db(), folderId, k);
    if (!listing) {
      res.status(404).end();
      return;
    }
    res.status(200).json("open" in listing ? listing.open : { ...listing.ended, expired: true });
    return;
  }
  const asked = typeof body?.docId === "string" ? body.docId : "";
  if (!asked || !safeSegment(asked)) {
    badRequest(res, "invalid or missing docId");
    return;
  }

  // The grant is read in the same round trip whether or not the document
  // exists, so how long the answer takes does not say which it was.
  const found = caller
    ? await resolveDocWith(db(), asked, (ref) => linkGrantRef(ref, caller.uid))
    : await resolveDoc(db(), asked).then((doc) => (doc ? { doc, beside: null } : null));
  if (!found) {
    res.status(404).end();
    return;
  }
  const { id: docId, ref: docRef, snap: docSnap } = found.doc;
  const grantSnap = found.beside;
  const data = docSnap.data() as DocAclData & Record<string, unknown>;
  // A member who came by an address learns which document it is, and only
  // that; by its id, they already knew, and read the record themselves.
  const refuse = (): void => {
    if (found.doc.alias !== undefined && caller && isMember(data, caller.uid, caller.emailLower)) {
      res.status(200).json({ docId, address: addressOf(docId, data) });
      return;
    }
    res.status(404).end();
  };
  // In the Trash: the absent id's 404 for every key and grant, and no new
  // grant. Its owner reads it as a member, never through here (SPEC §4).
  if (isTrashed(data)) {
    refuse();
    return;
  }
  const access = await loadReadAccess(db(), data, caller, { k, grantToken: grantTokenOf(grantSnap) });
  const projection = access === null ? null : await readerProjection(docRef, data, access);
  if (!projection) {
    refuse();
    return;
  }

  // Only the document's OWN key grants. A folder's reach never does.
  if (
    access?.basis === "link" &&
    caller &&
    typeof data.linkToken === "string" &&
    !tokenMatches(data.linkToken, grantTokenOf(grantSnap))
  ) {
    await recordLinkGrant(docRef, caller.uid, data.linkToken);
  }
  res.status(200).json(projection);
});
