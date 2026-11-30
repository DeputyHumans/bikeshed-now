// SPDX-License-Identifier: Apache-2.0
// A39 One Trash for every space: each row says whether it is a document, a template, a design system or a folder of one, on a desktop and a phone, and list_trash names each one's space (SPEC §4 "The Trash", §26).

/**
 * Cases
 *   A39.1  the owner moves a document, a design system and a Templates folder
 *          holding a template to the Trash through MCP, and list_trash names
 *          each one's space. On the Trash page, at a desktop's width and on a
 *          390 px touch phone, every row's caption starts with what it is
 *          (Document, Template, Design system, Folder in Templates), as words
 *          on screen, inside the viewport and not cut off, that the
 *          accessibility tree reads, with no sideways scroll on the phone. The
 *          design system's Restore, tapped on the phone, brings it back to its
 *          space's root and out of the Trash, as a document's does
 *   A39.2  built-ins in the Trash (SPEC §4 "The built-ins in the Trash"): a
 *          platform root of Templates holds the owner's template; the stack's
 *          superadmin moves the template to the Trash through MCP, and the
 *          owner the root. The superadmin's list_trash lists both, builtIn,
 *          and their Trash page says "Template · Built in" and "Folder in
 *          Templates · Built in" in words the accessibility tree reads.
 *          Another account's list_trash and GET /organize list neither, its
 *          restore_from_trash of the template is refused, and its Trash page
 *          is empty. The superadmin restores the root, then the template, from
 *          the browser: each comes back, the template into the root
 *
 * When the stack does not answer: the case declares inconclusiveOnCaseTimeout
 * and inconclusiveOnRequestStall, and every client is made with
 * `cutoffError`, so Hosting's cut-off 504 ends it INCONCLUSIVE. Assertions are
 * never excused. Only POST /session, which is idempotent, is sent again.
 *
 * Screenshots: with E2E_INVOCATION_DIR set (run.mjs sets it), the case keeps
 * the desktop's and the phone's Trash, all four rows in it, before the
 * Restore, as a39-trash-desktop.png and a39-trash-phone.png.
 *
 * Negative control: give every document row the one word the page used to
 * give it (app/src/pages/Trash.tsx `whatItIs` returning "Document" for
 * anything not a folder, and "Folder in Documents, with everything in it"
 * for every folder): A39.1 fails on the desktop's template row, which says
 * "Document · with the folder …" (measured on a stack built with that page,
 * 2026-11-30). A39.2 fails on a stack built from before superadmins saw the
 * built-ins in the Trash: the superadmin's list_trash lists neither.
 */

import assert from "node:assert/strict";
import { join } from "node:path";
import { after } from "node:test";
import { currentTarget, precondition, scenario, untilLanded } from "../../lib/test.mjs";
import { cast, castSuperadmin, rand4, runTag } from "../../lib/accounts.mjs";
import { mintToken, openSession } from "../../lib/session.mjs";
import { ledgerDoc, ledgerFolder } from "../../lib/seed.mjs";
import { adminFor, closeAdmin } from "../../lib/admin.mjs";

const target = currentTarget();
after(() => (target ? closeAdmin(target) : undefined));

const SECOND = 1000;
/** The case's bound: a handful of seeding calls, two sign-ins and a few page round trips, each up to a minute on a loaded stack. */
const CASE_TIMEOUT_MS = 420 * SECOND;
export const E2E_FILE_TIMEOUT_MS = 2 * CASE_TIMEOUT_MS;
/** A wait on what a page shows: past Hosting's 60 s cut-off, so a stalled function ends in its 504, never in a shorter wait. */
const UI_MS = 90 * SECOND;

const LOCAL = {
  tiers: ["local"],
  timeoutMs: CASE_TIMEOUT_MS,
  inconclusiveOnCaseTimeout: true,
  inconclusiveOnRequestStall: true,
};

/** A phone, as a30 and a17 drive one. */
const PHONE = { width: 390, height: 844, touch: true };

// --- what the product says, quoted from its source ------------------------------

/** app/src/workspace/spaces.ts SPACE[kind].noun, and Trash.tsx whatItIs for a folder. */
const SAYS = {
  document: "Document",
  template: "Template",
  design: "Design system",
  templatesFolder: "Folder in Templates, with everything in it",
};
/** functions/src/lib/folders.ts SPACE_NAME, as list_trash and list_documents name a space. */
const SPACE = { document: "Documents", template: "Templates", design: "Design systems" };
/** app/src/trashActions.ts restoreFromTrash. */
const restored = (title) => `“${title}” is back where it was, with its sharing.`;

// --- helpers --------------------------------------------------------------------

const caseTag = () => `${runTag(target.runId)}-${rand4()}`;

async function sessions(ctx, roles) {
  const accounts = await cast(target, roles, { notifications: false });
  const out = {};
  for (const a of accounts) {
    out[a.role] = (await untilLanded(ctx, `POST /session (${a.role})`, () => openSession(target, a, { timeoutMs: 150 * SECOND, cutoffError: true }), null)).out;
  }
  return out;
}

async function agentOf(ctx, s, actor) {
  const { token } = await mintToken(s, { name: `e2e a39 ${actor}`, channel: "mcp" });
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

async function mustFolder(mcp, s, args, what) {
  const out = await mcp.call("create_folder", args);
  if (!out.isError && typeof out.json?.folderId === "string" && out.json.folderId) {
    ledgerFolder(target, { folderId: out.json.folderId, via: "mcp", ownerEmail: s.account.email, actor: mcp.http.actor ?? null, parentId: null, name: out.json.name ?? args.name });
  }
  precondition(!out.isError && out.json?.folderId, `${what}: ${out.text}`);
  return out.json;
}

function page(title, tag) {
  return `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>${title}</title>\n<meta name="description" content="A short letter to an example.com client.">\n</head>\n<body>\n<h1>${title}</h1>\n<p>Dear Example Customer, thank you for your order, reference ${tag}.</p>\n</body>\n</html>\n`;
}

/** A small DESIGN.md with tokens in its front matter (SPEC §25), as a32 publishes one. */
function designMd(name) {
  return `---
version: alpha
name: ${name}
description: A small, plain design for an end-to-end case.
colors:
  primary: "#1F5FAD"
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

/** A row by its title alone: another row's caption may name it ("with the folder …"). */
const trashRow = (u, title) => u.page.locator(".trash-list .trash-row", { has: u.page.locator(".trash-name > :is(a, strong)").getByText(title, { exact: true }) });

/**
 * What one row shows of itself: its caption's words, whether they are on
 * screen inside the viewport and not cut off, and what the accessibility
 * tree reads for the row.
 */
async function rowSays(u, title) {
  const row = trashRow(u, title);
  await row.waitFor({ state: "visible", timeout: UI_MS });
  const caption = row.locator(".trash-name .caption");
  const seen = await caption.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return {
      text: el.textContent ?? "",
      shown: el.checkVisibility() && style.visibility !== "hidden" && r.width > 1 && r.height > 1,
      inside: r.left >= 0 && r.right <= document.documentElement.clientWidth + 0.5,
      whole: el.scrollWidth <= el.clientWidth + 1 && style.clipPath === "none",
      hiddenFromReaders: !!el.closest("[aria-hidden='true']"),
    };
  });
  return { ...seen, aria: await row.ariaSnapshot() };
}

async function shotIfKept(u, name) {
  const dir = process.env.E2E_INVOCATION_DIR;
  if (dir) await u.page.screenshot({ path: join(dir, name), fullPage: true, timeout: 10_000 });
}

// --- A39.1 ----------------------------------------------------------------------

scenario("A39.1 one Trash holds a document, a template, a design system and a Templates folder, and each row says which it is in words on a desktop and a 390 px phone; list_trash names each one's space; Restore brings a design system back to its space's root", LOCAL, async (ctx) => {
  const { owner: O } = await sessions(ctx, ["owner"]);
  const tag = caseTag();
  const om = await agentOf(ctx, O, "owner");
  const titles = {
    document: `A39 Letter ${tag}`,
    template: `A39 Letter template ${tag}`,
    design: `A39 Plain ${tag}`,
    folder: `A39 Letters ${tag}`,
  };

  ctx.step("the owner publishes a document, a design system, and a template in a Templates folder");
  const D = await mustPublish(om, O, { title: titles.document, format: "html", content: page(titles.document, tag) }, "publish the document");
  const S = await mustPublish(om, O, { title: titles.design, format: "design", content: designMd(titles.design) }, "publish the design system");
  precondition(S.versionId === "v1" && S.checks?.errors === 0, `the design system is v1 with no errors: ${S.versionId} ${JSON.stringify(S.checks)}`);
  const F = await mustFolder(om, O, { name: titles.folder, space: "templates" }, "create a Templates folder");
  const T = await mustPublish(om, O, { title: titles.template, kind: "template", format: "html", content: page(titles.template, tag), folder: F.folderId }, "publish the template into it");

  ctx.step("all of it goes to the Trash through MCP: the document and the design system alone, the template with its folder");
  for (const id of [D.docId, S.docId]) await om.ok("trash_document", { id });
  const went = await om.ok("delete_folder", { id: F.folderId });
  assert.deepEqual([went.folders, went.documents], [1, 1], "the folder took the template with it");

  ctx.step("list_trash names each one's space, as list_documents does");
  const trash = await om.ok("list_trash", {});
  const spaces = Object.fromEntries([...trash.documents, ...trash.folders].map((i) => [i.id, [i.kind, i.space]]));
  assert.deepEqual(spaces, {
    [D.docId]: ["document", SPACE.document],
    [S.docId]: ["document", SPACE.design],
    [T.docId]: ["document", SPACE.template],
    [F.folderId]: ["folder", SPACE.template],
  });

  const expected = [
    [titles.document, SAYS.document],
    [titles.template, SAYS.template],
    [titles.design, SAYS.design],
    [titles.folder, SAYS.templatesFolder],
  ];
  const check = async (u, who) => {
    for (const [title, says] of expected) {
      const r = await rowSays(u, title);
      assert.ok(r.text.startsWith(says), `${who}: the row for ${title} starts with "${says}", got ${JSON.stringify(r.text)}`);
      assert.deepEqual({ shown: r.shown, inside: r.inside, whole: r.whole, hiddenFromReaders: r.hiddenFromReaders }, { shown: true, inside: true, whole: true, hiddenFromReaders: false }, `${who}: ${title}'s caption is on screen, whole and read`);
      assert.ok(r.aria.includes(says), `${who}: the accessibility tree reads "${says}" for ${title}: ${r.aria}`);
    }
  };

  ctx.step("on a desktop, the Trash page says what each row is");
  const desk = await ctx.users.user({ name: "desktop" });
  await desk.signInUi(O.account.email, O.account.password, { next: "/trash", timeout: UI_MS });
  await check(desk, "desktop");
  await shotIfKept(desk, "a39-trash-desktop.png");

  ctx.step("on a 390 px touch phone, the same words, on screen, with no sideways scroll");
  const phone = await ctx.users.user({ name: "phone", device: PHONE });
  await phone.signInUi(O.account.email, O.account.password, { next: "/trash", timeout: UI_MS });
  await check(phone, "phone");
  const sideways = await phone.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(sideways <= 0, `the phone's Trash scrolls sideways by ${sideways} px`);
  await shotIfKept(phone, "a39-trash-phone.png");

  ctx.step("the design system's Restore, tapped on the phone, brings it back to its space's root, out of the Trash");
  const since = phone.toastMark();
  await trashRow(phone, titles.design).getByRole("button", { name: "Restore" }).tap();
  await phone.waitForToast(restored(titles.design), { since, timeout: UI_MS });
  await trashRow(phone, titles.design).waitFor({ state: "detached", timeout: UI_MS });
  const after = await om.ok("list_trash", {});
  assert.equal([...after.documents, ...after.folders].some((i) => i.id === S.docId), false, "the design system is out of the Trash");
  const listed = (await om.ok("list_documents", {})).documents.find((d) => d.id === S.docId);
  assert.deepEqual([listed?.space, listed?.filedIn], [SPACE.design, null], `back at the root of Design systems: ${JSON.stringify(listed)}`);
  for (const u of [desk, phone]) assert.deepEqual(u.log.errors.map((e) => e.message), [], `${u.name}: uncaught page errors`);
});

// --- A39.2 ----------------------------------------------------------------------

/** The Trash as list_trash answers it, by id: [kind, space, builtIn]. */
const byId = (trash) => Object.fromEntries([...trash.documents, ...trash.folders].map((i) => [i.id, [i.kind, i.space, i.builtIn]]));

scenario("A39.2 a superadmin's Trash lists a built-in someone else owns and a Built in folder in the Trash, each marked Built in, and restores both from the browser; another account's Trash lists neither and may restore neither", LOCAL, async (ctx) => {
  const { owner: O, other: A } = await sessions(ctx, ["owner", "other"]);
  const superAccount = await castSuperadmin(target);
  const SA = (await untilLanded(ctx, "POST /session (superadmin)", () => openSession(target, superAccount, { timeoutMs: 150 * SECOND, cutoffError: true }), null)).out;
  const tag = caseTag();
  const [om, sm, am] = [await agentOf(ctx, O, "owner"), await agentOf(ctx, SA, "superadmin"), await agentOf(ctx, A, "other")];
  const titles = { template: `A39.2 Cover letter ${tag}`, root: `A39.2 Built in ${tag}` };

  ctx.step("seed a platform root of Templates, as scripts/publish-catalogue.mjs makes one, owned by the owner, and file the owner's template in it (SPEC §26 Built in)");
  const T = await mustPublish(om, O, { title: titles.template, kind: "template", format: "html", content: page(titles.template, tag) }, "publish the template");
  const db = adminFor(target).db;
  const root = db.collection("folders").doc();
  const sets = { members: [O.account.email], suggesterMembers: [O.account.email], editorMembers: [O.account.email], approverMembers: [O.account.email] };
  const grants = { viewers: [], suggesters: [], editors: [], approvers: [] };
  await root.set({ folderId: root.id, name: titles.root, slug: "built-in", kind: "template", parentId: null, platform: true, ownerUid: O.uid, ownerEmail: O.account.email, ...grants, ...sets, ancestors: [], depth: 0, visibility: "private", reach: [] });
  ledgerFolder(target, { folderId: root.id, via: "admin", ownerEmail: O.account.email, actor: null, parentId: null, name: titles.root });
  await db.collection("docs").doc(T.docId).update({ folderId: root.id });

  ctx.step("the superadmin moves the owner's built-in template to the Trash through MCP, and the owner the Built in folder");
  await sm.ok("trash_document", { id: T.docId });
  await om.ok("delete_folder", { id: root.id });

  ctx.step("the superadmin's list_trash lists both, built in; another account's list_trash and GET /organize list neither, and its restore is refused");
  const theirs = byId(await sm.ok("list_trash", {}));
  assert.deepEqual([theirs[T.docId], theirs[root.id]], [["document", SPACE.template, true], ["folder", SPACE.template, true]], "the superadmin's Trash lists the template and the root, built in");
  const others = byId(await am.ok("list_trash", {}));
  assert.deepEqual([others[T.docId] ?? null, others[root.id] ?? null], [null, null], "another account's Trash lists neither");
  const organized = await A.http.get("/organize");
  assert.equal(organized.status, 200, `GET /organize: ${organized.status}`);
  assert.deepEqual([organized.json.documents.some((i) => i.id === T.docId), organized.json.folders.some((i) => i.id === root.id)], [false, false], "nor does its GET /organize");
  const refused = await am.call("restore_from_trash", { id: T.docId, kind: "document" });
  assert.ok(refused.isError, `another account's restore is refused: ${refused.text}`);
  assert.ok((await db.collection("docs").doc(T.docId).get()).get("trashed"), "and the template is still in the Trash");

  ctx.step("another account's Trash page lists nothing of them");
  const other = await ctx.users.user({ name: "other" });
  await other.signInUi(A.account.email, A.account.password, { next: "/trash", timeout: UI_MS });
  await other.page.getByText("Your Trash is empty.", { exact: true }).waitFor({ timeout: UI_MS });

  ctx.step("the superadmin's Trash page says Built in beside each one's kind, in words");
  const desk = await ctx.users.user({ name: "superadmin" });
  await desk.signInUi(superAccount.email, superAccount.password, { next: "/trash", timeout: UI_MS });
  for (const [title, says] of [[titles.template, "Template · Built in"], [titles.root, "Folder in Templates · Built in, with everything in it"]]) {
    const r = await rowSays(desk, title);
    assert.ok(r.text.startsWith(says), `the row for ${title} starts with "${says}", got ${JSON.stringify(r.text)}`);
    assert.deepEqual({ shown: r.shown, whole: r.whole, hiddenFromReaders: r.hiddenFromReaders }, { shown: true, whole: true, hiddenFromReaders: false }, `${title}'s caption is on screen, whole and read`);
    assert.ok(r.aria.includes("Built in"), `the accessibility tree reads "Built in" for ${title}: ${r.aria}`);
  }
  await shotIfKept(desk, "a39-builtin-desktop.png");

  ctx.step("the superadmin restores the Built in folder, then the template, from the browser");
  for (const title of [titles.root, titles.template]) {
    const since = desk.toastMark();
    await trashRow(desk, title).getByRole("button", { name: "Restore" }).click();
    await desk.waitForToast(restored(title), { since, timeout: UI_MS });
    await trashRow(desk, title).waitFor({ state: "detached", timeout: UI_MS });
  }
  const [r, t] = [(await root.get()).data(), (await db.collection("docs").doc(T.docId).get()).data()];
  assert.deepEqual([r.trashed ?? null, t.trashed ?? null, t.folderId], [null, null, root.id], "both are back, the template in its Built in folder");
  const after = byId(await om.ok("list_trash", {}));
  assert.deepEqual([after[T.docId] ?? null, after[root.id] ?? null], [null, null], "and out of the owner's Trash too");
  for (const u of [other, desk]) assert.deepEqual(u.log.errors.map((e) => e.message), [], `${u.name}: uncaught page errors`);
});
