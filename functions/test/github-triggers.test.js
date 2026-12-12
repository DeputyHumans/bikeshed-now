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
  ["a draft.dropped event, which only GitHub's own settle writes", { type: "draft.dropped", actor: { channel: "github" }, data: { pr: 1, merged: true, conn: "c1" } }],
  ["a draft.dropped event, even from the web", ev("draft.dropped")],
  ["an event GitHub itself caused", { type: "version.published", actor: { channel: "github" } }],
]) {
  test(`${name} makes zero reads`, async () => {
    const w = world();
    await w.docEvent("marked", e);
    quiet(w);
  });
}

// What a held change from GitHub waits on ends without a pass of its own: rejecting, withdrawing or accepting a suggestion
// writes only these events, and a draft saved or an editor closed writes none. So the words for those holds say the change
// comes in soon after the document is next opened, which asks for a pass, or at the next push; a draft left, or publishing
// it, which writes version.published and kicks, finds the document changed on both sides, which a pull request carries
// (SPEC §27 "What people see").
for (const type of ["suggestion.rejected", "suggestion.withdrawn", "suggestion.accepted"]) {
  test(`a ${type} event on a marked document starts no pass: zero reads, no kick`, async () => {
    const w = world();
    await w.docEvent("marked", ev(type, { version: "v1", threadId: "t1" }));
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

test("a file renamed in Bikeshed kicks its connection, with one read, so the rename travels; one GitHub renamed makes zero reads", async () => {
  const w = world();
  await w.docEvent("marked", ev("file.renamed", { data: { from: "guide.md", to: "field-guide.md" } }), "fr");
  assert.deepEqual(w.kicks().map(([p]) => p), [at("fr", C1)]);
  assert.equal(w.kicks()[0][1].type, "file.renamed");
  assert.equal(w.ops.counts().reads, 1);
  const g = world();
  await g.docEvent("marked", { type: "file.renamed", actor: { channel: "github" }, data: { from: "guide.md", to: "field-guide.md" } });
  quiet(g);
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

test("a first version of a document that is already marked kicks its own connection, with one read and no repair", async () => {
  // The repair is for a document with no marker; one that has its own never reads its folder or is written again.
  const w = world({ "docs/marked": { folderId: "f1", sync: C1, updatedAt: "keep" } });
  await w.docEvent("marked", ev("version.published", { version: "v1" }), "ev3");
  assert.deepEqual(w.kicks().map(([p]) => p), [at("ev3", C1)]);
  assert.equal(w.ops.counts().reads, 1, w.ops.log().join("\n"));
  assert.deepEqual(w.ops.writtenPaths(), [at("ev3", C1)]);
  assert.deepEqual(w.store.get("docs/marked"), { folderId: "f1", sync: C1, updatedAt: "keep" });
});

/**
 * Run the event with `between` made at the trigger's first read of `path`, as
 * if another request wrote while the trigger was working. It runs once, and
 * only through the raw database, so the trigger's own counts are unchanged.
 */
async function interleaved(w, path, between, docId, event, id) {
  let pending = true;
  const fire = async () => { if (pending) { pending = false; await between(w.db); } };
  const wrapRef = (ref) => new Proxy(ref, {
    get(t, p) {
      if (p === "get" && t.path === path) return async () => { await fire(); return t.get(); };
      const v = Reflect.get(t, p);
      return typeof v === "function" ? v.bind(t) : v;
    },
  });
  const wrapCollection = (c) => new Proxy(c, {
    get(t, p) {
      if (p === "doc") return (docPath) => wrapRef(t.doc(docPath));
      const v = Reflect.get(t, p);
      return typeof v === "function" ? v.bind(t) : v;
    },
  });
  const db = new Proxy(w.ops.db, {
    get(t, p) {
      if (p === "collection") return (name) => wrapCollection(t.collection(name));
      if (p === "runTransaction") return (fn, opts) => t.runTransaction((tx) => fn(new Proxy(tx, {
        get(x, q) {
          if (q === "get") return async (target) => { if (target.path === path) await fire(); return x.get(target); };
          const v = Reflect.get(x, q);
          return typeof v === "function" ? v.bind(x) : v;
        },
      })), opts);
      const v = Reflect.get(t, p);
      return typeof v === "function" ? v.bind(t) : v;
    },
  });
  await withFakeAdmin({ db }, () => triggers.githubDocEvents.run({ id, params: { docId, eventId: "x" }, data: { data: () => event } }));
  assert.equal(pending, false, `nothing read ${path}, so nothing happened in between`);
}

test("a document moved out of the tree between the trigger's first read and its write is not marked", async () => {
  const w = world();
  await interleaved(w, "folders/f1", (db) => db.doc("docs/fresh").set({ folderId: "plain" }, { merge: true }),
    "fresh", ev("version.published", { version: "v1" }), "ev4");
  assert.deepEqual(w.store.get("docs/fresh"), { folderId: "plain" }, "it took the marker of a folder it had left");
  assert.equal(w.kicks().length, 0);
});

test("a document deleted forever between the trigger's first read and its write is not touched", async () => {
  const w = world();
  const tombstone = { purgedAt: Timestamp.fromMillis(1_700_000_000_000), purgePending: true };
  await interleaved(w, "folders/f1", (db) => db.doc("docs/fresh").set(tombstone),
    "fresh", ev("version.published", { version: "v1" }), "ev5");
  assert.deepEqual(w.store.get("docs/fresh"), tombstone, "its tombstone gained a field");
  assert.equal(w.kicks().length, 0);
});

test("a first version that arrives after its document was deleted forever reads only the tombstone", async () => {
  // A real tombstone names no folder; this one does, so that the purge itself is what stops the repair.
  const tombstone = { purgedAt: Timestamp.fromMillis(1_700_000_000_000), purgePending: true, folderId: "f1" };
  const w = world({ "docs/gone": tombstone });
  await w.docEvent("gone", ev("version.published", { version: "v1" }), "ev6");
  assert.deepEqual(w.store.get("docs/gone"), tombstone);
  assert.equal(w.ops.counts().writes, 0);
  assert.equal(w.ops.counts().reads, 1, w.ops.log().join("\n"));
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

test("a root whose attention, visibility or rollup changes, and nothing else, makes no kick", async () => {
  const w = world();
  const root = { ...C1, isRoot: true, state: "connected", repo: "ana/notes", branch: "main", path: "docs" };
  await w.folderWrite("f1", { name: "One", sync: root }, { name: "One", sync: { ...root, visibility: "private", attention: { count: 2, folders: { a: 2 } } } });
  await w.folderWrite("f1", { name: "One", sync: { ...root, attention: { count: 2, folders: { a: 2 } } } }, { name: "One", sync: root });
  quiet(w);
});

test("a folder write that changes only its README pointer kicks nothing, so a pass writing one never starts another (ruling PF-R1)", async () => {
  const w = world();
  const root = { ...C1, isRoot: true, state: "connected", repo: "ana/notes", branch: "main", path: "docs" };
  await w.folderWrite("f1", { name: "One", sync: root }, { name: "One", sync: root, readme: "d1" });
  await w.folderWrite("sub", { name: "A", parentId: "f1", sync: C1, readme: "d1" }, { name: "A", parentId: "f1", sync: C1, readme: "d2" });
  await w.folderWrite("sub", { name: "A", parentId: "f1", sync: C1, readme: "d2" }, { name: "A", parentId: "f1", sync: C1 });
  quiet(w);
});

test("a marked folder that changes owner kicks, so a pass checks who owns it now, with no read", async () => {
  const w = world();
  const root = { ...C1, isRoot: true };
  await w.folderWrite("f1", { name: "One", ownerEmail: "ana@example.com", sync: root }, { name: "One", ownerEmail: "ana@new.example", sync: root }, "own");
  assert.deepEqual(w.kicks().map(([p]) => p), [at("own", C1)]);
  assert.equal(w.ops.counts().reads, 0);
});

test("trashing a marked folder, or marking one, kicks", async () => {
  const w = world();
  await w.folderWrite("sub", { name: "A", sync: C1 }, { name: "A", sync: C1, trashed: true }, "a");
  await w.folderWrite("sub", { name: "A" }, { name: "A", sync: C1 }, "b");
  assert.deepEqual(w.kicks().map(([p]) => p).sort(), [at("a", C1), at("b", C1)].sort());
});

test("filing a document kicks the connection it now syncs with, and the one it left", async () => {
  // Listed from Two's tree into One's: One is what it syncs with now, and Two is where its copy was. Two reads.
  const w = world({ "docs/filed": { folderId: "plain", sync: { ...C1, via: "f1" } } });
  await w.docEvent("filed", ev("doc.placed", { data: { from: "f2", to: "f1", role: "editor" } }), "pl");
  assert.deepEqual(w.kicks().map(([p]) => p).sort(), [at("pl", C1), at("pl", C2)].sort());
  assert.equal(w.ops.counts().reads, 2);
  // Taken out of One's tree, to nowhere: the tree it left.
  const out = world({ "docs/out": { folderId: "plain" } });
  await out.docEvent("out", ev("doc.placed", { data: { from: "f1", to: null, role: null } }), "pl");
  assert.deepEqual(out.kicks().map(([p]) => p), [at("pl", C1)]);
  assert.equal(out.ops.counts().reads, 2);
  // Listed for the first time, in a folder outside every tree: the document alone is read, and nothing is kicked.
  const plain = world({ "docs/loose": { folderId: "plain" } });
  await plain.docEvent("loose", ev("doc.placed", { data: { from: null, to: "plain", role: null } }), "pl");
  assert.equal(plain.kicks().length, 0);
  assert.equal(plain.ops.counts().reads, 1);
  // Another event naming a folder it came from reads only the document, as before.
  const other = world();
  await other.docEvent("marked", ev("version.published", { version: "v2", data: { from: "f2" } }), "vp");
  assert.equal(other.ops.counts().reads, 1);
});
