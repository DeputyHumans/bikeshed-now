// SPDX-License-Identifier: Apache-2.0
// A synced tree as a pass reads it to send: each folder's place in the repository, each document, and the folders whose names a clone can't hold (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { Timestamp } = require("firebase-admin/firestore");
const { fakeFirestore } = require("./fakes.js");

/** Required when a test runs, so a missing module fails these tests and not the whole run. */
const tree = () => require("../lib/lib/github/tree.js");

const C = "c".repeat(64);
const at = Timestamp.fromMillis(1);
const folder = (id, name, parentId, ancestors, extra = {}) => ({ folderId: id, name, parentId, ancestors, depth: ancestors.length, updatedAt: at, ...extra });
const doc = (id, folderId, extra = {}) => ({ docId: id, title: id, folderId, currentVersion: "v1", updatedAt: at, ...extra });
const ROOT = { sync: { root: "hb", conn: C, isRoot: true } };
const IN = { sync: { root: "hb", conn: C } };

function world(extra = {}) {
  return fakeFirestore({
    "folders/hb": folder("hb", "Handbook", null, [], ROOT),
    "folders/guides": folder("guides", "Guides", "hb", ["hb"], IN),
    "folders/deep": folder("deep", "Deep", "guides", ["hb", "guides"], IN),
    "folders/binned": folder("binned", "Binned", "hb", ["hb"], { ...IN, trashed: { at, by: "u" } }),
    "folders/nested": folder("nested", "Nested", "hb", ["hb"], { sync: { root: "nested", conn: "d".repeat(64), isRoot: true } }),
    "docs/a": doc("a", "hb", IN),
    "docs/b": doc("b", "guides", IN),
    "docs/c": doc("c", "deep", IN),
    "docs/in-bin": doc("in-bin", "binned", { ...IN, trashed: { at, by: "u" } }),
    "docs/theirs": doc("theirs", "nested", { sync: { root: "nested", conn: "d".repeat(64) } }),
    "docs/outside": doc("outside", "elsewhere"),
    ...extra,
  });
}

test("listTree gives each folder its repository directory and lists every document beneath, never entering another mapping's root or a folder in the Trash", async () => {
  const { db } = world();
  const listing = await tree().listTree(db, "hb", C, "docs");
  assert.equal(listing.complete, true);
  assert.deepEqual(listing.folders.map((f) => [f.id, f.dir, f.parentId]), [["hb", "docs", null], ["guides", "docs/Guides", "hb"], ["deep", "docs/Guides/Deep", "guides"]]);
  assert.deepEqual(listing.docs.map((d) => [d.id, d.folderId, d.dir]), [["a", "hb", "docs"], ["b", "guides", "docs/Guides"], ["c", "deep", "docs/Guides/Deep"]]);
  // The repository's root as the mapping: a folder's directory is its name alone.
  const atRoot = await tree().listTree(db, "hb", C, "");
  assert.deepEqual(atRoot.folders.map((f) => f.dir), ["", "Guides", "Guides/Deep"]);
});

test("listTree reads a folder's documents a page at a time and lists them all", async () => {
  const many = {};
  for (let i = 0; i < 450; i++) many[`docs/m${String(i).padStart(3, "0")}`] = doc(`m${String(i).padStart(3, "0")}`, "guides", IN);
  const { db } = world(many);
  const listing = await tree().listTree(db, "hb", C, "docs");
  assert.equal(listing.docs.filter((d) => d.folderId === "guides").length, 451);
});

test("listTree is incomplete, and lists nothing to act on, when its root is not this mapping's root on this connection, or the time is up", async () => {
  for (const [label, root] of [
    ["another connection's", folder("hb", "Handbook", null, [], { sync: { root: "hb", conn: "e".repeat(64), isRoot: true } })],
    ["no marker", folder("hb", "Handbook", null, [])],
    ["in the Trash", folder("hb", "Handbook", null, [], { ...ROOT, trashed: { at, by: "u" } })],
  ]) {
    const { db } = world({ "folders/hb": root });
    const listing = await tree().listTree(db, "hb", C, "docs");
    assert.equal(listing.complete, false, label);
  }
  const { db } = world();
  assert.equal((await tree().listTree(db, "nope", C, "docs")).complete, false, "no root at all");
  assert.equal((await tree().listTree(db, "hb", C, "docs", () => true)).complete, false, "out of time");
});

test("a folder whose name won't work on every computer refuses every document beneath it, at any depth, naming the folder", async () => {
  const { db } = world({ "folders/guides": folder("guides", "Guides: old", "hb", ["hb"], IN) });
  const listing = await tree().listTree(db, "hb", C, "docs");
  const refused = tree().folderNameRefusals(listing);
  assert.deepEqual([...refused].sort(), [["b", "docs/Guides: old"], ["c", "docs/Guides: old"]]);
});

test("a folder sharing a name in any case with a folder beside it, or with a document's file name or its directory form, refuses what is beneath it", async () => {
  const twins = await tree().listTree(world({
    "folders/guides2": folder("guides2", "GUIDES", "hb", ["hb"], IN),
    "docs/g2": doc("g2", "guides2", IN),
  }).db, "hb", C, "docs");
  assert.deepEqual([...tree().folderNameRefusals(twins)].sort(), [["b", "docs/Guides"], ["c", "docs/Guides"], ["g2", "docs/GUIDES"]]);

  for (const fileName of ["guides.md", "Guides", "GUIDES.html"]) {
    const listing = await tree().listTree(world({ "docs/a": doc("a", "hb", { ...IN, fileName }) }).db, "hb", C, "docs");
    assert.deepEqual([...tree().folderNameRefusals(listing)].sort(), [["b", "docs/Guides"], ["c", "docs/Guides"]], fileName);
  }
  // A document in the Trash, or one with no file name yet, is in nobody's way.
  for (const extra of [{ fileName: "guides.md", trashed: { at, by: "u" } }, {}]) {
    const listing = await tree().listTree(world({ "docs/a": doc("a", "hb", { ...IN, ...extra }) }).db, "hb", C, "docs");
    assert.deepEqual([...tree().folderNameRefusals(listing)], []);
  }
});

test("the outermost bad folder is the one named, and the mapping's own root is never judged", async () => {
  const listing = await tree().listTree(world({
    "folders/hb": folder("hb", "Hand:book", null, [], ROOT),
    "folders/guides": folder("guides", "Gui|des", "hb", ["hb"], IN),
    "folders/deep": folder("deep", "De*ep", "guides", ["hb", "guides"], IN),
  }).db, "hb", C, "docs");
  const refused = tree().folderNameRefusals(listing);
  assert.equal(refused.has("a"), false, "a document in the root itself");
  assert.equal(refused.get("b"), "docs/Gui|des");
  assert.equal(refused.get("c"), "docs/Gui|des");
});

test("listTree lists a document by its sync.via in the folder that names, at that folder's directory, once, and only on this mapping's marker", async () => {
  const via = (folderId, sync = IN.sync) => ({ sync: { ...sync, via: folderId } });
  const { db } = world({
    "docs/placed": doc("placed", "elsewhere", via("guides")),
    "docs/stale": doc("stale", "elsewhere", via("guides", { root: "nested", conn: "d".repeat(64) })),
    "docs/twice": doc("twice", "deep", via("guides")),
  });
  const listing = await tree().listTree(db, "hb", C, "docs");
  assert.deepEqual(listing.docs.map((d) => [d.id, d.folderId, d.dir, d.placed === true]), [
    ["a", "hb", "docs", false],
    ["b", "guides", "docs/Guides", false],
    ["placed", "guides", "docs/Guides", true],
    ["c", "deep", "docs/Guides/Deep", false],
    ["twice", "deep", "docs/Guides/Deep", false],
  ], "a listed document's marker naming another mapping is not this one's, and one at home here is listed at home alone");
  // Read a page at a time, as a folder's own documents are.
  const many = {};
  for (let i = 0; i < 250; i++) many[`docs/p${String(i).padStart(3, "0")}`] = doc(`p${String(i).padStart(3, "0")}`, "elsewhere", via("deep"));
  const paged = await tree().listTree(world(many).db, "hb", C, "docs");
  assert.equal(paged.docs.filter((d) => d.placed && d.folderId === "deep").length, 250);
});

test("a listed document's file name counts in the folder it is listed in, as a home document's does in its own", async () => {
  const listing = await tree().listTree(world({ "docs/placed": doc("placed", "elsewhere", { sync: { ...IN.sync, via: "guides" }, fileName: "deep.md" }) }).db, "hb", C, "docs");
  assert.deepEqual([...tree().folderNameRefusals(listing)].sort(), [["c", "docs/Guides/Deep"]]);
});
