// SPDX-License-Identifier: Apache-2.0
// The stack's fake GitHub (--github-fake): GitHub's sign-in and install pages, the REST routes the github function calls, per-case scenarios, the App's generated configuration, and the client a spec drives it with (SPEC §12, §27).

/**
 * WHY. Connecting a folder to GitHub is a round trip through GitHub's own
 * pages and a handful of REST calls, as the person and as the App
 * (functions/src/lib/github/client.ts). No stack may reach github.com (the
 * egress guard refuses it), so a stack built with `--github-fake` runs this
 * stand-in in its aux process (lib/stackaux.mjs) on the block role
 * `githubFake` (spare6), and the functions are pointed at it through
 * BIKESHED_GITHUB_API_BASE and BIKESHED_GITHUB_WEB_BASE, which the product
 * honours only under the Functions emulator.
 *
 * WHAT IT SERVES, on its own port (the origin is both bases):
 *
 *   GET  /login/oauth/authorize?client_id&state    GitHub's sign-in
 *   GET  /apps/<slug>/installations/new?state      the App's install page
 *        Each 302s to the stack's `<hosting>/github/callback?code=<fresh
 *        code>&state=<state>`, the App's registered callback: the product
 *        sends no redirect_uri (ruling P1), so the fake is configured with
 *        it. The code is the GitHub account signed in IN THIS BROWSER: the
 *        cookie GITHUB_FAKE_COOKIE names a scenario (signIn below), as
 *        GitHub's own session cookie names a person. A browser with no such
 *        cookie gets GitHub's "sign in" page instead (200), and goes no
 *        further, as a person who never signs in.
 *   POST /login/oauth/access_token                 a known code, once, for
 *        {access_token}; anything else {error}, 200 as GitHub answers it
 *   POST /app/installations/{id}/access_tokens     the App's RS256 JWT is
 *        verified against the generated public key (iss, iat, exp); every
 *        repository_ids entry must be the installation's (else 422)
 *   GET  /user, /user/installations, /user/installations/{id}/repositories
 *        as the person (the token the code bought)
 *   GET  /repositories/{id}, /repos/{o}/{r}/branches/{b} (with
 *        commit.commit.tree.sha), /repos/{o}/{r}/git/trees/{sha}[?recursive=1]
 *        (truncated honoured)                      as the App, for the
 *        repositories its installation token names
 *   anything else 404 {message: "Not Found"}
 *
 * SCENARIOS. The fake holds nothing until a case gives it a scenario: a
 * GitHub user, their installations and each installation's repositories with
 * branches and trees (githubScenario builds one with random ids). Every id
 * is unique across the scenarios on the stack, so the specs sharing a stack
 * never see each other's repositories; a request is attributed to the
 * scenario its cookie, code or token belongs to, and kept in that scenario's
 * log. The control routes live on the aux process's control port (the block
 * role `gate`), never on the fake's own, so the fake's surface is GitHub's:
 *
 *   POST   /github-fake/scenarios          {user, installations} → {sid}
 *   GET    /github-fake/scenarios/<sid>    {sid, user, counts, requests}
 *   DELETE /github-fake/scenarios/<sid>    forget it (a case's finally)
 *   GET    /github-fake/stray              requests no scenario owns
 *
 * `counts` are {authorized, exchanged, refusedExchanges, redirectUris,
 * installationTokens, badJwts}; `requests` the last REQUESTS_KEPT rows
 * {t, method, path, as, status, ua[, repositoryIds, permissions]}, never a
 * code, a token or a cookie.
 *
 * CONFIGURATION (githubFakeConfig): an RSA key pair made at stack start (the
 * private half PKCS#1 PEM, for the functions; the public half for the fake),
 * an App id, client id, client secret, slug and webhook secret, all random.
 * The functions get the secrets in the stack tree's functions/.secret.local
 * and the rest in its .env.local (lib/patch.mjs writeFunctionsEnv); the fake
 * reads `<tree>/.e2e/github-fake.json` (mode 0600), which holds no private
 * key. Nothing of it is ever written to the repository, stack.json or
 * target.json.
 */

import { createHash, createPublicKey, generateKeyPairSync, randomBytes, randomInt, verify as cryptoVerify } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { assertPath } from "./paths.mjs";

/** The capability a stack built with --github-fake advertises once readiness proved the github function holds its App. */
export const GITHUB_FAKE = "github-fake";
/** The block role the fake listens on, and the spare it takes over. */
export const GITHUB_FAKE_ROLE = "githubFake";
export const GITHUB_FAKE_SPARE = "spare6";
/** Where startStack writes the fake's configuration in a stack's tree. */
export const GITHUB_FAKE_CONFIG_IN_TREE = ".e2e/github-fake.json";
/** The cookie that says which scenario's GitHub account is signed in, in one browser. */
export const GITHUB_FAKE_COOKIE = "bshd_e2e_github";
/** The control routes' prefix on the aux control port. */
export const GITHUB_FAKE_CONTROL = "/github-fake";
/** What every stack's flag says: only the stack's superadmins may use sync. */
export const GITHUB_FAKE_SYNC = "superadmins";
/** A code lives ten minutes, as GitHub's does; an installation token an hour. */
export const CODE_LIFE_MS = 10 * 60 * 1000;
export const TOKEN_LIFE_MS = 60 * 60 * 1000;
/** Rows kept per scenario, and of stray requests. */
export const REQUESTS_KEPT = 500;
const BODY_MAX = 256 * 1024;
const SECRETS = ["GITHUB_APP_PRIVATE_KEY", "GITHUB_WEBHOOK_SECRET", "GITHUB_CLIENT_SECRET"];

const hex = (n) => randomBytes(n).toString("hex");
const sha40 = () => hex(20);
/** A GitHub-sized id, random, so two scenarios on one stack never share one. */
export const fakeId = () => randomInt(100_000_000, 2_000_000_000);

function fakeError(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

// --- Configuration ------------------------------------------------------------------

/**
 * A fresh App for one stack: {fake, env, secrets}. `fake` is what the fake
 * reads (no private key), `env` the functions' BIKESHED_GITHUB_* values (the
 * flag, the App's id, client id and slug, both bases at the fake), `secrets`
 * the three the github function binds.
 */
export function githubFakeConfig({ hostingPort, fakePort }) {
  for (const [k, v] of Object.entries({ hostingPort, fakePort })) if (!Number.isInteger(v) || v < 1 || v > 65535) throw new TypeError(`githubFakeConfig: ${k} is a port, got ${JSON.stringify(v)}`);
  const { privateKey, publicKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    privateKeyEncoding: { type: "pkcs1", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
  });
  const appId = String(randomInt(100_000, 9_999_999));
  const clientId = `e2e-client-${hex(8)}`;
  const clientSecret = hex(20);
  const webhookSecret = hex(20);
  const slug = `bikeshed-e2e-${hex(3)}`;
  const base = `http://127.0.0.1:${fakePort}`;
  return {
    fake: { appId, clientId, clientSecret, slug, callbackUrl: `http://127.0.0.1:${hostingPort}/github/callback`, publicKey, webhookSecret },
    env: {
      BIKESHED_GITHUB_SYNC: GITHUB_FAKE_SYNC,
      BIKESHED_GITHUB_APP_ID: appId,
      BIKESHED_GITHUB_CLIENT_ID: clientId,
      BIKESHED_GITHUB_APP_SLUG: slug,
      BIKESHED_GITHUB_API_BASE: base,
      BIKESHED_GITHUB_WEB_BASE: base,
    },
    secrets: { GITHUB_APP_PRIVATE_KEY: privateKey, GITHUB_WEBHOOK_SECRET: webhookSecret, GITHUB_CLIENT_SECRET: clientSecret },
  };
}

/** Write the fake's half into a stack's tree (mode 0600) and return its path. */
export function writeGithubFakeConfig(treeDir, fake) {
  const file = join(assertPath(treeDir, "treeDir"), GITHUB_FAKE_CONFIG_IN_TREE);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(checkConfig(fake), null, 2)}\n`, { mode: 0o600 });
  return file;
}

/** Read and check a configuration file the stack wrote. */
export function readGithubFakeConfig(file) {
  return checkConfig(JSON.parse(readFileSync(assertPath(file, "github fake config"), "utf8")));
}

function checkConfig(c) {
  const str = (k) => {
    if (typeof c?.[k] !== "string" || c[k] === "") throw new TypeError(`github fake config: ${k} is a non-empty string`);
  };
  for (const k of ["appId", "clientId", "clientSecret", "slug", "callbackUrl", "publicKey", "webhookSecret"]) str(k);
  if (!/^http:\/\/127\.0\.0\.1:\d+\/github\/callback$/.test(c.callbackUrl)) throw new TypeError(`github fake config: callbackUrl is the stack's <hosting>/github/callback, got ${JSON.stringify(c.callbackUrl)}`);
  if ("privateKey" in c || /PRIVATE/.test(c.publicKey)) throw new TypeError("github fake config: the fake holds the public key only");
  createPublicKey(c.publicKey);
  return c;
}

/** The secret keys the github function binds, in order (functions/src/config.ts). */
export const GITHUB_SECRETS = Object.freeze([...SECRETS]);

// --- Scenarios ----------------------------------------------------------------------

/**
 * A scenario, ready to POST: one GitHub user, one installation on the first
 * repository's owner, and its repositories. Each repository is
 * `{fullName, visibility = "private", push = true, archived = false,
 * defaultBranch = "main", files = [], truncated = false}`: `files` are the
 * blob paths on the default branch, every folder above each one a tree
 * entry. Every id and sha is random.
 */
export function githubScenario({ login, userId = fakeId(), repos = [] } = {}) {
  if (typeof login !== "string" || !/^[A-Za-z0-9-]{1,39}$/.test(login)) throw new TypeError(`githubScenario: login is a GitHub login, got ${JSON.stringify(login)}`);
  if (!Array.isArray(repos) || repos.length === 0) throw new TypeError("githubScenario: repos is a non-empty list");
  const installationId = fakeId();
  const repositories = repos.map((r) => {
    const fullName = String(r?.fullName ?? "");
    if (!/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(fullName)) throw new TypeError(`githubScenario: fullName is owner/name, got ${JSON.stringify(r?.fullName)}`);
    const visibility = r.visibility ?? "private";
    if (!["public", "private", "internal"].includes(visibility)) throw new TypeError(`githubScenario: visibility of ${fullName}: ${JSON.stringify(visibility)}`);
    const defaultBranch = r.defaultBranch ?? "main";
    const tree = sha40();
    const entries = new Map();
    for (const path of r.files ?? []) {
      const parts = String(path).split("/");
      for (let i = 1; i < parts.length; i++) entries.set(parts.slice(0, i).join("/"), { path: parts.slice(0, i).join("/"), mode: "040000", type: "tree", sha: sha40() });
      entries.set(path, { path, mode: "100644", type: "blob", sha: sha40(), size: 12 });
    }
    const [owner, name] = fullName.split("/");
    return {
      id: fakeId(),
      name,
      full_name: fullName,
      owner: { login: owner },
      private: visibility !== "public",
      visibility,
      archived: r.archived === true,
      default_branch: defaultBranch,
      permissions: { admin: false, push: r.push !== false, pull: true },
      branches: { [defaultBranch]: { sha: sha40(), tree } },
      trees: { [tree]: { tree: [...entries.values()].sort((a, b) => (a.path < b.path ? -1 : 1)), truncated: r.truncated === true } },
    };
  });
  return {
    user: { id: userId, login },
    installations: [{ id: installationId, account: { login: repositories[0].owner.login }, repositories }],
  };
}

/** The repository `fullName` of a scenario: {id, installationId, defaultBranch, visibility}, or a throw. */
export function scenarioRepo(def, fullName) {
  for (const inst of def?.installations ?? []) {
    const r = (inst.repositories ?? []).find((x) => x.full_name === fullName);
    if (r) return { id: r.id, installationId: inst.id, defaultBranch: r.default_branch, visibility: r.visibility };
  }
  throw new Error(`scenarioRepo: no repository ${fullName} in the scenario`);
}

/** A scenario as POSTed, checked; throws a 400's message. */
function checkScenario(def) {
  const bad = (m) => {
    throw fakeError("E2E_GITHUB_FAKE", m);
  };
  const id = (v, what) => (Number.isSafeInteger(v) && v > 0 ? v : bad(`${what} is a positive integer`));
  if (!def || typeof def !== "object") bad("a scenario is an object");
  id(def.user?.id, "user.id");
  if (typeof def.user?.login !== "string" || def.user.login === "") bad("user.login is a string");
  if (!Array.isArray(def.installations) || def.installations.length === 0 || def.installations.length > 10) bad("installations is a list of 1 to 10");
  for (const inst of def.installations) {
    id(inst?.id, "installation.id");
    if (!Array.isArray(inst.repositories) || inst.repositories.length > 50) bad("installation.repositories is a list of at most 50");
    for (const r of inst.repositories) {
      id(r?.id, "repository.id");
      if (typeof r.full_name !== "string" || !r.full_name.includes("/")) bad("repository.full_name is owner/name");
      if (!["public", "private", "internal"].includes(r.visibility)) bad(`repository.visibility of ${r.full_name}`);
      if (!r.branches || typeof r.branches !== "object") bad(`repository.branches of ${r.full_name}`);
      for (const [name, b] of Object.entries(r.branches)) if (typeof b?.sha !== "string" || typeof b?.tree !== "string") bad(`branch ${name} of ${r.full_name} needs sha and tree`);
      for (const [sha, t] of Object.entries(r.trees ?? {})) if (!Array.isArray(t?.tree)) bad(`tree ${sha} of ${r.full_name} needs a tree list`);
    }
  }
  return def;
}

// --- The server ---------------------------------------------------------------------

/** The JSON GitHub gives for a repository: the scenario's own fields, less what only the fake reads. */
function repoJson(r) {
  const { branches, trees, ...rest } = r;
  return rest;
}

function bearerOf(header) {
  const m = /^(?:bearer|token)\s+(\S+)$/i.exec(String(header ?? "").trim());
  return m ? m[1] : null;
}

function cookieOf(header, name) {
  for (const part of String(header ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

function readBody(req, max = BODY_MAX) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > max) {
        reject(fakeError("E2E_GITHUB_FAKE", "body too large"));
        req.destroy();
      } else chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

const b64urlJson = (s) => JSON.parse(Buffer.from(s, "base64url").toString("utf8"));

/**
 * The App's JWT as GitHub judges it: RS256, signed by the App's key, `iss`
 * the App's id, issued no later than a minute from now and expiring in the
 * future, at most ten minutes after it was issued. Null when it holds, else
 * GitHub's words.
 */
export function jwtProblem(jwt, { publicKey, appId, nowSec = Math.floor(Date.now() / 1000) }) {
  const parts = String(jwt ?? "").split(".");
  if (parts.length !== 3) return "A JSON web token could not be decoded";
  let head;
  let claims;
  try {
    head = b64urlJson(parts[0]);
    claims = b64urlJson(parts[1]);
  } catch {
    return "A JSON web token could not be decoded";
  }
  if (head?.alg !== "RS256") return "A JSON web token could not be decoded";
  const ok = cryptoVerify("RSA-SHA256", Buffer.from(`${parts[0]}.${parts[1]}`), publicKey, Buffer.from(parts[2], "base64url"));
  if (!ok) return "A JSON web token could not be decoded";
  if (String(claims?.iss) !== String(appId)) return "Integration not found";
  if (!Number.isInteger(claims?.iat) || claims.iat > nowSec + 60) return "'Issued at' claim ('iat') must be an Integer representing a time in the past.";
  if (!Number.isInteger(claims?.exp) || claims.exp <= nowSec) return "'Expiration time' claim ('exp') must be a numeric value representing the future time at which the assertion expires.";
  if (claims.exp - claims.iat > 600) return "'Expiration time' claim ('exp') is too far in the future";
  return null;
}

/**
 * Start the fake on 127.0.0.1. Resolves {port, url, control(req, res) →
 * handled, health(), close()}; `control` answers the /github-fake routes for
 * the aux control server.
 */
export async function startGithubFake({ listenPort = 0, host = "127.0.0.1", config, log = () => {}, now = Date.now } = {}) {
  if (!Number.isInteger(listenPort) || listenPort < 0 || listenPort > 65535) throw new TypeError(`startGithubFake: listenPort is a port number, got ${JSON.stringify(listenPort)}`);
  if (host !== "127.0.0.1") throw new TypeError("startGithubFake: loopback only (127.0.0.1)");
  const cfg = checkConfig(config);
  const scenarios = new Map(); // sid → {sid, def, counts, requests}
  const installations = new Map(); // id → {sid, inst}
  const repos = new Map(); // id → {sid, installationId, repo}
  const codes = new Map(); // code → {sid, at, used}
  const userTokens = new Map(); // token → sid
  const appTokens = new Map(); // token → {sid, installationId, repoIds, until}
  const stray = [];

  const keep = (list, row) => {
    list.push(row);
    if (list.length > REQUESTS_KEPT) list.splice(0, list.length - REQUESTS_KEPT);
  };
  const record = (sc, row) => keep(sc ? sc.requests : stray, row);

  const send = (res, status, body, headers = {}) => {
    if (res.headersSent || res.destroyed) return;
    const text = typeof body === "string" ? body : JSON.stringify(body);
    res.writeHead(status, { "content-type": typeof body === "string" ? "text/html; charset=utf-8" : "application/json; charset=utf-8", "cache-control": "no-store", "content-length": Buffer.byteLength(text), ...headers });
    res.end(text);
  };
  const page = (title, words) => `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><title>${title}</title></head><body><h1>${title}</h1><p>${words}</p></body></html>\n`;
  const notFound = { message: "Not Found", documentation_url: "https://docs.github.com/rest" };

  function signedIn(req) {
    const sid = cookieOf(req.headers.cookie, GITHUB_FAKE_COOKIE);
    return sid ? scenarios.get(sid) ?? null : null;
  }

  /** The web flow's two pages: a code for the browser's GitHub account, back to the App's callback. */
  function authorize(req, res, url, row, { install }) {
    const state = url.searchParams.get("state") ?? "";
    if (url.searchParams.has("redirect_uri")) row.redirectUri = true;
    const sc = signedIn(req);
    if (sc && row.redirectUri) sc.counts.redirectUris += 1;
    if (!install && url.searchParams.get("client_id") !== cfg.clientId) return [sc, 404, page("Not Found", "No such application.")];
    if (!state) return [sc, 400, page("Bad request", "A sign-in needs its state.")];
    if (!sc) return [null, 200, page("Sign in to GitHub", "e2e fake: no GitHub account is signed in in this browser.")];
    const code = hex(10);
    codes.set(code, { sid: sc.sid, at: now(), used: false });
    sc.counts.authorized += 1;
    const back = new URL(cfg.callbackUrl);
    back.searchParams.set("code", code);
    if (install) {
      back.searchParams.set("installation_id", String(sc.def.installations[0].id));
      back.searchParams.set("setup_action", "install");
    }
    back.searchParams.set("state", state);
    return [sc, 302, "", { location: back.toString() }];
  }

  async function exchange(req, row) {
    const text = await readBody(req);
    const type = String(req.headers["content-type"] ?? "");
    let form;
    if (/json/i.test(type)) {
      try {
        form = new URLSearchParams(Object.entries(JSON.parse(text) ?? {}).map(([k, v]) => [k, String(v)]));
      } catch {
        form = new URLSearchParams();
      }
    } else form = new URLSearchParams(text);
    const code = form.get("code") ?? "";
    const held = codes.get(code);
    const sc = held ? scenarios.get(held.sid) ?? null : null;
    if (form.has("redirect_uri")) {
      row.redirectUri = true;
      if (sc) sc.counts.redirectUris += 1;
    }
    if (form.get("client_id") !== cfg.clientId || form.get("client_secret") !== cfg.clientSecret) {
      return [sc, { error: "incorrect_client_credentials", error_description: "The client_id and/or client_secret passed are incorrect." }];
    }
    if (!held || !sc || held.used || now() - held.at > CODE_LIFE_MS) {
      if (sc) sc.counts.refusedExchanges += 1;
      return [sc, { error: "bad_verification_code", error_description: "The code passed is incorrect or expired." }];
    }
    held.used = true;
    const token = `e2e-user-${hex(16)}`;
    userTokens.set(token, sc.sid);
    sc.counts.exchanged += 1;
    return [sc, { access_token: token, token_type: "bearer", scope: "" }];
  }

  async function appToken(req, m, row) {
    const problem = jwtProblem(bearerOf(req.headers.authorization), { publicKey: cfg.publicKey, appId: cfg.appId, nowSec: Math.floor(now() / 1000) });
    const held = installations.get(Number(m[1]));
    const sc = held ? scenarios.get(held.sid) ?? null : null;
    if (problem) {
      if (sc) sc.counts.badJwts += 1;
      return [sc, 401, { message: problem }];
    }
    if (!held || !sc) return [null, 404, notFound];
    let body = {};
    try {
      body = JSON.parse((await readBody(req)) || "{}");
    } catch {
      return [sc, 400, { message: "Problems parsing JSON" }];
    }
    const ids = Array.isArray(body.repository_ids) ? body.repository_ids : [];
    row.repositoryIds = ids;
    row.permissions = body.permissions ?? null;
    const own = new Set(held.inst.repositories.map((r) => r.id));
    if (ids.some((id) => !own.has(id))) return [sc, 422, { message: "There is at least one repository that does not exist or is not accessible to the parent installation." }];
    const token = `e2e-inst-${hex(16)}`;
    const until = now() + TOKEN_LIFE_MS;
    appTokens.set(token, { sid: sc.sid, installationId: held.inst.id, repoIds: new Set(ids.length ? ids : [...own]), until });
    sc.counts.installationTokens += 1;
    return [sc, 201, { token, expires_at: new Date(until).toISOString(), permissions: body.permissions ?? {}, repository_selection: "selected" }];
  }

  async function handle(req, res) {
    const url = new URL(req.url ?? "/", "http://fake.invalid");
    const path = url.pathname;
    const method = req.method ?? "GET";
    const row = { t: new Date(now()).toISOString(), method, path: path + (url.searchParams.has("recursive") ? `?recursive=${url.searchParams.get("recursive")}` : ""), as: "anon", status: null, ua: String(req.headers["user-agent"] ?? "").slice(0, 80) };
    let sc = null;
    const reply = (status, body, headers) => {
      row.status = status;
      record(sc, row);
      send(res, status, body, headers);
    };
    let m;
    try {
      if (method === "GET" && (path === "/login/oauth/authorize" || (m = /^\/apps\/([^/]+)\/installations\/new$/.exec(path)))) {
        row.as = "web";
        if (m && decodeURIComponent(m[1]) !== cfg.slug) return reply(404, page("Not Found", "No such app."));
        const [owner, status, body, headers] = authorize(req, res, url, row, { install: Boolean(m) });
        sc = owner;
        return reply(status, body, headers);
      }
      if (method === "POST" && path === "/login/oauth/access_token") {
        row.as = "web";
        const [owner, body] = await exchange(req, row);
        sc = owner;
        if (/json/i.test(String(req.headers.accept ?? ""))) return reply(200, body);
        return reply(200, new URLSearchParams(body).toString(), { "content-type": "application/x-www-form-urlencoded; charset=utf-8" });
      }
      if (method === "POST" && (m = /^\/app\/installations\/(\d+)\/access_tokens$/.exec(path))) {
        row.as = "app";
        const [owner, status, body] = await appToken(req, m, row);
        sc = owner;
        return reply(status, body);
      }
      if (method !== "GET") return reply(404, notFound);

      const token = bearerOf(req.headers.authorization);
      const asUser = token ? userTokens.get(token) : undefined;
      const asApp = token ? appTokens.get(token) : undefined;
      if (asUser) {
        row.as = "user";
        sc = scenarios.get(asUser) ?? null;
      } else if (asApp) {
        row.as = "installation";
        sc = scenarios.get(asApp.sid) ?? null;
        if (asApp.until <= now()) return reply(401, { message: "Bad credentials" });
      }

      if (path === "/user" || path === "/user/installations" || (m = /^\/user\/installations\/(\d+)\/repositories$/.exec(path))) {
        if (!asUser || !sc) return reply(401, { message: "Bad credentials" });
        if (path === "/user") return reply(200, { id: sc.def.user.id, login: sc.def.user.login, type: "User" });
        if (path === "/user/installations") {
          const list = sc.def.installations.map((i) => ({ id: i.id, account: i.account, app_slug: cfg.slug, target_type: "Organization" }));
          return reply(200, { total_count: list.length, installations: list });
        }
        const inst = sc.def.installations.find((i) => i.id === Number(m[1]));
        if (!inst) return reply(404, notFound);
        return reply(200, { total_count: inst.repositories.length, repository_selection: "selected", repositories: inst.repositories.map(repoJson) });
      }

      // As the App, for the repositories its installation token names.
      const mine = (r) => Boolean(asApp && r && asApp.repoIds.has(r.repo.id) && r.sid === asApp.sid);
      if ((m = /^\/repositories\/(\d+)$/.exec(path))) {
        if (!asApp) return reply(401, { message: "Bad credentials" });
        const r = repos.get(Number(m[1]));
        return mine(r) ? reply(200, repoJson(r.repo)) : reply(404, notFound);
      }
      if ((m = /^\/repos\/([^/]+)\/([^/]+)\/(branches\/.+|git\/trees\/[^/]+)$/.exec(path))) {
        if (!asApp) return reply(401, { message: "Bad credentials" });
        const fullName = `${decodeURIComponent(m[1])}/${decodeURIComponent(m[2])}`.toLowerCase();
        const r = [...repos.values()].find((x) => mine(x) && x.repo.full_name.toLowerCase() === fullName);
        if (!r) return reply(404, notFound);
        const rest = m[3];
        if (rest.startsWith("branches/")) {
          const name = decodeURIComponent(rest.slice("branches/".length));
          const b = r.repo.branches[name];
          if (!b) return reply(404, { message: "Branch not found" });
          return reply(200, { name, commit: { sha: b.sha, commit: { tree: { sha: b.tree } } }, protected: false });
        }
        const sha = decodeURIComponent(rest.slice("git/trees/".length));
        const t = r.repo.trees?.[sha];
        if (!t) return reply(404, notFound);
        const recursive = (url.searchParams.get("recursive") ?? "") !== "";
        const tree = recursive ? t.tree : t.tree.filter((e) => !e.path.includes("/"));
        return reply(200, { sha, tree, truncated: recursive && t.truncated === true });
      }
      return reply(404, notFound);
    } catch (err) {
      log({ kind: "github-fake", error: String(err?.message ?? err).slice(0, 300), path });
      return reply(500, { message: "the e2e fake failed" });
    }
  }

  // --- Control ---

  function addScenario(def) {
    checkScenario(def);
    const ids = { inst: [], repo: [] };
    for (const inst of def.installations) {
      if (installations.has(inst.id) || ids.inst.includes(inst.id)) throw fakeError("E2E_GITHUB_FAKE_TAKEN", `installation ${inst.id} is another scenario's`);
      ids.inst.push(inst.id);
      for (const r of inst.repositories) {
        if (repos.has(r.id) || ids.repo.includes(r.id)) throw fakeError("E2E_GITHUB_FAKE_TAKEN", `repository ${r.id} is another scenario's`);
        ids.repo.push(r.id);
      }
    }
    const sid = hex(16);
    const sc = { sid, def, counts: { authorized: 0, exchanged: 0, refusedExchanges: 0, redirectUris: 0, installationTokens: 0, badJwts: 0 }, requests: [] };
    scenarios.set(sid, sc);
    for (const inst of def.installations) {
      installations.set(inst.id, { sid, inst });
      for (const r of inst.repositories) repos.set(r.id, { sid, installationId: inst.id, repo: r });
    }
    log({ kind: "github-fake", scenario: sid, login: def.user.login, installations: ids.inst, repositories: ids.repo });
    return sid;
  }

  function forget(sid) {
    const sc = scenarios.get(sid);
    if (!sc) return false;
    scenarios.delete(sid);
    for (const inst of sc.def.installations) {
      installations.delete(inst.id);
      for (const r of inst.repositories) repos.delete(r.id);
    }
    for (const [k, v] of codes) if (v.sid === sid) codes.delete(k);
    for (const [k, v] of userTokens) if (v === sid) userTokens.delete(k);
    for (const [k, v] of appTokens) if (v.sid === sid) appTokens.delete(k);
    return true;
  }

  const view = (sc) => ({ sid: sc.sid, user: { ...sc.def.user }, counts: { ...sc.counts }, requests: sc.requests.map((r) => ({ ...r })) });

  /** The /github-fake routes, for the aux control server: true when it answered. */
  function control(req, res) {
    const path = (req.url ?? "").split("?")[0];
    if (path !== GITHUB_FAKE_CONTROL && !path.startsWith(`${GITHUB_FAKE_CONTROL}/`)) return false;
    const rest = path.slice(GITHUB_FAKE_CONTROL.length);
    const method = req.method ?? "GET";
    const one = /^\/scenarios\/([0-9a-f]{32})$/.exec(rest);
    if (rest === "/scenarios" && method === "POST") {
      readBody(req)
        .then((text) => {
          const sid = addScenario(JSON.parse(text));
          send(res, 200, { ok: true, sid });
        })
        .catch((err) => send(res, err?.code === "E2E_GITHUB_FAKE_TAKEN" ? 409 : 400, { error: String(err?.message ?? err) }));
      return true;
    }
    if (one && method === "GET") {
      const sc = scenarios.get(one[1]);
      send(res, sc ? 200 : 404, sc ? view(sc) : { error: "no such scenario" });
      return true;
    }
    if (one && method === "DELETE") {
      req.resume();
      send(res, 200, { ok: true, removed: forget(one[1]) });
      return true;
    }
    if (rest === "/stray" && method === "GET") {
      send(res, 200, { requests: stray.map((r) => ({ ...r })) });
      return true;
    }
    req.resume();
    send(res, 404, { error: "no such route" });
    return true;
  }

  const server = createServer((req, res) => void handle(req, res));
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(listenPort, host, resolve);
  });
  const port = server.address().port;
  log({ kind: "github-fake", ready: true, port, callback: cfg.callbackUrl });
  return {
    port,
    url: `http://${host}:${port}`,
    control,
    health: () => ({ port, scenarios: scenarios.size }),
    close: async () => {
      server.closeAllConnections?.();
      await new Promise((r) => server.close(() => r()));
    },
  };
}

// --- The client -----------------------------------------------------------------------

/**
 * A spec's handle on its stack's fake (needs: ["github-fake"]):
 *   origin                    the fake's address (GitHub's web and API base)
 *   scenario(def) → {sid, def}  register a scenario (githubScenario builds one)
 *   signIn(user, sid)         sign that scenario's GitHub account in, in the
 *                             user's browser (the cookie, on the fake's origin)
 *   stats(sid)                {sid, user, counts, requests}
 *   forget(sid)               drop it (call it in finally)
 *   webhookSecret()           the secret the github function checks deliveries with
 * E2E_CAPABILITY without the capability; E2E_GITHUB_FAKE when a control
 * route answers otherwise than 200.
 */
export function githubFake(target, { fetchImpl = fetch } = {}) {
  if (target?.kind !== "local") throw fakeError("E2E_CAPABILITY", "the fake GitHub exists only on a local stack");
  if (!target.capabilities?.has?.(GITHUB_FAKE)) throw fakeError("E2E_CAPABILITY", `stack ${target.runId} has no fake GitHub (build it with --github-fake)`);
  const ports = target.stack?.ports ?? {};
  const port = ports[GITHUB_FAKE_ROLE];
  if (!Number.isInteger(port) || !Number.isInteger(ports.gate)) throw fakeError("E2E_CAPABILITY", `stack ${target.runId}: no ${GITHUB_FAKE_ROLE} or gate port in its block`);
  const origin = `http://127.0.0.1:${port}`;
  const controlUrl = `http://127.0.0.1:${ports.gate}${GITHUB_FAKE_CONTROL}`;
  const call = async (method, path, body) => {
    const r = await fetchImpl(`${controlUrl}${path}`, { method, headers: body === undefined ? {} : { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await r.text();
    if (r.status !== 200) throw fakeError("E2E_GITHUB_FAKE", `fake GitHub control ${method} ${path}: ${r.status} ${text.slice(0, 300)}`);
    return JSON.parse(text);
  };
  const sidOf = (x) => {
    const sid = typeof x === "string" ? x : x?.sid;
    if (typeof sid !== "string" || !/^[0-9a-f]{32}$/.test(sid)) throw new TypeError(`githubFake: a scenario's sid, got ${JSON.stringify(x)}`);
    return sid;
  };
  return {
    port,
    origin,
    controlUrl,
    async scenario(def) {
      const { sid } = await call("POST", "/scenarios", def);
      return { sid, def };
    },
    async signIn(user, scenario) {
      if (!user?.context?.addCookies) throw new TypeError("githubFake.signIn: a User of a BrowserPool");
      await user.context.addCookies([{ name: GITHUB_FAKE_COOKIE, value: sidOf(scenario), url: origin }]);
    },
    stats: (scenario) => call("GET", `/scenarios/${sidOf(scenario)}`),
    forget: (scenario) => call("DELETE", `/scenarios/${sidOf(scenario)}`),
    webhookSecret() {
      const dir = target.stack?.treeDir;
      if (!dir) throw fakeError("E2E_CAPABILITY", `stack ${target.runId} names no tree`);
      return readGithubFakeConfig(join(dir, GITHUB_FAKE_CONFIG_IN_TREE)).webhookSecret;
    },
  };
}

/** The marker's `conn` for a repository and branch: functions/src/lib/github/ids.ts connectionId, computed here so a case pins it. */
export function connectionIdOf(repoId, branch) {
  return createHash("sha256").update(`${repoId}\n${branch}`, "utf8").digest("hex");
}
