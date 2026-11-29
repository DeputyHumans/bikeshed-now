// SPDX-License-Identifier: Apache-2.0
// What a picker filters a design by, derived from its own tokens, never typed in (SPEC §25).

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { oklchOf, hueBand, typeKind, block, facetsOf, purposeOf, readFacets, parseFacetFilter, meetsFacets } = require("../lib/lib/design/facets.js");

const vocab = (surface, primary, headline) => ({ colors: { light: { surface, primary } }, fonts: { headline } });

test("a colour's OKLCH is CSS Color 4's: white is lightness 1 with no chroma, pure red sits near 29 degrees", () => {
  const white = oklchOf("#ffffff");
  assert.ok(Math.abs(white.l - 1) < 1e-3 && white.c < 1e-3);
  const red = oklchOf("#ff0000");
  assert.ok(Math.abs(red.l - 0.628) < 0.005 && Math.abs(red.h - 29.2) < 0.5, JSON.stringify(red));
  assert.equal(oklchOf("not a colour"), null);
});

test("each colour falls in the band a person would name it by, and a grey in none", () => {
  const named = { "#c62828": "red", "#e8711a": "orange", "#e0b400": "yellow", "#2e7d32": "green", "#00897b": "teal", "#1565c0": "blue", "#6a1b9a": "violet", "#c2185b": "pink", "#ff69b4": "pink", "#e53935": "red", "#8e24aa": "violet", "#6b6b6b": "neutral", "#f4f1ea": "neutral" };
  for (const [hex, band] of Object.entries(named)) assert.equal(hueBand(hex), band, hex);
});

test("a heading stack's kind is the generic family it falls back to", () => {
  assert.equal(typeKind('"Bikeshed Classic Serif", ui-serif, Georgia, serif'), "serif");
  assert.equal(typeKind('"Bikeshed Plain", ui-sans-serif, system-ui, sans-serif'), "sans");
  assert.equal(typeKind('"Bikeshed Ledger Mono", ui-monospace, Menlo, monospace'), "mono");
  assert.equal(typeKind('"Bikeshed Marquee Display", fantasy'), "display");
});

const SOURCE = `---
name: Ledger
colors:
  primary: "#1565c0"
---

## Overview

**Purpose.** For finance teams who send [statements](https://example.com) and reports
that must read as *exact*, on screen and on paper.

**Temperament.** density 2, tempo 1, motion 0.

**Stance.** quiet: one blue and hairline rules.
`;

test("a labelled block is read from the body alone, as plain text, across its wrapped lines", () => {
  assert.equal(block(SOURCE, "Purpose"), "For finance teams who send statements and reports that must read as exact, on screen and on paper.");
  assert.equal(block(SOURCE, "Calling card"), null);
  assert.equal(purposeOf(SOURCE), block(SOURCE, "Purpose"));
  assert.equal(purposeOf(`**Purpose.** ${"x".repeat(400)}`).length, 300);
});

test("the four facets come from the light scheme, the headline stack and the stance, or the primary's chroma without one", () => {
  assert.deepEqual(facetsOf(vocab("#fbfaf7", "#1565c0", "ui-serif, serif"), SOURCE), { ground: "light", hue: "blue", type: "serif", energy: "calm" });
  const loud = facetsOf(vocab("#111111", "#ff3d00", "ui-sans-serif, sans-serif"), "**Stance.** bold, all the way.");
  assert.deepEqual(loud, { ground: "dark", hue: "red", type: "sans", energy: "loud" });
  assert.equal(facetsOf(vocab("#ffffff", "#5b6770", "sans-serif"), "").energy, "calm", "no stance: a muted primary is calm");
  assert.equal(facetsOf(vocab("#ffffff", "#ff0000", "sans-serif"), "").energy, "loud", "no stance: a vivid primary is loud");
});

test("facets as stored are read back only whole and valid, and a filter keeps only the keys it knows", () => {
  assert.deepEqual(readFacets({ ground: "dark", hue: "teal", type: "mono", energy: "lively" }), { ground: "dark", hue: "teal", type: "mono", energy: "lively" });
  assert.equal(readFacets({ ground: "dark", hue: "teal", type: "mono" }), null);
  assert.equal(readFacets({ ground: "dim", hue: "teal", type: "mono", energy: "lively" }), null);
  assert.deepEqual(parseFacetFilter("ground:dark, hue:Blue,type:comic,colour:red,energy"), { ground: "dark", hue: "blue" });
  const f = { ground: "dark", hue: "blue", type: "serif", energy: "calm" };
  assert.equal(meetsFacets(f, {}), true);
  assert.equal(meetsFacets(f, { ground: "dark", hue: "blue" }), true);
  assert.equal(meetsFacets(f, { ground: "light" }), false);
  assert.equal(meetsFacets(null, {}), true);
  assert.equal(meetsFacets(null, { ground: "dark" }), false, "a design published before facets is not claimed to meet one");
});
