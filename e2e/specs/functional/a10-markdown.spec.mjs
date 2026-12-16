// SPDX-License-Identifier: Apache-2.0
// Markdown documents: the constrained palette, both files at rest, editing that changes only what was edited and writes an edited block once and then never again, the format-aware download menu (SPEC §11).

/**
 * Catalogue A10, one scenario per case, each with its own accounts and
 * documents:
 *
 *   10.1 in the editor of a Markdown document the five presentation controls
 *        (Underline, Font, Text colour, Align left, Align centre) are
 *        disabled, each with the tooltip EditToolbar.tsx writes, shown on
 *        hover; nothing else in the palette is; on an HTML document the same
 *        five are enabled with their plain titles
 *   10.1b the same palette from the editor's FIRST render: the toolbar takes
 *        the format from the version record, which the viewer reads after
 *        the frame can load, so on a slow read Edit offers the HTML palette
 *        on a Markdown document — X-a10-markdown-2, see the case
 *   10.2 a `.md` upload records format markdown, entry index.html,
 *        sourceEntry index.md and the pinned rendererVersion; Storage and the
 *        zip hold exactly those two files, index.md byte for byte as
 *        uploaded and index.html what /content serves; the rendering wraps
 *        each heading in a section with a GitHub slug (deduped -1) and names
 *        no external URL
 *   10.3 an in-app commit changes index.md by the edit and by nothing else
 *        (ADR 0052): the blocks it did not touch keep their authored bytes,
 *        so a setext heading stays setext, a hard-wrapped paragraph stays
 *        wrapped and `*` bullets stay `*`; every comment (SPDX included)
 *        survives, and the text of a script, a style and a textarea comes
 *        back byte for byte; a no-op commit after it is `deduped: true` on
 *        the same version and mints nothing
 *   10.3b an HTML commit preserves the parsed authored DOM plus the edit,
 *        including all attributes and whitespace within authored elements.
 *        Browser parsing can move document-boundary whitespace; X-a10-markdown-1
 *        retains that harmless established behavior rather than requiring a
 *        raw-source editor beneath contentEditable
 *   10.4 the serializer, through the browser's own serialization, writes
 *        an edited block once and then never changes it (SPEC §11): md' (an
 *        in-app save of the markdown-reference sample that edits the line
 *        sharing a block with a script, a style, a textarea and a comment,
 *        so that the serializer writes each of them, published as v2) keeps
 *        each byte for byte, and md'' (the draft the editor writes when md',
 *        published as a document of its own whose rendering is v2's
 *        index.html byte for byte, has the same lines edited again) is md'
 *        plus that edit; a second session on the first document would adopt
 *        the live log the commit left behind (S8), see the case
  *   10.5 the More menu's Download › of a Markdown document offers exactly
 *        "Rendered HTML", "Markdown source" and "All files (.zip)" beside
 *        Image…, and each downloads the stored bytes; a single-file HTML
 *        document offers "HTML" alone (ADR 0057);
 *        get_document returns the Markdown source, never the rendering
 *   10.6 a version stored as the renderer before `bikeshed-2` drew it (its
 *        front matter as text, an alert as a quote, its one-word footnotes as
 *        links), edited, left, opened again, edited and published: each
 *        draft's index.md and v2's are v1's but for the words typed, byte for
 *        byte, though the second session edits the old body under the head of
 *        a draft today's renderer drew
 *   10.7 the zip "All files (.zip)" gives is the document's next version when
 *        it is sent back (SPEC §24 "What a folder or a zip opens with"): as it
 *        came it is deduplicated; with index.md changed it mints v2, still
 *        Markdown, its page drawn again; with index.md taken out it is an
 *        HTML page, and refused
 *
 * Expected behaviour is SPEC §2 (POST /commit), §6a and §11, ADR 0003 and
 * 0007, docs/development/verification.md §2, §8 and §9, and the product
 * source cited at each oracle. Only e2e/lib/ talks to the stack.
 *
 * HTML is edited as the authored DOM (ADR 0007), then serialized by the
 * browser. Document-boundary whitespace therefore follows HTML parsing rules;
 * raw source bytes are not its identity boundary. 10.3b compares the complete
 * parsed DOM without stripping attributes or normalising element text, so it
 * still catches lost structure, meaningful whitespace and leaked decoration.
 */

import assert from "node:assert/strict";
import { after } from "node:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { currentTarget, precondition, scenario } from "../../lib/test.mjs";
import { cast, rand4, runTag } from "../../lib/accounts.mjs";
import { mintToken, openSession } from "../../lib/session.mjs";
import { publish, readFixture, readSample, updateUpload, zipBundle } from "../../lib/seed.mjs";
import { adminFor, readDraftObject, draftStoragePrefix, closeAdmin, listObjects, readCollection, readDoc, readObject, versionObjects } from "../../lib/admin.mjs";
import { eventually, lineHunks } from "../../lib/assert.mjs";
import { rehashZip } from "../../lib/bytes.mjs";
import { inspectMarkdownRendering } from "../../lib/markdown-inspection.mjs";
import { holdListen } from "../../lib/sync.mjs";
import { zipFiles } from "../../lib/zipread.mjs";

const target = currentTarget();
after(() => (target ? closeAdmin(target) : undefined));

const sha = (b) => createHash("sha256").update(b).digest("hex");
const tag = () => `${runTag(target.runId)}-${rand4()}`;

/** EditToolbar.tsx MARKDOWN_UNAVAILABLE, the tooltip of every control Markdown cannot express (SPEC §11, verification §8). */
const MARKDOWN_UNAVAILABLE =
  "Markdown cannot express this, so it would be lost the next time you save. Publish this document as HTML to use it.";
/** The sentence docs/development/verification.md §8 quotes; the tooltip must begin with it. */
const DOCUMENTED_TOOLTIP = "Markdown cannot express this, so it would be lost the next time you save.";
/** The presentation controls, by accessible name, and their titles on an HTML document (EditToolbar.tsx). */
const PRESENTATION = Object.freeze({
  Underline: "Underline",
  Font: "Font",
  "Text colour": "Text colour",
  "Align left": "Alignment",
  "Align centre": "Alignment",
});
/** RENDERER_VERSION's shape: markdown-it pinned to an exact version, plus the renderer's own revision (render.ts, SPEC §11). */
const RENDERER_VERSION_RE = /^markdown-it@\d+\.\d+\.\d+\+bikeshed-\d+$/;
/** The commit toast for a dedup (DocViewer.tsx). */
const NO_CHANGES = "No changes to publish — the content is identical.";

// --- fixtures -----------------------------------------------------------------

/** 10.2: a preamble, then three headings, two of them the same. */
const STORED_MD = [
  "<!-- SPDX-License-Identifier: Apache-2.0 -->",
  "",
  "Before the first heading.",
  "",
  "# Stored twice",
  "",
  "A Markdown document is kept as its source and as its rendering.",
  "",
  "## Notes",
  "",
  "The first notes.",
  "",
  "## Notes",
  "",
  "The second notes, under the same heading.",
  "",
].join("\n");

/**
 * 10.3: one of each construct SPEC §11's whole-file conversion normalises
 * (setext → ATX, `*` bullets → `-`, a hard-wrapped paragraph → one line),
 * which a save that did not touch them must leave as written (ADR 0052), two
 * comments, a script, a style and a textarea whose whitespace is meaning
 * (trailing spaces, a blank line, indentation, a `//` comment ending at its
 * line), and constructs already in their normal form. 10.4 puts the same raw
 * text through the serializer itself, where it must survive too.
 */
const CANONICAL = [
  "Marks: *emphasis*, **strong**, ~~struck~~, `code`, and [a link](https://example.com/a10).",
  "",
  "1. first",
  "2. second",
  "   - nested under second",
  "",
  "- [x] done",
  "- [ ] open",
  "",
  "| Column | Means |",
  "| --- | --- |",
  "| left | the first |",
  "| right | the second |",
];
const SCRIPT_BLOCK = [
  "<script>",
  "// A line comment ends at its line break.",
  "window.e2eProbe = 1;",
  "",
  '  var indented = "kept as typed";   ',
  "</script>",
].join("\n");
const STYLE_BLOCK = ["<style>", ".probe  {", "  color: teal;   ", "}", "", "</style>"].join("\n");
const TEXTAREA_BLOCK = ['<textarea rows="4">first line', "  indented second line   ", "", "after a blank line</textarea>"].join("\n");
const SPDX = "<!-- SPDX-License-Identifier: Apache-2.0 -->";
const NOTE = "<!-- An author's note: this comment must survive every save. -->";
const PROBE_TITLE = "Normalisation probe";
const TARGET_SENTENCE = "The edit lands at the end of this sentence.";

const PROBE_MD = [
  SPDX,
  "",
  PROBE_TITLE,
  "===================",
  "",
  "This paragraph is hard wrapped in the source,",
  "so the first save joins its two lines into one.",
  "",
  "* a starred bullet",
  "* another starred bullet",
  "",
  NOTE,
  "",
  "Edit target",
  "-----------",
  "",
  TARGET_SENTENCE,
  "",
  ...CANONICAL,
  "",
  SCRIPT_BLOCK,
  "",
  STYLE_BLOCK,
  "",
  TEXTAREA_BLOCK,
  "",
  "Closing paragraph.",
  "",
].join("\n");

/** PROBE_MD with `edit` appended to the target sentence: what a save of that one edit stores, every other block as authored (ADR 0052). */
function probeEdited(edit) {
  const out = PROBE_MD.replace(`\n${TARGET_SENTENCE}\n`, `\n${TARGET_SENTENCE}${edit}\n`);
  if (out === PROBE_MD) throw new Error("the target sentence is on a line of its own in PROBE_MD");
  return out;
}

/** The lines the whole-file conversion would rewrite, which an untouched save keeps (ADR 0052). */
const AUTHORED_SHAPES = Object.freeze({
  "the setext title": `${PROBE_TITLE}\n===================`,
  "the hard-wrapped paragraph": "This paragraph is hard wrapped in the source,\nso the first save joins its two lines into one.",
  "the `*` bullets": "* a starred bullet\n* another starred bullet",
  "the setext heading above the edit": "Edit target\n-----------",
});

/**
 * 10.4: each raw construct shares its block with a line the case edits. A
 * block of raw HTML runs to the end of the line that closes it, so the span
 * after the closing tag is in the same block, and an edit to it makes the
 * splice write the whole block through the serializer (ADR 0052): the
 * script's, style's and textarea's text and the comment are then the
 * serializer's to keep byte for byte, whatever the splice keeps elsewhere.
 */
const RAW_SPANS = Object.freeze({ script: SCRIPT_BLOCK, style: STYLE_BLOCK, textarea: TEXTAREA_BLOCK, comment: NOTE });
const RAW_EDITS = Object.entries(RAW_SPANS)
  .map(([kind, block]) => `${block}<span id="raw-${kind}">After the ${kind}.</span>`)
  .join("\n\n");

/** `md` with `edit` typed at the end of every span RAW_EDITS put beside a raw construct. */
function withRawEdits(md, edit) {
  let out = md;
  for (const kind of Object.keys(RAW_SPANS)) {
    const at = out.indexOf(`<span id="raw-${kind}">`);
    if (at < 0) throw new Error(`no span raw-${kind} in the source`);
    const close = out.indexOf("</span>", at);
    out = `${out.slice(0, close)}${edit}${out.slice(close)}`;
  }
  return out;
}

/** 10.1 and 10.5: a small Markdown document. */
const SMALL_MD = ["# Small probe", "", "One paragraph of *Markdown*.", ""].join("\n");

// --- helpers ------------------------------------------------------------------

/** An owner with a session and their account (with the password, for the UI). */
async function castOwner() {
  const [acct] = await cast(target, ["owner"]);
  const session = await openSession(target, acct);
  return { acct, session };
}

/** One browser user, signed in through the UI. */
async function signedIn(ctx, acct, name = "owner") {
  const u = await ctx.users.user({ name });
  const s = await u.signInUi(acct.email, acct.password);
  precondition(s.status === "ok", `${name} signed in through /signup`);
  return u;
}

/** GET /download as `http`: the files by name, REHASH, and the version record. */
async function stored(http, docId, versionId) {
  const r = await http.get(`/download/${encodeURIComponent(docId)}/${encodeURIComponent(versionId)}`, { expect: 200 });
  const files = Object.fromEntries(zipFiles(r.buffer).map((f) => [f.rel, f.data]));
  const rehash = await rehashZip(r.buffer, { target });
  const record = await readDoc(target, `docs/${docId}/versions/${versionId}`);
  return { files, rehash: rehash.contentHash, record, zip: r.buffer };
}

/** A recorded response's JSON body, or null. */
const bodyJson = (entry) => entry.response.json().catch(() => null);

/**
 * Press "Save as new version" and return both the toast outcome and the
 * POST /commit answer, taken from the user's response log from a mark set
 * before the press, so a fast answer is never missed.
 */
async function commitInApp(u) {
  const mark = u.responseMark();
  const toast = await u.saveAsNewVersion();
  const entry = await u.waitForResponse({ method: "POST", path: "/commit" }, { since: mark, timeout: 10_000 });
  return { toast, commit: { status: entry.status, json: await bodyJson(entry) } };
}

/** The Formatting toolbar's controls, outside its trailing save group. */
async function paletteControls(u) {
  const bar = u.page.getByRole("toolbar", { name: "Formatting" });
  return bar.evaluate((el) =>
    Array.from(el.querySelectorAll(".toolbar-group button, .toolbar-group select, .toolbar-group input")).map((c) => {
      const wrap = c.parentElement;
      return {
        name: c.getAttribute("aria-label") ?? c.id,
        disabled: c.disabled,
        title: c.getAttribute("title"),
        wrapUnavailable: wrap?.classList.contains("toolbar-unavailable") ?? false,
        wrapReason: wrap?.getAttribute("data-reason") ?? null,
      };
    }),
  );
}

/** Hover the wrapper of the control named `name` and read the tooltip its ::after draws. */
async function hoverTooltip(u, name) {
  const control = u.page.getByRole("toolbar", { name: "Formatting" }).locator(`[aria-label="${name}"]`);
  const wrap = control.locator("xpath=..");
  await wrap.hover();
  return eventually(async () => {
    const t = await wrap.evaluate((el) => {
      const s = getComputedStyle(el, "::after");
      return { content: s.content, opacity: s.opacity };
    });
    if (t.opacity !== "1") throw new Error(`the tooltip of ${name} is not shown: ${JSON.stringify(t)}`);
    return t;
  }, { timeout: 5_000, interval: 100, message: `the tooltip of ${name} shows on hover` });
}

/**
 * The download choices ("Download …") of the More menu's "Download" group,
 * read until they are `want` on 2 reads running or 15 s have passed:
 * {last, reads}. The menu's entries follow the version record (DocViewer.tsx:
 * the label needs `format`, the source entry `version.sourceEntry`, the zip
 * `version.fileCount`), which can load after the frame does (the race 10.1b
 * pins for the palette), so the case asserts on the settled read, `last`,
 * and keeps every read for evidence. Never throws on a mismatch: the caller's
 * assertion is the oracle.
 */
/** Download ›'s rows that save no stored bytes: the image dialog and, on a phone, Print. */
const NOT_BYTES = /^(Images?…|Print or save as PDF)$/;

async function settledDownloads(u, want) {
  const reads = [];
  let last = null;
  await eventually(async () => {
    last = ((await u.menuGroup("Download")) ?? []).filter((l) => !NOT_BYTES.test(l));
    reads.push(last);
    return isDeepStrictEqual(last, want) ? last : false;
  }, { timeout: 15_000, interval: 250, stableSamples: 2, message: `the Download group offers ${JSON.stringify(want)}` }).catch(() => undefined);
  return { last, reads };
}

// --- 10.1 ---------------------------------------------------------------------

/** The names of the disabled controls once they are `expected` on 3 samples running; the last sample in the error otherwise. */
async function waitDisabled(u, expected, { timeout = 15_000 } = {}) {
  const want = [...expected].sort();
  return eventually(async () => {
    const got = (await paletteControls(u)).filter((c) => c.disabled).map((c) => c.name).sort();
    if (!isDeepStrictEqual(got, want)) throw new Error(`disabled ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`);
    return got;
  }, { timeout, interval: 200, stableSamples: 3, message: `the palette disables ${JSON.stringify(want)}` });
}

scenario("A10.1 a Markdown document's editor disables Underline, Font, Text colour and both Align controls with the tooltip \"Markdown cannot express this, so it would be lost the next time you save.\", and nothing else; an HTML document's editor enables them", { tiers: ["local", "prod"], timeoutMs: 180_000 }, async (ctx) => {
  const { acct, session } = await castOwner();
  const md = await publish(session.http, { body: SMALL_MD, filename: "small.md", title: "Small probe", name: "a101-md" });
  const html = await publish(session.http, { fixture: "crdt-paragraphs.html", title: "Palette contrast", name: "a101-html" });
  const u = await signedIn(ctx, acct);

  ctx.step("open the Markdown document and press Edit; read the palette once it has settled (the first render is 10.1b's)");
  await u.open(md.docId);
  await u.enterEdit();
  // The palette follows the version record, which loads after the frame can
  // (X-a10-markdown-2, case 10.1b). Here the settled palette is the oracle.
  await waitDisabled(u, Object.keys(PRESENTATION));
  const mdControls = await paletteControls(u);
  ctx.ev.json("palette-markdown", mdControls);
  assert.deepEqual(mdControls.filter((c) => c.disabled).map((c) => c.name).sort(), Object.keys(PRESENTATION).sort(), "exactly the presentation controls are disabled on Markdown (SPEC §11)");
  for (const c of mdControls.filter((x) => x.disabled)) {
    assert.ok(c.title.startsWith(DOCUMENTED_TOOLTIP), `${c.name}: the title begins with the sentence verification §8 quotes: ${JSON.stringify(c.title)}`);
    assert.deepEqual({ title: c.title, wrapUnavailable: c.wrapUnavailable, wrapReason: c.wrapReason }, { title: MARKDOWN_UNAVAILABLE, wrapUnavailable: true, wrapReason: MARKDOWN_UNAVAILABLE }, `${c.name}: disabled with the explanation, not hidden`);
  }
  for (const name of Object.keys(PRESENTATION)) {
    const t = await hoverTooltip(u, name);
    assert.equal(JSON.parse(t.content), MARKDOWN_UNAVAILABLE, `${name}: the tooltip drawn on hover`);
  }
  await u.done();

  ctx.step("open the HTML document and press Edit: the same five controls are enabled with their own titles");
  await u.open(html.docId);
  await u.enterEdit();
  await waitDisabled(u, []);
  const htmlControls = await paletteControls(u);
  assert.deepEqual(htmlControls.filter((c) => c.disabled).map((c) => c.name), [], "nothing is disabled on HTML");
  ctx.ev.json("palette-html", htmlControls);
  for (const [name, title] of Object.entries(PRESENTATION)) {
    const c = htmlControls.find((x) => x.name === name);
    assert.ok(c, `the HTML palette has ${name}`);
    assert.deepEqual({ title: c.title, wrapUnavailable: c.wrapUnavailable, wrapReason: c.wrapReason }, { title, wrapUnavailable: false, wrapReason: null }, `${name} on HTML`);
  }
  assert.deepEqual(htmlControls.map((c) => c.name), mdControls.map((c) => c.name), "both formats show the same controls in the same order: disabled, never hidden");
  await u.done();
});

scenario("A10.1b the constrained palette is in place from the editor's first render: on a Markdown document whose version record arrives late, Edit never offers the presentation controls enabled", { tiers: ["local", "prod"], timeoutMs: 180_000 }, async (ctx) => {
  const { acct, session } = await castOwner();
  const md = await publish(session.http, { body: SMALL_MD, filename: "small.md", title: "Late version probe", name: "a101b" });
  const u = await signedIn(ctx, acct);

  ctx.step("hold the version listen until explicitly released; the case timeout and finally block bound the fixture");
  const gate = await holdListen(u, (body) => body.includes(`/docs/${md.docId}`) && /"collectionId":"versions"|\/versions\/v\d+"/.test(body));
  try {
    await u.open(md.docId);
    precondition(await eventually(() => gate.heldAt.length > 0, { timeout: 10_000, interval: 50, message: "the app's version read reaches the gate" }).catch(() => false), "the version read was held");
    await u.page.evaluate(() => {
      const records = [];
      const sample = () => {
        const bar = document.querySelector('[role="toolbar"][aria-label="Formatting"]');
        if (!bar) return;
        const controls = [...bar.querySelectorAll('.toolbar-group button, .toolbar-group select, .toolbar-group input')].map((c) => ({ name: c.getAttribute('aria-label') ?? c.id, disabled: c.disabled }));
        if (controls.length) records.push(controls);
      };
      const observer = new MutationObserver(sample);
      observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['disabled'] });
      window.__a10Palette = { records, stop: () => observer.disconnect() };
      sample();
    });
    // Both deferring Edit until format readiness and opening a constrained
    // palette while loading are compliant. Never require the product to race
    // an arbitrary 8-second timeout in order to measure its first render.
    const edit = u.page.locator('.viewer-toolbar [aria-label="Edit"]').first();
    const offered = await edit.count() > 0 && await edit.isVisible() && await edit.isEnabled();
    if (offered) await edit.click();
    const held = await eventually(async () => ({ controls: await u.page.evaluate(() => window.__a10Palette.records) }), { timeout: 2_000, interval: 150, stableSamples: 3, message: "observe the held-version UI over three samples" });
    precondition(gate.records[0].releasedAt === null, "the readiness observation happens before releasing the version read");
    ctx.ev.json("palette-while-version-held", { offered, ...held });
    for (const controls of held.controls) assert.deepEqual(controls.filter((c) => PRESENTATION[c.name] && c.disabled).map((c) => c.name).sort(), Object.keys(PRESENTATION).sort(), "every palette rendered before format readiness is constrained");
    gate.release();
    if (!offered) await u.enterEdit();
    else await u.awaitEdit();
    await eventually(() => u.page.evaluate(() => window.__a10Palette.records.length > 0), { timeout: 20_000, interval: 100, message: "the first Formatting palette is recorded" });
    const renders = await u.page.evaluate(() => { const x = window.__a10Palette; x.stop(); delete window.__a10Palette; return x.records; });
    precondition(renders.length > 0, "a Formatting palette was actually rendered");
    ctx.ev.json("palette-renders", renders);
    assert.deepEqual(renders[0].filter((c) => PRESENTATION[c.name] && c.disabled).map((c) => c.name).sort(), Object.keys(PRESENTATION).sort(), "the editor's first palette on a Markdown document (SPEC §11: disabled, never silently dropped)");
  } finally {
    await u.page.evaluate(() => { window.__a10Palette?.stop(); delete window.__a10Palette; }).catch(() => undefined);
    ctx.ev.json("gate", (await gate.stop()).map((r) => ({ i: r.i, at: r.at, releasedAt: r.releasedAt, body: r.body.slice(0, 400) })));
  }
});

// --- 10.2 ---------------------------------------------------------------------

scenario("A10.2 a .md upload records format markdown, entry index.html, sourceEntry index.md and the pinned rendererVersion; Storage and the zip hold exactly both files, index.md as uploaded; headings are sections with GitHub slugs and no URL is external", { tiers: ["local", "prod"], timeoutMs: 90_000 }, async (ctx) => {
  const { session } = await castOwner();
  const bytes = Buffer.from(STORED_MD, "utf8");

  ctx.step("POST /publish with notes.md");
  const up = await publish(session.http, { body: bytes, filename: "notes.md", title: "Stored twice", name: "a102" });
  assert.equal(up.versionId, "v1");
  const docId = up.docId;

  ctx.step("the version record (verification §2)");
  const record = await readDoc(target, `docs/${docId}/versions/v1`);
  ctx.ev.json("v1-record", record);
  assert.deepEqual(
    { format: record.format, entry: record.entry, sourceEntry: record.sourceEntry, files: [...record.files].sort(), fileCount: record.fileCount },
    { format: "markdown", entry: "index.html", sourceEntry: "index.md", files: ["index.html", "index.md"], fileCount: 2 },
  );
  assert.match(String(record.rendererVersion), RENDERER_VERSION_RE, "rendererVersion names the pinned renderer");

  ctx.step("the version names exactly the two files, each stored once (SPEC §4)");
  const named = await versionObjects(target, docId, "v1", record);
  assert.deepEqual(named.map((o) => o.rel), ["index.html", "index.md"]);
  const keyOf = Object.fromEntries(named.map((o) => [o.rel, o.key]));
  const objMd = await readObject(target, keyOf["index.md"]);
  const objHtml = await readObject(target, keyOf["index.html"]);
  assert.ok(objMd && objHtml, "both stored files exist");
  assert.equal(sha(objMd), sha(bytes), "Storage's index.md is the uploaded source, byte for byte (authored source, canonical)");

  ctx.step("GET /download: the zip holds both files, the same bytes, and REHASH holds");
  const s = await stored(session.http, docId, "v1");
  assert.deepEqual(Object.keys(s.files).sort(), ["index.html", "index.md"], "the zip holds both files");
  assert.equal(sha(s.files["index.md"]), sha(bytes), "the zip's index.md is the upload");
  assert.equal(sha(s.files["index.html"]), sha(objHtml), "the zip's index.html is Storage's");
  assert.equal(s.rehash, record.contentHash, "REHASH v1: both files are inside the hashed bundle");

  ctx.step("GET /content serves the rendered entry");
  const c = await session.http.get(`/content/${encodeURIComponent(docId)}/v1/index.html`, { expect: 200 });
  assert.equal(sha(c.buffer), sha(objHtml), "what the iframe loads is the stored index.html");
  const html = objHtml.toString("utf8");
  ctx.ev.text("v1-index.html", html);

  ctx.step("the rendering: a section per heading, GitHub slugs deduped with -1, the preamble scoped, an embedded stylesheet, no external URL");
  const parser = await ctx.users.parser();
  const rendering = await parser.evaluate(inspectMarkdownRendering, html);
  ctx.ev.json("rendered-structure", rendering);
  assert.deepEqual(rendering.sections, [
    { id: "preamble", parent: null, firstTag: "p", firstText: "Before the first heading." },
    { id: "stored-twice", parent: null, firstTag: "h1", firstText: "Stored twice" },
    { id: "notes", parent: "stored-twice", firstTag: "h2", firstText: "Notes" },
    { id: "notes-1", parent: "stored-twice", firstTag: "h2", firstText: "Notes" },
  ], "section order, heading levels and nesting match the Markdown hierarchy");
  assert.ok(rendering.styleIds.length > 0, "the stylesheet is embedded");
  assert.deepEqual(rendering.external, [], "no HTML attribute, source set, refresh or CSS resource points outside the bundle");
});

// --- 10.3 ---------------------------------------------------------------------

scenario("A10.3 an in-app commit changes index.md by the edit and nothing else: the setext headings, the wrapped paragraph and the `*` bullets it did not touch keep their authored bytes, as do every comment (SPDX included) and the script, style and textarea text; a no-op commit after it is deduped:true on the same version", { tiers: ["local", "prod"], timeoutMs: 240_000 }, async (ctx) => {
  const { acct, session } = await castOwner();
  const up = await publish(session.http, { body: PROBE_MD, filename: "probe.md", title: PROBE_TITLE, name: "a103" });
  const docId = up.docId;
  const v1 = await stored(session.http, docId, "v1");
  precondition(sha(v1.files["index.md"]) === sha(Buffer.from(PROBE_MD)), "v1 stores the probe source as uploaded");

  const u = await signedIn(ctx, acct);
  await u.open(docId);
  await u.enterEdit();
  const token = `⟦r${tag()}-a103⟧`;
  ctx.step(`the owner types ${token} at the end of the target sentence and the autosave takes it`);
  await u.typeAndAutosave('[id="edit-target"] > p', token);

  ctx.step("Save as new version mints v2");
  const first = await commitInApp(u);
  assert.equal(first.toast.outcome, "published", `commit toast: ${first.toast.text}`);
  assert.deepEqual({ status: first.commit.status, versionId: first.commit.json?.versionId, deduped: first.commit.json?.deduped }, { status: 200, versionId: "v2", deduped: false });

  const v2 = await stored(session.http, docId, "v2");
  const md2 = v2.files["index.md"].toString("utf8");
  ctx.ev.text("v1-index.md", PROBE_MD);
  ctx.ev.text("v2-index.md", md2);
  ctx.ev.text("v2-index.html", v2.files["index.html"].toString("utf8"));
  assert.equal(v2.rehash, v2.record.contentHash, "REHASH v2");
  assert.deepEqual(
    { format: v2.record.format, entry: v2.record.entry, sourceEntry: v2.record.sourceEntry, files: [...v2.record.files].sort(), parentVersion: v2.record.parentVersion, publishedVia: v2.record.publishedVia },
    { format: "markdown", entry: "index.html", sourceEntry: "index.md", files: ["index.html", "index.md"], parentVersion: "v1", publishedVia: "editor" },
  );
  assert.match(String(v2.record.rendererVersion), RENDERER_VERSION_RE, "the commit records the renderer");

  ctx.step("every comment survives, the SPDX header first; script, style and textarea text is byte for byte");
  assert.ok(md2.startsWith(`${SPDX}\n`), `the SPDX header still opens the source: ${JSON.stringify(md2.slice(0, 80))}`);
  assert.equal(md2.split(NOTE).length, 2, "the author's note is there, once");
  for (const [what, block] of [["script", SCRIPT_BLOCK], ["style", STYLE_BLOCK], ["textarea", TEXTAREA_BLOCK]]) {
    assert.ok(md2.includes(`\n\n${block}\n\n`), `the ${what} is byte for byte, on lines of its own`);
  }
  assert.equal(md2.split(token).length, 2, "the edit is in the source, once");

  ctx.step("the whole diff v1 → v2 is the edit, nothing more: every block it did not touch keeps its authored bytes (ADR 0052)");
  for (const [what, lines] of Object.entries(AUTHORED_SHAPES)) {
    assert.ok(md2.includes(`\n${lines}\n`), `${what} keeps its authored lines`);
  }
  assert.deepEqual(lineHunks(probeEdited(token), md2), [], "index.md v2 is v1 + the edit, and nothing else (ADR 0052)");

  ctx.step("open v2 again, type one character and delete it; the autosave takes the no-op; Save as new version");
  // While S8 stands this session adopts the live log the commit left behind,
  // so it re-saves the pre-commit DOM rather than v2's rendering: either way
  // the content is v2's and must mint nothing. Idempotence from v2's own
  // rendering is 10.4's, which starts from a document nobody has edited.
  await u.open(docId);
  await u.enterEdit();
  await u.typeAndAutosave('[id="edit-target"] > p', "x", { thenBackspace: 1 });
  const retiring = (await readDoc(target, `docs/${docId}`)).draft;
  const second = await commitInApp(u);
  assert.deepEqual(
    { status: second.commit.status, versionId: second.commit.json?.versionId, deduped: second.commit.json?.deduped, toast: second.toast.text },
    { status: 200, versionId: "v2", deduped: true, toast: NO_CHANGES },
    "a no-op commit is deduped on the same version (SPEC §2 POST /commit, verification §9)",
  );
  const versions = (await readCollection(target, `docs/${docId}/versions`)).map((v) => v.id).sort();
  const doc = await readDoc(target, `docs/${docId}`);
  assert.deepEqual({ versions, currentVersion: doc.currentVersion, draft: doc.draft ?? null }, { versions: ["v1", "v2"], currentVersion: "v2", draft: null }, "nothing minted, the draft cleared");
  assert.deepEqual(await listObjects(target, `${draftStoragePrefix(docId, retiring)}/`), [], "the draft's objects are gone");
});

// --- 10.3b --------------------------------------------------------------------

scenario("A10.3b an in-app HTML commit preserves the complete parsed authored DOM plus the edit, including attributes and element whitespace", { tiers: ["local", "prod"], timeoutMs: 180_000 }, async (ctx) => {
  const { acct, session } = await castOwner();
  const fixture = readFixture("crdt-paragraphs.html", { raw: true }).toString("utf8");
  precondition(fixture.endsWith("</p>\n</body>\n</html>\n"), "the fixture ends as authored HTML usually does");
  const up = await publish(session.http, { fixture: "crdt-paragraphs.html", title: "Bytes outside the edit", name: "a103b" });
  const docId = up.docId;

  const u = await signedIn(ctx, acct);
  await u.open(docId);
  await u.enterEdit();
  const token = `⟦r${tag()}-a103b⟧`;
  ctx.step(`the owner types ${token} at the end of #e2e-1, the autosave takes it, Save as new version`);
  await u.typeAndAutosave("#e2e-1", token);
  const done = await commitInApp(u);
  assert.equal(done.toast.outcome, "published", `commit toast: ${done.toast.text}`);
  assert.equal(done.commit.json?.versionId, "v2");

  // X-a10-markdown-1 retained behavior: parsing moves document-boundary
  // whitespace before editing starts. Compare the complete parsed DOM, not a
  // filtered fingerprint: author attributes and whitespace inside elements
  // remain part of the oracle, and editor overrides must not reach the save.
  const v2 = await stored(session.http, docId, "v2");
  const html2 = v2.files["index.html"].toString("utf8");
  ctx.ev.text("v2-index.html", html2);
  const at = fixture.indexOf("</p>", fixture.indexOf('id="e2e-1"'));
  const expected = `${fixture.slice(0, at)}${token}${fixture.slice(at)}`;
  const parser = await ctx.users.parser();
  const [before, after] = await parser.evaluate((sources) => sources.map((html) => {
    const doc = new DOMParser().parseFromString(html, "text/html");
    return { doctype: doc.doctype ? [doc.doctype.name, doc.doctype.publicId, doc.doctype.systemId] : null, html: doc.documentElement.outerHTML };
  }), [expected, html2]);
  ctx.ev.json("parsed-documents", { expected: before, stored: after });
  assert.deepEqual(after, before, "v2 preserves the complete parsed authored DOM plus the edit");
});

// --- 10.4 ---------------------------------------------------------------------

/* Publish md' as a separate document to prove the second editor starts from
 * the rendered source itself, independently of any live session. */
scenario("A10.4 an edited block is written by the serializer once and then never changes: md' (a save that edits the lines sharing a block with a script, a style, a textarea and a comment) keeps each byte for byte, and md'' (md' published alone, the same lines edited again) is md' plus that edit", { tiers: ["local", "prod"], timeoutMs: 240_000 }, async (ctx) => {
  const { acct, session } = await castOwner();
  const sample = readSample(target, "markdown-reference");
  const inputBytes = Buffer.from(`${sample.bytes.toString("utf8").replace(/\n*$/, "")}\n\n${RAW_EDITS}\n`, "utf8");
  const input = inputBytes.toString("utf8");
  const up = await publish(session.http, { body: inputBytes, filename: sample.filename, title: sample.title, name: "a104" });
  const docId = up.docId;
  const u = await signedIn(ctx, acct);
  const first = `⟦r${tag()}-a104a⟧`;
  const again = `⟦r${tag()}-a104b⟧`;

  ctx.step(`md → html → md': type ${first} after the script, the style, the textarea and the comment, each in its own block, and Save as new version`);
  await u.open(docId);
  await u.enterEdit();
  for (const kind of Object.keys(RAW_SPANS)) await u.typeAndAutosave(`#raw-${kind}`, first);
  const committed = await commitInApp(u);
  precondition(committed.toast.outcome === "published" && committed.commit.json?.versionId === "v2", `the save of the edits minted v2 (${committed.toast.text})`);
  const v2 = await stored(session.http, docId, "v2");
  const md1 = v2.files["index.md"].toString("utf8");
  ctx.ev.text("md-prime.md", md1);
  ctx.step(`md' is ${md1.length} characters; md was ${inputBytes.length} bytes`);
  assert.equal(md1.split(first).length - 1, Object.keys(RAW_SPANS).length, "each edit is in md', once");

  ctx.step("md' → html': publish md' as a document of its own, whose rendering must be v2's index.html");
  const second = await publish(session.http, { body: v2.files["index.md"], filename: sample.filename, title: sample.title, name: "a104-second" });
  const html1 = await stored(session.http, second.docId, "v1");
  precondition(
    sha(html1.files["index.md"]) === sha(v2.files["index.md"]) && sha(html1.files["index.html"]) === sha(v2.files["index.html"]),
    "md' published alone is stored as md' and renders to v2's index.html byte for byte (the second pass starts from html')",
  );

  ctx.step(`html' → md'': open it, type ${again} after each of the same lines, let the autosave write the draft`);
  await u.open(second.docId);
  await u.enterEdit();
  for (const kind of Object.keys(RAW_SPANS)) await u.typeAndAutosave(`#raw-${kind}`, again);
  // The draft's own object, never GET /draft: that falls back to v1's file
  // for anything the draft lacks, and would compare md' with itself.
  const doc = await readDoc(target, `docs/${second.docId}`);
  precondition(doc.draft?.baseVersion === "v1" && doc.draft?.sourceEntry === "index.md", `the autosave wrote a Markdown draft of md': ${JSON.stringify(doc.draft ?? null)}`);
  const draftObject = await readDraftObject(target, second.docId, "index.md");
  precondition(draftObject !== null, "the draft holds its own index.md");
  const md2 = draftObject.toString("utf8");
  ctx.ev.text("md-second.md", md2);
  const served = await session.http.get(`/draft/${encodeURIComponent(second.docId)}/index.md`, { expect: 200 });
  assert.equal(sha(served.buffer), sha(draftObject), "GET /draft serves the draft's own index.md");
  assert.deepEqual(lineHunks(withRawEdits(md1, again), md2), [], "md'' === md' plus the second edit (SPEC §11)");
  for (const raw of [SCRIPT_BLOCK, STYLE_BLOCK, TEXTAREA_BLOCK, SPDX, NOTE]) {
    const expectedCopies = input.split(raw).length - 1;
    precondition(expectedCopies > 0, "the input includes each raw construct");
    assert.equal(md1.split(raw).length - 1, expectedCopies, "the first pass keeps each raw block and comment byte for byte");
    assert.equal(md2.split(raw).length - 1, expectedCopies, "the second pass keeps each raw block and comment byte for byte");
  }
  await u.done();
});

// --- 10.5 ---------------------------------------------------------------------

scenario("A10.5 the More menu of a Markdown document offers the rendered HTML, the Markdown source and a zip, each the stored bytes; a single-file HTML document offers the HTML alone; get_document returns the Markdown source", { tiers: ["local", "prod"], timeoutMs: 180_000 }, async (ctx) => {
  const { acct, session } = await castOwner();
  const mdBytes = Buffer.from(SMALL_MD, "utf8");
  const md = await publish(session.http, { body: mdBytes, filename: "small.md", title: "Download probe", name: "a105-md" });
  const html = await publish(session.http, { fixture: "crdt-paragraphs.html", title: "Download contrast", name: "a105-html" });
  const mdStored = await stored(session.http, md.docId, "v1");
  const htmlStored = await stored(session.http, html.docId, "v1");
  const u = await signedIn(ctx, acct);

  ctx.step("the Markdown document's Download group, once the version record has loaded");
  await u.open(md.docId);
  const MD_CHOICES = ["Rendered HTML", "Markdown source", "All files (.zip)"];
  const mdGroup = await settledDownloads(u, MD_CHOICES);
  ctx.ev.json("download-group-markdown", mdGroup);
  assert.deepEqual(mdGroup.last, MD_CHOICES, "the three choices (verification §8)");
  const rendered = await u.download("Rendered HTML");
  assert.deepEqual({ ext: rendered.filename.endsWith(".html"), sha: sha(rendered.bytes) }, { ext: true, sha: sha(mdStored.files["index.html"]) }, `the rendered HTML is the stored index.html (${rendered.filename})`);
  const source = await u.download("Markdown source");
  assert.deepEqual({ ext: source.filename.endsWith(".md"), sha: sha(source.bytes) }, { ext: true, sha: sha(mdBytes) }, `the source is the uploaded index.md (${source.filename})`);
  const zip = await u.download("All files (.zip)");
  const inZip = Object.fromEntries(zipFiles(zip.bytes).map((f) => [f.rel, sha(f.data)]));
  assert.deepEqual({ ext: zip.filename.endsWith(".zip"), files: inZip }, { ext: true, files: { "index.html": sha(mdStored.files["index.html"]), "index.md": sha(mdBytes) } }, `the zip holds both stored files (${zip.filename})`);

  ctx.step("the single-file HTML document's Download group");
  await u.open(html.docId);
  const htmlGroup = await settledDownloads(u, ["HTML"]);
  ctx.ev.json("download-group-html", htmlGroup);
  assert.deepEqual(htmlGroup.last, ["HTML"], "the HTML alone");
  const entry = await u.download("HTML");
  assert.equal(sha(entry.bytes), sha(htmlStored.files["index.html"]), "the HTML is the stored entry");

  ctx.step("get_document over MCP returns the Markdown source, never the rendering");
  const { token } = await mintToken(session, { name: "e2e a10.5 mcp", channel: "mcp" });
  const mcp = ctx.mcp({ token, actor: "owner-mcp" });
  await mcp.initialize();
  const got = await mcp.ok("get_document", { id: md.docId });
  assert.deepEqual(
    { version: got.version, format: got.format, sourceFile: got.sourceFile, truncated: got.truncated, sha: sha(Buffer.from(got.source, "utf8")) },
    { version: "v1", format: "markdown", sourceFile: "index.md", truncated: false, sha: sha(mdBytes) },
    "get_document returns the uploaded Markdown source, never the rendering (verification §10)",
  );
  const asHtml = await mcp.ok("get_document", { id: html.docId });
  assert.deepEqual({ format: asHtml.format, sourceFile: asHtml.sourceFile }, { format: "html", sourceFile: "index.html" }, "an HTML document's source is its entry");
});

// --- 10.6 ---------------------------------------------------------------------

/** Pages the renderer before `bikeshed-2` drew, made by running it (functions/test/markdown-splice.test.js keeps them). */
const DRAWN_BEFORE = JSON.parse(readFileSync(new URL("../../../functions/test/fixtures/drawn-before.json", import.meta.url), "utf8"));

/**
 * Make v1 the version that renderer stored: its page in place of today's, and
 * its version on the record. No running stack holds one, and nothing but the
 * operator's credential could put one there.
 */
async function storeAsBefore(docId, page) {
  const { db, bucket } = adminFor(target);
  const ref = db.doc(`docs/${docId}/versions/v1`);
  const record = (await ref.get()).data();
  precondition(record.layout === "blobs", "v1 lists its files");
  const at = record.files.indexOf("index.html");
  const bytes = Buffer.from(page, "utf8");
  await bucket.file(`docs/${docId}/blobs/${sha(bytes)}`).save(bytes, { contentType: "text/html; charset=utf-8" });
  const hashes = record.hashes.map((h, i) => (i === at ? sha(bytes) : h));
  await ref.update({ hashes, rendererVersion: DRAWN_BEFORE.rendererVersion, ...(Array.isArray(record.sizes) ? { sizes: record.sizes.map((n, i) => (i === at ? bytes.length : n)) } : {}) });
}

scenario("A10.6 a version an earlier renderer drew, edited, left with Done, opened again, edited and published, changes index.md by the words typed and nothing else: its front matter is there once and its alerts and footnotes as they were written", { tiers: ["local"], timeoutMs: 240_000 }, async (ctx) => {
  const { acct, session } = await castOwner();
  const { source, html } = DRAWN_BEFORE.pages.everything;
  const up = await publish(session.http, { body: source, filename: "plan.md", title: "Plan", name: "a106" });
  const docId = up.docId;
  await storeAsBefore(docId, html.replace("{theme}", () => `<style id="bshd-md-theme">\n${DRAWN_BEFORE.theme}\n</style>`));

  const WORDS = "Some words here.";
  const sentence = '[id="plan"] > p';
  const frameText = async (u) => (await u.frame()).evaluate(() => document.body.innerText);
  const draftIs = async (want, what) => {
    const md = (await readDraftObject(target, docId, "index.md")).toString("utf8");
    ctx.ev.text(`${what.replace(/\W+/g, "-")}.md`, md);
    assert.deepEqual(lineHunks(want, md), [], `${what}: index.md is v1's but for the words typed`);
    assert.equal(sha(Buffer.from(md)), sha(Buffer.from(want)), `${what}: byte for byte`);
  };

  const u = await signedIn(ctx, acct);
  await u.open(docId);
  await u.enterEdit({ waitShared: true });
  const opened = await frameText(u);
  precondition(opened.includes("status: draft") && opened.includes("[!NOTE]") && !opened.includes("[^1]"), "the editor opens on the page as the earlier renderer drew it");
  const one = ` ⟦r${tag()}-one⟧`;
  ctx.step("the first session types in one paragraph");
  await u.typeAndAutosave(sentence, one);
  const first = source.replace(WORDS, `${WORDS}${one}`);
  await draftIs(first, "the first session");
  await u.done();

  ctx.step("the second session opens on the live log's body, which is still the earlier renderer's");
  await u.open(docId);
  await u.enterEdit({ waitShared: true });
  const again = await frameText(u);
  precondition(again.includes("status: draft") && again.includes("[!NOTE]") && again.includes(one.trim()), "the log puts the earlier renderer's body back");
  const head = await (await u.frame()).evaluate(() => document.head.innerHTML);
  precondition(head.includes(".markdown-alert-title"), "under the head of a draft today's renderer drew");
  const two = ` ⟦r${tag()}-two⟧`;
  await u.typeAndAutosave(sentence, two);
  const second = source.replace(WORDS, `${WORDS}${one}${two}`);
  await draftIs(second, "the second session");

  ctx.step("Save as new version publishes exactly that, drawn by today's renderer");
  const commit = await commitInApp(u);
  assert.equal(commit.toast.outcome, "published", `commit toast: ${commit.toast.text}`);
  const v2 = await stored(session.http, docId, "v2");
  assert.equal(v2.files["index.md"].toString("utf8"), second, "v2's index.md is v1's but for the words typed");
  const page = v2.files["index.html"].toString("utf8");
  assert.ok(!page.slice(page.indexOf("<body>")).includes("status: draft"), "the front matter is hidden");
  assert.equal(page.split('class="markdown-alert-title"').length - 1, 2, "both alerts are callouts");
  assert.ok(page.includes("[^1]: Source."), "a footnote's text is on the page");
});

scenario("A10.7 a Markdown document's own zip is its next version: sent back as it came it is deduplicated, with index.md changed it is v2, still Markdown and drawn again, and without index.md it is refused", { tiers: ["local", "prod"], timeoutMs: 90_000 }, async (ctx) => {
  const { session } = await castOwner();
  const up = await publish(session.http, { body: await zipBundle({ "index.md": "# First\n\n![A dot](dot.svg)\n", "dot.svg": '<svg xmlns="http://www.w3.org/2000/svg"/>' }, target), filename: "notes.zip", title: "Sent back", name: "a107" });
  precondition(up.versionId === "v1", "the Markdown bundle published as v1");
  const docId = up.docId;
  const v1 = await stored(session.http, docId, "v1");
  precondition(v1.record.format === "markdown" && v1.files["index.html"], "the zip holds the Markdown and the page drawn from it");

  ctx.step("the zip GET /download gave, sent back as it came");
  const same = await updateUpload(session.http, docId, { body: v1.zip, filename: `${docId}-v1.zip`, baseVersion: "v1" });
  assert.deepEqual({ status: same.status, versionId: same.json?.versionId, deduped: same.json?.deduped }, { status: 200, versionId: "v1", deduped: true }, `the document's own zip is taken back: ${JSON.stringify(same.json)}`);

  ctx.step("the same files with index.md changed");
  const source = "# Second\n\n![A dot](dot.svg)\n";
  const edited = await updateUpload(session.http, docId, { body: await zipBundle({ ...v1.files, "index.md": source }, target), filename: "edited.zip", baseVersion: "v1" });
  assert.deepEqual({ status: edited.status, versionId: edited.json?.versionId, deduped: edited.json?.deduped }, { status: 200, versionId: "v2", deduped: false }, `the changed zip is the next version: ${JSON.stringify(edited.json)}`);
  const v2 = await stored(session.http, docId, "v2");
  assert.deepEqual({ format: v2.record.format, entry: v2.record.entry, sourceEntry: v2.record.sourceEntry, files: Object.keys(v2.files).sort() }, { format: "markdown", entry: "index.html", sourceEntry: "index.md", files: ["dot.svg", "index.html", "index.md"] });
  assert.equal(v2.files["index.md"].toString("utf8"), source);
  const page = v2.files["index.html"].toString("utf8");
  assert.ok(page.includes("Second") && !page.includes("First"), "the page is drawn from the new Markdown, not taken from the zip");

  ctx.step("without index.md the files are an HTML page, which a Markdown document does not take");
  const { "index.md": _source, ...rest } = v1.files;
  const refused = await updateUpload(session.http, docId, { body: await zipBundle(rest, target), filename: "page.zip", baseVersion: "v2" });
  assert.deepEqual({ status: refused.status, error: refused.json?.error }, { status: 400, error: "This document is Markdown, so an update to it cannot be HTML." });
  assert.equal((await readDoc(target, `docs/${docId}`)).currentVersion, "v2", "the refusal minted nothing");
});
