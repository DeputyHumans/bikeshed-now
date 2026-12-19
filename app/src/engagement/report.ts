// SPDX-License-Identifier: Apache-2.0
// How each part of a version was read, as GET /engagement tells its owner, and the words the panel says it in (SPEC §4 "Engagement", ADR 0062).

import { get } from "../api";
import { formatDuration } from "../firestore";

export type Pace = "skimmed" | "read" | "lingered";
export type Device = "phone" | "tablet" | "desktop";

export interface SectionReport {
  index: number;
  kind: "slide" | "heading" | "opening" | "band";
  label: string;
  words: number;
  place: string | null;
  ms: number;
  reached: number;
  reach: number;
  msPerReader: number;
  readRatio: number | null;
  pace: Pace | null;
  entries: number;
  exits: number;
  returns: number;
  selections: number;
  folds: number;
  clicks: number;
  rage: number;
  dead: number;
  copies: number;
  heat: number[] | null;
}

export interface SessionRow {
  id: string;
  reader: string | null;
  signedIn: boolean;
  embedded: boolean;
  device: Device;
  input: "touch" | "mouse";
  startedAt: string | null;
  lastBeatAt: string | null;
  ms: number;
  depth: number;
  entry: number;
  exit: number;
  clicks: number;
  rage: number;
  dead: number;
  selections: number;
  observed: { pointer: boolean; copy: boolean };
  sections: number[];
}

export interface EngagementReport {
  docId: string;
  version: string;
  current: string | null;
  versions: string[];
  measured: boolean;
  layout: "slides" | "headings" | "bands" | null;
  sessions: number;
  ms: number;
  msPerSession: number;
  coverage: { sessions: number; pointer: number; copy: number };
  depth: number[];
  reachedEnd: number;
  devices: Record<Device, number>;
  inputs: Record<"touch" | "mouse", number>;
  interruptions: number;
  idles: number;
  prints: number;
  downloads: number;
  sections: SectionReport[];
  targets: { d: string; section: number; clicks: number; rage: number; dead: number; hoverMs: number }[];
  links: { href: string; section: number; n: number; out: boolean }[];
  media: { label: string; kind: "video" | "audio"; section: number; plays: number; ms: number; ended: number }[];
  sessionList?: { items: SessionRow[]; next: string | null };
}

export function fetchEngagement(
  docId: string,
  options: { version?: string | null; sessions?: boolean; before?: string | null } = {},
): Promise<EngagementReport> {
  return get<EngagementReport>(
    "/engagement",
    {
      docId,
      ...(options.version ? { version: options.version } : {}),
      ...(options.sessions ? { sessions: "1" } : {}),
      ...(options.before ? { before: options.before } : {}),
    },
    { forbidden: "Only the document's owner can see how it was read." },
  );
}

/**
 * Reading time to the second: a section is read in seconds, and the minutes
 * the visit count is given in would call most of them "<1m". An hour or more
 * is said as the visits say it.
 */
export function readingTime(ms: number): string {
  if (!(ms > 0)) return "0s";
  if (ms >= 3_600_000) return formatDuration(ms);
  const total = Math.round(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m === 0 ? `${s}s` : s === 0 ? `${m}m` : `${m}m ${s}s`;
}

/** A share as a whole percentage, never "0%" for something that happened. */
export function percent(part: number, whole: number): string {
  if (whole <= 0) return "0%";
  const p = (part / whole) * 100;
  return p > 0 && p < 1 ? "<1%" : `${Math.round(p)}%`;
}

/** Sessions that got at least `tenth` tenths of the way down, as a share: the drop-off, 1 to 10. */
export function reachedAtLeast(depth: number[], tenth: number): number {
  const total = depth.reduce((n, d) => n + d, 0);
  if (total <= 0) return 0;
  return depth.slice(tenth).reduce((n, d) => n + d, 0) / total;
}

export const PACE_WORDS: Record<Pace, string> = {
  skimmed: "Skimmed",
  read: "Read",
  lingered: "Lingered",
};

/** What the kind of section is called, for the column that names them. */
export function sectionsNoun(layout: EngagementReport["layout"]): string {
  return layout === "slides" ? "Slide" : layout === "bands" ? "Part" : "Section";
}

const DEVICE_WORDS: Record<Device, [string, string]> = {
  desktop: ["on a computer", "on computers"],
  tablet: ["on a tablet", "on tablets"],
  phone: ["on a phone", "on phones"],
};

/** "3 on computers, 1 on a phone", largest first. */
export function devicesLine(devices: Record<Device, number>): string {
  return (Object.entries(devices) as [Device, number][])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([d, n]) => `${n} ${DEVICE_WORDS[d][n === 1 ? 0 : 1]}`)
    .join(", ");
}

/**
 * Where clicks could be heard at all. Safari and every iPhone browser report
 * nothing from a document whose scripts are off (SPEC §6), so "no rage clicks"
 * from them would be a guess, and this says so.
 */
export function coverageLine(c: EngagementReport["coverage"]): string | null {
  if (c.sessions === 0 || c.pointer === c.sessions) return null;
  const why = "Safari and iPhones report none from a document whose scripts are off.";
  return c.pointer === 0
    ? `Clicks and where the mouse rested couldn't be measured in any session: ${why}`
    : `Clicks and where the mouse rested were measured in ${c.pointer} of ${c.sessions} sessions: ${why}`;
}

/** A session in one line, after its reader's name. */
export function sessionLine(s: SessionRow, sections: SectionReport[], noun: string): string {
  const parts = [readingTime(s.ms), s.depth >= 0 ? `${s.depth * 10}% down` : null];
  const exit = sections[s.exit];
  if (exit) parts.push(`left at ${noun.toLowerCase()} “${exit.label}”`);
  if (s.rage) parts.push(`${s.rage} rage ${s.rage === 1 ? "click" : "clicks"}`);
  if (s.embedded) parts.push("in an embed");
  parts.push(DEVICE_WORDS[s.device][0]);
  return parts.filter(Boolean).join(" · ");
}

/** Where a heat grid's pointer rested most, in words a list can say: "top left". */
export function hottest(heat: number[]): string | null {
  let best = -1;
  for (let i = 0; i < heat.length; i++) if (heat[i] > 0 && (best < 0 || heat[i] > heat[best])) best = i;
  if (best < 0) return null;
  const row = Math.floor(best / 8);
  const col = best % 8;
  const v = row < 3 ? "top" : row > 4 ? "bottom" : "middle";
  const h = col < 3 ? "left" : col > 4 ? "right" : "centre";
  return v === "middle" && h === "centre" ? "the middle" : `the ${v} ${h}`;
}
