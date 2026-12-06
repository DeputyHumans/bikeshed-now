// SPDX-License-Identifier: Apache-2.0
// Connecting folders to a branch: one claim per repository path, never nested on either side, decided in one transaction (SPEC §27).

const { test, beforeEach, afterEach } = require("node:test");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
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

/** A file as GitHub lists one, with its mode: the classifier takes a page only of mode 100644 or 100755. */
const blob = (path) => ({ path, mode: "100644", type: "blob", sha: "b" });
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

/** A document of Ana's at home in Handbook: what makes it a folder that isn't empty. */
const HELD = { "docs/hb-doc": { docId: "hb-doc", folderId: "handbook", ...owned("ana"), visibility: "private", currentVersion: "v1", createdAt: at, updatedAt: at } };
const notEmpty = (shown, branch = "main", name = "Handbook") => `${shown} on ${branch} already has pages, and ${name} isn't empty. To bring them in, connect an empty folder.`;

test("a path holding only LICENSE and an image connects; one holding a page at any depth, in any case, is refused while the folder isn't empty; a folder named like a page is not one", async () => {
  const ok = world({ seed: HELD });
  assert.equal((await ok.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "docs/handbook" }]))).status, 200);
  const shelf = world({ seed: HELD });
  assert.equal((await shelf.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "shelf.md" }]))).status, 200);
  // docs-private/notes.md is not under docs.
  const boundary = world({ seed: HELD });
  assert.equal((await boundary.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "docs" }]))).status, 200);

  for (const [path, shown] of [["a", "a"], ["a/b", "a/b"], ["upper", "upper"], ["pages", "pages"], ["old", "old"], ["long", "long"], ["", "The root of ana-gh/notes"]]) {
    const w = world({ seed: HELD });
    const before = w.snapshot();
    const r = await w.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path }]));
    assert.deepEqual(answer(r), { status: 409, body: { error: notEmpty(shown) } }, path);
    assert.equal(w.snapshot(), before, `${path}: nothing written`);
  }
});

test("it is refused, by name, when the folder holds a document, a listing or a subfolder; what is in the Trash, or deleted, doesn't count", async () => {
  const binned = { trashed: { at, by: "u-ana" } };
  const doc = (id, extra) => ({ docId: id, ...owned("ana"), visibility: "private", currentVersion: "v1", createdAt: at, updatedAt: at, ...extra });
  const holds = {
    "a document at home in it": { "docs/d-home": doc("d-home", { folderId: "handbook" }) },
    "a document listed in it": { "docs/d-listed": doc("d-listed", { folderId: "guides", placements: [{ folderId: "handbook", by: "u-ana" }], placedIn: ["handbook"] }) },
    "a subfolder": { "folders/hb-sub": folder("hb-sub", "Sub", under("handbook", ["handbook"])) },
  };
  for (const [label, seed] of Object.entries(holds)) {
    const w = world({ seed });
    const before = w.snapshot();
    const r = await w.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "a" }]));
    assert.deepEqual(answer(r), { status: 409, body: { error: notEmpty("a") } }, label);
    assert.equal(w.snapshot(), before, `${label}: nothing written`);
  }
  // The second of two is named, as its own folder and path; an empty folder beside it takes its pages.
  const two = world({ seed: holds["a subfolder"] });
  const r = await two.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "forms", path: "long" }, { folderId: "handbook", path: "a/b" }]));
  assert.deepEqual(answer(r), { status: 409, body: { error: notEmpty("a/b") } });
  // The root, by the repository's name.
  const whole = world({ seed: holds["a subfolder"] });
  assert.deepEqual(answer(await whole.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "" }]))), { status: 409, body: { error: notEmpty("The root of ana-gh/notes") } });

  const gone = world({
    seed: {
      "docs/d-home": doc("d-home", { folderId: "handbook", ...binned }),
      "docs/d-purged": doc("d-purged", { folderId: "handbook", purgedAt: at }),
      "docs/d-listed": doc("d-listed", { folderId: "guides", placedIn: ["handbook"], ...binned }),
      "folders/hb-sub": folder("hb-sub", "Sub", { ...under("handbook", ["handbook"]), ...binned }),
    },
  });
  const ok = await gone.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "a" }]));
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(gone.store.get("folders/handbook").sync.path, "a");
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

test("a submodule at the path or above it is refused as a file, and so is a file at a path that differs only in case or Unicode form", async () => {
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
  ]) {
    const w = world({ github: structuredClone(github), seed: HELD });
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
  const w = world({ github: pagesFirst, seed: HELD });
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

// --- A path that holds pages, and the preview (SPEC §27) ------------------------------------------------------------------------

const sync = require("./github-world.js");
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0xff, 0xfe]);
const NONE = { markdown: 0, markdownBundles: 0, html: 0, htmlBundles: 0, folders: 0, templates: 0, designs: 0, notSynced: 0, ifShown: 0, leftAlone: 0 };
const preview = (state, repo, branch, mappings) => ({ ...connect(state, repo, branch, mappings), op: "preview" });

/**
 * What the passes brought into a mapping's tree, counted as a preview counts: each document by its kind, a loose page by its
 * record's `shown`, every other file a loose page's record holds, written or a copy, as come in with a page that shows it, every
 * folder made beneath the root, each page listed as not synced, and every file under the path that no record holds and no such
 * entry names. `held` collects every file a record holds.
 */
function arrivedIn(w, root, path, held = new Set()) {
  const counts = { ...NONE };
  const shownIn = new Set();
  for (const [key, d] of w.store.entries()) {
    if (!/^docs\/[^/]+$/.test(key) || d.sync?.root !== root) continue;
    const id = key.slice("docs/".length);
    const rec = w.item(id);
    for (const p of [...Object.keys(rec.paths), ...Object.keys(rec.shown?.copies ?? {})]) {
      held.add(p);
      if (rec.shown && p !== rec.path) shownIn.add(p);
    }
    const v = w.store.get(`docs/${id}/versions/${d.currentVersion}`);
    if (d.kind === "template") counts.templates += 1;
    else if (d.kind === "design") counts.designs += 1;
    else counts[`${v.format === "markdown" ? "markdown" : "html"}${rec.shown ? "" : "Bundles"}`] += 1;
  }
  counts.folders = [...w.store.entries()].filter(([k, f]) => /^folders\/[^/]+$/.test(k) && f.sync?.root === root && k !== `folders/${root}`).length;
  const pages = (w.mapping(root).attention ?? []).filter((a) => a.docId === undefined);
  counts.notSynced = pages.length;
  counts.ifShown = shownIn.size;
  counts.leftAlone = Object.keys(w.files()).filter((p) => p.startsWith(`${path}/`) && !held.has(p) && !pages.some((a) => a.path === p)).length;
  return counts;
}

test("a path with pages connects when the folder is empty, and the first pass brings them in, as its preview counted, what a loose page shows included", async () => {
  const w = sync.world();
  const state = STATE("p");
  w.store.set(`githubLinks/${state}`, link("u-ana", "ana-gh", 4242, [{ id: 101, fullName: "ana-gh/notes", private: true, visibility: "private", defaultBranch: "main", installationId: 7 }]));
  w.push({
    ".bikeshedignore": "notes/drafts/\n",
    "notes/README.md": "# Notes\n",
    "notes/Plan.md": "# Plan\n",
    "notes/plan.md": "# An older plan\n",
    "notes/guide/index.md": "# Guide\n\n![](shot.png)\n",
    "notes/guide/shot.png": PNG,
    "notes/site/index.html": "<!doctype html><html><head><title>Site</title></head><body><p>Site</p></body></html>\n",
    "notes/site/style.css": "body { margin: 0 }\n",
    // A loose page beside the folders of what it shows, as a docs folder lays one out.
    "notes/about.html": '<!doctype html><html><head><title>About</title><link rel="stylesheet" href="css/site.css"></head><body><img src="pics/logo.png"></body></html>\n',
    "notes/css/site.css": "body { margin: 0 }\n",
    "notes/pics/logo.png": PNG,
    "notes/team/a.md": "# A\n",
    "notes/team/b.md": "# B\n",
    // Left alone: ignored, beneath a dot-folder, beneath node_modules.
    "notes/drafts/x.md": "# X\n",
    "notes/.cache/x.png": PNG,
    "notes/node_modules/pkg/index.js": "module.exports = 1;\n",
  });
  const mappings = [{ folderId: "plain", path: "notes" }];
  const body = { state, repoId: 101, branch: "main", mappings };
  const before = JSON.stringify([...w.store.entries()].sort());
  const asked = w.gh.requests.length;
  const seen = await w.op({ op: "preview", ...body });
  assert.equal(seen.status, 200, JSON.stringify(seen.body));
  assert.equal(seen.headers["cache-control"], "private, no-store");
  const counts = { ...NONE, markdown: 4, markdownBundles: 1, html: 1, htmlBundles: 1, folders: 1, notSynced: 1, ifShown: 2, leftAlone: 3 };
  assert.deepEqual(seen.body, { rows: [{ folderId: "plain", path: "notes", counts, notSynced: [{ path: "notes/plan.md", reason: "name-clash-on-github" }] }] });
  assert.equal(JSON.stringify([...w.store.entries()].sort()), before, "the preview writes nothing");
  assert.deepEqual(w.gh.requests.slice(asked).map((q) => `${q.method} ${q.path.replace(/\?.*$/, "")}`), [
    "POST /app/installations/7/access_tokens",
    "GET /repos/ana-gh/notes/branches/main",
    `GET /repos/ana-gh/notes/git/trees/${w.head().tree}`,
    `GET /repos/ana-gh/notes/git/blobs/${sync.gitSha("notes/drafts/\n")}`,
  ], "the branch, its tree once and its ignore file once");

  const r = await w.op({ op: "connect", ...body });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  await w.drain();
  assert.equal(w.mapping("plain").state, "connected");
  const held = new Set();
  assert.deepEqual(arrivedIn(w, "plain", "notes", held), counts, "what came in is what the preview counted");
  // File by file: what about.html shows came in with it, and nothing counted as left alone came in.
  const shown = ["notes/css/site.css", "notes/pics/logo.png"];
  const ruledOut = ["notes/.cache/x.png", "notes/drafts/x.md", "notes/node_modules/pkg/index.js"];
  assert.deepEqual(shown.filter((p) => held.has(p)), shown, "every file a loose page shows is held by a record");
  assert.deepEqual(ruledOut.filter((p) => held.has(p)), [], "no file counted as left alone is held by a record");
  assert.deepEqual([counts.ifShown, counts.leftAlone], [shown.length, ruledOut.length]);
  const team = [...w.store.entries()].find(([k, f]) => /^folders\/[^/]+$/.test(k) && f.name === "team");
  assert.deepEqual([team?.[1].parentId, team?.[1].sync?.root], ["plain", "plain"]);
});

test("preview counts each kind, lists at most five that won't sync, counts what comes in only if shown and what is left alone, and writes nothing", async () => {
  const github = GITHUB();
  const file = (path, sha = "f") => ({ path, mode: "100644", type: "blob", sha });
  github.branches[101].preview = { sha: "c101p", tree: "t101p" };
  github.trees["101:t101p"] = {
    tree: [
      file(".bikeshedignore", "ign"), file("LICENSE"),
      file("docs/a.md"), file("docs/b.markdown"), file("docs/page.html"), file("docs/old.htm"), file("docs/LICENSE"),
      file("docs/guide/index.md"), file("docs/guide/shot.png"), file("docs/site/index.html"), file("docs/site/style.css"),
      file("docs/team/c.md"), file("docs/drafts/x.md"), file("docs/.notes/y.md"),
      { path: "docs/link.md", mode: "120000", type: "blob", sha: "l" },
      ...[1, 2, 3, 4, 5, 6].flatMap((i) => [file(`docs/T${i}.md`), file(`docs/t${i}.md`)]),
      file("forms/invoice/index.html"), file("forms/brief.md"), file("forms/README.md"),
      // What a design's build writes stays inside the design's directory, which no loose page shows into: left alone.
      file("brand/acme/DESIGN.md"), file("brand/acme/exports/logo.svg"), file("brand/loose.md"),
    ],
  };
  github.blobs = { "101:ign": Buffer.from("docs/drafts/\n").toString("base64") };
  const w = world({ github, seed: { "folders/brand": folder("brand", "Brand", { kind: "design" }) } });
  const before = w.snapshot();
  const r = await w.op(preview(ANA_LINK, REPO.notes, "preview", [{ folderId: "handbook", path: "/docs/" }, { folderId: "forms", path: "forms" }, { folderId: "brand", path: "brand" }]));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.headers["cache-control"], "private, no-store");
  const twin = (i) => ({ path: `docs/t${i}.md`, reason: "name-clash-on-github" });
  assert.deepEqual(r.body, {
    rows: [
      {
        folderId: "handbook", path: "docs",
        // docs/LICENSE may be shown by a loose page; drafts/ is ignored and .notes/ a dot-folder.
        counts: { ...NONE, markdown: 9, markdownBundles: 1, html: 2, htmlBundles: 1, folders: 1, notSynced: 7, ifShown: 1, leftAlone: 2 },
        notSynced: [{ path: "docs/link.md", reason: "link-on-github" }, twin(1), twin(2), twin(3), twin(4)],
      },
      { folderId: "forms", path: "forms", counts: { ...NONE, templates: 2, notSynced: 1 }, notSynced: [{ path: "forms/README.md", reason: "not-a-template" }] },
      { folderId: "brand", path: "brand", counts: { ...NONE, designs: 1, notSynced: 1, leftAlone: 1 }, notSynced: [{ path: "brand/loose.md", reason: "not-a-design" }] },
    ],
  });
  assert.equal(w.snapshot(), before, "nothing written: no link spent or claimed, no kick, no claim, mapping or connection");
  assert.deepEqual(w.gh.requests.map((q) => `${q.method} ${q.path}`), [
    "POST /app/installations/7/access_tokens",
    "GET /repos/ana-gh/notes/branches/preview",
    "GET /repos/ana-gh/notes/git/trees/t101p?recursive=1",
    "GET /repos/ana-gh/notes/git/blobs/ign",
  ], "the tree read once and the ignore file once, however many rows");
  // The same link previews again, and still connects.
  assert.equal((await w.op(preview(ANA_LINK, REPO.notes, "preview", [{ folderId: "handbook", path: "docs" }]))).status, 200);
  assert.equal((await w.op(connect(ANA_LINK, REPO.notes, "preview", [{ folderId: "handbook", path: "docs" }]))).status, 200);
});

test("preview of a path not there yet counts nothing, and with no ignore file reads none", async () => {
  const w = world();
  const r = await w.op(preview(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "new/place" }]));
  assert.deepEqual(answer(r), { status: 200, body: { rows: [{ folderId: "handbook", path: "new/place", counts: NONE, notSynced: [] }] } });
  assert.equal(w.trees().length, 1);
  assert.equal(w.gh.requests.filter((q) => q.path.includes("/git/blobs/")).length, 0);
});

test("preview of a tree whose .bikeshedignore is over 1 MiB can't say what comes in, nor can connecting, and both say why in the pause's words without reading it", async () => {
  const github = GITHUB();
  github.trees["101:t101"].tree.push({ path: ".bikeshedignore", mode: "100644", type: "blob", sha: "big", size: 1_048_577 });
  const w = world({ github });
  const before = w.snapshot();
  const r = await w.op(preview(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "docs/handbook" }]));
  // The pause's own words, as the app says them (app/src/workspace/sync.ts), word for word.
  const app = readFileSync(join(__dirname, "..", "..", "app", "src", "workspace", "sync.ts"), "utf8");
  const pause = /case "ignore-too-large":[^`]*`([^`]*)`/.exec(app)?.[1];
  assert.equal(pause, ".bikeshedignore in ${repo} is over 1 MB, so Bikeshed can't tell what to leave alone. Nothing was changed. Make it smaller on GitHub.");
  assert.deepEqual(answer(r), { status: 409, body: { error: pause.replace("${repo}", "ana-gh/notes") } });
  // Connecting can't say what the path holds either, and refuses in the same words.
  assert.deepEqual(answer(await w.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "docs/handbook" }]))), answer(r));
  assert.equal(w.gh.requests.filter((q) => q.path.includes("/git/blobs/")).length, 0);
  assert.equal(w.snapshot(), before);
  // Exactly 1 MiB is read, as a pass reads it.
  github.trees["101:t101"].tree.at(-1).size = 1_048_576;
  github.blobs = { "101:big": Buffer.from("docs/handbook/\n").toString("base64") };
  const at1 = world({ github });
  const ok = await at1.op(preview(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "docs" }]));
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.deepEqual(at1.gh.requests.filter((q) => q.path.includes("/git/blobs/")).map((q) => q.path), ["/repos/ana-gh/notes/git/blobs/big"]);
});

/**
 * A branch `judged` on repository 101 holding `files` (path to text, each a file of mode 100644, or to an entry), its
 * .bikeshedignore among them when given, for the 4b-R37 cases.
 */
function judgedTree(files) {
  const github = GITHUB();
  github.branches[101].judged = { sha: "c101j", tree: "t101j" };
  github.blobs = {};
  const tree = [];
  for (const [path, v] of Object.entries(files)) {
    if (typeof v !== "string") tree.push({ path, ...v });
    else {
      const sha = `s${tree.length}`;
      github.blobs[`101:${sha}`] = Buffer.from(v).toString("base64");
      tree.push({ path, mode: "100644", type: "blob", sha });
    }
  }
  github.trees["101:t101j"] = { tree };
  return github;
}

test("a folder that isn't empty connects to a path whose only pages are ignored or left out, and connect reads the ignore file once", async () => {
  const github = judgedTree({
    ".bikeshedignore": "docs/drafts/\n*.wip.md\n",
    "docs/drafts/plan.md": "# Plan\n", "docs/notes.wip.md": "# WIP\n",
    "docs/node_modules/pkg/README.md": "# pkg\n", "docs/__MACOSX/._a.md": "x", "docs/.notes/a.md": "# a\n", "docs/.hidden.md": "# h\n",
    "docs/logo.png": "png",
  });
  const w = world({ github, seed: HELD });
  const seen = await w.op(preview(ANA_LINK, REPO.notes, "judged", [{ folderId: "handbook", path: "docs" }]));
  assert.deepEqual(seen.body.rows, [{ folderId: "handbook", path: "docs", counts: { ...NONE, ifShown: 1, leftAlone: 6 }, notSynced: [] }], "Brings in nothing, and nothing won't sync");
  w.gh.requests.length = 0;
  const r = await w.op(connect(ANA_LINK, REPO.notes, "judged", [{ folderId: "handbook", path: "docs" }]));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(w.store.get("folders/handbook").sync.path, "docs");
  // The installation's token is the preview's, still good.
  assert.deepEqual(w.gh.requests.filter((q) => q.method === "GET").map((q) => q.path), [
    "/repos/ana-gh/notes/branches/judged",
    "/repos/ana-gh/notes/git/trees/t101j?recursive=1",
    "/repos/ana-gh/notes/git/blobs/s0",
  ], "the branch, the tree once and the ignore file once");
});

/** 4b-R38's words: pages under `other`, a spelling a clone takes for `path`. */
const twinWords = (other, path, branch) =>
  `${other} on ${branch} has pages too, and a Mac or Windows clone sees it as the same folder as ${path}. Rename one of them on GitHub, or connect ${other} instead.`;

test("pages under another letter-case spelling of the path refuse connecting for an empty folder and one that isn't, as the preview's row says, word for word", async () => {
  const cases = [
    ["Docs for docs", { "Docs/a.md": "# A\n", "docs/logo.png": "png" }, "docs", "Docs"],
    ["pages under both spellings", { "Docs/a.md": "# A\n", "docs/b.md": "# B\n" }, "docs", "Docs"],
    ["a deeper segment", { "docs/Handbook/x.md": "# X\n" }, "docs/handbook", "docs/Handbook"],
    ["another Unicode form", { "Cafe\u0301/menu.md": "# Menu\n" }, "caf\u00e9", "Cafe\u0301"],
    ["a page that won't sync", { "Docs/x.md": { mode: "120000", type: "blob", sha: "l" } }, "docs", "Docs"],
  ];
  for (const [label, files, path, other] of cases) {
    for (const seed of [{}, HELD]) {
      const which = `${label}, ${seed === HELD ? "a folder that isn't empty" : "an empty folder"}`;
      const w = world({ github: judgedTree(files), seed });
      const before = w.snapshot();
      const seen = await w.op(preview(ANA_LINK, REPO.notes, "judged", [{ folderId: "handbook", path }]));
      const r = await w.op(connect(ANA_LINK, REPO.notes, "judged", [{ folderId: "handbook", path }]));
      assert.deepEqual(answer(r), { status: 409, body: { error: twinWords(other, path, "judged") } }, which);
      assert.equal(seen.body.rows[0].refusal, r.body.error, `${which}: the preview's row says what connect does`);
      assert.equal(w.snapshot(), before, `${which}: nothing written`);
    }
  }
});

test("another spelling of the path refuses only for pages that would come in or not sync there, and the exact path's pages still connect an empty folder", async () => {
  for (const [label, files] of [
    ["no page at all", { "Docs/logo.png": "png", "docs/a.md": "# A\n" }],
    ["pages only beneath node_modules or a dot-folder", { "Docs/node_modules/x/a.md": "# A\n", "Docs/.cache/b.md": "# B\n", "docs/a.md": "# A\n" }],
    ["pages only the ignore file matches", { ".bikeshedignore": "Docs/\n", "Docs/a.md": "# A\n", "docs/a.md": "# A\n" }],
  ]) {
    const w = world({ github: judgedTree(files) });
    const seen = await w.op(preview(ANA_LINK, REPO.notes, "judged", [{ folderId: "handbook", path: "docs" }]));
    assert.equal(seen.body.rows[0].refusal, undefined, label);
    assert.equal(seen.body.rows[0].counts.markdown, 1, `${label}: docs/a.md comes in`);
    const r = await w.op(connect(ANA_LINK, REPO.notes, "judged", [{ folderId: "handbook", path: "docs" }]));
    assert.equal(r.status, 200, `${label}: ${JSON.stringify(r.body)}`);
  }
});

test("a folder that isn't empty is refused for a path whose only pages are case twins, as its preview shows one that won't sync", async () => {
  const github = judgedTree({ "twins/Plan.md": "# Plan\n", "twins/plan.md": "# plan\n" });
  const w = world({ github, seed: HELD });
  const seen = await w.op(preview(ANA_LINK, REPO.notes, "judged", [{ folderId: "handbook", path: "twins" }]));
  assert.deepEqual(seen.body.rows[0].counts, { ...NONE, markdown: 1, notSynced: 1 });
  assert.deepEqual(seen.body.rows[0].notSynced, [{ path: "twins/plan.md", reason: "name-clash-on-github" }]);
  assert.equal(seen.body.rows[0].refusal, notEmpty("twins", "judged"));
  const before = w.snapshot();
  assert.deepEqual(answer(await w.op(connect(ANA_LINK, REPO.notes, "judged", [{ folderId: "handbook", path: "twins" }]))), { status: 409, body: { error: notEmpty("twins", "judged") } });
  assert.equal(w.snapshot(), before);
});

test("preview and connect agree: a folder that isn't empty is refused for pages exactly when the preview shows anything that comes in or won't sync, and for another spelling's pages whatever it shows", async () => {
  const LINK = { mode: "120000", type: "blob", sha: "l" };
  const cases = [
    ["an image alone", "document", { "docs/logo.png": "png" }, false],
    ["a page", "document", { "docs/a.md": "# A\n" }, true],
    ["a page in a folder", "document", { "docs/team/a.md": "# A\n" }, true],
    ["a page that is a link, which won't sync", "document", { "docs/a.md": LINK }, true],
    ["pages only beneath node_modules or a dot-folder", "document", { "docs/node_modules/x/a.md": "# A\n", "docs/.cache/b.md": "# B\n" }, false],
    ["pages only the ignore file matches", "document", { ".bikeshedignore": "/docs/\n", "docs/a.md": "# A\n" }, false],
    ["a README in a Templates folder, which won't sync", "template", { "docs/README.md": "# Forms\n" }, true],
    ["a page in a Design systems folder, which won't sync", "design", { "docs/notes.md": "# Notes\n" }, true],
    // Another spelling of the path: nothing of it comes in, yet a clone takes it for this folder (4b-R38).
    ["pages only under another spelling of the path", "document", { "Docs/a.md": "# A\n" }, "twin"],
  ];
  for (const [label, space, files, refused] of cases) {
    const kind = space === "document" ? {} : { kind: space };
    const seed = { "folders/judged": folder("judged", "Judged", kind), "folders/judged-sub": folder("judged-sub", "Sub", under("judged", ["judged"])) };
    const w = world({ github: judgedTree(files), seed });
    const seen = await w.op(preview(ANA_LINK, REPO.notes, "judged", [{ folderId: "judged", path: "docs" }]));
    assert.equal(seen.status, 200, `${label}: ${JSON.stringify(seen.body)}`);
    const row = seen.body.rows[0];
    const shows = Object.entries(row.counts).some(([k, n]) => !["folders", "ifShown", "leftAlone"].includes(k) && n > 0);
    assert.equal(shows, refused === true, `${label}: the preview ${refused === true ? "shows" : "shows nothing of"} what comes in or won't sync`);
    const r = await w.op(connect(ANA_LINK, REPO.notes, "judged", [{ folderId: "judged", path: "docs" }]));
    if (refused) {
      const error = refused === "twin" ? twinWords("Docs", "docs", "judged") : notEmpty("docs", "judged", "Judged");
      assert.deepEqual(answer(r), { status: 409, body: { error } }, label);
      assert.equal(row.refusal, r.body.error, `${label}: the preview's words are connect's`);
    } else {
      assert.equal(r.status, 200, `${label}: ${JSON.stringify(r.body)}`);
      assert.equal(row.refusal, undefined, label);
    }
  }
});

test("preview of a tree GitHub truncates says it is too large, as connecting does, and writes nothing", async () => {
  const github = GITHUB();
  github.trees["101:t101"].truncated = true;
  const w = world({ github });
  const before = w.snapshot();
  const r = await w.op(preview(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "docs/handbook" }]));
  assert.deepEqual(answer(r), { status: 409, body: { error: "ana-gh/notes on main is too large to connect: GitHub won't list all of its files at once." } });
  assert.equal(w.snapshot(), before);
});

test("preview's rows carry connect's refusals in its words: pages in a folder that isn't empty, a file in the way, a folder that isn't public", async () => {
  const w = world({ seed: HELD });
  const before = w.snapshot();
  const r = await w.op(preview(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "a" }, { folderId: "guides", path: "LICENSE" }, { folderId: "forms", path: "docs/guides" }]));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body.rows.map((row) => [row.folderId, row.refusal]), [
    ["handbook", notEmpty("a")],
    ["guides", "LICENSE on main is a file, not a folder."],
    ["forms", undefined],
  ]);
  assert.deepEqual(r.body.rows[1].counts, NONE);
  assert.equal(w.snapshot(), before);

  // A public repository: each folder that isn't public now is refused in its row, as connecting refuses it.
  const site = GITHUB();
  site.trees["202:t202"].tree.push(blob("news/a.md"));
  const pub = world({ github: site });
  const seen = await pub.op(preview(ANA_LINK, REPO.site, "main", [{ folderId: "site-news", path: "news" }, { folderId: "lapsed", path: "old" }]));
  assert.deepEqual(seen.body.rows.map((row) => [row.folderId, row.refusal]), [
    ["site-news", undefined],
    ["lapsed", "acme/site is public on GitHub, and Lapsed isn't public here. Make Lapsed public first, or choose a private repository."],
  ]);
  const refused = await pub.op(connect(ANA_LINK, REPO.site, "main", [{ folderId: "lapsed", path: "old" }]));
  assert.equal(refused.body.error, seen.body.rows[1].refusal, "the same words connecting answers");
});

test("preview refuses as connect does, before GitHub's tree is read: the flag, ownership, the link, push access, the branch, and a path", async () => {
  const expired = STATE("e");
  const w = world({ seed: { [`githubLinks/${expired}`]: link("u-ana", "ana-gh", 4242, [REPO.notes], { expireAt: Timestamp.fromMillis(Date.now() - 1000) }) } });
  const before = w.snapshot();
  const one = (folderId, path = "a") => [{ folderId, path }];
  const NOT_PUSHABLE = "That repository isn't one you can push to with Bikeshed's GitHub App. If you've just installed the App on it, start again from the folder.";
  const cases = [
    ["a stranger's folder", preview(BEN_LINK, REPO.handbook, "main", one("handbook")), { as: "ben-id" }, { status: 404, body: undefined }],
    ["a reader's folder", preview(BEN_LINK, REPO.handbook, "main", one("shared")), { as: "ben-id" }, { status: 403, body: undefined }],
    ["another account's link", preview(BEN_LINK, REPO.handbook, "main", one("handbook")), {}, { status: 404, body: undefined }],
    ["an expired link", preview(expired, REPO.notes, "main", one("handbook")), {}, { status: 404, body: undefined }],
    ["no link", preview(STATE("z"), REPO.notes, "main", one("handbook")), {}, { status: 404, body: undefined }],
    ["a repository not verified", { ...preview(ANA_LINK, REPO.notes, "main", one("handbook")), repoId: 102 }, {}, { status: 409, body: { error: NOT_PUSHABLE } }],
    ["a repository Ben can't push to", preview(BEN_LINK, REPO.notes, "main", one("ben-notes")), { as: "ben-id" }, { status: 409, body: { error: NOT_PUSHABLE } }],
    ["a folder in the Trash", preview(ANA_LINK, REPO.notes, "main", one("binned")), {}, { status: 409, body: { trashed: true, error: "this folder is in the Trash — restore it first" } }],
    ["a missing branch", preview(ANA_LINK, REPO.notes, "nope", one("handbook")), {}, { status: 409, body: { error: "There's no branch nope in ana-gh/notes." } }],
    ["a path that is no folder's", preview(ANA_LINK, REPO.notes, "main", one("handbook", "a/../b")), {}, { status: 409, body: { error: `"a/../b" isn't a folder path in a repository: use folder names separated by /, without "." or "..".` } }],
    ["a malformed request", { ...preview(ANA_LINK, REPO.notes, "main", one("handbook")), mappings: [] }, {}, { status: 400 }],
  ];
  for (const [label, body, opts, expected] of cases) {
    const r = answer(await w.op(body, opts));
    if (expected.body === undefined && expected.status === 400) assert.equal(r.status, 400, label);
    else assert.deepEqual(r, expected, label);
    // Every refusal is connect's own, word for word.
    const c = answer(await w.op({ ...body, op: "connect" }, opts));
    assert.deepEqual(c, r, `${label}: as connect answers`);
  }
  assert.equal(w.snapshot(), before, "no refusal writes anything");
  assert.deepEqual(w.trees(), [], "no tree was read for anyone who could not connect");

  // The flag decides it as it decides connecting, per caller: a bare 404, before anything is read. Ana is no superadmin.
  for (const mode of ["superadmins", "off"]) {
    process.env.BIKESHED_GITHUB_SYNC = mode;
    const off = world();
    assert.deepEqual(answer(await off.op(preview(ANA_LINK, REPO.notes, "main", one("handbook")))), { status: 404, body: undefined }, mode);
    assert.deepEqual(off.gh.requests, [], mode);
  }
});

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
