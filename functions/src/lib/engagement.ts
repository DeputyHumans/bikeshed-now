// SPDX-License-Identifier: Apache-2.0
// A reading session's engagement: what a beat may carry, what it adds, and how it is kept (SPEC §4 "Engagement", ADR 0062).

import { createHash } from "node:crypto";
import { MAX_SESSION_MS } from "../config";

/**
 * The client (`app/src/engagement/`) sends the session's ABSOLUTE totals so
 * far on every reading beat. This module takes the difference from what the
 * server holds for that session, bounds each difference by the time the beat
 * added, and says what to add to the version's totals. So a retried,
 * duplicated or reordered beat adds nothing, and a made-up one adds no more
 * than reading for that long could.
 *
 * Kept, per document and version, and readable by no client (the owner reads
 * through `GET /engagement` and the tools, which check `canManageSharing`):
 *
 *   docs/{docId}/engagement/{versionId}                       the totals
 *   docs/{docId}/engagement/{versionId}/sessions/{sessionId}  a session, with who read it when known
 *   docs/{docId}/engagement/{versionId}/unlisted/{sessionId}  a session whose reader turned analytics off:
 *                                                              what the next beat is measured against, and no one's name
 */

export const DETAIL_VERSION = 1;
export const MAX_SECTIONS = 100;
export const HEAT_CELLS = 64;
const LABEL_MAX = 80;
const ID_MAX = 200;
const DESCRIPTOR_MAX = 120;
const HREF_MAX = 300;
const MEDIA_KEY_MAX = 80;
const MEDIA_LABEL_MAX = 60;
const TARGETS_PER_BEAT = 30;
const LINKS_PER_BEAT = 20;
const MEDIA_PER_BEAT = 20;
/** What one session keeps of each list, across all its beats. */
const SESSION_TARGETS = 60;
const SESSION_LINKS = 40;
const SESSION_MEDIA = 20;
/** What a version's totals keep of each list: a new key only while there is room. */
export const TOTAL_TARGETS = 50;
export const TOTAL_LINKS = 50;
export const TOTAL_MEDIA = 30;
const COUNT_MAX = 1_000_000;

export type Layout = "slides" | "headings" | "bands";
export type SectionKind = "slide" | "heading" | "opening" | "band";
export type Device = "phone" | "tablet" | "desktop";
export type Input = "touch" | "mouse";

/** What a reader does in a section, counted. */
export const SECTION_COUNTERS = ["returns", "selections", "folds", "clicks", "rage", "dead", "copies"] as const;
export type SectionCounter = (typeof SECTION_COUNTERS)[number];

export interface SectionDetail {
  kind: SectionKind;
  label: string;
  words: number;
  id?: string;
  slide?: number;
  ms: number;
  reached: number;
  returns: number;
  selections: number;
  folds: number;
  clicks: number;
  rage: number;
  dead: number;
  copies: number;
  /** Milliseconds of pointer by cell, `c<n>`. */
  heat: Record<string, number>;
}

export interface TargetDetail {
  d: string;
  s: number;
  clicks: number;
  rage: number;
  dead: number;
  hoverMs: number;
}

export interface LinkDetail {
  href: string;
  s: number;
  n: number;
  out: boolean;
}

export interface MediaDetail {
  key: string;
  label: string;
  kind: "video" | "audio";
  s: number;
  plays: number;
  ms: number;
  ended: number;
}

export interface Detail {
  sig: string;
  layout: Layout;
  sections: SectionDetail[];
  depth: number;
  entry: number;
  exit: number;
  device: Device;
  input: Input;
  observed: { pointer: boolean; copy: boolean };
  interruptions: number;
  idles: number;
  prints: number;
  downloads: number;
  /** Keyed by `keyOf`, so beats that list them in another order still meet. */
  targets: Record<string, TargetDetail>;
  links: Record<string, LinkDetail>;
  media: Record<string, MediaDetail>;
}

/** What the server keeps for one session: the detail as applied, and when. */
export interface StoredSession extends Detail {
  v: typeof DETAIL_VERSION;
  sessionId: string;
  versionId: string;
  /** Section time applied, in all. */
  ms: number;
}

// ---------------------------------------------------------------------------
// Reading a beat
// ---------------------------------------------------------------------------

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const count = (v: unknown, max = COUNT_MAX): number | null =>
  typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max ? v : null;
/** Text a person will read: no control characters, at most `max` long. */
const text = (v: unknown, max: number): string | null =>
  typeof v === "string" && v.length <= max && !/[\u0000-\u001f\u007f]/.test(v) ? v : null;
const oneOf = <T extends string>(v: unknown, values: readonly T[]): T | null => (values.includes(v as T) ? (v as T) : null);

/** A short, stable key for a field name: hex, so it is a plain Firestore field. */
export function keyOf(prefix: string, ...parts: (string | number)[]): string {
  return `${prefix}${createHash("sha256").update(parts.join("\u0000")).digest("hex").slice(0, 16)}`;
}

function parseSection(raw: unknown): SectionDetail | null {
  if (!isObject(raw)) return null;
  const kind = oneOf(raw.kind, ["slide", "heading", "opening", "band"] as const);
  const label = text(raw.label, LABEL_MAX);
  const words = count(raw.words, 10_000_000);
  const ms = count(raw.ms, MAX_SESSION_MS);
  const reached = raw.reached === 0 || raw.reached === 1 ? raw.reached : null;
  if (kind === null || label === null || words === null || ms === null || reached === null) return null;
  const counters = {} as Record<SectionCounter, number>;
  for (const name of SECTION_COUNTERS) {
    const n = count(raw[name]);
    if (n === null) return null;
    counters[name] = n;
  }
  const heat: Record<string, number> = {};
  if (raw.heat !== undefined) {
    if (!isObject(raw.heat)) return null;
    const cells = Object.entries(raw.heat);
    if (cells.length > HEAT_CELLS) return null;
    for (const [cell, value] of cells) {
      const n = Number(cell);
      const v = count(value, MAX_SESSION_MS);
      if (!/^\d{1,2}$/.test(cell) || n >= HEAT_CELLS || v === null) return null;
      if (v > 0) heat[`c${n}`] = v;
    }
  }
  const id = raw.id === undefined ? undefined : text(raw.id, ID_MAX);
  if (id === null || (id !== undefined && /\s/.test(id))) return null;
  const slide = raw.slide === undefined ? undefined : count(raw.slide, 10_000);
  if (slide === null || slide === 0) return null;
  return {
    kind,
    label,
    words,
    ...(id !== undefined ? { id } : {}),
    ...(slide !== undefined ? { slide } : {}),
    ms,
    reached,
    ...counters,
    heat,
  };
}

function parseList<T>(raw: unknown, max: number, item: (v: Record<string, unknown>) => T | null): T[] | null {
  if (!Array.isArray(raw) || raw.length > max) return null;
  const out: T[] = [];
  for (const v of raw) {
    const parsed = isObject(v) ? item(v) : null;
    if (parsed === null) return null;
    out.push(parsed);
  }
  return out;
}

/**
 * The detail a beat carries, or null for anything that is not exactly one.
 * Keys this server does not know are left behind. A null costs the beat
 * nothing else: its time still counts.
 */
export function parseDetail(raw: unknown): Detail | null {
  if (!isObject(raw) || raw.v !== DETAIL_VERSION) return null;
  const sig = typeof raw.sig === "string" && /^[0-9a-z-]{1,24}$/.test(raw.sig) ? raw.sig : null;
  const layout = oneOf(raw.layout, ["slides", "headings", "bands"] as const);
  if (sig === null || layout === null || !Array.isArray(raw.sections)) return null;
  if (raw.sections.length === 0 || raw.sections.length > MAX_SECTIONS) return null;
  const sections: SectionDetail[] = [];
  for (const s of raw.sections) {
    const parsed = parseSection(s);
    if (!parsed) return null;
    sections.push(parsed);
  }
  const n = sections.length;
  const index = (v: unknown, floor: number): number | null =>
    typeof v === "number" && Number.isInteger(v) && v >= floor && v < n ? v : null;
  const depth = typeof raw.depth === "number" && Number.isInteger(raw.depth) && raw.depth >= -1 && raw.depth <= 10 ? raw.depth : null;
  const entry = index(raw.entry, -1);
  const exit = index(raw.exit, -1);
  const device = oneOf(raw.device, ["phone", "tablet", "desktop"] as const);
  const input = oneOf(raw.input, ["touch", "mouse"] as const);
  const observed = isObject(raw.observed) && typeof raw.observed.pointer === "boolean" && typeof raw.observed.copy === "boolean"
    ? { pointer: raw.observed.pointer, copy: raw.observed.copy }
    : null;
  const scalars = ["interruptions", "idles", "prints", "downloads"].map((k) => count(raw[k]));
  if (depth === null || entry === null || exit === null || device === null || input === null || observed === null || scalars.includes(null)) {
    return null;
  }
  const section = (v: unknown) => index(v, 0);
  const targets = parseList(raw.targets, TARGETS_PER_BEAT, (t) => {
    const d = text(t.d, DESCRIPTOR_MAX);
    const s = section(t.s);
    const nums = [t.clicks, t.rage, t.dead].map((x) => count(x));
    const hoverMs = count(t.hoverMs, MAX_SESSION_MS);
    if (d === null || d === "" || s === null || nums.includes(null) || hoverMs === null) return null;
    return { d, s, clicks: nums[0]!, rage: nums[1]!, dead: nums[2]!, hoverMs };
  });
  const links = parseList(raw.links, LINKS_PER_BEAT, (l) => {
    const href = text(l.href, HREF_MAX);
    const s = section(l.s);
    const k = count(l.n);
    if (href === null || href === "" || s === null || k === null || typeof l.out !== "boolean") return null;
    return { href, s, n: k, out: l.out };
  });
  const media = parseList(raw.media, MEDIA_PER_BEAT, (m) => {
    const key = text(m.key, MEDIA_KEY_MAX);
    const label = text(m.label, MEDIA_LABEL_MAX);
    const kind = oneOf(m.kind, ["video", "audio"] as const);
    const s = section(m.s);
    const nums = [m.plays, m.ended].map((x) => count(x));
    const ms = count(m.ms, MAX_SESSION_MS);
    if (key === null || key === "" || label === null || kind === null || s === null || nums.includes(null) || ms === null) return null;
    return { key, label, kind, s, plays: nums[0]!, ms, ended: nums[1]! };
  });
  if (!targets || !links || !media) return null;
  const [interruptions, idles, prints, downloads] = scalars as number[];
  return {
    sig,
    layout,
    sections,
    depth,
    entry,
    exit,
    device,
    input,
    observed,
    interruptions,
    idles,
    prints,
    downloads,
    targets: Object.fromEntries(targets.map((t) => [keyOf("t", t.s, t.d), t])),
    links: Object.fromEntries(links.map((l) => [keyOf("l", l.href), l])),
    media: Object.fromEntries(media.map((m) => [keyOf("m", m.key), m])),
  };
}

// ---------------------------------------------------------------------------
// What a beat adds
// ---------------------------------------------------------------------------

/**
 * How much of each thing one second of reading can hold, and how much a beat
 * may carry whatever its time: what happens in the two seconds before a
 * session is counted arrives on a beat that adds no time.
 */
const RATE: Record<string, { perSecond: number; slack: number }> = {
  clicks: { perSecond: 10, slack: 20 },
  rage: { perSecond: 1, slack: 3 },
  dead: { perSecond: 2, slack: 5 },
  returns: { perSecond: 2, slack: 5 },
  selections: { perSecond: 2, slack: 5 },
  folds: { perSecond: 5, slack: 10 },
  copies: { perSecond: 2, slack: 5 },
  links: { perSecond: 5, slack: 10 },
  plays: { perSecond: 2, slack: 5 },
  ended: { perSecond: 1, slack: 3 },
  interruptions: { perSecond: 1, slack: 3 },
  idles: { perSecond: 1, slack: 3 },
  prints: { perSecond: 1, slack: 3 },
  downloads: { perSecond: 1, slack: 3 },
};
/** Pointer and media time beyond the beat's own: a pointer is sampled four times a second, and two players may run at once. */
const TIME_SLACK_MS = 2_000;

/** The most `name` may grow in a beat that added `deltaMs` of reading. */
export function allowance(name: string, deltaMs: number): number {
  const rate = RATE[name];
  return Math.floor(rate.slack + (rate.perSecond * Math.max(0, deltaMs)) / 1000);
}

/** A counter's growth, never below what is held and never above what the time allows. */
function grow(held: number, sent: number, cap: number): number {
  return Math.max(0, Math.min(sent - held, cap));
}

export interface SectionIncrement {
  ms: number;
  reached: number;
  heat: Record<string, number>;
  counters: Partial<Record<SectionCounter, number>>;
}

export interface Increments {
  /** The session is new to the totals. */
  first: boolean;
  /** The session heard pointers or copies for the first time. */
  pointer: boolean;
  copy: boolean;
  sections: SectionIncrement[];
  /** A session moves from one bucket to another: its depth, where it ended. */
  depth: { from: number; to: number } | null;
  entry: number | null;
  exit: { from: number; to: number } | null;
  scalars: { ms: number; interruptions: number; idles: number; prints: number; downloads: number };
  targets: { key: string; at: TargetDetail; add: { clicks: number; rage: number; dead: number; hoverMs: number } }[];
  links: { key: string; at: LinkDetail; add: number }[];
  media: { key: string; at: MediaDetail; add: { plays: number; ms: number; ended: number } }[];
}

const zeroSection = (s: SectionDetail): SectionDetail => ({
  ...s,
  ms: 0,
  reached: 0,
  returns: 0,
  selections: 0,
  folds: 0,
  clicks: 0,
  rage: 0,
  dead: 0,
  copies: 0,
  heat: {},
});

/** Scale `adds` down together so they sum to at most `limit`. */
function within(adds: number[], limit: number): number[] {
  const sum = adds.reduce((a, b) => a + b, 0);
  if (sum <= limit) return adds;
  const k = Math.max(0, limit) / sum;
  return adds.map((a) => Math.floor(a * k));
}

/**
 * Apply one beat's detail to what the session holds. `deltaMs` is the reading
 * time the beat itself added, as `recordView` worked it out. Returns what the
 * session holds now and what the version's totals gain, or null when the beat
 * describes another layout than the session's: a session measures one.
 */
export function applyBeat(
  held: StoredSession | null,
  sent: Detail,
  deltaMs: number,
  ids: { sessionId: string; versionId: string },
): { session: StoredSession; inc: Increments } | null {
  if (held && (held.sig !== sent.sig || held.sections.length !== sent.sections.length)) return null;
  const base: StoredSession = held ?? {
    v: DETAIL_VERSION,
    sessionId: ids.sessionId,
    versionId: ids.versionId,
    sig: sent.sig,
    layout: sent.layout,
    sections: sent.sections.map(zeroSection),
    depth: -1,
    entry: -1,
    exit: -1,
    device: sent.device,
    input: sent.input,
    observed: { pointer: false, copy: false },
    interruptions: 0,
    idles: 0,
    prints: 0,
    downloads: 0,
    targets: {},
    links: {},
    media: {},
    ms: 0,
  };

  // Section time, all of it within the beat's own time.
  const msAdds = within(sent.sections.map((s, i) => grow(base.sections[i].ms, s.ms, Number.MAX_SAFE_INTEGER)), deltaMs);
  // Pointer time likewise, across every section at once.
  const heatAdds = sent.sections.map((s, i) =>
    Object.entries(s.heat).map(([cell, v]) => [cell, grow(base.sections[i].heat[cell] ?? 0, v, Number.MAX_SAFE_INTEGER)] as const),
  );
  const heatScaled = within(heatAdds.flat().map(([, v]) => v), deltaMs + TIME_SLACK_MS);
  // Each counter shares one allowance across the sections.
  const counterAdds = {} as Record<SectionCounter, number[]>;
  for (const name of SECTION_COUNTERS) {
    counterAdds[name] = within(
      sent.sections.map((s, i) => grow(base.sections[i][name], s[name], Number.MAX_SAFE_INTEGER)),
      allowance(name, deltaMs),
    );
  }

  let h = 0;
  const sectionIncs: SectionIncrement[] = [];
  const sections: SectionDetail[] = base.sections.map((was, i) => {
    const heat = { ...was.heat };
    const heatInc: Record<string, number> = {};
    for (const [cell] of heatAdds[i]) {
      const add = heatScaled[h++];
      if (add > 0) {
        heat[cell] = (heat[cell] ?? 0) + add;
        heatInc[cell] = add;
      }
    }
    const counters: Partial<Record<SectionCounter, number>> = {};
    const now: SectionDetail = { ...was, heat, ms: was.ms + msAdds[i] };
    for (const name of SECTION_COUNTERS) {
      const add = counterAdds[name][i];
      if (add > 0) counters[name] = add;
      now[name] = was[name] + add;
    }
    const reached = was.reached === 0 && sent.sections[i].reached === 1 ? 1 : 0;
    now.reached = was.reached || reached;
    sectionIncs.push({ ms: msAdds[i], reached, heat: heatInc, counters });
    return now;
  });

  const depth = Math.max(base.depth, sent.depth);
  const entry = base.entry >= 0 ? base.entry : sent.entry;
  const exit = sent.exit >= 0 ? sent.exit : base.exit;
  const scalar = (name: "interruptions" | "idles" | "prints" | "downloads") =>
    grow(base[name], sent[name], allowance(name, deltaMs));
  const scalars = {
    ms: msAdds.reduce((a, b) => a + b, 0),
    interruptions: scalar("interruptions"),
    idles: scalar("idles"),
    prints: scalar("prints"),
    downloads: scalar("downloads"),
  };

  // Lists: what is held grows; a new entry is kept while the session has room.
  const targets = { ...base.targets };
  const targetIncs: Increments["targets"] = [];
  const targetAdds = Object.entries(sent.targets).flatMap(([key, t]) => {
    const was = targets[key] ?? (Object.keys(targets).length < SESSION_TARGETS ? { ...t, clicks: 0, rage: 0, dead: 0, hoverMs: 0 } : null);
    if (!was) return [];
    targets[key] = was;
    return [{ key, t, was }];
  });
  const caps = {
    clicks: within(targetAdds.map(({ t, was }) => grow(was.clicks, t.clicks, Number.MAX_SAFE_INTEGER)), allowance("clicks", deltaMs)),
    rage: within(targetAdds.map(({ t, was }) => grow(was.rage, t.rage, Number.MAX_SAFE_INTEGER)), allowance("rage", deltaMs)),
    dead: within(targetAdds.map(({ t, was }) => grow(was.dead, t.dead, Number.MAX_SAFE_INTEGER)), allowance("dead", deltaMs)),
    hoverMs: within(targetAdds.map(({ t, was }) => grow(was.hoverMs, t.hoverMs, Number.MAX_SAFE_INTEGER)), deltaMs + TIME_SLACK_MS),
  };
  targetAdds.forEach(({ key, was }, i) => {
    const add = { clicks: caps.clicks[i], rage: caps.rage[i], dead: caps.dead[i], hoverMs: caps.hoverMs[i] };
    targets[key] = { ...was, clicks: was.clicks + add.clicks, rage: was.rage + add.rage, dead: was.dead + add.dead, hoverMs: was.hoverMs + add.hoverMs };
    if (add.clicks || add.rage || add.dead || add.hoverMs) targetIncs.push({ key, at: targets[key], add });
  });

  const links = { ...base.links };
  const linkEntries = Object.entries(sent.links).flatMap(([key, l]) => {
    const was = links[key] ?? (Object.keys(links).length < SESSION_LINKS ? { ...l, n: 0 } : null);
    if (!was) return [];
    links[key] = was;
    return [{ key, l, was }];
  });
  const linkAdds = within(linkEntries.map(({ l, was }) => grow(was.n, l.n, Number.MAX_SAFE_INTEGER)), allowance("links", deltaMs));
  const linkIncs: Increments["links"] = [];
  linkEntries.forEach(({ key, was }, i) => {
    links[key] = { ...was, n: was.n + linkAdds[i] };
    if (linkAdds[i] > 0) linkIncs.push({ key, at: links[key], add: linkAdds[i] });
  });

  const media = { ...base.media };
  const mediaEntries = Object.entries(sent.media).flatMap(([key, m]) => {
    const was = media[key] ?? (Object.keys(media).length < SESSION_MEDIA ? { ...m, plays: 0, ms: 0, ended: 0 } : null);
    if (!was) return [];
    media[key] = was;
    return [{ key, m, was }];
  });
  const mediaCaps = {
    plays: within(mediaEntries.map(({ m, was }) => grow(was.plays, m.plays, Number.MAX_SAFE_INTEGER)), allowance("plays", deltaMs)),
    ms: within(mediaEntries.map(({ m, was }) => grow(was.ms, m.ms, Number.MAX_SAFE_INTEGER)), 2 * deltaMs + TIME_SLACK_MS),
    ended: within(mediaEntries.map(({ m, was }) => grow(was.ended, m.ended, Number.MAX_SAFE_INTEGER)), allowance("ended", deltaMs)),
  };
  const mediaIncs: Increments["media"] = [];
  mediaEntries.forEach(({ key, was }, i) => {
    const add = { plays: mediaCaps.plays[i], ms: mediaCaps.ms[i], ended: mediaCaps.ended[i] };
    media[key] = { ...was, plays: was.plays + add.plays, ms: was.ms + add.ms, ended: was.ended + add.ended };
    if (add.plays || add.ms || add.ended) mediaIncs.push({ key, at: media[key], add });
  });

  const observed = { pointer: base.observed.pointer || sent.observed.pointer, copy: base.observed.copy || sent.observed.copy };
  const session: StoredSession = {
    ...base,
    sections,
    depth,
    entry,
    exit,
    observed,
    interruptions: base.interruptions + scalars.interruptions,
    idles: base.idles + scalars.idles,
    prints: base.prints + scalars.prints,
    downloads: base.downloads + scalars.downloads,
    targets,
    links,
    media,
    ms: base.ms + scalars.ms,
  };
  const inc: Increments = {
    first: held === null,
    pointer: observed.pointer && !base.observed.pointer,
    copy: observed.copy && !base.observed.copy,
    sections: sectionIncs,
    depth: depth !== base.depth && depth >= 0 ? { from: base.depth, to: depth } : null,
    entry: base.entry < 0 && entry >= 0 ? entry : null,
    exit: exit !== base.exit && exit >= 0 ? { from: base.exit, to: exit } : null,
    scalars,
    targets: targetIncs,
    links: linkIncs,
    media: mediaIncs,
  };
  return { session, inc };
}

// ---------------------------------------------------------------------------
// The version's totals
// ---------------------------------------------------------------------------

/** What the totals hold of their lists now, so a new key is added only while there is room. */
export interface HeldTotals {
  exists: boolean;
  sig: string | null;
  targets: number;
  links: number;
  media: number;
  has: (list: "targets" | "links" | "media", key: string) => boolean;
}

export function heldTotals(data: Record<string, unknown> | undefined): HeldTotals {
  const map = (k: string) => (isObject(data?.[k]) ? (data![k] as Record<string, unknown>) : {});
  return {
    exists: data !== undefined,
    sig: typeof data?.sig === "string" ? data.sig : null,
    targets: Object.keys(map("targets")).length,
    links: Object.keys(map("links")).length,
    media: Object.keys(map("media")).length,
    has: (list, key) => key in map(list),
  };
}

/**
 * The write that adds a beat to its version's totals, as a merge: every
 * number an increment (`inc`, the caller's `FieldValue.increment`), and a
 * section's or a list entry's words written only where the totals have none.
 * Null when the totals describe another layout: they take one per version,
 * the first that arrived.
 */
export function totalsWrite(
  held: HeldTotals,
  session: StoredSession,
  d: Increments,
  inc: (n: number) => unknown,
  at: unknown,
): Record<string, unknown> | null {
  if (held.exists && held.sig !== session.sig) return null;
  const out: Record<string, unknown> = { lastBeatAt: at };
  if (!held.exists) {
    out.sig = session.sig;
    out.layout = session.layout;
    out.versionId = session.versionId;
  }
  const add = (target: Record<string, unknown>, key: string, n: number) => {
    if (n !== 0) target[key] = inc(n);
  };
  if (d.first) {
    add(out, "sessions", 1);
    out.devices = { [session.device]: inc(1) };
    out.inputs = { [session.input]: inc(1) };
  }
  if (d.pointer) add(out, "pointerSessions", 1);
  if (d.copy) add(out, "copySessions", 1);
  for (const [name, n] of Object.entries(d.scalars)) add(out, name, n);
  if (d.depth) {
    const depth: Record<string, unknown> = {};
    if (d.depth.from >= 0) add(depth, `d${d.depth.from}`, -1);
    add(depth, `d${d.depth.to}`, 1);
    out.depth = depth;
  }

  const sections: Record<string, Record<string, unknown>> = {};
  const section = (i: number) => {
    const key = `s${i}`;
    if (!sections[key]) {
      const s = session.sections[i];
      sections[key] = held.exists
        ? {}
        : { kind: s.kind, label: s.label, words: s.words, ...(s.id !== undefined ? { id: s.id } : {}), ...(s.slide !== undefined ? { slide: s.slide } : {}) };
    }
    return sections[key];
  };
  if (!held.exists) session.sections.forEach((_, i) => section(i));
  d.sections.forEach((s, i) => {
    if (s.ms) add(section(i), "ms", s.ms);
    if (s.reached) add(section(i), "reached", 1);
    for (const [name, n] of Object.entries(s.counters)) add(section(i), name, n as number);
    const cells = Object.entries(s.heat);
    if (cells.length) section(i).heat = Object.fromEntries(cells.map(([cell, n]) => [cell, inc(n)]));
  });
  if (d.entry !== null) add(section(d.entry), "entries", 1);
  if (d.exit) {
    if (d.exit.from >= 0) add(section(d.exit.from), "exits", -1);
    add(section(d.exit.to), "exits", 1);
  }
  if (Object.keys(sections).length) out.sections = sections;

  const list = <T extends { key: string }>(
    name: "targets" | "links" | "media",
    cap: number,
    entries: T[],
    meta: (e: T) => Record<string, unknown>,
    numbers: (e: T) => Record<string, number>,
  ) => {
    const map: Record<string, unknown> = {};
    let room = cap - held[name];
    for (const e of entries) {
      const known = held.has(name, e.key);
      if (!known && room <= 0) continue;
      if (!known) room -= 1;
      const nums = Object.fromEntries(Object.entries(numbers(e)).filter(([, n]) => n !== 0).map(([k, n]) => [k, inc(n)]));
      map[e.key] = known ? nums : { ...meta(e), ...nums };
    }
    if (Object.keys(map).length) out[name] = map;
  };
  list("targets", TOTAL_TARGETS, d.targets, ({ at }) => ({ d: at.d, s: at.s }), (e) => e.add);
  list("links", TOTAL_LINKS, d.links, ({ at }) => ({ href: at.href, s: at.s, out: at.out }), (e) => ({ n: e.add }));
  list("media", TOTAL_MEDIA, d.media, ({ at }) => ({ key: at.key, label: at.label, kind: at.kind, s: at.s }), (e) => e.add);
  return out;
}
