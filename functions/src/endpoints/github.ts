// SPDX-License-Identifier: Apache-2.0
// The GitHub sync endpoint: who may use it, GitHub's signed deliveries, the way back from GitHub, and the ops (SPEC §2, §27).

import type { Response } from "express";
import type { Request } from "firebase-functions/v2/https";
import { onRequest } from "firebase-functions/v2/https";
import { Timestamp } from "firebase-admin/firestore";
import { GITHUB_FN, bucket, db } from "./runtime";
import { managementFailure } from "./sharing";
import { GITHUB_WEBHOOK_SECRET, githubAppSlug } from "../config";
import { jsonBody, noStore, rejectMethod } from "../lib/http";
import { actorFrom, resolveCaller } from "../lib/actor";
import { NOT_OUR_PAGE, SIGN_IN, deciding, sameOrigin } from "../lib/decider";
import { branchRules, connectFolders, finishCallback, listBranches, listRepoFolders, previewMappings, returnAddress, shown, startConnect, verifiedFor } from "../lib/github/connect";
import { webBase } from "../lib/github/client";
import { githubAllowed, githubConfigured, secretValue } from "../lib/github/flag";
import { disconnect, manageMapping, mappingStatus, nudge, putBackDoc } from "../lib/github/mappings";
import { connectionId } from "../lib/github/ids";
import { kick } from "../lib/github/kicks";
import { linkTargets } from "../lib/github/links";
import { PULL_BRANCH_PREFIX } from "../lib/github/pullio";
import { verifySignature } from "../lib/github/webhook";
import type { ListingBucket } from "../lib/storage";

/** The largest delivery read. GitHub's own cap is 25 MB, but a push names files and never holds them. */
const MAX_DELIVERY_BYTES = 2 * 1024 * 1024;
/** The most values Firestore takes in one `in` query. */
const IN_MAX = 30;
/** A push's head, as git names a commit. */
const FULL_SHA = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
/**
 * A login as GitHub gives one: a letter or digit, then letters, digits, hyphens and underscores, at most 39 in all, and a bot's
 * `[bot]` after them. The underscore is an Enterprise Managed User's, whose login is `handle_shortcode`.
 */
const LOGIN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,38}(?:\[bot\])?$/;
/** How many pull requests' closers a connection keeps, newest first. */
const CLOSERS_KEPT = 200;

/**
 * The repository ids an installation event brings to an installation, each
 * once: an `installation` that was `created`, its `repositories`, and an
 * `installation_repositories`, its `repositories_added`. Only these can be
 * an installation no connection knows yet. A `deleted`, `suspend`,
 * `unsuspend` or `new_permissions_accepted` can list a whole installation,
 * and its own id finds every connection it concerns.
 */
function namedRepos(event: string, payload: { action?: unknown; repositories?: unknown; repositories_added?: unknown }): number[] {
  const list =
    event === "installation" && payload.action === "created" ? payload.repositories : event === "installation_repositories" ? payload.repositories_added : null;
  const ids = new Set<number>();
  if (!Array.isArray(list)) return [];
  for (const r of list) {
    const id = (r as { id?: unknown } | null)?.id;
    if (typeof id === "number" && Number.isSafeInteger(id) && id > 0) ids.add(id);
  }
  return [...ids];
}

/** Every connection on one of these repositories, thirty ids to a query, ten queries at a time. */
async function onRepos(ids: number[]): Promise<{ id: string; repoId: unknown }[]> {
  const parts: number[][] = [];
  for (let i = 0; i < ids.length; i += IN_MAX) parts.push(ids.slice(i, i + IN_MAX));
  const out: { id: string; repoId: unknown }[] = [];
  for (let i = 0; i < parts.length; i += 10) {
    const got = await Promise.all(parts.slice(i, i + 10).map((part) => db().collection("githubConnections").where("repoId", "in", part).get()));
    for (const snap of got) out.push(...snap.docs.map((d) => ({ id: d.id, repoId: d.data().repoId })));
  }
  return out;
}

const header = (req: Request, name: string): string | undefined => {
  const v = req.headers[name];
  return typeof v === "string" ? v : undefined;
};

/**
 * One signed delivery. Answers 404 while sync is not configured, before
 * anything else is looked at; 401 for a signature that does not match the
 * raw bytes; 200 for `ping`; and 202 for the rest. A `push` to a connected
 * branch, and an installation or repository change, each leave one kick per
 * connection, keyed by the delivery GUID so a redelivery adds none. An
 * installation event kicks the connections on its installation, and one that
 * creates an installation or adds repositories to it also those on each
 * repository it brings: installing the App again makes a new installation
 * that no connection knows yet, and its event is what starts the pass that
 * finds it (lib/github/reconcile.ts). A `pull_request` closed or reopened from
 * a `bikeshed/` branch of the repository itself, never a fork's, into a
 * connected branch kicks that connection, and a close also keeps who closed
 * it and when GitHub says it did, by the pull request's number (`closers`),
 * an earlier close never replacing a later one. A push to a connected branch also
 * keeps, as its connection's `lastPush`, who pushed and the head they pushed,
 * so what a pass brings in from that head can say who pushed it (SPEC §27).
 * Nothing else of the payload is stored, and nothing of it is logged.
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
  const known = ["push", "pull_request", "installation", "installation_repositories", "repository"];
  if (!known.includes(event) || delivery === "") {
    res.status(202).end();
    return;
  }
  let payload: { pull_request?: { number?: unknown; closed_at?: unknown; head?: { ref?: unknown; repo?: { id?: unknown } | null }; base?: { ref?: unknown } }; ref?: unknown; after?: unknown; sender?: { login?: unknown }; action?: unknown; repository?: { id?: unknown }; installation?: { id?: unknown }; repositories?: unknown; repositories_added?: unknown };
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
      if (one.exists) {
        conns.push({ id, repoId: one.data()?.repoId ?? repoId });
        const after = typeof payload.after === "string" && FULL_SHA.test(payload.after) ? payload.after : null;
        const login = typeof payload.sender?.login === "string" && LOGIN.test(payload.sender.login) ? payload.sender.login : null;
        if (after !== null) await one.ref.update({ lastPush: { login, after, at: Timestamp.now() } });
      }
    }
  } else if (event === "pull_request") {
    // Only a pull request Bikeshed opened, into a branch it syncs, being closed or reopened: the pass settles what GitHub then holds.
    // Bikeshed's branches are the repository's own, so one from a fork, whatever its name, is somebody else's.
    const pr = payload.pull_request;
    const head = typeof pr?.head?.ref === "string" ? pr.head.ref : "";
    const base = typeof pr?.base?.ref === "string" ? pr.base.ref : "";
    const number = pr?.number;
    const ownBranch = (typeof repoId === "number" || typeof repoId === "string") && pr?.head?.repo?.id === repoId;
    if ((payload.action === "closed" || payload.action === "reopened") && head.startsWith(PULL_BRANCH_PREFIX) && base !== "" && ownBranch) {
      const id = connectionId(repoId as number | string, base);
      const one = await db().collection("githubConnections").doc(id).get();
      if (one.exists) {
        conns.push({ id, repoId: one.data()?.repoId ?? repoId });
        if (payload.action === "closed" && typeof number === "number" && Number.isSafeInteger(number) && number > 0) {
          const sender = payload.sender as { login?: unknown; type?: unknown } | undefined;
          // When GitHub closed it, as the signed body says, so a redelivery or a late delivery of an earlier close never replaces a
          // later closer; the time it arrived only when the body names none.
          const closedAt = typeof pr?.closed_at === "string" ? Date.parse(pr.closed_at) : NaN;
          const closer = { login: typeof sender?.login === "string" && LOGIN.test(sender.login) ? sender.login : "", bot: sender?.type === "Bot", at: Number.isFinite(closedAt) ? closedAt : Date.now() };
          // Who closed it is kept before the kick, so the pass it starts reads it; a write that fails is logged, and the kick still
          // goes, the close then reading as a person's.
          try {
            await db().runTransaction(async (tx) => {
              const fresh = await tx.get(one.ref);
              if (!fresh.exists) return;
              const had = (fresh.data()?.closers as Record<string, { at?: number }> | undefined) ?? {};
              const was = had[String(number)];
              if (typeof was?.at === "number" && was.at > closer.at) return;
              const kept = { ...had, [String(number)]: closer };
              const newest = Object.entries(kept).sort((a, b) => (b[1].at ?? 0) - (a[1].at ?? 0)).slice(0, CLOSERS_KEPT);
              tx.update(one.ref, { closers: Object.fromEntries(newest) });
            });
          } catch (error) {
            console.warn(`[github] a pull request's closer wasn't kept: ${(error as Error)?.name ?? "error"}`);
          }
        }
      }
    }
  } else {
    const [field, value] = event === "repository" ? (["repoId", repoId] as const) : (["installationId", installationId] as const);
    const found = new Map<string, unknown>();
    if (typeof value === "number" || typeof value === "string") {
      for (const d of (await db().collection("githubConnections").where(field, "==", value).get()).docs) found.set(d.id, d.data().repoId);
    }
    if (event !== "repository") for (const c of await onRepos(namedRepos(event, payload))) found.set(c.id, c.repoId);
    conns.push(...[...found].map(([id, repo]) => ({ id, repoId: repo })));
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
 * code arrives in this request's own address, as GitHub sends it, so no
 * Referer may take it anywhere; it leaves in the fragment, which no server is
 * sent. While sync is not configured, every return goes home without a read.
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
  const raw = jsonBody(req);
  const body = (raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  // The flag gates connecting, not disclosure: any reader of a marked document may open it, ask for a pass and ask where its links
  // go, whether or not they may connect. The nudge answers 404 itself for what it cannot do, and the throttle bounds its cost; the
  // links op answers 404 itself too, and only of documents the caller can read.
  const reading = body.op === "nudge" || body.op === "links";
  const allowed = reading ? githubConfigured() : githubAllowed(caller.emailLower) && githubConfigured();
  if (!allowed) {
    res.status(404).end();
    return;
  }
  const ctx = { db: db(), caller, actor: actorFrom(caller, req) };
  try {
    if (body.op === "start") {
      res.status(200).json(await startConnect(ctx, body.folderId, body.install === true));
    } else if (body.op === "finish") {
      res.status(200).json(await finishCallback(ctx, body.state, body.code));
    } else if (body.op === "verified") {
      const verified = await verifiedFor(ctx.db, caller.uid, body.state);
      if (verified) res.status(200).json(shown(verified));
      else res.status(404).end();
    } else if (body.op === "connect") {
      res.status(200).json(await connectFolders(ctx, body));
    } else if (body.op === "preview") {
      res.status(200).json(await previewMappings(ctx, body));
    } else if (body.op === "branch") {
      res.status(200).json(await branchRules(ctx, body));
    } else if (body.op === "branches") {
      res.status(200).json(await listBranches(ctx, body));
    } else if (body.op === "folders") {
      res.status(200).json(await listRepoFolders(ctx, body));
    } else if (body.op === "status") {
      res.status(200).json(await mappingStatus(ctx, body.folderId));
    } else if (body.op === "putBackDoc") {
      res.status(200).json(await putBackDoc(ctx, body.docId));
    } else if (body.op === "pause" || body.op === "resume" || body.op === "remove" || body.op === "syncNow" || body.op === "applyDeletes" || body.op === "putBack") {
      res.status(200).json(await manageMapping(ctx, body.op, body.folderId));
    } else if (body.op === "nudge") {
      // Bare either way: a reader who cannot read it, a document with no marker and a connection that is gone all look alike.
      if (await nudge(ctx, body.docId)) res.status(204).end();
      else res.status(404).end();
    } else if (body.op === "links") {
      res.status(200).json({ links: await linkTargets(ctx, body.docId, body.entry, body.hrefs, () => bucket() as unknown as ListingBucket) });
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
 * `GET /github` answers `{ available, web, app? }`, `web` being GitHub's address, per caller and uncached, for whatever
 * credential the request carries. `app`, the App's slug, is there for anyone once sync is configured, and never before: the
 * welcome page, which anyone who installed the App may open, links to the App's page on GitHub, where it is uninstalled. `POST /github` is the ops, decided as `ops`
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
  const configured = githubConfigured();
  res.status(200).json({ available: githubAllowed(caller?.emailLower) && configured, web: webBase(), ...(configured ? { app: githubAppSlug() } : {}) });
});
