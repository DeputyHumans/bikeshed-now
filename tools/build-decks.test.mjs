// SPDX-License-Identifier: Apache-2.0
// The deck kit: one slide model for every built-in deck, written from its deck.json (SPEC §26).

import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { DECK_CSS, buildDecks, chartSvg, deckSources, renderDeck } from "./build-decks.mjs";

const require = createRequire(import.meta.url);
const { deriveVocabulary, vocabularyDeclarations } = require("../functions/lib/lib/design/vocabulary.js");
const VOCABULARY = new Set(
  vocabularyDeclarations(deriveVocabulary({ colors: new Map(), typography: new Map(), rounded: new Map(), spacing: new Map(), components: new Map(), symbolTable: new Map() })).map(([n]) => n),
);

const DECK = {
  title: "A <deck> & more",
  description: "For a test.",
  slides: [
    { type: "title", title: "Opening <b>line</b>", notes: "Say hello." },
    { type: "points", title: "Points", points: ["one", "two"] },
    { type: "chart", title: "Growth", categories: ["A", "B"], series: [{ label: "Sales", values: [3, 7] }] },
    { type: "close", ask: "The ask." },
  ],
};

test("a deck is sibling 16:9 slides, each with an id and a rail title, its speaker notes after it", () => {
  const html = renderDeck(DECK);
  const slides = [...html.matchAll(/<section class="slide slide-(\w+)" id="([^"]+)" data-title="([^"]*)"><div class="slide-body">/g)];
  assert.deepEqual(slides.map((m) => [m[1], m[2]]), [["title", "slide-1"], ["points", "slide-2"], ["chart", "slide-3"], ["close", "slide-4"]]);
  assert.equal(slides[0][3], "Opening &lt;b&gt;line&lt;/b&gt;", "words are escaped, never markup");
  assert.match(html, /<\/section>\n<aside class="speaker-notes" aria-label="Speaker notes for slide 1"><p>Say hello\.<\/p><\/aside>/);
  assert.match(html, /<title>A &lt;deck&gt; &amp; more<\/title>/);
  assert.match(html, /<link rel="stylesheet" href="_design\/design\.css">/);
  assert.doesNotMatch(html, /<script|\son[a-z]+\s*=/i);
});

test("its stylesheet holds the template bar: the vocabulary only, no literal colour, width rules for screens", () => {
  const own = new Set([...DECK_CSS.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((x) => x[1]));
  const unknown = [...new Set([...DECK_CSS.matchAll(/var\((--[a-z0-9-]+)/g)].map((x) => x[1]))].filter((n) => !VOCABULARY.has(n) && !own.has(n));
  assert.deepEqual(unknown, []);
  assert.doesNotMatch(DECK_CSS, /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/);
  assert.deepEqual(DECK_CSS.match(/@media\s*\((?:max|min)-width[^)]*\)/g) ?? [], []);
  assert.match(DECK_CSS, /(^|[\s,}])a\s*\{[^}]*color:\s*var\(--color-/m);
  // A container cannot size itself by its own units: the slide declares the unit, its body uses it.
  assert.match(DECK_CSS, /\.slide \{ --u: 1cqh;[^}]*container-type: size;/);
  assert.doesNotMatch(DECK_CSS.replace(/--u: 1cqh/, ""), /cq[hw]/, "every other size is a multiple of --u");
  // A pattern is drawn for the side its mask shows, the right, so it is anchored there and keeps off the title's words.
  assert.match(DECK_CSS, /\.slide-title::before \{[^}]*background-position: right top;[^}]*mask-image: linear-gradient\(100deg, transparent 0 45%/);
  // A slide too full for its body runs into the foot, never past the slide's top edge, where its title would be cut.
  assert.match(DECK_CSS, /\.slide-body \{[^}]*justify-content: safe center;/);
  // A title or closing slide stacks its words at the foot under the logo; too full, it runs into the foot too, so the logo is never pushed off the top.
  assert.match(DECK_CSS, /\.slide-title \.slide-body, \.slide-close \.slide-body \{ justify-content: safe flex-end; \}/);
  // A point is a phrase, not a paragraph: its measure is most of the slide's width, in em, so a wide or monospaced face keeps it on one line.
  assert.match(DECK_CSS, /\.slide ul, \.slide ol \{[^}]*max-width: 30em;/);
  // A title, a statement, a quote and a closing ask balance their lines, so none ends on a word alone, whatever the face; balancing never adds a line.
  const balanced = /([^{}]+)\{ text-wrap: balance; \}/.exec(DECK_CSS.replace(/\/\*[\s\S]*?\*\//g, ""))?.[1].split(",").map((x) => x.trim()) ?? [];
  for (const sel of [".slide h1", ".slide h2", ".slide-statement p.big", ".slide-quote blockquote p", ".slide-close .ask"]) assert.ok(balanced.includes(sel), `${sel} balances its lines`);
  // A type role is its face, size, weight and tracking: every rule that sets a role's font sets the same role's tracking, so a design's tracking reaches every slide.
  for (const [, sel, body] of DECK_CSS.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const role = /font: var\(--type-([a-z]+-[a-z]+)\)/.exec(body)?.[1];
    if (role) assert.match(body, new RegExp(`letter-spacing: var\\(--tracking-${role}\\)`), `${sel.trim()} sets ${role} without its tracking`);
  }
  // A picture leaves room for a title of three lines.
  const picture = Number(/\.slide-image img, \.slide-image \.placeholder \{[^}]*height: calc\(([\d.]+) \* var\(--u\)\)/.exec(DECK_CSS)?.[1]);
  assert.ok(picture <= 50, `picture at ${picture}u`);
  // A plan's period ("a shop a month") is a line under its price, no larger than the plan's own points.
  const points = /\.plan ul \{[^}]*font-size: calc\(([\d.]+) \* var\(--u\)\)/.exec(DECK_CSS)?.[1];
  assert.match(DECK_CSS, new RegExp(`\\.plan > \\.muted \\{ display: block;[^}]*font-size: calc\\(${points?.replace(".", "\\.")} \\* var\\(--u\\)\\)`));
  // A table of six rows under a two-line title fits a slide: its text is smaller than the body's, and still above the floor of 1/34 of the slide's height.
  const table = Number(/\.slide table \{[^}]*font-size: calc\(([\d.]+) \* var\(--u\)\)/.exec(DECK_CSS)?.[1]);
  assert.ok(table < 4.6 && table >= 100 / 34, `table text at ${table}u`);
  // Sentences are never set in the design's capitals: a slide title and a closing statement take none, a section title and the title slide's do.
  assert.match(DECK_CSS, /\.slide h2 \{[^}]*text-transform: none;/);
  assert.match(DECK_CSS, /\.slide-statement p\.big \{[^}]*text-transform: none;/);
  assert.match(DECK_CSS, /\.slide-section h2 \{ text-transform: var\(--display-case, none\); \}/);
  assert.match(DECK_CSS, /\.slide h1 \{[^}]*text-transform: var\(--display-case, none\);/);
  // A table's rules are the design's own, as an invoice's are.
  assert.match(DECK_CSS, /\.slide th, \.slide td \{[^}]*border-bottom: var\(--rule-weight, 1px\) var\(--rule-style, solid\)/);
  // Speaker notes sit on a plain ground, not on the desk, where a design may draw its calling card.
  assert.match(DECK_CSS, /\.speaker-notes \{[^}]*background: var\(--color-surface\);/);
  // A figure takes the design's glow, as the invoice's amount and the design page's figure do.
  assert.match(DECK_CSS, /\.figure \.value \{[^}]*text-shadow: var\(--glow\)/);
  assert.match(DECK_CSS, /\.big-figure \.value \{[^}]*text-shadow: var\(--glow\)/);
  // The title's words sit at the slide's foot and run nearly its width, so the pattern keeps to the top right as well.
  assert.match(DECK_CSS, /\.slide-title::before \{[^}]*mask-image: linear-gradient\(100deg[^;]*\), linear-gradient\(180deg, black 0 26%, transparent 46%\);[^}]*mask-composite: intersect;/);
  // Paper: one slide to a 13.333 × 7.5 in page, notes left off, nothing moving.
  assert.match(DECK_CSS, /@page \{ size: 13\.333in 7\.5in; margin: 0; \}/);
  const print = DECK_CSS.slice(DECK_CSS.indexOf("@media print"));
  assert.match(print, /\.speaker-notes \{ display: none; \}/);
  assert.match(print, /animation: none/);
  assert.match(print, /break-after: page/);
});

test("a slide missing what its type needs, an unknown type or a short deck is refused before anything is written", () => {
  assert.throws(() => renderDeck({ title: "x", slides: [{ type: "title", title: "a" }, { type: "points", title: "b" }, { type: "close", ask: "c" }] }), /slide 2 \(points\): needs "points"/);
  assert.throws(() => renderDeck({ title: "x", slides: [{ type: "title", title: "a" }, { type: "carousel" }, { type: "close", ask: "c" }] }), /no slide type "carousel"/);
  assert.throws(() => renderDeck({ title: "x", slides: [{ type: "title", title: "a" }, { type: "close", ask: "c" }] }), /at least three slides/);
  const pictureless = { type: "image", title: "The inbox" };
  assert.throws(() => renderDeck({ title: "x", slides: [{ type: "title", title: "a" }, pictureless, { type: "close", ask: "c" }] }), /bracketed "placeholder"/);
  assert.throws(() => renderDeck({ title: "x", slides: [{ type: "title", title: "a" }, { ...pictureless, src: "images/inbox.png" }, { type: "close", ask: "c" }] }), /needs "src" and "alt"/);
  const held = renderDeck({ title: "x", slides: [{ type: "title", title: "a" }, { ...pictureless, placeholder: "[Screenshot: the inbox after import]" }, { type: "close", ask: "c" }] });
  assert.match(held, /<p class="placeholder">\[Screenshot: the inbox after import\]<\/p>/, "a picture still to supply is a framed space that says so");
  const uneven = { type: "chart", title: "c", categories: ["A", "B", "C"], series: [{ label: "s", values: [1, 2] }] };
  assert.throws(() => renderDeck({ title: "x", slides: [{ type: "title", title: "a" }, uneven, { type: "close", ask: "c" }] }), /every series has a value per category/);
});

test("a chart's scale comes from its data, its colours from the design, and its words say every value", () => {
  const svg = chartSvg({ title: "Revenue", categories: ["Sep", "Oct"], series: [{ label: "Revenue", values: [9800, 41200] }, { label: "Costs", values: [5000, 6000] }], prefix: "$" });
  assert.equal((svg.match(/<rect /g) ?? []).length, 4, "a bar per category per series");
  assert.match(svg, />\$50,000</, "the axis tops out at the next round step above the largest value");
  assert.match(svg, /aria-label="Revenue: Revenue 9800, 41200; Costs 5000, 6000"/);
  assert.match(svg, /class="s1"[\s\S]*class="s2"/);
  assert.doesNotMatch(svg, /preserveAspectRatio="none"/, "a stretched chart stretches its words");
  assert.match(chartSvg({ title: "t", kind: "line", categories: ["a", "b"], series: [{ label: "l", values: [1, 2] }] }), /<polyline class="l1"/);
});

test("a page edited by hand, or missing, is drift; writing makes it what its deck.json makes", () => {
  const root = mkdtempSync(join(tmpdir(), "decks-"));
  try {
    const dir = join(root, "pitch", "seed");
    mkdirSync(join(dir, "bundle"), { recursive: true });
    writeFileSync(join(dir, "manifest.json"), "{}");
    writeFileSync(join(dir, "deck.json"), JSON.stringify(DECK));
    mkdirSync(join(root, "loose"), { recursive: true });
    writeFileSync(join(root, "loose", "deck.json"), JSON.stringify(DECK));
    assert.deepEqual(deckSources(root), [dir], "only a deck.json beside a manifest is a deck");
    assert.equal(buildDecks(root).length, 1, "missing is drift");
    assert.equal(buildDecks(root, { write: true }).length, 1);
    assert.equal(readFileSync(join(dir, "bundle", "index.html"), "utf8"), renderDeck(DECK));
    assert.deepEqual(buildDecks(root), []);
    writeFileSync(join(dir, "bundle", "index.html"), renderDeck(DECK).replace("The ask.", "An ask edited by hand."));
    assert.equal(buildDecks(root).length, 1, "a hand edit is drift");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a count is never halved into a fraction on an axis, one figure can stand alone, and every slide but the first and last carries the logo at its foot", () => {
  assert.match(chartSvg({ title: "Incidents", categories: ["Q1", "Q2"], series: [{ label: "Incidents", values: [3, 9] }] }), />5</, "nine incidents scale to ten, so the middle line is 5, not 4.5");
  assert.doesNotMatch(chartSvg({ title: "Incidents", categories: ["Q1", "Q2"], series: [{ label: "Incidents", values: [3, 9] }] }), />4\.5</);
  const html = renderDeck({ title: "x", slides: [{ type: "title", title: "a" }, { type: "figure", value: "58 of 63", label: "charts nobody opened" }, { type: "section", title: "Why" }, { type: "close", ask: "c" }] });
  assert.match(html, /<section class="slide slide-figure" id="slide-2" data-title="58 of 63 charts nobody opened"><div class="slide-body"><p class="big-figure"><span class="value">58 of 63<\/span>/);
  assert.doesNotMatch(html.match(/<section class="slide slide-section"[\s\S]*?<\/section>/)[0], /class="number"/, "a section may go unnumbered");
  const marks = [...html.matchAll(/<section class="slide slide-(\w+)"[\s\S]*?<\/section>/g)].map((m) => [m[1], m[0].includes('class="foot-mark"')]);
  assert.deepEqual(marks, [["title", false], ["figure", true], ["section", true], ["close", false]]);
  assert.match(DECK_CSS, /\.slide \.legend \{ display: flex;/, "the legend's own layout outranks the slide's list style");
});
