// SPDX-License-Identifier: Apache-2.0
// The GitHub sync flag and the endpoint that says who may use it (SPEC §27).

const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { fakeFirestore, withFakeAdmin, invoke } = require("./fakes.js");
const config = require("../lib/config.js");
const { githubAllowed } = require("../lib/lib/github/flag.js");
const http = require("../lib/index.js");

const sessions = {
  admin: { uid: "u-admin", email: "admin@example.com", email_verified: true },
  member: { uid: "u-member", email: "member@example.com", email_verified: true },
};
/** The registered App's three values, in the example shapes `functions/.env.example` gives. */
const APP = { BIKESHED_GITHUB_APP_ID: "123456", BIKESHED_GITHUB_CLIENT_ID: "Iv1.example", BIKESHED_GITHUB_APP_SLUG: "example-app" };
/** The three secrets `github` binds, as the runtime would hand them over. */
const SECRETS = { GITHUB_APP_PRIVATE_KEY: "key", GITHUB_WEBHOOK_SECRET: "hook", GITHUB_CLIENT_SECRET: "client" };
const KEYS = ["BIKESHED_GITHUB_SYNC", "BIKESHED_GITHUB_WEB_BASE", "FUNCTIONS_EMULATOR", "BIKESHED_SUPERADMINS", ...Object.keys(APP), ...Object.keys(SECRETS)];
const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));

beforeEach(() => {
  process.env.BIKESHED_SUPERADMINS = "admin@example.com";
  Object.assign(process.env, APP, SECRETS);
});
afterEach(() => {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k];
  }
});

const WEB = "https://github.com";
const flag = (v) => { if (v === undefined) delete process.env.BIKESHED_GITHUB_SYNC; else process.env.BIKESHED_GITHUB_SYNC = v; };
const call = (method, who) =>
  withFakeAdmin({ db: fakeFirestore({}), sessions }, () =>
    invoke(http.github, { method, path: "/github", headers: who ? { cookie: `__session=${who}` } : {} }));
/** An op as the page sends it: the account's ID token, from our own origin (SPEC §27). */
const post = (who) =>
  withFakeAdmin({ db: fakeFirestore({}), sessions, idTokens: sessions }, () =>
    invoke(http.github, { method: "POST", path: "/github", headers: { "sec-fetch-site": "same-origin", ...(who ? { authorization: `Bearer ${who}` } : {}) } }));

test("the flag is trimmed and lower-cased, and anything unknown is off", () => {
  const read = (v) => { flag(v); return config.githubSync(); };
  assert.equal(read(undefined), "off");
  assert.equal(read(" Superadmins "), "superadmins");
  assert.equal(read("everyon"), "off");
  assert.equal(read("EVERYONE"), "everyone");
  assert.equal(read(""), "off");
});

test("the three non-secret values read as empty when unset", () => {
  const keys = ["BIKESHED_GITHUB_APP_ID", "BIKESHED_GITHUB_CLIENT_ID", "BIKESHED_GITHUB_APP_SLUG"];
  const before = keys.map((k) => process.env[k]);
  try {
    keys.forEach((k) => delete process.env[k]);
    assert.deepEqual([config.githubAppId(), config.githubClientId(), config.githubAppSlug()], ["", "", ""]);
    process.env.BIKESHED_GITHUB_APP_ID = " 123 ";
    assert.equal(config.githubAppId(), "123");
  } finally {
    keys.forEach((k, i) => { if (before[i] === undefined) delete process.env[k]; else process.env[k] = before[i]; });
  }
});

test("githubAllowed follows the flag and the caller", () => {
  flag("off");
  assert.equal(githubAllowed("admin@example.com"), false);
  flag("superadmins");
  assert.equal(githubAllowed("admin@example.com"), true);
  assert.equal(githubAllowed("member@example.com"), false);
  assert.equal(githubAllowed(null), false);
  flag("everyone");
  assert.equal(githubAllowed("member@example.com"), true);
  assert.equal(githubAllowed(null), false);
  assert.equal(githubAllowed(undefined), false);
});

test("a caller the flag allows is told sync is available only once the App's three values are deployed", async () => {
  flag("superadmins");
  const unregistered = async (label) => {
    assert.equal(githubAllowed("admin@example.com"), false, label);
    assert.deepEqual((await call("GET", "admin")).body, { available: false, web: WEB }, label);
    assert.equal((await post("admin")).status, 404, label);
  };
  for (const k of Object.keys(APP)) delete process.env[k];
  await unregistered("no App values at all");
  for (const k of Object.keys(APP)) {
    Object.assign(process.env, APP);
    delete process.env[k];
    await unregistered(`${k} unset`);
    process.env[k] = "  ";
    await unregistered(`${k} blank`);
  }
  Object.assign(process.env, APP);
  assert.equal(githubAllowed("admin@example.com"), true);
  assert.deepEqual((await call("GET", "admin")).body, { available: true, web: WEB, app: "example-app" });
  // Only a caller the flag allows learns it: anyone else reads false either way.
  assert.equal(githubAllowed("member@example.com"), false);
});

test("the bare root path answers as /github does", async () => {
  flag("superadmins");
  const r = await withFakeAdmin({ db: fakeFirestore({}), sessions }, () =>
    invoke(http.github, { method: "GET", path: "/", headers: { cookie: "__session=admin" } }));
  assert.deepEqual(r.body, { available: true, web: WEB, app: "example-app" });
});

test("GET /github under superadmins: only a superadmin may", async () => {
  flag("superadmins");
  for (const [who, available] of [["admin", true], ["member", false], [undefined, false]]) {
    const r = await call("GET", who);
    assert.deepEqual({ status: r.status, body: r.body, cache: r.headers["cache-control"] }, { status: 200, body: { available, web: WEB, app: "example-app" }, cache: "private, no-store" }, String(who));
  }
});

test("GET /github gives GitHub's web address to every caller: github.com, or the emulator's override", async () => {
  flag("everyone");
  for (const who of ["admin", "member", undefined]) assert.equal((await call("GET", who)).body.web, WEB, String(who));
  try {
    process.env.FUNCTIONS_EMULATOR = "true";
    process.env.BIKESHED_GITHUB_WEB_BASE = "http://127.0.0.1:9/";
    const r = await call("GET", "member");
    assert.equal(r.body.web, "http://127.0.0.1:9", JSON.stringify(r.body));
    assert.equal(r.headers["cache-control"], "private, no-store");
  } finally {
    delete process.env.BIKESHED_GITHUB_WEB_BASE;
    delete process.env.FUNCTIONS_EMULATOR;
  }
  // Outside the emulator the override is ignored.
  process.env.BIKESHED_GITHUB_WEB_BASE = "http://127.0.0.1:9";
  assert.equal((await call("GET", "member")).body.web, WEB);
});

test("GET /github under everyone: a signed-in caller may, an anonymous one may not", async () => {
  flag("everyone");
  assert.equal((await call("GET", "member")).body.available, true);
  assert.equal((await call("GET", undefined)).body.available, false);
});

test("GET /github with the flag off or unset: nobody, and no App is named", async () => {
  for (const v of ["off", undefined, "everyon"]) {
    flag(v);
    for (const who of ["admin", "member", undefined]) {
      const body = (await call("GET", who)).body;
      assert.equal(body.available, false, `${v} ${who}`);
      assert.equal("app" in body, false, `${v} ${who}: nothing about GitHub shows where sync is off`);
    }
  }
});

test("GET /github names the App to anyone, signed in or not, once sync is configured: the welcome links to its page on GitHub", async () => {
  for (const v of ["superadmins", "everyone"]) {
    flag(v);
    for (const who of ["admin", "member", undefined]) assert.equal((await call("GET", who)).body.app, "example-app", `${v} ${who}`);
  }
  flag("everyone");
  process.env.GITHUB_CLIENT_SECRET = " ";
  assert.equal("app" in (await call("GET", "member")).body, false, "not while a secret is missing");
});

test("POST /github: 404 and empty for who may not, 400 unknown op for who may, 401 for nobody", async () => {
  flag("superadmins");
  const no = await post("member");
  assert.equal(no.status, 404);
  assert.ok(no.body === undefined || no.body === "" || no.body === null, JSON.stringify(no.body));
  assert.equal((await post(undefined)).status, 401);
  const yes = await post("admin");
  assert.deepEqual({ status: yes.status, body: yes.body }, { status: 400, body: { error: "unknown op" } });
  // The session cookie is not how an op is signed in, even from our own page.
  const cookie = await withFakeAdmin({ db: fakeFirestore({}), sessions }, () =>
    invoke(http.github, { method: "POST", path: "/github", headers: { "sec-fetch-site": "same-origin", cookie: "__session=admin" } }));
  assert.equal(cookie.status, 401);
  flag("off");
  assert.equal((await post("admin")).status, 404);
});

test("every response is uncached, and other methods are refused", async () => {
  flag("superadmins");
  for (const [m, who] of [["GET", "admin"], ["GET", undefined], ["POST", "member"], ["POST", "admin"], ["DELETE", "admin"]]) {
    const r = await call(m, who);
    assert.equal(r.headers["cache-control"], "private, no-store", `${m} ${who}`);
  }
  assert.equal((await call("DELETE", "admin")).status, 405);
});

test("a blank App secret makes GET /github say unavailable, and a set one does not", async () => {
  const NAMES = ["GITHUB_APP_PRIVATE_KEY", "GITHUB_WEBHOOK_SECRET", "GITHUB_CLIENT_SECRET"];
  const before = NAMES.map((k) => process.env[k]);
  try {
    flag("superadmins");
    NAMES.forEach((k) => { process.env[k] = "value"; });
    assert.equal((await call("GET", "admin")).body.available, true);
    for (const k of NAMES) {
      for (const blank of [" ", ""]) {
        process.env[k] = blank;
        assert.equal((await call("GET", "admin")).body.available, false, `${k} "${blank}"`);
      }
      delete process.env[k];
      assert.equal((await call("GET", "admin")).body.available, false, `${k} unset`);
      process.env[k] = "value";
    }
  } finally {
    NAMES.forEach((k, i) => { if (before[i] === undefined) delete process.env[k]; else process.env[k] = before[i]; });
  }
});
