// SPDX-License-Identifier: Apache-2.0
// What an agent reads of GitHub sync: a synced document's file name and where it stands, a synced folder's repository and state, named only to whoever can read the folder that syncs (SPEC §19, §27).

const test = require("node:test");
const assert = require("node:assert/strict");
const admin = require("firebase-admin");
const { Timestamp } = require("firebase-admin/firestore");

const { fakeFirestore, withFakeAdmin } = require("./fakes.js");
const { countOps } = require("./opcount.js");
const { toolByName } = require("../lib/mcp/tools.js");
const { emptyGrants } = require("../lib/lib/access.js");
const { computeMembership } = require("../lib/lib/folders.js");
const { connectionId } = require("../lib/lib/github/ids.js");
const presence = require("../lib/lib/presence.js");
const notify = require("../lib/email/notify.js");

const OWNER = { uid: "u-owner", emailLower: "owner@example.com" };
const ANA = { uid: "u-ana", emailLower: "ana@example.com" };
const STRANGER = { uid: "u-stranger", emailLower: "stranger@example.com" };
const T0 = Timestamp.fromMillis(1_700_000_000_000);
const C1 = connectionId(101, "main");
const REPO = "acme/handbook";
const WEB = "https://github.com";

const own = (extra = {}) => ({
  ownerUid: OWNER.uid,
  ownerEmail: OWNER.emailLower,
  ...emptyGrants(),
  ...computeMembership(OWNER.emailLower, emptyGrants(), null, new Map()),
  createdAt: T0,
  updatedAt: T0,
  ...extra,
});
const folder = (id, name, parentId = null, ancestors = [], extra = {}) =>
  own({ folderId: id, name, slug: name.toLowerCase(), parentId, ancestors, depth: ancestors.length, reach: {}, ...extra });

const ROOT_SYNC = { root: "R", conn: C1, isRoot: true, state: "connected", repo: REPO, branch: "main", path: "docs", attention: { count: 3, folders: { C: 2 } } };
const IN_R = { root: "R", conn: C1 };

/**
 * R ("Handbook") is a mapping root syncing `docs` of acme/handbook on main;
 * C ("Contracts") is beneath it and D ("Drafts") beneath C. P ("Plain") and
 * P1 ("Inner") beneath it carry no marker, the twins R and C are measured
 * against.
 */
function seed() {
  return {
    [`githubConnections/${C1}`]: { repoFullName: REPO, branch: "main", state: "connected", ownerUid: OWNER.uid },
    "folders/R": folder("R", "Handbook", null, [], { sync: ROOT_SYNC }),
    "folders/C": folder("C", "Contracts", "R", ["R"], { sync: IN_R }),
    "folders/D": folder("D", "Drafts", "C", ["R", "C"], { sync: IN_R }),
    "folders/P": folder("P", "Plain"),
    "folders/P1": folder("P1", "Inner", "P", ["P"]),
  };
}

function bucketOf(objects) {
  const object = (name) => ({
    name,
    download: async () => {
      if (!objects.has(name)) throw Object.assign(new Error(`no object ${name}`), { code: 404 });
      return [objects.get(name)];
    },
    save: async (data, opts) => {
      if (opts?.preconditionOpts?.ifGenerationMatch === 0 && objects.has(name)) throw Object.assign(new Error("exists"), { code: 412 });
      objects.set(name, Buffer.from(data));
    },
    exists: async () => [objects.has(name)],
  });
  return { file: object, getFiles: async ({ prefix }) => [[...objects.keys()].filter((k) => k.startsWith(prefix)).map(object)] };
}

/**
 * A world with documents published into it as the app publishes them, then
 * each given the status a sync pass would have written: `patch` maps a
 * document's id to the fields laid over its record.
 */
async function withWorld(fn) {
  const { db, store } = fakeFirestore(seed());
  const bucket = bucketOf(new Map());
  const saved = ["storage", "database"].map((k) => [k, Object.getOwnPropertyDescriptor(admin, k)]);
  const env = { bucket: process.env.BIKESHED_BUCKET, origin: process.env.BIKESHED_PUBLIC_ORIGIN };
  const hooks = { presence: presence.syncPresenceAccess, invite: notify.sendInvitations };
  process.env.BIKESHED_BUCKET = "test-bucket";
  process.env.BIKESHED_PUBLIC_ORIGIN = "https://example.test";
  Object.defineProperty(admin, "storage", { configurable: true, value: () => ({ bucket: () => bucket }) });
  Object.defineProperty(admin, "database", { configurable: true, value: () => { throw new Error("no Realtime Database configured"); } });
  presence.syncPresenceAccess = async () => {};
  notify.sendInvitations = async () => {};
  const as = (who, on = db) => ({
    db: on,
    caller: { ...who, channel: "mcp", tokenId: `t-${who.uid}` },
    actor: { uid: who.uid, email: who.emailLower, channel: "mcp", tokenId: `t-${who.uid}` },
  });
  const call = (name, who, args, on = db) => withFakeAdmin({ db: on }, () => toolByName(name).run(as(who, on), args));
  const publish = async (id, folderId) => {
    const made = await call("publish_document", OWNER, { title: id, id, content: `# ${id}\n\nWords.\n`, ...(folderId ? { folder: folderId } : {}) });
    assert.equal(made.docId, id);
  };
  const patch = (id, fields) => store.set(`docs/${id}`, { ...store.get(`docs/${id}`), ...fields });
  const status = (id, sync) => patch(id, { sync: { ...store.get(`docs/${id}`).sync, ...sync } });
  try {
    return await fn({ db, store, call, publish, patch, status });
  } finally {
    for (const [k, d] of saved) if (d) Object.defineProperty(admin, k, d); else delete admin[k];
    for (const [key, value] of [["BIKESHED_BUCKET", env.bucket], ["BIKESHED_PUBLIC_ORIGIN", env.origin]]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    presence.syncPresenceAccess = hooks.presence;
    notify.sendInvitations = hooks.invite;
  }
}

/** The keys of an answer in order, to say where the new ones sit. */
const keysOf = (answer) => Object.keys(answer);

test("get_document of a synced document gives its file name and where it stands, with the repository, for a reader of the mapped folder", async () => {
  await withWorld(async ({ call, publish, patch, status }) => {
    await publish("plan", "R");
    patch("plan", { fileName: "plan.md" });
    status("plan", { state: "synced", path: "docs/plan.md", shape: "file", sent: true });
    const got = await call("get_document", OWNER, { id: "plan" });
    assert.equal(got.fileName, "plan.md");
    assert.deepEqual(got.github, {
      state: "synced",
      repo: REPO,
      branch: "main",
      path: "docs/plan.md",
      url: `${WEB}/acme/handbook/blob/main/docs/plan.md`,
    });
    // After where it is filed, before the cursor: where an agent reads where a document is.
    const keys = keysOf(got);
    assert.ok(keys.indexOf("filedIn") < keys.indexOf("fileName"));
    assert.ok(keys.indexOf("fileName") < keys.indexOf("github"));
    assert.ok(keys.indexOf("github") < keys.indexOf("cursor"));

    // A held one says why, and a conflict its pull request.
    status("plan", { state: "conflict", reason: "changed-on-github", pr: 7, there: ["docs/plan.md"] });
    const conflict = await call("get_document", OWNER, { id: "plan" });
    assert.deepEqual(conflict.github, {
      state: "conflict",
      reason: "changed-on-github",
      pr: 7,
      repo: REPO,
      branch: "main",
      path: "docs/plan.md",
      url: `${WEB}/acme/handbook/blob/main/docs/plan.md`,
    });
  });
});

test("get_document of a synced document names no repository, branch, path or url to a reader who can't read the mapped folder", async () => {
  await withWorld(async ({ call, publish, patch, status }) => {
    await publish("plan", "R");
    patch("plan", { fileName: "plan.md" });
    status("plan", { state: "held", reason: "editing", path: "docs/plan.md", shape: "file", sent: true, pr: 4 });
    await call("set_document_access", OWNER, { id: "plan", add: [{ principal: ANA.emailLower, role: "viewer" }] });
    const got = await call("get_document", ANA, { id: "plan" });
    assert.deepEqual(got.github, { state: "held", reason: "editing", pr: 4 });
    assert.equal(got.fileName, "plan.md", "its file name is the document's own, said to whoever reads it");
    const text = JSON.stringify(got);
    // Anywhere in the answer, not only under `github`: its path is `filedIn`'s and the url the document's own, so neither key is looked for.
    for (const secret of ["acme", "handbook", "docs/plan.md", "github.com", '"branch"', '"repo"']) {
      assert.ok(!text.includes(secret), `${secret} is in the answer`);
    }
    // The owner reads the same document and is told where.
    assert.equal((await call("get_document", OWNER, { id: "plan" })).github.repo, REPO);
  });
});

test("get_document names no repository through a root that is no longer the mapping's on its connection", async () => {
  await withWorld(async ({ store, call, publish, status }) => {
    await publish("plan", "R");
    status("plan", { state: "synced", path: "docs/plan.md", shape: "file", sent: true });
    const root = store.get("folders/R");
    // Being removed: the root's marker gone ahead of the document's, or moved to another connection.
    for (const sync of [{ root: "R", conn: C1 }, { ...ROOT_SYNC, conn: connectionId(202, "main") }, undefined]) {
      store.set("folders/R", { ...root, sync });
      const got = await call("get_document", OWNER, { id: "plan" });
      assert.deepEqual(got.github, { state: "synced" }, JSON.stringify(sync));
      assert.ok(!JSON.stringify(got).includes("acme"));
    }
    store.set("folders/R", root);
    assert.equal((await call("get_document", OWNER, { id: "plan" })).github.repo, REPO);
  });
});

test("url is a blob link while synced, a tree link for a directory, and absent while GitHub doesn't hold it at its path", async () => {
  await withWorld(async ({ call, publish, status }) => {
    await publish("deck", "C");
    status("deck", { state: "synced", path: "docs/Contracts/deck", shape: "directory", sent: true });
    assert.equal((await call("get_document", OWNER, { id: "deck" })).github.url, `${WEB}/acme/handbook/tree/main/docs/Contracts/deck`);
    // Held, with GitHub holding a file inside its directory: still there.
    status("deck", { state: "held", reason: "editing", there: ["docs/Contracts/deck/index.md"] });
    assert.equal((await call("get_document", OWNER, { id: "deck" })).github.url, `${WEB}/acme/handbook/tree/main/docs/Contracts/deck`);

    await publish("gone", "R");
    status("gone", { state: "held", reason: "removed-on-github", path: "docs/gone.md", shape: "file", sent: true, there: [] });
    const gone = (await call("get_document", OWNER, { id: "gone" })).github;
    assert.deepEqual(gone, { state: "held", reason: "removed-on-github", repo: REPO, branch: "main", path: "docs/gone.md" });

    await publish("moved", "R");
    status("moved", { state: "held", reason: "moved-on-github", path: "docs/old.md", shape: "file", sent: true, there: ["docs/new.md"] });
    assert.ok(!("url" in (await call("get_document", OWNER, { id: "moved" })).github), "moved on GitHub: not at its own path");

    // A path that only starts the same is not inside it.
    status("deck", { there: ["docs/Contracts/deck-old/index.md"] });
    assert.ok(!("url" in (await call("get_document", OWNER, { id: "deck" })).github));
    // Nor is a file's path with something after it.
    status("moved", { there: ["docs/old.md/x"] });
    assert.ok(!("url" in (await call("get_document", OWNER, { id: "moved" })).github));
  });
});

test("a document filed in a tree before its first pass has github with no state", async () => {
  await withWorld(async ({ call, publish }) => {
    await publish("fresh", "C");
    const got = await call("get_document", OWNER, { id: "fresh" });
    assert.deepEqual(got.github, { repo: REPO, branch: "main" });
    assert.ok(!("fileName" in got), "no name until it first goes out");
    // To a reader who can't read the mapped folder it has nothing to say yet, and so says nothing: never an empty object.
    await call("set_document_access", OWNER, { id: "fresh", add: [{ principal: ANA.emailLower, role: "viewer" }] });
    assert.ok(!("github" in (await call("get_document", ANA, { id: "fresh" }))));
  });
});

test("a document that left a tree keeps no fileName in the answer, though its record keeps the name", async () => {
  await withWorld(async ({ store, call, publish, patch }) => {
    await publish("left", "P");
    patch("left", { fileName: "left.md" });
    const got = await call("get_document", OWNER, { id: "left" });
    assert.ok(!("fileName" in got));
    assert.ok(!("github" in got));
    assert.equal(store.get("docs/left").fileName, "left.md");
  });
});

test("get_folder of a synced folder gives its repository, branch, own path, state and attention; a folder beneath the root gives its subtree's count", async () => {
  await withWorld(async ({ store, call }) => {
    const root = await call("get_folder", OWNER, { id: "R" });
    assert.deepEqual(root.github, { repo: REPO, branch: "main", path: "docs", state: "connected", attention: 3 });
    assert.equal(keysOf(root).at(-1), "github", "after canWrite");
    assert.deepEqual((await call("get_folder", OWNER, { id: "C" })).github, { repo: REPO, branch: "main", path: "docs/Contracts", state: "connected", attention: 2 });
    assert.deepEqual((await call("get_folder", OWNER, { id: "D" })).github, { repo: REPO, branch: "main", path: "docs/Contracts/Drafts", state: "connected", attention: 0 });

    // Paused, with its reason, and nothing needing attention said as 0; a mapping at the repository's root has an empty path.
    store.set("folders/R", { ...store.get("folders/R"), sync: { root: "R", conn: C1, isRoot: true, state: "paused", reason: "repo-gone", repo: REPO, branch: "main", path: "" } });
    assert.deepEqual((await call("get_folder", OWNER, { id: "R" })).github, { repo: REPO, branch: "main", path: "", state: "paused", reason: "repo-gone", attention: 0 });
    assert.deepEqual((await call("get_folder", OWNER, { id: "C" })).github, { repo: REPO, branch: "main", path: "Contracts", state: "paused", reason: "repo-gone", attention: 0 });
  });
});

test("get_folder names a synced folder's path only through folders the caller can read, and its repository to any member", async () => {
  await withWorld(async ({ call }) => {
    // Ana is a member of Drafts alone: Contracts above it is `…` to her everywhere, so its name is in no path she is told.
    await call("set_folder_access", OWNER, { id: "D", add: [{ principal: ANA.emailLower, role: "viewer" }] });
    const drafts = await call("get_folder", ANA, { id: "D" });
    assert.deepEqual(drafts.github, { repo: REPO, branch: "main", state: "connected", attention: 0 });
    assert.ok(!JSON.stringify(drafts).includes("Contracts"), JSON.stringify(drafts));
    assert.equal(drafts.path, "…/…/Drafts", "as filedIn masks them");
    // The owner reads the same folder through every level.
    assert.equal((await call("get_folder", OWNER, { id: "D" })).github.path, "docs/Contracts/Drafts");

    // A member of Contracts reads Drafts through it: the root's own name is never in the path, so the root need not be readable.
    await call("set_folder_access", OWNER, { id: "C", add: [{ principal: STRANGER.emailLower, role: "viewer" }] });
    assert.equal((await call("get_folder", STRANGER, { id: "D" })).github.path, "docs/Contracts/Drafts");
    assert.equal((await call("get_folder", STRANGER, { id: "C" })).github.path, "docs/Contracts");
  });
});

test("get_folder through a folder's link gains nothing", async () => {
  await withWorld(async ({ call, publish }) => {
    await publish("plan", "R");
    const key = (await call("set_folder_visibility", OWNER, { id: "R", visibility: "unlisted" })).linkToken;
    for (const id of ["R", "C"]) {
      const got = await call("get_folder", STRANGER, { id, k: key });
      assert.equal(got.viaLink, true);
      assert.ok(!JSON.stringify(got).includes("github"), `${id}: ${JSON.stringify(got)}`);
      assert.ok(!JSON.stringify(got).includes("acme"));
    }
    // A document read through that link is read by somebody who can't read the mapped folder: no repository there either.
    const doc = await call("get_document", STRANGER, { id: "plan", k: key });
    assert.ok(!JSON.stringify(doc).includes("acme"));
  });
});

/**
 * What reading an item outside sync cost at 6a11d1d9, before agents read sync, measured there: get_document of a document filed
 * in a top-level folder, read again by the same credential (the record and its address, its version, its read counter, its
 * folder for `filedIn`, its change log and the credential's cursor), and get_folder of a member's folder one level down (the
 * folder, then it and its parent for its path, and the parent again for its audience).
 */
const PLAIN_DOCUMENT_READS = 7;
const PLAIN_FOLDER_READS = 4;

/**
 * Reads made by one tool call, counted at the Firestore boundary. Storage is
 * not counted: these are the reads a marker could add.
 */
async function readsOf(w, tool, who, args) {
  const ops = countOps(w.db);
  await w.call(tool, who, args, ops.db);
  return { reads: ops.counts().reads, log: ops.log().filter((l) => l.startsWith("read")) };
}

test("an unmarked document or folder makes no read beyond today's, and a marked one only the reads its answer needs", async () => {
  await withWorld(async (w) => {
    await w.publish("twin-plain", "P");
    await w.publish("twin-synced", "R");
    w.status("twin-synced", { state: "synced", path: "docs/twin-synced.md", shape: "file", sent: true });
    // Each read once first, so neither pays for saving its cursor and the two are measured alike.
    for (const id of ["twin-plain", "twin-synced"]) await w.call("get_document", OWNER, { id });

    // Today's, at 6a11d1d9: what a document or a folder outside sync cost before agents read sync. Pinned, not measured
    // against a twin, so a read added for every item is caught too.
    const plain = await readsOf(w, "get_document", OWNER, { id: "twin-plain" });
    assert.equal(plain.reads, PLAIN_DOCUMENT_READS, plain.log.join("\n"));
    assert.ok(!plain.log.some((l) => l.includes("githubConnections")));
    const plainFolder = await readsOf(w, "get_folder", OWNER, { id: "P1" });
    assert.equal(plainFolder.reads, PLAIN_FOLDER_READS, plainFolder.log.join("\n"));

    // A marked document reads its root and its connection; a marked folder, nothing its audience didn't read already.
    const synced = await readsOf(w, "get_document", OWNER, { id: "twin-synced" });
    assert.equal(synced.reads, plain.reads + 2, synced.log.join("\n"));
    const syncedFolder = await readsOf(w, "get_folder", OWNER, { id: "C" });
    assert.equal(syncedFolder.reads, plainFolder.reads, syncedFolder.log.join("\n"));
  });
});
