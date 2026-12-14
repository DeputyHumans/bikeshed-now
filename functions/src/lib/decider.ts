// SPDX-License-Identifier: Apache-2.0
// The account deciding on one of our own pages: its ID token, sent from our own origin, never the cookie or a personal token (SPEC §23, §27).

import type { Request } from "firebase-functions/v2/https";
import { isEmulated } from "../config";
import { verifyIdToken, type Principal } from "./auth";
import { bearerFrom } from "./tokens";
import { allowedHosts } from "../oauth/metadata";

/** What a request that is not from our own page is told, with a 403. */
export const NOT_OUR_PAGE = "This request has to come from Bikeshed's own page.";
/** What a request with no usable ID token is told, with a 401. */
export const SIGN_IN = "Sign in to continue.";

/**
 * Is this request from our own page?
 *
 * The credential is an ID token in a header, which a cross-site page cannot
 * read or send, so this is defence in depth rather than the defence. It still
 * matters: it is what stops a page somewhere else using a trusted document's
 * script on our origin to ask for nothing more than a description.
 */
export function sameOrigin(req: Request): boolean {
  const site = req.headers["sec-fetch-site"];
  if (typeof site === "string") return site === "same-origin";
  const origin = req.headers.origin;
  if (typeof origin !== "string") return false;
  let host: string;
  try {
    const url = new URL(origin);
    host = url.host.toLowerCase();
    if (isEmulated()) return url.hostname === "127.0.0.1" || url.hostname === "localhost";
    if (url.protocol !== "https:") return false;
  } catch {
    return false;
  }
  return allowedHosts().includes(host);
}

/**
 * The account deciding. An ID token, verified and gated — never the cookie.
 *
 * Not `resolveCaller`, which would accept a personal access token: approving a
 * new credential, or binding a GitHub account, with an existing one is how a
 * leaked token becomes permanent access, the same rule as POST /tokens. And
 * not the session cookie, because the cookie can name a different account
 * from the one on screen; the ID token is the account the page shows, so a
 * decision always belongs to the person who saw "Signed in as".
 */
export async function deciding(req: Request): Promise<Principal | null> {
  const raw = req.headers.authorization;
  const token = bearerFrom(Array.isArray(raw) ? raw[0] : raw);
  if (!token) return null;
  const gate = await verifyIdToken(token);
  return gate.ok ? gate.principal : null;
}
