// SPDX-License-Identifier: Apache-2.0
// Filing someone else's document in a folder of one's own: who may, what it gives that folder's people, and what keeps it right (SPEC §13, ADR 0055).

const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { Timestamp } = require("firebase-admin/firestore");
const { fakeFirestore, withFakeAdmin, invoke } = require("./fakes.js");
const { emptyGrants } = require("../lib/lib/access.js");
const { computeMembership } = require("../lib/lib/folders.js");
const { EXPIRED_WRITE } = require("../lib/lib/acl.js");
const { MAX_PLACEMENTS, MAX_GRANTING, forgetFolder } = require("../lib/lib/placements.js");
const presence = require("../lib/lib/presence.js");
const notify = require("../lib/email/notify.js");
const http = require("../lib/index.js");

const saved = { presence: presence.syncPresenceAccess, mail: notify.sendInvitations };
let invitations;
beforeEach(() => {
  invitations = [];
  presence.syncPresenceAccess = async () => {};
  notify.sendInvitations = async (...args) => invitations.push(args);
});
afterEach(() => {
  presence.syncPresenceAccess = saved.presence;
  notify.sendInvitations = saved.mail;
});

const OWNER = "owner@example.com", RITA = "rita@example.com", ED = "ed@example.com", AP = "ap@example.com";
const uidOf = (email) => `u-${email.split("@")[0]}`;

function folder(owner, grants = {}, extra = {}) {
  const g = { ...emptyGrants(), ...grants };
  return { ownerUid: uidOf(owner), ownerEmail: owner, parentId: null, ancestors: [], name: "F", ...g, ...computeMembership(owner, g, null, new Map()), ...extra };
}

function world(extra = {}, docExtra = {}) {
  const home = folder(OWNER);
  const grants = { ...emptyGrants(), viewers: [RITA], editors: [ED], approvers: [AP] };
  const { db, store } = fakeFirestore({
    "folders/home": home,
    "folders/rita-f": folder(RITA, { viewers: ["rpal@example.com"] }),
    "folders/ed-f": folder(ED, { viewers: ["epal@example.com"], editors: ["eed@example.com"], approvers: ["eap@example.com"] }),
    "folders/ed-g": folder(ED, { viewers: ["gpal@example.com"] }),
    "folders/ap-f": folder(AP, { approvers: ["apal@example.com"] }),
    "folders/builtin": folder(ED, {}, { platform: true }),
    "users/u-rita": { uid: "u-rita", email: RITA },
    "users/u-ed": { uid: "u-ed", email: ED },
    "users/u-ap": { uid: "u-ap", email: AP },
    "docs/doc": {
      ownerUid: "u-owner", ownerEmail: OWNER, title: "Plan", currentVersion: "v1", visibility: "private", folderId: "home",
      ...grants, ...computeMembership(OWNER, grants, home, new Map()), ...docExtra,
    },
    ...extra,
  });
  const sessions = Object.fromEntries([OWNER, RITA, ED, AP, "stranger@example.com"].map((e) => [e.split("@")[0], { uid: uidOf(e), email: e, email_verified: true }]));
  const as = (who, handler, body, method = "POST") => withFakeAdmin({ db, sessions }, () => invoke(handler, { method, headers: { cookie: `__session=${who}` }, body, ...(method === "GET" ? { query: body } : {}) }));
  const move = (who, body) => as(who, http.organize, { kind: "doc", id: "doc", op: "move", ...body });
  return { db, store, as, move, doc: () => store.get("docs/doc") };
}

const readsIt = (w, email) => w.doc().members.includes(email);

test("a reader files it in their own folder: listed there, home untouched, nobody new reads it", async () => {
  const w = world();
  const r = await w.move("rita", { targetFolderId: "rita-f" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual({ kind: r.body.kind, folder: r.body.folder, role: r.body.role, gains: r.body.gains, loses: r.body.loses }, { kind: "placed", folder: "rita-f", role: null, gains: [], loses: [] });
  const d = w.doc();
  assert.equal(d.folderId, "home");
  assert.deepEqual(d.placedIn, ["rita-f"]);
  assert.equal(d.placements[0].byUid, "u-rita");
  assert.ok(d.placements[0].at instanceof Timestamp, "a time Firestore accepts inside an array, never a server-timestamp sentinel");
  assert.equal(readsIt(w, "rpal@example.com"), false);
  assert.equal(invitations.length, 0, "filing is silent");
  // Asking to give access is refused in words: a reader is no sharer.
  const asked = await w.move("rita", { targetFolderId: "rita-f", role: "viewer" });
  assert.equal(asked.status, 403);
  assert.match(asked.body.error, /only its owner, editors and approvers can give people access/);
});

test("an editor's filing gives that folder's people up to editing, each capped at their role there", async () => {
  const w = world();
  const r = await w.move("ed", { targetFolderId: "ed-f" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.role, "editor", "absent, the role is the filer's own");
  assert.deepEqual(r.body.gains.map((g) => [g.email, g.to]), [["eap@example.com", "editor"], ["eed@example.com", "editor"], ["epal@example.com", "viewer"]]);
  assert.deepEqual(w.doc().editors, ["ed@example.com", "folder:ed-f"]);
  assert.equal(w.doc().approverMembers.includes("eap@example.com"), false, "an approver there gets no more than the grant");
  // Above their own role: refused, in words, and nothing written.
  const before = JSON.stringify(w.doc());
  const above = await w.move("ed", { targetFolderId: "ed-g", role: "approver" });
  assert.equal(above.status, 403);
  assert.equal(above.body.error, "you can give access only up to your own: can edit");
  assert.equal(JSON.stringify(w.doc()), before);
  // Lower, or none, is theirs to choose.
  await w.move("ed", { targetFolderId: "ed-f", role: "viewer" });
  assert.deepEqual(w.doc().viewers.sort(), ["folder:ed-f", RITA].sort());
  assert.equal(w.doc().editorMembers.includes("eed@example.com"), false);
  await w.move("ed", { targetFolderId: "ed-f", role: "none" });
  assert.equal(readsIt(w, "epal@example.com"), false);
  assert.deepEqual(w.doc().placedIn, ["ed-f"], "the listing stays");
});

test("one listing per person: moving it takes its access from the folder it left", async () => {
  const w = world();
  await w.move("ed", { targetFolderId: "ed-f" });
  const moved = await w.move("ed", { targetFolderId: "ed-g" });
  assert.equal(moved.status, 200);
  assert.deepEqual(w.doc().placedIn, ["ed-g"]);
  assert.equal(readsIt(w, "epal@example.com"), false);
  assert.equal(readsIt(w, "gpal@example.com"), true);
  assert.deepEqual(moved.body.loses.map((l) => l.email), ["eap@example.com", "eed@example.com", "epal@example.com"]);
  // To the root: the listing goes, and with it what it gave.
  const out = await w.move("ed", {});
  assert.equal(out.body.kind, "unplaced");
  assert.deepEqual(w.doc().placedIn, []);
  assert.equal(readsIt(w, "gpal@example.com"), false);
  assert.deepEqual(w.doc().editors, [ED]);
});

test("one listing per folder: a second person is told who filed it there", async () => {
  const w = world({ "folders/shared": folder(ED, { editors: [AP] }) });
  await w.move("ed", { targetFolderId: "shared" });
  const second = await w.move("ap", { targetFolderId: "shared" });
  assert.equal(second.status, 409);
  assert.equal(second.body.error, `it is in that folder already: ${ED} added it there`);
});

test("not its home, not a built-in folder, not a built-in, and never for a stranger", async () => {
  const w = world({ "folders/home": folder(OWNER, { editors: [ED] }) });
  const home = await w.move("ed", { targetFolderId: "home" });
  assert.equal(home.status, 409);
  assert.match(home.body.error, /its owner keeps it there/);
  const builtin = await w.move("ed", { targetFolderId: "builtin" });
  assert.equal(builtin.status, 409);
  assert.match(builtin.body.error, /built-in folder/);
  const stranger = await w.move("stranger", { targetFolderId: "ed-f" });
  assert.equal(stranger.status, 404);
  assert.equal(stranger.body, undefined);

  const inTree = world({ "folders/tree": folder(OWNER, {}, { platform: true }) }, { folderId: "tree" });
  const r = await inTree.move("ed", { targetFolderId: "ed-f" });
  assert.equal(r.status, 409);
  assert.match(r.body.error, /built-in stays where its keepers file it/);
});

test("somebody who reads it by its link or open editing is told they cannot file it, and nothing is written (§1.4b)", async () => {
  const w = world({}, { visibility: "public", publicEdit: true });
  const before = JSON.stringify(w.doc());
  for (const body of [{ targetFolderId: "ed-f" }, {}, { removeFrom: "ed-f" }]) {
    const r = await w.move("stranger", body);
    assert.equal(r.status, 403, JSON.stringify(body));
    assert.equal(r.body.error, "only the people it is shared with can file it in their folders");
  }
  assert.equal(JSON.stringify(w.doc()), before);
});

test("past its date it is refused to everyone it is shared with as every write is: 409, saying why", async () => {
  const w = world({}, { expiresAt: Timestamp.fromMillis(1) });
  const before = JSON.stringify(w.doc());
  for (const [who, folder] of [["rita", "rita-f"], ["ed", "ed-f"]]) {
    const r = await w.move(who, { targetFolderId: folder });
    assert.equal(r.status, 409, `${who}: ${JSON.stringify(r.body)}`);
    assert.deepEqual(r.body, { error: EXPIRED_WRITE, expired: true });
  }
  assert.equal(JSON.stringify(w.doc()), before);
});

test("taking out a listing that is not there answers what is so and writes nothing", async () => {
  const w = world();
  const before = JSON.stringify(w.doc());
  const r = await w.move("rita", {});
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual({ kind: r.body.kind, folder: r.body.folder, gains: r.body.gains, loses: r.body.loses }, { kind: "unplaced", folder: null, gains: [], loses: [] });
  assert.equal(JSON.stringify(w.doc()), before);
  assert.deepEqual([...w.store.keys()].filter((k) => k.startsWith("docs/doc/")), [], "no event, no acl entry");
});

test("a folder they cannot edit is refused as resolveFolderTarget refuses it", async () => {
  const w = world();
  const r = await w.move("rita", { targetFolderId: "ed-f" });
  assert.equal(r.status, 404);
  assert.deepEqual(r.body, { error: "destination folder not found" });
});

test("its owner keeps sharing to themselves: an editor's filing then lists it only", async () => {
  const w = world({}, { reshare: false });
  const r = await w.move("ed", { targetFolderId: "ed-f" });
  assert.equal(r.status, 200);
  assert.equal(r.body.role, null);
  assert.equal(readsIt(w, "epal@example.com"), false);
  const asked = await w.move("ed", { targetFolderId: "ed-f", role: "viewer" });
  assert.equal(asked.status, 403);
  assert.match(asked.body.error, /its owner keeps sharing it to themselves/);
});

test("a dry run says who gains and who loses, and writes nothing", async () => {
  const w = world();
  await w.move("ed", { targetFolderId: "ed-g" });
  const before = new Map([...w.store].map(([k, v]) => [k, JSON.stringify(v)]));
  const r = await w.move("ed", { targetFolderId: "ed-f", dryRun: true });
  assert.equal(r.status, 200);
  assert.equal(r.body.dryRun, true);
  assert.deepEqual(r.body.gains.map((g) => g.email), ["eap@example.com", "eed@example.com", "epal@example.com"]);
  assert.deepEqual(r.body.loses, [{ email: "gpal@example.com", from: "viewer", to: null }]);
  assert.deepEqual(new Map([...w.store].map(([k, v]) => [k, JSON.stringify(v)])), before);
  // A refusal is the same refusal.
  const above = await w.move("ed", { targetFolderId: "ed-f", role: "approver", dryRun: true });
  assert.equal(above.status, 403);
});

test("the limits: 200 listings, 20 of them giving access", async () => {
  const many = Array.from({ length: MAX_PLACEMENTS }, (_, i) => ({ folderId: `x${i}`, byUid: `u-x${i}`, at: Timestamp.fromMillis(1) }));
  const full = world({}, { placements: many, placedIn: many.map((p) => p.folderId) });
  const r = await full.move("ed", { targetFolderId: "ed-f" });
  assert.equal(r.status, 409);
  assert.match(r.body.error, /200 people's folders already/);

  const grants = Array.from({ length: MAX_GRANTING }, (_, i) => `folder:g${i}`);
  const granting = world({}, { viewers: [RITA, ...grants] });
  const g = await granting.move("ed", { targetFolderId: "ed-f" });
  assert.equal(g.status, 409);
  assert.match(g.body.error, /20 folders give people access to it already/);
  const listOnly = await granting.move("ed", { targetFolderId: "ed-f", role: "none" });
  assert.equal(listOnly.status, 200, "listing it without giving access still works");
});

test("whoever can edit that folder takes a listing out; somebody else it is shared with cannot", async () => {
  const w = world({ "folders/ed-f": folder(ED, { editors: [AP] }) });
  await w.move("ed", { targetFolderId: "ed-f" });
  const rita = await w.move("rita", { removeFrom: "ed-f" });
  assert.equal(rita.status, 403);
  assert.match(rita.body.error, /only whoever added it there/);
  const ap = await w.move("ap", { removeFrom: "ed-f" });
  assert.equal(ap.status, 200);
  assert.deepEqual(w.doc().placedIn, []);
  assert.deepEqual(w.doc().editors, [ED]);
  const events = [...w.store.entries()].filter(([k, v]) => k.startsWith("docs/doc/events/") && v.type === "doc.placed").map(([, v]) => v.data);
  assert.deepEqual(events, [{ from: null, to: "ed-f", role: "editor" }, { from: "ed-f", to: null, role: null }]);
});

test("its owner's move into a folder that lists it drops that listing, and the home gives what it gives", async () => {
  const w = world({ "folders/ed-f": folder(ED, { editors: [OWNER] }) });
  await w.move("ed", { targetFolderId: "ed-f", role: "viewer" });
  const r = await w.move("owner", { targetFolderId: "ed-f" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.kind, "home");
  const d = w.doc();
  assert.deepEqual({ folderId: d.folderId, placedIn: d.placedIn, viewers: d.viewers }, { folderId: "ed-f", placedIn: [], viewers: [RITA] });
  assert.equal(d.editorMembers.includes(ED), true);
  const role = await w.move("owner", { targetFolderId: "home", role: "viewer" });
  assert.equal(role.status, 400, "its owner shares it in Share, never through a filing's role");
});

test("a folder in the Trash gives nothing, Restore gives it back, and deleting it forever takes it out", async () => {
  const w = world();
  await w.move("ed", { targetFolderId: "ed-f" });
  assert.equal(readsIt(w, "epal@example.com"), true);
  const trashed = await w.as("ed", http.organize, { kind: "folder", id: "ed-f", op: "trash" });
  assert.equal(trashed.status, 200, JSON.stringify(trashed.body));
  assert.equal(readsIt(w, "epal@example.com"), false, "a folder in the Trash gives nothing");
  assert.deepEqual(w.doc().placedIn, ["ed-f"], "nor is the document taken to the Trash with it");
  assert.equal(w.doc().trashed ?? null, null);
  const restored = await w.as("ed", http.organize, { kind: "folder", id: "ed-f", op: "restore" });
  assert.equal(restored.status, 200, JSON.stringify(restored.body));
  assert.equal(readsIt(w, "epal@example.com"), true, "Restore gives it back");
  w.store.delete("folders/ed-f");
  await withFakeAdmin({ db: w.db }, () => forgetFolder(w.db, "ed-f"));
  assert.deepEqual({ placedIn: w.doc().placedIn, editors: w.doc().editors }, { placedIn: [], editors: [ED] });
});

test("members read where it is filed by others, and who filed it, under their address now", async () => {
  const w = world();
  await w.move("ed", { targetFolderId: "ed-f" });
  w.store.set("users/u-ed", { uid: "u-ed", email: "edward@example.com" });
  const r = await w.as("rita", http.setAccess, { docId: "doc" }, "GET");
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const [p] = r.body.placements;
  assert.deepEqual({ folderId: p.folderId, path: p.path, by: p.by, role: p.role, mine: p.mine, canRemove: p.canRemove }, { folderId: "ed-f", path: "…", by: "edward@example.com", role: "editor", mine: false, canRemove: false });
  assert.deepEqual(p.people, ["eap@example.com", "ed@example.com", "eed@example.com", "epal@example.com"]);
});

test("a folder's link and public level never reach a document only listed there, nor does the projection name it", async () => {
  const KEY = "folder-key-0123456789ab";
  const { ownReachEntry } = require("../lib/lib/acl.js");
  const pub = folder(ED, {}, { visibility: "unlisted", linkToken: KEY });
  pub.reach = [ownReachEntry("pub", pub)];
  assert.ok(pub.reach[0].keyHash, "the folder's link is live, so a key would open what is filed there");
  const w = world({ "folders/pub": pub });
  await w.move("ed", { targetFolderId: "pub" });
  const { loadReadAccess } = require("../lib/lib/reach.js");
  const stranger = { uid: "u-x", emailLower: "x@example.com" };
  assert.equal(await withFakeAdmin({ db: w.db }, () => loadReadAccess(w.db, w.doc(), stranger, { k: KEY })), null, "the listing folder's key opens nothing");
  w.store.set("folders/pub", { ...pub, visibility: "public", linkToken: null, reach: [ownReachEntry("pub", { ...pub, visibility: "public", linkToken: null })] });
  assert.equal(await withFakeAdmin({ db: w.db }, () => loadReadAccess(w.db, w.doc(), stranger, {})), null, "nor its public level");
  const made = await w.as("owner", http.setVisibility, { docId: "doc", visibility: "public" });
  assert.equal(made.status, 200, JSON.stringify(made.body));
  const projected = w.store.get("public/doc");
  assert.ok(projected, "public now, by its owner");
  for (const key of ["placements", "placedIn", "viewers", "editors", "members"]) assert.equal(key in projected, false, key);
});

test("a document whose home is synced keeps its home's marker, whatever its placements", async () => {
  // Its home, and Ed's folder, are each the root of a folder synced with GitHub (SPEC §27, ruling R45).
  const H = { root: "home", conn: "a".repeat(64) };
  const E = { root: "ed-f", conn: "e".repeat(64) };
  const w = world(
    {
      "folders/home": folder(OWNER, {}, { sync: { ...H, isRoot: true } }),
      "folders/ed-f": folder(ED, { viewers: ["epal@example.com"], editors: ["eed@example.com"], approvers: ["eap@example.com"] }, { sync: { ...E, isRoot: true } }),
    },
    { sync: H },
  );
  assert.equal((await w.move("ed", { targetFolderId: "ed-f" })).status, 200);
  assert.deepEqual(w.doc().sync, H, "home first: Ed's listing gives his folder's people access, and changes nothing here");
  // Its owner files it outside every tree: the listing is its sync home, and says so.
  assert.equal((await w.move("owner", {})).status, 200);
  assert.deepEqual(w.doc().sync, { ...E, via: "ed-f" });
  // And home again: home wins once more, and the listing's via goes.
  assert.equal((await w.move("owner", { targetFolderId: "home" })).status, 200);
  assert.deepEqual(w.doc().sync, H);
});

test("re-filing with a new role keeps the listing's time, so its sync home stays where it was", async () => {
  // Ed's and Ap's folders are each synced with GitHub; Ed listed it first, so Ed's folder is where it syncs from (ruling R45).
  const E = { root: "ed-f", conn: "e".repeat(64) };
  const A = { root: "ap-f", conn: "f".repeat(64) };
  const w = world({
    "folders/ed-f": folder(ED, { viewers: ["epal@example.com"], editors: ["eed@example.com"], approvers: ["eap@example.com"] }, { sync: { ...E, isRoot: true } }),
    "folders/ap-f": folder(AP, { approvers: ["apal@example.com"] }, { sync: { ...A, isRoot: true } }),
  });
  assert.equal((await w.move("ed", { targetFolderId: "ed-f", role: "editor" })).status, 200);
  assert.equal((await w.move("ap", { targetFolderId: "ap-f", role: "viewer" })).status, 200);
  // Their times, set apart so the order never rests on a millisecond, and the document recomputed from them.
  const d = w.doc();
  d.placements = d.placements.map((p) => ({ ...p, at: Timestamp.fromMillis(p.folderId === "ed-f" ? 1000 : 2000) }));
  const { persistDocMembership } = require("../lib/lib/folders.js");
  await withFakeAdmin({ db: w.db }, () => persistDocMembership(w.db, w.db.collection("docs").doc("doc")));
  assert.deepEqual(w.doc().sync, { ...E, via: "ed-f" });
  // Ed changes what the listing gives: a role, not a new filing (ruling R59).
  assert.equal((await w.move("ed", { targetFolderId: "ed-f", role: "viewer" })).status, 200);
  const ed = w.doc().placements.find((p) => p.folderId === "ed-f");
  assert.equal(ed.at.toMillis(), 1000, "the listing keeps its time");
  assert.deepEqual(w.doc().viewers.includes("folder:ed-f"), true, "and gives what it now gives");
  assert.deepEqual(w.doc().sync, { ...E, via: "ed-f" }, "so it syncs from where it did");
});
