// SPDX-License-Identifier: Apache-2.0
// A design's page shows its brand and voice in the design itself, a tab for each kind of work, and runs nothing (SPEC §25).

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const { compileDesign } = require("../lib/lib/design/compile.js");
const { renderDesignPreview, stateLayer, TABS, posterLead, LEAD_ROOM, LEAD_LONG } = require("../lib/lib/design/preview.js");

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

const styleOf = (html, id = "bshd-design-preview") => new RegExp(`<style id="${id}">([\\s\\S]*?)<\\/style>`).exec(html)[1];
const specimenOf = (html) => /<section id="design-specimen"[^>]*>([\s\S]*?)<\/section>/.exec(html)[1];
/** One panel's markup: from its opening tag to the next panel's, or to the end of main. */
const panelOf = (html, id) => {
  const start = html.indexOf(`<div class="panel" id="${id}"`);
  assert.ok(start >= 0, `a panel ${id}`);
  const next = html.indexOf('<div class="panel" id="', start + 1);
  return html.slice(start, next < 0 ? html.indexOf("</main>") : next);
};
/** A rule's declarations, by its exact selector at the start of a line. */
const ruleOf = (css, sel) => new RegExp(`(?:^|\\n)${sel.replace(/[.()[\]*+:"=]/g, "\\$&")} \\{([^}]*)\\}`).exec(css)?.[1] ?? "";
const TAB_IDS = ["overview", "landing", "dashboard", "mobile", "social", "email", "documents", "specs"];

test("the page is in the design itself and runs nothing: no script, no handler, no link, no form", async () => {
  const { html } = await preview();
  assert.match(html, /<link rel="stylesheet" href="_design\/design\.css">/);
  assert.doesNotMatch(html, /<script/i);
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i);
  assert.doesNotMatch(html, /<a[\s>]/i, "nothing goes anywhere: a link is a button drawn as one");
  assert.doesNotMatch(html, /<form[\s>]/i, "no <form> anywhere on the page");
  assert.doesNotMatch(html, /https?:\/\//, "the page names no other site");
  for (const b of html.match(/<button\b[^>]*>/g)) assert.match(b, /\stype="button"/, b);
});

test("raw HTML in the author's prose is shown as text, not run", async () => {
  const hostile = acmeSource.replace("## Typography", "<script>alert(1)</script>\n<img src=x onerror=alert(2)>\n\n## Typography");
  const { html } = await preview({ "DESIGN.md": hostile }, hostile);
  assert.doesNotMatch(html, /<script>alert/);
  assert.doesNotMatch(html, /<img src=x/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
});

test("eight tabs in order, one radio group named Show, Overview chosen, each id the page's own", async () => {
  const { html } = await preview();
  assert.deepEqual(TABS.map(([id]) => id), TAB_IDS);
  const group = /<div class="tabs" role="radiogroup" aria-label="Show">([\s\S]*?)<\/div>/.exec(html);
  assert.ok(group, "the tabs are one radio group, named");
  const tabs = [...group[1].matchAll(/<label class="tab"><input class="tab-input" type="radio" name="bshd-show" id="show-([a-z]+)"([^>]*)>([^<]+)<\/label>/g)];
  assert.deepEqual(tabs.map((m) => m[1]), TAB_IDS, "every tab, once, in order");
  assert.deepEqual(tabs.map((m) => m[3]), ["Overview", "Landing page", "Dashboard", "Mobile app", "Social", "Email", "Documents", "Tokens &amp; specs"]);
  assert.deepEqual(tabs.filter((m) => /\schecked\b/.test(m[2])).map((m) => m[1]), ["overview"], "Overview is chosen, and only it");
  // One group of its own: never the scheme switch's name, never an id the switch uses.
  assert.doesNotMatch(group[1], /bshd-scheme|scheme-/);
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), [], "no id twice");
  for (const id of TAB_IDS) assert.equal(ids.filter((x) => x === id).length, 1, `one panel ${id}`);
  // A clipped radio, never a transparent one: a cover's capture shows whatever is only transparent.
  assert.match(ruleOf(styleOf(html), ".scheme-input, .tab-input"), /clip-path: inset\(50%\)/);
  assert.doesNotMatch(ruleOf(styleOf(html), ".scheme-input, .tab-input"), /opacity/);
});

test("a panel for each tab, shown by its radio alone, and the overview without :has", async () => {
  const { html } = await preview();
  const css = styleOf(html);
  assert.match(css, /\n\.panel \{ display: none; \}/);
  const shown = /\n([^{\n]*main:has\(#show-overview:checked\) #overview[^{]*)\{ display: block; \}/.exec(css);
  assert.ok(shown, "a rule that shows the chosen panel");
  const sels = shown[1].split(",").map((s) => s.trim());
  assert.deepEqual(sels, TAB_IDS.map((id) => `main:has(#show-${id}:checked) #${id}`), "each radio shows its own panel");
  assert.match(css, /@supports not selector\(:has\(\*\)\) \{ #overview \{ display: block; \} \}/);
  // A panel is a div, never a section: a run of sibling sections is what a viewer pages through as slides.
  for (const id of TAB_IDS) assert.match(html, new RegExp(`<div class="panel" id="${id}" role="region" aria-label(?:ledby)?="[^"]+">`), id);
  assert.doesNotMatch(html, /data-artboard/, "no scene is marked an artboard, which a viewer would page through");
});

test("the first screen is the header, the tabs and the whole poster: 1280 by 720, the cover", async () => {
  const { html } = await preview();
  const main = html.slice(html.indexOf("<main>") + 6);
  const order = [main.indexOf('<header class="top">'), main.indexOf('<div class="tabs"'), main.indexOf('<div class="panel" id="overview"'), main.indexOf('<section id="design-specimen"')];
  assert.ok(order[0] >= 0 && order.every((at, i) => i === 0 || at > order[i - 1]), `header, tabs, the overview, its poster: ${order}`);
  assert.equal(main.slice(0, order[0]).trim(), "", "the header opens main");
  assert.equal(main.slice(main.indexOf('<div class="panel" id="overview"'), order[3]).replace(/<div class="panel"[^>]*>/, ""), "", "the poster opens the overview");
  const header = /<header class="top">([\s\S]*?)<\/header>/.exec(html)[1];
  assert.match(header, /<p class="brand"><span class="logo-small" role="img" aria-label="Acme sample logo"><\/span><span>Acme<\/span><\/p>/, "the logo and the name");
  assert.match(header, /<div class="schemes" role="radiogroup" aria-label="Show the design in"><label for="scheme-auto">As your system<\/label><label for="scheme-light">Light<\/label><label for="scheme-dark">Dark<\/label><\/div>/);
  const css = styleOf(html);
  const px = (sel, prop) => Number(new RegExp(`${prop}: (\\d+)px`).exec(ruleOf(css, sel))?.[1]);
  assert.equal(px(".top", "min-height") + px(".tabs", "min-height") + px(".hero", "min-height"), 720, "header, tabs and poster fill the first 720 pixels");
  assert.doesNotMatch(ruleOf(css, ".top") + ruleOf(css, ".tabs"), /border/, "no border adds to their height");
});

test("every part a reader looks for is there, each with an id to comment on", async () => {
  const { html } = await preview();
  for (const id of ["design-specimen", "colours-plain", "type-plain", "voice-plain", "landing-hero", "landing-quote", "dash-app", "dash-orders", "dash-settings", "mobile-home", "social-post", "social-leader", "email-issue", "documents-letter", "documents-invoice", "documents-deck", "design", "checks", "colours", "typography", "layout", "components", "guidelines", "voice"]) {
    assert.match(html, new RegExp(`id="${id}"`), id);
  }
  assert.match(specimenOf(html), /<h1>Acme<\/h1>/, "the name, in the specimen");
  assert.match(html, /<img src="logo\/acme\.svg" alt="">/);
  assert.match(html, /<h3>Light<\/h3>[\s\S]*<h3>Dark<\/h3>/);
  assert.match(html, /on-surface on surface/);
  assert.match(html, /passes AA/);
  assert.match(html, /<figure class="component component-sheet"><figcaption><code>components\/button\.html<\/code><\/figcaption><iframe sandbox="allow-same-origin" loading="lazy" src="components\/button\.html"/, "a component's sheet, under the path to take it from");
  assert.ok(Number(/height: (\d+)px/.exec(ruleOf(styleOf(html), ".component.component-sheet iframe"))?.[1]) >= 480, "a menu has room to open in its sheet");
  assert.match(html, /plain, but not blunt/);
  assert.match(html, /bill, statement/);
  assert.match(html, /This invoice was due on 3 March\./, "the VOICE.md body renders");
});

test("an ad's title, clamped to whole lines, keeps the tails of its last line", async () => {
  const css = styleOf((await preview()).html);
  for (const ad of [".ad-square .big", ".ad-mpu .big", ".ad-leader .big"]) assert.match(ruleOf(css, ad), /line-clamp: \d; overflow: hidden/, ad);
  assert.ok(Number(/padding-bottom: ([\d.]+)em/.exec(ruleOf(css, ".ad .big"))?.[1]) >= 0.1, "a face whose g reaches 0.35em under its line, set at 1.05, needs 0.1em");
});

test("the Tokens & specs tab holds everything the folded section held, unfolded, with a line of what is on it", async () => {
  const { html } = await preview();
  assert.doesNotMatch(html, /<details/, "nothing is folded away");
  const specs = panelOf(html, "specs");
  for (const id of ["design", "checks", "colours", "typography", "layout", "components", "guidelines", "voice"]) assert.match(specs, new RegExp(`id="${id}"`), id);
  assert.match(specs, /<h2 id="specs-title">Tokens &amp; specs<\/h2>/);
  assert.match(specs, /<p class="intro">Design system · \d+ colours · \d+ type styles · \d+ components · read by [^<]+<\/p>/);
  assert.match(specs, /<p class="contents">On this tab: Checks · Colour tokens · Type roles · Layout, shapes and motion · Components · Guidelines · Voice<\/p>/);
  assert.ok(specs.indexOf('id="checks"') < specs.indexOf('id="colours"'), "the checks come first, where the banner opens it");
});

test("every sample on the Tokens & specs tab keeps its words legible, in either scheme", async () => {
  // A colour meant for an icon or a rule is fine at 3:1 and wrong for words, and a sample with no ground of its own
  // sat on whichever page was showing, so by night a light design's ink sat on a dark page.
  const own = acmeSource.replace("  divider:\n", '  icon:\n    textColor: "#9AA5B1"\n  badge:\n    backgroundColor: "#C9D1DB"\n  divider:\n');
  const { html } = await preview({ "DESIGN.md": own }, own);
  const sample = (name) => new RegExp(`<span class="sample" style="([^"]*)">((?:<span class="ink"[^>]*></span>)?)${name}</span>`, "i").exec(html);
  const icon = sample("icon");
  assert.ok(icon, "the icon's sample");
  assert.match(icon[1], /background:#ffffff/i, "on the design's paper");
  assert.match(icon[1], /color:#17202b/i, "its name in the page's ink");
  assert.doesNotMatch(icon[1], /color:#9aa5b1/i, "never in the icon's colour");
  assert.match(icon[2], /<span class="ink" style="background:#9aa5b1"><\/span>/i, "which is shown as a mark");
  assert.match(sample("badge")[1], /background:#c9d1db;color:#17202b/i, "a ground with no ink of its own takes whichever ink reads on it");
  assert.match(sample("button-primary")[1], /background:#1a4d8f;color:#ffffff/i, "a pair that reads is drawn as it is");
  // "Aa" on a role is large text: on a middle tone neither the page's ink nor its paper reaches 4.5:1, both reach 3:1.
  assert.match(ruleOf(styleOf(html), ".swatch .chip"), /font-size: 24px;/);
});

test("nothing outside the Tokens & specs tab names a hex value, a token path, a role or a custom property", async () => {
  const { html } = await preview();
  const main = html.slice(html.indexOf("<main>"), html.indexOf("</main>"));
  const outside = main.replace(panelOf(html, "specs"), "");
  assert.ok(outside.length > 20000, "the rest of the page is all there");
  assert.doesNotMatch(outside.replace(/style="[^"]*"/g, ""), /#[0-9a-f]{6}\b|colors\.|on-surface|--[a-z]/i, "no hex value, token path or role name in the markup");
  const read = outside.replace(/style="[^"]*"/g, "").replace(/<[^>]*?\s(?:aria-label|title|alt|placeholder|value)="([^"]*)"[^>]*>/g, " $1 ").replace(/<[^>]*>/g, " ");
  assert.doesNotMatch(read, /\b(?:on-primary|on-secondary|on-surface|on-surface-variant|surface-variant|on-band|surface|tertiary)\b|rounded\.|spacing\.|typography\./i, "no role a reader would have to look up");
  assert.ok(panelOf(html, "specs").includes("#1a4d8f"), "the tab itself does name them");
});

test("the poster opens on the brand ground with its pattern, the logo, the name, colours, type and a card, through the vocabulary alone", async () => {
  const { html } = await preview();
  const s = specimenOf(html);
  assert.match(s, /<div class="mark" role="img" aria-label="Acme sample logo"><\/div>/, "the logo found, on a plate of the surface");
  assert.match(s, /<p class="lead">Calm, exact and warm\./);
  assert.match(s, /<div class="card">[\s\S]*<p class="figure">1,280\.00<\/p>/, "the card's figure, in the design's own words or neutral ones");
  const plain = /<section id="colours-plain">([\s\S]*?)<\/section>/.exec(html)[1];
  for (const role of ["primary", "secondary", "tertiary", "surface", "on-surface"]) assert.match(plain, new RegExp(`style="background:var\\(--color-${role}\\)"`), role);
  assert.match(html, /<section id="type-plain">[\s\S]*class="display"/);
  const css = styleOf(html);
  assert.match(ruleOf(css, ".hero"), /background-image: var\(--gradient-brand\)/);
  assert.match(ruleOf(css, ".hero"), /animation: var\(--motion-enter\)/);
  assert.match(ruleOf(css, ".hero::before"), /background-image: var\(--pattern\)/);
  assert.match(ruleOf(css, ".hero::before"), /animation: var\(--motion-ambient\)/);
  assert.match(ruleOf(css, ".hero h1"), /text-transform: var\(--display-case\)/);
  assert.match(ruleOf(css, ".mark"), /var\(--logo\)/);
  for (const p of ["--surface-raised", "--shadow-2", "--backdrop", "--motion-enter"]) assert.ok(ruleOf(css, ".card").includes(`var(${p})`), `the card reads ${p}`);
  assert.match(ruleOf(css, ".card .figure"), /text-shadow: var\(--glow\)/, "a glow lights the letters, as a template does, never a pill round them");
  // It runs nothing and names no colour of its own: every look is the design's.
  assert.doesNotMatch(s, /<script|\son[a-z]+=/i);
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(|url\(/i);
});

test("the poster's lead is an opening that fits its two lines, never a sentence cut mid-phrase", async () => {
  // Short enough: the first sentence, whole.
  assert.equal(posterLead("Calm, exact and warm. For invoices and proposals."), "Calm, exact and warm.");
  // A long purpose stops at its last clause break that fits, and is closed with a full stop.
  const hotel = "For the guests of a grand hotel and the staff who look after them, reading what the front desk hands across the counter: the welcome letter waiting in the room, the guest folio at checkout.";
  assert.equal(posterLead(hotel), "For the guests of a grand hotel and the staff who look after them.");
  const jeweller = "For a fine jeweller's clients, who judge a document before they read a word of it: an estimate for a commission, a valuation for the insurer, a letter about a fitting.";
  assert.equal(posterLead(jeweller), "For a fine jeweller's clients, who judge a document before they read a word of it.");
  for (const text of [hotel, jeweller]) assert.ok(posterLead(text).length <= LEAD_ROOM);
  // A break too early to stand alone is passed over; with none that fits, the sentence stays whole for the clamp.
  assert.equal(posterLead(`For the cooks, ${"and the bakers who hire bench time ".repeat(4)}in a shared kitchen.`), `For the cooks, ${"and the bakers who hire bench time ".repeat(4)}in a shared kitchen.`);
  // On the page: a long description sets only its opening on the poster.
  const { html } = await preview({}, acmeSource.replace(/^description: .*$/m, `description: "${hotel}"`));
  assert.match(specimenOf(html), /<p class="lead">For the guests of a grand hotel and the staff who look after them\.<\/p>/);
  // An opening past LEAD_LONG steps down a size, so a wide face holds it on two lines too.
  const { html: long } = await preview({}, acmeSource.replace(/^description: .*$/m, `description: "${jeweller}"`));
  assert.ok(posterLead(jeweller).length > LEAD_LONG);
  assert.match(specimenOf(long), /<p class="lead long">For a fine jeweller's clients, who judge a document before they read a word of it\.<\/p>/);
  assert.match(ruleOf(styleOf(long), ".hero .lead.long"), /font-size: clamp\(16px, 2\.9cqi, 18px\)/);
});

test("the poster: the ground, the logo, the name large, the purpose, buttons and a chip, colours that name themselves, and a post over a slide", async () => {
  const { html } = await preview();
  const s = specimenOf(html);
  assert.match(s, /<div class="hero fit-1 on-band">/, "a short name is set at the largest size, on the band");
  assert.match(s, /<h1>Acme<\/h1>/);
  assert.match(s, /<p class="lead">Calm, exact and warm\.<\/p>/, "the purpose's first sentence");
  assert.match(s, /<div class="actions"><button type="button" class="btn solid">Send the invoice<\/button><button type="button" class="btn ghost">See the prices<\/button><button type="button" class="chip">[^<]+<\/button><\/div>/, "a primary and a secondary button and a chip, each button saying what it does (D-54), the first the specimen's call to action");
  const palette = /<div class="palette" role="group" aria-label="[^"]+">([\s\S]*?)<\/div>/.exec(s);
  assert.ok(palette, "a palette strip, a named group");
  const swatches = [...palette[1].matchAll(/<span class="sw" tabindex="0" role="img" aria-label="([^"]+)" aria-describedby="([^"]+)" style="background-color:var\(--color-([a-z-]+)\)"><span class="tip" role="tooltip" id="([^"]+)">([^<]+)<\/span><\/span>/g)];
  assert.deepEqual(swatches.map((m) => m[3]), ["primary", "secondary", "tertiary", "surface", "on-surface"]);
  assert.deepEqual(swatches.map((m) => m[5]), ["Accent", "Second colour", "Third colour", "Paper", "Ink"], "each tooltip names its colour as the plain words name it");
  for (const [i, m] of swatches.entries()) {
    assert.equal(m[2], m[4], "described by its own tooltip");
    assert.equal(m[1], `Colour ${i + 1} of 5`, "named by its place, so its name and its tooltip do not say the same twice");
  }
  const showcase = /<div class="showcase" role="img" aria-label="([^"]+)">([\s\S]*)$/.exec(s);
  assert.ok(showcase, "the post and the slide are one picture, named");
  assert.match(showcase[2], /<div class="frame shot-slide"><div class="slide">[\s\S]*<div class="card">/, "a 16:9 slide");
  assert.match(showcase[2], /<div class="frame shot-post"><div class="social(?: plain)?">[\s\S]*Every document in one voice/, "a 4:5 post in the specimen's words");
  assert.ok(showcase[2].indexOf("shot-slide") < showcase[2].indexOf("shot-post"), "the post is drawn over the slide");
  const css = styleOf(html);
  assert.match(ruleOf(css, ".hero"), /min-height: 612px;/, "the poster is the rest of the first screen");
  assert.match(ruleOf(css, ".hero h1"), /font-size: min\(104px, 17\.33cqi\)/, "the name is about a sixth of the poster's height");
  assert.match(ruleOf(css, ".palette .sw"), /flex: 1/);
  // A long word is set smaller, so it fits its column; set in capitals, smaller still.
  for (const size of [94, 84, 74, 66, 58, 52]) assert.ok(css.includes(`font-size: min(${size}px, `), `a step at ${size}px`);
  const long = acmeSource.replace(/^name: .*$/m, "name: Bureaucracy Deluxe");
  assert.match(specimenOf((await preview({ "DESIGN.md": long }, long)).html), /<div class="hero fit-6 on-band">/);
  const eight = acmeSource.replace(/^name: .*$/m, "name: Terminal Velocity");
  assert.match(specimenOf((await preview({ "DESIGN.md": eight }, eight)).html), /<div class="hero fit-3 on-band">/);
  assert.match(specimenOf((await preview({ "DESIGN.md": eight, "effects.css": ":root { --display-case: uppercase; }" }, eight)).html), /<div class="hero fit-4 on-band">/);
});

test("the page keeps a pattern off the words, an ornament off the rule, a drop cap on the first screen and a cover's edge by night", async () => {
  const css = styleOf((await preview()).html);
  // A pattern is drawn for the side its mask shows, so on a narrow surface that side stays in view.
  for (const sel of [".hero::before", ".site-hero::before", ".social::before"]) assert.match(ruleOf(css, sel), /background-position: right top/, sel);
  // The landing hero is narrower than the poster but draws its pattern at full size, so the mask starts further right.
  assert.match(ruleOf(css, ".site-hero::before"), /mask-image: linear-gradient\(100deg, transparent 0 50%, black 85%\)/);
  // A card whose edge is a shadow has a transparent border: its own ground stays inside it, so no stray edge shows outside the frame.
  assert.match(ruleOf(css, ".card"), /background: var\(--surface-raised\); background-clip: padding-box;/);
  // A post's headline runs across its middle, so its pattern keeps to the top right.
  assert.match(ruleOf(css, ".social::before"), /mask-image: linear-gradient\(90deg[^;]*\), linear-gradient\(180deg, black 0 16%, transparent 34%\);[^]*mask-composite: intersect/);
  // On a phone the words run the full width, so the pattern keeps to the corner beside the logo.
  assert.match(css, /@media \(max-width: 640px\) \{[^@]*?\n {2}\.hero::before \{[^}]*mask-composite: intersect/);
  // The landing hero has no logo above its headline, so on a phone there is no corner the words leave free.
  assert.match(css, /@media \(max-width: 640px\) \{[^@]*?\n {2}\.site-hero::before \{ display: none; \}/);
  // A line-shaped ornament takes the paper hero's rule's place, never sits on it.
  assert.doesNotMatch(css, /(?:^|\n)\.hero\.paper h1::after \{[^}]*border-bottom/);
  assert.match(css, /@container style\(--ornament: none\) \{ \.hero\.paper h1::after \{[^}]*border-bottom/);
  // A design whose calling card is its drop cap shows it on the poster's lead, and on the letter's opening.
  assert.match(css, /\.hero \.lead::first-letter \{ -webkit-initial-letter: var\(--initial-letter\); initial-letter: var\(--initial-letter\); \}/);
  assert.match(css, /\.letter \.opening::first-letter \{ -webkit-initial-letter: var\(--initial-letter\); initial-letter: var\(--initial-letter\); \}/);
  // The poster's lead is clamped to two lines, so with a drop cap it keeps two lines' room and the capital is never cut off.
  assert.match(css, /@container not style\(--initial-letter: normal\) \{ \.hero \.lead \{ min-height: 2\.7em; \}/);
  // By night a deep band on a deep page keeps its edge, in either way a reader asks for dark.
  assert.match(css, /\n#scheme-dark:checked ~ main \.hero:not\(\.paper\) \{ box-shadow: inset 0 0 0 1px /);
  assert.match(css, /@media \(prefers-color-scheme: dark\) \{ #scheme-auto:checked ~ main \.hero:not\(\.paper\) \{ box-shadow: inset 0 0 0 1px /);
});

test("without a logo the poster draws none; with one for its brand ground it draws that; an ornament once, under the title", async () => {
  const none = await preview({ "logo/acme.svg": null });
  assert.doesNotMatch(specimenOf(none.html), /class="mark/);
  assert.doesNotMatch(specimenOf(none.html), /class="ornament"/);
  assert.doesNotMatch(/<header class="top">[\s\S]*?<\/header>/.exec(none.html)[0], /logo-small/, "and the header draws none");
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

test("each kind of work says the design's own words, and only placeholders where words would be invented", async () => {
  const words = { $comment: "SPDX-License-Identifier: Apache-2.0", business: "Harbor & Pine", tagline: "Bread for the week, baked at four.", headline: "Fresh on Friday", paragraph: "Every loaf on the list is baked the morning it ships.", quote: "Order by Wednesday noon.", figure: "$842.50", figureLabel: "Due March 14", cta: "Order for Friday", items: [{ label: "Sourdough, 12 loaves", amount: "96.00" }], total: "96.00" };
  const { compiled, html } = await preview({ "specimen.json": JSON.stringify(words) });
  assert.deepEqual(compiled.findings.filter((f) => f.rule === "bikeshed/specimen"), []);
  const expect = {
    landing: ["Harbor &amp; Pine", "Fresh on Friday", "Bread for the week, baked at four.", "Order for Friday", "Sourdough, 12 loaves", "Every loaf on the list", "Order by Wednesday noon.", "[Name, and what they do]", "[Photograph of your work]", "hello@example.com"],
    dashboard: ["Harbor &amp; Pine", "Due March 14", "$842.50", "Sourdough, 12 loaves", "accounts@example.com"],
    mobile: ["Harbor &amp; Pine", "Due March 14", "$842.50", "Sourdough, 12 loaves", "96.00", "Order for Friday"],
    social: ["Harbor &amp; Pine", "Fresh on Friday", "Bread for the week, baked at four.", "Order for Friday", "1080 × 1350", "1080 × 1920", "1200 × 628", "1080 × 1080", "300 × 250", "728 × 90"],
    email: ["Harbor &amp; Pine", "Fresh on Friday", "Every loaf on the list", "Order for Friday", "Sourdough, 12 loaves", "Order by Wednesday noon.", "Unsubscribe"],
    documents: ["Harbor &amp; Pine", "Fresh on Friday", "Every loaf on the list", "Order by Wednesday noon.", "Sourdough, 12 loaves", "96.00", "Due March 14", "$842.50", "[Your name]", "00-0000000"],
  };
  for (const [id, ws] of Object.entries(expect)) {
    const p = panelOf(html, id);
    for (const w of ws) assert.ok(p.includes(w), `${id}: ${w}`);
  }
  // A pull quote is the business's own line; who said it is a placeholder, never a person's name.
  assert.match(panelOf(html, "landing"), /<blockquote class="site-quote" id="landing-quote"><p>Order by Wednesday noon\.<\/p><footer>\[[^\]]+\]<\/footer><\/blockquote>/);
  for (const id of ["landing", "dashboard", "mobile", "social", "email", "documents"]) assert.doesNotMatch(panelOf(html, id), /<script|\son[a-z]+=|<a[\s>]|<form/i, `${id}: a picture of work, nothing in it runs or goes anywhere`);
});

test("the settings are controls in a labelled group, never a form that Enter would submit, every one labelled, one in error", async () => {
  const { html } = await preview();
  const form = /<div class="panel-card settings" id="dash-settings" role="group" aria-labelledby="([^"]+)">([\s\S]*?)<p class="toast">/.exec(html);
  assert.ok(form, "the controls are a group");
  assert.match(form[2], new RegExp(`<h4 id="${form[1]}">`), "named by its title");
  const controls = [...form[2].matchAll(/<(input|select)\b[^>]*>/g)].map((m) => m[0]);
  for (const type of ["text", "email", "checkbox", "radio"]) assert.ok(controls.some((c) => c.includes(`type="${type}"`)), `a ${type} field`);
  assert.ok(controls.some((c) => c.startsWith("<select")), "a select");
  assert.equal(controls.filter((c) => c.includes('type="radio"')).length, 2, "a radio pair");
  assert.ok(controls.some((c) => /type="checkbox" role="switch"/.test(c)), "a switch");
  for (const c of controls) {
    const id = /\sid="([^"]+)"/.exec(c)?.[1];
    assert.ok(id, `${c} has an id`);
    assert.match(form[2], new RegExp(`<label for="${id}">`), `${id} has a label`);
  }
  // The radio pair is its own: the switch and the tabs are the only page-wide groups.
  for (const c of controls.filter((x) => x.includes('type="radio"'))) assert.doesNotMatch(c, /name="bshd-/);
  // One field in error, said in words and tied to its field; help text; a help mark with a tooltip; two buttons that do nothing.
  const invalid = /<input[^>]*aria-invalid="true"[^>]*aria-describedby="([^"]+)"/.exec(form[2]);
  assert.ok(invalid, "a field in error, described");
  assert.match(form[2], new RegExp(`<p class="field-error" id="${invalid[1]}">`));
  assert.match(form[2], /<p class="field-help" id="[^"]+">/);
  assert.match(form[2], /<button type="button" class="help-mark" aria-label="[^"]+" aria-describedby="([^"]+)">\?<span class="tip" role="tooltip" id="\1">/);
  assert.match(form[2], /<button type="button" class="btn solid">[^<]+<\/button><button type="button" class="btn ghost">Cancel<\/button>/);
  // Each control is at least 44 pixels to aim at.
  const css = styleOf(html);
  for (const sel of [".field input, .field select", ".check", ".switch-row", ".help-mark", ".icon-btn", ".tab", ".schemes label", ".problems"]) assert.match(ruleOf(css, sel), /(?:min-)?height: (?:44|48)px/, sel);
});

test("the orders table: header cells with their scope that sort, status chips in words, right-aligned figures, rows that answer", async () => {
  const { html } = await preview();
  const table = /<table class="data">([\s\S]*?)<\/table>/.exec(html)[1];
  const ths = [...table.matchAll(/<th\b[^>]*>/g)].map((m) => m[0]);
  assert.ok(ths.length >= 8);
  for (const th of ths) assert.match(th, /\sscope="(?:col|row)"/, th);
  assert.equal((table.match(/aria-sort="descending"/g) ?? []).length, 1, "one column says how it is sorted");
  assert.equal((table.match(/<button type="button" class="sort">/g) ?? []).length, 4, "the headers that sort are buttons");
  assert.match(table, /<tbody><tr tabindex="0"><th scope="row">Design work, 6 hours<\/th>/);
  assert.match(table, /<span class="status paid">Paid<\/span>/);
  assert.match(table, /<span class="status late">Overdue<\/span>/, "a status says itself in words, not colour alone");
  assert.match(styleOf(html), /\n\.data \.num \{ text-align: right; \}/);
});

test("every chart is a picture with words for it, and each bar a reader can reach gives its value in a tooltip", async () => {
  const { html } = await preview();
  const dash = panelOf(html, "dashboard");
  const plot = /<div class="plot" role="group" aria-label="([^"]+)">([\s\S]*?)<\/div><\/div>/.exec(dash);
  assert.ok(plot && plot[1].length > 12, "the bars are a named group");
  const bars = [...plot[2].matchAll(/<span class="bar(?: now)?" tabindex="0" role="img" aria-label="([^"]+)" aria-describedby="([^"]+)" style="height:\d+%"><span class="tip" role="tooltip" id="([^"]+)">(\d+) orders<\/span><\/span>/g)];
  assert.equal(bars.length, 6, "six bars, each focusable, named, and described by its value");
  for (const b of bars) {
    assert.match(b[1], /^Week of /);
    assert.equal(b[2], b[3]);
  }
  const svg = [...dash.matchAll(/<svg\b(?![^>]*class="ic")[^>]*>/g)].map((m) => m[0]);
  assert.equal(svg.length, 1, "a line chart");
  assert.match(svg[0], /\srole="img" aria-label="[^"]{12,}"/);
  assert.doesNotMatch(dash.replace(/style="[^"]*"/g, ""), /\s(?:fill|stroke)="(?!none)/, "no colour written on a shape; its class gives it one");
  const css = styleOf(html);
  assert.match(css, /\n\.plot \.bar \{[^}]*background-color: var\(--color-primary\)/);
  assert.match(css, /\n\.chart \.line \{[^}]*stroke: var\(--color-primary\)/);
});

test("tooltips: each is role tooltip, named by its trigger's aria-describedby, shown on hover and on keyboard focus, and hidden by display", async () => {
  const { html } = await preview();
  const tips = [...html.matchAll(/<span class="tip" role="tooltip" id="([^"]+)">/g)].map((m) => m[1]);
  assert.ok(tips.length >= 15, `the dashboard's tools, its bars, a help mark and the poster's colours: ${tips.length}`);
  for (const id of tips) assert.equal((html.match(new RegExp(`aria-describedby="${id}"`, "g")) ?? []).length, 1, `${id} describes one trigger`);
  for (const tool of ["Notifications", "Help", "Your account"]) assert.match(html, new RegExp(`<button type="button" class="icon-btn" aria-label="${tool}" aria-describedby="[^"]+">`), tool);
  assert.doesNotMatch(html.replace(/<span class="tip" role="tooltip"/g, ""), /role="tooltip"/, "every tooltip is one of these");
  const css = styleOf(html);
  const tip = ruleOf(css, ".tip");
  // Hidden by display, never by opacity or visibility, which a cover's capture forces visible.
  assert.match(tip, /display: none;/);
  assert.doesNotMatch(tip, /opacity|visibility/);
  assert.match(tip, /max-width: [^;]+; [^}]*white-space: normal;/, "a long one wraps inside its box, never runs off it onto whatever is behind");
  assert.match(tip, /background-color: var\(--color-on-surface\); color: var\(--color-surface\); box-shadow: var\(--shadow-2\); font: var\(--type-label-sm\)/, "the inverse surface, its shadow, its small label");
  assert.match(tip, /border-radius: var\(--radius-sm\)/);
  assert.match(ruleOf(css, ".tip::after"), /transform: rotate\(45deg\)/, "an arrow");
  const show = /\n([^\n{]*\.tip[^\n{]*)\{ display: block; \}/.exec(css)?.[1] ?? "";
  assert.match(show, /:focus-visible > \.tip/);
  assert.match(show, /:hover > \.tip/);
  assert.match(show, /\.plot \.col:hover \.tip/, "a bar's column, so the pointer can move up to its value");
  // Nothing the page hides is merely transparent.
  assert.doesNotMatch(css, /opacity: 0[;\s}]|visibility: hidden/);
});

test("every control answers: a layer of its ink pointed at and pressed, a press-in, a ring, cards that lift, rows that mark, at the design's pace", async () => {
  const { html } = await preview();
  const css = styleOf(html);
  const hover = /\n:where\(([^\n]+)\):hover \{ background-image: linear-gradient\(color-mix\(in oklab, currentColor 8%, transparent\) 0 0\); \}/.exec(css);
  assert.ok(hover, "a layer of the control's own ink, 8%, pointed at");
  const sels = hover[1];
  for (const s of [".btn.solid", ".btn.ghost", ".lnk", ".tab", ".nav-item", ".icon-btn", ".fchip", ".kpi", ".data tbody tr", ".hero .chip", '[for="scheme-light"]', ".problems"]) assert.ok(sels.includes(s), `${s} has a state`);
  assert.match(css, new RegExp(`\\n:where\\(${sels.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\):active \\{ background-image: linear-gradient\\(color-mix\\(in oklab, currentColor 12%, transparent\\) 0 0\\); transform: translateY\\(1px\\); \\}`), "12% pressed, and pressed in by a pixel");
  assert.match(css, /\n:where\([^\n]+\):focus-visible \{ outline: 2px solid var\(--color-primary\); outline-offset: 2px; \}/, "a ring");
  assert.match(css, /\n\.on-band :focus-visible, \.story :focus-visible \{ outline-color: var\(--color-on-band\); \}/, "in the band's ink on the band");
  assert.match(css, /\n:where\(\.kpi, \.p-row\):hover \{ transform: translateY\(-2px\); box-shadow: var\(--shadow-2\);/, "a card lifts on the design's shadow scale");
  assert.match(css, /\n\.data tbody tr:is\(:hover, :focus-visible\) > th \{ box-shadow: inset 3px 0 0 var\(--color-primary\); \}/, "a row is marked at its start");
  assert.match(css, /\n:where\([^\n]+\) \{ transition: transform var\(--duration-fast\) var\(--ease-standard\), box-shadow var\(--duration-fast\)/, "at the design's fast pace");
  assert.match(css, /\n\.field :is\(input, select\):hover \{ border-color: var\(--color-on-surface\); \}/, "a field's edge darkens");
  // Each state rule reads the vocabulary alone: no own custom property a design could lack.
  assert.doesNotMatch(css, /var\(--(?!color-|type-|tracking-|font-|radius-|spacing-|duration-|ease-|shadow-|gradient-|surface-raised|backdrop|glow|rule-|display-case|logo|pattern|ornament|motion-|initial-letter)/);
});

test("where a layer of its own ink would take a control's words under AA, the layer turns the other way, so every state reads", async () => {
  const colors = { primary: "#1a4d8f", "on-primary": "#ffffff", secondary: "#757575", "on-secondary": "#ffffff", tertiary: "#555555", neutral: "#777777", surface: "#ffffff", "on-surface": "#17202b", "surface-variant": "#eef1f4", "on-surface-variant": "#4a5563", outline: "#c9d1db", error: "#b3261e", band: "#1a4d8f", "on-band": "#ffffff" };
  assert.equal(stateLayer(colors, "plain"), null, "ink with room to spare keeps its own layer");
  assert.deepEqual(stateLayer(colors, "second"), { of: "on-surface", hover: 0.08, press: 0.12 }, "white on a mid grey at 4.6:1 is darkened, which parts them");
  const mid = { ...colors, secondary: "#8a8a8a", "on-secondary": "#141414" };
  assert.deepEqual(stateLayer(mid, "second"), { of: "surface", hover: 0.08, press: 0.12 }, "near-black on a mid grey at 5.3:1 is lightened");
  const pale = { ...colors, secondary: "#e8e8e8", "on-secondary": "#5e5e5e" };
  const faint = stateLayer(pale, "second");
  assert.equal(faint.of, null, "on a pale grey no paper shows, so the ink's own layer is kept, thinner");
  assert.ok(faint.press > 0 && faint.press < 0.12 && faint.hover < faint.press, JSON.stringify(faint));
  // The page's states' style says so for that kind alone, in the scheme it needs it.
  const near = acmeSource.replace('secondary: "#E4572E"', 'secondary: "#757575"\n  on-secondary: "#FFFFFF"');
  const { html } = await preview({ "DESIGN.md": near }, near);
  const states = styleOf(html, "bshd-design-states");
  assert.match(states, /\nmain :is\(\.hero \.chip, \.fchip\[aria-pressed="true"\]\):hover \{ background-image: linear-gradient\(color-mix\(in oklab, var\(--color-on-surface\) 8%, transparent\) 0 0\); \}/);
  assert.match(states, /\nmain :is\(\.hero \.chip, \.fchip\[aria-pressed="true"\]\):active \{ background-image: linear-gradient\(color-mix\(in oklab, var\(--color-on-surface\) 12%, transparent\) 0 0\); \}/);
  assert.doesNotMatch(states, /\.btn\.solid/, "a kind with room keeps the page's own layer");
  assert.doesNotMatch(states, /#[0-9a-f]{3,8}\b/i, "the corrections name roles, never values");
  assert.match(states, /^\s*@media screen \{/, "for the screen only");
  // A quiet control on a white page has nothing lighter to take: pointed at, it takes the page's full ink instead.
  const white = { ...colors, "on-surface-variant": "#707070" };
  assert.deepEqual(stateLayer(white, "muted"), { of: null, hover: 0.08, press: 0.12, ink: "on-surface" });
  // Pressed, grey on white comes to 4.55:1 on paper; drawn, a layer is rounded to whole levels and came out under 4.5, so it is not kept.
  assert.deepEqual(stateLayer({ ...colors, "on-surface-variant": "#6b6b6b" }, "muted"), { of: null, hover: 0.08, press: 0.12, ink: "on-surface" });
});

test("a design's own state variants win: its hover is used, a variant whose words fail AA is not", async () => {
  const own = acmeSource.replace('    rounded: "{rounded.md}"\n', '    rounded: "{rounded.md}"\n  button-primary-hover:\n    backgroundColor: "#123E73"\n    textColor: "{colors.on-primary}"\n  button-primary-pressed:\n    backgroundColor: "#A9C4E8"\n');
  const { html } = await preview({ "DESIGN.md": own }, own);
  const states = styleOf(html, "bshd-design-states");
  assert.match(states, /#scheme-light:checked ~ main :is\(\.btn\.solid:not\(\.on-band \*\)\):hover \{ background-color: #123e73; color: #ffffff; background-image: none; \}/, "its hover, in light");
  assert.match(states, /@media screen and \(not \(prefers-color-scheme: dark\)\) \{\n#scheme-auto:checked ~ main :is\(\.btn\.solid:not\(\.on-band \*\)\):hover \{ background-color: #123e73;/, "and as the system shows it, when that is light");
  assert.doesNotMatch(states, /#a9c4e8/i, "white on a pale blue would fail AA, so the layer stays");
  const plain = await preview();
  assert.doesNotMatch(styleOf(plain.html, "bshd-design-states"), /background-color:/, "a design with no variants has none");
});

test("a design with an error says so in the header, in a label that opens the checks", async () => {
  const { compiled, html } = await preview({ "effects.css": ":root { --pattern: url(https://elsewhere.example/p.svg); }" });
  const errors = compiled.findings.filter((f) => f.severity === "error").length;
  assert.ok(errors > 0);
  const header = /<header class="top">([\s\S]*?)<\/header>/.exec(html)[1];
  assert.match(header, new RegExp(`<label class="problems" for="show-specs">This design has ${errors} problems? to fix before it can be applied\\. See them under Tokens &amp; specs\\.</label>`));
  assert.match(html, /<input class="tab-input" type="radio" name="bshd-show" id="show-specs" aria-label="Tokens &amp; specs">/, "the tab keeps its own name beside the banner's");
  const clean = await preview();
  assert.doesNotMatch(clean.html, /class="problems"/);
});

test("on paper there are no tabs: every panel prints, in order, each from a new page, and nothing waits for a pointer", async () => {
  const css = styleOf((await preview()).html);
  const print = /@media print \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";
  assert.match(print, /\.schemes, \.scheme-input, \.tabs, \.tip \{ display: none !important; \}/);
  assert.match(print, /\.panel \{ display: block !important; break-before: page; \}/);
  assert.match(print, /#overview \{ break-before: auto; \}/, "the first one starts the first page");
  assert.match(print, /\{ transition: none !important; transform: none !important; \}/);
});

test("a reader who asks for reduced motion sees no transition and no press-in", async () => {
  const css = styleOf((await preview()).html);
  const still = /@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";
  assert.match(still, /\n {2}:where\([^\n]+\) \{ transition: none; \}/);
  assert.match(still, /\n {2}:where\([^\n]+\):is\(:hover, :active\) \{ transform: none; \}/);
  assert.match(still, /\.check:active input, \.switch-row:active \[role="switch"\] \{ transform: none; \}/);
  const moving = [...css.matchAll(/\n(:where\([^\n]+\)) \{ transition: /g)].map((m) => m[1]);
  const stilled = /\n {2}(:where\([^\n]+\)) \{ transition: none; \}/.exec(still)[1];
  for (const m of moving) for (const s of m.slice(7, -1).split(", ")) assert.ok(stilled.includes(s), `${s} is stilled too`);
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
  for (const sel of [".hero h1", ".site-hero .big", ".social .big", ".slide .big", ".typeset .display", ".typeset .headline", ".prose h2"]) assert.ok(rule.includes(sel), `${sel} balances its lines`);
  // Running words, a tagline, a paragraph or a quote, never end on one short word (D-23).
  assert.match(html, /\np, li, dd, blockquote, figcaption \{ text-wrap: pretty; \}/);
});

test("a specimen keeps its no-break spaces, so a date or a time holds together on the page; other runs of space collapse", async () => {
  const words = { figureLabel: "Due December 5", tagline: "Open at 6:40 pm,\n  every   night." };
  const { html } = await preview({ "specimen.json": JSON.stringify(words) });
  const landing = panelOf(html, "landing");
  assert.ok(landing.includes("Due December 5"), "the no-break space stays");
  assert.ok(landing.includes("Open at 6:40 pm, every night."), "a narrow no-break space stays; a newline and a run of spaces become one space");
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

test("a Light and Dark switch with no script: each scheme's colours from the design, in a style of their own", async () => {
  const { html } = await preview();
  for (const id of ["scheme-auto", "scheme-light", "scheme-dark"]) assert.match(html, new RegExp(`<input class="scheme-input" type="radio" name="bshd-scheme" id="${id}"`), id);
  assert.match(html, /id="scheme-auto" checked/);
  const schemes = styleOf(html, "bshd-design-schemes");
  assert.match(schemes, /#scheme-light:checked ~ main \{ color-scheme: light; --color-primary: #1a4d8f;/);
  assert.match(schemes, /#scheme-dark:checked ~ main \{ color-scheme: dark; --color-primary: #[0-9a-f]{6};/);
  assert.doesNotMatch(schemes, /<|expression|@import/i, "colours and checked effects only");
});

test("choosing Light or Dark brings no motion back for a reader who asked for none, and paper prints as the design prints", async () => {
  // The switch sets every effect on main, motion included, so without this a
  // reader who asked for reduced motion saw the entrance again on choosing a
  // scheme; and on paper a chosen Dark overrode the light ink a design prints in.
  const { html } = await preview({ "effects.css": ":root { --motion-enter: bs-rise 200ms ease both; } @keyframes bs-rise { from { opacity: 0; } to { opacity: 1; } }" });
  const schemes = styleOf(html, "bshd-design-schemes");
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
  const schemes = styleOf(html, "bshd-design-schemes");
  const carried = new Set(compiled.output.map((f) => f.rel));
  const urls = [...schemes.matchAll(/url\("([^"]*)"\)/g)].map((m) => m[1]);
  assert.ok(urls.length >= 6, `both schemes name the images: ${urls.length}`);
  for (const href of urls) {
    assert.match(href, /^_design\/graphics\//, "addressed from the page, into the design's own graphics");
    assert.ok(carried.has(href), `${href} is a file the design carries`);
  }
});

test("a system stack is named as a person would call it on the design's page, and drawn in that stack", async () => {
  const { compileDesignBundle } = require("../lib/lib/design/bundle.js");
  const plain = join(__dirname, "..", "..", "content", "designs", "quiet-and-classic", "plain", "bundle");
  const files = [{ rel: "DESIGN.md", data: readFileSync(join(plain, "DESIGN.md")) }];
  const made = await compileDesignBundle({ files, fallbackTitle: "Plain" });
  const page = made.files.find((f) => f.rel === "index.html").data.toString();
  const section = page.slice(page.indexOf('<section id="type-plain">'), page.indexOf("</section>", page.indexOf('<section id="type-plain">')));
  assert.match(section, /Your device&#39;s own sans-serif|Your device's own sans-serif/);
  assert.doesNotMatch(section, />ui-sans-serif</, "never the keyword");
  assert.match(section, /font-family:ui-sans-serif, system-ui, sans-serif/);
});
