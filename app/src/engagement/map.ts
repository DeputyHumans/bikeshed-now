// SPDX-License-Identifier: Apache-2.0
// The reading map: one kind of pointer at a time, as cells over the page where it happened, never two kinds added together (SPEC §17 "How each part was read", ADR 0062).

import { HEAT_GRID } from "./detail";
import { coverageLines, plural, readingTime, type EngagementReport, type SectionReport } from "./report";

/** The four layers, each one grid of one input's, in the order the bar offers them. */
export type Layer = "mouseOver" | "clicks" | "taps" | "fingerMoves";

type GridName = "mouseOver" | "clickHeat" | "tapHeat" | "touchHeat";

export interface LayerSpec {
  id: Layer;
  label: string;
  grid: GridName;
  input: "mouse" | "touch";
  /** The key's title: what is drawn, and with what. */
  key: string;
}

export const LAYERS: readonly LayerSpec[] = [
  { id: "mouseOver", label: "Mouse over", grid: "mouseOver", input: "mouse", key: "Where the mouse rested (mouse or pen)" },
  { id: "clicks", label: "Clicks", grid: "clickHeat", input: "mouse", key: "Where clicks landed (mouse or pen)" },
  { id: "taps", label: "Taps", grid: "tapHeat", input: "touch", key: "Where taps landed (touch)" },
  { id: "fingerMoves", label: "Finger moves", grid: "touchHeat", input: "touch", key: "Where fingers moved (touch)" },
];

export const layerOf = (id: Layer): LayerSpec => LAYERS.find((l) => l.id === id)!;

/** A finger's layers land only roughly: the page it was read on was laid out narrower. */
export const PHONE_NOTE = "Phones lay the page out narrower, so this lands here only roughly.";

/** A section's box in the frame's viewport, as `measureLayout` gives it. */
export interface Box {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** One cell to draw, in the frame's viewport, with how much it holds against the most any cell on the page holds, 0 to 1. */
export interface Cell {
  section: number;
  cell: number;
  top: number;
  left: number;
  width: number;
  height: number;
  shade: number;
}

const gridOf = (s: SectionReport, layer: LayerSpec): readonly number[] | null => s[layer.grid] ?? null;

/** Whether a layer has anything to draw anywhere on the page. */
export function hasData(sections: readonly SectionReport[], layer: LayerSpec): boolean {
  return sections.some((s) => gridOf(s, layer)?.some((n) => n > 0) ?? false);
}

/**
 * Why a layer with nothing to draw has nothing: no reader of its input, none
 * whose browser could report it, or nothing yet. Null when it has something.
 */
export function whyEmpty(r: Pick<EngagementReport, "sections" | "coverage">, layer: LayerSpec): string | null {
  if (hasData(r.sections, layer)) return null;
  const c = r.coverage[layer.input];
  const who = layer.input === "mouse" ? "a mouse or pen" : "touch";
  if (c.sessions === 0) return `No reader used ${who}.`;
  if (c.pointer === 0) return `No ${layer.input === "mouse" ? "mouse or pen" : "touch"} reader's browser could report it.`;
  return "Nothing here yet.";
}

/** The layer the map opens on: the one asked for, else the first with anything to draw, else the one asked for. */
export function firstLayer(r: Pick<EngagementReport, "sections">, wanted: Layer): Layer {
  if (hasData(r.sections, layerOf(wanted))) return wanted;
  return LAYERS.find((l) => hasData(r.sections, l))?.id ?? wanted;
}

/**
 * The cells of one layer over the sections' boxes. Each cell's shade is what it
 * holds for its area, against the most any cell on the whole page holds for
 * its area, so a tall section's thin spread never outshines a short one's
 * crowd and scrolling never changes a shade: every box is measured whole,
 * wherever it is. A cell that holds nothing is not drawn. One layer only:
 * nothing here adds a mouse's grid to a finger's.
 */
export function cellsOf(sections: readonly SectionReport[], layer: LayerSpec, boxes: readonly Box[]): Cell[] {
  const raw: Omit<Cell, "shade">[] = [];
  const density: number[] = [];
  for (const s of sections) {
    const grid = gridOf(s, layer);
    const box = boxes[s.index];
    if (!grid || !box) continue;
    const width = (box.right - box.left) / HEAT_GRID;
    const height = (box.bottom - box.top) / HEAT_GRID;
    if (!(width > 0) || !(height > 0)) continue;
    grid.forEach((n, cell) => {
      if (!(n > 0)) return;
      raw.push({ section: s.index, cell, width, height, top: box.top + Math.floor(cell / HEAT_GRID) * height, left: box.left + (cell % HEAT_GRID) * width });
      density.push(n / (width * height));
    });
  }
  const most = Math.max(0, ...density);
  return raw.map((c, i) => ({ ...c, shade: most > 0 ? density[i] / most : 0 }));
}

/** The index of the section most on screen, by the area of it the viewport shows; -1 for none. */
export function mostInView(boxes: readonly Box[], vw: number, vh: number): number {
  let best = -1;
  let area = 0;
  boxes.forEach((b, i) => {
    const h = Math.max(0, Math.min(b.bottom, vh) - Math.max(b.top, 0));
    const w = Math.max(0, Math.min(b.right, vw) - Math.max(b.left, 0));
    if (h * w > area) {
      area = h * w;
      best = i;
    }
  });
  return best;
}

const sum = (grid: readonly number[] | null | undefined) => (grid ?? []).reduce((n, v) => n + v, 0);

/**
 * The text a sighted reader gets from the shading, for the section most in
 * view: that layer's own figures and where in the section they were most.
 */
export function sectionLine(s: SectionReport, layer: LayerSpec): string {
  const where = (most: string | null | undefined) => (most ? `, most in the ${most}` : "");
  switch (layer.id) {
    case "mouseOver": {
      const ms = sum(s.mouseOver);
      return ms > 0 ? `${s.label}: the mouse rested here ${readingTime(ms)}${where(s.restedMost)}.` : `${s.label}: the mouse never rested here.`;
    }
    case "clicks":
      return s.clicks ? `${s.label}: ${plural(s.clicks, "click")}, ${s.rageClicks ?? 0} rage, ${s.deadClicks ?? 0} dead${where(s.clickedMost)}.` : `${s.label}: no clicks here.`;
    case "taps":
      return s.taps ? `${s.label}: ${plural(s.taps, "tap")}, ${s.rageTaps ?? 0} rage, ${s.deadTaps ?? 0} dead${where(s.tappedMost)}.` : `${s.label}: no taps here.`;
    case "fingerMoves": {
      const ms = sum(s.touchHeat);
      return ms > 0 ? `${s.label}: fingers moved here ${readingTime(ms)}${where(s.movedMost)}.` : `${s.label}: no finger moved here.`;
    }
  }
}

/** Which sessions could report this layer's input, in the panel's own words. */
export function layerCoverage(r: Pick<EngagementReport, "sessions" | "coverage">, layer: LayerSpec): string[] {
  return coverageLines({ ...r, input: layer.input });
}

/** The layer a panel's filter opens the map on, before `firstLayer` looks for one with anything to draw. */
export const layerForInput = (input: "all" | "mouse" | "touch"): Layer => (input === "touch" ? "taps" : "mouseOver");

/**
 * Whether an open map may stay: over the published page only, in reading, not
 * presenting, and for the version it was measured on. Anything else closes it,
 * because its cells would land on a page they were not measured over.
 */
export function mapStays(at: { reading: boolean; draft: boolean; presenting: boolean; shownVersion: string | null | undefined }, mapVersion: string): boolean {
  return at.reading && !at.draft && !at.presenting && at.shownVersion === mapVersion;
}
