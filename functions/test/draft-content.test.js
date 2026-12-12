// SPDX-License-Identifier: Apache-2.0
// What a draft save stores: untouched Markdown and the HTML prolog are kept (SPEC §11).

const test = require("node:test");
const assert = require("node:assert/strict");

const { draftContent } = require("../lib/lib/draftcontent.js");
const { renderMarkdown } = require("../lib/lib/markdown/render.js");
const { htmlToMarkdown } = require("../lib/lib/markdown/serialize.js");
const { logger } = require("firebase-functions/v2");

const MD = "---\ntitle: Plan\n---\n\nThe first paragraph\nwraps here.\n\n* one\n* two\n";
const mdVersion = { format: "markdown", entry: "index.html", sourceEntry: "index.md" };
const htmlVersion = { format: "html", entry: "index.html", versionId: "v3" };
/** No HTML page is read in a Markdown save. */
const noEnds = async () => assert.fail("a Markdown save read an HTML page's ends");
/** No Markdown source is read in an HTML save. */
const noSource = async () => assert.fail("an HTML save read a Markdown source");
/** An HTML base read whole, as readVersionEnds gives a small page. */
const whole = (page) => async () => ({ head: page, tail: page, whole: true });

test("an edit keeps the front matter and the blocks it left alone", async () => {
  const edited = renderMarkdown(MD, { title: "Plan" }).html.replace("The first paragraph", "The second paragraph");
  const asked = [];
  const out = await draftContent({ version: mdVersion, html: edited, title: "Plan", read: async (rel) => (asked.push(rel), MD), readEnds: noEnds });
  assert.deepEqual(asked, ["index.md"]);
  assert.equal(out.markdown, "---\ntitle: Plan\n---\n\nThe second paragraph wraps here.\n\n* one\n* two\n");
  assert.equal(out.html, renderMarkdown(out.markdown, { title: "Plan" }).html);
});

test("a Markdown version without a sourceEntry reads index.md", async () => {
  const asked = [];
  await draftContent({ version: { format: "markdown", entry: "index.html" }, html: renderMarkdown(MD, {}).html, read: async (rel) => (asked.push(rel), MD), readEnds: noEnds });
  assert.deepEqual(asked, ["index.md"]);
});

test("no base gives today's whole-file output", async () => {
  const html = renderMarkdown(MD, { title: "Plan" }).html;
  const out = await draftContent({ version: mdVersion, html, title: "Plan", read: async () => null, readEnds: noEnds });
  assert.equal(out.markdown, htmlToMarkdown(html));
});

test("a read that throws still saves, as today", async () => {
  const html = renderMarkdown(MD, { title: "Plan" }).html;
  const out = await draftContent({ version: mdVersion, html, title: "Plan", read: async () => { throw new Error("storage down"); }, readEnds: noEnds });
  assert.equal(out.markdown, htmlToMarkdown(html));
});

test("an HTML base gives the prolog kept", async () => {
  const base = "<!doctype html>\n<!-- licence -->\n<html><body>a</body></html>\n";
  // What a browser posts: the newline after </html> has moved into <body>.
  const html = "<!DOCTYPE html>\n<html><head></head><body>b\n</body></html>";
  const out = await draftContent({ version: htmlVersion, html, read: noSource, readEnds: whole(base) });
  assert.deepEqual(out, { html: "<!doctype html>\n<!-- licence -->\n<html><head></head><body>b</body></html>\n" });
});

test("an HTML save with no base, or a throwing read, is stored as posted", async () => {
  const html = "<!DOCTYPE html>\n<html><body>b</body></html>";
  assert.deepEqual(await draftContent({ version: htmlVersion, html, read: noSource, readEnds: async () => null }), { html });
  assert.deepEqual(await draftContent({ version: htmlVersion, html, read: noSource, readEnds: async () => { throw new Error("x"); } }), { html });
});

test("a splice that throws falls back to the whole-file save under the base's front matter", async () => {
  const html = renderMarkdown(MD, { title: "Plan" }).html;
  const out = await draftContent({ version: mdVersion, html, title: "Plan", read: async () => MD, readEnds: noEnds, splice: () => { throw new Error("boom"); } });
  assert.equal(out.markdown, "---\ntitle: Plan\n---\n" + htmlToMarkdown(html));
  assert.equal(out.html, renderMarkdown(out.markdown, { title: "Plan" }).html);
});

test("an HTML save reads only the page's two ends, and works on them", async () => {
  const base = "<!doctype html>\n<!-- licence -->\n<html><body>a</body></html>\n";
  const html = "<!DOCTYPE html>\n<html><head></head><body>b\n</body></html>";
  const asked = [];
  const ends = { head: base.slice(0, 40), tail: base.slice(-20), whole: false };
  const out = await draftContent({ version: htmlVersion, html, read: noSource, readEnds: async (rel) => (asked.push(rel), ends) });
  assert.deepEqual(asked, ["index.html"]);
  assert.deepEqual(out, { html: "<!doctype html>\n<!-- licence -->\n<html><head></head><body>b</body></html>\n" });
});

/** Every warning `fn` logs, as [message, fields]. */
async function warnings(t, fn) {
  const warn = t.mock.method(logger, "warn", () => {});
  await fn();
  return warn.mock.calls.map((c) => c.arguments);
}

test("a save that keeps its base logs nothing", async (t) => {
  const edited = renderMarkdown(MD, { title: "Plan" }).html.replace("The first paragraph", "The second paragraph");
  const base = "<!doctype html>\n<html><body>a</body></html>\n";
  assert.deepEqual(await warnings(t, async () => {
    await draftContent({ version: { ...mdVersion, versionId: "v2" }, docId: "d", html: edited, title: "Plan", read: async () => MD, readEnds: noEnds });
    await draftContent({ version: htmlVersion, docId: "d", html: "<!DOCTYPE html>\n<html><head></head><body>b\n</body></html>", read: noSource, readEnds: whole(base) });
  }), []);
});

test("a save that does not keep its base logs why, with ids and never content", async (t) => {
  const md = { ...mdVersion, versionId: "v2" };
  const html = renderMarkdown(MD, { title: "Plan" }).html.replace("The first paragraph", "The second paragraph");
  const page = "<!DOCTYPE html>\n<html><head></head><body>secret words\n</body></html>";
  const cases = [
    ["base-missing", md, { read: async () => null, readEnds: noEnds }],
    ["base-error", md, { read: async () => { throw new Error("storage down"); }, readEnds: noEnds }],
    ["splice-threw", md, { read: async () => MD, readEnds: noEnds, splice: () => { throw new Error("boom"); } }],
    ["fallback-refused", md, { read: async () => MD, readEnds: noEnds, splice: () => ({ markdown: "x\n", spliced: false, reason: "fallback-refused" }) }],
    ["fallback-oversize", md, { read: async () => MD, readEnds: noEnds, splice: () => ({ markdown: "x\n", spliced: false, reason: "fallback-oversize" }) }],
    ["fallback-block-pairs", md, { read: async () => MD, readEnds: noEnds, splice: () => ({ markdown: "x\n", spliced: false, reason: "fallback-block-pairs" }) }],
    ["base-missing", htmlVersion, { read: noSource, readEnds: async () => null }],
    ["base-error", htmlVersion, { read: noSource, readEnds: async () => { throw new Error("storage down"); } }],
  ];
  for (const [reason, version, io] of cases) {
    const logged = await warnings(t, () => draftContent({ version, docId: "d", html: version.format === "html" ? page : html, title: "Plan", ...io }));
    assert.equal(logged.length, 1, reason);
    const [message, fields] = logged[0];
    assert.equal(typeof message, "string");
    assert.deepEqual(fields, { docId: "d", versionId: version.versionId, format: version.format, reason }, reason);
    assert.doesNotMatch(JSON.stringify(logged), /secret words|second paragraph|Plan/, `${reason}: no content or title`);
    t.mock.restoreAll();
  }
});

test("the real splice's fallback is logged with its own reason", async (t) => {
  // The check refuses: kept as written, the code block would read as part of the list.
  const base = "- item\n\nPara\n\n    code\n";
  const html = renderMarkdown(base).html.replace("<p>Para</p>\n", "");
  const logged = await warnings(t, () => draftContent({ version: { ...mdVersion, versionId: "v2" }, docId: "d", html, read: async () => base, readEnds: noEnds }));
  assert.deepEqual(logged.map(([, f]) => f.reason), ["fallback-refused"]);
});

test("a Markdown save names its base, so the splice can keep what it works out about it", async () => {
  const seen = [];
  const splice = (base, html, opts) => (seen.push(opts), { markdown: base, spliced: true });
  const html = renderMarkdown(MD, { title: "Plan" }).html;
  await draftContent({ version: { ...mdVersion, versionId: "v2" }, docId: "d", html, read: async () => MD, readEnds: noEnds, splice });
  await draftContent({ version: { ...mdVersion, versionId: "v2", sourceEntry: "notes/index.md" }, docId: "d", html, read: async () => MD, readEnds: noEnds, splice });
  // Without a document or a version there is no name to keep it by.
  await draftContent({ version: mdVersion, html, read: async () => MD, readEnds: noEnds, splice });
  assert.deepEqual(seen.map(({ cacheKey }) => ({ cacheKey })), [{ cacheKey: "d@v2/index.md" }, { cacheKey: "d@v2/notes/index.md" }, { cacheKey: undefined }]);
});

test("a save of a page an earlier renderer drew, by its version's record, keeps its front matter once and its alerts", async () => {
  const { rendererVersion, theme, pages } = require("./fixtures/drawn-before.json");
  const { source, html } = pages["alerts-and-yaml"];
  const page = html.replace("{theme}", () => `<style id="bshd-md-theme">\n${theme}\n</style>`);
  const version = { ...mdVersion, versionId: "v1", record: { rendererVersion } };
  const save = (edited) => draftContent({ version, docId: "old", html: edited, title: "Plan", read: async () => source, readEnds: noEnds });
  assert.equal((await save(page)).markdown, source);
  const out = await save(page.replace("Some words here.", "Other words here."));
  assert.equal(out.markdown, source.replace("Some words here.", "Other words here."));
  assert.doesNotMatch(out.html, /title: Plan/, "and the draft hides it, as every page drawn from now on does");
  assert.match(out.html, /markdown-alert-tip/);
});

test("repeated oversize saves of one version log one warning within ten minutes", async (t) => {
  let now = 1_000_000;
  t.mock.method(Date, "now", () => now);
  const md = { ...mdVersion, versionId: "v-rate" };
  const save = (docId) => draftContent({
    version: md, docId, html: "<p>x</p>", read: async () => MD, readEnds: noEnds,
    splice: () => ({ markdown: "x\n", spliced: false, reason: "fallback-oversize" }),
  });
  const logged = await warnings(t, async () => {
    await save("rate-doc");
    await save("rate-doc");
    await save("other-doc");
    now += 11 * 60 * 1000;
    await save("rate-doc");
  });
  assert.deepEqual(logged.map(([, f]) => f.docId), ["rate-doc", "other-doc", "rate-doc"]);
});
