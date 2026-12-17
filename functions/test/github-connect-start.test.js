// SPDX-License-Identifier: Apache-2.0
// Connecting to GitHub, from start to the verified list: bound to the account that asked, its code exchanged once (SPEC §27).

const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { Timestamp } = require("firebase-admin/firestore");
const { fakeFirestore, fakeToken, withFakeAdmin, invoke } = require("./fakes.js");
const { fakeGithub } = require("./github-fake.js");
const { setTransport } = require("../lib/lib/github/client.js");
const http = require("../lib/index.js");

const ENV = {
  BIKESHED_GITHUB_SYNC: "everyone",
  BIKESHED_GITHUB_APP_ID: "1",
  BIKESHED_GITHUB_CLIENT_ID: "Iv1.client",
  BIKESHED_GITHUB_APP_SLUG: "bikeshed-test",
  GITHUB_WEBHOOK_SECRET: "hook",
  GITHUB_APP_PRIVATE_KEY: "key",
  GITHUB_CLIENT_SECRET: "client-secret",
};
const KEYS = [...Object.keys(ENV), "FUNCTIONS_EMULATOR", "BIKESHED_SUPERADMINS"];
const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
beforeEach(() => {
  Object.assign(process.env, ENV);
  delete process.env.FUNCTIONS_EMULATOR;
  delete process.env.BIKESHED_SUPERADMINS;
});
afterEach(() => {
  setTransport(null);
  for (const [k, v] of Object.entries(saved)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
});

const ANA = { uid: "u-ana", email: "ana@example.com", email_verified: true };
const BEN = { uid: "u-ben", email: "ben@example.com", email_verified: true };
const idTokens = { "ana-id": ANA, "ben-id": BEN };
const sessions = { "ana-session": ANA };
/** Auth's own record, which a personal access token is checked against on every use. */
const users = { "u-ana": { uid: "u-ana", email: "ana@example.com", emailVerified: true, disabled: false } };

const at = Timestamp.fromMillis(1);
const grants = { viewers: [], suggesters: [], editors: [], approvers: [] };
const folder = (id, extra = {}, members = ["ana@example.com"]) => ({
  folderId: id, name: id, ownerUid: "u-ana", ownerEmail: "ana@example.com", ...grants,
  members, suggesterMembers: ["ana@example.com"], editorMembers: ["ana@example.com"], approverMembers: ["ana@example.com"],
  parentId: null, ancestors: [], depth: 0, reach: [], createdAt: at, updatedAt: at, ...extra,
});
/** Ana's folders. Ben reads `shared` and nothing else. */
const FOLDERS = {
  "folders/handbook": folder("handbook"),
  "folders/shared": folder("shared", {}, ["ana@example.com", "ben@example.com"]),
  "folders/binned": folder("binned", { trashed: { at, by: "u-ana" } }),
  "folders/builtin": folder("builtin", { platform: true }),
  "folders/builtin-sub": folder("builtin-sub", { parentId: "builtin", ancestors: ["builtin"], depth: 1 }),
  "folders/root": folder("root", { sync: { root: "root", conn: "c1", isRoot: true, state: "connected" } }),
};

const TOKEN = "gho_ana_user_token";
const CODE = "c0de1234";
/** Two installations, each with a repository Ana can push to and one she cannot; served a page at a time. */
const GITHUB = () => ({
  users: { [TOKEN]: { id: 4242, login: "ana-gh" } },
  codes: { [CODE]: TOKEN },
  installations: [{ id: 7, account: { login: "ana-gh" } }, { id: 8, account: { login: "acme" }, repository_selection: "all" }],
  repos: {
    7: [
      { id: 101, full_name: "ana-gh/notes", private: true, visibility: "private", default_branch: "main", permissions: { admin: true, push: true, pull: true } },
      { id: 102, full_name: "ana-gh/read-only", private: false, visibility: "public", default_branch: "main", permissions: { push: false, pull: true } },
    ],
    8: [
      { id: 201, full_name: "acme/handbook", private: true, visibility: "internal", default_branch: "trunk", permissions: { push: true, pull: true } },
      { id: 202, full_name: "acme/site", private: false, visibility: "public", default_branch: "main" },
    ],
  },
  perPage: 1,
});
const PUSHABLE = [
  { id: 101, fullName: "ana-gh/notes", private: true, visibility: "private", defaultBranch: "main", installationId: 7 },
  { id: 201, fullName: "acme/handbook", private: true, visibility: "internal", defaultBranch: "trunk", installationId: 8 },
];
/** Where the App is installed, one account with no repository listed included, and whether on all of its repositories. */
const ACCOUNTS = [{ login: "ana-gh", all: false }, { login: "acme", all: true }];

function world(extra = {}, github = GITHUB()) {
  const { db, store } = fakeFirestore({ ...FOLDERS, ...extra });
  const attempts = { n: 0 };
  // Counts each run of a transaction's body, so a race can prove it really raced.
  const counted = { ...db, runTransaction: (fn, o) => db.runTransaction((tx) => { attempts.n += 1; return fn(tx); }, o) };
  const gh = fakeGithub(github);
  setTransport(gh.transport);
  const run = (fn) => withFakeAdmin({ db: counted, idTokens, sessions, users }, fn);
  const post = (body, { as = "ana-id", headers = {} } = {}) =>
    invoke(http.github, {
      method: "POST",
      path: "/github",
      body,
      headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", ...(as ? { authorization: `Bearer ${as}` } : {}), ...headers },
    });
  return {
    store,
    gh,
    attempts,
    run,
    post,
    op: (body, opts) => run(() => post(body, opts)),
    callback: (query, method = "GET") => run(() => invoke(http.github, { method, path: "/github/callback", query })),
    get: (headers) => run(() => invoke(http.github, { method: "GET", path: "/github", headers })),
    links: () => [...store.entries()].filter(([p]) => p.startsWith("githubLinks/")),
    exchanges: () => gh.requests.filter((r) => r.method === "POST" && new URL(r.url).pathname === "/login/oauth/access_token").length,
    snapshot: () => JSON.stringify([...store.entries()].sort(([a], [b]) => (a < b ? -1 : 1))),
  };
}

async function start(w, folderId = "handbook", extra = {}) {
  const r = await w.op({ op: "start", folderId, ...extra });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return new URL(r.body.url).searchParams.get("state");
}

const answer = (r) => ({ status: r.status, body: r.body });
/** A verified link and a real mapping on `root`, Ana's, so each op below would act if it got past the gate. */
const VERIFIED = "v".repeat(43);
const MANAGED = {
  [`githubLinks/${VERIFIED}`]: {
    uid: "u-ana", folderId: "handbook", createdAt: Timestamp.fromMillis(Date.now()), expireAt: Timestamp.fromMillis(Date.now() + 30 * 60 * 1000),
    claimedAt: at, verified: { githubUserId: 4242, login: "ana-gh", repos: [PUSHABLE[0]] },
  },
  "githubConnections/c1": { repoId: 101, repoFullName: "ana-gh/notes", private: true, visibility: "private", branch: "main", installationId: 7, state: "active", createdAt: at, claimsVersion: 1 },
  "githubConnections/c1/mappings/root": { ownerUid: "u-ana", ownerEmail: "ana@example.com", githubUserId: 4242, githubLogin: "ana-gh", path: "", space: "document", state: "connected", marked: true, createdAt: at },
};
/** Every op after the verified list. */
const MANAGING = [
  { op: "connect", state: VERIFIED, repoId: 101, branch: "main", mappings: [{ folderId: "handbook", path: "docs" }] },
  ...["status", "pause", "resume", "remove", "syncNow", "disconnect"].map((op) => ({ op, folderId: "root" })),
];

test("start, the return from GitHub, finish and verified: the repositories the person can push to, and no token kept", async () => {
  const w = world();
  const r = await w.op({ op: "start", folderId: "handbook" });
  assert.equal(r.status, 200);
  assert.equal(r.headers["cache-control"], "private, no-store");
  const url = new URL(r.body.url);
  assert.equal(url.origin + url.pathname, "https://github.com/login/oauth/authorize");
  // No redirect_uri: GitHub uses the App's registered callback.
  assert.deepEqual([...url.searchParams.keys()].sort(), ["client_id", "state"]);
  assert.equal(url.searchParams.get("client_id"), "Iv1.client");
  const state = url.searchParams.get("state");
  assert.match(state, /^[A-Za-z0-9_-]{43}$/);
  const link = w.store.get(`githubLinks/${state}`);
  assert.deepEqual(Object.keys(link).sort(), ["createdAt", "expireAt", "folderId", "uid"]);
  assert.equal(link.uid, "u-ana");
  assert.equal(link.folderId, "handbook");
  assert.equal(link.expireAt.toMillis() - link.createdAt.toMillis(), 30 * 60 * 1000);
  assert.ok(Math.abs(link.createdAt.toMillis() - Date.now()) < 5000);
  assert.equal((await w.op({ op: "verified", state })).status, 404, "nothing is verified before finish");

  const before = w.snapshot();
  const back = await w.callback({ state, code: CODE, installation_id: "7", setup_action: "install" });
  assert.equal(back.status, 302);
  // In the fragment, which no browser sends a server: the folder's page, docShell's log and any cached address never hold the code.
  assert.equal(back.headers.location, `/folder/handbook#github=${state}&code=${CODE}`);
  assert.equal(new URL(back.headers.location, "https://bikeshed.example").search, "", "nothing in the query");
  assert.equal(back.headers["cache-control"], "private, no-store");
  assert.equal(back.headers["referrer-policy"], "no-referrer");
  assert.equal(back.body, undefined);
  assert.equal(w.snapshot(), before, "the return writes nothing");
  assert.equal(w.gh.requests.length, 0, "and asks GitHub nothing");

  const done = await w.op({ op: "finish", state, code: CODE });
  assert.deepEqual(answer(done), { status: 200, body: { login: "ana-gh", repos: PUSHABLE, accounts: ACCOUNTS } });
  assert.equal(done.headers["cache-control"], "private, no-store");
  assert.equal(w.exchanges(), 1);
  const exchange = w.gh.requests.find((q) => q.method === "POST");
  assert.equal(new URLSearchParams(exchange.body).get("redirect_uri"), null);
  assert.equal(new URLSearchParams(exchange.body).get("code"), CODE);
  // Every list was followed past its first page.
  for (const p of ["/user/installations?", "/user/installations/7/repositories?", "/user/installations/8/repositories?"]) {
    assert.ok(w.gh.requests.some((q) => q.path.startsWith(p) && q.path.includes("page=2")), p);
  }
  const stored = w.store.get(`githubLinks/${state}`);
  assert.ok(stored.claimedAt, "claimed");
  assert.deepEqual(stored.verified, { githubUserId: 4242, login: "ana-gh", repos: PUSHABLE, accounts: ACCOUNTS });
  assert.ok(!w.snapshot().includes(TOKEN), "the person's token is never stored");
  assert.ok(!JSON.stringify(done.body).includes(TOKEN), "nor returned");

  const again = await w.op({ op: "verified", state });
  assert.deepEqual(answer(again), { status: 200, body: { login: "ana-gh", repos: PUSHABLE, accounts: ACCOUNTS } });
  assert.equal(w.exchanges(), 1, "verified exchanges nothing");
});

test("start with install opens the App's install page, carrying the state and no redirect", async () => {
  const w = world();
  const r = await w.op({ op: "start", folderId: "handbook", install: true });
  assert.equal(r.status, 200);
  const url = new URL(r.body.url);
  assert.equal(url.origin + url.pathname, "https://github.com/apps/bikeshed-test/installations/new");
  assert.deepEqual([...url.searchParams.keys()], ["state"]);
  assert.ok(w.store.has(`githubLinks/${url.searchParams.get("state")}`));
});

test("Review Focus 1: finish with another account's ID token is 404, exchanges nothing, and leaves the link to the account that asked", async () => {
  const w = world();
  const state = await start(w);
  const stolen = await w.op({ op: "finish", state, code: CODE }, { as: "ben-id" });
  assert.equal(stolen.status, 404);
  assert.equal(stolen.body, undefined);
  assert.equal(w.exchanges(), 0, "no token request");
  assert.equal(w.gh.requests.length, 0);
  assert.equal(w.store.get(`githubLinks/${state}`).claimedAt, undefined, "and the link is not spent");

  assert.equal((await w.op({ op: "finish", state, code: CODE })).status, 200);
  assert.equal(w.exchanges(), 1);
  assert.equal((await w.op({ op: "verified", state }, { as: "ben-id" })).status, 404, "nor can another account read what was verified");
});

test("Review Focus 2: a second finish is refused, and the code is exchanged once", async () => {
  const w = world();
  const state = await start(w);
  assert.equal((await w.op({ op: "finish", state, code: CODE })).status, 200);
  const twice = await w.op({ op: "finish", state, code: CODE });
  assert.equal(twice.status, 404);
  assert.equal(w.exchanges(), 1);
});

test("Review Focus 2: two finishes racing for one state make exactly one exchange", async () => {
  const w = world();
  const state = await start(w);
  const before = w.attempts.n;
  const results = await w.run(() => Promise.all([w.post({ op: "finish", state, code: CODE }), w.post({ op: "finish", state, code: CODE })]));
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 404]);
  assert.equal(w.exchanges(), 1, "one token request");
  // Both read the link unclaimed before either claimed it, so the loser's transaction ran again: the race was real.
  assert.equal(w.attempts.n - before, 3);
});

test("a failed exchange or read leaves the link claimed, and says nothing of the code or the token", async () => {
  const logged = [];
  const saved = { warn: console.warn, error: console.error, log: console.log };
  for (const k of Object.keys(saved)) console[k] = (...a) => logged.push(a.map(String).join(" "));
  try {
    const w = world();
    const state = await start(w);
    const bad = await w.op({ op: "finish", state, code: "not-a-code" });
    assert.equal(bad.status, 502);
    assert.equal(typeof bad.body.error, "string");
    assert.ok(!JSON.stringify(bad.body).includes("not-a-code"));
    const link = w.store.get(`githubLinks/${state}`);
    assert.ok(link.claimedAt);
    assert.equal(link.verified, undefined);
    assert.equal((await w.op({ op: "finish", state, code: CODE })).status, 404, "the person starts again");
    assert.equal(w.exchanges(), 1);

    const w2 = world({}, { ...GITHUB(), fail: { "/user/installations": 500 } });
    const state2 = await start(w2);
    const failed = await w2.op({ op: "finish", state: state2, code: CODE });
    assert.equal(failed.status, 502);
    assert.ok(!JSON.stringify(failed.body).includes(TOKEN) && !JSON.stringify(failed.body).includes(CODE));
    assert.ok(w2.store.get(`githubLinks/${state2}`).claimedAt);
    assert.equal(w2.store.get(`githubLinks/${state2}`).verified, undefined);
    for (const line of logged) {
      for (const secret of [TOKEN, CODE, "not-a-code", state, state2]) assert.ok(!line.includes(secret), `logged: ${line}`);
    }
  } finally {
    Object.assign(console, saved);
  }
});

/** Ana's own installation with `count` repositories she can push to, served as GitHub serves a list: 30 a page unless asked for up to 100. */
function many(count) {
  const repos = Array.from({ length: count }, (_, i) => ({
    id: 1000 + i, full_name: `ana-gh/r${i}`, private: true, visibility: "private", default_branch: "main", permissions: { push: true },
  }));
  return { ...GITHUB(), installations: [{ id: 7, account: { login: "ana-gh" } }], repos: { 7: repos }, perPage: 0 };
}

test("finish lists every repository of an installation past GitHub's default page of 30, 100 a page", async () => {
  // 450 is past the 300 that ten pages of GitHub's default 30 would reach.
  const w = world({}, many(450));
  const state = await start(w);
  const done = await w.op({ op: "finish", state, code: CODE });
  assert.equal(done.status, 200, JSON.stringify(done.body).slice(0, 200));
  assert.equal(done.body.repos.length, 450);
  assert.deepEqual(new Set(done.body.repos.map((r) => r.id)).size, 450);
  assert.equal(done.body.incomplete, undefined, "all there, so nothing says otherwise");
  assert.equal(w.store.get(`githubLinks/${state}`).verified.incomplete, undefined);
  const lists = w.gh.requests.filter((q) => q.path.startsWith("/user/installations"));
  for (const q of lists) assert.equal(new URL(q.url).searchParams.get("per_page"), "100", q.path);
  assert.equal(lists.filter((q) => q.path.startsWith("/user/installations/7/repositories")).length, 5, "450 in five pages of 100");
});

test("finish says the list is incomplete when an installation has more than ten full pages, and verified says it again", async () => {
  const w = world({}, many(1001));
  const state = await start(w);
  const done = await w.op({ op: "finish", state, code: CODE });
  assert.equal(done.status, 200);
  assert.equal(done.body.repos.length, 1000, "ten pages of 100");
  assert.equal(done.body.incomplete, true);
  assert.equal(w.store.get(`githubLinks/${state}`).verified.incomplete, true);
  const again = await w.op({ op: "verified", state });
  assert.equal(again.status, 200);
  assert.equal(again.body.incomplete, true);
  assert.equal(again.body.repos.length, 1000);
});

test("a code GitHub refuses is logged with GitHub's word for why, and nothing else", async () => {
  const logged = [];
  const keep = console.warn;
  console.warn = (...a) => logged.push(a.map(String).join(" "));
  try {
    const cases = [
      ["bad_verification_code", "The code passed is incorrect or expired."],
      ["incorrect_client_credentials", "The client_id and/or client_secret passed are incorrect."],
    ];
    for (const [error, description] of cases) {
      logged.length = 0;
      const w = world({}, { ...GITHUB(), fail: { "/login/oauth/access_token": { status: 200, headers: { "content-type": "application/json" }, body: JSON.stringify({ error, error_description: description }) } } });
      const state = await start(w);
      const r = await w.op({ op: "finish", state, code: CODE });
      assert.equal(r.status, 502, error);
      assert.deepEqual(logged, [`[github] finish failed: GitHub refused the code: ${error}`], error);
    }
  } finally {
    console.warn = keep;
  }
});

test("a return with no live state never carries GitHub's code on, and says only which welcome to show; one with a folder's state goes back to the folder; it writes nothing either way", async () => {
  const expired = "e".repeat(43);
  const w = world({
    [`githubLinks/${expired}`]: { uid: "u-ana", folderId: "handbook", createdAt: Timestamp.fromMillis(Date.now() - 31 * 60 * 1000), expireAt: Timestamp.fromMillis(Date.now() - 60 * 1000) },
  });
  const state = await start(w);
  const before = w.snapshot();
  const welcome = "/welcome/github";
  // Installed from GitHub's own page: GitHub signs the person in and sends a code, with no state of ours. Whoever sent the person
  // here could have sent their own code, so it goes nowhere: Continue starts a flow of the page's own.
  const stateless = [
    [{ code: CODE, installation_id: "7", setup_action: "install" }, `${welcome}#github=installed`],
    [{ code: CODE }, `${welcome}#github=installed`],
    [{ installation_id: "7", setup_action: "install" }, `${welcome}#github=installed`],
    [{ setup_action: "update" }, `${welcome}#github=installed`],
    [{ state: "../folders/handbook", code: CODE }, `${welcome}#github=installed`],
    [{ state: [state, state], code: CODE }, `${welcome}#github=installed`],
    [{ setup_action: "request" }, `${welcome}#github=requested`],
    [{ code: CODE, setup_action: "request" }, `${welcome}#github=requested`],
    [{ state: expired, setup_action: "request" }, `${welcome}#github=requested`],
    [{ state: "u".repeat(43), code: CODE }, `${welcome}#github=expired`],
    [{ state: expired, code: CODE }, `${welcome}#github=expired`],
    [{ state: expired }, `${welcome}#github=expired`],
    // Nothing GitHub sends: the welcome that is true for anyone.
    [{}, welcome],
    [{ error: "access_denied" }, welcome],
    [{ setup_action: ["request", "request"] }, welcome],
    [{ setup_action: "<b>request</b>" }, welcome],
  ];
  const folder = [
    [{ state, error: "access_denied", error_description: "The user has denied your application access." }, "/folder/handbook#github=failed"],
    [{ state, code: CODE, error: "access_denied" }, "/folder/handbook#github=failed"],
    [{ state }, "/folder/handbook#github=failed"],
    [{ state, code: "" }, "/folder/handbook#github=failed"],
    [{ state, code: [CODE, CODE] }, "/folder/handbook#github=failed"],
    [{ state, setup_action: "request" }, "/folder/handbook#github=requested"],
    [{ state, code: CODE, setup_action: "request" }, "/folder/handbook#github=requested"],
    [{ state, code: "a&b c/d" }, `/folder/handbook#github=${state}&code=a%26b%20c%2Fd`],
  ];
  for (const [query, location] of [...stateless, ...folder]) {
    const r = await w.callback(query);
    const label = JSON.stringify(query);
    assert.equal(r.status, 302, label);
    assert.equal(r.headers.location, location, label);
    assert.equal(r.headers["cache-control"], "private, no-store", label);
    assert.equal(r.headers["referrer-policy"], "no-referrer", label);
    assert.equal(r.body, undefined, label);
  }
  for (const [query] of stateless) {
    const to = (await w.callback(query)).headers.location;
    assert.ok(!to.includes(CODE) && !to.includes("code="), `${JSON.stringify(query)}: no code goes on`);
  }
  const post = await w.callback({ state, code: CODE }, "POST");
  assert.equal(post.status, 405);
  assert.equal(post.headers["referrer-policy"], "no-referrer");
  process.env.BIKESHED_GITHUB_SYNC = "off";
  for (const query of [{ state, code: CODE }, { code: CODE }, { setup_action: "request" }]) {
    assert.equal((await w.callback(query)).headers.location, "/", `unconfigured, ${JSON.stringify(query)} goes home`);
  }
  assert.equal(w.snapshot(), before);
  assert.equal(w.gh.requests.length, 0);
});

test("start with no folder: a flow of the welcome page's own, which comes back to it and finishes as any other", async () => {
  const w = world();
  const r = await w.op({ op: "start" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const url = new URL(r.body.url);
  assert.equal(url.origin + url.pathname, "https://github.com/login/oauth/authorize");
  const state = url.searchParams.get("state");
  const link = w.store.get(`githubLinks/${state}`);
  assert.deepEqual(Object.keys(link).sort(), ["createdAt", "expireAt", "uid"], "bound to the account, and to no folder");
  assert.equal(link.uid, "u-ana");

  const welcome = "/welcome/github";
  for (const [query, location] of [
    [{ state, code: CODE }, `${welcome}#github=${state}&code=${CODE}`],
    [{ state, code: CODE, installation_id: "8", setup_action: "install" }, `${welcome}#github=${state}&code=${CODE}`],
    [{ state }, `${welcome}#github=failed`],
    [{ state, error: "access_denied" }, `${welcome}#github=failed`],
    [{ state, setup_action: "request" }, `${welcome}#github=requested`],
  ]) {
    assert.equal((await w.callback(query)).headers.location, location, JSON.stringify(query));
  }
  const done = await w.op({ op: "finish", state, code: CODE });
  assert.deepEqual(answer(done), { status: 200, body: { login: "ana-gh", repos: PUSHABLE, accounts: ACCOUNTS } });
  assert.equal((await w.op({ op: "finish", state, code: CODE }, { as: "ben-id" })).status, 404, "only the account that started it");
  assert.deepEqual(answer(await w.op({ op: "verified", state })), { status: 200, body: { login: "ana-gh", repos: PUSHABLE, accounts: ACCOUNTS } });

  const install = await w.op({ op: "start", install: true });
  assert.equal(install.status, 200);
  const page = new URL(install.body.url);
  assert.equal(page.origin + page.pathname, "https://github.com/apps/bikeshed-test/installations/new");
  assert.deepEqual(Object.keys(w.store.get(`githubLinks/${page.searchParams.get("state")}`)).sort(), ["createdAt", "expireAt", "uid"]);
});

test("every op is refused without an ID token, with a personal access token or the session alone, and from another site", async () => {
  const w = world(MANAGED);
  const pat = fakeToken({ uid: "u-ana", email: "ana@example.com", channel: "cli" });
  w.store.set(pat.path, pat.record);
  // Both are good credentials where a credential of theirs is taken.
  assert.deepEqual((await w.get({ authorization: `Bearer ${pat.bearer}` })).body, { available: true, web: "https://github.com", app: "bikeshed-test" });
  assert.deepEqual((await w.get({ cookie: "__session=ana-session" })).body, { available: true, web: "https://github.com", app: "bikeshed-test" });
  const state = await start(w);
  const before = w.snapshot();
  const sign = { status: 401, body: { error: "Sign in to continue." } };
  const site = { status: 403, body: { error: "This request has to come from Bikeshed's own page." } };
  for (const body of [{ op: "start", folderId: "handbook" }, { op: "finish", state, code: CODE }, { op: "verified", state }, { op: "branch", state, repoId: 101, branch: "main" }, ...MANAGING]) {
    assert.deepEqual(answer(await w.op(body, { as: null })), sign, `${body.op}: no token`);
    assert.deepEqual(answer(await w.op(body, { as: pat.bearer })), sign, `${body.op}: a personal access token`);
    assert.deepEqual(answer(await w.op(body, { as: null, headers: { cookie: "__session=ana-session" } })), sign, `${body.op}: the session alone`);
    assert.deepEqual(answer(await w.op(body, { as: "forged" })), sign, `${body.op}: a bad ID token`);
    assert.deepEqual(answer(await w.op(body, { headers: { "sec-fetch-site": "cross-site" } })), site, `${body.op}: cross-site`);
    assert.deepEqual(answer(await w.op(body, { headers: { "sec-fetch-site": undefined, origin: "https://evil.example" } })), site, `${body.op}: another origin`);
    assert.deepEqual(answer(await w.op(body, { headers: { "sec-fetch-site": undefined } })), site, `${body.op}: no origin at all`);
  }
  assert.equal(w.snapshot(), before);
  assert.equal(w.exchanges(), 0);
});

test("a caller sync is not on for gets a bare 404 for every op, and nothing is written", async () => {
  const w = world(MANAGED);
  const state = await start(w);
  const before = w.snapshot();
  process.env.BIKESHED_GITHUB_SYNC = "superadmins";
  for (const body of [{ op: "start", folderId: "handbook" }, { op: "finish", state, code: CODE }, { op: "verified", state }, { op: "branch", state, repoId: 101, branch: "main" }, ...MANAGING, { op: "nope" }]) {
    assert.deepEqual(answer(await w.op(body)), { status: 404, body: undefined }, body.op);
  }
  process.env.BIKESHED_GITHUB_SYNC = "everyone";
  // Let in, the same records answer: the 404s above were the gate's.
  assert.equal((await w.op({ op: "status", folderId: "root" })).status, 200);
  assert.notEqual((await w.op(MANAGING[0])).status, 404, "connect gets as far as GitHub");
  process.env.GITHUB_CLIENT_SECRET = " ";
  assert.deepEqual(answer(await w.op({ op: "finish", state, code: CODE })), { status: 404, body: undefined }, "a blank secret");
  assert.equal(w.snapshot(), before);
  assert.equal(w.exchanges(), 0);
});

test("an expired link is refused by finish and by verified, though TTL has not deleted it yet", async () => {
  const w = world();
  const done = await start(w);
  assert.equal((await w.op({ op: "finish", state: done, code: CODE })).status, 200);
  assert.equal((await w.op({ op: "verified", state: done })).status, 200);
  w.store.get(`githubLinks/${done}`).expireAt = Timestamp.fromMillis(Date.now() - 1);
  assert.equal((await w.op({ op: "verified", state: done })).status, 404);

  const late = await start(w);
  w.store.get(`githubLinks/${late}`).expireAt = Timestamp.fromMillis(Date.now() - 1);
  assert.equal((await w.op({ op: "finish", state: late, code: CODE })).status, 404);
  assert.equal(w.exchanges(), 1, "the late one exchanged nothing");
  assert.equal(w.store.get(`githubLinks/${late}`).claimedAt, undefined);
});

test("finish and verified refuse a state that is not one, and finish one with no code, before reading anything", async () => {
  const w = world();
  const state = await start(w);
  for (const bad of [undefined, "", "../x", "a".repeat(44), 42]) {
    assert.equal((await w.op({ op: "finish", state: bad, code: CODE })).status, 404, String(bad));
    assert.equal((await w.op({ op: "verified", state: bad })).status, 404, String(bad));
  }
  for (const bad of [undefined, "", 42, "x".repeat(513)]) {
    assert.equal((await w.op({ op: "finish", state, code: bad })).status, 400, String(bad));
  }
  assert.equal(w.store.get(`githubLinks/${state}`).claimedAt, undefined, "a malformed finish does not spend the link");
  assert.equal(w.exchanges(), 0);
  assert.deepEqual(answer(await w.op({ op: "nope" })), { status: 400, body: { error: "unknown op" } });
});

test("start: a stranger's or a reader's folder, a trashed folder and a built-in are refused; a mapping root its owner holds is not", async () => {
  const w = world();
  assert.equal((await w.op({ op: "start", folderId: "handbook" }, { as: "ben-id" })).status, 404, "a stranger");
  assert.equal((await w.op({ op: "start", folderId: "shared" }, { as: "ben-id" })).status, 403, "a reader");
  assert.equal((await w.op({ op: "start", folderId: "missing" })).status, 404);
  assert.equal((await w.op({ op: "start", folderId: "a/b" })).status, 400);
  assert.equal((await w.op({ op: "start", folderId: null })).status, 400, "a folder that is none is not the welcome's flow");
  assert.equal((await w.op({ op: "start", folderId: "" })).status, 400);
  const binned = await w.op({ op: "start", folderId: "binned" });
  assert.equal(binned.status, 409);
  assert.equal(binned.body.trashed, true);
  for (const id of ["builtin", "builtin-sub"]) {
    const r = await w.op({ op: "start", folderId: id });
    assert.equal(r.status, 409, id);
    assert.match(r.body.error, /built-in/, id);
  }
  assert.equal(w.links().length, 0, "no refusal writes a link");

  const root = await start(w, "root");
  assert.equal(w.store.get(`githubLinks/${root}`).folderId, "root");
  assert.equal(w.links().length, 1);
});
