// SPDX-License-Identifier: Apache-2.0
// Guarantee O3 for a document filed in someone else's folder: outside every synced tree it costs what it cost before placements could sync, and carries no `sync` key (SPEC §27).

const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { fakeFirestore, withFakeAdmin, invoke } = require("./fakes.js");
const { countOps } = require("./opcount.js");
const { emptyGrants } = require("../lib/lib/access.js");
const { computeMembership } = require("../lib/lib/folders.js");
const presence = require("../lib/lib/presence.js");
const notify = require("../lib/email/notify.js");
const { organize } = require("../lib/index.js");

// What each request path made at 4a63d8f2 (0.50.1), where placements came and no sync code read them, the visibility and
// expiry paths included. These are measurements,
// not derivations: a change here is a change in what a deployment pays for a listing outside every tree, and has to be argued for.
const EXPECTED = {
  "file someone else's document in a folder of one's own, giving its people access": { reads: 12, writes: 6, transactions: 2, batches: 0 },
  "take it out of that folder again": { reads: 10, writes: 6, transactions: 2, batches: 0 },
  "its owner makes a listed document public": { reads: 6, writes: 3, transactions: 2, batches: 0 },
  "its owner makes the folder it is at home in public": { reads: 18, writes: 5, transactions: 4, batches: 0 },
  "a listed document's date passes": { reads: 8, writes: 5, transactions: 4, batches: 0 },
};

const saved = { presence: presence.syncPresenceAccess, mail: notify.sendInvitations };
beforeEach(() => {
  // Neither touches Firestore; the Realtime Database and Resend are not what O3 counts.
  presence.syncPresenceAccess = async () => {};
  notify.sendInvitations = async () => {};
});
afterEach(() => {
  presence.syncPresenceAccess = saved.presence;
  notify.sendInvitations = saved.mail;
});

const OWNER = "owner@example.com";
const OWNER_SESSION = { uid: "u-owner", email: OWNER, email_verified: true };
const DANA = { uid: "u-dana", email: "dana@example.com", email_verified: true };
const owned = (email, grants = emptyGrants(), extra = {}) => ({
  ownerUid: `u-${email.split("@")[0]}`, ownerEmail: email, ...grants, ...computeMembership(email, grants, null, new Map()), ...extra,
});
const folder = (email, name, grants) => owned(email, grants, { folderId: name, name, slug: name, parentId: null, ancestors: [], depth: 0, reach: {} });

/** The owner's folder `a` holding `d`, which Dana may edit, and Dana's own folder, shared with a friend of hers. Nothing is synced. */
function seed() {
  const a = folder(OWNER, "a");
  const grants = { ...emptyGrants(), editors: [DANA.email] };
  return {
    "folders/a": a,
    "folders/dana-f": folder(DANA.email, "dana-f", { ...emptyGrants(), viewers: ["pal@example.com"] }),
    "users/u-dana": { uid: DANA.uid, email: DANA.email },
    "docs/d": owned(OWNER, grants, { docId: "d", title: "d", slug: "d", currentVersion: "v1", folderId: "a", visibility: "private", ...computeMembership(OWNER, grants, a, new Map()) }),
    "docs/d/versions/v1": { entry: "index.html" },
  };
}

const post = (body) => invoke(organize, { headers: { cookie: "__session=s" }, body });

/** Run `body` against a counted database, with the world as `before` left it, and compare with what was measured. */
async function scenario(label, before, body) {
  const { db, store } = fakeFirestore(seed());
  await withFakeAdmin({ db, sessions: { s: DANA, o: OWNER_SESSION } }, () => before(db));
  const ops = countOps(db);
  const was = new Map([...store].map(([p, d]) => [p, JSON.stringify(d)]));
  await withFakeAdmin({ db: ops.db, sessions: { s: DANA, o: OWNER_SESSION } }, () => body(ops.db));
  if (process.env.O3_PRINT) console.log(label, JSON.stringify(ops.counts()), "\n  " + ops.log().join("\n  "));
  assert.ok(!ops.writtenKeys().includes("sync"), `${label}: a written payload carries a sync key`);
  const collections = ops.writtenPaths().flatMap((p) => p.split("/").filter((_, i) => i % 2 === 0));
  assert.deepEqual(collections.filter((c) => c.startsWith("github")), [], `${label}: a write reached a github collection`);
  const written = new Set(ops.writtenPaths());
  const changed = [...new Set([...was.keys(), ...store.keys()])].filter((p) => was.get(p) !== JSON.stringify(store.get(p)));
  assert.deepEqual(changed.filter((p) => !written.has(p)), [], `${label}: documents changed without a counted write`);
  for (const [path, data] of store) assert.ok(!JSON.stringify(data).includes('"sync"'), `${label}: ${path} holds a sync key`);
  assert.deepEqual(ops.counts(), EXPECTED[label], label);
  return store;
}

test("a placement into an unsynced folder adds no Firestore operation", async () => {
  const filed = await scenario("file someone else's document in a folder of one's own, giving its people access", async () => {}, async () => {
    const r = await post({ kind: "doc", id: "d", op: "move", targetFolderId: "dana-f", role: "editor" });
    assert.equal(r.status, 200, JSON.stringify(r.body));
  });
  assert.deepEqual(filed.get("docs/d").placedIn, ["dana-f"]);
  assert.ok(filed.get("docs/d").members.includes("pal@example.com"), "Dana's folder's people read it now");
  const out = await scenario(
    "take it out of that folder again",
    () => post({ kind: "doc", id: "d", op: "move", targetFolderId: "dana-f", role: "editor" }),
    async () => {
      const r = await post({ kind: "doc", id: "d", op: "move", removeFrom: "dana-f" });
      assert.equal(r.status, 200, JSON.stringify(r.body));
    },
  );
  assert.deepEqual(out.get("docs/d").placedIn, []);
});

test("a placement into an unsynced folder writes no kick (O3)", async () => {
  // With sync on, so the kick a moved sync home writes is in play: outside every tree there is none, and nothing more is paid.
  const flag = process.env.BIKESHED_GITHUB_SYNC;
  process.env.BIKESHED_GITHUB_SYNC = "everyone";
  try {
    const filed = await scenario("file someone else's document in a folder of one's own, giving its people access", async () => {}, async () => {
      assert.equal((await post({ kind: "doc", id: "d", op: "move", targetFolderId: "dana-f", role: "editor" })).status, 200);
    });
    assert.deepEqual([...filed.keys()].filter((p) => p.startsWith("githubKicks/")), []);
    // At home in a synced tree, listed outside every tree: its sync home stays where it was, so nothing is kicked here either.
    const { db, store } = fakeFirestore({
      ...seed(),
      "folders/a": { ...seed()["folders/a"], sync: { root: "a", conn: "c".repeat(64), isRoot: true } },
      "docs/d": { ...seed()["docs/d"], sync: { root: "a", conn: "c".repeat(64) } },
    });
    await withFakeAdmin({ db, sessions: { s: DANA } }, async () => {
      assert.equal((await post({ kind: "doc", id: "d", op: "move", targetFolderId: "dana-f", role: "editor" })).status, 200);
    });
    assert.deepEqual(store.get("docs/d").sync, { root: "a", conn: "c".repeat(64) });
    assert.deepEqual([...store.keys()].filter((p) => p.startsWith("githubKicks/")), []);
  } finally {
    if (flag === undefined) delete process.env.BIKESHED_GITHUB_SYNC; else process.env.BIKESHED_GITHUB_SYNC = flag;
  }
});

test("a listed document outside every synced tree that turns public or private, by its own setting, its home folder's or its date, writes no kick and costs what it did (O3)", async () => {
  const { setVisibility } = require("../lib/index.js");
  const { expireDocument } = require("../lib/lib/expire.js");
  const asOwner = (handler, body) => invoke(handler, { headers: { cookie: "__session=o" }, body });
  const listed = () => post({ kind: "doc", id: "d", op: "move", targetFolderId: "dana-f", role: "editor" });
  const flag = process.env.BIKESHED_GITHUB_SYNC;
  process.env.BIKESHED_GITHUB_SYNC = "everyone";
  try {
    for (const [label, before, body] of [
      ["its owner makes a listed document public", listed, async () => {
        assert.equal((await asOwner(setVisibility, { docId: "d", visibility: "public" })).status, 200);
      }],
      ["its owner makes the folder it is at home in public", listed, async () => {
        assert.equal((await asOwner(setVisibility, { folderId: "a", visibility: "public" })).status, 200);
      }],
      ["a listed document's date passes", async (db) => {
        await listed();
        await db.collection("docs").doc("d").set({ visibility: "public", expiresAt: 1000 }, { merge: true });
      }, async (db) => {
        assert.equal(await expireDocument(db, "d", 2000), "expired");
      }],
    ]) {
      const store = await scenario(label, before, body);
      assert.deepEqual([...store.keys()].filter((p) => p.startsWith("githubKicks/")), [], label);
    }
  } finally {
    if (flag === undefined) delete process.env.BIKESHED_GITHUB_SYNC; else process.env.BIKESHED_GITHUB_SYNC = flag;
  }
});
