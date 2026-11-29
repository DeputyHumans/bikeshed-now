// SPDX-License-Identifier: Apache-2.0
// Platform folders: built-ins kept by the superadmins and listed to everyone they open to (SPEC §26, ADR 0046).

const test = require("node:test");
const assert = require("node:assert/strict");
const { Timestamp } = require("firebase-admin/firestore");

const { fakeFirestore, withFakeAdmin, invoke } = require("./fakes.js");
const presence = require("../lib/lib/presence.js");
const { listCatalogue } = require("../lib/lib/catalogue.js");
const { isPlatformRoot, maintainsPlatform } = require("../lib/lib/platform.js");
const { setFolderVisibility, setAccess } = require("../lib/lib/management.js");
const { trashDocument } = require("../lib/lib/trash.js");
const { createDoc } = require("../lib/index.js");

const OP = { uid: "u-op", emailLower: "op@example.com" };
const SUPER = { uid: "u-super", emailLower: "super@example.com" };
const ANA = { uid: "u-ana", emailLower: "ana@example.com" };
const STRANGER = { uid: "u-stranger", emailLower: "stranger@example.com" };
const grants = { viewers: [], suggesters: [], editors: [], approvers: [] };
const at = Timestamp.fromMillis(1);
const PUBLIC_ROOT = [{ folderId: "builtin-t", visibility: "public", expiresAt: null }];

const sets = (members, editors = members) => ({
  members, suggesterMembers: editors, editorMembers: editors, approverMembers: editors,
});
const folder = (id, extra) => ({
  folderId: id, ownerUid: OP.uid, ownerEmail: OP.emailLower, ...grants, ...sets([OP.emailLower]),
  parentId: null, ancestors: [], depth: 0, reach: [], kind: "template", createdAt: at, updatedAt: at, ...extra,
});
const item = (id, folderId, extra) => ({
  docId: id, title: id, slug: id, ownerUid: OP.uid, ownerEmail: OP.emailLower, folderId, kind: "template",
  currentVersion: "v1", visibility: "private", publicEdit: false, ...grants, ...sets([OP.emailLower]),
  latest: { description: `The ${id}.` }, createdAt: at, updatedAt: at, ...extra,
});

function world() {
  const { db, store } = fakeFirestore({
    // The public platform root of Templates, and a category beneath it.
    "folders/builtin-t": folder("builtin-t", { name: "Built in", platform: true, visibility: "public", reach: PUBLIC_ROOT }),
    "folders/career": folder("career", { name: "Career", parentId: "builtin-t", ancestors: ["builtin-t"], depth: 1, reach: PUBLIC_ROOT }),
    // A platform root shared with one person, not public.
    "folders/team-only": folder("team-only", { name: "House templates", platform: true, ...sets([OP.emailLower, ANA.emailLower], [OP.emailLower]) }),
    // Someone's own public folder, and a folder inside it that claims to be a platform root.
    "folders/mine": folder("mine", { name: "Mine", visibility: "public", reach: [{ folderId: "mine", visibility: "public", expiresAt: null }] }),
    "folders/claims": folder("claims", { name: "Claims", platform: true, parentId: "mine", ancestors: ["mine"], depth: 1, reach: [{ folderId: "mine", visibility: "public", expiresAt: null }] }),
    "docs/cv": item("cv", "career", { visibility: "public" }),
    "docs/letter": item("letter", "career"),
    "docs/copy": item("copy", "career", { unpublished: { template: "cv" } }),
    "docs/house": item("house", "team-only", { ...sets([OP.emailLower, ANA.emailLower], [OP.emailLower]) }),
    "docs/theirs": item("theirs", "claims", { visibility: "public" }),
  });
  return { db, store };
}

let saved;
let env;
test.beforeEach(() => {
  saved = presence.syncPresenceAccess;
  presence.syncPresenceAccess = async () => {};
  env = process.env.BIKESHED_SUPERADMINS;
  process.env.BIKESHED_SUPERADMINS = SUPER.emailLower;
});
test.afterEach(() => {
  presence.syncPresenceAccess = saved;
  if (env === undefined) delete process.env.BIKESHED_SUPERADMINS;
  else process.env.BIKESHED_SUPERADMINS = env;
});

const ctx = (db, who) => ({ db, caller: { ...who, channel: "mcp", tokenId: "t1" }, actor: { uid: who.uid, email: who.emailLower, channel: "mcp", tokenId: "t1" } });

test("only a root marked by the operator is a platform root: never a folder inside another", () => {
  assert.equal(isPlatformRoot({ platform: true, parentId: null }), true);
  assert.equal(isPlatformRoot({ platform: true, parentId: "mine" }), false);
  assert.equal(isPlatformRoot({ visibility: "public", parentId: null }), false, "a public folder is not a platform folder");
});

test("signed out, the public platform folders and what anyone may read in them, paths named", async () => {
  const { db } = world();
  const c = await listCatalogue(db, null);
  assert.deepEqual(c.folders.map((f) => [f.folderId, f.name, f.parentId, f.platform ?? false]), [
    ["builtin-t", "Built in", null, true],
    ["career", "Career", "builtin-t", false],
  ]);
  assert.deepEqual(c.builtIn.map((i) => [i.id, i.folder, i.folderId]), [
    ["cv", "Built in ▸ Career", "career"],
    ["letter", "Built in ▸ Career", "career"],
  ]);
  assert.equal(c.maintains, false);
  assert.doesNotMatch(JSON.stringify(c.folders), /@|members|reach|linkToken/, "a folder's grants and members stay on the server");
});

test("a platform folder shared with someone is listed to them alone, and a copy nobody published to nobody", async () => {
  const { db } = world();
  const ana = await listCatalogue(db, ANA);
  assert.deepEqual(ana.folders.map((f) => f.folderId).sort(), ["builtin-t", "career", "team-only"]);
  assert.deepEqual(ana.builtIn.map((i) => i.id).sort(), ["cv", "house", "letter"]);
  const stranger = await listCatalogue(db, STRANGER);
  assert.deepEqual(stranger.folders.map((f) => f.folderId), ["builtin-t", "career"]);
  assert.ok(!stranger.builtIn.some((i) => i.id === "copy" || i.id === "house"));
  // A folder inside someone's public folder that claims the flag is nobody's built-in.
  assert.ok(![...ana.builtIn, ...stranger.builtIn].some((i) => i.id === "theirs"));
});

test("an unlisted platform folder is listed to its members alone", async () => {
  const { db, store } = world();
  store.set("folders/builtin-t", { ...store.get("folders/builtin-t"), visibility: "unlisted", reach: [{ folderId: "builtin-t", visibility: "unlisted", keyHash: "x", expiresAt: null }] });
  store.set("folders/career", { ...store.get("folders/career"), reach: [{ folderId: "builtin-t", visibility: "unlisted", keyHash: "x", expiresAt: null }] });
  assert.deepEqual((await listCatalogue(db, STRANGER)).folders, []);
  assert.deepEqual((await listCatalogue(db, OP)).folders.map((f) => f.folderId).sort(), ["builtin-t", "career", "team-only"]);
});

test("a superadmin manages a platform folder and what is in it as its owner does, and nothing else", async () => {
  const { db, store } = world();
  assert.equal(await maintainsPlatform(db, SUPER.emailLower, "career"), true);
  assert.equal(await maintainsPlatform(db, SUPER.emailLower, "mine"), false, "someone's own folder is theirs");
  assert.equal(await maintainsPlatform(db, ANA.emailLower, "career"), false, "a member is not a maintainer");
  assert.equal((await listCatalogue(db, SUPER)).maintains, true);

  await setFolderVisibility(ctx(db, SUPER), "career", { visibility: "unlisted" });
  assert.equal(store.get("folders/career").visibility, "unlisted");
  await setAccess(ctx(db, SUPER), "folder", "builtin-t", { add: [{ email: ANA.emailLower, role: "editor" }] });
  assert.ok(store.get("folders/builtin-t").editors.includes(ANA.emailLower));
  await trashDocument(ctx(db, SUPER), "cv");
  assert.ok(store.get("docs/cv").trashed);

  // An editor of a platform folder is not its manager, and a superadmin is nobody's elsewhere.
  await assert.rejects(setFolderVisibility(ctx(db, ANA), "builtin-t", { visibility: "private" }), { status: 403 });
  await assert.rejects(setFolderVisibility(ctx(db, SUPER), "mine", { visibility: "private" }), { status: 404 });
  await assert.rejects(trashDocument(ctx(db, SUPER), "theirs"), { status: 403 });
});

test("a built-in is listed once, under Built in, even to the keeper who owns it", async () => {
  // A superadmin owns and keeps the catalogue: it came back under Yours too,
  // so an agent saw every built-in twice.
  const { db } = world();
  const c = await listCatalogue(db, OP);
  assert.deepEqual(c.builtIn.map((i) => i.id).sort(), ["cv", "house", "letter"]);
  assert.deepEqual([...c.yours, ...c.shared].map((i) => i.id).filter((id) => ["cv", "house", "letter"].includes(id)), []);
});

test("what the platform folders hold is listed whole, past the 50 each other list stops at", async () => {
  // The app draws the Built in folders from this list: a cut would hide a
  // built-in from everyone but its keepers, and say nothing.
  const { db, store } = world();
  for (let n = 0; n < 60; n += 1) store.set(`docs/t${n}`, item(`t${n}`, "career", { visibility: "public" }));
  const c = await listCatalogue(db, STRANGER);
  assert.equal(c.builtIn.filter((i) => i.folderId === "career").length, 62);
});

test("list_folders marks a Built in folder, where filing publishes to every account it opens to", async () => {
  const { TOOLS } = require("../lib/mcp/tools.js");
  const { db } = world();
  const listed = await TOOLS.find((t) => t.name === "list_folders").run(ctx(db, OP), {});
  const flags = Object.fromEntries(listed.folders.map((f) => [f.id, f.builtIn === true]));
  assert.deepEqual(flags, { "builtin-t": true, career: true, "team-only": true, mine: false, claims: false });
});

test("a design's swatch is on its catalogue item and in GET /template, from its summary; a template carries none", async () => {
  const { db, store } = world();
  const swatch = { colors: ["#1a4d8f", "#e4572e", "#e4572e", "#ffffff", "#17202b"], font: "Acme Sans" };
  const root = [{ folderId: "builtin-d", visibility: "public", expiresAt: null }];
  store.set("folders/builtin-d", folder("builtin-d", { name: "Built in", platform: true, visibility: "public", kind: "design", reach: root }));
  store.set("docs/calm", item("calm", "builtin-d", { kind: "design", visibility: "public", latest: { description: "Calm.", swatch } }));
  store.set("docs/bare", item("bare", "builtin-d", { kind: "design", visibility: "public", latest: { description: "No swatch yet." } }));
  // A swatch on a template's summary, however it got there, is not passed on.
  store.set("docs/cv", { ...store.get("docs/cv"), latest: { description: "The cv.", swatch } });
  const c = await listCatalogue(db, null);
  const byId = Object.fromEntries(c.builtIn.map((i) => [i.id, i]));
  assert.deepEqual(byId.calm.swatch, swatch);
  assert.equal(byId.bare.swatch, undefined, "a design not summarized since swatches were kept has none, and is drawn without");
  assert.equal(byId.cv.swatch, undefined);
  const res = await withFakeAdmin({ db }, () => invoke(createDoc, { method: "GET", path: "/template", query: { space: "designs" } }));
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.builtIn.find((i) => i.id === "calm").swatch, swatch);
});

test("GET /template signed out: the public platform tree, cacheable, and naming nobody", async () => {
  const { db } = world();
  const res = await withFakeAdmin({ db }, () => invoke(createDoc, { method: "GET", path: "/template" }));
  assert.equal(res.status, 200);
  assert.equal(res.headers["cache-control"], "public, max-age=300");
  assert.deepEqual(res.body.folders.map((f) => f.folderId), ["builtin-t", "career"]);
  assert.deepEqual(res.body.builtIn.map((i) => i.id), ["cv", "letter"]);
  assert.equal(res.body.maintains, false);
  assert.doesNotMatch(JSON.stringify(res.body), /@/);
});
