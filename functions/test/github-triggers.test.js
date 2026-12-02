// SPDX-License-Identifier: Apache-2.0
// The two central triggers that turn changes inside a synced tree into kicks, and cost nothing outside one (SPEC §27).

const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { Timestamp } = require("firebase-admin/firestore");
const { fakeFirestore, withFakeAdmin } = require("./fakes.js");
const { countOps } = require("./opcount.js");
const { connectionId, kickId } = require("../lib/lib/github/ids.js");
const triggers = require("../lib/index.js");

const saved = process.env.BIKESHED_GITHUB_SYNC;
beforeEach(() => { process.env.BIKESHED_GITHUB_SYNC = "everyone"; });
afterEach(() => { if (saved === undefined) delete process.env.BIKESHED_GITHUB_SYNC; else process.env.BIKESHED_GITHUB_SYNC = saved; });

const C1 = { root: "f1", conn: connectionId(101, "main") };
const C2 = { root: "f2", conn: connectionId(202, "main") };
/** Where a kick for one event and connection lands. */
const at = (eventId, marker) => `githubKicks/${kickId(eventId, marker.conn)}`;

function world(extra = {}) {
  const { db, store } = fakeFirestore({
    "folders/f1": { name: "One", sync: { ...C1, isRoot: true } },
    "folders/f2": { name: "Two", sync: { ...C2, isRoot: true } },
    "folders/plain": { name: "Plain" },
    "docs/marked": { folderId: "f1", sync: C1 },
    "docs/loose": { folderId: "plain" },
    "docs/fresh": { folderId: "f1" },
    "docs/tomove": { folderId: "f2", sync: C2 },
    ...extra,
  });
  const ops = countOps(db);
  const kicks = () => [...store.entries()].filter(([p]) => p.startsWith("githubKicks/"));
  const docEvent = (docId, ev, id = "ev1") =>
    withFakeAdmin({ db: ops.db }, () => triggers.githubDocEvents.run({ id, params: { docId, eventId: "x" }, data: { data: () => ev } }));
  const folderWrite = (folderId, before, after, id = "fw1") =>
    withFakeAdmin({ db: ops.db }, () =>
      triggers.githubFolderWrites.run({ id, params: { folderId }, data: { before: { data: () => before }, after: { data: () => after } } }));
  return { db, store, ops, kicks, docEvent, folderWrite };
}
const ev = (type, extra = {}) => ({ type, actor: { channel: "web", uid: "u" }, ...extra });
const quiet = (w) => { assert.equal(w.ops.counts().reads, 0, w.ops.log().join("\n")); assert.equal(w.ops.counts().writes, 0); assert.equal(w.kicks().length, 0); };

test("with the flag off, nothing is read or written", async () => {
  process.env.BIKESHED_GITHUB_SYNC = "off";
  const w = world();
  await w.docEvent("marked", ev("version.published"));
  await w.folderWrite("f1", { name: "One", sync: C1 }, { name: "Renamed", sync: C1 });
  quiet(w);
});

for (const [name, e] of [
  ["a comment.added event", ev("comment.added")],
  ["a doc.renamed event", ev("doc.renamed")],
  ["an event GitHub itself caused", { type: "version.published", actor: { channel: "github" } }],
]) {
  test(`${name} makes zero reads`, async () => {
    const w = world();
    await w.docEvent("marked", e);
    quiet(w);
  });
}

test("a version.published event for a marked document writes one kick, one read", async () => {
  const w = world();
  await w.docEvent("marked", ev("version.published"), "ev9");
  assert.deepEqual(w.kicks().map(([p]) => p), [at("ev9", C1)]);
  const [[, k]] = w.kicks();
  assert.equal(k.conn, C1.conn); assert.equal(k.source, "doc"); assert.equal(k.ref, "marked"); assert.equal(k.type, "version.published");
  assert.ok(k.expireAt instanceof Timestamp);
  assert.ok(Math.abs(k.expireAt.toMillis() - Date.now() - 86400000) < 60000);
  assert.deepEqual(Object.keys(k).sort(), ["at", "conn", "expireAt", "ref", "source", "type"]);
  assert.equal(w.ops.counts().reads, 1);
});

test("the same event delivered twice leaves one kick, and keeps the first time", async () => {
  const w = world();
  await w.docEvent("marked", ev("doc.trashed"), "ev9");
  const first = w.store.get(at("ev9", C1)).at.toMillis();
  await new Promise((r) => setTimeout(r, 15));
  await w.docEvent("marked", ev("doc.trashed"), "ev9");
  assert.equal(w.kicks().length, 1);
  assert.equal(w.store.get(at("ev9", C1)).at.toMillis(), first);
});

test("a kick for a connection on a slashed branch lands under one valid id", async () => {
  // `release/1.0` cannot be part of a document id: joined into one, it would name a path two levels down, or none.
  const marker = { root: "rel", conn: connectionId(303, "release/1.0") };
  const w = world({ "docs/slashed": { folderId: "rel", sync: marker } });
  await w.docEvent("slashed", ev("version.published"), "ev7");
  const [[path, k]] = w.kicks();
  assert.match(path, /^githubKicks\/[0-9a-f]{64}$/, `${path} is not one document directly under githubKicks`);
  assert.equal(path, at("ev7", marker));
  assert.equal(k.conn, marker.conn);
});

test("a move from tree c1 to tree c2 kicks both, with two reads", async () => {
  const w = world();
  await w.docEvent("tomove", ev("doc.moved", { data: { from: "f1", to: "f2" } }), "mv");
  assert.deepEqual(w.kicks().map(([p]) => p).sort(), [at("mv", C1), at("mv", C2)].sort());
  assert.equal(w.ops.counts().reads, 2);
});

test("a move from c1 to an unmarked folder, and one from the root, kick only what is marked", async () => {
  const w = world({ "docs/out": { folderId: "plain" } });
  await w.docEvent("out", ev("doc.moved", { data: { from: "f1", to: "plain" } }), "mv");
  assert.deepEqual(w.kicks().map(([p]) => p), [at("mv", C1)]);
  const x = world({ "docs/out": { folderId: "plain" } });
  await x.docEvent("out", ev("doc.moved", { data: { from: null, to: "plain" } }), "mv");
  assert.equal(x.kicks().length, 0);
  assert.equal(x.ops.counts().reads, 1);
});

test("a first version of an unmarked document in a marked folder gets the marker, then a kick, without moving updatedAt", async () => {
  const w = world({ "docs/fresh": { folderId: "f1", updatedAt: "keep" } });
  await w.docEvent("fresh", ev("version.published", { version: "v1" }), "ev1");
  assert.deepEqual(w.store.get("docs/fresh").sync, C1);
  assert.equal(w.store.get("docs/fresh").updatedAt, "keep");
  assert.deepEqual(w.kicks().map(([p]) => p), [at("ev1", C1)]);
  assert.equal(w.ops.counts().reads, 2);
  assert.deepEqual(w.ops.writtenPaths().sort(), ["docs/fresh", at("ev1", C1)].sort());
});

test("a later version of an unmarked document in a marked folder makes one read and no repair", async () => {
  const w = world();
  await w.docEvent("fresh", ev("version.published", { version: "v2" }), "ev2");
  assert.equal(w.ops.counts().reads, 1);
  assert.equal(w.ops.counts().writes, 0);
  assert.equal(w.store.get("docs/fresh").sync, undefined);
  assert.equal(w.kicks().length, 0);
});

test("an unmarked document in an unmarked folder is read twice and left alone", async () => {
  const w = world();
  await w.docEvent("loose", ev("version.published", { version: "v1" }));
  assert.equal(w.kicks().length, 0);
  assert.equal(w.ops.counts().writes, 0);
  assert.equal(w.ops.counts().reads, 2);
});

test("renaming a folder inside a tree kicks its connection, with no read", async () => {
  const w = world();
  await w.folderWrite("sub", { name: "A", parentId: "f1", sync: C1 }, { name: "B", parentId: "f1", sync: C1 }, "fw");
  assert.deepEqual(w.kicks().map(([p]) => p), [at("fw", C1)]);
  assert.equal(w.kicks()[0][1].source, "folder");
  assert.equal(w.ops.counts().reads, 0);
});

test("a folder that leaves one tree for another kicks both", async () => {
  const w = world();
  await w.folderWrite("sub", { name: "A", parentId: "f1", sync: C1 }, { name: "A", parentId: "f2", sync: C2 }, "fw");
  assert.deepEqual(w.kicks().map(([p]) => p).sort(), [at("fw", C1), at("fw", C2)].sort());
});

test("a write to an unmarked folder makes zero reads and zero writes", async () => {
  const w = world();
  await w.folderWrite("plain", { name: "A" }, { name: "B" });
  quiet(w);
});

test("a write that changes only updatedAt, or a status field, on a marked folder does nothing", async () => {
  const w = world();
  await w.folderWrite("sub", { name: "A", sync: C1, updatedAt: 1 }, { name: "A", sync: C1, updatedAt: 2 });
  await w.folderWrite("sub", { name: "A", sync: C1 }, { name: "A", sync: { ...C1, state: "ok" } });
  quiet(w);
});

test("trashing a marked folder, or marking one, kicks", async () => {
  const w = world();
  await w.folderWrite("sub", { name: "A", sync: C1 }, { name: "A", sync: C1, trashed: true }, "a");
  await w.folderWrite("sub", { name: "A" }, { name: "A", sync: C1 }, "b");
  assert.deepEqual(w.kicks().map(([p]) => p).sort(), [at("a", C1), at("b", C1)].sort());
});
