// SPDX-License-Identifier: Apache-2.0
// A46 People and folders: Share for every member, editors sharing up to their own role, the owner's switch, and filing a shared document in your own folder (SPEC §2, §13, ADR 0055).

/**
 * Who can see a document's access and change it, and where its readers can
 * put it (SPEC §2 "POST /access", "POST /organize", §13 "Filed in your own
 * folders", §17, ADR 0055). Every case has its own accounts, documents and
 * folders, and runs on a local stack: sharing and filing both email or not,
 * and the folder levels need /visibility on a folder.
 *
 *   A46.1  a reader opens Share from the toolbar and sees the owner first and
 *          everyone else, with no control, under a line naming who can change
 *          it; GET /access answers them, POST /access refuses them in words
 *          that say who may, and a stranger still gets the absent id's 404;
 *          the reader files it in a folder of theirs, which lists it and
 *          gives that folder's people nothing
 *   A46.2  an editor shares in the dialog up to their own role: Can approve is
 *          not offered, a line says why, the person added is invited from the
 *          editor's address, and the approver's row has no control; over
 *          HTTP, giving approve and removing the approver are refused in the
 *          cap's own words
 *   A46.3  the owner turns "Editors and approvers can share it" off in the
 *          dialog: the record says so, the editor's dialog is read-only under
 *          "Only <owner> can change who has access.", and their POST /access
 *          is refused as "its owner keeps sharing it to themselves"
 *   A46.4  someone it is shared with adds it to a folder of theirs from its
 *          card: the dialog previews who gains access before Add can be
 *          pressed, never offers a folder they can only read, sends the role
 *          chosen, says where it went, and reaches someone the folder is
 *          shared with afterwards, capped at that role; it leaves their
 *          root, is in their folder marked "Added by you", the folder's person
 *          reads it and is emailed nothing, and the owner's folder still holds
 *          it as its home
 *   A46.5  filed in a public folder, a private document stays private: the
 *          folder's public listing leaves it out and an anonymous read is the
 *          absent id's 404
 *   A46.6  the owner removes the access a filing gave from Share, which keeps
 *          the listing; the filer's agent previews another filing with dryRun
 *          and nothing changes; the folder's editor takes the listing out
 *
 * Negative controls: e2e/patches/controls-a46-* (see e2e/README.md).
 */

import assert from "node:assert/strict";
import { after } from "node:test";
import { answered, currentTarget, precondition, scenario } from "../../lib/test.mjs";
import { cast, rand4, runTag } from "../../lib/accounts.mjs";
import { mintToken, openSessions } from "../../lib/session.mjs";
import { createFolder, publish } from "../../lib/seed.mjs";
import { share, shareFolder } from "../../lib/grant.mjs";
import { closeAdmin, readDoc } from "../../lib/admin.mjs";
import { eventually } from "../../lib/assert.mjs";
import { mailbox } from "../../lib/mail/reader.mjs";

const target = currentTarget();
after(() => (target ? closeAdmin(target) : undefined));

const LOCAL = ["local"];
/** One request's own deadline, past Hosting's 60 s cut-off, so a slow stack answers 504 rather than the client giving up. */
const REQ_MS = 90_000;
const PAGE_MS = 90_000;
/** The owner's row (app/src/components/share/PeopleList.tsx). */
const OWNER_SUB = "Owner — cannot be removed";
/** SharePanel.tsx's read-only banner, while editors may share and when they may not. */
const sharersMay = (owner) => `Only ${owner}, its editors and its approvers can change who has access.`;
const ownerOnly = (owner) => `Only ${owner} can change who has access.`;
/** The server's refusals (functions/src/lib/access.ts checkShareDelta, management.ts notASharer). */
const NOT_A_SHARER = "only its owner, editors and approvers can change who has access";
const KEPT_TO_OWNER = "its owner keeps sharing it to themselves";
const UP_TO_EDIT = "you can give access only up to your own: can edit";
const cannotRemove = (email) => `you cannot remove someone who can do more than you: ${email}`;
/** A reader filing it and asking to give that folder's people access (functions/src/lib/placements.ts). */
const READER_FILES = "only its owner, editors and approvers can give people access to it: file it without giving anyone access";
/** A folder of somebody else's the owner cannot open, as Share names it (PeopleList.tsx placementLabel). */
const UNOPENED = "a folder you cannot open";

const tag = () => `${runTag(target.runId)}-${rand4()}`;

// --- accounts, documents, folders -----------------------------------------------

async function people(roles) {
  const accounts = await cast(target, roles);
  const sessions = await openSessions(target, accounts);
  return Object.fromEntries(roles.map((r, i) => [r, sessions[i]]));
}

function docHtml(title) {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>${title}</title></head>
<body>
<h1>${title}</h1>
<p id="a46-1">Who has access to this, and where it is filed: ${rand4()}.</p>
</body>
</html>
`;
}

async function publishDoc(owner, name, { folderId } = {}) {
  const title = `A46 ${name} ${tag()}`;
  const up = await publish(owner.http, { body: docHtml(title), filename: "index.html", title, name: `a46-${name}`, folderId, ownerEmail: owner.account.email, timeoutMs: REQ_MS });
  precondition(up.status === 200 && up.docId, `publishing ${name}: ${up.status}`);
  return { docId: up.docId, title };
}

async function folderOf(owner, name) {
  const f = await createFolder(owner.http, { name, ownerEmail: owner.account.email, timeoutMs: REQ_MS });
  precondition(typeof f.folderId === "string" && f.name === name, `creating folder ${name}: ${f.status} ${JSON.stringify(f.json)}`);
  return f.folderId;
}

const content = (docId) => `/content/${encodeURIComponent(docId)}/v1/`;
const errorOf = (r) => r.json?.error ?? r.text;

// --- the browser ------------------------------------------------------------------

async function signedInAt(ctx, name, session, docId) {
  const u = await ctx.users.user({ name });
  await u.signInUi(session.account.email, session.account.password, { timeout: PAGE_MS });
  await u.open(docId, { timeout: PAGE_MS });
  await u.page.locator(".viewer-toolbar").waitFor({ state: "visible", timeout: 30_000 });
  return u;
}

/** Share in the viewer's toolbar, the one slot a member finds it in (SPEC §13) → the dialog, once GET /access has answered. */
async function openShare(u, title) {
  const mark = u.responseMark();
  await u.page.locator('.viewer-toolbar [aria-label="Share"]').first().click();
  const dialog = u.page.getByRole("dialog", { name: `Share “${title}”` });
  await dialog.waitFor({ state: "visible", timeout: 30_000 });
  answered(await u.waitForResponse({ method: "GET", path: "/access" }, { since: mark, timeout: 75_000 }), "the dialog's GET /access");
  return dialog;
}

/** Every row of the dialog's lists, top to bottom, with its text and controls. */
async function shareRows(dialog) {
  return dialog.locator(".share-list > li.share-row").evaluateAll((lis) =>
    lis.map((li) => ({
      text: li.textContent.replace(/\s+/g, " ").trim(),
      subs: Array.from(li.querySelectorAll(".share-principal .share-sub")).map((s) => s.textContent.trim()),
      select: li.querySelector("select") ? li.querySelector("select").value : null,
      disabledOptions: Array.from(li.querySelectorAll("select option:disabled")).map((o) => o.value),
      buttons: Array.from(li.querySelectorAll("button")).map((b) => b.getAttribute("aria-label") ?? b.textContent.trim()),
      placement: li.getAttribute("data-placement"),
    })),
  );
}

/** Run `act` and the POST `path` it made: status and JSON. */
async function posting(u, path, act) {
  const mark = u.responseMark();
  await act();
  const r = answered(await u.waitForResponse({ method: "POST", path }, { since: mark, timeout: 75_000 }), `the page's POST ${path}`);
  let json = null;
  try {
    json = await r.response.json();
  } catch {}
  return { status: r.status, json };
}

const docCard = (page, id) => page.locator(".doc-card", { has: page.locator(`a.doc-card-title[href="/d/${id}"]`) });

async function docOrder(page) {
  return page.$$eval(".doc-grid a.doc-card-title", (els) =>
    els.map((e) => e.getAttribute("href") ?? "").filter((h) => h.startsWith("/d/")).map((h) => decodeURIComponent(h.slice(3))),
  );
}

async function gotoWorkspace(u, folderId = null) {
  await u.goto(folderId ? `/folder/${folderId}` : "/everything");
  await u.page.locator(".workspace-toolbar").waitFor({ timeout: PAGE_MS });
  await u.page.locator(".skeleton").first().waitFor({ state: "detached", timeout: PAGE_MS });
}

/** Until the page lists `docId` (`present`) or does not; the listener may take a moment after a write. */
async function listed(page, docId, present, what) {
  return eventually(async () => ((await docOrder(page)).includes(docId) === present ? true : false), { timeout: 60_000, interval: 200, message: what });
}

// --- A46.1 ----------------------------------------------------------------------------

scenario("A46.1 a reader opens Share and sees the owner first and everyone else, read-only, under a line naming who can change it; POST /access refuses them in those words", {
  tiers: LOCAL,
  timeoutMs: 300_000,
  inconclusiveOnStackTimeout: true,
}, async (ctx) => {
  const { owner: O, editor: E, viewer: V, stranger: S, pal: W } = await people(["owner", "editor", "viewer", "stranger", "pal"]);
  const { docId, title } = await publishDoc(O, "reader");
  await share(target, { owner: O, doc: docId, account: E.account, role: "editor", timeoutMs: REQ_MS });
  await share(target, { owner: O, doc: docId, account: V.account, role: "viewer", timeoutMs: REQ_MS });

  ctx.step("GET /access answers the reader with the owner, the grants and what they may do; a stranger gets the absent id's 404");
  const got = answered(await V.http.get("/access", { query: { docId }, timeoutMs: REQ_MS }), "GET /access as the reader");
  assert.equal(got.status, 200, `GET /access as the reader: ${got.text}`);
  assert.equal(got.json.owner, O.account.email, "it names the owner");
  assert.deepEqual({ editors: got.json.direct.editors, viewers: got.json.direct.viewers }, { editors: [E.account.email], viewers: [V.account.email] }, "it lists every grant");
  assert.deepEqual(got.json.may, { role: "viewer", share: false, upTo: null, general: false }, "a reader may change nothing");
  assert.equal(answered(await S.http.get("/access", { query: { docId }, timeoutMs: REQ_MS })).status, 404, "a stranger is refused as a read is");

  ctx.step("POST /access as the reader is refused in words that say who may");
  const refused = answered(await V.http.postJson("/access", { docId, add: [{ email: `a46-${rand4()}@example.com`, role: "viewer" }] }, { timeoutMs: REQ_MS }));
  assert.deepEqual({ status: refused.status, error: errorOf(refused) }, { status: 403, error: NOT_A_SHARER }, "a reader's grant");

  ctx.step("the reader files it in a folder of theirs shared with a pal: asked to give that folder's people access, refused; listed only, the pal gains nothing");
  const theirs = await folderOf(V, `A46 reader's folder ${tag()}`);
  await shareFolder(target, { owner: V, folder: theirs, account: W.account, role: "viewer", timeoutMs: REQ_MS });
  const giving = answered(await V.http.postJson("/organize", { kind: "doc", id: docId, op: "move", targetFolderId: theirs, role: "viewer" }, { timeoutMs: REQ_MS }));
  assert.deepEqual({ status: giving.status, error: errorOf(giving) }, { status: 403, error: READER_FILES }, "a reader's filing that gives access");
  const listedOnly = answered(await V.http.postJson("/organize", { kind: "doc", id: docId, op: "move", targetFolderId: theirs }, { timeoutMs: REQ_MS }));
  assert.deepEqual({ status: listedOnly.status, kind: listedOnly.json?.kind, role: listedOnly.json?.role, gains: listedOnly.json?.gains }, { status: 200, kind: "placed", role: null, gains: [] }, `a reader's filing lists it: ${listedOnly.text}`);
  const rec = await readDoc(target, `docs/${docId}`);
  assert.deepEqual({ placedIn: rec.placedIn, pal: rec.members.includes(W.account.email) }, { placedIn: [theirs], pal: false }, "listed in the reader's folder, and the pal is no member");
  assert.equal(answered(await W.http.get(content(docId), { timeoutMs: REQ_MS })).status, 404, "the pal cannot read it");

  ctx.step("the reader opens Share from the toolbar: the owner first, everyone with their role and no control, the reader's own row marked, one line naming who can change it, no field to add anyone");
  const v = await signedInAt(ctx, "viewer", V, docId);
  assert.equal(await v.page.locator('.viewer-toolbar [aria-label="Fork"]').count(), 0, "a member's slot holds Share, not Fork");
  const dialog = await openShare(v, title);
  const all = await eventually(async () => {
    const r = await shareRows(dialog);
    return r.filter((x) => !x.placement).length === 3 && r.some((x) => x.placement === theirs) ? r : false;
  }, { timeout: 30_000, interval: 200, message: "three people's rows, the owner, the editor and the reader, and the reader's folder" });
  const rows = all.filter((x) => !x.placement);
  const filing = all.find((x) => x.placement === theirs);
  assert.ok(filing.subs.includes("Added by you") && filing.text.includes("Listed only"), `the reader's own filing, listed only: ${JSON.stringify(filing)}`);
  assert.ok(rows[0].subs.includes(OWNER_SUB) && rows[0].text.includes(O.account.email), `the owner's row comes first: ${JSON.stringify(rows[0])}`);
  const row = (email) => rows.find((r) => r.text.includes(email));
  assert.ok(row(E.account.email)?.text.includes("Can edit"), `the editor's row says Can edit: ${JSON.stringify(row(E.account.email))}`);
  assert.ok(row(V.account.email)?.text.includes("(you)"), `the reader's own row says (you): ${JSON.stringify(row(V.account.email))}`);
  assert.deepEqual(all.map((r) => [r.select, r.buttons]), all.map(() => [null, []]), "no row has a select or a button");
  assert.equal(await dialog.locator("#share-input").count(), 0, "no field to add anyone");
  assert.ok((await dialog.textContent()).includes(sharersMay(O.account.email)), "the line naming who can change it");
});

// --- A46.2 ----------------------------------------------------------------------------

scenario("A46.2 an editor shares in the dialog up to their own role, invited from their address; giving approve and removing the approver are refused in the cap's words", {
  tiers: LOCAL,
  effects: ["email:POST /access"],
  needs: ["email", "mailpit"],
  timeoutMs: 360_000,
  inconclusiveOnStackTimeout: true,
}, async (ctx) => {
  const { owner: O, editor: E, approver: A } = await people(["owner", "editor", "approver"]);
  const [newcomer] = await cast(target, ["newcomer"]);
  const { docId, title } = await publishDoc(O, "editor");
  await share(target, { owner: O, doc: docId, account: E.account, role: "editor", timeoutMs: REQ_MS });
  await share(target, { owner: O, doc: docId, account: A.account, role: "approver", timeoutMs: REQ_MS });
  const box = mailbox(target, { http: ctx.http({ actor: "mailpit" }) });

  ctx.step("the editor opens Share: a field to add people offering roles up to editing and saying so, and the approver's and the owner's rows without a control");
  const e = await signedInAt(ctx, "editor", E, docId);
  const dialog = await openShare(e, title);
  await dialog.locator("#share-input").waitFor({ state: "visible", timeout: 30_000 });
  const level = dialog.getByLabel("Access level");
  assert.deepEqual(await level.locator("option").evaluateAll((os) => os.map((o) => o.value)), ["viewer", "suggester", "editor"], "an editor is offered roles up to their own");
  assert.ok((await dialog.textContent()).includes("You can give access up to your own: can edit."), "and told why Can approve is not there");
  const rows = await eventually(async () => {
    const r = await shareRows(dialog);
    return r.length === 3 ? r : false;
  }, { timeout: 30_000, interval: 200, message: "three rows" });
  const approverRow = rows.find((r) => r.text.includes(A.account.email));
  assert.deepEqual({ select: approverRow.select, buttons: approverRow.buttons }, { select: null, buttons: [] }, "an approver's row has no control for an editor");
  assert.deepEqual(rows[0].buttons, [], "nor the owner's");

  ctx.step("the editor adds a newcomer as Can edit: stored, and the invitation comes from the editor");
  await dialog.locator("#share-input").fill(newcomer.email);
  await level.selectOption("editor");
  const added = await posting(e, "/access", () => dialog.getByRole("button", { name: "Add", exact: true }).click());
  assert.equal(added.status, 200, `the editor's add: ${JSON.stringify(added.json)}`);
  assert.ok(added.json?.editors?.includes(newcomer.email), `stored as an editor: ${JSON.stringify(added.json)}`);
  const invitations = await eventually(async () => {
    const m = await box.find({ to: newcomer.email });
    return m.length >= 1 ? m : false;
  }, { timeout: 30_000, interval: 250, message: "the newcomer's invitation" });
  assert.equal(invitations.length, 1, "one invitation");
  assert.equal(invitations[0].Subject, `${E.account.email} shared “${title}” with you`, "it comes from the editor");

  ctx.step("over HTTP: an editor giving approve, and removing the approver, are refused in the cap's own words, and nothing changes");
  const before = await readDoc(target, `docs/${docId}`);
  const approve = answered(await E.http.postJson("/access", { docId, add: [{ email: `a46-${rand4()}@example.com`, role: "approver" }] }, { timeoutMs: REQ_MS }));
  assert.deepEqual({ status: approve.status, error: errorOf(approve) }, { status: 403, error: UP_TO_EDIT }, "giving approve");
  const remove = answered(await E.http.postJson("/access", { docId, remove: [A.account.email] }, { timeoutMs: REQ_MS }));
  assert.deepEqual({ status: remove.status, error: errorOf(remove) }, { status: 403, error: cannotRemove(A.account.email) }, "removing the approver");
  const now = await readDoc(target, `docs/${docId}`);
  assert.deepEqual({ approvers: now.approvers, editors: now.editors }, { approvers: before.approvers, editors: before.editors }, "the grants are as they were");
});

// --- A46.3 ----------------------------------------------------------------------------

scenario("A46.3 the owner turns off \"Editors and approvers can share it\": the editor's Share is read-only and their POST /access is refused", {
  tiers: LOCAL,
  timeoutMs: 300_000,
  inconclusiveOnStackTimeout: true,
}, async (ctx) => {
  const { owner: O, editor: E } = await people(["owner", "editor"]);
  const { docId, title } = await publishDoc(O, "reshare");
  await share(target, { owner: O, doc: docId, account: E.account, role: "editor", timeoutMs: REQ_MS });

  ctx.step("the owner unticks the switch in Share: POST /access { reshare: false }, and the record keeps it");
  const o = await signedInAt(ctx, "owner", O, docId);
  const dialog = await openShare(o, title);
  const box = dialog.getByLabel("Editors and approvers can share it", { exact: false });
  assert.equal(await box.isChecked(), true, "on until its owner turns it off");
  const off = await posting(o, "/access", () => box.uncheck());
  assert.equal(off.status, 200, `turning it off: ${JSON.stringify(off.json)}`);
  assert.equal((await readDoc(target, `docs/${docId}`)).reshare, false, "the record says reshare: false");

  ctx.step("the editor's POST /access is refused in the words that say so, and their Share is read-only under the owner's name alone");
  const refused = answered(await E.http.postJson("/access", { docId, add: [{ email: `a46-${rand4()}@example.com`, role: "viewer" }] }, { timeoutMs: REQ_MS }));
  assert.deepEqual({ status: refused.status, error: errorOf(refused) }, { status: 403, error: KEPT_TO_OWNER }, "the editor's grant");
  const e = await signedInAt(ctx, "editor", E, docId);
  const theirs = await openShare(e, title);
  await eventually(async () => ((await theirs.textContent()).includes(ownerOnly(O.account.email)) ? true : false), { timeout: 30_000, interval: 200, message: "the owner-only line" });
  assert.equal(await theirs.locator("#share-input").count(), 0, "no field to add anyone");
  assert.equal(await theirs.locator(".share-list select").count(), 0, "no role select");
});

// --- A46.4 ----------------------------------------------------------------------------

scenario("A46.4 someone it is shared with adds it to a folder of theirs from its card: previewed, filed with the role chosen, gone from their root, \"Added by you\" in their folder, read by that folder's person, nobody emailed, and still its owner's folder's", {
  tiers: LOCAL,
  needs: ["email", "mailpit"],
  timeoutMs: 420_000,
  inconclusiveOnStackTimeout: true,
}, async (ctx) => {
  const { owner: O, filer: X, pal: P, later: Q } = await people(["owner", "filer", "pal", "later"]);
  const home = await folderOf(O, `A46 owner's folder ${tag()}`);
  const { docId, title } = await publishDoc(O, "filed", { folderId: home });
  await share(target, { owner: O, doc: docId, account: X.account, role: "editor", timeoutMs: REQ_MS });
  const mine = `A46 mine ${tag()}`;
  const theirFolder = await folderOf(X, mine);
  await shareFolder(target, { owner: X, folder: theirFolder, account: P.account, role: "viewer", timeoutMs: REQ_MS });
  precondition(answered(await P.http.get(content(docId), { timeoutMs: REQ_MS })).status === 404, "the folder's person cannot read it yet");
  // A folder shared with the filer to read only: nothing can be put in it, so it is never offered.
  const readOnly = `A46 read-only ${tag()}`;
  const palsFolder = await folderOf(P, readOnly);
  await shareFolder(target, { owner: P, folder: palsFolder, account: X.account, role: "viewer", timeoutMs: REQ_MS });
  const box = mailbox(target, { http: ctx.http({ actor: "mailpit" }) });
  const palMail = (await box.find({ to: P.account.email })).length;

  ctx.step("the filer sees it at the root of their Documents, and opens Add to my folder… on its card");
  const x = await ctx.users.user({ name: "filer" });
  await x.signInUi(X.account.email, X.account.password, { next: "/everything", timeout: PAGE_MS });
  await gotoWorkspace(x);
  await listed(x.page, docId, true, "the shared document at the filer's root");
  await docCard(x.page, docId).locator('button[aria-label="Actions"]').click();
  await x.page.getByRole("menu", { name: `Actions for ${title}` }).getByRole("menuitem", { name: "Add to my folder…" }).click();
  const dialog = x.page.getByRole("dialog", { name: `Add “${title}” to a folder` });
  await dialog.waitFor({ state: "visible", timeout: 30_000 });
  const addButton = dialog.getByRole("button", { name: "Add", exact: true });
  assert.equal(await addButton.isDisabled(), true, "nothing to add before a folder is chosen");
  await dialog.getByRole("option", { name: new RegExp(mine) }).waitFor({ timeout: 30_000 });
  assert.equal(await dialog.getByRole("option", { name: new RegExp(readOnly) }).count(), 0, "a folder the filer can only read is not offered");

  ctx.step("choosing their folder asks the server who would gain access, and Add waits for the answer");
  const preview = await posting(x, "/organize", () => dialog.getByRole("option", { name: new RegExp(mine) }).click());
  assert.equal(preview.status, 200, `the dry run: ${JSON.stringify(preview.json)}`);
  assert.deepEqual({ kind: preview.json.kind, dryRun: preview.json.dryRun, gains: preview.json.gains.map((g) => g.email) }, { kind: "placed", dryRun: true, gains: [P.account.email] }, "the preview names the folder's person");
  await dialog.getByText(/Gains access:/).waitFor({ timeout: 30_000 });
  assert.ok((await dialog.textContent()).includes(P.account.email), "the dialog says who gains access");
  const before = await readDoc(target, `docs/${docId}`);
  assert.deepEqual(before.placedIn ?? [], [], "a dry run changes nothing");

  ctx.step("the filer gives that folder's people Can read, sees it previewed again, and adds it");
  const again = await posting(x, "/organize", () => dialog.getByLabel("That folder’s people").selectOption("viewer"));
  assert.deepEqual({ role: again.json?.role, dryRun: again.json?.dryRun }, { role: "viewer", dryRun: true }, "previewed with the role chosen");
  await eventually(async () => ((await addButton.isDisabled()) ? false : true), { timeout: 30_000, interval: 100, message: "Add, once the preview is in" });
  const filed = await posting(x, "/organize", () => addButton.click());
  assert.equal(filed.status, 200, `filing: ${JSON.stringify(filed.json)}`);
  assert.deepEqual({ kind: filed.json.kind, role: filed.json.role, dryRun: filed.json.dryRun, folder: filed.json.folder }, { kind: "placed", role: "viewer", dryRun: false, folder: theirFolder }, "filed with the role the preview showed");
  await x.page.getByText(new RegExp(`is in “${mine}” now, and stays where .+ keeps it\\. 1 person there has access now\\.`)).waitFor({ timeout: 30_000 });

  ctx.step("the record: its home is the owner's folder, it is listed in the filer's, and the folder's person is a reader through a folder: grant");
  const rec = await readDoc(target, `docs/${docId}`);
  assert.deepEqual(
    { folderId: rec.folderId, placedIn: rec.placedIn, byUid: rec.placements?.map((p) => p.byUid), viewers: rec.viewers?.filter((v) => v.startsWith("folder:")), member: rec.members.includes(P.account.email) },
    { folderId: home, placedIn: [theirFolder], byUid: [X.account.uid], viewers: [`folder:${theirFolder}`], member: true },
    "home kept, listed in theirs, its person a member",
  );
  assert.equal(answered(await P.http.get(content(docId), { timeoutMs: REQ_MS })).status, 200, "the folder's person reads it");

  ctx.step("someone the filer shares their folder with afterwards reads it too: the folder's change reaches what is filed there");
  await shareFolder(target, { owner: X, folder: theirFolder, account: Q.account, role: "editor", timeoutMs: REQ_MS });
  const reached = await eventually(async () => {
    const r = await readDoc(target, `docs/${docId}`);
    return r.members.includes(Q.account.email) ? r : false;
  }, { timeout: 30_000, interval: 250, message: "the later person is a member" });
  assert.equal(reached.editorMembers.includes(Q.account.email), false, "capped at the filing's role: an editor of the folder only reads it");
  assert.equal(answered(await Q.http.get(content(docId), { timeoutMs: REQ_MS })).status, 200, "the later person reads it");

  ctx.step("it left the filer's root and is in their folder marked Added by you; the owner's folder still lists it");
  await gotoWorkspace(x);
  await listed(x.page, docId, false, "gone from the filer's root");
  await gotoWorkspace(x, theirFolder);
  await listed(x.page, docId, true, "in the filer's folder");
  assert.ok((await docCard(x.page, docId).textContent()).includes("Added by you"), "marked Added by you");
  const o = await ctx.users.user({ name: "owner" });
  await o.signInUi(O.account.email, O.account.password, { next: `/folder/${home}`, timeout: PAGE_MS });
  await gotoWorkspace(o, home);
  await listed(o.page, docId, true, "still in the owner's folder");
  assert.equal(await docCard(o.page, docId).getByText("Added by").count(), 0, "its home is not a filing");

  ctx.step("filing emails nobody: the folder's person's mail holds still over the mailbox's settle");
  // expectMail holds the count for MAIL_SETTLE_MS (lib/mail/reader.mjs), the harness's own measure of a count that stopped moving.
  const held = await box.expectMail({ to: P.account.email, count: palMail, timeout: REQ_MS }).then(
    (r) => r.messages.length,
    (e) => {
      if (e?.code !== "E2E_MAIL") throw e;
      return e.seen?.length ?? null;
    },
  );
  assert.equal(held, palMail, "the folder's person got no email");
});

// --- A46.5 ----------------------------------------------------------------------------

scenario("A46.5 filed in a public folder, a private document stays private: the folder's listing leaves it out and an anonymous read is the absent id's 404", {
  tiers: LOCAL,
  timeoutMs: 240_000,
  inconclusiveOnStackTimeout: true,
}, async (ctx) => {
  const { owner: O, filer: X } = await people(["owner", "filer"]);
  const { docId } = await publishDoc(O, "private");
  await share(target, { owner: O, doc: docId, account: X.account, role: "editor", timeoutMs: REQ_MS });
  const open = await folderOf(X, `A46 public ${tag()}`);
  const anon = ctx.http({ actor: "anon" });
  try {
    const made = answered(await X.http.postJson("/visibility", { folderId: open, visibility: "public" }, { timeoutMs: REQ_MS }));
    precondition(made.status === 200, `making the folder public: ${made.text}`);
    const own = await publishDoc(X, "theirs", { folderId: open });

    ctx.step("the filer files the private document in their public folder");
    const filed = answered(await X.http.postJson("/organize", { kind: "doc", id: docId, op: "move", targetFolderId: open, role: "viewer" }, { timeoutMs: REQ_MS }));
    assert.equal(filed.status, 200, `filing: ${filed.text}`);
    assert.deepEqual((await readDoc(target, `docs/${docId}`)).placedIn, [open], "listed in the public folder");

    ctx.step("anonymously: the folder lists the filer's own document and not the filed one, and the filed one reads as absent");
    const level = answered(await anon.postJson("/unlock", { folderId: open }, { timeoutMs: REQ_MS }));
    assert.equal(level.status, 200, `the public folder's listing: ${level.text}`);
    assert.deepEqual(level.json.documents.map((d) => d.docId), [own.docId], "only what is filed there as its home");
    assert.equal(answered(await anon.get(content(docId), { timeoutMs: REQ_MS })).status, 404, "an anonymous read of the filed document");
    assert.equal(answered(await anon.postJson("/unlock", { docId }, { timeoutMs: REQ_MS })).status, 404, "its document form");
    assert.equal((await readDoc(target, `docs/${docId}`)).visibility ?? "private", "private", "its own level is untouched");
  } finally {
    await X.http.postJson("/visibility", { folderId: open, visibility: "private" }, { timeoutMs: REQ_MS });
  }
});

// --- A46.6 ----------------------------------------------------------------------------

scenario("A46.6 the owner removes a filing's access from Share and the listing stays; the filer's agent previews another with dryRun and nothing changes; the folder's editor takes the listing out", {
  tiers: LOCAL,
  timeoutMs: 360_000,
  inconclusiveOnStackTimeout: true,
}, async (ctx) => {
  const { owner: O, filer: X, pal: P, keeper: K } = await people(["owner", "filer", "pal", "keeper"]);
  const { docId, title } = await publishDoc(O, "remove");
  await share(target, { owner: O, doc: docId, account: X.account, role: "editor", timeoutMs: REQ_MS });
  const theirs = await folderOf(X, `A46 filed ${tag()}`);
  const other = await folderOf(X, `A46 other ${tag()}`);
  await shareFolder(target, { owner: X, folder: theirs, account: P.account, role: "viewer", timeoutMs: REQ_MS });
  await shareFolder(target, { owner: X, folder: theirs, account: K.account, role: "editor", timeoutMs: REQ_MS });
  // A member of the document in their own right, so taking the folder's grant away leaves them one: only a member takes a listing out.
  await share(target, { owner: O, doc: docId, account: K.account, role: "viewer", timeoutMs: REQ_MS });
  const filed = answered(await X.http.postJson("/organize", { kind: "doc", id: docId, op: "move", targetFolderId: theirs, role: "viewer" }, { timeoutMs: REQ_MS }));
  precondition(filed.status === 200, `filing: ${filed.text}`);
  precondition((await readDoc(target, `docs/${docId}`)).members.includes(P.account.email), "the folder's person reads it");

  ctx.step("the owner's Share lists it under In people's folders, added by the filer, reaching its people; Remove access through it takes their access and keeps the listing");
  const o = await signedInAt(ctx, "owner", O, docId);
  const dialog = await openShare(o, title);
  const placed = await eventually(async () => {
    const r = (await shareRows(dialog)).find((row) => row.placement === theirs);
    return r ?? false;
  }, { timeout: 30_000, interval: 200, message: "the filing's row" });
  assert.ok(placed.text.includes(UNOPENED) && placed.subs.some((s) => s.startsWith("Added by") && / · \d+ (person|people)$/.test(s)), `the filing's row: ${JSON.stringify(placed)}`);
  const removed = await posting(o, "/access", () => dialog.getByRole("button", { name: `Remove access through ${UNOPENED}` }).click());
  assert.equal(removed.status, 200, `removing the folder's access: ${JSON.stringify(removed.json)}`);
  const after1 = await readDoc(target, `docs/${docId}`);
  assert.deepEqual({ placedIn: after1.placedIn, grant: after1.viewers.includes(`folder:${theirs}`), member: after1.members.includes(P.account.email) }, { placedIn: [theirs], grant: false, member: false }, "listed still, giving nothing");

  ctx.step("the filer's agent asks move_document with dryRun where another folder would leave things, and nothing changes");
  const { token } = await mintToken(X, { name: "a46 filer", channel: "mcp" });
  const mcp = ctx.mcp({ http: ctx.http({ actor: "filer-mcp", headers: { authorization: `Bearer ${token}` } }) });
  await mcp.initialize();
  const dry = await mcp.call("move_document", { id: docId, folder: other, dryRun: true });
  precondition(!dry.isError, `move_document dryRun: ${dry.text}`);
  assert.deepEqual({ kind: dry.json.kind, dryRun: dry.json.dryRun, placed: dry.json.placed }, { kind: "placed", dryRun: true, placed: true }, "a preview of moving the filing");
  assert.deepEqual((await readDoc(target, `docs/${docId}`)).placedIn, [theirs], "nothing moved");

  ctx.step("the folder's editor, who did not file it, takes it out of that folder");
  const out = answered(await K.http.postJson("/organize", { kind: "doc", id: docId, op: "move", removeFrom: theirs }, { timeoutMs: REQ_MS }));
  assert.deepEqual({ status: out.status, kind: out.json?.kind }, { status: 200, kind: "unplaced" }, `taking it out: ${out.text}`);
  const after2 = await readDoc(target, `docs/${docId}`);
  assert.deepEqual({ placedIn: after2.placedIn ?? [], placements: after2.placements ?? [] }, { placedIn: [], placements: [] }, "no longer listed there");
});
