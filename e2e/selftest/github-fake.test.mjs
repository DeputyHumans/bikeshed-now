// SPDX-License-Identifier: Apache-2.0
// Self-test: the fake GitHub a --github-fake stack runs, the commits it takes, its App's configuration in the stack's functions, the option, its port and its capability (SPEC §12, §27).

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
import { GITHUB_EVERYONE, capabilitiesFor, normalizeStackOptions, parseStackOptionArgs, stackOptionArgs } from "../lib/options.mjs";
import { localTarget } from "../lib/target.mjs";
import { startAux } from "../lib/stackaux.mjs";
import { E2E_SECOND_SUPERADMIN, E2E_SUPERADMIN } from "../lib/accounts.mjs";
import {
  GITHUB_FAKE, GITHUB_FAKE_CONFIG_IN_TREE, GITHUB_FAKE_COOKIE, GITHUB_FAKE_ROLE, GITHUB_FAKE_SYNC, GITHUB_FAKE_SYNCS, ROOT_MESSAGE, SEED_MESSAGE, commitsSince, connectionIdOf, gitBlobSha, githubFake, githubFakeConfig,
  fakeRepository, githubScenario, historyFile, jwtProblem, readGithubFakeConfig, scenarioRepo, startGithubFake, withDirs, writeGithubFakeConfig,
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
  assert.throws(() => writeFunctionsEnv(tree, ports, { github: { ...APP, env: { ...APP.env, BIKESHED_GITHUB_SYNC: "off" } } }), /BIKESHED_GITHUB_SYNC on a stack is superadmins or everyone, got "off"/, "never a flag the option cannot give");
  assert.throws(() => writeFunctionsEnv(tree, ports, { github: { ...APP, env: { ...APP.env, BIKESHED_GITHUB_SYNC: "Everyone" } } }), /superadmins or everyone, got "Everyone"/, "spelled as the product reads it");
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

test("installed from GitHub's own page: no state is needed there, and what comes back is the scenario's: the full return, a request to the owners, or GitHub's documented code alone", async (t) => {
  const f = await fake(t);
  const control = await controlServer(t, f);
  const install = (sid, q = {}) => fetch(`${f.url}/apps/${APP.fake.slug}/installations/new?${new URLSearchParams(q)}`, { redirect: "manual", headers: cookie(sid) });
  const params = (r) => {
    assert.equal(r.status, 302);
    const back = new URL(r.headers.get("location"));
    assert.equal(`${back.origin}${back.pathname}`, APP.fake.callbackUrl);
    return Object.fromEntries(back.searchParams);
  };
  const made = async (installReturn) => (await control("POST", "/scenarios", { ...githubScenario({ login: `octo-${installReturn ?? "full"}`, repos: [{ fullName: "acme/handbook" }] }), ...(installReturn ? { installReturn } : {}) })).json.sid;

  const full = await made();
  const plain = params(await install(full));
  assert.deepEqual(Object.keys(plain).sort(), ["code", "installation_id", "setup_action"], "no state asked for, none sent");
  assert.equal(plain.setup_action, "install");
  assert.deepEqual(Object.keys(params(await install(full, { state: "S3" }))).sort(), ["code", "installation_id", "setup_action", "state"], "a state given comes back");
  assert.equal((await fetch(`${f.url}/login/oauth/authorize?client_id=${APP.fake.clientId}`, { redirect: "manual", headers: cookie(full) })).status, 400, "the sign-in page still needs its state: only the install page is reached from GitHub's own");

  const asks = await made("request");
  assert.deepEqual(params(await install(asks)), { setup_action: "request" }, "a member who can't install asks the owners: no code, no installation");
  assert.deepEqual(params(await install(asks, { state: "S4" })), { setup_action: "request", state: "S4" });

  const bare = await made("code");
  const only = params(await install(bare));
  assert.deepEqual(Object.keys(only), ["code"], "all GitHub documents of this return");

  const { json: stats } = await control("GET", `/scenarios/${full}`);
  assert.equal(stats.counts.authorized, 2, "each code handed out is one sign-in");
  assert.equal((await control("GET", `/scenarios/${asks}`)).json.counts.authorized, 0, "a request hands out no code");
  const refused = await control("POST", "/scenarios", { ...githubScenario({ login: "octo-odd", repos: [{ fullName: "acme/handbook" }] }), installReturn: "maybe" });
  assert.equal(refused.status, 400);
  assert.match(JSON.stringify(refused.json), /installReturn is install, request or code/);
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

test("--github-sync: superadmins by default, everyone only with --github-fake, written into the functions' env and recorded, and capability github-everyone only at everyone", () => {
  // The config: the default is the flag every stack had, and everyone is the one other value.
  assert.equal(GITHUB_FAKE_SYNC, "superadmins");
  assert.deepEqual(GITHUB_FAKE_SYNCS, ["superadmins", "everyone"]);
  assert.equal(APP.env.BIKESHED_GITHUB_SYNC, "superadmins", "the default stays superadmins");
  const everyone = githubFakeConfig({ hostingPort: PORTS.hosting, fakePort: PORTS.spare6, sync: "everyone" });
  assert.equal(everyone.env.BIKESHED_GITHUB_SYNC, "everyone");
  for (const bad of ["off", "all", "", "Everyone", null]) assert.throws(() => githubFakeConfig({ hostingPort: PORTS.hosting, fakePort: PORTS.spare6, sync: bad }), /superadmins or everyone/, `refused: ${JSON.stringify(bad)}`);

  // The functions' env: BIKESHED_GITHUB_SYNC=everyone, through firebase-tools' own parser.
  const tree = join(work, "fn-tree-everyone");
  mkdirSync(join(tree, "functions"), { recursive: true });
  writeFileSync(join(tree, "functions", "package.json"), "{}");
  const ports = withAuxPorts(PORTS, { githubFake: true });
  writeFunctionsEnv(tree, ports, { github: everyone });
  const bin = process.env.E2E_FIREBASE_BIN || which("firebase");
  const { parseStrict } = createRequire(import.meta.url)(join(dirname(realpathSync(bin)), "..", "functions", "env.js"));
  assert.equal(parseStrict(readFileSync(join(tree, "functions", ".env.local"), "utf8")).BIKESHED_GITHUB_SYNC, "everyone");

  // The option: parsed, round-tripped, refused without the fake and for any other value.
  assert.deepEqual(parseStackOptionArgs(["--github-fake", "--github-sync", "everyone"]), { emailOff: false, appEnv: {}, githubFake: true, githubSync: "everyone" });
  assert.deepEqual(parseStackOptionArgs(["--github-fake", "--github-sync=everyone"]), { emailOff: false, appEnv: {}, githubFake: true, githubSync: "everyone" });
  assert.deepEqual(parseStackOptionArgs(["--github-fake", "--github-sync", "superadmins"]), { emailOff: false, appEnv: {}, githubFake: true }, "the default is no option at all, so a list without it parses as it always did");
  const parsed = parseStackOptionArgs(["--github-sync", "everyone", "--github-fake"]);
  assert.deepEqual(parseStackOptionArgs(stackOptionArgs(parsed)), parsed);
  assert.deepEqual(stackOptionArgs({ githubFake: true, githubSync: "everyone" }), ["--github-fake", "--github-sync", "everyone"]);
  assert.deepEqual(stackOptionArgs({ githubFake: true, githubSync: "superadmins" }), ["--github-fake"]);
  assert.throws(() => parseStackOptionArgs(["--github-sync", "everyone"]), /--github-sync needs --github-fake/);
  assert.throws(() => parseStackOptionArgs(["--github-fake", "--github-sync", "all"]), /--github-sync is superadmins or everyone, got "all"/);
  assert.throws(() => parseStackOptionArgs(["--github-fake", "--github-sync"]), /--github-sync is superadmins or everyone/);
  assert.equal(normalizeStackOptions({ githubFake: true }).githubSync, "superadmins", "recorded on every --github-fake stack");
  assert.equal(normalizeStackOptions({ githubFake: true, githubSync: "everyone" }).githubSync, "everyone");
  assert.equal("githubSync" in normalizeStackOptions({}), false, "a stack without the fake records no flag");
  assert.throws(() => normalizeStackOptions({ githubSync: "everyone" }), /--github-sync needs --github-fake/);
  assert.throws(() => normalizeStackOptions({ githubFake: true, githubSync: "off" }), /superadmins or everyone/);

  // The capability: github-everyone only at everyone, and only where github-fake is.
  const rec = (options, over = {}) => ({
    runId: "2612021200-ghfk", runDir: join(work, "run"), ports, projectId: "demo-bikeshed", webApiKey: "demo-api-key", bucket: "b", treeDir: join(work, "t"), stackDir: work,
    options: { emailOff: false, appEnv: {}, githubFake: true, ...options }, processes: [{ name: "aux" }], aux: { gates: false, githubFake: ports.githubFake }, githubFake: { port: ports.githubFake, ready: true }, ...over,
  });
  assert.equal(GITHUB_EVERYONE, "github-everyone", "the name lib/options.mjs spells out");
  assert.ok(capabilitiesFor(rec({ githubSync: "everyone" })).has(GITHUB_EVERYONE));
  assert.ok(capabilitiesFor(rec({ githubSync: "everyone" })).has(GITHUB_FAKE));
  assert.ok(!capabilitiesFor(rec({ githubSync: "superadmins" })).has(GITHUB_EVERYONE));
  assert.ok(!capabilitiesFor(rec({})).has(GITHUB_EVERYONE), "a record from before the option is superadmins");
  assert.ok(!capabilitiesFor(rec({ githubSync: "everyone" }, { githubFake: { port: ports.githubFake, ready: false } })).has(GITHUB_EVERYONE), "not before the ping");
  assert.equal(localTarget(rec({ githubSync: "everyone" })).options.githubSync, "everyone");

  // run.mjs: both parsers take it, an attach refuses it, startStack is given it, and the run records it.
  const run = readFileSync(join(dirname(new URL(import.meta.url).pathname), "..", "run.mjs"), "utf8");
  assert.equal((run.match(/"github-sync": \{ type: "string" \}/g) ?? []).length, 2, "run and stack up take it");
  assert.match(run, /if \(values\.attach && values\["github-sync"\] !== undefined\) fail\(/);
  assert.match(run, /githubFake: values\["github-fake"\], githubSync: values\["github-sync"\], jvmHeap/, "run's startStack");
  assert.match(run, /\n {8}githubFake: values\["github-fake"\],\n {8}githubSync: values\["github-sync"\],\n {8}jvmHeap,/, "stack up's startStack");
  assert.match(run, /stackOptions: values\.attach \? null : \{[^}]*githubFake: values\["github-fake"\], githubSync: [^}]*\}/, "the run records it");
  const stack = readFileSync(join(dirname(new URL(import.meta.url).pathname), "..", "lib", "stack.mjs"), "utf8");
  assert.match(stack, /githubFakeConfig\(\{ hostingPort: ports\.hosting, fakePort: ports\.githubFake, sync: options\.githubSync \}\)/, "the stack's App carries the recorded flag");
});

/** Git's own names for two blobs, from `git hash-object`: a line of text, and bytes that are no text at all. */
const HELLO = { bytes: Buffer.from("hello\n"), sha: "ce013625030ba8dba906f756967f9e9ca394464a" };
const BINARY = { bytes: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0xff]), sha: "e7de5812c620aa459241e9e102a064943c743f28" };

/** A scenario on a fresh fake, an installation token for its first repository, and JSON calls as the App. */
async function asApp(t, files = ["README.md", "docs/old.md"]) {
  const f = await fake(t);
  const control = await controlServer(t, f);
  const def = githubScenario({ login: "octo-git", repos: [{ fullName: "acme/notes", files }, { fullName: "acme/other" }] });
  const { json: { sid } } = await control("POST", "/scenarios", def);
  const repo = scenarioRepo(def, "acme/notes");
  const nowSec = Math.floor(Date.now() / 1000);
  const token = (await (await fetch(`${f.url}/app/installations/${repo.installationId}/access_tokens`, { method: "POST", headers: { authorization: `Bearer ${appJwt(APP.fake.appId, APP.secrets.GITHUB_APP_PRIVATE_KEY, nowSec)}` }, body: JSON.stringify({ repository_ids: [repo.id] }) })).json()).token;
  const call = async (method, path, body) => {
    const r = await fetch(`${f.url}${path}`, { method, headers: { authorization: `Bearer ${token}`, "user-agent": "bikeshed", ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, json: await r.json() };
  };
  const head = def.installations[0].repositories[0].branches.main;
  return { f, control, def, sid, repo, call, head, byId: `/repositories/${repo.id}`, byName: "/repos/acme/notes" };
}

test("gitBlobSha is git's name for a blob, and withDirs lists a directory for every directory above a file", () => {
  assert.equal(gitBlobSha(HELLO.bytes), HELLO.sha);
  assert.equal(gitBlobSha(BINARY.bytes), BINARY.sha);
  assert.equal(gitBlobSha(Buffer.alloc(0)), "e69de29bb2d1d6434b8b29ae775ad8c2e48c5391", "the empty blob");
  const listed = withDirs([{ path: "a/b/c.md", mode: "100644", type: "blob", sha: HELLO.sha }, { path: "z.md", mode: "100644", type: "blob", sha: BINARY.sha }]);
  assert.deepEqual(listed.map((e) => [e.path, e.type, e.mode]), [["a", "tree", "040000"], ["a/b", "tree", "040000"], ["a/b/c.md", "blob", "100644"], ["z.md", "blob", "100644"]]);
});

test("the Git Data API as the unit fake serves it: blobs by git's name, a tree on base_tree with text inline and deletes, a commit that records an author and a committer sent, each on its own, and a branch that moves only forward", async (t) => {
  const { control, sid, repo, call, head, byId, byName } = await asApp(t);

  const branch = (await call("GET", `${byId}/branches/main`)).json;
  assert.deepEqual([branch.commit.sha, branch.commit.commit.tree.sha, branch.protected], [head.sha, head.tree, false], "by id: the head, its tree, not protected");
  assert.deepEqual((await call("GET", `${byName}/rules/branches/main`)).json, [], "no rules unless a case sets some");
  assert.deepEqual((await call("GET", `${byId}/rules/branches/nope`)).json, [], "GitHub answers the rules a branch of that name would have, there or not");
  assert.deepEqual((await call("GET", `${byId}/branches?per_page=100`)).json, [{ name: "main", commit: { sha: head.sha }, protected: false }], "the branches, by name");
  const roots = (await call("GET", `${byId}/commits?sha=main&per_page=30`)).json;
  assert.deepEqual(roots.map((c) => [c.sha, c.commit.message]), [[head.sha, ROOT_MESSAGE]], "the scenario's head is a root commit");

  const text = await call("POST", `${byId}/git/blobs`, { content: "hello\n", encoding: "utf-8" });
  assert.deepEqual([text.status, text.json.sha], [201, HELLO.sha], "a blob is named by git's formula");
  const bin = await call("POST", `${byName}/git/blobs`, { content: BINARY.bytes.toString("base64"), encoding: "base64" });
  assert.deepEqual([bin.status, bin.json.sha], [201, BINARY.sha], "base64 is decoded before it is named");
  assert.equal((await call("POST", `${byId}/git/blobs`, { content: "x", encoding: "latin1" })).status, 422);

  const base = { base_tree: head.tree };
  assert.equal((await call("POST", `${byId}/git/trees`, { ...base, tree: [{ path: "docs/none.md", mode: "100644", type: "blob", sha: null }] })).status, 422, "deleting a path that isn't there");
  assert.equal((await call("POST", `${byId}/git/trees`, { ...base, tree: [{ path: "a.md", mode: "100644", type: "blob", sha: HELLO.sha, content: "hello\n" }] })).status, 422, "sha and content together");
  assert.equal((await call("POST", `${byId}/git/trees`, { ...base, tree: [{ path: "a.md", mode: "100644", type: "blob", sha: "0".repeat(40) }] })).status, 422, "a sha the repository doesn't hold");
  assert.equal((await call("POST", `${byId}/git/trees`, { base_tree: "f".repeat(40), tree: [] })).status, 422, "a base tree that isn't there");
  const made = await call("POST", `${byId}/git/trees`, { ...base, tree: [
    { path: "docs/new.md", mode: "100644", type: "blob", content: "hello\n" },
    { path: "img/a.png", mode: "100644", type: "blob", sha: BINARY.sha },
    { path: "docs/old.md", mode: "100644", type: "blob", sha: null },
  ] });
  assert.equal(made.status, 201);
  const listed = (await call("GET", `${byId}/git/trees/${made.json.sha}?recursive=1`)).json;
  assert.deepEqual(listed.tree.map((e) => [e.path, e.type, e.type === "blob" ? e.sha : "dir"]), [
    ["README.md", "blob", listed.tree.find((e) => e.path === "README.md").sha], ["docs", "tree", "dir"], ["docs/new.md", "blob", HELLO.sha], ["img", "tree", "dir"], ["img/a.png", "blob", BINARY.sha],
  ], "the base's files, the new ones, the deleted one gone, and a directory listed for each directory");
  assert.deepEqual((await call("GET", `${byId}/git/trees/${made.json.sha}`)).json.tree.map((e) => e.path), ["README.md", "docs", "img"], "without recursive=1, the top level only");
  const docsDir = listed.tree.find((e) => e.path === "docs").sha;
  assert.deepEqual((await call("GET", `${byId}/git/trees/${docsDir}?recursive=1`)).json.tree.map((e) => [e.path, e.sha]), [["new.md", HELLO.sha]], "a directory by the sha its entry names, from that directory down, as GitHub serves every tree it names");
  const nested = (await call("POST", `${byId}/git/trees`, { tree: [{ path: "deep/one/x.md", mode: "100644", type: "blob", sha: HELLO.sha }] })).json;
  const [deep, one] = ["deep", "deep/one"].map((p) => nested.tree.find((e) => e.path === p).sha);
  assert.notEqual(deep, one, "a folder and its only folder differ, as git names a tree by what it holds");
  assert.deepEqual((await call("GET", `${byId}/git/trees/${one}?recursive=1`)).json.tree.map((e) => e.path), ["x.md"], "and the inner one lists its own files");

  assert.equal((await call("POST", `${byId}/git/commits`, { message: "x", tree: made.json.sha, parents: ["9".repeat(40)] })).status, 422, "a parent that isn't there");
  const c1 = await call("POST", `${byId}/git/commits`, { message: "Update docs", tree: made.json.sha, parents: [head.sha] });
  assert.equal(c1.status, 201);
  const orphan = await call("POST", `${byId}/git/commits`, { message: "elsewhere", tree: made.json.sha, parents: [] });
  const notForward = await call("PATCH", `${byId}/git/refs/heads/main`, { sha: orphan.json.sha, force: false });
  assert.deepEqual([notForward.status, (await call("GET", `${byId}/branches/main`)).json.commit.sha], [422, head.sha], "a commit that does not descend from the head is refused, and the head stays");

  assert.equal((await control("PUT", `/scenarios/${sid}/repos/${repo.id}/protection`, { branch: "main", refuse: true })).status, 200);
  const refused = await call("PATCH", `${byId}/git/refs/heads/main`, { sha: c1.json.sha, force: false });
  assert.deepEqual([refused.status, (await call("GET", `${byId}/branches/main`)).json.commit.sha], [422, head.sha], "while the branch refuses updates, a fast-forward is refused too, and the head stays");
  assert.equal((await control("PUT", `/scenarios/${sid}/repos/${repo.id}/protection`, { branch: "main", refuse: false })).status, 200);
  const moved = await call("PATCH", `${byName}/git/refs/heads/main`, { sha: c1.json.sha, force: false });
  assert.equal(moved.status, 200);
  const now = (await call("GET", `${byId}/branches/main`)).json.commit;
  assert.deepEqual([now.sha, now.commit.tree.sha], [c1.json.sha, made.json.sha], "the branch moved to the commit and its tree");

  const tree2 = await call("POST", `${byId}/git/trees`, { base_tree: made.json.sha, tree: [{ path: "docs/new.md", mode: "100644", type: "blob", content: "hello again\n" }] });
  const c2 = await call("POST", `${byId}/git/commits`, { message: "With an author", tree: tree2.json.sha, parents: [c1.json.sha], author: { name: "A", email: "a@example.com" } });
  assert.equal((await call("PATCH", `${byId}/git/refs/heads/main`, { sha: c2.json.sha, force: false })).status, 200);
  const c3 = await call("POST", `${byId}/git/commits`, { message: "With a committer", tree: tree2.json.sha, parents: [c2.json.sha], committer: { name: "C", email: "c@example.com" } });
  assert.equal((await call("PATCH", `${byId}/git/refs/heads/main`, { sha: c3.json.sha, force: false })).status, 200);
  const listedCommits = (await call("GET", `${byId}/commits?sha=main&per_page=2`)).json;
  assert.deepEqual(listedCommits.map((c) => c.commit.message), ["With a committer", "With an author"], "newest first, per_page at a time");

  const { json: hist } = await control("GET", `/scenarios/${sid}/repos/${repo.id}/history?branch=main`);
  assert.equal(hist.head, c3.json.sha);
  assert.deepEqual(hist.commits.map((c) => [c.message, c.by, c.authorSent, c.committerSent]), [["With a committer", "app", false, true], ["With an author", "app", true, false], ["Update docs", "app", false, false], [ROOT_MESSAGE, "scenario", true, true]], "each commit says whether it was sent an author or a committer, each on its own");
  assert.deepEqual(hist.commits[0].changed, {}, "a commit of the same tree changes nothing");
  assert.deepEqual(hist.commits[2].changed, { "docs/new.md": HELLO.sha, "docs/old.md": null, "img/a.png": BINARY.sha }, "what a commit changed against its first parent, a deletion as null");
  assert.equal(hist.commits[3].changed, null, "a root commit changed nothing it can be compared with");
  assert.deepEqual(historyFile(hist, "img/a.png"), BINARY.bytes, "every blob's bytes, posted or inline");
  assert.equal(historyFile(hist, "docs/new.md", { at: c1.json.sha }).toString("utf8"), "hello\n");
  assert.equal(historyFile(hist, "README.md"), null, "a scenario's own files have no bytes");
  assert.deepEqual(commitsSince(hist, head.sha).map((c) => c.sha), [c3.json.sha, c2.json.sha, c1.json.sha]);

  const { json: stats } = await control("GET", `/scenarios/${sid}`);
  const patches = stats.requests.filter((r) => r.method === "PATCH").map((r) => r.status);
  assert.deepEqual(patches, [422, 422, 200, 200, 200], "every ref update is in the log with its answer");
  assert.ok(!JSON.stringify(stats.requests).includes("hello"), "no body is logged");
});

test("a repository with no commit yet, as GitHub serves one, takes PUT contents as its first; and a case gives the App one more repository", async (t) => {
  const { f, control, sid, def } = await asApp(t);
  const inst = def.installations[0];
  const made = fakeRepository({ fullName: "acme/brand-new", empty: true });
  assert.equal((await control("POST", `/scenarios/${sid}/installations/${inst.id}/repositories`, { repository: made })).status, 200);
  assert.equal((await control("POST", `/scenarios/${sid}/installations/${inst.id}/repositories`, { repository: made })).status, 409, "once");
  assert.equal((await control("POST", `/scenarios/${sid}/installations/${inst.id + 1}/repositories`, { repository: fakeRepository({ fullName: "acme/x" }) })).status, 400);
  const nowSec = Math.floor(Date.now() / 1000);
  const { token } = await (await fetch(`${f.url}/app/installations/${inst.id}/access_tokens`, { method: "POST", headers: { authorization: `Bearer ${appJwt(APP.fake.appId, APP.secrets.GITHUB_APP_PRIVATE_KEY, nowSec)}`, "content-type": "application/json" }, body: JSON.stringify({ repository_ids: [made.id] }) })).json();
  const call = (method, path, body) => fetch(`${f.url}/repos/acme/brand-new${path}`, { method, headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: body && JSON.stringify(body) }).then(async (r) => ({ status: r.status, json: await r.json() }));
  assert.deepEqual(await call("GET", "/branches"), { status: 200, json: [] });
  assert.equal((await call("GET", "/branches/main")).status, 404);
  for (const path of ["/git/trees/main", "/commits"]) assert.deepEqual(await call("GET", path), { status: 409, json: { message: "Git Repository is empty." } }, path);
  assert.equal((await call("POST", "/git/blobs", { content: "x" })).status, 409, "nothing else writes to it");
  assert.equal((await call("PUT", "/contents/.gitkeep", { message: "Start", content: "" })).status, 201);
  const main = (await call("GET", "/branches/main")).json;
  const tree = (await call("GET", `/git/trees/${main.commit.commit.tree.sha}?recursive=1`)).json.tree;
  assert.deepEqual(tree.map((e) => [e.path, e.sha]), [[".gitkeep", gitBlobSha(Buffer.alloc(0))]]);
  assert.equal((await call("PUT", "/contents/.gitkeep", { message: "Again", content: "" })).status, 422, "a path already there");
  const page = await (await fetch(`${f.url}/new?owner=acme&name=handbook&visibility=private`)).text();
  assert.match(page, /owner: acme, name: handbook, visibility: private/);
});

test("a case's own changes: a push as GitHub would make it moves the head whatever the branch refuses, the branch's flag and rules answer as set, and a repository is reached only through its own scenario", async (t) => {
  const { f, control, sid, repo, def, call, head, byId, byName } = await asApp(t, ["README.md", "guide/index.html"]);
  await control("PUT", `/scenarios/${sid}/repos/${repo.id}/protection`, { branch: "main", refuse: true, flag: true, rules: [{ type: "pull_request" }] });
  const pushed = await control("POST", `/scenarios/${sid}/repos/${repo.id}/push`, { branch: "main", message: "Edit the guide", files: { "guide/index.html": Buffer.from("<p>pushed</p>\n").toString("base64"), "README.md": null } });
  assert.equal(pushed.status, 200);
  const { json: hist } = await control("GET", `/scenarios/${sid}/repos/${repo.id}/history`);
  assert.deepEqual([hist.head, hist.commits[0].by, hist.commits[0].message, hist.commits[0].parents], [pushed.json.commit, "push", "Edit the guide", [head.sha]], "a new commit on the head, the branch moved to it");
  assert.deepEqual(hist.commits[0].changed, { "guide/index.html": gitBlobSha(Buffer.from("<p>pushed</p>\n")), "README.md": null });
  assert.equal(historyFile(hist, "guide/index.html").toString("utf8"), "<p>pushed</p>\n");
  const branch = (await call("GET", `${byId}/branches/main`)).json;
  assert.deepEqual([branch.commit.sha, branch.protected], [pushed.json.commit, true], "the branch's protected flag as set");
  assert.deepEqual((await call("GET", `${byName}/rules/branches/main`)).json, [{ type: "pull_request" }], "its rules as set");
  assert.equal((await control("POST", `/scenarios/${sid}/repos/${repo.id}/push`, { files: { "nope.md": null } })).status, 400, "deleting what isn't there");
  assert.equal((await control("POST", `/scenarios/${sid}/repos/${repo.id}/push`, { seed: true, files: { "docs/a.md": Buffer.from("a\n").toString("base64") } })).status, 400, "a seed once the head has moved");
  assert.equal((await control("PUT", `/scenarios/${sid}/repos/${repo.id}/protection`, { branch: "main", refuse: "yes" })).status, 400);
  const other = scenarioRepo(def, "acme/other");
  const { json: { sid: sid2 } } = await control("POST", "/scenarios", githubScenario({ login: "octo-else", repos: [{ fullName: "acme/else" }] }));
  assert.equal((await control("GET", `/scenarios/${sid2}/repos/${repo.id}/history`)).status, 404, "another scenario's repository");
  assert.equal((await control("GET", `/scenarios/${sid}/repos/${repo.id}/push`)).status, 405);
  assert.equal((await call("GET", `/repositories/${other.id}/branches/main`)).status, 404, "a repository the token does not name, by id");
  assert.equal((await call("POST", `/repositories/${other.id}/git/blobs`, { content: "x" })).status, 404, "nor written to");
  assert.equal((await fetch(`${f.url}${byId}/git/blobs`, { method: "POST", body: "{}" })).status, 401, "as the App only");
});

test("a commit status is taken as GitHub takes one, on a commit the repository holds, and a case reads back each one per commit, oldest first", async (t) => {
  const { control, sid, repo, call, head, byId, byName } = await asApp(t);
  const sent = { state: "success", description: "Synced with Bikeshed", context: "bikeshed/sync", target_url: "http://127.0.0.1:5050/folder/f1" };
  const made = await call("POST", `${byId}/statuses/${head.sha}`, sent);
  assert.deepEqual([made.status, made.json.state, made.json.context, made.json.target_url], [201, "success", "bikeshed/sync", sent.target_url]);
  assert.equal((await call("POST", `${byName}/statuses/${head.sha}`, { state: "error", description: "Bikeshed paused docs", context: "bikeshed/sync" })).status, 201, "by name too, and target_url is optional");
  assert.equal((await call("POST", `${byId}/statuses/${"9".repeat(40)}`, sent)).status, 422, "a sha that is no commit");
  assert.equal((await call("POST", `${byId}/statuses/${head.sha}`, { ...sent, state: "done" })).status, 422, "a state GitHub doesn't know");
  assert.equal((await call("POST", `${byId}/statuses/${head.sha}`, { ...sent, description: "x".repeat(141) })).status, 422, "a description over 140 characters");
  const { status, json } = await control("GET", `/scenarios/${sid}/repos/${repo.id}/statuses`);
  assert.equal(status, 200);
  assert.deepEqual(json.statuses, { [head.sha]: [sent, { state: "error", description: "Bikeshed paused docs", context: "bikeshed/sync", target_url: null }] }, "only what GitHub took, oldest first");
  const branch = (await call("GET", `${byId}/branches/main`)).json;
  assert.equal(branch.commit.sha, head.sha, "a status moves nothing");
  assert.equal((await control("POST", `/scenarios/${sid}/repos/${repo.id}/statuses`)).status, 405);
  const { json: hist } = await control("GET", `/scenarios/${sid}/repos/${repo.id}/history`);
  assert.equal(hist.commits.length, 1, "and makes no commit");
});

test("reading what GitHub changed: a raw blob is its bytes, a tree lists each blob's size, compare names a declared rename with an edit and an exact one, says how two commits stand, and a deleted branch answers 404 while its commits still compare", async (t) => {
  const { f, control, sid, repo, call, head, byId, byName } = await asApp(t, ["README.md", "docs/a.md", "docs/b.md", "docs/c.md"]);
  const push = (body) => control("POST", `/scenarios/${sid}/repos/${repo.id}/push`, { branch: "main", ...body });
  const b64 = (s) => Buffer.from(s).toString("base64");
  const p1 = await push({ message: "Write them", files: { "docs/a.md": b64("hello\n"), "docs/b.md": b64("bee\n"), "docs/c.md": BINARY.bytes.toString("base64") } });
  assert.equal(p1.status, 200);

  const raw = await fetch(`${f.url}${byId}/git/blobs/${HELLO.sha}`, { headers: { authorization: (await tokenOf(f, repo)), accept: "application/vnd.github.raw+json" } });
  assert.deepEqual([raw.status, Buffer.from(await raw.arrayBuffer())], [200, HELLO.bytes], "with the raw media type, the blob's bytes themselves");
  const rawBin = await fetch(`${f.url}${byName}/git/blobs/${BINARY.sha}`, { headers: { authorization: (await tokenOf(f, repo)), accept: "application/vnd.github.raw+json" } });
  assert.deepEqual(Buffer.from(await rawBin.arrayBuffer()), BINARY.bytes, "bytes UTF-8 never has, unchanged");
  const json = await call("GET", `${byId}/git/blobs/${HELLO.sha}`);
  assert.deepEqual(json.json, { sha: HELLO.sha, size: 6, encoding: "base64", content: HELLO.bytes.toString("base64") }, "without it, GitHub's JSON");
  assert.equal((await call("GET", `${byId}/git/blobs/${"0".repeat(40)}`)).status, 404, "a sha it holds no bytes of");
  const listed = (await call("GET", `${byId}/git/trees/${(await call("GET", `${byId}/branches/main`)).json.commit.commit.tree.sha}?recursive=1`)).json.tree;
  assert.deepEqual(listed.filter((e) => e.type === "blob").map((e) => [e.path, e.size]), [["README.md", 12], ["docs/a.md", 6], ["docs/b.md", 4], ["docs/c.md", 10]], "every blob with its size: its bytes' length, or what the scenario gave one it has no bytes of");

  const p2 = await push({ message: "Rename one with an edit, move one as it is", renames: { "docs/a.md": "notes/a2.md", "docs/c.md": "notes/c.md" }, files: { "notes/a2.md": b64("hello, renamed\n") } });
  const cmp = (await call("GET", `${byId}/compare/${p1.json.commit}...${p2.json.commit}`)).json;
  assert.deepEqual([cmp.status, cmp.ahead_by, cmp.behind_by, cmp.merge_base_commit.sha], ["ahead", 1, 0, p1.json.commit], "head descends from base: ahead");
  assert.deepEqual(cmp.files.map((x) => [x.filename, x.status, x.previous_filename ?? null]), [["notes/a2.md", "renamed", "docs/a.md"], ["notes/c.md", "renamed", "docs/c.md"]], "a declared rename with an edit, and a file that left one path and arrived at another as it was, each renamed");
  const byBranch = (await call("GET", `${byName}/compare/${head.sha}...main`)).json;
  assert.deepEqual([byBranch.status, byBranch.ahead_by, byBranch.files.map((x) => [x.filename, x.status])], ["ahead", 2, [["docs/b.md", "modified"], ["notes/a2.md", "renamed"], ["notes/c.md", "renamed"]]], "a branch's name stands for its head, and a rename declared on the way counts whatever the first commit held");
  const p3 = await push({ message: "And again", renames: { "notes/a2.md": "notes/a3.md" } });
  const chained = (await call("GET", `${byId}/compare/${p1.json.commit}...${p3.json.commit}`)).json;
  assert.deepEqual(chained.files.map((x) => [x.filename, x.status, x.previous_filename ?? null]).filter(([p]) => p.includes("a")), [["notes/a3.md", "renamed", "docs/a.md"]], "declarations chain along the way: a→a2, then a2→a3, is a→a3");
  assert.deepEqual((await call("GET", `${byId}/compare/${p2.json.commit}...${p2.json.commit}`)).json.status, "identical");
  const behind = (await call("GET", `${byId}/compare/${p3.json.commit}...${p1.json.commit}`)).json;
  assert.deepEqual([behind.status, behind.ahead_by, behind.behind_by, behind.files], ["behind", 0, 2, []], "base descends from head: behind, nothing new");
  const tree = (await call("POST", `${byId}/git/trees`, { base_tree: (await call("GET", `${byId}/branches/main`)).json.commit.commit.tree.sha, tree: [{ path: "docs/b.md", mode: "100644", type: "blob", content: "elsewhere\n" }] })).json.sha;
  const side = (await call("POST", `${byId}/git/commits`, { message: "aside", tree, parents: [p1.json.commit] })).json.sha;
  assert.deepEqual((await call("GET", `${byId}/compare/${p3.json.commit}...${side}`)).json.status, "diverged");
  const orphan = (await call("POST", `${byId}/git/commits`, { message: "nowhere", tree, parents: [] })).json.sha;
  assert.equal((await call("GET", `${byId}/compare/${p3.json.commit}...${orphan}`)).status, 404, "no common ancestor");
  assert.equal((await call("GET", `${byId}/compare/${"9".repeat(40)}...main`)).status, 404, "a ref it doesn't know");

  assert.equal((await push({ renames: { "nope.md": "x.md" } })).status, 400, "renaming what isn't there");
  assert.equal((await push({ renames: { "docs/b.md": "notes/c.md" } })).status, 400, "onto a path that is there");
  assert.deepEqual((await control("GET", `/scenarios/${sid}/repos/${repo.id}/history`)).json.commits.map((c) => c.renames), [{ "notes/a2.md": "notes/a3.md" }, { "docs/a.md": "notes/a2.md", "docs/c.md": "notes/c.md" }, null, null], "the history keeps what each push declared");
  const gone = await control("DELETE", `/scenarios/${sid}/repos/${repo.id}/branches/main`);
  assert.deepEqual([gone.status, gone.json.head], [200, p3.json.commit]);
  assert.equal((await call("GET", `${byId}/branches/main`)).status, 404, "a deleted branch is not found");
  assert.equal((await call("GET", `${byId}/compare/${p1.json.commit}...main`)).status, 404, "nor is its name a ref");
  assert.equal((await call("GET", `${byId}/compare/${p1.json.commit}...${p3.json.commit}`)).json.status, "ahead", "while its commits still compare");
  assert.equal((await control("DELETE", `/scenarios/${sid}/repos/${repo.id}/branches/main`)).status, 404, "a branch is deleted once");
});

/** An installation token for the repository, as the Authorization header carries it. */
test("pull requests as the unit fake serves them: a branch made and deleted by ref, a pull request opened once a head and never for a head the base holds, listed, labelled, commented, reviewed and closed, and a merge or a close made on GitHub's side", async (t) => {
  const { f, control, sid, repo, call, head, byId, byName } = await asApp(t, ["README.md", "docs/a.md", "docs/b.md"]);
  const b64 = (x) => Buffer.from(x).toString("base64");
  const push = (body) => control("POST", `/scenarios/${sid}/repos/${repo.id}/push`, { branch: "main", ...body });
  const ref = (branch, sha = head.sha) => call("POST", `${byId}/git/refs`, { ref: `refs/heads/${branch}`, sha });
  /** A branch with a commit of its own on main's head: something to pull. */
  const own = async (branch) => {
    const at = (await call("GET", `${byId}/branches/main`)).json.commit;
    const tree = (await call("POST", `${byId}/git/trees`, { base_tree: at.commit.tree.sha, tree: [{ path: `${branch.replace(/\//g, "-")}.md`, mode: "100644", type: "blob", content: branch }] })).json.sha;
    const sha = (await call("POST", `${byId}/git/commits`, { message: branch, tree, parents: [at.sha] })).json.sha;
    return ref(branch, sha);
  };
  // Branches by ref.
  assert.equal((await ref("bikeshed/a")).status, 201);
  assert.equal((await ref("bikeshed/a")).status, 422, "a name in use");
  assert.match((await ref("bikeshed/a")).json.message, /already exists/);
  assert.equal((await ref("bikeshed/zz", "9".repeat(40))).status, 422, "a commit the repository does not hold");
  assert.equal((await call("POST", `${byId}/git/refs`, { ref: "bikeshed/no-prefix", sha: head.sha })).status, 422);
  assert.equal((await call("GET", `${byName}/branches/bikeshed/a`)).json.commit.sha, head.sha, "by name too");
  // The branch gets a commit of its own: a.md changed, c.md added. Then main moves, on b.md and a.md.
  const blob = async (s) => (await call("POST", `${byId}/git/blobs`, { content: s, encoding: "utf-8" })).json.sha;
  const base = (await call("GET", `${byId}/branches/main`)).json.commit.commit.tree.sha;
  const tree = (await call("POST", `${byId}/git/trees`, { base_tree: base, tree: [{ path: "docs/a.md", mode: "100644", type: "blob", sha: await blob("a-pr") }, { path: "docs/c.md", mode: "100644", type: "blob", sha: await blob("c-pr") }] })).json.sha;
  const commit = (await call("POST", `${byId}/git/commits`, { message: "Bikeshed's copy", tree, parents: [head.sha] })).json.sha;
  assert.equal((await call("PATCH", `${byId}/git/refs/heads/bikeshed/a`, { sha: commit, force: false })).status, 200);
  await push({ files: { "docs/b.md": b64("b-base"), "docs/a.md": b64("a-base") } });
  // Opening.
  assert.equal((await call("POST", `${byId}/pulls`, { title: "t", head: "bikeshed/none", base: "main", body: "" })).status, 422, "a head it does not know");
  assert.equal((await call("POST", `${byId}/pulls`, { title: "t", head: "bikeshed/a", base: "nope", body: "" })).status, 422, "a base it does not know");
  assert.equal((await call("POST", `${byId}/pulls`, { head: "bikeshed/a", base: "main" })).status, 422, "no title");
  // A head main already holds, made at main's head or at a commit below it, has no commits to pull, as GitHub refuses it.
  for (const [name, sha] of [["bikeshed/same", (await call("GET", `${byId}/branches/main`)).json.commit.sha], ["bikeshed/below", head.sha]]) {
    assert.equal((await ref(name, sha)).status, 201);
    const none = await call("POST", `${byId}/pulls`, { title: "t", head: name, base: "main", body: "" });
    assert.deepEqual([none.status, /^No commits between main and /.test(none.json.message)], [422, true], `${name}: nothing to pull`);
  }
  // A commit and its tree, by its sha.
  const read = await call("GET", `${byId}/git/commits/${commit}`);
  assert.deepEqual([read.status, read.json.sha, read.json.tree.sha, read.json.parents], [200, commit, tree, [{ sha: head.sha }]]);
  assert.equal((await call("GET", `${byId}/git/commits/${"9".repeat(40)}`)).status, 404, "a sha that is no commit");
  const opened = await call("POST", `${byId}/pulls`, { title: "Bikeshed's copy of a.md", head: "bikeshed/a", base: "main", body: "body" });
  assert.equal(opened.status, 201);
  assert.deepEqual([opened.json.number, opened.json.state, opened.json.merged, opened.json.head, opened.json.base], [1, "open", false, { ref: "bikeshed/a", sha: commit }, { ref: "main" }]);
  assert.match(opened.json.html_url, /\/acme\/notes\/pull\/1$/);
  assert.equal((await call("POST", `${byName}/pulls`, { title: "again", head: "acme:bikeshed/a", base: "main", body: "" })).status, 422, "one open pull request a head");
  // Reading.
  const listed = (q) => call("GET", `${byId}/pulls${q}`);
  assert.deepEqual((await listed("?state=open&base=main&per_page=100")).json.map((p) => p.number), [1]);
  assert.deepEqual((await listed("?base=dev")).json, [], "another base");
  assert.deepEqual((await listed("?head=acme%3Abikeshed%2Fa")).json.map((p) => p.number), [1], "owner:branch");
  assert.deepEqual((await listed("?head=other%3Abikeshed%2Fa")).json, [], "another owner");
  assert.deepEqual((await listed("?state=closed")).json, []);
  assert.deepEqual([(await call("GET", `${byId}/pulls/1`)).json.merged, (await call("GET", `${byId}/pulls/9`)).status], [false, 404]);
  // Its files are its own diff, against where it left main: main's own changes since are none of them.
  const filesOf = async (n) => (await call("GET", `${byId}/pulls/${n}/files?per_page=100`)).json.map((x) => [x.filename, x.status]);
  assert.deepEqual(await filesOf(1), [["docs/a.md", "modified"], ["docs/c.md", "added"]]);
  assert.equal((await call("GET", `${byId}/pulls/9/files`)).status, 404);
  // Paging: Link header, as the client follows it.
  for (const n of ["b", "c"]) {
    await own(`bikeshed/${n}`);
    assert.equal((await call("POST", `${byId}/pulls`, { title: n, head: `bikeshed/${n}`, base: "main", body: "" })).status, 201);
  }
  assert.equal((await fetch(`${f.url}${byId}/pulls?per_page=2`)).status, 401, "the App only");
  const first = await fetch(`${f.url}${byId}/pulls?per_page=2`, { headers: { authorization: await tokenOf(f, repo) } });
  assert.equal(first.headers.get("link")?.includes('rel="next"') && first.headers.get("link").startsWith(`<${f.url}`), true, "the next page is named, on the fake's own address");
  assert.equal((await first.json()).length, 2);
  // Adding.
  assert.deepEqual((await call("POST", `${byId}/issues/1/labels`, { labels: ["bikeshed"] })).json, [{ name: "bikeshed" }]);
  assert.equal((await call("POST", `${byId}/issues/9/labels`, { labels: ["bikeshed"] })).status, 404);
  assert.equal((await call("POST", `${byId}/issues/1/comments`, { body: "hello" })).status, 201);
  assert.equal((await call("POST", `${byId}/issues/1/comments`, {})).status, 422);
  assert.equal((await call("POST", `${byId}/pulls/1/requested_reviewers`, { reviewers: ["octo-git"] })).status, 201);
  assert.equal((await call("POST", `${byId}/pulls/1/requested_reviewers`, { reviewers: ["stranger"] })).status, 422, "not a collaborator");
  // The case's side: what was added, and a merge that is refused where both sides changed a path.
  const pulls = (await control("GET", `/scenarios/${sid}/repos/${repo.id}/pulls`)).json.pulls;
  assert.deepEqual([pulls[0].labels, pulls[0].comments, pulls[0].reviewers, pulls.length], [["bikeshed"], ["hello"], ["octo-git"], 3]);
  const merge = (n, body) => control("POST", `/scenarios/${sid}/repos/${repo.id}/pulls/${n}/merge`, body);
  const refused = await merge(1, { method: "squash" });
  assert.equal(refused.status, 409);
  assert.match(refused.json.error, /docs\/a\.md changed on both sides/);
  // A resolution for a path in no conflict is refused, as the unit fake refuses it: docs/b.md changed on main alone, README.md nowhere.
  for (const idle of [{ "docs/b.md": b64("b-mine") }, { "README.md": b64("readme") }, { "docs/new.md": b64("new") }]) {
    const wasted = await merge(1, { method: "merge", files: { "docs/a.md": b64("a-resolved"), ...idle } });
    assert.deepEqual([wasted.status, /in no conflict, so no resolution applies/.test(wasted.json.error)], [400, true], `a resolution of ${Object.keys(idle)[0]}, in no conflict`);
  }
  assert.equal((await call("GET", `${byId}/pulls/1`)).json.state, "open", "a refused merge changes nothing");
  const mainBefore = (await call("GET", `${byId}/branches/main`)).json.commit.sha;
  const merged = await merge(1, { method: "merge", files: { "docs/a.md": b64("a-resolved") } });
  assert.equal(merged.status, 200);
  const hist = (await control("GET", `/scenarios/${sid}/repos/${repo.id}/history`)).json;
  assert.deepEqual([hist.head, hist.commits[0].parents[0], hist.commits[0].parents.length, hist.commits[0].parents[1]], [merged.json.commit, mainBefore, 2, commit], "a merge commit: the base, then the branch");
  assert.deepEqual(Object.keys(hist.commits[0].files).sort(), ["README.md", "docs/a.md", "docs/b.md", "docs/c.md"]);
  assert.equal(historyFile(hist, "docs/a.md").toString(), "a-resolved");
  assert.equal(historyFile(hist, "docs/b.md").toString(), "b-base", "changed on the base only keeps the base's");
  assert.equal(historyFile(hist, "docs/c.md").toString(), "c-pr", "changed on the branch only takes the branch's");
  const mergedOne = (await call("GET", `${byId}/pulls/1`)).json;
  assert.deepEqual([mergedOne.merged, mergedOne.state, mergedOne.closed_at !== null, mergedOne.closed_at === mergedOne.merged_at], [true, "closed", true, true], "merged and closed at once, and says when");
  assert.equal((await merge(1, { method: "merge" })).status, 400, "a pull request no longer open");
  assert.equal((await call("PATCH", `${byId}/pulls/1`, { state: "open" })).status, 422, "a merged one is not reopened");
  assert.deepEqual(await filesOf(1), [["docs/a.md", "modified"], ["docs/c.md", "added"]], "merged, still its own diff");
  // Update branch: main merged into #2's branch, the branch's head then main's; #2's files are still its own diff alone.
  const prBefore = (await call("GET", `${byId}/branches/bikeshed/b`)).json.commit.sha;
  const updated = await control("POST", `/scenarios/${sid}/repos/${repo.id}/pulls/2/update`, {});
  assert.equal(updated.status, 200);
  const onB = (await control("GET", `/scenarios/${sid}/repos/${repo.id}/history?branch=${encodeURIComponent("bikeshed/b")}`)).json;
  assert.deepEqual([onB.head, onB.commits[0].parents], [updated.json.commit, [prBefore, merged.json.commit]]);
  assert.equal(historyFile(onB, "docs/a.md").toString(), "a-resolved", "main's changes are on the branch");
  assert.deepEqual(await filesOf(2), [["bikeshed-b.md", "added"]]);
  assert.equal((await control("POST", `/scenarios/${sid}/repos/${repo.id}/pulls/1/update`, {})).status, 400, "a pull request no longer open");
  // Squash and rebase make a one-parent commit.
  const squashed = await merge(2, { method: "squash" });
  const after = (await control("GET", `/scenarios/${sid}/repos/${repo.id}/history`)).json;
  assert.deepEqual([after.commits[0].sha, after.commits[0].parents], [squashed.json.commit, [merged.json.commit]]);
  // Closing by PATCH, by control, and by deleting the head branch: none merges.
  assert.equal((await call("GET", `${byId}/pulls/3`)).json.closed_at, null, "an open one has no closed_at");
  const patched = (await call("PATCH", `${byId}/pulls/3`, { state: "closed" })).json;
  assert.deepEqual([patched.state, Number.isFinite(Date.parse(patched.closed_at)), patched.merged_at], ["closed", true, null], "closed, when it closed, and never merged");
  const reopened = (await call("PATCH", `${byId}/pulls/3`, { state: "open" })).json;
  assert.deepEqual([reopened.state, reopened.closed_at], ["open", null], "an unmerged one reopens, its closed_at gone");
  assert.equal((await control("POST", `/scenarios/${sid}/repos/${repo.id}/pulls/3/close`)).status, 200);
  assert.deepEqual([(await call("GET", `${byId}/pulls/3`)).json.state, (await call("GET", `${byId}/pulls/3`)).json.merged_at], ["closed", null]);
  await own("bikeshed/d");
  await call("POST", `${byId}/pulls`, { title: "d", head: "bikeshed/d", base: "main", body: "" });
  const authorization = await tokenOf(f, repo);
  const del = (b) => fetch(`${f.url}${byId}/git/refs/heads/${b}`, { method: "DELETE", headers: { authorization } });
  const gone = await del("bikeshed/d");
  assert.deepEqual([gone.status, await gone.text()], [204, ""]);
  assert.equal((await del("bikeshed/d")).status, 422, "already gone");
  assert.deepEqual([(await call("GET", `${byId}/pulls/4`)).json.state, (await call("GET", `${byId}/pulls/4`)).json.merged], ["closed", false], "deleting the head closes it, unmerged");
  const via = await control("POST", `/scenarios/${sid}/repos/${repo.id}/pulls/2/close`);
  assert.equal(via.status, 200, "closing one already closed is nothing");
  const still = (await call("GET", `${byId}/pulls/2`)).json;
  assert.deepEqual([still.state, still.merged, still.merged_at !== null], ["closed", true, true], "and a merged one stays merged");
  assert.equal((await control("GET", `/scenarios/${sid}/repos/${repo.id}/pulls/1/merge`)).status, 405);
  assert.equal((await control("POST", `/scenarios/${sid}/repos/${repo.id}/pulls`)).status, 405);
  // Retargeting, as Edit beside the title does: onto a branch the repository has, while open; then it lists and merges there.
  await own("bikeshed/e");
  assert.equal((await ref("release", (await call("GET", `${byId}/branches/main`)).json.commit.sha)).status, 201);
  assert.equal((await call("POST", `${byId}/pulls`, { title: "e", head: "bikeshed/e", base: "main", body: "" })).json.number, 5);
  assert.equal((await call("PATCH", `${byId}/pulls/5`, { base: "nowhere" })).status, 422, "a branch the repository hasn't");
  assert.equal((await call("GET", `${byId}/pulls/5`)).json.base.ref, "main", "a refused retarget changes nothing");
  const moved = await call("PATCH", `${byId}/pulls/5`, { base: "release" });
  assert.deepEqual([moved.status, moved.json.base.ref], [200, "release"]);
  assert.deepEqual([(await listed("?state=open&base=main")).json.map((p) => p.number), (await listed("?state=open&base=release")).json.map((p) => p.number)], [[], [5]], "listed under its base alone");
  const mainAt = (await call("GET", `${byId}/branches/main`)).json.commit.sha;
  const intoRelease = await merge(5, { method: "merge" });
  assert.equal(intoRelease.status, 200);
  assert.deepEqual([(await call("GET", `${byId}/branches/release`)).json.commit.sha, (await call("GET", `${byId}/branches/main`)).json.commit.sha], [intoRelease.json.commit, mainAt], "merged into the branch it went to, the connected one as it was");
  const mergedThere = (await call("GET", `${byId}/pulls/5`)).json;
  assert.deepEqual([mergedThere.state, mergedThere.merged, mergedThere.base.ref], ["closed", true, "release"]);
  assert.equal((await call("PATCH", `${byId}/pulls/5`, { base: "main" })).status, 422, "a closed one keeps its base");
  // GitHub dates every commit it makes: the commit #1's merge commit holds, asked for again, is another, so a pull request opens from it.
  const again = (await call("POST", `${byId}/git/commits`, { message: "Bikeshed's copy", tree, parents: [head.sha] })).json.sha;
  assert.notEqual(again, commit, "the same tree, parents and message asked again is another commit");
  assert.equal((await ref("bikeshed/again", again)).status, 201);
  assert.equal((await call("POST", `${byId}/pulls`, { title: "again", head: "bikeshed/again", base: "main", body: "" })).status, 201, "a pull request opens from it though main holds the first");
});

async function tokenOf(f, repo) {
  const nowSec = Math.floor(Date.now() / 1000);
  const r = await fetch(`${f.url}/app/installations/${repo.installationId}/access_tokens`, { method: "POST", headers: { authorization: `Bearer ${appJwt(APP.fake.appId, APP.secrets.GITHUB_APP_PRIVATE_KEY, nowSec)}` }, body: JSON.stringify({ repository_ids: [repo.id] }) });
  return `Bearer ${(await r.json()).token}`;
}

test("the aux process serves the fake on its own port and its scenarios, histories, pushes and protection on the control port, and /health names it", async (t) => {
  const aux = await startAux({ controlPort: 0, githubFake: { listenPort: 0, config: APP.fake }, log: () => {} });
  t.after(() => aux.close());
  const health = await (await fetch(`http://127.0.0.1:${aux.controlPort}/health`)).json();
  assert.equal(health.githubFake.port, aux.githubFake.port);
  const target = { kind: "local", runId: "2612021200-ghfk", capabilities: new Set([GITHUB_FAKE]), stack: { ports: { githubFake: aux.githubFake.port, gate: aux.controlPort } } };
  const client = githubFake(target);
  const { sid } = await client.scenario(githubScenario({ login: "octo-aux", repos: [{ fullName: "acme/aux" }] }));
  assert.equal((await client.stats(sid)).user.login, "octo-aux");
  assert.equal((await fetch(`${client.origin}/github-fake/scenarios/${sid}`)).status, 404, "the fake's own port is GitHub's surface only");
  const hdef = githubScenario({ login: "octo-hist", repos: [{ fullName: "acme/hist", files: ["a.md"] }] });
  const { sid: hsid } = await client.scenario(hdef);
  const hrepo = scenarioRepo(hdef, "acme/hist");
  const root = hdef.installations[0].repositories[0].branches.main.sha;
  const seeded = await client.seed(hsid, hrepo.id, { files: { "docs/seed.md": "seeded\n", "docs/seed.bin": BINARY.bytes } });
  const first = await client.history(hsid, hrepo.id);
  assert.deepEqual([first.head, first.commits[0].message, first.commits[0].by, first.commits[0].parents], [seeded.commit, SEED_MESSAGE, "push", [root]], "a seed is the first push, onto the scenario's root commit");
  assert.deepEqual([historyFile(first, "docs/seed.md").toString("utf8"), historyFile(first, "docs/seed.bin"), historyFile(first, "a.md")], ["seeded\n", BINARY.bytes, null], "its files with their bytes, beside the scenario's own");
  assert.throws(() => client.seed(hsid, hrepo.id, { files: { "a.md": null } }), TypeError, "a seed deletes nothing");
  const made = await client.push(hsid, hrepo.id, { files: { "a.md": "pushed\n", "b.bin": BINARY.bytes } });
  const hist = await client.history(hsid, hrepo.id);
  assert.equal(hist.head, made.commit);
  assert.deepEqual([historyFile(hist, "a.md").toString("utf8"), historyFile(hist, "b.bin")], ["pushed\n", BINARY.bytes], "the client sends strings and Buffers as bytes");
  await assert.rejects(client.seed(hsid, hrepo.id, { files: { "docs/late.md": "late\n" } }), (e) => e.code === "E2E_GITHUB_FAKE" && /first push/.test(e.message), "a seed once anything moved the head");
  assert.deepEqual(await client.protect(hsid, hrepo.id, { refuse: true }), { ok: true, branch: "main", refuse: true, flag: false, rules: [] });
  const renamed = await client.push(hsid, hrepo.id, { renames: { "a.md": "c.md" }, files: { "c.md": "renamed\n" } });
  assert.deepEqual((await client.history(hsid, hrepo.id)).commits[0].renames, { "a.md": "c.md" }, "the client sends a push's renames");
  assert.deepEqual(await client.statuses(hsid, hrepo.id), { ok: true, statuses: {} }, "the client reads the commit statuses back");
  assert.throws(() => client.push(hsid, hrepo.id, { renames: { "a.md": null } }), TypeError);
  // A pull request through the client: made by ref and by POST as the App would, then merged and closed from the case's side.
  const hdefToken = await tokenOf({ url: client.origin }, hrepo);
  const asApi = (method, path, body) => fetch(`${client.origin}/repositories/${hrepo.id}${path}`, { method, headers: { authorization: hdefToken, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const api = async (method, path, body) => (await asApi(method, path, body)).status;
  /** A commit of its own on main's head, which a pull request needs. */
  const onMain = async (name) => {
    const at = (await (await asApi("GET", "/branches/main")).json()).commit;
    const tree = (await (await asApi("POST", "/git/trees", { base_tree: at.commit.tree.sha, tree: [{ path: `${name}.md`, mode: "100644", type: "blob", content: name }] })).json()).sha;
    return (await (await asApi("POST", "/git/commits", { message: name, tree, parents: [at.sha] })).json()).sha;
  };
  assert.equal(await api("POST", "/git/refs", { ref: "refs/heads/bikeshed/q", sha: await onMain("q") }), 201);
  assert.equal(await api("POST", "/pulls", { title: "q", head: "bikeshed/q", base: "main", body: "" }), 201);
  assert.deepEqual((await client.pulls(hsid, hrepo.id)).pulls.map((p) => [p.number, p.state, p.head, p.base]), [[1, "open", "bikeshed/q", "main"]]);
  const squashed = await client.mergePull(hsid, hrepo.id, 1, { method: "squash" });
  assert.equal((await client.history(hsid, hrepo.id)).head, squashed.commit);
  assert.equal((await client.pulls(hsid, hrepo.id)).pulls[0].merged, true);
  assert.equal(await api("POST", "/git/refs", { ref: "refs/heads/bikeshed/r", sha: await onMain("r") }), 201);
  assert.equal(await api("POST", "/pulls", { title: "r", head: "bikeshed/r", base: "main", body: "" }), 201);
  const updatedR = await client.updateBranch(hsid, hrepo.id, 2);
  assert.equal((await client.history(hsid, hrepo.id, { branch: "bikeshed/r" })).head, updatedR.commit, "the client presses Update branch");
  assert.throws(() => client.updateBranch(hsid, hrepo.id, 0), TypeError);
  await client.closePull(hsid, hrepo.id, 2);
  const listedPulls = (await client.pulls(hsid, hrepo.id)).pulls;
  assert.deepEqual(listedPulls.map((p) => [p.state, p.merged]), [["closed", true], ["closed", false]]);
  const servedClose = (await (await asApi("GET", "/pulls/2")).json()).closed_at;
  assert.deepEqual([typeof listedPulls[1].closedAt, listedPulls[1].closedAt], ["string", servedClose], "the client lists when each closed, as GitHub serves it");
  await assert.rejects(client.mergePull(hsid, hrepo.id, 2), (e) => e.code === "E2E_GITHUB_FAKE", "one that is closed");
  assert.throws(() => client.mergePull(hsid, hrepo.id, 0), TypeError);
  assert.throws(() => client.closePull(hsid, hrepo.id, "1"), TypeError);
  assert.deepEqual(await client.deleteBranch(hsid, hrepo.id, { branch: "main" }), { ok: true, branch: "main", head: squashed.commit });
  await assert.rejects(client.history(hsid, hrepo.id), (e) => e.code === "E2E_GITHUB_FAKE", "a deleted branch has no history");
  await assert.rejects(client.history(sid, hrepo.id), (e) => e.code === "E2E_GITHUB_FAKE", "a repository is its own scenario's");
  assert.throws(() => client.history(hsid, "1"), TypeError);
  await client.forget(hsid);
  await client.forget(sid);
  await assert.rejects(client.stats(sid), (e) => e.code === "E2E_GITHUB_FAKE");
  const plain = await startAux({ controlPort: 0, log: () => {} });
  t.after(() => plain.close());
  assert.equal((await fetch(`http://127.0.0.1:${plain.controlPort}/github-fake/scenarios`, { method: "POST", body: "{}" })).status, 404, "a stack without the fake says so");
});
