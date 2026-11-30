// SPDX-License-Identifier: Apache-2.0
// A36 Download images: a document made from a built-in with artboards downloads one artboard as a PNG of its exact size and several as a zip of them (SPEC §6d, §20).

/**
 * The owner makes a document from the built-in ad set (`template-ad-set`,
 * seven artboards from 1080 × 1920 to 320 × 50) through MCP, opens it, and
 * uses ⋮ → Download images…:
 *
 *   A36.1  the dialog lists every artboard of the page, by its title and
 *          size, all chosen; one artboard alone downloads as one PNG named
 *          `<nn>-<title>-<w>x<h>.png` whose pixels are exactly its declared
 *          size × the scale, at 1× and at 2×, for a small rectangle and a
 *          wide banner (ratio 8:1), and none of them blank (fewer than 64
 *          colours). Nothing of it is a new version
 *   A36.2  three chosen at 2×, then all seven at 1×, download as one
 *          `<title>-images.zip`: a stored zip whose entries are exactly the
 *          expected names in page order, each CRC right, each a PNG that
 *          decodes at its name's size and is not blank; `unzip -t` reads it
 *          without an error
 *
 * A stack where the ad set is not public SKIPs both cases, with the reason.
 *
 * Run in Chromium by the harness, which drives Chromium alone. The same
 * dialog was checked in Playwright's WebKit, where html-to-image embeds fonts
 * differently, by a standalone playwright-core script against a review stack:
 * the same sizes, names and zips, fonts embedded.
 *
 * Negative controls, seen red: a build of the app whose artboard render
 * ignores the scale and whose zip drops its last image, served to the page
 * in place of the stack's own (A36.1 at 2×, A36.2); every artboard painted
 * plain white with its content hidden before the download (A36.1, blank).
 */

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { crc32 } from "node:zlib";
import { after } from "node:test";
import { currentTarget, precondition, scenario, untilLanded } from "../../lib/test.mjs";
import { cast, rand4, runTag } from "../../lib/accounts.mjs";
import { mintToken, openSession } from "../../lib/session.mjs";
import { ledgerDoc } from "../../lib/seed.mjs";
import { closeAdmin } from "../../lib/admin.mjs";
import { eventually } from "../../lib/assert.mjs";
import { measure } from "../../lib/evidence.mjs";
import { pngPixels, pngSize } from "../../lib/png.mjs";

const target = currentTarget();
after(() => (target ? closeAdmin(target) : undefined));

const SECOND = 1000;
const CASE_MS = 480 * SECOND;
export const E2E_FILE_TIMEOUT_MS = 2 * CASE_MS;
const UI_MS = 90 * SECOND;
/** A render of the largest artboard at 2× (2160 × 3840) is the slowest download. */
const RENDER_MS = 180 * SECOND;
const LOCAL = { tiers: ["local"], timeoutMs: CASE_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true };

/** The built-in with seven artboards of seven sizes (content/templates/market-and-grow/ad-set). */
const AD_SET = "template-ad-set";

/** app/src/viewer/artboards.ts artboardFileName: the title made safe, its size × the scale. */
function fileName(a, scale) {
  const base = a.title.replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || `artboard-${a.index + 1}`;
  return `${String(a.index + 1).padStart(2, "0")}-${base}-${a.width * scale}x${a.height * scale}.png`;
}
/** app/src/export/image.ts safeName. */
const safeName = (name) => (name || "export").replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "");

/**
 * A stored zip's entries, read as `unzip` reads one: each local header in
 * turn, its method 0 (stored), its bytes and CRC-32 checked, then the
 * central directory's count. Throws on anything else.
 */
function readStoredZip(buf) {
  const entries = [];
  let at = 0;
  while (buf.readUInt32LE(at) === 0x04034b50) {
    const method = buf.readUInt16LE(at + 8);
    const crc = buf.readUInt32LE(at + 14);
    const size = buf.readUInt32LE(at + 18);
    const raw = buf.readUInt32LE(at + 22);
    const nameLen = buf.readUInt16LE(at + 26);
    const extraLen = buf.readUInt16LE(at + 28);
    const name = buf.toString("utf8", at + 30, at + 30 + nameLen);
    const start = at + 30 + nameLen + extraLen;
    const data = buf.subarray(start, start + size);
    if (method !== 0) throw new Error(`${name}: method ${method}, not stored`);
    if (size !== raw) throw new Error(`${name}: ${size} stored for ${raw}`);
    if ((crc32(data) >>> 0) !== crc) throw new Error(`${name}: CRC ${crc32(data) >>> 0} is not the header's ${crc}`);
    entries.push({ name, data });
    at = start + size;
  }
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0) throw new Error("no end of central directory");
  const total = buf.readUInt16LE(eocd + 10);
  if (total !== entries.length) throw new Error(`the central directory counts ${total}, the local headers ${entries.length}`);
  return entries;
}

/**
 * How many colours a decoded image holds, over an even sample of its pixels.
 * A render that came out blank (a failed rasterisation, a frame not yet
 * painted) has one or two; each ad set artboard has thousands.
 */
function colours(img) {
  const px = Buffer.from(img.data.buffer, img.data.byteOffset, img.data.byteLength);
  const seen = new Set();
  const step = Math.max(1, Math.floor((img.width * img.height) / 20_000));
  for (let i = 0; i < img.width * img.height; i += step) seen.add(px.readUInt32BE(i * 4));
  return seen.size;
}
/** Fewer colours than this is a blank render, not an ad. */
const NOT_BLANK = 64;

/** SKIP the case when the built-in it starts from is not public on this stack (stack up --review publishes the catalogue); true when skipped. */
async function noBuiltIn(ctx, id) {
  const r = await ctx.http({ actor: "anon", timeoutMs: 120 * SECOND }).get("/template", { query: { space: "templates" } });
  if (r.status === 200 && (r.json?.builtIn ?? []).some((i) => i.id === id)) return false;
  ctx.t.skip(`the built-in ${id} is not public on this stack: the catalogue is published by stack up --review, or scripts/publish-catalogue.mjs --public`);
  return true;
}

async function owner(ctx) {
  const [acct] = await cast(target, ["owner"], { notifications: false });
  const { out: s } = await untilLanded(ctx, "POST /session (owner)", () => openSession(target, acct, { timeoutMs: 150 * SECOND, cutoffError: true }), null);
  const { token } = await mintToken(s, { name: "e2e a36 owner", channel: "mcp" });
  const mcp = ctx.mcp({ token, actor: "owner-mcp", cutoffError: true });
  await mcp.initialize();
  return { acct, s, mcp };
}

/** A document of the owner's, made from the ad set; its id and title. */
async function adSetDocument(ctx, o) {
  const title = `A36 Spring ads ${runTag(target.runId)}-${rand4()}`;
  const r = await o.mcp.call("publish_document", { title, template: AD_SET });
  if (!r.isError && r.json?.docId) ledgerDoc(target, { docId: r.json.docId, via: "mcp", ownerEmail: o.acct.email, actor: "owner-mcp", versionId: r.json.versionId ?? null });
  precondition(!r.isError && r.json?.docId && r.json?.versionId, `publish_document from ${AD_SET}: ${r.text}`);
  // A copy of a template is v0, its owner's alone until its first publish (SPEC §26).
  return { id: r.json.docId, title, version: r.json.versionId };
}

/** The page's artboards as the frame holds them: [{index, title, width, height}] (artboards.ts scanArtboards). */
async function pageArtboards(u) {
  const f = await u.frame();
  return f.evaluate(() =>
    Array.from(document.querySelectorAll("[data-artboard]"))
      .filter((el) => !el.parentElement?.closest("[data-artboard]"))
      .map((el, index) => {
        const m = /^\s*(\d+)\s*[x×]\s*(\d+)\s*$/i.exec(el.getAttribute("data-artboard") ?? "");
        return { index, title: (el.getAttribute("data-title") ?? "").trim(), width: Number(m?.[1]), height: Number(m?.[2]) };
      }),
  );
}

/** ⋮ → Download images…, the dialog open on its list. */
async function openDialog(u) {
  await u.chooseMenu("Download images…");
  const d = u.page.getByRole("dialog", { name: "Download images", exact: true });
  await d.waitFor({ state: "visible", timeout: UI_MS });
  return d;
}

/** Choose exactly `chosen` (artboards) at `scale`, then the primary button: the download. */
async function downloadChosen(u, d, chosen, scale) {
  // The one toggle says Choose none only while every artboard is chosen: make it so, then press it.
  const toggleAll = d.getByRole("button", { name: /^Choose (none|all)$/ });
  if ((await toggleAll.innerText()).trim() === "Choose all") await toggleAll.click();
  await d.getByRole("button", { name: "Choose none", exact: true }).click();
  for (const a of chosen) await d.getByRole("checkbox", { name: a.title, exact: true }).check();
  await d.getByRole("radio", { name: scale === 1 ? "Its own size" : "Twice the size, for sharp screens", exact: true }).check();
  const word = chosen.length === 1 ? "Download 1 image" : `Download ${chosen.length} images as a .zip`;
  const button = d.getByRole("button", { name: word, exact: true });
  await eventually(async () => button.isEnabled(), { timeout: 10 * SECOND, message: `${word} enabled` });
  const t0 = Date.now();
  const got = await u.download(() => button.click(), { timeout: RENDER_MS });
  return { ...got, ms: Date.now() - t0 };
}

// --- A36.1 ----------------------------------------------------------------------

scenario("A36.1 Download images lists every artboard by title and size; one artboard downloads as one PNG of exactly its size × the scale, at 1× and 2×; no version is made", LOCAL, async (ctx) => {
  if (await noBuiltIn(ctx, AD_SET)) return;
  const o = await owner(ctx);
  const doc = await adSetDocument(ctx, o);
  const u = await ctx.users.user({ name: "owner" });
  await u.signInUi(o.acct.email, o.acct.password, { next: `/d/${doc.id}`, timeout: UI_MS });
  await u.waitForFrame({ timeout: UI_MS });
  const boards = await pageArtboards(u);
  precondition(boards.length === 7 && boards.every((b) => b.title && b.width > 0 && b.height > 0), `the ad set has seven titled artboards: ${JSON.stringify(boards)}`);

  ctx.step("⋮ → Download images…: every artboard listed by title and size, all chosen");
  const d = await openDialog(u);
  const rows = await d.locator(".artboard-list .activity-row").evaluateAll((els) =>
    els.map((el) => ({ title: el.querySelector("label")?.textContent?.trim(), size: el.querySelector(".activity-when")?.textContent?.replace(/\s+/g, " ").trim(), checked: el.querySelector("input[type=checkbox]")?.checked })),
  );
  assert.deepEqual(rows, boards.map((b) => ({ title: b.title, size: `${b.width} × ${b.height}`, checked: true })), "the dialog's list of artboards");

  const singles = [boards.find((b) => b.width === 300 && b.height === 250) ?? boards[3], boards.find((b) => b.width / b.height > 6) ?? boards[4]];
  for (const a of singles) {
    for (const scale of [1, 2]) {
      ctx.step(`${a.title} (${a.width} × ${a.height}) alone at ${scale}×`);
      const got = await downloadChosen(u, d, [a], scale);
      const size = pngSize(got.bytes);
      const pixels = pngPixels(got.bytes);
      const n = colours(pixels);
      measure(ctx, "download-images", { browser: "chromium", artboard: a.title, scale, filename: got.filename, width: size.width, height: size.height, colours: n, bytes: got.bytes.length, ms: got.ms });
      assert.deepEqual(
        { filename: got.filename, width: size.width, height: size.height, decoded: pixels.data.length, blank: n < NOT_BLANK },
        { filename: fileName(a, scale), width: a.width * scale, height: a.height * scale, decoded: a.width * scale * a.height * scale * 4, blank: false },
        `${a.title} at ${scale}× (${n} colours)`,
      );
    }
  }
  ctx.step("downloading made no version: the list is what it was when the document was made");
  const versions = await o.mcp.ok("list_versions", { id: doc.id });
  assert.deepEqual(versions.versions.map((v) => v.version), [doc.version], `the document is still ${doc.version} alone`);
  assert.deepEqual(u.log.errors.map((e) => e.message), [], "no uncaught page errors");
});

// --- A36.2 ----------------------------------------------------------------------

scenario("A36.2 several artboards download as one stored zip of exactly the expected PNGs, each decoding at its name's size, which unzip -t reads clean", LOCAL, async (ctx) => {
  if (await noBuiltIn(ctx, AD_SET)) return;
  const o = await owner(ctx);
  const doc = await adSetDocument(ctx, o);
  const u = await ctx.users.user({ name: "owner" });
  await u.signInUi(o.acct.email, o.acct.password, { next: `/d/${doc.id}`, timeout: UI_MS });
  await u.waitForFrame({ timeout: UI_MS });
  const boards = await pageArtboards(u);
  precondition(boards.length === 7, `the ad set has seven artboards: ${boards.length}`);
  const d = await openDialog(u);

  for (const [chosen, scale] of [[[boards[0], boards[4], boards[6]], 2], [boards, 1]]) {
    ctx.step(`${chosen.length} artboards at ${scale}×`);
    const got = await downloadChosen(u, d, chosen, scale);
    const file = join(ctx.ev.ensureDir(), `artboards-${chosen.length}-${scale}x.zip`);
    writeFileSync(file, got.bytes);
    const entries = readStoredZip(got.bytes);
    const read = entries.map((e) => {
      const img = pngPixels(e.data);
      return { name: e.name, ...pngSize(e.data), decoded: img.data.length, colours: colours(img) };
    });
    measure(ctx, "download-images", { browser: "chromium", zip: got.filename, count: entries.length, scale, bytes: got.bytes.length, ms: got.ms, entries: read.map((r) => `${r.name} ${r.width}x${r.height} ${r.colours} colours`) });
    assert.equal(got.filename, `${safeName(doc.title)}-images.zip`, "the zip is named for the document");
    assert.deepEqual(
      read.map(({ colours: n, ...r }) => ({ ...r, blank: n < NOT_BLANK })),
      chosen.map((a) => ({ name: fileName(a, scale), width: a.width * scale, height: a.height * scale, decoded: a.width * scale * a.height * scale * 4, blank: false })),
      `the zip of ${chosen.length} at ${scale}×`,
    );
    const t = spawnSync("unzip", ["-t", file], { encoding: "utf8" });
    if (t.error?.code === "ENOENT") ctx.step("no unzip on this machine: the zip was read by the case's own reader alone");
    else assert.equal(t.status, 0, `unzip -t: ${t.stdout}${t.stderr}`);
  }
  assert.deepEqual(u.log.errors.map((e) => e.message), [], "no uncaught page errors");
});
