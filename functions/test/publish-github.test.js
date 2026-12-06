// SPDX-License-Identifier: Apache-2.0
// A document GitHub brought: made under the id reserved for it, with its file's name, its version's fields and its record in its own batch, and every refusal saying its code (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");
const admin = require("firebase-admin");
const { createHash, randomBytes } = require("node:crypto");
const { fakeFirestore, withFakeAdmin } = require("./fakes.js");
const { publishNewDocument, NameTaken, PublishRefusal } = require("../lib/lib/publish.js");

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

test("fileName, versionFields and the together writes land in the document's batch, and a failed commit leaves none of them", async () => {
  const reservation = { root: "hb", path: "docs/Plan.md", reserved: { at: 1 } };
  const record = (versionId) => ({ root: "hb", path: "docs/Plan.md", version: versionId, paths: { "docs/Plan.md": "b".repeat(40) } });
  const extra = (db, given) => ({
    docId: "plan",
    exact: true,
    fileName: "Plan.md",
    // Only the fields a version owns for GitHub: nothing a caller passes stands in for the record's own.
    versionFields: { github: { commit: HEAD }, origin: "fork" },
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
    assert.deepEqual([v1.github, v1.origin], [{ commit: HEAD }, "upload"]);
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
