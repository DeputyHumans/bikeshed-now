// SPDX-License-Identifier: Apache-2.0
// The GitHub client: the App's own token, the person's, and every request between, through a transport tests replace (SPEC §27).

import { sign as cryptoSign } from "node:crypto";
import { GITHUB_APP_PRIVATE_KEY, GITHUB_CLIENT_SECRET, githubAppId, githubClientId } from "../../config";

/** One request, as the client makes it. Headers are sent as given; `timeoutMs`, when a write or a raw read names one, replaces the 10 s. */
export type Transport = (req: {
  method: string;
  url: string;
  headers: Record<string, string>;
  body?: string;
  timeoutMs?: number;
  /** A raw read: the answer's bytes are wanted, and at most this many. They come back as `bytes`, and `body` is empty unless the answer is an error. */
  maxBytes?: number;
}) => Promise<{ status: number; headers: Record<string, string>; body: string; bytes?: Buffer }>;

const DEFAULT_API = "https://api.github.com";
const DEFAULT_WEB = "https://github.com";
const TIMEOUT_MS = 10_000;
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_PAGES = 10;
const REFRESH_MARGIN_MS = 5 * 60 * 1000;

/** The overrides exist for the emulator and for nowhere else: a deployment must never be pointed away from GitHub by its environment. */
function emulated(): boolean {
  return process.env.FUNCTIONS_EMULATOR === "true";
}

function base(name: string, fallback: string): string {
  if (emulated()) {
    const v = (process.env[name] ?? "").trim().replace(/\/+$/, "");
    if (v) return v;
  }
  return fallback;
}

/** Where the REST API lives. */
export function apiBase(): string {
  return base("BIKESHED_GITHUB_API_BASE", DEFAULT_API);
}

/** Where the web side (the OAuth code exchange) lives. */
export function webBase(): string {
  return base("BIKESHED_GITHUB_WEB_BASE", DEFAULT_WEB);
}

/** A failed GitHub request. `permanent` says whether asking again, unchanged, could ever help. It never carries a token, a key or a code. */
export class GithubError extends Error {
  status: number;
  permanent: boolean;
  retryAfter?: number;
  /** The answer was over the 5 MB cap, so no wait or retry will ever get it. */
  tooLarge?: true;
  /**
   * GitHub refused a sign-in code, with this word from its `error` field:
   * `bad_verification_code` for a code spent or too old,
   * `incorrect_client_credentials` for a client secret that is not the App's.
   * Only a word of lower-case letters and underscores is kept, anything else
   * is `unknown`, so it is safe to log and never carries the code.
   */
  refused?: string;
  constructor(message: string, status: number, permanent: boolean, retryAfter?: number) {
    super(message);
    this.name = "GithubError";
    this.status = status;
    this.permanent = permanent;
    if (retryAfter !== undefined) this.retryAfter = retryAfter;
  }
}

const tooLarge = (status: number) => Object.assign(new GithubError("GitHub's response is too large", status, true), { tooLarge: true as const });

async function readCapped(res: Response, cap = MAX_BYTES): Promise<Buffer> {
  const declared = Number(res.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > cap) {
    try { await res.body?.cancel(); } catch { /* nothing to release */ }
    throw tooLarge(res.status);
  }
  if (!res.body) return Buffer.alloc(0);
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > cap) {
      try { await reader.cancel(); } catch { /* nothing to release */ }
      throw tooLarge(res.status);
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

const fetchTransport: Transport = async ({ method, url, headers, body, timeoutMs, maxBytes }) => {
  const res = await fetch(url, {
    method,
    headers,
    body,
    redirect: "error",
    signal: AbortSignal.timeout(timeoutMs ?? TIMEOUT_MS),
  });
  // An error answer is read as the JSON it is, under the usual cap, whatever was asked for.
  const raw = maxBytes !== undefined && res.status < 400;
  const read = await readCapped(res, raw ? maxBytes : MAX_BYTES);
  const out: Record<string, string> = {};
  res.headers.forEach((value, key) => { out[key.toLowerCase()] = value; });
  return raw ? { status: res.status, headers: out, body: "", bytes: read } : { status: res.status, headers: out, body: read.toString("utf8") };
};

let transport: Transport = fetchTransport;
const tokenCache = new Map<string, { token: string; refreshAt: number }>();

/** For tests: stand in for the network, and put it back. Either way the installation-token cache is emptied, so no test sees another's token. */
export function setTransport(next: Transport | null): void {
  transport = next ?? fetchTransport;
  tokenCache.clear();
}

function lower(h: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(h || {})) out[k.toLowerCase()] = v;
  return out;
}

function classify(status: number, headers: Record<string, string>, body: string): GithubError {
  const retry = Number(headers["retry-after"]);
  let retryAfter: number | undefined = Number.isFinite(retry) && headers["retry-after"] !== undefined ? retry : undefined;
  const limited = headers["x-ratelimit-remaining"] === "0";
  if (retryAfter === undefined && limited) {
    const reset = Number(headers["x-ratelimit-reset"]);
    if (Number.isFinite(reset)) retryAfter = Math.max(0, Math.ceil(reset - Date.now() / 1000));
  }
  let detail = "";
  try {
    const m = JSON.parse(body)?.message;
    if (typeof m === "string") detail = `: ${m.slice(0, 200)}`;
  } catch { /* not JSON */ }
  const message = `GitHub answered ${status}${detail}`;
  // A secondary limit names no wait of its own, and says so only in words: a minute is what GitHub's guidance asks for.
  if ((status === 403 || status === 429) && retryAfter === undefined && !limited && /secondary rate limit/i.test(detail)) return new GithubError(message, status, false, 60);
  if (status === 429 || status >= 500) return new GithubError(message, status, false, retryAfter);
  if (status === 403 && (limited || headers["retry-after"] !== undefined)) return new GithubError(message, status, false, retryAfter);
  return new GithubError(message, status, true, retryAfter);
}

function apiHeaders(authorization: string, extra: Record<string, string> = {}): Record<string, string> {
  return { "User-Agent": "bikeshed", Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", Authorization: authorization, ...extra };
}

/**
 * Is this the fetch failure for a redirect `redirect: "error"` refused? Node's
 * fetch rejects with `TypeError("fetch failed")` and a cause whose message is
 * "unexpected redirect" (Node 24); a reset or a refused connection has a cause
 * of its own, and a timeout is a `TimeoutError`.
 */
function refusedRedirect(e: unknown): boolean {
  return e instanceof TypeError && (e as { cause?: unknown }).cause instanceof Error && ((e as { cause: Error }).cause.message === "unexpected redirect");
}

async function send(req: { method: string; url: string; headers: Record<string, string>; body?: string; timeoutMs?: number; maxBytes?: number }) {
  let res;
  try {
    res = await transport(req);
  } catch (e) {
    if (e instanceof GithubError) throw e;
    // A redirect is never followed, so asking again gets the same one: GitHub answers a renamed repository's old name so.
    if (refusedRedirect(e)) throw new GithubError("GitHub answered with a redirect, which is never followed", 0, true);
    // A timeout, a refused or reset connection: none says the request was wrong.
    throw new GithubError("GitHub could not be reached", 0, false);
  }
  const headers = lower(res.headers);
  if (res.status >= 400) throw classify(res.status, headers, res.body);
  return { status: res.status, headers, body: res.body, ...(res.bytes ? { bytes: res.bytes } : {}) };
}

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

/** The App's own short-lived credential: RS256 over the App id, valid from a minute ago (clock skew) for nine minutes. */
export function appJwt(appId: string, pem: string, nowSec: number): string {
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(JSON.stringify({ iat: nowSec - 60, exp: nowSec + 540, iss: appId }));
  const data = `${head}.${claims}`;
  const sig = cryptoSign("RSA-SHA256", Buffer.from(data), pem);
  return `${data}.${b64url(sig)}`;
}

function secret(s: { value(): string }): string {
  try {
    return (s.value() || "").trim();
  } catch {
    return "";
  }
}

/** The App's own credential, made fresh for one request and never kept, logged or returned. */
function appBearer(): string {
  const pem = secret(GITHUB_APP_PRIVATE_KEY);
  if (!pem) throw new GithubError("The GitHub App's private key is not configured", 0, true);
  return `Bearer ${appJwt(githubAppId(), pem, Math.floor(Date.now() / 1000))}`;
}

/** A token for one installation, restricted to one repository and the four permissions sync uses. Cached in memory until five minutes before it expires. */
export async function installationToken(installationId: number, repoId: number): Promise<string> {
  const key = `${installationId}:${repoId}`;
  const hit = tokenCache.get(key);
  if (hit && hit.refreshAt > Date.now()) return hit.token;
  const authorization = appBearer();
  const res = await send({
    method: "POST",
    url: `${apiBase()}/app/installations/${installationId}/access_tokens`,
    headers: apiHeaders(authorization, { "Content-Type": "application/json" }),
    body: JSON.stringify({
      repository_ids: [repoId],
      permissions: { contents: "write", pull_requests: "write", statuses: "write", metadata: "read" },
    }),
  });
  let parsed: { token?: unknown; expires_at?: unknown } = {};
  try { parsed = JSON.parse(res.body); } catch { /* handled below */ }
  const expires = typeof parsed.expires_at === "string" ? Date.parse(parsed.expires_at) : NaN;
  if (typeof parsed.token !== "string" || !parsed.token || !Number.isFinite(expires)) {
    throw new GithubError("GitHub gave no installation token", res.status, false);
  }
  tokenCache.set(key, { token: parsed.token, refreshAt: expires - REFRESH_MARGIN_MS });
  return parsed.token;
}

/**
 * Drop one cached installation token. GitHub revokes a token when the App is
 * uninstalled or loses the repository, and the cache would otherwise hand the
 * dead one out for up to 55 minutes; whoever is answered 401 with it calls this
 * and asks again.
 */
export function forgetInstallationToken(installationId: number, repoId: number): void {
  tokenCache.delete(`${installationId}:${repoId}`);
}

/** Trade the code GitHub put in the browser's address for the person's token. No `redirect_uri` is sent: GitHub uses the App's registered callback. */
export async function exchangeCode(code: string): Promise<string> {
  const form = new URLSearchParams({
    client_id: githubClientId(),
    client_secret: secret(GITHUB_CLIENT_SECRET),
    code,
  });
  const res = await send({
    method: "POST",
    url: `${webBase()}/login/oauth/access_token`,
    headers: { "User-Agent": "bikeshed", Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
    body: form.toString(),
  });
  let parsed: { access_token?: unknown; error?: unknown } = {};
  try { parsed = JSON.parse(res.body); } catch { /* handled below */ }
  // GitHub answers 200 to a bad or used code, with the failure in the body.
  if (parsed.error !== undefined && parsed.error !== null) {
    const refused = typeof parsed.error === "string" && /^[a-z_]+$/.test(parsed.error) ? parsed.error : "unknown";
    throw Object.assign(new GithubError(`GitHub refused the code: ${refused}`, res.status, true), { refused });
  }
  if (typeof parsed.access_token !== "string" || !parsed.access_token) throw new GithubError("GitHub gave no token", res.status, true);
  return parsed.access_token;
}

/** A list read a page at a time: its items, and whether it stopped at the page cap with more pages left. */
export interface Paged {
  items: any[];
  incomplete: boolean;
}

/** How long a write may take: a large body needs longer than the 10 s a read gets. */
export interface WriteOptions {
  timeoutMs?: number;
}

export interface GithubApi {
  get(path: string): Promise<any>;
  /** A JSON body goes up, and the answer's JSON comes back. A body is never logged: it may hold a file. */
  post(path: string, body: unknown, options?: WriteOptions): Promise<any>;
  patch(path: string, body: unknown, options?: WriteOptions): Promise<any>;
  put(path: string, body: unknown, options?: WriteOptions): Promise<any>;
  /** A delete: GitHub answers 204 with no body, which is success and reads as `null`. */
  del(path: string): Promise<any>;
  paged(path: string, key?: string): Promise<Paged>;
  /**
   * A file's own bytes, as GitHub's raw media type gives them: at most
   * `maxBytes`, and an answer over it is a permanent `tooLarge`. `timeoutMs`
   * replaces the 10 s, reading the body included, for a file whose size
   * needs longer.
   */
  raw(path: string, options: { maxBytes: number; timeoutMs?: number }): Promise<Buffer>;
}

function nextLink(link: string | undefined): string | null {
  if (!link) return null;
  for (const part of link.split(",")) {
    const m = /<([^>]+)>\s*;\s*rel="next"/.exec(part);
    if (m) return m[1];
  }
  return null;
}

/**
 * A path on the API, as the caller built it: it must start with `/`, so it can
 * only ever extend `apiBase()`. Without it, `@elsewhere.example/x` would make
 * the address another host's, and the token would go with it. Every segment
 * from outside is the caller's to encode.
 */
function onApi(path: string): string {
  if (typeof path !== "string" || !path.startsWith("/")) throw new GithubError("A GitHub API path must start with /", 0, true);
  return `${apiBase()}${path}`;
}

/** A write's own timeout, when it names a usable one. */
const timeoutOf = (options?: WriteOptions): { timeoutMs?: number } => {
  const ms = options?.timeoutMs;
  return typeof ms === "number" && Number.isFinite(ms) && ms > 0 ? { timeoutMs: ms } : {};
};

function api(authorization: () => Promise<string>): GithubApi {
  async function fetchUrl(url: string, method = "GET", body?: unknown, options?: WriteOptions) {
    const res = await send(body === undefined
      ? { method, url, headers: apiHeaders(await authorization()) }
      : { method, url, headers: apiHeaders(await authorization(), { "Content-Type": "application/json" }), body: JSON.stringify(body), ...timeoutOf(options) });
    let parsed: unknown = null;
    if (res.body) {
      try { parsed = JSON.parse(res.body); } catch { throw new GithubError("GitHub's answer was not JSON", res.status, false); }
    }
    return { parsed, headers: res.headers };
  }
  return {
    async get(path) {
      return (await fetchUrl(onApi(path))).parsed;
    },
    async post(path, body, options) {
      return (await fetchUrl(onApi(path), "POST", body ?? {}, options)).parsed;
    },
    async patch(path, body, options) {
      return (await fetchUrl(onApi(path), "PATCH", body ?? {}, options)).parsed;
    },
    async put(path, body, options) {
      return (await fetchUrl(onApi(path), "PUT", body ?? {}, options)).parsed;
    },
    async del(path) {
      return (await fetchUrl(onApi(path), "DELETE")).parsed;
    },
    async raw(path, { maxBytes, timeoutMs }) {
      const res = await send({ method: "GET", url: onApi(path), headers: apiHeaders(await authorization(), { Accept: "application/vnd.github.raw+json" }), maxBytes, ...timeoutOf({ timeoutMs }) });
      // A transport that read it all still may not hand over more than was asked for.
      const bytes = res.bytes ?? Buffer.from(res.body, "utf8");
      if (bytes.length > maxBytes) throw tooLarge(res.status);
      return bytes;
    },
    /**
     * Every page, following GitHub's `Link: rel="next"`, up to ten. The caller
     * asks for the page size in `path` (GitHub's default is 30, its most 100).
     * `incomplete` says the cap stopped it while GitHub still named a next
     * page, so whoever shows the list can say it is not all there.
     */
    async paged(path, key) {
      const items: any[] = [];
      let url: string | null = onApi(path);
      for (let page = 0; url && page < MAX_PAGES; page++) {
        const { parsed, headers } = await fetchUrl(url);
        const got = key ? (parsed as any)?.[key] : parsed;
        if (Array.isArray(got)) items.push(...got);
        const next = nextLink(headers["link"]);
        // The person's token goes only where GitHub's API lives.
        if (next && !next.startsWith(`${apiBase()}/`)) throw new GithubError("GitHub's next page is elsewhere", 0, true);
        url = next;
      }
      return { items, incomplete: url !== null };
    },
  };
}

/** Requests as the person, with the token their sign-in gave. */
export function userApi(token: string): GithubApi {
  return api(async () => `Bearer ${token}`);
}

/**
 * Requests as the App itself, with its JWT: what GitHub answers the App and
 * not an installation, such as which installation holds a repository now.
 */
export function appApi(): GithubApi {
  return api(async () => appBearer());
}

/** Requests as the App, restricted to one repository of one installation. */
export function installationApi(installationId: number, repoId: number): GithubApi {
  return api(async () => `Bearer ${await installationToken(installationId, repoId)}`);
}
