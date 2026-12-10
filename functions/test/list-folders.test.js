// SPDX-License-Identifier: Apache-2.0
// list_folders past two hundred folders: every path named from the whole tree, pages by cursor, beneath a parent (SPEC §19).

const test = require("node:test");
const assert = require("node:assert/strict");
const { Timestamp } = require("firebase-admin/firestore");

const { fakeFirestore } = require("./fakes.js");
const { TOOLS } = require("../lib/mcp/tools.js");
const { FOLDER_LIMIT } = require("../lib/mcp/tools/shared.js");

const OWNER = { uid: "u-owner", emailLower: "owner@example.com" };
const CY = { uid: "u-cy", emailLower: "cy@example.com" };
const STRANGER = { uid: "u-stranger", emailLower: "stranger@example.com" };

/** A folder of the owner's, made at `at`; `inside` lists its ancestors, outermost first. */
function folder(name, at, { inside = [], members = [OWNER.emailLower], ...extra } = {}) {
  return {
    name,
    ownerUid: OWNER.uid,
    ownerEmail: OWNER.emailLower,
    parentId: inside.length ? inside[inside.length - 1] : null,
    ancestors: inside,
    members,
    editorMembers: [OWNER.emailLower],
    createdAt: Timestamp.fromMillis(at),
    ...extra,
  };
}

/** `count` root folders newer than anything else in the world, named so they sort after it. */
function newer(count, from = 1000) {
  const out = {};
  for (let n = 0; n < count; n += 1) out[`folders/n${String(n).padStart(3, "0")}`] = folder(`zz ${String(n).padStart(3, "0")}`, from + n);
  return out;
}

function world(seed) {
  const { db, store } = fakeFirestore(seed);
  const ctx = (who) => ({
    db,
    caller: { ...who, channel: "mcp", tokenId: "t1" },
    actor: { uid: who.uid, email: who.emailLower, channel: "mcp", tokenId: "t1" },
  });
  const list = (who, args = {}) => TOOLS.find((t) => t.name === "list_folders").run(ctx(who), args);
  /** Every page, following nextCursor, as an agent would. */
  const walk = async (who, args = {}) => {
    const pages = [];
    let cursor;
    for (let n = 0; n < 20; n += 1) {
      const page = await list(who, { ...args, ...(cursor ? { cursor } : {}) });
      pages.push(page);
      if (!page.truncated) break;
      assert.equal(typeof page.nextCursor, "string", "a truncated page says where the next one starts");
      cursor = page.nextCursor;
    }
    return { pages, folders: pages.flatMap((p) => p.folders) };
  };
  return { db, store, list, walk };
}

test("a folder of the caller's own that is older than two hundred others is listed, and its child's path names it", async () => {
  // The production listing that failed: the newest two hundred left the
  // owner's oldest root out and rendered its child under `…`, a level that
  // is not theirs, so an agent looking for the root made a second one.
  const w = world({
    "folders/dassui": folder("Dassui", 1),
    "folders/ppdh": folder("PP-DH", 5000, { inside: ["dassui"] }),
    ...newer(210),
  });
  const first = await w.list(OWNER);
  assert.ok(first.folders.some((f) => f.id === "dassui"), "the oldest root is on the first page");
  const { folders } = await w.walk(OWNER);
  const child = folders.find((f) => f.id === "ppdh");
  assert.equal(child?.path, "Dassui/PP-DH");
  assert.ok(!folders.some((f) => f.path.includes("…")), "no folder of the caller's own is ever `…`");
  assert.equal(folders.length, 212, "every folder, once");
});

test("pages run top levels first, each sorted by path, and the first page holds every root", async () => {
  const seed = {};
  for (let n = 0; n < 150; n += 1) {
    const id = `r${String(n).padStart(3, "0")}`;
    seed[`folders/${id}`] = folder(`Root ${String(n).padStart(3, "0")}`, n + 1);
    seed[`folders/${id}a`] = folder("A", 1000 + n, { inside: [id] });
    seed[`folders/${id}b`] = folder("B", 2000 + n, { inside: [id] });
  }
  const w = world(seed);
  const { pages, folders } = await w.walk(OWNER);
  assert.equal(pages.length, 3, "450 folders are three pages of 200");
  assert.deepEqual(pages.map((p) => p.folders.length), [FOLDER_LIMIT, FOLDER_LIMIT, 50]);
  assert.equal(pages[0].folders.filter((f) => f.parent === null).length, 150, "every root is on the first page");
  for (const page of pages) {
    const paths = page.folders.map((f) => f.path);
    assert.deepEqual(paths, [...paths].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)), "a page reads as a tree");
  }
  const ids = folders.map((f) => f.id);
  assert.equal(new Set(ids).size, 450, "no folder is listed twice");
  assert.equal(pages[2].truncated, false);
  assert.equal("nextCursor" in pages[2], false, "the last page says nothing more is coming");
});

test("a folder made between two pages neither repeats a row nor makes one skip", async () => {
  const w = world({ ...newer(250) });
  const first = await w.list(OWNER);
  // One that sorts before where the first page ended, and one after it.
  w.store.set("folders/early", folder("aa early", 9000));
  w.store.set("folders/late", folder("zz zz late", 9001));
  const second = await w.list(OWNER, { cursor: first.nextCursor });
  const ids = [...first.folders, ...second.folders].map((f) => f.id);
  assert.equal(new Set(ids).size, ids.length, "nothing repeats");
  for (let n = 0; n < 250; n += 1) assert.ok(ids.includes(`n${String(n).padStart(3, "0")}`), `n${n} is listed`);
  assert.ok(!ids.includes("early"), "one made before the cursor waits for a fresh listing");
  assert.ok(ids.includes("late"), "one made after it is on the next page");
});

test("a trashed folder takes no place on a page", async () => {
  const seed = {};
  for (let n = 0; n < FOLDER_LIMIT; n += 1) seed[`folders/l${n}`] = folder(`Live ${n}`, n + 1);
  for (let n = 0; n < 5; n += 1) seed[`folders/t${n}`] = folder(`Trashed ${n}`, 5000 + n, { trashed: { batch: "b", by: OWNER.uid, at: null } });
  const w = world(seed);
  const page = await w.list(OWNER);
  assert.equal(page.folders.length, FOLDER_LIMIT);
  assert.equal(page.truncated, false);
  assert.equal("nextCursor" in page, false);
  assert.ok(!page.folders.some((f) => f.id.startsWith("t")), "the Trash is list_trash's");
});

test("a Built in folder stays marked when its root is older than every other folder", async () => {
  // builtIn is what keeps an agent from filing into what reaches every account;
  // it must not depend on the root being on the same page.
  const w = world({
    "folders/builtin": folder("Built in", 1, { platform: true, kind: "template" }),
    "folders/career": folder("Career", 5000, { inside: ["builtin"], kind: "template" }),
    ...newer(210),
  });
  const { folders } = await w.walk(OWNER);
  const career = folders.find((f) => f.id === "career");
  assert.deepEqual({ path: career?.path, builtIn: career?.builtIn, space: career?.space }, { path: "Built in/Career", builtIn: true, space: "Templates" });
});

test("parent lists only what is beneath one folder, at every depth, with paths from the root", async () => {
  const w = world({
    "folders/couch": folder("Couch", 1),
    "folders/s1": folder("20261209-1435", 2, { inside: ["couch"] }),
    "folders/live": folder("live", 3, { inside: ["couch", "s1"] }),
    "folders/other": folder("Other", 4),
    "folders/inother": folder("Inside other", 5, { inside: ["other"] }),
  });
  const page = await w.list(OWNER, { parent: "couch" });
  assert.deepEqual(page.folders.map((f) => [f.id, f.path]), [
    ["s1", "Couch/20261209-1435"],
    ["live", "Couch/20261209-1435/live"],
  ]);
  assert.equal(page.truncated, false);
});

test("parent pages like the whole listing", async () => {
  const seed = { "folders/couch": folder("Couch", 1) };
  for (let n = 0; n < 230; n += 1) seed[`folders/c${n}`] = folder(`Session ${String(n).padStart(3, "0")}`, 10 + n, { inside: ["couch"] });
  const w = world({ ...seed, ...newer(30) });
  const { pages, folders } = await w.walk(OWNER, { parent: "couch" });
  assert.equal(pages.length, 2);
  assert.equal(folders.length, 230);
  assert.ok(folders.every((f) => f.path.startsWith("Couch/")), "nothing from outside it");
});

test("a parent that is not there, or not the caller's, gets the same refusal; one in the Trash says so to its members", async () => {
  const w = world({
    "folders/eng": folder("Engineering", 1),
    "folders/reviews": folder("Reviews", 2, { inside: ["eng"], members: [OWNER.emailLower, CY.emailLower] }),
    "folders/gone": folder("Gone", 3, { trashed: { batch: "b", by: OWNER.uid, at: null } }),
  });
  await assert.rejects(w.list(OWNER, { parent: "nothere" }), { message: 'no folder with id "nothere"' });
  await assert.rejects(w.list(STRANGER, { parent: "eng" }), { message: 'no folder with id "eng"' });
  // Cy was given Reviews directly, so Engineering is not theirs to list beneath.
  await assert.rejects(w.list(CY, { parent: "eng" }), { message: 'no folder with id "eng"' });
  await assert.rejects(w.list(OWNER, { parent: "gone" }), /in the Trash/);
});

test("an ancestor the caller cannot read is still `…`", async () => {
  const w = world({
    "folders/eng": folder("Engineering", 1),
    "folders/reviews": folder("Reviews", 2, { inside: ["eng"], members: [OWNER.emailLower, CY.emailLower] }),
  });
  const page = await w.list(CY);
  assert.deepEqual(page.folders.map((f) => f.path), ["…/Reviews"]);
  assert.deepEqual((await w.list(CY, { parent: "reviews" })).folders, []);
});

test("a cursor list_folders did not write is refused, with what to send instead", async () => {
  const w = world({ "folders/a": folder("A", 1) });
  const b64 = (v) => Buffer.from(JSON.stringify(v), "utf8").toString("base64url");
  for (const cursor of ["garbage", b64({}), b64([-1, "a", "b"]), b64([0.5, "a", "b"]), b64([0, 1, "b"]), b64([0, "a"]), 42]) {
    await assert.rejects(w.list(OWNER, { cursor }), { message: "cursor must be the nextCursor a previous list_folders call returned" }, String(cursor));
  }
});
