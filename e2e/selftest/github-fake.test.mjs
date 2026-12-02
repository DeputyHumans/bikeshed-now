// SPDX-License-Identifier: Apache-2.0
// Self-test: the fake GitHub a --github-fake stack runs, its App's configuration in the stack's functions, the option, its port and its capability (SPEC §12, §27).

import { after, test } from "node:test";
import assert from "node:assert/strict";
import { createPrivateKey, createSign } from "node:crypto";
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { BLOCK_SIZE, namePorts } from "../lib/ports.mjs";
import { sparePorts } from "../lib/spare.mjs";
import { writeFunctionsEnv } from "../lib/patch.mjs";
import { which } from "../lib/proc.mjs";
import { GITHUB_FAKE_ROLES, withAuxPorts } from "../lib/stack.mjs";
import { capabilitiesFor, normalizeStackOptions, parseStackOptionArgs, stackOptionArgs } from "../lib/options.mjs";
import { localTarget } from "../lib/target.mjs";
import { startAux } from "../lib/stackaux.mjs";
import { E2E_SECOND_SUPERADMIN, E2E_SUPERADMIN } from "../lib/accounts.mjs";
import {
  GITHUB_FAKE, GITHUB_FAKE_CONFIG_IN_TREE, GITHUB_FAKE_COOKIE, GITHUB_FAKE_ROLE, connectionIdOf, githubFake, githubFakeConfig, githubScenario,
  jwtProblem, readGithubFakeConfig, scenarioRepo, startGithubFake, writeGithubFakeConfig,
} from "../lib/github-fake.mjs";
import { tempDir } from "./helpers/tmp.mjs";

const PORTS = namePorts(Array.from({ length: BLOCK_SIZE }, (_, i) => 36000 + i));
const work = tempDir("e2e-github-fake-");
after(() => rmSync(work, { recursive: true, force: true }));

/** One App for the whole file: a 2048-bit key takes a moment to make. */
const APP = githubFakeConfig({ hostingPort: PORTS.hosting, fakePort: PORTS.spare6 });

/** The App's JWT, as functions/src/lib/github/client.ts appJwt signs it. */
function appJwt(appId, pem, nowSec, { iat = nowSec - 60, exp = nowSec + 540 } = {}) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const data = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({ iat, exp, iss: appId })}`;
  return `${data}.${createSign("RSA-SHA256").update(data).sign(pem).toString("base64url")}`;
}

async function fake(t, extra = {}) {
  const f = await startGithubFake({ config: APP.fake, ...extra });
  t.after(() => f.close());
  return f;
}

/** The fake's control routes, served here on a server of the test's own. */
async function controlServer(t, f) {
  const { createServer } = await import("node:http");
  const s = createServer((req, res) => {
    if (!f.control(req, res)) {
      res.statusCode = 404;
      res.end();
    }
  });
  await new Promise((r) => s.listen(0, "127.0.0.1", r));
  t.after(() => new Promise((r) => s.close(() => r())));
  const base = `http://127.0.0.1:${s.address().port}/github-fake`;
  const call = async (method, path, body) => {
    const r = await fetch(`${base}${path}`, { method, headers: body ? { "content-type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, json: await r.json() };
  };
  return call;
}

const cookie = (sid) => ({ cookie: `${GITHUB_FAKE_COOKIE}=${sid}; other=1` });

test("githubFakeConfig: a PKCS#1 RSA key for the functions, its public half for the fake, random App values, both bases at the fake", () => {
  const key = createPrivateKey(APP.secrets.GITHUB_APP_PRIVATE_KEY);
  assert.equal(key.asymmetricKeyType, "rsa");
  assert.equal(key.export({ type: "pkcs1", format: "pem" }), APP.secrets.GITHUB_APP_PRIVATE_KEY, "PKCS#1, as GitHub hands an App its key");
  assert.deepEqual(Object.keys(APP.env).sort(), ["BIKESHED_GITHUB_API_BASE", "BIKESHED_GITHUB_APP_ID", "BIKESHED_GITHUB_APP_SLUG", "BIKESHED_GITHUB_CLIENT_ID", "BIKESHED_GITHUB_SYNC", "BIKESHED_GITHUB_WEB_BASE"]);
  assert.equal(APP.env.BIKESHED_GITHUB_SYNC, "superadmins");
  assert.equal(APP.env.BIKESHED_GITHUB_API_BASE, `http://127.0.0.1:${PORTS.spare6}`);
  assert.equal(APP.env.BIKESHED_GITHUB_WEB_BASE, APP.env.BIKESHED_GITHUB_API_BASE);
  assert.equal(APP.fake.callbackUrl, `http://127.0.0.1:${PORTS.hosting}/github/callback`);
  assert.equal(APP.fake.clientSecret, APP.secrets.GITHUB_CLIENT_SECRET);
  assert.equal(APP.fake.webhookSecret, APP.secrets.GITHUB_WEBHOOK_SECRET);
  assert.equal("privateKey" in APP.fake, false, "the fake never holds the private key");
  const other = githubFakeConfig({ hostingPort: PORTS.hosting, fakePort: PORTS.spare6 });
  assert.notEqual(other.fake.webhookSecret, APP.fake.webhookSecret, "every stack its own App");
  const tree = join(work, "cfg-tree");
  const file = writeGithubFakeConfig(tree, APP.fake);
  assert.equal(file, join(tree, GITHUB_FAKE_CONFIG_IN_TREE));
  assert.equal(statSync(file).mode & 0o777, 0o600);
  assert.deepEqual(readGithubFakeConfig(file), APP.fake);
  assert.throws(() => writeGithubFakeConfig(tree, { ...APP.fake, privateKey: APP.secrets.GITHUB_APP_PRIVATE_KEY }), /public key only/);
});

test("writeFunctionsEnv with github: the six values, a second superadmin, and the three secrets, which firebase-tools' own parser reads back whole", () => {
  const tree = join(work, "fn-tree");
  mkdirSync(join(tree, "functions"), { recursive: true });
  writeFileSync(join(tree, "functions", "package.json"), "{}");
  const plain = writeFunctionsEnv(tree, PORTS);
  assert.equal(plain.github, false);
  assert.match(readFileSync(join(tree, "functions", ".env.local"), "utf8"), new RegExp(`^BIKESHED_SUPERADMINS="${E2E_SUPERADMIN}"$`, "m"), "a plain stack keeps its one superadmin");
  assert.doesNotMatch(readFileSync(join(tree, "functions", ".env.local"), "utf8"), /GITHUB/);
  assert.doesNotMatch(readFileSync(join(tree, "functions", ".secret.local"), "utf8"), /GITHUB/);

  const ports = withAuxPorts(PORTS, { githubFake: true });
  const out = writeFunctionsEnv(tree, ports, { github: APP });
  assert.equal(out.github, true);
  const bin = process.env.E2E_FIREBASE_BIN || which("firebase");
  const envJs = bin ? join(dirname(realpathSync(bin)), "..", "functions", "env.js") : null;
  assert.ok(envJs && existsSync(envJs), "firebase-tools, a prerequisite of every stack, is installed");
  const { parseStrict } = createRequire(import.meta.url)(envJs);
  const env = parseStrict(readFileSync(join(tree, "functions", ".env.local"), "utf8"));
  for (const [k, v] of Object.entries(APP.env)) assert.equal(env[k], v, k);
  assert.equal(env.BIKESHED_SUPERADMINS, `${E2E_SUPERADMIN},${E2E_SECOND_SUPERADMIN}`);
  const secrets = parseStrict(readFileSync(join(tree, "functions", ".secret.local"), "utf8"));
  assert.match(secrets.RESEND_API_KEY, /^re_e2e_[0-9a-f]+$/, "the mail key is still there");
  assert.deepEqual({ ...secrets, RESEND_API_KEY: undefined }, { ...APP.secrets, RESEND_API_KEY: undefined }, "each secret byte for byte, the PEM's newlines included");
  assert.equal(statSync(join(tree, "functions", ".secret.local")).mode & 0o777, 0o600);
  assert.throws(() => writeFunctionsEnv(tree, ports, { github: { ...APP, env: { ...APP.env, BIKESHED_GITHUB_API_BASE: "https://api.github.com" } } }), /127\.0\.0\.1/, "never a base off the stack");
  assert.throws(() => writeFunctionsEnv(tree, ports, { github: { ...APP, env: { ...APP.env, BIKESHED_GITHUB_WEB_BASE: "http://127.0.0.1:5050" } } }), /outside the e2e range|deny list/, "never a default port");
  assert.throws(() => writeFunctionsEnv(tree, ports, { github: { ...APP, env: { ...APP.env, BIKESHED_GITHUB_API_BASE: `http://127.0.0.1:${ports.hosting}` } } }), new RegExp(`fake GitHub's port ${ports.githubFake}, got ${ports.hosting}`), "another stack port is not the fake's");
  assert.throws(() => writeFunctionsEnv(tree, PORTS, { github: APP }), /outside the e2e range/, "a block with no githubFake role has no fake to point at");
  assert.throws(() => writeFunctionsEnv(tree, ports, { github: { ...APP, env: { ...APP.env, BIKESHED_GITHUB_SYNC: "everyone" } } }), /BIKESHED_GITHUB_SYNC on a stack is superadmins, got "everyone"/, "never a wider flag");
  assert.throws(() => writeFunctionsEnv(tree, ports, { github: { ...APP, env: { ...APP.env, EXTRA: "x" } } }), /exactly/);
  assert.throws(() => writeFunctionsEnv(tree, ports, { github: { ...APP, secrets: { ...APP.secrets, GITHUB_CLIENT_SECRET: " " } } }), /holds a value/, "a blank secret is not written: it would read as not configured");
});

test("the web flow: no GitHub account in this browser is GitHub's sign-in page; signed in, a fresh code goes back to the App's callback with the state; it is exchanged once, with the App's credentials only", async (t) => {
  const f = await fake(t);
  const control = await controlServer(t, f);
  const def = githubScenario({ login: "octo-web", repos: [{ fullName: "acme/handbook" }] });
  const { json: { sid } } = await control("POST", "/scenarios", def);
  const authorize = (q, headers = {}) => fetch(`${f.url}/login/oauth/authorize?${new URLSearchParams(q)}`, { redirect: "manual", headers });

  const anon = await authorize({ client_id: APP.fake.clientId, state: "S1" });
  assert.equal(anon.status, 200);
  assert.match(await anon.text(), /Sign in to GitHub/);
  assert.equal((await authorize({ client_id: "someone-else", state: "S1" }, cookie(sid))).status, 404, "another App's client id");
  assert.equal((await authorize({ client_id: APP.fake.clientId }, cookie(sid))).status, 400, "no state");

  const ok = await authorize({ client_id: APP.fake.clientId, state: "S1-state" }, cookie(sid));
  assert.equal(ok.status, 302);
  const back = new URL(ok.headers.get("location"));
  assert.equal(`${back.origin}${back.pathname}`, APP.fake.callbackUrl);
  assert.equal(back.searchParams.get("state"), "S1-state");
  const code = back.searchParams.get("code");
  assert.match(code, /^[0-9a-f]{20}$/);
  const install = await fetch(`${f.url}/apps/${APP.fake.slug}/installations/new?state=S2`, { redirect: "manual", headers: cookie(sid) });
  assert.equal(install.status, 302);
  assert.notEqual(new URL(install.headers.get("location")).searchParams.get("code"), code, "every return a fresh code");
  assert.equal((await fetch(`${f.url}/apps/another-app/installations/new?state=S2`, { redirect: "manual", headers: cookie(sid) })).status, 404);

  const exchange = (form) => fetch(`${f.url}/login/oauth/access_token`, { method: "POST", headers: { accept: "application/json", "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(form) }).then(async (r) => ({ status: r.status, json: await r.json() }));
  const creds = { client_id: APP.fake.clientId, client_secret: APP.fake.clientSecret };
  assert.equal((await exchange({ ...creds, client_secret: "wrong", code })).json.error, "incorrect_client_credentials");
  const first = await exchange({ ...creds, code });
  assert.equal(first.status, 200);
  assert.match(first.json.access_token, /^e2e-user-/);
  const again = await exchange({ ...creds, code });
  assert.deepEqual([again.status, again.json.error], [200, "bad_verification_code"], "a code is single-use, refused 200 as GitHub refuses it");
  assert.equal((await exchange({ ...creds, code: "nope" })).json.error, "bad_verification_code");
  await exchange({ ...creds, code: new URL(install.headers.get("location")).searchParams.get("code"), redirect_uri: "http://127.0.0.1:1/x" });

  const { json: stats } = await control("GET", `/scenarios/${sid}`);
  assert.deepEqual(stats.counts, { authorized: 2, exchanged: 2, refusedExchanges: 1, redirectUris: 1, installationTokens: 0, badJwts: 0 });
  const text = JSON.stringify(stats.requests);
  assert.ok(!text.includes(code) && !text.includes(first.json.access_token) && !text.includes("S1-state"), "the log holds no code, token or state");
  const { json: stray } = await control("GET", "/stray");
  assert.ok(stray.requests.some((r) => r.path === "/login/oauth/authorize" && r.status === 200), "the signed-out sign-in is nobody's");
});

test("as the person and as the App: the JWT is GitHub's to judge, an installation token opens only the repositories it names, and every route the github function calls answers in GitHub's shape", async (t) => {
  const f = await fake(t);
  const control = await controlServer(t, f);
  const def = githubScenario({ login: "octo-api", repos: [{ fullName: "acme/handbook", files: ["README.md", "docs/handbook/logo.png"] }, { fullName: "acme/site", visibility: "public", push: false, truncated: true }] });
  const { json: { sid } } = await control("POST", "/scenarios", def);
  const hb = scenarioRepo(def, "acme/handbook");
  const site = scenarioRepo(def, "acme/site");
  const loc = (await fetch(`${f.url}/login/oauth/authorize?client_id=${APP.fake.clientId}&state=x`, { redirect: "manual", headers: cookie(sid) })).headers.get("location");
  const token = (await (await fetch(`${f.url}/login/oauth/access_token`, { method: "POST", headers: { accept: "application/json" }, body: new URLSearchParams({ client_id: APP.fake.clientId, client_secret: APP.fake.clientSecret, code: new URL(loc).searchParams.get("code") }) })).json()).access_token;
  const get = (path, bearer) => fetch(`${f.url}${path}`, { headers: { authorization: `Bearer ${bearer}`, "user-agent": "bikeshed" } }).then(async (r) => ({ status: r.status, json: await r.json() }));

  assert.deepEqual((await get("/user", token)).json, { id: def.user.id, login: "octo-api", type: "User" });
  assert.equal((await get("/user", "nobody")).status, 401);
  const inst = (await get("/user/installations", token)).json;
  assert.deepEqual(inst.installations.map((i) => i.id), [hb.installationId]);
  const listed = (await get(`/user/installations/${hb.installationId}/repositories`, token)).json.repositories;
  assert.deepEqual(listed.map((r) => [r.full_name, r.visibility, r.permissions.push]), [["acme/handbook", "private", true], ["acme/site", "public", false]]);
  assert.ok(listed.every((r) => !("branches" in r) && !("trees" in r)), "only GitHub's fields");
  assert.equal((await get(`/user/installations/${hb.installationId + 1}/repositories`, token)).status, 404);

  const nowSec = Math.floor(Date.now() / 1000);
  const pem = APP.secrets.GITHUB_APP_PRIVATE_KEY;
  const mint = (jwt, ids) => fetch(`${f.url}/app/installations/${hb.installationId}/access_tokens`, { method: "POST", headers: { authorization: `Bearer ${jwt}`, "content-type": "application/json" }, body: JSON.stringify({ repository_ids: ids, permissions: { contents: "write", metadata: "read" } }) }).then(async (r) => ({ status: r.status, json: await r.json() }));
  const wrongKey = githubFakeConfig({ hostingPort: PORTS.hosting, fakePort: PORTS.spare6 }).secrets.GITHUB_APP_PRIVATE_KEY;
  assert.equal((await mint(appJwt(APP.fake.appId, wrongKey, nowSec), [hb.id])).status, 401, "another key");
  assert.equal((await mint(appJwt("1", pem, nowSec), [hb.id])).status, 401, "another App");
  assert.equal((await mint(appJwt(APP.fake.appId, pem, nowSec, { iat: nowSec - 700, exp: nowSec - 10 }), [hb.id])).status, 401, "expired");
  assert.equal((await mint(appJwt(APP.fake.appId, pem, nowSec, { exp: nowSec + 3600 }), [hb.id])).status, 401, "more than ten minutes");
  assert.equal(jwtProblem(appJwt(APP.fake.appId, pem, nowSec), { publicKey: APP.fake.publicKey, appId: APP.fake.appId, nowSec }), null);
  assert.equal((await mint(appJwt(APP.fake.appId, pem, nowSec), [hb.id, 7])).status, 422, "a repository not the installation's");
  const minted = await mint(appJwt(APP.fake.appId, pem, nowSec), [hb.id]);
  assert.equal(minted.status, 201);
  assert.ok(Date.parse(minted.json.expires_at) > Date.now() + 50 * 60 * 1000, "an hour, as GitHub's");
  const app = minted.json.token;

  assert.deepEqual((await get(`/repositories/${hb.id}`, app)).json.full_name, "acme/handbook");
  assert.equal((await get(`/repositories/${site.id}`, app)).status, 404, "a repository the token does not name");
  assert.equal((await get(`/repositories/${hb.id}`, token)).status, 401, "as the App only");
  const branch = (await get("/repos/acme/handbook/branches/main", app)).json;
  const treeSha = def.installations[0].repositories[0].branches.main.tree;
  assert.equal(branch.commit.commit.tree.sha, treeSha, "connect reads commit.commit.tree.sha");
  assert.equal((await get("/repos/acme/handbook/branches/nope", app)).status, 404);
  assert.equal((await get("/repos/acme/site/branches/main", app)).status, 404);
  const deep = (await get(`/repos/acme/handbook/git/trees/${treeSha}?recursive=1`, app)).json;
  assert.deepEqual(deep.tree.map((e) => [e.path, e.type]), [["README.md", "blob"], ["docs", "tree"], ["docs/handbook", "tree"], ["docs/handbook/logo.png", "blob"]]);
  assert.equal(deep.truncated, false);
  const top = (await get(`/repos/acme/handbook/git/trees/${treeSha}`, app)).json;
  assert.deepEqual(top.tree.map((e) => e.path), ["README.md", "docs"], "without recursive=1, the top level only");

  const siteToken = (await mint(appJwt(APP.fake.appId, pem, nowSec), [site.id])).json.token;
  const siteTree = def.installations[0].repositories[1].branches.main.tree;
  assert.equal((await get(`/repos/acme/site/git/trees/${siteTree}?recursive=1`, siteToken)).json.truncated, true, "truncated, as given");

  const { json: stats } = await control("GET", `/scenarios/${sid}`);
  assert.equal(stats.counts.badJwts, 4);
  assert.equal(stats.counts.installationTokens, 2);
  const tokenRow = stats.requests.find((r) => r.as === "app" && r.status === 201);
  assert.deepEqual([tokenRow.repositoryIds, tokenRow.permissions], [[hb.id], { contents: "write", metadata: "read" }], "what the App asked for is kept");
  assert.ok(stats.requests.filter((r) => r.as === "installation" || r.as === "user").every((r) => r.ua === "bikeshed"));
});

test("scenarios: ids are unique on the stack, a scenario is forgotten with every code and token it holds, and a bad one is refused", async (t) => {
  const f = await fake(t);
  const control = await controlServer(t, f);
  const def = githubScenario({ login: "octo-one", repos: [{ fullName: "acme/one" }] });
  const one = await control("POST", "/scenarios", def);
  assert.equal(one.status, 200);
  assert.equal((await control("POST", "/scenarios", def)).status, 409, "the same ids twice");
  assert.equal((await control("POST", "/scenarios", { user: { id: 1, login: "x" }, installations: [] })).status, 400);
  const loc = (await fetch(`${f.url}/login/oauth/authorize?client_id=${APP.fake.clientId}&state=x`, { redirect: "manual", headers: cookie(one.json.sid) })).headers.get("location");
  const code = new URL(loc).searchParams.get("code");
  assert.deepEqual((await control("DELETE", `/scenarios/${one.json.sid}`)).json, { ok: true, removed: true });
  assert.equal((await control("GET", `/scenarios/${one.json.sid}`)).status, 404);
  const late = await (await fetch(`${f.url}/login/oauth/access_token`, { method: "POST", headers: { accept: "application/json" }, body: new URLSearchParams({ client_id: APP.fake.clientId, client_secret: APP.fake.clientSecret, code }) })).json();
  assert.equal(late.error, "bad_verification_code", "a forgotten scenario's code buys nothing");
  assert.equal((await control("POST", "/scenarios", def)).status, 200, "its ids are free again");
  assert.throws(() => githubScenario({ login: "a b", repos: [{ fullName: "acme/x" }] }), /login/);
  assert.throws(() => scenarioRepo(def, "acme/none"), /no repository/);
  assert.match(connectionIdOf(42, "main"), /^[0-9a-f]{64}$/);
});

test("--github-fake: parses and round-trips, takes spare6 for the fake (and spare8 for the control port), and the capability needs the aux, the role and readiness's ping", () => {
  assert.deepEqual(parseStackOptionArgs(["--github-fake"]), { emailOff: false, appEnv: {}, githubFake: true });
  const parsed = parseStackOptionArgs(["--github-fake", "--email-off"]);
  assert.deepEqual(parseStackOptionArgs(stackOptionArgs(parsed)), parsed);
  assert.equal(normalizeStackOptions({ githubFake: true }).githubFake, true);
  assert.equal(normalizeStackOptions({}).githubFake, false);
  assert.deepEqual(GITHUB_FAKE_ROLES, { githubFake: "spare6" });
  assert.deepEqual([GITHUB_FAKE, GITHUB_FAKE_ROLE], ["github-fake", "githubFake"], "the names lib/options.mjs spells out");
  const ports = withAuxPorts(PORTS, { githubFake: true });
  assert.deepEqual([ports.githubFake, ports.gate, ports.spare6, ports.spare8], [PORTS.spare6, PORTS.spare8, undefined, undefined]);
  assert.ok(!sparePorts({ stack: { ports } }).includes(ports.githubFake), "no spec can claim the fake's port");
  const rec = (over = {}) => ({
    runId: "2612021200-ghfk", runDir: join(work, "run"), ports, projectId: "demo-bikeshed", webApiKey: "demo-api-key", bucket: "b", treeDir: join(work, "t"), stackDir: work,
    options: { emailOff: false, appEnv: {}, githubFake: true }, processes: [{ name: "aux" }], aux: { gates: false, githubFake: ports.githubFake }, githubFake: { port: ports.githubFake, ready: true }, ...over,
  });
  assert.ok(capabilitiesFor(rec()).has(GITHUB_FAKE));
  assert.ok(!capabilitiesFor(rec({ githubFake: { port: ports.githubFake, ready: false } })).has(GITHUB_FAKE), "not before the ping");
  assert.ok(!capabilitiesFor(rec({ processes: [] })).has(GITHUB_FAKE), "not without the aux");
  assert.ok(!capabilitiesFor(rec({ aux: { githubFake: null } })).has(GITHUB_FAKE));
  assert.equal(localTarget(rec()).options.githubFake, true);
  const target = { kind: "local", runId: "r", capabilities: new Set(), stack: { ports } };
  assert.throws(() => githubFake(target), (e) => e.code === "E2E_CAPABILITY");
});

test("the aux process serves the fake on its own port and its scenarios on the control port, and /health names it", async (t) => {
  const aux = await startAux({ controlPort: 0, githubFake: { listenPort: 0, config: APP.fake }, log: () => {} });
  t.after(() => aux.close());
  const health = await (await fetch(`http://127.0.0.1:${aux.controlPort}/health`)).json();
  assert.equal(health.githubFake.port, aux.githubFake.port);
  const target = { kind: "local", runId: "2612021200-ghfk", capabilities: new Set([GITHUB_FAKE]), stack: { ports: { githubFake: aux.githubFake.port, gate: aux.controlPort } } };
  const client = githubFake(target);
  const { sid } = await client.scenario(githubScenario({ login: "octo-aux", repos: [{ fullName: "acme/aux" }] }));
  assert.equal((await client.stats(sid)).user.login, "octo-aux");
  assert.equal((await fetch(`${client.origin}/github-fake/scenarios/${sid}`)).status, 404, "the fake's own port is GitHub's surface only");
  await client.forget(sid);
  await assert.rejects(client.stats(sid), (e) => e.code === "E2E_GITHUB_FAKE");
  const plain = await startAux({ controlPort: 0, log: () => {} });
  t.after(() => plain.close());
  assert.equal((await fetch(`http://127.0.0.1:${plain.controlPort}/github-fake/scenarios`, { method: "POST", body: "{}" })).status, 404, "a stack without the fake says so");
});
