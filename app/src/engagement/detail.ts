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
  clicks: number;
  rage: number;
  dead: number;
  copies: number;
  /** Milliseconds of pointer over each cell, by cell number (row × HEAT_GRID + column), only cells with any. */
  heat?: Record<string, number>;
}

export interface WireTarget {
  /** `tag`, `tag#id` or `#id tag`: structure, never text. */
  d: string;
  /** Its section. */
  s: number;
  clicks: number;
  rage: number;
  dead: number;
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

/**
 * The detail, made to fit a beacon: the heat goes first, then most targets,
 * links and media, then the labels' length, then those lists altogether.
 * Null when even that is too much, and the beat goes without it.
 */
export function fitDetail(detail: EngagementDetail, max = MAX_DETAIL_BYTES): EngagementDetail | null {
  if (detailBytes(detail) <= max) return detail;
  const steps: ((d: EngagementDetail) => EngagementDetail)[] = [
    (d) => ({ ...d, sections: d.sections.map(({ heat: _heat, ...s }) => s) }),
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
