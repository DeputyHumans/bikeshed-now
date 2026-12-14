// SPDX-License-Identifier: Apache-2.0
// A32 Templates and designs in the browser: the Use panel, Use through sign-up, Design…, the restyle notice, Folder design…, instructions for agents and a design's files, and Send to your agent (SPEC §2, §25, §26).

/**
 * The browser half of what A31 drives through MCP and HTTP, each case with
 * its own accounts, designs, templates, folders and documents, seeded through
 * MCP (a personal access token per account) and HTTP, then driven as a person
 * drives the app:
 *
 *   A32.1  in Templates, the owner opens a template's Use panel from its card:
 *          the preview frame runs nothing (no allow-scripts); a title and a
 *          Documents folder shared with a member, then Use this template,
 *          land in the editor on a copy only the owner can see: before its
 *          first publish the member's folder never draws it (watchFor, beside
 *          the sibling it does draw) and its address is "Not here". The owner
 *          types, autosaves and presses Publish: v1, alone, its label no
 *          longer "Not published yet", DECOR and BODYATTR against the copy's
 *          v0 bytes, REHASH; the member then reads it and lists it. Details
 *          tells the owner "Made from" the template, and the member nothing of
 *          it (and the member's page never asked for the binding)
 *   A32.2  signed out, /templates lists a built-in template (seeded through
 *          Admin: a public platform folder of Templates, and a public template
 *          filed in a folder beneath it), and
 *          its Use goes through /signup?next=/templates?use=<id> and comes back,
 *          signed in, to the Use panel for that template
 *   A32.3  Design… on a Markdown document: choosing the owner's design system
 *          previews the document in it, in a frame with no allow-scripts, its
 *          page linking the design's own stylesheet and its colour in force;
 *          Use <title> publishes v2, noted "Design: <title> v1" in list_versions.
 *          With an unresolved thread on the current version, the action is disabled
 *          for another choice and the dialog says the review is waiting, and
 *          nothing is minted
 *   A32.4  the design system gets v2 with a note: an editor of a document
 *          wearing v1 sees "<title> design updated: <Note>." with Restyle; a
 *          reader of the document, who can read the design too, never does
 *          (the same watchFor on both pages), and never asks for the binding
 *   A32.5  Folder design… on a Documents folder of two Markdown documents, one
 *          with an unresolved thread: saved, then "Restyle the documents in
 *          it" with both ticked restyles one (v2, noted) and names the other as
 *          skipped "after the review: 1 open thread", which stays at v1
 *   A32.6  Instructions for agents…: the owner adds them in the source editor
 *          and saves, a new version whose AGENTS.md (get_document path) holds
 *          what was typed and none of our decoration (no data-bshd, no bshd-
 *          id or class, no contenteditable); a reader then sees the panel
 *          read-only, headed "Readers and their agents see these.". On a
 *          design system, Edit opens DESIGN.md with the "Tokens" label on
 *          screen, and a one-token change saved changes that line of the
 *          stored DESIGN.md and nothing else. The typed rule is stored as a
 *          Markdown paragraph: Chrome's own Enter after a heading makes a
 *          <div>, which the Markdown serializer keeps as raw HTML, so the
 *          editor makes Enter a paragraph on a page that goes back to Markdown
 *          (measured before that, 2026-11-29: "<div>Ask before …</div>" under
 *          "## Rules")
 *   A32.7  Send to your agent on a document the person can only read copies
 *          text that opens with the order to watch that document, by its
 *          address, tells a reader's agent to answer what is waiting first
 *          and to reply and comment, and ends with the one line on
 *          connecting; it carries no AGENTS_RULE, which the channel states
 *          (functions/src/lib/agentsRule.ts in the stack's tree, ADR 0056);
 *          the toast says it was copied
 *
 * When the stack does not answer: every case declares
 * inconclusiveOnCaseTimeout and inconclusiveOnRequestStall, and every client
 * is made with `cutoffError`, so Hosting's cut-off 504, or a wait that ran out
 * while a page or a request of the case saw the stack stall, ends the case
 * INCONCLUSIVE. Assertions are never excused. Only POST /session, which is
 * idempotent, is sent again (untilLanded).
 *
 * A document the browser makes through POST /template (Use) is not one the
 * pool ledgers by itself (it ledgers POST /publish, /folder and /fork), so
 * the case ledgers it the moment the answer names it.
 *
 * Negative controls: e2e/patches/controls-a32-copy-alone (the copy's sets are
 * computed as any document's, so the folder's member lists and reads it
 * before its first publish: A32.1 fails on its first oracle) and
 * controls-a32-decor (the editor puts a span of ours into the page it edits,
 * which the Markdown serializer keeps: A32.6 fails on the saved AGENTS.md) and
 * controls-a32-handoff-rule (the hand-off carries the rule again: A32.7 fails
 * on the hand-off text).
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { after } from "node:test";
import { answered, currentTarget, precondition, scenario, untilLanded } from "../../lib/test.mjs";
import { cast, rand4, runTag } from "../../lib/accounts.mjs";
import { mintToken, openSession } from "../../lib/session.mjs";
import { createFolder, ledgerDoc } from "../../lib/seed.mjs";
import { setVisibility, share, shareFolder } from "../../lib/grant.mjs";
import { adminFor, closeAdmin, readDoc } from "../../lib/admin.mjs";
import { eventually } from "../../lib/assert.mjs";
import { docFrame, elementPoint, frameGeometry, framePointToPage, frameText, placeCaret } from "../../lib/frame.mjs";
import { bodyAttrDiff, diffFingerprint, fingerprint, rehashVersion, summarize } from "../../lib/bytes.mjs";
import { REPO_ROOT } from "../../lib/paths.mjs";

const target = currentTarget();
after(() => (target ? closeAdmin(target) : undefined));

const SECOND = 1000;
/** Each browser case's bound: a dozen seeding calls, two sign-ins and a handful of page round trips, each up to a minute on a loaded stack. */
const CASE_TIMEOUT_MS = 540 * SECOND;
/** The file's budget: every case at its bound, one after another. */
export const E2E_FILE_TIMEOUT_MS = 7 * CASE_TIMEOUT_MS;
/** A wait on what a page shows: past Hosting's 60 s cut-off, so a stalled function ends in its 504 (the stack not answering), never in a shorter wait. */
const UI_MS = 90 * SECOND;
/** How long an absence must hold once the page that would show it is ready: every decision these wait on is one answer and one render away. */
const ABSENCE_HOLD_MS = 6 * SECOND;

const LOCAL = {
  tiers: ["local"],
  timeoutMs: CASE_TIMEOUT_MS,
  inconclusiveOnCaseTimeout: true,
  inconclusiveOnRequestStall: true,
};

const DESIGN_CSS = "_design/design.css";
const SOURCE_FRAME = "iframe.source-frame";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// --- what the product says, quoted from its source ------------------------------

/** app/src/components/NotHere.tsx: an absent document and one you may not read look the same (SPEC §1.4b). */
const NOT_HERE = "Not here";
/** app/src/components/ViewerBanners.tsx, the copy's banner. */
const ONLY_YOU = "Only you can see this. Fill it in, then publish.";
/** app/src/pages/DocViewer.tsx versionLabel for a copy before its first publish. */
const NOT_PUBLISHED_LABEL = "Not published yet";
/** app/src/components/AgentsPanel.tsx AgentsInstructions, the panel's heading line. */
const READERS_SEE = "Readers and their agents see these.";
/** app/src/agent/send.ts SENT_WORDS.copied. */
const COPIED = "Copied: paste it to your agent";
/** app/src/designs.ts SOURCE_LABEL["DESIGN.md"], drawn as the YAML block's ::before (wysiwyg/sourceLabel.ts). */
const TOKENS_LABEL = "Tokens";
/** app/src/agent/handoff.ts answering, a reader's first line. */
const READER_LINE = "You can read it and comment on it. Read it with get_document, which gives you a cursor, and follow its AGENTS.md.";
/** app/src/agent/handoff.ts WAITING: what the open item's agent answers first, and then. */
const WAITING_FIRST = "First answer the threads awaiting a reply, then what get_changes brings from that cursor";

/**
 * AGENTS_RULE as the stack's own tree defines it, word for word: the string
 * literals of its `export const AGENTS_RULE =` joined, as TypeScript joins
 * them. Read, never computed from the app's copy, which agents-rule.test.js
 * holds to it.
 */
function agentsRule() {
  const root = target.stack?.treeDir ?? REPO_ROOT;
  const src = readFileSync(join(root, "functions/src/lib/agentsRule.ts"), "utf8");
  const decl = /^export const AGENTS_RULE =([\s\S]*?);\s*$/m.exec(src);
  precondition(decl, "functions/src/lib/agentsRule.ts declares AGENTS_RULE");
  const literals = [...decl[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => JSON.parse(`"${m[1]}"`));
  precondition(literals.length > 0, "AGENTS_RULE is a string");
  return literals.join("");
}

// --- helpers --------------------------------------------------------------------

/** A unique tag for this case's titles and markers. */
const caseTag = () => `${runTag(target.runId)}-${rand4()}`;

/** One session per role, by role, with comment mail off. POST /session is idempotent, so one the stack did not answer is sent again. */
async function sessions(ctx, roles) {
  const accounts = await cast(target, roles, { notifications: false });
  const out = {};
  for (const a of accounts) {
    out[a.role] = (await untilLanded(ctx, `POST /session (${a.role})`, () => openSession(target, a, { timeoutMs: 150 * SECOND, cutoffError: true }), null)).out;
  }
  return out;
}

/** An initialized MCP client on a fresh personal token of `s`'s account. */
async function agentOf(ctx, s, actor) {
  const { token } = await mintToken(s, { name: `e2e a32 ${actor}`, channel: "mcp" });
  const mcp = ctx.mcp({ token, actor: `${actor}-mcp`, cutoffError: true });
  await mcp.initialize();
  return mcp;
}

/** publish_document that must succeed, ledgered the moment its answer names the document. */
async function mustPublish(mcp, s, args, what) {
  const out = await mcp.call("publish_document", args);
  if (!out.isError && typeof out.json?.docId === "string" && out.json.docId) {
    ledgerDoc(target, { docId: out.json.docId, via: "mcp", ownerEmail: s.account.email, actor: mcp.http.actor ?? null, versionId: out.json.versionId ?? null });
  }
  precondition(!out.isError && out.json?.docId, `${what}: ${out.text}`);
  return out.json;
}

/** A small DESIGN.md with tokens in its front matter (SPEC §25); `primary` tells two versions apart. */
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

/** A design system as `s`: v1 with no errors, or the case fails here. Its name is its title. */
async function publishDesign(mcp, s, name, primary) {
  const d = await mustPublish(mcp, s, { title: name, format: "design", content: designMd(name, primary) }, `publish design ${name}`);
  precondition(d.versionId === "v1" && d.checks?.errors === 0, `the design ${name} is v1 with no errors: ${d.versionId} ${JSON.stringify(d.checks)}`);
  return { ...d, name, primary };
}

/** A template's page: realistic made-up content, loading nothing from another site. */
function templatePage(title, tag) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title}</title>
<meta name="description" content="A receipt for one customer: who paid, for what, and the total.">
</head>
<body>
<h1>Receipt 0042</h1>
<p id="billed">Received from Example Customer Ltd, accounts@example.com.</p>
<p id="total">Total paid: $480.00, reference ${tag}.</p>
</body>
</html>
`;
}

/** A Markdown document's content, with a passage to comment on. */
function notesMd(title, tag) {
  return `# ${title}\n\nThe quarterly figures for Example Co are below, reference ${tag}.\n\nEach line was checked against the example.com ledger.\n`;
}

/** A signed-in browser user, landing on `next` (one boot of the app). */
async function browserUser(ctx, name, s, next) {
  const u = await ctx.users.user({ name });
  await u.signInUi(s.account.email, s.account.password, { next, timeout: UI_MS });
  return u;
}

const docCard = (page, id) => page.locator(".doc-grid .doc-card", { has: page.locator(`a.doc-card-title[href="/d/${id}"]`) });
const folderCard = (page, id) => page.locator(".doc-grid .doc-card", { has: page.locator(`a.doc-card-title[href="/folder/${id}"]`) });

/** The card's own Actions menu, open. */
async function openActions(u, card, title) {
  await card.waitFor({ state: "visible", timeout: UI_MS });
  await card.locator('button[aria-label="Actions"]').click();
  const menu = u.page.getByRole("menu", { name: `Actions for ${title}` });
  await menu.waitFor({ state: "visible", timeout: 15 * SECOND });
  return menu;
}

/** The dialog the app opened, by its title (app/src/components/Modal.tsx: role dialog, aria-label the title). */
async function dialogNamed(u, name) {
  const d = u.page.getByRole("dialog", { name, exact: true });
  await d.waitFor({ state: "visible", timeout: UI_MS });
  return d;
}

/** The first `method path` answer since `mark` that `pred` takes, judged as the stack's (a cut-off 504 is INCONCLUSIVE). */
async function pageAnswer(u, mark, method, path, pred = () => true) {
  const r = await u.waitForResponse((e) => e.method === method && e.path === path && pred(e), { since: mark, timeout: UI_MS });
  answered(r, `${u.name}'s page's ${method} ${path}`);
  return { status: r.status, json: await r.response.json().catch(() => null), entry: r };
}

/** The viewer's version chip, as the toolbar reads it. */
const versionChip = (u) => u.page.locator(".viewer-toolbar .version-chip").innerText().then((t) => t.trim());

/** The editable source frame (SourceEditor), once its document is loaded and the editor has made it editable. */
async function sourceFrame(u, what) {
  await u.poll(
    () => u.page.evaluate((sel) => {
      const d = document.querySelector(sel)?.contentDocument;
      return !!d && d.readyState === "complete" && d.body?.getAttribute("contenteditable") === "true";
    }, SOURCE_FRAME),
    { timeout: UI_MS, what },
  );
  const f = await docFrame(u.page, SOURCE_FRAME);
  precondition(f, `${what}: the source frame`);
  return f;
}

/** A real click inside the source frame at `selector` (as User.typeInFrame clicks the document frame), then the caret exactly `at`. */
async function caretInSource(u, frame, selector, at) {
  const inner = await elementPoint(frame, selector, "end");
  const geom = await frameGeometry(u.page, SOURCE_FRAME);
  const p = framePointToPage(geom, inner);
  await u.page.mouse.click(p.x, p.y);
  await placeCaret(frame, selector, at);
  const focused = await frame.evaluate(() => document.hasFocus());
  precondition(focused, "the source frame has the focus after the click");
}

/** Our decoration in a stored text file (SPEC §26; brand/dom.ts): the attribute, an id or class of ours, an editor attribute. */
function decorationIn(text) {
  const found = [];
  if (/data-bshd/i.test(text)) found.push("data-bshd");
  if (/\b(?:id|class)\s*=\s*["'][^"']*\bbshd-/i.test(text) || /\bbshd-[a-z]/i.test(text)) found.push("bshd- id or class");
  if (/contenteditable/i.test(text)) found.push("contenteditable");
  return found;
}

const noPageErrors = (users) => {
  for (const u of users) assert.deepEqual(u.log.errors.map((e) => e.message), [], `${u.name}: uncaught page errors`);
};

// --- A32.1 ----------------------------------------------------------------------

scenario("A32.1 the Use panel's preview runs nothing; Use with a title and a shared Documents folder opens the editor on a copy only its owner can see (the member's folder never draws it, its address is Not here); typed and published it is v1, labelled so, passes DECOR, BODYATTR and REHASH, and the member reads it; Details tells the owner Made from, the member nothing", {
  ...LOCAL,
  effects: ["email:POST /folder-access"],
}, async (ctx) => {
  const { owner: O, member: M } = await sessions(ctx, ["owner", "member"]);
  const tag = caseTag();
  const om = await agentOf(ctx, O, "owner");

  ctx.step("the owner publishes a template, and a Documents folder shared with the member, with a sibling filed in it");
  const T = await mustPublish(om, O, { title: `A32.1 Receipt template ${tag}`, kind: "template", format: "html", content: templatePage(`A32.1 Receipt template ${tag}`, tag) }, "publish the template");
  const tplTitle = `A32.1 Receipt template ${tag}`;
  const folderName = `A32.1 Shared ${tag}`;
  const F = await createFolder(O.http, { name: folderName, ownerEmail: O.account.email, expect: null });
  precondition(F.status === 200 && F.folderId, `POST /folder: ${F.status}`);
  await shareFolder(target, { owner: O, folder: F, account: M.account, role: "viewer" });
  const sibling = await mustPublish(om, O, { title: `A32.1 Sibling ${tag}`, format: "markdown", content: `# A32.1 Sibling ${tag}\n\nFiled beside the copy.\n`, folder: F.folderId }, "publish the sibling");

  ctx.step("in Templates, the owner opens the template's Use panel from its card");
  const o = await browserUser(ctx, "owner", O, "/templates");
  const menu = await openActions(o, docCard(o.page, T.docId), tplTitle);
  await menu.getByRole("menuitem", { name: "Use this template", exact: true }).click();
  const panel = await dialogNamed(o, tplTitle);

  ctx.step("its preview frame runs nothing");
  const preview = panel.locator("iframe.use-preview-frame");
  await preview.waitFor({ state: "attached", timeout: UI_MS });
  const sandbox = await preview.getAttribute("sandbox");
  assert.ok(sandbox !== null && !/\ballow-scripts\b/.test(sandbox), `the Use panel's preview frame may run scripts: sandbox=${JSON.stringify(sandbox)}`);
  await eventually(async () => (await preview.evaluate((f) => f.contentDocument?.body?.textContent ?? "")).includes("Receipt 0042"), { timeout: UI_MS, message: "the preview shows the template" });

  ctx.step("a title, the shared folder under Put in, and Use this template");
  const title = `A32.1 Receipt for Northwind ${tag}`;
  await panel.locator("#use-title").fill(title);
  await panel.locator("button.use-put-in").click();
  await panel.getByRole("listbox", { name: "Put in" }).getByRole("option", { name: folderName, exact: true }).click();
  await eventually(async () => (await panel.locator("#use-put-in-place").innerText()).trim() === `Documents ▸ ${folderName}`, { timeout: 15 * SECOND, message: "Put in names the shared folder" });
  const hint = (await panel.locator(".field-hint", { hasText: "Only you can read it until you publish it" }).innerText()).trim();
  assert.equal(hint, `Only you can read it until you publish it. Then the members of ${folderName} will be able to.`, "the Use panel says who reads it, and when");
  const mark = o.responseMark();
  await panel.getByRole("button", { name: "Use this template", exact: true }).click();
  const used = await pageAnswer(o, mark, "POST", "/template", (e) => e.postJson?.op === "use");
  const id = used.json?.docId;
  precondition(used.status === 200 && typeof id === "string" && id, `POST /template op use: ${used.status} ${JSON.stringify(used.json)}`);
  ledgerDoc(target, { docId: id, via: "use-ui", ownerEmail: O.account.email, actor: "owner", versionId: used.json.versionId ?? null });
  assert.deepEqual(
    { unpublished: used.json.unpublished, version: used.json.versionId, title: used.json.title, folderId: (await readDoc(target, `docs/${id}`))?.folderId ?? null },
    { unpublished: true, version: "v0", title, folderId: F.folderId },
    `POST /template op use: ${JSON.stringify(used.json)}`,
  );

  ctx.step("the owner lands in the editor on the copy, told only they can see it");
  await o.page.waitForURL((u) => u.pathname === `/d/${id}`, { timeout: UI_MS });
  await o.awaitEdit({ timeout: UI_MS });
  const bar = o.page.getByRole("toolbar", { name: "Formatting" });
  await eventually(async () => (await o.page.locator(".banner-unpublished").innerText()).includes(ONLY_YOU), { timeout: UI_MS, message: "the copy's banner" });
  assert.equal(await bar.getByRole("button", { name: "Publish", exact: true }).count(), 1, "the editor's commit says Publish, not Save as new version");

  ctx.step("the owner types into the copy; the autosave answers 200");
  const v0 = await O.http.get(`/content/${id}/v0/index.html`);
  precondition(v0.status === 200, `the owner reads the copy's v0: ${v0.status}`);
  const typed = ` Paid by card ${rand4()}.`;
  const save = await o.typeAndAutosave("#total", typed, { timeout: UI_MS });
  assert.equal(save.status, 200, `the copy's autosave: ${save.status}`);

  ctx.step("before its first publish, the member's folder never draws the copy, beside the sibling it draws, and its address is Not here");
  const copyCard = `.doc-grid .doc-card a.doc-card-title[href="/d/${id}"]`;
  const m = await ctx.users.user({ name: "member" });
  const seenCopy = await m.watchFor(copyCard);
  await m.signInUi(M.account.email, M.account.password, { next: `/folder/${F.folderId}`, timeout: UI_MS });
  await docCard(m.page, sibling.docId).waitFor({ state: "visible", timeout: UI_MS });
  await sleep(ABSENCE_HOLD_MS);
  const drawn = await docCard(m.page, id).count();
  const sightings = await seenCopy.sightings();
  assert.deepEqual(
    { drawn, sightings: sightings.length },
    { drawn: 0, sightings: 0 },
    `before its first publish, the copy is its owner's alone, yet the member's folder drew its card: ${JSON.stringify(sightings)}`,
  );
  await m.goto(`/d/${id}`);
  const notHere = await eventually(async () => {
    const h1 = (await m.page.locator("main h1").first().innerText({ timeout: 2_000 }).catch(() => "")).trim();
    const frame = await m.page.locator("iframe.doc-frame").count();
    if (h1 !== NOT_HERE && frame === 0) return false;
    return { h1, frame };
  }, { timeout: UI_MS, message: "the copy's address answers the member" });
  assert.deepEqual(notHere, { h1: NOT_HERE, frame: 0 }, "before its first publish, the copy is its owner's alone, yet the member opened its address");
  const seenBefore = await seenCopy.stop();
  assert.deepEqual(seenBefore, [], "before its first publish, the copy is its owner's alone, yet the member's pages drew its card");

  ctx.step("the owner presses Publish: v1, told who can read it, and the label no longer says it is unpublished");
  const since = o.toastMark();
  const cMark = o.responseMark();
  await o.dismissToasts();
  await bar.getByRole("button", { name: "Publish", exact: true }).click();
  const commit = await pageAnswer(o, cMark, "POST", "/commit");
  assert.deepEqual({ status: commit.status, version: commit.json?.versionId }, { status: 200, version: "v1" }, `POST /commit: ${JSON.stringify(commit.json)}`);
  const toast = await o.waitForToast((t) => t.text.startsWith("Published."), { since, timeout: UI_MS });
  assert.equal(toast.text, `Published. The members of ${folderName} can read it.`, "the first publish says who reads it");
  await o.page.waitForURL((u) => u.pathname === `/d/${id}` && !u.search.includes("edit"), { timeout: UI_MS });
  const label = await eventually(async () => {
    const l = await versionChip(o);
    return l !== NOT_PUBLISHED_LABEL && l.length > 0 ? l : false;
  }, { timeout: UI_MS, message: "the version chip after the first publish" });
  assert.match(label, /^v1\b/, `the version chip after the first publish: ${JSON.stringify(label)}`);
  assert.equal(await o.page.locator(".banner-unpublished").count(), 0, "the copy's banner is gone once it is published");

  ctx.step("v1 alone; its bytes carry the edit and nothing of ours (DECOR, BODYATTR against v0) and rehash to its contentHash (REHASH)");
  const versions = await om.ok("list_versions", { id });
  assert.deepEqual(versions.versions.map((v) => v.version), ["v1"], "the copy's only version is v1");
  const v1 = await O.http.get(`/content/${id}/v1/index.html`);
  precondition(v1.status === 200, `the owner reads v1: ${v1.status}`);
  const parser = await ctx.users.parser();
  const fp0 = await fingerprint(parser, v0.text);
  const fp1 = await fingerprint(parser, v1.text);
  ctx.ev.json("fingerprints", { v0: summarize(fp0), v1: summarize(fp1) });
  const diff = diffFingerprint(fp0, fp1, { contains: [typed] }, { ignoreBodyAttr: true });
  assert.deepEqual(diff.decoration, [], "DECOR: decoration in v1");
  assert.deepEqual(diff.lost, [], "DECOR: lost author markers");
  assert.deepEqual(diff.structure, [], "DECOR: structure changed");
  assert.equal(diff.text.allowed, true, "the text change is exactly what the owner typed");
  const attrs = bodyAttrDiff(fp0, fp1);
  assert.equal(attrs.equal, true, `BODYATTR: ${JSON.stringify(attrs)}`);
  const record = await readDoc(target, `docs/${id}/versions/v1`);
  const rehash = await rehashVersion({ target, http: O.http, docId: id, versionId: "v1" });
  assert.equal(rehash.contentHash, record?.contentHash, "REHASH: v1's bytes hash to its contentHash");

  ctx.step("the member now opens it and its folder lists it");
  await m.open(id, { timeout: UI_MS });
  assert.ok((await frameText(await m.frame())).includes(typed.trim()), "the member reads the published edit");
  await m.goto(`/folder/${F.folderId}`);
  await docCard(m.page, id).waitFor({ state: "visible", timeout: UI_MS });

  ctx.step("Details: the owner is told Made from the template; the member nothing of it, and the member's page never asks what it wears");
  await o.chooseMenu("Details and versions…");
  const od = await dialogNamed(o, `Details of “${title}”`);
  const madeFrom = await eventually(async () => {
    const dd = await od.evaluate((el) => {
      const dt = [...el.querySelectorAll("dt")].find((d) => (d.textContent ?? "").trim() === "Made from");
      return dt ? (dt.nextElementSibling?.textContent ?? "").trim() : null;
    });
    return dd ?? false;
  }, { timeout: UI_MS, message: "the owner's Details names what it was made from" });
  assert.equal(madeFrom, tplTitle, "the owner's Details: Made from the template");
  const mPosts = m.capture({ paths: ["/design"] });
  await m.open(id, { timeout: UI_MS });
  await m.chooseMenu("Details and versions…");
  const md = await dialogNamed(m, `Details of “${title}”`);
  await md.locator("dt", { hasText: "Updated" }).waitFor({ timeout: UI_MS });
  await sleep(ABSENCE_HOLD_MS);
  const memberDetails = (await md.innerText()).trim();
  mPosts.stop();
  assert.deepEqual(
    { madeFrom: await md.locator("dt", { hasText: "Made from" }).count(), names: memberDetails.includes(tplTitle), binding: mPosts.filter((r) => r.postJson?.op === "binding").length },
    { madeFrom: 0, names: false, binding: 0 },
    `the member's Details say nothing of the template: ${JSON.stringify(memberDetails)}`,
  );
  noPageErrors([o, m]);
});

// --- A32.2 ----------------------------------------------------------------------

scenario("A32.2 signed out, a Built in folder lists its template, and its Use goes through sign-up and comes back to the Use panel for that template", {
  ...LOCAL,
}, async (ctx) => {
  const { owner: O } = await sessions(ctx, ["owner"]);
  const [visitor] = await cast(target, ["visitor"], { notifications: false });
  const tag = caseTag();
  const om = await agentOf(ctx, O, "owner");

  ctx.step("seed a built-in template: a public platform folder of Templates, as scripts/publish-catalogue.mjs makes one, and a public template filed in it (SPEC §26 Built in)");
  const title = `A32.2 Packing list ${tag}`;
  const category = `A32.2 Examples ${tag}`;
  const T = await mustPublish(om, O, { title, kind: "template", format: "html", content: templatePage(title, tag) }, "publish the template");
  await setVisibility(target, { owner: O, doc: T.docId, visibility: "public", timeoutMs: 150 * SECOND });
  const db = adminFor(target).db;
  const root = db.collection("folders").doc();
  const shelf = db.collection("folders").doc();
  const reach = [{ folderId: root.id, visibility: "public", expiresAt: null }];
  const sets = { members: [O.account.email], suggesterMembers: [O.account.email], editorMembers: [O.account.email], approverMembers: [O.account.email] };
  const grants = { viewers: [], suggesters: [], editors: [], approvers: [] };
  await root.set({ folderId: root.id, name: `A32.2 Built in ${tag}`, slug: "built-in", kind: "template", parentId: null, platform: true, ownerUid: null, ownerEmail: O.account.email, ...grants, ...sets, ancestors: [], depth: 0, visibility: "public", reach });
  await shelf.set({ folderId: shelf.id, name: category, slug: "examples", kind: "template", parentId: root.id, ownerUid: null, ownerEmail: O.account.email, ...grants, ...sets, ancestors: [root.id], depth: 1, reach });
  await db.collection("docs").doc(T.docId).update({ folderId: shelf.id });
  const anon = ctx.http({ actor: "anon", cutoffError: true });
  const listed = await anon.get("/template", { query: { space: "templates" } });
  precondition(listed.status === 200 && (listed.json?.builtIn ?? []).some((i) => i.id === T.docId && i.folderId === shelf.id), `GET /template signed out lists the built-in: ${listed.status} ${JSON.stringify((listed.json?.builtIn ?? []).map((i) => i.id))}`);

  ctx.step("signed out, its Built in folder's page shows it, with Use this template");
  const v = await ctx.users.user({ name: "visitor" });
  await v.goto(`/folder/${shelf.id}`);
  await v.page.getByRole("heading", { name: category, exact: true }).waitFor({ timeout: UI_MS });
  const card = v.page.locator(".template-card", { has: v.page.locator(`a.doc-card-title[href="/d/${T.docId}"]`) });
  await card.waitFor({ state: "visible", timeout: UI_MS });
  precondition(!(await v.sessionCookie()), "the visitor is signed out");
  await card.getByRole("button", { name: "Use this template", exact: true }).click();

  ctx.step("Use goes to sign-up, carrying the template");
  await v.poll(() => new URL(v.page.url()).pathname === "/signup", { timeout: UI_MS, what: "the sign-in page" });
  assert.equal(new URL(v.page.url()).searchParams.get("next"), `/templates?use=${T.docId}`, "Use travels through /signup?next= to the panel for this template");

  ctx.step("signed in on that page, the app comes back to the Use panel for that template");
  await v.signInUi(visitor.email, visitor.password, { here: true, timeout: UI_MS });
  const panel = await dialogNamed(v, title);
  await panel.getByRole("button", { name: "Use this template", exact: true }).waitFor({ timeout: UI_MS });
  const at = new URL(v.page.url());
  assert.deepEqual({ path: at.pathname, use: at.searchParams.get("use") }, { path: "/templates", use: null }, "back on Templates, the intent taken out of the address");
  noPageErrors([v]);
});

// --- A32.3 ----------------------------------------------------------------------

scenario("A32.3 Design… on a Markdown document previews it in the owner's design system in a frame that runs nothing; Apply publishes v2 noted Design: <title> v1; an open thread on the current version disables Apply and the dialog says the review is waiting", LOCAL, async (ctx) => {
  const { owner: O } = await sessions(ctx, ["owner"]);
  const tag = caseTag();
  const om = await agentOf(ctx, O, "owner");

  ctx.step("the owner publishes a design system and a Markdown document wearing none");
  const D = await publishDesign(om, O, `A32.3 Harbour ${tag}`, "#1A4D8F");
  const title = `A32.3 Quarterly notes ${tag}`;
  const doc = await mustPublish(om, O, { title, format: "markdown", content: notesMd(title, tag) }, "publish the Markdown document");
  const id = doc.docId;

  ctx.step("Design…: choosing the design previews the document in it, in a frame that runs nothing");
  const o = await browserUser(ctx, "owner", O, `/d/${id}`);
  await o.waitForFrame({ timeout: UI_MS });
  await o.chooseMenu("Design…");
  const dlg = await dialogNamed(o, `Design of “${title}”`);
  await eventually(async () => (await dlg.getByTestId("design-now").innerText()).trim() === "No design", { timeout: UI_MS, message: "the dialog says it wears none" });
  await dlg.getByRole("searchbox", { name: "Search designs" }).fill(D.name);
  await dlg.getByRole("listbox", { name: "Design" }).getByRole("option", { name: D.name, exact: true }).click();
  const frame = dlg.locator("iframe.design-stage-frame");
  const shown = await eventually(async () => {
    const r = await frame.evaluate((f, sheet) => {
      const d = f.contentDocument;
      if (!d || d.readyState !== "complete" || !d.body) return null;
      const linked = [...d.querySelectorAll('link[rel="stylesheet"]')].some((l) => (l.getAttribute("href") ?? "").endsWith(sheet));
      const primary = d.defaultView.getComputedStyle(d.documentElement).getPropertyValue("--color-primary").trim().toLowerCase();
      return { sandbox: f.getAttribute("sandbox"), linked, primary, text: d.body.textContent ?? "" };
    }, `/content/${D.docId}/v1/${DESIGN_CSS}`);
    return r && r.linked && r.primary ? r : false;
  }, { timeout: UI_MS, message: "the preview, in the design" });
  assert.ok(shown.sandbox !== null && !/\ballow-scripts\b/.test(shown.sandbox), `the Design… preview frame may run scripts: sandbox=${JSON.stringify(shown.sandbox)}`);
  assert.deepEqual(
    { primary: shown.primary, text: shown.text.includes(`reference ${tag}`) },
    { primary: D.primary.toLowerCase(), text: true },
    "the preview is this document, in the design's own stylesheet",
  );

  ctx.step("Use <design> publishes v2 in the design, noted with its title and version, and said so before it is pressed");
  assert.equal((await dlg.locator(".design-consequence").innerText()).trim(), "Publishes v2; its readers see the new look.", "the dialog says what Use will do");
  const since = o.toastMark();
  await o.dismissToasts();
  await dlg.getByRole("button", { name: `Use ${D.name}`, exact: true }).click();
  await o.waitForToast(`Now wearing ${D.name}, as v2.`, { since, timeout: UI_MS });
  const listed = await om.ok("list_versions", { id });
  assert.deepEqual(listed.versions.map((v) => [v.version, v.note ?? null]), [["v2", `Design: ${D.name} v1`], ["v1", null]], "list_versions notes the design");

  ctx.step("an open thread on v2: Remove the design is disabled, and the dialog says the review is waiting");
  const thread = await om.call("add_comment", { id, exact: "quarterly figures", body: "Which quarter is this?" });
  precondition(!thread.isError, `add_comment: ${thread.text}`);
  await o.open(id, { timeout: UI_MS });
  await o.chooseMenu("Design…");
  const again = await dialogNamed(o, `Design of “${title}”`);
  await eventually(async () => (await again.getByTestId("design-now").innerText()).trim().startsWith(D.name), { timeout: UI_MS, message: "the dialog says it wears the design" });
  await again.getByRole("listbox", { name: "Design" }).getByRole("option", { name: "No design", exact: true }).click();
  const held = await eventually(async () => {
    const hint = again.locator(".design-consequence > span", { hasText: "You can restyle it" });
    return (await hint.count()) ? (await hint.innerText()).trim() : false;
  }, { timeout: UI_MS, message: "the dialog says the review is waiting" });
  assert.deepEqual(
    { disabled: await again.getByRole("button", { name: "Remove the design", exact: true }).isDisabled(), held },
    { disabled: true, held: "You can restyle it after the review: 1 open thread." },
    "an open thread holds the restyle",
  );
  const after = await om.ok("list_versions", { id });
  assert.deepEqual(after.versions.map((v) => v.version), ["v2", "v1"], "nothing was minted while the review holds it");
  noPageErrors([o]);
});

// --- A32.4 ----------------------------------------------------------------------

scenario("A32.4 a design system's new version with a note: an editor of a document wearing it sees <title> design updated: <note>. with Restyle; a reader of it never does", {
  ...LOCAL,
  effects: ["email:POST /access"],
}, async (ctx) => {
  const { owner: O, editor: E, reader: R } = await sessions(ctx, ["owner", "editor", "reader"]);
  const tag = caseTag();
  const om = await agentOf(ctx, O, "owner");

  ctx.step("a design system, a Markdown document wearing its v1; the editor and the reader each can read both");
  const D = await publishDesign(om, O, `A32.4 Harbour ${tag}`, "#1A4D8F");
  const title = `A32.4 Field notes ${tag}`;
  const doc = await mustPublish(om, O, { title, format: "markdown", content: notesMd(title, tag), design: D.docId }, "publish the document in the design");
  precondition(doc.design?.id === D.docId && doc.design?.version === "v1", `the document wears the design's v1: ${JSON.stringify(doc.design)}`);
  await share(target, { owner: O, doc: doc.docId, account: E.account, role: "editor" });
  await share(target, { owner: O, doc: doc.docId, account: R.account, role: "viewer" });
  await share(target, { owner: O, doc: D.docId, account: E.account, role: "viewer" });
  await share(target, { owner: O, doc: D.docId, account: R.account, role: "viewer" });

  ctx.step("the design system gets v2, with a note");
  const note = "darker headings for print";
  const v2 = await om.ok("update_document", { id: D.docId, content: designMd(D.name, "#0F2E57"), baseVersion: "v1", note });
  precondition(v2.versionId === "v2", `the design's v2: ${JSON.stringify(v2)}`);

  ctx.step("the editor and the reader open the document, each page watched for the notice from its first script");
  const words = `${D.name} design updated: Darker headings for print.`;
  const [e, r] = await Promise.all([ctx.users.user({ name: "editor" }), ctx.users.user({ name: "reader" })]);
  const [eSeen, rSeen] = await Promise.all([e.watchFor(".viewer-banners .banner", "design updated"), r.watchFor(".viewer-banners .banner", "design updated")]);
  const rPosts = r.capture({ paths: ["/design"] });
  await Promise.all([
    e.signInUi(E.account.email, E.account.password, { next: `/d/${doc.docId}`, timeout: UI_MS }).then(() => e.waitForFrame({ timeout: UI_MS })),
    r.signInUi(R.account.email, R.account.password, { next: `/d/${doc.docId}`, timeout: UI_MS }).then(() => r.waitForFrame({ timeout: UI_MS })),
  ]);

  ctx.step("the editor is told, with Restyle");
  const banner = e.page.locator(".viewer-banners .banner", { hasText: "design updated" });
  await banner.waitFor({ state: "visible", timeout: UI_MS });
  assert.deepEqual(
    { words: (await banner.locator("span").first().innerText()).trim(), restyle: await banner.getByRole("button", { name: "Restyle", exact: true }).count() },
    { words, restyle: 1 },
    "the editor's notice",
  );

  ctx.step("the reader never is, and never asks what it wears");
  await sleep(ABSENCE_HOLD_MS);
  rPosts.stop();
  const [eRows, rRows] = await Promise.all([eSeen.stop(), rSeen.stop()]);
  assert.deepEqual(
    { editor: eRows.length > 0, reader: rRows.map((s) => s.text), binding: rPosts.filter((p) => p.postJson?.op === "binding").length },
    { editor: true, reader: [], binding: 0 },
    "the restyle notice is its editors' alone",
  );
  noPageErrors([e, r]);
});

// --- A32.5 ----------------------------------------------------------------------

scenario("A32.5 Folder design… on a Documents folder of two Markdown documents, one with an open thread: the restyle runs on one and names the other as skipped for the review", LOCAL, async (ctx) => {
  const { owner: O } = await sessions(ctx, ["owner"]);
  const tag = caseTag();
  const om = await agentOf(ctx, O, "owner");

  ctx.step("a design system, a Documents folder, two Markdown documents in it, an open thread on the second");
  const D = await publishDesign(om, O, `A32.5 Meadow ${tag}`, "#2F6B3A");
  const folderName = `A32.5 Reports ${tag}`;
  const F = await createFolder(O.http, { name: folderName, ownerEmail: O.account.email, expect: null });
  precondition(F.status === 200 && F.folderId, `POST /folder: ${F.status}`);
  const aTitle = `A32.5 First report ${tag}`;
  const bTitle = `A32.5 Second report ${tag}`;
  const A = await mustPublish(om, O, { title: aTitle, format: "markdown", content: notesMd(aTitle, tag), folder: F.folderId }, "publish the first");
  const B = await mustPublish(om, O, { title: bTitle, format: "markdown", content: notesMd(bTitle, tag), folder: F.folderId }, "publish the second");
  const thread = await om.call("add_comment", { id: B.docId, exact: "quarterly figures", body: "Are these final?" });
  precondition(!thread.isError, `add_comment: ${thread.text}`);

  ctx.step("Folder design… on the folder's card: choose the design and save");
  const o = await browserUser(ctx, "owner", O, "/everything");
  const menu = await openActions(o, folderCard(o.page, F.folderId), folderName);
  await menu.getByRole("menuitem", { name: "Folder design…", exact: true }).click();
  const dlg = await dialogNamed(o, `Design of “${folderName}”`);
  await dlg.getByRole("searchbox", { name: "Search designs" }).fill(D.name);
  await dlg.getByRole("listbox", { name: "Design" }).getByRole("option", { name: D.name, exact: true }).click();
  const fMark = o.responseMark();
  await o.dismissToasts();
  await dlg.getByRole("button", { name: "Save", exact: true }).click();
  const saved = await pageAnswer(o, fMark, "POST", "/design", (e) => e.postJson?.op === "folder");
  precondition(saved.status === 200, `POST /design op folder: ${saved.status} ${JSON.stringify(saved.json)}`);
  await dlg.getByText(`Saved. Documents published into it from now on wear ${D.name}. Restyle the ones already there?`, { exact: true }).waitFor({ timeout: UI_MS });

  ctx.step("Restyle the documents in it: both listed, both ticked, then run");
  await dlg.getByRole("button", { name: "Restyle the documents in it", exact: true }).click();
  const plan = await dialogNamed(o, `Restyle the documents in “${folderName}”`);
  for (const t of [aTitle, bTitle]) {
    const box = plan.getByRole("checkbox", { name: t, exact: true });
    await box.waitFor({ timeout: UI_MS });
    await box.setChecked(true);
  }
  await o.dismissToasts();
  await plan.getByRole("button", { name: "Restyle 2 documents", exact: true }).click();
  // The run's summary replaces "Restyling n of 2…" once every restyle has answered (FolderDesignDialog).
  const summary = await eventually(async () => {
    const p = plan.locator('[role="status"] > p').first();
    const t = (await p.count()) ? (await p.innerText()).trim() : "";
    return t.startsWith("Restyled") ? t : false;
  }, { timeout: UI_MS * 2, message: "the restyle run's summary" });
  const skipped = await plan.locator(".restyle-list li").evaluateAll((lis) => lis.map((li) => [...li.querySelectorAll("span")].map((s) => (s.textContent ?? "").trim())));
  assert.deepEqual(
    { summary, skipped },
    { summary: "Restyled 1 document. Skipped 1:", skipped: [[bTitle, "after the review: 1 open thread"]] },
    "the restyle runs on one, and the one held by its review is named, with why",
  );

  ctx.step("the first is v2 in the design, noted; the second stays at v1");
  const [la, lb] = await Promise.all([om.ok("list_versions", { id: A.docId }), om.ok("list_versions", { id: B.docId })]);
  assert.deepEqual(
    { first: la.versions.map((v) => [v.version, v.note ?? null]), second: lb.versions.map((v) => v.version) },
    { first: [["v2", `Design: ${D.name} v1`], ["v1", null]], second: ["v1"] },
    "the restyle ran on one, and the review held the other",
  );
  noPageErrors([o]);
});

// --- A32.6 ----------------------------------------------------------------------

scenario("A32.6 instructions for agents added in the source editor are a new version whose AGENTS.md holds what was typed and nothing of ours, which a reader sees read-only; a design's DESIGN.md opens with its Tokens label on screen, and a one-token change saved changes that line and nothing else", {
  ...LOCAL,
  effects: ["email:POST /access"],
}, async (ctx) => {
  const { owner: O, reader: R } = await sessions(ctx, ["owner", "reader"]);
  const tag = caseTag();
  const om = await agentOf(ctx, O, "owner");

  ctx.step("a Markdown document with no instructions for agents, shared with a reader");
  const title = `A32.6 Support rota ${tag}`;
  const doc = await mustPublish(om, O, { title, format: "markdown", content: `# ${title}\n\nWho answers the example.com support line, week by week.\n` }, "publish the document");
  const id = doc.docId;
  await share(target, { owner: O, doc: id, account: R.account, role: "viewer" });

  ctx.step("the owner opens Instructions for agents…, which has none yet, and adds them");
  const o = await browserUser(ctx, "owner", O, `/d/${id}`);
  await o.waitForFrame({ timeout: UI_MS });
  await o.chooseMenu("Instructions for agents…");
  const panel = await dialogNamed(o, "Instructions for agents");
  await panel.getByText("This document has no instructions for agents.", { exact: false }).waitFor({ timeout: UI_MS });
  await o.dismissToasts();
  await panel.getByRole("button", { name: "Add instructions for agents", exact: true }).click();
  await dialogNamed(o, "Edit instructions for agents");
  const sf = await sourceFrame(o, "the AGENTS.md editor");

  ctx.step("under Rules, the owner types a rule, and saves");
  const rule = `Ask before changing a name on the rota ${rand4()}.`;
  await caretInSource(o, sf, "#rules h2", "end");
  await o.page.keyboard.press("Enter");
  await o.page.keyboard.type(rule, { delay: 10 });
  await o.poll(async () => (await o.saveState()) === "dirty", { timeout: 15 * SECOND, what: "the source editor to see the edit" });
  const bar = o.page.getByRole("toolbar", { name: "Formatting" });
  const since = o.toastMark();
  const sMark = o.responseMark();
  await bar.getByRole("button", { name: "Save", exact: true }).click();
  const fileSave = await pageAnswer(o, sMark, "POST", "/design", (e) => e.postJson?.op === "file-save");
  assert.deepEqual({ status: fileSave.status, version: fileSave.json?.versionId }, { status: 200, version: "v2" }, `POST /design op file-save: ${JSON.stringify(fileSave.json)}`);
  await o.waitForToast("Saved AGENTS.md as v2.", { since, timeout: UI_MS });

  ctx.step("v2's AGENTS.md holds the rule and nothing of ours");
  const stored = await om.ok("get_document", { id, path: "AGENTS.md" });
  const sentHtml = String(fileSave.entry.postJson?.html ?? "");
  const sentRules = /<section id="rules">[\s\S]*?<\/section>/.exec(sentHtml)?.[0] ?? null;
  ctx.ev.json("agents-md", { version: stored.version, file: stored.file, sentRules });
  precondition(typeof stored.file === "string", `get_document path AGENTS.md answers the file: ${JSON.stringify(Object.keys(stored))}`);
  ctx.step(`the typed rule is stored as ${JSON.stringify(stored.file.split("\n").find((l) => l.includes(rule)) ?? null)}, from the page's ${JSON.stringify(sentRules)}`);
  assert.deepEqual(decorationIn(stored.file), [], `the saved AGENTS.md carries our decoration: ${JSON.stringify(stored.file)}`);
  assert.doesNotMatch(stored.file, /<\/?(?:div|p|br)\b/i, `the typed rule is Markdown, not the editor's raw HTML: ${JSON.stringify(stored.file)}`);
  assert.deepEqual(
    { version: stored.version, rule: stored.file.includes(rule), rules: /^## Rules$/m.test(stored.file), heading: stored.file.startsWith("# Instructions for agents\n") },
    { version: "v2", rule: true, rules: true, heading: true },
    `the saved AGENTS.md holds what was typed: ${JSON.stringify(stored.file)}`,
  );

  ctx.step("the reader opens the panel: read-only, headed by who sees it, with the rule");
  const r = await browserUser(ctx, "reader", R, `/d/${id}`);
  await r.waitForFrame({ timeout: UI_MS });
  await r.chooseMenu("Instructions for agents…");
  const rp = await dialogNamed(r, "Instructions for agents");
  await rp.getByText(READERS_SEE, { exact: true }).waitFor({ timeout: UI_MS });
  const shownRule = await eventually(async () => {
    // sandbox="" gives the frame an opaque origin, so the page cannot read it; Playwright reads it as the browser renders it.
    const t = await rp.frameLocator("iframe.agents-frame").locator("body").innerText({ timeout: 5_000 }).catch(() => "");
    return t.includes(rule) ? t : false;
  }, { timeout: UI_MS, message: "the reader's panel shows the rule" });
  assert.deepEqual(
    {
      shows: shownRule.includes(rule),
      sandbox: await rp.locator("iframe.agents-frame").getAttribute("sandbox"),
      edit: await rp.getByRole("button", { name: "Edit", exact: true }).count(),
      add: await rp.getByRole("button", { name: "Add instructions for agents", exact: true }).count(),
    },
    { shows: true, sandbox: "", edit: 0, add: 0 },
    "the reader sees the instructions, and nothing to change them with",
  );

  ctx.step("a design system: Edit opens its DESIGN.md with the Tokens label on screen");
  const D = await publishDesign(om, O, `A32.6 Harbour ${tag}`, "#1A4D8F");
  const original = (await om.ok("get_document", { id: D.docId, path: "DESIGN.md" })).file;
  precondition(typeof original === "string" && original.split("\n").includes(`  primary: "${D.primary}"`), `the design's stored DESIGN.md holds its primary token: ${JSON.stringify(original)}`);
  await o.open(D.docId, { timeout: UI_MS });
  await o.page.locator('.viewer-toolbar [aria-label="Edit"]').first().click();
  await dialogNamed(o, `Edit “${D.name}”`);
  const df = await sourceFrame(o, "the DESIGN.md editor");
  const label = await eventually(async () => {
    const v = await df.evaluate(() => {
      const pre = document.querySelector("main > section:first-child > pre:first-child");
      if (!pre) return null;
      const before = getComputedStyle(pre, "::before");
      const box = pre.getBoundingClientRect();
      return { content: before.content, display: before.display, visibility: getComputedStyle(pre).visibility, top: Math.round(box.top), height: Math.round(box.height), inner: innerHeight };
    });
    return v && v.content !== "none" ? v : false;
  }, { timeout: UI_MS, message: "the YAML block's label" });
  const frameBox = await o.page.locator(SOURCE_FRAME).boundingBox();
  assert.deepEqual(
    { content: label.content, display: label.display, visibility: label.visibility, onScreen: label.height > 0 && label.top >= 0 && label.top < label.inner, frame: Boolean(frameBox && frameBox.height > 0) },
    { content: JSON.stringify(TOKENS_LABEL), display: "block", visibility: "visible", onScreen: true, frame: true },
    `the Tokens label on the YAML block: ${JSON.stringify(label)}`,
  );

  ctx.step("one token changed in the YAML block, and saved");
  const before = `"${D.primary}"`;
  const changed = "#1A4D8E";
  const text = await df.evaluate(() => document.querySelector("main > section:first-child > pre:first-child")?.textContent ?? "");
  const at = text.indexOf(before);
  precondition(at >= 0, `the YAML block shows ${before}`);
  await caretInSource(o, df, "main > section:first-child > pre:first-child", at + before.length - 1);
  await o.page.keyboard.press("Backspace");
  await o.page.keyboard.type("E");
  await o.poll(async () => (await o.saveState()) === "dirty", { timeout: 15 * SECOND, what: "the source editor to see the edit" });
  const dSince = o.toastMark();
  const dMark = o.responseMark();
  await bar.getByRole("button", { name: "Save", exact: true }).click();
  const designSave = await pageAnswer(o, dMark, "POST", "/design", (e) => e.postJson?.op === "file-save" && e.postJson?.path === "DESIGN.md");
  assert.deepEqual({ status: designSave.status, version: designSave.json?.versionId }, { status: 200, version: "v2" }, `POST /design op file-save DESIGN.md: ${JSON.stringify(designSave.json)}`);
  await o.waitForToast("Saved DESIGN.md as v2.", { since: dSince, timeout: UI_MS });

  ctx.step("the stored DESIGN.md differs from v1's in that one line, and nowhere else");
  const now = (await om.ok("get_document", { id: D.docId, path: "DESIGN.md" })).file;
  ctx.ev.json("design-md", { v1: original, v2: now });
  const a = original.split("\n");
  const b = now.split("\n");
  const differing = [];
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) if (a[i] !== b[i]) differing.push({ line: i + 1, v1: a[i] ?? null, v2: b[i] ?? null });
  assert.deepEqual(
    { lines: b.length, differing },
    { lines: a.length, differing: [{ line: a.indexOf(`  primary: ${before}`) + 1, v1: `  primary: ${before}`, v2: `  primary: "${changed}"` }] },
    `a one-token save changed more of DESIGN.md than its line: ${JSON.stringify(differing)}`,
  );
  assert.deepEqual(decorationIn(now), [], "the saved DESIGN.md carries our decoration");
  noPageErrors([o, r]);
});

// --- A32.7 ----------------------------------------------------------------------

scenario("A32.7 Send to your agent on a document the person can only read copies the order to watch it first, its address, a reader's instructions and how to connect, never the AGENTS.md rule, and says it was copied", {
  ...LOCAL,
  effects: ["email:POST /access"],
}, async (ctx) => {
  const { owner: O, reader: R } = await sessions(ctx, ["owner", "reader"]);
  const tag = caseTag();
  const om = await agentOf(ctx, O, "owner");
  const RULE = agentsRule();

  ctx.step("a document the reader can only read");
  const title = `A32.7 Visit plan ${tag}`;
  const doc = await mustPublish(om, O, { title, format: "markdown", content: notesMd(title, tag) }, "publish the document");
  await share(target, { owner: O, doc: doc.docId, account: R.account, role: "viewer" });

  ctx.step("the reader presses Send to your agent in the toolbar");
  const r = await browserUser(ctx, "reader", R, `/d/${doc.docId}`);
  await r.context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: target.origin });
  await r.waitForFrame({ timeout: UI_MS });
  const since = r.toastMark();
  await r.page.locator(".viewer-toolbar").getByRole("button", { name: "Send to your agent", exact: true }).click();
  const toast = await r.waitForToast(COPIED, { since, timeout: 30 * SECOND });
  assert.equal(toast.text.trim(), COPIED, "the toast says it was copied");

  ctx.step("what was copied: watching it first, by its address, a reader's instructions, how to connect last, and no rule");
  const copied = await r.page.evaluate(() => navigator.clipboard.readText());
  ctx.ev.json("copied", { text: copied });
  const paragraphs = copied.split("\n\n");
  assert.deepEqual(
    {
      first: copied.split("\n")[0],
      address: copied.includes(`${target.origin}/d/${doc.docId}`),
      reader: copied.includes(READER_LINE),
      waitingFirst: copied.includes(WAITING_FIRST),
      edits: /update_document|suggest_edit/.test(copied),
      carriesRule: copied.includes(RULE),
      lastParagraph: paragraphs[paragraphs.length - 1],
    },
    {
      first: `Watch the Bikeshed document "${title}", at ${target.origin}/d/${doc.docId}, and answer each comment a person leaves as it arrives, until I tell you to stop.`,
      address: true,
      reader: true,
      waitingFirst: true,
      edits: false,
      carriesRule: false,
      lastParagraph: `If you can't see Bikeshed's tools, ask me to add ${target.origin}/mcp as a connector, or read ${target.origin}/llms.txt to connect.`,
    },
    `the hand-off text: ${JSON.stringify(copied)}`,
  );
  noPageErrors([r]);
});
