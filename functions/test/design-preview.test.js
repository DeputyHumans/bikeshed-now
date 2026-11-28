// SPDX-License-Identifier: Apache-2.0
// A design's page shows its brand and voice in the design itself and runs nothing (SPEC §25).

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const { compileDesign } = require("../lib/lib/design/compile.js");
const { renderDesignPreview } = require("../lib/lib/design/preview.js");

const acmeSource = readFileSync(join(__dirname, "fixtures", "design", "acme", "DESIGN.md"), "utf8");
const VOICE = `---
reference: "a ledger written by someone kind"
axes:
  funny-serious: 4
traits:
  plain:
    butNot: blunt
glossary:
  invoice:
    use: "invoice"
    avoid: "bill, statement"
mechanics:
  numerals: "digits always"
negatives:
  no-hype:
    text: "nothing is amazing"
---

# Voice

## Before and after

| Before | After |
|---|---|
| Your bill is overdue!!! | This invoice was due on 3 March. |
`;

async function preview(extra = {}, source = acmeSource) {
  const files = new Map(
    Object.entries({ "DESIGN.md": source, "VOICE.md": VOICE, "components/button.html": "<button>Pay</button>", "logo/acme.svg": "<svg/>", ...extra }).map(([k, v]) => [k, Buffer.from(v)]),
  );
  const compiled = await compileDesign({ source, files });
  return { compiled, html: renderDesignPreview({ compiled, source, files: [...files.keys()], exports: compiled.exports.map((e) => e.rel) }) };
}

test("the page is in the design itself and runs nothing", async () => {
  const { html } = await preview();
  assert.match(html, /<link rel="stylesheet" href="_design\/design\.css">/);
  assert.doesNotMatch(html, /<script/i);
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i);
  assert.doesNotMatch(html, /https?:\/\//, "the page names no other site");
});

test("raw HTML in the author's prose is shown as text, not run", async () => {
  const hostile = acmeSource.replace("## Typography", "<script>alert(1)</script>\n<img src=x onerror=alert(2)>\n\n## Typography");
  const { html } = await preview({ "DESIGN.md": hostile }, hostile);
  assert.doesNotMatch(html, /<script>alert/);
  assert.doesNotMatch(html, /<img src=x/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
});

test("every part a reader looks for is there, each with an id to comment on", async () => {
  const { html } = await preview();
  for (const id of ["design", "checks", "colours", "typography", "layout", "components", "guidelines", "voice", "files"]) {
    assert.match(html, new RegExp(`id="${id}"`), id);
  }
  assert.match(html, /<h1>Acme<\/h1>/);
  assert.match(html, /<img src="logo\/acme\.svg" alt="">/);
  assert.match(html, /<h3>Light<\/h3>[\s\S]*<h3>Dark<\/h3>/);
  assert.match(html, /on-surface on surface/);
  assert.match(html, /passes AA/);
  assert.match(html, /<iframe sandbox="allow-same-origin" loading="lazy" src="components\/button\.html"/);
  assert.match(html, /plain, but not blunt/);
  assert.match(html, /bill, statement/);
  assert.match(html, /This invoice was due on 3 March\./, "the VOICE.md body renders");
  assert.match(html, /href="exports\/tokens\.json" download/);
  assert.match(html, /href="exports\/tailwind\.css" download/);
});

test("section ids from DESIGN.md and VOICE.md never collide", async () => {
  const { html } = await preview();
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
  assert.ok(ids.includes("design-overview") && ids.includes("voice-before-and-after"), ids.join(" "));
});

test("the YAML blocks are left to the token tables, not repeated as prose", async () => {
  const withBlock = acmeSource.replace("## Colors\n", "## Colors\n\n```yaml\nspacing:\n  lg: 24px\n```\n");
  const { html } = await preview({ "DESIGN.md": withBlock }, withBlock);
  assert.doesNotMatch(html, /lg: 24px/);
});

test("findings are on the page in plain words", async () => {
  const contrasty = acmeSource.replace('on-primary: "#FFFFFF"', 'on-primary: "#2A5A9A"');
  const { html } = await preview({ "DESIGN.md": contrasty }, contrasty);
  assert.match(html, /<li class="warning"><strong>Worth fixing<\/strong>on-primary on primary is/);
});

test("downloads come from the library's emitters", async () => {
  const { compiled } = await preview();
  const tokens = JSON.parse(compiled.exports.find((e) => e.rel === "exports/tokens.json").data.toString());
  assert.equal(tokens.color.primary.$value.hex, "#1a4d8f");
  assert.match(compiled.exports.find((e) => e.rel === "exports/tailwind.css").data.toString(), /--color-primary: #1a4d8f;/);
});
