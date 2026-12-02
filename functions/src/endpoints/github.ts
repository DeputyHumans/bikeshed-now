// SPDX-License-Identifier: Apache-2.0
// The GitHub sync endpoint: who may use it, GitHub's signed deliveries, and the ops later stages add (SPEC §2, §27).

import type { Response } from "express";
import type { Request } from "firebase-functions/v2/https";
import { onRequest } from "firebase-functions/v2/https";
import { Timestamp } from "firebase-admin/firestore";
import { GITHUB_FN, db } from "./runtime";
import { GITHUB_WEBHOOK_SECRET } from "../config";
import { noStore, rejectMethod } from "../lib/http";
import { resolveCaller } from "../lib/actor";
import { githubAllowed, githubConfigured, secretValue } from "../lib/github/flag";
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
 * One signed delivery. Answers 404 while sync is not configured, before the
 * body is read; 401 for a signature that does not match the raw bytes; 200 for
 * `ping`; and 202 for the rest. A `push` to a connected branch, and an
 * installation or repository change, each leave one kick per connection,
 * keyed by the delivery GUID so a redelivery adds none. Nothing of the payload
 * is stored or logged.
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
 * `GET /github` answers `{ available }`, per caller and uncached. `POST` is
 * for the ops later stages add: a caller who may not use sync gets a bare 404,
 * as if there were nothing here, and one who may gets 400 until an op exists.
 * `/github/webhook` is GitHub's, signed rather than signed in. `/github/callback`
 * is 404 until the sign-in return lands.
 */
export const github = onRequest(GITHUB_FN, async (req, res) => {
  noStore(res);
  const path = req.path.replace(/\/+$/, "") || "/";
  if (path === "/github/webhook") return webhook(req, res);
  if (path !== "/github" && path !== "/") {
    res.status(404).end();
    return;
  }
  if (rejectMethod(req, res, ["GET", "POST"])) return;
  const caller = await resolveCaller(req);
  const allowed = githubAllowed(caller?.emailLower);
  if (req.method === "GET") {
    res.status(200).json({ available: allowed && githubConfigured() });
    return;
  }
  if (!allowed) {
    res.status(404).end();
    return;
  }
  res.status(400).json({ error: "unknown op" });
});
