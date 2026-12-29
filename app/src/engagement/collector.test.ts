// SPDX-License-Identifier: Apache-2.0
// The collector splits the reading clock's time across sections and counts what the reader does, touching nothing (SPEC §4 "Engagement").

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEAD_WAIT_MS,
  HEAT_MS,
  LONG_PRESS_MS,
  RAGE_WINDOW_MS,
  SELECTION_SETTLE_MS,
  TICK_MS,
  createCollector,
  type Box,
  type Geometry,
  type ReadingClock,
} from "./collector";
import { HEAT_GRID, MAX_DETAIL_BYTES, cellOf, detailBytes, fitDetail, type EngagementDetail, type WireSection } from "./detail";
import { SAMPLE_MS } from "../viewer/frameWatch";
import type { SectionScan } from "./sections";

/** A clock the test winds by hand: `run(ms)` is the reader reading for that long. */
function fakeClock() {
  const state = { ms: 0, running: true, interruptions: 0, idles: 0 };
  const clock: ReadingClock = {
    activeMs: () => state.ms,
    counting: () => state.running,
    interruptions: () => state.interruptions,
    idles: () => state.idles,
  };
  return { state, clock };
}

/**
 * Sections stacked down a 1000 × 800 viewport, the document `height` tall:
 * `tops` are where each section starts in the document, and `scroll` is how
 * far down the reader is. jsdom draws nothing, so the test is the browser.
 */
function geometry(tops: number[], height: number, scroll: { y: number }) {
  return (scan: SectionScan): Geometry => {
    const boxes: Box[] = scan.sections.map((_, i) => ({
      top: tops[i] - scroll.y,
      bottom: (i + 1 < tops.length ? tops[i + 1] : height) - scroll.y,
      left: 0,
      right: 1000,
    }));
    return { vw: 1000, vh: 800, boxes, bottom: Math.min(1, (scroll.y + 800) / height) };
  };
}

/** A same-origin frame document, as the viewer reads one. `deaf` is WebKit with an untrusted document: listeners are taken and never called. */
function frameDoc(html: string, { deaf = false } = {}): Document {
  const frame = document.createElement("iframe");
  document.body.appendChild(frame);
  const doc = frame.contentDocument!;
  doc.open();
  doc.write(`<!DOCTYPE html><html><body>${html}</body></html>`);
  doc.close();
  const realm = frame.contentWindow as unknown as typeof globalThis;
  Object.defineProperty(realm.Element.prototype, "getClientRects", {
    configurable: true,
    value: () => [{ top: 0, left: 0, width: 10, height: 10 }],
  });
  // Where a selection is drawn, which the sampling watch compares (viewer/frameWatch.ts).
  Object.defineProperty(realm.Range.prototype, "getBoundingClientRect", {
    configurable: true,
    value: () => ({ top: 500, left: 100, width: 80, height: 20, bottom: 520, right: 180, x: 100, y: 500 }),
  });
  if (deaf) {
    const never = () => {};
    Object.defineProperty(doc, "addEventListener", { configurable: true, value: never });
    Object.defineProperty(doc.defaultView!, "addEventListener", { configurable: true, value: never });
  }
  return doc;
}

const ARTICLE = `
  <h2 id="one">One</h2><p id="p1">first part of the text</p>
  <h2 id="two">Two</h2><p id="p2">second part of the text</p><a id="out" href="https://example.com/x">away</a>
  <details id="fold"><summary>More</summary><p>hidden</p></details>
  <h2 id="three">Three</h2><p id="p3">third part</p>`;

/** Section tops for ARTICLE: One 0–400, Two 400–1200, Three 1200–3000. */
const TOPS = [0, 400, 1200];
const HEIGHT = 3000;

function pointerEvent(doc: Document, type: string, x: number, y: number, extra: Record<string, unknown> = {}): Event {
  const view = doc.defaultView as unknown as typeof globalThis;
  const e = new view.MouseEvent(type, { bubbles: true, clientX: x, clientY: y, detail: 1 });
  for (const [k, v] of Object.entries({ pointerType: "mouse", ...extra })) Object.defineProperty(e, k, { value: v });
  return e;
}

function click(doc: Document, el: Element, x = 500, y = 600, detail = 1, pointerType = "mouse") {
  el.dispatchEvent(pointerEvent(doc, "pointerdown", x, y, { pointerType }));
  const view = doc.defaultView as unknown as typeof globalThis;
  el.dispatchEvent(new view.MouseEvent("click", { bubbles: true, cancelable: true, clientX: x, clientY: y, detail }));
}

/** A finger pressing and lifting: the click a touch screen makes of it follows a touch pointerdown. */
const tap = (doc: Document, el: Element, x = 500, y = 600) => click(doc, el, x, y, 1, "touch");

/** A touch event with these fingers down; jsdom has no Touch to build one from. */
function touch(doc: Document, type: string, fingers: [number, number][]) {
  const e = new (doc.defaultView as unknown as typeof globalThis).Event(type, { bubbles: true });
  Object.defineProperty(e, "touches", { value: fingers.map(([clientX, clientY]) => ({ clientX, clientY })) });
  doc.body.dispatchEvent(e);
}

function select(doc: Document, el: Element, from: number, to: number) {
  const range = doc.createRange();
  range.setStart(el.firstChild!, from);
  range.setEnd(el.firstChild!, to);
  const sel = doc.getSelection()!;
  sel.removeAllRanges();
  sel.addRange(range);
  doc.dispatchEvent(new Event("selectionchange"));
}

let scroll: { y: number };

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-18T10:00:00Z"));
  Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  scroll = { y: 0 };
});

afterEach(() => {
  vi.useRealTimers();
  Reflect.deleteProperty(document, "visibilityState");
  document.body.innerHTML = "";
});

function setup(html = ARTICLE, opts: { deaf?: boolean } = {}) {
  const doc = frameDoc(html, opts);
  const { state, clock } = fakeClock();
  const collector = createCollector(clock, { measure: geometry(TOPS, HEIGHT, scroll) });
  const detach = collector.attach(doc);
  // jsdom cannot follow a link; a browser would, after the collector heard the click.
  doc.addEventListener("click", (e) => {
    if ((e.target as Element).closest?.("a")) e.preventDefault();
  });
  /** The reader reads for `ms` while the timers run. */
  const read = (ms: number) => {
    for (let t = 0; t < ms; t += TICK_MS) {
      state.ms += TICK_MS;
      vi.advanceTimersByTime(TICK_MS);
    }
  };
  return { doc, state, collector, detach, read, detail: () => collector.detail() as EngagementDetail };
}

describe("time in each section", () => {
  it("splits the clock's own time by what is on screen, and adds up to it", () => {
    const { read, detail } = setup();
    read(2000); // One 0–400 and half of Two fill the screen: half each
    scroll.y = 1400; // only Three
    read(3000);
    scroll.y = 2600; // the end: Three fills half the screen and nothing is below it
    read(1000);
    const d = detail();
    expect(d.layout).toBe("headings");
    expect(d.sections.map((s) => s.ms)).toEqual([1000, 1000, 4000]);
    expect(d.sections.reduce((n, s) => n + s.ms, 0)).toBe(6000);
  });

  it("attributes nothing while the clock stands still", () => {
    const { state, detail } = setup();
    state.running = false;
    vi.advanceTimersByTime(10 * TICK_MS);
    expect(detail().sections.every((s) => s.ms === 0)).toBe(true);
  });

  it("brings the time up to the moment the detail is asked for", () => {
    const { state, detail } = setup();
    state.ms += 400; // less than a tick: the final beat must still carry it
    expect(detail().sections.reduce((n, s) => n + s.ms, 0)).toBe(400);
  });

  it("marks a section reached once it has been on screen long enough, and only then", () => {
    const { read, detail } = setup();
    read(1000);
    const d = detail();
    // One is wholly on screen; Two half fills the screen; Three never showed.
    expect(d.sections.map((s) => s.reached)).toEqual([1, 1, 0]);
  });

  it("knows where reading began and ended, how deep it went, and what was gone back to", () => {
    const { read, detail } = setup();
    read(1000); // One leads (a tie goes to the first)
    scroll.y = 1400;
    read(1000); // Three
    scroll.y = 0;
    read(1000); // back to One
    const d = detail();
    expect([d.entry, d.exit]).toEqual([0, 0]);
    expect(d.sections.map((s) => s.returns)).toEqual([1, 0, 0]);
    expect(d.depth).toBe(7); // the deepest bottom of the screen was 1400 + 800 of 3000: the seventh tenth
  });
});

describe("clicks", () => {
  it("counts a click in its section and names its target by structure", () => {
    const { doc, detail } = setup();
    click(doc, doc.getElementById("p2")!);
    const d = detail();
    expect(d.sections[1].mouseClicks).toBe(1);
    expect(d.targets[0]).toMatchObject({ d: "p#p2", s: 1, mouseClicks: 1 });
  });

  it("does not count a drag, a key's activation or a click on our own nodes", () => {
    const { doc, detail } = setup(`${ARTICLE}<div data-bshd="peers"><span id="peer">x</span></div>`);
    const p = doc.getElementById("p2")!;
    p.dispatchEvent(pointerEvent(doc, "pointerdown", 100, 100));
    p.dispatchEvent(new (doc.defaultView as unknown as typeof globalThis).MouseEvent("click", { bubbles: true, clientX: 160, clientY: 100, detail: 1 }));
    click(doc, p, 500, 600, 0);
    click(doc, doc.getElementById("peer")!);
    expect(detail().sections.every((s) => s.mouseClicks === 0 && s.taps === 0)).toBe(true);
  });

  it("counts three quick clicks in one place as one rage burst, however long it goes on", () => {
    const { doc, detail } = setup();
    const p = doc.getElementById("p2")!;
    for (let i = 0; i < 5; i++) {
      click(doc, p, 500, 600);
      vi.advanceTimersByTime(100);
    }
    vi.advanceTimersByTime(RAGE_WINDOW_MS + 1);
    for (let i = 0; i < 3; i++) {
      click(doc, p, 510, 605);
      vi.advanceTimersByTime(100);
    }
    expect(detail().sections[1]).toMatchObject({ mouseClicks: 8, rageClicks: 2 });
  });

  it("does not call clicks far apart or slow a rage burst", () => {
    const { doc, detail } = setup();
    const p = doc.getElementById("p2")!;
    click(doc, p, 100, 600);
    click(doc, p, 300, 600);
    click(doc, p, 500, 600);
    for (let i = 0; i < 3; i++) {
      click(doc, p, 700, 600);
      vi.advanceTimersByTime(RAGE_WINDOW_MS + 1);
    }
    expect(detail().sections[1].rageClicks).toBe(0);
  });

  it("calls a click dead when nothing answers it within a second", () => {
    const { doc, detail } = setup();
    click(doc, doc.getElementById("p2")!);
    vi.advanceTimersByTime(DEAD_WAIT_MS - 1);
    expect(detail().sections[1].deadClicks).toBe(0);
    vi.advanceTimersByTime(1);
    const d = detail();
    expect(d.sections[1].deadClicks).toBe(1);
    expect(d.targets[0]).toMatchObject({ d: "p#p2", deadClicks: 1 });
  });

  it("does not call a click dead when the page answers it, or when it was on something to click", async () => {
    const { doc, detail } = setup();
    click(doc, doc.getElementById("p1")!);
    doc.getElementById("p3")!.setAttribute("data-open", "1"); // the document's own script answering
    await Promise.resolve(); // mutation records are delivered as a microtask
    click(doc, doc.getElementById("out")!);
    click(doc, doc.querySelector("summary")!);
    vi.advanceTimersByTime(DEAD_WAIT_MS + 1);
    expect(detail().sections.map((s) => s.deadClicks)).toEqual([0, 0, 0]);
  });

  it("counts a link followed by the address its author wrote, and whether it leaves", () => {
    const { doc, detail } = setup();
    click(doc, doc.getElementById("out")!);
    expect(detail().links).toEqual([{ href: "https://example.com/x", s: 1, n: 1, out: true }]);
  });

  it("counts a copy in the section the selection starts in, and never keeps its words", () => {
    const { doc, detail } = setup();
    select(doc, doc.getElementById("p3")!, 0, 5);
    doc.dispatchEvent(new Event("copy"));
    const d = detail();
    expect(d.sections[2].copies).toBe(1);
    expect(JSON.stringify(d)).not.toContain("third");
  });
});

describe("clicks and taps, each its own", () => {
  // Two's box is 0–1000 across and 400–1200 down: (500, 600) is its column 4, row 2.
  const TWO_AT_500_600 = cellOf({ top: 400, bottom: 1200, left: 0, right: 1000 }, 500, 600);

  it("counts a mouse's click only as a click, and a finger's tap only as a tap, each on its own grid", () => {
    const { doc, detail } = setup();
    click(doc, doc.getElementById("p2")!);
    tap(doc, doc.getElementById("p2")!, 100, 1100);
    const two = detail().sections[1];
    expect(TWO_AT_500_600).toBe(2 * HEAT_GRID + 4);
    expect([two.mouseClicks, two.taps]).toEqual([1, 1]);
    expect(two.clickHeat).toEqual({ [TWO_AT_500_600]: 1 });
    expect(two.tapHeat).toEqual({ [cellOf({ top: 400, bottom: 1200, left: 0, right: 1000 }, 100, 1100)]: 1 });
    expect(detail().targets[0]).toMatchObject({ d: "p#p2", mouseClicks: 1, taps: 1 });
  });

  it("counts a pen as a mouse", () => {
    const { doc, detail } = setup();
    click(doc, doc.getElementById("p2")!, 500, 600, 1, "pen");
    expect(detail().sections[1]).toMatchObject({ mouseClicks: 1, taps: 0 });
  });

  it("counts a click nothing pressed before by the reader's main pointer", () => {
    const doc = frameDoc(ARTICLE);
    const { clock } = fakeClock();
    const phone = { innerWidth: 390, matchMedia: () => ({ matches: true }), document } as unknown as Window;
    const collector = createCollector(clock, { measure: geometry(TOPS, HEIGHT, scroll), host: phone });
    collector.attach(doc);
    const view = doc.defaultView as unknown as typeof globalThis;
    doc.getElementById("p2")!.dispatchEvent(new view.MouseEvent("click", { bubbles: true, clientX: 500, clientY: 600, detail: 1 }));
    expect(collector.detail()!.sections[1]).toMatchObject({ taps: 1, mouseClicks: 0 });
  });

  it("calls three quick taps in one place a rage tap and never a rage click, and a click among taps breaks no burst of either", () => {
    const { doc, detail } = setup();
    const p = doc.getElementById("p2")!;
    for (let i = 0; i < 3; i++) {
      tap(doc, p);
      vi.advanceTimersByTime(100);
    }
    expect(detail().sections[1]).toMatchObject({ taps: 3, rageTaps: 1, rageClicks: 0, mouseClicks: 0 });
    vi.advanceTimersByTime(RAGE_WINDOW_MS + 1);
    tap(doc, p);
    click(doc, p);
    tap(doc, p);
    click(doc, p);
    expect(detail().sections[1]).toMatchObject({ rageTaps: 1, rageClicks: 0 });
  });

  it("calls a tap nothing answers a dead tap", () => {
    const { doc, detail } = setup();
    tap(doc, doc.getElementById("p2")!);
    vi.advanceTimersByTime(DEAD_WAIT_MS);
    expect(detail().sections[1]).toMatchObject({ deadTaps: 1, deadClicks: 0 });
    expect(detail().targets[0]).toMatchObject({ deadTaps: 1, deadClicks: 0 });
  });
});

describe("a finger's gestures", () => {
  it("counts a swipe in the section it started in, and a sideways one as sideways too", () => {
    const { doc, detail } = setup();
    touch(doc, "touchstart", [[500, 600]]);
    touch(doc, "touchmove", [[420, 610]]);
    touch(doc, "touchend", []);
    touch(doc, "touchstart", [[500, 100]]);
    touch(doc, "touchmove", [[505, 300]]);
    touch(doc, "touchend", []);
    touch(doc, "touchstart", [[500, 600]]);
    touch(doc, "touchmove", [[510, 610]]); // too short to be a swipe
    touch(doc, "touchend", []);
    const d = detail();
    expect([d.sections[0].swipes, d.sections[0].sideSwipes]).toEqual([1, 0]);
    expect([d.sections[1].swipes, d.sections[1].sideSwipes]).toEqual([1, 1]);
  });

  it("counts a pinch once, however long the fingers go on", () => {
    const { doc, detail } = setup();
    touch(doc, "touchstart", [[400, 600], [500, 600]]);
    touch(doc, "touchmove", [[390, 600], [510, 600]]); // 120: a fifth wider
    touch(doc, "touchmove", [[300, 600], [600, 600]]);
    touch(doc, "touchend", []);
    touch(doc, "touchstart", [[400, 600], [500, 600]]);
    touch(doc, "touchmove", [[395, 600], [505, 600]]); // 110: not enough
    touch(doc, "touchend", []);
    expect(detail().sections[1].pinches).toBe(1);
    expect(detail().sections[1].swipes).toBe(0);
  });

  it("counts a finger held still for half a second as a long press, and not one that moved or lifted", () => {
    const { doc, detail } = setup();
    touch(doc, "touchstart", [[500, 600]]);
    vi.advanceTimersByTime(LONG_PRESS_MS);
    touch(doc, "touchend", []);
    touch(doc, "touchstart", [[500, 600]]);
    touch(doc, "touchmove", [[500, 640]]);
    vi.advanceTimersByTime(LONG_PRESS_MS);
    touch(doc, "touchend", []);
    touch(doc, "touchstart", [[500, 600]]);
    vi.advanceTimersByTime(LONG_PRESS_MS - 1);
    touch(doc, "touchend", []);
    vi.advanceTimersByTime(1);
    expect(detail().sections[1].longPresses).toBe(1);
  });

  it("keeps where a finger moved on its own grid, and never as where a mouse rested", () => {
    const { doc, state, detail } = setup();
    touch(doc, "touchstart", [[500, 600]]);
    state.ms += HEAT_MS;
    vi.advanceTimersByTime(HEAT_MS); // down, not moved yet
    touch(doc, "touchmove", [[500, 650]]);
    vi.advanceTimersByTime(HEAT_MS);
    vi.advanceTimersByTime(HEAT_MS); // still, so nothing
    touch(doc, "touchend", []);
    const two = detail().sections[1];
    expect(two.touchHeat).toEqual({ [cellOf({ top: 400, bottom: 1200, left: 0, right: 1000 }, 500, 650)]: HEAT_MS });
    expect(two.heat).toBeUndefined();
  });

  it("hears nothing of a finger from a document that delivers no events", () => {
    const { doc, detail } = setup(ARTICLE, { deaf: true });
    tap(doc, doc.getElementById("p2")!);
    touch(doc, "touchstart", [[500, 600]]);
    touch(doc, "touchmove", [[300, 600]]);
    touch(doc, "touchend", []);
    vi.advanceTimersByTime(DEAD_WAIT_MS);
    const two = detail().sections[1];
    expect([two.taps, two.swipes, two.tapHeat]).toEqual([0, 0, undefined]);
  });
});

describe("selections", () => {
  it("counts a settled selection once, in its section, by its length and never its words", () => {
    const { doc, detail } = setup();
    select(doc, doc.getElementById("p2")!, 0, 6);
    vi.advanceTimersByTime(SELECTION_SETTLE_MS);
    doc.dispatchEvent(new Event("selectionchange")); // the same range again
    vi.advanceTimersByTime(SELECTION_SETTLE_MS);
    select(doc, doc.getElementById("p2")!, 0, 2); // too short to be meant
    vi.advanceTimersByTime(SELECTION_SETTLE_MS);
    const d = detail();
    expect(d.sections.map((s) => s.selections)).toEqual([0, 1, 0]);
    expect(JSON.stringify(d)).not.toContain("second");
  });
});

describe("a document that delivers no events (WebKit, untrusted)", () => {
  it("still measures time and selections, says it heard no pointer, and invents no clicks", () => {
    const { doc, read, detail } = setup(ARTICLE, { deaf: true });
    read(1000);
    click(doc, doc.getElementById("p2")!);
    select(doc, doc.getElementById("p2")!, 0, 6);
    vi.advanceTimersByTime(SAMPLE_MS + SELECTION_SETTLE_MS);
    const d = detail();
    expect(d.observed).toEqual({ pointer: false, copy: false });
    expect(d.sections.reduce((n, s) => n + s.mouseClicks + s.taps, 0)).toBe(0);
    expect(d.sections[1].selections).toBe(1);
    expect(d.sections.reduce((n, s) => n + s.ms, 0)).toBe(1000);
  });

  it("says it heard them where it could", () => {
    expect(setup().detail().observed).toEqual({ pointer: true, copy: true });
  });
});

describe("folds and media", () => {
  it("counts a fold opened, in its section", () => {
    const { doc, read, detail } = setup();
    (doc.getElementById("fold") as HTMLDetailsElement).open = true;
    read(1000);
    expect(detail().sections[1].folds).toBe(1);
  });

  it("counts a film's plays, the seconds it played while read, and its end", () => {
    const { doc, state, read, detail } = setup(`${ARTICLE}<video id="film" src="clips/launch%20film.mp4"></video>`);
    const film = doc.getElementById("film") as HTMLVideoElement;
    const play = { paused: true, time: 0, ended: false };
    Object.defineProperty(film, "paused", { get: () => play.paused });
    Object.defineProperty(film, "currentTime", { get: () => play.time });
    Object.defineProperty(film, "ended", { get: () => play.ended });
    read(1000);
    play.paused = false;
    read(1000); // a play
    play.time = 1;
    read(1000);
    play.time = 2;
    read(1000);
    state.running = false; // the reader went idle: no seconds while nobody reads
    play.time = 3;
    vi.advanceTimersByTime(TICK_MS);
    state.running = true;
    play.ended = true;
    play.paused = true;
    read(1000);
    expect(detail().media).toEqual([{ key: "video#film", label: "film", kind: "video", s: 2, plays: 1, ms: 2000, ended: 1 }]);
  });
});

describe("pointer heat", () => {
  it("keeps where a mouse rests, by cell of its section, and the element under it", () => {
    const { doc, detail } = setup();
    doc.elementFromPoint = () => doc.getElementById("p2");
    doc.dispatchEvent(pointerEvent(doc, "pointermove", 500, 600));
    vi.advanceTimersByTime(4 * HEAT_MS);
    const d = detail();
    // Two runs 400–1200: y 600 is a quarter down, row 2; x 500 of 1000 is column 4.
    expect(d.sections[1].heat).toEqual({ [String(2 * HEAT_GRID + 4)]: 4 * HEAT_MS });
    expect(d.targets[0]).toMatchObject({ d: "p#p2", s: 1, hoverMs: 4 * HEAT_MS });
  });

  it("keeps nothing for a finger, a pointer gone from the page, or a stopped clock", () => {
    const { doc, state, detail } = setup();
    doc.elementFromPoint = () => doc.getElementById("p2");
    doc.dispatchEvent(pointerEvent(doc, "pointermove", 500, 600, { pointerType: "touch" }));
    vi.advanceTimersByTime(4 * HEAT_MS);
    doc.dispatchEvent(pointerEvent(doc, "pointermove", 500, 600));
    doc.dispatchEvent(pointerEvent(doc, "pointerout", 500, 600, { relatedTarget: null }));
    vi.advanceTimersByTime(4 * HEAT_MS);
    doc.dispatchEvent(pointerEvent(doc, "pointermove", 500, 600));
    state.running = false;
    vi.advanceTimersByTime(4 * HEAT_MS);
    expect(detail().sections.every((s) => s.heat === undefined)).toBe(true);
  });
});

describe("decks", () => {
  const DECK = `
    <section class="slide"><h2>A</h2></section>
    <section class="slide"><h2>B</h2></section>
    <section class="slide"><h2>C</h2></section>`;

  it("on a paged deck, gives each second to the slide shown, and measures depth by slide", () => {
    const doc = frameDoc(DECK);
    const { state, clock } = fakeClock();
    const collector = createCollector(clock, { measure: geometry([0, 800, 1600], 2400, scroll) });
    let shown = 0;
    collector.attach(doc, { paged: () => true, locate: () => shown });
    state.ms += TICK_MS;
    vi.advanceTimersByTime(TICK_MS);
    shown = 2;
    state.ms += 2 * TICK_MS;
    vi.advanceTimersByTime(2 * TICK_MS);
    shown = 0;
    state.ms += TICK_MS;
    vi.advanceTimersByTime(TICK_MS);
    const d = collector.detail()!;
    expect(d.layout).toBe("slides");
    expect(d.sections.map((s) => s.ms)).toEqual([2000, 0, 2000]);
    expect(d.depth).toBe(10);
    expect(d.sections[0].returns).toBe(1); // a slide gone back to
  });
});

describe("a document that loads again", () => {
  it("keeps counting where the new layout matches the first, and only there", () => {
    const { state, collector } = (() => {
      const doc = frameDoc(ARTICLE);
      const fake = fakeClock();
      const c = createCollector(fake.clock, { measure: geometry(TOPS, HEIGHT, scroll) });
      c.attach(doc);
      return { ...fake, collector: c };
    })();
    state.ms += TICK_MS;
    vi.advanceTimersByTime(TICK_MS);
    // Trusted now, its script renamed the first heading.
    const again = frameDoc(ARTICLE.replace(">One<", ">Uno<"));
    collector.attach(again);
    scroll.y = 0;
    state.ms += TICK_MS;
    vi.advanceTimersByTime(TICK_MS);
    const d = collector.detail()!;
    expect(d.sections.map((s) => s.label)).toEqual(["One", "Two", "Three"]);
    // The first second went half and half; the second only to Two, which matched.
    expect(d.sections.map((s) => s.ms)).toEqual([500, 1000, 0]);
  });
});

describe("the viewer's own actions", () => {
  it("counts prints and downloads", () => {
    const { collector, detail } = setup();
    collector.note("print");
    collector.note("download");
    collector.note("download");
    expect(detail()).toMatchObject({ prints: 1, downloads: 2 });
  });
});

describe("it never touches the document", () => {
  it("makes no mutation while it measures, counts and stops", async () => {
    const doc = frameDoc(`${ARTICLE}<video id="film"></video>`);
    const view = doc.defaultView as unknown as typeof globalThis;
    const records: MutationRecord[] = [];
    const observer = new view.MutationObserver((r) => records.push(...r));
    observer.observe(doc, { subtree: true, childList: true, attributes: true, characterData: true });
    const { state, clock } = fakeClock();
    const collector = createCollector(clock, { measure: geometry(TOPS, HEIGHT, scroll) });
    const detach = collector.attach(doc);
    doc.elementFromPoint = () => doc.getElementById("p1");
    for (let i = 0; i < 3; i++) {
      state.ms += TICK_MS;
      doc.dispatchEvent(pointerEvent(doc, "pointermove", 200, 200));
      click(doc, doc.getElementById("p1")!, 200, 200);
      tap(doc, doc.getElementById("p1")!, 200, 200);
      touch(doc, "touchstart", [[200, 200]]);
      touch(doc, "touchmove", [[200, 300]]);
      vi.advanceTimersByTime(LONG_PRESS_MS);
      touch(doc, "touchend", []);
      touch(doc, "touchstart", [[200, 200], [300, 200]]);
      touch(doc, "touchmove", [[150, 200], [350, 200]]);
      touch(doc, "touchend", []);
      vi.advanceTimersByTime(TICK_MS);
    }
    select(doc, doc.getElementById("p1")!, 0, 5);
    vi.advanceTimersByTime(DEAD_WAIT_MS + SELECTION_SETTLE_MS);
    collector.note("print");
    collector.detail();
    detach();
    collector.stop();
    await Promise.resolve();
    observer.disconnect();
    expect(records).toEqual([]);
  });
});

describe("fitting a beacon", () => {
  const grid = Object.fromEntries(Array.from({ length: 64 }, (_, i) => [String(i), 123456]));
  const wire = (extra: Partial<WireSection> = {}): WireSection => ({
    kind: "heading",
    label: "L".repeat(80),
    words: 1,
    ms: 1,
    reached: 1,
    returns: 0,
    selections: 0,
    folds: 0,
    copies: 0,
    mouseClicks: 0,
    rageClicks: 0,
    deadClicks: 0,
    taps: 0,
    rageTaps: 0,
    deadTaps: 0,
    swipes: 0,
    sideSwipes: 0,
    pinches: 0,
    longPresses: 0,
    ...extra,
  });

  it("drops where fingers moved first, then where the mouse rested, and keeps where presses landed while it can", () => {
    const sections = Array.from({ length: 20 }, () => wire({ heat: grid, clickHeat: grid, tapHeat: grid, touchHeat: grid }));
    const fitted = fitDetail({ ...big(), sections })!;
    expect(detailBytes({ ...big(), sections })).toBeGreaterThan(MAX_DETAIL_BYTES);
    expect(detailBytes(fitted)).toBeLessThanOrEqual(MAX_DETAIL_BYTES);
    const kept = (k: keyof WireSection) => fitted.sections.every((s) => s[k] !== undefined);
    expect([kept("touchHeat"), kept("heat"), kept("tapHeat"), kept("clickHeat")]).toEqual([false, false, true, true]);
  });

  const big = (): EngagementDetail => ({
      v: 1,
      sig: "x",
      layout: "headings",
      sections: Array.from({ length: 100 }, () => wire({ heat: grid })),
      depth: 10,
      entry: 0,
      exit: 0,
      device: "desktop",
      input: "mouse",
      observed: { pointer: true, copy: true },
      interruptions: 0,
      idles: 0,
      prints: 0,
      downloads: 0,
      targets: [],
      links: [],
      media: [],
    });

  it("drops the grids first, and stays under the cap", () => {
    expect(detailBytes(big())).toBeGreaterThan(MAX_DETAIL_BYTES);
    const fitted = fitDetail(big())!;
    expect(detailBytes(fitted)).toBeLessThanOrEqual(MAX_DETAIL_BYTES);
    expect(fitted.sections.every((s) => s.heat === undefined)).toBe(true);
    expect(fitted.sections[0].label).toHaveLength(80);
  });
});
