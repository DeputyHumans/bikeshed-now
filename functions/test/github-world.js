// SPDX-License-Identifier: Apache-2.0
// The shared GitHub sync world: records, the fake GitHub and storage, and a pass over them, for every suite that runs one (SPEC §27).

const { beforeEach, afterEach } = require("node:test");
const { createHash, generateKeyPairSync } = require("node:crypto");
const admin = require("firebase-admin");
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
// In the format the fake names objects in: SHA-1, or SHA-256 when BIKESHED_TEST_GIT_FORMAT says so (github-fake.js).
const GIT = process.env.BIKESHED_TEST_GIT_FORMAT === "sha256" ? "sha256" : "sha1";
const gitSha = (b) => createHash(GIT).update(`blob ${Buffer.from(b).length}\0`).update(Buffer.from(b)).digest("hex");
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
// A made-up commit or tree name, as long as the format's.
const SHA_LENGTH = GIT === "sha256" ? 64 : 40;
const BASE = "b".repeat(SHA_LENGTH);
const TREE0 = "a".repeat(SHA_LENGTH);

/** Storage as far as a version's files: a listing, a download, each download counted, and a create-only save, as a version is minted. */
function fakeBucket() {
  const objects = new Map();
  const downloads = [];
  const bucket = {
    objects,
    downloads,
    file: (name) => ({
      name,
      async download() {
        downloads.push(name);
        if (!objects.has(name)) throw Object.assign(new Error("No such object"), { code: 404 });
        return [Buffer.from(objects.get(name))];
      },
      async save(data, opts) {
        if (opts?.preconditionOpts?.ifGenerationMatch === 0 && objects.has(name)) throw Object.assign(new Error("412"), { code: 412 });
        objects.set(name, Buffer.from(data));
      },
      // Every object reads as just made, so a claim here is never old enough to be released as abandoned.
      async getMetadata() {
        if (!objects.has(name)) throw Object.assign(new Error("No such object"), { code: 404 });
        return [{ generation: "1", timeCreated: new Date().toISOString() }];
      },
      async delete() {
        objects.delete(name);
      },
    }),
    async getFiles({ prefix }) {
      return [[...objects.keys()].filter((n) => n.startsWith(prefix)).sort().map((name) => ({ ...bucket.file(name), metadata: { size: String(objects.get(name).length) } }))];
    },
    async deleteFiles({ prefix }) {
      for (const n of [...objects.keys()]) if (n.startsWith(prefix)) objects.delete(n);
    },
  };
  return bucket;
}

/**
 * The Realtime Database as far as presence reads it: `tree` is plain data, `status/{docId}/peers` and `editAccess/{docId}` among it.
 * Writes are accepted and dropped: presence's own mirror is not what these suites look at.
 */
function fakeRtdb(tree) {
  const at = (path) => path.split("/").filter(Boolean).reduce((node, k) => (node == null ? undefined : node[k]), tree);
  const ref = (path) => ({
    once: async () => ({ val: () => at(path) ?? null, exists: () => at(path) != null }),
    limitToFirst: () => ref(path),
    remove: async () => {},
    update: async () => {},
    transaction: async () => ({ committed: true }),
  });
  return { ref };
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
    state: "active", createdAt: at, claimsVersion: maps.length, ...(GIT === "sha256" ? { objectFormat: "sha256" } : {}), ...conn,
  };
  const { db, store } = fakeFirestore(records);
  // GitHub closes a pull request at the world's own time, as a pass reads it.
  let w;
  const gh = fakeGithub({
    now: () => w.clock,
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
  /**
   * The Admin SDK as a pass sees it: Firestore and Auth faked, Storage the world's bucket, which a version minted in a pass is
   * stored in too, and the Realtime Database `w.rtdb` when a test gives one, otherwise none, as a deployment without one.
   */
  const run = async (fn) => {
    const saved = ["storage", "database"].map((k) => [k, Object.getOwnPropertyDescriptor(admin, k)]);
    Object.defineProperty(admin, "storage", { configurable: true, value: () => ({ bucket: () => bucket }) });
    Object.defineProperty(admin, "database", {
      configurable: true,
      value: () => {
        if (!w.rtdb) throw new Error("no Realtime Database configured");
        return fakeRtdb(w.rtdb);
      },
    });
    try {
      return await withFakeAdmin({ db, idTokens: { "ana-id": ANA }, users }, fn);
    } finally {
      for (const [k, d] of saved) if (d) Object.defineProperty(admin, k, d); else delete admin[k];
    }
  };
  w = {
    db, store, gh, bucket, users, run,
    /** The Realtime Database's data, or null for a deployment without one. */
    rtdb: null,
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
     * Someone presses Update branch on pull request `n`: the connected branch merged into its branch, a commit of two parents, the
     * branch's head first, as GitHub makes it. `files` resolves a path both sides changed.
     */
    updateBranch(n, { files } = {}) {
      return gh.updateBranch(101, n, files ? { files } : {});
    },
    /**
     * Someone closes pull request `n` on GitHub, unmerged, and the `pull_request` webhook keeps who did, as the endpoint keeps it
     * (`closers`): `login`, a bot when `bot`, at GitHub's `closed_at`. `delivered: false` is a webhook missed, or still on its way.
     */
    closePull(n, { login = "dana-k", bot = false, delivered = true } = {}) {
      gh.closePull(101, n);
      if (delivered) w.closedBy(n, { login, bot });
    },
    /** The `pull_request` webhook for pull request `n`'s close arrives: the connection keeps who closed it, as the endpoint keeps it. */
    closedBy(n, { login = "dana-k", bot = false } = {}) {
      const at = Date.parse(gh.state.pulls[101].find((x) => x.number === n).closedAt);
      const conn = store.get(CONN);
      conn.closers = { ...(conn.closers ?? {}), [String(n)]: { login, bot, at } };
    },
    /**
     * Someone merges pull request `n` on GitHub, as `method`, `files` resolving each path both sides changed: the connected branch's new
     * head. Delivered, the `pull_request` webhook keeps who merged it and the `push` webhook who pushed that head, as the endpoint does.
     */
    mergePull(n, { method = "merge", files, login = "dana-k", delivered = true } = {}) {
      const sha = gh.mergePull(101, n, { method, ...(files ? { files } : {}) });
      if (delivered) {
        w.closedBy(n, { login });
        store.get(CONN).lastPush = { login: `${login}-gh`, after: sha, at };
      }
      return sha;
    },
    /** Someone deletes branch `name` on GitHub, which closes a pull request open from it, unmerged: delivered, its closer is kept. */
    deleteBranch(name, { login = "dana-k", delivered = true } = {}) {
      const closing = (gh.state.pulls[101] ?? []).filter((x) => x.state === "open" && x.head === name).map((x) => x.number);
      gh.deleteBranch("101", name);
      if (delivered) for (const n of closing) w.closedBy(n, { login });
      return closing;
    },
    /**
     * A version of `id`, published by `by` into `folderId`, as a publish stores it: each file once by its SHA-256, or, `legacy`,
     * under the version's own prefix. `sizes` says what the record claims, for a file too large to hold here.
     */
    publish(id, folderId, { title = id, files, format, entry, sourceEntry, note, by = "ana", kind, sizes = {}, legacy = false, extra = {} }) {
      const had = store.get(`docs/${id}`);
      const n = had ? Number(String(had.currentVersion).slice(1)) + 1 : 1;
      const versionId = `v${n}`;
      const rels = Object.keys(files);
      const bytes = rels.map((r) => Buffer.from(files[r]));
      const version = {
        versionId, entry, format, ...(sourceEntry ? { sourceEntry } : {}), ...(note ? { note } : {}),
        publishedBy: { uid: `u-${by}`, channel: "web" }, publishedAt: at, ...extra,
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
     * Someone pushes to the branch on GitHub: each path to new text or bytes, or null to delete it. `renames` ({ from: to }) declares
     * what the commit renamed, as GitHub's compare would say it; a blob that left one path and arrived at another is found a rename
     * without it. Each blob is listed with its size, as GitHub lists one; `sizes` ({ path: n }) lists another, for a file too large to
     * hold here.
     */
    push(changes, { message = "Edit on GitHub", renames, sizes = {}, branch: onto = branch } = {}) {
      const h = onto === branch ? w.head() : { sha: gh.state.branches[101][onto].sha, tree: gh.state.branches[101][onto].tree };
      const entries = new Map(gh.state.trees[`101:${h.tree}`].tree.filter((e) => e.type !== "tree").map((e) => [e.path, e]));
      for (const [p, text] of Object.entries(changes)) {
        if (text === null) entries.delete(p);
        else {
          const bytes = Buffer.from(text);
          const s = gitSha(bytes);
          gh.state.blobs[`101:${s}`] = bytes.toString("base64");
          entries.set(p, { path: p, mode: "100644", type: "blob", sha: s, size: sizes[p] ?? bytes.length });
        }
      }
      const tree = [...entries.values()].sort((x, y) => (x.path < y.path ? -1 : 1));
      const treeSha = createHash(GIT).update(`pushed ${JSON.stringify(tree)}`).digest("hex");
      gh.state.trees[`101:${treeSha}`] = { tree };
      const sha = createHash(GIT).update(`push ${h.sha} ${treeSha} ${message}`).digest("hex");
      gh.state.commits[`101:${sha}`] = { message, tree: treeSha, parents: [h.sha] };
      if (renames) gh.state.renames[`101:${sha}`] = renames;
      gh.state.branches[101][onto] = { sha, tree: treeSha };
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
  useWorldEnv, world, fakeBucket, md, html, gitSha, sha256, GIT, SHA_LENGTH,
  C, CONN, T0, MIN, at, grants, owned, folder, ROOT, IN, mapping, REPO, ANA, account, README, BASE, TREE0,
};
