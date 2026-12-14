// SPDX-License-Identifier: Apache-2.0
// A42 Use this design system, a new folder from Put in, the first-publish notice opening Share, Fork asking for a name, and Rename from the viewer's title, in the browser (SPEC §13, §17, §21, §25, §26; ADR 0048).

/**
 * Each case with its own accounts, designs, templates, folders and documents,
 * seeded through MCP (a personal access token per account) and HTTP, then
 * driven as a person drives the app:
 *
 *   A42.1  on a design system's page, Use this design system opens "Use
 *          <design>": the owner finds a template by its name, Continue, and
 *          the Use panel's Design line names the design, chosen here; Use
 *          this template asks POST /template with that design, and opens the
 *          editor on a copy whose binding is the design (and the template)
 *   A42.2  Put in's New folder in a template's Use panel: a name and Enter
 *          make the folder (POST /folder) and choose it at once, Put in names
 *          "Documents ▸ <name>", and Use files the copy there; its first
 *          publish says "Published. Only you can read it." with Private as
 *          the button, which opens Share at Private
 *   A42.3  the first-publish notice of a copy in a folder shared with a
 *          member: "Published. The members of <folder> can read it.", its
 *          button "Shared through <folder>", which opens Share whose reach
 *          note says the same status in the same words
 *   A42.4  Fork asks first: a reader's Fork opens "Fork “<title>”" with the
 *          title "<title> (fork)" and an address suggested from it; a taken
 *          address says Taken and Fork waits; a free one, Fork, and the fork
 *          is born at that address under the title typed
 *   A42.5  Rename from the viewer's title by an editor who is not the owner:
 *          the title in the breadcrumb is a button that opens Rename, the
 *          address read-only with the owner's words; a new title saved
 *          (POST /organize op rename) is the record's and the breadcrumb's
 *
 * When the stack does not answer: every case declares
 * inconclusiveOnCaseTimeout and inconclusiveOnRequestStall, and every client
 * is made with `cutoffError`, so Hosting's cut-off 504, or a wait that ran out
 * while a page or a request of the case saw the stack stall, ends the case
 * INCONCLUSIVE. Assertions never do. A document the browser makes through POST
 * /template (Use) is not one the pool ledgers by itself, so the case ledgers
 * it the moment the answer names it; a fork the page made is ledgered too.
 */

import assert from "node:assert/strict";
import { after } from "node:test";
import { answered, currentTarget, precondition, scenario, untilLanded } from "../../lib/test.mjs";
import { cast, rand4, runTag } from "../../lib/accounts.mjs";
import { mintToken, openSession } from "../../lib/session.mjs";
import { createFolder, docIdFor, ledgerDoc } from "../../lib/seed.mjs";
import { share, shareFolder } from "../../lib/grant.mjs";
import { closeAdmin, readDoc } from "../../lib/admin.mjs";
import { eventually } from "../../lib/assert.mjs";

const target = currentTarget();
after(() => (target ? closeAdmin(target) : undefined));

const SECOND = 1000;
const CASE_TIMEOUT_MS = 540 * SECOND;
export const E2E_FILE_TIMEOUT_MS = 5 * CASE_TIMEOUT_MS;
const UI_MS = 90 * SECOND;
const HTTP_MS = 150 * SECOND;

const LOCAL = {
  tiers: ["local"],
  timeoutMs: CASE_TIMEOUT_MS,
  inconclusiveOnCaseTimeout: true,
  inconclusiveOnRequestStall: true,
};

// --- what the product says, quoted from its source ------------------------------

/** app/src/templates.ts USE_REASON.chosen, the Use panel's line for a design chosen there. */
const CHOSEN_HERE = "chosen here";
/** app/src/templates.ts readership: Private's label, and the words of a shared folder. */
const PRIVATE_LABEL = "Private";
/** app/src/address.ts addressWords and OWNER_ONLY. */
const WORD_AVAILABLE = "Available";
const WORD_TAKEN = "Taken";
const OWNER_ONLY_UI = "Only its owner can change the address.";

// --- helpers --------------------------------------------------------------------

const caseTag = () => `${runTag(target.runId)}-${rand4()}`;

async function sessions(ctx, roles) {
  const accounts = await cast(target, roles, { notifications: false });
  const out = {};
  for (const a of accounts) {
    out[a.role] = (await untilLanded(ctx, `POST /session (${a.role})`, () => openSession(target, a, { timeoutMs: HTTP_MS, cutoffError: true }), null)).out;
  }
  return out;
}

async function agentOf(ctx, s, actor) {
  const { token } = await mintToken(s, { name: `e2e a42 ${actor}`, channel: "mcp" });
  const mcp = ctx.mcp({ token, actor: `${actor}-mcp`, cutoffError: true });
  await mcp.initialize();
  return mcp;
}

async function mustPublish(mcp, s, args, what) {
  const out = await mcp.call("publish_document", args);
  if (!out.isError && typeof out.json?.docId === "string" && out.json.docId) {
    ledgerDoc(target, { docId: out.json.docId, via: "mcp", ownerEmail: s.account.email, actor: mcp.http.actor ?? null, versionId: out.json.versionId ?? null });
  }
  precondition(!out.isError && out.json?.docId, `${what}: ${out.text}`);
  return out.json;
}

/** A small DESIGN.md with tokens in its front matter (SPEC §25). */
function designMd(name, primary) {
  return `---
version: alpha
name: ${name}
description: A small, plain design for an end-to-end case.
colors:
  primary: "${primary}"
  on-primary: "#FFFFFF"
  surface: "#FFFFFF"
  on-surface: "#17202B"
typography:
  body-md:
    fontFamily: Georgia, serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
rounded:
  sm: 4px
spacing:
  md: 16px
---

## Overview

Plain and steady, for letters sent to example.com clients.
`;
}

/** A Markdown template: a page anyone can dress in a design. */
const templateMd = (title, tag) => `# ${title}\n\nDear Example Customer, thank you for your order ${tag}.\n\nThe total is $120.00, paid on receipt.\n`;

function htmlDoc(title, marker) {
  return `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>${title}</title>\n</head>\n<body>\n<h1>${title}</h1>\n<p id="a42-p">A shed for bicycles, painted ${marker}.</p>\n</body>\n</html>\n`;
}

async function browserUser(ctx, name, s, next) {
  const u = await ctx.users.user({ name });
  await u.signInUi(s.account.email, s.account.password, { next, timeout: UI_MS });
  return u;
}

const docCard = (page, id) => page.locator(".doc-grid .doc-card", { has: page.locator(`a.doc-card-title[href="/d/${id}"]`) });

async function openActions(u, card, title) {
  await card.waitFor({ state: "visible", timeout: UI_MS });
  await card.locator('button[aria-label="Actions"]').click();
  const menu = u.page.getByRole("menu", { name: `Actions for ${title}` });
  await menu.waitFor({ state: "visible", timeout: 15 * SECOND });
  return menu;
}

async function dialogNamed(u, name) {
  const d = u.page.getByRole("dialog", { name, exact: true });
  await d.waitFor({ state: "visible", timeout: UI_MS });
  return d;
}

async function pageAnswer(u, mark, method, path, pred = () => true) {
  const r = await u.waitForResponse((e) => e.method === method && e.path === path && pred(e), { since: mark, timeout: UI_MS });
  answered(r, `${u.name}'s page's ${method} ${path}`);
  return { status: r.status, json: await r.response.json().catch(() => null), entry: r };
}

/** The template's Use panel, from its card's Actions in Templates. */
async function usePanelFromTemplates(u, template, title) {
  await u.goto("/templates");
  const menu = await openActions(u, docCard(u.page, template.docId), title);
  await menu.getByRole("menuitem", { name: "Use this template", exact: true }).click();
  return dialogNamed(u, title);
}

/** Press Use this template in `panel`; the copy's id from POST /template, ledgered at once. */
async function useIt(u, panel, owner) {
  const mark = u.responseMark();
  await panel.getByRole("button", { name: "Use this template", exact: true }).click();
  const used = await pageAnswer(u, mark, "POST", "/template", (e) => e.postJson?.op === "use");
  const id = used.json?.docId;
  precondition(used.status === 200 && typeof id === "string" && id, `POST /template op use: ${used.status} ${JSON.stringify(used.json)}`);
  ledgerDoc(target, { docId: id, via: "use-ui", ownerEmail: owner.account.email, actor: u.name, versionId: used.json.versionId ?? null });
  await u.page.waitForURL((x) => x.pathname === `/d/${id}`, { timeout: UI_MS });
  return { id, request: used.entry.postJson, json: used.json };
}

/** Publish a copy from its editor, and the notice its first publish shows. */
async function firstPublish(u) {
  await u.awaitEdit({ timeout: UI_MS });
  const bar = u.page.getByRole("toolbar", { name: "Formatting" });
  const since = u.toastMark();
  const mark = u.responseMark();
  await u.dismissToasts();
  await bar.getByRole("button", { name: "Publish", exact: true }).click();
  const commit = await pageAnswer(u, mark, "POST", "/commit");
  assert.deepEqual({ status: commit.status, version: commit.json?.versionId }, { status: 200, version: "v1" }, `POST /commit: ${JSON.stringify(commit.json)}`);
  return u.waitForToast((t) => t.text.startsWith("Published."), { since, timeout: UI_MS });
}

/** The notice's button, by its label, in the toast stack. */
const noticeButton = (u, label) => u.page.locator(".toast-stack .toast").filter({ hasText: "Published." }).getByRole("button", { name: label, exact: true });

const noPageErrors = (users) => {
  for (const u of users) assert.deepEqual(u.log.errors.map((e) => e.message), [], `${u.name}: uncaught page errors`);
};

// --- A42.1 ----------------------------------------------------------------------

scenario("A42.1 on a design system's page, Use this design system: choose a template by its name, Continue, and the Use panel with the design chosen makes a copy wearing it", LOCAL, async (ctx) => {
  const { owner: O } = await sessions(ctx, ["owner"]);
  const tag = caseTag();
  const om = await agentOf(ctx, O, "owner");

  ctx.step("the owner publishes a design system and a Markdown template");
  const name = `A42.1 Harbour ${tag}`;
  const D = await mustPublish(om, O, { title: name, format: "design", content: designMd(name, "#1A4D8F") }, "publish the design");
  precondition(D.versionId === "v1" && D.checks?.errors === 0, `the design is v1 with no errors: ${JSON.stringify(D.checks)}`);
  const tplTitle = `A42.1 Order letter ${tag}`;
  const T = await mustPublish(om, O, { title: tplTitle, kind: "template", format: "markdown", content: templateMd(tplTitle, tag) }, "publish the template");

  ctx.step("on the design's page, Use this design system opens Use <design>");
  const o = await browserUser(ctx, "owner", O, `/d/${D.docId}`);
  await o.waitForFrame({ timeout: UI_MS });
  await o.page.getByRole("button", { name: "Use this design system", exact: true }).first().click();
  const dlg = await dialogNamed(o, `Use ${name}`);
  assert.equal(await dlg.getByRole("button", { name: "Choose a template", exact: true }).isDisabled(), true, "nothing to continue with before a template is chosen");

  ctx.step("the template, found by its name, then Continue");
  await dlg.getByRole("searchbox", { name: "Search templates" }).fill(tplTitle);
  await dlg.getByRole("listbox", { name: "Templates" }).getByRole("option", { name: tplTitle, exact: true }).click();
  await dlg.getByRole("button", { name: `Continue with “${tplTitle}”`, exact: true }).click();

  ctx.step("the Use panel: the design chosen here, a title, and Use");
  const panel = await dialogNamed(o, tplTitle);
  const line = await eventually(async () => {
    const t = (await panel.getByTestId("design-line").innerText()).trim();
    return t !== "No design" && t.length > 0 ? t : false;
  }, { timeout: UI_MS, message: "the Use panel's design line" });
  assert.equal(line, `${name} · ${CHOSEN_HERE}`, "the design line names the design, chosen here");
  assert.equal(await panel.getByRole("button", { name: "Back", exact: true }).count(), 1, "Back returns to the templates");
  const title = `A42.1 Letter to Northwind ${tag}`;
  await panel.locator("#use-title").fill(title);
  const used = await useIt(o, panel, O);
  assert.deepEqual({ templateId: used.request?.templateId, design: used.request?.design, title: used.request?.title }, { templateId: T.docId, design: D.docId, title }, `POST /template asked for the template in the design: ${JSON.stringify(used.request)}`);

  ctx.step("the editor opens on the copy, which wears the design");
  await o.awaitEdit({ timeout: UI_MS });
  const binding = answered(await O.http.postJson("/design", { op: "binding", docId: used.id }, { timeoutMs: HTTP_MS }), "POST /design binding");
  assert.equal(binding.status, 200);
  assert.deepEqual({ design: binding.json?.design?.id, template: binding.json?.template?.id ?? binding.json?.template ?? null }, { design: D.docId, template: T.docId }, `the copy wears the design and came from the template: ${JSON.stringify(binding.json)}`);
  assert.equal((await readDoc(target, `docs/${used.id}`))?.title, title, "the copy has the title typed");
  noPageErrors([o]);
});

// --- A42.2 ----------------------------------------------------------------------

scenario("A42.2 Put in's New folder in the Use panel makes the folder and chooses it; Use files the copy there; its first publish says Only you can read it, with Private, which opens Share at Private", LOCAL, async (ctx) => {
  const { owner: O } = await sessions(ctx, ["owner"]);
  const tag = caseTag();
  const om = await agentOf(ctx, O, "owner");
  const tplTitle = `A42.2 Packing list ${tag}`;
  const T = await mustPublish(om, O, { title: tplTitle, kind: "template", format: "markdown", content: templateMd(tplTitle, tag) }, "publish the template");

  ctx.step("the template's Use panel; Put in; New folder, a name and Enter");
  const o = await browserUser(ctx, "owner", O, "/templates");
  const panel = await usePanelFromTemplates(o, T, tplTitle);
  await panel.locator("button.use-put-in").click();
  await panel.getByRole("button", { name: "New folder", exact: true }).click();
  const folderName = `A42.2 Trips ${tag}`;
  const field = panel.getByRole("textbox", { name: "New folder name", exact: true });
  await field.fill(folderName);
  const mark = o.responseMark();
  await field.press("Enter");
  const made = await pageAnswer(o, mark, "POST", "/folder");
  const folderId = made.json?.folderId;
  precondition(made.status === 200 && typeof folderId === "string", `POST /folder: ${made.status} ${JSON.stringify(made.json)}`);
  await eventually(async () => (await panel.locator("#use-put-in-place").innerText()).trim() === `Documents ▸ ${folderName}`, { timeout: 15 * SECOND, message: "Put in names the new folder" });
  assert.equal(await panel.getByRole("dialog").count(), 0, "no dialog opened inside the panel");
  assert.equal(await o.page.getByRole("dialog", { name: tplTitle, exact: true }).count(), 1, "Enter made the folder and the panel stayed open (nothing was submitted around it)");
  const folder = await readDoc(target, `folders/${folderId}`);
  assert.deepEqual({ name: folder?.name, parentId: folder?.parentId ?? null, owner: String(folder?.ownerEmail ?? "").toLowerCase() }, { name: folderName, parentId: null, owner: O.account.email.toLowerCase() }, "the folder is the owner's, at the root of Documents");

  ctx.step("Use files the copy in it");
  const title = `A42.2 Packing for Lisbon ${tag}`;
  await panel.locator("#use-title").fill(title);
  const used = await useIt(o, panel, O);
  assert.equal(used.request?.folderId, folderId, "POST /template named the new folder");
  assert.equal((await readDoc(target, `docs/${used.id}`))?.folderId, folderId, "the copy is filed in the new folder");

  ctx.step("its first publish: Only you can read it, with Private, which opens Share at Private");
  const toast = await firstPublish(o);
  assert.equal(toast.text, "Published. Only you can read it.", "the notice says who reads it");
  const button = noticeButton(o, PRIVATE_LABEL);
  await button.waitFor({ state: "visible", timeout: UI_MS });
  await button.click();
  const shareDlg = await dialogNamed(o, `Share “${title}”`);
  const checked = await eventually(async () => {
    const v = await shareDlg.locator('input[type="radio"][name="visibility"]:checked').getAttribute("value").catch(() => null);
    return v ?? false;
  }, { timeout: UI_MS, message: "Share's level" });
  assert.equal(checked, "private", "Share opens at the status the notice named: Private");
  assert.equal(await shareDlg.locator("[data-readership]").count(), 0, "no folder reaches it, so Share names none");
  noPageErrors([o]);
});

// --- A42.3 ----------------------------------------------------------------------

scenario("A42.3 the first-publish notice of a copy in a shared folder names the members, with Shared through <folder>, which opens Share saying the same", {
  ...LOCAL,
  effects: ["email:POST /folder-access"],
}, async (ctx) => {
  const { owner: O, member: M } = await sessions(ctx, ["owner", "member"]);
  const tag = caseTag();
  const om = await agentOf(ctx, O, "owner");
  const tplTitle = `A42.3 Minutes ${tag}`;
  const T = await mustPublish(om, O, { title: tplTitle, kind: "template", format: "markdown", content: templateMd(tplTitle, tag) }, "publish the template");
  const folderName = `A42.3 Board ${tag}`;
  const F = await createFolder(O.http, { name: folderName, ownerEmail: O.account.email, expect: null });
  precondition(F.status === 200 && F.folderId, `POST /folder: ${F.status}`);
  await shareFolder(target, { owner: O, folder: F, account: M.account, role: "viewer" });

  ctx.step("Use into the shared folder, then Publish");
  const o = await browserUser(ctx, "owner", O, "/templates");
  const panel = await usePanelFromTemplates(o, T, tplTitle);
  await panel.locator("button.use-put-in").click();
  await panel.getByRole("listbox", { name: "Put in" }).getByRole("option", { name: folderName, exact: true }).click();
  const title = `A42.3 Minutes of March ${tag}`;
  await panel.locator("#use-title").fill(title);
  await useIt(o, panel, O);
  const toast = await firstPublish(o);
  assert.equal(toast.text, `Published. The members of ${folderName} can read it.`, "the notice names who reads it");

  ctx.step("the notice's button is the status, and Share says the same status");
  const label = `Shared through ${folderName}`;
  const button = noticeButton(o, label);
  await button.waitFor({ state: "visible", timeout: UI_MS });
  await button.click();
  const shareDlg = await dialogNamed(o, `Share “${title}”`);
  const said = await eventually(async () => {
    // Its words, as a screen reader reads them: innerText breaks the line between the row's flex items.
    const li = shareDlg.locator('[data-readership="shared"]');
    return (await li.count()) ? String(await li.textContent()).replace(/\s+/g, " ").trim() : false;
  }, { timeout: UI_MS, message: "Share's reach note" });
  assert.equal(said, `${label}: the members of ${folderName} can read it. Change that on the folder.`, "Share names the status the notice's button did, in the same words");
  noPageErrors([o]);
});

// --- A42.4 ----------------------------------------------------------------------

scenario("A42.4 Fork asks first: a title and an address suggested from it, a taken address says Taken, and the fork is born at the address chosen under the title typed", {
  ...LOCAL,
  effects: ["email:POST /access"],
}, async (ctx) => {
  const { owner: O, reader: R } = await sessions(ctx, ["owner", "reader"]);
  const tag = caseTag();
  const title = `A42.4 Shed rota ${tag}`;
  const html = htmlDoc(title, `m-${rand4()}`);
  const up = await O.http.request("POST", "/publish", { query: { filename: "index.html", title, id: docIdFor(target, "a42-4-source") }, headers: { "content-type": "application/octet-stream" }, body: Buffer.from(html), timeoutMs: HTTP_MS });
  precondition(up.status === 200 && up.json?.docId, `publish: ${up.status}`);
  ledgerDoc(target, { docId: up.json.docId, via: "upload", ownerEmail: O.account.email, actor: "owner", versionId: up.json.versionId ?? null });
  const src = up.json.docId;
  await share(target, { owner: O, doc: src, account: R.account, role: "viewer", timeoutMs: HTTP_MS });

  ctx.step("the reader's Fork opens the dialog, the title and address prefilled");
  const r = await browserUser(ctx, "reader", R, `/d/${src}`);
  await r.waitForFrame({ timeout: UI_MS });
  await r.chooseMenu("Fork…");
  const dlg = await dialogNamed(r, `Fork “${title}”`);
  const titleField = dlg.getByRole("textbox", { name: "Title", exact: true });
  const addressField = dlg.getByRole("textbox", { name: "Address", exact: true });
  const status = () => dlg.locator(".address-status").innerText().then((t) => t.trim());
  assert.equal(await titleField.inputValue(), `${title} (fork)`, "the title starts as the original's, said to be a fork");
  const suggested = `${title} (fork)`.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");
  assert.equal(await addressField.inputValue(), suggested, "the address is suggested from the title");

  ctx.step("a taken address says Taken, and Fork waits");
  await addressField.fill(src);
  const taken = await eventually(async () => {
    const s = await status();
    return s.startsWith(WORD_TAKEN) ? s : false;
  }, { timeout: UI_MS, message: "the live status for a taken address" });
  assert.ok(taken.startsWith(WORD_TAKEN));
  assert.equal(await dlg.getByRole("button", { name: "Fork", exact: true }).isDisabled(), true, "Fork waits while the address is taken");

  ctx.step("a title and a free address of the reader's own; Fork");
  const forkTitle = `A42.4 My rota ${tag}`;
  const address = docIdFor(target, "a42-4-mine");
  await titleField.fill(forkTitle);
  await addressField.fill(address);
  await eventually(async () => (await status()) === WORD_AVAILABLE, { timeout: UI_MS, message: "the live status for a free address" });
  const mark = r.responseMark();
  await dlg.getByRole("button", { name: "Fork", exact: true }).click();
  const forked = await pageAnswer(r, mark, "POST", "/fork", (e) => e.postJson?.op === "create");
  if (forked.status === 200 && typeof forked.json?.docId === "string") ledgerDoc(target, { docId: forked.json.docId, via: "fork-ui", ownerEmail: R.account.email, actor: "reader", versionId: forked.json.versionId ?? null, forkOf: src });
  assert.deepEqual({ status: forked.status, docId: forked.json?.docId, sent: { title: forked.entry.postJson?.title, address: forked.entry.postJson?.address } }, { status: 200, docId: address, sent: { title: forkTitle, address } }, `POST /fork sent the title and the address, and the fork was born there: ${JSON.stringify(forked.json)}`);
  await r.page.waitForURL((u) => u.pathname === `/d/${address}`, { timeout: UI_MS });
  const rec = await readDoc(target, `docs/${address}`);
  assert.deepEqual({ title: rec?.title, owner: String(rec?.ownerEmail ?? "").toLowerCase(), forked: rec?.forked }, { title: forkTitle, owner: R.account.email.toLowerCase(), forked: true }, "the fork is the reader's, under the title typed");
  noPageErrors([r]);
});

// --- A42.5 ----------------------------------------------------------------------

scenario("A42.5 Rename from the viewer's title by an editor: the breadcrumb's title opens Rename, the address read-only in the owner's words, and the new title is the record's and the breadcrumb's", {
  ...LOCAL,
  effects: ["email:POST /access"],
}, async (ctx) => {
  const { owner: O, editor: E } = await sessions(ctx, ["owner", "editor"]);
  const tag = caseTag();
  const title = `A42.5 Garden plan ${tag}`;
  const up = await O.http.request("POST", "/publish", { query: { filename: "index.html", title, id: docIdFor(target, "a42-5") }, headers: { "content-type": "application/octet-stream" }, body: Buffer.from(htmlDoc(title, `m-${rand4()}`)), timeoutMs: HTTP_MS });
  precondition(up.status === 200 && up.json?.docId, `publish: ${up.status}`);
  ledgerDoc(target, { docId: up.json.docId, via: "upload", ownerEmail: O.account.email, actor: "owner", versionId: up.json.versionId ?? null });
  const id = up.json.docId;
  await share(target, { owner: O, doc: id, account: E.account, role: "editor", timeoutMs: HTTP_MS });

  ctx.step("the editor presses the title in the breadcrumb");
  const e = await browserUser(ctx, "editor", E, `/d/${id}`);
  await e.waitForFrame({ timeout: UI_MS });
  await e.page.getByRole("button", { name: `Rename “${title}”`, exact: true }).first().click();
  const dlg = await dialogNamed(e, "Rename");

  ctx.step("the address is read-only, in the owner's words");
  assert.equal(await dlg.getByRole("textbox", { name: "Address", exact: true }).count(), 0, "an editor has no address field");
  const readOnly = (await dlg.locator(".address-readonly").innerText()).trim();
  assert.ok(readOnly.endsWith(`/d/${id}`), `the address shown: ${readOnly}`);
  assert.ok((await dlg.innerText()).includes(OWNER_ONLY_UI), "the dialog says only the owner changes the address");

  ctx.step("a new title, saved");
  const next = `A42.5 Garden plan, spring ${tag}`;
  await dlg.getByRole("textbox", { name: "Title", exact: true }).fill(next);
  const mark = e.responseMark();
  await dlg.getByRole("button", { name: "Save", exact: true }).click();
  const renamed = await pageAnswer(e, mark, "POST", "/organize", (x) => x.postJson?.op === "rename");
  assert.equal(renamed.status, 200, `POST /organize op rename: ${JSON.stringify(renamed.json)}`);
  await dlg.waitFor({ state: "detached", timeout: UI_MS });
  assert.equal((await readDoc(target, `docs/${id}`))?.title, next, "the record has the new title");
  await e.page.getByRole("button", { name: `Rename “${next}”`, exact: true }).first().waitFor({ state: "visible", timeout: UI_MS });
  assert.equal(new URL(e.page.url()).pathname, `/d/${id}`, "a title alone moves no address");
  noPageErrors([e]);
});
