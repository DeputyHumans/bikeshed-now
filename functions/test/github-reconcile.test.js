// SPDX-License-Identifier: Apache-2.0
// The reconciler and managing a connection: one pass per branch at a time, which checks GitHub and each mapping, then marks or unmarks their trees (SPEC §27).

const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { generateKeyPairSync } = require("node:crypto");
const { Timestamp } = require("firebase-admin/firestore");
const { fakeFirestore, withFakeAdmin, invoke } = require("./fakes.js");
const { fakeGithub } = require("./github-fake.js");
const { setTransport, GithubError } = require("../lib/lib/github/client.js");
const { connectionId, pathId } = require("../lib/lib/github/ids.js");
const kicks = require("../lib/lib/github/kicks.js");
const http = require("../lib/index.js");

/** Required when a test runs, so a missing module fails the tests that use it and not the whole file. */
const reconcile = () => require("../lib/lib/github/reconcile.js");

const ENV = {
  BIKESHED_GITHUB_SYNC: "everyone",
  BIKESHED_GITHUB_APP_ID: "1",
  BIKESHED_GITHUB_CLIENT_ID: "Iv1.client",
  BIKESHED_GITHUB_APP_SLUG: "bikeshed-test",
  GITHUB_WEBHOOK_SECRET: "hook",
  // A pass asks for an installation token, so the App's JWT is really signed.
  GITHUB_APP_PRIVATE_KEY: generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs1", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } }).privateKey,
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

const C = connectionId(101, "main");
const B = connectionId(101, "release");
const CONN = `githubConnections/${C}`;
const at = Timestamp.fromMillis(1);
const grants = { viewers: [], suggesters: [], editors: [], approvers: [] };
const owned = (who, members = [`${who}@example.com`]) => ({
  ownerUid: `u-${who}`, ownerEmail: `${who}@example.com`, ...grants,
  members, suggesterMembers: [`${who}@example.com`], editorMembers: [`${who}@example.com`], approverMembers: [`${who}@example.com`],
});
const folder = (id, name, extra = {}, who = "ana") => ({
  folderId: id, name, ...owned(who), parentId: null, ancestors: [], depth: 0, reach: [], createdAt: at, updatedAt: at, ...extra,
});
const under = (parent, ancestors) => ({ parentId: parent, ancestors, depth: ancestors.length });
const doc = (id, folderId, who = "ana") => ({ docId: id, title: id, folderId, ...owned(who), visibility: "private", currentVersion: "v1", createdAt: at, updatedAt: at });
const PUBLIC = (id) => ({ folderId: id, visibility: "public", expiresAt: null });
const ROOT = (root, path, state = "marking", conn = C, extra = {}) => ({ root, conn, isRoot: true, state, repo: "ana-gh/notes", branch: "main", path, visibility: "private", ...extra });
const IN = (root, conn = C) => ({ root, conn });

/** Each mapping a world may hold: its owner, its path and the tree beneath it, unmarked but for its root. */
const MAPS = {
  handbook: {
    who: "ana",
    path: "docs",
    tree: {
      "folders/handbook": folder("handbook", "Handbook"),
      "folders/guides": folder("guides", "Guides", under("handbook", ["handbook"])),
      "folders/policies": folder("policies", "Policies", under("guides", ["handbook", "guides"])),
      "docs/d1": doc("d1", "handbook"),
      "docs/d2": doc("d2", "handbook"),
      "docs/d3": doc("d3", "guides"),
      "docs/d4": doc("d4", "policies"),
      "docs/d5": doc("d5", "policies"),
    },
  },
  site: {
    who: "ana",
    path: "site",
    tree: {
      "folders/site": folder("site", "Site", { visibility: "public", reach: [PUBLIC("site")] }),
      "docs/s1": doc("s1", "site"),
    },
  },
  ben: {
    who: "ben",
    path: "ben",
    tree: {
      "folders/ben-notes": folder("ben-notes", "Ben's notes", {}, "ben"),
      "docs/b1": doc("b1", "ben-notes", "ben"),
    },
  },
};
const ROOT_OF = { handbook: "handbook", site: "site", ben: "ben-notes" };
/** Nothing here is in any tree, and nothing a pass does may touch it (O3). */
const OUTSIDE = {
  "folders/plain": folder("plain", "Plain"),
  "docs/loose": doc("loose", "plain"),
  "docs/m": doc("m", null),
};

const mapping = (who, path, state = "marking", extra = {}) => ({
  ownerUid: `u-${who}`, ownerEmail: `${who}@example.com`, githubUserId: who === "ana" ? 4242 : 5151, githubLogin: `${who}-gh`,
  path, space: "document", state, createdAt: at, ...extra,
});
const REPO = () => ({ id: 101, full_name: "ana-gh/notes", private: true, visibility: "private", default_branch: "main", archived: false, permissions: { push: true } });

const ANA = { uid: "u-ana", email: "ana@example.com", email_verified: true };
const BEN = { uid: "u-ben", email: "ben@example.com", email_verified: true };
const CAT = { uid: "u-cat", email: "cat@example.com", email_verified: true };
const idTokens = { "ana-id": ANA, "ben-id": BEN, "cat-id": CAT };
const account = (who) => ({ uid: `u-${who}`, email: `${who}@example.com`, emailVerified: true, disabled: false });

function world({ maps = ["handbook"], seed = {}, conn = {}, states = {} } = {}) {
  const records = { ...OUTSIDE };
  for (const name of maps) {
    const m = MAPS[name];
    const root = ROOT_OF[name];
    Object.assign(records, m.tree);
    records[`folders/${root}`] = { ...records[`folders/${root}`], sync: ROOT(root, m.path, states[name] ?? "marking") };
    records[`${CONN}/mappings/${root}`] = mapping(m.who, m.path, states[name] ?? "marking");
    records[`githubPaths/${pathId(101, "main", m.path)}`] = { conn: C, repoId: 101, branch: "main", path: m.path, folderId: root };
  }
  records[CONN] = {
    repoId: 101, repoFullName: "ana-gh/notes", private: true, visibility: "private", branch: "main", installationId: 7,
    state: "active", createdAt: at, claimsVersion: maps.length, ...conn,
  };
  const { db, store } = fakeFirestore({ ...records, ...seed });
  const gh = fakeGithub({ installations: [{ id: 7, account: { login: "ana-gh" } }], repos: { 7: [REPO()] } });
  setTransport(gh.transport);
  const users = { "u-ana": account("ana"), "u-ben": account("ben"), "u-cat": account("cat") };
  const handled = new Set();
  const run = (fn) => withFakeAdmin({ db, idTokens, users }, fn);
  const w = {
    db,
    store,
    gh,
    users,
    run,
    pass: (deps = {}) => run(() => reconcile().runPass(db, C, deps)),
    /** Every kick not yet handled, oldest first, each through a pass of its own, until none is left, or `max` have run. */
    async drain(deps = {}, max = Infinity) {
      const outcomes = [];
      while (outcomes.length < max) {
        const next = [...store.keys()].find((p) => p.startsWith("githubKicks/") && !handled.has(p));
        if (!next) return outcomes;
        if (outcomes.length >= 400) throw new Error("the kicks never settled");
        handled.add(next);
        const k = store.get(next);
        outcomes.push((await run(() => reconcile().runPass(db, k.conn, { ...deps, kick: k }))).outcome);
      }
      return outcomes;
    },
    /** Kick the connection as a webhook would. */
    async poke(source = "webhook", type = "push", ref = "101") {
      await kicks.kick(db, `t-${Math.random()}`, { conn: C, source, ref, type, at: Timestamp.now() });
    },
    kickPaths: () => [...store.keys()].filter((p) => p.startsWith("githubKicks/")),
    conn: () => store.get(CONN),
    mapping: (root) => store.get(`${CONN}/mappings/${root}`),
    claim: (path) => store.get(`githubPaths/${pathId(101, "main", path)}`),
    mark: (path) => (store.get(path) && Object.hasOwn(store.get(path), "sync") ? store.get(path).sync : "absent"),
    /** Everything but the kicks, which a chunked run makes more of, and the clock's reading when the connection was last checked. */
    state: () =>
      JSON.stringify([...store.entries()].filter(([p]) => !p.startsWith("githubKicks/")).map(([p, d]) => [p, p === CONN ? { ...d, checkedAt: undefined } : d]).sort(([a], [b]) => (a < b ? -1 : 1))),
    snapshot: () => JSON.stringify([...store.entries()].sort(([a], [b]) => (a < b ? -1 : 1))),
    repo: () => gh.state.repos[7][0],
    op: (body, as = "ana-id") =>
      run(() =>
        invoke(http.github, {
          method: "POST",
          path: "/github",
          body,
          headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", authorization: `Bearer ${as}` },
        })),
  };
  return w;
}

/** The marks a finished marking of `name` leaves, its root showing `state`. */
function markedTree(w, name, state = "connected", extra = {}) {
  const m = MAPS[name];
  const root = ROOT_OF[name];
  assert.deepEqual(w.mark(`folders/${root}`), ROOT(root, m.path, state, C, extra), `folders/${root}`);
  for (const path of Object.keys(m.tree)) {
    if (path === `folders/${root}`) continue;
    assert.deepEqual(w.mark(path), IN(root), path);
  }
}
/** Nothing beneath the root is marked: only the root's own marker, which connecting wrote. */
function unmarkedBeneath(w, name) {
  for (const path of Object.keys(MAPS[name].tree)) if (path !== `folders/${ROOT_OF[name]}`) assert.equal(w.mark(path), "absent", path);
}
/** No marker anywhere in the tree, the root's included. */
function cleared(w, name) {
  for (const path of Object.keys(MAPS[name].tree)) assert.equal(w.mark(path), "absent", path);
}
function outsideUntouched(w) {
  for (const [path, data] of Object.entries(OUTSIDE)) assert.deepEqual(w.store.get(path), data, path);
}
const finished = (w, root) => {
  const m = w.mapping(root);
  assert.equal(m.state, "connected", `${root} is connected`);
  assert.equal(m.marked, true, `${root} is marked`);
  assert.equal(m.cursor, undefined);
  assert.equal(m.walk, undefined);
};
const answer = (r) => ({ status: r.status, body: r.body });
const tokenRequests = (w) => w.gh.requests.filter((r) => r.method === "POST" && r.path.startsWith("/app/installations/")).length;
const repoReads = (w) => w.gh.requests.filter((r) => r.path === "/repositories/101").length;
/**
 * An answer for the repository itself, `/repositories/101`, which the fake matches as a prefix: anything beneath it, the branch
 * a connected folder's pass reads, gets the fake's own answer for a repository with no branch, 404.
 */
const repoOnly = (answer) => (req) => (new URL(req.url).pathname === "/repositories/101" ? answer(req) : { status: 404, headers: {}, body: JSON.stringify({ message: "Not Found" }) });

test("a kick from a reader opening a document is quiet like a document's: it skips the check of GitHub made under a minute ago, and a webhook's does not", async () => {
  const w = world();
  assert.equal((await w.pass({ kick: { source: "connect", ref: "101", type: "connect" } })).outcome, "done");
  assert.equal(repoReads(w), 1);
  assert.equal((await w.pass({ kick: { source: "open", ref: "d1", type: "open" } })).outcome, "done");
  assert.equal(repoReads(w), 1, "the open kick asked GitHub nothing about the repository");
  assert.equal((await w.pass({ kick: { source: "webhook", ref: "101", type: "push" } })).outcome, "done");
  assert.equal(repoReads(w), 2, "a webhook's did");
});

// --- Marking --------------------------------------------------------------------

test("marking a tree of three folders and five documents completes in one pass, never moving updatedAt", async () => {
  const w = world();
  const report = await w.pass({ kick: { source: "connect", ref: "101", type: "connect" } });
  assert.deepEqual(report, { outcome: "done", loops: 1 });
  markedTree(w, "handbook");
  finished(w, "handbook");
  for (const path of Object.keys(MAPS.handbook.tree)) assert.ok(w.store.get(path).updatedAt.isEqual(at), `${path} reads as updated`);
  outsideUntouched(w);
  const conn = w.conn();
  assert.equal(conn.state, "active");
  assert.equal(conn.lease, undefined, "the lease is released");
  assert.equal(conn.dirty, undefined);
  assert.deepEqual(w.kickPaths(), [], "nothing was left for another pass");
  // It asked GitHub as the App: a token first, on its own, then the repository by id, then, its folder connected, the branch, for
  // what GitHub has there that may be new (lib/github/arrive.ts); this repository has no such branch.
  assert.deepEqual(w.gh.requests.map((r) => `${r.method} ${r.path}`), ["POST /app/installations/7/access_tokens", "GET /repositories/101", "GET /repositories/101/branches/main"]);
});

test("with a deadline forcing chunks, marking completes across continuation kicks with the same end state as one pass", async () => {
  const one = world();
  await one.pass();
  const chunked = world();
  const first = await chunked.pass({ deadlineMs: 0 });
  assert.equal(first.outcome, "continued");
  const cursor = chunked.mapping("handbook").cursor;
  assert.equal(typeof cursor, "string", "the walk's place is kept");
  assert.ok(Array.isArray(JSON.parse(cursor)), "as the pending folder queue");
  assert.equal(chunked.conn().lease, undefined, "a handed-over pass releases its lease");
  const outcomes = await chunked.drain({ deadlineMs: 0 });
  assert.ok(outcomes.filter((o) => o === "continued").length >= 3, `it really ran in chunks: ${outcomes.join(", ")}`);
  assert.equal(outcomes.at(-1), "done");
  assert.equal(chunked.state(), one.state(), "the same end state");
  // Each continuation is a kick of its own, named by the pass that wrote it.
  const continued = chunked.kickPaths().map((p) => chunked.store.get(p));
  assert.equal(continued.length, outcomes.length);
  for (const k of continued) assert.deepEqual([k.conn, k.source, k.ref, k.type], [C, "continue", "101", "continue"]);
});

test("with the default budget, a pass stops starting work at 480 seconds and hands over", async () => {
  const w = world();
  const t0 = 1_000_000;
  // Time stands still until Guides is marked, and is then 481 seconds on.
  const report = await w.pass({ now: () => (w.mark("docs/d3") === "absent" ? t0 : t0 + 481_000) });
  assert.equal(report.outcome, "continued");
  assert.equal(w.kickPaths().length, 1);
  assert.equal(w.conn().lease, undefined);
  assert.deepEqual(w.mark("docs/d3"), IN("handbook"));
  assert.equal(w.mark("docs/d4"), "absent", "Policies was not started");
  assert.equal(w.mapping("handbook").cursor, JSON.stringify(["policies"]));
  await w.drain();
  markedTree(w, "handbook");
  finished(w, "handbook");
});

test("a folder created under an unmarked parent after the walk listed that parent's children is marked by the repeat walk", async () => {
  const w = world();
  let listed = 0;
  const { db } = w;
  const collection = db.collection;
  // A folder made in Guides by someone who read Guides before the walk marked it, landing just after the walk listed Guides' children.
  db.collection = (name) => {
    const c = collection(name);
    if (name !== "folders") return c;
    return {
      ...c,
      where: (field, op, value) => {
        const q = c.where(field, op, value);
        if (field !== "parentId" || value !== "guides") return q;
        return {
          ...q,
          get: async () => {
            const got = await q.get();
            if (++listed === 1) w.store.set("folders/late", folder("late", "Late", under("guides", ["handbook", "guides"])));
            return got;
          },
        };
      },
    };
  };
  const report = await w.pass();
  assert.equal(report.outcome, "done");
  assert.deepEqual(w.mark("folders/late"), IN("handbook"), "the repeat walk found it");
  assert.ok(listed >= 2, "Guides was listed again");
  finished(w, "handbook");
});

// --- One pass per branch at a time ------------------------------------------------

test("a kick while the lease is held sets dirty and asks GitHub nothing, and the holder loops once more", async () => {
  const w = world();
  let reached;
  const blocked = new Promise((r) => (reached = r));
  let open;
  const gate = new Promise((r) => (open = r));
  let calls = 0;
  w.gh.state.fail["/repositories/101"] = repoOnly(async () => {
    calls += 1;
    if (calls === 1) {
      reached();
      await gate;
    }
    return { status: 200, headers: {}, body: JSON.stringify(w.repo()) };
  });
  const holder = w.pass({ kick: { source: "connect", ref: "101", type: "connect" } });
  await blocked;
  const asked = w.gh.requests.length;
  const second = await w.pass({ kick: { source: "doc", ref: "d1", type: "version.published" } });
  assert.equal(w.gh.requests.length, asked, "the second pass did no work of its own");
  assert.equal(second.outcome, "busy");
  assert.equal(w.conn().dirty, true);
  open();
  assert.deepEqual(await holder, { outcome: "done", loops: 2 });
  assert.equal(w.conn().dirty, undefined, "the holder took the second kick's work");
  assert.equal(w.conn().lease, undefined);
  assert.equal(calls, 2, "and checked GitHub once per loop");
  markedTree(w, "handbook");
});

test("an expired lease is taken over, a finished pass leaves no lease, and a live one is respected", async () => {
  const w = world({ conn: { lease: { holder: "crashed", until: Timestamp.fromMillis(Date.now() - 1) }, dirty: true } });
  assert.equal((await w.pass()).outcome, "done");
  assert.equal(w.conn().lease, undefined);
  assert.equal(w.conn().dirty, undefined);
  markedTree(w, "handbook");
  // The next pass finds no lease in its way.
  assert.equal((await w.pass()).outcome, "done");
  assert.equal(w.conn().lease, undefined);
  w.conn().lease = { holder: "alive", until: Timestamp.fromMillis(Date.now() + 60_000) };
  assert.equal((await w.pass()).outcome, "busy");
  assert.equal(w.conn().lease.holder, "alive");
  assert.equal(w.conn().dirty, true);
});

test("a transient GitHub failure is thrown for the trigger to retry, and leaves the records as they were", async () => {
  const w = world();
  w.gh.state.fail["/repositories/101"] = 502;
  const before = w.snapshot();
  await assert.rejects(w.pass(), (e) => e instanceof GithubError && !e.permanent);
  assert.equal(w.snapshot(), before, "no pause, no lease left behind");
});

// --- The flag (Review Focus 4) ------------------------------------------------------

test("the flag turned off part way through marking pauses the connection; on again, a kick finishes it with nothing missing or doubled", async () => {
  const one = world();
  await one.pass();
  const w = world();
  assert.equal((await w.pass({ deadlineMs: 0 })).outcome, "continued");
  assert.equal((await w.drain({ deadlineMs: 0 }, 1))[0], "continued");
  const partway = Object.keys(MAPS.handbook.tree).filter((p) => w.mark(p) === "absent");
  assert.ok(partway.length > 0, "the tree is part marked");

  process.env.BIKESHED_GITHUB_SYNC = "off";
  assert.deepEqual(await w.drain({ deadlineMs: 0 }), ["flag-off"]);
  assert.equal(w.conn().state, "paused");
  assert.equal(w.conn().reason, "flag-off");
  assert.equal(w.conn().lease, undefined);
  assert.deepEqual(w.mark("folders/handbook"), ROOT("handbook", "docs", "paused", C, { reason: "flag-off" }), "the root shows the pause");
  assert.equal(w.mapping("handbook").state, "marking", "the mapping keeps its own state");
  assert.deepEqual(Object.keys(MAPS.handbook.tree).filter((p) => w.mark(p) === "absent"), partway, "nothing more was marked");

  process.env.BIKESHED_GITHUB_SYNC = "everyone";
  await w.poke();
  const outcomes = await w.drain({ deadlineMs: 0 });
  assert.equal(outcomes.at(-1), "done");
  assert.equal(w.state(), one.state(), "the same end state as one uninterrupted pass");
  assert.equal(w.conn().state, "active");
  assert.equal(w.conn().reason, undefined);
});

// --- The root in the Trash (Review Focus 5) -----------------------------------------

test("the root trashed part way through marking pauses its mapping and deletes nothing; restored, the next pass finishes marking", async () => {
  const w = world();
  assert.equal((await w.pass({ deadlineMs: 0 })).outcome, "continued");
  w.store.get("folders/handbook").trashed = { at, by: "u-ana" };
  assert.deepEqual(await w.drain({ deadlineMs: 0 }), ["done"], "a paused mapping is not worked on, so nothing is handed over");
  const m = w.mapping("handbook");
  assert.equal(m.state, "paused");
  assert.equal(m.reason, "trashed");
  assert.equal(w.mark("folders/handbook").state, "paused");
  assert.equal(w.mark("folders/handbook").reason, "trashed");
  assert.ok(w.claim("docs"), "the claim stays");
  assert.ok(w.conn(), "the connection stays");
  for (const path of Object.keys(MAPS.handbook.tree)) assert.ok(w.store.get(path), `${path} stays`);

  w.store.get("folders/handbook").trashed = null;
  await w.poke("folder", "folder.write", "handbook");
  assert.equal((await w.drain({ deadlineMs: 0 })).at(-1), "done");
  markedTree(w, "handbook");
  finished(w, "handbook");
});

// --- What GitHub says ---------------------------------------------------------------

test("an installation gone pauses with app-removed, its cached token dropped on the 401; it clears when the App is back", async () => {
  const w = world();
  await w.pass();
  assert.equal(tokenRequests(w), 1);
  w.gh.state.installations = [];
  w.gh.requests.length = 0;
  await w.pass();
  assert.deepEqual(w.gh.requests.map((r) => `${r.method} ${r.path}`), [
    "GET /repositories/101", // the cached token, now revoked: 401
    "POST /app/installations/7/access_tokens", // asked again, on its own: 404
    "GET /repos/ana-gh/notes/installation", // no installation holds the repository now: 404
  ]);
  assert.equal(w.conn().state, "paused");
  assert.equal(w.conn().reason, "app-removed");
  assert.deepEqual(w.mark("folders/handbook"), ROOT("handbook", "docs", "paused", C, { reason: "app-removed" }));
  assert.equal(w.mapping("handbook").state, "connected", "a connection's pause is not the mapping's");

  w.gh.state.installations = [{ id: 7 }];
  await w.pass();
  assert.equal(w.conn().state, "active");
  assert.equal(w.conn().reason, undefined);
  assert.deepEqual(w.mark("folders/handbook"), ROOT("handbook", "docs", "connected"));
});

test("a 401 with a cached token drops it and checks once more, so a token revoked and reissued does not pause anything", async () => {
  const w = world();
  await w.pass();
  let refused = 0;
  w.gh.state.fail["/repositories/101"] = repoOnly(() => {
    if (refused++ === 0) return { status: 401, headers: {}, body: JSON.stringify({ message: "Bad credentials" }) };
    return { status: 200, headers: {}, body: JSON.stringify(w.repo()) };
  });
  await w.pass();
  assert.equal(tokenRequests(w), 2, "a fresh token was asked for");
  assert.equal(repoReads(w), 3);
  assert.equal(w.conn().state, "active");
  // Refused every time, it is the App that has gone.
  w.gh.state.fail["/repositories/101"] = 401;
  await w.pass();
  assert.equal(w.conn().reason, "app-removed");
});

test("an App installed again is found through the repository, and the pass carries on under the new installation", async () => {
  const w = world();
  await w.pass();
  finished(w, "handbook");
  // Uninstalled, then installed again: GitHub gives the installation a new id, and the connection still names the old one.
  w.gh.state.installations = [{ id: 9, account: { login: "ana-gh" } }];
  w.gh.state.repos = { 9: [REPO()] };
  w.gh.requests.length = 0;
  assert.deepEqual(await w.pass(), { outcome: "done", loops: 1 });
  assert.deepEqual(w.gh.requests.map((r) => `${r.method} ${r.path}`), [
    "GET /repositories/101", // the cached token, revoked with its installation: 401
    "POST /app/installations/7/access_tokens", // asked again, on its own: 404
    "GET /repos/ana-gh/notes/installation", // which installation holds the repository now
    "POST /app/installations/9/access_tokens",
    "GET /repositories/101",
    "GET /repositories/101/branches/main", // the branch, for what GitHub has there that may be new
  ]);
  const lookup = w.gh.requests[2];
  assert.equal(lookup.headers.Authorization.replace(/^Bearer /, "").split(".").length, 3, "asked as the App, with its JWT");
  assert.equal(w.conn().installationId, 9);
  assert.equal(w.conn().state, "active");
  assert.equal(w.conn().reason, undefined);
  finished(w, "handbook");
  // The new installation's token is the one kept: the next pass asks for no token.
  w.gh.requests.length = 0;
  await w.pass();
  assert.deepEqual(w.gh.requests.map((r) => `${r.method} ${r.path}`), ["GET /repositories/101", "GET /repositories/101/branches/main"]);
});

test("a connection that never reached its installation finds the new one on its first pass, and marks its tree", async () => {
  const w = world();
  w.gh.state.installations = [{ id: 9, account: { login: "ana-gh" } }];
  w.gh.state.repos = { 9: [REPO()] };
  assert.deepEqual(await w.pass({ kick: { source: "webhook", ref: "101", type: "installation" } }), { outcome: "done", loops: 1 });
  assert.equal(w.conn().installationId, 9);
  finished(w, "handbook");
  markedTree(w, "handbook");
  outsideUntouched(w);
});

/** What Node's fetch rejects with, as the real transport would see it (Node 24). */
const redirected = () => new TypeError("fetch failed", { cause: new Error("unexpected redirect") });
const reset = () => new TypeError("fetch failed", { cause: Object.assign(new Error("other side closed"), { name: "SocketError", code: "UND_ERR_SOCKET" }) });
const timedOut = () => new DOMException("The operation was aborted due to timeout", "TimeoutError");

test("a repository no installation holds, whose old name GitHub redirects, or whose lookup the App is refused, pauses with app-removed", async () => {
  // The stored name is asked for as it is, each part encoded, so nothing in it can change the path.
  const w = world({ conn: { repoFullName: "ana-gh/no tes#1" } });
  w.gh.state.installations = [];
  assert.deepEqual(await w.pass(), { outcome: "done", loops: 1 });
  assert.deepEqual(w.gh.requests.map((r) => `${r.method} ${r.path}`), [
    "POST /app/installations/7/access_tokens",
    "GET /repos/ana-gh/no%20tes%231/installation",
  ]);
  assert.equal(w.conn().state, "paused");
  assert.equal(w.conn().reason, "app-removed");
  assert.equal(w.conn().installationId, 7, "the installation it knew stays");
  unmarkedBeneath(w, "handbook");
  // A repository renamed while the App was away answers its old name with a redirect, which the client never follows: a lasting answer.
  for (const [label, answer] of [["redirected", () => { throw redirected(); }], ["refused", 403]]) {
    const r = world();
    r.gh.state.installations = [];
    r.gh.state.fail["/repos/"] = answer;
    assert.deepEqual(await r.pass(), { outcome: "done", loops: 1 }, label);
    assert.equal(r.gh.requests.filter((q) => q.path === "/repos/ana-gh/notes/installation").length, 1, label);
    assert.equal(r.conn().state, "paused", label);
    assert.equal(r.conn().reason, "app-removed", label);
  }
});

test("a lookup GitHub didn't answer, reset, timed out or busy, is thrown for a retry, pausing nothing and letting the lease go", async () => {
  for (const [label, answer] of [["reset", () => { throw reset(); }], ["timed out", () => { throw timedOut(); }], ["busy", 502]]) {
    const w = world();
    w.gh.state.installations = [];
    w.gh.state.fail["/repos/"] = answer;
    await assert.rejects(w.pass(), (e) => e instanceof GithubError && !e.permanent, label);
    assert.equal(w.gh.requests.filter((q) => q.path === "/repos/ana-gh/notes/installation").length, 1, label);
    assert.equal(w.conn().state, "active", `${label}: nothing is paused`);
    assert.equal(w.conn().reason, undefined, label);
    assert.equal(w.conn().installationId, 7, label);
    assert.equal(w.conn().lease, undefined, `${label}: the lease is let go`);
    assert.equal(w.mapping("handbook").state, "marking", label);
  }
});

test("a token refused with 403, as for a suspended installation, looks nothing up and pauses with app-removed", async () => {
  const w = world();
  w.gh.state.fail["/app/installations/7/access_tokens"] = 403;
  assert.deepEqual(await w.pass(), { outcome: "done", loops: 1 });
  assert.deepEqual(w.gh.requests.map((r) => `${r.method} ${r.path}`), ["POST /app/installations/7/access_tokens"]);
  assert.equal(w.conn().reason, "app-removed");
});

test("a token refused with 422 and a repository GitHub no longer has each pause with repo-gone, and clear when it is back", async () => {
  const w = world();
  w.gh.state.tokenLife = 0; // nothing cached: every pass asks for a token
  w.gh.state.repos[7] = [];
  await w.pass();
  assert.equal(w.gh.requests.at(-1).path, "/app/installations/7/access_tokens");
  assert.equal(w.gh.requests.filter((r) => r.path === "/repositories/101").length, 0, "the token's 422 settled it");
  assert.equal(w.conn().reason, "repo-gone");
  assert.equal(w.mapping("handbook").state, "marking", "nothing is marked while the connection is paused");
  unmarkedBeneath(w, "handbook");
  w.gh.state.repos[7] = [REPO()];
  await w.pass();
  assert.equal(w.conn().state, "active");
  finished(w, "handbook");

  w.gh.state.fail["/repositories/101"] = 404;
  await w.pass();
  assert.equal(w.conn().reason, "repo-gone");
  delete w.gh.state.fail["/repositories/101"];
  await w.pass();
  assert.equal(w.conn().state, "active");
  assert.equal(w.conn().reason, undefined);
});

test("an archived repository pauses with archived, and clears when it is unarchived", async () => {
  const w = world();
  w.repo().archived = true;
  await w.pass();
  assert.equal(w.conn().state, "paused");
  assert.equal(w.conn().reason, "archived");
  w.repo().archived = false;
  await w.pass();
  assert.equal(w.conn().state, "active");
  finished(w, "handbook");
});

test("a mapping paused with nothing left to send says so on the branch's head, once, and a connection's own pause says nothing", async () => {
  const w = world();
  const head = "c".repeat(40);
  const tree = "d".repeat(40);
  Object.assign(w.gh.state, { branches: { 101: { main: { sha: head, tree } } }, trees: { [`101:${tree}`]: { tree: [] } }, commits: { [`101:${head}`]: { message: "Initial commit", tree, parents: [] } } });
  await w.pass();
  finished(w, "handbook");
  const statuses = () => w.gh.requests.filter((r) => r.method === "POST" && r.path.includes("/statuses/"));
  assert.deepEqual(statuses().map((r) => [r.path, r.json.state, r.json.description]), [[`/repositories/101/statuses/${head}`, "success", "Synced with Bikeshed"]]);
  w.store.get("folders/handbook").trashed = { at, by: "u-ana" };
  await w.pass();
  assert.deepEqual([w.mapping("handbook").state, w.mapping("handbook").reason], ["paused", "trashed"]);
  assert.deepEqual(statuses().slice(1).map((r) => [r.path, r.json.state, r.json.description, r.json.context]), [[`/repositories/101/statuses/${head}`, "error", "Bikeshed paused docs", "bikeshed/sync"]]);
  await w.pass();
  assert.equal(statuses().length, 2, "said once");
  // The connection paused for GitHub's sake: whatever its mappings say, nothing is told to a GitHub that may be refusing.
  w.repo().archived = true;
  w.store.get("folders/handbook").trashed = null;
  await w.pass();
  assert.deepEqual([w.conn().state, w.conn().reason], ["paused", "archived"]);
  assert.equal(statuses().length, 2);
});

test("a renamed repository is recorded, and its root folders show the new name", async () => {
  const w = world({ maps: ["handbook", "site"] });
  await w.pass();
  w.repo().full_name = "ana-gh/handbook";
  await w.pass();
  assert.equal(w.conn().repoFullName, "ana-gh/handbook");
  assert.equal(w.mark("folders/handbook").repo, "ana-gh/handbook");
  assert.equal(w.mark("folders/site").repo, "ana-gh/handbook");
});

test("the repository turning public pauses only the mappings whose folder is not public", async () => {
  const w = world({ maps: ["handbook", "site"] });
  w.repo().visibility = "public";
  w.repo().private = false;
  await w.pass();
  assert.equal(w.conn().visibility, "public");
  assert.equal(w.conn().private, false);
  assert.equal(w.conn().state, "active");
  assert.equal(w.mapping("handbook").state, "paused");
  assert.equal(w.mapping("handbook").reason, "visibility");
  assert.equal(w.mark("folders/handbook").reason, "visibility");
  assert.equal(w.mark("folders/handbook").visibility, "public", "the root shows what the repository became");
  unmarkedBeneath(w, "handbook");
  finished(w, "site");
  markedTree(w, "site", "connected", { visibility: "public" });
  // The folder made public, they are compatible again.
  w.store.get("folders/handbook").reach = [PUBLIC("handbook")];
  await w.pass();
  finished(w, "handbook");
  assert.equal(w.mark("folders/handbook").reason, undefined);
});

// --- Who owns each mapping --------------------------------------------------------

for (const [label, change] of [
  ["disabled", (w) => { w.users["u-ben"].disabled = true; }],
  ["no longer verified", (w) => { w.users["u-ben"].emailVerified = false; }],
  ["at another address, which doesn't own the folder", (w) => { w.users["u-ben"].email = "ben@elsewhere.example"; }],
  ["gone from Auth", (w) => { delete w.users["u-ben"]; }],
  ["no longer the folder's owner", (w) => { w.store.get("folders/ben-notes").ownerEmail = "cat@example.com"; }],
  ["no longer let in by the flag", () => { process.env.BIKESHED_GITHUB_SYNC = "superadmins"; process.env.BIKESHED_SUPERADMINS = "ana@example.com"; }],
]) {
  test(`an owner ${label} pauses only that owner's mapping, and the other owner's carries on`, async () => {
    const w = world({ maps: ["handbook", "ben"] });
    change(w);
    await w.pass();
    assert.equal(w.mapping("ben-notes").state, "paused");
    assert.equal(w.mapping("ben-notes").reason, "owner");
    assert.equal(w.mark("folders/ben-notes").reason, "owner");
    unmarkedBeneath(w, "ben");
    finished(w, "handbook");
    markedTree(w, "handbook");
  });
}

test("an owner made eligible again resumes on the next pass", async () => {
  const w = world({ maps: ["handbook", "ben"] });
  w.users["u-ben"].disabled = true;
  await w.pass();
  assert.equal(w.mapping("ben-notes").reason, "owner");
  w.users["u-ben"].disabled = false;
  await w.pass();
  finished(w, "ben-notes");
  markedTree(w, "ben");
});

test("the owner check follows the account: at a new address that owns the folder it carries on, and the mapping takes the address", async () => {
  // An account move: the same account, at the address Google now vouches for, owning what the old one did.
  const w = world({ maps: ["handbook", "ben"] });
  await w.pass();
  w.users["u-ben"].email = "Ben@New.Example";
  w.store.get("folders/ben-notes").ownerEmail = "ben@new.example";
  await w.pass();
  finished(w, "ben-notes");
  markedTree(w, "ben");
  assert.equal(w.mark("folders/ben-notes").reason, undefined);
  assert.equal(w.mapping("ben-notes").ownerEmail, "ben@new.example");
  assert.equal(w.mapping("handbook").ownerEmail, "ana@example.com", "nobody else's changes");
  // Before the folder follows, the new address owns nothing, and the mapping waits for it.
  w.users["u-ben"].email = "ben@newer.example";
  await w.pass();
  assert.equal(w.mapping("ben-notes").reason, "owner");
  assert.equal(w.mapping("ben-notes").ownerEmail, "ben@new.example", "an address that fails the check is never stored");
  w.store.get("folders/ben-notes").ownerEmail = "ben@newer.example";
  await w.pass();
  finished(w, "ben-notes");
  assert.equal(w.mapping("ben-notes").ownerEmail, "ben@newer.example");
});

// --- A connection that is gone ---------------------------------------------------

test("a kick for a connection that no longer exists clears its item's stale marker, and touches nothing else", async () => {
  const other = connectionId(202, "main");
  const { db, store } = fakeFirestore({
    "docs/stray": { ...doc("stray", "handbook"), sync: IN("handbook") },
    "folders/stray-f": { ...folder("stray-f", "Stray"), sync: IN("handbook") },
    "docs/theirs": { ...doc("theirs", "x"), sync: IN("x", other) },
    "docs/clean": doc("clean", "plain"),
  });
  const before = (path) => JSON.stringify(store.get(path));
  const keep = ["docs/theirs", "docs/clean"].map((p) => [p, before(p)]);
  setTransport(fakeGithub({}).transport);
  const pass = (source, ref) => withFakeAdmin({ db }, () => reconcile().runPass(db, C, { kick: { source, ref, type: "x" } }));
  assert.equal((await pass("doc", "stray")).outcome, "gone");
  assert.equal(Object.hasOwn(store.get("docs/stray"), "sync"), false);
  assert.equal((await pass("folder", "stray-f")).outcome, "gone");
  assert.equal(Object.hasOwn(store.get("folders/stray-f"), "sync"), false);
  assert.equal((await pass("doc", "theirs")).outcome, "gone");
  assert.equal((await pass("doc", "clean")).outcome, "gone");
  assert.equal((await pass("webhook", "101")).outcome, "gone");
  for (const [p, b] of keep) assert.equal(before(p), b, `${p} is left alone`);
  assert.deepEqual([...store.keys()].filter((p) => p.startsWith("githubConnections/")), [], "nothing was made for it");
});

// --- Managing a connection ------------------------------------------------------------

test("remove clears every marker, then deletes the mapping and its claim, and the connection goes with its last mapping", async () => {
  const w = world({ maps: ["handbook", "site"] });
  await w.pass();
  finished(w, "handbook");
  const r = await w.op({ op: "remove", folderId: "handbook" });
  assert.deepEqual(answer(r), { status: 200, body: { state: "removing" } });
  assert.equal(r.headers["cache-control"], "private, no-store");
  assert.equal(w.mark("folders/handbook").state, "removing", "the root says so at once");
  const k = w.store.get(w.kickPaths()[0]);
  assert.deepEqual([k.conn, k.source, k.ref, k.type], [C, "op", "101", "remove"]);
  await w.drain();
  cleared(w, "handbook");
  for (const path of Object.keys(MAPS.handbook.tree)) assert.ok(w.store.get(path).updatedAt.isEqual(at), `${path} reads as updated`);
  assert.equal(w.mapping("handbook"), undefined);
  assert.equal(w.claim("docs"), undefined);
  assert.ok(w.conn(), "the connection stays while it has a mapping");
  markedTree(w, "site");
  outsideUntouched(w);

  assert.equal((await w.op({ op: "remove", folderId: "site" })).status, 200);
  await w.drain();
  cleared(w, "site");
  assert.equal(w.claim("site"), undefined);
  assert.deepEqual([...w.store.keys()].filter((p) => p.startsWith("githubConnections/") || p.startsWith("githubPaths/")), [], "nothing of the connection is left");
  outsideUntouched(w);
});

test("a removal clears only its own connection's markers, so a folder connected again elsewhere keeps the new one", async () => {
  // Handbook was connected to the release branch after its main mapping's root marker was cleared, and a retried removal walks it again.
  const w = world({
    states: { handbook: "removing" },
    seed: {
      "folders/handbook": folder("handbook", "Handbook", { sync: ROOT("handbook", "docs", "marking", B) }),
      "folders/guides": folder("guides", "Guides", { ...under("handbook", ["handbook"]), sync: IN("handbook") }),
      "folders/policies": folder("policies", "Policies", { ...under("guides", ["handbook", "guides"]), sync: IN("handbook", B) }),
      "docs/d3": { ...doc("d3", "guides"), sync: IN("handbook") },
      "docs/d4": { ...doc("d4", "policies"), sync: IN("handbook", B) },
    },
  });
  await w.pass();
  assert.deepEqual(w.mark("folders/handbook"), ROOT("handbook", "docs", "marking", B), "the other connection's root marker stays");
  assert.deepEqual(w.mark("folders/policies"), IN("handbook", B));
  assert.deepEqual(w.mark("docs/d4"), IN("handbook", B));
  assert.equal(w.mark("folders/guides"), "absent", "this connection's own stale markers go");
  assert.equal(w.mark("docs/d3"), "absent");
  assert.equal(w.mapping("handbook"), undefined);
  assert.equal(w.conn(), undefined);
});

test("a removal goes ahead while retryAt lies ahead, asks GitHub nothing, and the connection goes with its last mapping", async () => {
  const w = world();
  await w.pass();
  assert.equal((await w.op({ op: "remove", folderId: "handbook" })).status, 200);
  w.store.get(CONN).retryAt = Timestamp.fromMillis(Date.now() + 60 * 60 * 1000);
  const asked = w.gh.requests.length;
  assert.equal((await w.pass()).outcome, "done");
  assert.equal(w.gh.requests.length, asked, "GitHub was asked nothing");
  cleared(w, "handbook");
  assert.equal(w.mapping("handbook"), undefined);
  assert.equal(w.claim("docs"), undefined);
  assert.equal(w.conn(), undefined);
});

test("with other mappings left, a removal behind retryAt is done and the pass is still thrown, keeping the wait it found", async () => {
  const w = world({ maps: ["handbook", "site"] });
  await w.pass();
  assert.equal((await w.op({ op: "remove", folderId: "handbook" })).status, 200);
  const retryAt = Timestamp.fromMillis(Date.now() + 60 * 60 * 1000);
  w.store.get(CONN).retryAt = retryAt;
  const asked = w.gh.requests.length;
  await assert.rejects(w.pass(), (e) => e.name === "GithubError" && e.permanent === false && e.retryAfter > 3000);
  assert.equal(w.gh.requests.length, asked, "GitHub was asked nothing");
  cleared(w, "handbook");
  assert.equal(w.mapping("handbook"), undefined);
  markedTree(w, "site");
  assert.ok(w.conn().retryAt.isEqual(retryAt), "the wait is not lengthened by the pass that waited");
  assert.equal(w.conn().lease, undefined);
});

test("a removal under a connection paused for GitHub's sake reads as being removed, not as the pause, and goes ahead", async () => {
  const w = world({ maps: ["handbook", "site"] });
  await w.pass();
  w.gh.state.installations = [];
  await w.pass();
  assert.equal(w.conn().reason, "app-removed");
  assert.deepEqual(w.mark("folders/handbook"), ROOT("handbook", "docs", "paused", C, { reason: "app-removed" }));
  // repo-gone's own words tell the person to remove it; once they have, the row must not go on saying to choose Sync now.
  assert.deepEqual(answer(await w.op({ op: "remove", folderId: "handbook" })), { status: 200, body: { state: "removing" } });
  assert.deepEqual(w.mark("folders/handbook"), ROOT("handbook", "docs", "removing"), "the root says it is being removed, with no reason");
  assert.deepEqual((await w.op({ op: "status", folderId: "handbook" })).body.mappings, [
    { folderId: "handbook", name: "Handbook", path: "docs", state: "removing", attention: [], attentionCount: 0 },
    { folderId: "site", name: "Site", path: "site", state: "paused", reason: "app-removed", attention: [], attentionCount: 0 },
  ], "the other mapping still shows the connection's pause");
  assert.deepEqual(reconcile().effectiveState({ state: "paused", reason: "repo-gone" }, { state: "removing" }), { state: "removing" });
  await w.drain();
  cleared(w, "handbook");
  assert.equal(w.mapping("handbook"), undefined);
  assert.equal(w.claim("docs"), undefined);
});

test("pause and resume: pausing is the owner's, and resume goes back to where marking was", async () => {
  const w = world();
  assert.deepEqual(answer(await w.op({ op: "pause", folderId: "handbook" })), { status: 200, body: { state: "paused", reason: "by-owner" } });
  assert.deepEqual(w.mark("folders/handbook"), ROOT("handbook", "docs", "paused", C, { reason: "by-owner" }));
  assert.deepEqual(w.kickPaths(), [], "pausing asks for no pass");
  await w.pass();
  assert.equal(w.mapping("handbook").reason, "by-owner", "no pass clears it");
  unmarkedBeneath(w, "handbook");
  assert.deepEqual(answer(await w.op({ op: "resume", folderId: "handbook" })), { status: 200, body: { state: "marking" } });
  await w.drain();
  finished(w, "handbook");
  markedTree(w, "handbook");
  // Marked once, a pause resumes to connected.
  await w.op({ op: "pause", folderId: "handbook" });
  assert.deepEqual(answer(await w.op({ op: "resume", folderId: "handbook" })), { status: 200, body: { state: "connected" } });
});

const PAUSED_WORDS = "This folder's sync is paused by Bikeshed. Choose Sync now once its cause is put right.";

test("resume does not clear a pause the system made, and answers with its code", async () => {
  const w = world();
  w.store.get("folders/handbook").trashed = { at, by: "u-ana" };
  await w.pass();
  assert.equal(w.mapping("handbook").reason, "trashed");
  assert.deepEqual(answer(await w.op({ op: "resume", folderId: "handbook" })), { status: 409, body: { error: PAUSED_WORDS, reason: "trashed" } });
  assert.equal(w.mapping("handbook").reason, "trashed");

  // A connection's pause is the system's too, and has its own code.
  w.store.get("folders/handbook").trashed = null;
  w.repo().archived = true;
  await w.pass();
  await w.op({ op: "pause", folderId: "handbook" });
  assert.deepEqual(answer(await w.op({ op: "resume", folderId: "handbook" })), { status: 409, body: { error: PAUSED_WORDS, reason: "archived" } });
  assert.equal(w.mapping("handbook").reason, "by-owner", "nothing changed");
});

test("every pause code comes back as the reason, and no 409 body names a repository", async () => {
  const codes = ["flag-off", "app-removed", "repo-gone", "archived", "protected", "write-refused", "tree-too-large", "visibility", "trashed", "owner"];
  for (const code of codes) {
    for (const where of ["mapping", "connection"]) {
      const w = world(where === "mapping" ? { states: { handbook: "paused" } } : { conn: { state: "paused", reason: code } });
      if (where === "mapping") w.store.get(`${CONN}/mappings/handbook`).reason = code;
      const r = answer(await w.op({ op: "resume", folderId: "handbook" }));
      assert.deepEqual(r, { status: 409, body: { error: PAUSED_WORDS, reason: code } }, `${where} ${code}`);
      assert.ok(!JSON.stringify(r.body).includes("ana-gh"), `${where} ${code}: no repository in it`);
    }
  }
});

test("sync now walks a connected tree again and repairs a marker that went missing", async () => {
  const w = world();
  await w.pass();
  delete w.store.get("docs/d3").sync;
  w.store.set("folders/new", folder("new", "New", under("policies", ["handbook", "guides", "policies"])));
  assert.deepEqual(answer(await w.op({ op: "syncNow", folderId: "handbook" })), { status: 200, body: { state: "connected" } });
  const k = w.store.get(w.kickPaths()[0]);
  assert.deepEqual([k.source, k.type], ["op", "syncNow"]);
  await w.drain();
  assert.deepEqual(w.mark("docs/d3"), IN("handbook"));
  assert.deepEqual(w.mark("folders/new"), IN("handbook"));
  finished(w, "handbook");
  // A kick of any other kind leaves a connected tree alone.
  delete w.store.get("docs/d3").sync;
  await w.poke("doc", "version.published", "d1");
  await w.drain();
  assert.equal(w.mark("docs/d3"), "absent");
});

test("sync now starts a pass while a pause the system made holds, so a cause put right clears at once", async () => {
  const w = world();
  w.store.get("folders/handbook").trashed = { at, by: "u-ana" };
  await w.pass();
  assert.equal(w.mapping("handbook").reason, "trashed");
  // Restored with nothing to kick a pass, as a fix made elsewhere is.
  w.store.get("folders/handbook").trashed = null;
  assert.deepEqual(answer(await w.op({ op: "syncNow", folderId: "handbook" })), { status: 200, body: { state: "paused", reason: "trashed" } });
  assert.equal(w.kickPaths().length, 1);
  const k = w.store.get(w.kickPaths()[0]);
  assert.deepEqual([k.conn, k.source, k.type], [C, "op", "syncNow"]);
  await w.drain();
  finished(w, "handbook");
  markedTree(w, "handbook");

  // The connection's own pause, the same way.
  w.repo().archived = true;
  await w.pass();
  assert.equal(w.conn().reason, "archived");
  w.repo().archived = false;
  assert.deepEqual(answer(await w.op({ op: "syncNow", folderId: "handbook" })), { status: 200, body: { state: "paused", reason: "archived" } });
  await w.drain();
  assert.equal(w.conn().state, "active");
  assert.equal(w.mark("folders/handbook").reason, undefined);
  finished(w, "handbook");
});

test("disconnect removes every mapping of the connection the caller owns, and nobody else's", async () => {
  const w = world({ maps: ["handbook", "site", "ben"] });
  await w.pass();
  const r = await w.op({ op: "disconnect", folderId: "site" });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { mappings: [{ folderId: "handbook", state: "removing" }, { folderId: "site", state: "removing" }] });
  await w.drain();
  cleared(w, "handbook");
  cleared(w, "site");
  finished(w, "ben-notes");
  markedTree(w, "ben");
  assert.ok(w.conn(), "Ben's mapping keeps the connection");
});

test("each managing op is refused to anyone who neither connected the folder nor owns it: 403 to a reader, 404 to anyone else", async () => {
  const w = world({ maps: ["handbook", "ben"], seed: {} });
  await w.pass();
  // Ben reads Handbook; Cat reads nothing.
  w.store.get("folders/handbook").members.push("ben@example.com");
  const before = w.snapshot();
  for (const op of ["pause", "resume", "remove", "syncNow", "disconnect"]) {
    assert.deepEqual(answer(await w.op({ op, folderId: "handbook" }, "ben-id")), { status: 403, body: undefined }, `${op}: a reader`);
    assert.deepEqual(answer(await w.op({ op, folderId: "handbook" }, "cat-id")), { status: 404, body: undefined }, `${op}: a stranger`);
    assert.deepEqual(answer(await w.op({ op, folderId: "plain" })), { status: 404, body: undefined }, `${op}: a folder that is not synced`);
    assert.deepEqual(answer(await w.op({ op, folderId: "nope" })), { status: 404, body: undefined }, `${op}: no folder`);
  }
  assert.equal(w.snapshot(), before, "nothing was written");
});

test("another account can't call either op", async () => {
  const w = world({ maps: ["handbook"], seed: {} });
  await w.pass();
  Object.assign(w.mapping("handbook"), { state: "paused", reason: "deletes", deletes: { count: 6, head: "c".repeat(40), at, items: [] } });
  // Ben reads Handbook; Cat reads nothing.
  w.store.get("folders/handbook").members.push("ben@example.com");
  const before = w.snapshot();
  for (const op of ["applyDeletes", "putBack"]) {
    assert.deepEqual(answer(await w.op({ op, folderId: "handbook" }, "ben-id")), { status: 403, body: undefined }, `${op}: a reader`);
    assert.deepEqual(answer(await w.op({ op, folderId: "handbook" }, "cat-id")), { status: 404, body: undefined }, `${op}: a stranger`);
  }
  assert.equal(w.snapshot(), before, "nothing was written, and no pass was asked for");
});

/** Ben's folder, now Cat's: she owns it, and Ben still reads it. */
const toCat = (w) => Object.assign(w.store.get("folders/ben-notes"), { ownerUid: "u-cat", ownerEmail: "cat@example.com", members: ["ben@example.com", "cat@example.com"] });

test("a folder that now belongs to another account pauses with owner, and its new owner manages the mapping and can remove it", async () => {
  const w = world({ maps: ["handbook", "ben"] });
  await w.pass();
  toCat(w);
  await w.pass();
  assert.equal(w.mapping("ben-notes").reason, "owner");
  // Cat is told it is hers to manage, and is listed only what she manages.
  assert.deepEqual(answer(await w.op({ op: "status", folderId: "ben-notes" }, "cat-id")), {
    status: 200,
    body: {
      repoFullName: "ana-gh/notes", branch: "main", path: "ben", state: "paused", reason: "owner", owner: true,
      mappings: [{ folderId: "ben-notes", name: "Ben's notes", path: "ben", state: "paused", reason: "owner", attention: [], attentionCount: 0 }],
    },
  });
  // Sync now, pause and resume act for her too, and a pass still finds that Ben, who connected it, can't sync it.
  assert.equal((await w.op({ op: "syncNow", folderId: "ben-notes" }, "cat-id")).status, 200);
  await w.drain();
  assert.equal(w.mapping("ben-notes").reason, "owner");
  assert.deepEqual(answer(await w.op({ op: "pause", folderId: "ben-notes" }, "cat-id")), { status: 200, body: { state: "paused", reason: "by-owner" } });
  assert.deepEqual(answer(await w.op({ op: "resume", folderId: "ben-notes" }, "cat-id")), { status: 200, body: { state: "connected" } });
  await w.drain();
  assert.equal(w.mapping("ben-notes").reason, "owner");
  assert.equal(w.mapping("ben-notes").ownerUid, "u-ben", "managing it is not taking it over");
  // She removes it: the tree is unmarked, and the records go.
  assert.deepEqual(answer(await w.op({ op: "remove", folderId: "ben-notes" }, "cat-id")), { status: 200, body: { state: "removing" } });
  await w.drain();
  cleared(w, "ben");
  assert.equal(w.mapping("ben-notes"), undefined);
  assert.equal(w.claim("ben"), undefined);
  finished(w, "handbook");
  markedTree(w, "handbook");
  outsideUntouched(w);
});

test("disconnect by a folder's new owner removes the mappings she manages, and nobody else's", async () => {
  const w = world({ maps: ["handbook", "site", "ben"] });
  await w.pass();
  toCat(w);
  const r = await w.op({ op: "disconnect", folderId: "ben-notes" }, "cat-id");
  assert.deepEqual(answer(r), { status: 200, body: { mappings: [{ folderId: "ben-notes", state: "removing" }] } });
  await w.drain();
  cleared(w, "ben");
  finished(w, "handbook");
  finished(w, "site");
  assert.ok(w.conn(), "Ana's mappings keep the connection");
});

test("status gives each mapping's arriving count, and its root's marker says it, while none arriving says nothing", async () => {
  const w = world({ maps: ["handbook", "site"] });
  await w.pass();
  assert.equal(Object.hasOwn((await w.op({ op: "status", folderId: "handbook" })).body.mappings[0], "arriving"), false);
  w.mapping("handbook").arriving = 7;
  await w.pass();
  const lines = (await w.op({ op: "status", folderId: "handbook" })).body.mappings;
  assert.equal(lines.find((l) => l.folderId === "handbook").arriving, 7);
  assert.equal(Object.hasOwn(lines.find((l) => l.folderId === "site"), "arriving"), false);
  assert.equal(w.mark("folders/handbook").arriving, 7, "its root's marker says it for the folder's header");
  delete w.mapping("handbook").arriving;
  await w.pass();
  assert.equal(Object.hasOwn(w.mark("folders/handbook"), "arriving"), false, "and stops when none is left");
});

test("status answers a reader of the tree, and lists only the caller's own mappings to an owner", async () => {
  const w = world({ maps: ["handbook", "site", "ben"] });
  await w.pass();
  w.store.get("folders/handbook").members.push("ben@example.com");
  w.store.get("folders/guides").members.push("ben@example.com", "cat@example.com");
  const mine = await w.op({ op: "status", folderId: "guides" });
  assert.deepEqual(answer(mine), {
    status: 200,
    body: {
      repoFullName: "ana-gh/notes", branch: "main", path: "docs", state: "connected", owner: true,
      mappings: [
        { folderId: "handbook", name: "Handbook", path: "docs", state: "connected", attention: [], attentionCount: 0 },
        { folderId: "site", name: "Site", path: "site", state: "connected", attention: [], attentionCount: 0 },
      ],
    },
  });
  assert.deepEqual(answer(await w.op({ op: "status", folderId: "handbook" }, "ben-id")), {
    status: 200,
    body: { repoFullName: "ana-gh/notes", branch: "main", path: "docs", state: "connected" },
  }, "a reader sees the mapping, and no list");
  const bens = await w.op({ op: "status", folderId: "ben-notes" }, "ben-id");
  assert.deepEqual(bens.body.mappings, [{ folderId: "ben-notes", name: "Ben's notes", path: "ben", state: "connected", attention: [], attentionCount: 0 }], "never another owner's mapping");
  // Cat reads Guides alone, not Handbook above it: a reader of a synced folder is told where it syncs, and given no list.
  assert.deepEqual(answer(await w.op({ op: "status", folderId: "guides" }, "cat-id")), {
    status: 200,
    body: { repoFullName: "ana-gh/notes", branch: "main", path: "docs", state: "connected" },
  });
  assert.deepEqual(answer(await w.op({ op: "status", folderId: "handbook" }, "cat-id")), { status: 404, body: undefined });
  assert.deepEqual(answer(await w.op({ op: "status", folderId: "plain" })), { status: 404, body: undefined });
  // A connection's pause is what everyone is told.
  w.repo().archived = true;
  await w.pass();
  assert.deepEqual((await w.op({ op: "status", folderId: "handbook" }, "ben-id")).body, {
    repoFullName: "ana-gh/notes", branch: "main", path: "docs", state: "paused", reason: "archived",
  });
});

test("status gives a manager each mapping's capped attention list and exact count, and a reader neither", async () => {
  const w = world({ maps: ["handbook"] });
  await w.pass();
  const list = [{ docId: "d1", state: "refused", reason: "credential", path: "docs/d1", detail: ["docs/d1/AGENTS.md"] }];
  Object.assign(w.store.get(`${CONN}/mappings/handbook`), { attention: list, rollup: { count: 60, folders: {} } });
  w.store.get("folders/handbook").members.push("ben@example.com");
  const mine = (await w.op({ op: "status", folderId: "handbook" })).body;
  assert.deepEqual(mine.mappings[0].attention, list);
  assert.equal(mine.mappings[0].attentionCount, 60, "the count is the rollup's, not the list's length");
  const reader = (await w.op({ op: "status", folderId: "handbook" }, "ben-id")).body;
  assert.deepEqual(Object.keys(reader).sort(), ["branch", "path", "repoFullName", "state"], "a reader gets no list, no count and no owner");
  assert.ok(!JSON.stringify(reader).includes("attention"));
});

test("a connector who gave the folder away manages it only while they can still read it", async () => {
  // Ben connected his folder, then it became Cat's. He still reads it, so he still manages it; Ana's own mapping is on the same connection.
  const w = world({ maps: ["handbook", "ben"] });
  await w.pass();
  toCat(w);
  const bens = await w.op({ op: "status", folderId: "ben-notes" }, "ben-id");
  assert.equal(bens.body.owner, true, "he reads it, so he still manages it");
  assert.deepEqual(bens.body.mappings.map((m) => m.folderId), ["ben-notes"]);

  // Cat takes his access away: he can't read it, and no longer manages it.
  w.store.get("folders/ben-notes").members = ["cat@example.com"];
  // Ben is also the connector of a second mapping on the connection, one he owns still.
  w.store.set(`${CONN}/mappings/ben-own`, mapping("ben", "ben-own", "connected"));
  w.store.set("folders/ben-own", folder("ben-own", "Ben's own", { sync: ROOT("ben-own", "ben-own", "connected") }, "ben"));
  const lost = await w.op({ op: "status", folderId: "ben-own" }, "ben-id");
  assert.deepEqual(lost.body.mappings.map((m) => m.folderId), ["ben-own"], "managedOn no longer lists the folder he can't read");
  const before = w.mapping("ben-notes").state;
  const r = await w.op({ op: "disconnect", folderId: "ben-own" }, "ben-id");
  assert.deepEqual(answer(r), { status: 200, body: { mappings: [{ folderId: "ben-own", state: "removing" }] } });
  assert.equal(w.mapping("ben-notes").state, before, "disconnect left the folder he gave away alone");
  assert.deepEqual(answer(await w.op({ op: "pause", folderId: "ben-notes" }, "ben-id")), { status: 404, body: undefined });
});

// --- The trigger ------------------------------------------------------------------

test("githubReconcile runs a pass for the kick that made it", async () => {
  const w = world();
  await kicks.kick(w.db, "connect-state", { conn: C, source: "connect", ref: "101", type: "connect", at: Timestamp.now() });
  const [path] = w.kickPaths();
  await w.run(() => http.githubReconcile.run({ id: "e1", params: { id: path.split("/")[1] }, data: { data: () => w.store.get(path) } }));
  markedTree(w, "handbook");
  finished(w, "handbook");
});

/** The connect kick, delivered to githubReconcile under a given event id. */
async function deliverer(w) {
  await kicks.kick(w.db, "connect-state", { conn: C, source: "connect", ref: "101", type: "connect", at: Timestamp.now() });
  const [path] = w.kickPaths();
  return (id) => w.run(() => http.githubReconcile.run({ id, params: { id: path.split("/")[1] }, data: { data: () => w.store.get(path) } }));
}

test("a retry of an event takes the lease once its crashed attempt's lease has expired", async () => {
  const w = world({ conn: { lease: { holder: "e1", run: "old", until: Timestamp.fromMillis(Date.now() - 1) } } });
  const deliver = await deliverer(w);
  await deliver("e1");
  markedTree(w, "handbook");
  finished(w, "handbook");
  assert.equal(w.conn().lease, undefined);
  assert.equal(w.conn().dirty, undefined);
});

test("a second attempt for the same event, while the first's lease is live, throws for a retry and touches nothing", async () => {
  const w = world({ conn: { lease: { holder: "e1", run: "other", until: Timestamp.fromMillis(Date.now() + 5 * 60_000) } } });
  const deliver = await deliverer(w);
  const lease = JSON.stringify(w.conn().lease);
  const before = w.state();
  await assert.rejects(deliver("e1"), (e) => e.name === "LeaseHeldElsewhere");
  assert.equal(JSON.stringify(w.conn().lease), lease, "the lease is untouched");
  assert.equal(w.state(), before, "nothing is marked or written");
  assert.equal(w.gh.requests.length, 0);
});

test("a live lease of another event's sets dirty and returns", async () => {
  const w = world({ conn: { lease: { holder: "e1", run: "other", until: Timestamp.fromMillis(Date.now() + 5 * 60_000) } } });
  const deliver = await deliverer(w);
  await deliver("e2");
  assert.equal(w.conn().dirty, true);
  assert.equal(w.conn().lease.holder, "e1");
  unmarkedBeneath(w, "handbook");
});

test("a retry whose earlier attempt already handed over hands over again, under a continuation of its own", async () => {
  const w = world();
  // The first attempt for event e1 runs out of time and hands over, then dies before it can return: the platform delivers e1 again.
  assert.equal((await w.pass({ holder: "e1", deadlineMs: 0 })).outcome, "continued");
  assert.equal(w.kickPaths().length, 1);
  assert.equal((await w.pass({ holder: "e1", deadlineMs: 0 })).outcome, "continued", "the retry's continuation does not collide with the first's");
  assert.equal(w.kickPaths().length, 2);
  for (const k of w.kickPaths().map((p) => w.store.get(p))) assert.equal(k.source, "continue");
  assert.equal(w.conn().lease, undefined);
});

for (const [label, gone] of [
  ["deleted forever", (w) => w.store.set("folders/handbook", { purgedAt: at, purgePending: true })],
  ["missing", (w) => w.store.delete("folders/handbook")],
]) {
  test(`a mapping its owner paused, whose folder is ${label}, is removed with its claim and the connection`, async () => {
    const w = world({ states: { handbook: "paused" } });
    w.mapping("handbook").reason = "by-owner";
    gone(w);
    await w.pass();
    assert.equal(w.mapping("handbook"), undefined);
    assert.equal(w.claim("docs"), undefined);
    assert.equal(w.conn(), undefined);
  });
}

test("a mapping whose folder is gone is cleaned up while its connection is paused for GitHub's sake", async () => {
  const w = world({ maps: ["handbook", "site"] });
  await w.pass();
  w.gh.state.installations = [];
  w.store.delete("folders/site");
  await w.pass();
  assert.equal(w.conn().reason, "app-removed", "the connection stays paused");
  assert.equal(w.mapping("site"), undefined);
  assert.equal(w.claim("site"), undefined);
  finished(w, "handbook");
  // The last mapping gone the same way takes the connection with it.
  w.store.delete("folders/handbook");
  await w.pass();
  assert.equal(w.mapping("handbook"), undefined);
  assert.equal(w.claim("docs"), undefined);
  assert.equal(w.conn(), undefined);
  assert.deepEqual([...w.store.keys()].filter((p) => p.startsWith("githubConnections/") || p.startsWith("githubPaths/")), []);
});

test("with no private key, a pass says GitHub is not configured and changes nothing", async () => {
  const w = world();
  process.env.GITHUB_APP_PRIVATE_KEY = " ";
  const before = w.snapshot();
  const logged = [];
  const warn = console.warn;
  console.warn = (...a) => logged.push(a.join(" "));
  try {
    assert.deepEqual(await w.pass(), { outcome: "not-configured", loops: 0 });
  } finally {
    console.warn = warn;
  }
  assert.deepEqual(logged, ["[github] not configured"]);
  assert.equal(w.snapshot(), before);
  assert.equal(w.gh.requests.length, 0);
});
