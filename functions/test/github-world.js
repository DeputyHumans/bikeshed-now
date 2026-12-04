// SPDX-License-Identifier: Apache-2.0
// The shared GitHub sync world: records, the fake GitHub and storage, and a pass over them, for every suite that runs one (SPEC §27).

const { beforeEach, afterEach } = require("node:test");
const { createHash, generateKeyPairSync } = require("node:crypto");
const { Timestamp } = require("firebase-admin/firestore");
const { fakeFirestore, withFakeAdmin, invoke } = require("./fakes.js");
const { fakeGithub } = require("./github-fake.js");
const { setTransport } = require("../lib/lib/github/client.js");
const { connectionId, pathId } = require("../lib/lib/github/ids.js");
const http = require("../lib/index.js");

/** Required when a test runs, so a missing module fails the tests that use it and not the whole file. */
const reconcile = () => require("../lib/lib/github/reconcile.js");

const ENV = {
  BIKESHED_GITHUB_SYNC: "everyone",
  BIKESHED_GITHUB_APP_ID: "1",
  BIKESHED_GITHUB_CLIENT_ID: "Iv1.client",
  BIKESHED_GITHUB_APP_SLUG: "bikeshed-test",
  GITHUB_WEBHOOK_SECRET: "hook",
  GITHUB_APP_PRIVATE_KEY: generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs1", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } }).privateKey,
  GITHUB_CLIENT_SECRET: "client-secret",
};
const KEYS = [...Object.keys(ENV), "FUNCTIONS_EMULATOR", "BIKESHED_SUPERADMINS"];
const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));

/** Register the environment a pass needs before each test, and put it back after. Call once at the top of a suite. */
function useWorldEnv() {
  beforeEach(() => {
    Object.assign(process.env, ENV);
    delete process.env.FUNCTIONS_EMULATOR;
    delete process.env.BIKESHED_SUPERADMINS;
  });
  afterEach(() => {
    setTransport(null);
    for (const [k, v] of Object.entries(saved)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  });
}

// Git's and Bikeshed's names for bytes, written out here so the code under test cannot be wrong with them.
const gitSha = (b) => createHash("sha1").update(`blob ${Buffer.from(b).length}\0`).update(Buffer.from(b)).digest("hex");
const sha256 = (b) => createHash("sha256").update(Buffer.from(b)).digest("hex");

const C = connectionId(101, "main");
const CONN = `githubConnections/${C}`;
const T0 = 1_800_000_000_000;
const MIN = 60_000;
const at = Timestamp.fromMillis(1);
const grants = { viewers: [], suggesters: [], editors: [], approvers: [] };
const owned = (who) => ({
  ownerUid: `u-${who}`, ownerEmail: `${who}@example.com`, ...grants,
  members: [`${who}@example.com`], suggesterMembers: [`${who}@example.com`], editorMembers: [`${who}@example.com`], approverMembers: [`${who}@example.com`],
});
const folder = (id, name, parentId, ancestors, who = "ana", extra = {}) => ({
  folderId: id, name, ...owned(who), parentId, ancestors, depth: ancestors.length, reach: [], createdAt: at, updatedAt: at, ...extra,
});
const ROOT = (root, path, state = "connected", extra = {}) => ({ root, conn: C, isRoot: true, state, repo: "ana-gh/notes", branch: "main", path, ...extra });
const IN = (root) => ({ root, conn: C });
const mapping = (who, path, state = "connected") => ({
  ownerUid: `u-${who}`, ownerEmail: `${who}@example.com`, githubUserId: 4242, githubLogin: `${who}-gh`, path, space: "document", state, marked: true, createdAt: at,
});
const REPO = () => ({ id: 101, full_name: "ana-gh/notes", private: true, visibility: "private", default_branch: "main", archived: false, permissions: { push: true } });
const ANA = { uid: "u-ana", email: "ana@example.com", email_verified: true };
const account = (who) => ({ uid: `u-${who}`, email: `${who}@example.com`, emailVerified: true, disabled: false });

const README = "# Notes\n";
const BASE = "b".repeat(40);
const TREE0 = "a".repeat(40);

/** Storage as far as a version's files: a listing and a download, each download counted. */
function fakeBucket() {
  const objects = new Map();
  const downloads = [];
  return {
    objects,
    downloads,
    file: (name) => ({
      name,
      async download() {
        downloads.push(name);
        if (!objects.has(name)) throw Object.assign(new Error("No such object"), { code: 404 });
        return [Buffer.from(objects.get(name))];
      },
    }),
    async getFiles({ prefix }) {
      return [[...objects.keys()].filter((n) => n.startsWith(prefix)).sort().map((name) => ({ name, metadata: { size: String(objects.get(name).length) } }))];
    },
  };
}

/** The Markdown document's files a publish stores: its source and its rendering, which is never sent. */
const md = (text) => ({ files: { "index.md": text, "index.html": `<p>${text}</p>` }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
const html = (text) => ({ files: { "index.html": text }, format: "html", entry: "index.html" });

function world({ maps = ["hb"], conn = {}, history = [], branch = "main" } = {}) {
  const records = {
    "folders/hb": folder("hb", "Handbook", null, [], "ana", { sync: ROOT("hb", "docs") }),
    "folders/guides": folder("guides", "Guides", "hb", ["hb"], "ana", { sync: IN("hb") }),
    [`${CONN}/mappings/hb`]: mapping("ana", "docs"),
    [`githubPaths/${pathId(101, "main", "docs")}`]: { conn: C, repoId: 101, branch: "main", path: "docs", folderId: "hb" },
    "folders/plain": folder("plain", "Plain", null, []),
    "profiles/u-ana": { name: "Ana K", chosen: false },
    "profiles/u-ben": { name: "Ben S", chosen: true },
  };
  if (maps.includes("ben")) {
    records["folders/ben-notes"] = folder("ben-notes", "Ben's notes", null, [], "ben", { sync: ROOT("ben-notes", "ben") });
    records[`${CONN}/mappings/ben-notes`] = mapping("ben", "ben");
    records[`githubPaths/${pathId(101, "main", "ben")}`] = { conn: C, repoId: 101, branch: "main", path: "ben", folderId: "ben-notes" };
  }
  records[CONN] = {
    repoId: 101, repoFullName: "ana-gh/notes", private: true, visibility: "private", branch, installationId: 7,
    state: "active", createdAt: at, claimsVersion: maps.length, ...conn,
  };
  const { db, store } = fakeFirestore(records);
  const gh = fakeGithub({
    installations: [{ id: 7, account: { login: "ana-gh" } }],
    repos: { 7: [REPO()] },
    branches: { 101: { [branch]: { sha: BASE, tree: TREE0 } } },
    trees: { [`101:${TREE0}`]: { tree: [{ path: "README.md", mode: "100644", type: "blob", sha: gitSha(README) }] } },
    blobs: { [`101:${gitSha(README)}`]: Buffer.from(README).toString("base64") },
    commits: { [`101:${BASE}`]: { message: "Initial commit", tree: TREE0, parents: [] } },
    history: { 101: { [branch]: history } },
  });
  setTransport(gh.transport);
  const bucket = fakeBucket();
  const users = { "u-ana": account("ana"), "u-ben": account("ben") };
  const run = (fn) => withFakeAdmin({ db, idTokens: { "ana-id": ANA }, users }, fn);
  const w = {
    db, store, gh, bucket, users, run,
    clock: T0,
    /** Every wait a pass asked for between content POSTs, in ms; the clock doesn't move for them unless a test's own sleeper moves it. */
    slept: [],
    pass: (deps = {}) => run(() => reconcile().runPass(db, C, { bucket, now: () => w.clock, sleep: async (ms) => { w.slept.push(ms); }, ...deps })),
    kick: (source = "doc", ref = "x", type = "version.published") => w.pass({ kick: { source, ref, type } }),
    conn: () => store.get(CONN),
    mapping: (root) => store.get(`${CONN}/mappings/${root}`),
    item: (docId) => store.get(`${CONN}/items/${docId}`),
    items: () => [...store.keys()].filter((p) => p.startsWith(`${CONN}/items/`)),
    doc: (id) => store.get(`docs/${id}`),
    head: () => gh.state.branches[101][branch],
    /** The files the branch holds now, path to text. */
    files: (tree = w.head().tree) =>
      Object.fromEntries(gh.state.trees[`101:${tree}`].tree.filter((e) => e.type !== "tree").map((e) => [e.path, Buffer.from(gh.state.blobs[`101:${e.sha}`], "base64").toString("utf8")])),
    /** The branch's commits, newest first, down to the first. */
    commits: () => {
      const out = [];
      for (let sha = w.head().sha; sha; ) {
        const c = gh.state.commits[`101:${sha}`];
        out.push({ sha, ...c });
        sha = c.parents[0];
      }
      return out;
    },
    asked: (method, fragment) => gh.requests.filter((r) => r.method === method && r.path.includes(fragment)),
    /**
     * A version of `id`, published by `by` into `folderId`, as a publish stores it: each file once by its SHA-256, or, `legacy`,
     * under the version's own prefix. `sizes` says what the record claims, for a file too large to hold here.
     */
    publish(id, folderId, { title = id, files, format, entry, sourceEntry, note, by = "ana", kind, sizes = {}, legacy = false }) {
      const had = store.get(`docs/${id}`);
      const n = had ? Number(String(had.currentVersion).slice(1)) + 1 : 1;
      const versionId = `v${n}`;
      const rels = Object.keys(files);
      const bytes = rels.map((r) => Buffer.from(files[r]));
      const version = {
        versionId, entry, format, ...(sourceEntry ? { sourceEntry } : {}), ...(note ? { note } : {}),
        publishedBy: { uid: `u-${by}`, channel: "web" }, publishedAt: at,
      };
      if (legacy) {
        rels.forEach((r, i) => bucket.objects.set(`docs/${id}/${versionId}/${r}`, bytes[i]));
      } else {
        Object.assign(version, { layout: "blobs", files: rels, hashes: bytes.map(sha256), sizes: rels.map((r, i) => sizes[r] ?? bytes[i].length) });
        bytes.forEach((b) => bucket.objects.set(`docs/${id}/blobs/${sha256(b)}`, b));
      }
      store.set(`docs/${id}/versions/${versionId}`, version);
      const f = store.get(`folders/${folderId}`);
      const root = f.sync?.isRoot ? folderId : f.sync?.root;
      store.set(`docs/${id}`, {
        ...(had ?? { docId: id, title, folderId, ...owned(by), visibility: "private", createdAt: at, updatedAt: at, ...(kind ? { kind } : {}), ...(root ? { sync: IN(root) } : {}) }),
        currentVersion: versionId,
      });
    },
    /**
     * Someone pushes to the branch on GitHub: each path to new text, or null to delete it. `renames` ({ from: to }) declares what the
     * commit renamed, as GitHub's compare would say it; a blob that left one path and arrived at another is found a rename without it.
     */
    push(changes, { message = "Edit on GitHub", renames } = {}) {
      const h = w.head();
      const entries = new Map(gh.state.trees[`101:${h.tree}`].tree.filter((e) => e.type !== "tree").map((e) => [e.path, e]));
      for (const [p, text] of Object.entries(changes)) {
        if (text === null) entries.delete(p);
        else {
          const s = gitSha(text);
          gh.state.blobs[`101:${s}`] = Buffer.from(text).toString("base64");
          entries.set(p, { path: p, mode: "100644", type: "blob", sha: s });
        }
      }
      const tree = [...entries.values()].sort((x, y) => (x.path < y.path ? -1 : 1));
      const treeSha = createHash("sha1").update(`pushed ${JSON.stringify(tree)}`).digest("hex");
      gh.state.trees[`101:${treeSha}`] = { tree };
      const sha = createHash("sha1").update(`push ${h.sha} ${treeSha} ${message}`).digest("hex");
      gh.state.commits[`101:${sha}`] = { message, tree: treeSha, parents: [h.sha] };
      if (renames) gh.state.renames[`101:${sha}`] = renames;
      gh.state.branches[101][branch] = { sha, tree: treeSha };
    },
    /** Run `before` ahead of each request GitHub serves, and `after` once it has, either able to answer instead. */
    tap({ before, after } = {}) {
      setTransport(async (req) => {
        const path = new URL(req.url).pathname;
        const early = before ? await before(req, path) : undefined;
        if (early) return early;
        const res = await gh.transport(req);
        const late = after ? await after(req, path, res) : undefined;
        return late ?? res;
      });
    },
    op: (body) =>
      run(() => invoke(http.github, {
        method: "POST", path: "/github", body,
        headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", authorization: "Bearer ana-id" },
      })),
    /** Every kick not yet run, oldest first, each through a pass of its own. */
    async drain() {
      const handled = w.handled ?? (w.handled = new Set());
      for (let i = 0; i < 50; i++) {
        const next = [...store.keys()].find((p) => p.startsWith("githubKicks/") && !handled.has(p));
        if (!next) return;
        handled.add(next);
        const k = store.get(next);
        await w.pass({ kick: k });
      }
      throw new Error("the kicks never settled");
    },
  };
  return w;
}


module.exports = {
  useWorldEnv, world, fakeBucket, md, html, gitSha, sha256,
  C, CONN, T0, MIN, at, grants, owned, folder, ROOT, IN, mapping, REPO, ANA, account, README, BASE, TREE0,
};
