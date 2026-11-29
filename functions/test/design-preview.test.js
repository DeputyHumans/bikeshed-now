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
    Object.entries({ "DESIGN.md": source, "VOICE.md": VOICE, "components/button.html": "<button>Pay</button>", "logo/acme.svg": "<svg/>", ...extra })
      .filter(([, v]) => v !== null)
      .map(([k, v]) => [k, Buffer.from(v)]),
  );
  const compiled = await compileDesign({ source, files });
  return { compiled, html: renderDesignPreview({ compiled, source, files: [...files.keys()] }) };
}

const styleOf = (html) => /<style id="bshd-design-preview">([\s\S]*?)<\/style>/.exec(html)[1];
const specimenOf = (html) => /<section id="design-specimen"[^>]*>([\s\S]*?)<\/section>/.exec(html)[1];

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
  for (const id of ["design-specimen", "design", "checks", "colours", "typography", "layout", "components", "guidelines", "voice"]) {
    assert.match(html, new RegExp(`id="${id}"`), id);
  }
  assert.ok(html.indexOf('id="design-specimen"') < html.indexOf('id="design"'), "the specimen is the page's first section");
  assert.match(specimenOf(html), /<h1>Acme<\/h1>/, "the name, in the specimen");
  assert.match(html, /<img src="logo\/acme\.svg" alt="">/);
  assert.match(html, /<h3>Light<\/h3>[\s\S]*<h3>Dark<\/h3>/);
  assert.match(html, /on-surface on surface/);
  assert.match(html, /passes AA/);
  assert.match(html, /<iframe sandbox="allow-same-origin" loading="lazy" src="components\/button\.html"/);
  assert.match(html, /plain, but not blunt/);
  assert.match(html, /bill, statement/);
  assert.match(html, /This invoice was due on 3 March\./, "the VOICE.md body renders");
});

test("the page has no Files section and links none of its files, though its version keeps the exports", async () => {
  const { html, compiled } = await preview();
  assert.doesNotMatch(html, /id="files"|<footer|class="files"|\.files\b/);
  assert.doesNotMatch(html, /\sdownload[\s>]/);
  assert.doesNotMatch(html, /href="(?:exports\/|DESIGN\.md|VOICE\.md|AGENTS\.md)/);
  assert.deepEqual(compiled.exports.map((e) => e.rel), ["exports/tokens.json", "exports/tailwind.css", "exports/tailwind.config.json"], "the exports are still made");
});

test("the specimen opens on the brand ground with its pattern, the logo, the name, colours, type and a card, through the vocabulary alone", async () => {
  const { html } = await preview();
  const s = specimenOf(html);
  assert.match(s, /<div class="mark" role="img" aria-label="Acme logo"><\/div>/, "the logo found, on a plate of the surface");
  assert.match(s, /<p class="lead">Calm, exact and warm\./);
  for (const role of ["primary", "secondary", "tertiary", "surface", "on-surface"]) assert.match(s, new RegExp(`style="background:var\\(--color-${role}\\)"`), role);
  assert.match(s, /<div class="card">[\s\S]*<p class="figure">42<\/p>/);
  assert.match(s, /class="display"/);
  const css = styleOf(html);
  const rule = (sel) => new RegExp(`(?:^|\\n)${sel.replace(/[.()]/g, "\\$&")} \\{([^}]*)\\}`).exec(css)?.[1] ?? "";
  assert.match(rule(".hero"), /background-image: var\(--gradient-brand\)/);
  assert.match(rule(".hero"), /animation: var\(--motion-enter\)/);
  assert.match(rule(".hero::before"), /background-image: var\(--pattern\)/);
  assert.match(rule(".hero::before"), /animation: var\(--motion-ambient\)/);
  assert.match(rule(".hero h1"), /text-transform: var\(--display-case\)/);
  assert.match(rule(".mark"), /var\(--logo\)/);
  for (const p of ["--surface-raised", "--shadow-2", "--backdrop", "--motion-enter"]) assert.ok(rule(".card").includes(`var(${p})`), `the card reads ${p}`);
  assert.match(rule(".card .figure"), /box-shadow: var\(--glow\)/);
  // It runs nothing and names no colour of its own: every look is the design's.
  assert.doesNotMatch(s, /<script|\son[a-z]+=/i);
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(|url\(/i);
});

test("without a logo the specimen draws none; with one for its brand ground it draws that; an ornament only when set", async () => {
  const none = await preview({ "logo/acme.svg": null });
  assert.doesNotMatch(specimenOf(none.html), /class="mark/);
  assert.doesNotMatch(specimenOf(none.html), /class="ornament"/);
  const onPrimary = await preview({ "logo/acme-white.svg": "<svg/>", "effects.css": ':root { --logo-on-primary: url("logo/acme-white.svg"); --ornament: url("logo/acme.svg"); }' });
  assert.deepEqual(onPrimary.compiled.findings.filter((f) => f.severity === "error"), []);
  assert.match(specimenOf(onPrimary.html), /<div class="mark on-primary" role="img" aria-label="Acme logo"><\/div>/);
  assert.match(specimenOf(onPrimary.html), /<div class="ornament" role="presentation"><\/div>/);
  assert.match(onPrimary.html, /<td><code>--logo-on-primary<\/code><\/td><td><code>url\("graphics\/logo\/acme-white\.svg"\)<\/code>/, "the effects it sets are listed");
  assert.match(none.html, /No effects layer: flat surfaces/);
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
