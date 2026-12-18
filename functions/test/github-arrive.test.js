// SPDX-License-Identifier: Apache-2.0
// New files on GitHub come home: each page under a mapping becomes a document, a bundle, a folder, a template or a design, made as the folder's owner on channel github, or says why it doesn't (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { useWorldEnv, world, md, gitSha, sha256, C, CONN, MIN, at, IN, folder } = require("./github-world.js");

useWorldEnv();

const lease = () => require("../lib/lib/github/lease.js");
const { UNREADABLE_SKIP_MS } = require("../lib/lib/github/ingest.js");
const { MAX_FILE_BYTES } = require("../lib/lib/github/laidout.js");
const { MAX_BUNDLE_BYTES } = require("../lib/config.js");

/** Every document in Bikeshed, by id. */
const docIds = (w) => [...w.store.keys()].filter((k) => /^docs\/[^/]+$/.test(k)).map((k) => k.slice("docs/".length)).sort();
/** The documents made since `before`. */
const madeSince = (w, before) => docIds(w).filter((id) => !before.includes(id));
const versionOf = (w, id, v) => w.store.get(`docs/${id}/versions/${v}`);
/** A version's file as it was stored. */
const bytesOf = (w, id, v, rel) => {
  const ver = versionOf(w, id, v);
  const i = ver.files.indexOf(rel);
  return i === -1 ? undefined : w.bucket.objects.get(`docs/${id}/blobs/${ver.hashes[i]}`);
};
const stateOf = (w, id) => {
  const s = w.doc(id).sync ?? {};
  return [s.state, s.reason, s.path];
};
/** Every write the pass asked GitHub for. */
const gitWrites = (w) => w.gh.requests.filter((r) => r.method !== "GET" && r.path.includes("/git/")).map((r) => `${r.method} ${r.path}`);
/** Everything Bikeshed holds but the kicks and the connection, which a pass's lease moves. */
const snapshot = (w) => JSON.stringify([...w.store.entries()].filter(([p]) => !p.startsWith("githubKicks/") && p !== CONN).sort());
const folders = (w, name) => [...w.store.entries()].filter(([k, v]) => /^folders\/[^/]+$/.test(k) && v.name === name).map(([k, v]) => ({ id: k.slice("folders/".length), ...v }));
const items = (w) => w.items().map((k) => k.slice(`${CONN}/items/`.length)).sort();
/** Shaped like a token, made here and now, so nothing token-shaped is ever committed. */
const token = () => ["gh", "p_", randomBytes(18).toString("hex")].join("");
/** The page entries of a mapping's attention list: those with no document. */
const pages = (w, root = "hb") => (w.mapping(root).attention ?? []).filter((a) => a.docId === undefined);

/** Ana's Handbook as a Templates or a Design systems folder, its subfolder too, and its mapping so. */
function space(w, kind) {
  for (const id of ["hb", "guides"]) w.store.get(`folders/${id}`).kind = kind;
  w.mapping("hb").space = kind;
}

const ACME = readFileSync(join(__dirname, "fixtures", "design", "acme", "DESIGN.md"), "utf8");
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0xff, 0xfe]);
const MiB = 1024 * 1024;
/**
 * A file a MiB inside the most Bikeshed syncs: every scenario here that needs a large file Bikeshed brings in is sized from it, and
 * every count from the budget it exercises, so a change of the cap moves them all.
 */
const FILM = MAX_FILE_BYTES - MiB;

// --- A page comes in ---------------------------------------------------------------------

test("a page pushed to a connected folder becomes a document by the owner on channel github, named as its file, titled from its front matter, with GitHub's exact bytes, trust withdrawn, and github.commit the head", async () => {
  const w = world();
  const text = "---\ntitle: Travel policy\n---\n# Travel\n\nFly economy.\n";
  w.push({ "docs/travel.md": text });
  const head = w.head().sha;
  w.store.get(CONN).lastPush = { login: "dana-gh", after: head, at };
  const before = docIds(w);
  const written = [];
  const set = w.store.set;
  w.store.set = function (key, value) {
    if (key === `${CONN}/items/travel-policy`) written.push(value.reserved ? "reserved" : "agreed");
    return set.call(w.store, key, value);
  };
  await w.pass();
  w.store.set = set;
  assert.deepEqual(written, ["reserved", "agreed"], "reserved, then agreed in the document's batch: the same pass's send finds both sides equal and writes no record");
  assert.deepEqual(madeSince(w, before), ["travel-policy"]);
  const d = w.doc("travel-policy");
  assert.deepEqual([d.title, d.fileName, d.folderId, d.ownerUid, d.ownerEmail, d.trusted, d.currentVersion, d.kind], ["Travel policy", "travel.md", "hb", "u-ana", "ana@example.com", false, "v1", undefined]);
  assert.deepEqual(d.sync, { ...IN("hb"), state: "synced", path: "docs/travel.md", shape: "file", version: "v1", at: d.sync.at, sent: true, base: "docs" }, "its marker keeps where its version's root sits, from its first batch (ruling 4b-R47)");
  const v1 = versionOf(w, "travel-policy", "v1");
  assert.deepEqual(v1.publishedBy, { uid: "u-ana", email: "ana@example.com", channel: "github", tokenId: "github:hb", via: `GitHub, pushed by @dana-gh (${head.slice(0, 7)})` });
  assert.deepEqual(v1.github, { commit: head, conn: C });
  assert.equal(v1.sourceEntry, "index.md", "a loose page is index.md, whatever its name");
  assert.equal(bytesOf(w, "travel-policy", "v1", "index.md").toString("utf8"), text, "GitHub's exact bytes");
  const rec = w.item("travel-policy");
  assert.deepEqual([rec.root, rec.path, rec.paths, rec.version, rec.commit, rec.shown], ["hb", "docs/travel.md", { "docs/travel.md": gitSha(text) }, "v1", head, { base: "docs", copies: {} }]);
  assert.equal(rec.reserved, undefined, "the reservation is replaced by the record");
  assert.deepEqual(rec.gitOf, { [sha256(text)]: { gitSha: gitSha(text), text: true } }, "keyed as the send keys it, so the send rewrites nothing");
  assert.deepEqual(gitWrites(w), [], "nothing goes back to GitHub");
  assert.equal(w.head().sha, head);
});

const ARRIVALS = [
  { name: "Markdown with CRLF", files: { "docs/crlf.md": "# CRLF\r\n\r\nOne.\r\n" }, at: "docs/crlf.md" },
  { name: "Markdown with a BOM", files: { "docs/bom.md": "﻿# BOM\n\nOne.\n" }, at: "docs/bom.md" },
  { name: "Markdown with no final newline", files: { "docs/bare.md": "# Bare\n\nOne." }, at: "docs/bare.md" },
  { name: "HTML with a comment before <html>", files: { "docs/page.html": "<!-- Licence: MIT -->\n<!doctype html>\n<html><head><title>Page</title></head><body><p>One</p></body></html>\n" }, at: "docs/page.html" },
  { name: "a Markdown bundle with an image", files: { "docs/guide/index.md": "# Guide\n\n![](img/map.png)\n", "docs/guide/img/map.png": PNG }, at: "docs/guide" },
  {
    name: "an HTML bundle with CSS and about.html",
    files: {
      "docs/site/index.html": '<!doctype html><html><head><title>Site</title><link rel="stylesheet" href="style.css"></head><body><a href="about.html">About</a></body></html>\n',
      "docs/site/style.css": "body { margin: 0 }\n",
      "docs/site/about.html": "<!doctype html><html><body>About</body></html>\n",
    },
    at: "docs/site",
  },
  { name: "a single-page template", space: "template", files: { "docs/notes.md": "# [Title]\n\n[Body]\n" }, at: "docs/notes.md", kind: "template" },
  { name: "a template directory", space: "template", files: { "docs/brief/index.md": "# [Title]\n", "docs/brief/AGENTS.md": "A template for briefs.\n" }, at: "docs/brief", kind: "template" },
  { name: "a design", space: "design", files: { "docs/acme/DESIGN.md": ACME }, at: "docs/acme", kind: "design" },
  { name: "an AGENTS.md loose page", files: { "docs/AGENTS.md": "# Agents\n\nRead the runbook first.\n" }, at: "docs/AGENTS.md" },
];

for (const a of ARRIVALS) {
  test(`a new file comes in, and the next pass writes nothing to either side: ${a.name}`, async () => {
    const w = world();
    if (a.space) space(w, a.space);
    w.push(a.files);
    const before = docIds(w);
    const branch = w.files();
    await w.pass();
    const made = madeSince(w, before);
    assert.equal(made.length, 1, `one document: ${made}`);
    const [id] = made;
    assert.equal(w.doc(id).kind, a.kind);
    assert.deepEqual(stateOf(w, id), ["synced", undefined, a.at]);
    assert.equal(w.item(id).path, a.at);
    assert.deepEqual(Object.keys(w.item(id).paths).sort(), Object.keys(a.files).sort(), "its record holds every file GitHub has of it");
    assert.deepEqual(w.files(), branch, "GitHub keeps its bytes");
    // A page that came loose stays one file at its path (ruling 4b-R19).
    if (!a.at.endsWith(".md") && !a.at.endsWith(".html")) assert.equal(w.item(id).shown, undefined);
    else assert.deepEqual(w.item(id).shown, { base: "docs", copies: {} });
    const head = w.head().sha;
    const was = snapshot(w);
    w.gh.requests.length = 0;
    w.clock += MIN;
    await w.pass();
    assert.deepEqual(gitWrites(w), [], "no write to GitHub");
    assert.equal(w.head().sha, head);
    assert.equal(snapshot(w), was, "nothing changed in Bikeshed");
    assert.deepEqual(w.files(), branch);
  });
}

test("a single-page template from GitHub stays one file at its path when it is then edited, on GitHub and in Bikeshed (ruling 4b-R19)", async () => {
  const w = world();
  space(w, "template");
  w.push({ "docs/notes.md": "# [Title]\n" });
  await w.pass();
  assert.deepEqual([w.doc("title").kind, w.doc("title").fileName], ["template", "notes.md"]);
  const docsFiles = () => Object.keys(w.files()).filter((p) => p.startsWith("docs/")).sort();
  // GitHub's edit comes home, and its record keeps the page one file.
  w.push({ "docs/notes.md": "# [Title]\n\n[Body]\n" });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("title").currentVersion, "v2");
  assert.deepEqual(w.item("title").shown, { base: "docs", copies: {} });
  assert.deepEqual(docsFiles(), ["docs/notes.md"]);
  // Bikeshed's edit goes to GitHub at the same path, and the record the send writes keeps it so too.
  w.publish("title", "hb", md("# [Title]\n\n[Body, from Bikeshed]\n"));
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(docsFiles(), ["docs/notes.md"]);
  assert.equal(w.files()["docs/notes.md"], "# [Title]\n\n[Body, from Bikeshed]\n");
  assert.deepEqual(w.item("title").shown, { base: "docs", copies: {} });
  assert.deepEqual(stateOf(w, "title"), ["synced", undefined, "docs/notes.md"]);
  // The pass after writes nothing to GitHub, and leaves its record as it is (its mapping only moves its compare onto that commit).
  const record = JSON.stringify(w.item("title"));
  w.gh.requests.length = 0;
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(gitWrites(w), []);
  assert.equal(JSON.stringify(w.item("title")), record);
  assert.deepEqual(docsFiles(), ["docs/notes.md"]);
});

test("a page refused before a later one makes its folder counts in that folder, and the next pass writes nothing", async () => {
  const w = world();
  // CLAUDE.md sorts before guide.md, so it is refused before guide.md makes team; and so is an LFS bundle beside it.
  w.push({
    "docs/team/CLAUDE.md": `# Claude\n\nDeploy with ${token()}\n`,
    "docs/team/Atlas/index.md": "version https://git-lfs.github.com/spec/v1\noid sha256:00\nsize 1\n",
    "docs/team/guide.md": "# Guide\n",
  });
  await w.pass();
  const [team] = folders(w, "team");
  assert.ok(team, "guide.md made its folder");
  assert.deepEqual(pages(w), [
    { state: "refused", reason: "lfs-on-github", path: "docs/team/Atlas", detail: ["docs/team/Atlas/index.md"], folder: team.id },
    { state: "refused", reason: "credential-on-github", path: "docs/team/CLAUDE.md", detail: ["docs/team/CLAUDE.md"], folder: team.id },
  ]);
  assert.deepEqual(w.mapping("hb").rollup, { count: 2, folders: { [team.id]: 2 }, notSynced: { count: 2, folders: { [team.id]: 2 } } });
  const was = snapshot(w);
  w.gh.requests.length = 0;
  w.clock += MIN;
  await w.pass();
  assert.equal(snapshot(w), was, "the next pass writes nothing");
  assert.deepEqual(gitWrites(w), []);
});

test("a unit refused once its folders are made leaves none of them", async () => {
  const w = world();
  w.push({ "docs/new/deep/page.md": "# Page\n" });
  const publish = require("../lib/lib/publish.js");
  const real = publish.publishNewDocument;
  publish.publishNewDocument = async () => {
    throw new publish.PublishRefusal("refused at the last step");
  };
  try {
    await w.pass();
  } finally {
    publish.publishNewDocument = real;
  }
  assert.deepEqual(docIds(w), []);
  assert.deepEqual(items(w), [], "no reservation");
  assert.deepEqual([folders(w, "new"), folders(w, "deep")], [[], []], "no folder made only for it");
  assert.deepEqual(pages(w), [{ state: "refused", reason: "invalid-on-github", path: "docs/new/deep/page.md", detail: ["docs/new/deep/page.md", "refused at the last step"], folder: "hb" }]);
});

test("a unit that waits for a later loop leaves no folder made for it meanwhile, and comes in", async () => {
  const w = world();
  w.push({ "docs/new/page.md": "# Page\n" });
  // Its id is taken twice in a row, as by two publishes racing it: it waits, and the next loop makes it.
  const publish = require("../lib/lib/publish.js");
  const real = publish.publishNewDocument;
  let taken = 0;
  publish.publishNewDocument = async (input) => {
    if (taken++ < 2) throw new publish.NameTaken();
    return real(input);
  };
  const deleted = [];
  const del = w.store.delete;
  w.store.delete = function (key) {
    if (/^folders\/[^/]+$/.test(key)) deleted.push(w.store.get(key)?.name);
    return del.call(w.store, key);
  };
  try {
    await w.pass();
  } finally {
    publish.publishNewDocument = real;
    w.store.delete = del;
  }
  assert.deepEqual(deleted, ["new"], "the folder made for it went while it waited");
  assert.equal(folders(w, "new").length, 1, "and was made again for it");
  assert.deepEqual(docIds(w).map((id) => [w.doc(id).fileName, stateOf(w, id)]), [["page.md", ["synced", undefined, "docs/new/page.md"]]]);
  assert.deepEqual(items(w).length, 1);
});

test("a directory of pages becomes a folder of documents, the folder made once", async () => {
  const w = world();
  w.push({ "docs/team/a.md": "# A\n", "docs/team/b.md": "# B\n", "docs/team/sub/c.md": "# C\n" });
  await w.pass();
  const [team] = folders(w, "team");
  const [sub] = folders(w, "sub");
  assert.equal(folders(w, "team").length, 1);
  assert.deepEqual([team.parentId, team.ownerUid, sub.parentId], ["hb", "u-ana", team.id]);
  assert.deepEqual(team.sync, IN("hb"), "a folder made in a synced tree carries its marker");
  assert.deepEqual(["a", "b", "c"].map((id) => [w.doc(id).folderId, stateOf(w, id)]), [
    [team.id, ["synced", undefined, "docs/team/a.md"]],
    [team.id, ["synced", undefined, "docs/team/b.md"]],
    [sub.id, ["synced", undefined, "docs/team/sub/c.md"]],
  ]);
  w.clock += MIN;
  await w.pass();
  assert.equal(folders(w, "team").length, 1, "made once");
  assert.equal(folders(w, "sub").length, 1);
  assert.deepEqual(gitWrites(w), []);
});

// --- A pass that dies ----------------------------------------------------------------------

/** Storage's create of `docs/{id}/{name}` fails once, as a pass that dies there would leave it. */
function failSaveOnce(w, ends) {
  const file = w.bucket.file;
  let failed = false;
  w.bucket.file = (name) => {
    const f = file(name);
    if (failed || !name.endsWith(ends)) return f;
    return { ...f, save: async () => { failed = true; throw new Error("the pass died"); } };
  };
  return () => (w.bucket.file = file);
}

test("a crash after the reservation makes one document, under the reserved id", async () => {
  const w = world();
  w.push({ "docs/travel.md": "# Travel\n" });
  const restore = failSaveOnce(w, "/claim");
  await assert.rejects(w.pass(), /the pass died/);
  restore();
  assert.deepEqual(docIds(w), [], "nothing made yet");
  assert.deepEqual(items(w), ["travel"]);
  assert.deepEqual(Object.keys(w.item("travel")).sort(), ["path", "reserved", "root"]);
  assert.deepEqual([w.item("travel").root, w.item("travel").path], ["hb", "docs/travel.md"]);
  // Its title changes meanwhile: the id is its reservation's, whatever the title says now.
  w.push({ "docs/travel.md": "# Trips\n" });
  w.clock += lease().LEASE_MS + MIN;
  await w.pass();
  assert.deepEqual(docIds(w), ["travel"]);
  assert.deepEqual(items(w), ["travel"], "no other reservation");
  assert.equal(w.doc("travel").title, "Trips");
  assert.deepEqual(stateOf(w, "travel"), ["synced", undefined, "docs/travel.md"]);
  assert.equal(w.item("travel").reserved, undefined);
});

test("a crash after the Storage claim makes one document, under a suffixed id, with nothing else made (ruling 4b-R22)", { timeout: 60_000 }, async () => {
  const w = world();
  w.push({ "docs/travel.md": "# Travel\n" });
  // The claim lands; the first file after it doesn't.
  const file = w.bucket.file;
  let claimed = false;
  let died = false;
  w.bucket.file = (name) => {
    const f = file(name);
    if (name.endsWith("/claim")) return { ...f, save: async (...args) => { await f.save(...args); claimed = true; } };
    if (!claimed || died) return f;
    return { ...f, save: async () => { died = true; throw new Error("the pass died"); } };
  };
  await assert.rejects(w.pass(), /the pass died/);
  w.bucket.file = file;
  assert.ok(w.bucket.objects.has("docs/travel/claim"), "the claim stays, as nothing stored is deleted on a refusal");
  assert.deepEqual(items(w), ["travel"]);
  w.clock += lease().LEASE_MS + MIN;
  const folderCount = [...w.store.keys()].filter((k) => /^folders\/[^/]+$/.test(k)).length;
  await w.pass();
  const made = docIds(w);
  assert.equal(made.length, 1, `one document: ${made}`);
  assert.match(made[0], /^travel-[a-z0-9]+$/, "under an id neither a document nor a claim holds");
  assert.deepEqual(items(w), made, "the reservation the claim held is dropped");
  assert.deepEqual(stateOf(w, made[0]), ["synced", undefined, "docs/travel.md"]);
  assert.equal([...w.store.keys()].filter((k) => /^folders\/[^/]+$/.test(k)).length, folderCount, "no folder");
});

/** A pass that dies once the first write to `key` has landed, its whole batch in, and nothing after it. */
async function passDyingOn(w, key) {
  const { store } = w;
  const own = { set: store.set, delete: store.delete, clear: store.clear };
  let dead = false;
  let restoring = false;
  const died = () => {
    throw Object.assign(new Error("the pass died"), { code: 14 });
  };
  store.set = function (k, v) {
    if (dead && !restoring) died();
    const out = own.set.call(store, k, v);
    if (k === key && !restoring) queueMicrotask(() => (dead = true));
    return out;
  };
  store.delete = function (k) {
    if (dead && !restoring) died();
    return own.delete.call(store, k);
  };
  store.clear = function () {
    restoring = true;
    queueMicrotask(() => (restoring = false));
    return own.clear.call(store);
  };
  w.tap({
    before: () => {
      if (dead) throw new TypeError("fetch failed", { cause: Object.assign(new Error("other side closed"), { code: "UND_ERR_SOCKET" }) });
    },
  });
  try {
    await w.pass();
  } catch (error) {
    if (!dead) throw error;
  } finally {
    Object.assign(store, own);
    require("../lib/lib/github/client.js").setTransport(w.gh.transport);
  }
  return dead;
}

test("a loose page's marker has its base from the batch that makes it: trashed before any status is written, it comes back loose (ruling 4b-R47)", async () => {
  const w = world();
  w.push({ "docs/travel.md": "# Travel\n\n![Map](img/map.png)\n", "docs/img/map.png": PNG });
  assert.equal(await passDyingOn(w, "docs/travel"), true, "the pass dies once the batch that makes it is in");
  assert.deepEqual([w.doc("travel").sync?.base, w.doc("travel").sync?.state, w.item("travel").shown], ["docs", undefined, { base: "docs", copies: {} }], "its base, and no status yet");
  await w.run(() => require("../lib/lib/trash.js").trashDocument(anas(w), "travel"));
  w.clock += lease().LEASE_MS + MIN;
  await w.pass();
  assert.equal(w.item("travel"), undefined);
  await w.run(() => require("../lib/lib/trash.js").restoreDocument(anas(w), "travel"));
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "travel"), ["synced", undefined, "docs/travel.md"]);
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "docs/img/map.png", "docs/travel.md"], "one file at its old path, nothing under docs/travel/");
  const head = w.head().sha;
  w.clock += MIN;
  await w.pass();
  assert.equal(w.head().sha, head, "and nothing more to commit");
});

test("a suffixed id a Storage claim holds is never chosen (ruling 4b-R22)", async () => {
  const w = world();
  w.push({ "docs/travel.md": "# Travel\n" });
  // Claims a pass that died left: the title's own id, and the first suffixed one offered.
  w.bucket.objects.set("docs/travel/claim", Buffer.alloc(0));
  w.bucket.objects.set("docs/travel-claimed/claim", Buffer.alloc(0));
  const folders = require("../lib/lib/folders.js");
  const real = folders.uniqueDocId;
  const offered = ["travel-claimed", "travel-free"];
  folders.uniqueDocId = async (db, wanted, skip) => (skip ? offered.shift() : real(db, wanted, skip));
  const reserved = [];
  const set = w.store.set;
  w.store.set = function (key, value) {
    if (key.startsWith(`${CONN}/items/`) && value?.reserved) reserved.push(key.slice(`${CONN}/items/`.length));
    return set.call(w.store, key, value);
  };
  try {
    await w.pass();
  } finally {
    folders.uniqueDocId = real;
    w.store.set = set;
  }
  assert.deepEqual(reserved, ["travel", "travel-free"], "the claimed suffix is never even reserved");
  assert.deepEqual(docIds(w), ["travel-free"]);
  assert.deepEqual(items(w), ["travel-free"]);
  assert.deepEqual(stateOf(w, "travel-free"), ["synced", undefined, "docs/travel.md"]);
});

test("a crash after the publish makes no second document", async () => {
  const w = world();
  w.push({ "docs/travel.md": "# Travel\n" });
  // Every write after the batch that makes the document fails, as in a pass that died right after it.
  const own = { set: w.store.set, clear: w.store.clear, batch: w.db.batch };
  let dead = false;
  let restoring = false;
  w.store.set = function (key, value) {
    if (dead && !restoring) throw Object.assign(new Error("the pass died"), { code: 14 });
    return own.set.call(w.store, key, value);
  };
  w.db.batch = function () {
    const b = own.batch.call(w.db);
    const commit = b.commit;
    b.commit = async () => {
      await commit();
      if (w.store.has("docs/travel")) dead = true;
    };
    return b;
  };
  // A transaction refused part way puts the store back as it was: that is the fake's own bookkeeping, not a write.
  w.store.clear = function () {
    restoring = true;
    queueMicrotask(() => (restoring = false));
    return own.clear.call(w.store);
  };
  await assert.rejects(w.pass());
  w.store.set = own.set;
  w.store.clear = own.clear;
  w.db.batch = own.batch;
  assert.deepEqual(docIds(w), ["travel"], "made, with its record, in one batch");
  assert.equal(w.item("travel").version, "v1");
  w.clock += lease().LEASE_MS + MIN;
  await w.pass();
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(docIds(w), ["travel"], "found by its record, never made again");
  assert.deepEqual(stateOf(w, "travel"), ["synced", undefined, "docs/travel.md"]);
  assert.deepEqual(gitWrites(w), []);
});

test("a reservation whose page is gone is dropped", async () => {
  const w = world();
  w.push({ "docs/travel.md": "# Travel\n" });
  const restore = failSaveOnce(w, "/claim");
  await assert.rejects(w.pass());
  restore();
  assert.deepEqual(items(w), ["travel"]);
  w.push({ "docs/travel.md": null });
  w.clock += lease().LEASE_MS + MIN;
  await w.pass();
  assert.deepEqual(items(w), []);
  assert.deepEqual(docIds(w), []);
});

// --- What doesn't come in ---------------------------------------------------------------------

test("a credential in a new CLAUDE.md is not synced and nothing is made", async () => {
  const w = world();
  w.push({ "docs/CLAUDE.md": `# Claude\n\nDeploy with ${token()}\n`, "docs/plain.md": "# Plain\n" });
  await w.pass();
  assert.deepEqual(docIds(w), ["plain"]);
  assert.deepEqual(items(w), ["plain"], "no reservation");
  assert.deepEqual(pages(w), [{ state: "refused", reason: "credential-on-github", path: "docs/CLAUDE.md", detail: ["docs/CLAUDE.md"], folder: "hb" }]);
  assert.deepEqual(w.mapping("hb").rollup, { count: 1, folders: {}, notSynced: { count: 1, folders: {} } });
  assert.deepEqual(w.store.get("folders/hb").sync.attention, { count: 1, folders: {} }, "the root says one needs attention");
});

test("a 26 MB page is not synced too-large-on-github, and isn't read", async () => {
  const w = world();
  w.push({ "docs/big.md": "# Big\n" }, { sizes: { "docs/big.md": 26 * 1024 * 1024 } });
  w.gh.requests.length = 0;
  await w.pass();
  assert.deepEqual(docIds(w), []);
  assert.deepEqual(w.asked("GET", "/git/blobs/"), [], "never read");
  assert.deepEqual(pages(w), [{ state: "refused", reason: "too-large-on-github", path: "docs/big.md", detail: ["docs/big.md"], folder: "hb" }]);
});

test("an LFS pointer page is not synced lfs-on-github", async () => {
  const w = world();
  w.push({ "docs/lfs.md": "version https://git-lfs.github.com/spec/v1\noid sha256:4d7a214614ab2935c943f9e0ff69d22eadbb8f32b1258daaa5e2ca24d17e2393\nsize 12345\n" });
  await w.pass();
  assert.deepEqual(docIds(w), []);
  assert.deepEqual(pages(w), [{ state: "refused", reason: "lfs-on-github", path: "docs/lfs.md", detail: ["docs/lfs.md"], folder: "hb" }]);
});

test("a template with an external load is not synced invalid-on-github with the refusal's words, and nothing of it is left", async () => {
  const w = world();
  space(w, "template");
  w.push({ "docs/new/pitch/index.html": '<!doctype html><html><head><script src="https://cdn.example.com/x.js"></script></head><body>[Title]</body></html>\n' });
  const was = snapshot(w);
  await w.pass();
  assert.deepEqual(docIds(w), [], "no document");
  assert.deepEqual(items(w), [], "no reservation");
  assert.deepEqual(folders(w, "new"), [], "no folder made only for it");
  const [entry] = pages(w);
  assert.deepEqual([entry.state, entry.reason, entry.path, entry.folder], ["refused", "invalid-on-github", "docs/new/pitch", "hb"]);
  assert.equal(entry.detail[0], "docs/new/pitch/index.html");
  // The refusal's own words, as an upload of the same files is told them.
  assert.match(entry.detail[1], /^index\.html has .+ that loads from another site\. A template spreads into other people's documents, so it carries everything it shows$/);
  // Nothing else in Bikeshed changed but the mapping's list and its root's count.
  const changed = JSON.parse(snapshot(w)).filter(([k, v]) => !JSON.parse(was).some(([k2, v2]) => k2 === k && JSON.stringify(v2) === JSON.stringify(v))).map(([k]) => k);
  assert.deepEqual(changed.sort(), ["folders/hb", `${CONN}/mappings/hb`]);
});

test("a page in a folder the owner can't add to is not synced no-access, and nothing is left of it", async () => {
  const w = world();
  // Ben's folder in Ana's tree, which Ana can only read.
  w.store.set("folders/bens", folder("bens", "Bens", "hb", ["hb"], "ben", { sync: IN("hb"), viewers: ["ana@example.com"], members: ["ana@example.com", "ben@example.com"] }));
  w.push({ "docs/Bens/new/page.md": "# Page\n", "docs/Bens/top.md": "# Top\n" });
  await w.pass();
  assert.deepEqual(docIds(w), []);
  assert.deepEqual(items(w), [], "no reservation left");
  assert.deepEqual(folders(w, "new"), [], "no folder made for it");
  assert.deepEqual(pages(w), [
    { state: "refused", reason: "no-access", path: "docs/Bens/new/page.md", folder: "bens" },
    { state: "refused", reason: "no-access", path: "docs/Bens/top.md", folder: "bens" },
  ]);
});

// --- A unit refused for its bytes is not read again at the same blobs (ruling 4b-R53) --------------------------------------

/** How many blobs GitHub was asked for since the last clear. */
const blobsAsked = (w) => w.asked("GET", "/git/blobs/").length;
/** A pass for each way a pass starts at the same head: a document opened, a version, and GitHub's own delivery. */
const KICKS = [["open", "plain", "open"], ["doc", "plain", "version.published"], ["webhook", "101", "push"]];

test("a unit refused for a credential is said again by every pass at the same blobs, none of it read, and is remembered on the connection", async () => {
  const w = world();
  w.push({ "docs/CLAUDE.md": `# Claude\n\nDeploy with ${token()}\n`, "docs/plain.md": "# Plain\n" });
  await w.pass();
  const said = pages(w);
  assert.deepEqual(said.map((a) => [a.path, a.reason]), [["docs/CLAUDE.md", "credential-on-github"]]);
  assert.equal(Object.keys(w.conn().refusedUnits ?? {}).length, 1, "remembered on the connection");
  for (const kick of KICKS) {
    w.gh.requests.length = 0;
    w.clock += MIN;
    await w.kick(...kick);
    assert.equal(blobsAsked(w), 0, `${kick[0]}: nothing of it read`);
    assert.deepEqual(pages(w), said, `${kick[0]}: said again as it was`);
  }
});

test("a template refused for an external load is not read again at the same blobs either", async () => {
  const w = world();
  space(w, "template");
  w.push({ "docs/pitch/index.html": '<!doctype html><html><head><link rel="stylesheet" href="https://fonts.example.com/a.css"></head><body>[Title]</body></html>\n' });
  await w.pass();
  assert.deepEqual(pages(w).map((a) => [a.path, a.reason]), [["docs/pitch", "invalid-on-github"]]);
  w.gh.requests.length = 0;
  w.clock += MIN;
  await w.kick("webhook", "101", "push");
  assert.equal(blobsAsked(w), 0, "nothing of it read");
  assert.deepEqual(pages(w).map((a) => [a.path, a.reason]), [["docs/pitch", "invalid-on-github"]]);
});

test("a refused unit one of whose files GitHub changes is weighed again, and comes in", async () => {
  const w = world();
  w.push({ "docs/CLAUDE.md": `# Claude\n\nDeploy with ${token()}\n`, "docs/plain.md": "# Plain\n" });
  await w.pass();
  w.push({ "docs/CLAUDE.md": "# Claude\n\nNo secrets here.\n" });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(pages(w), []);
  assert.ok(items(w).length === 2, "it came in");
});

test("a refused unit is read again once the hour is over, and at once after Sync now, which forgets every refusal", async () => {
  const w = world();
  w.push({ "docs/CLAUDE.md": `# Claude\n\nDeploy with ${token()}\n`, "docs/plain.md": "# Plain\n" });
  await w.pass();
  const refusedAt = w.clock;
  w.gh.requests.length = 0;
  w.clock = refusedAt + UNREADABLE_SKIP_MS - 1;
  await w.kick("open", "plain", "open");
  assert.equal(blobsAsked(w), 0, "not within the hour");
  w.clock = refusedAt + UNREADABLE_SKIP_MS;
  await w.kick("open", "plain", "open");
  assert.ok(blobsAsked(w) > 0, "read again once the hour is over");
  assert.deepEqual(pages(w).map((a) => a.reason), ["credential-on-github"]);
  w.gh.requests.length = 0;
  w.clock += MIN;
  await w.kick("open", "plain", "open");
  assert.equal(blobsAsked(w), 0, "and remembered again");
  assert.equal((await w.op({ op: "syncNow", folderId: "hb" })).status, 200);
  assert.equal(w.conn().refusedUnits, undefined, "Sync now forgets it");
  w.clock += MIN;
  await w.drain();
  assert.ok(blobsAsked(w) > 0, "read again after Sync now");
  assert.deepEqual(pages(w).map((a) => a.reason), ["credential-on-github"]);
});

test("a unit refused no-access, which Bikeshed decides, is read again by the next pass, and comes in once access is given", async () => {
  const w = world();
  w.store.set("folders/bens", folder("bens", "Bens", "hb", ["hb"], "ben", { sync: IN("hb"), viewers: ["ana@example.com"], members: ["ana@example.com", "ben@example.com"] }));
  w.push({ "docs/Bens/top.md": "# Top\n" });
  await w.pass();
  assert.deepEqual(pages(w).map((a) => [a.path, a.reason]), [["docs/Bens/top.md", "no-access"]]);
  assert.equal(w.conn().refusedUnits, undefined, "nothing of GitHub's bytes decided it, so nothing is remembered");
  // Ben gives Ana editing: the same head, and the next pass reads it again.
  Object.assign(w.store.get("folders/bens"), { viewers: [], editors: ["ana@example.com"], suggesterMembers: ["ana@example.com", "ben@example.com"], editorMembers: ["ana@example.com", "ben@example.com"] });
  w.gh.requests.length = 0;
  w.clock += MIN;
  await w.kick("open", "top", "open");
  assert.ok(blobsAsked(w) > 0, "read again");
  assert.deepEqual(pages(w), []);
  assert.ok(docIds(w).length === 1, "it came in");
});

test("a DESIGN.md without tokens is not synced invalid-on-github", async () => {
  const w = world();
  space(w, "design");
  w.push({ "docs/plain/DESIGN.md": "---\nname: Plain\n---\n\n# Plain\n\nNo tokens here.\n" });
  await w.pass();
  assert.deepEqual(docIds(w), []);
  assert.deepEqual(items(w), []);
  const [entry] = pages(w);
  assert.deepEqual([entry.reason, entry.path, entry.detail[0]], ["invalid-on-github", "docs/plain", "docs/plain/DESIGN.md"]);
  assert.match(entry.detail[1], /token/i);
});

test("a unit that wouldn't come back to GitHub exactly as GitHub has it is not synced, and nothing of it is made", async () => {
  const w = world();
  space(w, "design");
  // A design's source is DESIGN.md in Bikeshed, however GitHub spells it: taken, it would come back renamed.
  w.push({ "docs/acme/design.md": ACME });
  const branch = w.files();
  await w.pass();
  assert.deepEqual(docIds(w), []);
  assert.deepEqual(items(w), []);
  const [entry] = pages(w);
  assert.deepEqual([entry.reason, entry.path, entry.detail[0]], ["invalid-on-github", "docs/acme", "docs/acme/design.md"]);
  assert.match(entry.detail[1], /docs\/acme\/design\.md/);
  assert.deepEqual(w.files(), branch, "nothing on GitHub changed");
  assert.deepEqual(gitWrites(w), []);
});

test("a loose README.md in a Templates mapping is not synced not-a-template, in the attention list and its folder's rollup", async () => {
  const w = world();
  space(w, "template");
  w.push({ "docs/Guides/README.md": "# Guides\n", "docs/Guides/memo.md": "# [Memo]\n" });
  await w.pass();
  assert.deepEqual(pages(w), [{ state: "refused", reason: "not-a-template", path: "docs/Guides/README.md", folder: "guides" }]);
  assert.deepEqual(w.mapping("hb").rollup, { count: 1, folders: { guides: 1 }, notSynced: { count: 1, folders: { guides: 1 } } });
  assert.deepEqual(w.store.get("folders/hb").sync.attention, { count: 1, folders: { guides: 1 } });
  assert.deepEqual(docIds(w).map((id) => [id, w.doc(id).kind, w.doc(id).fileName]), [["memo", "template", "memo.md"]]);
});

// --- Names ---------------------------------------------------------------------------------

test("a new file at exactly the path of a document never sent joins it: no page entry, and a pull request carries Bikeshed's copy, neither overwriting the other", async () => {
  const w = world();
  // Someone names a document plan.md in Bikeshed while someone else pushes plan.md to GitHub.
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan, in Bikeshed\n") });
  w.doc("plan").fileName = "plan.md";
  w.push({ "docs/plan.md": "# Plan, on GitHub\n" });
  const head = w.head().sha;
  await w.pass();
  assert.deepEqual(docIds(w), ["plan"], "nothing came in over it");
  assert.deepEqual(pages(w), [], "GitHub's file is the document's, no page of its own");
  assert.deepEqual(stateOf(w, "plan"), ["conflict", "taken-on-github", "docs/plan.md"], "Bikeshed's copy goes in a pull request (lib/github/pulls.ts)");
  assert.equal(w.files()["docs/plan.md"], "# Plan, on GitHub\n", "neither overwrites the other");
  assert.equal(w.head().sha, head, "nothing is written to the branch");
  assert.deepEqual(w.gh.state.pulls[101].map((p) => [p.number, p.head]), [[1, "bikeshed/plan"]]);
});

test("a new file at exactly the path of a never-sent document the send won't carry waits taken-in-bikeshed, as before (ruling 5a-R20)", async () => {
  // Refused for a credential before GitHub had the file: its status says so, and GitHub's page is no pull request's.
  const w = world();
  w.publish("agents", "hb", { title: "Agents", ...md(`# Agents\n\nDeploy with ${token()}\n`) });
  await w.pass();
  assert.deepEqual(stateOf(w, "agents"), ["refused", "credential", "docs/agents.md"]);
  w.push({ "docs/agents.md": "# Agents, on GitHub\n" });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(docIds(w), ["agents"], "nothing came in over it");
  assert.deepEqual(pages(w), [{ state: "refused", reason: "taken-in-bikeshed", path: "docs/agents.md", detail: ["agents.md"], folder: "hb" }]);
  assert.deepEqual(stateOf(w, "agents"), ["refused", "credential", "docs/agents.md"]);
  assert.equal((w.gh.state.pulls[101] ?? []).length, 0);
  // Its pull request refused within the hour: the same.
  const v = world();
  v.publish("plan", "hb", { title: "Plan", ...md("# Plan, in Bikeshed\n") });
  v.doc("plan").fileName = "plan.md";
  v.push({ "docs/plan.md": "# Plan, on GitHub\n" });
  v.store.get(CONN).unreadable = { "pull:plan": v.clock };
  await v.pass();
  assert.deepEqual(docIds(v), ["plan"]);
  assert.deepEqual(pages(v), [{ state: "refused", reason: "taken-in-bikeshed", path: "docs/plan.md", detail: ["plan.md"], folder: "hb" }]);
  assert.deepEqual(stateOf(v, "plan"), ["held", "taken-on-github", "docs/plan.md"]);
  assert.equal((v.gh.state.pulls[101] ?? []).length, 0);
});

/** A Markdown bundle: its page, its rendering, and a picture, so it is a directory on GitHub. */
const bundle = (page, png = PNG, extra = {}) => ({ files: { "index.md": page, "index.html": `<p>${page}</p>`, "shot.png": png, ...extra }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });

test("a bundle GitHub has at exactly a never-sent document's directory, one file differing, joins it: a taken pull request, no twin, no page entry (ruling 5a-R31)", async () => {
  const w = world();
  w.publish("guide", "hb", { title: "Guide", ...bundle("# Guide\n") });
  w.push({ "docs/guide/index.md": "# Guide\n", "docs/guide/shot.png": Buffer.concat([PNG, Buffer.from([1])]) });
  const head = w.head().sha;
  await w.pass();
  assert.equal(w.doc("guide").fileName, "guide.md");
  assert.deepEqual(docIds(w), ["guide"], "nothing came in beside it");
  assert.deepEqual(pages(w), [], "GitHub's directory is the document's, no page of its own");
  assert.deepEqual(stateOf(w, "guide"), ["conflict", "taken-on-github", "docs/guide"]);
  assert.deepEqual([w.item("guide").pr.kind, w.item("guide").pr.number, w.item("guide").version], ["taken", 1, null]);
  assert.equal(w.head().sha, head, "nothing is written to the branch");
  assert.deepEqual(w.gh.state.pulls[101].map((p) => [p.number, p.head]), [[1, "bikeshed/guide"]]);
  // Closed by a person: GitHub's picture is the next version, and no other pull request opens.
  w.clock += MIN;
  w.closePull(1);
  await w.kick();
  assert.equal(w.doc("guide").currentVersion, "v2");
  assert.deepEqual(bytesOf(w, "guide", "v2", "shot.png"), Buffer.concat([PNG, Buffer.from([1])]));
  assert.deepEqual([stateOf(w, "guide")[0], w.gh.state.pulls[101].length], ["synced", 1]);
});

test("a document made after connecting meets a bundle with one file more: a taken pull request, never a silent synced, whose close makes it GitHub's copy, that file included (ruling 5a-R33)", async () => {
  const w = world();
  w.publish("guide", "hb", { title: "Guide", ...bundle("# Guide\n") });
  // The same page and picture, and one more, on GitHub.
  w.push({ "docs/guide/index.md": "# Guide\n", "docs/guide/shot.png": PNG, "docs/guide/more.png": Buffer.concat([PNG, Buffer.from([2])]) });
  const head = w.head().sha;
  await w.pass();
  assert.deepEqual([docIds(w), pages(w)], [["guide"], []], "no twin, no page entry");
  assert.deepEqual(stateOf(w, "guide"), ["conflict", "taken-on-github", "docs/guide"], "never synced while GitHub's directory holds more");
  assert.deepEqual(w.doc("guide").sync.detail, ["docs/guide/more.png"]);
  assert.deepEqual([w.item("guide").pr.kind, w.item("guide").pr.number, w.item("guide").version], ["taken", 1, null]);
  assert.equal(w.head().sha, head, "nothing is written to the branch");
  // Closed by a person: GitHub's copy, the picture more included, is the document's next version.
  w.clock += MIN;
  w.closePull(1);
  await w.kick("pull", "1", "pull_request.closed");
  w.clock += MIN;
  await w.kick();
  assert.equal(w.doc("guide").currentVersion, "v2");
  assert.deepEqual(versionOf(w, "guide", "v2").files.filter((f) => f !== "index.html").sort(), ["index.md", "more.png", "shot.png"]);
  assert.deepEqual([stateOf(w, "guide")[0], w.item("guide").pr], ["synced", undefined]);
});

test("a never-sent directory document whose directory GitHub holds only a picture, no unit, is sent beside it: nothing deleted, no pull request (ruling 5a-R35)", async () => {
  const w = world();
  const logo = Buffer.concat([PNG, Buffer.from([9])]);
  w.push({ "docs/images/logo.png": logo });
  w.publish("images", "hb", { title: "Images", ...bundle("# Images\n") });
  await w.pass();
  assert.deepEqual([docIds(w), pages(w)], [["images"], []]);
  assert.deepEqual(stateOf(w, "images"), ["synced", undefined, "docs/images"]);
  assert.deepEqual(Object.keys(w.item("images").paths).sort(), ["docs/images/index.md", "docs/images/shot.png"]);
  assert.ok(Object.hasOwn(w.files(), "docs/images/logo.png"), "the picture stays on GitHub");
  assert.equal((w.gh.state.pulls[101] ?? []).length, 0, "and no pull request");
});

for (const [label, files, there] of [
  ["a folder of pages", { "docs/guide/notes.md": "# Notes\n" }, ["docs/guide/notes.md"]],
  // Its own page there is no clash: only the page it doesn't write is named (ruling 5a-R37).
  ["its own page beside another, a folder as MkDocs lays one out", { "docs/guide/index.md": "# Guide\n", "docs/guide/shot.png": PNG, "docs/guide/notes.md": "# Notes\n" }, ["docs/guide/notes.md"]],
  ["an HTML bundle, where it is a Markdown one", { "docs/guide/index.html": "<p>Guide</p>\n", "docs/guide/more.png": PNG }, ["docs/guide/index.html"]],
]) {
  test(`a never-sent bundle meeting ${label} at its directory is the other kind: held taken-on-github, nothing written there, and GitHub's pages never taken into it (ruling 5a-R36)`, async () => {
    const w = world();
    w.publish("guide", "hb", { title: "Guide", ...bundle("# Guide\n") });
    w.push(files);
    const head = w.head().sha;
    const github = w.files();
    const waits = [{ state: "refused", reason: "taken-in-bikeshed", path: "docs/guide", detail: ["guide.md"], folder: "hb" }];
    await w.pass();
    assert.deepEqual(pages(w), waits, "never joined to it, from the first pass");
    for (let i = 0; i < 3; i++) {
      w.clock += MIN;
      await w.kick();
    }
    assert.deepEqual(stateOf(w, "guide"), ["held", "taken-on-github", "docs/guide"]);
    assert.deepEqual(w.doc("guide").sync.detail, there, "naming GitHub's pages there that it doesn't write");
    assert.deepEqual([w.doc("guide").currentVersion, w.head().sha, w.files()], ["v1", head, github], "nothing written on either side, pass after pass");
    assert.deepEqual([docIds(w), (w.gh.state.pulls[101] ?? []).length], [["guide"], 0], "no pull request, and nothing came in over it");
    assert.deepEqual(pages(w), waits, "GitHub's pages wait as arrivals weigh them");
  });
}

for (const [label, kind, doc, files] of [
  ["an HTML bundle whose page is slides.html", "document", { title: "Deck", files: { "slides.html": "<!doctype html><title>Deck</title><p>Deck</p>\n", "style.css": "p {}\n" }, format: "html", entry: "slides.html" }, { "docs/deck/slides.html": "<!doctype html><title>Deck</title><p>Deck</p>\n", "docs/deck/style.css": "p {}\n" }],
  ["a Markdown bundle holding another Markdown file", "document", { title: "Deck", ...bundle("# Guide\n", PNG, { "chapter.md": "# Chapter\n", "CLAUDE.md": "Keep it short.\n" }) }, { "docs/deck/index.md": "# Guide\n", "docs/deck/chapter.md": "# Chapter\n", "docs/deck/CLAUDE.md": "Keep it short.\n", "docs/deck/shot.png": PNG }],
  ["a Markdown bundle whose page is README.md", "document", { title: "Deck", files: { "README.md": "# Guide\n", "README.html": "<p>Guide</p>", "shot.png": PNG }, format: "markdown", entry: "README.html", sourceEntry: "README.md" }, { "docs/deck/README.md": "# Guide\n", "docs/deck/shot.png": PNG }],
  ["a template whose page is main.html, a README beside it", "template", { title: "Deck", kind: "template", files: { "main.html": "<!doctype html><title>[Title]</title><p>[Body]</p>\n", "README.md": "# How to fill it in\n" }, format: "html", entry: "main.html" }, { "docs/deck/main.html": "<!doctype html><title>[Title]</title><p>[Body]</p>\n", "docs/deck/README.md": "# How to fill it in\n" }],
]) {
  test(`a document made after connecting meets exactly its own copy, ${label}, which the classifier reads as no unit of its: adopted, never held, no page entry, and the pass after writes nothing (ruling 5a-R37)`, async () => {
    const w = world();
    if (kind === "template") space(w, "template");
    w.publish("deck", "hb", doc);
    w.push(files);
    const head = w.head().sha;
    await w.pass();
    assert.deepEqual([docIds(w), pages(w)], [["deck"], []], "nothing came in beside it, and no page entry, from the first pass");
    assert.deepEqual(stateOf(w, "deck"), ["synced", undefined, "docs/deck"]);
    assert.deepEqual([w.doc("deck").currentVersion, w.item("deck").version, w.item("deck").pr], ["v1", "v1", undefined]);
    assert.deepEqual(Object.keys(w.item("deck").paths).sort(), Object.keys(files).sort(), "adopted where GitHub has it");
    assert.deepEqual([w.head().sha, (w.gh.state.pulls[101] ?? []).length], [head, 0], "no commit and no pull request");
    const asked = w.gh.requests.length;
    const before = snapshot(w);
    w.clock += MIN;
    await w.kick();
    assert.deepEqual(w.gh.requests.slice(asked).filter((r) => r.method !== "GET").map((r) => `${r.method} ${r.path}`), [], "the pass after writes nothing to GitHub");
    assert.equal(snapshot(w), before, "nor to Bikeshed");
    assert.deepEqual(pages(w), []);
  });
}

test("a document made after connecting meets its own shape with a file of its differing, which the classifier reads as a folder of pages: a taken pull request, no twin, no page entry (ruling 5a-R37)", async () => {
  // Every page GitHub has there is one the deck writes, so GitHub's directory is the deck's: the stylesheet differs, and a pull request
  // carries Bikeshed's copy, as for a bundle (ruling 5a-R33).
  const w = world();
  w.publish("deck", "hb", { title: "Deck", files: { "slides.html": "<!doctype html><title>Deck</title><p>Deck</p>\n", "style.css": "p {}\n" }, format: "html", entry: "slides.html" });
  w.push({ "docs/deck/slides.html": "<!doctype html><title>Deck</title><p>Deck</p>\n", "docs/deck/style.css": "p { color: red }\n" });
  const head = w.head().sha;
  await w.pass();
  assert.deepEqual([docIds(w), pages(w)], [["deck"], []], "no twin, no page entry");
  assert.deepEqual(stateOf(w, "deck"), ["conflict", "taken-on-github", "docs/deck"]);
  assert.deepEqual(w.doc("deck").sync.detail, ["docs/deck/style.css"]);
  assert.deepEqual([w.item("deck").pr.kind, w.item("deck").pr.number, w.item("deck").version], ["taken", 1, null]);
  assert.equal(w.head().sha, head, "nothing is written to the branch");
});

for (const [label, kind, doc, files, at, page] of [
  ["an AGENTS.md in the Markdown bundle it comes back as", "document", { title: "Guide", ...bundle("# Guide\n") }, { "docs/guide/index.md": "# Guide\n", "docs/guide/shot.png": PNG, "docs/guide/AGENTS.md": "Keep it short.\n" }, "docs/guide", "AGENTS.md"],
  ["another page in the HTML bundle it comes back as", "document", { title: "Site", files: { "index.html": "<!doctype html><title>Site</title><p>Site</p>\n", "style.css": "p {}\n" }, format: "html", entry: "index.html" }, { "docs/site/index.html": "<!doctype html><title>Site</title><p>Site</p>\n", "docs/site/style.css": "p {}\n", "docs/site/about.html": "<p>About</p>\n" }, "docs/site", "about.html"],
  ["a README beside the template's page", "template", { title: "Invoice", kind: "template", files: { "index.html": "<!doctype html><title>[Client]</title><p>[Client]</p>\n" }, format: "html", entry: "index.html" }, { "docs/invoice/index.html": "<!doctype html><title>[Client]</title><p>[Client]</p>\n", "docs/invoice/README.md": "# How to fill it in\n" }, "docs/invoice", "README.md"],
]) {
  test(`a document made after connecting meets ${label}, a page more: a taken pull request, no twin, no page entry, and closing it makes GitHub's copy, that page included, the next version (ruling 5a-R39)`, async () => {
    const w = world();
    if (kind === "template") space(w, "template");
    w.publish("one", "hb", doc);
    w.push(files);
    const head = w.head().sha;
    await w.pass();
    assert.deepEqual([docIds(w), pages(w)], [["one"], []], "no twin, no page entry: GitHub's unit is the document's");
    assert.deepEqual(stateOf(w, "one"), ["conflict", "taken-on-github", at], "never the other kind");
    assert.deepEqual(w.doc("one").sync.detail, [`${at}/${page}`]);
    assert.deepEqual([w.item("one").pr.kind, w.item("one").pr.number, w.item("one").version], ["taken", 1, null]);
    assert.equal(w.head().sha, head, "nothing is written to the branch");
    w.clock += MIN;
    w.closePull(1);
    await w.kick("pull", "1", "pull_request.closed");
    w.clock += MIN;
    await w.kick();
    assert.equal(w.doc("one").currentVersion, "v2");
    assert.ok(versionOf(w, "one", "v2").files.includes(page), "GitHub's page is in the next version");
    assert.deepEqual([stateOf(w, "one")[0], w.item("one").pr, docIds(w)], ["synced", undefined, ["one"]]);
  });
}

for (const [label, files, theirs] of [
  ["its page twinned", { "docs/guide/index.md": "# Guide\n", "docs/guide/Index.md": "# Other\n", "docs/guide/shot.png": PNG }, "docs/guide/Index.md"],
  ["its picture twinned", { "docs/guide/index.md": "# Guide\n", "docs/guide/shot.png": PNG, "docs/guide/SHOT.png": Buffer.from("another picture") }, "docs/guide/SHOT.png"],
  ["its page alone", { "docs/guide/Index.md": "# Guide\n", "docs/guide/shot.png": PNG }, "docs/guide/Index.md"],
]) {
  test(`a document made after connecting meets its own copy with ${label} in another letter case: held taken-on-github naming GitHub's spelling, never adopted, nothing written, pass after pass (ruling 5a-R39)`, async () => {
    const w = world();
    w.publish("guide", "hb", { title: "Guide", ...bundle("# Guide\n") });
    w.push(files);
    const head = w.head().sha;
    const github = w.files();
    const waits = [{ state: "refused", reason: "taken-in-bikeshed", path: "docs/guide", detail: ["guide.md"], folder: "hb" }];
    await w.pass();
    assert.deepEqual(pages(w), waits, "never joined to it, from the first pass");
    for (let i = 0; i < 3; i++) {
      w.clock += MIN;
      await w.kick();
    }
    assert.deepEqual(stateOf(w, "guide"), ["held", "taken-on-github", "docs/guide"]);
    assert.deepEqual(w.doc("guide").sync.detail, [theirs]);
    assert.deepEqual(Object.keys(w.item("guide")?.paths ?? {}), [], "never adopted");
    assert.deepEqual([w.doc("guide").currentVersion, w.head().sha, w.files()], ["v1", head, github], "nothing written on either side");
    assert.deepEqual([docIds(w), (w.gh.state.pulls[101] ?? []).length], [["guide"], 0]);
    assert.deepEqual(pages(w), waits, "GitHub's pages there wait, never joined to it");
  });
}

test("a bundle renamed in Bikeshed, and a new one given its old name in the same pass: the new one goes where the old one was, whose pages are its record's, never in the new one's way (ruling 5a-R37)", async () => {
  const w = world();
  w.publish("old", "hb", { title: "Guide", ...bundle("# Old guide\n", PNG, { "notes.md": "# Notes\n" }) });
  await w.pass();
  assert.deepEqual(stateOf(w, "old"), ["synced", undefined, "docs/guide"]);
  w.doc("old").fileName = "manual.md";
  w.publish("new", "hb", { title: "Guide", ...bundle("# New guide\n") });
  w.doc("new").fileName = "guide.md";
  w.clock += MIN;
  await w.kick();
  // The old notes.md is no page of GitHub's in the new one's directory: the old record's, which moves it.
  assert.deepEqual([stateOf(w, "old"), stateOf(w, "new")], [["synced", undefined, "docs/manual"], ["synced", undefined, "docs/guide"]]);
  assert.deepEqual(Object.keys(w.files()).filter((p) => p.startsWith("docs/")).sort(), ["docs/guide/index.md", "docs/guide/shot.png", "docs/manual/index.md", "docs/manual/notes.md", "docs/manual/shot.png"]);
  assert.equal(w.files()["docs/guide/index.md"], "# New guide\n");
  assert.deepEqual([pages(w), (w.gh.state.pulls[101] ?? []).length], [[], 0]);
});

test("a folder renamed in Bikeshed, and a new bundle given its old name whose own copy GitHub holds beside the folder's page still there: the send and ingest read the page as its record's, so the bundle is adopted in one pass, no hold and no page entry (rulings 5a-R37, 5a-R39)", async () => {
  // Both read the directory beside what the records account for, one set (send.ts `ownedByRecords`): Y's page is its record's until
  // the send moves it, never a page of GitHub's that the bundle doesn't write.
  const w = world();
  w.publish("y", "guides", { title: "Y", ...md("# Y\n") });
  await w.pass();
  assert.deepEqual(stateOf(w, "y"), ["synced", undefined, "docs/Guides/y.md"]);
  w.store.get("folders/guides").name = "Manual";
  w.publish("x", "hb", { title: "Guides", ...bundle("# Guides\n") });
  w.doc("x").fileName = "Guides.md";
  w.push({ "docs/Guides/index.md": "# Guides\n", "docs/Guides/shot.png": PNG });
  const head = w.head().sha;
  w.clock += MIN;
  await w.kick();
  assert.deepEqual([stateOf(w, "x"), stateOf(w, "y")], [["synced", undefined, "docs/Guides"], ["synced", undefined, "docs/Manual/y.md"]]);
  assert.deepEqual(w.mapping("hb").attention ?? [], [], "no hold, and no page entry, from the first pass");
  assert.deepEqual(Object.keys(w.item("x").paths).sort(), ["docs/Guides/index.md", "docs/Guides/shot.png"], "adopted where GitHub has it");
  assert.notEqual(w.head().sha, head, "the page moved");
  assert.deepEqual(Object.keys(w.files()).filter((p) => p.startsWith("docs/")).sort(), ["docs/Guides/index.md", "docs/Guides/shot.png", "docs/Manual/y.md"]);
});

for (const [label, y, ypath, d, own, to] of [
  ["an HTML bundle's, as another page", { title: "Y", files: { "index.html": "<!doctype html><title>Y</title><p>Y</p>\n" }, format: "html", entry: "index.html" }, "docs/y.html", { title: "Site", files: { "index.html": "<!doctype html><title>Site</title><p>Site</p>\n", "style.css": "p {}\n" }, format: "html", entry: "index.html" }, { "docs/site/index.html": "<!doctype html><title>Site</title><p>Site</p>\n", "docs/site/style.css": "p {}\n" }, "docs/site/about.html"],
  ["a Markdown bundle's, as its AGENTS.md", { title: "Y", ...md("# Y\n") }, "docs/y.md", { title: "Guide", ...bundle("# Guide\n") }, { "docs/guide/index.md": "# Guide\n", "docs/guide/shot.png": PNG }, "docs/guide/AGENTS.md"],
  ["a Markdown bundle's, as a page no bundle holds", { title: "Y", ...md("# Y\n") }, "docs/y.md", { title: "Guide", ...bundle("# Guide\n") }, { "docs/guide/index.md": "# Guide\n", "docs/guide/shot.png": PNG }, "docs/guide/notes.md"],
]) {
  test(`a page GitHub renamed into a never-sent directory document's directory stays the renamed document's: no pull request takes it, nothing goes to the Trash, ${label} (rulings 5a-R36, 5a-R38)`, async () => {
    // Y's record keeps GitHub's place (`moved`) while Bikeshed can't follow it there, D's name holding the directory: the page is
    // Y's, waiting, so it is in D's way (send.ts `ownedByRecords`), never a file more of D's that a pull request would take.
    const w = world();
    w.publish("y", "hb", y);
    await w.pass();
    const text = w.files()[ypath];
    w.publish("d", "hb", d);
    w.push({ ...own, [ypath]: null, [to]: text }, { renames: { [ypath]: to } });
    const head = w.head().sha;
    const github = w.files();
    const dir = to.slice(0, to.lastIndexOf("/"));
    for (let i = 0; i < 4; i++) {
      w.clock += MIN;
      await w.kick();
      assert.deepEqual([stateOf(w, "y"), w.item("y").moved, !!w.doc("y").trashed], [["held", "move-refused-on-github", ypath], to, false], `pass ${i + 1}: Y waits, in no Trash`);
      assert.deepEqual([stateOf(w, "d"), w.doc("d").sync.detail], [["held", "taken-on-github", dir], [to]], `pass ${i + 1}: D waits, naming Y's page`);
      assert.deepEqual([(w.gh.state.pulls[101] ?? []).length, w.head().sha, w.files()], [0, head, github], `pass ${i + 1}: no pull request, nothing written`);
      assert.deepEqual([w.doc("d").currentVersion, w.doc("y").currentVersion, docIds(w)], ["v1", "v1", ["d", "y"]], `pass ${i + 1}: nothing taken in`);
    }
  });
}

for (const to of ["docs/guide/AGENTS.md", "docs/guide/notes.md"]) {
  for (const end of ["merged", "closed"]) {
    test(`a page GitHub renames into a never-sent document's directory after its taken pull request opened stays the renamed document's, as in one push: held, never the Trash, and no pull request takes it, as ${to.slice("docs/guide/".length)}, the first ${end} (ruling 5a-R42)`, async () => {
      // Guide's pull request opened first (GitHub's more.png is a file more), so a record of its alone names guide's directory. Y's
      // rename into it is Y's rename, which Bikeshed can't follow beside Guide's name: Y waits with GitHub's place kept, the page in
      // Guide's way, and Guide's pull request carries on until it ends, let go of then, the page none of Guide's.
      const w = world();
      w.publish("y", "hb", { title: "Y", ...md("# Y\n") });
      await w.pass();
      const text = w.files()["docs/y.md"];
      w.publish("guide", "hb", { title: "Guide", ...bundle("# Guide\n") });
      w.push({ "docs/guide/index.md": "# Guide\n", "docs/guide/shot.png": PNG, "docs/guide/more.png": Buffer.concat([PNG, Buffer.from([3])]) });
      w.clock += MIN;
      await w.kick();
      assert.deepEqual([w.item("guide").pr.kind, w.item("guide").pr.number, w.item("guide").path], ["taken", 1, "docs/guide"]);
      w.push({ "docs/y.md": null, [to]: text }, { renames: { "docs/y.md": to } });
      const yHolds = () => assert.deepEqual([stateOf(w, "y"), w.item("y")?.moved, !!w.doc("y").trashed, Object.keys(w.item("y")?.paths ?? {})], [["held", "move-refused-on-github", "docs/y.md"], to, false, ["docs/y.md"]], "Y waits, GitHub's place kept, never the Trash");
      for (let i = 0; i < 2; i++) {
        w.clock += MIN;
        await w.kick();
        yHolds();
        assert.deepEqual([stateOf(w, "guide"), w.doc("guide").sync.pr, (w.gh.state.pulls[101] ?? []).map((p) => [p.number, p.state])], [["conflict", "taken-on-github", "docs/guide"], 1, [[1, "open"]]], "Guide's pull request carries on");
      }
      if (end === "merged") w.gh.mergePull(101, 1, { method: "merge" });
      else w.closePull(1);
      for (let i = 0; i < 3; i++) {
        w.clock += 3 * MIN;
        await w.kick();
      }
      yHolds();
      assert.deepEqual([stateOf(w, "guide"), w.doc("guide").sync.detail, w.doc("guide").currentVersion], [["held", "taken-on-github", "docs/guide"], [to], "v1"], "Guide waits, naming Y's page, nothing taken in");
      assert.deepEqual([(w.gh.state.pulls[101] ?? []).map((p) => [p.number, p.state]), w.files()[to], docIds(w)], [[[1, "closed"]], text, ["guide", "y"]], "no pull request takes the page, which stays on GitHub");
    });
  }
}

test("a bundle at the directory a never-sent single-page document would take only as a directory is in its way, never its (ruling 5a-R31)", async () => {
  // Plan is one file, plan.md: GitHub's plan/ is not where it goes, so it is no part of it, and waits as any name in its way does.
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.push({ "docs/plan/index.md": "# Plan\n", "docs/plan/shot.png": PNG });
  await w.pass();
  assert.deepEqual(docIds(w), ["plan"], "nothing came in beside it");
  assert.deepEqual(pages(w), [{ state: "refused", reason: "taken-in-bikeshed", path: "docs/plan", detail: ["plan.md"], folder: "hb" }]);
  assert.equal((w.gh.state.pulls[101] ?? []).length, 0);
});

test("a bundle at exactly the directory of a never-sent document the send won't carry waits taken-in-bikeshed, as a page does (rulings 5a-R20, 5a-R31)", async () => {
  // Refused for a credential in its AGENTS.md before GitHub had the directory: GitHub's bundle is no pull request's.
  const w = world();
  w.publish("guide", "hb", { title: "Guide", ...bundle("# Guide\n", PNG, { "AGENTS.md": `Deploy with ${token()}\n` }) });
  await w.pass();
  assert.deepEqual(stateOf(w, "guide"), ["refused", "credential", "docs/guide"]);
  w.push({ "docs/guide/index.md": "# Guide\n", "docs/guide/shot.png": PNG });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(docIds(w), ["guide"], "nothing came in over it");
  assert.deepEqual(pages(w), [{ state: "refused", reason: "taken-in-bikeshed", path: "docs/guide", detail: ["guide.md"], folder: "hb" }]);
  assert.deepEqual(stateOf(w, "guide"), ["refused", "credential", "docs/guide"]);
  assert.equal((w.gh.state.pulls[101] ?? []).length, 0);
});

test("a new file whose name a Bikeshed document holds in another case waits on both sides, and renaming the Bikeshed document lets both through", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan, in Bikeshed\n") });
  w.doc("plan").fileName = "plan.md";
  w.push({ "docs/Plan.md": "# Plan, on GitHub\n" });
  await w.pass();
  assert.deepEqual(docIds(w), ["plan"], "nothing came in over it");
  assert.deepEqual(pages(w), [{ state: "refused", reason: "taken-in-bikeshed", path: "docs/Plan.md", detail: ["plan.md"], folder: "hb" }]);
  assert.deepEqual(stateOf(w, "plan"), ["held", "taken-on-github", "docs/plan.md"], "and Bikeshed's waits too");
  assert.equal(w.files()["docs/Plan.md"], "# Plan, on GitHub\n", "neither overwrites the other");
  assert.deepEqual(gitWrites(w), []);
  // Renamed in Bikeshed: both go through.
  w.doc("plan").fileName = "plan-b.md";
  w.clock += MIN;
  await w.pass();
  const made = madeSince(w, ["plan"]);
  assert.equal(made.length, 1);
  assert.deepEqual([w.doc(made[0]).fileName, stateOf(w, made[0])], ["Plan.md", ["synced", undefined, "docs/Plan.md"]]);
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/plan-b.md"]);
  assert.equal(w.files()["docs/Plan.md"], "# Plan, on GitHub\n");
  assert.equal(w.files()["docs/plan-b.md"], "# Plan, in Bikeshed\n");
  assert.deepEqual(pages(w), []);
});

test("GitHub's Plan.md and plan.md: one comes in, the other names it, and says so the same way on the next pass", async () => {
  const w = world();
  w.push({ "docs/Plan.md": "# Plan, upper\n", "docs/plan.md": "# Plan, lower\n" });
  await w.pass();
  const made = docIds(w);
  assert.equal(made.length, 1);
  assert.equal(w.doc(made[0]).fileName, "Plan.md", "the first in code-unit order");
  // Plan.md is a document now, and plan.md waits for it, as the next pass finds it: it never reads one way and then the other.
  assert.deepEqual(pages(w), [{ state: "refused", reason: "taken-in-bikeshed", path: "docs/plan.md", detail: ["Plan.md"], folder: "hb" }]);
  const was = snapshot(w);
  w.clock += MIN;
  w.gh.requests.length = 0;
  await w.pass();
  assert.equal(snapshot(w), was, "the next pass writes nothing");
  assert.deepEqual(gitWrites(w), []);
  // While the first doesn't come in, the second names it on GitHub.
  const v = world();
  v.push({ "docs/Plan.md": "version https://git-lfs.github.com/spec/v1\noid sha256:00\nsize 1\n", "docs/plan.md": "# Plan, lower\n" });
  await v.pass();
  assert.deepEqual(docIds(v), []);
  assert.deepEqual(pages(v), [
    { state: "refused", reason: "lfs-on-github", path: "docs/Plan.md", detail: ["docs/Plan.md"], folder: "hb" },
    { state: "refused", reason: "name-clash-on-github", path: "docs/plan.md", detail: ["docs/Plan.md"], folder: "hb" },
  ]);
});

/** Ana, acting in Bikeshed's own windows. */
const anas = (w) => ({ db: w.db, caller: { uid: "u-ana", emailLower: "ana@example.com", channel: "web" }, actor: { uid: "u-ana", email: "ana@example.com", channel: "web" } });

test("a page in another letter case beside the place a record keeps for GitHub's rename waits, and the document it keeps stays out of the Trash", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  // Ana moves it into Guides in Bikeshed while GitHub moves its file elsewhere: it waits, its record keeping GitHub's place.
  await w.run(() => require("../lib/lib/management.js").moveDocument(anas(w), "plan", "guides"));
  w.push({ "docs/plan.md": null, "docs/other/plan.md": "# Plan\n" }, { renames: { "docs/plan.md": "docs/other/plan.md" } });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "plan").slice(0, 2), ["held", "changed-on-github"]);
  assert.equal(w.item("plan").moved, "docs/other/plan.md");
  // GitHub has a page beside that place, in another letter case: in a clone, both are one file.
  w.push({ "docs/other/Plan.md": "# Another plan\n" });
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.pass();
  }
  assert.deepEqual(docIds(w), ["plan"], "nothing came in beside it");
  assert.deepEqual(pages(w), [{ state: "refused", reason: "taken-in-bikeshed", path: "docs/other/Plan.md", detail: ["plan.md"], folder: "hb" }]);
  assert.equal(w.doc("plan").trashed, undefined, "and the document whose rename waits never reads as removed");
  assert.deepEqual(stateOf(w, "plan").slice(0, 2), ["held", "changed-on-github"]);
  assert.equal(w.item("plan").moved, "docs/other/plan.md");
  assert.equal(w.files()["docs/other/plan.md"], "# Plan\n");
  assert.equal(w.files()["docs/other/Plan.md"], "# Another plan\n");
});

test("a page in another letter case beside one a document in the Trash keeps on GitHub waits, and comes in once the Trash lets it go (ruling R69)", async () => {
  const w = world();
  w.publish("b", "hb", { title: "B", ...md("# B\n") });
  await w.pass();
  // GitHub changes it, then Ana puts it in the Trash: GitHub's change is a conflict, so its file and record stay.
  w.push({ "docs/b.md": "# B, edited on GitHub\n" });
  await w.run(() => require("../lib/lib/trash.js").trashDocument(anas(w), "b"));
  w.push({ "docs/B.md": "# Big B\n" });
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.pass();
  }
  assert.equal(w.item("b").path, "docs/b.md", "the Trash keeps GitHub's change");
  assert.deepEqual(docIds(w), ["b"], "nothing came in beside it");
  assert.deepEqual(pages(w), [{ state: "refused", reason: "taken-in-bikeshed", path: "docs/B.md", detail: ["b.md"], folder: "hb" }]);
  // GitHub removes its own: the Trash lets the record go, and the page beside it comes in.
  w.push({ "docs/b.md": null });
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.pass();
  }
  assert.equal(w.item("b"), undefined);
  const made = madeSince(w, ["b"]);
  assert.equal(made.length, 1);
  assert.deepEqual(stateOf(w, made[0]), ["synced", undefined, "docs/B.md"]);
  assert.deepEqual(pages(w), []);
});

// --- How much a loop takes -----------------------------------------------------------------

/** The mapping's `arriving` each time the mapping is written, with how many documents there were then. */
function watchArriving(w, root = "hb") {
  const seen = [];
  const own = w.store.set;
  w.store.set = function (key, value) {
    const out = own.call(w.store, key, value);
    if (key === `${CONN}/mappings/${root}`) seen.push([value?.arriving, docIds(w).length]);
    return out;
  };
  return { seen, stop: () => (w.store.set = own) };
}

test("a loop brings in at most 100 documents, arriving counts the rest, and they come in next loop", async () => {
  const w = world();
  const many = Object.fromEntries(Array.from({ length: 105 }, (_, n) => [`docs/p${String(n).padStart(3, "0")}.md`, `# P${n}\n`]));
  w.push(many);
  const watch = watchArriving(w);
  const { loops } = await w.pass();
  watch.stop();
  assert.ok(watch.seen.some(([arriving, docs]) => arriving === 5 && docs === 100), `arriving 5 once 100 came in: ${JSON.stringify(watch.seen)}`);
  assert.ok(loops >= 2, `another loop took the rest: ${loops}`);
  assert.equal(docIds(w).length, 105);
  assert.equal(w.mapping("hb").arriving, undefined, "deleted at 0");
});

test("a loop brings in at most 200 MiB, by the sizes GitHub lists, the first however large", async () => {
  const w = world();
  // Pages GitHub lists a MiB inside the most Bikeshed syncs of a file that isn't a picture, a film or a recording, one more than
  // 200 MiB holds.
  const size = Math.min(MAX_FILE_BYTES, MAX_BUNDLE_BYTES) - MiB;
  const fit = Math.floor((200 * MiB) / size);
  const names = Array.from({ length: fit + 1 }, (_, n) => `docs/big${String(n).padStart(3, "0")}.md`);
  w.push(Object.fromEntries(names.map((p, n) => [p, `# Big ${n}\n`])), { sizes: Object.fromEntries(names.map((p) => [p, size])) });
  const watch = watchArriving(w);
  await w.pass();
  watch.stop();
  assert.ok(watch.seen.some(([arriving, docs]) => arriving === 1 && docs === fit), `${fit} × ${(size / MiB).toFixed(1)} MiB, then the next waits: ${JSON.stringify(watch.seen)}`);
  assert.equal(docIds(w).length, fit + 1);
  assert.equal(w.mapping("hb").arriving, undefined);
});

/** A blob read answered as a timeout is, every time: the client's own error for it. */
const timesOut = () => {
  const e = new Error("The operation was aborted due to timeout");
  e.name = "TimeoutError";
  throw e;
};

test("a blob that can't be had is not synced unreadable-on-github and not read again within the hour", async () => {
  const w = world();
  w.push({ "docs/slow.md": "# Slow\n" });
  const failedAt = w.clock;
  let reads = 0;
  w.tap({ before: (req, path) => (req.method === "GET" && path.includes("/git/blobs/") ? (reads++, timesOut()) : undefined) });
  await w.pass();
  assert.equal(reads, 3, "asked three times");
  assert.deepEqual(docIds(w), []);
  assert.deepEqual(items(w), []);
  assert.deepEqual(pages(w), [{ state: "held", reason: "unreadable-on-github", path: "docs/slow.md", detail: ["docs/slow.md"], folder: "hb" }]);
  assert.deepEqual(w.conn().unreadable, { [`blob:${gitSha("# Slow\n")}`]: failedAt });
  w.tap({ before: (req, path) => { if (req.method === "GET" && path.includes("/git/blobs/")) reads++; } });
  w.clock = failedAt + UNREADABLE_SKIP_MS - 1;
  await w.pass();
  assert.equal(reads, 3, "not asked within the hour");
  assert.deepEqual(pages(w).map((p) => p.reason), ["unreadable-on-github"]);
  w.clock = failedAt + UNREADABLE_SKIP_MS;
  await w.pass();
  assert.equal(reads, 4, "asked again once the hour is over");
  assert.deepEqual(docIds(w), ["slow"]);
  assert.deepEqual(pages(w), []);
});

// --- When new files come in ------------------------------------------------------------------

test("new files wait while the mapping has changes to make to what it syncs", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  w.clock += MIN;
  w.push({ "docs/plan.md": "# Plan, edited\n", "docs/new.md": "# New\n" });
  w.gh.requests.length = 0;
  const order = [];
  const own = w.store.set;
  w.store.set = function (key, value) {
    if (key === "docs/plan/versions/v2" || key === "docs/new/versions/v1") order.push(key);
    return own.call(w.store, key, value);
  };
  const { loops } = await w.pass();
  w.store.set = own;
  assert.deepEqual(order, ["docs/plan/versions/v2", "docs/new/versions/v1"], "the edit first, then the new file");
  assert.ok(loops >= 2, `in a loop of its own: ${loops}`);
  assert.deepEqual(stateOf(w, "new"), ["synced", undefined, "docs/new.md"]);
  assert.deepEqual(gitWrites(w), []);
});

test("new files wait, and the pass ends, while a change the plan can't make yet stands", { timeout: 60_000 }, async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  await w.pass();
  w.clock += MIN;
  w.push({ "docs/plan.md": null, "docs/new.md": "# New\n" });
  // The Trash refuses GitHub's removal every time it is asked, as one that finds Bikeshed's change would.
  const trash = require("../lib/lib/trash.js");
  const { ManagementError } = require("../lib/lib/management.js");
  const real = trash.trashDocument;
  trash.trashDocument = async () => {
    throw new ManagementError(409, "it changed in Bikeshed since this pass read it");
  };
  let loops;
  try {
    ({ loops } = await w.pass());
  } finally {
    trash.trashDocument = real;
  }
  assert.ok(loops <= 2, `one more loop for the new files, and no more: ${loops}`);
  assert.equal(w.doc("plan").trashed, undefined);
  assert.equal(w.doc("new"), undefined, "the new file waits for what the folder syncs to settle");
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("plan").trashed?.by, "u-ana");
  assert.deepEqual(stateOf(w, "new"), ["synced", undefined, "docs/new.md"]);
});

test("a change ingest holds is a hold: new files come in beside it", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  w.clock += MIN;
  w.push({ "docs/plan.md": "# Plan, edited\n", "docs/new.md": "# New\n" });
  // GitHub never serves the edit in time, so the edit waits, unreadable; the new file it serves.
  const stuck = gitSha("# Plan, edited\n");
  w.tap({ before: (req, path) => (req.method === "GET" && path.endsWith(`/git/blobs/${stuck}`) ? timesOut() : undefined) });
  await w.pass();
  assert.deepEqual(stateOf(w, "plan").slice(0, 2), ["held", "unreadable-on-github"]);
  assert.deepEqual(stateOf(w, "new"), ["synced", undefined, "docs/new.md"]);
});

test("a paused mapping brings in nothing", async () => {
  const w = world();
  Object.assign(w.mapping("hb"), { state: "paused", reason: "by-owner" });
  w.push({ "docs/new.md": "# New\n" });
  await w.pass();
  assert.deepEqual(docIds(w), []);
  assert.deepEqual(items(w), []);
  assert.equal(w.mapping("hb").arriving, undefined);
  Object.assign(w.mapping("hb"), { state: "connected" });
  delete w.mapping("hb").reason;
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(docIds(w), ["new"]);
});

test("a rename GitHub made isn't brought in again at its new path", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  w.clock += MIN;
  w.push({ "docs/plan.md": null, "docs/plan-renamed.md": "# Plan\n" }, { renames: { "docs/plan.md": "docs/plan-renamed.md" } });
  await w.pass();
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(docIds(w), ["plan"], "no second document");
  assert.equal(w.doc("plan").fileName, "plan-renamed.md");
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/plan-renamed.md"]);
  assert.deepEqual(pages(w), [], "nor is its new place said not to come in");
});

test("a move waiting for its owner isn't brought in at GitHub's place", async () => {
  const w = world();
  // Ben's document in Ana's folder, which Ana edits: only Ben can move it.
  w.publish("bd", "hb", { title: "Bd", by: "ben", ...md("# Bd\n") });
  const bd = w.doc("bd");
  Object.assign(bd, { editors: ["ana@example.com"], members: [...bd.members, "ana@example.com"], editorMembers: [...bd.editorMembers, "ana@example.com"], suggesterMembers: [...bd.suggesterMembers, "ana@example.com"] });
  await w.pass();
  w.clock += MIN;
  w.push({ "docs/bd.md": null, "docs/sub/bd.md": "# Bd\n" }, { renames: { "docs/bd.md": "docs/sub/bd.md" } });
  await w.pass();
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(docIds(w), ["bd"]);
  assert.deepEqual(stateOf(w, "bd"), ["held", "moved-on-github", "docs/bd.md"]);
  assert.deepEqual(folders(w, "sub"), [], "no folder made for it");
  assert.deepEqual(pages(w), []);
});

test("nobody is emailed", async () => {
  const w = world();
  w.push({ "docs/a.md": "# A\n", "docs/team/b.md": "# B\n" });
  const sent = [];
  const info = console.info;
  console.info = (line, ...rest) => {
    if (/^\[email\]/.test(String(line))) sent.push(String(line));
    else info(line, ...rest);
  };
  try {
    await w.pass();
  } finally {
    console.info = info;
  }
  assert.equal(docIds(w).length, 2);
  assert.deepEqual(sent, []);
});

// --- Every page is accounted for --------------------------------------------------------------

/** Whether a page is accounted for: a document's file, inside one's directory, at or beneath a page that isn't synced, or ignored. */
function unaccounted(w, root, mappingPath, ignored = () => false) {
  const records = w.items().map((k) => w.store.get(k)).filter((r) => r.root === root && r.paths);
  const notSynced = pages(w, root).map((p) => p.path);
  const out = [];
  for (const p of Object.keys(w.files())) {
    if (!p.startsWith(`${mappingPath}/`) || !/\.(md|markdown|html|htm)$/i.test(p)) continue;
    const inDoc = records.some((r) => Object.hasOwn(r.paths, p) || (r.path && p.startsWith(`${r.path}/`)));
    const notSyncedHere = notSynced.some((n) => p === n || p.startsWith(`${n}/`));
    if (!inDoc && !notSyncedHere && !ignored(p)) out.push(p);
  }
  return out;
}

test("every page under the mapping is a document, inside one, not synced, ignored or arriving", async () => {
  const w = world();
  w.publish("taken", "hb", { title: "Taken", ...md("# Taken, in Bikeshed\n") });
  w.doc("taken").fileName = "guide.md";
  w.push({
    ".bikeshedignore": "docs/drafts/\n",
    "docs/README.md": "# Read me\n",
    "docs/a.md": "# A\n",
    "docs/A.MD": "# A, twin\n",
    "docs/guide/index.md": "# Guide, on GitHub\n",
    "docs/guide/AGENTS.md": "Guide rules.\n",
    "docs/site/index.html": "<!doctype html><html><body>Site</body></html>\n",
    "docs/site/about.html": "<!doctype html><html><body>About</body></html>\n",
    "docs/handbook/index.md": "# Handbook\n",
    "docs/handbook/one.md": "# One\n",
    "docs/handbook/two/index.md": "# Two\n",
    "docs/handbook/two/img/x.png": PNG,
    "docs/keys/CLAUDE.md": `# Claude\n\nDeploy with ${token()}\n`,
    "docs/drafts/wip.md": "# Work in progress\n",
    "docs/deep/er/still.md": "# Still\n",
  });
  for (let i = 0; i < 3; i++) {
    await w.pass();
    w.clock += MIN;
  }
  assert.equal(w.mapping("hb").arriving, undefined, "nothing left arriving");
  assert.deepEqual(unaccounted(w, "hb", "docs", (p) => p.startsWith("docs/drafts/")), []);
  assert.deepEqual(pages(w).map((p) => `${p.reason} ${p.path}`), ["taken-in-bikeshed docs/a.md", "taken-in-bikeshed docs/guide", "credential-on-github docs/keys/CLAUDE.md"]);
});

// --- A loose page brings what it shows (lib/github/shown.ts) ------------------------------------

/** The files a version holds, by path, and what one holds at a path. */
const filesOf = (w, id, v) => [...versionOf(w, id, v).files].sort();
const textOf = (w, id, v, rel) => bytesOf(w, id, v, rel)?.toString("utf8");
/** The pass after: nothing written to GitHub, nothing changed in Bikeshed, the branch as it was. */
async function writesNothing(w, label = "the next pass writes nothing") {
  const head = w.head().sha;
  const was = snapshot(w);
  const branch = w.files();
  w.gh.requests.length = 0;
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(gitWrites(w), [], `${label}: no write to GitHub`);
  assert.equal(w.head().sha, head, label);
  assert.equal(snapshot(w), was, `${label}: nothing changed in Bikeshed`);
  assert.deepEqual(w.files(), branch, label);
}

test("travel.md showing ../img/map.png comes in with the image beside it in its version, and shows it", async () => {
  const w = world();
  const text = "# Travel\n\n![Map](../img/map.png)\n";
  w.push({ "docs/policies/travel.md": text, "docs/img/map.png": PNG });
  await w.pass();
  const d = w.doc("travel");
  assert.deepEqual([d.fileName, d.title], ["travel.md", "Travel"]);
  assert.deepEqual(stateOf(w, "travel"), ["synced", undefined, "docs/policies/travel.md"]);
  const v1 = versionOf(w, "travel", "v1");
  assert.deepEqual([v1.sourceEntry, v1.entry], ["policies/travel.md", "policies/travel.html"], "the page at its own path below the directory it and its image share");
  assert.deepEqual(filesOf(w, "travel", "v1"), ["img/map.png", "policies/travel.html", "policies/travel.md"]);
  assert.deepEqual(bytesOf(w, "travel", "v1", "img/map.png"), PNG, "GitHub's exact bytes, beside it as on GitHub");
  assert.equal(textOf(w, "travel", "v1", "policies/travel.md"), text, "no byte rewritten");
  assert.match(textOf(w, "travel", "v1", "policies/travel.html"), /src="\.\.\/img\/map\.png"/, "and its rendering shows it from where it is");
  const rec = w.item("travel");
  assert.deepEqual([rec.path, rec.paths, rec.shown], ["docs/policies/travel.md", { "docs/img/map.png": gitSha(PNG), "docs/policies/travel.md": gitSha(text) }, { base: "docs", copies: {} }]);
  assert.equal(d.sync.base, "docs", "and so does its marker, above the page's own directory (ruling 4b-R47)");
  assert.deepEqual(gitWrites(w), []);
  await writesNothing(w);
});

test("pricing.html brings its stylesheet, script, image, and the fonts its stylesheet shows", async () => {
  const w = world();
  const page = '<!doctype html><html><head><title>Pricing</title><link rel="stylesheet" href="css/site.css"><script src="js/app.js"></script></head><body><img src="img/plan.png"></body></html>\n';
  const css = '@font-face { font-family: X; src: url(../fonts/x.woff2) format("woff2"); }\nbody { background: url("../img/bg.png") }\n';
  w.push({
    "docs/pricing.html": page,
    "docs/css/site.css": css,
    "docs/js/app.js": "console.log(1);\n",
    "docs/img/plan.png": PNG,
    "docs/img/bg.png": Buffer.concat([PNG, Buffer.from([1])]),
    "docs/fonts/x.woff2": Buffer.from("wOF2 x"),
    "docs/fonts/unused.woff2": Buffer.from("wOF2 unused"),
  });
  await w.pass();
  assert.deepEqual(stateOf(w, "pricing"), ["synced", undefined, "docs/pricing.html"]);
  assert.deepEqual(filesOf(w, "pricing", "v1"), ["css/site.css", "fonts/x.woff2", "img/bg.png", "img/plan.png", "index.html", "js/app.js"], "a font nothing shows stays on GitHub alone");
  assert.equal(textOf(w, "pricing", "v1", "css/site.css"), css);
  const rec = w.item("pricing");
  assert.deepEqual(Object.keys(rec.paths).sort(), ["docs/css/site.css", "docs/fonts/x.woff2", "docs/img/bg.png", "docs/img/plan.png", "docs/js/app.js", "docs/pricing.html"]);
  assert.deepEqual(rec.shown, { base: "docs", copies: {} });
  await writesNothing(w);
});

test("a reference outside the mapping, to a page, into a bundle, or a data: URL brings nothing, at the pass too", async () => {
  const w = world();
  w.push({
    "docs/travel.md": "# Travel\n\n![a](../other/x.png)\n![b](about.md)\n![c](guide/c.png)\n![d](data:image/png;base64,iVBORw0KGgo=)\n![e](https://x.example/e.png)\n",
    "other/x.png": PNG,
    "docs/about.md": "# About\n",
    "docs/guide/index.md": "# Guide\n\n![c](c.png)\n",
    "docs/guide/c.png": PNG,
  });
  await w.pass();
  assert.deepEqual(filesOf(w, "travel", "v1"), ["index.html", "index.md"]);
  assert.deepEqual([Object.keys(w.item("travel").paths), w.item("travel").shown], [["docs/travel.md"], { base: "docs", copies: {} }]);
  assert.deepEqual(filesOf(w, "guide", "v1"), ["c.png", "index.html", "index.md"], "the bundle keeps its own picture");
  assert.equal(w.doc("about").fileName, "about.md", "a page it links to is a document of its own");
  await writesNothing(w);
});

/** Two pages that show one picture, as GitHub has them: alpha first by path. */
const SHARED = { "docs/alpha.md": "# Alpha\n\n![Map](img/map.png)\n", "docs/beta.md": "# Beta\n\n![Map](img/map.png)\n", "docs/img/map.png": PNG };

test("two pages arriving in one pass that show one new file: exactly one writes it, the first by path, and the other holds a copy", async () => {
  const w = world();
  w.push(SHARED);
  const written = [];
  const set = w.store.set;
  w.store.set = function (key, value) {
    if (key === `${CONN}/items/beta`) written.push(value.reserved ? "reserved" : "agreed");
    return set.call(w.store, key, value);
  };
  await w.pass();
  w.store.set = set;
  assert.deepEqual(written, ["reserved", "agreed"], "agreed with its copy keyed as the send keys it: the same pass's send writes no record");
  for (const id of ["alpha", "beta"]) {
    assert.deepEqual(filesOf(w, id, "v1"), ["img/map.png", "index.html", "index.md"], `${id} shows it`);
    assert.deepEqual(bytesOf(w, id, "v1", "img/map.png"), PNG, id);
    assert.deepEqual(stateOf(w, id), ["synced", undefined, `docs/${id}.md`], id);
  }
  assert.deepEqual(w.item("alpha").paths, { "docs/alpha.md": gitSha(SHARED["docs/alpha.md"]), "docs/img/map.png": gitSha(PNG) });
  assert.deepEqual(w.item("alpha").shown, { base: "docs", copies: {} });
  assert.deepEqual(w.item("beta").paths, { "docs/beta.md": gitSha(SHARED["docs/beta.md"]) });
  assert.deepEqual(w.item("beta").shown, { base: "docs", copies: { "docs/img/map.png": gitSha(PNG) } });
  assert.deepEqual(gitWrites(w), []);
});

test("the next pass writes nothing, with a page's shown files and another page's copy of one of them", async () => {
  const w = world();
  w.push({ ...SHARED, "docs/gamma.html": '<!doctype html><title>Gamma</title><link rel="stylesheet" href="css/g.css"><img src="img/map.png">\n', "docs/css/g.css": "body { background: url(../img/bg.png) }\n", "docs/img/bg.png": Buffer.from("bg") });
  await w.pass();
  assert.deepEqual(Object.keys(w.item("gamma").paths).sort(), ["docs/css/g.css", "docs/gamma.html", "docs/img/bg.png"]);
  assert.deepEqual(w.item("gamma").shown.copies, { "docs/img/map.png": gitSha(PNG) });
  for (const id of ["alpha", "beta", "gamma"]) assert.equal(stateOf(w, id)[0], "synced", id);
  await writesNothing(w);
  await writesNothing(w, "nor the one after");
});

// --- What a loose page carries, by the sizes GitHub lists (ruling 4b-R34) ----------------------------

/** Each blob GitHub was asked for, by its SHA. */
const blobReads = (w) => w.gh.requests.filter((r) => r.method === "GET" && r.path.includes("/git/blobs/")).map((r) => r.path.slice(r.path.lastIndexOf("/") + 1));

test("a file that would take a loose page's version past what a version holds, by the size GitHub lists, is never read, and the rest still comes in", async () => {
  const w = world();
  // Films a MiB inside the most Bikeshed syncs, one more than the 500 MiB a version holds has room for.
  const fit = Math.floor((500 * MiB) / FILM);
  const films = Array.from({ length: fit + 1 }, (_, n) => `img/v${String(n).padStart(3, "0")}.mp4`);
  const page = `# Films\n\n${films.map((f) => `![${f}](${f})`).join("\n")}\n\n![z](img/z.png)\n`;
  const files = { "docs/films.md": page, ...Object.fromEntries(films.map((f, n) => [`docs/${f}`, `film ${n}`])), "docs/img/z.png": PNG };
  w.push(files, { sizes: Object.fromEntries(films.map((f) => [`docs/${f}`, FILM])) });
  await w.pass();
  assert.deepEqual(filesOf(w, "films", "v1"), [...films.slice(0, fit), "img/z.png", "index.html", "index.md"], `${fit} films fit 500 MiB; the next doesn't, and what follows it still comes in`);
  assert.equal(blobReads(w).includes(gitSha(`film ${fit}`)), false, "the film that doesn't fit is never read");
  assert.equal(Object.hasOwn(w.item("films").paths, `docs/${films[fit]}`), false);
  await writesNothing(w);
});

test("a loose page whose files don't fit what is left of the loop's bytes waits for the next loop, and then comes in", async () => {
  const w = world();
  // Each page shows as many films a MiB inside the most Bikeshed syncs as make the two of them more than a loop's 200 MiB.
  const each = Math.floor((200 * MiB) / (2 * FILM)) + 1;
  const shows = (p) => Array.from({ length: each }, (_, n) => `img/${p}${String(n + 1).padStart(3, "0")}.mp4`);
  const page = (p) => `# ${p.toUpperCase()}\n\n${shows(p).map((f, n) => `![${n + 1}](${f})`).join("\n")}\n`;
  const pages = { "docs/a.md": page("a"), "docs/b.md": page("b") };
  const films = [...shows("a"), ...shows("b")].map((f) => `docs/${f}`);
  w.push({ ...pages, ...Object.fromEntries(films.map((f) => [f, f])) }, { sizes: Object.fromEntries(films.map((f) => [f, FILM])) });
  const watch = watchArriving(w);
  const { loops } = await w.pass();
  watch.stop();
  assert.ok(watch.seen.some(([arriving, docs]) => arriving === 1 && docs === docIds(w).length - 1), `b waited a loop: ${JSON.stringify(watch.seen)}`);
  assert.ok(loops >= 2, `another loop brought it in: ${loops}`);
  assert.deepEqual(filesOf(w, "b", "v1"), [...shows("b"), "index.html", "index.md"], "and it came in whole");
  assert.equal(w.mapping("hb").arriving, undefined);
  await writesNothing(w);
});

/** A bundle holding a film and a loose page showing one, each film listed at `size`. */
const twoFilms = (w, size) =>
  w.push(
    { "docs/films/index.md": "# Films\n\n![v](v.mp4)\n", "docs/films/v.mp4": "film v", "docs/page.md": "# Page\n\n![w](img/w.mp4)\n", "docs/img/w.mp4": "film w" },
    { sizes: { "docs/films/v.mp4": size, "docs/img/w.mp4": size } },
  );

test("a film one byte over the most Bikeshed syncs is never read: a bundle holding one waits too-large-on-github, and a loose page comes in without it", async () => {
  const w = world();
  twoFilms(w, MAX_FILE_BYTES + 1);
  await w.pass();
  assert.deepEqual(pages(w).map((p) => [p.state, p.reason, p.path]), [["refused", "too-large-on-github", "docs/films"]]);
  assert.deepEqual(filesOf(w, "page", "v1"), ["index.html", "index.md"], "the loose page, without its film");
  assert.deepEqual(blobReads(w).filter((sha) => sha === gitSha("film v") || sha === gitSha("film w")), [], "neither film is read");
  await writesNothing(w);
});

test("a film of exactly the most Bikeshed syncs comes in, in a bundle or beside a loose page", async () => {
  const w = world();
  twoFilms(w, MAX_FILE_BYTES);
  await w.pass();
  assert.deepEqual(pages(w), [], "nothing is refused");
  assert.deepEqual(filesOf(w, "films", "v1"), ["index.html", "index.md", "v.mp4"], "the bundle, with its film");
  assert.deepEqual(filesOf(w, "page", "v1"), ["img/w.mp4", "index.html", "index.md"], "the loose page, with its film");
  await writesNothing(w);
});

test("a file that isn't a picture, a film or a recording, over the most Bikeshed syncs though a version could hold it, is never read, and the bundle holding it waits too-large-on-github", async () => {
  const w = world();
  const size = MAX_FILE_BYTES + 2_000_000;
  assert.ok(size < MAX_BUNDLE_BYTES, `a version holds a file of ${size} bytes that isn't a picture, a film or a recording`);
  w.push({ "docs/data/index.md": "# Data\n\n[Table](table.csv)\n", "docs/data/table.csv": "a,b\n" }, { sizes: { "docs/data/table.csv": size } });
  await w.pass();
  assert.deepEqual(pages(w).map((p) => [p.state, p.reason, p.path, p.detail]), [["refused", "too-large-on-github", "docs/data", ["docs/data/table.csv"]]]);
  assert.deepEqual(blobReads(w).filter((sha) => sha === gitSha("a,b\n")), [], "it is never read");
  assert.deepEqual(docIds(w), [], "nothing is made");
  await writesNothing(w);
});

test("a .bikeshedignore line matching a film over the most Bikeshed syncs lets the bundle holding it come in without it: the film is never read and stays on GitHub", async () => {
  const w = world();
  w.push({ ".bikeshedignore": "docs/films/*.mp4\n", "docs/films/index.md": "# Films\n\n![v](v.mp4)\n", "docs/films/v.mp4": "film v" }, { sizes: { "docs/films/v.mp4": MAX_FILE_BYTES + 1 } });
  await w.pass();
  assert.deepEqual(pages(w), [], "nothing is refused");
  assert.deepEqual(filesOf(w, "films", "v1"), ["index.html", "index.md"], "the bundle, without its film");
  assert.deepEqual(stateOf(w, "films"), ["synced", undefined, "docs/films"]);
  assert.deepEqual(Object.keys(w.item("films").paths), ["docs/films/index.md"], "its record never names the film");
  assert.deepEqual(blobReads(w).filter((sha) => sha === gitSha("film v")), [], "the film is never read");
  assert.equal(w.files()["docs/films/v.mp4"], "film v", "and stays on GitHub");
  await writesNothing(w);
});
