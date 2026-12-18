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
const admin = require("firebase-admin");
const sync = require("./github-world.js");
const { SLACK } = require("./slack.js");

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

/** A preview's counts when nothing at all comes in, matches or goes. */
const NONE = { markdown: 0, markdownBundles: 0, html: 0, htmlBundles: 0, folders: 0, templates: 0, designs: 0, notSynced: 0, ifShown: 0, leftAlone: 0, matched: 0, sent: 0 };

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

function world({ seed = {}, objects = {}, github = GITHUB(), trackQueries = true, kicks = true } = {}) {
  const { db, store } = fakeFirestore({ ...FOLDERS, ...LINKS(), ...seed }, { trackQueries });
  // Storage, as far as a version's bytes: what connecting reads of a document GitHub has at its path.
  const bucket = sync.fakeBucket();
  for (const [key, bytes] of Object.entries(objects)) bucket.objects.set(key, Buffer.from(bytes));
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
  const run = async (fn) => {
    const had = Object.getOwnPropertyDescriptor(admin, "storage");
    Object.defineProperty(admin, "storage", { configurable: true, value: () => ({ bucket: () => bucket }) });
    try {
      return await withFakeAdmin({ db: counted, idTokens }, fn);
    } finally {
      if (had) Object.defineProperty(admin, "storage", had);
      else delete admin.storage;
    }
  };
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
    bucket,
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

/**
 * A Markdown document `title` of Ana's in `folderId`, its one version stored as a publish stores it: its records (`seed`), and its
 * bytes by Storage key (`objects`), which connecting reads only of a document GitHub has at its path.
 */
function stored(id, title, folderId, text, extra = {}) {
  const files = { "index.md": text, "index.html": `<p>${text}</p>` };
  const bytes = Object.values(files).map((t) => Buffer.from(t));
  return {
    seed: {
      [`docs/${id}`]: { docId: id, title, folderId, ...owned("ana"), visibility: "private", currentVersion: "v1", createdAt: at, updatedAt: at, ...extra },
      [`docs/${id}/versions/v1`]: {
        versionId: "v1", format: "markdown", entry: "index.html", sourceEntry: "index.md", publishedAt: at,
        layout: "blobs", files: Object.keys(files), hashes: bytes.map(sync.sha256), sizes: bytes.map((b) => b.length),
      },
    },
    objects: Object.fromEntries(bytes.map((b) => [`docs/${id}/blobs/${sync.sha256(b)}`, b])),
  };
}
/** Several stored documents as one world's seed and objects. */
const together = (...list) => ({ seed: Object.assign({}, ...list.map((x) => x.seed)), objects: Object.assign({}, ...list.map((x) => x.objects)) });

/** A document of Ana's at home in Handbook, Held, which goes to `held.md` beneath the path: a folder that isn't empty, at a path no tree here has. */
const HELD = stored("hb-doc", "Held", "handbook", "# Held\n").seed;
/** Connect's words for a path in the folder and on the branch that differ (call 10). */
const differs = (path, name = "Handbook", branch = "main") => `${path} is in ${name} and on ${branch}, and they differ. Make them the same, rename one, or connect an empty folder.`;

test("a folder that isn't empty connects to a path holding pages at any depth, in any case, when none of its documents is at a path GitHub has; a folder named like a page is not one", async () => {
  for (const path of ["docs/handbook", "shelf.md", "docs", "a", "a/b", "upper", "pages", "old", "long", ""]) {
    const w = world({ seed: HELD });
    const r = await w.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path }]));
    assert.equal(r.status, 200, `${path}: ${JSON.stringify(r.body)}`);
    assert.equal(w.store.get("folders/handbook").sync.path, path);
    assert.deepEqual(w.bucket.downloads, [], `${path}: nothing of Held is read, since GitHub has nothing at held.md`);
  }
});

test("every document in the tree counts, at home, listed or in a subfolder, and one at a path GitHub has with other bytes refuses, by name; what is in the Trash, or deleted, doesn't count", async () => {
  const binned = { trashed: { at, by: "u-ana" } };
  // a/b/notes.md on main is GitHub's, with bytes no document here has.
  const holds = {
    "a document at home in it": [stored("d-home", "Notes", "handbook", "# Notes\n"), "a/b"],
    "a document listed in it": [stored("d-listed", "Notes", "guides", "# Notes\n", { placements: [{ folderId: "handbook", byUid: "u-ana" }], placedIn: ["handbook"] }), "a/b"],
    "a document in a subfolder": [together(stored("d-sub", "Notes", "hb-sub", "# Notes\n"), { seed: { "folders/hb-sub": folder("hb-sub", "b", under("handbook", ["handbook"])) }, objects: {} }), "a"],
  };
  for (const [label, [held, path]] of Object.entries(holds)) {
    const w = world(held);
    const before = w.snapshot();
    const r = await w.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path }]));
    assert.deepEqual(answer(r), { status: 409, body: { error: differs("a/b/notes.md") } }, label);
    assert.equal(w.snapshot(), before, `${label}: nothing written`);
  }
  // The second of two is named, by its own folder's name; an empty folder beside it takes its pages.
  const two = world(holds["a document at home in it"][0]);
  const r = await two.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "forms", path: "long" }, { folderId: "handbook", path: "a/b" }]));
  assert.deepEqual(answer(r), { status: 409, body: { error: differs("a/b/notes.md") } });
  // At the root, a README there.
  const whole = world(stored("d-readme", "README", "handbook", "# Handbook\n"));
  assert.deepEqual(answer(await whole.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "" }]))), { status: 409, body: { error: differs("README.md") } });

  const gone = world(together(
    stored("d-home", "Notes", "handbook", "# Notes\n", binned),
    // Named already, as one that went to GitHub once is: still nothing it holds is compared.
    stored("d-named", "Notes", "handbook", "# Notes\n", { ...binned, fileName: "notes.md" }),
    // A live one beside them, so the folder isn't empty and is compared.
    stored("d-live", "Held", "handbook", "# Held\n"),
    stored("d-purged", "Notes", "handbook", "# Notes\n", { purgedAt: at }),
    stored("d-listed", "Notes", "guides", "# Notes\n", { placedIn: ["handbook"], ...binned }),
  ));
  const ok = await gone.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "a/b" }]));
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(gone.store.get("folders/handbook").sync.path, "a/b");
  // A subfolder in the Trash took what it holds there with it.
  const binnedSub = world(together(stored("d-sub", "Notes", "hb-sub", "# Notes\n"), { seed: { "folders/hb-sub": folder("hb-sub", "b", { ...under("handbook", ["handbook"]), ...binned }) }, objects: {} }));
  assert.equal((await binnedSub.op(connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "a" }]))).status, 200);
  assert.deepEqual([...gone.bucket.downloads, ...binnedSub.bucket.downloads], [], "nothing in the Trash, or deleted, is read");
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
      error: `${RENAME_FIRST}Handbook/Notes and Handbook/notes — have the same name, ignoring capital letters; Handbook/Reports/Q1:Q2 — can't contain “:”.`,
      names: ["Handbook/Notes and Handbook/notes", "Handbook/Reports/Q1:Q2"],
      // Each folder to rename, by id: both of a pair, and the one deep in the tree.
      folders: [
        { id: "hb-notes", name: "Notes", why: "has the same name as a folder beside it, ignoring capital letters" },
        { id: "hb-notes2", name: "notes", why: "has the same name as a folder beside it, ignoring capital letters" },
        { id: "hb-q", name: "Q1:Q2", why: "can't contain “:”" },
      ],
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
  assert.deepEqual(answer(r), {
    status: 409,
    body: {
      error: `${RENAME_FIRST}${words.join("; ")}; and 3 more.`,
      names,
      folders: [
        { id: "hb-q", name: "A|B", why: "can't contain “|”" },
        ...Array.from({ length: 9 }, (_, i) => ({ id: `g${i + 1}`, name: `Q${String(i + 1).padStart(2, "0")}:`, why: "can't contain “:”" })),
      ],
    },
  });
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
      folders: [
        { id: "hb-dot", name: "Draft.", why: "can't end with “.”" },
        { id: "hb-space", name: "Notes ", why: "can't end with a space" },
        { id: "hb-tab", name: "Tab\there", why: "can't contain control characters, such as a tab or a line break" },
      ],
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

test("validation runs in order: the folders, the repository, the branch, the path, what differs at it, visibility, nesting, overlap", async () => {
  const first = async (mappings, repo, branch, as) => (await world().op(connect(as === "ben-id" ? BEN_LINK : ANA_LINK, repo, branch, mappings), { as })).body?.error;
  // A trashed folder before an unverified repository.
  assert.match(await first([{ folderId: "binned", path: ".github" }], { id: 999 }, "nope"), /Trash/);
  // The repository before the branch.
  assert.match(await first([{ folderId: "handbook", path: ".github" }], { id: 999 }, "nope"), /isn't one you can push to/);
  // The branch before the path.
  assert.match(await first([{ folderId: "handbook", path: ".github" }], REPO.notes, "nope"), /no branch/);
  // The path before its pages.
  assert.match(await first([{ folderId: "handbook", path: "a" }, { folderId: "guides", path: ".github" }], REPO.notes, "main"), /\.github/);
  // What differs before visibility.
  assert.match(await first([{ folderId: "handbook", path: "x" }], REPO.site, "main"), /isn't public/);
  const pagesFirst = GITHUB();
  pagesFirst.trees["202:t202"].tree.push(blob("x/a.md"));
  const w = world({ github: pagesFirst, ...stored("d-a", "A", "handbook", "# A\n") });
  assert.equal((await w.op(connect(ANA_LINK, REPO.site, "main", [{ folderId: "handbook", path: "x" }]))).body.error, differs("x/a.md"));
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

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0xff, 0xfe]);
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
  assert.equal(pause, ".bikeshedignore in ${repo} is too large or too complex for Bikeshed to check, so Bikeshed can't tell what to leave alone. Nothing was changed. Make it smaller or simpler on GitHub.");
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

test("preview of a tree whose .bikeshedignore costs too much to match refuses as for one over 1 MiB, and so does connecting, writing nothing", async () => {
  const github = GITHUB();
  const costly = `*${"a".repeat(120)}b*\n`.repeat(8_400);
  const { tree } = github.trees["101:t101"];
  tree.push({ path: ".bikeshedignore", mode: "100644", type: "blob", sha: "dear", size: costly.length });
  github.blobs = { "101:dear": Buffer.from(costly).toString("base64") };
  // Nowhere near the path connected: the file is matched against the whole tree, as it is read.
  for (let i = 0; i < 10; i++) tree.push({ path: `elsewhere/${i}${"a".repeat(235)}.md`, mode: "100644", type: "blob", sha: `e${i}`, size: 4 });
  const w = world({ github });
  const before = w.snapshot();
  const want = { status: 409, body: { error: ".bikeshedignore in ana-gh/notes is too large or too complex for Bikeshed to check, so Bikeshed can't tell what to leave alone. Nothing was changed. Make it smaller or simpler on GitHub." } };
  const mappings = [{ folderId: "handbook", path: "new/place" }];
  assert.deepEqual(answer(await w.op(preview(ANA_LINK, REPO.notes, "main", mappings))), want);
  assert.deepEqual(answer(await w.op(connect(ANA_LINK, REPO.notes, "main", mappings))), want);
  assert.equal(w.snapshot(), before, "neither writes, and the link is there to use again");
  github.blobs["101:dear"] = Buffer.from("elsewhere/\n").toString("base64");
  assert.equal((await world({ github }).op(preview(ANA_LINK, REPO.notes, "main", mappings))).status, 200);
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
      // Git's own name for the bytes, so a document holding the same bytes is the same page.
      const sha = sync.gitSha(v);
      github.blobs[`101:${sha}`] = Buffer.from(v).toString("base64");
      tree.push({ path, mode: "100644", type: "blob", sha, size: Buffer.byteLength(v) });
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
  assert.deepEqual(seen.body.rows, [{ folderId: "handbook", path: "docs", counts: { ...NONE, ifShown: 1, leftAlone: 6, sent: 1 }, notSynced: [] }], "Brings in nothing, nothing won't sync, and Held goes");
  w.gh.requests.length = 0;
  const r = await w.op(connect(ANA_LINK, REPO.notes, "judged", [{ folderId: "handbook", path: "docs" }]));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(w.store.get("folders/handbook").sync.path, "docs");
  // The installation's token is the preview's, still good.
  assert.deepEqual(w.gh.requests.filter((q) => q.method === "GET").map((q) => q.path), [
    "/repos/ana-gh/notes/branches/judged",
    "/repos/ana-gh/notes/git/trees/t101j?recursive=1",
    `/repos/ana-gh/notes/git/blobs/${sync.gitSha("docs/drafts/\n*.wip.md\n")}`,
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

test("a folder that isn't empty connects to a path whose only pages are case twins, its preview showing the one that won't sync beside what it sends", async () => {
  const github = judgedTree({ "twins/Plan.md": "# Plan\n", "twins/plan.md": "# plan\n" });
  const w = world({ github, seed: HELD });
  const seen = await w.op(preview(ANA_LINK, REPO.notes, "judged", [{ folderId: "handbook", path: "twins" }]));
  assert.deepEqual(seen.body.rows, [{ folderId: "handbook", path: "twins", counts: { ...NONE, markdown: 1, notSynced: 1, sent: 1 }, notSynced: [{ path: "twins/plan.md", reason: "name-clash-on-github" }] }]);
  assert.equal((await w.op(connect(ANA_LINK, REPO.notes, "judged", [{ folderId: "handbook", path: "twins" }]))).status, 200);
});

test("preview and connect agree: a folder holding a document is refused exactly when GitHub has its path with other bytes, and for another spelling's pages whatever it shows", async () => {
  const LINK = { mode: "120000", type: "blob", sha: "l" };
  const cases = [
    ["an image alone", { "docs/logo.png": "png" }, false],
    ["its page as it is", { "docs/a.md": "# A\n" }, false],
    ["its page, changed", { "docs/a.md": "# A, on GitHub\n" }, true],
    ["another page in a folder", { "docs/team/a.md": "# A\n" }, false],
    ["a link at its page's path", { "docs/a.md": LINK }, true],
    ["its page, changed, which the ignore file leaves alone", { ".bikeshedignore": "/docs/a.md\n", "docs/a.md": "# B\n" }, false],
    // Another spelling of the path: nothing of it comes in, yet a clone takes it for this folder (4b-R38).
    ["pages only under another spelling of the path", { "Docs/a.md": "# A\n" }, "twin"],
  ];
  for (const [label, files, refused] of cases) {
    const held = together(stored("d-a", "A", "judged", "# A\n"), { seed: { "folders/judged": folder("judged", "Judged"), "folders/judged-sub": folder("judged-sub", "Sub", under("judged", ["judged"])) }, objects: {} });
    const w = world({ github: judgedTree(files), ...held });
    const seen = await w.op(preview(ANA_LINK, REPO.notes, "judged", [{ folderId: "judged", path: "docs" }]));
    assert.equal(seen.status, 200, `${label}: ${JSON.stringify(seen.body)}`);
    const row = seen.body.rows[0];
    const r = await w.op(connect(ANA_LINK, REPO.notes, "judged", [{ folderId: "judged", path: "docs" }]));
    if (refused) {
      const error = refused === "twin" ? twinWords("Docs", "docs", "judged") : differs("docs/a.md", "Judged", "judged");
      assert.deepEqual(answer(r), { status: 409, body: { error } }, label);
      assert.equal(row.refusal, r.body.error, `${label}: the preview's words are connect's`);
    } else {
      assert.equal(r.status, 200, `${label}: ${JSON.stringify(r.body)}`);
      assert.equal(row.refusal, undefined, label);
    }
  }
});

test("preview and connect read a deep branch and a crowded one in seconds, for a folder holding a document as for an empty one", async () => {
  const deep = `docs/${"x/".repeat(400)}`;
  const files = {
    "docs/a.md": "# A\n",
    ...Object.fromEntries(Array.from({ length: 400 }, (_, i) => [`${deep}p${i}.md`, "same\n"])),
    // Pictures, so the crowd is read and compared, and none of it comes in.
    ...Object.fromEntries(Array.from({ length: 60_000 }, (_, i) => [`docs/img/${i}.png`, { mode: "100644", type: "blob", sha: "f".repeat(40), size: 1 }])),
  };
  const held = together(stored("d-a", "A", "judged", "# A\n"), { seed: { "folders/judged": folder("judged", "Judged") }, objects: {} });
  for (const [which, at, want] of [["holding its page", { folderId: "judged", path: "docs" }, { matched: 1 }], ["empty", { folderId: "judged", path: "docs" }, { markdown: 401 }]]) {
    const w = world({ github: judgedTree(files), ...(which === "empty" ? { seed: { "folders/judged": folder("judged", "Judged") } } : held) });
    const started = performance.now();
    const seen = await w.op(preview(ANA_LINK, REPO.notes, "judged", [at]));
    assert.equal(seen.status, 200, JSON.stringify(seen.body));
    const { counts, refusal } = seen.body.rows[0];
    assert.equal(refusal, undefined, which);
    assert.deepEqual({ ...counts, ...want }, counts, which);
    assert.equal((await w.op(connect(ANA_LINK, REPO.notes, "judged", [at]))).status, 200, which);
    const took = performance.now() - started;
    assert.ok(took < 3_000 * SLACK, `${which}: took ${took.toFixed(0)} ms`);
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

test("preview's rows carry connect's refusals in its words: a page that differs, a file in the way, a folder that isn't public", async () => {
  const w = world(stored("d-notes", "Notes", "handbook", "# Notes\n"));
  const before = w.snapshot();
  const r = await w.op(preview(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "a/b" }, { folderId: "guides", path: "LICENSE" }, { folderId: "forms", path: "docs/guides" }]));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body.rows.map((row) => [row.folderId, row.refusal]), [
    ["handbook", differs("a/b/notes.md")],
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

// --- Connecting when both sides hold pages (SPEC §27, call 10) -------------------------------------------------------------------

/** The shared world, with a link of Ana's for ana-gh/notes, and the body that connects Plain to notes on main. */
function bothSides() {
  const w = sync.world();
  const state = STATE("q");
  w.store.set(`githubLinks/${state}`, link("u-ana", "ana-gh", 4242, [{ id: 101, fullName: "ana-gh/notes", private: true, visibility: "private", defaultBranch: "main", installationId: 7 }]));
  return { w, body: { state, repoId: 101, branch: "main", mappings: [{ folderId: "plain", path: "notes" }] } };
}
/** A subfolder of Plain, by its name. */
const inPlain = (w, id, name, parent = "plain", ancestors = ["plain"]) => w.store.set(`folders/${id}`, sync.folder(id, name, parent, ancestors));
/** A Markdown bundle: its page, its rendering, and a picture it shows, so it is a directory on GitHub. */
const bundle = (page) => ({ files: { "index.md": page, "index.html": `<p>${page}</p>`, "shot.png": PNG }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
/** The documents whose sync root is `root`, by id. */
const docsIn = (w, root) => [...w.store.entries()].filter(([k, d]) => /^docs\/[^/]+$/.test(k) && d.sync?.root === root).map(([k]) => k.slice("docs/".length)).sort();
/** Connect's words for several paths in the folder and on the branch that differ. */
const differ = (path, more, name = "Plain") => `${path} and ${more} more are in ${name} and on main, and they differ. Make them the same, rename them, or connect an empty folder.`;

test("a folder holding documents connects to a path holding pages when no path differs: matched, sent and brought in, each on both sides once, the matching ones adopted with no commit and no version", async () => {
  const { w, body } = bothSides();
  inPlain(w, "plain-team", "team");
  inPlain(w, "plain-drafts", "drafts");
  // The same on both sides: a page, a bundle, and a page in a subfolder.
  w.publish("readme", "plain", { title: "README", ...sync.md("# Notes\n") });
  w.publish("guide", "plain", { title: "Guide", ...bundle("# Guide\n\n![](shot.png)\n") });
  w.publish("b", "plain-team", { title: "B", ...sync.md("# B\n") });
  // Bikeshed's alone: a page, one in a subfolder GitHub hasn't got, and a bundle GitHub has only the page of.
  w.publish("plan", "plain", { title: "Plan", ...sync.md("# Plan\n") });
  w.publish("idea", "plain-drafts", { title: "Idea", ...sync.md("# Idea\n") });
  w.publish("deck", "plain", { title: "Deck", ...bundle("# Deck\n") });
  // GitHub's alone: a page beside the subfolder's, and an HTML page.
  w.push({
    "notes/README.md": "# Notes\n",
    "notes/guide/index.md": "# Guide\n\n![](shot.png)\n",
    "notes/guide/shot.png": PNG,
    "notes/team/b.md": "# B\n",
    "notes/deck/index.md": "# Deck\n",
    "notes/team/a.md": "# A\n",
    "notes/old.html": "<!doctype html><html><head><title>Old</title></head><body><p>Old</p></body></html>\n",
  });
  const github = w.files();
  const head = w.head().sha;

  const seen = await w.op({ op: "preview", ...body });
  assert.equal(seen.status, 200, JSON.stringify(seen.body));
  assert.deepEqual(seen.body, { rows: [{ folderId: "plain", path: "notes", counts: { ...NONE, markdown: 1, html: 1, matched: 3, sent: 3 }, notSynced: [] }] });
  assert.equal((await w.op({ op: "connect", ...body })).status, 200);
  await w.drain();
  // The bundles the same, or the same as far as GitHub has them, are their documents' from the first pass (ruling 5a-R31).
  assert.deepEqual((w.mapping("plain").attention ?? []).filter((a) => a.docId === undefined), [], "no page waits after the connect's own passes");
  w.clock += sync.MIN;
  await w.kick();

  const now = w.files();
  assert.deepEqual(Object.keys(now).filter((p) => !Object.hasOwn(github, p)).sort(), ["notes/deck/shot.png", "notes/drafts/idea.md", "notes/plan.md"], "what Bikeshed alone had went");
  assert.deepEqual(Object.keys(github).filter((p) => now[p] !== github[p]), [], "nothing GitHub had was written over or removed");
  assert.notEqual(w.head().sha, head);
  // Every document here has a record, and every file under notes is one record's, once.
  const ids = docsIn(w, "plain");
  assert.equal(ids.length, 8, `six of Bikeshed's and two of GitHub's: ${ids}`);
  const held = new Map();
  for (const id of ids) {
    const rec = w.item(id);
    assert.ok(rec && Object.keys(rec.paths).length > 0, `${id} is on GitHub`);
    for (const p of Object.keys(rec.paths)) {
      assert.equal(held.get(p), undefined, `${p} is held once`);
      held.set(p, id);
    }
  }
  assert.deepEqual([...held.keys()].sort(), Object.keys(now).filter((p) => p.startsWith("notes/")).sort());
  assert.deepEqual([held.get("notes/team/a.md"), held.get("notes/old.html")].map((id) => w.doc(id).folderId), ["plain-team", "plain"], "GitHub's pages came in where they are");
  // The matching ones: no new version, recorded at their own version, nothing written for them.
  for (const id of ["readme", "guide", "b"]) {
    assert.deepEqual([w.doc(id).currentVersion, w.item(id).version, w.doc(id).sync.state], ["v1", "v1", "synced"], id);
  }
  assert.deepEqual(Object.keys(w.item("guide").paths).sort(), ["notes/guide/index.md", "notes/guide/shot.png"]);
  assert.deepEqual([w.doc("deck").currentVersion, Object.keys(w.item("deck").paths).sort()], ["v1", ["notes/deck/index.md", "notes/deck/shot.png"]], "the bundle GitHub had the page of: its page adopted, its picture sent");
  assert.deepEqual((w.mapping("plain").attention ?? []).filter((a) => a.docId === undefined), [], "no page waits");
});

const ACME = readFileSync(join(__dirname, "fixtures", "design", "acme", "DESIGN.md"), "utf8");
/** A Templates or a Design systems folder of Ana's, at the root, to connect in place of Plain. */
const spaceFolder = (w, id, name, kind) => w.store.set(`folders/${id}`, sync.folder(id, name, null, [], "ana", { kind }));

for (const [label, kind, setUp] of [
  ["a Markdown bundle", "document", (w) => {
    w.publish("one", "plain", { title: "Guide", ...bundle("# Guide\n\n![](shot.png)\n") });
    w.push({ "notes/guide/index.md": "# Guide\n\n![](shot.png)\n", "notes/guide/shot.png": PNG });
    return { folderId: "plain", path: "notes", at: "notes/guide", files: ["notes/guide/index.md", "notes/guide/shot.png"] };
  }],
  ["an HTML bundle", "document", (w) => {
    const page = '<!doctype html><html><head><title>Site</title><link rel="stylesheet" href="style.css"></head><body><p>Site</p></body></html>\n';
    w.publish("one", "plain", { title: "Site", files: { "index.html": page, "style.css": "body { margin: 0 }\n" }, format: "html", entry: "index.html" });
    w.push({ "notes/site/index.html": page, "notes/site/style.css": "body { margin: 0 }\n" });
    return { folderId: "plain", path: "notes", at: "notes/site", files: ["notes/site/index.html", "notes/site/style.css"] };
  }],
  ["a template", "template", (w) => {
    spaceFolder(w, "forms", "Forms", "template");
    const page = "<!doctype html><html><head><title>Invoice</title></head><body><p>[Client]</p></body></html>\n";
    w.publish("one", "forms", { title: "Invoice", kind: "template", files: { "index.html": page }, format: "html", entry: "index.html" });
    w.push({ "forms/invoice/index.html": page });
    return { folderId: "forms", path: "forms", at: "forms/invoice", files: ["forms/invoice/index.html"] };
  }],
  ["a design", "design", (w) => {
    spaceFolder(w, "brand", "Brand", "design");
    // What a design's build writes, index.html here, is never sent, so GitHub has DESIGN.md alone.
    w.publish("one", "brand", { title: "Acme", kind: "design", files: { "DESIGN.md": ACME, "index.html": "<!doctype html><p>Acme</p>\n" }, format: "html", entry: "index.html", sourceEntry: "DESIGN.md" });
    w.push({ "brand/acme/DESIGN.md": ACME });
    return { folderId: "brand", path: "brand", at: "brand/acme", files: ["brand/acme/DESIGN.md"] };
  }],
  // Laid out as the send lays each out, at its version's own paths, which the classifier reads as no unit of its own: a folder of
  // pages, or a loose page in a folder (ruling 5a-R37).
  ["an HTML bundle whose page is slides.html", "document", (w) => {
    const page = "<!doctype html><title>Deck</title><p>Deck</p>\n";
    w.publish("one", "plain", { title: "Deck", files: { "slides.html": page, "style.css": "p {}\n" }, format: "html", entry: "slides.html" });
    w.push({ "notes/deck/slides.html": page, "notes/deck/style.css": "p {}\n" });
    return { folderId: "plain", path: "notes", at: "notes/deck", files: ["notes/deck/slides.html", "notes/deck/style.css"] };
  }],
  ["a Markdown bundle holding another Markdown file", "document", (w) => {
    w.publish("one", "plain", { title: "Guide", files: { "index.md": "# Guide\n", "index.html": "<p>Guide</p>", "chapter.md": "# Chapter\n", "shot.png": PNG }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
    w.push({ "notes/guide/index.md": "# Guide\n", "notes/guide/chapter.md": "# Chapter\n", "notes/guide/shot.png": PNG });
    return { folderId: "plain", path: "notes", at: "notes/guide", files: ["notes/guide/chapter.md", "notes/guide/index.md", "notes/guide/shot.png"] };
  }],
  ["a Markdown bundle whose page is README.md", "document", (w) => {
    w.publish("one", "plain", { title: "Guide", files: { "README.md": "# Guide\n", "README.html": "<p>Guide</p>", "shot.png": PNG }, format: "markdown", entry: "README.html", sourceEntry: "README.md" });
    w.push({ "notes/guide/README.md": "# Guide\n", "notes/guide/shot.png": PNG });
    return { folderId: "plain", path: "notes", at: "notes/guide", files: ["notes/guide/README.md", "notes/guide/shot.png"] };
  }],
  ["a template whose page is main.html", "template", (w) => {
    spaceFolder(w, "forms", "Forms", "template");
    const page = "<!doctype html><html><head><title>Invoice</title></head><body><p>[Client]</p></body></html>\n";
    w.publish("one", "forms", { title: "Invoice", kind: "template", files: { "main.html": page, "README.md": "# How to fill it in\n" }, format: "html", entry: "main.html" });
    w.push({ "forms/invoice/main.html": page, "forms/invoice/README.md": "# How to fill it in\n" });
    return { folderId: "forms", path: "forms", at: "forms/invoice", files: ["forms/invoice/README.md", "forms/invoice/main.html"] };
  }],
]) {
  test(`${label} the same on both sides at connect joins its document: no page entry after the first pass, adopted with no commit, and the pass after writes nothing (rulings 5a-R31, 5a-R37)`, async () => {
    const { w, body } = bothSides();
    const { folderId, path, at: where, files } = setUp(w);
    const mapped = { ...body, mappings: [{ folderId, path }] };
    const head = w.head().sha;
    const row = (await w.op({ op: "preview", ...mapped })).body.rows[0];
    assert.deepEqual([row.refusal, row.counts.matched, row.counts.sent, row.notSynced], [undefined, 1, 0, []]);
    assert.equal((await w.op({ op: "connect", ...mapped })).status, 200);
    await w.drain();
    assert.equal(w.mapping(folderId).state, "connected");
    assert.deepEqual((w.mapping(folderId).attention ?? []).filter((a) => a.docId === undefined), [], "no page entry: GitHub's directory is the document's");
    assert.deepEqual(docsIn(w, folderId), ["one"], "and nothing came in beside it");
    assert.deepEqual([w.doc("one").currentVersion, w.doc("one").sync.state, w.doc("one").sync.path, w.item("one").version], ["v1", "synced", where, "v1"]);
    assert.deepEqual(Object.keys(w.item("one").paths).sort(), files, "adopted where GitHub has it");
    assert.equal(w.item("one").pr, undefined);
    assert.equal(w.head().sha, head, "no commit");
    // The pass after: nothing to do on either side.
    const asked = w.gh.requests.length;
    const before = JSON.stringify([...w.store.entries()].filter(([k]) => k.startsWith("docs/") || k.startsWith("folders/")).sort());
    w.clock += sync.MIN;
    await w.kick();
    assert.deepEqual(w.gh.requests.slice(asked).filter((r) => r.method !== "GET").map((r) => `${r.method} ${r.path}`), [], "writes nothing to GitHub");
    assert.equal(JSON.stringify([...w.store.entries()].filter(([k]) => k.startsWith("docs/") || k.startsWith("folders/")).sort()), before, "nor to any document or folder");
    assert.deepEqual([w.head().sha, (w.mapping(folderId).attention ?? []).filter((a) => a.docId === undefined)], [head, []]);
  });
}

test("a document filed in the folder names the folder's documents only where it would sync from there, as seeding names them", async () => {
  // Filed in Plain from an unsynced folder, already named plan.html. With no grant its listing is no sync home (lib/github/marker.ts
  // `syncHome`), so seeding never weighs its name: Plan is plan.md, which GitHub has with other bytes.
  const filed = (grant) => {
    const { w, body } = bothSides();
    w.store.set("folders/elsewhere", sync.folder("elsewhere", "Elsewhere", null, []));
    w.publish("f", "elsewhere", { title: "Plan page", files: { "index.html": "<!doctype html><title>P</title><p>P</p>\n" }, format: "html", entry: "index.html" });
    Object.assign(w.doc("f"), { fileName: "plan.html", placedIn: ["plain"], placements: [{ folderId: "plain", byUid: "u-ana", at: sync.at }], ...(grant ? { viewers: ["folder:plain"] } : {}) });
    w.publish("p", "plain", { title: "Plan", ...sync.md("# Plan in Bikeshed\n") });
    w.push({ "notes/plan.md": "# Plan on GitHub\n" });
    return { w, body };
  };
  const ungranted = filed(false);
  const words = differs("notes/plan.md", "Plain");
  assert.equal((await ungranted.w.op({ op: "preview", ...ungranted.body })).body.rows[0].refusal, words);
  assert.deepEqual(answer(await ungranted.w.op({ op: "connect", ...ungranted.body })), { status: 409, body: { error: words } });
  // Granting, its listing is its sync home: its name is Plain's, so Plan is plan-2.md, as seeding then gives it, and GitHub's plan.md
  // waits for plan.html's name.
  const granted = filed(true);
  const row = (await granted.w.op({ op: "preview", ...granted.body })).body.rows[0];
  assert.deepEqual([row.refusal, row.counts.sent, row.notSynced], [undefined, 2, [{ path: "notes/plan.md", reason: "taken-in-bikeshed" }]]);
  assert.equal((await granted.w.op({ op: "connect", ...granted.body })).status, 200);
  await granted.w.drain();
  assert.deepEqual([granted.w.doc("p").fileName, granted.w.doc("f").sync?.via, granted.w.doc("p").sync.state], ["plan-2.md", "plain", "synced"]);
  assert.equal((granted.w.gh.state.pulls[101] ?? []).length, 0, "and no pull request");
});

test("the caps are one connect's, across every mapping it holds, and the too-many words name the root by its repository", async () => {
  const { w, body } = bothSides();
  w.store.set("folders/second", sync.folder("second", "Second", null, []));
  const files = {};
  for (let i = 0; i < 60; i++) {
    w.publish(`a${String(i).padStart(2, "0")}`, "plain", { title: `A${i}`, ...sync.md(`# A${i}\n`) });
    files[`notes/a${i}.md`] = `# A${i}\n`;
  }
  for (let i = 0; i < 41; i++) {
    w.publish(`b${String(i).padStart(2, "0")}`, "second", { title: `B${i}`, ...sync.md(`# B${i}\n`) });
    files[`more/b${i}.md`] = `# B${i}\n`;
  }
  w.push(files);
  const two = { ...body, mappings: [{ folderId: "plain", path: "notes" }, { folderId: "second", path: "more" }] };
  const words = "Second and more on main share too many pages to compare while connecting. Connect an empty folder, or move some documents out first.";
  const rows = (await w.op({ op: "preview", ...two })).body.rows;
  assert.deepEqual(rows.map((r) => [r.refusal, r.counts.matched]), [[undefined, 60], [words, 0]], "60 and 41 are each within it, together past it");
  assert.deepEqual(answer(await w.op({ op: "connect", ...two })), { status: 409, body: { error: words } });
  assert.equal((await w.op({ op: "preview", ...body, mappings: [{ folderId: "second", path: "more" }] })).body.rows[0].refusal, undefined, "Second alone is within it");

  // At the repository's root, by its name.
  const root = bothSides();
  const atRoot = {};
  for (let i = 0; i < 101; i++) {
    root.w.publish(`r${String(i).padStart(3, "0")}`, "plain", { title: `R${i}`, ...sync.md(`# R${i}\n`) });
    atRoot[`r${i}.md`] = `# R${i}\n`;
  }
  root.w.push(atRoot);
  const rootWords = "Plain and the root of ana-gh/notes on main share too many pages to compare while connecting. Connect an empty folder, or move some documents out first.";
  const whole = { ...root.body, mappings: [{ folderId: "plain", path: "" }] };
  assert.equal((await root.w.op({ op: "preview", ...whole })).body.rows[0].refusal, rootWords);
  assert.deepEqual(answer(await root.w.op({ op: "connect", ...whole })), { status: 409, body: { error: rootWords } });
});

test("connecting lists at most 2,000 documents of a tree: one more refuses before anything is compared, preview and connect alike, so a large tree never runs past Hosting's minute (ruling 5a-R56)", async () => {
  const { CONNECT_LIST_DOCS } = require("../lib/lib/github/compare.js");
  assert.equal(CONNECT_LIST_DOCS, 2000);
  /**
   * Plain holding `n` documents in all, at home in it and in a subfolder, `filed` of them filed there from elsewhere; GitHub's notes
   * holding a page. The rest are document records as a listing reads them, whatever they hold.
   */
  const holding = (n, filed = 1) => {
    const { w, body } = bothSides();
    inPlain(w, "plain-team", "team");
    w.publish("readme", "plain", { title: "README", ...sync.md("# Notes\n") });
    w.store.set("folders/elsewhere", sync.folder("elsewhere", "Elsewhere", null, []));
    w.publish("filed", "elsewhere", { title: "Filed", ...sync.md("# Filed\n") });
    const listing = { placedIn: ["plain-team"], placements: [{ folderId: "plain-team", byUid: "u-ana", at: sync.at }] };
    Object.assign(w.doc("filed"), listing);
    const bare = (i, folderId) => ({ title: `Bulk ${i}`, folderId, ownerUid: "u-ana", ownerEmail: "ana@example.com" });
    for (let i = 1; i < filed; i++) w.store.set(`docs/filed${String(i).padStart(4, "0")}`, { ...bare(i, "elsewhere"), ...listing });
    for (let i = 0; i < n - 1 - filed; i++) w.store.set(`docs/bulk${String(i).padStart(4, "0")}`, bare(i, i % 2 === 0 ? "plain" : "plain-team"));
    w.push({ "notes/README.md": "# Notes\n", "notes/other.md": "# Other\n" });
    return { w, body };
  };
  const words = "Plain holds too many documents to compare with notes on main while connecting, counting those in the Trash. Connect an empty folder, or first move some documents out or delete some in the Trash for good.";
  for (const filed of [1, 3]) {
    const at = holding(2000, filed);
    assert.equal((await at.w.op({ op: "preview", ...at.body })).body.rows[0].refusal, undefined, `2,000 are compared, ${filed} filed`);
    const past = holding(2001, filed);
    assert.equal((await past.w.op({ op: "preview", ...past.body })).body.rows[0].refusal, words, `2,001 refuse, ${filed} filed`);
    assert.deepEqual(answer(await past.w.op({ op: "connect", ...past.body })), { status: 409, body: { error: words } });
    assert.equal(past.w.mapping("plain"), undefined, "nothing connected");
  }
  // Past it at home alone, it refuses at that count, and asks for no filed document at all.
  const home = holding(2002, 1);
  const asked = [];
  const collection = home.w.db.collection.bind(home.w.db);
  home.w.db.collection = (name) => {
    const c = collection(name);
    const where = c.where.bind(c);
    if (name === "docs") c.where = (field, ...rest) => (asked.push(field), where(field, ...rest));
    return c;
  };
  assert.equal((await home.w.op({ op: "preview", ...home.body })).body.rows[0].refusal, words);
  assert.deepEqual([asked.includes("folderId"), asked.includes("placedIn")], [true, false]);
});

test("a document GitHub has nothing at costs no listing of its version's files: only one GitHub has something of its name is laid out", async () => {
  const { w, body } = bothSides();
  // Versions stored under a prefix of their own, as before ADR 0036: listing one is a Storage call.
  for (let i = 0; i < 5; i++) w.publish(`n${i}`, "plain", { title: `New ${i}`, ...sync.md(`# New ${i}\n`), legacy: true });
  w.publish("same", "plain", { title: "Same", ...sync.md("# Same\n"), legacy: true });
  w.push({ "notes/same.md": "# Same\n" });
  const listed = [];
  const getFiles = w.bucket.getFiles;
  w.bucket.getFiles = (q) => (listed.push(q.prefix), getFiles(q));
  const row = (await w.op({ op: "preview", ...body })).body.rows[0];
  assert.deepEqual([row.refusal, row.counts.matched, row.counts.sent], [undefined, 1, 5]);
  assert.deepEqual(listed, ["docs/same/v1/"], "one listing, of the document GitHub has a page of its name");
  assert.deepEqual(w.bucket.downloads, ["docs/same/v1/index.md"], "and one read, of its page");
});

test("a design whose built files GitHub holds beside it, index.html, exports/ and _design/, is the same on both sides: never a file more", async () => {
  const { w, body } = bothSides();
  spaceFolder(w, "brand", "Brand", "design");
  w.publish("acme", "brand", { title: "Acme", kind: "design", files: { "DESIGN.md": ACME, "index.html": "<!doctype html><p>Acme</p>\n" }, format: "html", entry: "index.html", sourceEntry: "DESIGN.md" });
  // What its build wrote, committed on GitHub with other bytes: no unit there holds it (lib/github/inbound.ts `leftOut`).
  w.push({ "brand/acme/DESIGN.md": ACME, "brand/acme/index.html": "<!doctype html><p>Built elsewhere</p>\n", "brand/acme/exports/tokens.json": "{}\n", "brand/acme/_design/x.css": "a{}\n" });
  const mapped = { ...body, mappings: [{ folderId: "brand", path: "brand" }] };
  const head = w.head().sha;
  const row = (await w.op({ op: "preview", ...mapped })).body.rows[0];
  assert.deepEqual([row.refusal, row.counts.matched], [undefined, 1]);
  assert.equal((await w.op({ op: "connect", ...mapped })).status, 200);
  await w.drain();
  assert.deepEqual([w.doc("acme").sync.state, w.item("acme").pr, w.head().sha], ["synced", undefined, head], "adopted, no pull request, no commit");
});

test("a directory GitHub holds with no unit, pictures alone, is no file more: the document is sent beside it (ruling 5a-R35)", async () => {
  const { w, body } = bothSides();
  w.publish("images", "plain", { title: "Images", ...bundle("# Images\n") });
  w.push({ "notes/images/logo.png": PNG });
  const row = (await w.op({ op: "preview", ...body })).body.rows[0];
  assert.deepEqual([row.refusal, row.counts.matched, row.counts.sent], [undefined, 0, 1]);
  assert.equal((await w.op({ op: "connect", ...body })).status, 200);
  await w.drain();
  assert.deepEqual([w.doc("images").sync.state, Object.hasOwn(w.files(), "notes/images/logo.png"), (w.gh.state.pulls[101] ?? []).length], ["synced", true, 0]);
});

test("a bundle whose directory GitHub holds as a folder of pages, or as a unit of another kind, is refused by kind (ruling 5a-R36)", async () => {
  const words = "notes/guide is a folder on one side and a document on the other. Rename one of them.";
  for (const [label, files] of [
    ["a folder of pages", { "notes/guide/notes.md": "# Notes\n", "notes/guide/setup.md": "# Setup\n" }],
    ["its own page and picture beside another page, a folder as MkDocs lays one out", { "notes/guide/index.md": "# Guide\n", "notes/guide/shot.png": PNG, "notes/guide/notes.md": "# Notes\n" }],
    ["an HTML bundle", { "notes/guide/index.html": "<!doctype html><title>Guide</title><p>Guide</p>\n" }],
  ]) {
    const { w, body } = bothSides();
    w.publish("guide", "plain", { title: "Guide", ...bundle("# Guide\n") });
    w.push(files);
    const before = JSON.stringify([...w.store.entries()].sort());
    assert.equal((await w.op({ op: "preview", ...body })).body.rows[0].refusal, words, label);
    assert.deepEqual(answer(await w.op({ op: "connect", ...body })), { status: 409, body: { error: words } }, label);
    assert.equal(JSON.stringify([...w.store.entries()].sort()), before, `${label}: nothing written`);
  }
});

test("the unit a directory document comes back as, holding a page more, differs: an AGENTS.md or a VOICE.md in a Markdown bundle, another page in an HTML bundle, a README beside a template's page or a design's DESIGN.md (ruling 5a-R39)", async () => {
  const site = "<!doctype html><title>Site</title><p>Site</p>\n";
  const invoice = "<!doctype html><html><head><title>Invoice</title></head><body><p>[Client]</p></body></html>\n";
  for (const [label, setUp] of [
    ["an AGENTS.md in a Markdown bundle", (w) => {
      w.publish("one", "plain", { title: "Guide", ...bundle("# Guide\n") });
      w.push({ "notes/guide/index.md": "# Guide\n", "notes/guide/shot.png": PNG, "notes/guide/AGENTS.md": "Keep it short.\n" });
      return { folderId: "plain", path: "notes", name: "Plain", at: "notes/guide" };
    }],
    ["a VOICE.md in a Markdown bundle", (w) => {
      w.publish("one", "plain", { title: "Guide", ...bundle("# Guide\n") });
      w.push({ "notes/guide/index.md": "# Guide\n", "notes/guide/shot.png": PNG, "notes/guide/VOICE.md": "Plain words.\n" });
      return { folderId: "plain", path: "notes", name: "Plain", at: "notes/guide" };
    }],
    ["another page in an HTML bundle", (w) => {
      w.publish("one", "plain", { title: "Site", files: { "index.html": site, "style.css": "p {}\n" }, format: "html", entry: "index.html" });
      w.push({ "notes/site/index.html": site, "notes/site/style.css": "p {}\n", "notes/site/about.html": "<p>About</p>\n" });
      return { folderId: "plain", path: "notes", name: "Plain", at: "notes/site" };
    }],
    ["a README beside a template's page", (w) => {
      spaceFolder(w, "forms", "Forms", "template");
      w.publish("one", "forms", { title: "Invoice", kind: "template", files: { "index.html": invoice }, format: "html", entry: "index.html" });
      w.push({ "forms/invoice/index.html": invoice, "forms/invoice/README.md": "# How to fill it in\n" });
      return { folderId: "forms", path: "forms", name: "Forms", at: "forms/invoice" };
    }],
    ["a README beside a design's DESIGN.md", (w) => {
      spaceFolder(w, "brand", "Brand", "design");
      w.publish("one", "brand", { title: "Acme", kind: "design", files: { "DESIGN.md": ACME, "index.html": "<!doctype html><p>Acme</p>\n" }, format: "html", entry: "index.html", sourceEntry: "DESIGN.md" });
      w.push({ "brand/acme/DESIGN.md": ACME, "brand/acme/README.md": "# Acme\n" });
      return { folderId: "brand", path: "brand", name: "Brand", at: "brand/acme" };
    }],
  ]) {
    const { w, body } = bothSides();
    const { folderId, path, name, at: where } = setUp(w);
    const mapped = { ...body, mappings: [{ folderId, path }] };
    const words = differs(where, name);
    const before = JSON.stringify([...w.store.entries()].sort());
    assert.equal((await w.op({ op: "preview", ...mapped })).body.rows[0].refusal, words, label);
    assert.deepEqual(answer(await w.op({ op: "connect", ...mapped })), { status: 409, body: { error: words } }, label);
    assert.equal(JSON.stringify([...w.store.entries()].sort()), before, `${label}: nothing written`);
  }
});

test("a directory document's page or picture in another letter case on GitHub, beside its own or instead of it, refuses in the letter-case words (ruling 5a-R39)", async () => {
  const words = (mine, theirs) => `${mine} in Plain and ${theirs} on main differ only in letter case. Rename one of them.`;
  for (const [label, files, mine, theirs, asLink] of [
    ["its page twinned", { "notes/guide/index.md": "# Guide\n", "notes/guide/Index.md": "# Other\n", "notes/guide/shot.png": PNG }, "notes/guide/index.md", "notes/guide/Index.md"],
    ["its picture twinned", { "notes/guide/index.md": "# Guide\n", "notes/guide/shot.png": PNG, "notes/guide/SHOT.png": Buffer.from("another picture") }, "notes/guide/shot.png", "notes/guide/SHOT.png"],
    ["its page in another case alone", { "notes/guide/Index.md": "# Guide\n", "notes/guide/shot.png": PNG }, "notes/guide/index.md", "notes/guide/Index.md"],
    // No unit would hold a link, yet a clone holds one of the two all the same.
    ["a link at its page's path in another case", { "notes/guide/Index.md": "index.md", "notes/guide/shot.png": PNG }, "notes/guide/index.md", "notes/guide/Index.md", true],
  ]) {
    const { w, body } = bothSides();
    w.publish("guide", "plain", { title: "Guide", ...bundle("# Guide\n") });
    w.push(files);
    if (asLink) w.gh.state.trees[`101:${w.head().tree}`].tree.find((e) => e.path === theirs).mode = "120000";
    const before = JSON.stringify([...w.store.entries()].sort());
    assert.equal((await w.op({ op: "preview", ...body })).body.rows[0].refusal, words(mine, theirs), label);
    assert.deepEqual(answer(await w.op({ op: "connect", ...body })), { status: 409, body: { error: words(mine, theirs) } }, label);
    assert.equal(JSON.stringify([...w.store.entries()].sort()), before, `${label}: nothing written`);
  }
});

test("a README that differs on the two sides is refused, by name, in the preview and at connect", async () => {
  const { w, body } = bothSides();
  w.publish("readme", "plain", { title: "README", ...sync.md("# Notes\n") });
  // As long as Bikeshed's, so only its bytes tell them apart.
  w.push({ "notes/README.md": "# NOTES\n", "notes/a.md": "# A\n" });
  const before = JSON.stringify([...w.store.entries()].sort());
  const words = differs("notes/README.md", "Plain");
  const seen = await w.op({ op: "preview", ...body });
  assert.equal(seen.body.rows[0].refusal, words);
  assert.deepEqual(answer(await w.op({ op: "connect", ...body })), { status: 409, body: { error: words } });
  assert.equal(JSON.stringify([...w.store.entries()].sort()), before, "nothing written");
});

test("several differing paths name the first and count the rest: a page, a filed one, and a bundle GitHub has a file more of", async () => {
  const { w, body } = bothSides();
  w.store.set("folders/elsewhere", sync.folder("elsewhere", "Elsewhere", null, []));
  w.publish("readme", "plain", { title: "README", ...sync.md("# Notes\n") });
  w.publish("guide", "plain", { title: "Guide", ...bundle("# Guide\n") });
  // Ana's own, at home elsewhere and filed in Plain.
  w.publish("plan", "elsewhere", { title: "Plan", ...sync.md("# Plan\n") });
  Object.assign(w.doc("plan"), { placedIn: ["plain"], placements: [{ folderId: "plain", byUid: "u-ana" }] });
  w.publish("same", "plain", { title: "Same", ...sync.md("# Same\n") });
  w.push({
    "notes/README.md": "# Notes, on GitHub\n",
    "notes/guide/index.md": "# Guide\n",
    "notes/guide/shot.png": PNG,
    "notes/guide/more.png": PNG,
    "notes/plan.md": "# Plan, on GitHub\n",
    "notes/same.md": "# Same\n",
  });
  const words = differ("notes/README.md", 2);
  assert.equal((await w.op({ op: "preview", ...body })).body.rows[0].refusal, words);
  assert.deepEqual(answer(await w.op({ op: "connect", ...body })), { status: 409, body: { error: words } });
});

test("a letter-case pair, and a folder against a document at one path, are refused by name", async () => {
  const cases = [
    ["a page in another letter case", (w) => w.publish("plan", "plain", { title: "Plan", ...sync.md("# Plan\n") }), { "notes/Plan.md": "# Plan\n" },
      "notes/plan.md in Plain and notes/Plan.md on main differ only in letter case. Rename one of them."],
    ["a folder in another letter case", (w) => (inPlain(w, "plain-team", "Team"), w.publish("x", "plain-team", { title: "X", ...sync.md("# X\n") })), { "notes/team/y.md": "# Y\n" },
      "notes/Team in Plain and notes/team on main differ only in letter case. Rename one of them."],
    ["a page where GitHub has a folder", (w) => w.publish("plan", "plain", { title: "Plan", ...sync.md("# Plan\n") }), { "notes/plan.md/cover.png": PNG },
      "notes/plan.md is a folder on one side and a document on the other. Rename one of them."],
    ["a bundle where GitHub has a file", (w) => w.publish("guide", "plain", { title: "Guide", ...bundle("# Guide\n") }), { "notes/guide": "a file\n" },
      "notes/guide is a folder on one side and a document on the other. Rename one of them."],
    ["a folder where GitHub has a file", (w) => (inPlain(w, "plain-team", "team"), w.publish("x", "plain-team", { title: "X", ...sync.md("# X\n") })), { "notes/team": "a file\n" },
      "notes/team is a folder on one side and a document on the other. Rename one of them."],
  ];
  for (const [label, seed, files, words] of cases) {
    const { w, body } = bothSides();
    seed(w);
    // The same on both sides, so a compare made before the names are judged would read it.
    w.publish("same", "plain", { title: "Same", ...sync.md("# Same\n") });
    w.push({ ...files, "notes/a.md": "# A\n", "notes/same.md": "# Same\n" });
    const before = JSON.stringify([...w.store.entries()].sort());
    assert.equal((await w.op({ op: "preview", ...body })).body.rows[0].refusal, words, label);
    assert.deepEqual(answer(await w.op({ op: "connect", ...body })), { status: 409, body: { error: words } }, label);
    assert.equal(JSON.stringify([...w.store.entries()].sort()), before, `${label}: nothing written`);
    assert.deepEqual(w.bucket.downloads, [], `${label}: named before any byte is read`);
  }
});

test("more than 100 documents or 50 MiB to compare is refused with the too-many words, before any byte is read", async () => {
  const TOO_MANY = "Plain and notes on main share too many pages to compare while connecting. Connect an empty folder, or move some documents out first.";
  const many = (n) => {
    const { w, body } = bothSides();
    const files = {};
    for (let i = 0; i < n; i++) {
      w.publish(`p${String(i).padStart(3, "0")}`, "plain", { title: `P${i}`, ...sync.md(`# P${i}\n`) });
      files[`notes/p${i}.md`] = `# P${i}\n`;
    }
    w.push(files);
    return { w, body };
  };
  const over = many(101);
  assert.equal((await over.w.op({ op: "preview", ...over.body })).body.rows[0].refusal, TOO_MANY);
  assert.deepEqual(answer(await over.w.op({ op: "connect", ...over.body })), { status: 409, body: { error: TOO_MANY } });
  assert.deepEqual(over.w.bucket.downloads, []);
  const at100 = many(100);
  const row = (await at100.w.op({ op: "preview", ...at100.body })).body.rows[0];
  assert.deepEqual([row.refusal, row.counts.matched], [undefined, 100]);

  // Documents both sides have, each a mebibyte under the most that is ever sent or compared (lib/github/laidout.ts `MAX_FILE_BYTES`),
  // as many as fit in 50 MiB, and one of the rest: no file over that most, and the bytes to compare counted over them together.
  const { MAX_FILE_BYTES } = require("../lib/lib/github/laidout.js");
  const MiB = 1024 * 1024;
  const LARGE = MAX_FILE_BYTES - MiB;
  const LARGES = Math.floor((50 * MiB) / LARGE);
  const REST = 50 * MiB - LARGES * LARGE;
  const big = (rest) => {
    const { w, body } = bothSides();
    const files = { "notes/more.md": "# More\n" };
    const sizes = { "notes/more.md": rest };
    for (let i = 0; i < LARGES; i++) {
      w.publish(`big${i}`, "plain", { title: `Big${i}`, ...sync.md(`# Big${i}\n`), sizes: { "index.md": LARGE } });
      files[`notes/big${i}.md`] = `# Big${i}\n`;
      sizes[`notes/big${i}.md`] = LARGE;
    }
    w.publish("more", "plain", { title: "More", ...sync.md("# More\n"), sizes: { "index.md": rest } });
    w.push(files, { sizes });
    return { w, body };
  };
  const heavy = big(REST + 1);
  assert.equal((await heavy.w.op({ op: "preview", ...heavy.body })).body.rows[0].refusal, TOO_MANY);
  assert.deepEqual(answer(await heavy.w.op({ op: "connect", ...heavy.body })), { status: 409, body: { error: TOO_MANY } });
  assert.deepEqual(heavy.w.bucket.downloads, []);
  const atCap = big(REST);
  const capRow = (await atCap.w.op({ op: "preview", ...atCap.body })).body.rows[0];
  assert.deepEqual([capRow.refusal, capRow.counts.matched], [undefined, LARGES + 1]);
});

/** The docs queries `w` runs, each with the number of records it read, by the field it filters on. */
function countReads(w) {
  const reads = [];
  const counting = (q, field) => ({
    ...q,
    where: (f, ...rest) => counting(q.where(f, ...rest), field ?? f),
    limit: (n) => counting(q.limit(n), field),
    orderBy: (...a) => counting(q.orderBy(...a), field),
    get: async () => {
      const got = await q.get();
      reads.push({ field, size: got.size });
      return got;
    },
  });
  const collection = w.db.collection.bind(w.db);
  w.db.collection = (name) => (name === "docs" ? counting(collection(name)) : collection(name));
  return reads;
}

test("a document filed in many folders counts once per query towards the cap, so reads stay bounded", async () => {
  const { w, body } = bothSides();
  w.publish("readme", "plain", { title: "README", ...sync.md("# Notes\n") });
  w.push({ "notes/README.md": "# Notes\n" });
  w.store.set("folders/elsewhere", sync.folder("elsewhere", "Elsewhere", null, []));
  const shelves = Array.from({ length: 40 }, (_, i) => `shelf${String(i).padStart(2, "0")}`);
  for (const id of shelves) inPlain(w, id, id);
  // 300 documents, each filed in all 40 subfolders: 300 documents, but 12,000 records for a listing that reads each folder's.
  const listing = { placedIn: shelves, placements: shelves.map((folderId) => ({ folderId, byUid: "u-ana", at: sync.at })) };
  for (let i = 0; i < 300; i++) w.store.set(`docs/filed${String(i).padStart(3, "0")}`, { title: `Filed ${i}`, folderId: "elsewhere", ownerUid: "u-ana", ownerEmail: "ana@example.com", ...listing });
  const reads = countReads(w);
  const words = "Plain holds too many documents to compare with notes on main while connecting, counting those in the Trash. Connect an empty folder, or first move some documents out or delete some in the Trash for good.";
  assert.equal((await w.op({ op: "preview", ...body })).body.rows[0].refusal, words);
  const filedReads = reads.filter((r) => r.field === "placedIn").reduce((n, r) => n + r.size, 0);
  const { CONNECT_LIST_DOCS } = require("../lib/lib/github/compare.js");
  assert.ok(filedReads <= CONNECT_LIST_DOCS + 11, `a chunk's queries share the cap between them: ${filedReads} read`);
  assert.deepEqual(answer(await w.op({ op: "connect", ...body })), { status: 409, body: { error: words } });
  assert.equal(w.mapping("plain"), undefined, "nothing connected");

  // 2,000 documents each filed in nine folders: 18,000 records, of which no more than the cap and a chunk's worth are read.
  const nine = bothSides();
  nine.w.publish("readme", "plain", { title: "README", ...sync.md("# Notes\n") });
  nine.w.push({ "notes/README.md": "# Notes\n" });
  nine.w.store.set("folders/elsewhere", sync.folder("elsewhere", "Elsewhere", null, []));
  const rows9 = shelves.slice(0, 9);
  for (const id of rows9) inPlain(nine.w, id, id);
  const in9 = { placedIn: rows9, placements: rows9.map((folderId) => ({ folderId, byUid: "u-ana", at: sync.at })) };
  for (let i = 0; i < 2000; i++) nine.w.store.set(`docs/filed${String(i).padStart(4, "0")}`, { title: `Filed ${i}`, folderId: "elsewhere", ownerUid: "u-ana", ownerEmail: "ana@example.com", ...in9 });
  const reads9 = countReads(nine.w);
  assert.equal((await nine.w.op({ op: "preview", ...nine.body })).body.rows[0].refusal, words);
  const filed9 = reads9.filter((r) => r.field === "placedIn").reduce((n, r) => n + r.size, 0);
  assert.ok(filed9 <= CONNECT_LIST_DOCS + 11, `nine folders of 2,000 each: ${filed9} read`);
});

test("a folder filed with more than its share of a chunk's room is still listed whole, and the tree connects", async () => {
  const { CONNECT_LIST_DOCS } = require("../lib/lib/github/compare.js");
  const { w, body } = bothSides();
  w.publish("readme", "plain", { title: "README", ...sync.md("# Notes\n") });
  w.push({ "notes/README.md": "# Notes\n" });
  w.store.set("folders/elsewhere", sync.folder("elsewhere", "Elsewhere", null, []));
  const shelves = Array.from({ length: 10 }, (_, i) => `shelf${String(i).padStart(2, "0")}`);
  for (const id of shelves) inPlain(w, id, id);
  const filedIn = (id) => ({ placedIn: [id], placements: [{ folderId: id, byUid: "u-ana", at: sync.at }] });
  // 1,500 records filed in the first shelf, one in each other: well within the cap, but far past a tenth of it.
  for (let i = 0; i < 1500; i++) w.store.set(`docs/bulk${String(i).padStart(4, "0")}`, { title: `Bulk ${i}`, folderId: "elsewhere", ownerUid: "u-ana", ownerEmail: "ana@example.com", ...filedIn("shelf00") });
  for (const id of shelves.slice(1)) w.store.set(`docs/one-${id}`, { title: id, folderId: "elsewhere", ownerUid: "u-ana", ownerEmail: "ana@example.com", ...filedIn(id) });
  // The last of the first shelf's, by id: a page GitHub has nothing of, which is sent only if it was listed.
  w.publish("zlast", "elsewhere", { title: "Last", ...sync.md("# Last\n") });
  Object.assign(w.doc("zlast"), filedIn("shelf00"));
  const reads = countReads(w);
  const row = (await w.op({ op: "preview", ...body })).body.rows[0];
  assert.deepEqual([row.refusal, row.counts.matched, row.counts.sent], [undefined, 1, 1], "the first shelf's last document is listed, and sent");
  assert.ok(reads.filter((r) => r.field === "placedIn").reduce((n, r) => n + r.size, 0) <= CONNECT_LIST_DOCS + 11);
  assert.equal((await w.op({ op: "connect", ...body })).status, 200);
  assert.notEqual(w.mapping("plain"), undefined);
});

test("the compare cap refuses before any version's files are listed", async () => {
  const TOO_MANY = "Plain and notes on main share too many pages to compare while connecting. Connect an empty folder, or move some documents out first.";
  const { w, body } = bothSides();
  const files = {};
  // Versions stored under a prefix of their own, as before ADR 0036: listing one is a Storage call.
  for (let i = 0; i < 101; i++) {
    w.publish(`p${String(i).padStart(3, "0")}`, "plain", { title: `P${i}`, ...sync.md(`# P${i}\n`), legacy: true });
    files[`notes/p${i}.md`] = `# P${i}\n`;
  }
  w.push(files);
  const listed = [];
  const getFiles = w.bucket.getFiles;
  w.bucket.getFiles = (q) => (listed.push(q.prefix), getFiles(q));
  assert.equal((await w.op({ op: "preview", ...body })).body.rows[0].refusal, TOO_MANY);
  assert.deepEqual(answer(await w.op({ op: "connect", ...body })), { status: 409, body: { error: TOO_MANY } });
  assert.deepEqual(listed, [], "no version's files listed");
  assert.deepEqual(w.bucket.downloads, []);

  // A folder of the tree in another letter case on GitHub is named first, since naming it needs no listing.
  inPlain(w, "team", "Team");
  w.push({ "notes/TEAM/x.md": "# X\n" });
  const folderWords = "notes/Team in Plain and notes/TEAM on main differ only in letter case. Rename one of them.";
  assert.equal((await w.op({ op: "preview", ...body })).body.rows[0].refusal, folderWords);
  assert.deepEqual(listed, []);
});

test("every document whose files the compare lists is charged to the request, whatever comes of it, so a request lists no more than the cap", async () => {
  const { w, body } = bothSides();
  w.store.set("folders/second", sync.folder("second", "Second", null, []));
  w.store.set("folders/third", sync.folder("third", "Third", null, []));
  const files = {};
  // 90 documents in each, every one on GitHub only in another letter case: each is listed, then refused by name, never compared.
  for (const [folder, dir] of [["plain", "notes"], ["second", "more"], ["third", "other"]]) {
    for (let i = 0; i < 90; i++) {
      w.publish(`${folder}-${String(i).padStart(2, "0")}`, folder, { title: `P${i}`, ...sync.md(`# P${i}\n`), legacy: true });
      files[`${dir}/P${i}.md`] = `# P${i}\n`;
    }
  }
  w.push(files);
  const listed = [];
  const getFiles = w.bucket.getFiles;
  w.bucket.getFiles = (q) => (listed.push(q.prefix), getFiles(q));
  const three = { ...body, mappings: [{ folderId: "plain", path: "notes" }, { folderId: "second", path: "more" }, { folderId: "third", path: "other" }] };
  const rows = (await w.op({ op: "preview", ...three })).body.rows;
  const tooMany = (name, dir) => `${name} and ${dir} on main share too many pages to compare while connecting. Connect an empty folder, or move some documents out first.`;
  assert.match(rows[0].refusal, /differ only in letter case/);
  assert.deepEqual(rows.slice(1).map((r) => r.refusal), [tooMany("Second", "more"), tooMany("Third", "other")]);
  assert.equal(listed.length, 90, "Plain's 90 are listed, and charged; Second's and Third's would pass the cap, so none is");
});

/**
 * Plain, Second and Third connected to notes, more and other on main, each holding one document GitHub has the same, its version
 * under a prefix of its own; and a clock for connecting that stands still until `jump` moves it, or a test sets `clock.now`.
 */
function threeMappings(t) {
  const { setConnectClock } = require("../lib/lib/github/compare.js");
  const { w, body } = bothSides();
  w.store.set("folders/second", sync.folder("second", "Second", null, []));
  w.store.set("folders/third", sync.folder("third", "Third", null, []));
  w.publish("one", "plain", { title: "One", ...sync.md("# One\n"), legacy: true });
  w.publish("two", "second", { title: "Two", ...sync.md("# Two\n"), legacy: true });
  w.publish("three", "third", { title: "Three", ...sync.md("# Three\n"), legacy: true });
  w.push({ "notes/one.md": "# One\n", "more/two.md": "# Two\n", "other/three.md": "# Three\n" });
  const clock = { now: 0 };
  setConnectClock(() => clock.now);
  t.after(() => setConnectClock(null));
  /** Before `op`, the clock at 0; at the first of `on`, it moves to `to`. */
  const jump = (on, to) => {
    clock.now = 0;
    const was = { getFiles: w.bucket.getFiles, file: w.bucket.file };
    w.bucket.getFiles = (q) => (on === "listing" && (clock.now = Math.max(clock.now, to)), was.getFiles(q));
    w.bucket.file = (name) => {
      const f = was.file(name);
      return { ...f, download: () => (on === "read" && (clock.now = Math.max(clock.now, to)), f.download()) };
    };
  };
  const three = { ...body, mappings: [{ folderId: "plain", path: "notes" }, { folderId: "second", path: "more" }, { folderId: "third", path: "other" }] };
  return { w, body: three, jump, clock };
}

test("a request past the deadline refuses connect with the deadline words, and preview gives those words to every row it didn't reach", async (t) => {
  const { CONNECT_DEADLINE_MS } = require("../lib/lib/github/compare.js");
  assert.equal(CONNECT_DEADLINE_MS, 40_000);
  const WORDS = "Checking these folders against GitHub takes too long. Connect fewer at a time, or connect an empty folder.";
  const unreached = (folderId, path) => ({ folderId, path, counts: NONE, notSynced: [], refusal: WORDS });

  // Between mappings: Plain is judged in time, its bytes read as the deadline passes, and the two after it are not reached.
  const between = threeMappings(t);
  between.jump("read", CONNECT_DEADLINE_MS + 1);
  const rows = (await between.w.op({ op: "preview", ...between.body })).body.rows;
  assert.deepEqual([rows[0].refusal, rows[0].counts.matched], [undefined, 1], "the row reached keeps its own answer");
  assert.deepEqual(rows.slice(1), [unreached("second", "more"), unreached("third", "other")]);
  assert.deepEqual(between.w.bucket.downloads, ["docs/one/v1/index.md"], "nothing of Second or Third is read");
  between.jump("read", CONNECT_DEADLINE_MS + 1);
  assert.deepEqual(answer(await between.w.op({ op: "connect", ...between.body })), { status: 409, body: { error: WORDS } });
  assert.deepEqual(["plain", "second", "third"].map((id) => between.w.mapping(id)), [undefined, undefined, undefined], "nothing connected");

  // Inside the listing: the deadline passes while Plain's versions are listed, so even Plain isn't reached, and no byte is read.
  const inside = threeMappings(t);
  inside.jump("listing", CONNECT_DEADLINE_MS + 1);
  assert.deepEqual((await inside.w.op({ op: "preview", ...inside.body })).body.rows, [unreached("plain", "notes"), unreached("second", "more"), unreached("third", "other")]);
  assert.deepEqual(inside.w.bucket.downloads, []);
  inside.jump("listing", CONNECT_DEADLINE_MS + 1);
  assert.deepEqual(answer(await inside.w.op({ op: "connect", ...inside.body })), { status: 409, body: { error: WORDS } });
  assert.equal(inside.w.mapping("plain"), undefined);

  // An empty folder after it, judged with no listing at all: only the check between mappings refuses it.
  const empty = threeMappings(t);
  empty.w.store.set("folders/blank", sync.folder("blank", "Blank", null, []));
  const two = { ...empty.body, mappings: [{ folderId: "plain", path: "notes" }, { folderId: "blank", path: "blank" }] };
  empty.jump("read", CONNECT_DEADLINE_MS + 1);
  const late = (await empty.w.op({ op: "preview", ...two })).body.rows;
  assert.deepEqual([late[0].refusal, late[1]], [undefined, unreached("blank", "blank")]);
  empty.jump("read", CONNECT_DEADLINE_MS + 1);
  assert.deepEqual(answer(await empty.w.op({ op: "connect", ...two })), { status: 409, body: { error: WORDS } });
  assert.deepEqual([empty.w.mapping("plain"), empty.w.mapping("blank")], [undefined, undefined]);
});

test("a request inside the deadline connects as before", async (t) => {
  const { CONNECT_DEADLINE_MS } = require("../lib/lib/github/compare.js");
  // Not moving at all, and moving to the deadline itself while bytes are read: the same answers.
  const still = threeMappings(t);
  still.jump("never", 0);
  const before = (await still.w.op({ op: "preview", ...still.body })).body.rows;
  assert.deepEqual(before.map((r) => [r.refusal, r.counts.matched]), [[undefined, 1], [undefined, 1], [undefined, 1]]);
  const { w, body, jump } = threeMappings(t);
  jump("read", CONNECT_DEADLINE_MS);
  assert.deepEqual((await w.op({ op: "preview", ...body })).body.rows, before);
  jump("read", CONNECT_DEADLINE_MS);
  assert.equal((await w.op({ op: "connect", ...body })).status, 200);
  assert.deepEqual(["plain", "second", "third"].map((id) => w.mapping(id) !== undefined), [true, true, true]);
});

test("the folder reads before the first mapping is judged aren't cut short by the deadline: one that passes it is refused at the first check, before anything is listed or read (as ruled)", async (t) => {
  const { CONNECT_DEADLINE_MS } = require("../lib/lib/github/compare.js");
  const WORDS = "Checking these folders against GitHub takes too long. Connect fewer at a time, or connect an empty folder.";
  for (const op of ["connect", "preview"]) {
    const { w, body, jump, clock } = threeMappings(t);
    jump("never", 0);
    // The clock passes the deadline as the last folder's subfolders are read for their names, a step every request takes first.
    const beneath = [];
    const collection = w.db.collection.bind(w.db);
    w.db.collection = (name) => {
      const c = collection(name);
      if (name !== "folders") return c;
      return new Proxy(c, {
        get: (target, key) =>
          key === "where"
            ? (f, o, v) => {
                const q = target.where(f, o, v);
                if (f !== "ancestors") return q;
                return new Proxy(q, { get: (qt, k) => (k === "get" ? () => (beneath.push(v), v === "third" && (clock.now = CONNECT_DEADLINE_MS + 1), qt.get()) : typeof qt[k] === "function" ? qt[k].bind(qt) : qt[k]) });
              }
            : typeof target[key] === "function"
              ? target[key].bind(target)
              : target[key],
      });
    };
    const listed = [];
    const getFiles = w.bucket.getFiles;
    w.bucket.getFiles = (q) => (listed.push(q.prefix), getFiles(q));
    const res = await w.op({ op, ...body });
    // Every read of those steps ran, GitHub's tree among them; the first check, before Plain is judged, refuses.
    assert.deepEqual(beneath, ["plain", "second", "third"], op);
    assert.ok(w.gh.requests.some((r) => r.path.includes("/git/trees/")), `${op}: the branch's tree is read all the same`);
    assert.deepEqual([listed, w.bucket.downloads], [[], []], `${op}: nothing of any folder is listed or read`);
    if (op === "connect") assert.deepEqual(answer(res), { status: 409, body: { error: WORDS } });
    else assert.deepEqual(res.body.rows.map((r) => r.refusal), [WORDS, WORDS, WORDS]);
    assert.deepEqual(["plain", "second", "third"].map((id) => w.mapping(id)), [undefined, undefined, undefined], `${op}: nothing connected`);
  }
});

test("a last mapping whose judging ends past the deadline still connects: the deadline is checked before each mapping, and the transaction and the kick have Hosting's last 20 s (as ruled)", async (t) => {
  const { CONNECT_DEADLINE_MS } = require("../lib/lib/github/compare.js");
  const { w, body, jump, clock } = threeMappings(t);
  jump("never", 0);
  // Third's one file is the last read of the request, and the clock passes the deadline as it is read: nothing is checked after it.
  const file = w.bucket.file;
  w.bucket.file = (name) => {
    const f = file(name);
    return { ...f, download: () => (name.startsWith("docs/three/") && (clock.now = CONNECT_DEADLINE_MS + 1), f.download()) };
  };
  const res = await w.op({ op: "connect", ...body });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.deepEqual(w.bucket.downloads, ["docs/one/v1/index.md", "docs/two/v1/index.md", "docs/three/v1/index.md"]);
  assert.deepEqual(["plain", "second", "third"].map((id) => w.mapping(id) !== undefined), [true, true, true]);
});

test("the deadline passing while one folder's bytes are read stops the reading: that folder isn't reached, though bytes were read", async (t) => {
  const { CONNECT_DEADLINE_MS } = require("../lib/lib/github/compare.js");
  const WORDS = "Checking these folders against GitHub takes too long. Connect fewer at a time, or connect an empty folder.";
  const { w, body, jump } = threeMappings(t);
  // Plain holds a second document GitHub has the same: two files to read, and the clock passes the deadline at the first download.
  w.publish("one-more", "plain", { title: "One more", ...sync.md("# One more\n"), legacy: true });
  w.push({ "notes/one-more.md": "# One more\n" });
  jump("read", CONNECT_DEADLINE_MS + 1);
  const rows = (await w.op({ op: "preview", ...body })).body.rows;
  assert.deepEqual(rows.map((r) => r.refusal), [WORDS, WORDS, WORDS], "Plain's answer isn't given from half its bytes");
  assert.equal(w.bucket.downloads.length, 1, "no read starts once the deadline has passed");
  jump("read", CONNECT_DEADLINE_MS + 1);
  assert.deepEqual(answer(await w.op({ op: "connect", ...body })), { status: 409, body: { error: WORDS } });
  assert.equal(w.mapping("plain"), undefined);
});

test("the deadline passing while one folder's versions are listed stops the listing, and refuses before anything is judged", async (t) => {
  const { CONNECT_DEADLINE_MS } = require("../lib/lib/github/compare.js");
  const WORDS = "Checking these folders against GitHub takes too long. Connect fewer at a time, or connect an empty folder.";
  const { w, body, jump } = threeMappings(t);
  // Plain's second document is on GitHub only in another letter case: listed, it would refuse by name, and needs no byte read.
  w.publish("case", "plain", { title: "Case", ...sync.md("# Case\n"), legacy: true });
  w.push({ "notes/CASE.md": "# Case\n" });
  const listed = [];
  const getFiles = w.bucket.getFiles;
  w.bucket.getFiles = (q) => (listed.push(q.prefix), getFiles(q));
  jump("listing", CONNECT_DEADLINE_MS + 1);
  const rows = (await w.op({ op: "preview", ...body })).body.rows;
  assert.deepEqual(rows.map((r) => r.refusal), [WORDS, WORDS, WORDS], "not the letter-case words: the tree was never wholly listed");
  assert.equal(listed.length, 1, "no listing starts once the deadline has passed");
  assert.deepEqual(w.bucket.downloads, []);

  // A folder whose one listing passes the deadline as it is made: listed whole, but late, so it refuses all the same.
  w.store.set("folders/cased", sync.folder("cased", "Cased", null, []));
  w.publish("cased-one", "cased", { title: "Cased", ...sync.md("# Cased\n"), legacy: true });
  w.push({ "cased/CASED.md": "# Cased\n" });
  jump("listing", CONNECT_DEADLINE_MS + 1);
  const alone = (await w.op({ op: "preview", ...body, mappings: [{ folderId: "cased", path: "cased" }] })).body.rows;
  assert.deepEqual(alone.map((r) => r.refusal), [WORDS], "not the letter-case words");
});

test("the deadline passing while a tree's documents at home are listed stops that listing", async (t) => {
  const { CONNECT_DEADLINE_MS, setConnectClock } = require("../lib/lib/github/compare.js");
  const WORDS = "Checking these folders against GitHub takes too long. Connect fewer at a time, or connect an empty folder.";
  const { w, body } = threeMappings(t);
  // 31 subfolders of Plain: its documents at home are asked for 30 folders at a time, in two queries.
  for (let i = 0; i < 31; i++) inPlain(w, `sub${String(i).padStart(2, "0")}`, `Sub ${i}`);
  const clock = { now: 0 };
  setConnectClock(() => clock.now);
  // The clock passes the deadline at the first query for the tree's documents at home, by `in`.
  const homeQueries = [];
  const watching = (q, op) => ({
    ...q,
    where: (f, o, v) => watching(q.where(f, o, v), f === "folderId" && o === "in" ? "home" : op),
    limit: (n) => watching(q.limit(n), op),
    orderBy: (...a) => watching(q.orderBy(...a), op),
    startAfter: (...a) => watching(q.startAfter(...a), op),
    get: () => {
      if (op === "home") {
        homeQueries.push(1);
        clock.now = CONNECT_DEADLINE_MS + 1;
      }
      return q.get();
    },
  });
  const collection = w.db.collection.bind(w.db);
  w.db.collection = (name) => (name === "docs" ? watching(collection(name)) : collection(name));
  const rows = (await w.op({ op: "preview", ...body })).body.rows;
  assert.deepEqual(rows.map((r) => r.refusal), [WORDS, WORDS, WORDS]);
  assert.equal(homeQueries.length, 1, "the second 30 folders aren't asked for once the deadline has passed");
  assert.deepEqual(w.bucket.downloads, []);
});

test("the names judge uses are the names seeding then gives: a subfolder's name, a name already given, and id order", async () => {
  const { w, body } = bothSides();
  // plan.md would be plan/ as a directory, which the subfolder holds; plan-3.md is Keep's already.
  inPlain(w, "plain-plan", "plan");
  w.publish("keep", "plain", { title: "Keep", ...sync.md("# Keep\n") });
  w.doc("keep").fileName = "plan-3.md";
  w.publish("p-b", "plain", { title: "Plan", ...sync.md("# Plan B\n") });
  w.publish("p-a", "plain", { title: "Plan", ...sync.md("# Plan A\n") });
  w.push({ "notes/plan-2.md": "# Plan A\n", "notes/plan-3.md": "# Keep\n", "notes/plan-4.md": "# Plan B\n" });
  const head = w.head().sha;
  const seen = await w.op({ op: "preview", ...body });
  assert.deepEqual([seen.body.rows[0].refusal, seen.body.rows[0].counts.matched, seen.body.rows[0].counts.sent], [undefined, 3, 0]);
  assert.equal((await w.op({ op: "connect", ...body })).status, 200);
  await w.drain();
  assert.deepEqual(["p-a", "p-b", "keep"].map((id) => w.doc(id).fileName), ["plan-2.md", "plan-4.md", "plan-3.md"], "the names seeding gave");
  assert.deepEqual(["p-a", "p-b", "keep"].map((id) => Object.keys(w.item(id).paths)), [["notes/plan-2.md"], ["notes/plan-4.md"], ["notes/plan-3.md"]], "each adopted at the path judge compared");
  assert.equal(w.head().sha, head, "all of it the same on both sides: no commit");
  assert.deepEqual(docsIn(w, "plain"), ["keep", "p-a", "p-b"], "and nothing came in twice");
});

for (const [side, change] of [
  ["GitHub", (w) => w.push({ "notes/plan.md": "# Plan, edited on GitHub\n" })],
  ["Bikeshed", (w) => w.publish("plan", "plain", sync.md("# Plan, edited in Bikeshed\n"))],
]) {
  test(`a change in ${side} that races the connect becomes a conflict pull request, never a twin`, async () => {
    const { w, body } = bothSides();
    w.publish("plan", "plain", { title: "Plan", ...sync.md("# Plan\n") });
    w.push({ "notes/plan.md": "# Plan\n" });
    assert.deepEqual((await w.op({ op: "preview", ...body })).body.rows[0].counts.matched, 1);
    assert.equal((await w.op({ op: "connect", ...body })).status, 200);
    change(w);
    await w.drain();
    assert.deepEqual(docsIn(w, "plain"), ["plan"], "GitHub's page came in as no document of its own");
    const rec = w.item("plan");
    assert.deepEqual([rec.pr?.kind, rec.pr?.number], ["taken", 1]);
    assert.deepEqual([w.doc("plan").sync.state, w.doc("plan").sync.reason], ["conflict", "taken-on-github"]);
    assert.equal((w.gh.state.pulls[101] ?? []).length, 1);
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

// --- Choosing a branch and a folder, a new branch, and a repository with no commit yet ---

const ops = (w) => async (body, opts) => answer(await w.op(body, opts));
/** What a world was asked to change on GitHub, in order. */
const writes = (w) => w.gh.requests.filter((r) => r.method !== "GET" && /^\/(repos|repositories)\//.test(r.path)).map((r) => [r.method, r.path, r.json]);
const fromMain = (extra = {}) => ({ ...connect(ANA_LINK, REPO.notes, "drafts", [{ folderId: "handbook", path: "docs/handbook" }]), newBranch: { from: "main" }, ...extra });
const CLASH = "There's already a branch drafts in ana-gh/notes. Choose it from the list, or use another name.";

test("branches: every branch by name, the default first, more than one page of them, none of Bikeshed's own, and nothing written", async () => {
  const github = GITHUB();
  for (let i = 0; i < 140; i++) github.branches[101][`b${String(i).padStart(3, "0")}`] = { sha: "c101", tree: "t101" };
  github.branches[101]["bikeshed/page"] = { sha: "c101", tree: "t101" };
  const w = world({ github });
  const before = w.snapshot();
  const r = await ops(w)({ op: "branches", state: ANA_LINK, repoId: 101 });
  assert.equal(r.status, 200);
  assert.deepEqual([r.body.defaultBranch, r.body.branches.length, r.body.branches.slice(0, 3), r.body.empty, r.body.incomplete], ["main", 143, ["main", "b000", "b001"], undefined, undefined]);
  assert.ok(!r.body.branches.some((b) => b.startsWith("bikeshed/")));
  assert.equal(w.snapshot(), before);
  assert.deepEqual(writes(w), []);
});

test("branches: past the client's ten pages the list says it is incomplete", async () => {
  const github = { ...GITHUB(), perPage: 1 };
  for (let i = 0; i < 12; i++) github.branches[101][`b${i}`] = { sha: "c101", tree: "t101" };
  const r = await ops(world({ github }))({ op: "branches", state: ANA_LINK, repoId: 101 });
  assert.deepEqual([r.body.branches.length, r.body.incomplete], [10, true]);
});

test("folders: a branch's folders by path, less what sync leaves alone, capped", async () => {
  const github = GITHUB();
  github.trees["101:t101"].tree.push(blob("docs/.drafts/plan.md"), blob("web/node_modules/x/readme.md"), blob("private/a/b.md"), { ...blob(".bikeshedignore"), sha: "ig" });
  github.blobs = { "101:ig": Buffer.from("private/\n").toString("base64") };
  const w = world({ github });
  const before = w.snapshot();
  const r = await ops(w)({ op: "folders", state: ANA_LINK, repoId: 101, branch: "main" });
  assert.deepEqual(r, { status: 200, body: { folders: ["a", "a/b", "docs", "docs-private", "docs/guides", "docs/handbook", "long", "old", "pages", "shelf.md", "upper", "web"] } });
  assert.equal(w.snapshot(), before);
  const many = GITHUB();
  for (let i = 0; i < 2001; i++) many.trees["202:t202"].tree.push(blob(`d${String(i).padStart(4, "0")}/x.txt`));
  const capped = await ops(world({ github: many }))({ op: "folders", state: ANA_LINK, repoId: 202, branch: "main" });
  assert.deepEqual([capped.body.folders.length, capped.body.incomplete], [2000, true]);
  assert.deepEqual(await ops(w)({ op: "folders", state: ANA_LINK, repoId: 101, branch: "nope" }), { status: 409, body: { error: "There's no branch nope in ana-gh/notes." } });
});

test("branches and folders are for the account whose live link proved the repository, and the flag's, each refused before GitHub is asked", async () => {
  for (const op of ["branches", "folders"]) {
    const w = world();
    const ask = { op, state: ANA_LINK, repoId: 101, branch: "main" };
    assert.equal((await ops(w)(ask, { as: "ben-id" })).status, 404, `${op}: another account's link`);
    assert.equal((await ops(w)({ ...ask, state: STATE("z") })).status, 404, `${op}: no such link`);
    assert.equal((await ops(w)({ ...ask, state: BEN_LINK }, { as: "ben-id" })).status, 409, `${op}: a repository the link didn't prove`);
    assert.equal((await ops(w)({ ...ask, repoId: "101" })).status, 400, op);
    process.env.BIKESHED_GITHUB_SYNC = "superadmins";
    assert.deepEqual(await ops(w)(ask), { status: 404, body: undefined }, `${op}: the flag's bare 404`);
    process.env.BIKESHED_GITHUB_SYNC = "everyone";
    assert.deepEqual(w.gh.requests, []);
  }
});

test("a new branch is made once, at the commit of the one it starts from, when connecting and not before", async () => {
  const w = world();
  const before = w.snapshot();
  const seen = await ops(w)({ ...fromMain(), op: "preview" });
  assert.equal(seen.status, 200);
  assert.equal(w.snapshot(), before);
  assert.deepEqual(writes(w), [], "the preview makes nothing");
  const r = await ops(w)(fromMain());
  assert.deepEqual(r, { status: 200, body: { repo: "ana-gh/notes", branch: "drafts", mappings: [{ folderId: "handbook", path: "docs/handbook", state: "marking" }] } });
  assert.deepEqual(writes(w), [["POST", "/repositories/101/git/refs", { ref: "refs/heads/drafts", sha: "c101" }]]);
  assert.equal(w.gh.state.branches[101].drafts.sha, "c101");
  assert.equal(w.store.get(`githubConnections/${connectionId(101, "drafts")}`).branch, "drafts");
});

test("a new branch a failed connect made already is taken as it is; one at another commit is somebody's, and refused", async () => {
  const again = GITHUB();
  again.branches[101].drafts = { sha: "c101", tree: "t101" };
  const w = world({ github: again });
  assert.equal((await ops(w)(fromMain())).status, 200);
  assert.deepEqual(writes(w), []);
  const theirs = GITHUB();
  theirs.branches[101].drafts = { sha: "c9", tree: "t101" };
  const v = world({ github: theirs });
  const before = v.snapshot();
  for (const op of ["preview", "connect"]) assert.deepEqual(await ops(v)({ ...fromMain(), op }), { status: 409, body: { error: CLASH } }, op);
  assert.equal(v.snapshot(), before);
});

test("a branch that arrives between the look and the making is taken only at the same commit", async () => {
  for (const [sha, status] of [["c101", 200], ["c9", 409]]) {
    const github = GITHUB();
    const w = world({ github });
    w.gh.state.fail["/repositories/101/git/refs"] = () => {
      w.gh.state.branches[101].drafts = { sha, tree: "t101" };
      return { status: 422, headers: {}, body: JSON.stringify({ message: "Reference already exists" }) };
    };
    const r = await ops(w)(fromMain());
    assert.equal(r.status, status, sha);
    if (status === 409) assert.equal(r.body.error, CLASH);
  }
});

test("whatever connecting refuses, a new branch is never made for it: what only its transaction decides included", async () => {
  const cases = {
    "nested on this side": [REPO.notes, [{ folderId: "synced-child", path: "x" }]],
    "overlapping paths": [REPO.notes, [{ folderId: "handbook", path: "x" }, { folderId: "forms", path: "x/y" }]],
    "a public repository": [REPO.site, [{ folderId: "handbook", path: "x" }]],
    "a file in the way": [REPO.notes, [{ folderId: "handbook", path: "LICENSE" }]],
    "a bad path": [REPO.notes, [{ folderId: "handbook", path: ".github" }]],
  };
  for (const [name, [repo, mappings]] of Object.entries(cases)) {
    const w = world();
    const before = w.snapshot();
    const r = await ops(w)({ ...connect(ANA_LINK, repo, "drafts", mappings), newBranch: { from: "main" } });
    assert.equal(r.status, 409, name);
    assert.deepEqual(writes(w), [], name);
    assert.equal(w.snapshot(), before, name);
  }
});

test("a new branch's name and its start are checked, and GitHub refusing it is said in words that leave something to do", async () => {
  const refused = async (extra, github) => {
    const w = world(github ? { github } : {});
    const r = await ops(w)(fromMain(extra));
    assert.deepEqual(writes(w).filter(([, p]) => !p.endsWith("/git/refs")), []);
    return [r.status, r.body.error];
  };
  for (const name of ["a b", "a..b", "a~1", "-x", "/x", "x/", "x.", "a//b", ".a", "a/.b", "a.lock", "a@{b", "@", "a:b", "a\\b", "a?", "a*", "a[b"]) {
    assert.deepEqual(await refused({ branch: name }), [409, `"${name}" can't be a branch's name: use letters, numbers, - and /, with no spaces.`], name);
  }
  assert.deepEqual(await refused({ branch: "bikeshed/mine" }), [409, "Branches that start with bikeshed/ are for the pull requests Bikeshed opens. Use another name."]);
  assert.deepEqual(await refused({ newBranch: { from: "nope" } }), [409, "There's no branch nope in ana-gh/notes."]);
  for (const newBranch of [null, {}, { from: "" }, { from: 3 }, "main"]) assert.equal((await refused({ newBranch }))[0], 400, JSON.stringify(newBranch));
  const ruled = { ...GITHUB(), fail: { "/repositories/101/git/refs": { status: 422, body: JSON.stringify({ message: "Repository rule violations found" }) } } };
  assert.deepEqual(await refused({}, ruled), [409, "GitHub wouldn't let Bikeshed make the branch drafts in ana-gh/notes: the repository's rules may stop it, or the name clashes with another branch. Make it on GitHub and choose it from the list, or use another name."]);
  assert.equal((await refused({}, { ...GITHUB(), fail: { "/repositories/101/git/refs": 500 } }))[0], 502);
});

const EMPTY = () => ({ ...GITHUB(), branches: { ...GITHUB().branches, 201: {} }, empty: { 201: true } });

test("a repository with no commit yet says so, has no folders, and connects whole: its first commit is one dot-file, made when connecting and not before", async () => {
  const w = world({ github: EMPTY() });
  assert.deepEqual((await ops(w)({ op: "branches", state: ANA_LINK, repoId: 201 })).body, { branches: [], defaultBranch: "main", empty: true });
  assert.deepEqual((await ops(w)({ op: "folders", state: ANA_LINK, repoId: 201, branch: "main" })).body, { folders: [] });
  const whole = connect(ANA_LINK, REPO.handbook, "main", [{ folderId: "handbook", path: "" }]);
  const seen = await ops(w)({ ...whole, op: "preview" });
  assert.deepEqual(seen, { status: 200, body: { rows: [{ folderId: "handbook", path: "", counts: NONE, notSynced: [] }] } });
  assert.deepEqual(writes(w), [], "nothing is made by looking");
  assert.equal((await ops(w)(whole)).status, 200);
  assert.deepEqual(writes(w), [["PUT", "/repos/acme/handbook/contents/.gitkeep", { message: "Start the repository", content: "" }]]);
  assert.ok(w.gh.state.branches[201].main.sha, "the default branch is there");
});

test("a SHA-256 repository is kept as one on its connection, from the tree connecting reads, and a SHA-1 one says nothing", async () => {
  const conn = connectionId(101, "main");
  const whole = connect(ANA_LINK, REPO.notes, "main", [{ folderId: "handbook", path: "" }]);
  // GitHub names a SHA-256 repository's commits and trees in 64 hex characters, and nothing else on its API says which it is.
  const github = GITHUB();
  const tree = "e".repeat(64);
  github.branches[101] = { ...github.branches[101], main: { sha: "c".repeat(64), tree } };
  github.trees[`101:${tree}`] = github.trees["101:t101"];
  const w = world({ github });
  assert.equal((await ops(w)(whole)).status, 200);
  assert.equal(w.store.get(`githubConnections/${conn}`).objectFormat, "sha256");
  // A SHA-1 one: 40 characters, and no field, which is what a connection made before this was kept reads as.
  const one = GITHUB();
  one.branches[101] = { ...one.branches[101], main: { sha: "c".repeat(40), tree: "f".repeat(40) } };
  one.trees[`101:${"f".repeat(40)}`] = one.trees["101:t101"];
  const v = world({ github: one });
  assert.equal((await ops(v)(whole)).status, 200);
  assert.equal(Object.hasOwn(v.store.get(`githubConnections/${conn}`), "objectFormat"), false);
});

test("an empty SHA-256 repository is known to be one by the first commit connecting makes in it", async () => {
  const w = world({ github: { ...EMPTY(), objectFormat: "sha256" } });
  assert.equal((await ops(w)(connect(ANA_LINK, REPO.handbook, "main", [{ folderId: "handbook", path: "" }]))).status, 200);
  assert.equal(w.gh.state.branches[201].main.sha.length, 64, "the fake made it as GitHub would");
  assert.equal(w.store.get(`githubConnections/${connectionId(201, "main")}`).objectFormat, "sha256");
  const v = world({ github: { ...EMPTY(), objectFormat: "sha1" } });
  assert.equal((await ops(v)(connect(ANA_LINK, REPO.handbook, "main", [{ folderId: "handbook", path: "" }]))).status, 200);
  assert.equal(Object.hasOwn(v.store.get(`githubConnections/${connectionId(201, "main")}`), "objectFormat"), false);
});

test("an empty repository takes only its default branch, and a first commit GitHub refuses says what to do, writing nothing here", async () => {
  const w = world({ github: EMPTY() });
  assert.deepEqual(await ops(w)(connect(ANA_LINK, REPO.handbook, "other", [{ folderId: "handbook", path: "" }])), { status: 409, body: { error: "There's no branch other in acme/handbook." } });
  const before = w.snapshot();
  w.gh.state.fail["/repos/acme/handbook/contents/"] = { status: 409, body: JSON.stringify({ message: "x" }) };
  assert.deepEqual(await ops(w)(connect(ANA_LINK, REPO.handbook, "main", [{ folderId: "handbook", path: "" }])), {
    status: 409, body: { error: "GitHub wouldn't let Bikeshed make the first commit in acme/handbook. Add a README to it on GitHub, then try again." },
  });
  assert.equal(w.snapshot(), before);
});
