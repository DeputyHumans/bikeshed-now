// SPDX-License-Identifier: Apache-2.0
// The GitHub sync endpoint: who may use it, GitHub's signed deliveries, the way back from GitHub, and the ops (SPEC §2, §27).

import type { Response } from "express";
import type { Request } from "firebase-functions/v2/https";
import { onRequest } from "firebase-functions/v2/https";
import { Timestamp } from "firebase-admin/firestore";
import { GITHUB_FN, db } from "./runtime";
import { managementFailure } from "./sharing";
import { GITHUB_WEBHOOK_SECRET } from "../config";
import { jsonBody, noStore, rejectMethod } from "../lib/http";
import { actorFrom, resolveCaller } from "../lib/actor";
import { NOT_OUR_PAGE, SIGN_IN, deciding, sameOrigin } from "../lib/decider";
import { connectFolders, finishCallback, returnAddress, startConnect, verifiedFor } from "../lib/github/connect";
import { githubAllowed, githubConfigured, secretValue } from "../lib/github/flag";
import { disconnect, manageMapping, mappingStatus } from "../lib/github/mappings";
import { connectionId } from "../lib/github/ids";
import { kick } from "../lib/github/kicks";
import { verifySignature } from "../lib/github/webhook";

/** The largest delivery read. GitHub's own cap is 25 MB, but a push names files and never holds them. */
const MAX_DELIVERY_BYTES = 2 * 1024 * 1024;

const header = (req: Request, name: string): string | undefined => {
  const v = req.headers[name];
  return typeof v === "string" ? v : undefined;
};

/**
 * One signed delivery. Answers 404 while sync is not configured, before
 * anything else is looked at; 401 for a signature that does not match the
 * raw bytes; 200 for `ping`; and 202 for the rest. A `push` to a connected
 * branch, and an installation or repository change, each leave one kick per
 * connection, keyed by the delivery GUID so a redelivery adds none. Nothing
 * of the payload is stored or logged.
 */
async function webhook(req: Request, res: Response): Promise<void> {
  if (rejectMethod(req, res, ["POST"])) return;
  if (!githubConfigured()) {
    res.status(404).end();
    return;
  }
  const raw = req.rawBody;
  const event = header(req, "x-github-event") ?? "";
  const refuse = (status: number, reason: string) => {
    console.warn(`[github] webhook ${event.slice(0, 40) || "?"} refused: ${reason}`);
    res.status(status).end();
  };
  if (!Buffer.isBuffer(raw)) return refuse(400, "no body");
  if (raw.length > MAX_DELIVERY_BYTES) return refuse(413, "too large");
  if (!verifySignature(raw, header(req, "x-hub-signature-256"), secretValue(GITHUB_WEBHOOK_SECRET))) return refuse(401, "bad signature");
  if (event === "ping") {
    res.status(200).end();
    return;
  }
  const delivery = header(req, "x-github-delivery") ?? "";
  const known = ["push", "installation", "installation_repositories", "repository"];
  if (!known.includes(event) || delivery === "") {
    res.status(202).end();
    return;
  }
  let payload: { ref?: unknown; repository?: { id?: unknown }; installation?: { id?: unknown } };
  try {
    payload = JSON.parse(raw.toString("utf8"));
  } catch {
    return refuse(400, "not json");
  }
  const repoId = payload?.repository?.id;
  const installationId = payload?.installation?.id;
  const conns: { id: string; repoId: unknown }[] = [];
  if (event === "push") {
    const ref = typeof payload.ref === "string" ? payload.ref : "";
    const branch = ref.startsWith("refs/heads/") ? ref.slice("refs/heads/".length) : "";
    if (branch !== "" && (typeof repoId === "number" || typeof repoId === "string")) {
      const id = connectionId(repoId, branch);
      const one = await db().collection("githubConnections").doc(id).get();
      if (one.exists) conns.push({ id, repoId: one.data()?.repoId ?? repoId });
    }
  } else {
    const [field, value] = event === "repository" ? (["repoId", repoId] as const) : (["installationId", installationId] as const);
    if (typeof value === "number" || typeof value === "string") {
      const found = await db().collection("githubConnections").where(field, "==", value).get();
      conns.push(...found.docs.map((d) => ({ id: d.id, repoId: d.data().repoId })));
    }
  }
  const at = Timestamp.now();
  for (const c of conns) {
    await kick(db(), delivery, { conn: c.id, source: "webhook", ref: String(c.repoId ?? ""), type: event, at });
  }
  res.status(202).end();
}

/**
 * GitHub's way back from sign-in or install. Unauthenticated, and it writes
 * and exchanges nothing: a `302` to a relative address on this site (see
 * `returnAddress`), with no body, so no page ever echoes what arrived. The
 * address carries the code, so no Referer may take it anywhere. While sync is
 * not configured, every return goes home without a read.
 */
async function callback(req: Request, res: Response): Promise<void> {
  res.setHeader("Referrer-Policy", "no-referrer");
  if (rejectMethod(req, res, ["GET"])) return;
  const to = githubConfigured() ? await returnAddress(db(), (req.query ?? {}) as Record<string, unknown>) : "/";
  res.setHeader("Location", to);
  res.status(302).end();
}

/**
 * The ops, each decided by the account on screen: its ID token, from our own
 * page, as the consent page takes it, never the session cookie or a personal
 * access token. Another page is 403 and no usable ID token 401, in the
 * consent page's words. A caller who may not use sync, or a deployment that
 * cannot, is a bare 404, as though nothing were here. A 404 or 403 from an op
 * is bare too, so it says nothing of what exists.
 */
async function ops(req: Request, res: Response): Promise<void> {
  if (!sameOrigin(req)) {
    res.status(403).json({ error: NOT_OUR_PAGE });
    return;
  }
  const caller = await deciding(req);
  if (!caller) {
    res.status(401).json({ error: SIGN_IN });
    return;
  }
  if (!(githubAllowed(caller.emailLower) && githubConfigured())) {
    res.status(404).end();
    return;
  }
  const raw = jsonBody(req);
  const body = (raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  const ctx = { db: db(), caller, actor: actorFrom(caller, req) };
  try {
    if (body.op === "start") {
      res.status(200).json(await startConnect(ctx, body.folderId, body.install === true));
    } else if (body.op === "finish") {
      res.status(200).json(await finishCallback(ctx, body.state, body.code));
    } else if (body.op === "verified") {
      const verified = await verifiedFor(ctx.db, caller.uid, body.state);
      if (verified) res.status(200).json({ login: verified.login, repos: verified.repos });
      else res.status(404).end();
    } else if (body.op === "connect") {
      res.status(200).json(await connectFolders(ctx, body));
    } else if (body.op === "status") {
      res.status(200).json(await mappingStatus(ctx, body.folderId));
    } else if (body.op === "pause" || body.op === "resume" || body.op === "remove" || body.op === "syncNow") {
      res.status(200).json(await manageMapping(ctx, body.op, body.folderId));
    } else if (body.op === "disconnect") {
      res.status(200).json(await disconnect(ctx, body.folderId));
    } else {
      res.status(400).json({ error: "unknown op" });
    }
  } catch (error) {
    managementFailure(error, res);
  }
}

/**
 * `GET /github` answers `{ available }`, per caller and uncached, for whatever
 * credential the request carries. `POST /github` is the ops, decided as `ops`
 * says. `/github/webhook` is GitHub's, signed rather than signed in, and
 * `/github/callback` is the browser's way back from GitHub.
 */
export const github = onRequest(GITHUB_FN, async (req, res) => {
  noStore(res);
  const path = req.path.replace(/\/+$/, "") || "/";
  if (path === "/github/webhook") return webhook(req, res);
  if (path === "/github/callback") return callback(req, res);
  if (path !== "/github" && path !== "/") {
    res.status(404).end();
    return;
  }
  if (rejectMethod(req, res, ["GET", "POST"])) return;
  if (req.method === "POST") return ops(req, res);
  const caller = await resolveCaller(req);
  res.status(200).json({ available: githubAllowed(caller?.emailLower) && githubConfigured() });
});
