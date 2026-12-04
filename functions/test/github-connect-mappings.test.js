// SPDX-License-Identifier: Apache-2.0
// Connecting folders to a branch: one claim per repository path, never nested on either side, decided in one transaction (SPEC §27).

const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { generateKeyPairSync } = require("node:crypto");
const { Timestamp } = require("firebase-admin/firestore");
const { fakeFirestore, withFakeAdmin, invoke } = require("./fakes.js");
const { fakeGithub } = require("./github-fake.js");
const { setTransport } = require("../lib/lib/github/client.js");
const { connectionId, pathId, kickId } = require("../lib/lib/github/ids.js");
const http = require("../lib/index.js");

const ENV = {
  BIKESHED_GITHUB_SYNC: "everyone",
  BIKESHED_GITHUB_APP_ID: "1",
  BIKESHED_GITHUB_CLIENT_ID: "Iv1.client",
  BIKESHED_GITHUB_APP_SLUG: "bikeshed-test",
  GITHUB_WEBHOOK_SECRET: "hook",
  // Connecting asks for an installation token, so the App's JWT is really signed.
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

const ANA = { uid: "u-ana", email: "ana@example.com", email_verified: true };
const BEN = { uid: "u-ben", email: "ben@example.com", email_verified: true };
const idTokens = { "ana-id": ANA, "ben-id": BEN };

const at = Timestamp.fromMillis(1);
const grants = { viewers: [], suggesters: [], editors: [], approvers: [] };
const owned = (who) => ({
  ownerUid: `u-${who}`, ownerEmail: `${who}@example.com`, ...grants,
  members: [`${who}@example.com`], suggesterMembers: [`${who}@example.com`], editorMembers: [`${who}@example.com`], approverMembers: [`${who}@example.com`],
});
const folder = (id, name, extra = {}, who = "ana") => ({
  folderId: id, name, ...owned(who), parentId: null, ancestors: [], depth: 0, reach: [], createdAt: at, updatedAt: at, ...extra,
});
const under = (parent, ancestors) => ({ parentId: parent, ancestors, depth: ancestors.length });
const PUBLIC = (id) => ({ folderId: id, visibility: "public", expiresAt: null });

const FOLDERS = {
  "folders/handbook": folder("handbook", "Handbook"),
  "folders/guides": folder("guides", "Guides"),
  "folders/policies": folder("policies", "Policies", under("guides", ["guides"])),
  "folders/forms": folder("forms", "Forms", { kind: "template" }),
  "folders/site": folder("site", "Site", { visibility: "public", reach: [PUBLIC("site")] }),
  "folders/site-news": folder("site-news", "News", { ...under("site", ["site"]), reach: [PUBLIC("site")] }),
  "folders/teaser": folder("teaser", "Teaser", { visibility: "unlisted", linkToken: "k".repeat(22), reach: [{ folderId: "teaser", visibility: "unlisted", keyHash: "h", expiresAt: null }] }),
  "folders/lapsed": folder("lapsed", "Lapsed", { visibility: "public", reach: [{ folderId: "lapsed", visibility: "public", expiresAt: 1000 }] }),
  "folders/shared": folder("shared", "Shared", { members: ["ana@example.com", "ben@example.com"] }),
  "folders/binned": folder("binned", "Binned", { trashed: { at, by: "u-ana" } }),
  "folders/builtin": folder("builtin", "Built in", { platform: true }),
  "folders/builtin-sub": folder("builtin-sub", "Career", under("builtin", ["builtin"])),
  "folders/synced": folder("synced", "Synced", { sync: { root: "synced", conn: "c-other", isRoot: true, state: "connected" } }),
  "folders/synced-child": folder("synced-child", "Child", { ...under("synced", ["synced"]), sync: { root: "synced", conn: "c-other" } }),
  // Its own marker missed (the reconciler repairs that); its ancestor's still refuses it.
  "folders/synced-unmarked": folder("synced-unmarked", "Unmarked", under("synced-child", ["synced", "synced-child"])),
  "folders/holder": folder("holder", "Holder"),
  "folders/holder-inner": folder("holder-inner", "Inner", { ...under("holder", ["holder"]), sync: { root: "holder-inner", conn: "c-x", isRoot: true } }),
  "folders/ben-notes": folder("ben-notes", "Ben's notes", {}, "ben"),
};

const REPO = {
  notes: { id: 101, fullName: "ana-gh/notes", private: true, visibility: "private", defaultBranch: "main", installationId: 7 },
  handbook: { id: 201, fullName: "acme/handbook", private: true, visibility: "private", defaultBranch: "main", installationId: 8 },
  site: { id: 202, fullName: "acme/site", private: false, visibility: "public", defaultBranch: "main", installationId: 8 },
  intranet: { id: 203, fullName: "acme/intranet", private: true, visibility: "internal", defaultBranch: "main", installationId: 8 },
};
const raw = (r) => ({ id: r.id, full_name: r.fullName, private: r.private, visibility: r.visibility, default_branch: r.defaultBranch, permissions: { push: true } });

/** A state, as `start` makes one: 43 base64url characters. */
const STATE = (c) => c.repeat(43);
const ANA_LINK = STATE("a");
const ANA_LINK2 = STATE("b");
const BEN_LINK = STATE("c");
const link = (uid, login, githubUserId, repos, extra = {}) => ({
  uid, folderId: "handbook", createdAt: Timestamp.fromMillis(Date.now()), expireAt: Timestamp.fromMillis(Date.now() + 30 * 60 * 1000),
  claimedAt: at, verified: { githubUserId, login, repos }, ...extra,
});
const LINKS = () => ({
  [`githubLinks/${ANA_LINK}`]: link("u-ana", "ana-gh", 4242, [REPO.notes, REPO.handbook, REPO.site, REPO.intranet]),
  [`githubLinks/${ANA_LINK2}`]: link("u-ana", "ana-gh", 4242, [REPO.notes, REPO.handbook, REPO.site, REPO.intranet]),
  [`githubLinks/${BEN_LINK}`]: link("u-ben", "ben-gh", 5151, [REPO.handbook]),
});

const blob = (path) => ({ path, type: "blob", sha: "b" });
const dir = (path) => ({ path, type: "tree", sha: "d" });
const GITHUB = () => ({
  installations: [{ id: 7 }, { id: 8 }],
  repos: { 7: [raw(REPO.notes)], 8: [raw(REPO.handbook), raw(REPO.site), raw(REPO.intranet)] },
  branches: {
    101: { main: { sha: "c101", tree: "t101" }, "release/1.0": { sha: "c101r", tree: "t101" }, dots: { sha: "c101d", tree: "t101d" } },
    201: { main: { sha: "c201", tree: "t201" } },
    202: { main: { sha: "c202", tree: "t202" } },
    203: { main: { sha: "c203", tree: "t203" } },
  },
  trees: {
    "101:t101": {
      tree: [
        blob("LICENSE"), blob(".gitignore"), blob("README.md"),
        dir("docs"), dir("docs/handbook"), blob("docs/handbook/LICENSE"), blob("docs/handbook/logo.png"),
        dir("docs/guides"), blob("docs/guides/.gitkeep"),
        dir("docs-private"), blob("docs-private/notes.md"),
        dir("a"), dir("a/b"), blob("a/b/notes.md"),
        dir("upper"), blob("upper/README.MD"),
        dir("pages"), blob("pages/index.html"), dir("old"), blob("old/page.HTM"), dir("long"), blob("long/x.markdown"),
        // A folder named like a page is not one.
        dir("shelf.md"), blob("shelf.md/cover.png"),
      ],
    },
    // Pages under a dot-folder are sync's to leave alone, so they block nothing.
    "101:t101d": {
      tree: [
        blob("LICENSE"), dir(".github"), blob(".github/pull_request_template.md"), dir(".vscode"), blob(".vscode/notes.md"),
        dir("docs"), blob("docs/guide.png"), dir("docs/.drafts"), blob("docs/.drafts/plan.md"), blob("docs/.notes.md"),
      ],
    },
    "201:t201": { tree: [blob("LICENSE"), dir("docs"), dir("docs/a"), blob("docs/a/diagram.svg")] },
    "202:t202": { tree: [blob("LICENSE")] },
    "203:t203": { tree: [blob("LICENSE")] },
  },
});

function world({ seed = {}, github = GITHUB(), trackQueries = true, kicks = true } = {}) {
  const { db, store } = fakeFirestore({ ...FOLDERS, ...LINKS(), ...seed }, { trackQueries });
  const attempts = { n: 0 };
  let gate = null;
  // Counts each run of a transaction's body, so a race can prove it raced.
  // With a gate, the next two runs both finish reading before either may
  // commit, and the one that writes the gate's folder then waits for the
  // other to commit: the test chooses who wins, and both read first.
  const runTransaction = (fn, o) => db.runTransaction(async (tx) => {
    attempts.n += 1;
    const seat = !!gate && gate.seats > 0;
    if (seat) gate.seats -= 1;
    const wrote = new Set();
    const spy = new Proxy(tx, {
      get: (t, p) => (["create", "set", "update", "delete"].includes(p) ? (ref, ...a) => (wrote.add(ref.path), t[p](ref, ...a)) : t[p]),
    });
    let arrived = false;
    const arrive = () => {
      if (seat && !arrived) (arrived = true), gate.arrive();
    };
    let held = false;
    try {
      const result = await fn(spy);
      arrive();
      if (seat) await gate.both;
      held = seat && wrote.has(gate.path);
      if (held) {
        await gate.other;
        await new Promise((r) => setImmediate(r));
      }
      return result;
    } finally {
      arrive();
      if (seat && !held) gate.release();
    }
  }, o);
  const collection = (name) => (name === "githubKicks" && !kicks ? { doc: () => ({ create: async () => { throw new Error("kicks are down"); } }) } : db.collection(name));
  const counted = { ...db, runTransaction, collection };
  const gh = fakeGithub(github);
  setTransport(gh.transport);
  const run = (fn) => withFakeAdmin({ db: counted, idTokens }, fn);
  const post = (body, { as = "ana-id" } = {}) =>
    invoke(http.github, {
      method: "POST",
      path: "/github",
      body,
      headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", authorization: `Bearer ${as}` },
    });
  return {
    store,
    gh,
    attempts,
    run,
    post,
    op: (body, opts) => run(() => post(body, opts)),
    holdBack(folderId) {
      let release;
      let reached;
      let count = 0;
      const other = new Promise((r) => (release = r));
      const both = new Promise((r) => (reached = r));
      gate = { path: `folders/${folderId}`, seats: 2, both, arrive: () => ++count === 2 && reached(), other, release };
    },
    snapshot: () => JSON.stringify([...store.entries()].sort(([a], [b]) => (a < b ? -1 : 1))),
    under: (prefix) => [...store.entries()].filter(([p]) => p.startsWith(prefix)),
    trees: () => gh.requests.filter((r) => r.path.includes("/git/trees/")),
  };
}

const connect = (state, repo, branch, mappings) => ({ op: "connect", state, repoId: repo.id, branch, mappings });
const answer = (r) => ({ status: r.status, body: r.body });
const roots = (store) => [...store.entries()].filter(([p, d]) => p.startsWith("folders/") && d.sync?.isRoot === true).map(([p]) => p.slice("folders/".length)).sort();

/** Every record that differs between two copies of the store. */
function changed(before, store) {
  const was = new Map(JSON.parse(before));
  const paths = new Set([...was.keys(), ...store.keys()]);
  return [...paths].filter((p) => JSON.stringify(was.get(p)) !== JSON.stringify(store.get(p))).sort();
}

test("a good connect writes the connection, a claim and a mapping for each folder, each root's marker, deletes the link and kicks once", async () => {
  const w = world();
  const before = w.snapshot();
  const r = await w.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "/docs/handbook/" }, { folderId: "forms", path: "docs/guides" }]));
  assert.deepEqual(answer(r), {
    status: 200,
    body: { repo: "ana-gh/notes", branch: "main", mappings: [{ folderId: "handbook", path: "docs/handbook", state: "marking" }, { folderId: "forms", path: "docs/guides", state: "marking" }] },
  });
  assert.equal(r.headers["cache-control"], "private, no-store");

  const conn = connectionId(101, "main");
  const kick = `githubKicks/${kickId(ANA_LINK, conn)}`;
  const claims = ["docs/handbook", "docs/guides"].map((p) => `githubPaths/${pathId(101, "main", p)}`);
  assert.deepEqual(changed(before, w.store), [
    "folders/forms", "folders/handbook",
    `githubConnections/${conn}`, `githubConnections/${conn}/mappings/forms`, `githubConnections/${conn}/mappings/handbook`,
    `githubLinks/${ANA_LINK}`, kick, ...claims,
  ].sort(), "exactly these records, and nothing else");

  const c = w.store.get(`githubConnections/${conn}`);
  assert.ok(c.createdAt instanceof Timestamp);
  assert.deepEqual({ ...c, createdAt: null }, {
    repoId: 101, repoFullName: "ana-gh/notes", private: true, visibility: "private", branch: "main", installationId: 7,
    state: "active", createdAt: null, claimsVersion: 1,
  });
  for (const [folderId, path, space] of [["handbook", "docs/handbook", "document"], ["forms", "docs/guides", "template"]]) {
    const m = w.store.get(`githubConnections/${conn}/mappings/${folderId}`);
    assert.ok(m.createdAt instanceof Timestamp);
    assert.deepEqual({ ...m, createdAt: null }, {
      ownerUid: "u-ana", ownerEmail: "ana@example.com", githubUserId: 4242, githubLogin: "ana-gh", path, space, state: "marking", createdAt: null,
    }, folderId);
    assert.deepEqual(w.store.get(`githubPaths/${pathId(101, "main", path)}`), { conn, repoId: 101, branch: "main", path, folderId });
    const f = w.store.get(`folders/${folderId}`);
    assert.deepEqual(f.sync, { root: folderId, conn, isRoot: true, state: "marking", repo: "ana-gh/notes", branch: "main", path });
    assert.equal(f.updatedAt, at, "connecting is not an edit");
  }
  assert.equal(w.store.has(`githubLinks/${ANA_LINK}`), false, "the link is spent");
  const k = w.store.get(kick);
  assert.deepEqual({ ...k, at: null, expireAt: null }, { conn, source: "connect", ref: "101", type: "connect", at: null, expireAt: null });

  // The branch, then its tree once, as the App, for this repository alone.
  assert.deepEqual(w.gh.requests.map((q) => `${q.method} ${q.path}`), [
    "POST /app/installations/7/access_tokens",
    "GET /repos/ana-gh/notes/branches/main",
    "GET /repos/ana-gh/notes/git/trees/t101?recursive=1",
  ]);
  assert.deepEqual(w.gh.requests[0].json.repository_ids, [101]);
  assert.equal(w.attempts.n, 1);
});

test("a branch with a slash is asked for with its slash kept, as the rules op asks, and keys the connection as named", async () => {
  const w = world();
  const r = await w.op(connect(ANA_LINK, REPO.notes, "release/1.0", [{ folderId: "handbook", path: "docs/handbook" }]));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const asked = w.gh.requests.filter((q) => q.path.includes("/branches/")).map((q) => q.path);
  assert.deepEqual(asked, ["/repos/ana-gh/notes/branches/release/1.0"]);
  assert.equal(w.store.get(`githubConnections/${connectionId(101, "release/1.0")}`).branch, "release/1.0");
  assert.equal(w.store.get("folders/handbook").sync.branch, "release/1.0");
});

test("a path holding only LICENSE and an image connects; one holding a page at any depth, in any case, is refused; a folder named like a page is not one", async () => {
  const ok = world();
  assert.equal((await ok.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "docs/handbook" }]))).status, 200);
  const shelf = world();
  assert.equal((await shelf.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "shelf.md" }]))).status, 200);
  // docs-private/notes.md is not under docs.
  const boundary = world();
  assert.equal((await boundary.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "docs" }]))).status, 200);

  for (const [path, shown] of [["a", "a"], ["a/b", "a/b"], ["upper", "upper"], ["pages", "pages"], ["old", "old"], ["long", "long"], ["", "The root of ana-gh/notes"]]) {
    const w = world();
    const before = w.snapshot();
    const r = await w.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path }]));
    assert.deepEqual(answer(r), { status: 409, body: { error: `${shown} on main already has pages. Connecting to a folder that has pages comes with importing.` } }, path);
    assert.equal(w.snapshot(), before, `${path}: nothing written`);
  }
});

test("the tree is read once per connect, however many folders it maps", async () => {
  const w = world();
  const r = await w.op(connect(ANA_LINK, REPO.notes, "main", [
    { folderId: "handbook", path: "docs/handbook" }, { folderId: "guides", path: "docs/guides" }, { folderId: "forms", path: "shelf.md" },
  ]));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(w.trees().length, 1);
  assert.ok(w.trees()[0].path.endsWith("?recursive=1"));
});

test("a truncated tree is refused as too large, and nothing is written", async () => {
  const github = GITHUB();
  github.trees["101:t101"].truncated = true;
  const w = world({ github });
  const before = w.snapshot();
  const r = await w.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "docs/handbook" }]));
  assert.deepEqual(answer(r), { status: 409, body: { error: "ana-gh/notes on main is too large to connect: GitHub won't list all of its files at once." } });
  assert.equal(w.snapshot(), before);
});

test("a public or internal repository needs every mapped folder public now; a private one takes any folder", async () => {
  const cases = [
    [REPO.site, "handbook", "acme/site is public on GitHub, and Handbook isn't public here. Make Handbook public first, or choose a private repository."],
    [REPO.intranet, "handbook", "acme/intranet is internal on GitHub, and Handbook isn't public here. Make Handbook public first, or choose a private repository."],
    [REPO.site, "teaser", "acme/site is public on GitHub, and Teaser isn't public here. Make Teaser public first, or choose a private repository."],
    [REPO.site, "lapsed", "acme/site is public on GitHub, and Lapsed isn't public here. Make Lapsed public first, or choose a private repository."],
  ];
  for (const [repo, folderId, error] of cases) {
    const w = world();
    const before = w.snapshot();
    const r = await w.op(connect(ANA_LINK, repo, "main", [{ folderId: "site", path: "a" }, { folderId, path: "b" }]));
    assert.deepEqual(answer(r), { status: 409, body: { error } }, `${repo.fullName} ${folderId}`);
    assert.equal(w.snapshot(), before, `${repo.fullName} ${folderId}: nothing written`);
  }
  // Public on its own, or through the folder above it.
  const pub = world();
  const ok = await pub.op(connect(ANA_LINK, REPO.site, "main", [{ folderId: "site-news", path: "news" }]));
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  const pub2 = world();
  assert.equal((await pub2.op(connect(ANA_LINK, REPO.site, "main", [{ folderId: "site", path: "" }]))).status, 200);
  const priv = world();
  assert.equal((await priv.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "teaser", path: "docs/guides" }]))).status, 200);
});

test("ownership, the Trash, built-ins, the link and the repository: each refused, and nothing written", async () => {
  const expired = STATE("e");
  const unfinished = STATE("u");
  const w = world({
    seed: {
      [`githubLinks/${expired}`]: link("u-ana", "ana-gh", 4242, [REPO.notes], { expireAt: Timestamp.fromMillis(Date.now() - 1000) }),
      [`githubLinks/${unfinished}`]: { uid: "u-ana", folderId: "handbook", createdAt: Timestamp.fromMillis(Date.now()), expireAt: Timestamp.fromMillis(Date.now() + 60_000) },
    },
  });
  const before = w.snapshot();
  const one = (folderId, path = "docs/handbook") => [{ folderId, path }];
  const cases = [
    ["a stranger's folder", connect(BEN_LINK, REPO.handbook, "main", one("handbook")), { as: "ben-id" }, { status: 404, body: undefined }],
    ["a reader's folder", connect(BEN_LINK, REPO.handbook, "main", one("shared")), { as: "ben-id" }, { status: 403, body: undefined }],
    ["one of two folders not the caller's", connect(ANA_LINK, REPO.notes, "main", [...one("handbook"), { folderId: "ben-notes", path: "b" }]), {}, { status: 404, body: undefined }],
    ["a missing folder", connect(ANA_LINK, REPO.notes, "main", one("nope")), {}, { status: 404, body: undefined }],
    ["a folder in the Trash", connect(ANA_LINK, REPO.notes, "main", one("binned")), {}, { status: 409, body: { trashed: true, error: "this folder is in the Trash — restore it first" } }],
    ["a built-in root", connect(ANA_LINK, REPO.notes, "main", one("builtin")), {}, { status: 409, body: { error: "A built-in folder can't be connected to GitHub." } }],
    ["a folder in a built-in tree", connect(ANA_LINK, REPO.notes, "main", one("builtin-sub")), {}, { status: 409, body: { error: "A built-in folder can't be connected to GitHub." } }],
    ["another account's link", connect(BEN_LINK, REPO.handbook, "main", one("handbook")), {}, { status: 404, body: undefined }],
    ["an expired link", connect(expired, REPO.notes, "main", one("handbook")), {}, { status: 404, body: undefined }],
    ["a link not finished", connect(unfinished, REPO.notes, "main", one("handbook")), {}, { status: 404, body: undefined }],
    ["no link", connect(STATE("z"), REPO.notes, "main", one("handbook")), {}, { status: 404, body: undefined }],
    ["a repository not verified", { ...connect(ANA_LINK, REPO.notes, "main", one("handbook")), repoId: 102 }, {}, { status: 409, body: { error: "That repository isn't one you can push to with Bikeshed's GitHub App. If you've just installed the App on it, start again from the folder." } }],
    ["a repository Ben can't push to", connect(BEN_LINK, REPO.notes, "main", one("ben-notes")), { as: "ben-id" }, { status: 409, body: { error: "That repository isn't one you can push to with Bikeshed's GitHub App. If you've just installed the App on it, start again from the folder." } }],
    ["a missing branch", connect(ANA_LINK, REPO.notes, "nope", one("handbook")), {}, { status: 409, body: { error: "There's no branch nope in ana-gh/notes." } }],
  ];
  for (const [label, body, opts, expected] of cases) {
    assert.deepEqual(answer(await w.op(body, opts)), expected, label);
  }
  assert.equal(w.snapshot(), before, "no refusal writes anything");
  // Nothing was asked of GitHub until the folders and the repository had passed.
  assert.deepEqual(w.gh.requests.filter((q) => !q.path.includes("/branches/nope") && !q.path.includes("/access_tokens")), []);
});

const binnedBy = { trashed: { at, by: "u-ana" } };
/** Handbook holding Reports (holding Q1:Q2), Notes and notes, and in the Trash NOTES (holding Old:), which are not in the way. */
const BAD_NAMES = {
  "folders/hb-reports": folder("hb-reports", "Reports", under("handbook", ["handbook"])),
  "folders/hb-q": folder("hb-q", "Q1:Q2", under("hb-reports", ["handbook", "hb-reports"])),
  "folders/hb-notes": folder("hb-notes", "Notes", under("handbook", ["handbook"])),
  "folders/hb-notes2": folder("hb-notes2", "notes", under("handbook", ["handbook"])),
  "folders/hb-old": folder("hb-old", "NOTES", { ...under("handbook", ["handbook"]), ...binnedBy }),
  "folders/hb-old-bad": folder("hb-old-bad", "Old:", { ...under("hb-old", ["handbook", "hb-old"]), ...binnedBy }),
};
const RENAME_FIRST = "Some folder names won't work on every computer that clones the repository. Rename these first: ";

test("a folder name in a tree that won't work in a clone, or that a folder beside it shares in any case, refuses connecting, each listed by its path, before GitHub is asked", async () => {
  const w = world({ seed: BAD_NAMES });
  const before = w.snapshot();
  const r = await w.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "docs/handbook" }]));
  assert.deepEqual(answer(r), {
    status: 409,
    body: {
      error: `${RENAME_FIRST}Handbook/Notes and Handbook/notes — the same name, ignoring capital letters; Handbook/Reports/Q1:Q2 — can't contain “:”.`,
      names: ["Handbook/Notes and Handbook/notes", "Handbook/Reports/Q1:Q2"],
    },
  });
  assert.equal(w.snapshot(), before, "nothing written");
  assert.deepEqual(w.gh.requests, [], "GitHub is not asked");
  // Before the repository is: an unverified one is not what it says.
  const unverified = world({ seed: BAD_NAMES });
  assert.match((await unverified.op({ ...connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "x" }]), repoId: 999 })).body.error, /^Some folder names/);

  // Renamed, it connects; the mapped folder's own name is the mapping's path, never judged.
  const fixed = world({ seed: { ...BAD_NAMES, "folders/hb-q": folder("hb-q", "Q1-Q2", under("hb-reports", ["handbook", "hb-reports"])), "folders/hb-notes2": folder("hb-notes2", "Notes 2", under("handbook", ["handbook"])), "folders/handbook": folder("handbook", "Hand:book") } });
  const ok = await fixed.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "docs/handbook" }]));
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
});

test("connecting lists at most ten names, every mapping's, and counts the rest", async () => {
  const seed = { "folders/hb-q": folder("hb-q", "A|B", under("handbook", ["handbook"])) };
  for (let i = 1; i <= 12; i++) seed[`folders/g${i}`] = folder(`g${i}`, `Q${String(i).padStart(2, "0")}:`, under("guides", ["guides"]));
  const w = world({ seed });
  const r = await w.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "a1" }, { folderId: "guides", path: "a2" }]));
  const names = ["Handbook/A|B", ...Array.from({ length: 9 }, (_, i) => `Guides/Q${String(i + 1).padStart(2, "0")}:`)];
  const words = ["Handbook/A|B — can't contain “|”", ...names.slice(1).map((n) => `${n} — can't contain “:”`)];
  assert.deepEqual(answer(r), { status: 409, body: { error: `${RENAME_FIRST}${words.join("; ")}; and 3 more.`, names } });
});

test("connecting's words show a control character and say why a trailing space or dot won't do, and its names stay raw", async () => {
  const w = world({ seed: {
    "folders/hb-tab": folder("hb-tab", "Tab\there", under("handbook", ["handbook"])),
    "folders/hb-space": folder("hb-space", "Notes ", under("handbook", ["handbook"])),
    "folders/hb-dot": folder("hb-dot", "Draft.", under("handbook", ["handbook"])),
  } });
  const r = await w.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "docs/handbook" }]));
  assert.deepEqual(answer(r), {
    status: 409,
    body: {
      error: `${RENAME_FIRST}Handbook/Draft. — can't end with “.”; Handbook/Notes  — can't end with a space; Handbook/Tab\\u{9}here — can't contain control characters, such as a tab or a line break.`,
      names: ["Handbook/Draft.", "Handbook/Notes ", "Handbook/Tab\there"],
    },
  });
});

test("the App no longer reaching the repository is told apart from a missing branch", async () => {
  for (const status of [403, 404, 422]) {
    const w = world({ github: { ...GITHUB(), fail: { "/app/installations/7/access_tokens": status } } });
    const before = w.snapshot();
    const r = await w.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "docs/handbook" }]));
    assert.deepEqual(answer(r), { status: 409, body: { error: "Bikeshed's GitHub App can't reach ana-gh/notes any more. Start again from the folder." } }, String(status));
    assert.equal(w.snapshot(), before);
  }
});

test("GitHub refusing the App's own credential is the deployment's fault: logged, and a 502", async () => {
  const logged = [];
  const keep = console.warn;
  console.warn = (...a) => logged.push(a.map(String).join(" "));
  try {
    const w = world({ github: { ...GITHUB(), fail: { "/app/installations/7/access_tokens": 401 } } });
    const before = w.snapshot();
    const r = await w.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "docs/handbook" }]));
    assert.deepEqual(answer(r), { status: 502, body: { error: "GitHub didn't answer. Try again in a moment." } });
    assert.equal(w.snapshot(), before);
    assert.deepEqual(logged, ["[github] connect failed: GitHub answered 401"]);
  } finally {
    console.warn = keep;
  }
});

test("a tree whose listing is over the client's cap is refused as too large, as a truncated one is", async () => {
  const w = world();
  // The real transport, so the cap is the client's own: GitHub's other answers come from the fake.
  setTransport(null);
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url).includes("/git/trees/")) return new Response("{}", { status: 200, headers: { "content-length": String(6 * 1024 * 1024) } });
    const r = await w.gh.transport({ method: init.method, url: String(url), headers: init.headers, body: init.body });
    return new Response(r.body, { status: r.status, headers: r.headers });
  };
  try {
    const before = w.snapshot();
    const r = await w.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "docs/handbook" }]));
    assert.deepEqual(answer(r), { status: 409, body: { error: "ana-gh/notes on main is too large to connect: GitHub won't list all of its files at once." } });
    assert.equal(w.snapshot(), before);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("a path that names a file is refused", async () => {
  for (const path of ["LICENSE", "docs/handbook/logo.png", "a/b/notes.md"]) {
    const w = world();
    const before = w.snapshot();
    const r = await w.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path }]));
    assert.deepEqual(answer(r), { status: 409, body: { error: `${path} on main is a file, not a folder.` } }, path);
    assert.equal(w.snapshot(), before);
  }
});

test("a submodule at the path or above it is refused as a file, and so is a file or pages at a path that differs only in case or Unicode form", async () => {
  const github = GITHUB();
  github.branches[101].cases = { sha: "c101c", tree: "t101c" };
  github.trees["101:t101c"] = {
    tree: [
      blob("LICENSE"), dir("vendor"), { path: "vendor/lib", type: "commit", sha: "s" },
      blob("notes"), dir("Docs"), blob("Docs/guide.md"), blob("Cafe\u0301"),
    ],
  };
  for (const [path, error] of [
    ["vendor/lib", "vendor/lib on cases is a file, not a folder."],
    ["vendor/lib/handbook", "vendor/lib on cases is a file, not a folder."],
    ["NOTES", "notes on cases is a file, not a folder."],
    ["Notes/handbook", "notes on cases is a file, not a folder."],
    ["caf\u00e9", "Cafe\u0301 on cases is a file, not a folder."],
    ["docs", "docs on cases already has pages. Connecting to a folder that has pages comes with importing."],
    ["DOCS", "DOCS on cases already has pages. Connecting to a folder that has pages comes with importing."],
  ]) {
    const w = world({ github: structuredClone(github) });
    const before = w.snapshot();
    const r = await w.op(connect(ANA_LINK, REPO.notes, "cases", [{ folderId: "handbook", path }]));
    assert.deepEqual(answer(r), { status: 409, body: { error } }, path);
    assert.equal(w.snapshot(), before, `${path}: nothing written`);
  }
});

test("pages beneath a dot-folder or with a dot-name are left alone, so they never block connecting", async () => {
  for (const path of ["", "docs"]) {
    const w = world();
    const r = await w.op(connect(ANA_LINK, REPO.notes, "dots", [{ folderId: "handbook", path }]));
    assert.equal(r.status, 200, `${JSON.stringify(path)}: ${JSON.stringify(r.body)}`);
    assert.equal(w.store.get("folders/handbook").sync.path, path);
  }
});

test("GitHub failing is a 502 that writes nothing and logs no state", async () => {
  const logged = [];
  const keep = { warn: console.warn, error: console.error, log: console.log };
  for (const k of Object.keys(keep)) console[k] = (...a) => logged.push(a.map(String).join(" "));
  try {
    for (const fail of [{ "/repos/ana-gh/notes/git/trees/": 500 }, { "/repos/ana-gh/notes/branches/": 503 }, { "/app/installations/7/access_tokens": 500 }]) {
      const w = world({ github: { ...GITHUB(), fail } });
      const before = w.snapshot();
      const r = await w.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "docs/handbook" }]));
      assert.deepEqual(answer(r), { status: 502, body: { error: "GitHub didn't answer. Try again in a moment." } }, JSON.stringify(fail));
      assert.equal(w.snapshot(), before);
    }
    // A branch answer without its tree is no answer either.
    const github = GITHUB();
    github.branches[101].main = { sha: "c101" };
    github.branches[101].main.tree = undefined;
    const w = world({ github });
    const r = await w.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "docs/handbook" }]));
    assert.equal(r.status, 502);
    assert.ok(logged.length > 0, "the failure is logged");
    for (const line of logged) assert.ok(!line.includes(ANA_LINK), `logged a state: ${line}`);
  } finally {
    Object.assign(console, keep);
  }
});

test("each path is normalised, and .github, a name starting with a dot, empty names, dots and backslashes are refused", async () => {
  const bad = (shown) => `"${shown}" isn't a folder path in a repository: use folder names separated by /, without "." or "..".`;
  const GH = "Bikeshed can't sync .github: it holds the repository's settings for GitHub.";
  const dot = (segment) => `Bikeshed can't sync a folder whose name starts with a dot, such as ${segment}: sync never writes one.`;
  const cases = [
    [".github", GH], ["/.github/", GH], [".github/workflows", GH], [".GitHub", GH],
    ["docs/.github", dot(".github")], [".vscode", dot(".vscode")], ["docs/.hidden/notes", dot(".hidden")], ["a/..b", dot("..b")],
    ["a/../b", bad("a/../b")], ["./a", bad("./a")], ["a/.", bad("a/.")], ["..", bad("..")],
    ["a//b", bad("a//b")], ["a\\b", bad("a\\b")], ["a/b\u0007", bad("a/b\u0007")],
  ];
  for (const [path, error] of cases) {
    const w = world();
    const before = w.snapshot();
    const r = await w.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path }]));
    assert.deepEqual(answer(r), { status: 409, body: { error } }, JSON.stringify(path));
    assert.equal(w.snapshot(), before);
  }
  // A dot inside a name, or at its end, is a name like any other.
  const w = world();
  const r = await w.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "docs/v1.2/hand.book" }]));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(w.store.get("folders/handbook").sync.path, "docs/v1.2/hand.book");
});

test("a malformed request is a 400 before anything is read", async () => {
  const w = world();
  const ok = connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "docs/handbook" }]);
  const many = Array.from({ length: 21 }, (_, i) => ({ folderId: "handbook", path: `p${i}` }));
  const cases = [
    { ...ok, mappings: undefined }, { ...ok, mappings: [] }, { ...ok, mappings: "handbook" }, { ...ok, mappings: many },
    { ...ok, mappings: [{ folderId: "handbook" }] }, { ...ok, mappings: [{ folderId: "handbook", path: 7 }] }, { ...ok, mappings: [null] },
    { ...ok, mappings: [{ folderId: "handbook", path: "x".repeat(1025) }] },
    { ...ok, repoId: "101" }, { ...ok, repoId: undefined }, { ...ok, repoId: 1.5 },
    { ...ok, branch: "" }, { ...ok, branch: undefined }, { ...ok, branch: "a\nb" }, { ...ok, branch: "x".repeat(256) },
  ];
  const before = w.snapshot();
  for (const body of cases) {
    const r = await w.op(body);
    assert.equal(r.status, 400, JSON.stringify(body));
    // The op is known: the request is what is wrong.
    assert.notEqual(r.body?.error, "unknown op", JSON.stringify(body));
  }
  assert.equal(w.snapshot(), before);
  assert.deepEqual(w.gh.requests, []);
});

test("no mapping nests on the Bikeshed side, nor within one request", async () => {
  const cases = [
    [[{ folderId: "synced", path: "x" }], "Synced is already synced with GitHub."],
    [[{ folderId: "synced-child", path: "x" }], "Child is inside Synced, which is synced with GitHub."],
    [[{ folderId: "synced-unmarked", path: "x" }], "Unmarked is inside Synced, which is synced with GitHub."],
    [[{ folderId: "holder", path: "x" }], "Holder holds Inner, which is synced with GitHub on its own."],
    [[{ folderId: "guides", path: "x" }, { folderId: "policies", path: "y" }], "Guides holds Policies: connect one of them, not both."],
    [[{ folderId: "policies", path: "y" }, { folderId: "guides", path: "x" }], "Guides holds Policies: connect one of them, not both."],
    [[{ folderId: "handbook", path: "x" }, { folderId: "handbook", path: "y" }], "Handbook is in the list twice."],
  ];
  for (const [mappings, error] of cases) {
    const w = world();
    const before = w.snapshot();
    const r = await w.op(connect(ANA_LINK, REPO.notes, "main", mappings));
    assert.deepEqual(answer(r), { status: 409, body: { error } }, error);
    assert.equal(w.snapshot(), before);
  }
});

test("no two paths overlap on the repository side, at a segment boundary, with this connection's claims or each other", async () => {
  const w = world();
  assert.equal((await w.op(connect(ANA_LINK, REPO.handbook, "main", [{ folderId: "handbook", path: "docs" }]))).status, 200);
  const before = w.snapshot();
  const cases = [
    ["docs", "docs on main overlaps docs, which is already connected."],
    ["docs/a", "docs/a on main overlaps docs, which is already connected."],
    ["", "The root of acme/handbook on main overlaps docs, which is already connected."],
  ];
  for (const [path, error] of cases) {
    const r = await w.op(connect(BEN_LINK, REPO.handbook, "main", [{ folderId: "ben-notes", path }]), { as: "ben-id" });
    assert.deepEqual(answer(r), { status: 409, body: { error } }, JSON.stringify(path));
  }
  // Within one request.
  for (const [a, b] of [["x", "x/y"], ["x/y", "x"], ["x", "x"], ["", "x"]]) {
    const r = await w.op(connect(ANA_LINK2, REPO.handbook, "main", [{ folderId: "guides", path: a }, { folderId: "forms", path: b }]));
    const name = (p) => (p === "" ? "the root of acme/handbook" : p);
    const first = a === "" ? "The root of acme/handbook" : a;
    assert.deepEqual(answer(r), { status: 409, body: { error: `${first} and ${name(b)} overlap: each mapping needs a folder of its own in the repository.` } }, `${a} ${b}`);
  }
  assert.equal(w.snapshot(), before, "no refusal writes anything");

  // docs-private is not under docs, nor x-y under x.
  const r = await w.op(connect(ANA_LINK2, REPO.handbook, "main", [{ folderId: "guides", path: "docs-private" }, { folderId: "forms", path: "docs2" }]));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const ben = await w.op(connect(BEN_LINK, REPO.handbook, "main", [{ folderId: "ben-notes", path: "x-y" }]), { as: "ben-id" });
  assert.equal(ben.status, 200, JSON.stringify(ben.body));
  assert.equal(w.under("githubPaths/").length, 4);
});

test("repository paths overlap whatever their case, and a path is kept as given", async () => {
  const w = world();
  assert.equal((await w.op(connect(ANA_LINK, REPO.handbook, "main", [{ folderId: "handbook", path: "docs" }]))).status, 200);
  const before = w.snapshot();
  for (const [path, error] of [["Docs", "Docs on main overlaps docs, which is already connected."], ["DOCS/a", "DOCS/a on main overlaps docs, which is already connected."]]) {
    const r = await w.op(connect(BEN_LINK, REPO.handbook, "main", [{ folderId: "ben-notes", path }]), { as: "ben-id" });
    assert.deepEqual(answer(r), { status: 409, body: { error } }, path);
  }
  const twins = await w.op(connect(ANA_LINK2, REPO.handbook, "main", [{ folderId: "guides", path: "Notes" }, { folderId: "forms", path: "notes/x" }]));
  assert.deepEqual(answer(twins), { status: 409, body: { error: "Notes and notes/x overlap: each mapping needs a folder of its own in the repository." } });
  assert.equal(w.snapshot(), before);

  const ok = await w.op(connect(BEN_LINK, REPO.handbook, "main", [{ folderId: "ben-notes", path: "Ben/Notes" }]), { as: "ben-id" });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.deepEqual(w.store.get(`githubPaths/${pathId(201, "main", "Ben/Notes")}`).path, "Ben/Notes");
  assert.equal(w.store.get("folders/ben-notes").sync.path, "Ben/Notes");
});

test("repository paths overlap whatever their Unicode form: an accent of its own and a combining one are one folder in a clone", async () => {
  const w = world();
  assert.equal((await w.op(connect(ANA_LINK, REPO.handbook, "main", [{ folderId: "handbook", path: "caf\u00e9" }]))).status, 200);
  const r = await w.op(connect(BEN_LINK, REPO.handbook, "main", [{ folderId: "ben-notes", path: "Cafe\u0301/menu" }]), { as: "ben-id" });
  assert.deepEqual(answer(r), { status: 409, body: { error: "Cafe\u0301/menu on main overlaps caf\u00e9, which is already connected." } });
});

test("validation runs in order: the folders, the repository, the branch, the path, its pages, visibility, nesting, overlap", async () => {
  const first = async (mappings, repo, branch, as) => (await world().op(connect(as === "ben-id" ? BEN_LINK : ANA_LINK, repo, branch, mappings), { as })).body?.error;
  // A trashed folder before an unverified repository.
  assert.match(await first([{ folderId: "binned", path: ".github" }], { id: 999 }, "nope"), /Trash/);
  // The repository before the branch.
  assert.match(await first([{ folderId: "handbook", path: ".github" }], { id: 999 }, "nope"), /isn't one you can push to/);
  // The branch before the path.
  assert.match(await first([{ folderId: "handbook", path: ".github" }], REPO.notes, "nope"), /no branch/);
  // The path before its pages.
  assert.match(await first([{ folderId: "handbook", path: "a" }, { folderId: "guides", path: ".github" }], REPO.notes, "main"), /\.github/);
  // Pages before visibility.
  assert.match(await first([{ folderId: "handbook", path: "x" }], REPO.site, "main"), /isn't public/);
  const pagesFirst = GITHUB();
  pagesFirst.trees["202:t202"].tree.push(blob("x/a.md"));
  const w = world({ github: pagesFirst });
  assert.match((await w.op(connect(ANA_LINK, REPO.site, "main", [{ folderId: "handbook", path: "x" }]))).body.error, /already has pages/);
  // Visibility before nesting, nesting before overlap.
  assert.match(await first([{ folderId: "synced", path: "x" }], REPO.site, "main"), /isn't public/);
  assert.match(await first([{ folderId: "synced", path: "x" }, { folderId: "handbook", path: "x" }], REPO.notes, "main"), /already synced/);
});

test("two owners mapping disjoint paths on one branch share one connection", async () => {
  const w = world();
  const a = await w.op(connect(ANA_LINK, REPO.handbook, "main", [{ folderId: "handbook", path: "docs/ana" }]));
  assert.equal(a.status, 200, JSON.stringify(a.body));
  const conn = connectionId(201, "main");
  const created = w.store.get(`githubConnections/${conn}`).createdAt;
  const b = await w.op(connect(BEN_LINK, REPO.handbook, "main", [{ folderId: "ben-notes", path: "docs/ben" }]), { as: "ben-id" });
  assert.equal(b.status, 200, JSON.stringify(b.body));
  assert.deepEqual(w.under("githubConnections/").filter(([p]) => p.split("/").length === 2).map(([p]) => p), [`githubConnections/${conn}`]);
  const c = w.store.get(`githubConnections/${conn}`);
  assert.equal(c.claimsVersion, 2);
  assert.equal(c.createdAt, created, "createdAt is set once");
  assert.deepEqual(w.under(`githubConnections/${conn}/mappings/`).map(([p, m]) => [p.split("/").pop(), m.ownerUid, m.githubLogin, m.path]).sort(), [
    ["ben-notes", "u-ben", "ben-gh", "docs/ben"],
    ["handbook", "u-ana", "ana-gh", "docs/ana"],
  ]);
  assert.deepEqual(w.under("githubPaths/").map(([, d]) => [d.path, d.folderId]).sort(), [["docs/ana", "handbook"], ["docs/ben", "ben-notes"]]);
  // Each connect kicks once, under its own link's state.
  assert.deepEqual(w.under("githubKicks/").map(([p]) => p).sort(), [kickId(ANA_LINK, conn), kickId(BEN_LINK, conn)].map((id) => `githubKicks/${id}`).sort());
});

test("a connection paused by the system keeps its pause and reason; the reconciler clears them", async () => {
  const conn = connectionId(201, "main");
  const w = world({
    seed: {
      [`githubConnections/${conn}`]: {
        repoId: 201, repoFullName: "acme/old-name", private: true, visibility: "private", branch: "main", installationId: 8,
        state: "paused", reason: "app-removed", createdAt: at, claimsVersion: 4,
      },
    },
  });
  const r = await w.op(connect(BEN_LINK, REPO.handbook, "main", [{ folderId: "ben-notes", path: "docs/ben" }]), { as: "ben-id" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(w.store.get(`githubConnections/${conn}`), {
    repoId: 201, repoFullName: "acme/handbook", private: true, visibility: "private", branch: "main", installationId: 8,
    state: "paused", reason: "app-removed", createdAt: at, claimsVersion: 5,
  });
});

test("a mapping still being removed from this connection is not overwritten, and connect's removing refusal says \"in a few minutes\"", async () => {
  const conn = connectionId(201, "main");
  const w = world({
    seed: {
      [`githubConnections/${conn}`]: { repoId: 201, repoFullName: "acme/handbook", private: true, visibility: "private", branch: "main", installationId: 8, state: "active", createdAt: at, claimsVersion: 1 },
      [`githubConnections/${conn}/mappings/ben-notes`]: { ownerUid: "u-ben", path: "old", state: "removing" },
    },
  });
  const before = w.snapshot();
  const r = await w.op(connect(BEN_LINK, REPO.handbook, "main", [{ folderId: "ben-notes", path: "docs/ben" }]), { as: "ben-id" });
  assert.deepEqual(answer(r), { status: 409, body: { error: "Ben's notes is still being disconnected from GitHub. Try again in a few minutes." } });
  assert.equal(w.snapshot(), before);
});

test("a kick that fails after the connect is logged, and the connect still stands", async () => {
  const logged = [];
  const keep = console.warn;
  console.warn = (...a) => logged.push(a.map(String).join(" "));
  try {
    const w = world({ kicks: false });
    const r = await w.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "docs/handbook" }]));
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(w.store.get("folders/handbook").sync.state, "marking");
    assert.equal(logged.length, 1);
    assert.ok(!logged[0].includes(ANA_LINK));
  } finally {
    console.warn = keep;
  }
});

test("the link is spent: the same state connects once", async () => {
  const w = world();
  assert.equal((await w.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "docs/handbook" }]))).status, 200);
  assert.deepEqual(answer(await w.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "guides", path: "docs/guides" }]))), { status: 404, body: undefined });
});

// Review Focus 3. Each race lets both transactions read before either writes,
// then holds one back until the other has committed, and counts the runs: 3
// means the loser's body ran again and refused on what it read the second time.
for (const trackQueries of [true, false]) {
  test(`Review Focus 3: two owners connecting nested paths of one branch at once leave exactly one claim (${trackQueries ? "queries guarded" : "documents alone"})`, async () => {
    const w = world({ trackQueries });
    // The connection exists already, so neither connect changes anything on it but claimsVersion.
    assert.equal((await w.op(connect(ANA_LINK2, REPO.handbook, "main", [{ folderId: "handbook", path: "notes" }]))).status, 200);
    const conn = connectionId(201, "main");
    const base = w.attempts.n;
    w.holdBack("guides");
    const [ana, ben] = await w.run(() => Promise.all([
      w.post(connect(ANA_LINK, REPO.handbook, "main", [{ folderId: "guides", path: "docs" }])),
      w.post(connect(BEN_LINK, REPO.handbook, "main", [{ folderId: "ben-notes", path: "docs/a" }]), { as: "ben-id" }),
    ]));
    assert.equal(ben.status, 200, JSON.stringify(ben.body));
    assert.deepEqual(answer(ana), { status: 409, body: { error: "docs on main overlaps docs/a, which is already connected." } });
    assert.equal(w.attempts.n - base, 3, "both read before either wrote, and the loser ran again");
    assert.deepEqual(w.under("githubPaths/").map(([, d]) => d.path).sort(), ["docs/a", "notes"]);
    assert.deepEqual(roots(w.store), ["ben-notes", "handbook", "holder-inner", "synced"]);
    assert.equal(w.store.get(`githubConnections/${conn}`).claimsVersion, 2);
    assert.equal(w.store.get("folders/guides").sync, undefined);
    assert.equal(w.store.has(`githubLinks/${ANA_LINK}`), true, "the refused connect keeps its link");
  });
}

test("a folder and its subfolder connected to different repositories at once leave one mapping root: the subfolder first", async () => {
  const w = world();
  const base = w.attempts.n;
  w.holdBack("guides");
  const [guides, policies] = await w.run(() => Promise.all([
    w.post(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "guides", path: "docs/guides" }])),
    w.post(connect(ANA_LINK2, REPO.handbook, "main", [{ folderId: "policies", path: "docs" }])),
  ]));
  assert.equal(policies.status, 200, JSON.stringify(policies.body));
  assert.deepEqual(answer(guides), { status: 409, body: { error: "Guides holds Policies, which is synced with GitHub on its own." } });
  assert.equal(w.attempts.n - base, 3);
  assert.deepEqual(roots(w.store), ["holder-inner", "policies", "synced"]);
  assert.deepEqual(w.under("githubPaths/").map(([, d]) => d.folderId), ["policies"]);
});

for (const trackQueries of [true, false]) {
  test(`a folder and its subfolder connected to different repositories at once leave one mapping root: the folder first (${trackQueries ? "queries guarded" : "documents alone"})`, async () => {
    const w = world({ trackQueries });
    const base = w.attempts.n;
    w.holdBack("policies");
    const [guides, policies] = await w.run(() => Promise.all([
      w.post(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "guides", path: "docs/guides" }])),
      w.post(connect(ANA_LINK2, REPO.handbook, "main", [{ folderId: "policies", path: "docs" }])),
    ]));
    assert.equal(guides.status, 200, JSON.stringify(guides.body));
    assert.deepEqual(answer(policies), { status: 409, body: { error: "Policies is inside Guides, which is synced with GitHub." } });
    assert.equal(w.attempts.n - base, 3);
    assert.deepEqual(roots(w.store), ["guides", "holder-inner", "synced"]);
    assert.deepEqual(w.under("githubPaths/").map(([, d]) => d.folderId), ["guides"]);
  });
}

// --- The nudge: opening a synced document asks for a pass (SPEC §27) ---------------------------------------------------------

const NUDGE_CONN = "c".repeat(64);
const MARKED = { root: "handbook", conn: NUDGE_CONN };
const nudgeDoc = (extra = {}) => ({ ...owned("ana"), docId: "pg-notes", folderId: "handbook", visibility: "private", currentVersion: "v1", sync: MARKED, ...extra });
const nudgeSeed = (docs = {}) => ({
  [`githubConnections/${NUDGE_CONN}`]: { repoId: 101, repoFullName: "ana-gh/notes", branch: "main", installationId: 7, state: "active", createdAt: at, claimsVersion: 1 },
  "docs/pg-notes": nudgeDoc(),
  ...docs,
});
const kicksOf = (w) => w.under("githubKicks/").map(([, d]) => d);
const nudgeAt = (ms, fn) => {
  const real = Date.now;
  Date.now = () => ms;
  return fn().finally(() => (Date.now = real));
};

test("the nudge writes one kick a minute per connection, and refuses a reader who can't read it", async () => {
  const w = world({ seed: nudgeSeed({ "docs/pg-public": nudgeDoc({ docId: "pg-public", visibility: "public", ...owned("ben") }) }) });
  const T = 600 * 60 * 1000;
  const first = await nudgeAt(T + 1000, () => w.op({ op: "nudge", docId: "pg-notes" }));
  assert.equal(first.status, 204);
  assert.equal(first.headers["cache-control"], "private, no-store");
  assert.equal(kicksOf(w).length, 1);
  const k = w.store.get(`githubKicks/${kickId("nudge:600", NUDGE_CONN)}`);
  assert.deepEqual({ conn: k.conn, source: k.source, ref: k.ref }, { conn: NUDGE_CONN, source: "open", ref: "pg-notes" });
  // The same minute, from the same reader again: still the one kick.
  assert.equal((await nudgeAt(T + 59000, () => w.op({ op: "nudge", docId: "pg-notes" }))).status, 204);
  assert.equal(kicksOf(w).length, 1);
  // The next minute makes another.
  assert.equal((await nudgeAt(T + 60000, () => w.op({ op: "nudge", docId: "pg-notes" }))).status, 204);
  assert.equal(kicksOf(w).length, 2);

  // Ana is not the owner of Ben's public document, and any reader of a marked one may ask: 204, and the next minute's one kick is for it.
  assert.equal((await nudgeAt(T + 125000, () => w.op({ op: "nudge", docId: "pg-public" }))).status, 204);
  assert.equal(kicksOf(w).length, 3);
  assert.equal(w.store.get(`githubKicks/${kickId("nudge:602", NUDGE_CONN)}`).ref, "pg-public");

  // Ben cannot read Ana's private document: a bare 404, and no kick.
  const before = w.snapshot();
  const refused = await nudgeAt(T + 200000, () => w.op({ op: "nudge", docId: "pg-notes" }, { as: "ben-id" }));
  assert.deepEqual([refused.status, refused.body], [404, undefined]);
  assert.equal(w.snapshot(), before);
});

test("the nudge answers 404, bare, for anything but a readable document that carries a marker whose connection exists", async () => {
  const w = world({
    seed: nudgeSeed({
      "docs/pg-plain": nudgeDoc({ docId: "pg-plain", sync: undefined }),
      "docs/pg-orphan": nudgeDoc({ docId: "pg-orphan", sync: { root: "handbook", conn: "d".repeat(64) } }),
    }),
  });
  const before = w.snapshot();
  for (const docId of ["pg-plain", "pg-orphan", "pg-missing", "", 7, null, "a/b"]) {
    const r = await w.op({ op: "nudge", docId });
    assert.deepEqual([r.status, r.body], [404, undefined], String(docId));
  }
  assert.equal(w.snapshot(), before, "nothing was written");
});

test("the nudge is any reader's while the flag is on, whether or not they may connect, and nobody's while it is off", async () => {
  process.env.BIKESHED_GITHUB_SYNC = "superadmins";
  const w = world({ seed: nudgeSeed() });
  const T = 700 * 60 * 1000;
  // Ana is no superadmin, so she may not connect a folder, yet she may open a synced document and ask for a pass.
  assert.equal((await w.op({ op: "start", folderId: "handbook" })).status, 404, "connecting is still the flag's");
  assert.equal((await nudgeAt(T, () => w.op({ op: "nudge", docId: "pg-notes" }))).status, 204);
  assert.equal(kicksOf(w).length, 1);

  process.env.BIKESHED_GITHUB_SYNC = "off";
  const before = w.snapshot();
  const off = await nudgeAt(T + 120000, () => w.op({ op: "nudge", docId: "pg-notes" }));
  assert.deepEqual([off.status, off.body], [404, undefined]);
  assert.equal(w.snapshot(), before, "no kick");
});
