// SPDX-License-Identifier: Apache-2.0
// The operator's GitHub App registration: its manifest, its dry run and its state check (SPEC §27).

import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { buildManifest, storeSecrets, newState, conversionUrl, registrationPage } from "../scripts/github-app.mjs";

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
