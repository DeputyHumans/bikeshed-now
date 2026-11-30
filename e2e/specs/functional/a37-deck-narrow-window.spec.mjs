// SPDX-License-Identifier: Apache-2.0
// A37 A built-in deck in a narrow window keeps its navigator: the rail, the overview, paging keys and present mode's slide-by-slide movement (SPEC §6d).

/**
 * The built-in decks size each slide 16:9 and as wide as the frame lets it
 * be, so in a window narrower than that shape each slide is about half a
 * viewport tall. A deck is paged when its slides are about a viewport tall
 * (`isPaged`) or, failing that, when most of them share one landscape shape
 * and span the frame's width (`isLetterboxed`, app/src/viewer/deck.ts).
 * Before that second rule, at 864 × 1000 and 900 × 1000, the built-in deck
 * was read as prose: no rail, no overview, and present mode scrolled.
 *
 * The owner makes a document from the built-in pitch deck through MCP and
 * opens it in a window of each size:
 *
 *   A37.1  864 × 1000 and A37.2  900 × 1000: the toolbar has Slides and All
 *          slides, the rail lists every slide with the first current, and
 *          All slides opens an overview of every slide. ArrowRight on the
 *          page moves exactly one slide (the rail's current, and the frame
 *          scrolled to that slide's top), twice. Present then shows "1 / N"
 *          and each ArrowRight moves the counter on by one and the frame to
 *          the top of exactly that slide, not a screen's scroll. The first
 *          ArrowRight follows Present at once, while entering present mode
 *          still resizes the frame (the present style, then fullscreen)
 *
 * A stack where the pitch deck is not public SKIPs both cases, with the
 * reason.
 *
 * Negative controls, each a build of the app served to the page in place of
 * the stack's own, seen red: isLetterboxed returning false fails at the
 * first assertion at both sizes (no rail, no Slides); the viewer from before
 * 0781556b, which read the slide from the scroll on a resize, fails the
 * first ArrowRight in present mode at both sizes (the counter and the frame
 * back on slide 1), 6 of 6 runs, where the fixed viewer passed 10 of 10.
 */

import assert from "node:assert/strict";
import { after } from "node:test";
import { currentTarget, precondition, scenario, untilLanded } from "../../lib/test.mjs";
import { cast, rand4, runTag } from "../../lib/accounts.mjs";
import { mintToken, openSession } from "../../lib/session.mjs";
import { ledgerDoc } from "../../lib/seed.mjs";
import { closeAdmin } from "../../lib/admin.mjs";
import { eventually } from "../../lib/assert.mjs";
import { measure } from "../../lib/evidence.mjs";

const target = currentTarget();
after(() => (target ? closeAdmin(target) : undefined));

const SECOND = 1000;
const CASE_MS = 300 * SECOND;
export const E2E_FILE_TIMEOUT_MS = 2 * CASE_MS;
const UI_MS = 90 * SECOND;
const LOCAL = { tiers: ["local"], timeoutMs: CASE_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true };

/** The built-in pitch deck (content/templates/pitch-and-present/fundraising/pitch-deck): twelve `section.slide`. */
const DECK = "template-pitch-deck";
const SLIDE = "section.slide";
/** How far the frame's scroll may sit from a slide's top and still be at it: a pixel's rounding. */
const AT_SLIDE_PX = 2;

/** The navigator as the parent page draws it (as a16-decks reads it). */
function viewerState(u) {
  return u.page.evaluate(() => {
    const thumbs = Array.from(document.querySelectorAll(".slide-rail .slide-thumb"));
    const items = Array.from(document.querySelectorAll(".slide-overview .slide-overview-item"));
    const btn = (label) => document.querySelector(`.viewer-toolbar button[aria-label="${label}"]`);
    return {
      rail: thumbs.length,
      current: thumbs.findIndex((b) => b.getAttribute("aria-current") === "true"),
      slidesButton: Boolean(btn("Slides")),
      allSlidesButton: Boolean(btn("All slides")),
      presentButton: Boolean(btn("Present")),
      overview: items.length,
      presenting: document.body.classList.contains("is-presenting"),
      counter: document.querySelector(".present-counter")?.textContent ?? null,
    };
  });
}

/** Where the frame is: its scroll, its height, and each slide's top. */
async function frameState(u) {
  const f = await u.frame();
  return f.evaluate((sel) => ({
    y: Math.round(window.scrollY),
    innerHeight: window.innerHeight,
    innerWidth: window.innerWidth,
    tops: Array.from(document.querySelectorAll(sel)).map((el) => Math.round(el.getBoundingClientRect().top + window.scrollY)),
    heights: Array.from(document.querySelectorAll(sel)).map((el) => Math.round(el.getBoundingClientRect().height)),
  }), SLIDE);
}

/** The parent page holds the focus, so the viewer's own keys hear the arrows. */
async function focusParent(u) {
  await u.page.evaluate(() => {
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    window.focus();
  });
  await eventually(() => u.page.evaluate(() => document.activeElement === document.body && document.hasFocus()), { timeout: 5 * SECOND, message: "the parent page holds the focus" });
}

/**
 * Until the frame's scroll holds at slide `want`'s top: {index, y}. One that
 * never gets there is read once more and returned as it is, so the
 * assertion names where the frame went instead.
 */
async function settledAt(u, want, what) {
  const read = async () => {
    const s = await frameState(u);
    return { index: s.tops.findIndex((t) => Math.abs(t - s.y) <= AT_SLIDE_PX), y: s.y };
  };
  try {
    return await eventually(async () => {
      const at = await read();
      return at.index === want ? at : false;
    }, { timeout: 10 * SECOND, interval: 100, stableSamples: 3, message: `${what}: the frame at slide ${want + 1}` });
  } catch {
    return read();
  }
}

async function deckDocument(ctx) {
  const [acct] = await cast(target, ["owner"], { notifications: false });
  const { out: s } = await untilLanded(ctx, "POST /session (owner)", () => openSession(target, acct, { timeoutMs: 150 * SECOND, cutoffError: true }), null);
  const { token } = await mintToken(s, { name: "e2e a37 owner", channel: "mcp" });
  const mcp = ctx.mcp({ token, actor: "owner-mcp", cutoffError: true });
  await mcp.initialize();
  const r = await mcp.call("publish_document", { title: `A37 Seed round ${runTag(target.runId)}-${rand4()}`, template: DECK });
  if (!r.isError && r.json?.docId) ledgerDoc(target, { docId: r.json.docId, via: "mcp", ownerEmail: acct.email, actor: "owner-mcp", versionId: r.json.versionId ?? null });
  precondition(!r.isError && r.json?.docId, `publish_document from ${DECK}: ${r.text}`);
  return { acct, id: r.json.docId };
}

/** SKIP the case when the built-in deck is not public on this stack (stack up --review publishes the catalogue); true when skipped. */
async function noBuiltIn(ctx, id) {
  const r = await ctx.http({ actor: "anon", timeoutMs: 120 * SECOND }).get("/template", { query: { space: "templates" } });
  if (r.status === 200 && (r.json?.builtIn ?? []).some((i) => i.id === id)) return false;
  ctx.t.skip(`the built-in ${id} is not public on this stack: the catalogue is published by stack up --review, or scripts/publish-catalogue.mjs --public`);
  return true;
}

async function narrowDeck(ctx, width, height) {
  if (await noBuiltIn(ctx, DECK)) return;
  const doc = await deckDocument(ctx);
  const u = await ctx.users.user({ name: `owner-${width}`, device: { width, height } });
  await u.signInUi(doc.acct.email, doc.acct.password, { next: `/d/${doc.id}`, timeout: UI_MS });
  await u.waitForFrame({ timeout: UI_MS });
  const f = await frameState(u);
  precondition(f.tops.length >= 8, `the deck has its slides in the frame: ${f.tops.length}`);
  const n = f.tops.length;

  ctx.step(`${width} × ${height}: the frame is ${f.innerWidth} × ${f.innerHeight}, slides ${f.heights.slice(0, 3).join(", ")}… px tall`);
  const v = await eventually(async () => {
    const s = await viewerState(u);
    return s.rail > 0 ? s : false;
  }, { timeout: 15 * SECOND, interval: 200, message: `${width} × ${height}: the slide rail` }).catch(async () => viewerState(u));
  measure(ctx, "deck-narrow", { window: `${width}x${height}`, frame: `${f.innerWidth}x${f.innerHeight}`, slideHeight: f.heights[1], rail: v.rail, slidesButton: v.slidesButton, allSlidesButton: v.allSlidesButton, presentButton: v.presentButton });
  assert.deepEqual(
    { slides: v.slidesButton, allSlides: v.allSlidesButton, rail: v.rail, current: v.current },
    { slides: true, allSlides: true, rail: n, current: 0 },
    `${width} × ${height}: the deck's navigator (frame ${f.innerWidth} × ${f.innerHeight}, a slide ${f.heights[1]} px tall)`,
  );

  ctx.step("All slides: the overview lists every slide; Escape closes it");
  await u.page.locator('.viewer-toolbar button[aria-label="All slides"]').click();
  const o = await eventually(async () => {
    const s = await viewerState(u);
    return s.overview > 0 ? s : false;
  }, { timeout: 10 * SECOND, message: "the overview opened" });
  assert.equal(o.overview, n, "the overview lists every slide");
  await u.page.keyboard.press("Escape");
  await eventually(async () => (await viewerState(u)).overview === 0, { timeout: 10 * SECOND, message: "the overview closed" });

  ctx.step("ArrowRight on the page moves exactly one slide, twice");
  await focusParent(u);
  for (const want of [1, 2]) {
    await u.page.keyboard.press("ArrowRight");
    const rail = await eventually(async () => {
      const s = await viewerState(u);
      return s.current === want ? s : false;
    }, { timeout: 10 * SECOND, message: `the rail marks slide ${want + 1}` });
    const at = await settledAt(u, want, `ArrowRight to slide ${want + 1}`);
    assert.deepEqual({ rail: rail.current, frame: at.index }, { rail: want, frame: want }, `ArrowRight moved one slide to slide ${want + 1} (frame at y ${at.y})`);
  }

  ctx.step("Present: the counter starts at the first slide, and each ArrowRight pages exactly one slide");
  await u.page.keyboard.press("Home");
  await eventually(async () => (await viewerState(u)).current === 0, { timeout: 10 * SECOND, message: "Home went back to the first slide" });
  await u.page.getByRole("button", { name: "Present", exact: true }).click();
  const p = await eventually(async () => {
    const s = await viewerState(u);
    return s.presenting ? s : false;
  }, { timeout: 10 * SECOND, message: "presenting" });
  assert.equal(p.counter, `1 / ${n}`, "the counter starts at the first slide");
  // The first ArrowRight follows Present at once, while the frame is still
  // being resized from the present style to fullscreen: a slide read from the
  // scroll on that resize went back a slide (0781556b).
  for (const want of [2, 3]) {
    await u.page.keyboard.press("ArrowRight");
    const at = await settledAt(u, want - 1, `presenting, slide ${want}`);
    const c = (await viewerState(u)).counter;
    assert.deepEqual({ counter: c, frame: at.index }, { counter: `${want} / ${n}`, frame: want - 1 }, `presenting: ArrowRight paged to slide ${want} (frame at y ${at.y})`);
  }
  const presented = await frameState(u);
  measure(ctx, "deck-narrow", { window: `${width}x${height}`, presentingFrame: `${presented.innerWidth}x${presented.innerHeight}`, presentingSlideHeight: presented.heights[1], ok: true });
  await u.page.locator(".present-exit").click();
  assert.deepEqual(u.log.errors.map((e) => e.message), [], "no uncaught page errors");
}

scenario("A37.1 at 864 × 1000 a built-in deck has its rail and overview, ArrowRight moves one slide, and Present pages slide by slide", LOCAL, (ctx) => narrowDeck(ctx, 864, 1000));

scenario("A37.2 at 900 × 1000 a built-in deck has its rail and overview, ArrowRight moves one slide, and Present pages slide by slide", LOCAL, (ctx) => narrowDeck(ctx, 900, 1000));
