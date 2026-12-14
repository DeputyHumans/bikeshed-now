// SPDX-License-Identifier: Apache-2.0
// Guarantee O3: an item outside every synced tree costs what it cost before GitHub sync, and carries no `sync` key (SPEC §27).

const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const admin = require("firebase-admin");
const { fakeFirestore, withFakeAdmin, invoke } = require("./fakes.js");
const { countOps } = require("./opcount.js");
const { emptyGrants } = require("../lib/lib/access.js");
const { computeMembership } = require("../lib/lib/folders.js");
const { writeDraft, commitDraft } = require("../lib/lib/draft.js");
const presence = require("../lib/lib/presence.js");
const notify = require("../lib/email/notify.js");
const { organize, createFolder, createDoc } = require("../lib/index.js");

// What each request path made at 0f868a44, the last commit before any sync code.
// These are measurements, not derivations: a change here is a change in what
// an unconnected deployment pays, and has to be argued for. A folder's move
// was measured again at 4a63d8f2 (0.50.1), with no sync code either: its
// recompute asks, for each folder, which documents filed there by other
// people give its people access, four queries a folder (ADR 0055).
const EXPECTED = {
  "publish a new document into a folder": { reads: 11, writes: 3, transactions: 1, batches: 1 },
  "save a draft, then commit it": { reads: 10, writes: 5, transactions: 2, batches: 0 },
  "move a document into a folder": { reads: 8, writes: 5, transactions: 2, batches: 0 },
  "move a folder holding a folder and two documents": { reads: 33, writes: 7, transactions: 6, batches: 0 },
  "rename a document": { reads: 4, writes: 5, transactions: 2, batches: 0 },
  "trash a document, then restore it": { reads: 15, writes: 10, transactions: 4, batches: 0 },
  "create a folder": { reads: 1, writes: 1, transactions: 0, batches: 0 },
};

const saved = { presence: presence.syncPresenceAccess, mail: notify.sendInvitations };
beforeEach(() => {
  // Neither touches Firestore; the Realtime Database and Resend are not what O3 counts.
  presence.syncPresenceAccess = async () => {};
  notify.sendInvitations = async () => {};
});
afterEach(() => {
  presence.syncPresenceAccess = saved.presence;
  notify.sendInvitations = saved.mail;
});

const owner = { uid: "u-owner", email: "owner@example.com", email_verified: true };
const own = (extra = {}) => ({ ownerUid: owner.uid, ownerEmail: owner.email, ...emptyGrants(), ...computeMembership(owner.email, emptyGrants(), null, new Map()), ...extra });
const folder = (name, parentId = null, ancestors = []) => own({ folderId: name, name, slug: name, parentId, ancestors, depth: ancestors.length, reach: {} });
const doc = (title, folderId = null) => own({ docId: title, title, slug: title, currentVersion: "v1", folderId, visibility: "private" });

/** Folders `a` (holding `a1`, `d1` and, in `a1`, `d2`) and `b`, plus the loose document `m`. None is in any synced tree. */
const SEED = {
  "folders/a": folder("a"),
  "folders/a1": folder("a1", "a", ["a"]),
  "folders/b": folder("b"),
  "docs/d1": doc("d1", "a"),
  "docs/d1/versions/v1": { entry: "index.html" },
  "docs/d2": doc("d2", "a1"),
  "docs/d2/versions/v1": { entry: "index.html" },
  "docs/m": doc("m"),
  "docs/m/versions/v1": { entry: "index.html" },
};

const post = (handler, body) => invoke(handler, { headers: { cookie: "__session=s" }, body });

/** Does the written payload, at any depth, carry a `sync` key; does any write touch a `github*` collection; did any write escape the count. */
function assertNoSync(ops, before, store, label) {
  assert.ok(!ops.writtenKeys().includes("sync"), `${label}: a written payload carries a sync key`);
  const collections = ops.writtenPaths().flatMap((p) => p.split("/").filter((_, i) => i % 2 === 0));
  assert.deepEqual(collections.filter((c) => c.startsWith("github")), [], `${label}: a write reached a github collection`);
  // A write that went around the counter would make the counts a comfort and nothing more.
  const written = new Set(ops.writtenPaths());
  const changed = [...new Set([...before.keys(), ...store.keys()])].filter((p) => JSON.stringify(before.get(p)) !== JSON.stringify(store.get(p)));
  assert.deepEqual(changed.filter((p) => !written.has(p)), [], `${label}: documents changed without a counted write`);
  for (const [path, data] of store) assert.ok(!JSON.stringify(data).includes('"sync"'), `${label}: ${path} holds a sync key`);
}

/** Seed a world, run `body` against the counted database, and compare with what was measured. */
async function scenario(label, seed, body) {
  const { db, store } = fakeFirestore(seed);
  const ops = countOps(db);
  const before = new Map([...store].map(([p, d]) => [p, JSON.parse(JSON.stringify(d))]));
  await withFakeAdmin({ db: ops.db, sessions: { s: owner } }, () => body({ db: ops.db, store, ops }));
  if (process.env.O3_PRINT) console.log(label, JSON.stringify(ops.counts()), "\n  " + ops.log().join("\n  "));
  assertNoSync(ops, before, store, label);
  assert.deepEqual(ops.counts(), EXPECTED[label], label);
}

/** A bucket that keeps what is saved, enough for publishing and drafts. */
async function withStorage(fn) {
  const saved = Object.getOwnPropertyDescriptor(admin, "storage");
  const bucketEnv = process.env.BIKESHED_BUCKET;
  process.env.BIKESHED_BUCKET = "test-bucket";
  const objects = new Map();
  const file = (name) => ({ name, save: async (bytes) => { objects.set(name, Buffer.from(bytes)); }, download: async () => {
    if (!objects.has(name)) throw Object.assign(new Error("not found"), { code: 404 });
    return [objects.get(name)];
  } });
  Object.defineProperty(admin, "storage", { configurable: true, value: () => ({ bucket: () => ({
    file, getFiles: async ({ prefix }) => [[...objects.keys()].filter((k) => k.startsWith(prefix)).map(file)],
    deleteFiles: async ({ prefix }) => { for (const k of objects.keys()) if (k.startsWith(prefix)) objects.delete(k); },
  }) }) });
  try { return await fn(objects); }
  finally {
    if (saved) Object.defineProperty(admin, "storage", saved); else delete admin.storage;
    if (bucketEnv === undefined) delete process.env.BIKESHED_BUCKET; else process.env.BIKESHED_BUCKET = bucketEnv;
  }
}

test("publish a new document into a folder", async () => {
  await withStorage(() => scenario("publish a new document into a folder", SEED, async ({ store }) => {
    // The real request path: POST /publish with the body as bytes, as the CLI sends it.
    const body = Buffer.from("<!DOCTYPE html><html><head><title>Fresh</title></head><body><p>hello</p></body></html>");
    const response = await invoke(createDoc, {
      headers: { cookie: "__session=s", "content-type": "application/octet-stream" },
      query: { filename: "index.html", folderId: "b", title: "Fresh" },
      rawBody: body, body,
    });
    assert.equal(response.status, 200);
    assert.equal(store.get(`docs/${response.body.docId}`).folderId, "b");
  }));
});

test("save a draft, then commit it", async () => {
  const draftDoc = { ...doc("d"), liveEpoch: "first" };
  const seed = { "docs/d": draftDoc, "docs/d/versions/v1": { entry: "index.html", format: "html" } };
  await withStorage(() => scenario("save a draft, then commit it", seed, async ({ db, store }) => {
    const docRef = db.doc("docs/d");
    const actor = { uid: owner.uid, email: owner.email, channel: "web" };
    await writeDraft({ db, docRef, baseVersion: "v1", version: { entry: "index.html", format: "html" }, content: { html: "<p>draft</p>" }, emailLower: owner.email, actor, liveEpoch: "first" });
    const outcome = await commitDraft({ db, docRef, baseVersion: "v1", draft: store.get("docs/d").draft, emailLower: owner.email, actor });
    assert.equal(outcome.status, 200);
  }));
});

test("move a document into a folder", () => scenario("move a document into a folder", SEED, async () => {
  const response = await post(organize, { kind: "doc", id: "m", op: "move", targetFolderId: "b" });
  assert.equal(response.status, 200);
}));

test("move a folder holding a folder and two documents", () => scenario("move a folder holding a folder and two documents", SEED, async ({ store }) => {
  const response = await post(organize, { kind: "folder", id: "a", op: "move", targetFolderId: "b" });
  assert.equal(response.status, 200);
  assert.equal(store.get("folders/a").parentId, "b");
  assert.equal(store.get("folders/a1").ancestors.join("/"), "b/a", "the child folder was recomputed");
}));

test("rename a document", () => scenario("rename a document", SEED, async () => {
  const response = await post(organize, { kind: "doc", id: "m", op: "rename", name: "Renamed" });
  assert.equal(response.status, 200);
}));

test("trash a document, then restore it", () => scenario("trash a document, then restore it", SEED, async ({ store }) => {
  assert.equal((await post(organize, { kind: "doc", id: "d1", op: "trash" })).status, 200);
  assert.ok(store.get("docs/d1").trashed);
  assert.equal((await post(organize, { kind: "doc", id: "d1", op: "restore" })).status, 200);
}));

test("create a folder", () => scenario("create a folder", SEED, async () => {
  const response = await post(createFolder, { name: "Fresh", parentId: "b" });
  assert.equal(response.status, 200);
}));

test("the counter sees every kind of operation, and a sync key at any depth", async () => {
  const { db, store } = fakeFirestore({ "docs/a": { n: 1 }, "docs/b": { n: 2 } });
  const ops = countOps(db);
  const ref = ops.db.doc("docs/a");
  await ref.get();
  await ops.db.collection("docs").where("n", "==", 1).get();
  await ops.db.collection("docs").where("n", "==", 99).get();
  await ops.db.collection("docs").get();
  await ops.db.getAll(ref, ops.db.doc("docs/b"), ops.db.doc("docs/missing"));
  await ops.db.runTransaction(async (tx) => { const s = await tx.get(ref); tx.update(ref, { "x.sync": 1 }); tx.set(ops.db.doc("docs/c"), { deep: [{ sync: null }] }); return s; });
  const batch = ops.db.batch();
  batch.delete(ops.db.doc("docs/b"));
  await batch.commit();
  await ops.db.collection("docs").add({ plain: true });
  assert.deepEqual(ops.counts(), { reads: 9, writes: 4, transactions: 1, batches: 1 });
  assert.ok(ops.writtenKeys().includes("sync"));
  assert.deepEqual(ops.writtenPaths().slice(0, 3), ["docs/a", "docs/c", "docs/b"]);
  assert.equal(store.has("docs/b"), false);
});
