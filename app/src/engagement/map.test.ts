// SPDX-License-Identifier: Apache-2.0
// The reading map's arithmetic: one layer at a time, shaded by density against the whole page, and closed when the page changes (SPEC §17, ADR 0062).

import { describe, expect, it } from "vitest";
import { cellsOf, firstLayer, layerOf, LAYERS, mapStays, mostInView, sectionLine, whyEmpty, type Layer } from "./map";
import type { EngagementReport, SectionReport } from "./report";

const at = (cells: Record<number, number>) => Array.from({ length: 64 }, (_, i) => cells[i] ?? 0);

const section = (index: number, extra: Partial<SectionReport> = {}): SectionReport =>
  ({
    index, kind: "heading", label: `Part ${index}`, words: 100, place: null, ms: 0, reached: 0, reach: 0, msPerReader: 0, readRatio: null, pace: null,
    entries: 0, exits: 0, returns: 0, selections: 0, folds: 0, copies: 0, ...extra,
  }) as SectionReport;

const box = (top: number, bottom: number, left = 0, right = 800) => ({ top, bottom, left, right });

const coverage = (mouse: [number, number], touch: [number, number]) =>
  ({
    sessions: mouse[0] + touch[0], pointer: mouse[1] + touch[1], copy: 0, byInput: mouse[0] + touch[0],
    mouse: { sessions: mouse[0], pointer: mouse[1], copy: 0 }, touch: { sessions: touch[0], pointer: touch[1], copy: 0 },
  }) as EngagementReport["coverage"];

describe("a layer's cells", () => {
  it("draws one grid only, never a mouse's added to a finger's", () => {
    const s = [section(0, { mouseOver: at({ 0: 500 }), clickHeat: at({ 9: 2 }), tapHeat: at({ 18: 3 }), touchHeat: at({ 27: 700 }) })];
    const boxes = [box(0, 800)];
    const drawn = (id: Layer) => cellsOf(s, layerOf(id), boxes).map((c) => c.cell);
    expect(drawn("mouseOver")).toEqual([0]);
    expect(drawn("clicks")).toEqual([9]);
    expect(drawn("taps")).toEqual([18]);
    expect(drawn("fingerMoves")).toEqual([27]);
  });

  it("places each cell in its section's box, by row and column of eight", () => {
    const [c] = cellsOf([section(0, { clickHeat: at({ 10: 1 }) })], layerOf("clicks"), [box(100, 900, 0, 800)]);
    // Cell 10 is row 1, column 2 of a box 800 wide and 800 tall.
    expect(c).toMatchObject({ section: 0, cell: 10, top: 200, left: 200, width: 100, height: 100, shade: 1 });
  });

  it("finds each section's box by the section's own index, not its place in the list", () => {
    const [c] = cellsOf([section(2, { clickHeat: at({ 0: 1 }) })], layerOf("clicks"), [box(0, 80), box(80, 160), box(400, 480)]);
    expect(c.top).toBe(400);
  });

  it("shades by what a cell holds for its area against the most on the page, so a tall section's spread never outshines a short one's crowd", () => {
    const s = [section(0, { clickHeat: at({ 0: 4 }) }), section(1, { clickHeat: at({ 0: 4 }) })];
    // The same four clicks, in a box four times as tall.
    const cells = cellsOf(s, layerOf("clicks"), [box(0, 80), box(80, 400)]);
    expect(cells.map((c) => c.shade)).toEqual([1, 0.25]);
  });

  it("keeps a shade as the page scrolls: every box is measured whole", () => {
    const s = [section(0, { clickHeat: at({ 0: 2 }) }), section(1, { clickHeat: at({ 0: 1 }) })];
    const shades = (dy: number) => cellsOf(s, layerOf("clicks"), [box(0 - dy, 400 - dy), box(400 - dy, 800 - dy)]).map((c) => c.shade);
    expect(shades(0)).toEqual(shades(600));
  });

  it("draws nothing for an empty cell, a missing grid or a box with no size", () => {
    const s = [section(0, { clickHeat: at({}) }), section(1), section(2, { clickHeat: at({ 3: 1 }) })];
    expect(cellsOf(s, layerOf("clicks"), [box(0, 80), box(80, 160), box(160, 160)])).toEqual([]);
  });
});

describe("a layer with nothing to draw", () => {
  const r = (mouse: [number, number], touch: [number, number], sections: SectionReport[] = [section(0)]) => ({ sections, coverage: coverage(mouse, touch) });

  it("says no reader used that input", () => {
    expect(whyEmpty(r([2, 2], [0, 0]), layerOf("taps"))).toBe("No reader used touch.");
    expect(whyEmpty(r([0, 0], [2, 2]), layerOf("clicks"))).toBe("No reader used a mouse or pen.");
  });

  it("says when no reader's browser of that input could report it", () => {
    expect(whyEmpty(r([1, 1], [3, 0]), layerOf("fingerMoves"))).toBe("No touch reader's browser could report it.");
  });

  it("says nothing yet when readers could report it and did not", () => {
    expect(whyEmpty(r([1, 1], [0, 0]), layerOf("clicks"))).toBe("Nothing here yet.");
  });

  it("has no reason once anything is drawn", () => {
    expect(whyEmpty(r([1, 1], [0, 0], [section(0, { clickHeat: at({ 1: 1 }) })]), layerOf("clicks"))).toBeNull();
  });

  it("opens on the layer asked for if it has anything, else the first that has", () => {
    const sections = [section(0, { tapHeat: at({ 1: 1 }) })];
    expect(firstLayer({ sections }, "taps")).toBe("taps");
    expect(firstLayer({ sections }, "mouseOver")).toBe("taps");
    expect(firstLayer({ sections: [section(0)] }, "clicks")).toBe("clicks");
  });
});

describe("the words beside the map", () => {
  it("names the section most on screen", () => {
    expect(mostInView([box(-500, 100), box(100, 700), box(700, 1400)], 800, 600)).toBe(1);
    expect(mostInView([box(-500, -100)], 800, 600)).toBe(-1);
  });

  it("gives each layer's own figures and where they were most, never another layer's", () => {
    const s = section(1, {
      label: "Pricing",
      mouseOver: at({ 0: 4_000 }), restedMost: "top left",
      clicks: 5, rageClicks: 1, deadClicks: 2, clickedMost: "middle",
      taps: 3, rageTaps: 1, deadTaps: 0, tappedMost: "bottom right",
      touchHeat: at({ 0: 2_000 }), movedMost: "top centre",
    });
    expect(sectionLine(s, layerOf("mouseOver"))).toBe("Pricing: the mouse rested here 4s, most in the top left.");
    expect(sectionLine(s, layerOf("clicks"))).toBe("Pricing: 5 clicks, 1 rage, 2 dead, most in the middle.");
    expect(sectionLine(s, layerOf("taps"))).toBe("Pricing: 3 taps, 1 rage, 0 dead, most in the bottom right.");
    expect(sectionLine(s, layerOf("fingerMoves"))).toBe("Pricing: fingers moved here 2s, most in the top centre.");
    expect(sectionLine(section(0, { label: "Intro" }), layerOf("taps"))).toBe("Intro: no taps here.");
  });

  it("titles each layer with what it draws and which input drew it", () => {
    expect(LAYERS.map((l) => [l.label, l.key])).toEqual([
      ["Mouse over", "Where the mouse rested (mouse or pen)"],
      ["Clicks", "Where clicks landed (mouse or pen)"],
      ["Taps", "Where taps landed (touch)"],
      ["Finger moves", "Where fingers moved (touch)"],
    ]);
  });
});

describe("whether an open map stays", () => {
  const page = { reading: true, draft: false, presenting: false, shownVersion: "v2" };
  it("stays over the published version it was measured on, while reading", () => {
    expect(mapStays(page, "v2")).toBe(true);
  });
  it("closes for an edit, a draft, presenting or another version", () => {
    expect(mapStays({ ...page, reading: false }, "v2")).toBe(false);
    expect(mapStays({ ...page, draft: true }, "v2")).toBe(false);
    expect(mapStays({ ...page, presenting: true }, "v2")).toBe(false);
    expect(mapStays({ ...page, shownVersion: "v3" }, "v2")).toBe(false);
  });
});
