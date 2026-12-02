// SPDX-License-Identifier: Apache-2.0
// What a draft save stores: untouched Markdown and the HTML prolog are kept (SPEC §11).

const test = require("node:test");
const assert = require("node:assert/strict");

const { draftContent } = require("../lib/lib/draftcontent.js");
const { renderMarkdown } = require("../lib/lib/markdown/render.js");
const { htmlToMarkdown } = require("../lib/lib/markdown/serialize.js");

const MD = "---\ntitle: Plan\n---\n\nThe first paragraph\nwraps here.\n\n* one\n* two\n";
const mdVersion = { format: "markdown", entry: "index.html", sourceEntry: "index.md" };
const htmlVersion = { format: "html", entry: "index.html" };

test("an edit keeps the front matter and the blocks it left alone", async () => {
  const edited = renderMarkdown(MD, { title: "Plan" }).html.replace("The first paragraph", "The second paragraph");
  const asked = [];
  const out = await draftContent({ version: mdVersion, html: edited, title: "Plan", read: async (rel) => (asked.push(rel), MD) });
  assert.deepEqual(asked, ["index.md"]);
  assert.equal(out.markdown, "---\ntitle: Plan\n---\n\nThe second paragraph wraps here.\n\n* one\n* two\n");
  assert.equal(out.html, renderMarkdown(out.markdown, { title: "Plan" }).html);
});

test("a Markdown version without a sourceEntry reads index.md", async () => {
  const asked = [];
  await draftContent({ version: { format: "markdown", entry: "index.html" }, html: renderMarkdown(MD, {}).html, read: async (rel) => (asked.push(rel), MD) });
  assert.deepEqual(asked, ["index.md"]);
});

test("no base gives today's whole-file output", async () => {
  const html = renderMarkdown(MD, { title: "Plan" }).html;
  const out = await draftContent({ version: mdVersion, html, title: "Plan", read: async () => null });
  assert.equal(out.markdown, htmlToMarkdown(html));
});

test("a read that throws still saves, as today", async () => {
  const html = renderMarkdown(MD, { title: "Plan" }).html;
  const out = await draftContent({ version: mdVersion, html, title: "Plan", read: async () => { throw new Error("storage down"); } });
  assert.equal(out.markdown, htmlToMarkdown(html));
});

test("an HTML base gives the prolog kept", async () => {
  const base = "<!doctype html>\n<!-- licence -->\n<html><body>a</body></html>\n";
  // What a browser posts: the newline after </html> has moved into <body>.
  const html = "<!DOCTYPE html>\n<html><head></head><body>b\n</body></html>";
  const out = await draftContent({ version: htmlVersion, html, read: async () => base });
  assert.deepEqual(out, { html: "<!doctype html>\n<!-- licence -->\n<html><head></head><body>b</body></html>\n" });
});

test("an HTML save with no base, or a throwing read, is stored as posted", async () => {
  const html = "<!DOCTYPE html>\n<html><body>b</body></html>";
  assert.deepEqual(await draftContent({ version: htmlVersion, html, read: async () => null }), { html });
  assert.deepEqual(await draftContent({ version: htmlVersion, html, read: async () => { throw new Error("x"); } }), { html });
});

test("a splice that throws falls back to the whole-file save under the base's front matter", async () => {
  const html = renderMarkdown(MD, { title: "Plan" }).html;
  const out = await draftContent({ version: mdVersion, html, title: "Plan", read: async () => MD, splice: () => { throw new Error("boom"); } });
  assert.equal(out.markdown, "---\ntitle: Plan\n---\n" + htmlToMarkdown(html));
  assert.equal(out.html, renderMarkdown(out.markdown, { title: "Plan" }).html);
});
