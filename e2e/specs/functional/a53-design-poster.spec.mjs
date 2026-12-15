// SPDX-License-Identifier: Apache-2.0
// A53 A design's own poster: the first tab of its page and its cover, its script run only where the design is trusted, and none of it in a document that wears the design (SPEC §25 "Its poster", §6c).

/**
 * A superadmin owner uploads a design whose `poster.html` holds a menu (a
 * declarative popover) and a script in a file of its own that marks the page
 * when it runs, and shares it with a reader:
 *
 *   A53.1  the design opens on Poster, chosen among nine tabs, in a frame
 *          that names no sandbox. For the reader, who trusted nothing, the
 *          reading frame is sandboxed, the poster's script has not run, the
 *          menu still opens by its button and closes with Escape, and the
 *          trust offer is made, though the design's own page has no script.
 *          The poster at its own address is answered with the script lock.
 *          Trusted for everyone by its owner, the script runs for the
 *          reader, who is offered nothing
 *   A53.2  the stored cover holds the poster where the poster stands: its
 *          ground under the header and the tabs, and a corner only its own
 *          page paints, not the white of a frame nothing drew
 *   A53.3  a document published in the design lists the design's `_design/`
 *          and neither the poster nor a file it uses; and an agent reads the
 *          poster and its script from the design by path
 *
 * Run in Chromium by the harness. A poster like this one was opened in
 * Playwright's WebKit and Firefox by a standalone script, with the same
 * results for the menu and for the script in all three.
 */

import assert from "node:assert/strict";
import { after } from "node:test";
import { currentTarget, precondition, scenario, untilLanded } from "../../lib/test.mjs";
import { cast, castSuperadmin, rand4, runTag } from "../../lib/accounts.mjs";
import { mintToken, openSession } from "../../lib/session.mjs";
import { ledgerDoc, publishZip } from "../../lib/seed.mjs";
import { share } from "../../lib/grant.mjs";
import { closeAdmin, readDoc } from "../../lib/admin.mjs";
import { eventually } from "../../lib/assert.mjs";

const target = currentTarget();
after(() => (target ? closeAdmin(target) : undefined));

const SECOND = 1000;
const CASE_MS = 480 * SECOND;
export const E2E_FILE_TIMEOUT_MS = 3 * CASE_MS;
const UI_MS = 90 * SECOND;
const FN_MS = 150 * SECOND;
const LOCAL = { tiers: ["local"], timeoutMs: CASE_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true };

/** The only sandbox an untrusted reading frame gets (frameMode.ts READING_SANDBOX, SPEC §6c). */
const SANDBOXED = "allow-same-origin allow-popups allow-popups-to-escape-sandbox";
/** The poster's ground and its corner mark: two colours nothing of Bikeshed's page paints. */
const GROUND = [18, 88, 70];
const CORNER = [226, 148, 30];
/** The header and the tabs above a poster, in the cover's CSS pixels (preview.ts). */
const CHROME = 108;

const DESIGN = (name) => `---
version: alpha
name: ${name}
description: A fixture with a poster of its own.
colors:
  primary: "#125846"
  on-primary: "#FFFFFF"
  surface: "#FFFFFF"
  on-surface: "#17202B"
typography:
  headline-lg:
    fontFamily: Georgia, serif
    fontSize: 32px
    fontWeight: 700
    lineHeight: 1.2
  body-md:
    fontFamily: Georgia, serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
---

## Overview

A fixture for the poster.
`;

const rgb = (c) => `rgb(${c.join(", ")})`;
const POSTER = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>The fixture at work</title>
<link rel="stylesheet" href="_design/design.css">
<link rel="stylesheet" href="components/navigation/menu.css">
</head>
<body>
<h1>The fixture at work</h1>
<button id="menu-button" type="button" popovertarget="menu">Open the menu</button>
<nav id="menu" popover><a href="#hours">See the opening hours</a></nav>
<p id="hours">Open from nine to five.</p>
<i id="corner"></i>
<script src="components/navigation/menu.js" defer></script>
</body>
</html>
`;
const MENU_CSS = `html, body { margin: 0; background: ${rgb(GROUND)}; color: #fff }
body { padding: 48px; min-height: 100vh; box-sizing: border-box }
#corner { position: absolute; right: 0; top: 0; width: 120px; height: 120px; background: ${rgb(CORNER)} }
`;
const MENU_JS = `document.documentElement.dataset.posterScript = "ran";\n`;

const tag = () => `${runTag(target.runId)}-${rand4()}`;

async function sessionFor(ctx, acct) {
  const { out } = await untilLanded(ctx, `POST /session (${acct.role})`, () => openSession(target, acct, { timeoutMs: FN_MS, cutoffError: true }), null);
  return out;
}

/** The superadmin's design with a poster, uploaded as a zip, and untrusted as every upload is. */
async function designWithPoster(ctx, owner) {
  const name = `A53 Poster ${tag()}`;
  const up = await publishZip(owner.http, {
    "DESIGN.md": DESIGN(name),
    "AGENTS.md": "# The fixture\n\n- poster.html: the design at work; read it first.\n- components/navigation/: the menu.\n",
    "poster.html": POSTER,
    "components/navigation/menu.css": MENU_CSS,
    "components/navigation/menu.js": MENU_JS,
  }, { title: name, name: "a53-design", timeoutMs: FN_MS, patient: { ctx, stopAt: "budget" } });
  precondition(up.versionId === "v1", `the design is v1 (got ${up.versionId})`);
  const rec = await readDoc(target, `docs/${up.docId}`);
  precondition(rec?.kind === "design" && rec.trusted === false, `a design, untrusted: ${JSON.stringify({ kind: rec?.kind, trusted: rec?.trusted })}`);
  return { docId: up.docId, name };
}

async function openDesign(ctx, acct, name, docId) {
  const u = await ctx.users.user({ name });
  await u.signInUi(acct.email, acct.password, { next: `/d/${docId}`, timeout: UI_MS });
  await u.waitForFrame({ timeout: UI_MS });
  return u;
}

/** The design's page and its poster as one user's browser holds them. */
async function posterState(u) {
  const shell = await u.page.evaluate(() => ({
    sandbox: document.querySelector("iframe.doc-frame")?.getAttribute("sandbox") ?? null,
    offered: Boolean(document.querySelector('.viewer-toolbar button[aria-label="Scripts blocked"]')),
  }));
  const page = await (await u.frame()).evaluate(() => {
    const frame = document.querySelector("#poster iframe");
    const inner = frame?.contentDocument;
    return {
      tabs: Array.from(document.querySelectorAll('input[name="bshd-show"]')).map((i) => i.id.replace(/^show-/, "")),
      chosen: document.querySelector('input[name="bshd-show"]:checked')?.id ?? null,
      ownScripts: document.querySelectorAll("script").length,
      frame: frame ? { sandbox: frame.getAttribute("sandbox"), shown: frame.getBoundingClientRect().height > 300 } : null,
      loaded: inner?.readyState === "complete" && Boolean(inner.getElementById("menu")),
      ran: inner?.documentElement.dataset.posterScript === "ran",
    };
  });
  return { ...shell, ...page };
}

async function expectPoster(u, want, message) {
  return eventually(async () => {
    const s = await posterState(u);
    if (!s.loaded) throw new Error(`${u.name}: the poster is not loaded (${JSON.stringify(s)})`);
    assert.deepEqual({ sandbox: s.sandbox, offered: s.offered, ran: s.ran }, want, `${u.name}: ${JSON.stringify(s)}`);
    return s;
  }, { stableSamples: 6, interval: 250, timeout: UI_MS, message });
}

// --- A53.1 ----------------------------------------------------------------------

scenario("A53.1 a design opens on its own poster; untrusted, its script does not run, its menu still opens and closes, and the trust offer is made; trusted for everyone, the script runs for a reader", LOCAL, async (ctx) => {
  const ownerAcct = await castSuperadmin(target);
  const [readerAcct] = await cast(target, ["viewer"], { notifications: false });
  const owner = await sessionFor(ctx, ownerAcct);
  const D = await designWithPoster(ctx, owner);
  await share(target, { owner, doc: D.docId, account: readerAcct, role: "viewer", timeoutMs: FN_MS });
  const u = await openDesign(ctx, readerAcct, "reader", D.docId);

  ctx.step("the page opens on Poster, first of nine tabs, in a frame that names no sandbox; the script has not run and the trust offer is made");
  const s = await expectPoster(u, { sandbox: SANDBOXED, offered: true, ran: false }, "the poster, untrusted");
  assert.deepEqual(
    { first: s.tabs[0], tabs: s.tabs.length, chosen: s.chosen, ownScripts: s.ownScripts, frame: s.frame },
    { first: "poster", tabs: 9, chosen: "show-poster", ownScripts: 0, frame: { sandbox: null, shown: true } },
    "the design's page",
  );

  ctx.step("with no script, the menu opens from its button and closes with Escape");
  const poster = u.page.frameLocator("iframe.doc-frame").frameLocator("#poster iframe");
  const menu = poster.locator("#menu");
  assert.equal(await menu.isVisible(), false, "closed at first");
  await poster.locator("#menu-button").click();
  await menu.waitFor({ state: "visible", timeout: 10 * SECOND });
  await u.page.keyboard.press("Escape");
  await menu.waitFor({ state: "hidden", timeout: 10 * SECOND });

  ctx.step("the poster at its own address is answered with the script lock");
  const direct = await owner.http.get(`/content/${D.docId}/v1/poster.html`);
  const csp = direct.headers.get("content-security-policy") ?? "";
  assert.equal(direct.status, 200, "the poster is served");
  assert.ok(/\bsandbox\b/.test(csp) && !/allow-scripts/.test(csp), `locked: ${csp}`);

  ctx.step("the superadmin owner trusts the design for everyone: the poster's script runs for the reader, who is offered nothing");
  await untilLanded(ctx, "POST /trust", () => owner.http.postJson("/trust", { docId: D.docId, trusted: true }, { expect: 200, timeoutMs: FN_MS }), async () => ((await readDoc(target, `docs/${D.docId}`))?.trusted === true ? true : null));
  await u.page.reload();
  await u.waitForFrame({ timeout: UI_MS });
  await expectPoster(u, { sandbox: null, offered: false, ran: true }, "the poster, trusted for everyone");
  assert.deepEqual(u.log.errors.map((e) => e.message), [], "no uncaught page errors");
});

// --- A53.2 ----------------------------------------------------------------------

scenario("A53.2 the design's stored cover is its own poster, drawn where it stands under the header and the tabs", LOCAL, async (ctx) => {
  const ownerAcct = await castSuperadmin(target);
  const owner = await sessionFor(ctx, ownerAcct);
  const D = await designWithPoster(ctx, owner);
  const u = await openDesign(ctx, ownerAcct, "owner", D.docId);
  await expectPoster(u, { sandbox: SANDBOXED, offered: true, ran: false }, "the poster, in its owner's browser");

  ctx.step("the owner may edit, so their browser stores the cover once the page settles");
  const key = await eventually(async () => (await readDoc(target, `docs/${D.docId}`))?.thumb?.cover ?? false, { timeout: 120 * SECOND, interval: 500, message: "the cover is stored" });
  const seen = await u.page.evaluate(async ({ docId, key, chrome }) => {
    const r = await fetch(`/thumb/${encodeURIComponent(docId)}/v1/${key}/cover.jpg`);
    if (!r.ok) return { status: r.status };
    const bitmap = await createImageBitmap(await r.blob());
    const canvas = Object.assign(document.createElement("canvas"), { width: bitmap.width, height: bitmap.height });
    const c = canvas.getContext("2d");
    c.drawImage(bitmap, 0, 0);
    const k = bitmap.width / 1280;
    const at = (x, y) => Array.from(c.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data.slice(0, 3));
    return { status: r.status, width: bitmap.width, height: bitmap.height, ground: at(640, 700), top: at(20, chrome + 12), corner: at(1240, chrome + 40) };
  }, { docId: D.docId, key, chrome: CHROME });
  ctx.ev.json("cover", seen);
  const near = (got, want) => Array.isArray(got) && got.every((v, i) => Math.abs(v - want[i]) <= 12);
  assert.deepEqual(
    { status: seen.status, ground: near(seen.ground, GROUND), top: near(seen.top, GROUND), corner: near(seen.corner, CORNER) },
    { status: 200, ground: true, top: true, corner: true },
    `the cover holds the poster: ${JSON.stringify(seen)}`,
  );
});

// --- A53.3 ----------------------------------------------------------------------

scenario("A53.3 a document in the design receives _design/ and nothing of the poster, and an agent reads the poster and its script by path", LOCAL, async (ctx) => {
  const ownerAcct = await castSuperadmin(target);
  const owner = await sessionFor(ctx, ownerAcct);
  const D = await designWithPoster(ctx, owner);
  const { token } = await mintToken(owner, { name: "e2e a53 owner", channel: "mcp" });
  const mcp = ctx.mcp({ token, actor: "owner-mcp", cutoffError: true });
  await mcp.initialize();

  ctx.step("an agent reads the poster and the script it loads from the design");
  const html = await mcp.ok("get_document", { id: D.docId, path: "poster.html" });
  const js = await mcp.ok("get_document", { id: D.docId, path: "components/navigation/menu.js" });
  assert.deepEqual({ poster: JSON.stringify(html).includes("components/navigation/menu.js"), script: JSON.stringify(js).includes("posterScript") }, { poster: true, script: true }, "both are read as text");

  ctx.step("a document published in the design lists its stylesheet, and neither the poster nor its files");
  const title = `A53 Notes ${tag()}`;
  const made = await mcp.call("publish_document", { title, content: "# Notes\n\nBread by the week.\n", format: "markdown", design: D.docId });
  if (!made.isError && made.json?.docId) ledgerDoc(target, { docId: made.json.docId, via: "mcp", ownerEmail: ownerAcct.email, actor: "owner-mcp", versionId: made.json.versionId ?? null });
  precondition(!made.isError && made.json?.docId, `publish_document in the design: ${made.text}`);
  const v = await readDoc(target, `docs/${made.json.docId}/versions/${made.json.versionId}`);
  assert.deepEqual(
    { stylesheet: v.files.includes("_design/design.css"), ofPoster: v.files.filter((f) => /poster|components\//.test(f)) },
    { stylesheet: true, ofPoster: [] },
    `the document's files: ${JSON.stringify(v.files)}`,
  );
});
