// SPDX-License-Identifier: Apache-2.0
// What a reader does in each section of a document, measured from outside it without touching it (SPEC §4 "Engagement").

import { OWN_SELECTOR } from "../brand/dom";
import { deliversEvents, watchSelection } from "../viewer/frameWatch";
import { authorHref, leavesDocument } from "../viewer/outboundLinks";
import { linkableId } from "../viewer/target";
import {
  DESCRIPTOR_MAX,
  DETAIL_VERSION,
  HREF_MAX,
  LINKS_SENT,
  MEDIA_LABEL_MAX,
  MEDIA_SENT,
  TARGETS_SENT,
  cellOf,
  fitDetail,
  type Device,
  type EngagementDetail,
  type Input,
  type WireLink,
  type WireMedia,
  type WireTarget,
} from "./detail";
import { BANDS, clip, scanSections, sectionOfNode, type SectionScan } from "./sections";

/**
 * How this works, and what it never does
 * --------------------------------------
 * The viewer already runs a reading clock (`stats.ts`): it counts only while
 * the tab is on screen and its reader did something in the last five minutes.
 * This module splits that same time across the document's sections, and counts
 * what the reader does in each. So every section's time is a share of the
 * session's, and a tab left open counts nothing here either.
 *
 * It only listens, samples and measures. It adds no node, no attribute and no
 * style to the document, because whatever goes in may come out in its bytes
 * (CLAUDE.md "Decoration must never reach serialized bytes"); a test counts the
 * mutations to hold it to that.
 *
 * Two kinds of signal, because engines differ (`viewer/frameWatch.ts`):
 *
 *   - SAMPLED, everywhere: what is on screen and for how long, how deep the
 *     reader got, returns, selections, folds opened, media played. The parent
 *     can always READ a frame's scroll, selection and state.
 *   - POINTER, only where the document delivers events to the parent: clicks
 *     and taps, rage and dead ones, swipes, pinches and long presses, links
 *     followed, copies, where a mouse rested and where a finger moved. WebKit
 *     never does for an untrusted document, and the detail says so
 *     (`observed`), so nobody reads "no rage taps" off an iPhone that could
 *     not report one.
 *
 * A mouse or pen clicks and a finger taps, told apart by what pressed: the
 * pointerdown before the click says. Each is counted as what it is and never
 * as the other, and so is every grid (SPEC §4 "Engagement").
 *
 * Words are never kept. A selection is counted by its length and place, a
 * target is named by its tag and the nearest id, a link by its href.
 */

export const TICK_MS = 1_000;
export const HEAT_MS = 250;
/** A tick reporting more than this is a clock that jumped; nothing is attributed past it. */
const MAX_TICK_MS = 5_000;
export const REACH_MS = 1_000;
export const REACH_SHARE = 0.5;
export const RAGE_CLICKS = 3;
export const RAGE_WINDOW_MS = 700;
export const RAGE_RADIUS_PX = 24;
export const CLICK_SLOP_PX = 5;
/** A finger that moved this far before lifting swiped. */
export const SWIPE_PX = 30;
/** Two fingers whose distance changed by this share pinched. */
export const PINCH_SHARE = 0.2;
/** A finger held this long without moving pressed long. */
export const LONG_PRESS_MS = 500;
export const DEAD_WAIT_MS = 1_000;
export const SELECTION_SETTLE_MS = 600;
export const SELECTION_MIN_CHARS = 3;
const MAX_TARGETS_KEPT = 200;
const MAX_LINKS_KEPT = 100;
const MAX_FOLDS_WATCHED = 200;
const MAX_PENDING_DEAD = 5;
const PHONE_MAX_PX = 600;
const TABLET_MAX_PX = 1_024;

/** What makes a click on it a click on something, and so never a dead one. */
const INTERACTIVE = [
  "a[href]",
  "button",
  "input",
  "select",
  "textarea",
  "summary",
  "label",
  "video",
  "audio",
  "[role=button]",
  "[role=link]",
  "[role=tab]",
  "[role=menuitem]",
  "[role=checkbox]",
  "[role=switch]",
  "[role=option]",
  "[tabindex]:not([tabindex='-1'])",
  "[contenteditable]:not([contenteditable='false'])",
  "[onclick]",
].join(", ");

/** The reading clock, as `stats.ts` keeps it. */
export interface ReadingClock {
  /** The session's active time so far, the stretch in flight included. */
  activeMs(): number;
  /** Whether the clock is running now. */
  counting(): boolean;
  /** Times the document left the screen and came back. */
  interruptions(): number;
  /** Times the reader went idle while it was on screen. */
  idles(): number;
}

/** A paged deck says which slide is shown; the viewer's deck answers (`viewer/useDeck.ts`). */
export interface DeckView {
  paged: () => boolean;
  locate: () => number;
}

export interface Box {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** Where every section is drawn now, in the frame's viewport, and how far down the reader is. */
export interface Geometry {
  vw: number;
  vh: number;
  boxes: Box[];
  /** The bottom of the viewport as a share of the document's height, 0–1. */
  bottom: number;
}

export interface CollectorOptions {
  /** Measures a document. Tests give a stand-in, since jsdom draws nothing. */
  measure?: (scan: SectionScan, doc: Document) => Geometry | null;
  /** The window whose size says what device this is. */
  host?: Window;
}

export interface Collector {
  /** Start measuring a document, after detaching from any other. Returns the detach. */
  attach: (doc: Document, deck?: DeckView) => () => void;
  /** The viewer's own print and download actions. */
  note: (action: "print" | "download") => void;
  /** The session's detail so far, fitted to a beacon; null before a document was measured. */
  detail: () => EngagementDetail | null;
  /** Detach and stop for good. */
  stop: () => void;
}

/** What a section counts of each kind of pointer, each its own. */
const KINDS = ["mouseClicks", "rageClicks", "deadClicks", "taps", "rageTaps", "deadTaps", "swipes", "sideSwipes", "pinches", "longPresses"] as const;
type Kind = (typeof KINDS)[number];
const GRIDS = ["heat", "clickHeat", "tapHeat", "touchHeat"] as const;
type GridName = (typeof GRIDS)[number];

type Tally = {
  ms: number;
  reachMs: number;
  reached: number;
  returns: number;
  selections: number;
  folds: number;
  copies: number;
} & Record<Kind, number> & Record<GridName, Map<number, number>>;

const tally = (): Tally => ({
  ms: 0,
  reachMs: 0,
  reached: 0,
  returns: 0,
  selections: 0,
  folds: 0,
  copies: 0,
  ...(Object.fromEntries(KINDS.map((k) => [k, 0])) as Record<Kind, number>),
  ...(Object.fromEntries(GRIDS.map((g) => [g, new Map<number, number>()])) as Record<GridName, Map<number, number>>),
});

/** A click or a tap, and the names each counts under. */
type Press = "click" | "tap";
const COUNTS: Record<Press, { n: "mouseClicks" | "taps"; rage: "rageClicks" | "rageTaps"; dead: "deadClicks" | "deadTaps"; grid: "clickHeat" | "tapHeat" }> = {
  click: { n: "mouseClicks", rage: "rageClicks", dead: "deadClicks", grid: "clickHeat" },
  tap: { n: "taps", rage: "rageTaps", dead: "deadTaps", grid: "tapHeat" },
};

function overlap(box: Box, vw: number, vh: number): number {
  const h = Math.max(0, Math.min(box.bottom, vh) - Math.max(box.top, 0));
  const w = Math.max(0, Math.min(box.right, vw) - Math.max(box.left, 0));
  return h * w;
}

/** The sections' boxes as the browser draws them. */
export function measureLayout(scan: SectionScan, doc: Document): Geometry | null {
  const view = doc.defaultView;
  if (!view) return null;
  const vw = view.innerWidth;
  const vh = view.innerHeight;
  const root = doc.documentElement;
  const height = Math.max(root.scrollHeight, doc.body?.scrollHeight ?? 0, vh);
  const y = view.scrollY;
  let boxes: Box[];
  switch (scan.layout) {
    case "slides":
      boxes = scan.sections.map((s) => {
        const r = s.el!.getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
      });
      break;
    case "headings": {
      const tops = scan.sections.map((s) => (s.el ? s.el.getBoundingClientRect().top : -y));
      boxes = tops.map((top, i) => ({ top, bottom: i + 1 < tops.length ? tops[i + 1] : height - y, left: 0, right: vw }));
      break;
    }
    case "bands":
      boxes = scan.sections.map((_, i) => ({ top: (i * height) / BANDS - y, bottom: ((i + 1) * height) / BANDS - y, left: 0, right: vw }));
      break;
  }
  return { vw, vh, boxes, bottom: Math.min(1, (y + vh) / height) };
}

function deviceOf(host: Window): { device: Device; input: Input } {
  const w = host.innerWidth;
  const device: Device = w < PHONE_MAX_PX ? "phone" : w < TABLET_MAX_PX ? "tablet" : "desktop";
  let coarse = false;
  try {
    coarse = host.matchMedia?.("(pointer: coarse)").matches ?? false;
  } catch {
    coarse = false;
  }
  return { device, input: coarse ? "touch" : "mouse" };
}

function own(el: Element | null): boolean {
  return !!el && el.closest(OWN_SELECTOR) !== null;
}

/** A target by its structure: its tag, with its own id or the nearest one above it that finds it again. */
export function describe(el: Element): string {
  const doc = el.ownerDocument;
  const finds = (e: Element) => !!e.id && linkableId(e.id) && doc.getElementById(e.id) === e;
  const tag = el.localName;
  if (finds(el)) return clip(`${tag}#${el.id}`, DESCRIPTOR_MAX);
  for (let a = el.parentElement; a && a !== doc.body && a !== doc.documentElement; a = a.parentElement) {
    if (finds(a) && !own(a)) return clip(`#${a.id} ${tag}`, DESCRIPTOR_MAX);
  }
  return tag;
}

function mediaLabel(el: HTMLMediaElement): string {
  if (el.id) return clip(el.id, MEDIA_LABEL_MAX);
  const src = el.currentSrc || el.getAttribute("src") || el.querySelector("source")?.getAttribute("src") || "";
  const name = src.split(/[?#]/)[0].split("/").pop() ?? "";
  let decoded = name;
  try {
    decoded = decodeURIComponent(name);
  } catch {
    decoded = name;
  }
  return clip(decoded || el.localName, MEDIA_LABEL_MAX);
}

interface Attached {
  doc: Document;
  scan: SectionScan;
  /** Each section of this document's scan, as an index into the session's layout, or -1. */
  map: number[];
  deck?: DeckView;
  detach: () => void;
}

export function createCollector(clock: ReadingClock, options: CollectorOptions = {}): Collector {
  const measure = options.measure ?? measureLayout;
  const host = options.host ?? window;
  const visible = () => host.document.visibilityState === "visible";

  /** The first layout measured: the session's detail describes it and no other. */
  let layout: SectionScan | null = null;
  let tallies: Tally[] = [];
  let attached: Attached | null = null;
  let stopped = false;

  let lastActive = 0;
  let depth = -1;
  let entry = -1;
  let exit = -1;
  let dominant = -1;
  const seen = new Set<number>();
  const { device, input } = deviceOf(host);
  const observed = { pointer: false, copy: false };
  let prints = 0;
  let downloads = 0;
  const targets = new Map<string, WireTarget>();
  const links = new Map<string, WireLink>();
  const media = new Map<string, WireMedia>();

  /** The session's section for a section of the attached document's scan. */
  const toSession = (i: number): number => (attached && i >= 0 && i < attached.map.length ? attached.map[i] : -1);

  const targetFor = (el: Element, s: number): WireTarget | null => {
    const d = describe(el);
    const key = `${s}|${d}`;
    let t = targets.get(key);
    if (!t) {
      if (targets.size >= MAX_TARGETS_KEPT) return null;
      t = { d, s, mouseClicks: 0, rageClicks: 0, deadClicks: 0, taps: 0, rageTaps: 0, deadTaps: 0, hoverMs: 0 };
      targets.set(key, t);
    }
    return t;
  };

  /** Split the clock's new time across what is on screen, and note what was reached. */
  const attribute = (ms: number) => {
    const a = attached;
    if (!a) return;
    const g = measure(a.scan, a.doc);
    if (!g || g.vw <= 0 || g.vh <= 0) return;
    const area = g.vw * g.vh;
    const n = a.scan.sections.length;
    const shares = new Array<number>(n).fill(0);
    const paged = a.scan.layout === "slides" && a.deck?.paged() === true;
    if (paged) {
      const i = a.deck!.locate();
      if (i >= 0) shares[Math.min(i, n - 1)] = 1;
    } else {
      for (let i = 0; i < n; i++) shares[i] = overlap(g.boxes[i], g.vw, g.vh) / area;
    }
    const sum = shares.reduce((x, y) => x + y, 0);
    if (sum <= 0) return;
    let top = -1;
    for (let i = 0; i < n; i++) {
      if (shares[i] <= 0) continue;
      if (top < 0 || shares[i] > shares[top]) top = i;
      const s = toSession(i);
      if (s < 0) continue;
      const t = tallies[s];
      t.ms += (ms * shares[i]) / sum;
      const box = g.boxes[i];
      const whole = Math.max(1, (box.bottom - box.top) * (box.right - box.left));
      const shown = paged ? 1 : overlap(box, g.vw, g.vh) / whole;
      if (shown >= REACH_SHARE || shares[i] >= REACH_SHARE) {
        t.reachMs += ms;
        if (t.reachMs >= REACH_MS) t.reached = 1;
      }
    }
    const lead = toSession(top);
    if (lead >= 0 && lead !== dominant) {
      if (seen.has(lead)) tallies[lead].returns += 1;
      seen.add(lead);
      dominant = lead;
      if (entry < 0) entry = lead;
      exit = lead;
    }
    const reach = paged
      ? n > 1
        ? Math.max(0, a.deck!.locate()) / (n - 1)
        : 1
      : g.bottom;
    depth = Math.max(depth, Math.min(10, Math.floor(reach * 10 + 1e-9)));
  };

  /** The session's section a point of the frame's viewport is in, and its cell there; null for none. */
  const placeAt = (x: number, y: number): { s: number; cell: number } | null => {
    const a = attached;
    if (!a) return null;
    const g = measure(a.scan, a.doc);
    if (!g) return null;
    const paged = a.scan.layout === "slides" && a.deck?.paged() === true;
    const i = paged ? a.deck!.locate() : g.boxes.findIndex((b) => x >= b.left && x < b.right && y >= b.top && y < b.bottom);
    const s = toSession(i);
    return s < 0 ? null : { s, cell: cellOf(g.boxes[i], x, y) };
  };
  const add = (grid: Map<number, number>, cell: number, n: number) => grid.set(cell, (grid.get(cell) ?? 0) + n);

  const collector: Collector = {
    attach(doc, deck) {
      attached?.detach();
      attached = null;
      if (stopped || !doc.body || !doc.defaultView) return () => {};
      const view = doc.defaultView;
      const scan = scanSections(doc);
      if (scan.sections.length === 0) return () => {};
      if (!layout) {
        layout = scan;
        tallies = scan.sections.map(tally);
      }
      // A document that loads again with another layout (scripts trusted, a
      // deck built at run time) keeps counting only where it matches the first.
      const used = new Set<number>();
      const map = scan.sig === layout.sig
        ? scan.sections.map((_, i) => i)
        : scan.sections.map((s) => {
            const at = layout!.sections.findIndex((l, j) => !used.has(j) && l.kind === s.kind && l.label === s.label);
            if (at >= 0) used.add(at);
            return at;
          });

      const sectionOf = (node: Node | null): number =>
        toSession(
          sectionOfNode(scan, node, (n) => {
            const el = n.nodeType === 1 ? (n as Element) : n.parentElement;
            const g = measure(scan, doc);
            if (!el || !g) return -1;
            const r = el.getBoundingClientRect();
            const mid = (r.top + r.bottom) / 2;
            return g.boxes.findIndex((b) => mid >= b.top && mid < b.bottom);
          }),
        );

      const timers: number[] = [];
      const stops: (() => void)[] = [];
      lastActive = clock.activeMs();

      // Folds and media, sampled on the clock's tick, which works in every engine.
      const folds = Array.from(doc.querySelectorAll<HTMLDetailsElement>("details"))
        .filter((d) => !own(d))
        .slice(0, MAX_FOLDS_WATCHED)
        .map((el) => ({ el, open: el.open }));
      const players = Array.from(doc.querySelectorAll<HTMLMediaElement>("video, audio"))
        .filter((m) => !own(m))
        .slice(0, MEDIA_SENT)
        .map((el, n) => ({
          el,
          key: el.id ? `${el.localName}#${el.id}` : `${el.localName}:${n}`,
          paused: el.paused,
          time: el.currentTime,
          ended: el.ended,
        }));

      const tick = () => {
        const now = clock.activeMs();
        const delta = now - lastActive;
        lastActive = now;
        if (delta > 0) attribute(Math.min(delta, MAX_TICK_MS));
        if (!visible()) return;
        for (const f of folds) {
          const open = f.el.open;
          if (open && !f.open) {
            const s = sectionOf(f.el);
            if (s >= 0) tallies[s].folds += 1;
          }
          f.open = open;
        }
        for (const p of players) {
          const { el } = p;
          let m = media.get(p.key);
          if (!m) {
            const s = sectionOf(el);
            m = { key: p.key, label: mediaLabel(el), kind: el.localName === "audio" ? "audio" : "video", s: Math.max(0, s), plays: 0, ms: 0, ended: 0 };
            media.set(p.key, m);
          }
          if (p.paused && !el.paused) m.plays += 1;
          if (!el.paused && clock.counting()) {
            m.ms += Math.round(Math.min(2 * TICK_MS, Math.max(0, (el.currentTime - p.time) * 1000)));
          }
          if (el.ended && !p.ended) m.ended += 1;
          p.paused = el.paused;
          p.time = el.currentTime;
          p.ended = el.ended;
        }
      };
      timers.push(window.setInterval(tick, TICK_MS));

      // Selections, by their length and place, never their words.
      let settle: number | undefined;
      let last: { a: Node | null; ao: number; f: Node | null; fo: number } | null = null;
      stops.push(
        watchSelection(doc, () => {
          window.clearTimeout(settle);
          settle = window.setTimeout(() => {
            const sel = doc.getSelection();
            if (!sel || sel.isCollapsed || sel.rangeCount === 0 || !visible()) return;
            if (sel.toString().length < SELECTION_MIN_CHARS) return;
            const now = { a: sel.anchorNode, ao: sel.anchorOffset, f: sel.focusNode, fo: sel.focusOffset };
            if (last && last.a === now.a && last.ao === now.ao && last.f === now.f && last.fo === now.fo) return;
            const start = sel.getRangeAt(0).startContainer;
            const startEl = start.nodeType === 1 ? (start as Element) : start.parentElement;
            if (own(startEl)) return;
            last = now;
            const s = sectionOf(start);
            if (s >= 0) tallies[s].selections += 1;
          }, SELECTION_SETTLE_MS);
        }),
      );
      stops.push(() => window.clearTimeout(settle));

      if (deliversEvents(doc)) {
        observed.pointer = true;
        observed.copy = true;

        let down: { x: number; y: number; type: string } | null = null;
        const bursts: Record<Press, { x: number; y: number; t: number; count: number; counted: boolean } | null> = { click: null, tap: null };
        let pointer: { x: number; y: number; inside: boolean; fine: boolean } | null = null;
        const pending: number[] = [];

        const onDown = (e: PointerEvent) => {
          down = { x: e.clientX, y: e.clientY, type: e.pointerType };
        };
        const onMove = (e: PointerEvent) => {
          pointer = { x: e.clientX, y: e.clientY, inside: true, fine: e.pointerType === "mouse" || e.pointerType === "pen" };
        };
        const onOut = (e: PointerEvent) => {
          if (!e.relatedTarget && pointer) pointer.inside = false;
        };

        const reacted = (since: { x: number; y: number; sel: string; active: Element | null; href: string }, mutated: boolean): boolean => {
          if (mutated) return true;
          if (view.scrollX !== since.x || view.scrollY !== since.y) return true;
          if (doc.activeElement !== since.active) return true;
          let href = since.href;
          try {
            href = view.location.href;
          } catch {
            return true;
          }
          if (href !== since.href) return true;
          return selectionKey(doc) !== since.sel;
        };

        const watchDead = (el: Element, s: number, t: WireTarget | null, press: Press) => {
          if (pending.length >= MAX_PENDING_DEAD) return;
          let mutated = false;
          let observer: MutationObserver | null = null;
          try {
            const Observer = (view as unknown as { MutationObserver: typeof MutationObserver }).MutationObserver;
            observer = new Observer((records) => {
              if (records.some((r) => !own(r.target.nodeType === 1 ? (r.target as Element) : r.target.parentElement))) mutated = true;
            });
            observer.observe(doc, { subtree: true, childList: true, attributes: true, characterData: true });
          } catch {
            observer = null;
          }
          let href = "";
          try {
            href = view.location.href;
          } catch {
            href = "";
          }
          const since = { x: view.scrollX, y: view.scrollY, sel: selectionKey(doc), active: doc.activeElement, href };
          const id = window.setTimeout(() => {
            observer?.disconnect();
            pending.splice(pending.indexOf(id), 1);
            if (attached?.doc !== doc || !el.isConnected) return;
            if (reacted(since, mutated)) return;
            if (s >= 0) tallies[s][COUNTS[press].dead] += 1;
            if (t) t[COUNTS[press].dead] += 1;
          }, DEAD_WAIT_MS);
          pending.push(id);
        };

        const onClick = (e: MouseEvent) => {
          if (!visible() || e.detail === 0) return; // a key's activation is no click of the pointer's
          const from = down;
          down = null;
          if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > CLICK_SLOP_PX) return;
          const el = e.target as Element | null;
          if (!el || el.nodeType !== 1 || own(el)) return;
          // What pressed: the pointerdown before it says, or the click itself
          // where the engine makes it a PointerEvent; failing both, the
          // reader's main pointer.
          const type = from?.type || (e as PointerEvent).pointerType || (input === "touch" ? "touch" : "mouse");
          const press: Press = type === "touch" ? "tap" : "click";
          const names = COUNTS[press];
          const s = sectionOf(el);
          const t = targetFor(el, Math.max(0, s));
          if (s >= 0) tallies[s][names.n] += 1;
          if (t) t[names.n] += 1;
          const at = placeAt(e.clientX, e.clientY);
          if (at) add(tallies[at.s][names.grid], at.cell, 1);

          const now = Date.now();
          let burst = bursts[press];
          if (burst && now - burst.t <= RAGE_WINDOW_MS && Math.hypot(e.clientX - burst.x, e.clientY - burst.y) <= RAGE_RADIUS_PX) {
            burst.count += 1;
            burst.t = now;
          } else {
            burst = bursts[press] = { x: e.clientX, y: e.clientY, t: now, count: 1, counted: false };
          }
          if (burst.count >= RAGE_CLICKS && !burst.counted) {
            burst.counted = true;
            if (s >= 0) tallies[s][names.rage] += 1;
            if (t) t[names.rage] += 1;
          }

          const link = el.closest("a[href]");
          if (link && !own(link)) {
            const href = (authorHref(link) ?? "").slice(0, HREF_MAX);
            if (href) {
              let l = links.get(href);
              if (!l && links.size < MAX_LINKS_KEPT) {
                l = { href, s: Math.max(0, s), n: 0, out: leavesDocument(href, doc.URL) };
                links.set(href, l);
              }
              if (l) l.n += 1;
            }
          }

          let interactive = el.closest(INTERACTIVE) !== null;
          if (!interactive) {
            try {
              interactive = view.getComputedStyle(el).cursor === "pointer";
            } catch {
              interactive = false;
            }
          }
          if (!interactive) watchDead(el, s, t, press);
        };

        // A finger's gestures, from touch events: a native scroll cancels the
        // pointer events under it, and these go on arriving. Passive, so the
        // page scrolls as it would with nobody listening.
        let finger: { x0: number; y0: number; x: number; y: number; sampled: { x: number; y: number } | null; long: number | undefined } | null = null;
        let pinch: { d0: number; counted: boolean } | null = null;
        const spread = (e: TouchEvent) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        const endFinger = () => {
          if (finger) window.clearTimeout(finger.long);
          finger = null;
        };
        const onTouchStart = (e: TouchEvent) => {
          if (!visible()) return;
          if (e.touches.length === 1) {
            const { clientX: x, clientY: y } = e.touches[0];
            endFinger();
            const mine = { x0: x, y0: y, x, y, sampled: null, long: undefined as number | undefined };
            mine.long = window.setTimeout(() => {
              if (finger !== mine || Math.hypot(mine.x - mine.x0, mine.y - mine.y0) > CLICK_SLOP_PX) return;
              const at = placeAt(mine.x0, mine.y0);
              if (at) tallies[at.s].longPresses += 1;
            }, LONG_PRESS_MS);
            finger = mine;
            pinch = null;
          } else if (e.touches.length === 2) {
            endFinger();
            pinch = { d0: Math.max(1, spread(e)), counted: false };
          }
        };
        const onTouchMove = (e: TouchEvent) => {
          if (finger && e.touches.length === 1) {
            finger.x = e.touches[0].clientX;
            finger.y = e.touches[0].clientY;
          } else if (pinch && e.touches.length === 2 && !pinch.counted && Math.abs(spread(e) / pinch.d0 - 1) >= PINCH_SHARE) {
            pinch.counted = true;
            const at = placeAt((e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2);
            if (at) tallies[at.s].pinches += 1;
          }
        };
        const onTouchEnd = (e: TouchEvent) => {
          if (e.touches.length > 0) return;
          const f = finger;
          endFinger();
          pinch = null;
          if (!f || e.type === "touchcancel" || !visible()) return;
          const dx = f.x - f.x0;
          const dy = f.y - f.y0;
          if (Math.hypot(dx, dy) < SWIPE_PX) return;
          const at = placeAt(f.x0, f.y0);
          if (!at) return;
          tallies[at.s].swipes += 1;
          if (Math.abs(dx) > Math.abs(dy)) tallies[at.s].sideSwipes += 1;
        };

        const onCopy = () => {
          if (!visible()) return;
          const anchor = doc.getSelection()?.anchorNode ?? null;
          const s = sectionOf(anchor);
          if (s >= 0) tallies[s].copies += 1;
        };

        /** Where a finger is down and moved since the last look: where fingers moved. */
        const fingerMoves = () => {
          const f = finger;
          if (!f || !clock.counting() || !visible()) return;
          const was = f.sampled;
          f.sampled = { x: f.x, y: f.y };
          if (!was || (was.x === f.x && was.y === f.y)) return;
          const at = placeAt(f.x, f.y);
          if (at) add(tallies[at.s].touchHeat, at.cell, HEAT_MS);
        };

        const heat = () => {
          fingerMoves();
          const p = pointer;
          if (!p || !p.inside || !p.fine || !attached || !clock.counting() || !visible()) return;
          const at = placeAt(p.x, p.y);
          if (!at) return;
          const s = at.s;
          add(tallies[s].heat, at.cell, HEAT_MS);
          let under: Element | null = null;
          try {
            under = doc.elementFromPoint(p.x, p.y);
          } catch {
            under = null;
          }
          if (under && under !== doc.body && under !== doc.documentElement && !own(under)) {
            const t = targetFor(under, s);
            if (t) t.hoverMs += HEAT_MS;
          }
        };

        doc.addEventListener("pointerdown", onDown, { passive: true });
        doc.addEventListener("pointermove", onMove, { passive: true });
        doc.addEventListener("pointerout", onOut, { passive: true });
        doc.addEventListener("click", onClick, { passive: true });
        doc.addEventListener("copy", onCopy);
        doc.addEventListener("touchstart", onTouchStart, { passive: true });
        doc.addEventListener("touchmove", onTouchMove, { passive: true });
        doc.addEventListener("touchend", onTouchEnd, { passive: true });
        doc.addEventListener("touchcancel", onTouchEnd, { passive: true });
        timers.push(window.setInterval(heat, HEAT_MS));
        stops.push(() => {
          doc.removeEventListener("pointerdown", onDown);
          doc.removeEventListener("pointermove", onMove);
          doc.removeEventListener("pointerout", onOut);
          doc.removeEventListener("click", onClick);
          doc.removeEventListener("copy", onCopy);
          doc.removeEventListener("touchstart", onTouchStart);
          doc.removeEventListener("touchmove", onTouchMove);
          doc.removeEventListener("touchend", onTouchEnd);
          doc.removeEventListener("touchcancel", onTouchEnd);
          endFinger();
          for (const id of pending.splice(0)) window.clearTimeout(id);
        });
      }

      const mine: Attached = {
        doc,
        scan,
        map,
        deck,
        detach: () => {
          // Whatever the clock ran since the last tick still belongs to this document.
          if (attached === mine) {
            const delta = clock.activeMs() - lastActive;
            if (delta > 0) attribute(Math.min(delta, MAX_TICK_MS));
            lastActive = clock.activeMs();
          }
          for (const id of timers) window.clearInterval(id);
          for (const stop of stops) stop();
          if (attached === mine) attached = null;
        },
      };
      attached = mine;
      return () => mine.detach();
    },

    note(action) {
      if (action === "print") prints += 1;
      else downloads += 1;
    },

    detail() {
      if (!layout) return null;
      // Bring the time up to now, so the last beat carries the last seconds.
      const a = attached;
      if (a) {
        const delta = clock.activeMs() - lastActive;
        if (delta > 0) {
          lastActive = clock.activeMs();
          attribute(Math.min(delta, MAX_TICK_MS));
        }
      }
      const sections = layout.sections.map((s, i) => {
        const t = tallies[i];
        const grids: Partial<Record<GridName, Record<string, number>>> = {};
        for (const g of GRIDS) {
          const cells: Record<string, number> = {};
          for (const [cell, n] of t[g]) if (n > 0) cells[String(cell)] = Math.round(n);
          if (Object.keys(cells).length > 0) grids[g] = cells;
        }
        return {
          kind: s.kind,
          label: s.label,
          words: s.words,
          ...(s.id !== undefined ? { id: s.id } : {}),
          ...(s.slide !== undefined ? { slide: s.slide } : {}),
          ms: Math.round(t.ms),
          reached: t.reached,
          returns: t.returns,
          selections: t.selections,
          folds: t.folds,
          copies: t.copies,
          ...(Object.fromEntries(KINDS.map((k) => [k, t[k]])) as Record<Kind, number>),
          ...grids,
        };
      });
      const both = (t: WireTarget, a: keyof WireTarget, b: keyof WireTarget) => (t[a] as number) + (t[b] as number);
      const ranked = [...targets.values()].sort(
        (x, y) =>
          both(y, "rageClicks", "rageTaps") - both(x, "rageClicks", "rageTaps") ||
          both(y, "deadClicks", "deadTaps") - both(x, "deadClicks", "deadTaps") ||
          both(y, "mouseClicks", "taps") - both(x, "mouseClicks", "taps") ||
          y.hoverMs - x.hoverMs,
      );
      return fitDetail({
        v: DETAIL_VERSION,
        sig: layout.sig,
        layout: layout.layout,
        sections,
        depth,
        entry,
        exit,
        device,
        input,
        observed: { ...observed },
        interruptions: clock.interruptions(),
        idles: clock.idles(),
        prints,
        downloads,
        targets: ranked.slice(0, TARGETS_SENT).map((t) => ({ ...t, hoverMs: Math.round(t.hoverMs) })),
        links: [...links.values()].sort((x, y) => y.n - x.n).slice(0, LINKS_SENT).map((l) => ({ ...l })),
        media: [...media.values()].slice(0, MEDIA_SENT).map((m) => ({ ...m })),
      });
    },

    stop() {
      if (stopped) return;
      attached?.detach();
      stopped = true;
    },
  };
  return collector;
}

function selectionKey(doc: Document): string {
  const sel = doc.getSelection();
  if (!sel || sel.rangeCount === 0) return "";
  return `${sel.anchorOffset}:${sel.focusOffset}:${sel.isCollapsed ? 1 : 0}:${sel.toString().length}`;
}
