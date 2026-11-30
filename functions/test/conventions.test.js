// SPDX-License-Identifier: Apache-2.0
// Every text an agent reads states how a page carries its files and how speaker notes are written, word for word (SPEC §6, §26).

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync, readdirSync, existsSync, statSync } = require("node:fs");
const { join, relative } = require("node:path");
const { execFileSync } = require("node:child_process");

const { FILES_CONVENTION, FILES_CONVENTION_SHORT, NOTES_CONVENTION, SPEAKER_NOTES_SELECTOR } = require("../lib/lib/conventions.js");
const { TOOLS } = require("../lib/mcp/tools.js");

const ROOT = join(__dirname, "..", "..");
const read = (rel) => readFileSync(join(ROOT, rel), "utf8");
/** Markdown's emphasis and code marks, and line breaks, are not words. */
const plain = (text) => text.replace(/\*\*|`/g, "").replace(/\s+/g, " ");
/** An HTML page's words: its tags dropped and its entities read. */
const words = (html) =>
  plain(
    html
      .replace(/<[^>]+>/g, "")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&rsquo;|&#8217;/g, "'")
      .replace(/&hellip;/g, "…")
      .replace(/&amp;/g, "&"),
  );
const says = (text, paragraph) => plain(text).includes(plain(paragraph));

/** Every file under a folder, as paths from the repository's root. */
function walk(rel) {
  const out = [];
  for (const name of readdirSync(join(ROOT, rel))) {
    const path = join(rel, name);
    if (statSync(join(ROOT, path)).isDirectory()) out.push(...walk(path));
    else out.push(path);
  }
  return out;
}

const NOTES_IN = [
  "docs/agents/agent-guide.md",
  "app/public/llms.txt",
  "claude-plugin/skills/bs-publish/SKILL.md",
  "app/public/skills/bs-publish/SKILL.md",
  "claude-plugin/skills/bs-design/SKILL.md",
  "app/public/skills/bs-design/SKILL.md",
  "claude-plugin/skills/bs-design/references/design-rules.md",
  "app/public/skills/bs-design/references/design-rules.md",
  "docs/development/authoring-templates.md",
];
const FILES_IN = ["docs/agents/agent-guide.md", "app/public/llms.txt", "claude-plugin/skills/bs-publish/SKILL.md", "app/public/skills/bs-publish/SKILL.md"];

test("each convention is one paragraph, and the short form says the files rule in one sentence", () => {
  assert.match(NOTES_CONVENTION, /^Speaker notes are an <aside class="speaker-notes">/);
  assert.match(FILES_CONVENTION, /^Publish a page with its pictures/);
  assert.equal(FILES_CONVENTION_SHORT.split(". ").length, 1, "one sentence");
  for (const p of [NOTES_CONVENTION, FILES_CONVENTION, FILES_CONVENTION_SHORT]) assert.doesNotMatch(p, /`|\*\*/, "plain words, so every surface can carry them");
});

test("every agent-facing text states how speaker notes are written, word for word", () => {
  for (const rel of NOTES_IN) assert.ok(says(read(rel), NOTES_CONVENTION), `${rel} does not state the speaker notes convention`);
  assert.ok(words(read("content/docs-developers/bundle/index.html")).includes(plain(NOTES_CONVENTION)), "the developer guide");
  // Negative control: a text that never mentions notes is found wanting.
  assert.equal(says(read("claude-plugin/skills/bs-comment/SKILL.md"), NOTES_CONVENTION), false);
});

test("every template whose page carries speaker notes says how they are written in its AGENTS.md", () => {
  const withNotes = walk("content/templates").filter((p) => /\/bundle\/[^/]+\.html$/.test(p) && read(p).includes('class="speaker-notes"'));
  assert.ok(withNotes.length >= 20, `${withNotes.length} templates carry notes`);
  for (const page of withNotes) {
    const agents = join(page, "..", "AGENTS.md");
    assert.ok(existsSync(join(ROOT, agents)), `${relative(ROOT, join(ROOT, agents))} is missing`);
    assert.ok(says(read(agents), NOTES_CONVENTION), `${agents} does not state the speaker notes convention`);
  }
});

test("the agent guide, its served copy and the publishing skill state how a page carries its files, word for word", () => {
  for (const rel of FILES_IN) assert.ok(says(read(rel), FILES_CONVENTION), `${rel} does not state the files convention`);
  assert.ok(words(read("content/docs-developers/bundle/index.html")).includes(plain(FILES_CONVENTION)), "the developer guide");
  // And nothing there still blesses an inlined picture.
  for (const rel of FILES_IN) assert.doesNotMatch(plain(read(rel)), /data: URI still works/, `${rel} still says a data: URI works`);
});

test("the tools that publish, and the command line's help, say it in one sentence", () => {
  for (const name of ["publish_document", "update_document"]) {
    const tool = TOOLS.find((t) => t.name === name);
    assert.ok(tool.description.includes(FILES_CONVENTION_SHORT), `${name}'s description`);
  }
  const help = execFileSync(process.execPath, [join(ROOT, "cli", "src", "index.mjs"), "--help"], { encoding: "utf8" });
  assert.ok(plain(help).includes(plain(FILES_CONVENTION_SHORT)), "bikeshed --help");
  // Negative control: a tool that publishes nothing does not need it.
  assert.equal(TOOLS.find((t) => t.name === "list_documents").description.includes(FILES_CONVENTION_SHORT), false);
});

test("the app hides and leaves out the same speaker notes the convention names", () => {
  const source = read("app/src/viewer/notes.ts");
  const m = /export const SPEAKER_NOTES_SELECTOR = "([^"]+)";/.exec(source);
  assert.ok(m, "app/src/viewer/notes.ts exports SPEAKER_NOTES_SELECTOR as one literal");
  assert.equal(m[1], SPEAKER_NOTES_SELECTOR);
});
