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
  assert.match(s, /<div class="mark" role="img" aria-label="Acme sample logo"><\/div>/, "the logo found, on a plate of the surface");
  assert.match(s, /<p class="lead">Calm, exact and warm\./);
  assert.match(s, /<div class="card">[\s\S]*<p class="figure">1,280\.00<\/p>/, "the card's figure, in the design's own words or neutral ones");
  const plain = /<section id="colours-plain">([\s\S]*?)<\/section>/.exec(html)[1];
  for (const role of ["primary", "secondary", "tertiary", "surface", "on-surface"]) assert.match(plain, new RegExp(`style="background:var\\(--color-${role}\\)"`), role);
  assert.match(html, /<section id="type-plain">[\s\S]*class="display"/);
  const css = styleOf(html);
  const rule = (sel) => new RegExp(`(?:^|\\n)${sel.replace(/[.()]/g, "\\$&")} \\{([^}]*)\\}`).exec(css)?.[1] ?? "";
  assert.match(rule(".hero"), /background-image: var\(--gradient-brand\)/);
  assert.match(rule(".hero"), /animation: var\(--motion-enter\)/);
  assert.match(rule(".hero::before"), /background-image: var\(--pattern\)/);
  assert.match(rule(".hero::before"), /animation: var\(--motion-ambient\)/);
  assert.match(rule(".hero h1"), /text-transform: var\(--display-case\)/);
  assert.match(rule(".mark"), /var\(--logo\)/);
  for (const p of ["--surface-raised", "--shadow-2", "--backdrop", "--motion-enter"]) assert.ok(rule(".card").includes(`var(${p})`), `the card reads ${p}`);
  assert.match(rule(".card .figure"), /text-shadow: var\(--glow\)/, "a glow lights the letters, as a template does, never a pill round them");
  // It runs nothing and names no colour of its own: every look is the design's.
  assert.doesNotMatch(s, /<script|\son[a-z]+=/i);
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(|url\(/i);
});

test("the page keeps a pattern off the words, an ornament off the rule, a drop cap on the first screen and a cover's edge by night", async () => {
  const css = styleOf((await preview()).html);
  const rule = (sel) => new RegExp(`(?:^|\\n)${sel.replace(/[.()]/g, "\\$&")} \\{([^}]*)\\}`).exec(css)?.[1] ?? "";
  // A pattern is drawn for the side its mask shows, so on a narrow surface that side stays in view.
  for (const sel of [".hero::before", ".landing::before", ".social::before"]) assert.match(rule(sel), /background-position: right top/, sel);
  // The landing sample is half a page wide but draws its pattern at full size, so art drawn for a page's corner would reach its title: the mask starts further right.
  assert.match(rule(".landing::before"), /mask-image: linear-gradient\(100deg, transparent 0 55%, black 85%\)/);
  // A card whose edge is a shadow has a transparent border: its own ground stays inside it, so no stray edge shows outside the frame.
  assert.match(rule(".card"), /background: var\(--surface-raised\); background-clip: padding-box;/);
  // A post's headline runs across its middle, so its pattern keeps to the top right.
  assert.match(rule(".social::before"), /mask-image: linear-gradient\(90deg[^;]*\), linear-gradient\(180deg, black 0 16%, transparent 34%\);[^]*mask-composite: intersect/);
  // On a phone the words run the full width, so the pattern keeps to the corner beside the logo.
  assert.match(css, /@media \(max-width: 640px\) \{[^@]*?\n {2}\.hero::before \{[^}]*mask-composite: intersect/);
  // A line-shaped ornament takes the paper hero's rule's place, never sits on it.
  assert.doesNotMatch(css, /(?:^|\n)\.hero\.paper h1::after \{[^}]*border-bottom/);
  assert.match(css, /@container style\(--ornament: none\) \{ \.hero\.paper h1::after \{[^}]*border-bottom/);
  // A design whose calling card is its drop cap shows it on the hero's lead.
  assert.match(css, /\.hero \.lead::first-letter \{ -webkit-initial-letter: var\(--initial-letter\); initial-letter: var\(--initial-letter\); \}/);
  // By night a deep band on a deep page keeps its edge, in either way a reader asks for dark.
  assert.match(css, /\n#scheme-dark:checked ~ main \.hero:not\(\.paper\) \{ box-shadow: inset 0 0 0 1px /);
  assert.match(css, /@media \(prefers-color-scheme: dark\) \{ #scheme-auto:checked ~ main \.hero:not\(\.paper\) \{ box-shadow: inset 0 0 0 1px /);
});

test("without a logo the specimen draws none; with one for its brand ground it draws that; an ornament once, under the title", async () => {
  const none = await preview({ "logo/acme.svg": null });
  assert.doesNotMatch(specimenOf(none.html), /class="mark/);
  assert.doesNotMatch(specimenOf(none.html), /class="ornament"/);
  const onPrimary = await preview({ "logo/acme-white.svg": "<svg/>", "effects.css": ':root { --logo-on-primary: url("logo/acme-white.svg"); --ornament: url("logo/acme.svg"); }' });
  assert.deepEqual(onPrimary.compiled.findings.filter((f) => f.severity === "error"), []);
  assert.match(specimenOf(onPrimary.html), /<div class="mark on-primary" role="img" aria-label="Acme sample logo"><\/div>/);
  // The ornament is drawn under the title, and never a second time at the foot of the figure card, where it read as one more bar.
  assert.doesNotMatch(specimenOf(onPrimary.html), /class="ornament"/);
  assert.match(styleOf(onPrimary.html), /\.hero h1::after \{[^}]*background: var\(--ornament\)/);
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

/** The compositions of "See it in use", in the order a reader meets them, under the heading of their group. */
const COMPOSITIONS = {
  Marketing: ["landing", "social", "story", "link", "newsletter"],
  Product: ["app", "dashboard", "form", "table", "phone"],
  Documents: ["page", "slide", "invoice"],
};

test("thirteen documents worn in the design, grouped under headings, each a frame of its own, saying the design's own words", async () => {
  const words = { $comment: "SPDX-License-Identifier: Apache-2.0", business: "Harbor & Pine", tagline: "Bread for the week, baked at four.", headline: "Fresh on Friday", paragraph: "Every loaf on the list is baked the morning it ships.", quote: "Order by Wednesday noon.", figure: "$842.50", figureLabel: "Due March 14", cta: "Order for Friday", items: [{ label: "Sourdough, 12 loaves", amount: "96.00" }], total: "96.00" };
  const { compiled, html } = await preview({ "specimen.json": JSON.stringify(words) });
  assert.deepEqual(compiled.findings.filter((f) => f.rule === "bikeshed/specimen"), []);
  const inUse = /<section id="in-use">([\s\S]*?)<\/section>/.exec(html)[1];
  const ids = [...inUse.matchAll(/<figure id="in-use-([a-z]+)" class="use use-\1">/g)].map((m) => m[1]);
  assert.deepEqual(ids, Object.values(COMPOSITIONS).flat(), "every composition, once, in its group's order");
  // Each group's heading comes before its compositions and after the last group's.
  let at = 0;
  for (const [group, members] of Object.entries(COMPOSITIONS)) {
    const heading = inUse.indexOf(`>${group}</h3>`);
    assert.ok(heading > at, `${group} has a heading of its own, after the group before it`);
    for (const id of members) assert.ok(inUse.indexOf(`id="in-use-${id}"`) > heading, `${id} is under ${group}`);
    at = heading;
  }
  for (const w of ["Harbor &amp; Pine", "Fresh on Friday", "Order for Friday", "Sourdough, 12 loaves", "$842.50", "Order by Wednesday noon.", "Due March 14", "Bread for the week, baked at four."]) assert.ok(inUse.includes(w), w);
  assert.doesNotMatch(inUse, /<script|\son[a-z]+=|<a\s/i, "a composition is a picture of a document: nothing in it runs or goes anywhere");
});

test("the form is controls in a labelled group, never a form that Enter would submit, and every control has a label", async () => {
  const { html } = await preview();
  assert.doesNotMatch(html, /<form[\s>]/i, "no <form> anywhere on the page");
  const form = /<figure id="in-use-form"[^>]*>([\s\S]*?)<\/figure>/.exec(html)[1];
  const group = /<div class="form" role="group" aria-labelledby="([^"]+)">/.exec(form);
  assert.ok(group, "the controls are a group");
  assert.match(form, new RegExp(`id="${group[1]}"`), "the group is named by its title");
  const controls = [...form.matchAll(/<(input|select)\b[^>]*>/g)].map((m) => m[0]);
  for (const type of ["text", "email", "checkbox", "radio"]) assert.ok(controls.some((c) => c.includes(`type="${type}"`)), `a ${type} field`);
  assert.ok(controls.some((c) => c.startsWith("<select")), "a select");
  assert.equal(controls.filter((c) => c.includes('type="radio"')).length, 2, "a radio pair");
  for (const c of controls) {
    const id = /\sid="([^"]+)"/.exec(c)?.[1];
    assert.ok(id, `${c} has an id`);
    assert.match(form, new RegExp(`<label for="${id}">`), `${id} has a label`);
  }
  // The radio pair is its own: the Light and Dark switch is the only bshd-scheme.
  for (const c of controls.filter((x) => x.includes('type="radio"'))) assert.doesNotMatch(c, /name="bshd-scheme"/);
  // One field in error, said in words and tied to its field; one focused; help text; two buttons that do nothing.
  const invalid = /<input[^>]*aria-invalid="true"[^>]*aria-describedby="([^"]+)"/.exec(form);
  assert.ok(invalid, "a field in error, described");
  assert.match(form, new RegExp(`<p class="error" id="${invalid[1]}">`));
  assert.match(form, /class="field focus"/);
  assert.match(form, /<p class="help" id="[^"]+">/);
  assert.match(form, /<button type="button" class="button solid">Send the invoice<\/button><button type="button" class="button ghost">/);
});

test("the table has header cells with their scope, status chips, right-aligned figures and a totals row", async () => {
  const { html } = await preview();
  const table = /<figure id="in-use-table"[^>]*>([\s\S]*?)<\/figure>/.exec(html)[1];
  const ths = [...table.matchAll(/<th\b[^>]*>/g)].map((m) => m[0]);
  assert.ok(ths.length >= 6);
  for (const th of ths) assert.match(th, /\sscope="(?:col|row)"/, th);
  assert.match(table, /<thead><tr><th scope="col">/);
  assert.match(table, /<tbody><tr><th scope="row">Design work, 6 hours<\/th>/);
  assert.match(table, /<tfoot><tr><th scope="row">Total<\/th>[\s\S]*<td class="num">1,280\.00<\/td><\/tr><\/tfoot>/);
  assert.match(table, /<span class="badge paid">Paid<\/span>/);
  assert.match(styleOf(html), /\.ledger \.num \{ text-align: right;/);
});

test("every chart is a picture with words for it, coloured through the vocabulary", async () => {
  const { html } = await preview();
  const inUse = /<section id="in-use">([\s\S]*?)<\/section>/.exec(html)[1];
  const charts = [...inUse.matchAll(/<svg\b[^>]*>/g)].map((m) => m[0]);
  assert.ok(charts.length >= 2, "a bar chart and a line chart");
  for (const svg of charts) {
    assert.match(svg, /\srole="img"/, svg);
    assert.match(svg, /\saria-label="[^"]{12,}"/, svg);
  }
  assert.match(inUse, /<rect class="bar"/);
  assert.match(inUse, /<polyline class="line"/);
  assert.doesNotMatch(inUse.replace(/style="[^"]*"/g, ""), /\s(?:fill|stroke)="(?!none)/, "no colour written on a shape; its class gives it one");
  const css = styleOf(html);
  assert.match(css, /\.chart \.bar \{ fill: var\(--color-primary\); \}/);
  assert.match(css, /\.chart \.line \{[^}]*stroke: var\(--color-primary\)/);
});

test("the first screen is a poster: the ground, the logo, the name large, the purpose, the buttons and a chip, a palette, and a post over a slide", async () => {
  const { html } = await preview();
  const s = specimenOf(html);
  assert.match(s, /<div class="hero fit-1">/, "a short name is set at the largest size");
  assert.match(s, /<h1>Acme<\/h1>/);
  assert.match(s, /<p class="lead">Calm, exact and warm\.<\/p>/, "the purpose's first sentence");
  assert.match(s, /<div class="actions"><span class="button">Send the invoice<\/span><span class="button ghost">[^<]+<\/span><span class="chip">[^<]+<\/span><\/div>/, "a primary and a secondary button and a chip, the first saying the specimen's call to action");
  const palette = /<div class="palette" aria-hidden="true">([\s\S]*?)<\/div>/.exec(s);
  assert.ok(palette, "a palette strip");
  assert.deepEqual([...palette[1].matchAll(/style="background:var\(--color-([a-z-]+)\)"/g)].map((m) => m[1]), ["primary", "secondary", "tertiary", "surface", "on-surface"]);
  assert.equal(palette[1].replace(/<[^>]*>/g, ""), "", "the strip carries no text");
  const showcase = /<div class="showcase" role="img" aria-label="([^"]+)">([\s\S]*)$/.exec(s);
  assert.ok(showcase, "the post and the slide are one picture, named");
  assert.match(showcase[2], /<div class="frame shot-slide"><div class="slide">[\s\S]*<div class="card">/, "a 16:9 slide");
  assert.match(showcase[2], /<div class="frame shot-post"><div class="social(?: plain)?">[\s\S]*Every document in one voice/, "a 4:5 post in the specimen's words");
  assert.ok(showcase[2].indexOf("shot-slide") < showcase[2].indexOf("shot-post"), "the post is drawn over the slide");
  const css = styleOf(html);
  const rule = (sel) => new RegExp(`(?:^|\\n)${sel.replace(/[.()]/g, "\\$&")} \\{([^}]*)\\}`).exec(css)?.[1] ?? "";
  assert.match(rule(".hero"), /min-height: 720px;/, "the poster fills the first 1280 by 720, which is the cover");
  assert.match(rule(".hero h1"), /font-size: min\(120px, 20cqi\)/, "the name is about a sixth of the frame's height");
  assert.match(rule(".palette span"), /flex: 1/);
  // A long word is set smaller, so it fits its column; set in capitals, smaller still.
  for (const size of [108, 96, 86, 76, 68, 60]) assert.ok(css.includes(`font-size: min(${size}px, `), `a step at ${size}px`);
  const long = acmeSource.replace(/^name: .*$/m, "name: Bureaucracy Deluxe");
  assert.match(specimenOf((await preview({ "DESIGN.md": long }, long)).html), /<div class="hero fit-7">/);
  const nine = acmeSource.replace(/^name: .*$/m, "name: Concierge");
  assert.match(specimenOf((await preview({ "DESIGN.md": nine }, nine)).html), /<div class="hero fit-5">/);
  assert.match(specimenOf((await preview({ "DESIGN.md": nine, "effects.css": ":root { --display-case: uppercase; }" }, nine)).html), /<div class="hero fit-6">/);
});

test("the Light and Dark switch comes after the first screen, just above See it in use", async () => {
  const { html } = await preview();
  const switchAt = html.indexOf('<div class="schemes"');
  assert.ok(switchAt > 0);
  const specimenEnd = html.indexOf("</section>", html.indexOf('id="design-specimen"'));
  assert.ok(switchAt > specimenEnd, "after the poster");
  assert.ok(switchAt < html.indexOf('id="in-use"'), "before See it in use");
  assert.equal(html.slice(specimenEnd, html.indexOf('<section id="in-use"')).replace(/<div class="schemes"[\s\S]*?<\/div>/, "").replace(/<[^>]*>|\s/g, ""), "", "and nothing else between them");
});

test("a design whose post has no accent gradient of its own sets the post's words in the ink its second colour is checked with", async () => {
  const plain = await preview();
  assert.match(plain.html, /<div class="social plain">/);
  const own = await preview({ "effects.css": ":root { --gradient-accent: linear-gradient(var(--color-band), var(--color-primary)); }" });
  assert.doesNotMatch(own.html, /class="social plain"/);
  assert.match(own.html, /<div class="social">/);
  assert.match(styleOf(plain.html), /\.social\.plain \{ color: var\(--color-on-secondary\); \}/);
});

test("the page's headlines balance their lines, so none ends on a word alone, whatever the face", async () => {
  const { html } = await preview({});
  const rule = /([^{}]+)\{ text-wrap: balance; \}/.exec(html.replace(/\/\*[\s\S]*?\*\//g, ""))?.[1].split(",").map((x) => x.trim()) ?? [];
  for (const sel of [".hero h1", ".landing .big", ".social .big", ".typeset .display", ".typeset .headline", ".prose h2"]) assert.ok(rule.includes(sel), `${sel} balances its lines`);
});

test("a specimen keeps its no-break spaces, so a date or a time holds together on the page; other runs of space collapse", async () => {
  const words = { figureLabel: "Due December 5", tagline: "Open at 6:40 pm,\n  every   night." };
  const { html } = await preview({ "specimen.json": JSON.stringify(words) });
  const inUse = /<section id="in-use">([\s\S]*?)<\/section>/.exec(html)[1];
  assert.ok(inUse.includes("Due December 5"), "the no-break space stays");
  assert.ok(inUse.includes("Open at 6:40 pm, every night."), "a narrow no-break space stays; a newline and a run of spaces become one space");
});

test("a specimen.json that fails is a warning, and the page shows neutral words where it failed", async () => {
  const bad = await preview({ "specimen.json": JSON.stringify({ headline: "<b>Loud</b>", cta: "x".repeat(40), mood: "warm", items: [{ label: "A" }] }) });
  const problems = bad.compiled.findings.filter((f) => f.rule === "bikeshed/specimen");
  assert.ok(problems.every((f) => f.severity === "warning"));
  assert.deepEqual(problems.map((f) => f.message.split(" ")[0]).sort(), ["cta", "headline", "items[0].amount", "mood"]);
  assert.match(bad.html, /Every document in one voice/, "the neutral headline stands in");
  assert.doesNotMatch(bad.html, /&lt;b&gt;Loud/);
  const broken = await preview({ "specimen.json": "{ not json" });
  assert.match(broken.compiled.findings.find((f) => f.rule === "bikeshed/specimen").message, /not valid JSON/);
});

test("the technical detail is folded into one closed section, and nothing above it names a code or a value", async () => {
  const { html } = await preview();
  const details = /<details id="details" class="technical">([\s\S]*)<\/details>/.exec(html);
  assert.ok(details, "one details section");
  assert.doesNotMatch(/<details id="details"[^>]*>/.exec(html)[0], /\sopen\b/, "closed by default");
  for (const id of ["design", "checks", "colours", "typography", "layout", "guidelines", "voice"]) assert.match(details[1], new RegExp(`id="${id}"`), id);
  const above = html.slice(html.indexOf("<main>"), html.indexOf('<details id="details"'));
  assert.doesNotMatch(above.replace(/style="[^"]*"/g, ""), /#[0-9a-f]{6}\b|colors\.|on-surface|--[a-z]/i, "no hex value, token path or role name before the details");
  assert.ok(html.indexOf('id="design-specimen"') < html.indexOf('id="in-use"') && html.indexOf('id="in-use"') < html.indexOf('id="colours-plain"') && html.indexOf('id="colours-plain"') < html.indexOf('id="details"'));
});

test("a Light and Dark switch with no script: each scheme's colours from the design, in a style of their own", async () => {
  const { html } = await preview();
  for (const id of ["scheme-auto", "scheme-light", "scheme-dark"]) assert.match(html, new RegExp(`<input class="scheme-input" type="radio" name="bshd-scheme" id="${id}"`), id);
  assert.match(html, /id="scheme-auto" checked/);
  const schemes = /<style id="bshd-design-schemes">([\s\S]*?)<\/style>/.exec(html)[1];
  assert.match(schemes, /#scheme-light:checked ~ main \{ color-scheme: light; --color-primary: #1a4d8f;/);
  assert.match(schemes, /#scheme-dark:checked ~ main \{ color-scheme: dark; --color-primary: #[0-9a-f]{6};/);
  assert.doesNotMatch(schemes, /<|expression|@import/i, "colours and checked effects only");
});

test("choosing Light or Dark brings no motion back for a reader who asked for none, and paper prints as the design prints", async () => {
  // The switch sets every effect on main, motion included, so without this a
  // reader who asked for reduced motion saw the entrance again on choosing a
  // scheme; and on paper a chosen Dark overrode the light ink a design prints in.
  const { html } = await preview({ "effects.css": ":root { --motion-enter: bs-rise 200ms ease both; } @keyframes bs-rise { from { opacity: 0; } to { opacity: 1; } }" });
  const schemes = /<style id="bshd-design-schemes">([\s\S]*?)<\/style>/.exec(html)[1];
  assert.match(schemes, /--motion-enter: bs-rise/, "the design's motion is in the switch");
  assert.match(schemes, /^\n@media screen \{\n#scheme-light:checked ~ main \{[^}]*\}\n#scheme-dark:checked ~ main \{[^}]*\}\n\}/, "the schemes are for the screen; print keeps the design's own print rules");
  assert.match(schemes, /\n@media \(prefers-reduced-motion: reduce\) \{ #scheme-light:checked ~ main, #scheme-dark:checked ~ main \{ --motion-enter: none; --motion-ambient: none; \} \}\n$/, "after the schemes, so it wins over them");
});

test("Light and Dark keep the design's images: each url in the switch's style names a file the design carries, addressed from the page", async () => {
  // The style sits in the page, so a url in it resolves against the page's
  // folder, not _design/: written as the stylesheet writes it, every logo,
  // pattern and ornament answered 404 once a reader chose Light or Dark.
  const { compiled, html } = await preview({
    "logo/acme-white.svg": "<svg/>",
    "graphics/rings.svg": "<svg/>",
    "effects.css": ':root { --logo-on-primary: url("logo/acme-white.svg"); --pattern: url("graphics/rings.svg"); --ornament: url("logo/acme.svg"); }',
  });
  const schemes = /<style id="bshd-design-schemes">([\s\S]*?)<\/style>/.exec(html)[1];
  const carried = new Set(compiled.output.map((f) => f.rel));
  const urls = [...schemes.matchAll(/url\("([^"]*)"\)/g)].map((m) => m[1]);
  assert.ok(urls.length >= 6, `both schemes name the images: ${urls.length}`);
  for (const href of urls) {
    assert.match(href, /^_design\/graphics\//, "addressed from the page, into the design's own graphics");
    assert.ok(carried.has(href), `${href} is a file the design carries`);
  }
});

test("a design with an error says so under its specimen, and links to the checks", async () => {
  const { compiled, html } = await preview({ "effects.css": ":root { --pattern: url(https://elsewhere.example/p.svg); }" });
  const errors = compiled.findings.filter((f) => f.severity === "error").length;
  assert.ok(errors > 0);
  assert.match(specimenOf(html), new RegExp(`<a href="#checks">This design has ${errors} problems? to fix before it can be applied\\.</a>`));
  const clean = await preview();
  assert.doesNotMatch(specimenOf(clean.html), /class="problems"/);
});

test("a system stack is named as a person would call it on the design's page, and drawn in that stack", async () => {
  const { compileDesignBundle } = require("../lib/lib/design/bundle.js");
  const { readFileSync } = require("node:fs");
  const { join } = require("node:path");
  const plain = join(__dirname, "..", "..", "content", "designs", "quiet-and-classic", "plain", "bundle");
  const files = [{ rel: "DESIGN.md", data: readFileSync(join(plain, "DESIGN.md")) }];
  const made = await compileDesignBundle({ files, fallbackTitle: "Plain" });
  const page = made.files.find((f) => f.rel === "index.html").data.toString();
  const section = page.slice(page.indexOf('<section id="type-plain">'), page.indexOf("</section>", page.indexOf('<section id="type-plain">')));
  assert.match(section, /Your device&#39;s own sans-serif|Your device's own sans-serif/);
  assert.doesNotMatch(section, />ui-sans-serif</, "never the keyword");
  assert.match(section, /font-family:ui-sans-serif, system-ui, sans-serif/);
});
