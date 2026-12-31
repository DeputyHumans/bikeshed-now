// SPDX-License-Identifier: Apache-2.0
// Who may read a document: access, visibility, trust and marking (SPEC §2, §13, §17, §20).

import { FieldValue } from "firebase-admin/firestore";
import { onRequest } from "firebase-functions/v2/https";
import { superadmins } from "../config";
import {
  getAccess,
  setAccess as changeAccess,
  setVisibility as changeVisibility,
  setFolderVisibility as changeFolderVisibility,
  ManagementError,
} from "../lib/management";
import { canManageSharing, canManageTeam, frozenWrite, isTrashed, type DocAclData, type TeamAclData } from "../lib/acl";
import { parseExpiry } from "../lib/access";
import { actorFrom, resolveCaller } from "../lib/actor";
import { linkProofFor } from "../lib/linkgrant";
import { syncPublicProjection } from "../lib/publicdoc";
import { addEvent, eventActor } from "../lib/events";
import { resolveMarking, type Marking } from "../lib/marking";
import { teamsSharedWith } from "../lib/audience";
import { canTrustForEveryone, globallyTrusted, MAX_TRUSTED_TEAMS, trustedTeamsOf } from "../lib/scriptlock";
import { badRequest, jsonBody, noStore, rejectMethod, safeSegment, strParam } from "../lib/http";
import { db, now, refusal, MAILING, PLAIN } from "./runtime";
import { resolveDoc } from "../lib/address";

// ---------------------------------------------------------------------------
// Sharing, visibility, trust, marking
// ---------------------------------------------------------------------------

export function asArray(v: unknown): string[] {
  return Array.isArray(v) ? (v as string[]) : [];
}

/**
 * Errors shared by HTTP and MCP, with no resource existence disclosure. A 404
 * or 403 says nothing unless it `speaks`: a member told why they may not
 * change who has access (SPEC §2), or a folder they asked to file into that
 * is not theirs to see or use, which names nothing they did not send.
 */
export function managementFailure(error: unknown, res: import("express").Response): void {
  if (error instanceof ManagementError && (error.status === 404 || error.status === 403) && !error.speaks) { res.status(error.status).end(); return; }
  if (error instanceof ManagementError) { res.status(error.status).json({ ...error.detail, error: error.message }); return; }
  throw error;
}

/**
 * GET who has access, for any member; POST a grant delta, or the owner's
 * `reshare` switch (SPEC §2, §13).
 */
export const setAccess = onRequest(MAILING, async (req, res) => {
  noStore(res);
  if (rejectMethod(req, res, ["GET", "POST"])) return;
  const caller = await resolveCaller(req);
  if (!caller) { res.status(401).end(); return; }
  const body = jsonBody(req) as Record<string, unknown> | null;
  const id = req.method === "GET" ? strParam(req, "docId") : typeof body?.docId === "string" ? body.docId : "";
  const ctx = { db: db(), caller, actor: actorFrom(caller, req) };
  try {
    const result = req.method === "GET" ? await getAccess(ctx, "document", id) : await changeAccess(ctx, "document", id, body);
    // A document's answer carries who may do what there; a folder's does not.
    const doc = result as typeof result & { reshare?: boolean; placements?: unknown; may?: unknown };
    const shared = doc.may ? { reshare: doc.reshare, placements: doc.placements, may: doc.may } : {};
    res.status(200).json(req.method === "GET"
      ? { owner: result.owner, direct: result.direct, inherited: result.inherited, inheritedReach: result.inheritedReach, ...shared }
      : { ...result.direct, members: result.effective.members, ...shared });
  } catch (error) { managementFailure(error, res); }
});

/**
 * A sparse patch for the date, as MCP's is: a body that names no `expiresAt`
 * leaves the stored one alone, and explicit `null` clears it (SPEC §2). The
 * level and open editing are still sent whole. `{ folderId }` in place of
 * `docId` sets a folder's own level and expiry, which is what its reach opens
 * beneath it (SPEC §13, §17).
 *
 * Only a date that is sent is parsed. A past one is refused (`parseExpiry`), so
 * a dialog that echoed back a date which has since passed could change nothing
 * else on the record until somebody cleared it.
 */
export const setVisibility = onRequest(PLAIN, async (req, res) => {
  noStore(res);
  if (rejectMethod(req, res, ["POST"])) return;
  const caller = await resolveCaller(req);
  if (!caller) { res.status(401).end(); return; }
  const body = jsonBody(req) as Record<string, unknown> | null;
  const expiry = body !== null && typeof body === "object" && Object.hasOwn(body, "expiresAt") ? parseExpiry(body.expiresAt) : null;
  if (expiry && "error" in expiry) { badRequest(res, expiry.error); return; }
  const datePatch = expiry ? { expiresAt: expiry.value } : {};
  if (body?.docId === undefined && body?.folderId !== undefined) {
    const folderId = typeof body.folderId === "string" ? body.folderId : "";
    try {
      const result = await changeFolderVisibility({ db: db(), caller, actor: actorFrom(caller, req) }, folderId, {
        visibility: body.visibility, ...datePatch,
      });
      const { visibility, linkToken, expiresAt } = result;
      res.status(200).json({ visibility, linkToken, expiresAt });
    } catch (error) { managementFailure(error, res); }
    return;
  }
  const id = typeof body?.docId === "string" ? body.docId : "";
  try {
    const result = await changeVisibility({ db: db(), caller, actor: actorFrom(caller, req) }, id, {
      visibility: body?.visibility, publicEdit: body?.publicEdit === true,
      ...datePatch,
    });
    const { visibility, publicEdit, linkToken, expiresAt } = result;
    res.status(200).json({ visibility, publicEdit, linkToken, expiresAt });
  } catch (error) { managementFailure(error, res); }
});

/**
 * POST /trust — lift (or restore) the untrusted-content sandbox for everyone.
 * GET /trust?docId= — what the trust dialog may offer this caller.
 *
 * Lifting it lets the document's own JavaScript run same-origin for EVERY
 * reader, which lets its author act as each of them. So it is no longer the
 * owner's call alone: only a superadmin (`BIKESHED_SUPERADMINS`, deployment
 * configuration) who owns the document may lift it (ADR 0021). Restoring the
 * sandbox stays the owner's, because it only ever takes a power away. The
 * per-account opt-in is a client write to docs/{docId}/trust/{uid} and never
 * touches this flag (SPEC §6c).
 */
export const trustDoc = onRequest(PLAIN, async (req, res) => {
  if (rejectMethod(req, res, ["GET", "POST"])) return;
  noStore(res);
  const caller = await resolveCaller(req);
  if (!caller) {
    res.status(401).end();
    return;
  }

  const body = req.method === "POST" ? (jsonBody(req) as { docId?: unknown; trusted?: unknown; team?: unknown; versionId?: unknown } | null) : null;
  const asked = req.method === "POST" ? (typeof body?.docId === "string" ? body.docId : "") : strParam(req, "docId");
  if (!asked || !safeSegment(asked)) {
    badRequest(res, "invalid or missing docId");
    return;
  }
  // Null when nobody named a team, which is everyone's sandbox, as it always was.
  const teamId = body?.team === undefined ? null : typeof body.team === "string" ? body.team : "";
  if (teamId !== null && (!teamId || !safeSegment(teamId))) {
    badRequest(res, "invalid team");
    return;
  }

  const found = await resolveDoc(db(), asked);
  if (!found) {
    res.status(404).end();
    return;
  }
  const { id: docId, ref, snap } = found;
  const data = snap.data() as DocAclData;
  if (!canManageSharing(data, caller.emailLower)) {
    res.status(refusal(data, caller, await linkProofFor(ref, data, caller, null))).end();
    return;
  }
  // Only the browser's session lifts the sandbox for everyone. A token is a
  // credential an agent may hold, acting on text it was given, and lifting the
  // sandbox lets the document's author act as every reader: the decision is
  // as final as deleting forever, which refuses every token too.
  const mayLift = canTrustForEveryone(data, caller.emailLower, superadmins()) && caller.channel === "web";

  if (req.method === "GET") {
    const teams = caller.channel === "web" ? await teamsToOffer(data as DocAclData & Record<string, unknown>, caller.emailLower) : [];
    res.status(200).json({ trusted: globallyTrusted(data), canTrustForEveryone: mayLift, teams });
    return;
  }

  // Expiry does not stop this (lifting the sandbox is not an edit); the Trash
  // does, because nothing but Restore changes a trashed document.
  if (isTrashed(data)) {
    res.status(409).json(frozenWrite(data, Date.now()));
    return;
  }
  const trusted = body?.trusted !== false;
  if (trusted && caller.channel !== "web") {
    res.status(403).json({ error: teamId === null ? TRUST_FROM_BROWSER_ONLY : TEAM_TRUST_FROM_BROWSER_ONLY });
    return;
  }
  if (trusted && teamId === null && !mayLift) {
    res.status(403).json({ error: TRUST_FOR_EVERYONE_REFUSED });
    return;
  }
  // The version whose scripts this vouches for. A team's needs it: the owner is
  // no superadmin, and members run what they decide without being asked again.
  const versionId = typeof body?.versionId === "string" ? body.versionId : null;
  if (trusted && teamId !== null && versionId === null) {
    badRequest(res, "versionId is required: the version whose scripts you looked at");
    return;
  }
  if (trusted && teamId !== null && !(await teamsSharedWith(db(), data as DocAclData & Record<string, unknown>)).includes(teamId)) {
    res.status(409).json({ error: "This document isn't shared with that team. Share it with them first." });
    return;
  }

  const actor = eventActor(actorFrom(caller, req));
  const result = await db().runTransaction(async (tx) => {
    const cur = (await tx.get(ref)).data() as (DocAclData & { currentVersion?: unknown; trustedTeamsBefore?: unknown }) | undefined;
    const team = trusted && teamId !== null ? ((await tx.get(db().collection("teams").doc(teamId))).data() as TeamAclData | undefined) : undefined;
    // Asked again here, where it is decided: any of it may have changed since.
    if (!canManageSharing(cur, caller.emailLower)) return { status: 403 as const, error: "Only this document's owner can decide that." };
    if (isTrashed(cur)) return { status: 409 as const, ...frozenWrite(cur!, Date.now())! };
    if (trusted && versionId !== null && cur?.currentVersion !== versionId) {
      return { status: 409 as const, error: "A newer version has been published. Look at it first, then turn its scripts on.", currentVersion: cur?.currentVersion };
    }
    if (trusted && teamId !== null && !canManageTeam(team, caller.emailLower)) return { status: 403 as const, error: TEAM_TRUST_REFUSED };

    const on = trustedTeamsOf(cur);
    if (teamId === null) {
      // Sandboxing it for everyone is for everyone, its teams included. Running
      // it for everyone leaves them as they are: they decide nothing meanwhile.
      const off = !trusted && on.length > 0;
      tx.set(ref, { trusted, ...(off ? { trustedTeams: FieldValue.delete() } : {}), updatedAt: now() }, { merge: true });
      if ((cur as { trusted?: unknown }).trusted !== trusted) {
        addEvent(tx, ref, { type: "doc.trust", audience: "editors", actor, data: { trusted } });
      }
      if (off) addEvent(tx, ref, { type: "doc.trust", audience: "editors", actor, data: { trusted: false, teams: on } });
      return { status: 200 as const };
    }

    const teams = trusted ? [...new Set([...on, teamId])] : on.filter((id) => id !== teamId);
    if (teams.length > MAX_TRUSTED_TEAMS) {
      return { status: 409 as const, error: `A document's scripts can run for up to ${MAX_TRUSTED_TEAMS} teams. Stop them for one of those first.` };
    }
    // Decided either way, so the offer to run them again for this team is spent.
    const before = trustedTeamsOf({ trustedTeams: cur?.trustedTeamsBefore }).filter((id) => id !== teamId);
    tx.set(
      ref,
      {
        trustedTeams: teams.length > 0 ? teams : FieldValue.delete(),
        trustedTeamsBefore: before.length > 0 ? before : FieldValue.delete(),
        updatedAt: now(),
      },
      { merge: true },
    );
    if (on.includes(teamId) !== trusted) {
      addEvent(tx, ref, { type: "doc.trust", audience: "editors", actor, data: { trusted, teams: [teamId] } });
    }
    return { status: 200 as const };
  });
  if (result.status !== 200) {
    const { status, ...why } = result;
    res.status(status).json(why);
    return;
  }
  if (teamId === null) await syncPublicProjection(db(), docId);
  res.status(200).json({ trusted });
});

/**
 * The teams whose members this owner may run the document's scripts for: ones
 * it is shared with that they own or administer. A team they are only in is
 * somebody else's to speak for.
 */
async function teamsToOffer(data: DocAclData & Record<string, unknown>, emailLower: string): Promise<{ teamId: string; name: string }[]> {
  const ids = await teamsSharedWith(db(), data);
  if (ids.length === 0) return [];
  const snaps = await db().getAll(...ids.map((id) => db().collection("teams").doc(id)));
  return snaps
    .filter((s) => s.exists && canManageTeam(s.data() as TeamAclData, emailLower))
    .map((s) => ({ teamId: s.id, name: String(s.data()?.name ?? "a team") }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** What a token is told when it tries to run a document's scripts for a team. */
const TEAM_TRUST_FROM_BROWSER_ONLY =
  "Running a document's code for a team is decided in the browser, by the document's owner. A token, an agent's included, can stop it but never start it.";

/** What an owner who does not run the team is told. */
const TEAM_TRUST_REFUSED = "Only somebody who owns or administers that team can run a document's code for it.";

/** What a token is told when it tries to lift the sandbox: restoring it is still allowed. */
const TRUST_FROM_BROWSER_ONLY =
  "Running a document's code for everyone is decided in the browser, by one of this deployment's administrators. A token, an agent's included, can sandbox a document again but never lift it.";

/** What an owner who is not a superadmin is told when they try to trust for everyone. */
const TRUST_FOR_EVERYONE_REFUSED =
  "Only this deployment's administrators can run a document's code for everyone. Each reader can still choose to run it for themselves.";

/**
 * POST /marking — owner-only export marking. `{ docId, marking }`.
 *
 * Authoritative at export time. Resolved and clamped here so the values a stamp
 * is built from are already bounded and free of control characters (SPEC §20).
 */
export const setMarking = onRequest(PLAIN, async (req, res) => {
  if (rejectMethod(req, res, ["POST"])) return;
  const caller = await resolveCaller(req);
  if (!caller) {
    res.status(401).end();
    return;
  }

  const body = jsonBody(req) as { docId?: unknown; marking?: unknown } | null;
  const asked = typeof body?.docId === "string" ? body.docId : "";
  if (!asked || !safeSegment(asked)) {
    badRequest(res, "invalid or missing docId");
    return;
  }
  const marking: Marking = resolveMarking(body?.marking);

  const found = await resolveDoc(db(), asked);
  if (!found) {
    res.status(404).end();
    return;
  }
  const { id: docId, ref, snap } = found;
  const data = snap.data() as DocAclData;
  if (!canManageSharing(data, caller.emailLower)) {
    res.status(refusal(data, caller, await linkProofFor(ref, data, caller, null))).end();
    return;
  }

  if (isTrashed(data)) {
    res.status(409).json(frozenWrite(data, Date.now()));
    return;
  }
  await ref.set({ marking, updatedAt: now() }, { merge: true });
  await syncPublicProjection(db(), docId);
  res.status(200).json({ marking });
});
