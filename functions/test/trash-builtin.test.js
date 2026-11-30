// SPDX-License-Identifier: Apache-2.0
// The built-in Trash: superadmins see, restore and delete forever what is in the Trash from a platform tree, and nobody else sees what is not theirs (SPEC §4, §26).

const test = require("node:test");
const assert = require("node:assert/strict");
const admin = require("firebase-admin");
const { Timestamp } = require("firebase-admin/firestore");

const { fakeFirestore, withFakeAdmin, invoke } = require("./fakes.js");
const presence = require("../lib/lib/presence.js");
const notify = require("../lib/email/notify.js");
const { trashDocument, trashFolder, restoreDocument, restoreFolder } = require("../lib/lib/trash.js");
const { toolByName } = require("../lib/mcp/tools.js");
const http = require("../lib/index.js");

// OP owns the catalogue; SUPER is a superadmin who owns none of it but
// `mine`, a built-in of their own; ANA is nobody special.
const OP = { uid: "u-op", emailLower: "op@example.com" };
const SUPER = { uid: "u-super", emailLower: "super@example.com" };
const ANA = { uid: "u-ana", emailLower: "ana@example.com" };
const grants = { viewers: [], suggesters: [], editors: [], approvers: [] };
const at = Timestamp.fromMillis(1);
const sets = (members) => ({ members, suggesterMembers: members, editorMembers: members, approverMembers: members });
const by = (who) => ({ ownerUid: who.uid, ownerEmail: who.emailLower, ...grants, ...sets([who.emailLower]) });
const folder = (id, who, extra) => ({ folderId: id, ...by(who), parentId: null, ancestors: [], depth: 0, reach: [], createdAt: at, updatedAt: at, ...extra });
const item = (id, who, folderId, extra) => ({
  docId: id, title: id, slug: id, ...by(who), folderId, currentVersion: "v1", visibility: "private", publicEdit: false, createdAt: at, updatedAt: at, ...extra,
});

/**
 * Two platform roots: Built in for templates, with its category Career, and
 * Built in for designs. A folder that claims the flag inside someone's own
 * folder is nobody's built-in. ANA has a template and a folder of her own.
 */
function world() {
  const { db, store } = fakeFirestore({
    "folders/builtin-t": folder("builtin-t", OP, { name: "Built in", kind: "template", platform: true }),
    "folders/career": folder("career", OP, { name: "Career", kind: "template", parentId: "builtin-t", ancestors: ["builtin-t"], depth: 1 }),
    "folders/builtin-d": folder("builtin-d", OP, { name: "Built in", kind: "design", platform: true }),
    "docs/cv": item("cv", OP, "career", { title: "CV", kind: "template" }),
    "docs/cv/versions/v1": { entry: "index.html" },
    "docs/letter": item("letter", OP, "career", { title: "Letter", kind: "template" }),
    "docs/letter/versions/v1": { entry: "index.html" },
    "docs/mine": item("mine", SUPER, "career", { title: "Mine", kind: "template" }),
    "docs/mine/versions/v1": { entry: "index.html" },
    "docs/plain": item("plain", OP, "builtin-d", { title: "Plain", kind: "design" }),
    "docs/plain/versions/v1": { entry: "DESIGN.md" },
    "folders/ana": folder("ana", ANA, { name: "Ana's", kind: "template" }),
    "folders/claims": folder("claims", ANA, { name: "Claims", kind: "template", platform: true, parentId: "ana", ancestors: ["ana"], depth: 1 }),
    "docs/memo": item("memo", ANA, "claims", { title: "Memo", kind: "template" }),
    "docs/memo/versions/v1": { entry: "index.html" },
  });
  return { db, store };
}

const ctx = (db, who) => ({ db, caller: { ...who, channel: "web" }, actor: { uid: who.uid, channel: "web" } });
const run = (db, who, tool, args = {}) => toolByName(tool).run(ctx(db, who), args);
const refused = (p) => p.then(() => "allowed", (e) => e.status ?? e.message);
const lines = (trash) => [...trash.folders, ...trash.documents].map((i) => `${i.kind}:${i.id}:${i.builtIn}`).sort();

let saved, env, mailed;
test.beforeEach(() => {
  saved = { sync: presence.syncPresenceAccess, clear: presence.clearPresence, code: notify.sendPurgeCode, storage: Object.getOwnPropertyDescriptor(admin, "storage") };
  presence.syncPresenceAccess = async () => {};
  presence.clearPresence = async () => {};
  // A purge deletes stored files; none are stored here.
  Object.defineProperty(admin, "storage", { configurable: true, value: () => ({ bucket: () => ({ deleteFiles: async () => {} }) }) });
  mailed = [];
  notify.sendPurgeCode = async (...args) => (mailed.push(args), true);
  env = { admins: process.env.BIKESHED_SUPERADMINS, mail: process.env.RESEND_API_KEY };
  process.env.BIKESHED_SUPERADMINS = SUPER.emailLower;
});
test.afterEach(() => {
  presence.syncPresenceAccess = saved.sync;
  presence.clearPresence = saved.clear;
  notify.sendPurgeCode = saved.code;
  if (saved.storage) Object.defineProperty(admin, "storage", saved.storage);
  for (const [k, v] of [["BIKESHED_SUPERADMINS", env.admins], ["RESEND_API_KEY", env.mail]]) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

/** OP trashes the design Built in root with what is in it; SUPER trashes OP's CV and their own Mine; ANA trashes her Memo. */
async function trashed() {
  const w = world();
  await trashDocument(ctx(w.db, SUPER), "cv");
  await trashDocument(ctx(w.db, SUPER), "mine");
  await trashFolder(ctx(w.db, OP), "builtin-d");
  await trashDocument(ctx(w.db, ANA), "memo");
  return w;
}

test("a superadmin's Trash lists every built-in in the Trash, whoever owns or trashed it, a trashed root included, each marked and once; its owner's lists theirs as now; nobody else's lists any", async () => {
  const w = await trashed();
  assert.deepEqual(lines(await run(w.db, SUPER, "list_trash")), [
    "document:cv:true", "document:mine:true", "document:plain:true", "folder:builtin-d:true",
  ]);
  assert.deepEqual(lines(await run(w.db, OP, "list_trash")), ["document:cv:true", "document:plain:true", "folder:builtin-d:true"]);
  // A folder that only claims the flag is no platform root: ANA's Memo is hers and not built in.
  assert.deepEqual(lines(await run(w.db, ANA, "list_trash")), ["document:memo:false"]);
  const cv = (await run(w.db, SUPER, "list_trash")).documents.find((d) => d.id === "cv");
  assert.deepEqual([cv.space, cv.was, cv.with], ["Templates", "career", null]);
});

test("GET /organize answers the caller's Trash as list_trash does, and a stranger to it is told nothing", async () => {
  const w = await trashed();
  const sessions = { s: { uid: SUPER.uid, email: SUPER.emailLower, email_verified: true }, a: { uid: ANA.uid, email: ANA.emailLower, email_verified: true } };
  await withFakeAdmin({ db: w.db, sessions }, async () => {
    const get = (cookie) => invoke(http.organize, { method: "GET", headers: cookie ? { cookie: `__session=${cookie}` } : {} });
    const superadmin = await get("s");
    assert.deepEqual([superadmin.status, superadmin.headers["cache-control"]], [200, "private, no-store"]);
    assert.deepEqual(lines(superadmin.body), ["document:cv:true", "document:mine:true", "document:plain:true", "folder:builtin-d:true"]);
    assert.deepEqual(lines((await get("a")).body), ["document:memo:false"]);
    assert.equal((await get(null)).status, 401);
  });
});

test("a superadmin restores any built-in in the Trash, the trashed root itself and what went with it included; nobody else can", async () => {
  const w = await trashed();
  const ana = await Promise.all([refused(restoreDocument(ctx(w.db, ANA), "cv")), refused(restoreFolder(ctx(w.db, ANA), "builtin-d")), refused(run(w.db, ANA, "restore_from_trash", { id: "plain", kind: "document" }))]);
  assert.deepEqual(ana, [404, 404, 404], "to ANA they are not there");
  assert.deepEqual(await restoreDocument(ctx(w.db, SUPER), "cv"), { id: "cv", folderId: "career" });
  const root = await restoreFolder(ctx(w.db, SUPER), "builtin-d");
  assert.deepEqual([root.parentId, root.documents], [null, 1]);
  for (const id of ["cv", "plain"]) assert.equal(w.store.get(`docs/${id}`).trashed, null, id);
  assert.deepEqual(w.store.get("docs/plain").members, [OP.emailLower], "its owner's again, as it was");
  assert.deepEqual(lines(await run(w.db, SUPER, "list_trash")), ["document:mine:true"]);
});

// --- POST /purge -------------------------------------------------------------

function purgeAs(w, who) {
  const sessions = { s: { uid: who.uid, email: who.emailLower, email_verified: true } };
  return (fn) => withFakeAdmin({ db: w.db, sessions }, () => fn((body) => invoke(http.purgeTrash, { headers: { cookie: "__session=s" }, body })));
}

/** Ask for a code for `target` and spend it: the code is the one emailed. */
async function deleteForever(post, target) {
  const asked = await post({ op: "code", target });
  if (asked.status !== 200) return { asked };
  const code = mailed[mailed.length - 1][1];
  return { asked, done: await post({ op: "confirm", target, code }) };
}

test("a superadmin deletes one built-in forever with a code sent to their own address, naming it as built in; a folder takes what went with it", async () => {
  process.env.RESEND_API_KEY = "re_test";
  const w = await trashed();
  await purgeAs(w, SUPER)(async (post) => {
    const one = await deleteForever(post, { kind: "document", id: "cv" });
    assert.deepEqual(one.asked.body.summary, { kind: "document", item: "template", title: "CV", versions: 1, builtIn: true });
    assert.deepEqual([one.done.status, one.done.body], [200, { folders: 0, documents: 1 }]);
    w.store.delete(`purgeCodes/${SUPER.uid}`);
    const root = await deleteForever(post, { kind: "folder", id: "builtin-d" });
    assert.deepEqual(root.asked.body.summary, {
      kind: "folder", title: "Built in", documents: 1, folders: 0, theirs: 0, builtIn: true,
      items: { document: 0, template: 0, design: 1 }, theirItems: { document: 0, template: 0, design: 0 },
    });
    assert.deepEqual(root.done.body, { folders: 1, documents: 1 });
  });
  assert.deepEqual(mailed.map((m) => [m[0], m[3]]), [
    [SUPER.emailLower, "the built-in template “CV”"],
    [SUPER.emailLower, "the built-in folder “Built in” and 1 design system in it"],
  ]);
  for (const id of ["cv", "plain"]) assert.deepEqual(Object.keys(w.store.get(`docs/${id}`)), ["purgedAt"], id);
  assert.equal(w.store.has("folders/builtin-d"), false);
});

test("a superadmin's Empty trash takes only what they own; a built-in of someone else's is deleted one at a time or not at all", async () => {
  process.env.RESEND_API_KEY = "re_test";
  const w = await trashed();
  await purgeAs(w, SUPER)(async (post) => {
    const all = await deleteForever(post, { all: true });
    assert.deepEqual(all.asked.body.summary, { kind: "all", documents: 1, folders: 0, items: { document: 0, template: 1, design: 0 } });
    assert.deepEqual(all.done.body, { folders: 0, documents: 1 });
  });
  assert.deepEqual(Object.keys(w.store.get("docs/mine")), ["purgedAt"], "their own built-in goes");
  for (const id of ["cv", "plain"]) assert.ok(w.store.get(`docs/${id}`).trashed, `${id} is not theirs, and stays`);
});

test("nobody but its owner and the superadmins can delete a built-in forever, or ask for a code for one", async () => {
  process.env.RESEND_API_KEY = "re_test";
  const w = await trashed();
  await purgeAs(w, ANA)(async (post) => {
    assert.equal((await post({ op: "code", target: { kind: "document", id: "cv" } })).status, 404);
    assert.equal((await post({ op: "code", target: { kind: "folder", id: "builtin-d" } })).status, 404);
  });
  assert.deepEqual(mailed, []);
  assert.ok(w.store.get("docs/cv").trashed);
});
