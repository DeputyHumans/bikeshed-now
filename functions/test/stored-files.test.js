// SPDX-License-Identifier: Apache-2.0
// A version lists its files, and each file's bytes are stored once per document (SPEC §4, §9.1, ADR 0037).

const test = require("node:test");
const assert = require("node:assert/strict");
const admin = require("firebase-admin");
const { fakeFirestore, withFakeAdmin } = require("./fakes.js");
const { reviseDocument, commitNewVersion } = require("../lib/lib/publish.js");
const { commitDraft } = require("../lib/lib/draft.js");
const { hashBundleFiles, sha256Hex } = require("../lib/lib/hash.js");
const { versionObjectKey, storedFiles } = require("../lib/lib/storage.js");
const { assertNotWithdrawing } = require("../lib/lib/blobs.js");
const { listedHash } = require("./stored.js");

const actor = { uid: "owner", email: "owner@example.com", channel: "web" };
const page = "<!doctype html><title>Deck</title><img src=chart.png>";
const chart = Buffer.from("\x89PNG chart, one megabyte in real life");
const sha = (text) => sha256Hex(Buffer.from(text));

/** A stored-layout record for these files, as the server writes one. */
function storedRecord(files) {
  const listing = files.map(([rel, data]) => ({ rel, size: Buffer.from(data).length, sha256: sha(data) }))
    .sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
  return {
    entry: "index.html",
    format: "html",
    layout: "blobs",
    files: listing.map((f) => f.rel),
    hashes: listing.map((f) => f.sha256),
    sizes: listing.map((f) => f.size),
    fileCount: listing.length,
    bytes: listing.reduce((n, f) => n + f.size, 0),
    contentHash: listedHash(files.map(([rel, data]) => ({ rel, data: Buffer.from(data) }))),
    hashVersion: 2,
    attempt: "seed",
  };
}

/**
 * A document whose v1 is `head`, over a bucket that records every write and
 * REFUSES every read of a stored file: a mint that reads what it carries over
 * fails here, which is the point. `readable` names the stored files a mint
 * may read on purpose, as a design's compiler reads its text files.
 */
async function world(head, objects, body, { doc = {}, readable = [] } = {}) {
  const { db, store } = fakeFirestore({
    "docs/d": { ownerUid: "owner", ownerEmail: actor.email, currentVersion: "v1", liveEpoch: "initial", ...doc },
    "docs/d/versions/v1": head,
  });
  const writes = [];
  const reads = [];
  const file = (name) => ({
    name,
    save: async (bytes, opts) => {
      if (opts?.preconditionOpts?.ifGenerationMatch === 0 && objects.has(name)) throw Object.assign(new Error("412"), { code: 412 });
      writes.push(name);
      objects.set(name, Buffer.from(bytes));
    },
    download: async () => {
      reads.push(name);
      if (name.includes("/blobs/") && !readable.includes(name)) throw new Error(`a mint read a stored file it carries: ${name}`);
      if (!objects.has(name)) throw Object.assign(new Error("not found"), { code: 404 });
      return [objects.get(name)];
    },
  });
  const descriptor = Object.getOwnPropertyDescriptor(admin, "storage");
  Object.defineProperty(admin, "storage", { configurable: true, value: () => ({ bucket: () => ({
    file,
    getFiles: async ({ prefix }) => [[...objects.keys()].filter((k) => k.startsWith(prefix)).map(file)],
    deleteFiles: async ({ prefix }) => { for (const k of objects.keys()) if (k.startsWith(prefix)) objects.delete(k); },
  }) }) });
  const docRef = db.doc("docs/d");
  try { await withFakeAdmin({ db }, () => body({ db, store, docRef, writes, reads, objects })); }
  finally { if (descriptor) Object.defineProperty(admin, "storage", descriptor); else delete admin.storage; }
}

function storedObjects(files) {
  return new Map(files.map(([, data]) => [`docs/d/blobs/${sha(data)}`, Buffer.from(data)]));
}

const pageOnly = (html) => ({ files: [{ rel: "index.html", data: Buffer.from(html) }], entry: "index.html", format: "html", archive: false });

// --- Finding a version's files ----------------------------------------------

test("a stored version resolves each listed path to its document's stored file, and nothing else", () => {
  const record = storedRecord([["index.html", page], ["img/chart.png", chart]]);
  assert.equal(versionObjectKey("d", "v1", record, "img/chart.png"), `docs/d/blobs/${sha(chart)}`);
  assert.equal(versionObjectKey("d", "v1", record, "index.html"), `docs/d/blobs/${sha(page)}`);
  assert.equal(versionObjectKey("d", "v1", record, "missing.png"), null, "a path it does not list costs no Storage call");
  // A version from before files were stored once keeps its prefix.
  assert.equal(versionObjectKey("d", "v1", { storagePrefix: "docs/d/bundles/u1" }, "a b.png"), "docs/d/bundles/u1/a b.png");
});

test("a malformed list names no file at all, so nothing outside the document can be reached", () => {
  const good = storedRecord([["index.html", page]]);
  for (const bad of [
    { ...good, hashes: [] },
    { ...good, hashes: [good.hashes[0], good.hashes[0]], sizes: [1, 1] },
    { ...good, hashes: ["../../other/blobs/x"] },
    { ...good, files: ["../escape.html"] },
    { ...good, files: ["index.html", "index.html"], hashes: [good.hashes[0], good.hashes[0]], sizes: [1, 1] },
    { ...good, sizes: [-1] },
  ]) {
    assert.deepEqual(storedFiles("d", bad), []);
    assert.equal(versionObjectKey("d", "v1", bad, "index.html"), null);
  }
});

// --- Minting writes only what changed ----------------------------------------

test("changing one file mints a version that writes that file alone and reads nothing it carries", async () => {
  const files = [["index.html", page], ["img/chart.png", chart]];
  await world(storedRecord(files), storedObjects(files), async ({ db, store, docRef, writes, reads }) => {
    const next = "<!doctype html><title>Deck</title><p>new words</p><img src=img/chart.png>";
    const result = await reviseDocument({ db, docRef, baseVersion: "v1", title: "Deck", extracted: pageOnly(next), actor, authorEmail: actor.email });
    assert.equal(result.versionId, "v2", JSON.stringify(result));
    assert.deepEqual(writes, [`docs/d/blobs/${sha(next)}`], "only the new page is written");
    assert.deepEqual(reads, [], "no carried file is read");
    assert.deepEqual(result.changes, { changed: 1, unchanged: 1, removed: 0 });

    const v2 = store.get("docs/d/versions/v2");
    assert.equal(v2.layout, "blobs");
    assert.deepEqual(v2.files, ["img/chart.png", "index.html"]);
    assert.equal(v2.hashes[0], sha(chart), "the chart is the same stored file as v1's");
    assert.equal(v2.contentHash, listedHash([{ rel: "index.html", data: Buffer.from(next) }, { rel: "img/chart.png", data: chart }]));
    assert.equal(v2.hashVersion, 2);
    assert.equal(v2.storagePrefix, undefined, "a stored version owns no prefix");
  });
});

test("the same files again mint nothing, and write nothing", async () => {
  const files = [["index.html", page], ["img/chart.png", chart]];
  await world(storedRecord(files), storedObjects(files), async ({ db, store, docRef, writes }) => {
    const result = await reviseDocument({ db, docRef, baseVersion: "v1", title: "Deck", extracted: pageOnly(page), actor, authorEmail: actor.email });
    assert.equal(result.deduped, true);
    assert.equal(result.versionId, "v1");
    assert.equal(result.changes, undefined, "a deduped answer has no changes: deduped says nothing changed (SPEC §2)");
    assert.deepEqual(writes, []);
    assert.equal(store.has("docs/d/versions/v2"), false);
  });
});

// --- What GitHub's changes need of an update (SPEC §27) --------------------

const notes = "notes beside the deck";
const overlayOf = (files) => ({ files: files.map(([rel, data]) => ({ rel, data: Buffer.from(data) })) });

test("reviseDocument removes the listed files and keeps the rest", async () => {
  const files = [["index.html", page], ["img/chart.png", chart], ["notes.txt", notes]];
  await world(storedRecord(files), storedObjects(files), async ({ db, store, docRef, writes, reads }) => {
    const next = "<!doctype html><title>Deck</title><p>notes gone</p><img src=img/chart.png>";
    const result = await reviseDocument({ db, docRef, baseVersion: "v1", title: "Deck", overlay: overlayOf([["index.html", next]]), remove: ["notes.txt", "never-there.png"], actor, authorEmail: actor.email });
    assert.equal(result.versionId, "v2", JSON.stringify(result));
    assert.deepEqual(store.get("docs/d/versions/v2").files, ["img/chart.png", "index.html"], "notes.txt is gone, and a path the version never held is no matter");
    assert.equal(store.get("docs/d/versions/v2").hashes[0], sha(chart), "the chart is carried as it was");
    assert.deepEqual(result.changes, { changed: 1, unchanged: 1, removed: 1 });
    assert.deepEqual(writes, [`docs/d/blobs/${sha(next)}`]);
    assert.deepEqual(reads, [], "nothing it carries or drops is read");
  });
  // A removal alone is a version too: the page and the rest carried as they are.
  await world(storedRecord(files), storedObjects(files), async ({ db, store, docRef, writes }) => {
    const result = await reviseDocument({ db, docRef, baseVersion: "v1", title: "Deck", overlay: overlayOf([]), remove: ["img/chart.png"], actor, authorEmail: actor.email });
    assert.equal(result.versionId, "v2", JSON.stringify(result));
    assert.deepEqual(store.get("docs/d/versions/v2").files, ["index.html", "notes.txt"]);
    assert.deepEqual(writes, [], "nothing new to store");
  });
});

test("reviseDocument refuses to remove the page", async () => {
  const files = [["index.html", page], ["img/chart.png", chart]];
  await world(storedRecord(files), storedObjects(files), async ({ db, store, docRef, writes }) => {
    const result = await reviseDocument({ db, docRef, baseVersion: "v1", title: "Deck", overlay: overlayOf([]), remove: ["img/chart.png", "index.html"], actor, authorEmail: actor.email });
    assert.deepEqual(result, { error: "index.html is the page, and a version can't go without its page" });
    assert.equal(store.has("docs/d/versions/v2"), false);
    assert.deepEqual(writes, []);
  });
  // A Markdown document's page is its source, and its rendering goes with it.
  const md = { ...storedRecord([["index.md", "# Deck"], ["index.html", "<h1>Deck</h1>"]]), format: "markdown", sourceEntry: "index.md" };
  for (const rel of ["index.md", "index.html"]) {
    await world(md, new Map(), async ({ db, store, docRef }) => {
      const result = await reviseDocument({ db, docRef, baseVersion: "v1", title: "Deck", overlay: overlayOf([]), remove: [rel], actor, authorEmail: actor.email });
      assert.deepEqual(result, { error: `${rel} is the page, and a version can't go without its page` }, rel);
      assert.equal(store.has("docs/d/versions/v2"), false, rel);
    });
  }
});

test("versionFields land on the minted version only", async () => {
  const files = [["index.html", page], ["img/chart.png", chart]];
  const commit = "1a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d";
  await world(storedRecord(files), storedObjects(files), async ({ db, store, docRef }) => {
    const next = "<!doctype html><title>Deck</title><p>from GitHub</p>";
    const conn = "9".repeat(64);
    const fields = { github: { commit, conn }, threadsLeftBehind: 2 };
    const minted = await reviseDocument({ db, docRef, baseVersion: "v1", title: "Deck", overlay: overlayOf([["index.html", next]]), versionFields: fields, actor, authorEmail: actor.email });
    assert.equal(minted.versionId, "v2", JSON.stringify(minted));
    const v2 = store.get("docs/d/versions/v2");
    assert.deepEqual([v2.github, v2.threadsLeftBehind], [{ commit, conn }, 2]);
    assert.deepEqual([v2.versionId, v2.origin, v2.publishedBy, v2.publishedByEmail], ["v2", "upload", actor, actor.email], "the record's own fields are its own");

    // The same bytes again mint nothing, and write nothing of these either.
    const again = await reviseDocument({ db, docRef, baseVersion: "v2", title: "Deck", overlay: overlayOf([["index.html", next]]), versionFields: { github: { commit: "f".repeat(40) }, threadsLeftBehind: 9 }, actor, authorEmail: actor.email });
    assert.deepEqual([again.deduped, again.versionId], [true, "v2"]);
    assert.deepEqual([store.get("docs/d/versions/v2").github, store.get("docs/d/versions/v2").threadsLeftBehind], [{ commit, conn }, 2], "nothing written on a dedup");
    assert.equal(store.get("docs/d/versions/v1").github, undefined);

    // Only those two, in their shapes: nothing else rides in on them.
    const third = "<!doctype html><title>Deck</title><p>third</p>";
    const odd = await reviseDocument({ db, docRef, baseVersion: "v2", title: "Deck", overlay: overlayOf([["index.html", third]]), versionFields: { github: { commit: 7, extra: true }, threadsLeftBehind: -1, publishedByEmail: "someone@example.com", origin: "fork" }, actor, authorEmail: actor.email });
    const v3 = store.get(`docs/d/versions/${odd.versionId}`);
    assert.deepEqual([odd.versionId, v3.github, v3.threadsLeftBehind, v3.publishedByEmail, v3.origin], ["v3", undefined, undefined, actor.email, "upload"]);

    // A connection only in its id's shape, the hex SHA-256 the marker carries: anything else, a repository's name among them, is dropped,
    // and the commit kept (ruling 5a-R9).
    for (const [i, odd] of ["acme/handbook", "9".repeat(63), "9".repeat(65), "A".repeat(64), `${"9".repeat(63)}/`, 7].entries()) {
      const text = `<!doctype html><title>Deck</title><p>odd connection ${i}</p>`;
      const made = await reviseDocument({ db, docRef, baseVersion: store.get("docs/d").currentVersion, title: "Deck", overlay: overlayOf([["index.html", text]]), versionFields: { github: { commit, conn: odd } }, actor, authorEmail: actor.email });
      assert.deepEqual(store.get(`docs/d/versions/${made.versionId}`).github, { commit }, String(odd));
    }
    // A repository's name passed beside it never rides in either.
    const named = await reviseDocument({ db, docRef, baseVersion: store.get("docs/d").currentVersion, title: "Deck", overlay: overlayOf([["index.html", "<!doctype html><title>Deck</title><p>named</p>"]]), versionFields: { github: { commit, conn, repo: "acme/handbook" } }, actor, authorEmail: actor.email });
    assert.deepEqual(store.get(`docs/d/versions/${named.versionId}`).github, { commit, conn });
  });
});

test("a draft commit writes only the page it edited", async () => {
  const files = [["index.html", page], ["img/chart.png", chart]];
  const objects = storedObjects(files);
  const edited = "<!doctype html><title>Deck</title><p>edited in the app</p>";
  objects.set("docs/d/drafts/one/index.html", Buffer.from(edited));
  const draft = { baseVersion: "v1", entry: "index.html", storagePrefix: "docs/d/drafts/one" };
  await world(storedRecord(files), objects, async ({ db, store, docRef, writes }) => {
    const { status, body } = await commitDraft({ db, docRef, baseVersion: "v1", draft, emailLower: actor.email, actor });
    assert.equal(status, 200, JSON.stringify(body));
    assert.deepEqual(writes, [`docs/d/blobs/${sha(edited)}`]);
    assert.deepEqual(body.changes, { changed: 1, unchanged: 1, removed: 0 });
    assert.equal(store.get("docs/d/versions/v2").hashes[store.get("docs/d/versions/v2").files.indexOf("img/chart.png")], sha(chart));
  }, { doc: { draft } });
});

// --- A head from before files were stored once ---------------------------------

test("an older prefix head is read once and stored once; identical bytes still mint nothing", async () => {
  const legacy = { entry: "index.html", format: "html", storagePrefix: "docs/d/bundles/old", contentHash: hashBundleFiles([
    { rel: "index.html", data: Buffer.from(page) }, { rel: "img/chart.png", data: chart },
  ]).contentHash };
  const objects = new Map([["docs/d/bundles/old/index.html", Buffer.from(page)], ["docs/d/bundles/old/img/chart.png", chart]]);
  await world(legacy, objects, async ({ db, store, docRef, writes }) => {
    const same = await reviseDocument({ db, docRef, baseVersion: "v1", title: "Deck", extracted: pageOnly(page), actor, authorEmail: actor.email });
    assert.equal(same.deduped, true, "compared with the head in the framing it was minted with");
    assert.deepEqual(writes, []);

    const next = "<p>first version stored once</p>";
    const result = await reviseDocument({ db, docRef, baseVersion: "v1", title: "Deck", extracted: pageOnly(next), actor, authorEmail: actor.email });
    assert.equal(result.versionId, "v2");
    assert.deepEqual(writes.sort(), [`docs/d/blobs/${sha(chart)}`, `docs/d/blobs/${sha(next)}`].sort(), "the carried chart is stored once, and the old prefix is left alone");
    assert.equal(objects.get("docs/d/bundles/old/index.html").toString(), page, "v1 still reads from its own prefix");
    assert.equal(store.get("docs/d/versions/v2").layout, "blobs");
  });
});

// --- What a folder or a zip keeps (SPEC §24, §25, §27) -----------------------

const designed = "<!doctype html><title>Deck</title><link rel=stylesheet href=_design/design.css><img src=img/chart.png>";
const agents = "# Instructions for agents\n\n## Rules\n- Keep the chart current.\n";
const css = ":root{--color-primary:#123456}";
const archiveOf = (files) => ({ files: files.map(([rel, data]) => ({ rel, data: Buffer.from(data) })), entry: "index.html", format: "html", archive: true });
const hashOf = (v, rel) => v.hashes[v.files.indexOf(rel)];

test("a folder or a zip keeps the document's AGENTS.md and its design when it brings neither, and reads neither", async () => {
  const files = [["index.html", designed], ["img/chart.png", chart], ["AGENTS.md", agents], ["_design/design.css", css]];
  await world(storedRecord(files), storedObjects(files), async ({ db, store, docRef, writes, reads }) => {
    const next = designed.replace("<img", "<p>new words</p><img");
    const result = await reviseDocument({ db, docRef, baseVersion: "v1", title: "Deck", extracted: archiveOf([["index.html", next], ["img/chart.png", chart]]), actor, authorEmail: actor.email });
    assert.equal(result.versionId, "v2", JSON.stringify(result));
    const v2 = store.get("docs/d/versions/v2");
    assert.deepEqual(v2.files, ["AGENTS.md", "_design/design.css", "img/chart.png", "index.html"]);
    assert.equal(hashOf(v2, "AGENTS.md"), sha(agents), "the AGENTS.md is v1's own");
    assert.equal(hashOf(v2, "_design/design.css"), sha(css), "the design is v1's own");
    assert.deepEqual(result.changes, { changed: 1, unchanged: 3, removed: 0 }, "nothing kept is counted as removed");
    assert.deepEqual(writes, [`docs/d/blobs/${sha(next)}`]);
    assert.deepEqual(reads, [], "what is kept is named, not read");
  });
});

test("a folder that brings its own AGENTS.md replaces it, and a file it leaves out is still gone", async () => {
  const files = [["index.html", designed], ["img/chart.png", chart], ["AGENTS.md", agents], ["_design/design.css", css]];
  await world(storedRecord(files), storedObjects(files), async ({ db, store, docRef }) => {
    const theirs = "# Instructions for agents\n\n## Rules\n- Never change the chart.\n";
    const result = await reviseDocument({ db, docRef, baseVersion: "v1", title: "Deck", extracted: archiveOf([["index.html", designed], ["AGENTS.md", theirs]]), actor, authorEmail: actor.email });
    assert.equal(result.versionId, "v2", JSON.stringify(result));
    const v2 = store.get("docs/d/versions/v2");
    assert.deepEqual(v2.files, ["AGENTS.md", "_design/design.css", "index.html"]);
    assert.equal(hashOf(v2, "AGENTS.md"), sha(theirs));
    assert.deepEqual(result.changes, { changed: 1, unchanged: 2, removed: 1 }, "the chart it left out is removed");
  });
});

test("a folder that is the version minus what it keeps mints nothing", async () => {
  const files = [["index.html", designed], ["img/chart.png", chart], ["AGENTS.md", agents], ["_design/design.css", css]];
  await world(storedRecord(files), storedObjects(files), async ({ db, store, docRef, writes }) => {
    const result = await reviseDocument({ db, docRef, baseVersion: "v1", title: "Deck", extracted: archiveOf([["index.html", designed], ["img/chart.png", chart]]), actor, authorEmail: actor.email });
    assert.equal(result.deduped, true, JSON.stringify(result));
    assert.deepEqual(writes, []);
    assert.equal(store.has("docs/d/versions/v2"), false);
  });
});

test("a folder over a head from before files were stored once keeps its AGENTS.md, read from its prefix", async () => {
  const legacy = { entry: "index.html", format: "html", storagePrefix: "docs/d/bundles/old", files: ["AGENTS.md", "index.html"], contentHash: hashBundleFiles([
    { rel: "index.html", data: Buffer.from(page) }, { rel: "AGENTS.md", data: Buffer.from(agents) },
  ]).contentHash };
  const objects = new Map([["docs/d/bundles/old/index.html", Buffer.from(page)], ["docs/d/bundles/old/AGENTS.md", Buffer.from(agents)]]);
  await world(legacy, objects, async ({ db, store, docRef }) => {
    const next = "<p>a folder over an old head</p>";
    const result = await reviseDocument({ db, docRef, baseVersion: "v1", title: "Deck", extracted: archiveOf([["index.html", next]]), actor, authorEmail: actor.email });
    assert.equal(result.versionId, "v2", JSON.stringify(result));
    const v2 = store.get("docs/d/versions/v2");
    assert.deepEqual(v2.files, ["AGENTS.md", "index.html"]);
    assert.equal(hashOf(v2, "AGENTS.md"), sha(agents));
  });
});

test("a design system's folder keeps its AGENTS.md too", async () => {
  const acme = require("node:fs").readFileSync(require("node:path").join(__dirname, "fixtures", "design", "acme", "DESIGN.md"), "utf8");
  const files = [["DESIGN.md", acme], ["AGENTS.md", agents], ["index.html", "<title>Acme</title>"]];
  const head = { ...storedRecord(files), sourceEntry: "DESIGN.md", design: { source: "DESIGN.md", name: "Acme", errors: 0 } };
  await world(head, storedObjects(files), async ({ db, store, docRef }) => {
    const voice = "Plain words.\n";
    const extracted = { files: [{ rel: "DESIGN.md", data: Buffer.from(acme) }, { rel: "VOICE.md", data: Buffer.from(voice) }], entry: "DESIGN.md", format: "design", archive: true };
    const result = await reviseDocument({ db, docRef, baseVersion: "v1", title: "Acme", extracted, actor, authorEmail: actor.email });
    assert.equal(result.versionId, "v2", JSON.stringify(result));
    const v2 = store.get("docs/d/versions/v2");
    assert.ok(v2.files.includes("AGENTS.md"), `kept: ${v2.files.join(", ")}`);
    assert.equal(hashOf(v2, "AGENTS.md"), sha(agents));
    assert.ok(v2.files.includes("VOICE.md"), "what the folder brings is in it");
  }, { readable: [`docs/d/blobs/${sha(agents)}`] });
});

// --- A withdrawal in progress ------------------------------------------------

test("a version that would reuse a file an operator is deleting is refused until the mark lapses", async () => {
  const files = [["index.html", page]];
  const doomedHtml = "<p>the withdrawn version's page</p>";
  const mark = (until) => ({ withdrawing: { hashes: [sha(doomedHtml)], until } });
  await world(storedRecord(files), storedObjects(files), async ({ db, store, docRef }) => {
    const result = await commitNewVersion({ db, docRef, baseVersion: "v1", actor, authorEmail: actor.email,
      compiled: { entry: "index.html", format: "html", files: [{ rel: "index.html", data: Buffer.from(doomedHtml) }] } });
    assert.equal(result.status, 409);
    assert.match(result.error, /being withdrawn/);
    assert.equal(store.has("docs/d/versions/v2"), false);
  }, { doc: mark(Date.now() + 60_000) });

  // Unrelated files publish through a mark, and a lapsed mark holds nothing back.
  assert.doesNotThrow(() => assertNotWithdrawing(mark(Date.now() + 60_000), [{ rel: "a", size: 1, sha256: sha("other") }]));
  assert.doesNotThrow(() => assertNotWithdrawing(mark(Date.now() - 1), [{ rel: "a", size: 1, sha256: sha(doomedHtml) }]));
  assert.throws(() => assertNotWithdrawing(mark(Date.now() + 60_000), [{ rel: "a", size: 1, sha256: sha(doomedHtml) }]), /WITHDRAWING/);
});

test("withdrawing deletes only the stored files no other version names", async () => {
  const { onlyNamedBy } = await import("../../scripts/lib/stored.mjs");
  const shared = storedRecord([["index.html", page], ["img/chart.png", chart]]);
  const doomed = storedRecord([["index.html", "<p>leaked</p>"], ["img/chart.png", chart], ["secrets.png", "secret"]]);
  const { deletes, keeps } = onlyNamedBy("d", doomed, [{ id: "v1", record: shared }, { id: "v0", record: { storagePrefix: "docs/d/bundles/x" } }]);
  assert.deepEqual(deletes.map((f) => f.paths).sort(), [["index.html"], ["secrets.png"]]);
  assert.deepEqual(keeps.map((f) => [f.paths, f.usedBy]), [[["img/chart.png"], ["v1"]]]);
  // A version from before files were stored once owns a prefix, and no stored file.
  assert.deepEqual(onlyNamedBy("d", { storagePrefix: "docs/d/bundles/x" }, []), { deletes: [], keeps: [] });
});

test("the operator scripts find a version's files where the functions do", async () => {
  // The ESM side throws on a malformed list where the CommonJS side names
  // nothing: a script acts on what it is given, a reader serves nothing.
  const esm = await import("../../scripts/lib/stored.mjs");
  const record = storedRecord([["index.html", page], ["img/chart.png", chart], ["a b.png", "spaced"]]);
  assert.deepEqual(
    esm.storedEntries("d", record).map((f) => [f.rel, f.key, f.size]),
    storedFiles("d", record).map((f) => [f.rel, f.key, f.size]),
  );
  assert.throws(() => esm.storedEntries("d", { ...record, hashes: [] }), /malformed/);
  assert.equal(esm.isStoredLayout(record), true);
  assert.equal(esm.isStoredLayout({ storagePrefix: "docs/d/v1" }), false);
});
