// SPDX-License-Identifier: Apache-2.0
// A document GitHub brought: made under the id reserved for it, with its file's name, its version's fields and its record in its own batch, and every refusal saying its code (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");
const admin = require("firebase-admin");
const { createHash, randomBytes } = require("node:crypto");
const { fakeFirestore, withFakeAdmin } = require("./fakes.js");
const { publishNewDocument, reviseDocument, NameTaken, PublishRefusal } = require("../lib/lib/publish.js");
const { listedHash } = require("./stored.js");

const owner = { uid: "u-owner", email: "owner@example.com" };
const actor = { uid: owner.uid, email: owner.email, channel: "github", tokenId: "github:hb", via: "GitHub" };
const HEAD = "c0ffee".padEnd(40, "0");
const ITEM = "githubConnections/c/items/plan";
const MiB = 1024 * 1024;
const sha256 = (b) => createHash("sha256").update(b).digest("hex");
const html = (text) => ({ entry: "index.html", format: "html", title: "Plan", files: [{ rel: "index.html", data: Buffer.from(`<p>${text}</p>`) }] });
/** Shaped like a token, made here and now, so nothing token-shaped is ever committed. */
const token = () => ["gh", "p_", randomBytes(18).toString("hex")].join("");

/**
 * A bucket that keeps what is saved and refuses a CREATE_ONLY write of an
 * object it holds, as Storage does: 412. `onSave(name)` runs before each
 * write is judged, so a test can hold one there.
 */
async function withBucket(fn, { onSave } = {}) {
  const saved = ["storage", "database"].map((key) => [key, Object.getOwnPropertyDescriptor(admin, key)]);
  const before = process.env.BIKESHED_BUCKET;
  process.env.BIKESHED_BUCKET = "test-bucket";
  const objects = new Map();
  const bucket = {
    file: (name) => ({
      save: async (data, opts) => {
        if (onSave) await onSave(name);
        if (opts?.preconditionOpts?.ifGenerationMatch === 0 && objects.has(name)) throw Object.assign(new Error("precondition failed"), { code: 412 });
        objects.set(name, Buffer.from(data));
      },
      // Every object reads as just made, so a claim here is never old enough to be released as abandoned.
      getMetadata: async () => {
        if (!objects.has(name)) throw Object.assign(new Error("No such object"), { code: 404 });
        return [{ generation: "1", timeCreated: new Date().toISOString() }];
      },
      delete: async () => { objects.delete(name); },
    }),
  };
  Object.defineProperty(admin, "storage", { configurable: true, value: () => ({ bucket: () => bucket }) });
  Object.defineProperty(admin, "database", { configurable: true, value: () => { throw new Error("not configured"); } });
  try {
    return await fn(objects);
  } finally {
    for (const [key, descriptor] of saved) { if (descriptor) Object.defineProperty(admin, key, descriptor); else delete admin[key]; }
    if (before === undefined) delete process.env.BIKESHED_BUCKET;
    else process.env.BIKESHED_BUCKET = before;
  }
}

/** A new document from GitHub, as ingest makes one, with `extra` laid over. */
const input = (db, extra = {}) => ({
  db, actor, ownerUid: owner.uid, ownerEmail: owner.email,
  title: "Plan", folderId: null, parentMembership: null, parentMarker: null,
  compiled: html("Plan"),
  ...extra,
});

const docsIn = (store) => [...store.keys()].filter((p) => /^docs\/[^/]+$/.test(p)).sort();

test("exact refuses a taken id", async () => {
  // Held by a document, by an address another document took, and by a claim a failed create left behind: each is taken.
  for (const [label, seed, claimed] of [
    ["a document", { "docs/plan": { docId: "plan", title: "Somebody's plan" } }, false],
    ["an address", { "addresses/plan": { docId: "other" } }, false],
    ["a claim", {}, true],
  ]) {
    const { db, store } = fakeFirestore(seed);
    const before = docsIn(store);
    await withBucket(async (objects) => {
      if (claimed) objects.set("docs/plan/claim", Buffer.alloc(0));
      const held = new Map(objects);
      await withFakeAdmin({ db }, async () => {
        await assert.rejects(publishNewDocument(input(db, { docId: "plan", exact: true })), (e) => e instanceof NameTaken, `${label}: the id is taken`);
      });
      assert.deepEqual(docsIn(store), before, `${label}: no document was made, under that id or another`);
      assert.deepEqual([...objects.keys()], [...held.keys()], `${label}: nothing was stored`);
    });
  }
  // Without `exact` the same id is still a wish, and the document is made under another.
  const { db, store } = fakeFirestore({ "docs/plan": { docId: "plan", title: "Somebody's plan" } });
  await withBucket(() => withFakeAdmin({ db }, async () => {
    const made = await publishNewDocument(input(db, { docId: "plan" }));
    assert.notEqual(made.docId, "plan");
    assert.ok(store.has(`docs/${made.docId}`));
    // And `exact` with no id to be exact about is a caller's mistake, refused before anything is made.
    const before = docsIn(store);
    await assert.rejects(publishNewDocument(input(db, { exact: true })), /an exact publish names its id/);
    assert.deepEqual(docsIn(store), before);
  }));
});

test("two publishes racing for one exact id make one document, through the Storage claim", async () => {
  const { db, store } = fakeFirestore({});
  // Both pass Firestore's check before either claims: held at the claim until both are there.
  let release;
  const both = new Promise((resolve) => { release = resolve; });
  let claims = 0;
  const onSave = async (name) => {
    if (!name.endsWith("/claim")) return;
    if (++claims === 2) release();
    await both;
  };
  await withBucket(async (objects) => {
    const results = await withFakeAdmin({ db }, () => Promise.allSettled([
      publishNewDocument(input(db, { docId: "plan", exact: true, compiled: html("first") })),
      publishNewDocument(input(db, { docId: "plan", exact: true, compiled: html("second") })),
    ]));
    const made = results.filter((r) => r.status === "fulfilled");
    const refused = results.filter((r) => r.status === "rejected");
    assert.deepEqual(made.map((r) => r.value.docId), ["plan"], "one document, under the id asked for");
    assert.equal(refused.length, 1);
    assert.ok(refused[0].reason instanceof NameTaken, String(refused[0].reason));
    assert.deepEqual(docsIn(store), ["docs/plan"], "and no other, under any id");
    assert.equal(claims, 2, "both reached the claim, and the loser claimed nothing else");
    const winner = results.indexOf(made[0]) === 0 ? "first" : "second";
    const loser = winner === "first" ? "second" : "first";
    const v1 = store.get("docs/plan/versions/v1");
    assert.deepEqual(v1.hashes, [sha256(Buffer.from(`<p>${winner}</p>`))], "its version is the winner's");
    // The loser stored nothing: its bytes are nowhere, so nothing of it outlives the refusal.
    assert.deepEqual([...objects.keys()].sort(), ["docs/plan/claim", `docs/plan/blobs/${sha256(Buffer.from(`<p>${winner}</p>`))}`].sort());
    assert.ok(![...objects.values()].some((b) => b.toString("utf8").includes(loser)), "the loser's bytes were never stored");
  }, { onSave });
});

/** A database whose batches are each kept with the paths they write, and whose commit of the one writing `failOn` fails. */
function batches(db, { failOn } = {}) {
  const seen = [];
  const batch = db.batch.bind(db);
  db.batch = () => {
    const b = batch();
    const entry = { writes: [], committed: false };
    seen.push(entry);
    for (const op of ["create", "set", "update", "delete"]) {
      const real = b[op];
      b[op] = (ref, ...rest) => { entry.writes.push(`${op} ${ref.path}`); real(ref, ...rest); return b; };
    }
    const commit = b.commit;
    b.commit = async () => {
      if (failOn && entry.writes.includes(`create ${failOn}`)) throw new Error("the commit was lost");
      await commit();
      entry.committed = true;
    };
    return b;
  };
  return seen;
}

test("fileName, versionFields and the together writes land in the document's batch, and a failed commit leaves none of them; versionFields drops a field the literal doesn't overwrite", async () => {
  const reservation = { root: "hb", path: "docs/Plan.md", reserved: { at: 1 } };
  const record = (versionId) => ({ root: "hb", path: "docs/Plan.md", version: versionId, paths: { "docs/Plan.md": "b".repeat(40) } });
  const extra = (db, given) => ({
    docId: "plan",
    exact: true,
    fileName: "Plan.md",
    // Only the fields a version owns for GitHub: nothing a caller passes stands in for the record's own, neither one the record
    // writes after them, `origin`, nor one it writes before them, `entry`, nor one it writes only when asked, `note`.
    versionFields: { github: { commit: HEAD }, origin: "fork", entry: "planted.html", note: "planted" },
    together: (batch, versionId) => {
      given.push(versionId);
      batch.set(db.doc(ITEM), record(versionId));
    },
  });

  {
    const { db, store } = fakeFirestore({ [ITEM]: reservation });
    const seen = batches(db);
    const given = [];
    await withBucket(() => withFakeAdmin({ db }, () => publishNewDocument(input(db, extra(db, given)))));
    assert.deepEqual(given, ["v1"], "together is handed the version it writes beside");
    assert.equal(store.get("docs/plan").fileName, "Plan.md");
    const v1 = store.get("docs/plan/versions/v1");
    assert.deepEqual([v1.github, v1.origin, v1.entry], [{ commit: HEAD }, "upload", "index.html"]);
    assert.equal(Object.hasOwn(v1, "note"), false, "versionFields drops a field the literal doesn't overwrite");
    assert.deepEqual(store.get(ITEM), record("v1"), "the record replaced the reservation");
    assert.deepEqual(seen.filter((b) => b.committed).map((b) => b.writes), [["create docs/plan", "create docs/plan/versions/v1", `set ${ITEM}`]], "one batch: the document, its version and the record");
  }

  {
    const { db, store } = fakeFirestore({ [ITEM]: reservation });
    batches(db, { failOn: "docs/plan" });
    const given = [];
    await withBucket(() => withFakeAdmin({ db }, async () => {
      await assert.rejects(publishNewDocument(input(db, extra(db, given))), /the commit was lost/);
    }));
    assert.deepEqual(docsIn(store), [], "no document");
    assert.equal(store.has("docs/plan/versions/v1"), false, "no version");
    assert.deepEqual(store.get(ITEM), reservation, "and the reservation as it was: the record never landed");
  }
});

test("each refusal says its code", async () => {
  const big = (rel, size) => ({ rel, size, sha256: sha256(Buffer.from(rel)), key: `staging/${owner.uid}/${rel}`, generation: "1" });
  const page = { rel: "index.html", data: Buffer.from("<p>Plan</p>") };
  const cases = [
    ["a file over 25 MB", { compiled: { ...html("Plan"), files: [page, { rel: "notes.txt", data: Buffer.alloc(26 * MiB, 120) }] } }, "too-large"],
    ["a version over 500 MB", { staged: { bucket: {}, files: ["a", "b", "c", "d", "e", "f"].map((n) => big(`${n}.png`, 90 * MiB)) } }, "too-large"],
    ["over 2,000 files", { compiled: { ...html("Plan"), files: [page, ...Array.from({ length: 2000 }, (_, i) => ({ rel: `f${i}.txt`, data: Buffer.from(String(i)) }))] } }, "too-large"],
    ["a credential in AGENTS.md", { compiled: { ...html("Plan"), files: [page, { rel: "AGENTS.md", data: Buffer.from(`Deploy with ${token()}\n`) }] } }, "credential"],
    ["a file both in the upload and sent on its own", { staged: { bucket: {}, files: [big("index.html", 10)] } }, "other"],
  ];
  for (const [label, extra, code] of cases) {
    const { db, store } = fakeFirestore({});
    await withBucket(async (objects) => {
      await withFakeAdmin({ db }, async () => {
        await assert.rejects(publishNewDocument(input(db, extra)), (e) => e instanceof PublishRefusal && e.code === code, `${label}: ${code}`);
      });
      assert.equal(objects.size, 0, `${label}: nothing stored`);
    });
    assert.deepEqual(docsIn(store), [], `${label}: nothing made`);
  }
  assert.equal(new PublishRefusal("refused").code, "other", "a refusal that names no code is other");
});

// --- A draft a revise lets go of (SPEC §27) ----------------------------------

const PAGE = "<p>Plan</p>";
const DRAFT = "docs/plan/drafts/carried";
/** A stored version of these files, as the server writes one. */
function stored(files) {
  const listing = files.map(([rel, data]) => ({ rel, size: Buffer.byteLength(data), sha256: sha256(Buffer.from(data)) })).sort((a, b) => (a.rel < b.rel ? -1 : 1));
  return {
    entry: "index.html", format: "html", layout: "blobs",
    files: listing.map((f) => f.rel), hashes: listing.map((f) => f.sha256), sizes: listing.map((f) => f.size),
    fileCount: listing.length, bytes: listing.reduce((n, f) => n + f.size, 0),
    contentHash: listedHash(files.map(([rel, data]) => ({ rel, data: Buffer.from(data) }))), hashVersion: 2,
  };
}

/**
 * A document at v1 holding PAGE, with `draft` (a storage prefix, its page saved under it) of v1 when given and `accepted`
 * suggestions accepted into it, over a bucket that keeps what is saved and lets a prefix be deleted.
 */
async function revising({ draft, accepted = 0, current = "v1" } = {}, body) {
  const seed = {
    "docs/plan": { docId: "plan", ownerUid: owner.uid, ownerEmail: owner.email, currentVersion: current, liveEpoch: "e0", ...(draft ? { draft: { baseVersion: "v1", storagePrefix: draft, entry: "index.html", bytes: 9 } } : {}) },
    "docs/plan/versions/v1": stored([["index.html", PAGE]]),
  };
  for (let i = 0; i < accepted; i++) seed[`docs/plan/versions/v1/annotations/s${i}`] = { resolved: false, suggestion: { state: "accepted" } };
  const { db, store } = fakeFirestore(seed);
  const objects = new Map([[`docs/plan/blobs/${sha256(Buffer.from(PAGE))}`, Buffer.from(PAGE)]]);
  if (draft) objects.set(`${draft}/index.html`, Buffer.from("<p>Plan, a draft</p>"));
  const file = (name) => ({
    name,
    save: async (bytes) => void objects.set(name, Buffer.from(bytes)),
    download: async () => {
      if (!objects.has(name)) throw Object.assign(new Error("not found"), { code: 404 });
      return [objects.get(name)];
    },
  });
  const saved = ["storage", "database"].map((key) => [key, Object.getOwnPropertyDescriptor(admin, key)]);
  const before = process.env.BIKESHED_BUCKET;
  process.env.BIKESHED_BUCKET = "test-bucket";
  Object.defineProperty(admin, "storage", { configurable: true, value: () => ({ bucket: () => ({
    file,
    getFiles: async ({ prefix }) => [[...objects.keys()].filter((k) => k.startsWith(prefix)).map(file)],
    deleteFiles: async ({ prefix }) => { for (const k of [...objects.keys()]) if (k.startsWith(prefix)) objects.delete(k); },
  }) }) });
  Object.defineProperty(admin, "database", { configurable: true, value: () => { throw new Error("not configured"); } });
  try {
    await withFakeAdmin({ db }, () => body({ db, store, docRef: db.doc("docs/plan"), objects }));
  } finally {
    for (const [key, descriptor] of saved) { if (descriptor) Object.defineProperty(admin, key, descriptor); else delete admin[key]; }
    if (before === undefined) delete process.env.BIKESHED_BUCKET;
    else process.env.BIKESHED_BUCKET = before;
  }
}
const revise = (db, docRef, page, extra = {}) =>
  reviseDocument({ db, docRef, baseVersion: "v1", title: "Plan", overlay: { files: [{ rel: "index.html", data: Buffer.from(page) }] }, actor, authorEmail: owner.email, editorsOnly: true, ...extra });
const draftedIn = (objects, prefix) => [...objects.keys()].some((k) => k.startsWith(`${prefix}/`));

test("dropDraft lets that draft go with the mint, accepted suggestions and all, and leaves the threads where they are", async () => {
  await revising({ draft: DRAFT, accepted: 2 }, async ({ db, store, docRef, objects }) => {
    const result = await revise(db, docRef, "<p>Plan, from GitHub</p>", { dropDraft: DRAFT });
    assert.equal(result.versionId, "v2", JSON.stringify(result));
    assert.equal(store.get("docs/plan").currentVersion, "v2");
    assert.equal(store.get("docs/plan").draft, undefined, "the draft went with the mint");
    assert.equal(draftedIn(objects, DRAFT), false, "and its snapshot with it");
    assert.deepEqual([0, 1].map((i) => store.get(`docs/plan/versions/v1/annotations/s${i}`)?.suggestion.state), ["accepted", "accepted"], "the accepted suggestions stay on the version they were made on");
  });
});

test("dropDraft with any other draft refuses as noDraft does, and mints nothing", async () => {
  await revising({ draft: "docs/plan/drafts/newer", accepted: 0 }, async ({ db, store, docRef, objects }) => {
    const result = await revise(db, docRef, "<p>Plan, from GitHub</p>", { dropDraft: DRAFT });
    assert.equal(result.status, 409);
    assert.equal(result.currentVersion, "v1");
    assert.match(result.error, /saved a draft/);
    assert.equal(store.has("docs/plan/versions/v2"), false);
    assert.equal(store.get("docs/plan").draft.storagePrefix, "docs/plan/drafts/newer", "the other draft stays");
    assert.equal(draftedIn(objects, "docs/plan/drafts/newer"), true);
  });
});

test("a deduplicated revise lets the draft it names go too, its live session retired; another draft or a newer version refuses", async () => {
  await revising({ draft: DRAFT, accepted: 1 }, async ({ db, store, docRef, objects }) => {
    const result = await revise(db, docRef, PAGE, { dropDraft: DRAFT });
    assert.deepEqual([result.versionId, result.deduped], ["v1", true], JSON.stringify(result));
    assert.equal(store.has("docs/plan/versions/v2"), false, "nothing minted");
    assert.equal(store.get("docs/plan").draft, undefined, "the draft went all the same");
    assert.notEqual(store.get("docs/plan").liveEpoch, "e0", "its live session is retired");
    assert.equal(draftedIn(objects, DRAFT), false);
    assert.equal(store.get("docs/plan/versions/v1/annotations/s0").suggestion.state, "accepted");
  });
  await revising({ draft: "docs/plan/drafts/newer" }, async ({ db, store, docRef }) => {
    const result = await revise(db, docRef, PAGE, { dropDraft: DRAFT });
    assert.equal(result.status, 409);
    assert.match(result.error, /saved a draft/);
    assert.equal(store.get("docs/plan").draft.storagePrefix, "docs/plan/drafts/newer");
  });
  // Moved on since its base: the dedup is against the base, and the draft of the version now current is never let go of here.
  await revising({ draft: DRAFT, current: "v2" }, async ({ db, store, docRef }) => {
    store.set("docs/plan/versions/v2", stored([["index.html", "<p>Plan, v2</p>"]]));
    const result = await revise(db, docRef, PAGE, { dropDraft: DRAFT });
    assert.equal(result.status, 409);
    assert.match(result.error, /newer version/);
    assert.equal(store.get("docs/plan").draft.storagePrefix, DRAFT);
  });
  // With no draft at all, it is just the dedup.
  await revising({}, async ({ db, store, docRef }) => {
    const result = await revise(db, docRef, PAGE, { dropDraft: DRAFT });
    assert.deepEqual([result.versionId, result.deduped], ["v1", true]);
    assert.equal(store.get("docs/plan").liveEpoch, "e0", "nothing retired");
  });
});

test("a revise without dropDraft treats a draft exactly as before (ruling 5a-R1)", async () => {
  // noDraft: any draft refuses, and a dedup leaves it alone.
  await revising({ draft: DRAFT }, async ({ db, store, docRef, objects }) => {
    const refused = await revise(db, docRef, "<p>Plan, from GitHub</p>", { noDraft: true });
    assert.equal(refused.status, 409);
    assert.match(refused.error, /saved a draft/);
    assert.equal(store.get("docs/plan").draft.storagePrefix, DRAFT);
    const same = await revise(db, docRef, PAGE, { noDraft: true });
    assert.deepEqual([same.versionId, same.deduped], ["v1", true]);
    assert.equal(store.get("docs/plan").draft.storagePrefix, DRAFT, "a dedup lets no draft go");
    assert.equal(store.get("docs/plan").liveEpoch, "e0");
    assert.equal(draftedIn(objects, DRAFT), true);
  });
  // Neither: accepted suggestions in the draft refuse, and otherwise the mint replaces the draft, as every update does.
  await revising({ draft: DRAFT, accepted: 1 }, async ({ db, store, docRef }) => {
    const held = await revise(db, docRef, "<p>Plan, from GitHub</p>");
    assert.equal(held.acceptedInDraft, 1, JSON.stringify(held));
    assert.equal(store.has("docs/plan/versions/v2"), false);
  });
  await revising({ draft: DRAFT }, async ({ db, store, docRef, objects }) => {
    const result = await revise(db, docRef, "<p>Plan, from GitHub</p>");
    assert.equal(result.versionId, "v2");
    assert.equal(store.get("docs/plan").draft, undefined);
    assert.equal(draftedIn(objects, DRAFT), false);
  });
});

/** What a revise without dropDraft made of Firestore before dropDraft existed, counted on that source. */
const BEFORE = {
  accepted: { reads: 5, writes: 0, transactions: 0, batches: 0 },
  drafted: { reads: 11, writes: 0, transactions: 1, batches: 0 },
  deduped: { reads: 2, writes: 0, transactions: 0, batches: 0 },
  minted: { reads: 11, writes: 4, transactions: 2, batches: 0 },
};

test("without dropDraft, a revise makes the Firestore operations it made before (ruling 5a-R1)", async () => {
  const { countOps } = require("./opcount.js");
  const counted = async (state, extra, page) => {
    let got;
    await revising(state, async ({ db, docRef }) => {
      const ops = countOps(db);
      await withFakeAdmin({ db: ops.db }, () => revise(ops.db, ops.db.doc(docRef.path), page, extra));
      got = ops.counts();
    });
    return got;
  };
  // Counted on the source before dropDraft: refused for accepted suggestions, refused for a draft, deduplicated over one, and minted.
  assert.deepEqual(await counted({ draft: DRAFT, accepted: 1 }, {}, "<p>Plan, from GitHub</p>"), BEFORE.accepted);
  assert.deepEqual(await counted({ draft: DRAFT }, { noDraft: true }, "<p>Plan, from GitHub</p>"), BEFORE.drafted);
  assert.deepEqual(await counted({ draft: DRAFT }, { noDraft: true }, PAGE), BEFORE.deduped);
  assert.deepEqual(await counted({}, { noDraft: true }, "<p>Plan, from GitHub</p>"), BEFORE.minted);
});

test("a deduplicated revise lets go of no draft its caller may not write: someone without edit rights, or a document in the Trash", async () => {
  // As the mint asks in its transaction: refused, the draft stays.
  const stranger = { uid: "u-stranger", email: "stranger@example.com", channel: "github", tokenId: "github:hb", via: "GitHub" };
  await revising({ draft: DRAFT }, async ({ db, store, docRef, objects }) => {
    const refused = await revise(db, docRef, PAGE, { dropDraft: DRAFT, actor: stranger, authorEmail: stranger.email });
    assert.equal(refused.status, 403, JSON.stringify(refused));
    assert.deepEqual([store.get("docs/plan").draft?.storagePrefix, store.get("docs/plan").liveEpoch, draftedIn(objects, DRAFT)], [DRAFT, "e0", true]);
  });
  await revising({ draft: DRAFT }, async ({ db, store, docRef, objects }) => {
    store.get("docs/plan").trashed = { at: new Date(), by: owner.email, folderId: "f" };
    const refused = await revise(db, docRef, PAGE, { dropDraft: DRAFT });
    assert.equal(refused.status, 409, JSON.stringify(refused));
    assert.deepEqual([store.get("docs/plan").draft?.storagePrefix, draftedIn(objects, DRAFT)], [DRAFT, true]);
  });
});
