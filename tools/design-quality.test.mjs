// SPDX-License-Identifier: Apache-2.0
// The design rules a check verifies: one clean fixture, each rule broken once, waivers, templates, and the ids held to the reference (SPEC §25, §26).

import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { knownRules } from "../scripts/check-design-quality.mjs";
import { FONT_BUDGET_BYTES, NEVER, RULES_CITED, animationRun, checkCopy, checkDesign, checkDistinct, checkPoster, checkTemplate, contrastRatio, cssRules, deltaOk, fontFaces, keyframeEnds, oklch, overshoots, readBlocks, readFrontMatter, readerText, upstreamFaces } from "../scripts/lib/design-quality.mjs";

const RULES = knownRules();

const DESIGN = `---
# SPDX-License-Identifier: Apache-2.0
name: Fixture
colors:
  primary: "#8a3b12"
  on-primary: "#ffffff"
  surface: "#f7f3ee"
  on-surface: "#2a211b"
  surface-variant: "#efe8df"
  on-surface-variant: "#5c4f45"
  error: "#a3261c"
  dark:
    primary: "#e8a47c"
    on-primary: "#1c1814"
    surface: "#1c1814"
    on-surface: "#efe7de"
    surface-variant: "#28221c"
    on-surface-variant: "#c9bdb1"
    error: "#f4a497"
typography:
  display-lg:
    fontFamily: Bikeshed Fixture Display, serif
    fontSize: 52px
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Bikeshed Fixture Display, serif
    fontSize: 26.5px
    fontWeight: 700
    lineHeight: 1.2
  body-md:
    fontFamily: Bikeshed Fixture Text, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  label-sm:
    fontFamily: Bikeshed Fixture Text, sans-serif
    fontSize: 13px
    fontWeight: 600
---

## Overview

**Purpose.** For a bakery's owners and the cafés that buy from them: invoices and price lists that feel like the shop's paper bags, warm and exact.

**Temperament.** Density 2, tempo 1, motion 1.

**Stance.** Marked: colour in the rules and one band per page.

**Calling card.** A brown rule under every total, carried by --rule-weight.

## Typography

Scale ratio 1.25, from a 17 px body.

## Decisions

- Ground: flour white, warm, because most of these documents are printed.
- Rejected: a chalkboard-black ground, because the documents print.
`;

const OFL = `This directory contains derivatives.

Bikeshed Fixture Display
    Upstream : Young Serif 3.003, Copyright 2023 The Young Serif Project Authors
Bikeshed Fixture Text
    Upstream : Literata 3.103, Copyright 2017 The Literata Project Authors
`;

const FONTS_CSS = `@font-face { font-family: "Bikeshed Fixture Text"; src: url("t.woff2"); font-weight: 400 700; font-style: normal; }
@font-face { font-family: "Bikeshed Fixture Text"; src: url("ti.woff2"); font-weight: 400 700; font-style: italic; }
@font-face { font-family: "Bikeshed Fixture Display"; src: url("d.woff2"); font-weight: 700; }
`;

const EFFECTS = `/* SPDX-License-Identifier: Apache-2.0 */
:root {
  --logo: url("logo/fixture.svg");
  --logo-on-primary: url("graphics/fixture-on-primary.svg");
  --logo-dark: url("graphics/fixture-dark.svg");
  --shadow-1: 0 1px 2px rgba(20, 16, 12, 0.08);
  --gradient-brand: linear-gradient(180deg, #8a3b12, #a5521f);
  --motion-enter: bs-rise 320ms cubic-bezier(0.2, 0.7, 0.2, 1) both;
}
@keyframes bs-rise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
`;

const files = (over = {}) => ({ design: DESIGN, effects: EFFECTS, ofl: OFL, fontsCss: FONTS_CSS, fontBytes: 90_000, specimen: { business: "Harbor & Pine", headline: "Bread for the week, invoiced on Friday" }, knownRules: RULES, ...over });
const rules = (findings) => [...new Set(findings.map((f) => f.rule))].sort();
const decide = (line) => DESIGN.replace("## Decisions\n", `## Decisions\n\n- ${line}\n`);

test("colour: OKLCH, OKLab distance and WCAG contrast from hex", () => {
  assert.ok(Math.abs(oklch("#ffffff").L - 1) < 1e-6);
  const navy = oklch("#23466b");
  assert.ok(navy.L > 0.38 && navy.L < 0.39 && navy.h > 245 && navy.h < 255, JSON.stringify(navy));
  assert.equal(oklch("navy"), null);
  assert.equal(deltaOk("#123456", "#123456"), 0);
  assert.equal(Math.round(contrastRatio("#000000", "#ffffff")), 21);
  assert.ok(Math.abs(contrastRatio("#767676", "#ffffff") - 4.54) < 0.01);
});

test("reading a design: front matter, the blocks, waivers, faces, keyframes and animation runs", () => {
  const fm = readFrontMatter(DESIGN);
  assert.equal(fm.colors.primary, "#8a3b12");
  assert.equal(fm.dark.surface, "#1c1814");
  assert.equal(fm.typography["body-md"].fontSize, "17px");
  assert.deepEqual(readFrontMatter("---\nrounded:\n  sm: 4px\n  full: 999px\n---\n").rounded, { sm: "4px", full: "999px" });
  assert.deepEqual(overshoots("a cubic-bezier(0.2, 0.7, 0.2, 1) b cubic-bezier(0.34, 1.56, 0.64, 1) c cubic-bezier(0.5, -0.4, 0.5, 1)"), ["cubic-bezier(0.34, 1.56, 0.64, 1)", "cubic-bezier(0.5, -0.4, 0.5, 1)"]);
  const b = readBlocks(decide("Waives D-21 and D-22: the reader's own system face, because nothing is downloaded."));
  assert.deepEqual(b.temperament, { density: 2, tempo: 1, motion: 1 });
  assert.match(b.stance, /^Marked/);
  assert.match(b.callingCard, /--rule-weight/);
  assert.equal(b.ratio, 1.25);
  assert.equal(b.aaa, false);
  assert.deepEqual([...b.waivers.keys()], ["D-21", "D-22"]);
  assert.equal(upstreamFaces(OFL).get("Bikeshed Fixture Text"), "Literata");
  assert.deepEqual(fontFaces(FONTS_CSS)["Bikeshed Fixture Text"].map((f) => f.style), ["normal", "italic"]);
  assert.match(keyframeEnds(EFFECTS)["bs-rise"], /opacity: 1/);
  assert.deepEqual(animationRun("bs-rise 320ms cubic-bezier(0.2, 0.7, 0.2, 1) both"), { ms: 320, iterations: 1 });
  assert.deepEqual(animationRun("bs-drift 60s linear infinite"), { ms: 60000, iterations: Infinity });
  assert.deepEqual(animationRun("bs-pulse 2s ease-in-out 4"), { ms: 2000, iterations: 4 });
});

test("a design that keeps every rule a check can see has no findings", () => {
  assert.deepEqual(checkDesign(files()), []);
});

test("each rule a check can see, broken once, is the one finding", () => {
  const cases = [
    ["D-01", { design: DESIGN.replace(/\*\*Purpose\.\*\*.*\n/, "") }],
    ["D-02", { design: DESIGN.replace(/\*\*Purpose\.\*\* .*/, "**Purpose.** A clean, modern design for professional documents and slides.") }],
    ["D-03", { design: DESIGN.replace("Density 2, tempo 1, motion 1.", "Density 2, tempo 5, motion 1.") }],
    ["D-04", { design: DESIGN.replace(/\*\*Stance\.\*\*.*/, "**Stance.** Loud.") }],
    ["D-05", { design: DESIGN.replace(/\*\*Calling card\.\*\*.*\n/, "") }],
    ["D-78", { design: DESIGN.replace(/## Decisions[\s\S]*$/, "") }],
    ["D-13", { design: DESIGN.replace('surface: "#f7f3ee"', 'surface: "#ffffff"') }],
    ["D-17", { design: DESIGN.replace('surface: "#1c1814"', 'surface: "#000000"').replace('on-primary: "#1c1814"', 'on-primary: "#000000"') }],
    ["D-67", { design: DESIGN.replace('on-surface-variant: "#5c4f45"', 'on-surface-variant: "#a89a8e"') }],
    ["D-15", { effects: EFFECTS.replace("linear-gradient(180deg, #8a3b12, #a5521f)", "linear-gradient(135deg, #7c3aed, #2563eb)") }],
    ["D-16", { effects: EFFECTS.replace("--shadow-1: 0 1px 2px rgba(20, 16, 12, 0.08);", "--glow: 0 0 24px color-mix(in oklab, var(--color-primary) 45%, transparent);") }],
    ["D-20", { fontsCss: FONTS_CSS.replace(/.*font-style: italic.*\n/, "") }],
    ["D-21", { ofl: OFL.replace("Literata 3.103", "Inter 4.0") }],
    ["D-21", { ofl: OFL.replace("Literata 3.103", "Geist 1.300") }],
    ["D-22", { ofl: OFL.replace("Young Serif 3.003", "Fraunces 1.000") }],
    ["D-23", { design: DESIGN.replace("fontSize: 17px\n    fontWeight: 400", "fontSize: 15px\n    fontWeight: 400").replace("Scale ratio 1.25, from a 17 px body.", "Scale ratio 1.25.").replace("fontSize: 52px", "fontSize: 45.8px").replace("fontSize: 26.5px", "fontSize: 23.4px") }],
    ["D-24", { design: DESIGN.replace("fontSize: 26.5px", "fontSize: 30px") }],
    ["D-25", { design: DESIGN.replace("letterSpacing: -0.02em", "letterSpacing: 0em") }],
    ["D-30", { fontBytes: FONT_BUDGET_BYTES + 1 }],
    ["D-42", { effects: EFFECTS.replace("bs-rise 320ms", "bs-rise 900ms") }],
    ["D-43", { effects: EFFECTS.replace("--motion-enter:", "--motion-ambient: bs-drift 60s linear infinite;\n  --motion-enter:") }],
    ["D-44", { effects: EFFECTS.replace("to { opacity: 1; transform: none; }", "to { opacity: 0.6; transform: none; }") }],
    ["D-45", { effects: EFFECTS.replace(/\s*--logo-dark:.*\n/, "\n") }],
    ["D-53", { specimen: { headline: "A seamless way to bill" } }],
    ["D-53", { specimen: { headline: "Enterprise-grade bread" } }],
    ["D-38", { design: DESIGN.replace("    fontWeight: 600\n---", "    fontWeight: 600\nrounded:\n  sm: 4px\n  lg: 40px\n  full: 999px\n---") }],
    ["D-83", { design: DESIGN.replace('surface: "#f7f3ee"', 'surface: "#f8f2e4"').replace('primary: "#8a3b12"', 'primary: "#1f5f8b"') }],
    ["D-85", { design: DESIGN.replace("fontFamily: Bikeshed Fixture Display, serif\n    fontSize: 26.5px\n    fontWeight: 700", "fontFamily: Bikeshed Fixture Text, sans-serif\n    fontSize: 26.5px\n    fontWeight: 400") }],
    ["D-90", { effects: EFFECTS.replace("--shadow-1: 0 1px 2px rgba(20, 16, 12, 0.08);", "--shadow-1: 0 0 0 2px #2a211b, 6px 6px 0 #2a211b;") }],
    ["D-91", { effects: EFFECTS.replace("cubic-bezier(0.2, 0.7, 0.2, 1)", "cubic-bezier(0.34, 1.56, 0.64, 1)") }],
    ["D-91", { design: DESIGN.replace("    fontWeight: 600\n---", "    fontWeight: 600\nmotion:\n  surface-enter:\n    duration: 260ms\n    timingFunction: cubic-bezier(0.3, 1.5, 0.6, 1)\n---") }],
    ["D-54", { specimen: { cta: "Learn more" } }],
    ["D-55", { specimen: { headline: "Bread — invoiced" } }],
    ["D-56", { specimen: { business: "Acme Bakery" } }],
  ];
  for (const [rule, over] of cases) assert.deepEqual(rules(checkDesign(files(over))), [rule], rule);
});

test("a waiver in Decisions silences an Avoid or a Do; a Never stays, and a waiver of no rule or of a Never is a finding", () => {
  const white = DESIGN.replace('surface: "#f7f3ee"', 'surface: "#ffffff"');
  assert.deepEqual(rules(checkDesign(files({ design: white }))), ["D-13"]);
  const waived = white.replace("## Decisions\n", "## Decisions\n\n- Waives D-13: the product's own white, kept for its brand.\n");
  assert.deepEqual(checkDesign(files({ design: waived })), []);
  const bogus = decide("Waives D-99: no such rule.");
  assert.deepEqual(rules(checkDesign(files({ design: bogus }))), ["D-78"]);
  const pale = DESIGN.replace('on-surface-variant: "#5c4f45"', 'on-surface-variant: "#a89a8e"').replace("## Decisions\n", "## Decisions\n\n- Waives D-67: it is only secondary text.\n");
  assert.deepEqual(rules(checkDesign(files({ design: pale }))), ["D-67", "D-78"], "the contrast stays a finding, and the waiver is one too");
  for (const id of NEVER) assert.match([...RULES].find((r) => r === id) ?? "", /^D-/, `${id} is a rule`);
});

test("near misses stay clean: a radius at the cap, a pill, a cream under a warm primary, one family with two cues, a soft or inset shadow, the calling card's own offset", () => {
  const atCap = DESIGN.replace("    fontWeight: 600\n---", "    fontWeight: 600\nrounded:\n  lg: 32px\n  pill: 999px\n  full: 9999px\n---");
  assert.deepEqual(checkDesign(files({ design: atCap })), []);
  const warm = DESIGN.replace('surface: "#f7f3ee"', 'surface: "#f8f2e4"');
  assert.deepEqual(checkDesign(files({ design: warm })), [], "a cream under a brown primary is the accent's own tint");
  const banded = warm.replace('primary: "#8a3b12"', 'primary: "#1f5f8b"\n  band: "#d3983f"\n  on-band: "#2a1a0c"');
  assert.deepEqual(checkDesign(files({ design: banded })), [], "a cream that leans toward an apricot band is the band's tint");
  assert.deepEqual(rules(checkDesign(files({ design: banded.replace('band: "#d3983f"', 'band: "#2b2622"').replace('on-band: "#2a1a0c"', 'on-band: "#f4efe9"') }))), ["D-83"], "a band with no colour lends the ground no tint");
  const oneFamily = DESIGN.replace("fontFamily: Bikeshed Fixture Display, serif\n    fontSize: 26.5px", "fontFamily: Bikeshed Fixture Text, sans-serif\n    fontSize: 26.5px");
  assert.deepEqual(checkDesign(files({ design: oneFamily })), [], "one family, told apart by size and weight");
  const roundedStep = oneFamily.replace("fontSize: 26.5px", "fontSize: 20px").replace("Scale ratio 1.25, from a 17 px body.", "Scale ratio 1.2, from a 17 px body.");
  assert.deepEqual(checkDesign(files({ design: roundedStep })), [], "one step of 1.2 rounded down a pixel is still a size apart");
  const soft = EFFECTS.replace("--shadow-1: 0 1px 2px rgba(20, 16, 12, 0.08);", "--shadow-1: 0 6px 10px rgba(20, 16, 12, 0.08), inset 0 -4px 0 #2a211b, 3px 3px 0 #2a211b;");
  assert.deepEqual(checkDesign(files({ effects: soft })), [], "a blurred shadow, an inset rule and a 3 px offset are not a hard offset");
  const card = DESIGN.replace("A brown rule under every total, carried by --rule-weight.", "A hard offset in brown card, carried by `--shadow-2`.");
  const offsets = EFFECTS.replace("--shadow-1: 0 1px 2px rgba(20, 16, 12, 0.08);", "--shadow-1: 5px 5px 0 #2a211b;\n  --shadow-2: 6px 6px 0 #2a211b;");
  assert.deepEqual(checkDesign(files({ design: card, effects: offsets })), [], "the calling card carries its shadows");
  const waived = DESIGN.replace('surface: "#f7f3ee"', 'surface: "#f8f2e4"').replace('primary: "#8a3b12"', 'primary: "#1f5f8b"').replace("## Decisions\n", "## Decisions\n\n- Waives D-83: the ground is the manila of the folders the Purpose names.\n");
  assert.deepEqual(checkDesign(files({ design: waived })), []);
});

test("templates: words filled with a gradient, running text in capitals, justified text, skipped heading levels and a page that does not wrap for reading", () => {
  const WRAP = "h1, h2, h3 { text-wrap: balance } .lede p, li { text-wrap: pretty } ";
  const page = (style, body, wrap = WRAP) => `<!doctype html><html lang="en"><head><style>${wrap}${style}</style></head><body>${body}</body></html>`;
  const clean = page(".kicker, th { text-transform: uppercase } @media print { .col p { text-align: justify; hyphens: auto } } h2 { margin: 2em 0 0.6em }", "<h1>Invoice</h1><section><h2>Items</h2><h3>Bread</h3></section><h2>Terms</h2>");
  assert.deepEqual(checkTemplate(clean, "html"), []);
  const cases = [
    ["D-84", page("h1 { background: linear-gradient(90deg, #123, #456); -webkit-background-clip: text; color: transparent }", "<h1>A</h1>")],
    ["D-84", page("", '<h1 style="background-clip:text">A</h1>')],
    ["D-86", page(".lede p { text-transform: uppercase }", "<h1>A</h1>")],
    ["D-86", page(".notes li, .kicker { letter-spacing: 0.08em; text-transform: uppercase }", "<h1>A</h1>")],
    ["D-87", page("p { text-align: justify }", "<h1>A</h1>")],
    ["D-87", page("@media print { p { text-align: justify } }", "<h1>A</h1>")],
    ["D-94", page("", "<h1>A</h1><h3>B</h3>")],
    ["D-23", page("", "<h1>A</h1>", "")],
    ["D-23", page("", "<h1>A</h1>", "h1, h2 { text-wrap: balance }")],
    ["D-23", page("", "<h1>A</h1>", "p { text-wrap: pretty } .title { text-wrap: balance }")],
    ["D-23", page("", "<h1>A</h1>", "h1 { text-wrap: balance } pre, .lede { text-wrap: pretty }")],
  ];
  for (const [rule, html] of cases) assert.deepEqual(rules(checkTemplate(html, "html")), [rule], `${rule}: ${html}`);
  assert.deepEqual(rules(checkTemplate("# Notes\n\n### Detail\n", "markdown")), ["D-94"]);
  assert.deepEqual(checkTemplate("# Notes\n\n```\n### not a heading\n```\n\n## Detail\n", "markdown"), [], "a fenced block holds no headings");
  assert.deepEqual(checkTemplate(page("", "<h2>A</h2><h3>B</h3><h2>C</h2><h3>D</h3><h4>E</h4><h2>F</h2>"), "html"), [], "climbing back up any number of levels is fine");
  assert.deepEqual(cssRules("@media print { .a { color: red } } .b{x:y}").map((r) => [r.selector, r.within.length]), [[".a", 1], [".b", 0]]);
});

test("a design's own poster: held to a template's page, its scripts in files, and everything it uses there and described", () => {
  const POSTER = '<!doctype html><html lang="en"><head><title>Fixture</title><link rel="stylesheet" href="_design/design.css"><link rel="stylesheet" href="components/navigation/menu.css"></head><body><h1>Fixture</h1><h2>The menu</h2><p>Bread by the week.</p><img src="assets/loaf.svg" alt=""><svg><use href="#m"/></svg><a href="https://example.com/">Visit the shop</a><script src="components/navigation/menu.js" defer></script></body></html>';
  const CSS = "h1, h2 { text-wrap: balance } p { text-wrap: pretty } .menu { transition: transform 300ms cubic-bezier(0.2, 0.7, 0.2, 1); background: url(../../assets/grain.svg) } @media (prefers-reduced-motion: reduce) { .menu { transition: none } }";
  const AGENTS = "# Fixture\n\n- poster.html: the design at work; read it first.\n- components/navigation/menu.html, components/navigation/menu.css and components/navigation/menu.js: the menu.\n- assets/: its drawings.\n";
  const bundle = { "DESIGN.md": DESIGN, "poster.html": POSTER, "components/navigation/menu.html": "<nav></nav>", "components/navigation/menu.css": CSS, "components/navigation/menu.js": "// menu", "assets/loaf.svg": "<svg/>", "assets/grain.svg": "<svg/>" };
  const poster = (over = {}, agents = AGENTS, design = DESIGN) => checkPoster({ design, agents, files: Object.fromEntries(Object.entries({ ...bundle, ...over }).filter(([, v]) => v !== undefined)) });
  assert.deepEqual(poster(), []);
  assert.deepEqual(poster({ "poster.html": undefined }), [], "a design without one has nothing to hold");
  const cases = [
    ["D-97", { "poster.html": POSTER.replace("</body>", "<script>open()</script></body>") }, AGENTS, /written into the page/],
    ["D-97", { "poster.html": POSTER.replace("<h1>", '<h1 onclick="open()">') }, AGENTS, /written into the page/],
    ["D-97", { "components/navigation/menu.js": undefined }, AGENTS, /does not have: components\/navigation\/menu\.js \(from poster\.html\)/],
    ["D-97", { "assets/grain.svg": undefined }, AGENTS, /does not have: assets\/grain\.svg \(from components\/navigation\/menu\.css\)/],
    ["D-97", {}, AGENTS.replace("- assets/: its drawings.\n", ""), /nothing about assets\/grain\.svg, assets\/loaf\.svg$/],
    ["D-97", { "components/card/card.css": "" }, AGENTS, /nothing about components\/card\/card\.css$/],
    ["D-97", {}, AGENTS.replace("poster.html", "the poster"), /nothing about poster\.html$/],
    ["D-97", { "components/navigation/menu.css": `${CSS} .menu { background: var(--color-crust); }` }, AGENTS, /menu\.css uses --color-crust with no fallback/],
    ["D-97", { "components/navigation/menu.html": '<nav style="color: var( --color-on-crust )"></nav>' }, AGENTS, /menu\.html uses --color-on-crust with no fallback/],
    ["D-97", { "poster.html": POSTER.replace("<h1>", '<b data-lie="assets/lie.png"></b><h1>') }, AGENTS, /does not have: assets\/lie\.png/],
    ["D-91", { "components/navigation/menu.css": CSS.replace("0.2, 0.7, 0.2, 1", "0.34, 1.56, 0.64, 1") }, AGENTS, /overshoots/],
    ["D-72", { "components/navigation/menu.css": CSS.replace(/@media.*/, "") }, AGENTS, /prefers-reduced-motion/],
    ["D-23", { "components/navigation/menu.css": CSS.replace("p { text-wrap: pretty }", "") }, AGENTS, /paragraphs/],
    ["D-94", { "poster.html": POSTER.replace(/h2>/g, "h3>") }, AGENTS, /skip/],
    ["D-54", { "poster.html": POSTER.replace("Visit the shop", "Learn more") }, AGENTS, /learn more/],
    ["D-55", { "poster.html": POSTER.replace("Bread by the week.", "Bread — weekly.") }, AGENTS, /em dash/],
  ];
  for (const [rule, over, agents, says] of cases) {
    const found = poster(over, agents);
    assert.deepEqual(rules(found), [rule], `${rule}: ${JSON.stringify(found)}`);
    assert.match(found[0].message, says);
  }
  // A folder's line covers it; a longer path that starts with its name does not stand for it.
  assert.deepEqual(poster({}, AGENTS.replace(/- components.*\n/, "- components/navigation/: the menu.\n")), []);
  assert.deepEqual(rules(poster({}, AGENTS.replace("- assets/: its drawings.\n", "- assets/loaf.svg: a loaf.\n"))), ["D-97"]);
  // A colour with a fallback, one every design defines, and one the file sets itself all outlive a restyle.
  assert.deepEqual(poster({ "components/navigation/menu.css": `${CSS} .menu { --color-mine: red; color: var(--color-mine); background: var(--color-crust, var(--color-band)); border-color: var(--color-outline); }` }), []);
  // What its Decisions waive for the design is waived for its poster; a Never is not.
  const springy = { "components/navigation/menu.css": CSS.replace("0.2, 0.7, 0.2, 1", "0.34, 1.56, 0.64, 1").replace(/@media.*/, "") };
  assert.deepEqual(rules(poster(springy, AGENTS, decide("Waives D-91 and D-72: the menu lands like a trampoline."))), ["D-72"]);
});

test("contrast is held to AAA when a design declares it, and an immersed design may sit on a ground of colour", () => {
  const aaa = DESIGN.replace("**Temperament.**", "**Contrast.** AAA\n\n**Temperament.**");
  assert.ok(rules(checkDesign(files({ design: aaa }))).includes("D-67"), "the fixture's 4.5:1 pairs are short of 7:1");
  const drenched = DESIGN.replace('surface: "#f7f3ee"', 'surface: "#f0b33a"').replace('surface-variant: "#efe8df"', 'surface-variant: "#f3c25e"').replace('primary: "#8a3b12"', 'primary: "#5a2408"').replace('on-surface-variant: "#5c4f45"', 'on-surface-variant: "#3f3329"').replace('error: "#a3261c"', 'error: "#6e1710"').replace(/\*\*Stance\.\*\*.*/, "**Stance.** Immersed: a ground of mustard.");
  assert.deepEqual(rules(checkDesign(files({ design: drenched }))), []);
  assert.deepEqual(rules(checkDesign(files({ design: drenched.replace('primary: "#5a2408"', 'primary: "#1d3557"') }))), [], "an immersed ground is chosen colour, not cream by reflex (D-83)");
});

test("across the catalogue: a shared type pair, two designs too close, or one calling card twice", () => {
  const a = { name: "a", design: DESIGN, ofl: OFL };
  const near = { name: "b", design: DESIGN.replace('primary: "#8a3b12"', 'primary: "#8b3c13"').replace("A brown rule under every total, carried by --rule-weight.", "Stamped dates, carried by --ornament."), ofl: OFL.replace("Literata 3.103", "Newsreader 1.003") };
  assert.match(checkDistinct([a, near])[0].message, /apart on primary and ground/);
  const samePair = { name: "c", design: DESIGN.replace('primary: "#8a3b12"', 'primary: "#1f5f8b"').replace('surface: "#f7f3ee"', 'surface: "#eef3f7"').replace("A brown rule under every total, carried by --rule-weight.", "Blue margins, carried by --pattern."), ofl: OFL };
  assert.match(checkDistinct([a, samePair])[0].message, /share their type pair/);
  const sameCard = { ...samePair, design: samePair.design.replace("Blue margins, carried by --pattern.", "A brown rule under every total, carried by --rule-weight.").replace('primary: "#e8a47c"', 'primary: "#8fc3e8"'), ofl: OFL.replace("Literata 3.103", "Newsreader 1.003") };
  assert.match(checkDistinct([a, sameCard])[0].message, /same calling card/);
  const apart = { ...samePair, design: samePair.design.replace('primary: "#e8a47c"', 'primary: "#8fc3e8"'), ofl: OFL.replace("Literata 3.103", "Newsreader 1.003") };
  assert.deepEqual(checkDistinct([a, apart]), []);
  assert.ok(checkDistinct([a, near]).every((f) => f.rule === "D-08"));
  // Apart by day and on its band, the same by night: the night check alone finds it.
  assert.deepEqual(checkDistinct([a, { ...samePair, ofl: apart.ofl }]).map((f) => f.message), ["a and c are 0.000 apart on primary and ground by night, under 0.08"]);
  // Apart by day and by night, on the same band: the cover check alone finds it.
  const sameBand = { ...apart, design: apart.design.replace('primary: "#1f5f8b"', 'primary: "#1f5f8b"\n  band: "#8b3c13"') };
  assert.deepEqual(checkDistinct([a, sameBand]).map((f) => f.message), ["a and c have bands 0.003 apart, under 0.05: their covers read as one"]);
});

test("sample copy: what a reader sees, without head, styles, scripts, code or comments", () => {
  const html = `<html><head><title>Get started — now</title><style>a::after{content:"—"}</style></head><body><h1>Pay by the 14th</h1><!-- Acme --><a href="#">Learn more</a><p>Bread — for the week</p><script>"seamless"</script></body></html>`;
  assert.deepEqual(rules(checkCopy(readerText(html, "html"))), ["D-54", "D-55"]);
  const md = "# Notes\n\n```\nseamless — Acme\n```\n\nPlain words.\n";
  assert.deepEqual(checkCopy(readerText(md, "markdown")), []);
  assert.deepEqual(rules(checkCopy("Jane Doe, Lorem ipsum")), ["D-56"]);
  assert.deepEqual(checkCopy("We discovered a better route."), [], "a word inside a sentence is not a vague action");
});

test("every rule the checks cite is defined in the design rules, once, and every Never is labelled one there", () => {
  for (const id of RULES_CITED) assert.ok(RULES.has(id), `${id} is not in design-rules.md`);
  const ids = [...RULES];
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.length >= 80, `only ${ids.length} rules`);
  const text = readFileSync(new URL("../claude-plugin/skills/bs-design/references/design-rules.md", import.meta.url), "utf8");
  for (const id of NEVER) assert.match(text, new RegExp(`\\*\\*${id} · Never · `), `${id} is a Never in the reference`);
});
