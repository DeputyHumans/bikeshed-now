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
  // `by` records who moved it there, the superadmin, and it stays its owner's (SPEC §4).
  const cv = store.get("docs/cv");
  assert.deepEqual([cv.trashed.by, cv.ownerUid, cv.members], [SUPER.uid, OP.uid, [OP.emailLower]]);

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

/** A Design systems tree: a public Built in root with two families, thirty designs, and Ana's own. */
function designWorld() {
  const w = world();
  const root = [{ folderId: "builtin-d", visibility: "public", expiresAt: null }];
  const d = (id, folderId, facets, extra = {}) =>
    w.store.set(`docs/${id}`, item(id, folderId, { kind: "design", visibility: "public", latest: { description: `The ${id} design.`, facets, purpose: `For people who write ${id} reports.` }, ...extra }));
  w.store.set("folders/builtin-d", folder("builtin-d", { name: "Built in", platform: true, visibility: "public", kind: "design", reach: root }));
  w.store.set("folders/quiet", folder("quiet", { name: "Quiet and classic", kind: "design", parentId: "builtin-d", ancestors: ["builtin-d"], depth: 1, reach: root }));
  w.store.set("folders/loud", folder("loud", { name: "Bold and loud", kind: "design", parentId: "builtin-d", ancestors: ["builtin-d"], depth: 1, reach: root }));
  for (let i = 0; i < 27; i++) d(`q${String(i).padStart(2, "0")}`, "quiet", { ground: "light", hue: "blue", type: "serif", energy: "calm" });
  d("poster", "loud", { ground: "dark", hue: "red", type: "sans", energy: "loud" });
  d("zine", "loud", { ground: "light", hue: "pink", type: "display", energy: "loud" });
  d("old", "loud", undefined);
  // Ana's own, and one shared with her.
  w.store.set("docs/ana-brand", item("ana-brand", null, { kind: "design", ownerUid: ANA.uid, ownerEmail: ANA.emailLower, ...sets([ANA.emailLower]), latest: { facets: { ground: "light", hue: "green", type: "sans", energy: "lively" } } }));
  w.store.set("docs/team-brand", item("team-brand", null, { kind: "design", ...sets([OP.emailLower, ANA.emailLower], [OP.emailLower]), latest: { facets: { ground: "dark", hue: "teal", type: "mono", energy: "calm" } } }));
  w.store.set("docs/gone", item("gone", null, { kind: "design" }));
  w.store.set(`users/${ANA.uid}`, { uid: ANA.uid, recentDesigns: ["poster", "gone", "ana-brand", "q03"] });
  return w;
}

test("a design's facets and Purpose reach its item; a search reads the Purpose, and facets narrow designs alone", async () => {
  const { db } = designWorld();
  const all = await listCatalogue(db, null, { kinds: ["design"] });
  const poster = all.builtIn.find((i) => i.id === "poster");
  assert.deepEqual(poster.facets, { ground: "dark", hue: "red", type: "sans", energy: "loud" });
  assert.equal(poster.purpose, "For people who write poster reports.");
  assert.deepEqual((await listCatalogue(db, null, { kinds: ["design"], query: "zine reports" })).builtIn.map((i) => i.id), ["zine"]);
  const dark = await listCatalogue(db, null, { kinds: ["design"], facets: { ground: "dark" } });
  assert.deepEqual(dark.builtIn.map((i) => i.id), ["poster"], "one published before facets is not claimed to meet a filter");
  const both = await listCatalogue(db, null, { kinds: ["template", "design"], facets: { ground: "dark" } });
  assert.ok(both.builtIn.some((i) => i.id === "cv"), "a template has no facets and is never filtered by them");
});

test("Recent keeps its order, newest first, and only what the caller may still read; signed out there is none", async () => {
  const { db } = designWorld();
  const c = await listCatalogue(db, ANA, { kinds: ["design"] });
  assert.deepEqual(c.recent.map((i) => i.id), ["poster", "ana-brand", "q03"], "a design Ana cannot read is dropped, quietly");
  assert.equal(c.recent[0].folder, "Built in ▸ Bold and loud");
  assert.deepEqual((await listCatalogue(db, ANA, { kinds: ["design"], query: "q03" })).recent.map((i) => i.id), ["q03"]);
  assert.deepEqual((await listCatalogue(db, null, { kinds: ["design"] })).recent, []);
  assert.deepEqual((await listCatalogue(db, ANA, { kinds: ["template"] })).recent, [], "Recent is of designs");
});

test("GET /template pages one source 25 at a time and counts every source under the same search and facets", async () => {
  const { db } = designWorld();
  const sessions = { a: { uid: ANA.uid, email: ANA.emailLower, email_verified: true } };
  const get = (query, cookie = "a") => withFakeAdmin({ db, sessions }, () => invoke(createDoc, { method: "GET", path: "/template", headers: cookie ? { cookie: `__session=${cookie}` } : {}, query: { space: "designs", ...query } }));
  const first = await get({ source: "builtin:quiet" });
  assert.equal(first.status, 200);
  assert.equal(first.body.items.length, 25);
  assert.equal(first.body.total, 27);
  assert.equal(first.body.next, "25");
  const rest = await get({ source: "builtin:quiet", cursor: first.body.next });
  assert.deepEqual(rest.body.items.map((i) => i.id), ["q25", "q26"]);
  assert.equal(rest.body.next, null);
  assert.deepEqual(first.body.sources, { recent: 3, team: 1, yours: 1, builtIn: 30, folders: { "builtin-d": 30, quiet: 27, loud: 3 } });
  const loud = await get({ source: "all", facets: "energy:loud" });
  assert.deepEqual(loud.body.items.map((i) => i.id).sort(), ["poster", "zine"]);
  assert.deepEqual(loud.body.sources, { recent: 1, team: 0, yours: 0, builtIn: 2, folders: { "builtin-d": 2, quiet: 0, loud: 2 } });
  assert.deepEqual((await get({ source: "recent" })).body.items.map((i) => i.id), ["poster", "ana-brand", "q03"]);
  assert.equal((await get({ source: "nonsense" })).body.items, undefined, "an unknown source is the whole catalogue, as before");

  const out = await get({ source: "recent" }, null);
  assert.equal(out.headers["cache-control"], "public, max-age=300");
  assert.deepEqual(out.body.items, []);
  assert.deepEqual([out.body.sources.recent, out.body.sources.team, out.body.sources.yours], [0, 0, 0], "signed out, nothing of anyone's");
  assert.doesNotMatch(JSON.stringify(out.body), /@/);
});

/** designWorld, and more designs of Ana's own and her team's than a whole answer lists of either. */
function crowdedWorld() {
  const w = designWorld();
  const pad = (i) => String(i).padStart(2, "0");
  for (let i = 0; i < 60; i++) {
    w.store.set(`docs/own-${pad(i)}`, item(`own-${pad(i)}`, null, { kind: "design", title: `Own ${pad(i)}`, ownerUid: ANA.uid, ownerEmail: ANA.emailLower, ...sets([ANA.emailLower]) }));
  }
  for (let i = 0; i < 55; i++) {
    w.store.set(`docs/mate-${pad(i)}`, item(`mate-${pad(i)}`, null, { kind: "design", title: `Mate ${pad(i)}`, ...sets([OP.emailLower, ANA.emailLower], [OP.emailLower]) }));
  }
  return w;
}

test("a source's count and pages cover every design in it, past what a whole answer lists of it", async () => {
  const { db } = crowdedWorld();
  const sessions = { a: { uid: ANA.uid, email: ANA.emailLower, email_verified: true } };
  const get = (query) => withFakeAdmin({ db, sessions }, () => invoke(createDoc, { method: "GET", path: "/template", headers: { cookie: "__session=a" }, query: { space: "designs", ...query } }));
  // 61 of Ana's own (ana-brand and sixty more), 56 of her team's (team-brand and fifty-five more), 30 built in.
  const whole = await get({});
  assert.equal(whole.body.yours.length, 50, "a whole answer still lists at most 50 of a list");
  assert.deepEqual(whole.body.sources, { recent: 3, team: 56, yours: 61, builtIn: 30, folders: { "builtin-d": 30, quiet: 27, loud: 3 } }, "and says how many each holds");

  const ids = [];
  let cursor;
  let pages = 0;
  do {
    const page = await get({ source: "yours", ...(cursor ? { cursor } : {}) });
    assert.equal(page.body.total, 61);
    assert.equal(page.body.sources.yours, 61);
    ids.push(...page.body.items.map((i) => i.id));
    cursor = page.body.next;
    pages += 1;
  } while (cursor && pages < 10);
  assert.equal(pages, 3);
  assert.equal(new Set(ids).size, 61, "every own design once");
  assert.equal(ids.at(-1), "own-59", "the last by title is reached");
  const team = await get({ source: "team", cursor: "50" });
  assert.deepEqual(team.body.items.map((i) => i.id), ["mate-50", "mate-51", "mate-52", "mate-53", "mate-54", "team-brand"]);
  assert.equal((await get({ source: "all" })).body.total, 61 + 56 + 30);
  // A search reaches one past the cut, and counts under it.
  const found = await get({ source: "all", q: "own 59" });
  assert.deepEqual(found.body.items.map((i) => i.id), ["own-59"]);
  assert.equal(found.body.sources.yours, 1);
});

test("an agent finds a design the way the picker does: list_templates with facets, Recent, and one source paged", async () => {
  const { TOOLS } = require("../lib/mcp/tools.js");
  const list = (args) => TOOLS.find((t) => t.name === "list_templates").run(ctx(designWorld().db, ANA), args);
  const loud = await list({ space: "designs", facets: { ground: "dark", energy: "loud" } });
  assert.deepEqual(loud.builtIn.map((i) => i.id), ["poster"]);
  assert.deepEqual(loud.recent.map((i) => i.id), ["poster"]);
  const page = await list({ space: "designs", source: "builtin:quiet", cursor: "25" });
  assert.deepEqual(page.items.map((i) => i.id), ["q25", "q26"]);
  assert.equal(page.next, null);
  assert.equal(page.sources.folders.quiet, 27);
  assert.equal((await list({ space: "templates" })).recent, undefined, "Recent is of designs");
  await assert.rejects(list({ source: "everything" }), /source is/);
});

test("an agent pages every one of its person's designs, and a whole answer says how many each list holds", async () => {
  const { TOOLS } = require("../lib/mcp/tools.js");
  const list = (args) => TOOLS.find((t) => t.name === "list_templates").run(ctx(crowdedWorld().db, ANA), args);
  const whole = await list({ space: "designs" });
  assert.equal(whole.yours.length, 50);
  assert.equal(whole.sources.yours, 61, "the cut is said, so an agent knows to page");
  const last = await list({ space: "designs", source: "yours", cursor: "50" });
  assert.equal(last.items.length, 11);
  assert.equal(last.items.at(-1).id, "own-59");
  assert.equal(last.next, null);
  assert.equal(last.total, 61);
});
