// SPDX-License-Identifier: Apache-2.0
// Management authorization, inherited access and sparse settings (SPEC §13, §17, §19).

const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { Timestamp } = require("firebase-admin/firestore");
const { fakeFirestore, withFakeAdmin, invoke } = require("./fakes.js");
const { toolByName } = require("../lib/mcp/tools.js");
const { emptyGrants } = require("../lib/lib/access.js");
const { computeMembership, recomputeSubtree } = require("../lib/lib/folders.js");
const presence = require("../lib/lib/presence.js");
const notify = require("../lib/email/notify.js");
const http = require("../lib/index.js");
const { moveDocument, ONLY_OWNER_MOVES } = require("../lib/lib/management.js");
const saved = { presence: presence.syncPresenceAccess, mail: notify.sendInvitations, origin: process.env.BIKESHED_PUBLIC_ORIGIN };
let mirrors, invitations;
beforeEach(() => {
  mirrors = []; invitations = [];
  presence.syncPresenceAccess = async (...args) => mirrors.push(args);
  notify.sendInvitations = async (...args) => invitations.push(args);
  process.env.BIKESHED_PUBLIC_ORIGIN = "https://example.test";
});
afterEach(() => {
  presence.syncPresenceAccess = saved.presence; notify.sendInvitations = saved.mail;
  if (saved.origin === undefined) delete process.env.BIKESHED_PUBLIC_ORIGIN;
  else process.env.BIKESHED_PUBLIC_ORIGIN = saved.origin;
});
const owner = "owner@example.com", editor = "editor@example.com", viewer = "viewer@example.com";
function owned(extra = {}) {
  const grants = { ...emptyGrants(), editors: [editor], viewers: [viewer], ...extra };
  return { ownerUid: "u-owner", ownerEmail: owner, ...grants, ...computeMembership(owner, grants, null, new Map()), ...extra };
}
function world(extra = {}) {
  const { db, store } = fakeFirestore({
    "docs/doc": owned({ title: "Plan", currentVersion: "v1", visibility: "private", folderId: "child" }),
    "docs/doc/versions/v1": { entry: "index.html" },
    "folders/parent": owned({ name: "Parent", parentId: null }),
    "folders/child": owned({ name: "Child", parentId: "parent" }),
    "folders/grandchild": owned({ name: "Grandchild", parentId: "child" }),
    "docs/nested": owned({ title: "Nested", currentVersion: "v1", folderId: "grandchild" }),
    "teams/design": { name: "Design", members: ["designer@example.com"] },
    ...extra,
  });
  const ctx = (email = owner) => ({ db, caller: { uid: email === owner ? "u-owner" : `u-${email}`, emailLower: email, channel: "mcp" }, actor: { uid: `u-${email}`, email, channel: "mcp", tokenId: "token" } });
  return { db, store, ctx, run: (tool, args, email) => toolByName(tool).run(ctx(email), args) };
}

test("management owner gates deny editors, viewers and strangers without changes", async () => {
  const w = world();
  // What stays its owner's: a folder's access, a document's level, deleting.
  const cases = [
    ["get_folder_access", { id: "child" }], ["set_folder_access", { id: "child", remove: [viewer] }],
    ["set_document_visibility", { id: "doc", visibility: "public" }], ["delete_folder", { id: "child" }],
    ["set_document_access", { id: "doc", reshare: false }],
  ];
  const results = [];
  for (const email of [editor, viewer, "stranger@example.com"]) for (const [tool, args] of cases) {
    try { await w.run(tool, args, email); results.push("allowed"); } catch (e) { results.push(e.status); }
  }
  assert.deepEqual({ results, mail: invitations.length, folder: w.store.has("folders/child"), visibility: w.store.get("docs/doc").visibility, reshare: w.store.get("docs/doc").reshare }, {
    results: [...Array(10).fill(403), ...Array(5).fill(404)], mail: 0, folder: true, visibility: "private", reshare: undefined,
  });
});

test("a document's members read who has access, and only its sharers change it, up to their own role", async () => {
  const w = world();
  const read = async (email) => (await w.run("get_document_access", { id: "doc" }, email));
  const attempt = async (args, email) => {
    try { await w.run("set_document_access", { id: "doc", ...args }, email); return "allowed"; } catch (e) { return `${e.status}${e.speaks ? " said" : ""}`; }
  };
  // A viewer reads the owner and the people, and is told they change nothing.
  const asViewer = await read(viewer);
  assert.equal(asViewer.owner, owner);
  assert.deepEqual(asViewer.direct.editors, [editor]);
  assert.deepEqual(asViewer.may, { role: "viewer", share: false, upTo: null, general: false });
  assert.equal(await attempt({ add: [{ principal: "ann@example.com", role: "viewer" }] }, viewer), "403 said");
  // An editor shares up to editing, and never touches what is above it.
  assert.deepEqual((await read(editor)).may, { role: "editor", share: true, upTo: "editor", general: false });
  assert.equal(await attempt({ add: [{ principal: "ann@example.com", role: "approver" }] }, editor), "403 said");
  assert.equal(await attempt({ add: [{ principal: "ann@example.com", role: "editor" }] }, editor), "allowed");
  assert.deepEqual(invitations.at(-1)[0], editor, "the invitation comes from the person who shared it");
  await w.run("set_document_access", { id: "doc", add: [{ principal: "apr@example.com", role: "approver" }] });
  assert.equal(await attempt({ remove: ["apr@example.com"] }, editor), "403 said");
  assert.equal(await attempt({ add: [{ principal: "apr@example.com", role: "viewer" }] }, editor), "403 said");
  // Anyone's access but the owner's, including another editor's.
  assert.equal(await attempt({ remove: ["ann@example.com", viewer] }, editor), "allowed");
  assert.deepEqual(w.store.get("docs/doc").viewers, []);
  // A folder is given access by filing the document in it, never here.
  assert.equal(await attempt({ add: [{ principal: "folder:child", role: "viewer" }] }, editor), "403 said");
  assert.equal(await attempt({ add: [{ principal: "folder:child", role: "viewer" }] }), "403 said");
  // Its owner keeps sharing to themselves: the editor is told so, and can still read.
  assert.equal(await attempt({ reshare: false }), "allowed");
  assert.equal(w.store.get("docs/doc").reshare, false);
  assert.equal(await attempt({ add: [{ principal: "bo@example.com", role: "viewer" }] }, editor), "403 said");
  assert.deepEqual((await read(editor)).may, { role: "editor", share: false, upTo: null, general: false });
  const acl = [...w.store.entries()].filter(([k]) => k.startsWith("docs/doc/acl/")).map(([, v]) => v);
  assert.ok(acl.some((e) => e.reshare && e.reshare.from === true && e.reshare.to === false), "the switch is on the record");
  // A stranger learns nothing.
  assert.equal(await attempt({ add: [{ principal: "bo@example.com", role: "viewer" }] }, "stranger@example.com"), "404");
});

test("a sharer who removes themselves is answered from what was written, not refused after it", async () => {
  // Filed nowhere, so nothing else keeps them in.
  const w = world({ "docs/solo": owned({ title: "Solo", currentVersion: "v1", visibility: "private" }) });
  const out = await w.run("set_document_access", { id: "solo", remove: [editor] }, editor);
  assert.deepEqual(out.direct.editors, []);
  assert.deepEqual(out.may, { role: null, share: false, upTo: null, general: false });
  assert.equal(w.store.get("docs/solo").members.includes(editor), false);
});

test("past its date who has access is its owner's alone to read and to change: anyone else is answered as for an absent id", async () => {
  const w = world({ "docs/doc": owned({ title: "Plan", currentVersion: "v1", visibility: "private", expiresAt: Timestamp.fromMillis(1) }) });
  const attempt = async (tool, args, email) => {
    try { await w.run(tool, { id: "doc", ...args }, email); return "allowed"; } catch (e) { return `${e.status} ${e.message}`; }
  };
  const before = JSON.stringify(w.store.get("docs/doc"));
  for (const email of [editor, viewer]) {
    assert.equal(await attempt("get_document_access", {}, email), `404 no document with id "doc"`);
    assert.equal(await attempt("set_document_access", { remove: [viewer] }, email), `404 no document with id "doc"`);
  }
  assert.equal(JSON.stringify(w.store.get("docs/doc")), before);
  assert.equal(await attempt("set_document_access", { remove: [viewer] }), "allowed", "its owner's settings, which an expiry does not freeze");
});

test("direct roles replace, inherited access remains, owners survive and invitations are idempotent", async () => {
  const w = world();
  await recomputeSubtree(w.db, "parent");
  const roles = ["viewer", "suggester", "editor", "approver"], observed = [];
  for (const role of roles) {
    const result = await w.run("set_document_access", { id: "doc", add: [{ principal: "New@Example.com", role }] });
    observed.push(Object.entries(result.direct).filter(([, people]) => people.includes("new@example.com")).map(([key]) => key));
  }
  await w.run("set_document_access", { id: "doc", add: [{ principal: "new@example.com", role: "approver" }] });
  const out = await w.run("set_document_access", { id: "doc", remove: [viewer, owner] });
  assert.deepEqual({ observed, sent: invitations.flatMap(i => i[1].map(t => t.email)), directViewer: out.direct.viewers, inheritedViewer: out.effective.members.includes(viewer), owner: out.effective.approverMembers.includes(owner), inherited: out.inherited.some(g => g.principal === viewer), mirror: mirrors.at(-1)[1].includes(viewer), roleEvents: [...w.store.keys()].filter(k => k.startsWith("docs/doc/acl/")).length }, {
    observed: [["viewers"], ["suggesters"], ["editors"], ["approvers"]], sent: ["new@example.com"], directViewer: [], inheritedViewer: true, owner: true, inherited: true, mirror: true, roleEvents: 5,
  });
});

test("folder team grants cascade and revocation updates descendants and mirrors", async () => {
  // The owner is in the team: a team is granted only by somebody in it.
  const w = world({
    "docs/nested": owned({ title: "Nested", currentVersion: "v1", folderId: "grandchild", visibility: "public", publicEdit: true }),
    "teams/design": { name: "Design", members: ["designer@example.com", owner] },
  });
  const added = await w.run("set_folder_access", { id: "parent", add: [{ principal: "team:design", role: "editor" }] });
  const nestedBefore = w.store.get("docs/nested").editorMembers.includes("designer@example.com");
  const removed = await w.run("set_folder_access", { id: "parent", remove: ["team:design"] });
  assert.deepEqual({ team: added.direct.editors.includes("team:design"), nestedBefore, after: removed.effective.members.includes("designer@example.com"), nestedAfter: w.store.get("docs/nested").members.includes("designer@example.com"), mirror: mirrors.filter(m => m[0] === "nested").at(-1)?.[1]?.includes("designer@example.com"), openEdit: mirrors.filter(m => m[0] === "nested").at(-1)?.[3], public: w.store.get("public/nested")?.title, invited: invitations.flatMap(i => i[1].map(t => t.email)) }, {
    team: true, nestedBefore: true, after: false, nestedAfter: false, mirror: false, openEdit: true, public: "Nested", invited: ["designer@example.com"],
  });
});

test("a team is granted only by somebody in it, and an existing grant still changes role", async () => {
  // Granting expands a team to its people, emails each an invitation and
  // answers with the effective members: a stranger who knew a team's id could
  // otherwise read its roster and mail everyone in it (SPEC §18).
  const w = world({ "teams/secret": { name: "Secret", members: ["s1@example.com", "s2@example.com"] } });
  for (const id of ["secret", "no-such-team"]) {
    await assert.rejects(
      w.run("set_document_access", { id: "doc", add: [{ principal: `team:${id}`, role: "viewer" }] }),
      (e) => e.status === 403 && /only if you are in it/.test(e.message),
      id,
    );
  }
  assert.deepEqual({ members: w.store.get("docs/doc").members.includes("s1@example.com"), mail: invitations.length }, { members: false, mail: 0 });

  // Granted before the owner left it: the owner may still change or remove it.
  w.store.set("docs/doc", { ...w.store.get("docs/doc"), viewers: [viewer, "team:secret"] });
  const promoted = await w.run("set_document_access", { id: "doc", add: [{ principal: "team:secret", role: "editor" }] });
  assert.ok(promoted.direct.editors.includes("team:secret"));
  const removed = await w.run("set_document_access", { id: "doc", remove: ["team:secret"] });
  assert.ok(!removed.direct.editors.includes("team:secret") && !removed.direct.viewers.includes("team:secret"));
});

test("a folder the caller cannot read is refused as absent, one they read but cannot edit as forbidden", async () => {
  // Comparing the two answers must not confirm that a stranger's folder id is
  // taken (SPEC §1.4b); a reader already knows theirs exists.
  const { resolveFolderTarget } = require("../lib/lib/folders.js");
  const w = world();
  const as = (email) => ({ uid: `u-${email}`, emailLower: email });
  const stranger = await resolveFolderTarget(w.db, "child", as("stranger@example.com"));
  const absent = await resolveFolderTarget(w.db, "no-such-folder", as("stranger@example.com"));
  const reader = await resolveFolderTarget(w.db, "child", as(viewer));
  assert.deepEqual(
    [stranger, absent, reader].map((r) => [r.status, r.error]),
    [[404, "destination folder not found"], [404, "destination folder not found"], [403, "you cannot put anything in that folder"]],
  );
});

test("sparse visibility preserves expiry and unlisted key, clears expiry and disables private editing", async () => {
  const w = world();
  const expiry = Date.now() + 86400000;
  const first = await w.run("set_document_visibility", { id: "doc", visibility: "unlisted", publicEdit: true, expiresAt: expiry });
  const next = await w.run("set_document_visibility", { id: "doc", publicEdit: false });
  const cleared = await w.run("set_document_visibility", { id: "doc", expiresAt: null });
  const priv = await w.run("set_document_visibility", { id: "doc", visibility: "private", publicEdit: true });
  assert.deepEqual({ keyStable: first.linkToken === next.linkToken && next.linkToken === cleared.linkToken, url: new URL(next.url).searchParams.get("k"), expiry: next.expiresAt, cleared: cleared.expiresAt, private: [priv.visibility, priv.publicEdit, priv.linkToken], mirrorPublic: mirrors.at(-1)[3] }, {
    keyStable: true, url: first.linkToken, expiry, cleared: null, private: ["private", false, null], mirrorPublic: false,
  });
});

test("owners recover expired documents and invalid patches cannot change settings", async () => {
  const w = world({ "docs/doc": owned({ visibility: "private", expiresAt: Timestamp.fromMillis(1) }) });
  const read = await w.run("get_document_access", { id: "doc" });
  const errors = [];
  for (const patch of [{}, { publicEdit: "false" }, { expiresAt: 1 }, { expiresAt: "2027" }, { visibility: "secret" }, { visibility: ["public"] }]) {
    try { await w.run("set_document_visibility", { id: "doc", ...patch }); errors.push("allowed"); } catch (e) { errors.push(e.status); }
  }
  const recovered = await w.run("set_document_visibility", { id: "doc", expiresAt: null });
  assert.deepEqual({ read: read.expiresAt, errors, recovered: recovered.expiresAt }, { read: 1, errors: [400, 400, 400, 400, 400, 400], recovered: null });
});

test("folder editors rename; only the owner moves, and cycles and read-only destinations are refused", async () => {
  // Moving a folder shares everything in it with its new parent's readers,
  // so an editor who could move someone's folder under their own could then
  // share or publish what is inside (SPEC §13).
  const w = world({
    "folders/readonly": owned({ editors: [], editorMembers: [owner] }),
    "folders/editors-own": { ownerUid: "u-editor", ownerEmail: editor, ...emptyGrants(), ...computeMembership(editor, emptyGrants(), null, new Map()), name: "Mine", parentId: null },
  });
  await recomputeSubtree(w.db, "parent");
  const renamed = await w.run("rename_folder", { id: "child", name: "  Reviews  " }, editor);
  const codes = [];
  for (const [args, email] of [
    [{ id: "child", parent: "editors-own" }, editor],
    [{ id: "child" }, editor],
    [{ id: "child" }, viewer],
    [{ id: "child", parent: "grandchild" }, owner],
  ]) {
    try { await w.run("move_folder", args, email); codes.push("allowed"); } catch (e) { codes.push(e.status); }
  }
  assert.equal(w.store.get("folders/child").parentId, "parent", "no refused move changed anything");
  const moved = await w.run("move_folder", { id: "child" }, owner);
  assert.deepEqual({ name: renamed.name, codes, parent: moved.parent, descendants: w.store.get("folders/grandchild").ancestors, mail: invitations.length }, { name: "Reviews", codes: [403, 403, 403, 400], parent: null, descendants: ["child"], mail: 0 });
});

test("a folder renamed or moved keeps who did it and when, as placedBy, for a sync commit to name; one a sync pass renames following GitHub keeps none", async () => {
  const w = world();
  await recomputeSubtree(w.db, "parent");
  await w.run("rename_folder", { id: "child", name: "Reviews" }, editor);
  const renamed = w.store.get("folders/child").placedBy;
  assert.equal(renamed?.uid, `u-${editor}`, "the editor who renamed it");
  assert.ok(renamed.at !== undefined, "and when");
  await w.run("move_folder", { id: "grandchild" }, owner);
  assert.equal(w.store.get("folders/grandchild").placedBy?.uid, `u-${owner}`, "the owner who moved it");
  // As a sync pass renames a folder following GitHub: its actor is GitHub's, whose move is never sent back.
  const { organizeFolder } = require("../lib/lib/management.js");
  const before = w.store.get("folders/parent").placedBy;
  await organizeFolder({ db: w.db, caller: { uid: "u-owner", email: owner, emailLower: owner }, actor: { uid: "u-owner", email: owner, channel: "github", tokenId: "github:parent", via: "GitHub (1234567)" } }, "parent", "rename", { name: "From GitHub" }, { typed: false, name: "From GitHub" });
  assert.equal(w.store.get("folders/parent").name, "From GitHub");
  assert.equal(w.store.get("folders/parent").placedBy, before, "nothing kept for GitHub's rename");
});

test("an editor's move files it in their own folder: its home stays, and that folder's level never reaches it", async () => {
  const w = world({
    "folders/editors-own": { ownerUid: "u-editor", ownerEmail: editor, ...emptyGrants(), viewers: ["pal@example.com"], ...computeMembership(editor, { ...emptyGrants(), viewers: ["pal@example.com"] }, null, new Map()), name: "Mine", parentId: null, visibility: "public" },
  });
  const sessions = { editor: { uid: "u-editor", email: editor, email_verified: true } };
  const r = await withFakeAdmin({ db: w.db, sessions }, () => invoke(http.organize, { headers: { cookie: "__session=editor" }, body: { kind: "doc", id: "doc", op: "move", targetFolderId: "editors-own" } }));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual({ kind: r.body.kind, folder: r.body.folder, role: r.body.role, gains: r.body.gains }, { kind: "placed", folder: "editors-own", role: "editor", gains: [{ email: "pal@example.com", from: null, to: "viewer" }] });
  const doc = w.store.get("docs/doc");
  assert.equal(doc.folderId, "child", "the document stays where its owner filed it");
  assert.deepEqual(doc.placedIn, ["editors-own"]);
  assert.deepEqual(doc.editors, ["folder:editors-own", editor].sort());
  assert.equal(doc.visibility, "private");
  assert.equal(w.store.has("public/doc"), false, "a public folder it is listed in does not make it public");
  // And its owner's move is still its home's.
  const moved = await w.run("move_document", { id: "doc" }, owner);
  assert.equal(w.store.get("docs/doc").folderId ?? null, null, `the owner may: ${JSON.stringify(moved)}`);
});

test("moveDocument is what /organize and move_document do, owner-only, for any caller that has not read the document itself", async () => {
  // A sync pass moves a document as its folder's owner, through the same gates (SPEC §27).
  const w = world();
  const as = (email, channel = "github") => ({ db: w.db, caller: { uid: email === owner ? "u-owner" : `u-${email}`, emailLower: email, channel }, actor: { uid: email === owner ? "u-owner" : `u-${email}`, email, channel, tokenId: "github:parent", via: "GitHub (1a2b3c4)" } });
  await assert.rejects(moveDocument(as(editor), "doc", "grandchild"), { status: 403, message: ONLY_OWNER_MOVES });
  await assert.rejects(moveDocument(as(editor), "doc", "grandchild", { notOwner: "in the browser's words" }), { status: 403, message: "in the browser's words" });
  await assert.rejects(moveDocument(as("stranger@example.com"), "doc", "grandchild"), { status: 404 });
  await assert.rejects(moveDocument(as(owner), "doc", "nowhere"), { status: 404, message: "destination folder not found" });
  assert.equal(w.store.get("docs/doc").folderId, "child", "no refused move changed anything");
  assert.deepEqual(await moveDocument(as(owner), "doc", "grandchild"), { folderId: "grandchild" });
  assert.equal(w.store.get("docs/doc").folderId, "grandchild");
  const moved = [...w.store.entries()].filter(([p, e]) => p.startsWith("docs/doc/events/") && e.type === "doc.moved").map(([, e]) => e);
  assert.deepEqual(moved.map((e) => [e.audience, e.actor.channel, e.actor.via, e.data]), [["editors", "github", "GitHub (1a2b3c4)", { from: "child", to: "grandchild" }]]);
  assert.deepEqual(await moveDocument(as(owner), "doc", undefined), { folderId: null }, "no folder is its space's root");
  const expired = world({ "docs/doc": { ...w.store.get("docs/doc"), expiresAt: Timestamp.fromMillis(Date.now() - 1000) } });
  await assert.rejects(moveDocument({ ...as(owner), db: expired.db }, "doc", "child"), { status: 409, detail: { expired: true }, message: /expired/ });
});

test("a home move, a sync pass's too, keeps other people's listings, takes out only the one its new home holds, and adds none", async () => {
  // GitHub moves a document's home and nothing else (SPEC §27); its owner moving
  // it into a folder that lists it drops that listing, whoever moves it (ADR 0055).
  const at = Timestamp.fromMillis(1);
  const placements = [{ folderId: "editors-own", byUid: "u-editor", at }, { folderId: "grandchild", byUid: "u-pal", at }];
  const base = world();
  const w = world({ "docs/doc": { ...base.store.get("docs/doc"), placements, placedIn: ["editors-own", "grandchild"], editors: [editor, "folder:editors-own"].sort(), viewers: [viewer, "folder:grandchild"].sort() } });
  const as = { db: w.db, caller: { uid: "u-owner", emailLower: owner, channel: "github" }, actor: { uid: "u-owner", email: owner, channel: "github", tokenId: "github:parent", via: "GitHub (1a2b3c4)" } };
  const listings = () => (w.store.get("docs/doc").placements ?? []).map((p) => `${p.folderId}:${p.byUid}`);
  const events = (type) => [...w.store.entries()].filter(([p, e]) => p.startsWith("docs/doc/events/") && e.type === type).map(([, e]) => e.data);

  assert.deepEqual(await moveDocument(as, "doc", "parent"), { folderId: "parent" });
  assert.deepEqual(listings(), ["editors-own:u-editor", "grandchild:u-pal"], "a move elsewhere leaves every listing as it was");
  assert.deepEqual(await moveDocument(as, "doc", "grandchild"), { folderId: "grandchild" });
  const doc = w.store.get("docs/doc");
  assert.equal(doc.folderId, "grandchild");
  assert.deepEqual(listings(), ["editors-own:u-editor"], "only the listing its home now holds is taken out");
  assert.deepEqual(doc.placedIn, ["editors-own"]);
  assert.deepEqual(doc.viewers, [viewer], "with that listing's grant");
  assert.deepEqual(doc.editors, [editor, "folder:editors-own"].sort(), "and every other grant kept");
  assert.deepEqual(events("doc.moved").map((d) => `${d.from}>${d.to}`).sort(), ["child>parent", "parent>grandchild"], "each home move is logged");
  assert.deepEqual(events("doc.placed"), [], "a home move is never a filing");
});

test("HTTP preserves full-form settings and access response contracts through shared handlers", async () => {
  const w = world();
  const sessions = { owner: { uid: "u-owner", email: owner, email_verified: true } };
  const invokeAs = (handler, body) => withFakeAdmin({ db: w.db, sessions }, () => invoke(handler, { headers: { cookie: "__session=owner" }, body }));
  const grant = await invokeAs(http.setAccess, { docId: "doc", add: [{ email: "new@example.com", role: "editor" }] });
  const visibility = await invokeAs(http.setVisibility, { docId: "doc", visibility: "public" });
  const folder = await invokeAs(http.organize, { kind: "folder", id: "child", op: "rename", name: "From web" });
  assert.deepEqual({ grant: grant.status, editors: grant.body.editors, visibility: visibility.body, folder: folder.body, name: w.store.get("folders/child").name }, {
    grant: 200, editors: [editor, "new@example.com"], visibility: { visibility: "public", publicEdit: false, expiresAt: null, linkToken: null }, folder: { ok: true }, name: "From web",
  });
});

test("HTTP management refusals use identical empty 404s for unreadable and absent resources", async () => {
  const w = world();
  const sessions = { stranger: { uid: "u-stranger", email: "stranger@example.com", email_verified: true } };
  const results = [];
  for (const missing of [false, true]) {
    const docId = missing ? "absent" : "doc", folderId = missing ? "absent-folder" : "child";
    for (const [handler, options] of [
      [http.setAccess, { body: { docId, remove: [viewer] } }],
      [http.setAccess, { method: "GET", query: { docId } }],
      [http.setVisibility, { body: { docId, visibility: "private" } }],
      [http.setFolderAccess, { body: { folderId, remove: [viewer] } }],
      [http.setFolderAccess, { method: "GET", query: { folderId } }],
      [http.organize, { body: { kind: "folder", id: folderId, op: "delete" } }],
    ]) {
      const res = await withFakeAdmin({ db: w.db, sessions }, () => invoke(handler, { ...options, headers: { cookie: "__session=stranger" } }));
      results.push({ status: res.status, body: res.body });
    }
  }
  assert.deepEqual(results, Array.from({ length: 12 }, () => ({ status: 404, body: undefined })));
});

// A document filed in Bob's folder by Bob, granting that folder's people
// reading (ADR 0055), and another only listed there, granting nothing.
function filedWorld() {
  const bob = "bob@example.com";
  const bobsGrants = { ...emptyGrants(), viewers: ["carl@example.com"] };
  const bobs = { ownerUid: `u-${bob}`, ownerEmail: bob, name: "Bob's", parentId: null, ...bobsGrants, ...computeMembership(bob, bobsGrants, null, new Map()) };
  const placedGrants = { ...emptyGrants(), viewers: ["folder:Bobs"] };
  const placed = {
    ownerUid: "u-owner", ownerEmail: owner, title: "Placed", currentVersion: "v1", visibility: "private", folderId: null,
    placements: [{ folderId: "Bobs", byUid: `u-${bob}` }], placedIn: ["Bobs"],
    ...placedGrants, ...computeMembership(owner, placedGrants, null, new Map(), false, new Map([["Bobs", bobs]])),
  };
  const listed = { ...owned({ title: "Listed", currentVersion: "v1", visibility: "private", folderId: null }), placements: [{ folderId: "Bobs", byUid: `u-${bob}` }], placedIn: ["Bobs"] };
  const w = world({ "folders/Bobs": bobs, "docs/placed": placed, "docs/listed": listed });
  return { w, bob };
}

test("a folder's change reaches the documents that grant it, and leaves those only listed there untouched", async () => {
  const { w, bob } = filedWorld();
  assert.ok(w.store.get("docs/placed").members.includes("carl@example.com"));
  const listedBefore = JSON.stringify(w.store.get("docs/listed"));
  await w.run("set_folder_access", { id: "Bobs", add: [{ principal: "dan@example.com", role: "editor" }] }, bob);
  // Dan edits the folder; the grant is reading, so Dan reads the document and no more.
  const placed = w.store.get("docs/placed");
  assert.deepEqual({ reads: placed.members.includes("dan@example.com"), edits: placed.editorMembers.includes("dan@example.com") }, { reads: true, edits: false });
  assert.equal(JSON.stringify(w.store.get("docs/listed")), listedBefore, "a document only listed there is not rewritten");
  await w.run("set_folder_access", { id: "Bobs", remove: ["carl@example.com"] }, bob);
  assert.equal(w.store.get("docs/placed").members.includes("carl@example.com"), false);
  // Bob is the folder's owner, so its people include him: he reads it through his own filing.
  assert.ok(w.store.get("docs/placed").members.includes(bob));
});

test("a change to the document's own grants keeps what its folder grant gives, and a trashed folder gives nothing", async () => {
  const { w } = filedWorld();
  await w.run("set_document_access", { id: "placed", add: [{ principal: "new@example.com", role: "viewer" }] });
  assert.ok(w.store.get("docs/placed").members.includes("carl@example.com"), "the owner's share keeps the folder's people");
  w.store.set("folders/Bobs", { ...w.store.get("folders/Bobs"), trashed: { at: Timestamp.fromMillis(1), byUid: "u-bob@example.com" } });
  await w.run("set_document_access", { id: "placed", remove: ["new@example.com"] });
  assert.equal(w.store.get("docs/placed").members.includes("carl@example.com"), false, "a folder in the Trash gives nothing");
  assert.deepEqual(w.store.get("docs/placed").viewers, ["folder:Bobs"], "its grant is kept for Restore");
});

test("an agent files a document it does not own as its person would: placed, previewed, and listed back", async () => {
  const w = world({
    "folders/editors-own": { ownerUid: `u-${editor}`, ownerEmail: editor, ...emptyGrants(), viewers: ["pal@example.com"], ...computeMembership(editor, { ...emptyGrants(), viewers: ["pal@example.com"] }, null, new Map()), name: "Mine", parentId: null, ancestors: [] },
  });
  const before = JSON.stringify(w.store.get("docs/doc"));
  const preview = await w.run("move_document", { id: "doc", folder: "editors-own", dryRun: true }, editor);
  assert.deepEqual({ dryRun: preview.dryRun, placed: preview.placed, gains: preview.gains.map((g) => g.email) }, { dryRun: true, placed: true, gains: ["pal@example.com"] });
  assert.equal(JSON.stringify(w.store.get("docs/doc")), before, "a dry run changes nothing");
  const done = await w.run("move_document", { id: "doc", folder: "editors-own", role: "viewer" }, editor);
  assert.deepEqual({ placed: done.placed, folder: done.folder, role: done.role, home: w.store.get("docs/doc").folderId }, { placed: true, folder: "editors-own", role: "viewer", home: "child" });
  const listed = (await w.run("list_documents", {}, editor)).documents.find((d) => d.id === "doc");
  assert.deepEqual(listed.alsoIn, [{ id: "editors-own", path: "Mine" }]);
  // Its owner sees where, by whom; a reader of it who cannot open that folder is told no path.
  const asOwner = await w.run("get_document_access", { id: "doc" });
  assert.deepEqual(asOwner.placements.map((p) => [p.folderId, p.path, p.role, p.canRemove]), [["editors-own", "…", "viewer", false]]);
  const asViewer = (await w.run("list_documents", {}, viewer)).documents.find((d) => d.id === "doc");
  assert.equal(asViewer.alsoIn, undefined, "a folder the reader cannot open is not named to them");
  // A reader may list it in a folder of their own, never give access through it.
  w.store.set("folders/viewers-own", { ownerUid: `u-${viewer}`, ownerEmail: viewer, ...emptyGrants(), ...computeMembership(viewer, emptyGrants(), null, new Map()), name: "Reading", parentId: null, ancestors: [] });
  await assert.rejects(w.run("move_document", { id: "doc", folder: "viewers-own", role: "viewer" }, viewer), /^Error: only its owner, editors and approvers can give people access/);
  const listedOnly = await w.run("move_document", { id: "doc", folder: "viewers-own" }, viewer);
  assert.deepEqual({ placed: listedOnly.placed, role: listedOnly.role }, { placed: true, role: null });
});
