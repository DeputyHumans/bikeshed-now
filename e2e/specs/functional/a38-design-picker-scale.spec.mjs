// SPDX-License-Identifier: Apache-2.0
// A38 The design picker at scale: five hundred synthetic designs, and how fast and in how few steps a person finds, previews and applies one (SPEC §25).

/**
 * A scale fixture, then measurements of Design… against it (SPEC §25):
 *
 *   A38.0  the fixture, made once per stack and found again after: a person
 *          at a fixed example.com address owns 350 synthetic designs, and a
 *          teammate keeps 150 more in a Designs folder shared with them.
 *          Each is generated from a permutation of tokens (hue, ground,
 *          type and stance, so every facet varies) and has a unique
 *          two-word name, published through MCP as an agent publishes one
 *   A38.1  speed, on a Markdown document of theirs wearing one of them,
 *          with six applied lately (Recent): Design… draws Suggested within
 *          300 ms of the click, its first preview within 600 ms; each
 *          keystroke in the search repaints the cards within 100 ms; a swap
 *          to a design not previewed yet, and back to one that was, within
 *          150 ms. Every number is recorded in `design-picker.jsonl`
 *          whatever the outcome; the case fails on any over its bound
 *   A38.2  a design among the last three applied (Suggested) applies in two
 *          interactions from opening: its card, then Use <title>
 *   A38.3  any design applies with the keyboard alone: its name typed into
 *          the search, then at most four keys (Enter picks the first card,
 *          an arrow moves, ⌘/Ctrl+Enter applies). Tried on own designs from
 *          the start, middle and end of the alphabet, on team designs, and
 *          on a built-in. A list the catalogue cuts at 50 is searched on the
 *          server too, so the case waits for the design to come (recording
 *          how long), and names any design the picker cannot show at all
 *   A38.4  at 390 × 844 the dialog is a sheet with no sideways scroll (the
 *          phone's own 390 px, never innerWidth), the current design's card
 *          and the primary button on screen, the button's centre its own
 *          (not covered), the source chips each showing their whole name,
 *          and the note toggle drawn over neither the search nor the facets
 *   A38.5  at 1280 × 800 where to look sits beside the cards, cards are on
 *          screen on opening, and the note toggle is drawn over neither the
 *          search nor the facets
 *
 * Screenshots at 1280 × 800 and 390 × 844 are kept as evidence.
 *
 * Negative controls, seen red: each keystroke made to block the page for
 * 150 ms (A38.1, 162 ms). Before b9af601a, A38.3 failed on the product: the
 * picker held 50 of the person's 350 and 50 of the team's 150, and searched
 * only those. Before 4a233c69 and 81ea16d8, A38.4 and A38.5 failed on the
 * product: the picker's two columns were set inside a container query on
 * the picker itself, which cannot style its own container, so the sources
 * stacked over the cards; injecting the same grid by a media query passed
 * A38.5.
 */

import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { after } from "node:test";
import { currentTarget, precondition, scenario, untilLanded } from "../../lib/test.mjs";
import { castFixed, rand4, reviewPassword, runTag } from "../../lib/accounts.mjs";
import { mintToken, openSession } from "../../lib/session.mjs";
import { ledgerDoc } from "../../lib/seed.mjs";
import { adminFor, closeAdmin } from "../../lib/admin.mjs";
import { eventually } from "../../lib/assert.mjs";
import { measure } from "../../lib/evidence.mjs";

const target = currentTarget();
after(() => (target ? closeAdmin(target) : undefined));

const SECOND = 1000;
const SEED_MS = 2400 * SECOND;
const CASE_MS = 600 * SECOND;
/** The seed's bound and each case's, one after another (the harness reads this as a number). */
export const E2E_FILE_TIMEOUT_MS = 4_800_000;
const UI_MS = 90 * SECOND;
const LOCAL = { tiers: ["local"], timeoutMs: CASE_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true };

/** The fixture's people: fixed, so a second run finds the first run's designs. */
const PERSON = "designs-scale@example.com";
const TEAMMATE = "designs-team@example.com";
const TEAM_FOLDER = "Scale fixture designs";
const OWN = 350;
const TEAM = 150;
/** The picker's bounds, in ms (SPEC §25): first paint of Suggested, a keystroke, a swap of the preview, the first preview. */
const BOUND = { open: 300, keystroke: 100, swap: 150, firstPreview: 600 };
/** Keys after the query, at most. */
const KEYS_MAX = 4;

// --- the fixture ----------------------------------------------------------------

const ADJ = ["Amber", "Basalt", "Cobalt", "Dune", "Ember", "Fjord", "Garnet", "Heron", "Indigo", "Juniper", "Kelp", "Lichen", "Marlin", "Nettle", "Ochre", "Pewter", "Quartz", "Russet", "Sorrel", "Tamarind", "Umber", "Vellum", "Willow", "Yarrow", "Zinnia"];
const NOUN = ["Atlas", "Bureau", "Canto", "Docket", "Ledger", "Folio", "Gazette", "Harbor", "Index", "Journal", "Kiosk", "Lantern", "Manifest", "Notebook", "Outpost", "Parlor", "Quarry", "Register", "Signal", "Transit"];
/** A primary per hue band, one for a light ground and one for a dark, each readable on its ground. */
const HUES = [
  ["red", "#B3261E", "#FF8A80"], ["orange", "#B45309", "#FDBA74"], ["yellow", "#8A6A00", "#FACC15"],
  ["green", "#2E7D32", "#86EFAC"], ["teal", "#0F766E", "#5EEAD4"], ["blue", "#1D4ED8", "#93C5FD"],
  ["violet", "#6D28D9", "#C4B5FD"], ["pink", "#BE185D", "#F9A8D4"], ["neutral", "#3F3F46", "#D4D4D8"],
];
const TYPES = [["serif", "Georgia, serif"], ["sans", "Inter, sans-serif"], ["mono", "IBM Plex Mono, monospace"]];
const STANCES = ["quiet", "marked", "bold"];

/** The i-th synthetic design: its name and DESIGN.md, a permutation of tokens. */
function synthetic(i) {
  const name = `${ADJ[i % ADJ.length]} ${NOUN[Math.floor(i / ADJ.length) % NOUN.length]}`;
  const [hue, onLight, onDark] = HUES[i % HUES.length];
  const dark = Math.floor(i / HUES.length) % 2 === 1;
  const [type, family] = TYPES[Math.floor(i / 18) % TYPES.length];
  const stance = STANCES[Math.floor(i / 54) % STANCES.length];
  const radius = [0, 4, 8, 16][Math.floor(i / 162) % 4];
  const content = `---
version: alpha
name: ${name}
description: A ${stance} ${hue} design on a ${dark ? "dark" : "light"} ground, set in ${type}; one of the picker's scale fixture.
colors:
  primary: "${dark ? onDark : onLight}"
  on-primary: "${dark ? "#111111" : "#FFFFFF"}"
  surface: "${dark ? "#14181F" : "#FFFFFF"}"
  on-surface: "${dark ? "#F2F4F7" : "#17202B"}"
typography:
  headline-lg:
    fontFamily: ${family}
    fontSize: 32px
    fontWeight: 700
    lineHeight: 1.2
  body-md:
    fontFamily: ${family}
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
rounded:
  sm: ${radius}px
spacing:
  md: 16px
---

## Overview

**Purpose.** For the example.com team's ${hue} ${type} letters and reports, number ${i + 1} of the scale fixture.

**Stance.** ${stance}, on a ${dark ? "dark" : "light"} ground.
`;
  return { i, name, content, facets: { ground: dark ? "dark" : "light", hue, type } };
}

async function sessionOf(ctx, acct) {
  const { out } = await untilLanded(ctx, `POST /session (${acct.role})`, () => openSession(target, acct, { timeoutMs: 150 * SECOND, cutoffError: true }), null);
  return out;
}

async function agentOf(ctx, s, actor) {
  const { token } = await mintToken(s, { name: `e2e a38 ${actor}`, channel: "mcp" });
  const mcp = ctx.mcp({ token, actor: `${actor}-mcp`, cutoffError: true, timeoutMs: 150 * SECOND });
  await mcp.initialize();
  return mcp;
}

/** The fixture's two people, signed in, each with an agent. */
async function people(ctx) {
  const password = reviewPassword();
  const person = await castFixed(target, { role: "picker", email: PERSON, password }, { notifications: false });
  const mate = await castFixed(target, { role: "teammate", email: TEAMMATE, password }, { notifications: false });
  const ps = await sessionOf(ctx, person);
  const ms = await sessionOf(ctx, mate);
  return { person, mate, ps, ms, pm: await agentOf(ctx, ps, "picker"), mm: await agentOf(ctx, ms, "teammate") };
}

/** The titles of the designs `email` owns, and the team folder's id if it exists. */
async function existing(email) {
  const db = adminFor(target).db;
  const snap = await db.collection("docs").where("ownerEmail", "==", email).where("kind", "==", "design").get();
  return new Map(snap.docs.map((d) => [String(d.data().title), d.id]));
}

/** Publish the designs `list` names that `have` lacks, `width` at a time. */
async function publishMissing(ctx, mcp, ownerEmail, list, have, extra = {}) {
  const todo = list.filter((d) => !have.has(d.name));
  let made = 0;
  for (let at = 0; at < todo.length; at += 5) {
    await Promise.all(todo.slice(at, at + 5).map(async (d) => {
      const r = await mcp.call("publish_document", { title: d.name, format: "design", content: d.content, ...extra });
      if (!r.isError && r.json?.docId) ledgerDoc(target, { docId: r.json.docId, via: "mcp", ownerEmail, actor: "a38-seed", versionId: r.json.versionId ?? null });
      precondition(!r.isError && r.json?.docId, `publish design ${d.name}: ${r.text.slice(0, 300)}`);
      have.set(d.name, r.json.docId);
      made += 1;
    }));
  }
  return made;
}

/** The person's fixture as the server keeps it: {own, team, folderId}, made where missing. */
async function fixture(ctx, p) {
  const own = Array.from({ length: OWN }, (_, i) => synthetic(i));
  const team = Array.from({ length: TEAM }, (_, i) => synthetic(OWN + i));
  const haveOwn = await existing(PERSON);
  const t0 = Date.now();
  const madeOwn = await publishMissing(ctx, p.pm, PERSON, own, haveOwn);
  const db = adminFor(target).db;
  let folderId = (await db.collection("folders").where("ownerEmail", "==", TEAMMATE).where("name", "==", TEAM_FOLDER).get()).docs[0]?.id ?? null;
  if (!folderId) {
    const f = await p.mm.call("create_folder", { name: TEAM_FOLDER, space: "designs" });
    precondition(!f.isError && f.json?.folderId, `create_folder: ${f.text}`);
    folderId = f.json.folderId;
    const shared = await p.mm.call("set_folder_access", { id: folderId, add: [{ principal: PERSON, role: "viewer" }] });
    precondition(!shared.isError, `set_folder_access: ${shared.text}`);
  }
  const haveTeam = await existing(TEAMMATE);
  const madeTeam = await publishMissing(ctx, p.mm, TEAMMATE, team, haveTeam, { folder: folderId });
  return { own, team, ownIds: haveOwn, teamIds: haveTeam, folderId, madeOwn, madeTeam, seedMs: Date.now() - t0 };
}

// --- the dialog -------------------------------------------------------------------

const dialogOf = (u, title) => u.page.getByRole("dialog", { name: `Design of “${title}”`, exact: true });

/**
 * Arm the page to time the dialog's opening: the click on Design… (capture
 * phase), the first frame with Suggested chosen and a card drawn, and the
 * first frame with the stage's design stylesheet loaded.
 */
function armOpen(u) {
  return u.page.evaluate(() => {
    const m = (window.__a38open = { click: null, suggested: null, preview: null, previewHref: null });
    const onClick = (e) => {
      const item = e.target.closest?.('[role="menuitem"]');
      if (item && item.textContent.trim() === "Design…" && m.click === null) m.click = performance.now();
    };
    document.addEventListener("click", onClick, { capture: true });
    const tick = () => {
      if (m.click !== null) {
        const d = document.querySelector(".modal-design");
        if (m.suggested === null && d) {
          const cur = d.querySelector('.design-source[aria-current="true"] .design-source-name')?.textContent;
          if (cur === "Suggested" && d.querySelector('[role="listbox"] [role="option"]')) m.suggested = performance.now();
        }
        if (m.preview === null && d) {
          const link = d.querySelector(".design-stage-frame")?.contentDocument?.querySelector('link[href*="/_design/design.css"]');
          if (link?.sheet) {
            m.preview = performance.now();
            m.previewHref = link.getAttribute("href");
          }
        }
      }
      if (m.suggested === null || m.preview === null) requestAnimationFrame(tick);
      else document.removeEventListener("click", onClick, { capture: true });
    };
    requestAnimationFrame(tick);
  });
}

/** Arm the page to time each printable keystroke in the search to the first frame after the picker's DOM changed for it. */
function armKeys(u) {
  return u.page.evaluate(() => {
    const d = document.querySelector(".modal-design");
    const input = d.querySelector('input[aria-label="Search designs"]');
    const picker = d.querySelector(".design-picker");
    const rows = (window.__a38keys = []);
    input.addEventListener("keydown", (e) => {
      if (e.key.length !== 1) return;
      const row = { key: e.key, t0: performance.now(), t1: null };
      rows.push(row);
      const mo = new MutationObserver(() => {
        mo.disconnect();
        requestAnimationFrame(() => (row.t1 = performance.now()));
      });
      mo.observe(picker, { childList: true, subtree: true, characterData: true, attributes: true });
      setTimeout(() => mo.disconnect(), 1000);
    }, { capture: true });
  });
}

/** Arm the page to time one swap: from the next keydown in the cards to the first frame with `id`'s stylesheet loaded in the stage. */
function armSwap(u, id) {
  return u.page.evaluate((want) => {
    const d = document.querySelector(".modal-design");
    const m = (window.__a38swap = { t0: null, t1: null, href: null });
    const lb = d.querySelector('[role="listbox"]');
    lb.addEventListener("keydown", () => m.t0 === null && (m.t0 = performance.now()), { capture: true, once: true });
    const tick = () => {
      if (m.t0 !== null) {
        const link = d.querySelector(".design-stage-frame")?.contentDocument?.querySelector('link[href*="/_design/design.css"]');
        if (link?.sheet && (link.getAttribute("href") ?? "").includes(`/content/${encodeURIComponent(want)}/`)) {
          m.t1 = performance.now();
          m.href = link.getAttribute("href");
          return;
        }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, id);
}

const read = (u, name) => u.page.evaluate((n) => window[n], name);

/** The options the picker draws, in order: [{key, label}]. */
const options = (u) => u.page.locator('.modal-design [role="listbox"] [role="option"]').evaluateAll((els) => els.map((el) => ({ key: el.dataset.key, label: el.getAttribute("aria-label") })));

/** A document of the person's, Markdown, with six designs applied lately through their agent: its id, title, and the six in the order applied. */
async function workingDocument(ctx, p, fx) {
  const title = `A38 Quarterly letter ${runTag(target.runId)}-${rand4()}`;
  const r = await p.pm.call("publish_document", { title, content: `# ${title}\n\nTo the example.com partners: the quarter in four lines.\n\n## What went well\n\n- Orders up a tenth.\n- Two new stockists.\n\n## What did not\n\n- The spring catalogue went out late.\n` });
  precondition(!r.isError && r.json?.docId, `publish the working document: ${r.text}`);
  ledgerDoc(target, { docId: r.json.docId, via: "mcp", ownerEmail: PERSON, actor: "picker-mcp", versionId: r.json.versionId ?? null });
  const applied = [fx.own[3], fx.own[57], fx.own[120], fx.team[10], fx.own[200], fx.own[311]];
  for (const d of applied) {
    const id = fx.ownIds.get(d.name) ?? fx.teamIds.get(d.name);
    const s = await p.pm.call("update_document", { id: r.json.docId, design: id });
    precondition(!s.isError, `restyle to ${d.name}: ${s.text}`);
  }
  return { id: r.json.docId, title, applied: applied.map((d) => ({ name: d.name, id: fx.ownIds.get(d.name) ?? fx.teamIds.get(d.name) })) };
}

async function signedIn(ctx, p, next, device = null) {
  const u = await ctx.users.user({ name: device ? "phone" : "person", ...(device ? { device } : {}) });
  await u.signInUi(PERSON, p.person.password, { next, timeout: UI_MS });
  await u.waitForFrame({ timeout: UI_MS });
  return u;
}

/** Open Design… and wait for its cards. */
async function openPicker(u, doc) {
  await u.chooseMenu("Design…");
  const d = dialogOf(u, doc.title);
  await d.waitFor({ state: "visible", timeout: UI_MS });
  await d.locator('[role="listbox"] [role="option"]').first().waitFor({ state: "visible", timeout: UI_MS });
  return d;
}

/** Apply through the dialog's own primary button or keys, and read the toast that says what it now wears. */
async function nowWearing(u, since) {
  const t = await u.waitForToast((x) => x.text.startsWith("Now wearing "), { since, timeout: UI_MS });
  return /^Now wearing (.+), as (v\d+)\.$/.exec(t.text)?.slice(1) ?? [t.text];
}

// --- A38.0 ------------------------------------------------------------------------

scenario("A38.0 the scale fixture: 350 synthetic designs of the person's own and 150 a teammate shares in a Designs folder, each a permutation of tokens, made once per stack", {
  ...LOCAL,
  timeoutMs: SEED_MS,
}, async (ctx) => {
  const p = await people(ctx);
  const fx = await fixture(ctx, p);
  measure(ctx, "design-picker", { seed: true, own: fx.ownIds.size, team: fx.teamIds.size, madeOwn: fx.madeOwn, madeTeam: fx.madeTeam, seedMs: fx.seedMs });
  ctx.step(`fixture: ${fx.ownIds.size} own (${fx.madeOwn} made now), ${fx.teamIds.size} team (${fx.madeTeam} made now), in ${fx.seedMs} ms`);
  assert.ok(fx.own.every((d) => fx.ownIds.has(d.name)) && fx.team.every((d) => fx.teamIds.has(d.name)), "every synthetic design exists");
  const facets = await adminFor(target).db.collection("docs").doc(fx.ownIds.get(fx.own[0].name)).get();
  ctx.ev.json("first-design-record", { latest: facets.data()?.latest ?? null });
});

// --- A38.1 ------------------------------------------------------------------------

scenario("A38.1 at 500 designs: Suggested within 300 ms of Design…, the first preview within 600 ms, each keystroke within 100 ms, a swap within 150 ms", LOCAL, async (ctx) => {
  const p = await people(ctx);
  const fx = await fixture(ctx, p);
  precondition(fx.madeOwn + fx.madeTeam === 0, "the fixture was made before this case (A38.0)");
  const doc = await workingDocument(ctx, p, fx);
  const u = await signedIn(ctx, p, `/d/${doc.id}`);
  const rows = { open: [], firstPreview: [], keystroke: [], swapNew: [], swapCached: [] };

  for (let round = 1; round <= 3; round += 1) {
    ctx.step(`round ${round}: Design… on a document wearing ${doc.applied.at(-1).name}`);
    await armOpen(u);
    const d = await openPicker(u, doc);
    const o = await eventually(async () => {
      const m = await read(u, "__a38open");
      return m.suggested !== null && m.preview !== null ? m : false;
    }, { timeout: UI_MS, message: "Suggested drawn and the first preview loaded" });
    rows.open.push(Math.round(o.suggested - o.click));
    rows.firstPreview.push(Math.round(o.preview - o.click));
    const catalogue = await u.page.evaluate(() => performance.getEntriesByType("resource").filter((e) => e.name.includes("/template?") && e.name.includes("space=designs")).map((e) => Math.round(e.duration)));
    measure(ctx, "design-picker", { round, openMs: rows.open.at(-1), firstPreviewMs: rows.firstPreview.at(-1), previewHref: o.previewHref, catalogueRequestsMs: catalogue });
    if (round === 1) writeFileSync(join(ctx.ev.ensureDir(), "picker-1280x800.png"), await u.page.screenshot());

    if (round === 1) {
      ctx.step("the server's answer: how many designs the picker was given");
      const counts = await d.locator(".design-source").evaluateAll((els) => els.map((el) => `${el.querySelector(".design-source-name")?.textContent}: ${el.querySelector(".design-source-count")?.textContent}`));
      measure(ctx, "design-picker", { sources: counts });
      ctx.ev.json("sources", counts);
    }

    ctx.step("keystrokes in the search");
    await armKeys(u);
    const search = d.getByRole("searchbox", { name: "Search designs" });
    await search.focus();
    await search.pressSequentially(round === 1 ? "lantern" : round === 2 ? "serif" : "kelp", { delay: 250 });
    await u.page.waitForTimeout(400);
    const keys = await read(u, "__a38keys");
    for (const k of keys) if (k.t1 !== null) rows.keystroke.push(Math.round(k.t1 - k.t0));
    measure(ctx, "design-picker", { round, keystrokes: keys.map((k) => ({ key: k.key, ms: k.t1 === null ? null : Math.round(k.t1 - k.t0) })) });
    await search.fill("");

    ctx.step("a swap to a design not previewed yet, then back to one that was");
    await search.focus();
    await u.page.keyboard.press("ArrowDown");
    const listed = await options(u);
    const focused = await u.page.evaluate(() => document.activeElement?.dataset?.key ?? null);
    const at = listed.findIndex((x) => x.key === focused);
    const next = listed[at + 1];
    precondition(next && next.key !== ":none", `a design after the first card: ${JSON.stringify(listed.slice(0, 4))}`);
    await armSwap(u, next.key);
    await u.page.keyboard.press("ArrowDown");
    const s1 = await eventually(async () => {
      const m = await read(u, "__a38swap");
      return m.t1 !== null ? m : false;
    }, { timeout: UI_MS, message: `the stage wears ${next.label}` });
    rows.swapNew.push(Math.round(s1.t1 - s1.t0));
    const back = listed[at];
    if (back.key !== ":none") {
      await armSwap(u, back.key);
      await u.page.keyboard.press("ArrowUp");
      const s2 = await eventually(async () => {
        const m = await read(u, "__a38swap");
        return m.t1 !== null ? m : false;
      }, { timeout: UI_MS, message: `the stage wears ${back.label} again` });
      rows.swapCached.push(Math.round(s2.t1 - s2.t0));
    }
    measure(ctx, "design-picker", { round, swapNewMs: rows.swapNew.at(-1), swapCachedMs: rows.swapCached.at(-1) ?? null });
    await u.page.keyboard.press("Escape");
    await d.waitFor({ state: "hidden", timeout: 15 * SECOND });
  }

  const worst = Object.fromEntries(Object.entries(rows).map(([k, v]) => [k, v.length ? Math.max(...v) : null]));
  measure(ctx, "design-picker", { summary: true, rows, worst, bound: BOUND });
  ctx.ev.json("timings", { rows, worst, bound: BOUND });
  assert.deepEqual(
    {
      open: worst.open <= BOUND.open,
      firstPreview: worst.firstPreview <= BOUND.firstPreview,
      keystroke: worst.keystroke <= BOUND.keystroke,
      swapNew: worst.swapNew <= BOUND.swap,
      swapCached: worst.swapCached <= BOUND.swap,
    },
    { open: true, firstPreview: true, keystroke: true, swapNew: true, swapCached: true },
    `the picker's timings (ms, worst of three rounds): ${JSON.stringify(worst)}; bounds ${JSON.stringify(BOUND)}`,
  );
  assert.deepEqual(u.log.errors.map((e) => e.message), [], "no uncaught page errors");
});

// --- A38.2 ------------------------------------------------------------------------

scenario("A38.2 a design among the last three applied applies in two interactions from opening: its card in Suggested, then Use", LOCAL, async (ctx) => {
  const p = await people(ctx);
  const fx = await fixture(ctx, p);
  const doc = await workingDocument(ctx, p, fx);
  const u = await signedIn(ctx, p, `/d/${doc.id}`);
  const d = await openPicker(u, doc);
  const suggested = await options(u);
  ctx.ev.json("suggested", suggested);
  // Applied last to first: the sixth is worn, the fifth, fourth and third are the three Suggested adds.
  const pick = doc.applied[3];
  assert.ok(suggested.some((o) => o.key === pick.id), `Suggested offers ${pick.name}, applied third to last: ${JSON.stringify(suggested.map((o) => o.label))}`);
  let interactions = 0;
  await d.getByRole("option", { name: pick.name, exact: true }).click();
  interactions += 1;
  const since = u.toastMark();
  await d.getByRole("button", { name: `Use ${pick.name}`, exact: true }).click();
  interactions += 1;
  const [worn, version] = await nowWearing(u, since);
  measure(ctx, "design-picker", { recentApply: pick.name, interactions, version });
  assert.deepEqual({ worn, interactions }, { worn: pick.name, interactions: 2 }, "applied in two interactions");

  ctx.step("further back in Recent (the sixth of six now): the Recent source, its card, then Use");
  await u.dismissToasts();
  const d2 = await openPicker(u, doc);
  const deep = doc.applied[0];
  let deeper = 0;
  if (!(await options(u)).some((o) => o.key === deep.id)) {
    await d2.locator(".design-source", { hasText: "Recent" }).click();
    deeper += 1;
  }
  await d2.getByRole("option", { name: deep.name, exact: true }).click();
  deeper += 1;
  const since2 = u.toastMark();
  await d2.getByRole("button", { name: `Use ${deep.name}`, exact: true }).click();
  deeper += 1;
  const [worn2] = await nowWearing(u, since2);
  measure(ctx, "design-picker", { recentApply: deep.name, position: "sixth applied", interactions: deeper });
  assert.equal(worn2, deep.name, "the older Recent design applied");
});

// --- A38.3 ------------------------------------------------------------------------

scenario("A38.3 any design applies with the keyboard alone: its name, then at most four keys; own designs from the start, middle and end of the alphabet, team designs and a built-in", LOCAL, async (ctx) => {
  const p = await people(ctx);
  const fx = await fixture(ctx, p);
  const doc = await workingDocument(ctx, p, fx);
  const u = await signedIn(ctx, p, `/d/${doc.id}`);
  const byName = (list) => [...list].sort((a, b) => a.name.localeCompare(b.name));
  const own = byName(fx.own);
  const team = byName(fx.team);
  const anon = ctx.http({ actor: "anon", cutoffError: true, timeoutMs: 120 * SECOND });
  const catalogue = await anon.get("/template", { query: { space: "designs" } });
  // A built-in from the end of the alphabet, past where a cut list would stop.
  const builtInPick = [...(catalogue.json?.builtIn ?? [])].filter((i) => i.kind === "design").sort((a, b) => a.title.localeCompare(b.title)).at(-1) ?? null;
  const samples = [
    { from: "own, first by name", ...own[0], id: fx.ownIds.get(own[0].name) },
    { from: "own, middle", ...own[Math.floor(own.length / 2)], id: fx.ownIds.get(own[Math.floor(own.length / 2)].name) },
    { from: "own, last by name", ...own.at(-1), id: fx.ownIds.get(own.at(-1).name) },
    { from: "team, first by name", ...team[0], id: fx.teamIds.get(team[0].name) },
    { from: "team, last by name", ...team.at(-1), id: fx.teamIds.get(team.at(-1).name) },
    ...(builtInPick ? [{ from: "built in", name: builtInPick.title, id: builtInPick.id }] : []),
  ];
  const results = [];
  for (const s of samples) {
    ctx.step(`${s.from}: ${s.name}`);
    const d = await openPicker(u, doc);
    const search = d.getByRole("searchbox", { name: "Search designs" });
    const typed = Date.now();
    await search.fill(s.name);
    // A list the server cut is searched there too: wait for the design to come, or for the search to settle without it.
    const listed = await eventually(async () => {
      const now = await options(u);
      return now.some((o) => o.key === s.id) ? now : false;
    }, { timeout: 15 * SECOND, interval: 50, message: `${s.name} among the cards` }).catch(() => options(u));
    const foundMs = Date.now() - typed;
    const position = listed.findIndex((o) => o.key === s.id);
    const row = { from: s.from, name: s.name, position, shown: listed.length, foundMs: position >= 0 ? foundMs : null, keys: null, applied: null };
    if (position < 0) {
      results.push(row);
      measure(ctx, "design-picker", { keyboard: row });
      await u.page.keyboard.press("Escape");
      await d.waitFor({ state: "hidden", timeout: 15 * SECOND });
      continue;
    }
    const keys = [];
    if (position === 0) keys.push("Enter");
    else {
      keys.push("ArrowDown");
      for (let k = 0; k < position; k += 1) keys.push("ArrowDown");
    }
    keys.push("Control+Enter");
    row.keys = keys.length;
    const since = u.toastMark();
    await search.focus();
    for (const k of keys) await u.page.keyboard.press(k);
    const [worn] = await nowWearing(u, since);
    row.applied = worn;
    results.push(row);
    measure(ctx, "design-picker", { keyboard: row });
    await u.dismissToasts();
    await dialogOf(u, doc.title).waitFor({ state: "hidden", timeout: 15 * SECOND }).catch(() => undefined);
    if (await dialogOf(u, doc.title).isVisible()) await u.page.keyboard.press("Escape");
  }
  ctx.ev.json("keyboard", results);
  assert.deepEqual(
    results.map((r) => ({ name: r.name, reachable: r.position >= 0, withinKeys: r.keys !== null && r.keys <= KEYS_MAX, applied: r.applied === r.name })),
    results.map((r) => ({ name: r.name, reachable: true, withinKeys: true, applied: true })),
    `every design applies by its name and at most ${KEYS_MAX} keys: ${JSON.stringify(results)}`,
  );
});

// --- A38.4 ------------------------------------------------------------------------

scenario("A38.4 at 390 × 844 the picker is a sheet with no sideways scroll, the current design and the primary button on screen, and source chips showing their names", LOCAL, async (ctx) => {
  const p = await people(ctx);
  const fx = await fixture(ctx, p);
  const doc = await workingDocument(ctx, p, fx);
  const u = await signedIn(ctx, p, `/d/${doc.id}`, { width: 390, height: 844, touch: true });
  const d = await openPicker(u, doc);
  await u.page.waitForTimeout(500);
  writeFileSync(join(ctx.ev.ensureDir(), "picker-390x844.png"), await u.page.screenshot());
  const current = doc.applied.at(-1);
  const m = await u.page.evaluate((cur) => {
    const sheet = document.querySelector(".modal-design");
    const r = sheet.getBoundingClientRect();
    const primary = sheet.querySelector(".design-foot .btn-primary");
    const pr = primary.getBoundingClientRect();
    const hit = document.elementFromPoint(pr.left + pr.width / 2, pr.top + pr.height / 2);
    const card = sheet.querySelector(`[role="option"][data-key="${cur}"]`);
    const cr = card?.getBoundingClientRect() ?? null;
    const before = window.scrollX;
    window.scrollTo(300, window.scrollY);
    const moved = window.scrollX !== before;
    window.scrollTo(0, window.scrollY);
    const chips = Array.from(sheet.querySelectorAll(".design-source")).map((el) => ({ text: el.textContent.replace(/\s+/g, " ").trim(), clientWidth: el.clientWidth, scrollWidth: el.scrollWidth }));
    const box = (el) => (el ? el.getBoundingClientRect() : null);
    const meets = (a, b) => !!a && !!b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const note = box(sheet.querySelector(".design-note-toggle"));
    const covered = ["input.design-filter", ".design-facets"].filter((s) => meets(note, box(sheet.querySelector(s))));
    return {
      noteCovers: covered,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      docScrollWidth: document.documentElement.scrollWidth,
      sheet: { left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom), scrollWidth: sheet.scrollWidth, clientWidth: sheet.clientWidth },
      primary: { text: primary.textContent.trim(), top: Math.round(pr.top), bottom: Math.round(pr.bottom), own: primary === hit || primary.contains(hit) },
      current: cr ? { top: Math.round(cr.top), bottom: Math.round(cr.bottom), left: Math.round(cr.left), right: Math.round(cr.right) } : null,
      moved,
      spilled: chips.filter((c) => c.scrollWidth > c.clientWidth + 1).map((c) => `${c.text} (${c.scrollWidth} in ${c.clientWidth})`),
    };
  }, current.id);
  ctx.ev.json("phone", m);
  measure(ctx, "design-picker", { phone: m });
  const onScreen = (b) => !!b && b.top >= 0 && b.bottom <= 844;
  // Against the phone's own size, never innerWidth: a mobile browser widens its layout viewport to a page wider than the phone.
  assert.deepEqual(
    {
      layoutViewport: m.innerWidth,
      sideways: m.docScrollWidth > 390 || m.moved || m.sheet.scrollWidth > m.sheet.clientWidth + 1,
      sheetFits: m.sheet.left >= 0 && m.sheet.right <= 390,
      primaryOnScreen: onScreen(m.primary),
      primaryOwnsItsCentre: m.primary.own,
      currentOnScreen: onScreen(m.current) && m.current.left >= 0 && m.current.right <= 390,
      spilled: m.spilled,
      noteCovers: m.noteCovers,
    },
    { layoutViewport: 390, sideways: false, sheetFits: true, primaryOnScreen: true, primaryOwnsItsCentre: true, currentOnScreen: true, spilled: [], noteCovers: [] },
    `the picker at 390 × 844: ${JSON.stringify(m)}`,
  );
});

// --- A38.5 ------------------------------------------------------------------------

scenario("A38.5 at 1280 × 800 the picker sets where to look beside the cards, opens with cards on screen, and draws nothing over its search", LOCAL, async (ctx) => {
  const p = await people(ctx);
  const fx = await fixture(ctx, p);
  const doc = await workingDocument(ctx, p, fx);
  const u = await signedIn(ctx, p, `/d/${doc.id}`);
  await openPicker(u, doc);
  await u.page.waitForTimeout(500);
  writeFileSync(join(ctx.ev.ensureDir(), "picker-1280x800.png"), await u.page.screenshot());
  const m = await u.page.evaluate(() => {
    const sheet = document.querySelector(".modal-design");
    const box = (el) => (el ? el.getBoundingClientRect() : null);
    const meets = (a, b) => !!a && !!b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const picker = sheet.querySelector(".design-picker");
    const sources = box(sheet.querySelector(".design-sources"));
    const browse = box(sheet.querySelector(".design-browse"));
    const foot = box(sheet.querySelector(".modal-foot"));
    // A card a person can see on opening: its centre inside the window, above the footer, and its own (nothing drawn over it).
    const seen = Array.from(sheet.querySelectorAll('[role="option"]')).filter((el) => {
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      if (y <= 0 || y >= Math.min(window.innerHeight, foot ? foot.top : Infinity)) return false;
      const hit = document.elementFromPoint(x, y);
      return !!hit && el.contains(hit);
    }).length;
    const note = box(sheet.querySelector(".design-note-toggle"));
    return {
      columns: getComputedStyle(picker).gridTemplateColumns,
      sourcesBesideCards: !!sources && !!browse && sources.right <= browse.left,
      sources: sources && { left: Math.round(sources.left), right: Math.round(sources.right), top: Math.round(sources.top), bottom: Math.round(sources.bottom) },
      browse: browse && { left: Math.round(browse.left), right: Math.round(browse.right), top: Math.round(browse.top), bottom: Math.round(browse.bottom) },
      cardsOnScreen: seen,
      noteCovers: ["input.design-filter", ".design-facets"].filter((s) => meets(note, box(sheet.querySelector(s)))),
      bodyScrollTop: sheet.querySelector(".modal-body")?.scrollTop ?? null,
    };
  });
  ctx.ev.json("desktop", m);
  measure(ctx, "design-picker", { desktop: m });
  assert.deepEqual(
    { sourcesBesideCards: m.sourcesBesideCards, someCardsOnScreen: m.cardsOnScreen > 0, noteCovers: m.noteCovers },
    { sourcesBesideCards: true, someCardsOnScreen: true, noteCovers: [] },
    `the picker at 1280 × 800: ${JSON.stringify(m)}`,
  );
});
