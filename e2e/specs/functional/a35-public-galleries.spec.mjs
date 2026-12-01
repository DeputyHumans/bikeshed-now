// SPDX-License-Identifier: Apache-2.0
// A35 The public galleries, signed out: /templates and /designs list Built in, a design's page opens, crawlers are let in and told what is there, and a phone never scrolls sideways (SPEC §2, §17, §26).

/**
 * On a stack whose catalogue is published and public (a review stack's
 * seed does that; scripts/publish-catalogue.mjs --public on a deployment),
 * each case in a fresh signed-out context:
 *
 *   A35.1  /templates and /designs each draw one card per public built-in of
 *          their kind, by title, the number on "All" the same, as signed-out
 *          GET /template lists them; /d/<a built-in design> opens signed out
 *          on its page (no "Not here"), with Use this design system
 *   A35.2  robots.txt lets every crawler read /templates, /designs and a
 *          built-in's /d/<id> (its one `User-agent: *` group, longest match
 *          winning and Allow winning a tie), and /sitemap.xml lists
 *          /templates, /designs and every public built-in
 *   A35.3  the shell served to a client that runs no script holds, for each
 *          gallery, its heading and one line per built-in naming its title
 *          and its address (ADR 0028), and the app replaces it on mount
 *   A35.4  at 390 × 844 with touch, neither gallery is wider than the
 *          phone, and an attempt to scroll it sideways leaves it where it
 *          was. Measured against the phone's 390 px, never innerWidth: a
 *          mobile browser widens its layout viewport to fit a page wider than
 *          the phone and zooms out, so innerWidth grows with the fault
 *   A35.5  at 390 × 844 with touch, every folder chip shows its whole name
 *          and count and the row scrolls instead: the coarse pointer's 44 px
 *          floor had let a chip in a row that does not wrap shrink to 44 px
 *
 * A stack without a public catalogue SKIPs every case, with the reason.
 *
 * Negative controls, each a copy of this spec with a bug planted, run
 * attached with --spec-file and seen red: the page given every built-in but
 * the last design (A35.1); robots.txt disallowing /designs, and the sitemap
 * without /designs (A35.2); the shell's first line gone (A35.3); a gallery
 * grid wider than the phone (A35.4). A35.5 failed on the product before
 * `flex: none` on the chips, and passed with it injected.
 */

import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { answered, currentTarget, precondition, scenario } from "../../lib/test.mjs";
import { eventually } from "../../lib/assert.mjs";
import { measure } from "../../lib/evidence.mjs";

const target = currentTarget();

const SECOND = 1000;
const CASE_MS = 240 * SECOND;
export const E2E_FILE_TIMEOUT_MS = 4 * CASE_MS;
const LOCAL = { tiers: ["local"], timeoutMs: CASE_MS, inconclusiveOnRequestStall: true, inconclusiveOnCaseTimeout: true };
const UI_MS = 90 * SECOND;
const PHONE = { width: 390, height: 844, touch: true };

const GALLERIES = [
  { path: "/templates", space: "templates", kind: "template", heading: "Templates" },
  { path: "/designs", space: "designs", kind: "design", heading: "Design systems" },
];
/** app/src/components/NotHere.tsx. */
const NOT_HERE = "Not here";

/**
 * SKIP the case on a stack whose catalogue was never published and made
 * public (a review stack's seed does both); true when it was skipped.
 */
async function noCatalogue(ctx) {
  const r = await ctx.http({ actor: "anon", timeoutMs: 120 * SECOND }).get("/template");
  if (r.status === 200 && (r.json?.builtIn ?? []).some((i) => i.kind === "design") && r.json.builtIn.some((i) => i.kind === "template")) return false;
  ctx.t.skip("no public built-ins on this stack: the catalogue is published by stack up --review, or scripts/publish-catalogue.mjs --public");
  return true;
}

/** The signed-out catalogue of one space, as anyone gets it: its built-ins of that kind. */
async function builtIns(ctx, g) {
  const anon = ctx.http({ actor: "anon", cutoffError: true, timeoutMs: 120 * SECOND });
  const r = answered(await anon.get("/template", { query: { space: g.space } }), `GET /template?space=${g.space}`);
  precondition(r.status === 200 && Array.isArray(r.json?.builtIn), `GET /template?space=${g.space}: ${r.status}`);
  const items = r.json.builtIn.filter((i) => i.kind === g.kind);
  precondition(items.length > 0, `the stack has public built-in ${g.space} (a review stack's seed publishes them)`);
  return items;
}

/** Plain HTML text back to characters: the five entities the shell writes. */
const unescape = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

/** The cards a gallery draws, once their number has held: their titles. */
async function drawnCards(u, want) {
  return eventually(async () => {
    const titles = await u.page.locator(".gallery-grid .gallery-card .gallery-card-title").allInnerTexts();
    if (titles.length < want) return false;
    return titles.map((t) => t.trim());
  }, { timeout: UI_MS, stableSamples: 3, interval: 200, message: `the gallery draws ${want} cards` });
}

/**
 * robots.txt read as a crawler reads it: the group for every bot, each rule
 * a path prefix with `*` for any run and `$` for the end, the longest match
 * deciding and Allow winning a tie. Returns a function of a path.
 */
function robotsFor(text) {
  const rules = [];
  let inStar = false;
  for (const raw of text.split("\n")) {
    const line = raw.replace(/#.*/, "").trim();
    const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line);
    if (!m) continue;
    const key = m[1].toLowerCase();
    if (key === "user-agent") inStar = m[2].trim() === "*";
    else if (inStar && (key === "allow" || key === "disallow") && m[2].trim()) rules.push({ allow: key === "allow", path: m[2].trim() });
  }
  const re = (p) => new RegExp(`^${p.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$|\$$/, "$")}`);
  return (path) => {
    const hits = rules.filter((r) => re(r.path).test(path)).sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow));
    return { allowed: hits.length === 0 || hits[0].allow, rule: hits[0] ?? null };
  };
}

// --- A35.1 ----------------------------------------------------------------------

scenario("A35.1 signed out, /templates and /designs each draw a card for every public built-in of their kind, and a built-in design's page opens with Use this design system", LOCAL, async (ctx) => {
  if (await noCatalogue(ctx)) return;
  const v = await ctx.users.user({ name: "visitor" });
  for (const g of GALLERIES) {
    const items = await builtIns(ctx, g);
    ctx.step(`${g.path}: ${items.length} public built-in ${g.space} listed signed out`);
    await v.goto(g.path);
    precondition(!(await v.sessionCookie()), "the visitor is signed out");
    await v.page.getByRole("heading", { level: 1, name: g.heading, exact: true }).waitFor({ timeout: UI_MS });
    const titles = await drawnCards(v, items.length);
    measure(ctx, "public-galleries", { gallery: g.path, listed: items.length, drawn: titles.length });
    assert.deepEqual([...titles].sort(), items.map((i) => i.title).sort(), `${g.path} draws exactly the public built-ins`);
    const all = (await v.page.locator(".gallery-filters").first().getByRole("button").first().innerText()).replace(/\s+/g, " ").trim();
    assert.equal(all, `All ${items.length}`, `${g.path}: the All chip counts them`);
  }

  const designs = await builtIns(ctx, GALLERIES[1]);
  const pick = designs.find((d) => /^design-/.test(d.id)) ?? designs[0];
  ctx.step(`/d/${pick.id} (${pick.title}) opens signed out`);
  await v.goto(`/d/${pick.id}`);
  await v.waitForFrame({ timeout: UI_MS });
  const h1 = (await v.page.locator("main h1").first().innerText({ timeout: 2_000 }).catch(() => "")).trim();
  assert.notEqual(h1, NOT_HERE, `the design's page is not "Not here"`);
  const frameText = await (await v.frame()).evaluate(() => document.body?.innerText ?? "");
  assert.ok(frameText.length > 0, "the design's page shows something");
  await v.page.getByRole("button", { name: "Use this design system" }).first().waitFor({ state: "visible", timeout: UI_MS });
  assert.deepEqual(v.log.errors.map((e) => e.message), [], "no uncaught page errors");
});

// --- A35.2 ----------------------------------------------------------------------

scenario("A35.2 robots.txt lets every crawler read /templates, /designs and the built-ins' pages, and the sitemap lists /templates, /designs and every public built-in", LOCAL, async (ctx) => {
  if (await noCatalogue(ctx)) return;
  const anon = ctx.http({ actor: "crawler", cutoffError: true, timeoutMs: 120 * SECOND });
  const robots = answered(await anon.get("/robots.txt"), "GET /robots.txt");
  precondition(robots.status === 200, `GET /robots.txt: ${robots.status}`);
  ctx.ev.text("robots.txt", robots.text);
  const may = robotsFor(robots.text);
  const items = [...(await builtIns(ctx, GALLERIES[0])), ...(await builtIns(ctx, GALLERIES[1]))];
  const paths = ["/templates", "/designs", ...items.map((i) => `/d/${i.id}`)];
  const refused = paths.map((p) => ({ p, ...may(p) })).filter((r) => !r.allowed);
  assert.deepEqual(refused, [], "robots.txt disallows a public gallery page");
  assert.equal(may("/signup").allowed, false, "the reading of robots.txt is live: /signup is disallowed (its control)");

  const map = answered(await anon.get("/sitemap.xml"), "GET /sitemap.xml");
  precondition(map.status === 200, `GET /sitemap.xml: ${map.status}`);
  const locs = new Set([...map.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => unescape(m[1])));
  const missing = ["/templates", "/designs", ...items.map((i) => `/d/${i.id}`)].filter((p) => !locs.has(`${target.origin}${p}`));
  measure(ctx, "public-galleries", { sitemap: locs.size, builtIns: items.length, missing: missing.length });
  assert.deepEqual(missing, [], "the sitemap lists the galleries and every public built-in");
});

// --- A35.3 ----------------------------------------------------------------------

scenario("A35.3 the shell a crawler that runs no script reads holds each gallery's heading and one line per built-in naming its title and address, and the app replaces it on mount", LOCAL, async (ctx) => {
  if (await noCatalogue(ctx)) return;
  const anon = ctx.http({ actor: "crawler", cutoffError: true, timeoutMs: 120 * SECOND });
  const v = await ctx.users.user({ name: "visitor" });
  for (const g of GALLERIES) {
    const items = await builtIns(ctx, g);
    const r = answered(await anon.get(g.path, { headers: { accept: "text/html" } }), `GET ${g.path}`);
    precondition(r.status === 200 && /text\/html/.test(String(r.headers.get("content-type"))), `GET ${g.path}: ${r.status}`);
    const block = /<div class="crawler-text">([\s\S]*?)<\/div>/.exec(r.text);
    assert.ok(block, `${g.path}: the shell holds crawler text`);
    const h1 = /<h1>([\s\S]*?)<\/h1>/.exec(block[1])?.[1];
    const lines = [...block[1].matchAll(/<p>([\s\S]*?)<\/p>/g)].map((m) => unescape(m[1]));
    ctx.ev.json(`shell-${g.space}`, { h1, lines });
    measure(ctx, "public-galleries", { shell: g.path, lines: lines.length, builtIns: items.length });
    assert.equal(h1, g.heading, `${g.path}: the shell's heading`);
    const unnamed = items.filter((i) => !lines.some((l) => l.startsWith(i.title) && l.endsWith(`${target.origin}/d/${i.id}`)));
    assert.deepEqual(unnamed.map((i) => i.id), [], `${g.path}: every built-in has a line naming its title and address`);
    assert.equal(lines.length, items.length, `${g.path}: one line per built-in`);

    await v.goto(g.path);
    await v.page.locator(".gallery-grid .gallery-card").first().waitFor({ state: "visible", timeout: UI_MS });
    const shown = await v.page.locator(".crawler-text").evaluateAll((els) => els.filter((e) => e.getClientRects().length > 0).length);
    assert.equal(shown, 0, `${g.path}: the crawler's words are not on a person's screen`);
  }
});

// --- A35.4 ----------------------------------------------------------------------

scenario("A35.4 at 390 × 844, neither gallery is wider than the phone or moves when scrolled sideways", LOCAL, async (ctx) => {
  if (await noCatalogue(ctx)) return;
  const p = await ctx.users.user({ name: "phone", device: PHONE });
  for (const g of GALLERIES) {
    const items = await builtIns(ctx, g);
    await p.goto(g.path);
    await drawnCards(p, items.length);
    // Every card drawn and every lazy image asked for: scroll to the end and back.
    await p.page.evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += 600) {
        window.scrollTo(0, y);
        await new Promise((r) => requestAnimationFrame(() => r()));
      }
      window.scrollTo(0, 0);
    });
    const m = await p.page.evaluate((phoneWidth) => {
      const root = document.documentElement;
      const before = window.scrollX;
      window.scrollTo(400, window.scrollY);
      const after = window.scrollX;
      window.scrollTo(0, window.scrollY);
      const wide = Array.from(document.querySelectorAll("body *"))
        .map((el) => ({ el, r: el.getBoundingClientRect() }))
        .filter(({ el, r }) => r.width > 0 && r.right > phoneWidth + 1 && !el.closest(".gallery-filters"))
        .slice(0, 10)
        .map(({ el, r }) => `${el.tagName.toLowerCase()}.${String(el.className).split(" ").join(".")} right=${Math.round(r.right)}`);
      return { innerWidth: window.innerWidth, scrollWidth: root.scrollWidth, bodyScrollWidth: document.body.scrollWidth, before, after, wide };
    }, PHONE.width);
    const shot = await p.page.screenshot({ fullPage: false });
    writeFileSync(join(ctx.ev.ensureDir(), `phone-${g.space}.png`), shot);
    ctx.ev.json(`phone-${g.space}`, m);
    measure(ctx, "public-galleries", { phone: g.path, ...m, wide: m.wide.length });
    // Against the phone's own width, never innerWidth: a mobile browser widens
    // its layout viewport to a page wider than the phone and zooms out, so a
    // page too wide reads as innerWidth = scrollWidth = its own width.
    assert.deepEqual(
      { layoutViewport: m.innerWidth, wider: m.scrollWidth > PHONE.width, bodyWider: m.bodyScrollWidth > PHONE.width, moved: m.after !== m.before },
      { layoutViewport: PHONE.width, wider: false, bodyWider: false, moved: false },
      `${g.path} at 390 px is wider than the phone: ${JSON.stringify(m)}`,
    );
  }
});

// --- A35.5 ----------------------------------------------------------------------

scenario("A35.5 at 390 × 844 with touch, every folder chip of both galleries shows its whole name and count, none overlapping the next: the row scrolls instead", LOCAL, async (ctx) => {
  if (await noCatalogue(ctx)) return;
  const p = await ctx.users.user({ name: "phone", device: PHONE });
  const found = {};
  for (const g of GALLERIES) {
    const items = await builtIns(ctx, g);
    await p.goto(g.path);
    await drawnCards(p, items.length);
    const chips = await p.page.locator(".gallery-filters").first().evaluate((row) => {
      const out = Array.from(row.querySelectorAll(".gallery-filter")).map((el) => {
        const r = el.getBoundingClientRect();
        return { text: el.textContent.replace(/\s+/g, " ").trim(), left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width), clientWidth: el.clientWidth, scrollWidth: el.scrollWidth };
      });
      return { rowScrollWidth: row.scrollWidth, rowClientWidth: row.clientWidth, chips: out };
    });
    const shot = await p.page.locator(".gallery-hero").screenshot();
    writeFileSync(join(ctx.ev.ensureDir(), `chips-${g.space}.png`), shot);
    ctx.ev.json(`chips-${g.space}`, chips);
    const spilled = chips.chips.filter((c) => c.scrollWidth > c.clientWidth + 1).map((c) => `${c.text} (${c.scrollWidth} in ${c.clientWidth})`);
    const overlapping = chips.chips.slice(1).flatMap((c, i) => (c.left < chips.chips[i].right - 1 ? [`${chips.chips[i].text} / ${c.text}`] : []));
    measure(ctx, "public-galleries", { chips: g.path, count: chips.chips.length, spilled: spilled.length, overlapping: overlapping.length, narrowest: Math.min(...chips.chips.map((c) => c.width)) });
    found[g.path] = { spilled, overlapping };
  }
  assert.deepEqual(
    found,
    Object.fromEntries(GALLERIES.map((g) => [g.path, { spilled: [], overlapping: [] }])),
    "at 390 px the folder chips are squeezed past their words",
  );
});
