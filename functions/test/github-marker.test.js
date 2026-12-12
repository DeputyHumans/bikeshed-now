// SPDX-License-Identifier: Apache-2.0
// The sync marker: it follows every move as membership does, a mapping root keeps its own, and mappings never nest (SPEC §27).

const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const admin = require("firebase-admin");
const { FieldValue, Timestamp } = require("firebase-admin/firestore");
const { fakeFirestore, withFakeAdmin, invoke } = require("./fakes.js");
const { countOps } = require("./opcount.js");
const { toolByName } = require("../lib/mcp/tools.js");
const { emptyGrants } = require("../lib/lib/access.js");
const { computeMembership, refanTeam } = require("../lib/lib/folders.js");
const { trashDocument, trashFolder, restoreDocument, restoreFolder } = require("../lib/lib/trash.js");
const { moveJobId, runMove } = require("../lib/lib/accountmove.js");
const { syncPublicProjection } = require("../lib/lib/publicdoc.js");
const presence = require("../lib/lib/presence.js");
const notify = require("../lib/email/notify.js");
const http = require("../lib/index.js");
const { connectionId } = require("../lib/lib/github/ids.js");

/** Required when a test runs, so a missing module fails the tests that use it and not the whole file. */
const markerLib = () => require("../lib/lib/github/marker.js");

const saved = { presence: presence.syncPresenceAccess, mail: notify.sendInvitations };
beforeEach(() => {
  presence.syncPresenceAccess = async () => {};
  notify.sendInvitations = async () => {};
});
afterEach(() => {
  presence.syncPresenceAccess = saved.presence;
  notify.sendInvitations = saved.mail;
});

const owner = { uid: "u-owner", email: "owner@example.com", email_verified: true };
const STAMP = Timestamp.fromMillis(1_700_000_000_000);
const own = (extra = {}) => ({
  ownerUid: owner.uid, ownerEmail: owner.email, ...emptyGrants(), ...computeMembership(owner.email, emptyGrants(), null, new Map()), updatedAt: STAMP, ...extra,
});
const folder = (id, name, parentId = null, ancestors = [], extra = {}) =>
  own({ folderId: id, name, slug: name.toLowerCase(), parentId, ancestors, depth: ancestors.length, reach: {}, ...extra });
const doc = (id, folderId = null, extra = {}) => own({ docId: id, title: id, slug: id, currentVersion: "v1", folderId, visibility: "private", ...extra });

const C1 = connectionId(101, "main");
const C2 = connectionId(202, "main");
const C9 = connectionId(909, "release/2.0");
const R_ROOT = { root: "R", conn: C1, isRoot: true };
const IN_R = { root: "R", conn: C1 };
const S_ROOT = { root: "S", conn: C2, isRoot: true };
const IN_S = { root: "S", conn: C2 };

/**
 * R ("Policies") is a mapping root on connection c1, holding folder C and
 * document d; C holds d2. S ("Handbook") is a mapping root on c2. P ("Plain")
 * holds P1 and p, P1 holds p1; Q ("Archive") is empty; m is loose. Nothing
 * outside R and S carries a marker.
 */
function seed() {
  return {
    "folders/R": folder("R", "Policies", null, [], { sync: R_ROOT }),
    "folders/C": folder("C", "Contracts", "R", ["R"], { sync: IN_R }),
    "docs/d": doc("d", "R", { sync: IN_R }),
    "docs/d2": doc("d2", "C", { sync: IN_R }),
    "folders/S": folder("S", "Handbook", null, [], { sync: S_ROOT }),
    "folders/P": folder("P", "Plain"),
    "folders/P1": folder("P1", "Inner", "P", ["P"]),
    "docs/p": doc("p", "P"),
    "docs/p1": doc("p1", "P1"),
    "folders/Q": folder("Q", "Archive"),
    "docs/m": doc("m"),
  };
}

const RECORDS = Object.keys(seed());
const withVersions = (records) => {
  const out = { ...records };
  for (const path of Object.keys(records)) if (/^docs\/[^/]+$/.test(path)) out[`${path}/versions/v1`] = { entry: "index.html" };
  return out;
};
/** The same records with every marker taken off: what an unconnected deployment holds. */
const stripped = (records) => Object.fromEntries(Object.entries(records).map(([path, data]) => {
  const { sync, ...rest } = data;
  return [path, rest];
}));
/** A record's marker, or "absent" when it has no `sync` field at all. */
const markOf = (data) => (data && Object.hasOwn(data, "sync") ? data.sync : "absent");
const snapshot = (store) => JSON.stringify([...store].sort(([a], [b]) => (a < b ? -1 : 1)));
/** How many writes the counter saw to one document. */
const writesTo = (ops, path) => ops.log().filter((line) => line.startsWith("write ") && line.endsWith(` ${path}`)).length;

function world(over = {}) {
  const { db, store } = fakeFirestore({ ...withVersions(seed()), ...over });
  const ctx = {
    db,
    caller: { uid: owner.uid, emailLower: owner.email, channel: "mcp" },
    actor: { uid: owner.uid, email: owner.email, channel: "mcp", tokenId: "token" },
  };
  const asOwner = (fn) => withFakeAdmin({ db, sessions: { s: owner } }, fn);
  return {
    db,
    store,
    ctx,
    /** POST /organize as the owner. */
    web: (body) => asOwner(() => invoke(http.organize, { headers: { cookie: "__session=s" }, body })),
    /** An MCP tool as the owner. */
    mcp: (tool, args) => asOwner(() => toolByName(tool).run(ctx, args)),
    /** POST /createFolder as the owner. */
    createFolder: (body) => asOwner(() => invoke(http.createFolder, { headers: { cookie: "__session=s" }, body })),
    mark: (path) => markOf(store.get(path)),
  };
}

// --- The two functions every path shares ---------------------------------------

test("markerOf reads a marker only when root and conn are both non-empty strings", () => {
  const { markerOf } = markerLib();
  assert.deepEqual(markerOf({ sync: IN_R }), IN_R);
  assert.deepEqual(markerOf({ sync: R_ROOT }), R_ROOT);
  assert.deepEqual(markerOf({ sync: { ...IN_R, state: "synced", at: STAMP } }), IN_R, "status fields are not the marker");
  assert.deepEqual(markerOf({ sync: { ...IN_R, isRoot: "yes" } }), IN_R, "isRoot counts only as true");
  for (const none of [null, undefined, "R", {}, { sync: null }, { sync: "R" }, { sync: { root: "", conn: C1 } }, { sync: { root: "R" } }, { sync: { root: "R", conn: 7 } }]) {
    assert.equal(markerOf(none), null, JSON.stringify(none));
  }
});

test("inheritedMarker keeps a root's own, copies only root and conn into a child, removes one outside, and says nothing for an unconnected item", () => {
  const { inheritedMarker } = markerLib();
  const DELETE = FieldValue.delete();
  // A mapping root keeps its own marker, whatever is above it.
  assert.deepEqual(inheritedMarker("R", null, { sync: R_ROOT }), {});
  assert.deepEqual(inheritedMarker("R", { sync: IN_S }, { sync: R_ROOT }), {});
  // A child copies its parent's root and conn: never the parent's status, never its isRoot.
  assert.deepEqual(inheritedMarker("x", { sync: { ...R_ROOT, state: "error", reason: "conflict" } }, { title: "x" }), { sync: IN_R });
  assert.deepEqual(inheritedMarker("x", { sync: IN_R }, undefined), { sync: IN_R });
  const deleted = (v) => v instanceof FieldValue && v.isEqual(DELETE);
  // Moved to another connection: its status there is not its status here, so each status key is deleted through the merge,
  // and so is an isRoot that does not name it.
  const moved = inheritedMarker("x", { sync: IN_S }, { sync: { root: "R", conn: C1, state: "synced", at: STAMP, isRoot: true } });
  assert.deepEqual(Object.keys(moved.sync).sort(), ["at", "conn", "isRoot", "root", "state"]);
  assert.deepEqual([moved.sync.root, moved.sync.conn], ["S", C2]);
  assert.ok(deleted(moved.sync.state) && deleted(moved.sync.at) && deleted(moved.sync.isRoot), "status and a stale isRoot are deleted");
  // Within one connection, even under another of its mappings, its own status fields stay; a stale isRoot still goes.
  const within = inheritedMarker("x", { sync: { root: "H", conn: C1 } }, { sync: { root: "R", conn: C1, state: "synced", at: STAMP, isRoot: true } });
  assert.deepEqual([within.sync.root, within.sync.conn, within.sync.state, within.sync.at], ["H", C1, "synced", STAMP]);
  assert.ok(deleted(within.sync.isRoot));
  assert.deepEqual(inheritedMarker("x", { sync: IN_R }, { sync: { ...IN_R, state: "synced" } }), { sync: { ...IN_R, state: "synced" } });
  // Outside every tree, a marker it had is deleted.
  const out = inheritedMarker("x", { name: "Plain" }, { sync: IN_R });
  assert.ok(out.sync instanceof FieldValue && out.sync.isEqual(DELETE));
  assert.ok(inheritedMarker("x", null, { sync: null }).sync.isEqual(DELETE), "even a malformed one");
  // Never inside one: nothing at all, so an unconnected write carries no `sync` key.
  assert.deepEqual(inheritedMarker("x", null, null), {});
  assert.deepEqual(inheritedMarker("x", undefined, undefined), {});
  assert.deepEqual(inheritedMarker("x", { name: "Plain" }, { title: "x" }), {});
  assert.deepEqual(inheritedMarker("x", { sync: { root: "", conn: C1 } }, { title: "x" }), {});
});

// --- Moves -------------------------------------------------------------------

test("a document moved into a synced folder takes its marker, the same through organize and move_document", async () => {
  const viaWeb = world();
  const viaMcp = world();
  assert.equal((await viaWeb.web({ kind: "doc", id: "m", op: "move", targetFolderId: "R" })).status, 200);
  await viaMcp.mcp("move_document", { id: "m", folder: "R" });
  assert.deepEqual(viaWeb.mark("docs/m"), IN_R, "into the root: its root and conn, not its isRoot");
  assert.deepEqual(viaMcp.mark("docs/m"), viaWeb.mark("docs/m"));
  assert.equal((await viaWeb.web({ kind: "doc", id: "p", op: "move", targetFolderId: "C" })).status, 200);
  await viaMcp.mcp("move_document", { id: "p", folder: "C" });
  assert.deepEqual(viaWeb.mark("docs/p"), IN_R, "into a folder inside the tree");
  assert.deepEqual(viaMcp.mark("docs/p"), viaWeb.mark("docs/p"));
});

test("a document moved out of a synced tree loses its marker entirely, through organize and move_document", async () => {
  const w = world();
  assert.equal((await w.web({ kind: "doc", id: "d", op: "move", targetFolderId: "P" })).status, 200);
  assert.equal(w.mark("docs/d"), "absent");
  await w.mcp("move_document", { id: "d2" });
  assert.equal(w.store.get("docs/d2").folderId, null);
  assert.equal(w.mark("docs/d2"), "absent");
});

test("a folder moved into a synced tree marks everything in it; moved out, all of it loses the mark", async () => {
  const w = world();
  const inside = ["folders/P", "folders/P1", "docs/p", "docs/p1"];
  assert.equal((await w.web({ kind: "folder", id: "P", op: "move", targetFolderId: "C" })).status, 200);
  for (const path of inside) assert.deepEqual(w.mark(path), IN_R, path);
  assert.equal((await w.web({ kind: "folder", id: "P", op: "move", targetFolderId: "Q" })).status, 200);
  for (const path of inside) assert.equal(w.mark(path), "absent", path);
  // A folder that was born inside the tree leaves it the same way.
  assert.equal((await w.web({ kind: "folder", id: "C", op: "move" })).status, 200);
  assert.equal(w.mark("folders/C"), "absent");
  assert.equal(w.mark("docs/d2"), "absent");
});

test("a folder moved out of a synced tree loses its README pointer with its marker, everything beneath it too; within the tree it keeps it", async () => {
  // A README pointer is the pass's, on a folder in a connected tree alone (SPEC §27, N4): the move that takes the marker takes it.
  const w = world({
    "folders/R": folder("R", "Policies", null, [], { sync: R_ROOT, readme: "d" }),
    "folders/C": folder("C", "Contracts", "R", ["R"], { sync: IN_R, readme: "d2" }),
    "folders/C1": folder("C1", "Clauses", "C", ["R", "C"], { sync: IN_R, readme: "c1" }),
  });
  const pointer = (path) => (Object.hasOwn(w.store.get(path), "readme") ? w.store.get(path).readme : "absent");
  assert.equal((await w.web({ kind: "folder", id: "C1", op: "move", targetFolderId: "R" })).status, 200);
  assert.equal(pointer("folders/C1"), "c1", "moved within the tree: its pointer stays, for the pass to judge");
  assert.equal((await w.web({ kind: "folder", id: "C1", op: "move", targetFolderId: "C" })).status, 200);
  assert.equal((await w.web({ kind: "folder", id: "C", op: "move", targetFolderId: "Q" })).status, 200);
  for (const path of ["folders/C", "folders/C1"]) {
    assert.equal(w.mark(path), "absent", path);
    assert.equal(pointer(path), "absent", path);
  }
  assert.equal(pointer("folders/R"), "d", "the root's stays");
  // A record that still held one outside every tree loses it on its next recompute, and one that never had one writes nothing for it.
  const { inheritedMarker } = markerLib();
  assert.deepEqual(Object.keys(inheritedMarker("x", null, { sync: IN_R, readme: "d" })).sort(), ["readme", "sync"]);
  assert.deepEqual(Object.keys(inheritedMarker("x", null, { readme: "d" })), ["readme"]);
  assert.deepEqual(inheritedMarker("x", null, { name: "Plain" }), {});
  assert.equal(Object.hasOwn(inheritedMarker("x", { sync: IN_R }, { sync: IN_R, readme: "d" }), "readme"), false, "still in a tree: the pass's to judge");
});

test("an item keeps its sync status through a move within its connection and loses it on a move to another", async () => {
  const status = { state: "synced", path: "policies/d.md", at: STAMP };
  const w = world({ "docs/d": doc("d", "R", { sync: { ...IN_R, ...status } }) });
  assert.equal((await w.web({ kind: "doc", id: "d", op: "move", targetFolderId: "C" })).status, 200);
  assert.deepEqual(w.mark("docs/d"), { ...IN_R, ...status }, "within c1: kept");
  assert.equal((await w.web({ kind: "doc", id: "d", op: "move", targetFolderId: "S" })).status, 200);
  assert.deepEqual(w.mark("docs/d"), IN_S, "to c2: only the new root and conn");
});

test("a loose page's base stays on its marker through a move within its connection and the Trash and back, and goes with a move to another (ruling 4b-R47)", async () => {
  const status = { state: "synced", path: "docs/d.md", at: STAMP, sent: true, base: "docs" };
  const w = world({ "docs/d": doc("d", "R", { sync: { ...IN_R, ...status } }) });
  assert.equal((await w.web({ kind: "doc", id: "d", op: "move", targetFolderId: "C" })).status, 200);
  assert.deepEqual(w.mark("docs/d"), { ...IN_R, ...status }, "within c1: kept");
  await trashDocument(w.ctx, "d");
  assert.equal(w.mark("docs/d").base, "docs", "in the Trash: kept");
  await restoreDocument(w.ctx, "d");
  assert.equal(w.mark("docs/d").base, "docs", "back: kept");
  assert.equal((await w.web({ kind: "doc", id: "d", op: "move", targetFolderId: "S" })).status, 200);
  assert.deepEqual(w.mark("docs/d"), IN_S, "to c2: gone with the rest of its status");
});

test("an item moved from one synced tree to another ends with the second tree's marker", async () => {
  const w = world();
  assert.equal((await w.web({ kind: "doc", id: "d", op: "move", targetFolderId: "S" })).status, 200);
  assert.deepEqual(w.mark("docs/d"), IN_S);
  assert.equal((await w.web({ kind: "folder", id: "C", op: "move", targetFolderId: "S" })).status, 200);
  assert.deepEqual(w.mark("folders/C"), IN_S);
  assert.deepEqual(w.mark("docs/d2"), IN_S);
});

// --- Mapping roots -------------------------------------------------------------

test("a mapping root keeps its own marker under an unsynced folder, and so does everything in it", async () => {
  const w = world();
  assert.equal((await w.web({ kind: "folder", id: "R", op: "move", targetFolderId: "P" })).status, 200);
  assert.deepEqual(w.mark("folders/R"), R_ROOT);
  for (const path of ["folders/C", "docs/d", "docs/d2"]) assert.deepEqual(w.mark(path), IN_R, path);
  assert.equal(w.mark("folders/P"), "absent", "the folder holding it is not synced");
  // The folder holding it may still move between unsynced folders.
  assert.equal((await w.web({ kind: "folder", id: "P", op: "move", targetFolderId: "Q" })).status, 200);
  assert.deepEqual(w.mark("folders/R"), R_ROOT);
  assert.deepEqual(w.mark("docs/d2"), IN_R);
});

test("a mapping root cannot go inside another synced tree, nor can a folder holding one, and a refusal changes nothing", async () => {
  const w = world();
  const before = snapshot(w.store);
  const refused = await w.web({ kind: "folder", id: "R", op: "move", targetFolderId: "S" });
  assert.equal(refused.status, 409);
  assert.equal(refused.body.error, "Policies is synced with GitHub on its own, so it can't go inside another synced folder.");
  assert.deepEqual(snapshot(w.store), before);

  // Two levels down, so a check of direct children alone would miss it.
  assert.equal((await w.web({ kind: "folder", id: "R", op: "move", targetFolderId: "P1" })).status, 200);
  assert.deepEqual(w.store.get("folders/R").ancestors, ["P", "P1"]);
  const held = snapshot(w.store);
  const holding = await w.web({ kind: "folder", id: "P", op: "move", targetFolderId: "S" });
  assert.equal(holding.status, 409);
  assert.equal(holding.body.error, "Plain holds Policies, which is synced with GitHub on its own, so it can't go inside another synced folder.");
  assert.deepEqual(snapshot(w.store), held);
  // An agent is refused the same, by the same function.
  await assert.rejects(w.mcp("move_folder", { id: "P", parent: "S" }), (e) => e.status === 409 && /^Plain holds Policies/.test(e.message));
  assert.deepEqual(snapshot(w.store), held);
});

test("the nesting query has the composite index production needs", () => {
  // The emulator answers it without one; production is not asked to merge single-field indexes for it.
  const { indexes } = JSON.parse(readFileSync(join(__dirname, "..", "..", "firestore.indexes.json"), "utf8"));
  const match = indexes.find((i) => i.collectionGroup === "folders" && i.queryScope === "COLLECTION"
    && JSON.stringify(i.fields) === JSON.stringify([{ fieldPath: "ancestors", arrayConfig: "CONTAINS" }, { fieldPath: "sync.isRoot", order: "ASCENDING" }]));
  assert.ok(match, "firestore.indexes.json has no (ancestors, sync.isRoot) index on folders");
});

// --- Paths that recompute without moving ----------------------------------------

/** Run `body` over a counted database seeded with `records`, then with the same records unmarked. */
async function markedAndNot(records, body) {
  const run = async (initial) => {
    const { db, store } = fakeFirestore(initial);
    const ops = countOps(db);
    await body(ops.db, store);
    return { store, ops };
  };
  return { marked: await run(records), unmarked: await run(stripped(records)) };
}

function assertUnchangedAndFree({ marked, unmarked }, unconnected, label) {
  for (const path of RECORDS) assert.deepEqual(markOf(marked.store.get(path)), markOf(seed()[path]), `${label}: ${path}`);
  assert.deepEqual(marked.ops.counts(), unmarked.ops.counts(), `${label}: markers ride in writes already made`);
  assert.ok(!unmarked.ops.writtenKeys().includes("sync"), `${label}: an unconnected write carries a sync key`);
  for (const path of unconnected) {
    assert.equal(writesTo(marked.ops, path), writesTo(unmarked.ops, path), `${label}: ${path} written more often`);
    assert.ok(writesTo(marked.ops, path) > 0, `${label}: ${path} was not recomputed at all`);
  }
}

test("a team re-expanded leaves every marker as it was, and costs an unconnected document nothing more", async () => {
  const records = withVersions(seed());
  for (const path of ["folders/R", "folders/C", "docs/d", "docs/p", "docs/m"]) records[path] = { ...records[path], viewers: ["team:t"] };
  records["teams/t"] = { name: "T", members: ["t1@example.com"] };
  const runs = await markedAndNot(records, (db) => refanTeam(db, "t"));
  assert.ok(runs.marked.store.get("docs/d2").members.includes("t1@example.com"), "the team reached through the folders");
  assertUnchangedAndFree(runs, ["docs/p", "docs/m"], "refanTeam");
  for (const path of ["docs/p", "docs/m"]) assert.equal(writesTo(runs.marked.ops, path), 1, `${path}: one membership write and nothing else`);
});

test("an account move leaves every marker as it was, and costs an unconnected document nothing more", async () => {
  const OLD = "ana@old.example.com";
  const NEW = "ana@new.example.com";
  const job = { uid: "u-ana", from: OLD, to: NEW, state: "pending" };
  const jobId = moveJobId("u-ana", NEW);
  const records = withVersions(seed());
  for (const path of ["folders/R", "docs/d", "docs/p", "docs/m"]) {
    const grants = { ...emptyGrants(), viewers: [OLD] };
    records[path] = { ...records[path], ...grants, ...computeMembership(owner.email, grants, null, new Map()) };
  }
  records[`accountMoves/${jobId}`] = { ...job };
  records["users/u-ana"] = { uid: "u-ana", email: OLD };
  const runs = await markedAndNot(records, async (db) => {
    const users = { "u-ana": { uid: "u-ana", email: OLD, emailVerified: true, providerData: [{ providerId: "google.com" }] } };
    assert.equal(await withFakeAdmin({ db, users }, () => runMove(db, jobId, job)), "done");
  });
  assert.ok(runs.marked.store.get("docs/d2").members.includes(NEW), "the move reached through the folders");
  assertUnchangedAndFree(runs, ["docs/p", "docs/m"], "account move");
});

test("the Trash and back keeps every marker: a folder inside the tree, a document, and the mapping root itself", async () => {
  const w = world();
  await trashFolder(w.ctx, "C");
  assert.ok(w.store.get("folders/C").trashed);
  assert.deepEqual([w.mark("folders/C"), w.mark("docs/d2")], [IN_R, IN_R]);
  await restoreFolder(w.ctx, "C");
  assert.equal(w.store.get("folders/C").trashed, null);
  assert.equal(w.store.get("folders/C").parentId, "R");
  assert.deepEqual([w.mark("folders/C"), w.mark("docs/d2")], [IN_R, IN_R]);

  await trashDocument(w.ctx, "d");
  assert.deepEqual(w.mark("docs/d"), IN_R);
  await restoreDocument(w.ctx, "d");
  assert.deepEqual(w.mark("docs/d"), IN_R);

  await trashFolder(w.ctx, "R");
  assert.deepEqual([w.mark("folders/R"), w.mark("folders/C"), w.mark("docs/d")], [R_ROOT, IN_R, IN_R]);
  await restoreFolder(w.ctx, "R");
  assert.deepEqual([w.mark("folders/R"), w.mark("folders/C"), w.mark("docs/d"), w.mark("docs/d2")], [R_ROOT, IN_R, IN_R, IN_R]);
});

// --- Items born inside a tree ----------------------------------------------------

test("a folder made inside a synced tree takes its marker, through createFolder and create_folder; one made outside has none", async () => {
  const w = world();
  const made = async (body) => {
    const response = await w.createFolder(body);
    assert.equal(response.status, 200);
    return w.mark(`folders/${response.body.folderId}`);
  };
  assert.deepEqual(await made({ name: "New", parentId: "R" }), IN_R);
  assert.deepEqual(await made({ name: "Deeper", parentId: "C" }), IN_R);
  assert.equal(await made({ name: "Elsewhere", parentId: "P" }), "absent");
  assert.equal(await made({ name: "Top" }), "absent");
  const viaMcp = await w.mcp("create_folder", { name: "Agent's", parent: "C" });
  assert.deepEqual(w.mark(`folders/${viaMcp.folderId}`), IN_R);
});

/** A bucket that keeps what is saved, enough for publishing. */
async function withStorage(fn) {
  const before = Object.getOwnPropertyDescriptor(admin, "storage");
  const bucketEnv = process.env.BIKESHED_BUCKET;
  process.env.BIKESHED_BUCKET = "test-bucket";
  const objects = new Map();
  const file = (name) => ({
    name,
    save: async (bytes) => { objects.set(name, Buffer.from(bytes)); },
    download: async () => {
      if (!objects.has(name)) throw Object.assign(new Error("not found"), { code: 404 });
      return [objects.get(name)];
    },
    copy: async (to) => { objects.set(to, objects.get(name)); },
    exists: async () => [objects.has(name)],
  });
  Object.defineProperty(admin, "storage", { configurable: true, value: () => ({ bucket: () => ({
    file, getFiles: async ({ prefix }) => [[...objects.keys()].filter((k) => k.startsWith(prefix)).map(file)],
    deleteFiles: async ({ prefix }) => { for (const k of objects.keys()) if (k.startsWith(prefix)) objects.delete(k); },
  }) }) });
  try { return await fn(); }
  finally {
    if (before) Object.defineProperty(admin, "storage", before); else delete admin.storage;
    if (bucketEnv === undefined) delete process.env.BIKESHED_BUCKET; else process.env.BIKESHED_BUCKET = bucketEnv;
  }
}

test("a document published into a synced tree takes its marker; one published outside has none", async () => {
  await withStorage(async () => {
    const w = world();
    const publish = async (folderId, title) => {
      const body = Buffer.from(`<!DOCTYPE html><html><head><title>${title}</title></head><body><p>hello</p></body></html>`);
      const response = await withFakeAdmin({ db: w.db, sessions: { s: owner } }, () => invoke(http.createDoc, {
        headers: { cookie: "__session=s", "content-type": "application/octet-stream" },
        query: { filename: "index.html", ...(folderId ? { folderId } : {}), title },
        rawBody: body, body,
      }));
      assert.equal(response.status, 200);
      return w.mark(`docs/${response.body.docId}`);
    };
    assert.deepEqual(await publish("R", "Into the root"), IN_R);
    assert.deepEqual(await publish("C", "Deeper"), IN_R);
    assert.equal(await publish("P", "Elsewhere"), "absent");
    assert.equal(await publish(null, "Loose"), "absent");
  });
});

test("a document an agent publishes into a synced tree takes its marker, and so does one made from a template", async () => {
  await withStorage(async () => {
    const w = world();
    const published = await w.mcp("publish_document", { title: "Agent notes", content: "# Notes", folder: "C" });
    assert.deepEqual(w.mark(`docs/${published.docId}`), IN_R, "publish_document");
    const outside = await w.mcp("publish_document", { title: "Elsewhere", content: "# Elsewhere", folder: "P" });
    assert.equal(w.mark(`docs/${outside.docId}`), "absent");

    const template = await w.mcp("publish_document", { title: "Invoice", kind: "template", content: "# Invoice" });
    assert.equal(w.mark(`docs/${template.docId}`), "absent", "a template at its space's root is in no tree");
    const filled = await w.mcp("publish_document", { title: "INV-1", template: template.docId, content: "# INV-1", folder: "R" });
    assert.deepEqual(w.mark(`docs/${filled.docId}`), IN_R, "a template used with content");
    const copy = await w.mcp("publish_document", { title: "INV-2", template: template.docId, folder: "C" });
    assert.equal(w.store.get(`docs/${copy.docId}`).currentVersion, "v0", "a copy its owner fills in first");
    assert.deepEqual(w.mark(`docs/${copy.docId}`), IN_R, "a template's copy");
  });
});

test("a fork made into a synced tree is marked as it is made; one made outside writes no sync key", async () => {
  await withStorage(async () => {
    const w = world();
    const source = await w.mcp("publish_document", { title: "Original", content: "# Original", folder: "P" });
    const into = await w.mcp("fork_document", { id: source.docId, title: "Copy in the tree", folder: "C" });
    assert.deepEqual(w.mark(`docs/${into.docId}`), IN_R, "marked by the fork itself, before any trigger runs");

    const ops = countOps(w.db);
    const outside = await withFakeAdmin({ db: ops.db, sessions: { s: owner } }, () =>
      toolByName("fork_document").run({ ...w.ctx, db: ops.db }, { id: source.docId, title: "Copy outside", folder: "Q" }));
    assert.equal(w.mark(`docs/${outside.docId}`), "absent");
    assert.ok(ops.writtenPaths().includes(`docs/${outside.docId}`), "the fork's record was written through the counter");
    assert.ok(!ops.writtenKeys().includes("sync"), "a fork outside every tree carries no sync key");
  });
});

// --- Connecting and disconnecting a tree ------------------------------------------

test("setTreeMarkers marks an existing tree and clearTreeMarkers clears it, writing nothing twice and never announcing an edit", async () => {
  const { setTreeMarkers, clearTreeMarkers } = markerLib();
  const w = world();
  const tree = ["folders/P", "folders/P1", "docs/p", "docs/p1"];
  const others = snapshot(new Map([...w.store].filter(([path]) => !tree.includes(path))));

  assert.deepEqual(await setTreeMarkers(w.db, "P", C9), { folders: 2, documents: 2, done: true });
  assert.deepEqual(w.mark("folders/P"), { root: "P", conn: C9, isRoot: true });
  for (const path of tree.slice(1)) assert.deepEqual(w.mark(path), { root: "P", conn: C9 }, path);
  for (const path of tree) assert.ok(w.store.get(path).updatedAt.isEqual(STAMP), `${path} reads as updated`);
  assert.deepEqual(await setTreeMarkers(w.db, "P", C9), { folders: 0, documents: 0, done: true }, "a second run writes nothing");

  assert.deepEqual(await clearTreeMarkers(w.db, "P", C9), { folders: 2, documents: 2, done: true });
  for (const path of tree) assert.equal(w.mark(path), "absent", path);
  for (const path of tree) assert.ok(w.store.get(path).updatedAt.isEqual(STAMP), `${path} reads as updated`);
  assert.deepEqual(await clearTreeMarkers(w.db, "P", C9), { folders: 0, documents: 0, done: true }, "a second run writes nothing");
  assert.equal(snapshot(new Map([...w.store].filter(([path]) => !tree.includes(path)))), others, "nothing outside the tree changed");

  // A tree marked by the cascade clears the same way.
  assert.deepEqual(await clearTreeMarkers(w.db, "R", C1), { folders: 2, documents: 2, done: true });
  for (const path of ["folders/R", "folders/C", "docs/d", "docs/d2"]) assert.equal(w.mark(path), "absent", path);
  assert.deepEqual(w.mark("folders/S"), S_ROOT);
});

test("a walk with a deadline stops after a record, and its cursor carries on to the same end", async () => {
  const { setTreeMarkers } = markerLib();
  const whole = world();
  await setTreeMarkers(whole.db, "P", C9);
  const w = world();
  // A deadline already past: each chunk settles one record, a folder or a document, so it always makes progress.
  const first = await setTreeMarkers(w.db, "P", C9, { deadline: 0 });
  assert.deepEqual(first, { folders: 1, documents: 0, done: false, cursor: JSON.stringify([{ folder: "P" }]) }, "Plain is settled, and its documents wait");
  assert.equal(w.mark("docs/p"), "absent");
  const second = await setTreeMarkers(w.db, "P", C9, { deadline: 0, cursor: first.cursor });
  assert.deepEqual(second, { folders: 0, documents: 1, done: false, cursor: JSON.stringify(["P1"]) }, "it carried on among Plain's documents");
  assert.equal(w.mark("folders/P1"), "absent");
  const third = await setTreeMarkers(w.db, "P", C9, { deadline: 0, cursor: second.cursor });
  assert.deepEqual(third, { folders: 1, documents: 0, done: false, cursor: JSON.stringify([{ folder: "P1" }]) });
  const fourth = await setTreeMarkers(w.db, "P", C9, { deadline: 0, cursor: third.cursor });
  assert.deepEqual(fourth, { folders: 0, documents: 1, done: true });
  assert.equal(snapshot(w.store), snapshot(whole.store));
});

test("a deadline that falls among a folder's 3,000 documents hands over a cursor inside the folder, and the next chunk carries on from there", async () => {
  const { setTreeMarkers } = markerLib();
  // Archive and its subfolder, and its documents as bare records: the fake copies the whole store on every commit.
  const many = { "folders/Q": folder("Q", "Archive"), "folders/Q1": folder("Q1", "Inner", "Q", ["Q"]) };
  const ids = Array.from({ length: 3000 }, (_, i) => `q${String(i).padStart(4, "0")}`);
  for (const id of ids) many[`docs/${id}`] = { docId: id, folderId: "Q" };
  const { db, store } = fakeFirestore(many);
  const w = { db, store, mark: (path) => markOf(store.get(path)) };
  // Each look at the clock is a tick: the deadline falls a thousand looks in, well inside Archive's documents.
  let tick = 0;
  const first = await setTreeMarkers(w.db, "Q", C9, { deadline: 1000, now: () => ++tick });
  assert.equal(first.done, false);
  assert.equal(first.folders, 1, "Archive itself was settled");
  const n = first.documents;
  assert.ok(n > 0 && n < 3000, `it stopped among the documents: ${n} settled`);
  assert.deepEqual(JSON.parse(first.cursor), [{ folder: "Q", after: ids[n - 1] }], "the cursor names the folder and the last document settled");
  assert.deepEqual(ids.filter((id) => w.mark(`docs/${id}`) !== "absent"), ids.slice(0, n), "the first documents in id order, and no others");
  assert.equal(w.mark("folders/Q1"), "absent", "a folder's subfolders wait for its documents");
  // A chunk with no time at all still settles one record: the next document, not the folder's first again.
  const next = await setTreeMarkers(w.db, "Q", C9, { deadline: 0, cursor: first.cursor });
  assert.deepEqual(next, { folders: 0, documents: 1, done: false, cursor: JSON.stringify([{ folder: "Q", after: ids[n] }]) });
  assert.deepEqual(w.mark(`docs/${ids[n]}`), { root: "Q", conn: C9 });
  const rest = await setTreeMarkers(w.db, "Q", C9, { cursor: next.cursor });
  assert.deepEqual(rest, { folders: 1, documents: 3000 - n - 1, done: true });
  // The end one walk reaches: every record marked once, and nothing else written.
  assert.deepEqual(w.mark("folders/Q"), { root: "Q", conn: C9, isRoot: true });
  assert.deepEqual(w.mark("folders/Q1"), { root: "Q", conn: C9 });
  assert.deepEqual(ids.filter((id) => JSON.stringify(w.mark(`docs/${id}`)) !== JSON.stringify({ root: "Q", conn: C9 })), []);
  assert.deepEqual([...store.keys()].sort(), Object.keys(many).sort());
});

test("a cursor over its byte limit is not kept: the next chunk starts again from the root", async () => {
  const { setTreeMarkers, MAX_CURSOR_BYTES } = markerLib();
  assert.equal(MAX_CURSOR_BYTES, 900_000);
  const wide = {};
  for (let i = 0; i < 10; i++) wide[`folders/w${i}`] = folder(`w${i}`, `W${i}`, "Q", ["Q"]);
  const w = world(wide);
  const exactly = JSON.stringify(Array.from({ length: 10 }, (_, i) => `w${i}`)).length;
  const first = await setTreeMarkers(w.db, "Q", C9, { deadline: 0, maxCursorBytes: exactly - 1 });
  assert.deepEqual(first, { folders: 1, documents: 0, done: false }, "one byte over: no cursor");
  // Without one it walks from the root again, which it finds marked already, and moves on.
  const again = await setTreeMarkers(w.db, "Q", C9, { deadline: 0, cursor: first.cursor, maxCursorBytes: exactly - 1 });
  assert.deepEqual(again, { folders: 0, documents: 0, done: false });
  const fits = await setTreeMarkers(w.db, "Q", C9, { deadline: 0, maxCursorBytes: exactly });
  assert.equal(JSON.parse(fits.cursor).length, 10, "at the limit it is kept");
  assert.deepEqual(await setTreeMarkers(w.db, "Q", C9), { folders: 10, documents: 0, done: true });
});

test("a queue of 2,000 folders is kept whole, and the next chunk carries on from it", async () => {
  const { setTreeMarkers } = markerLib();
  const wide = {};
  for (let i = 0; i < 2000; i++) wide[`folders/w${i}`] = folder(`w${i}`, `W${i}`, "Q", ["Q"]);
  const w = world(wide);
  const first = await setTreeMarkers(w.db, "Q", C9, { deadline: 0 });
  assert.equal(first.done, false);
  assert.equal(typeof first.cursor, "string", "a 2,000-id queue is stored");
  assert.equal(JSON.parse(first.cursor).length, 2000);
  const next = await setTreeMarkers(w.db, "Q", C9, { deadline: 0, cursor: first.cursor });
  assert.deepEqual([next.folders, next.done, JSON.parse(next.cursor).length], [1, false, 1999], "it went on from the cursor, not the root");
  assert.deepEqual(w.mark("folders/w0"), { root: "Q", conn: C9 });
});

test("a folder its cursor names that has left the tree is neither settled nor walked", async () => {
  const { setTreeMarkers } = markerLib();
  const w = world();
  const before = snapshot(w.store);
  assert.deepEqual(await setTreeMarkers(w.db, "P", C9, { cursor: JSON.stringify(["Q", "S"]) }), { folders: 0, documents: 0, done: true });
  assert.equal(snapshot(w.store), before, "Archive and Handbook lie outside Plain");
  // A cursor that is not one starts from the root.
  assert.deepEqual(await setTreeMarkers(w.db, "P", C9, { cursor: "not json" }), { folders: 2, documents: 2, done: true });
});

test("a folder of more than 200 documents is read 200 at a time, never whole", async () => {
  const { setTreeMarkers } = markerLib();
  const many = { "folders/Q": folder("Q", "Archive") };
  const ids = Array.from({ length: 450 }, (_, i) => `q${String(i).padStart(3, "0")}`);
  for (const id of ids) many[`docs/${id}`] = { docId: id, folderId: "Q" };
  const { db, store } = fakeFirestore(many);
  // How many documents each query of the docs collection returned.
  const pages = [];
  const track = (q) => new Proxy(q, {
    get(t, key) {
      if (key === "get") return async () => { const r = await t.get(); pages.push(r.docs.length); return r; };
      if (["where", "orderBy", "limit", "startAfter"].includes(key)) return (...a) => track(t[key](...a));
      const v = Reflect.get(t, key);
      return typeof v === "function" ? v.bind(t) : v;
    },
  });
  const spy = new Proxy(db, {
    get(t, key) {
      if (key === "collection") return (name) => (name === "docs" ? track(t.collection(name)) : t.collection(name));
      const v = Reflect.get(t, key);
      return typeof v === "function" ? v.bind(t) : v;
    },
  });
  assert.deepEqual(await setTreeMarkers(spy, "Q", C9), { folders: 1, documents: 450, done: true });
  assert.deepEqual(pages, [200, 200, 50, 0], "three pages, and never the whole folder; then one of what others listed there, none");
  assert.deepEqual(ids.filter((id) => JSON.stringify(markOf(store.get(`docs/${id}`))) !== JSON.stringify({ root: "Q", conn: C9 })), [], "every page was settled");
});

test("isOtherRoot is a mapping root's marker naming another folder than the walk's root", () => {
  const { isOtherRoot } = markerLib();
  assert.equal(isOtherRoot("R", { sync: S_ROOT }), true, "another mapping's root");
  assert.equal(isOtherRoot("R", { sync: { ...S_ROOT, state: "connected" } }), true, "its status fields change nothing");
  assert.equal(isOtherRoot("S", { sync: S_ROOT }), false, "the walk's own root");
  assert.equal(isOtherRoot("R", { sync: IN_S }), false, "an item inside another tree is not its root");
  assert.equal(isOtherRoot("R", { sync: { root: "S", isRoot: true } }), false, "no connection: not a marker");
  assert.equal(isOtherRoot("R", {}), false);
  assert.equal(isOtherRoot("R", null), false);
});

test("a walk never goes into a folder that is another mapping's root: nothing beneath it is read or written", async () => {
  const { setTreeMarkers, clearTreeMarkers } = markerLib();
  // Nested, inside Policies, is the root of a mapping on c2. Mappings never nest, but a walk must not rely on that:
  // n still carries Policies' marker and n1 none, so walking either would write.
  const nested = {
    "folders/N": folder("N", "Nested", "R", ["R"], { sync: { root: "N", conn: C2, isRoot: true, state: "connected" } }),
    "folders/N1": folder("N1", "Deeper", "N", ["R", "N"], { sync: { root: "N", conn: C2 } }),
    "docs/n": doc("n", "N", { sync: IN_R }),
    "docs/n1": doc("n1", "N1"),
  };
  const SUB = Object.keys(nested);
  for (const [label, walk, expected] of [
    ["setTreeMarkers", (db) => setTreeMarkers(db, "R", C1), { folders: 0, documents: 0, done: true }],
    ["clearTreeMarkers", (db) => clearTreeMarkers(db, "R", C1), { folders: 2, documents: 2, done: true }],
  ]) {
    const w = world(nested);
    const before = snapshot(new Map(SUB.map((p) => [p, w.store.get(p)])));
    const ops = countOps(w.db);
    // Every query the walk makes, by the folder it asks about.
    const asked = [];
    const spy = new Proxy(ops.db, {
      get(target, prop) {
        if (prop !== "collection") return Reflect.get(target, prop);
        return (name) => new Proxy(target.collection(name), {
          get(c, key) {
            if (key === "where") return (field, op, value) => { asked.push(value); return c.where(field, op, value); };
            const v = Reflect.get(c, key);
            return typeof v === "function" ? v.bind(c) : v;
          },
        });
      },
    });
    assert.deepEqual(await walk(spy), expected, label);
    assert.equal(snapshot(new Map(SUB.map((p) => [p, w.store.get(p)]))), before, `${label}: nothing beneath Nested changed`);
    assert.deepEqual(ops.log().filter((line) => SUB.includes(line.split(" ").pop())), [], `${label}: nor was any of it read in a walk's transaction`);
    assert.deepEqual(asked.filter((v) => v === "N" || v === "N1"), [], `${label}: nor its documents or folders asked for`);
    assert.ok(asked.includes("R") && asked.includes("C"), `${label}: Policies' own tree was walked: ${asked.join(", ")}`);
  }
  // A cursor naming Nested does not walk it either.
  const w = world(nested);
  const before = snapshot(w.store);
  assert.deepEqual(await setTreeMarkers(w.db, "R", C1, { cursor: JSON.stringify(["N"]) }), { folders: 0, documents: 0, done: true });
  assert.equal(snapshot(w.store), before);
});

test("clearTreeMarkers takes away only this root's markers on this connection", async () => {
  const { clearTreeMarkers } = markerLib();
  // R was connected again, to c9, and C kept the old connection's marker; d2 belongs to another root of c1.
  const w = world({
    "folders/R": folder("R", "Policies", null, [], { sync: { root: "R", conn: C9, isRoot: true, state: "marking" } }),
    "docs/d2": doc("d2", "C", { sync: { root: "H", conn: C1 } }),
  });
  assert.deepEqual(await clearTreeMarkers(w.db, "R", C1), { folders: 1, documents: 1, done: true });
  assert.deepEqual(w.mark("folders/R"), { root: "R", conn: C9, isRoot: true, state: "marking" }, "the new connection's root stays");
  assert.equal(w.mark("folders/C"), "absent");
  assert.equal(w.mark("docs/d"), "absent");
  assert.deepEqual(w.mark("docs/d2"), { root: "H", conn: C1 });
});

test("disconnecting clears the pointer", async () => {
  const { clearTreeMarkers } = markerLib();
  // A README pointer is the pass's, on a folder in a connected tree alone (SPEC §27, N4): it goes with the marker that put it there.
  const w = world({
    "folders/R": folder("R", "Policies", null, [], { sync: R_ROOT, readme: "d" }),
    "folders/C": folder("C", "Contracts", "R", ["R"], { sync: IN_R, readme: "d2" }),
    "folders/S": folder("S", "Handbook", null, [], { sync: S_ROOT, readme: "s1" }),
  });
  assert.deepEqual(await clearTreeMarkers(w.db, "R", C1), { folders: 2, documents: 2, done: true });
  for (const path of ["folders/R", "folders/C"]) {
    assert.equal(w.mark(path), "absent", path);
    assert.equal(Object.hasOwn(w.store.get(path), "readme"), false, path);
    assert.ok(w.store.get(path).updatedAt.isEqual(STAMP), `${path} reads as updated`);
  }
  assert.equal(w.store.get("folders/S").readme, "s1", "another tree's stays");
  assert.deepEqual(await clearTreeMarkers(w.db, "R", C1), { folders: 0, documents: 0, done: true }, "a second run writes nothing");
  // A root connected again, to another branch, keeps its pointer for that connection's pass, as it keeps its marker.
  const again = world({ "folders/R": folder("R", "Policies", null, [], { sync: { root: "R", conn: C9, isRoot: true }, readme: "d" }) });
  await clearTreeMarkers(again.db, "R", C1);
  assert.equal(again.store.get("folders/R").readme, "d");
});

test("setTreeMarkers keeps a root's status for the same connection and drops it for another", async () => {
  const { setTreeMarkers } = markerLib();
  const status = { state: "error", reason: "conflict", at: STAMP };
  const w = world({ "folders/P": folder("P", "Plain", null, [], { sync: { root: "P", conn: C1, isRoot: true, ...status } }) });
  await setTreeMarkers(w.db, "P", C1);
  assert.deepEqual(w.mark("folders/P"), { root: "P", conn: C1, isRoot: true, ...status }, "the same connection: its status stays");
  await setTreeMarkers(w.db, "P", C9);
  assert.deepEqual(w.mark("folders/P"), { root: "P", conn: C9, isRoot: true }, "another connection: its status there is not its status here");
});

// --- What readers are handed ---------------------------------------------------

test("the public mirror of a synced document never carries its marker", async () => {
  const { db, store } = fakeFirestore(withVersions({ "docs/d": doc("d", null, { visibility: "public", sync: IN_R }) }));
  await syncPublicProjection(db, "d");
  assert.ok(store.get("public/d"), "it is public, so it is mirrored");
  assert.equal(markOf(store.get("public/d")), "absent");
});

// --- A document someone else filed in a folder (ADR 0055, rulings R45, R46) -----------------------------------------

test("syncHome: the home's marker when it has one, else the oldest listing whose folder it gives access and carries a marker, with via, else none", () => {
  const { syncHome, inheritedMarker } = markerLib();
  const DELETE = FieldValue.delete();
  const deleted = (v) => v instanceof FieldValue && v.isEqual(DELETE);
  const g = (folderId, sync, at) => ({ folderId, data: sync ? { name: folderId, sync } : { name: folderId }, at });
  // Home first, whatever lists it.
  assert.deepEqual(syncHome("x", { sync: IN_R }, [g("S", S_ROOT, 1)], null), { sync: IN_R });
  // Home outside every tree: the oldest marked listing, by its time and never by its id; a root's isRoot is never copied.
  assert.deepEqual(syncHome("x", { name: "Plain" }, [g("b", IN_S, 2), g("a", IN_R, 3), g("P", null, 1)], null), { sync: { ...IN_S, via: "b" } });
  assert.deepEqual(syncHome("x", null, [g("S", S_ROOT, 5)], undefined), { sync: { ...IN_S, via: "S" } });
  // At the same time, the lower id, whatever order they come in.
  assert.deepEqual(syncHome("x", null, [g("b", IN_S, 2), g("a", IN_R, 2)], null), { sync: { ...IN_R, via: "a" } });
  assert.deepEqual(syncHome("x", null, [g("a", IN_R, 2), g("b", IN_S, 2)], null), { sync: { ...IN_R, via: "a" } });
  // Home taking over drops via; another listing taking over keeps the status only within one connection, as a move does.
  const home = syncHome("x", { sync: IN_R }, [], { sync: { ...IN_R, via: "C", state: "synced" } });
  assert.deepEqual([home.sync.root, home.sync.conn, home.sync.state], ["R", C1, "synced"]);
  assert.ok(deleted(home.sync.via));
  const other = syncHome("x", null, [g("S", S_ROOT, 1)], { sync: { ...IN_R, via: "C", state: "synced" } });
  assert.deepEqual([other.sync.root, other.sync.conn, other.sync.via], ["S", C2, "S"]);
  assert.ok(deleted(other.sync.state));
  assert.deepEqual(syncHome("x", null, [g("C", IN_R, 1)], { sync: { ...IN_R, via: "C", state: "synced" } }), { sync: { ...IN_R, via: "C", state: "synced" } }, "the same: nothing changes");
  // Nothing marked: a marker it had goes, and with none, nothing is written.
  assert.ok(deleted(syncHome("x", null, [g("P", null, 1)], { sync: { ...IN_R, via: "C" } }).sync));
  assert.deepEqual(syncHome("x", null, [g("P", null, 1)], { title: "x" }), {});
  assert.deepEqual(syncHome("x", null, [], null), {});
  // A mapping root keeps its own; inheritedMarker is the home alone, so a folder's marker never has a via.
  assert.deepEqual(syncHome("R", null, [g("S", S_ROOT, 1)], { sync: R_ROOT }), {});
  assert.ok(deleted(inheritedMarker("x", { sync: IN_R }, { sync: { ...IN_R, via: "C" } }).sync.via));
});

/** A listing of a document in `folderId` by Dana, at `ms`. */
const listing = (folderId, ms) => ({ folderId, byUid: "u-dana", at: Timestamp.fromMillis(ms) });

test("connecting a folder marks the documents placed in it with a grant; disconnecting clears them", async () => {
  const { setTreeMarkers, clearTreeMarkers } = markerLib();
  const w = world({
    // x is given P1's people; y is only listed there; z is given both P1's and Handbook's, P1's listing the older.
    "docs/x": doc("x", "Q", { placements: [listing("P1", 1)], placedIn: ["P1"], viewers: ["folder:P1"] }),
    "docs/y": doc("y", "Q", { placements: [listing("P1", 1)], placedIn: ["P1"] }),
    "docs/z": doc("z", "Q", { placements: [listing("P1", 1), listing("S", 2)], placedIn: ["P1", "S"], editors: ["folder:P1", "folder:S"], sync: { ...IN_S, via: "S" } }),
  });
  assert.deepEqual(await setTreeMarkers(w.db, "P", C9), { folders: 2, documents: 4, done: true });
  assert.deepEqual(w.mark("docs/x"), { root: "P", conn: C9, via: "P1" });
  assert.equal(w.mark("docs/y"), "absent", "listed only: its folder's people were given nothing");
  assert.deepEqual(w.mark("docs/z"), { root: "P", conn: C9, via: "P1" }, "the older listing is its sync home now");
  for (const id of ["x", "z"]) assert.ok(w.store.get(`docs/${id}`).updatedAt.isEqual(STAMP), `${id} reads as updated`);
  assert.deepEqual(await setTreeMarkers(w.db, "P", C9), { folders: 0, documents: 0, done: true }, "a second run writes nothing");
  assert.deepEqual(await clearTreeMarkers(w.db, "P", C9), { folders: 2, documents: 4, done: true });
  assert.equal(w.mark("docs/x"), "absent");
  assert.deepEqual(w.mark("docs/z"), { ...IN_S, via: "S" }, "and the listing that still syncs takes over");
  assert.equal(w.mark("docs/y"), "absent");
});

test("a walk's deadline among a folder's listed documents carries on from there, to the end a whole walk reaches", async () => {
  const { setTreeMarkers } = markerLib();
  const extra = {};
  for (const id of ["x1", "x2", "x3"]) extra[`docs/${id}`] = doc(id, "Q", { placements: [listing("P", 1)], placedIn: ["P"], viewers: ["folder:P"] });
  const whole = world(extra);
  assert.equal((await setTreeMarkers(whole.db, "P", C9)).done, true);
  const w = world(extra);
  const cursors = [];
  let result = { done: false };
  for (let i = 0; i < 20 && !result.done; i++) {
    result = await setTreeMarkers(w.db, "P", C9, { deadline: 0, ...(result.cursor ? { cursor: result.cursor } : {}) });
    if (result.cursor) cursors.push(JSON.parse(result.cursor)[0]);
  }
  assert.equal(result.done, true);
  assert.deepEqual(cursors.filter((c) => typeof c === "object" && c.placed === true), [{ folder: "P", placed: true }, { folder: "P", placed: true, after: "x1" }, { folder: "P", placed: true, after: "x2" }]);
  assert.equal(snapshot(w.store), snapshot(whole.store));
  for (const id of ["x1", "x2", "x3"]) assert.deepEqual(w.mark(`docs/${id}`), { root: "P", conn: C9, via: "P" });
});

test("an owner moving the home into another synced tree kicks both connections", async () => {
  const flag = process.env.BIKESHED_GITHUB_SYNC;
  process.env.BIKESHED_GITHUB_SYNC = "everyone";
  try {
    const kicks = (store) => [...store].filter(([p]) => p.startsWith("githubKicks/"));
    // x is at home in Archive, outside every tree, and syncs with c1 through Contracts, where Dana listed it for its people.
    const w = world({ "docs/x": doc("x", "Q", { placements: [listing("C", 1)], placedIn: ["C"], viewers: ["folder:C"], sync: { ...IN_R, via: "C" } }) });
    assert.equal((await w.web({ kind: "doc", id: "x", op: "move", targetFolderId: "S" })).status, 200);
    assert.deepEqual(w.mark("docs/x"), IN_S, "home wins: c2");
    const made = kicks(w.store);
    assert.deepEqual(made.map(([, k]) => [k.conn, k.source, k.ref, k.type]).sort(), [[C1, "doc", "x", "sync.home"], [C2, "doc", "x", "sync.home"]].sort(), "the one it left, and the one it went to");
    // Run again under contention: the first attempt reads x, x changes before it commits, and the transaction runs once more.
    const y = world({ "docs/x": doc("x", "Q", { placements: [listing("C", 1)], placedIn: ["C"], viewers: ["folder:C"], sync: { ...IN_R, via: "C" } }) });
    const { persistDocMembership } = require("../lib/lib/folders.js");
    let attempts = 0;
    await withFakeAdmin({ db: y.db }, () => persistDocMembership(y.db, y.db.collection("docs").doc("x"), async (current) => {
      attempts += 1;
      if (attempts === 1) await y.db.collection("docs").doc("x").update({ poked: true });
      return { folderId: "S" };
    }));
    assert.ok(attempts >= 2, "the transaction ran again");
    assert.equal(kicks(y.store).length, 2, "and wrote one kick for each connection, not one for each attempt");
    // A move that keeps where it syncs from asks for nothing here: the event's trigger does that.
    const z = world();
    assert.equal((await z.web({ kind: "doc", id: "d", op: "move", targetFolderId: "C" })).status, 200);
    assert.equal(kicks(z.store).length, 0);
    // And while sync is off nobody is asked, as the triggers ask nobody.
    process.env.BIKESHED_GITHUB_SYNC = "off";
    const off = world({ "docs/x": doc("x", "Q", { placements: [listing("C", 1)], placedIn: ["C"], viewers: ["folder:C"], sync: { ...IN_R, via: "C" } }) });
    assert.equal((await off.web({ kind: "doc", id: "x", op: "move", targetFolderId: "S" })).status, 200);
    assert.equal(kicks(off.store).length, 0);
  } finally {
    if (flag === undefined) delete process.env.BIKESHED_GITHUB_SYNC; else process.env.BIKESHED_GITHUB_SYNC = flag;
  }
});

test("a folder's Trash and restore, and disconnecting or connecting a tree, ask every connection a listed copy moved between for a pass, as it joins and at the end, never once for each document", async () => {
  const flag = process.env.BIKESHED_GITHUB_SYNC;
  process.env.BIKESHED_GITHUB_SYNC = "everyone";
  try {
    const { setTreeMarkers, clearTreeMarkers } = markerLib();
    // x and y are at home in Archive, listed in Contracts (c1) first and in Handbook (c2) after, both giving access: Contracts is their sync home.
    const listed = (id) => doc(id, "Q", { placements: [listing("C", 1), listing("S", 2)], placedIn: ["C", "S"], viewers: ["folder:C", "folder:S"], sync: { ...IN_R, via: "C" } });
    const w = world({ "docs/x": listed("x"), "docs/y": listed("y") });
    const kicks = () => new Map([...w.store].filter(([p]) => p.startsWith("githubKicks/")));
    const since = (seen) => [...kicks()].filter(([p]) => !seen.has(p)).map(([, k]) => [k.conn, k.source, k.ref, k.type]).sort();
    // Each connection is asked as it joins and once more when the cascade is done (rulings R58, R62).
    const twice = (rows) => [...rows, ...rows].sort();
    let seen = kicks();
    assert.equal((await w.web({ kind: "folder", id: "C", op: "trash" })).status, 200);
    assert.deepEqual(w.mark("docs/x"), { ...IN_S, via: "S" }, "Contracts in the Trash gives nothing: Handbook's listing takes over");
    assert.deepEqual(since(seen), twice([[C1, "folder", "C", "sync.home"], [C2, "folder", "C", "sync.home"]]), "both connections, never once for each of two documents");
    seen = kicks();
    assert.equal((await w.web({ kind: "folder", id: "C", op: "restore" })).status, 200);
    assert.deepEqual(w.mark("docs/x"), { ...IN_R, via: "C" });
    assert.deepEqual(since(seen), twice([[C1, "folder", "C", "sync.home"], [C2, "folder", "C", "sync.home"]]));
    // Disconnecting Policies sends them to Handbook, and connecting it again brings them back: c2 is asked each time, and c1, walking, is not.
    seen = kicks();
    await clearTreeMarkers(w.db, "R", C1);
    assert.deepEqual(w.mark("docs/y"), { ...IN_S, via: "S" });
    assert.deepEqual(since(seen), twice([[C2, "folder", "R", "sync.home"]]));
    seen = kicks();
    await setTreeMarkers(w.db, "R", C1);
    assert.deepEqual(w.mark("docs/y"), { ...IN_R, via: "C" });
    assert.deepEqual(since(seen), twice([[C2, "folder", "R", "sync.home"]]));
    // Contracts deleted forever takes its listings with it: both connections, once each.
    seen = kicks();
    w.store.delete("folders/C");
    const { forgetFolder } = require("../lib/lib/placements.js");
    await withFakeAdmin({ db: w.db }, () => forgetFolder(w.db, "C"));
    assert.deepEqual(w.mark("docs/x"), { ...IN_S, via: "S" });
    assert.deepEqual(since(seen), twice([[C1, "folder", "C", "sync.home"], [C2, "folder", "C", "sync.home"]]));
  } finally {
    if (flag === undefined) delete process.env.BIKESHED_GITHUB_SYNC; else process.env.BIKESHED_GITHUB_SYNC = flag;
  }
});

test("a cascade that throws part way has already asked the connections it moved copies between (ruling R62)", async () => {
  const flag = process.env.BIKESHED_GITHUB_SYNC;
  process.env.BIKESHED_GITHUB_SYNC = "everyone";
  try {
    // Plain holds p (its own, outside every tree) and a, Dana's listing in Contracts (c1) its sync home; then a record that is gone,
    // which stops the cascade with an error once a has moved.
    const w = world({
      "docs/a": doc("a", "P", { placements: [listing("C", 1)], placedIn: ["C"], viewers: ["folder:C"], sync: { ...IN_R, via: "C" } }),
      "docs/zz": doc("zz", "P", { purgedAt: STAMP }),
    });
    const ended = await w.web({ kind: "folder", id: "P", op: "move", targetFolderId: "S" }).then((r) => r.status, (e) => e.message);
    assert.notEqual(ended, 200, "the move stopped part way");
    assert.deepEqual(w.mark("docs/a"), IN_S, "a moved to its home's tree before it stopped");
    const kicks = [...w.store].filter(([p]) => p.startsWith("githubKicks/")).map(([, k]) => [k.conn, k.source, k.ref]).sort();
    assert.deepEqual(kicks, [[C1, "folder", "P"], [C2, "folder", "P"]].sort(), "each connection was asked as it joined");
  } finally {
    if (flag === undefined) delete process.env.BIKESHED_GITHUB_SYNC; else process.env.BIKESHED_GITHUB_SYNC = flag;
  }
});

test("a transaction run again after its commit's answer was lost keeps the connections it moved, in a cascade and in a walk (ruling R62)", async () => {
  const flag = process.env.BIKESHED_GITHUB_SYNC;
  process.env.BIKESHED_GITHUB_SYNC = "everyone";
  try {
    const { recomputeSubtree } = require("../lib/lib/folders.js");
    const { setTreeMarkers } = markerLib();
    /** Every transaction commits, its answer is lost, and it runs again on what it committed, as a retry after a lost acknowledgement does. */
    const lossy = (db) => new Proxy(db, {
      get(t, key) {
        if (key === "runTransaction") return async (fn, o) => { await t.runTransaction(fn, o); return t.runTransaction(fn, o); };
        const v = Reflect.get(t, key);
        return typeof v === "function" ? v.bind(t) : v;
      },
    });
    const kicks = (store) => [...store].filter(([p]) => p.startsWith("githubKicks/")).map(([, k]) => k.conn);
    // A cascade: Plain moves into Handbook (c2), taking a, whose sync home was Dana's listing in Contracts (c1).
    const w = world({ "docs/a": doc("a", "P", { placements: [listing("C", 1)], placedIn: ["C"], viewers: ["folder:C"], sync: { ...IN_R, via: "C" } }) });
    w.store.get("folders/P").parentId = "S";
    await withFakeAdmin({ db: w.db }, () => recomputeSubtree(lossy(w.db), "P"));
    assert.deepEqual(w.mark("docs/a"), IN_S);
    assert.deepEqual([...new Set(kicks(w.store))].sort(), [C1, C2].sort(), "both connections, though the run again saw nothing move");
    // A walk: connecting Plain makes P1's older listing x's sync home, taking its copy from Handbook (c2).
    const v = world({ "docs/x": doc("x", "Q", { placements: [listing("P1", 1), listing("S", 2)], placedIn: ["P1", "S"], viewers: ["folder:P1", "folder:S"], sync: { ...IN_S, via: "S" } }) });
    await setTreeMarkers(lossy(v.db), "P", C9);
    assert.deepEqual(v.mark("docs/x"), { root: "P", conn: C9, via: "P1" });
    assert.deepEqual([...new Set(kicks(v.store))], [C2], "the connection it left, though the run again saw nothing move");
  } finally {
    if (flag === undefined) delete process.env.BIKESHED_GITHUB_SYNC; else process.env.BIKESHED_GITHUB_SYNC = flag;
  }
});
