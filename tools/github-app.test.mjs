// SPDX-License-Identifier: Apache-2.0
// The operator's GitHub App registration: its manifest, its dry run and its state check (SPEC §27).

import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { buildManifest, storeSecrets, newState, conversionUrl, registrationPage, register, REGISTRATION_TIMEOUT_MS } from "../scripts/github-app.mjs";

const script = fileURLToPath(new URL("../scripts/github-app.mjs", import.meta.url));
const setup = fileURLToPath(new URL("../scripts/setup.mjs", import.meta.url));
const origin = "https://example.com";

test("the manifest names the permissions, events and URLs, and nothing more", () => {
  const m = buildManifest({ origin, name: "Bikeshed demo", redirectUrl: "http://127.0.0.1:4321/done" });
  assert.deepEqual(m.default_permissions, { contents: "write", pull_requests: "write", statuses: "write", metadata: "read" });
  assert.deepEqual(m.default_events, ["push", "pull_request", "repository"]);
  assert.equal(m.hook_attributes.url, `${origin}/github/webhook`);
  assert.deepEqual(m.callback_urls, [`${origin}/github/callback`]);
  assert.equal(m.url, origin);
  assert.equal(m.redirect_url, "http://127.0.0.1:4321/done");
  assert.ok(!("setup_url" in m) && !("setup_on_update" in m), "request_oauth_on_install makes setup_url unavailable");
  assert.equal(m.request_oauth_on_install, true);
  assert.deepEqual(Object.keys(m).sort(), ["callback_urls", "default_events", "default_permissions", "hook_attributes", "name", "public", "redirect_url", "request_oauth_on_install", "url"]);
  assert.equal(m.public, false);
});

test("the App is private unless --public asks for one anybody can install, and only `public` differs", () => {
  const closed = buildManifest({ origin, name: "x" });
  const open = buildManifest({ origin, name: "x", isPublic: true });
  assert.deepEqual([closed.public, open.public], [false, true]);
  assert.deepEqual({ ...open, public: false }, closed, "no other permission, event or address");
  const dry = (...more) => spawnSync(process.execPath, [script, "--dry-run", "--origin", origin, ...more], { encoding: "utf8", env: { PATH: process.env.PATH, HOME: "/nonexistent" } });
  assert.match(dry().stdout, /"public": false/);
  assert.doesNotMatch(dry().stdout, /can't be made private again/);
  const asked = dry("--public");
  assert.equal(asked.status, 0, asked.stderr);
  assert.match(asked.stdout, /"public": true/);
  assert.match(asked.stdout, /can't be made private again once another account has installed it/, "said before anything is registered");
});

test("a real run registers the App as it was asked to: --public reaches the form GitHub is sent", async () => {
  for (const isPublic of [false, true]) {
    let page;
    const done = register({ origin, name: "x", isPublic, store: () => {}, convertCode: async () => ({ id: 1, client_id: "c", slug: "s" }), onListening: (url) => { page = url; } });
    while (page === undefined) await new Promise((r) => setTimeout(r, 5));
    const html = await (await fetch(page)).text();
    // Finished before anything is asserted, so a failure leaves no page of the script's open.
    const state = /state=([^"&]+)"/.exec(html)[1];
    await (await fetch(`${page}done?code=k&state=${state}`)).text();
    await done;
    assert.ok(html.includes(`&quot;public&quot;:${isPublic}`), `public: ${isPublic}`);
  }
});

test("the manifest never asks for workflows or administration", () => {
  const text = JSON.stringify(buildManifest({ origin, name: "x" }));
  assert.ok(!text.includes("workflows"));
  assert.ok(!text.includes("administration"));
});

test("the origin loses a trailing slash, and a bad one is refused", () => {
  assert.equal(buildManifest({ origin: `${origin}/`, name: "x" }).hook_attributes.url, `${origin}/github/webhook`);
  assert.throws(() => buildManifest({ origin: "not a url", name: "x" }), /origin/);
});

test("state is unguessable and the conversion URL carries the code encoded", () => {
  assert.notEqual(newState(), newState());
  assert.ok(newState().length >= 32);
  assert.equal(conversionUrl("a/b c"), "https://api.github.com/app-manifests/a%2Fb%20c/conversions");
});

test("the registration page posts the manifest to GitHub with the state", () => {
  const html = registrationPage({ action: "https://github.com/settings/apps/new", manifest: { name: "a\"<b" }, state: "s1" });
  assert.match(html, /action="https:\/\/github\.com\/settings\/apps\/new\?state=s1"/);
  assert.match(html, /name="manifest"/);
  assert.ok(!html.includes('a"<b'), "the manifest is escaped inside its attribute");
});

test("--dry-run needs no credentials, no network and prints the page to open", () => {
  const env = { PATH: process.env.PATH, HOME: "/nonexistent", GOOGLE_APPLICATION_CREDENTIALS: "" };
  const user = spawnSync(process.execPath, [script, "--dry-run", "--origin", origin], { env, encoding: "utf8" });
  assert.equal(user.status, 0, user.stderr);
  assert.match(user.stdout, /https:\/\/github\.com\/settings\/apps\/new/);
  assert.match(user.stdout, /"contents": "write"/);
  assert.ok(!user.stdout.includes("administration"));
  const org = spawnSync(process.execPath, [script, "--dry-run", "--origin", origin, "--org", "acme"], { env, encoding: "utf8" });
  assert.match(org.stdout, /https:\/\/github\.com\/organizations\/acme\/settings\/apps\/new/);
});

test("a real run needs --account and --project", () => {
  const r = spawnSync(process.execPath, [script, "--origin", origin], { encoding: "utf8" });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /--account/);
});

test("setup lists the three GitHub secrets in its dry run", () => {
  const r = spawnSync(process.execPath, [setup, "--dry-run", "--project", "demo-bikeshed"], { encoding: "utf8", env: { PATH: process.env.PATH, HOME: "/nonexistent" } });
  assert.equal(r.status, 0, r.stderr);
  for (const name of ["GITHUB_APP_PRIVATE_KEY", "GITHUB_WEBHOOK_SECRET", "GITHUB_CLIENT_SECRET"]) assert.ok(r.stdout.includes(`ensure secret ${name}`), name);
});

test("a failure on the second secret says what was written, what was not, and what to do", () => {
  const app = { pem: "k", webhook_secret: "w", client_secret: "c" };
  const calls = [];
  const write = (name) => { calls.push(name); if (name === "GITHUB_WEBHOOK_SECRET") throw new Error("could not write a new version of GITHUB_WEBHOOK_SECRET"); };
  assert.throws(() => storeSecrets(app, write), (e) => {
    assert.match(e.message, /Written: GITHUB_APP_PRIVATE_KEY\./);
    assert.match(e.message, /Not written: GITHUB_WEBHOOK_SECRET, GITHUB_CLIENT_SECRET\./);
    assert.match(e.message, /delete the App/);
    assert.match(e.message, /by hand/);
    return true;
  });
  assert.deepEqual(calls, ["GITHUB_APP_PRIVATE_KEY", "GITHUB_WEBHOOK_SECRET"], "stops at the failure");
  assert.deepEqual(storeSecrets(app, () => {}), ["GITHUB_APP_PRIVATE_KEY", "GITHUB_WEBHOOK_SECRET", "GITHUB_CLIENT_SECRET"]);
});

/** One request to the local page, with the Host header a browser would send for `host`. */
function ask(port, path, host) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port, path, headers: { host }, agent: false }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (c) => { body += c; });
      res.on("end", () => resolve({ status: res.statusCode, body }));
    });
    req.on("error", reject);
    req.end();
  });
}

/** Start a registration whose GitHub is a stub, and hand back its port once it listens. */
function start(options = {}) {
  const converted = [];
  const stored = [];
  let listening;
  const ready = new Promise((resolve) => { listening = resolve; });
  const done = register({
    origin, name: "Bikeshed demo",
    convertCode: async (code) => { converted.push(code); return { id: 7, client_id: "Iv1.example", slug: "example-app", pem: "k", webhook_secret: "w", client_secret: "c" }; },
    store: (app) => { stored.push(app); },
    onListening: (url) => listening(Number(new URL(url).port)),
    ...options,
  });
  return { done, ready, converted, stored };
}

test("the local page answers only requests addressed to it, so a name rebound to 127.0.0.1 reaches nothing", async () => {
  // A deadline of its own, so a failure here leaves no server waiting the full ten minutes.
  const run = start({ timeoutMs: 15_000 });
  const port = await run.ready;
  const right = `127.0.0.1:${port}`;
  for (const host of [`rebound.example:${port}`, `localhost:${port}`, "127.0.0.1", `127.0.0.1:${port + 1}`]) {
    const page = await ask(port, "/", host);
    assert.equal(page.status, 400, host);
    assert.ok(!page.body.includes("manifest"), `${host} was handed the manifest form`);
    assert.equal((await ask(port, "/done?state=s&code=c", host)).status, 400, host);
  }
  assert.deepEqual(run.converted, [], "a refused request never reached GitHub");

  const page = await ask(port, "/", right);
  assert.equal(page.status, 200);
  const state = /\?state=([^"&]+)"/.exec(page.body)?.[1];
  assert.ok(state, "the page carries its state");
  const finished = await ask(port, `/done?state=${state}&code=c1`, right);
  assert.equal(finished.status, 200, finished.body);
  assert.deepEqual(await run.done, { id: 7, clientId: "Iv1.example", slug: "example-app" });
  assert.deepEqual(run.converted, ["c1"]);
  assert.equal(run.stored.length, 1);
});

test("the local page stops by itself when no answer arrives in time, and says so", async () => {
  assert.equal(REGISTRATION_TIMEOUT_MS, 10 * 60 * 1000);
  const run = start({ timeoutMs: 50 });
  const port = await run.ready;
  await assert.rejects(run.done, /No answer from GitHub within .*nothing was stored/s);
  await assert.rejects(ask(port, "/", `127.0.0.1:${port}`), (e) => e.code === "ECONNREFUSED", "it stopped listening");
  assert.deepEqual(run.converted, []);
});

test("a conversion that outlasts the timeout is never stored, because the run already said nothing was", async () => {
  const stored = [];
  let convertCalled = false;
  let converted;
  const conversion = new Promise((resolve) => { converted = resolve; });
  let listening;
  const ready = new Promise((resolve) => { listening = resolve; });
  const done = register({
    origin, name: "Bikeshed demo", timeoutMs: 200,
    convertCode: () => new Promise((resolve) => {
      convertCalled = true;
      setTimeout(() => { resolve({ id: 7, client_id: "Iv1.example", slug: "example-app", pem: "k", webhook_secret: "w", client_secret: "c" }); converted(); }, 400);
    }),
    store: (app) => { stored.push(app); },
    onListening: (url) => listening(Number(new URL(url).port)),
  });
  const port = await ready;
  const self = `127.0.0.1:${port}`;
  const page = await ask(port, "/", self);
  const state = /\?state=([^"&]+)"/.exec(page.body)[1];
  const finishing = ask(port, `/done?state=${state}&code=c1`, self).catch(() => null);
  await assert.rejects(done, /nothing was stored/);
  assert.ok(convertCalled, "the conversion was in flight when the timeout fired");
  await conversion;
  await finishing;
  assert.deepEqual(stored, [], "nothing was stored after the timeout");
});
