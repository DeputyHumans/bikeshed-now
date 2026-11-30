// SPDX-License-Identifier: Apache-2.0
// A40 Speaker notes: shown under their slides, hidden for the tab from ⋮, never while presenting, always while editing, and nothing of ours in the document (SPEC §6d).

/**
 * Cases:
 *   A40.1  a deck's notes, the deck kit's after a slide and another tool's
 *          inside one, show; Hide speaker notes in ⋮ hides both, puts no node
 *          in the document, and leaves the reader on their slide; Show brings
 *          them back.
 *   A40.2  presenting hides them, whatever the switch says, and they come
 *          back after.
 *   A40.3  hidden, they show again in the editor, where they are edited, and
 *          hide again after it.
 *   A40.4  a document with no notes has no entry for them.
 *
 * Run on a stack built from before the switch (86281fde), A40.1 and A40.3
 * fail for want of the menu entry, A40.2 because presenting showed the notes,
 * and A40.4 passes.
 */

import assert from "node:assert/strict";
import { currentTarget, precondition, scenario } from "../../lib/test.mjs";
import { cast, rand4, runTag } from "../../lib/accounts.mjs";
import { openSession } from "../../lib/session.mjs";
import { publishZip } from "../../lib/seed.mjs";
import { eventually } from "../../lib/assert.mjs";

const target = currentTarget();
const CASE_MS = 240_000;
export const E2E_FILE_TIMEOUT_MS = 6 * CASE_MS;
const ON_STACK = Object.freeze({ inconclusiveOnRequestStall: true, inconclusiveOnHttpStall: true });
const UI_MS = 20_000;

const SLIDES = 5;
const slide = (n) =>
  `<section class="slide" id="slide-${n}" data-title="Slide ${n}"><div class="stage"><h2>Slide ${n} heading</h2><p id="p-${n}">Words on slide ${n}.</p>` +
  (n === 2 ? `<aside class="notes" id="inside-2"><p>Inside slide 2, as another tool writes them.</p></aside>` : "") +
  `</div></section>\n<aside class="speaker-notes" id="notes-${n}"><p>Notes for slide ${n}: say the number slowly.</p></aside>`;

const DECK = {
  "index.html": `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Notes deck</title><link rel="stylesheet" href="style.css"></head>
<body><main class="deck">${Array.from({ length: SLIDES }, (_, i) => slide(i + 1)).join("\n")}</main></body></html>`,
  "style.css": `*{box-sizing:border-box}html,body{margin:0;font:20px/1.5 sans-serif}
.slide{display:grid;place-items:center;margin:0 auto 1rem}
.stage{width:60rem;height:30rem;display:grid;align-content:center;gap:1rem;padding:2rem;background:#fff;color:#111}
.speaker-notes{width:60rem;margin:0 auto 1rem;padding:1rem;border-left:3px solid #999;background:#f4f4f4}
@media print{.speaker-notes{display:none}}`,
};

/** The owner, signed in through the UI, on a deck with notes. */
async function notesWorld(ctx, files = DECK) {
  const [account] = await cast(target, ["owner"], { notifications: false });
  const owner = await openSession(target, account);
  const up = await publishZip(owner.http, files, { title: `A40 ${runTag(target.runId)}-${rand4()}`, name: "a40-notes" });
  precondition(up.status === 200, `published the deck: ${up.status} ${JSON.stringify(up.json)?.slice(0, 200)}`);
  const u = await ctx.users.user({ name: "owner" });
  const s = await u.signInUi(account.email, account.password);
  precondition(s.status === "ok", "the owner signed in");
  await u.open(up.docId);
  return { docId: up.docId, u };
}

/** How each note is drawn in u's frame, and what of ours the frame's document holds. */
async function notesState(u) {
  return (await u.frame()).evaluate(() => {
    const shown = (sel) => Array.from(document.querySelectorAll(sel)).map((el) => getComputedStyle(el).display !== "none");
    return {
      after: shown(".speaker-notes"),
      inside: shown("aside.notes"),
      ours: Array.from(document.querySelectorAll("[data-bshd]")).map((el) => el.getAttribute("data-bshd")),
      adopted: (document.adoptedStyleSheets ?? []).length,
    };
  });
}

const allShown = (s) => s.after.length === 5 && s.after.every(Boolean) && s.inside.length === 1 && s.inside.every(Boolean);
const noneShown = (s) => s.after.length === 5 && s.after.every((v) => !v) && s.inside.length === 1 && s.inside.every((v) => !v);

/** The slide whose top is nearest the top of the frame's viewport. */
async function slideAtTop(u) {
  return (await u.frame()).evaluate(() => {
    let best = null;
    for (const el of document.querySelectorAll("section.slide")) {
      const d = Math.abs(el.getBoundingClientRect().top);
      if (!best || d < best.d) best = { id: el.id, d };
    }
    return best?.id ?? null;
  });
}

async function menuItem(u, name) {
  await u.page.getByRole("button", { name: "More actions" }).click();
  return u.page.getByRole("menuitem", { name, exact: true });
}

scenario("A40.1 a deck's notes show, Hide speaker notes hides both kinds with no node in the document and keeps the reader on their slide, and Show brings them back", { tiers: ["local"], timeoutMs: CASE_MS, ...ON_STACK }, async (ctx) => {
  const { u } = await notesWorld(ctx);
  await eventually(async () => allShown(await notesState(u)), { timeout: UI_MS, message: "every note shows to begin with" });

  ctx.step("on slide 3, hide them from ⋮");
  await (await u.frame()).evaluate(() => document.getElementById("slide-3").scrollIntoView({ block: "start" }));
  await eventually(async () => (await slideAtTop(u)) === "slide-3", { timeout: UI_MS, message: "slide 3 is at the top" });
  await (await menuItem(u, "Hide speaker notes")).click();
  await eventually(async () => noneShown(await notesState(u)), { timeout: UI_MS, message: "both kinds of note are hidden" });
  const hidden = await notesState(u);
  ctx.step(`marked nodes in the frame while reading: ${hidden.ours.join(", ") || "none"}`);
  assert.ok(!hidden.ours.includes("notes-style"), "the notes rule put no node in the document: it is an adopted stylesheet");
  assert.ok(hidden.adopted >= 1, "an adopted stylesheet hides them");
  await eventually(async () => (await slideAtTop(u)) === "slide-3", { timeout: UI_MS, message: "the reader is still on slide 3" });

  ctx.step("show them again");
  await (await menuItem(u, "Show speaker notes")).click();
  await eventually(async () => allShown(await notesState(u)), { timeout: UI_MS, message: "every note shows again" });
});

scenario("A40.2 presenting hides the notes, whatever the switch says, and they come back after", { tiers: ["local"], timeoutMs: CASE_MS, ...ON_STACK }, async (ctx) => {
  const { u } = await notesWorld(ctx);
  await eventually(async () => allShown(await notesState(u)), { timeout: UI_MS, message: "every note shows" });
  await u.page.getByRole("button", { name: "Present", exact: true }).click();
  await eventually(async () => noneShown(await notesState(u)), { timeout: UI_MS, message: "presenting: no note shows" });
  await u.page.locator(".present-exit").click();
  await eventually(async () => allShown(await notesState(u)), { timeout: UI_MS, message: "after presenting: every note shows" });
});

scenario("A40.3 hidden notes show again in the editor, with nothing of ours in it, and hide again after", { tiers: ["local"], timeoutMs: CASE_MS, ...ON_STACK }, async (ctx) => {
  const { u } = await notesWorld(ctx);
  await (await menuItem(u, "Hide speaker notes")).click();
  await eventually(async () => noneShown(await notesState(u)), { timeout: UI_MS, message: "hidden" });
  await u.enterEdit();
  await eventually(async () => allShown(await notesState(u)), { timeout: UI_MS, message: "editing: every note shows, to be edited" });
  const editing = await notesState(u);
  assert.deepEqual(editing.ours, [], "the editor's document holds nothing of ours");
  await u.done();
  await eventually(async () => noneShown(await notesState(u)), { timeout: UI_MS, message: "after editing: hidden again, as the tab chose" });
  // Leave the tab as the next case expects it.
  await (await menuItem(u, "Show speaker notes")).click();
});

scenario("A40.4 a document with no notes has no entry for them", { tiers: ["local"], timeoutMs: CASE_MS, ...ON_STACK }, async (ctx) => {
  const plain = { "index.html": `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>No notes</title></head><body><section id="one"><h2>One</h2><p>Words.</p></section></body></html>` };
  const { u } = await notesWorld(ctx, plain);
  await u.page.getByRole("button", { name: "More actions" }).click();
  await u.page.getByRole("menuitem", { name: "Hide comments and cursors", exact: true }).waitFor({ timeout: UI_MS });
  assert.equal(await u.page.getByRole("menuitem", { name: /speaker notes/i }).count(), 0, "no speaker notes entry");
});
