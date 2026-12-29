// SPDX-License-Identifier: Apache-2.0
// What a document's owner is told of how each part of a version was read, for the panel, the MCP tool and the command line alike (SPEC §4 "Engagement", ADR 0062).

import * as admin from "firebase-admin";
import { FieldPath, Timestamp } from "firebase-admin/firestore";
import { HEAT_CELLS, type Device, type Input, type Layout, type SectionKind } from "./engagement";

type Db = admin.firestore.Firestore;
type DocRef = admin.firestore.DocumentReference;

/** A reader's pace, for the words a section holds. */
export const WORDS_PER_MINUTE = 230;
/** Fewer words than this and a pace says nothing: a title slide, a picture, a table. */
export const PACE_MIN_WORDS = 25;
/** Under this share of the time its words take, a section was skimmed. */
export const SKIMMED_BELOW = 0.3;
/** Over this share, readers lingered: a hard passage, or one they came back to. */
export const LINGERED_ABOVE = 1.5;
export const SESSIONS_PAGE = 50;

export type Pace = "skimmed" | "read" | "lingered";

/**
 * Whose reading a report is: every session's, or only the sessions whose
 * reader's main pointer was a mouse or pen, or a finger. A pointer's own kinds
 * say what made them whatever the filter, so a filtered report carries only its
 * input's kinds: clicks and where the mouse rested for `mouse`, taps and the
 * rest of touch for `touch`.
 */
export const INPUT_FILTERS = ["all", "mouse", "touch"] as const;
export type InputFilter = (typeof INPUT_FILTERS)[number];

/** A mouse or pen, in `all` and `mouse`. */
export interface MouseKinds {
  clicks: number;
  rageClicks: number;
  deadClicks: number;
  /** Milliseconds a mouse or pen rested over an 8 × 8 grid of the section, row by row; null when none. */
  mouseOver: number[] | null;
  /** Clicks on the same grid; null when none. */
  clickHeat: number[] | null;
  /** Where on its grid each was most, in words: "top left", "middle", "bottom right"; null when none. */
  restedMost: string | null;
  clickedMost: string | null;
}

/** A finger, in `all` and `touch`. */
export interface TouchKinds {
  taps: number;
  rageTaps: number;
  deadTaps: number;
  swipes: number;
  /** Of the swipes, those more across than down. */
  sideSwipes: number;
  pinches: number;
  longPresses: number;
  /** Taps on the section's grid; null when none. */
  tapHeat: number[] | null;
  /** Milliseconds a finger moved over it; null when none. */
  touchHeat: number[] | null;
  tappedMost: string | null;
  movedMost: string | null;
}

/** In `all` alone: clicks and taps from pages loaded before the two were told apart, which no one can now part. */
export interface UnsplitKinds {
  clicksOrTaps: number;
  rageClicksOrTaps: number;
  deadClicksOrTaps: number;
}

export type SectionReport = {
  index: number;
  kind: SectionKind;
  label: string;
  words: number;
  /** Where it is in the document: `#<id>`, `#slide=<n>`, or null when nothing finds it again. */
  place: string | null;
  ms: number;
  /** Sessions that reached it, and their share of all sessions. */
  reached: number;
  reach: number;
  /** Time per reader who reached it. */
  msPerReader: number;
  /** That time against what its words take at {@link WORDS_PER_MINUTE}; null where a pace says nothing. */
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

export interface SessionRow {
  id: string;
  /** The reader's address, read now from their account; null for anyone not signed in, or an account no longer here. */
  reader: string | null;
  signedIn: boolean;
  embedded: boolean;
  device: Device;
  input: Input;
  startedAt: string | null;
  lastBeatAt: string | null;
  ms: number;
  /** Deepest tenth reached, 0–10; -1 before anything was measured. */
  depth: number;
  entry: number;
  exit: number;
  clicks: number;
  rageClicks: number;
  deadClicks: number;
  taps: number;
  rageTaps: number;
  deadTaps: number;
  /** Before clicks and taps were told apart; 0 for any session since. */
  clicksOrTaps: number;
  rageClicksOrTaps: number;
  deadClicksOrTaps: number;
  selections: number;
  observed: { pointer: boolean; copy: boolean };
  /** Milliseconds per section, in the version's order. */
  sections: number[];
}

export interface EngagementReport {
  docId: string;
  version: string;
  current: string | null;
  /** Versions with engagement kept, newest first. */
  versions: string[];
  /** Whose reading the figures are; links, media and the list of sessions are every session's whatever it is. */
  input: InputFilter;
  measured: boolean;
  layout: Layout | null;
  /** The layout's signature, so a map drawn over the page can tell it is the page these sections were measured on. */
  sig: string | null;
  sessions: number;
  ms: number;
  msPerSession: number;
  /**
   * In how many sessions pointers and copies could be heard at all (SPEC §6),
   * for the filter's sessions; then how many were counted by input at all, and
   * the same for each input's.
   */
  coverage: { sessions: number; pointer: number; copy: number; byInput: number; mouse: Coverage; touch: Coverage };
  /** Sessions by the deepest tenth they reached, 0–10. */
  depth: number[];
  reachedEnd: number;
  devices: Record<Device, number>;
  inputs: Record<Input, number>;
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

export interface Coverage {
  sessions: number;
  pointer: number;
  copy: number;
}

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const obj = (v: unknown): Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
const iso = (v: unknown): string | null => (v instanceof Timestamp ? v.toDate().toISOString() : null);
const versionNumber = (id: string): number => Number(/^v(\d+)$/.exec(id)?.[1] ?? -1);

/** A section's pace from its time per reader and its words; null where its words are too few to say. */
export function paceOf(msPerReader: number, words: number): { readRatio: number | null; pace: Pace | null } {
  if (words < PACE_MIN_WORDS || msPerReader <= 0) return { readRatio: null, pace: null };
  const expected = (words / WORDS_PER_MINUTE) * 60_000;
  const readRatio = Math.round((msPerReader / expected) * 100) / 100;
  return { readRatio, pace: readRatio < SKIMMED_BELOW ? "skimmed" : readRatio > LINGERED_ABOVE ? "lingered" : "read" };
}

/** Where a section is, as a link into the document says it (SPEC §6e). */
export function placeOf(section: { kind?: unknown; id?: unknown; slide?: unknown }): string | null {
  if (typeof section.id === "string" && section.id) return `#${encodeURIComponent(section.id)}`;
  // A slide with no id is numbered from 1, as the collector sends it and `#slide=` reads it.
  if (section.kind === "slide" && typeof section.slide === "number") return `#slide=${section.slide}`;
  return null;
}

/**
 * Where on a section's grid something was most, said as a reader would: the
 * grid's three rows of thirds by its three columns of thirds, and "middle" for
 * the centre one. Said here once, for every grid, so the panel, the tool and
 * the command line use the same words.
 */
export function mostAt(grid: number[] | null): string | null {
  if (!grid) return null;
  let best = -1;
  for (let i = 0; i < grid.length; i++) if (grid[i] > 0 && (best < 0 || grid[i] > grid[best])) best = i;
  if (best < 0) return null;
  const row = Math.floor(best / 8);
  const col = best % 8;
  const v = row < 3 ? "top" : row > 4 ? "bottom" : "middle";
  const h = col < 3 ? "left" : col > 4 ? "right" : "centre";
  return v === "middle" && h === "centre" ? "middle" : `${v} ${h}`;
}

/**
 * The version an owner asked about: the one named, which must exist, or the
 * current one. A made-up id must not read as a version nobody has read yet.
 */
export async function versionAsked(docRef: DocRef, current: string | null, named: string | null): Promise<{ version: string } | { error: string }> {
  const version = named || current;
  if (!version) return { error: "this document has no version yet" };
  if (version !== current && !(await docRef.collection("versions").doc(version).get()).exists) return { error: `no version ${version}` };
  return { version };
}

const gridOf = (raw: unknown): number[] | null => {
  const cells = obj(raw);
  return Object.keys(cells).length ? Array.from({ length: HEAT_CELLS }, (_, c) => Math.round(num(cells[`c${c}`]))) : null;
};

const coverageOf = (scope: Record<string, unknown>): Coverage => ({
  sessions: num(scope.sessions),
  pointer: num(scope.pointerSessions),
  copy: num(scope.copySessions),
});

/** What a section or a target holds of a mouse's kinds, a finger's, and neither's, as the filter shows them. */
function kindsOf(v: Record<string, unknown>, input: InputFilter, grids: boolean): Partial<MouseKinds & TouchKinds & UnsplitKinds> {
  const out: Partial<MouseKinds & TouchKinds & UnsplitKinds> = {};
  if (input !== "touch") {
    Object.assign(out, { clicks: num(v.mouseClicks), rageClicks: num(v.rageClicks), deadClicks: num(v.deadClicks) });
    if (grids) {
      const mouseOver = gridOf(v.heat);
      const clickHeat = gridOf(v.clickHeat);
      Object.assign(out, { mouseOver, clickHeat, restedMost: mostAt(mouseOver), clickedMost: mostAt(clickHeat) });
    }
  }
  if (input !== "mouse") {
    Object.assign(out, { taps: num(v.taps), rageTaps: num(v.rageTaps), deadTaps: num(v.deadTaps) });
    if (grids) {
      Object.assign(out, { swipes: num(v.swipes), sideSwipes: num(v.sideSwipes), pinches: num(v.pinches), longPresses: num(v.longPresses) });
      const tapHeat = gridOf(v.tapHeat);
      const touchHeat = gridOf(v.touchHeat);
      Object.assign(out, { tapHeat, touchHeat, tappedMost: mostAt(tapHeat), movedMost: mostAt(touchHeat) });
    }
  }
  if (input === "all") Object.assign(out, { clicksOrTaps: num(v.clicks), rageClicksOrTaps: num(v.rage), deadClicksOrTaps: num(v.dead) });
  return out;
}

const frustration = (k: Partial<MouseKinds & TouchKinds & UnsplitKinds>) =>
  (k.rageClicks ?? 0) + (k.deadClicks ?? 0) + (k.rageTaps ?? 0) + (k.deadTaps ?? 0) + (k.rageClicksOrTaps ?? 0) + (k.deadClicksOrTaps ?? 0);
const presses = (k: Partial<MouseKinds & TouchKinds & UnsplitKinds>) => (k.clicks ?? 0) + (k.taps ?? 0) + (k.clicksOrTaps ?? 0);

/**
 * The totals record, in the owner's words, for every session or one input's.
 * A section's words and place come from the totals whatever the filter: the
 * record kept by input holds only numbers.
 */
export function summarize(
  totals: Record<string, unknown> | undefined,
  input: InputFilter = "all",
): Omit<EngagementReport, "docId" | "version" | "current" | "versions" | "sessionList"> {
  const t = totals ?? {};
  const byInput = obj(t.byInput);
  const scope = input === "all" ? t : obj(byInput[input]);
  const sessions = num(scope.sessions);
  const sectionsMap = obj(t.sections);
  const scoped = obj(scope.sections);
  const count = Object.keys(sectionsMap).filter((k) => /^s\d+$/.test(k)).length;
  const sections: SectionReport[] = [];
  let ms = 0;
  for (let i = 0; i < count; i++) {
    const s = obj(sectionsMap[`s${i}`]);
    const r = input === "all" ? s : obj(scoped[`s${i}`]);
    const reached = num(r.reached);
    const words = num(s.words);
    const msHere = num(r.ms);
    ms += msHere;
    const msPerReader = Math.round(msHere / Math.max(1, reached));
    sections.push({
      index: i,
      kind: (typeof s.kind === "string" ? s.kind : "band") as SectionKind,
      label: typeof s.label === "string" ? s.label : "",
      words,
      place: placeOf(s),
      ms: Math.round(msHere),
      reached,
      reach: sessions ? Math.round((reached / sessions) * 100) / 100 : 0,
      msPerReader,
      ...paceOf(msPerReader, words),
      entries: num(r.entries),
      exits: num(r.exits),
      returns: num(r.returns),
      selections: num(r.selections),
      folds: num(r.folds),
      copies: num(r.copies),
      ...kindsOf(s, input, true),
    });
  }
  const depthMap = obj(scope.depth);
  const depth = Array.from({ length: 11 }, (_, d) => Math.max(0, num(depthMap[`d${d}`])));
  const devices = obj(scope.devices);
  const inputs = obj(t.inputs);
  const inSection = (s: unknown) => Math.min(Math.max(0, num(s)), Math.max(0, count - 1));
  const mouse = coverageOf(obj(byInput.mouse));
  const touch = coverageOf(obj(byInput.touch));

  const targets = Object.values(obj(t.targets))
    .map((v) => obj(v))
    .map((v): TargetReport => ({
      d: String(v.d ?? ""),
      section: inSection(v.s),
      ...(input !== "touch" ? { hoverMs: Math.round(num(v.hoverMs)) } : {}),
      ...kindsOf(v, input, false),
    }))
    .filter((v) => presses(v) + frustration(v) + (v.hoverMs ?? 0) > 0)
    .sort((a, b) => frustration(b) - frustration(a) || presses(b) - presses(a) || (b.hoverMs ?? 0) - (a.hoverMs ?? 0) || (a.d < b.d ? -1 : 1));
  const links = Object.values(obj(t.links))
    .map((v) => obj(v))
    .map((v) => ({ href: String(v.href ?? ""), section: inSection(v.s), n: num(v.n), out: v.out === true }))
    .sort((a, b) => b.n - a.n || (a.href < b.href ? -1 : 1));
  const media = Object.values(obj(t.media))
    .map((v) => obj(v))
    .map((v) => ({
      label: String(v.label ?? ""),
      kind: (v.kind === "audio" ? "audio" : "video") as "video" | "audio",
      section: inSection(v.s),
      plays: num(v.plays),
      ms: Math.round(num(v.ms)),
      ended: num(v.ended),
    }))
    .sort((a, b) => b.plays - a.plays || b.ms - a.ms || (a.label < b.label ? -1 : 1));

  return {
    input,
    measured: sessions > 0,
    layout: (t.layout === "slides" || t.layout === "headings" || t.layout === "bands" ? t.layout : null) as Layout | null,
    sig: typeof t.sig === "string" ? t.sig : null,
    sessions,
    ms: Math.round(ms),
    msPerSession: sessions ? Math.round(ms / sessions) : 0,
    coverage: { ...coverageOf(scope), byInput: mouse.sessions + touch.sessions, mouse, touch },
    depth,
    reachedEnd: depth[10],
    devices: { phone: num(devices.phone), tablet: num(devices.tablet), desktop: num(devices.desktop) },
    inputs: { touch: num(inputs.touch), mouse: num(inputs.mouse) },
    interruptions: num(scope.interruptions),
    idles: num(scope.idles),
    prints: num(scope.prints),
    downloads: num(scope.downloads),
    sections,
    targets,
    links,
    media,
  };
}

type Position = [number, number, string];

export function encodeSessionCursor(p: Position): string {
  return Buffer.from(JSON.stringify(p), "utf8").toString("base64url");
}

export function decodeSessionCursor(raw: string): Position | null | { error: string } {
  if (!raw) return null;
  try {
    const p = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as unknown;
    if (Array.isArray(p) && p.length === 3 && Number.isSafeInteger(p[0]) && Number.isSafeInteger(p[1]) && typeof p[2] === "string" && p[2].length <= 64) {
      return p as Position;
    }
  } catch {
    // falls through to the refusal
  }
  return { error: "not a cursor this list gave out" };
}

/** One page of a version's listed sessions, newest first, each reader's address read from their account now. */
export async function sessionPage(db: Db, engagementRef: DocRef, after: Position | null): Promise<{ items: SessionRow[]; next: string | null }> {
  let q = engagementRef.collection("sessions").orderBy("startedAt", "desc").orderBy(FieldPath.documentId(), "desc");
  if (after) q = q.startAfter(new Timestamp(after[0], after[1]), after[2]);
  const snap = await q.limit(SESSIONS_PAGE + 1).get();
  const docs = snap.docs.slice(0, SESSIONS_PAGE);
  const uids = [...new Set(docs.map((d) => d.data().uid).filter((u): u is string => typeof u === "string" && u.length > 0))];
  const accounts = uids.length ? await db.getAll(...uids.map((u) => db.collection("users").doc(u))) : [];
  const addressOf = new Map(accounts.map((a) => [a.id, typeof a.data()?.email === "string" ? (a.data()!.email as string) : null]));
  const items = docs.map((d): SessionRow => {
    const v = d.data();
    const uid = typeof v.uid === "string" && v.uid ? v.uid : null;
    const sections = Array.isArray(v.sections) ? (v.sections as Record<string, unknown>[]) : [];
    const sum = (k: string) => sections.reduce((n, s) => n + num(obj(s)[k]), 0);
    const observed = obj(v.observed);
    return {
      id: d.id,
      reader: uid ? (addressOf.get(uid) ?? null) : null,
      signedIn: uid !== null,
      embedded: v.embedded === true,
      device: (v.device ?? "desktop") as Device,
      input: (v.input ?? "mouse") as Input,
      startedAt: iso(v.startedAt),
      lastBeatAt: iso(v.lastBeatAt),
      ms: Math.round(num(v.ms)),
      depth: typeof v.depth === "number" ? v.depth : -1,
      entry: typeof v.entry === "number" ? v.entry : -1,
      exit: typeof v.exit === "number" ? v.exit : -1,
      clicks: sum("mouseClicks"),
      rageClicks: sum("rageClicks"),
      deadClicks: sum("deadClicks"),
      taps: sum("taps"),
      rageTaps: sum("rageTaps"),
      deadTaps: sum("deadTaps"),
      clicksOrTaps: sum("clicks"),
      rageClicksOrTaps: sum("rage"),
      deadClicksOrTaps: sum("dead"),
      selections: sum("selections"),
      observed: { pointer: observed.pointer === true, copy: observed.copy === true },
      sections: sections.map((s) => Math.round(num(obj(s).ms))),
    };
  });
  const last = docs.at(-1);
  const lastAt = last?.data().startedAt;
  const next = snap.size > SESSIONS_PAGE && last && lastAt instanceof Timestamp ? encodeSessionCursor([lastAt.seconds, lastAt.nanoseconds, last.id]) : null;
  return { items, next };
}

/** Versions of a document that have engagement kept, newest first; reads one field of each. */
export async function measuredVersions(docRef: DocRef): Promise<string[]> {
  const snap = await docRef.collection("engagement").select("sessions").get();
  return snap.docs.map((d) => d.id).sort((a, b) => versionNumber(b) - versionNumber(a) || (a < b ? 1 : -1));
}

/**
 * The whole report for one version. The caller has already decided the asker
 * is the document's owner: this reads and says, and checks nothing.
 */
export async function engagementReport(
  db: Db,
  docRef: DocRef,
  current: string | null,
  version: string,
  options: { sessions?: boolean; after?: Position | null; input?: InputFilter } = {},
): Promise<EngagementReport> {
  const engagementRef = docRef.collection("engagement").doc(version);
  const [totals, versions, page] = await Promise.all([
    engagementRef.get(),
    measuredVersions(docRef),
    options.sessions ? sessionPage(db, engagementRef, options.after ?? null) : Promise.resolve(undefined),
  ]);
  return {
    docId: docRef.id,
    version,
    current,
    versions,
    ...summarize(totals.exists ? (totals.data() as Record<string, unknown>) : undefined, options.input ?? "all"),
    ...(page ? { sessionList: page } : {}),
  };
}
