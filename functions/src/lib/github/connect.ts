// SPDX-License-Identifier: Apache-2.0
// Connecting a folder to GitHub, up to the choice: the link a flow starts, the way back from GitHub, and the repositories the person proved they can push to (SPEC §27).

/**
 * A flow is one `githubLinks/{state}` record, `{ uid, folderId, createdAt,
 * expireAt, claimedAt?, verified? }`, which lives thirty minutes. It is
 * started by the folder's owner, and GitHub sends the browser back through
 * `/github/callback`, which writes nothing and hands the code to the folder's
 * page. The page then asks `finish`, with its ID token, and only the account
 * that started the flow can finish it: an attacker who sends someone GitHub's
 * link with the attacker's `state` gets a refusal, never that person's code
 * exchanged. The link is claimed in a transaction before the one exchange, so
 * a reload, Back or two tabs exchange a code at most once. GitHub's token for
 * the person is used to list what they can push to, then dropped.
 *
 * TTL deletion is lazy, so an expired link is refused here, not left to it.
 */

import { randomBytes } from "node:crypto";
import type { DocumentData, Firestore } from "firebase-admin/firestore";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { githubAppSlug, githubClientId } from "../../config";
import { load, ManagementError, refuseTrashed, type ManagementContext } from "../management";
import { platformRootOf } from "../platform";
import { exchangeCode, GithubError, userApi, webBase } from "./client";

/** How long a flow has, from start to connect. */
export const LINK_TTL_MS = 30 * 60 * 1000;
/** 32 random bytes in base64url: what a `state` always is, checked before it names a record. */
const STATE = /^[A-Za-z0-9_-]{43}$/;
/** GitHub's codes are 20 characters; anything this long is not one. */
const MAX_CODE = 512;

export interface VerifiedRepo {
  id: number;
  fullName: string;
  private: boolean;
  visibility: "public" | "private" | "internal";
  defaultBranch: string;
  installationId: number;
}
export interface Verified {
  githubUserId: number;
  login: string;
  repos: VerifiedRepo[];
}

const links = (db: Firestore) => db.collection("githubLinks");
/** Anything a flow cannot go on with: someone else's, expired, spent or never there. */
const gone = () => new ManagementError(404, "no connection in progress here");

const isState = (v: unknown): v is string => typeof v === "string" && STATE.test(v);
/** A query parameter given once, as a string; repeated or absent is null. */
const once = (v: unknown): string | null => (typeof v === "string" ? v : null);

/** Unexpired by its own `expireAt`, whatever TTL has or has not deleted. */
function live(link: DocumentData | undefined, nowMs: number): boolean {
  const expireAt = link?.expireAt as { toMillis?: () => number } | undefined;
  return typeof expireAt?.toMillis === "function" && expireAt.toMillis() > nowMs;
}

/** This caller's flow, while it lasts. */
function mine(link: DocumentData | undefined, uid: string, nowMs: number): link is DocumentData {
  return !!link && typeof link.uid === "string" && link.uid === uid && live(link, nowMs);
}

/**
 * `start`: a new flow for a folder the caller owns, neither in the Trash nor
 * built in. The folder is only where the person comes back to; whether each
 * folder may be mapped is decided at connect, so a mapping root its owner
 * holds may start one, which is how a mapping is added. `install` opens the
 * App's install page instead of the sign-in, for a repository it cannot see
 * yet. Neither sends a `redirect_uri`: GitHub uses the App's registered
 * callback, so no address here is derived from a request's Host.
 */
export async function startConnect(ctx: ManagementContext, folderId: unknown, install: boolean): Promise<{ url: string }> {
  const { id, data } = await load(ctx, "folder", typeof folderId === "string" ? folderId : "", true);
  refuseTrashed("folder", data);
  if ((await platformRootOf(ctx.db, id, { trashedToo: true })) !== null) {
    throw new ManagementError(409, "A built-in folder can't be connected to GitHub.");
  }
  const state = randomBytes(32).toString("base64url");
  const nowMs = Date.now();
  await links(ctx.db).doc(state).create({
    uid: ctx.caller.uid,
    folderId: id,
    createdAt: Timestamp.fromMillis(nowMs),
    expireAt: Timestamp.fromMillis(nowMs + LINK_TTL_MS),
  });
  const url = install
    ? `${webBase()}/apps/${encodeURIComponent(githubAppSlug())}/installations/new?${new URLSearchParams({ state })}`
    : `${webBase()}/login/oauth/authorize?${new URLSearchParams({ client_id: githubClientId(), state })}`;
  return { url };
}

/**
 * Where `GET /github/callback` sends the browser, always a relative address:
 * home for a state that names no live flow; the folder with `github=failed`
 * when GitHub says the person cancelled, or gives no code; otherwise the
 * folder with the state and the code, for its page to finish with. One read,
 * no write, no exchange. The `installation_id` and `setup_action` an install
 * adds are ignored: what the person can use comes only from GitHub's own lists.
 */
export async function returnAddress(db: Firestore, query: Record<string, unknown>, nowMs = Date.now()): Promise<string> {
  const state = once(query.state);
  if (!isState(state)) return "/";
  const link = (await links(db).doc(state).get()).data();
  if (!live(link, nowMs) || typeof link?.folderId !== "string" || link.folderId === "") return "/";
  const folder = `/folder/${encodeURIComponent(link.folderId)}`;
  const code = once(query.code);
  if (query.error !== undefined || !code || code.length > MAX_CODE) return `${folder}?github=failed`;
  return `${folder}?github=${encodeURIComponent(state)}&code=${encodeURIComponent(code)}`;
}

function visibilityOf(repo: { visibility?: unknown; private?: unknown }): VerifiedRepo["visibility"] {
  const v = repo.visibility;
  if (v === "public" || v === "private" || v === "internal") return v;
  // An answer without the field says only whether it is private; read anything else as public, the stricter case.
  return repo.private === true ? "private" : "public";
}

const malformed = () => new GithubError("GitHub's answer was not what was asked for", 0, true);

/** Who the token is, and every repository of every installation they can use that they can push to. */
async function pushable(token: string): Promise<Verified> {
  const api = userApi(token);
  const user = await api.get("/user");
  if (!Number.isSafeInteger(user?.id) || typeof user?.login !== "string" || user.login === "") throw malformed();
  const repos: VerifiedRepo[] = [];
  const seen = new Set<number>();
  for (const installation of await api.paged("/user/installations", "installations")) {
    const installationId = installation?.id;
    // A number, or it never becomes part of a path.
    if (!Number.isSafeInteger(installationId) || installationId <= 0) continue;
    for (const repo of await api.paged(`/user/installations/${installationId}/repositories`, "repositories")) {
      if (repo?.permissions?.push !== true) continue;
      if (!Number.isSafeInteger(repo.id) || typeof repo.full_name !== "string" || seen.has(repo.id)) continue;
      seen.add(repo.id);
      repos.push({
        id: repo.id,
        fullName: repo.full_name,
        private: repo.private === true,
        visibility: visibilityOf(repo),
        defaultBranch: typeof repo.default_branch === "string" ? repo.default_branch : "",
        installationId,
      });
    }
  }
  return { githubUserId: user.id, login: user.login, repos };
}

/**
 * `finish`: exchange the code once, for the account that started the flow.
 *
 * The link must be this caller's, unexpired and unclaimed, read in the
 * transaction that claims it; anything else is 404 and exchanges nothing.
 * Only after the claim is the code exchanged, and a failure after it leaves
 * the link claimed: the person starts again, as GitHub's code was single-use
 * anyway. The answer to a failure names no token and no code, and neither is
 * ever logged.
 */
export async function finishCallback(ctx: ManagementContext, state: unknown, code: unknown): Promise<{ login: string; repos: VerifiedRepo[] }> {
  if (!isState(state)) throw gone();
  if (typeof code !== "string" || code === "" || code.length > MAX_CODE) throw new ManagementError(400, "code is required");
  const ref = links(ctx.db).doc(state);
  await ctx.db.runTransaction(async (tx) => {
    const link = (await tx.get(ref)).data();
    if (!mine(link, ctx.caller.uid, Date.now()) || link.claimedAt != null) throw gone();
    tx.update(ref, { claimedAt: FieldValue.serverTimestamp() });
  });
  let verified: Verified;
  try {
    verified = await pushable(await exchangeCode(code));
  } catch (error) {
    const why = error instanceof GithubError ? `GitHub answered ${error.status}${error.permanent ? "" : " (transient)"}` : (error as Error)?.name ?? "error";
    console.warn(`[github] finish failed: ${why}`);
    throw new ManagementError(502, "GitHub didn't confirm your account. Start again from the folder.");
  }
  await ref.update({ verified });
  return { login: verified.login, repos: verified.repos };
}

/** The `verified` a link holds for this caller while it lasts, or null. For a record already read, as a transaction reads it. */
export function verifiedOf(link: DocumentData | undefined, uid: string, nowMs = Date.now()): Verified | null {
  if (!mine(link, uid, nowMs)) return null;
  const v = link.verified as Verified | undefined;
  return v && typeof v.login === "string" && Array.isArray(v.repos) ? v : null;
}

/** `verified`: what `finish` proved, for the account that started the flow, while it lasts, so a reloaded dialog carries on. */
export async function verifiedFor(db: Firestore, uid: string, state: unknown, nowMs = Date.now()): Promise<Verified | null> {
  if (!isState(state)) return null;
  return verifiedOf((await links(db).doc(state).get()).data(), uid, nowMs);
}
