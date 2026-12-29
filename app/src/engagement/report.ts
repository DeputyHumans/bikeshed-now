// SPDX-License-Identifier: Apache-2.0
// How each part of a version was read, as GET /engagement tells its owner, and the words the panel says it in (SPEC §4 "Engagement", ADR 0062).

import { get } from "../api";
import { formatDuration } from "../firestore";

export type Pace = "skimmed" | "read" | "lingered";
export type Device = "phone" | "tablet" | "desktop";

/**
 * Whose reading the report is: everyone's, or only the sessions read with a
 * mouse or pen, or with a finger. A filtered report carries only its input's
 * kinds; links, media and sessions stay everyone's.
 */
export type InputFilter = "all" | "mouse" | "touch";
export const INPUT_FILTERS: { value: InputFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "mouse", label: "Mouse" },
  { value: "touch", label: "Touch" },
];

/** A mouse or pen. */
export interface MouseKinds {
  clicks: number;
  rageClicks: number;
  deadClicks: number;
  mouseOver: number[] | null;
  clickHeat: number[] | null;
  restedMost: string | null;
  clickedMost: string | null;
}

/** A finger. */
export interface TouchKinds {
  taps: number;
  rageTaps: number;
  deadTaps: number;
  swipes: number;
  sideSwipes: number;
  pinches: number;
  longPresses: number;
  tapHeat: number[] | null;
  touchHeat: number[] | null;
  tappedMost: string | null;
  movedMost: string | null;
}

/** Clicks and taps from pages loaded before the two were told apart. */
export interface UnsplitKinds {
  clicksOrTaps: number;
  rageClicksOrTaps: number;
  deadClicksOrTaps: number;
}

export type SectionReport = {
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
  copies: number;
} & Partial<MouseKinds> & Partial<TouchKinds> & Partial<UnsplitKinds>;

export type TargetReport = { d: string; section: number; hoverMs?: number } & Partial<
  Pick<MouseKinds, "clicks" | "rageClicks" | "deadClicks"> & Pick<TouchKinds, "taps" | "rageTaps" | "deadTaps"> & UnsplitKinds
>;

export interface Coverage {
  sessions: number;
  pointer: number;
  copy: number;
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
  rageClicks: number;
  deadClicks: number;
  taps: number;
  rageTaps: number;
  deadTaps: number;
  clicksOrTaps: number;
  rageClicksOrTaps: number;
  deadClicksOrTaps: number;
  selections: number;
  observed: { pointer: boolean; copy: boolean };
  sections: number[];
}

export interface EngagementReport {
  docId: string;
  version: string;
  current: string | null;
  versions: string[];
  input: InputFilter;
  measured: boolean;
  layout: "slides" | "headings" | "bands" | null;
  /** The layout's signature, so the map is drawn only over the page these sections were measured on. */
  sig: string | null;
  sessions: number;
  ms: number;
  msPerSession: number;
  coverage: Coverage & { byInput: number; mouse: Coverage; touch: Coverage };
  depth: number[];
  reachedEnd: number;
  devices: Record<Device, number>;
  inputs: Record<"touch" | "mouse", number>;
  interruptions: number;
  idles: number;
  prints: number;
  downloads: number;
  sections: SectionReport[];
  targets: TargetReport[];
  links: { href: string; section: number; n: number; out: boolean }[];
  media: { label: string; kind: "video" | "audio"; section: number; plays: number; ms: number; ended: number }[];
  sessionList?: { items: SessionRow[]; next: string | null };
}

export function fetchEngagement(
  docId: string,
  options: { version?: string | null; sessions?: boolean; before?: string | null; input?: InputFilter } = {},
): Promise<EngagementReport> {
  return get<EngagementReport>(
    "/engagement",
    {
      docId,
      ...(options.version ? { version: options.version } : {}),
      ...(options.input && options.input !== "all" ? { input: options.input } : {}),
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

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * Where each input's pointer could be heard at all, a line for each. Safari and
 * every iPhone browser report nothing from a document whose scripts are off
 * (SPEC §6), so "no rage taps" from them would be a guess, and this says so.
 */
export function coverageLines(r: Pick<EngagementReport, "input" | "sessions" | "coverage">): string[] {
  const { mouse, touch, byInput } = r.coverage;
  const lines: string[] = [];
  const heard = (c: Coverage, what: string, who: string) => {
    if (c.sessions > 0) lines.push(`${what} heard in ${c.pointer} of ${plural(c.sessions, `${who} session`)}.`);
  };
  if (r.input !== "touch") heard(mouse, "Clicks and where the mouse rested", "mouse");
  if (r.input !== "mouse") heard(touch, "Taps and where fingers moved", "touch");
  if (r.input === "all" && byInput < r.sessions) lines.push(`Told apart by mouse or touch in ${byInput} of ${plural(r.sessions, "session")}: the rest were read before the two were told apart.`);
  const silent = r.input === "mouse" ? mouse.pointer < mouse.sessions : r.input === "touch" ? touch.pointer < touch.sessions : r.coverage.pointer < r.coverage.sessions;
  if (silent) lines.push("Safari and iPhones report none from a document whose scripts are off.");
  return lines;
}

/**
 * The section table's pointer columns for each input, a mouse's and a finger's
 * kinds each under its own name, and never one added to the other.
 */
export interface PointerColumn {
  head: string;
  title: string;
  cell: (s: SectionReport) => string;
}

const n0 = (n: number | undefined) => (n ? String(n) : "");
const pair = (a: number | undefined, b: number | undefined) => (a || b ? `${a ?? 0} · ${b ?? 0}` : "");

export function pointerColumns(input: InputFilter): PointerColumn[] {
  const clicks = { head: "Clicks (mouse or pen)", title: "A mouse or pen pressed and released without moving", cell: (s: SectionReport) => n0(s.clicks) };
  const taps = { head: "Taps (touch)", title: "A finger pressed and lifted without moving", cell: (s: SectionReport) => n0(s.taps) };
  if (input === "mouse") {
    return [
      clicks,
      { head: "Rage clicks", title: "Three or more quick clicks in one place", cell: (s) => n0(s.rageClicks) },
      { head: "Dead clicks", title: "Clicks on something that did nothing", cell: (s) => n0(s.deadClicks) },
    ];
  }
  if (input === "touch") {
    return [
      taps,
      { head: "Rage taps", title: "Three or more quick taps in one place", cell: (s) => n0(s.rageTaps) },
      { head: "Dead taps", title: "Taps on something that did nothing", cell: (s) => n0(s.deadTaps) },
      { head: "Swipes (sideways)", title: "A finger that moved at least 30 px before lifting; in brackets, those more across than down", cell: (s) => (s.swipes ? `${s.swipes} (${s.sideSwipes ?? 0})` : "") },
      { head: "Pinches", title: "Two fingers whose distance changed by a fifth or more", cell: (s) => n0(s.pinches) },
      { head: "Long presses", title: "A finger held half a second without moving", cell: (s) => n0(s.longPresses) },
    ];
  }
  return [
    clicks,
    taps,
    { head: "Rage (clicks · taps)", title: "Rage clicks, then rage taps: three or more quick presses in one place", cell: (s) => pair(s.rageClicks, s.rageTaps) },
    { head: "Dead (clicks · taps)", title: "Dead clicks, then dead taps: presses on something that did nothing", cell: (s) => pair(s.deadClicks, s.deadTaps) },
  ];
}

/** The grid an input's table shows beside each section, and what it says; none under All, where the map shows them. */
export const GRID_COLUMN: Record<InputFilter, { head: string; grid: "mouseOver" | "touchHeat"; most: "restedMost" | "movedMost"; verb: string; key: string } | null> = {
  all: null,
  mouse: { head: "Mouse over", grid: "mouseOver", most: "restedMost", verb: "the mouse rested most", key: "Where the mouse rested in each part, less to more." },
  touch: { head: "Finger moves", grid: "touchHeat", most: "movedMost", verb: "fingers moved most", key: "Where fingers moved in each part, less to more." },
};

/** Clicks and taps no page could tell apart, in a line; null when there are none. */
export function unsplitLine(sections: SectionReport[]): string | null {
  const sum = (k: keyof UnsplitKinds) => sections.reduce((n, s) => n + (s[k] ?? 0), 0);
  const n = sum("clicksOrTaps");
  if (!n) return null;
  return `${plural(n, "click or tap", "clicks or taps")} (${sum("rageClicksOrTaps")} rage, ${sum("deadClicksOrTaps")} dead) came from pages that could not yet tell the two apart, and are counted in neither.`;
}

/** A session in one line, after its reader's name. */
export function sessionLine(s: SessionRow, sections: SectionReport[], noun: string): string {
  const parts = [readingTime(s.ms), s.depth >= 0 ? `${s.depth * 10}% down` : null];
  const exit = sections[s.exit];
  if (exit) parts.push(`left at ${noun.toLowerCase()} “${exit.label}”`);
  if (s.rageClicks) parts.push(plural(s.rageClicks, "rage click"));
  if (s.rageTaps) parts.push(plural(s.rageTaps, "rage tap"));
  if (s.rageClicksOrTaps) parts.push(plural(s.rageClicksOrTaps, "rage click or tap", "rage clicks or taps"));
  if (s.embedded) parts.push("in an embed");
  parts.push(DEVICE_WORDS[s.device][0]);
  return parts.filter(Boolean).join(" · ");
}

