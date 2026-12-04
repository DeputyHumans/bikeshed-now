// SPDX-License-Identifier: Apache-2.0
// The design procedures agents are sent to: design-aware names the vocabulary in full and only what every design defines, and neither has an agent make a version only to look (SPEC §25).

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const { COLOR_ROLES, EFFECT_PROPERTIES, RADII, SPACES } = require("../lib/lib/design/vocabulary.js");

const ROOT = join(__dirname, "..", "..");
const read = (rel) => readFileSync(join(ROOT, rel), "utf8");
const GUIDE = ["claude-plugin/skills/bs-design/references/design-aware.md", "app/public/skills/bs-design/references/design-aware.md"];

/** What a compiled design defines: every custom property its stylesheet declares. */
const defined = new Set([...read("functions/test/fixtures/design/acme/design.css").matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]));

/**
 * The custom properties a guide names: `--x` on its own or inside `var(…)`.
 * A pattern such as `--type-<role>` or `--color-…` stops at its dash and is
 * left out, and so is a command-line flag, which never stands alone.
 */
function named(text) {
  const found = [...text.matchAll(/`(--[a-z0-9-]+)`|var\((--[a-z0-9-]+)/g)].map((m) => m[1] ?? m[2]);
  return new Set(found.filter((n) => !n.endsWith("-")));
}

test("every custom property the design-aware guide names is one every design defines", () => {
  assert.ok(defined.size > 100, `the fixture defines ${defined.size}`);
  for (const rel of GUIDE) {
    const names = named(read(rel));
    assert.ok(names.size > 40, `${rel} names ${names.size}`);
    for (const n of names) assert.ok(defined.has(n), `${rel} names ${n}, which no design defines`);
  }
});

test("the design-aware guide lists the vocabulary in full: every colour, corner, space, family, motion and effect", () => {
  const wanted = [
    ...COLOR_ROLES.map((r) => `--color-${r}`),
    ...RADII.map((r) => `--radius-${r}`),
    ...SPACES.map((s) => `--spacing-${s}`),
    "--font-body",
    "--font-headline",
    "--font-mono",
    "--duration-fast",
    "--duration-normal",
    "--ease-standard",
    "--type-body-md",
    ...EFFECT_PROPERTIES,
  ];
  for (const rel of GUIDE) {
    const names = named(read(rel));
    for (const n of wanted) assert.ok(names.has(n), `${rel} does not name ${n}`);
  }
});

test("the guide is the one a page that sets its own styles is pointed to, and it never asks for made-up content", () => {
  for (const rel of GUIDE) {
    const text = read(rel);
    assert.match(text, /_design\/design\.css/);
    assert.match(text, /every word, heading, section and `id`/);
    assert.doesNotMatch(text, /made-up|invented|example\.com/, `${rel} must not ask to change a person's content`);
  }
});

test("a design's brief sends a page that sets its own styles to the guide, at the address every deployment serves it, and says a restyle waits for the review", () => {
  const { designBrief } = require("../lib/lib/brief.js");
  const { DESIGN_AWARE_PATH } = require("../lib/lib/design/apply.js");
  assert.equal(DESIGN_AWARE_PATH, "/skills/bs-design/references/design-aware.md");
  for (const rel of GUIDE) assert.ok(rel.endsWith(DESIGN_AWARE_PATH.replace("/skills/", "skills/")), `${rel} is not where the address points`);
  const brief = designBrief({ origin: "https://example.test", id: "acme", title: "Acme", description: null });
  assert.ok(brief.includes(`an HTML page once it is design-aware, as https://example.test${DESIGN_AWARE_PATH} says`), "the brief links the guide");
  assert.match(brief, /a restyle waits until its threads are resolved and its suggestions decided/);
});

test("a procedure checks a page in another design without making a version: it never offers a restyle only to look", () => {
  const PROCEDURES = [...GUIDE, "claude-plugin/skills/bs-design/references/templates.md", "app/public/skills/bs-design/references/templates.md"];
  for (const rel of PROCEDURES) {
    const text = read(rel);
    assert.match(text, /without making a version|no version exists only to be looked at/, `${rel} does not say to check without making a version`);
    assert.match(text, /stand-in `_design\/design\.css`/, `${rel} does not say how to check on your own`);
    assert.match(text, /Never restyle (it again|a template) only to look/, `${rel} does not forbid a restyle only to look`);
    assert.doesNotMatch(text, /Check it in two designs and in print: preview designs in the browser's Design…, or restyle it/, `${rel} offers a restyle as a way to look`);
  }
});
