// SPDX-License-Identifier: Apache-2.0
// What an agent reads of GitHub sync: a synced document's file name and where it stands, a synced folder's repository and state, named only to whoever can read the folder that syncs (SPEC §19, §27).

const test = require("node:test");
const assert = require("node:assert/strict");
const admin = require("firebase-admin");
const { Timestamp } = require("firebase-admin/firestore");

const { fakeFirestore, withFakeAdmin } = require("./fakes.js");
const { countOps } = require("./opcount.js");
const { toolByName } = require("../lib/mcp/tools.js");
const { emptyGrants } = require("../lib/lib/access.js");
const { computeMembership } = require("../lib/lib/folders.js");
const { connectionId } = require("../lib/lib/github/ids.js");
const presence = require("../lib/lib/presence.js");
const notify = require("../lib/email/notify.js");

const OWNER = { uid: "u-owner", emailLower: "owner@example.com" };
const ANA = { uid: "u-ana", emailLower: "ana@example.com" };
const STRANGER = { uid: "u-stranger", emailLower: "stranger@example.com" };
const T0 = Timestamp.fromMillis(1_700_000_000_000);
const C1 = connectionId(101, "main");
const REPO = "acme/handbook";
const WEB = "https://github.com";

const own = (extra = {}) => ({
  ownerUid: OWNER.uid,
  ownerEmail: OWNER.emailLower,
  ...emptyGrants(),
  ...computeMembership(OWNER.emailLower, emptyGrants(), null, new Map()),
  createdAt: T0,
  updatedAt: T0,
  ...extra,
});
const folder = (id, name, parentId = null, ancestors = [], extra = {}) =>
  own({ folderId: id, name, slug: name.toLowerCase(), parentId, ancestors, depth: ancestors.length, reach: {}, ...extra });

const ROOT_SYNC = { root: "R", conn: C1, isRoot: true, state: "connected", repo: REPO, branch: "main", path: "docs", attention: { count: 3, folders: { C: 2 } } };
const IN_R = { root: "R", conn: C1 };

/**
 * R ("Handbook") is a mapping root syncing `docs` of acme/handbook on main;
 * C ("Contracts") is beneath it and D ("Drafts") beneath C. P ("Plain") and
 * P1 ("Inner") beneath it carry no marker, the twins R and C are measured
 * against.
 */
function seed() {
  return {
    [`githubConnections/${C1}`]: { repoFullName: REPO, branch: "main", state: "connected", ownerUid: OWNER.uid },
    "folders/R": folder("R", "Handbook", null, [], { sync: ROOT_SYNC }),
    "folders/C": folder("C", "Contracts", "R", ["R"], { sync: IN_R }),
    "folders/D": folder("D", "Drafts", "C", ["R", "C"], { sync: IN_R }),
    "folders/P": folder("P", "Plain"),
    "folders/P1": folder("P1", "Inner", "P", ["P"]),
  };
}

function bucketOf(objects) {
  const object = (name) => ({
    name,
    download: async () => {
      if (!objects.has(name)) throw Object.assign(new Error(`no object ${name}`), { code: 404 });
      return [objects.get(name)];
    },
    save: async (data, opts) => {
      if (opts?.preconditionOpts?.ifGenerationMatch === 0 && objects.has(name)) throw Object.assign(new Error("exists"), { code: 412 });
      objects.set(name, Buffer.from(data));
    },
    exists: async () => [objects.has(name)],
    copy: async (to, opts) => {
      if (opts?.preconditionOpts?.ifGenerationMatch === 0 && objects.has(to)) throw Object.assign(new Error("exists"), { code: 412 });
      objects.set(to, objects.get(name));
    },
  });
  return { file: object, getFiles: async ({ prefix }) => [[...objects.keys()].filter((k) => k.startsWith(prefix)).map(object)] };
}

/**
 * A world with documents published into it as the app publishes them, then
 * each given the status a sync pass would have written: `patch` maps a
 * document's id to the fields laid over its record.
 */
async function withWorld(fn) {
  const { db, store } = fakeFirestore(seed());
  const bucket = bucketOf(new Map());
  const saved = ["storage", "database"].map((k) => [k, Object.getOwnPropertyDescriptor(admin, k)]);
  const env = { bucket: process.env.BIKESHED_BUCKET, origin: process.env.BIKESHED_PUBLIC_ORIGIN };
  const hooks = { presence: presence.syncPresenceAccess, invite: notify.sendInvitations };
  process.env.BIKESHED_BUCKET = "test-bucket";
  process.env.BIKESHED_PUBLIC_ORIGIN = "https://example.test";
  Object.defineProperty(admin, "storage", { configurable: true, value: () => ({ bucket: () => bucket }) });
  Object.defineProperty(admin, "database", { configurable: true, value: () => { throw new Error("no Realtime Database configured"); } });
  presence.syncPresenceAccess = async () => {};
  notify.sendInvitations = async () => {};
  const as = (who, on = db) => ({
    db: on,
    caller: { ...who, channel: "mcp", tokenId: `t-${who.uid}` },
    actor: { uid: who.uid, email: who.emailLower, channel: "mcp", tokenId: `t-${who.uid}` },
  });
  const call = (name, who, args, on = db) => withFakeAdmin({ db: on }, () => toolByName(name).run(as(who, on), args));
  const publish = async (id, folderId) => {
    const made = await call("publish_document", OWNER, { title: id, id, content: `# ${id}\n\nWords.\n`, ...(folderId ? { folder: folderId } : {}) });
    assert.equal(made.docId, id);
  };
  const patch = (id, fields) => store.set(`docs/${id}`, { ...store.get(`docs/${id}`), ...fields });
  const status = (id, sync) => patch(id, { sync: { ...store.get(`docs/${id}`).sync, ...sync } });
  try {
    return await fn({ db, store, call, publish, patch, status });
  } finally {
    for (const [k, d] of saved) if (d) Object.defineProperty(admin, k, d); else delete admin[k];
    for (const [key, value] of [["BIKESHED_BUCKET", env.bucket], ["BIKESHED_PUBLIC_ORIGIN", env.origin]]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    presence.syncPresenceAccess = hooks.presence;
    notify.sendInvitations = hooks.invite;
  }
}

/** The keys of an answer in order, to say where the new ones sit. */
const keysOf = (answer) => Object.keys(answer);

test("get_document of a synced document gives its file name and where it stands, with the repository, for a reader of the mapped folder", async () => {
  await withWorld(async ({ call, publish, patch, status }) => {
    await publish("plan", "R");
    patch("plan", { fileName: "plan.md" });
    status("plan", { state: "synced", path: "docs/plan.md", shape: "file", sent: true });
    const got = await call("get_document", OWNER, { id: "plan" });
    assert.equal(got.fileName, "plan.md");
    assert.deepEqual(got.github, {
      state: "synced",
      repo: REPO,
      branch: "main",
      path: "docs/plan.md",
      url: `${WEB}/acme/handbook/blob/main/docs/plan.md`,
    });
    // After where it is filed, before the cursor: where an agent reads where a document is.
    const keys = keysOf(got);
    assert.ok(keys.indexOf("filedIn") < keys.indexOf("fileName"));
    assert.ok(keys.indexOf("fileName") < keys.indexOf("github"));
    assert.ok(keys.indexOf("github") < keys.indexOf("cursor"));

    // A held one says why, and a conflict its pull request.
    status("plan", { state: "conflict", reason: "changed-on-github", pr: 7, there: ["docs/plan.md"] });
    const conflict = await call("get_document", OWNER, { id: "plan" });
    assert.deepEqual(conflict.github, {
      state: "conflict",
      reason: "changed-on-github",
      pr: 7,
      repo: REPO,
      branch: "main",
      path: "docs/plan.md",
      url: `${WEB}/acme/handbook/blob/main/docs/plan.md`,
    });
  });
});

test("get_document of a synced document names no repository, branch, path or url to a reader who can't read the mapped folder", async () => {
  await withWorld(async ({ call, publish, patch, status }) => {
    await publish("plan", "R");
    patch("plan", { fileName: "plan.md" });
    status("plan", { state: "held", reason: "editing", path: "docs/plan.md", shape: "file", sent: true, pr: 4 });
    await call("set_document_access", OWNER, { id: "plan", add: [{ principal: ANA.emailLower, role: "viewer" }] });
    const got = await call("get_document", ANA, { id: "plan" });
    assert.deepEqual(got.github, { state: "held", reason: "editing", pr: 4 });
    assert.equal(got.fileName, "plan.md", "its file name is the document's own, said to every member");
    const text = JSON.stringify(got);
    // Anywhere in the answer, not only under `github`: its path is `filedIn`'s and the url the document's own, so neither key is looked for.
    for (const secret of ["acme", "handbook", "docs/plan.md", "github.com", '"branch"', '"repo"']) {
      assert.ok(!text.includes(secret), `${secret} is in the answer`);
    }
    // The owner reads the same document and is told where.
    assert.equal((await call("get_document", OWNER, { id: "plan" })).github.repo, REPO);
  });
});

/** A name that would tell a stranger something, on a refused document with a pull request: everything its status could give away. */
const SECRET_NAME = "secret-client-name.md";
async function refusedPlan({ publish, patch, status }) {
  await publish("plan", "C");
  patch("plan", { fileName: SECRET_NAME });
  status("plan", { state: "refused", reason: "credential", pr: 4, path: `docs/Contracts/${SECRET_NAME}`, shape: "file", sent: true });
}

/** Every way to read a document without being a member of it, each opened by its owner: what a stranger sends with the id. */
const STRANGER_ROUTES = [
  ["the document's own link", async ({ call }) => ({ k: (await call("set_document_visibility", OWNER, { id: "plan", visibility: "unlisted" })).linkToken })],
  ["a public document", async ({ call }) => { await call("set_document_visibility", OWNER, { id: "plan", visibility: "public" }); return {}; }],
  ["a folder's link", async ({ call }) => ({ k: (await call("set_folder_visibility", OWNER, { id: "R", visibility: "unlisted" })).linkToken })],
  ["a public folder", async ({ call }) => { await call("set_folder_visibility", OWNER, { id: "R", visibility: "public" }); return {}; }],
];

for (const [route, open] of STRANGER_ROUTES) {
  test(`get_document says nothing of a synced document's file name or GitHub to somebody who isn't a member of it: ${route}`, async () => {
    await withWorld(async (w) => {
      await refusedPlan(w);
      const got = await w.call("get_document", STRANGER, { id: "plan", ...(await open(w)) });
      assert.equal(got.title, "plan", "they do read it");
      assert.deepEqual(["fileName", "github"].filter((k) => Object.hasOwn(got, k)), [], "neither key");
      // Anywhere in the answer. `"state"` and `"reason"` are keys nothing else in it has.
      const text = JSON.stringify(got);
      for (const secret of [SECRET_NAME, "credential", "refused", "github", "acme", '"state"', '"reason"', '"pr"']) assert.ok(!text.includes(secret), `${secret} is in ${text}`);
      // Its owner, at the same level, is still told.
      assert.equal((await w.call("get_document", OWNER, { id: "plan" })).fileName, SECRET_NAME);
    });
  });
}

test("get_document tells a member how a synced document stands, shared with directly or through a folder, whatever its visibility", async () => {
  await withWorld(async (w) => {
    await refusedPlan(w);
    const STANDS = { state: "refused", reason: "credential", pr: 4 };
    const read = async () => { const got = await w.call("get_document", ANA, { id: "plan" }); return { fileName: got.fileName, github: got.github }; };
    const THERE = { ...STANDS, repo: REPO, branch: "main", path: `docs/Contracts/${SECRET_NAME}` };
    // Directly, alone.
    await w.call("set_document_access", OWNER, { id: "plan", add: [{ principal: ANA.emailLower, role: "viewer" }] });
    assert.deepEqual(await read(), { fileName: SECRET_NAME, github: STANDS }, "a direct member");
    // A public document's member is a member first.
    await w.call("set_document_visibility", OWNER, { id: "plan", visibility: "public" });
    assert.deepEqual(await read(), { fileName: SECRET_NAME, github: STANDS }, "a member of a public document");
    await w.call("set_document_visibility", OWNER, { id: "plan", visibility: "private" });
    await w.call("set_document_access", OWNER, { id: "plan", remove: [ANA.emailLower] });
    assert.equal(await message(w.call("get_document", ANA, { id: "plan" })), 'no document with id "plan"', "no way in is left");
    // Through the folder it is filed in, which isn't the one that syncs.
    await w.call("set_folder_access", OWNER, { id: "C", add: [{ principal: ANA.emailLower, role: "viewer" }] });
    assert.deepEqual(await read(), { fileName: SECRET_NAME, github: STANDS }, "a member of the folder it is in");
    await w.call("set_folder_access", OWNER, { id: "C", remove: [ANA.emailLower] });
    // Through the folder that syncs, two levels up: the repository too.
    await w.call("set_folder_access", OWNER, { id: "R", add: [{ principal: ANA.emailLower, role: "viewer" }] });
    const through = await read();
    assert.equal(through.fileName, SECRET_NAME, "a member of the folder that syncs");
    delete through.github.url;
    assert.deepEqual(through.github, THERE);
  });
});

test("a synced document read by somebody who isn't a member of it costs what an unsynced one does", async () => {
  await withWorld(async (w) => {
    await w.publish("twin-plain", "P");
    await w.publish("twin-synced", "R");
    w.patch("twin-synced", { fileName: SECRET_NAME });
    w.status("twin-synced", { state: "synced", path: "docs/twin-synced.md", shape: "file", sent: true });
    const cost = {};
    for (const id of ["twin-plain", "twin-synced"]) {
      await w.call("set_document_visibility", OWNER, { id, visibility: "public" });
      // Once first, so neither pays for saving its cursor.
      await w.call("get_document", STRANGER, { id });
      cost[id] = await readsOf(w, "get_document", STRANGER, { id });
    }
    assert.equal(cost["twin-synced"].reads, cost["twin-plain"].reads, cost["twin-synced"].log.join("\n"));
    assert.ok(!cost["twin-synced"].log.some((l) => l.includes("githubConnections")), cost["twin-synced"].log.join("\n"));
  });
});

test("get_document names no repository through a root that is no longer the mapping's on its connection", async () => {
  await withWorld(async ({ store, call, publish, status }) => {
    await publish("plan", "R");
    status("plan", { state: "synced", path: "docs/plan.md", shape: "file", sent: true });
    const root = store.get("folders/R");
    // Being removed: the root's marker gone ahead of the document's, or moved to another connection.
    for (const sync of [{ root: "R", conn: C1 }, { ...ROOT_SYNC, conn: connectionId(202, "main") }, undefined]) {
      store.set("folders/R", { ...root, sync });
      const got = await call("get_document", OWNER, { id: "plan" });
      assert.deepEqual(got.github, { state: "synced" }, JSON.stringify(sync));
      assert.ok(!JSON.stringify(got).includes("acme"));
    }
    store.set("folders/R", root);
    assert.equal((await call("get_document", OWNER, { id: "plan" })).github.repo, REPO);
  });
});

test("url is a blob link while synced, a tree link for a directory, and absent while GitHub doesn't hold it at its path", async () => {
  await withWorld(async ({ call, publish, status }) => {
    await publish("deck", "C");
    status("deck", { state: "synced", path: "docs/Contracts/deck", shape: "directory", sent: true });
    assert.equal((await call("get_document", OWNER, { id: "deck" })).github.url, `${WEB}/acme/handbook/tree/main/docs/Contracts/deck`);
    // Held, with GitHub holding a file inside its directory: still there.
    status("deck", { state: "held", reason: "editing", there: ["docs/Contracts/deck/index.md"] });
    assert.equal((await call("get_document", OWNER, { id: "deck" })).github.url, `${WEB}/acme/handbook/tree/main/docs/Contracts/deck`);

    await publish("gone", "R");
    status("gone", { state: "held", reason: "removed-on-github", path: "docs/gone.md", shape: "file", sent: true, there: [] });
    const gone = (await call("get_document", OWNER, { id: "gone" })).github;
    assert.deepEqual(gone, { state: "held", reason: "removed-on-github", repo: REPO, branch: "main", path: "docs/gone.md" });

    await publish("moved", "R");
    status("moved", { state: "held", reason: "moved-on-github", path: "docs/old.md", shape: "file", sent: true, there: ["docs/new.md"] });
    assert.ok(!("url" in (await call("get_document", OWNER, { id: "moved" })).github), "moved on GitHub: not at its own path");

    // A path that only starts the same is not inside it.
    status("deck", { there: ["docs/Contracts/deck-old/index.md"] });
    assert.ok(!("url" in (await call("get_document", OWNER, { id: "deck" })).github));
    // Nor is a file's path with something after it.
    status("moved", { there: ["docs/old.md/x"] });
    assert.ok(!("url" in (await call("get_document", OWNER, { id: "moved" })).github));
  });
});

test("a document filed in a tree before its first pass has github with no state", async () => {
  await withWorld(async ({ call, publish }) => {
    await publish("fresh", "C");
    const got = await call("get_document", OWNER, { id: "fresh" });
    assert.deepEqual(got.github, { repo: REPO, branch: "main" });
    assert.ok(!("fileName" in got), "no name until it first goes out");
    // To a reader who can't read the mapped folder it has nothing to say yet, and so says nothing: never an empty object.
    await call("set_document_access", OWNER, { id: "fresh", add: [{ principal: ANA.emailLower, role: "viewer" }] });
    assert.ok(!("github" in (await call("get_document", ANA, { id: "fresh" }))));
  });
});

test("a document that left a tree keeps no fileName in the answer, though its record keeps the name", async () => {
  await withWorld(async ({ store, call, publish, patch }) => {
    await publish("left", "P");
    patch("left", { fileName: "left.md" });
    const got = await call("get_document", OWNER, { id: "left" });
    assert.ok(!("fileName" in got));
    assert.ok(!("github" in got));
    assert.equal(store.get("docs/left").fileName, "left.md");
  });
});

test("get_folder of a synced folder gives its repository, branch, own path, state and attention; a folder beneath the root gives its subtree's count", async () => {
  await withWorld(async ({ store, call }) => {
    const root = await call("get_folder", OWNER, { id: "R" });
    assert.deepEqual(root.github, { repo: REPO, branch: "main", path: "docs", state: "connected", attention: 3 });
    assert.equal(keysOf(root).at(-1), "github", "after canWrite");
    assert.deepEqual((await call("get_folder", OWNER, { id: "C" })).github, { repo: REPO, branch: "main", path: "docs/Contracts", state: "connected", attention: 2 });
    assert.deepEqual((await call("get_folder", OWNER, { id: "D" })).github, { repo: REPO, branch: "main", path: "docs/Contracts/Drafts", state: "connected", attention: 0 });

    // Paused, with its reason, and nothing needing attention said as 0; a mapping at the repository's root has an empty path.
    store.set("folders/R", { ...store.get("folders/R"), sync: { root: "R", conn: C1, isRoot: true, state: "paused", reason: "repo-gone", repo: REPO, branch: "main", path: "" } });
    assert.deepEqual((await call("get_folder", OWNER, { id: "R" })).github, { repo: REPO, branch: "main", path: "", state: "paused", reason: "repo-gone", attention: 0 });
    assert.deepEqual((await call("get_folder", OWNER, { id: "C" })).github, { repo: REPO, branch: "main", path: "Contracts", state: "paused", reason: "repo-gone", attention: 0 });
  });
});

test("get_folder names a synced folder's path only through folders the caller can read, and its repository to any member", async () => {
  await withWorld(async ({ call }) => {
    // Ana is a member of Drafts alone: Contracts above it is `…` to her everywhere, so its name is in no path she is told.
    await call("set_folder_access", OWNER, { id: "D", add: [{ principal: ANA.emailLower, role: "viewer" }] });
    const drafts = await call("get_folder", ANA, { id: "D" });
    assert.deepEqual(drafts.github, { repo: REPO, branch: "main", state: "connected", attention: 0 });
    assert.ok(!JSON.stringify(drafts).includes("Contracts"), JSON.stringify(drafts));
    assert.equal(drafts.path, "…/…/Drafts", "as filedIn masks them");
    // The owner reads the same folder through every level.
    assert.equal((await call("get_folder", OWNER, { id: "D" })).github.path, "docs/Contracts/Drafts");

    // A member of Contracts reads Drafts through it: the root's own name is never in the path, so the root need not be readable.
    await call("set_folder_access", OWNER, { id: "C", add: [{ principal: STRANGER.emailLower, role: "viewer" }] });
    assert.equal((await call("get_folder", STRANGER, { id: "D" })).github.path, "docs/Contracts/Drafts");
    assert.equal((await call("get_folder", STRANGER, { id: "C" })).github.path, "docs/Contracts");
  });
});

test("get_folder through a folder's link gains nothing", async () => {
  await withWorld(async ({ call, publish }) => {
    await publish("plan", "R");
    const key = (await call("set_folder_visibility", OWNER, { id: "R", visibility: "unlisted" })).linkToken;
    for (const id of ["R", "C"]) {
      const got = await call("get_folder", STRANGER, { id, k: key });
      assert.equal(got.viaLink, true);
      assert.ok(!JSON.stringify(got).includes("github"), `${id}: ${JSON.stringify(got)}`);
      assert.ok(!JSON.stringify(got).includes("acme"));
    }
    // A document read through that link is read by somebody who can't read the mapped folder: no repository there either.
    const doc = await call("get_document", STRANGER, { id: "plan", k: key });
    assert.ok(!JSON.stringify(doc).includes("acme"));
  });
});

/**
 * What reading an item outside sync cost at 6a11d1d9, before agents read sync, measured there: get_document of a document filed
 * in a top-level folder, read again by the same credential (the record and its address, its version, its read counter, its
 * folder for `filedIn`, its change log and the credential's cursor), and get_folder of a member's folder one level down (the
 * folder, then it and its parent for its path, and the parent again for its audience).
 */
const PLAIN_DOCUMENT_READS = 7;
const PLAIN_FOLDER_READS = 4;

/**
 * Reads made by one tool call, counted at the Firestore boundary. Storage is
 * not counted: these are the reads a marker could add.
 */
async function readsOf(w, tool, who, args) {
  const ops = countOps(w.db);
  await w.call(tool, who, args, ops.db);
  return { reads: ops.counts().reads, log: ops.log().filter((l) => l.startsWith("read")) };
}

test("an unmarked document or folder makes no read beyond today's, and a marked one only the reads its answer needs", async () => {
  await withWorld(async (w) => {
    await w.publish("twin-plain", "P");
    await w.publish("twin-synced", "R");
    w.status("twin-synced", { state: "synced", path: "docs/twin-synced.md", shape: "file", sent: true });
    // Each read once first, so neither pays for saving its cursor and the two are measured alike.
    for (const id of ["twin-plain", "twin-synced"]) await w.call("get_document", OWNER, { id });

    // Today's, at 6a11d1d9: what a document or a folder outside sync cost before agents read sync. Pinned, not measured
    // against a twin, so a read added for every item is caught too.
    const plain = await readsOf(w, "get_document", OWNER, { id: "twin-plain" });
    assert.equal(plain.reads, PLAIN_DOCUMENT_READS, plain.log.join("\n"));
    assert.ok(!plain.log.some((l) => l.includes("githubConnections")));
    const plainFolder = await readsOf(w, "get_folder", OWNER, { id: "P1" });
    assert.equal(plainFolder.reads, PLAIN_FOLDER_READS, plainFolder.log.join("\n"));

    // A marked document reads its root and its connection; a marked folder, nothing its audience didn't read already.
    const synced = await readsOf(w, "get_document", OWNER, { id: "twin-synced" });
    assert.equal(synced.reads, plain.reads + 2, synced.log.join("\n"));
    const syncedFolder = await readsOf(w, "get_folder", OWNER, { id: "C" });
    assert.equal(syncedFolder.reads, plainFolder.reads, syncedFolder.log.join("\n"));
  });
});

// --- What agents change: a file's name, and who reads it on GitHub (Task 2) ------------------------------

/** Run `fn` with the flag at `value`, put back as it was after. */
async function withFlag(value, fn) {
  const was = process.env.BIKESHED_GITHUB_SYNC;
  if (value === undefined) delete process.env.BIKESHED_GITHUB_SYNC;
  else process.env.BIKESHED_GITHUB_SYNC = value;
  try {
    return await fn();
  } finally {
    if (was === undefined) delete process.env.BIKESHED_GITHUB_SYNC;
    else process.env.BIKESHED_GITHUB_SYNC = was;
  }
}

/** The repository's visibility, as a pass writes it on the connection and on the root's marker, beside R's own mapping. */
function repoIs(store, visibility) {
  store.set(`githubConnections/${C1}/mappings/R`, { folderId: "R", path: "docs", state: "connected" });
  store.set(`githubConnections/${C1}`, { ...store.get(`githubConnections/${C1}`), visibility, private: visibility === "private" });
  store.set("folders/R", { ...store.get("folders/R"), sync: { ...store.get("folders/R").sync, visibility } });
}

/** The events a document's log holds, oldest first as written. */
const eventsOf = (store, id) => [...store.entries()].filter(([k]) => k.startsWith(`docs/${id}/events/`)).map(([, v]) => v);

const message = async (promise) => {
  try {
    await promise;
  } catch (e) {
    return e.message;
  }
  return "it was not refused";
};

test("rename_document fileName renames a synced document's file for its editor, mints no version and logs file.renamed on the agent's channel", async () => {
  await withWorld(async ({ store, call, publish, patch }) => {
    await publish("plan", "R");
    patch("plan", { fileName: "plan.md" });
    const before = store.get("docs/plan");
    const versions = [...store.keys()].filter((k) => k.startsWith("docs/plan/versions/")).length;
    const got = await call("rename_document", OWNER, { id: "plan", fileName: "  the-plan.md " });
    assert.deepEqual(got, { id: "plan", fileName: "the-plan.md", address: "plan", url: "https://example.test/d/plan" });
    const after = store.get("docs/plan");
    assert.equal(after.fileName, "the-plan.md");
    assert.equal(after.currentVersion, before.currentVersion, "no version");
    assert.equal(after.title, before.title, "its title as it was");
    assert.equal([...store.keys()].filter((k) => k.startsWith("docs/plan/versions/")).length, versions, "no version minted");
    const renamed = eventsOf(store, "plan").filter((e) => e.type === "file.renamed");
    assert.equal(renamed.length, 1);
    assert.deepEqual(renamed[0].data, { from: "plan.md", to: "the-plan.md" });
    assert.equal(renamed[0].actor.channel, "mcp", "on the agent's own channel");
    // The name it already has changes nothing, and logs nothing.
    assert.equal((await call("rename_document", OWNER, { id: "plan", fileName: "the-plan.md" })).fileName, "the-plan.md");
    assert.equal(eventsOf(store, "plan").filter((e) => e.type === "file.renamed").length, 1);
    // renameFile's own rules hold: a Markdown document's name ends in .md.
    assert.equal(await message(call("rename_document", OWNER, { id: "plan", fileName: "plan.txt" })), "A Markdown document's file name ends in .md or .markdown.");
    assert.equal(store.get("docs/plan").fileName, "the-plan.md");
  });
});

test("rename_document fileName is refused for an open editor and for a reader, in renameFile's words", async () => {
  await withWorld(async ({ store, call, publish, patch }) => {
    await publish("plan", "R");
    patch("plan", { fileName: "plan.md" });
    await call("set_document_access", OWNER, { id: "plan", add: [{ principal: ANA.emailLower, role: "viewer" }] });
    const EDITORS = "Only the document's editors can change its file name.";
    assert.equal(await message(call("rename_document", ANA, { id: "plan", fileName: "ana.md" })), EDITORS, "a reader");
    // Open editing lets a stranger retitle it, never rename its file.
    patch("plan", { visibility: "public", publicEdit: true });
    assert.equal(await message(call("rename_document", STRANGER, { id: "plan", fileName: "stranger.md" })), EDITORS, "an open editor");
    assert.equal(store.get("docs/plan").fileName, "plan.md");
    assert.equal(eventsOf(store, "plan").filter((e) => e.type === "file.renamed").length, 0);
  });
});

test("rename_document fileName tells somebody open editing lets in the same of a synced document and an unsynced one, frozen or not, and an editor what is wrong", async () => {
  await withWorld(async ({ db, call, publish, patch }) => {
    await publish("plan", "R");
    await publish("plain", "P");
    for (const id of ["plan", "plain"]) patch(id, { fileName: "a.md", visibility: "public", publicEdit: true });
    const told = async (id, caller) => {
      const ops = countOps(db);
      const error = await message(call("rename_document", caller, { id, fileName: "b.txt" }, ops.db));
      return { error: error.replaceAll(id, "ID"), reads: ops.counts().reads };
    };
    const synced = await told("plan", STRANGER);
    assert.equal(synced.error, "Only the document's editors can change its file name.");
    assert.deepEqual(await told("plain", STRANGER), synced, "the same words for the same reads");
    // Its editors keep each refusal.
    assert.equal((await told("plan", OWNER)).error, "A Markdown document's file name ends in .md or .markdown.");
    assert.equal((await told("plain", OWNER)).error, "Only a document in a folder synced with GitHub has a file name.");
    // Past its date: absent to the stranger, frozen to its owner, synced or not.
    for (const id of ["plan", "plain"]) patch(id, { expiresAt: Timestamp.fromMillis(Date.now() - 60_000) });
    assert.deepEqual(await told("plain", STRANGER), await told("plan", STRANGER));
    const frozen = await told("plan", OWNER);
    assert.match(frozen.error, /has expired/);
    assert.equal((await told("plain", OWNER)).error, frozen.error);
  });
});

test("rename_document fileName outside a tree is refused with NO_FILE_NAME and reads nothing more", async (t) => {
  await withWorld(async (w) => {
    await w.publish("plain", "P");
    w.patch("plain", { fileName: "plain.md" });
    const NO_FILE_NAME = "Only a document in a folder synced with GitHub has a file name.";
    assert.equal(await message(w.call("rename_document", OWNER, { id: "plain", fileName: "other.md" })), NO_FILE_NAME);
    assert.equal(w.store.get("docs/plain").fileName, "plain.md");
    // What it reads is what a refused title reads, refused after the document is read: nothing more.
    const count = async (args) => {
      const ops = countOps(w.db);
      await message(w.call("rename_document", OWNER, args, ops.db));
      return { reads: ops.counts().reads, log: ops.log().filter((l) => l.startsWith("read")) };
    };
    const refusedTitle = await count({ id: "plain", title: "t".repeat(201) });
    const refusedFile = await count({ id: "plain", fileName: "other.md" });
    assert.equal(refusedFile.reads, refusedTitle.reads, refusedFile.log.join("\n"));
    assert.ok(!refusedFile.log.some((l) => l.includes("githubConnections") || l.includes("folders/")), refusedFile.log.join("\n"));
  });
});

test("rename_document fileName with title or address is refused before anything changes", async () => {
  await withWorld(async (w) => {
    await w.publish("plan", "R");
    w.patch("plan", { fileName: "plan.md" });
    const before = JSON.stringify(w.store.get("docs/plan"));
    const ON_ITS_OWN = "rename the file on its own, without a title or an address";
    for (const args of [{ title: "New" }, { address: "new-plan" }, { title: "New", address: "new-plan" }]) {
      const ops = countOps(w.db);
      assert.equal(await message(w.call("rename_document", OWNER, { id: "plan", fileName: "new.md", ...args }, ops.db)), ON_ITS_OWN, JSON.stringify(args));
      assert.equal(ops.counts().reads, 0, "refused before anything is read");
    }
    assert.equal(JSON.stringify(w.store.get("docs/plan")), before);
    // Nothing at all to change is refused as before, naming the file too.
    assert.match(await message(w.call("rename_document", OWNER, { id: "plan" })), /send title, address or both/);
  });
});

test("a publish into a synced folder answers access.github with the repository and its visibility for a reader of the mapped folder, and without them otherwise", async () => {
  await withFlag("everyone", () => withWorld(async ({ store, call }) => {
    repoIs(store, "private");
    const mine = await call("publish_document", OWNER, { title: "Plan", id: "plan", content: "# Plan\n", folder: "R" });
    assert.deepEqual(mine.access.github, { repo: REPO, visibility: "private" });
    assert.equal(keysOf(mine.access).at(-1), "github", "after who can read it here");

    // Ana edits Contracts alone: she can't read the mapped folder, so she learns it goes to GitHub, never where.
    await call("set_folder_access", OWNER, { id: "C", add: [{ principal: ANA.emailLower, role: "editor" }] });
    const hers = await call("publish_document", ANA, { title: "Notes", id: "notes", content: "# Notes\n", folder: "C" });
    assert.deepEqual(hers.access.github, { unnamed: true }, "never an empty object");
    for (const secret of ["acme", "handbook", '"visibility":"private"', "github.com"]) assert.ok(!JSON.stringify(hers).includes(secret), secret);

    // Every writer that answers access says the same: a move, a fork and a template copy's first publish read it after the write.
    const moved = await call("publish_document", OWNER, { title: "Loose", id: "loose", content: "# Loose\n" });
    assert.ok(!("github" in moved.access), "at the root: nothing of GitHub");
    assert.deepEqual((await call("move_document", OWNER, { id: "loose", folder: "C" })).access.github, { repo: REPO, visibility: "private" });
    assert.deepEqual((await call("fork_document", OWNER, { id: "loose", folder: "D" })).access.github, { repo: REPO, visibility: "private" });
    assert.ok(!("github" in (await call("fork_document", OWNER, { id: "loose", folder: "P" })).access), "forked outside the tree");

    // A mapping being removed sends nothing, so says nothing: its root's marker gone ahead of the document's, or the connection gone.
    const root = store.get("folders/R");
    store.set("folders/R", { ...root, sync: { root: "R", conn: C1 } });
    assert.ok(!("github" in (await call("move_document", OWNER, { id: "loose", folder: "D" })).access), "no longer the mapping's root");
    store.set("folders/R", root);
    const conn = store.get(`githubConnections/${C1}`);
    store.delete(`githubConnections/${C1}`);
    assert.ok(!("github" in (await call("move_document", OWNER, { id: "loose", folder: "C" })).access), "its connection gone");
    store.set(`githubConnections/${C1}`, conn);
  }));
});

test("a private document filed into a public repository's folder by somebody else answers withheld", async () => {
  await withFlag("everyone", () => withWorld(async ({ store, call }) => {
    repoIs(store, "public");
    // Ana's own private document, shared with the owner as an editor, who files it in Contracts, giving its people access:
    // it syncs through that listing, and a public repository may not hold it.
    await call("set_folder_access", OWNER, { id: "P", add: [{ principal: ANA.emailLower, role: "editor" }] });
    await call("publish_document", ANA, { title: "Travel", id: "travel", content: "# Travel\n", folder: "P" });
    await call("set_document_access", ANA, { id: "travel", add: [{ principal: OWNER.emailLower, role: "editor" }] });
    const filed = await call("move_document", OWNER, { id: "travel", folder: "C", role: "viewer" });
    assert.equal(store.get("docs/travel").sync.via, "C", "it syncs through the owner's listing");
    assert.deepEqual(filed.access.github, { repo: REPO, visibility: "public", withheld: true });
    // Public itself, it goes.
    await call("set_document_visibility", ANA, { id: "travel", visibility: "public" });
    assert.deepEqual((await call("move_document", OWNER, { id: "travel", folder: "C", role: "viewer" })).access.github, { repo: REPO, visibility: "public" });
  }));
});

test("a private document stored in a public repository's folder is never withheld: the folder's own visibility pauses the mapping instead", async () => {
  await withFlag("everyone", () => withWorld(async ({ store, call }) => {
    repoIs(store, "public");
    const got = await call("publish_document", OWNER, { title: "Plan", id: "plan", content: "# Plan\n", folder: "R" });
    assert.equal(store.get("docs/plan").sync.via, undefined, "stored there, not filed");
    assert.deepEqual(got.access.github, { repo: REPO, visibility: "public" });
  }));
});

test("with the flag off, access.github says paused", async () => {
  await withFlag(undefined, () => withWorld(async ({ store, call }) => {
    repoIs(store, "private");
    const got = await call("publish_document", OWNER, { title: "Plan", id: "plan", content: "# Plan\n", folder: "R" });
    assert.deepEqual(got.access.github, { repo: REPO, visibility: "private", paused: true });
  }));
});

test("an unmarked document's access has no github and reads no connection", async () => {
  await withFlag("everyone", () => withWorld(async (w) => {
    const ops = countOps(w.db);
    const got = await w.call("publish_document", OWNER, { title: "Plain", id: "plain", content: "# Plain\n", folder: "P" }, ops.db);
    assert.ok(!("github" in got.access));
    assert.ok(!ops.log().some((l) => l.includes("githubConnections")), ops.log().join("\n"));
  }));
});

test("move_document's dry run through MCP says a person's own document goes to GitHub, never which repository, and nothing outside a synced folder", async () => {
  await withFlag("everyone", () => withWorld(async ({ store, call, publish }) => {
    repoIs(store, "public");
    await publish("mine", "P");
    const dry = await call("move_document", OWNER, { id: "mine", folder: "C", dryRun: true });
    assert.deepEqual([dry.kind, dry.placed, dry.dryRun, dry.github], ["home", false, true, { withheld: false }]);
    assert.ok(!JSON.stringify(dry).includes("acme"));
    assert.equal(store.get("docs/mine").folderId, "P", "nothing moved");
    for (const folder of ["P1", undefined]) assert.ok(!("github" in (await call("move_document", OWNER, { id: "mine", ...(folder ? { folder } : {}), dryRun: true }))), String(folder));
    // What it said is what the write says.
    assert.deepEqual((await call("move_document", OWNER, { id: "mine", folder: "C" })).access.github, { repo: REPO, visibility: "public" });
  }));
});

test("move_document's dry run through MCP answers github for a synced folder", async () => {
  await withFlag("everyone", () => withWorld(async ({ store, call }) => {
    repoIs(store, "private");
    // Ana's own document, shared with the owner as an editor, who files it in Contracts, giving its people access.
    await call("set_folder_access", OWNER, { id: "P", add: [{ principal: ANA.emailLower, role: "editor" }] });
    await call("publish_document", ANA, { title: "Travel", id: "travel", content: "# Travel\n", folder: "P" });
    await call("set_document_access", ANA, { id: "travel", add: [{ principal: OWNER.emailLower, role: "editor" }] });
    const dry = await call("move_document", OWNER, { id: "travel", folder: "C", role: "viewer", dryRun: true });
    assert.equal(dry.dryRun, true);
    assert.deepEqual(dry.github, { withheld: false });
    // A public repository withholds it, private as it is.
    repoIs(store, "public");
    assert.deepEqual((await call("move_document", OWNER, { id: "travel", folder: "C", role: "viewer", dryRun: true })).github, { withheld: true });
    // Outside every tree it says nothing of GitHub.
    assert.ok(!("github" in (await call("move_document", OWNER, { id: "travel", folder: "P1", role: "viewer", dryRun: true }))));
  }));
});
