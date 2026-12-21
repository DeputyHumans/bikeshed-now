// SPDX-License-Identifier: Apache-2.0
// An agent sends its pictures as files: opening uploads, naming them in a publish, and every refusal (SPEC §19, §24, ADR 0063).

const test = require("node:test");
const assert = require("node:assert/strict");
const admin = require("firebase-admin");
const { Readable } = require("node:stream");
const { Timestamp } = require("firebase-admin/firestore");

const { fakeFirestore, withFakeAdmin } = require("./fakes.js");
const { toolByName } = require("../lib/mcp/tools.js");
const { sha256Hex } = require("../lib/lib/hash.js");
const { versionBytes } = require("./stored.js");

const person = (name) => ({ uid: `u-${name}`, emailLower: `${name}@example.com` });
const [OWNER, EDITOR, READER, STRANGER] = ["owner", "editor", "reader", "stranger"].map(person);
const NOW = Date.now();
const MB = 1024 * 1024;
const PAGE = Buffer.from("<p>page</p>");
const HOST = "https://storage.example.com";

/** Storage in memory. A session's address, sent a body, makes the object, as Storage does. */
function memoryBucket() {
  const objects = new Map();
  const meta = new Map();
  const sessions = [];
  const refuseExisting = (name, o) => {
    if (o?.preconditionOpts?.ifGenerationMatch === 0 && objects.has(name)) throw Object.assign(new Error("412"), { code: 412 });
  };
  const absent = () => Object.assign(new Error("not found"), { code: 404 });
  const file = (name) => ({
    name,
    createResumableUpload: async (options) => { sessions.push({ name, options }); return [`${HOST}/${name}?upload_id=secret`]; },
    getMetadata: async () => {
      if (!objects.has(name)) throw absent();
      return [{ size: String(objects.get(name).length), generation: "7", timeCreated: new Date(NOW).toISOString(), ...(meta.get(name) ?? {}) }];
    },
    exists: async () => [objects.has(name)],
    createReadStream: () => Readable.from([objects.get(name)]),
    download: async () => { if (!objects.has(name)) throw absent(); return [objects.get(name)]; },
    copy: async (dest, o) => { refuseExisting(dest, o); objects.set(dest, objects.get(name)); },
    save: async (data, o) => { refuseExisting(name, o); objects.set(name, Buffer.from(data)); },
  });
  const put = (uploadUrl, bytes) => {
    const session = sessions.find((s) => uploadUrl.startsWith(`${HOST}/${s.name}?`));
    assert.ok(session, "an address Storage gave");
    objects.set(session.name, bytes);
    meta.set(session.name, { metadata: session.options.metadata.metadata });
  };
  return { objects, sessions, put, file, getFiles: async ({ prefix }) => [[...objects.keys()].filter((k) => k.startsWith(prefix)).map(file)], deleteFiles: async () => {} };
}

function world({ doc = {} } = {}) {
  const bucket = memoryBucket();
  bucket.objects.set(`docs/d/blobs/${sha256Hex(PAGE)}`, PAGE);
  const { db, store } = fakeFirestore({
    "docs/d": {
      docId: "d", title: "Trip", slug: "d", ownerUid: OWNER.uid, ownerEmail: OWNER.emailLower, currentVersion: "v1", visibility: "private", publicEdit: false,
      viewers: [READER.emailLower], suggesters: [], editors: [EDITOR.emailLower], approvers: [],
      members: [OWNER, EDITOR, READER].map((p) => p.emailLower), suggesterMembers: [OWNER, EDITOR].map((p) => p.emailLower),
      editorMembers: [OWNER, EDITOR].map((p) => p.emailLower), approverMembers: [OWNER.emailLower],
      createdAt: Timestamp.fromMillis(NOW), updatedAt: Timestamp.fromMillis(NOW), ...doc,
    },
    "docs/d/versions/v1": {
      versionId: "v1", entry: "index.html", format: "html", layout: "blobs", hashVersion: 2, contentHash: "c".repeat(64), attempt: "seed",
      files: ["index.html"], hashes: [sha256Hex(PAGE)], sizes: [PAGE.length], fileCount: 1, bytes: PAGE.length, publishedAt: Timestamp.fromMillis(NOW),
    },
  });
  const call = async (name, who, args) => {
    const saved = ["storage", "database"].map((k) => [k, Object.getOwnPropertyDescriptor(admin, k)]);
    const env = process.env.BIKESHED_BUCKET;
    process.env.BIKESHED_BUCKET = "test-bucket";
    Object.defineProperty(admin, "storage", { configurable: true, value: () => ({ bucket: () => bucket }) });
    Object.defineProperty(admin, "database", { configurable: true, value: () => { throw new Error("no Realtime Database configured"); } });
    const via = { channel: "mcp", tokenId: "t1" };
    const ctx = { db, caller: { ...who, ...via }, actor: { uid: who.uid, email: who.emailLower, ...via } };
    try { return await withFakeAdmin({ db }, () => toolByName(name).run(ctx, args)); }
    finally {
      for (const [k, d] of saved) { if (d) Object.defineProperty(admin, k, d); else delete admin[k]; }
      if (env === undefined) delete process.env.BIKESHED_BUCKET; else process.env.BIKESHED_BUCKET = env;
    }
  };
  /** Open uploads for `{path: bytes}` and send each one's bytes; the ids to name. */
  const send = async (who, files, id) => {
    const r = await call("open_uploads", who, { files: Object.entries(files).map(([path, b]) => ({ path, size: b.length })), ...(id ? { id } : {}) });
    for (const u of r.uploads) bucket.put(u.uploadUrl, files[u.path]);
    return r.uploads.map((u) => u.upload);
  };
  const read = (docId, v, rel) => versionBytes(bucket.objects, docId, v, store.get(`docs/${docId}/versions/${v}`), rel);
  return { store, bucket, call, send, read };
}

const photos = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`img/${i}.jpg`, Buffer.from([0xff, 0xd8, 0xff, 0x00, i])]));

test("open_uploads opens a create-only session per file on the caller's own objects, of exactly the size given", async () => {
  const w = world();
  const r = await w.call("open_uploads", EDITOR, { id: "d", files: [{ path: "img/a.jpg", size: 5 }, { path: "clip.mp4", size: 200 * MB }] });
  assert.deepEqual(r.uploads.map((u) => u.path), ["img/a.jpg", "clip.mp4"]);
  for (const [i, u] of r.uploads.entries()) {
    const { name, options } = w.bucket.sessions[i];
    assert.equal(name, `staging/${EDITOR.uid}/${u.upload}`);
    assert.ok(u.uploadUrl.startsWith(HOST));
    assert.ok(Date.parse(u.expiresAt) > NOW);
    assert.deepEqual(options.preconditionOpts, { ifGenerationMatch: 0 });
    assert.equal(options.metadata.contentLength, [5, 200 * MB][i], "Storage refuses a byte more");
    assert.equal(options.metadata.metadata.doc, "d");
    assert.equal("origin" in options, false, "an agent's shell needs no CORS");
  }
  assert.match(r.next, /one update_document/);
  assert.match(r.ifBlocked, /storage\.example\.com/, "names the address a blocked agent has to ask for");
  assert.match(r.ifBlocked, /own name and no folder/, "a dropped file the document lacks lands at its top");
  assert.match((await w.call("open_uploads", OWNER, { files: [{ path: "a.png", size: 1 }] })).next, /one publish_document/);
});

test("open_uploads refuses the whole call before any session opens", async () => {
  const w = world();
  const good = { path: "img/a.jpg", size: 5 };
  const refused = (files, why, extra = {}, who = OWNER) => assert.rejects(w.call("open_uploads", who, { files, ...extra }), why);
  await refused(undefined, /list of \{path, size\}/);
  await refused([], /list of \{path, size\}/);
  await refused([null], /relative path/);
  await refused([good, { path: "logo.svg", size: 5 }], /logo\.svg: only pictures, films and recordings/);
  await refused([good, { path: "../x.jpg", size: 5 }], /relative path/);
  await refused([good, { path: "b.jpg", size: 200 * MB + 1 }], /b\.jpg: .*at most 200 MB/);
  await refused([good, { path: "b.jpg", size: "5" }], /b\.jpg: size/);
  await refused([good, good], /img\/a\.jpg is in files twice/);
  await refused(Array.from({ length: 21 }, (_, i) => ({ path: `${i}.jpg`, size: 1 })), /at most 20/);
  await refused([good], /no document with id "nope"/, { id: "nope" });
  await refused([good], /no document with id "d"/, { id: "d" }, STRANGER);
  await refused([good], /only the document's editors/, { id: "d" }, READER);
  assert.equal(w.bucket.sessions.length, 0, "nothing half begun");

  const expired = world({ doc: { expiresAt: Timestamp.fromMillis(NOW - 1000) } });
  await assert.rejects(expired.call("open_uploads", OWNER, { id: "d", files: [good] }), /expired/);
  assert.equal(expired.bucket.sessions.length, 0);
});

test("twenty photographs and a new page make one version, stored as sent, and the result says each one's hash", async () => {
  const w = world();
  const sent = photos(20);
  const uploads = await w.send(OWNER, sent, "d");
  const r = await w.call("update_document", OWNER, { id: "d", content: "<p>with photographs</p>", uploads, baseVersion: "v1" });
  assert.equal(r.versionId, "v2");
  assert.equal(w.store.has("docs/d/versions/v3"), false, "one version");
  assert.deepEqual(r.uploaded, Object.entries(sent).map(([path, b]) => ({ path, size: b.length, sha256: sha256Hex(b) })));
  for (const [path, b] of Object.entries(sent)) assert.deepEqual(w.read("d", "v2", path), b, path);
  assert.equal(w.read("d", "v2", "index.html").toString(), "<p>with photographs</p>");

  const again = await w.call("update_document", OWNER, { id: "d", uploads });
  assert.equal(again.deduped, true, "a retry finds the version already made");
  assert.equal(w.store.has("docs/d/versions/v3"), false);
});

test("uploads alone are laid beside the page, which stays", async () => {
  const w = world();
  await w.call("update_document", EDITOR, { id: "d", uploads: await w.send(EDITOR, photos(1), "d") });
  assert.deepEqual(w.store.get("docs/d/versions/v2").files, ["img/0.jpg", "index.html"]);
  assert.equal(w.read("d", "v2", "index.html").toString(), PAGE.toString());
});

test("a new document takes its uploads and its files in its first version", async () => {
  const w = world();
  const uploads = await w.send(OWNER, photos(2));
  const r = await w.call("publish_document", OWNER, {
    title: "Harbour", format: "html", content: "<link rel=stylesheet href=s.css><img src=img/0.jpg>", files: [{ path: "s.css", content: "p{}" }], uploads,
  });
  assert.equal(r.versionId, "v1");
  assert.equal(r.uploaded.length, 2);
  assert.deepEqual(w.store.get(`docs/${r.docId}/versions/v1`).files, ["img/0.jpg", "img/1.jpg", "index.html", "s.css"]);
  assert.deepEqual(w.read(r.docId, "v1", "img/1.jpg"), photos(2)["img/1.jpg"]);

  const plain = await w.call("publish_document", OWNER, { title: "Plain", content: "# Plain", uploads: [] });
  assert.equal("uploaded" in plain, false, "nothing said of uploads when none were named");
});

test("a publish names only its caller's own finished uploads, made for that document, each path once", async () => {
  const w = world();
  const update = (who, uploads, more = {}) => w.call("update_document", who, { id: "d", uploads, ...more });
  const mine = await w.send(OWNER, photos(1), "d");
  await assert.rejects(update(EDITOR, mine), /that upload is not there.*\(upload /, "another account's");
  await assert.rejects(w.call("publish_document", OWNER, { title: "New", content: "# New", uploads: mine }), /made for another document/);
  await assert.rejects(update(OWNER, await w.send(OWNER, photos(1))), /made for another document/, "opened for a new document");
  await assert.rejects(update(OWNER, mine, { files: [{ path: "img/0.jpg", content: "AAAA", encoding: "base64" }] }), /img\/0\.jpg is sent twice/);
  await assert.rejects(update(OWNER, [...mine, ...(await w.send(OWNER, photos(1), "d"))]), /img\/0\.jpg is sent twice/);
  const opened = await w.call("open_uploads", OWNER, { id: "d", files: [{ path: "b.jpg", size: 9 }] });
  await assert.rejects(update(OWNER, [opened.uploads[0].upload]), /never finished/);
  w.bucket.put(opened.uploads[0].uploadUrl, Buffer.from("half"));
  await assert.rejects(update(OWNER, [opened.uploads[0].upload]), /b\.jpg did not finish: 4 of 9 bytes/);
  await assert.rejects(update(OWNER, "x"), /must be a list/);
  await assert.rejects(update(OWNER, [5]), /must be a list/);
  await assert.rejects(update(READER, mine), /cannot edit/);
  await assert.rejects(update(OWNER, mine, { design: "acme" }), /send design alone/);
  await assert.rejects(w.call("publish_document", OWNER, { title: "T", template: "t", uploads: mine }), /make it first, then open_uploads/);
  assert.equal(w.store.has("docs/d/versions/v2"), false, "nothing was made by any of them");
});

test("open editing changes a document's words, and never its files", async () => {
  const w = world({ doc: { visibility: "public", publicEdit: true } });
  await assert.rejects(w.call("open_uploads", STRANGER, { id: "d", files: [{ path: "a.jpg", size: 1 }] }), /only the document's editors/);
  await assert.rejects(w.call("update_document", STRANGER, { id: "d", uploads: ["00000000-0000-4000-8000-000000000000"] }), /only the document's editors/);
});

test("a design system takes an uploaded graphic its effects name, which is read as it compiles", async () => {
  const { readFileSync } = require("node:fs");
  const { join } = require("node:path");
  const source = readFileSync(join(__dirname, "..", "..", "content", "designs", "quiet-and-classic", "ledgerline", "bundle", "DESIGN.md"), "utf8");
  const w = world();
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(60, 1)]);
  const made = await w.call("publish_document", OWNER, { title: "Ledger", format: "design", content: source });
  const uploads = await w.send(OWNER, { "graphics/leaf.png": png }, made.docId);
  const r = await w.call("update_document", OWNER, {
    id: made.docId, uploads, files: [{ path: "effects.css", content: ".bs-page { background-image: url(graphics/leaf.png); }" }],
  });
  assert.equal(r.versionId, "v2");
  assert.deepEqual(w.read(made.docId, "v2", "graphics/leaf.png"), png);
});

test("/mcp may run as long as createDoc, since a publish it takes may hash as much", () => {
  // Hosting still cuts the caller off at 60 s; the function finishes, and a retry is deduped (ADR 0038).
  const { mcp, createDoc } = require("../lib/index.js");
  assert.equal(createDoc.__endpoint.timeoutSeconds, 300);
  assert.equal(mcp.__endpoint.timeoutSeconds, 300);
  assert.equal(mcp.__endpoint.availableMemoryMb, 1024, "and keeps its memory");
});
