// SPDX-License-Identifier: Apache-2.0
// The engagement a reading beat carries: its shape on the wire, and the cap that keeps it inside a beacon (SPEC §4 "Engagement").

import type { Layout, SectionKind } from "./sections";

/**
 * Every number is the session's ABSOLUTE total so far, never a delta, as the
 * beat's own `ms` is: the server takes the difference from what it holds, so
 * a retried, duplicated or reordered beat adds nothing (`functions/src/lib/engagement.ts`).
 *
 * Words never travel: not a selection's, not a copy's, not a link's text. A
 * label is a heading's or a slide's title, which the version already holds,
 * and a target is named by its tag and the nearest id, never its text.
 */

export const DETAIL_VERSION = 1;
/** Under the 64 KiB a beacon may carry, with room for the beat around it. */
export const MAX_DETAIL_BYTES = 48 * 1024;
/** A section's pointer heat is kept on a grid this many cells a side. */
export const HEAT_GRID = 8;
export const TARGETS_SENT = 30;
export const LINKS_SENT = 20;
export const MEDIA_SENT = 20;
export const DESCRIPTOR_MAX = 120;
export const HREF_MAX = 300;
export const MEDIA_LABEL_MAX = 60;

export type Device = "phone" | "tablet" | "desktop";
export type Input = "touch" | "mouse";

/**
 * What a reader's pointer does, each kind its own and never added to another,
 * in the words every surface uses for it (SPEC §4 "Engagement"). A click and
 * a tap are the same gesture by different inputs, told apart by what pressed:
 * a mouse or pen clicks, a finger taps.
 */
export const POINTER_KINDS = {
  mouseOver: { name: "Mouse over", input: "mouse", what: "where a mouse or pen rested" },
  clicks: { name: "Clicks", input: "mouse", what: "a mouse or pen pressed and released without moving" },
  taps: { name: "Taps", input: "touch", what: "a finger pressed and lifted without moving" },
  fingerMoves: { name: "Finger moves", input: "touch", what: "where a finger moved while it was down" },
  swipes: { name: "Swipes", input: "touch", what: "a finger that moved at least 30 px before lifting" },
  pinches: { name: "Pinches", input: "touch", what: "two fingers whose distance changed by a fifth or more" },
  longPresses: { name: "Long presses", input: "touch", what: "a finger held half a second without moving" },
} as const;

/** Each grid is 8 × 8 over its section's box, by cell number (row × HEAT_GRID + column), only cells with any. */
export type Grid = Record<string, number>;

/** The cell of a section's grid that a point in its box falls in; a point outside is held to the nearest edge. */
export function cellOf(box: { top: number; bottom: number; left: number; right: number }, x: number, y: number): number {
  const col = Math.min(HEAT_GRID - 1, Math.max(0, Math.floor(((x - box.left) / Math.max(1, box.right - box.left)) * HEAT_GRID)));
  const row = Math.min(HEAT_GRID - 1, Math.max(0, Math.floor(((y - box.top) / Math.max(1, box.bottom - box.top)) * HEAT_GRID)));
  return row * HEAT_GRID + col;
}

export interface WireSection {
  kind: SectionKind;
  label: string;
  words: number;
  /** An id that finds it again, or a slide's number, for a link to it. */
  id?: string;
  slide?: number;
  ms: number;
  /** 1 once it has been on screen long enough to count as reached. */
  reached: number;
  returns: number;
  selections: number;
  folds: number;
  copies: number;
  /** A mouse or pen. `taps` being here is what tells the server this beat keeps the two apart. */
  mouseClicks: number;
  rageClicks: number;
  deadClicks: number;
  /** A finger. */
  taps: number;
  rageTaps: number;
  deadTaps: number;
  swipes: number;
  /** Of the swipes, those more across than down. */
  sideSwipes: number;
  pinches: number;
  longPresses: number;
  /** Milliseconds a mouse or pen rested over each cell. */
  heat?: Grid;
  /** Clicks on each cell. */
  clickHeat?: Grid;
  /** Taps on each cell. */
  tapHeat?: Grid;
  /** Milliseconds a finger moved over each cell. */
  touchHeat?: Grid;
}

export interface WireTarget {
  /** `tag`, `tag#id` or `#id tag`: structure, never text. */
  d: string;
  /** Its section. */
  s: number;
  mouseClicks: number;
  rageClicks: number;
  deadClicks: number;
  taps: number;
  rageTaps: number;
  deadTaps: number;
  hoverMs: number;
}

export interface WireLink {
  href: string;
  s: number;
  n: number;
  /** True when following it leaves the document. */
  out: boolean;
}

export interface WireMedia {
  key: string;
  label: string;
  kind: "video" | "audio";
  s: number;
  plays: number;
  ms: number;
  ended: number;
}

export interface EngagementDetail {
  v: typeof DETAIL_VERSION;
  sig: string;
  layout: Layout;
  sections: WireSection[];
  /** The deepest tenth reached, 0–10; -1 before anything was measured. */
  depth: number;
  /** The section on screen first, and the one on screen last; -1 for none. */
  entry: number;
  exit: number;
  device: Device;
  input: Input;
  /** Whether this engine let the viewer hear pointers and copies at all (SPEC §6). */
  observed: { pointer: boolean; copy: boolean };
  interruptions: number;
  idles: number;
  prints: number;
  downloads: number;
  targets: WireTarget[];
  links: WireLink[];
  media: WireMedia[];
}

const encoder = typeof TextEncoder !== "undefined" ? new TextEncoder() : null;

export function detailBytes(detail: EngagementDetail): number {
  const json = JSON.stringify(detail);
  return encoder ? encoder.encode(json).length : json.length * 3;
}

/** A grid left out of every section. */
const without = (grid: "heat" | "clickHeat" | "tapHeat" | "touchHeat") => (d: EngagementDetail): EngagementDetail => ({
  ...d,
  sections: d.sections.map((s) => {
    const { [grid]: _gone, ...rest } = s;
    return rest;
  }),
});

/**
 * The detail, made to fit a beacon: the grids go first, those sampled over
 * time before those that place a press, then most targets, links and media,
 * then the labels' length, then those lists altogether. Every count stays to
 * the last. Null when even that is too much, and the beat goes without it.
 */
export function fitDetail(detail: EngagementDetail, max = MAX_DETAIL_BYTES): EngagementDetail | null {
  if (detailBytes(detail) <= max) return detail;
  const steps: ((d: EngagementDetail) => EngagementDetail)[] = [
    without("touchHeat"),
    without("heat"),
    without("tapHeat"),
    without("clickHeat"),
    (d) => ({ ...d, targets: d.targets.slice(0, 10), links: d.links.slice(0, 10), media: d.media.slice(0, 10) }),
    (d) => ({ ...d, sections: d.sections.map((s) => ({ ...s, label: s.label.slice(0, 24) })) }),
    (d) => ({ ...d, targets: [], links: [], media: [] }),
  ];
  let fitted = detail;
  for (const step of steps) {
    fitted = step(fitted);
    if (detailBytes(fitted) <= max) return fitted;
  }
  return null;
}
