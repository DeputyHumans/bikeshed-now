// SPDX-License-Identifier: Apache-2.0
// Slide detection against the shapes real decks actually ship (SPEC §6d).

import { describe, expect, it } from "vitest";

import {
  activeIndex,
  isLetterboxed,
  isPaged,
  isShown,
  isStacked,
  scanSlides,
  shownIndex,
  slideOf,
  slideOfPeer,
  slideTitle,
  contentBox,
  deckShape,
} from "./deck";

/**
 * Every fixture here is SYNTHESISED to carry one structural pattern found in
 * the wild. None of them contains borrowed content, and that is deliberate:
 * the thing under test is the shape of the markup, so the shape is all a
 * fixture needs to have.
 */
function parse(html: string): Document {
  return new DOMParser().parseFromString(html, "text/html");
}

function titles(doc: Document): string[] {
  const scan = scanSlides(doc);
  return scan.kind === "slides" ? scan.slides.map((s) => s.title) : [];
}

describe("scanSlides", () => {
  it("keeps the words either side of a line break in a heading apart", () => {
    // `textContent` has nothing for a <br>, so a heading set on two lines read
    // as one run-together word in the rail, the overview and their labels. The
    // second slide already has a space before its break, and the fourth breaks
    // across source lines: a title holds single spaces whichever way it arrives.
    const doc = parse(`<body><main class="deck">
      <section class="slide"><h2>Costs keep<br>climbing</h2></section>
      <section class="slide"><h2>Plain words. <br>Spaced already.</h2></section>
      <section class="slide"><h2><em>Nested<br></em>break</h2></section>
      <section class="slide"><h2>Across
        source<br />
        lines</h2></section>
    </main></body>`);

    expect(titles(doc)).toEqual([
      "Costs keep climbing",
      "Plain words. Spaced already.",
      "Nested break",
      "Across source lines",
    ]);
  });

  it("adds no space where a heading's word only crosses an element", () => {
    // Only a <br> separates words. An inline element can sit inside one word,
    // and <wbr> says outright that the word carries on.
    const doc = parse(`<body><main class="deck">
      <section class="slide"><h2>Bike<em>shed</em> now</h2></section>
      <section class="slide"><h2>Long<wbr>word</h2></section>
    </main></body>`);

    expect(titles(doc)).toEqual(["Bikeshed now", "Longword"]);
  });

  it("finds slides that carry no id at all", () => {
    // The single most common shape, and the one `body > section[id]` missed
    // entirely. Note the trailing and doubled spaces in the class attribute:
    // they are copied from real output and are why matching is by token.
    const doc = parse(`<body><main class="deck">
      <section class="slide slide--cover" data-n="1" aria-label="Slide 1"><h1>Opening</h1></section>
      <section class="slide " data-n="2" aria-label="Slide 2"><h2>Middle</h2></section>
      <section class="slide  slide--noted" data-n="3" aria-label="Slide 3"><h2>Closing</h2></section>
    </main></body>`);

    expect(titles(doc)).toEqual(["Opening", "Middle", "Closing"]);
  });

  it("does not let aria-label pass itself off as a title", () => {
    // Negative control for the rule above: strip the headings and the labels
    // are all that is left. "Slide 2" is an index, not a name.
    const doc = parse(`<body><main class="deck">
      <section class="slide" aria-label="Slide 1"><h2>Real heading</h2><p>a</p></section>
      <section class="slide" aria-label="Slide 2"><h2>Another heading</h2><p>b</p></section>
    </main></body>`);

    expect(titles(doc)).toEqual(["Real heading", "Another heading"]);

    // With no heading to fall back on, the id is a better name than the label
    // — and this is the assertion that actually pins the guard, because a
    // fixture with no id agrees with the buggy behaviour by coincidence.
    const labelled = parse(
      `<section id="closing-thoughts" aria-label="Slide 4"><p>no heading</p></section>`,
    ).querySelector("section")!;
    expect(slideTitle(labelled, 3)).toBe("closing thoughts");

    // Only when there is nothing else at all does it number the slide.
    const bare = parse(`<section><p>no heading</p></section>`).querySelector("section")!;
    expect(slideTitle(bare, 3)).toBe("Slide 4");
  });

  it("reaches slides wrapped in foreign content, and scrolls the wrapper", () => {
    const doc = parse(`<body><div>
      <svg data-marpit-svg><foreignObject><section id="1"><h2>One</h2></section></foreignObject></svg>
      <svg data-marpit-svg><foreignObject><section id="2"><h2>Two</h2></section></foreignObject></svg>
    </div></body>`);

    const scan = scanSlides(doc);
    expect(scan.kind).toBe("slides");
    if (scan.kind !== "slides") return;
    expect(scan.slides.map((s) => s.title)).toEqual(["One", "Two"]);
    // The section is six levels down and inside foreign content; scrolling it
    // is unreliable, so `outer` has to be the svg.
    expect(scan.slides[0].el.tagName.toLowerCase()).toBe("section");
    expect(scan.slides[0].outer.tagName.toLowerCase()).toBe("svg");
  });

  it("keeps a cover slide that lacks the data-title its siblings have", () => {
    // Matching `section[data-title]` alone returns 3 of 4 here and renumbers
    // every slide after the cover.
    const doc = parse(`<body><main>
      <section class="section cover" id="s-cover"><h1>Cover</h1></section>
      <section class="section" id="s-one" data-title="01 · First"><h2>h</h2></section>
      <section class="section" id="s-two" data-title="02 · Second"><h2>h</h2></section>
      <section class="section" id="s-three" data-title="03 · Third"><h2>h</h2></section>
    </main></body>`);

    expect(titles(doc)).toEqual(["Cover", "01 · First", "02 · Second", "03 · Third"]);
  });

  it("orders by the document, never by an id that looks like an index", () => {
    // Real ids from a real deck: non-monotonic, and reading an index out of
    // them would scramble the rail.
    const doc = parse(`<body><main>
      <section class="section" id="s-0"><h2>First</h2></section>
      <section class="section" id="s-4"><h2>Second</h2></section>
      <section class="section" id="s-11"><h2>Third</h2></section>
      <section class="section" id="s-2"><h2>Fourth</h2></section>
    </main></body>`);

    expect(titles(doc)).toEqual(["First", "Second", "Third", "Fourth"]);
  });

  it("survives ids that are not valid selectors", () => {
    // `#1` throws in querySelector. Nothing may build a selector from an id.
    const doc = parse(`<body><main>
      <section class="s" id="1"><h2>One</h2></section>
      <section class="s" id="2"><h2>Two</h2></section>
      <section class="s" id="3"><h2>Three</h2></section>
    </main></body>`);

    expect(() => scanSlides(doc)).not.toThrow();
    expect(titles(doc)).toEqual(["One", "Two", "Three"]);
  });

  it("finds the sections of the in-repo tour, which the old selector could not", () => {
    // The tour nests its sections inside `div.deck`, so `body > section[id]`
    // matched zero of them and the rail never appeared for the one sample
    // built to be navigated.
    const doc = parse(`<body>
      <nav id="dot-nav"></nav>
      <div class="deck">
        <section id="s1-what" class="reveal"><h2>What</h2></section>
        <section id="s2-name" class="reveal"><h2>Name</h2></section>
        <section id="s3-loop" class="reveal"><h2>Loop</h2></section>
      </div></body>`);

    expect(doc.querySelectorAll("body > section[id]")).toHaveLength(0);
    expect(titles(doc)).toEqual(["What", "Name", "Loop"]);
  });

  it("says script-required, not none, for a deck that builds itself", () => {
    // The container ships empty and there is no <noscript>. Reporting "not a
    // deck" here is how a reader ends up on a blank page with no explanation.
    const doc = parse(
      `<body><div id="slides-container"></div><script>buildSlides()</script></body>`,
    );

    expect(scanSlides(doc).kind).toBe("script-required");
  });

  it("does not call an empty container script-required when there is no script", () => {
    const doc = parse(`<body><div id="slides-container"></div><p>Nothing here.</p></body>`);

    expect(scanSlides(doc).kind).toBe("none");
  });

  it("ignores a carousel, which is also a sibling run of .slide", () => {
    const doc = parse(`<body><article><h1>A post</h1>
      <div class="carousel">
        <div class="slide"><img src="a.png"></div>
        <div class="slide"><img src="b.png"></div>
        <div class="slide"><img src="c.png"></div>
      </div>
      <p>Body text.</p></article></body>`);

    expect(scanSlides(doc).kind).toBe("none");
  });

  it("ignores prose whose sections are not a sibling run", () => {
    // Three sections sharing a class, each wrapped in its own container. They
    // satisfy every count threshold and fail the only test that matters:
    // slides sit beside each other.
    const doc = parse(`<body><main>
      <div class="row"><section class="part" id="a"><h2>A</h2></section></div>
      <div class="row"><section class="part" id="b"><h2>B</h2></section></div>
      <div class="row"><section class="part" id="c"><h2>C</h2></section></div>
    </main></body>`);

    expect(doc.querySelectorAll("section.part")).toHaveLength(3);
    expect(scanSlides(doc).kind).toBe("none");
  });

  it("returns none for an empty or missing document", () => {
    expect(scanSlides(null).kind).toBe("none");
    expect(scanSlides(parse(`<body><p>Just a paragraph.</p></body>`)).kind).toBe("none");
  });
});

describe("scanSlides across realms", () => {
  /**
   * The document being scanned comes from the iframe, so its elements are
   * built by another realm's constructors and `instanceof HTMLElement` is
   * false for every one of them. Worse, nothing guarantees the constructor is
   * a global at all — run this module where it is not and an `instanceof`
   * throws outright, which is how this was found: scanning two real decks
   * outside a browser raised "HTMLElement is not defined".
   *
   * Removing the global is the only construction that reproduces it here.
   * A `DOMParser` fixture and a jsdom iframe both share this realm's
   * constructors, so neither one can.
   */
  it("leans on no constructor the document's realm might not have", () => {
    const doc = parse(`<body><main>
      <section class="section cover" id="s-cover"><h1>Cover</h1></section>
      <section class="section" id="s-one" data-title="01 · First"><h2>heading</h2></section>
      <section class="section" id="s-two" data-title="02 · Second"><h2>heading</h2></section>
    </main></body>`);

    const realm = globalThis as { HTMLElement?: unknown };
    const saved = realm.HTMLElement;
    delete realm.HTMLElement;
    try {
      expect(() => scanSlides(doc)).not.toThrow();
      expect(titles(doc)).toEqual(["Cover", "01 · First", "02 · Second"]);
    } finally {
      realm.HTMLElement = saved;
    }
  });
});

describe("slideOf", () => {
  const doc = parse(`<main>
    <section class="slide"><h2>One</h2><p id="p1">First words.</p></section>
    <section class="slide"><h2>Two</h2><p>Second <em id="deep">words</em>.</p></section>
    <section class="slide"><h2>Three</h2></section>
  </main><footer id="after">Not a slide.</footer>`);
  const scan = scanSlides(doc);
  const slides = scan.kind === "slides" ? scan.slides : [];

  it("names the slide that holds a node, however deep, including the slide itself", () => {
    expect(slides).toHaveLength(3);
    expect(slideOf(slides, doc.getElementById("p1"))).toBe(0);
    expect(slideOf(slides, doc.getElementById("deep")!.firstChild)).toBe(1);
    expect(slideOf(slides, slides[2].el)).toBe(2);
  });

  it("is -1 for a node on no slide, and for no node", () => {
    expect(slideOf(slides, doc.getElementById("after"))).toBe(-1);
    expect(slideOf(slides, null)).toBe(-1);
    expect(slideOf([], doc.getElementById("p1"))).toBe(-1);
  });
});

describe("slideOfPeer", () => {
  const doc = parse(`<header id="top">Before the deck.</header><main>
    <section class="slide" id="one"><h2>One</h2><p id="p1">First words.</p></section>
    <section class="slide"><h2>Two</h2><p>Second <em id="deep">words</em>.</p></section>
    <section class="slide"><h2>Three</h2></section>
  </main><footer id="after">Not a slide.</footer>`);
  const scan = scanSlides(doc);
  const slides = scan.kind === "slides" ? scan.slides : [];

  it("is the slide they share when this document has it, before their place", () => {
    expect(slideOfPeer({ slide: 2, place: { a: "p1", at: 0 } }, slides, doc)).toBe(2);
    expect(slideOfPeer({ slide: 0 }, slides, doc)).toBe(0);
  });

  it("is the slide holding their place otherwise: the id above the top of their screen, then the one below", () => {
    expect(slideOfPeer({ place: { a: "deep", at: 0.5 } }, slides, doc)).toBe(1);
    expect(slideOfPeer({ slide: 7, place: { a: "p1", at: 0 } }, slides, doc)).toBe(0);
    expect(slideOfPeer({ place: { a: "top", b: "deep", at: 0.9 } }, slides, doc)).toBe(1);
    expect(slideOfPeer({ place: { b: "one", at: 0.2 } }, slides, doc)).toBe(0);
  });

  it("is -1 when the record says neither, or names nothing on a slide", () => {
    expect(slideOfPeer({}, slides, doc)).toBe(-1);
    expect(slideOfPeer({ slide: 3 }, slides, doc)).toBe(-1);
    expect(slideOfPeer({ slide: 1.5 }, slides, doc)).toBe(-1);
    expect(slideOfPeer({ place: { a: "after", at: 0 } }, slides, doc)).toBe(-1);
    expect(slideOfPeer({ place: { a: "gone", at: 0 } }, slides, doc)).toBe(-1);
    expect(slideOfPeer({ place: { a: "p1", at: 0 } }, slides, null)).toBe(-1);
  });
});

describe("activeIndex", () => {
  it("picks the slide nearest the top edge, above or below it", () => {
    expect(activeIndex([-900, -40, 820, 1680])).toBe(1);
    expect(activeIndex([0, 800])).toBe(0);
    expect(activeIndex([-1200, -1100, -12])).toBe(2);
  });

  it("is 0 when there is nothing to choose between", () => {
    expect(activeIndex([])).toBe(0);
  });
});

describe("isPaged", () => {
  it("pages a deck whose slides are about one viewport tall", () => {
    expect(isPaged([800, 800, 800, 800], 800)).toBe(true);
    // Slightly over the viewport still counts: a deck sized in vh lands a few
    // pixels out once a scrollbar appears.
    expect(isPaged([860, 860], 800)).toBe(true);
  });

  it("does not hijack the arrow keys on long-form sections", () => {
    // The negative control that matters: paging here would trap the reader
    // inside a section they can no longer scroll through.
    expect(isPaged([4200, 3800, 5100], 800)).toBe(false);
  });

  it("does not page a document of short sections either", () => {
    // Prose with a sidebar nav is also a sibling run of sections, and its
    // sections FIT the viewport — which is why fitting cannot be the test.
    expect(isPaged([180, 240, 320, 150, 400], 800)).toBe(false);
  });

  it("wants most slides slide-shaped, not just some", () => {
    expect(isPaged([800, 800, 780, 90, 120], 800)).toBe(false);
    expect(isPaged([800, 800, 780, 810, 120], 800)).toBe(true);
  });

  it("refuses to decide without a measurement", () => {
    // jsdom has no layout, and a zero viewport must not read as "everything
    // fits" — which is what a naive `h <= viewport` comparison would do.
    expect(isPaged([0, 0, 0], 0)).toBe(false);
    expect(isPaged([800, 800], 0)).toBe(false);
    expect(isPaged([800], 800)).toBe(false);
  });
});

describe("isLetterboxed", () => {
  // A window on half a laptop screen: the viewer's frame is 849 × 901.
  const frame = { width: 849, height: 901 };
  const box = (width: number, height: number) => ({ width, height });
  const slide = box(801, 801 * (9 / 16));

  it("pages 16:9 slides the frame's width sets, which isPaged alone reads as prose", () => {
    // `width: min(100%, …); aspect-ratio: 16 / 9`, as the deck kit and most
    // decks size a slide: in this frame each is half a viewport tall.
    const slides = Array.from({ length: 15 }, () => slide);
    expect(isPaged(slides.map((s) => s.height), frame.height)).toBe(false);
    expect(isLetterboxed(slides, frame)).toBe(true);
  });

  it("keeps paging when a few slides overflow their box", () => {
    // A title whose words outgrow its slide makes that one box taller.
    const slides = [box(801, 502), ...Array.from({ length: 10 }, () => slide)];
    expect(isLetterboxed(slides, frame)).toBe(true);
  });

  it("leaves prose its keys: sections that span the width but whose heights follow their words", () => {
    expect(isLetterboxed([box(801, 430), box(801, 260), box(801, 520), box(801, 380)], frame)).toBe(false);
  });

  it("is not fooled by boxes that agree on a shape no slide has", () => {
    // Short id'd sections the same height: a strip, not a slide.
    expect(isLetterboxed([box(1200, 96), box(1200, 96), box(1200, 96)], { width: 1257, height: 801 })).toBe(false);
    // Portrait pages the same size: a CV's A4 pages, not slides the width sets.
    expect(isLetterboxed([box(801, 1133), box(801, 1133)], frame)).toBe(false);
  });

  it("wants the slides as wide as the frame lets them be, not small boxes of a slide's shape", () => {
    expect(isLetterboxed([box(300, 169), box(300, 169), box(300, 169)], frame)).toBe(false);
  });

  it("refuses to decide without a measurement", () => {
    // jsdom lays nothing out: no width, no height, no viewport.
    expect(isLetterboxed([box(0, 0), box(0, 0)], frame)).toBe(false);
    expect(isLetterboxed([slide, slide], { width: 0, height: 0 })).toBe(false);
    expect(isLetterboxed([slide], frame)).toBe(false);
  });
});

/**
 * What agents are told (SLIDES_CONVENTION in functions/src/lib/conventions.ts):
 * a slide `width: min(100%, calc((100vh - 4rem) * 16 / 9))`, `aspect-ratio:
 * 16 / 9`, on a page with 2rem of padding, gets the slide controls in any
 * frame, and a slide of fixed size, 1280 by 720, does not on a large screen.
 * Change a threshold and this fails until the agents' paragraph is true again.
 */
describe("the deck rule agents are given", () => {
  const PAD = 32;
  const paged = (boxes: { width: number; height: number }[], frame: { width: number; height: number }) =>
    isPaged(boxes.map((b) => b.height), frame.height) || isLetterboxed(boxes, frame);
  const deck = (width: number, count = 12) => Array.from({ length: count }, () => ({ width, height: (width * 9) / 16 }));
  const recipe = (frame: { width: number; height: number }) => deck(Math.min(frame.width - 2 * PAD, ((frame.height - 2 * PAD) * 16) / 9));
  const frames = [
    { width: 1890, height: 1341 }, // the large screen the showcase decks failed on
    { width: 2520, height: 1360 }, // a 4K-class monitor, full screen
    { width: 1216, height: 720 }, // a laptop
    { width: 849, height: 901 }, // a window on half a laptop screen
    { width: 390, height: 664 }, // a phone held upright
  ];

  it("pages the recipe's slides in every frame", () => {
    for (const frame of frames) expect(paged(recipe(frame), frame), `${frame.width} × ${frame.height}`).toBe(true);
  });

  it("refuses a 1280 by 720 slide, or one capped by a max-width, on a large screen", () => {
    expect(paged(deck(1280), frames[0])).toBe(false);
    expect(paged(deck(1280), frames[1])).toBe(false);
    expect(paged(deck(1100), frames[0])).toBe(false);
    // On a laptop the same fixed slide passes, which is why it looks fine where it was made.
    expect(paged(deck(1280), { width: 1440, height: 900 })).toBe(true);
  });
});

/**
 * jsdom lays nothing out, so each layout is STATED: the boxes a browser would
 * report, by selector, for the elements a case names; everything else has none.
 */
function laidOut(html: string, boxes: Record<string, [number, number, number, number]>): Document {
  const doc = parse(html);
  for (const [selector, [left, top, width, height]] of Object.entries(boxes)) {
    for (const el of Array.from(doc.querySelectorAll(selector))) {
      el.getBoundingClientRect = () => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top }) as DOMRect;
    }
  }
  for (const el of Array.from(doc.querySelectorAll("*"))) {
    if (!Object.keys(boxes).some((selector) => el.matches(selector))) {
      el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0, x: 0, y: 0 }) as DOMRect;
    }
  }
  return doc;
}

describe("contentBox", () => {
  it("is the single wrapper inside a slide that is smaller than it: a letterboxed stage", () => {
    // A slide the size of the window, holding a 16:9 stage in its middle, as
    // a deck sized by min(vw, vh) lays out in a frame taller than it is wide.
    const doc = laidOut(`<section id="s"><div id="stage"><h2>T</h2><p>W</p></div></section>`, {
      "#s": [0, 0, 620, 850], "#stage": [0, 250, 620, 349], "h2": [40, 280, 300, 40], "p": [40, 340, 300, 30],
    });
    expect(contentBox(doc.getElementById("s")!)).toEqual({ left: 0, top: 250, width: 620, height: 349 });
  });

  it("descends through wrappers the slide's own size to the first smaller one", () => {
    const doc = laidOut(`<section id="s"><div id="full"><div id="stage"><p>a</p><p>b</p></div></div></section>`, {
      "#s": [0, 0, 1000, 800], "#full": [0, 0, 1000, 800], "#stage": [0, 119, 1000, 562], "p": [120, 200, 100, 20],
    });
    expect(contentBox(doc.getElementById("s")!)).toEqual({ left: 0, top: 119, width: 1000, height: 562 });
  });

  it("is the slide itself when its content is several things, or nothing smaller", () => {
    const flowing = laidOut(`<section id="s"><h2>T</h2><p>W</p></section>`, {
      "#s": [0, 0, 1000, 800], "h2": [40, 40, 300, 40], "p": [40, 100, 300, 30],
    });
    expect(contentBox(flowing.getElementById("s")!)).toEqual({ left: 0, top: 0, width: 1000, height: 800 });
    const filled = laidOut(`<section id="s"><div id="all"><p>a</p><p>b</p></div></section>`, {
      "#s": [0, 0, 1000, 800], "#all": [0, 0, 1000, 800], "p": [40, 40, 100, 20],
    });
    expect(contentBox(filled.getElementById("s")!)).toEqual({ left: 0, top: 0, width: 1000, height: 800 });
  });

  it("is not one small thing a slide happens to hold alone: a title, a strip, a centred block", () => {
    // A letterboxed stage spans the slide's full width or height, in a slide's shape.
    for (const [box, why] of [
      [[490, 330, 300, 60], "a lone heading"],
      [[0, 300, 1280, 60], "a full-width strip"],
      [[340, 260, 600, 200], "a centred block that spans neither"],
    ] as [[number, number, number, number], string][]) {
      const doc = laidOut(`<section id="s"><h1 id="t">Title</h1></section>`, { "#s": [0, 0, 1280, 720], "#t": box });
      expect(contentBox(doc.getElementById("s")!), why).toEqual({ left: 0, top: 0, width: 1280, height: 720 });
    }
  });

  it("ignores a child with no box, and keeps what overflows to the slide's own edges", () => {
    const doc = laidOut(`<section id="s"><style>p{}</style><div id="stage"><p>a</p><p>b</p></div></section>`, {
      "#s": [0, 0, 600, 800], "#stage": [-340, 200, 1280, 720], "p": [0, 220, 100, 20],
    });
    expect(contentBox(doc.getElementById("s")!)).toEqual({ left: 0, top: 200, width: 600, height: 600 });
  });
});

describe("deckShape", () => {
  const slidesOf = (doc: Document) => {
    const scan = scanSlides(doc);
    if (scan.kind !== "slides") throw new Error("fixture is not a deck");
    return scan.slides;
  };
  const three = (inner: string) =>
    `<main>${[1, 2, 3].map((n) => `<section class="slide" id="s${n}"><h2>Slide ${n}</h2>${inner}</section>`).join("")}</main>`;

  it("is a stage, in the stage's own shape, when every slide holds one smaller than the window", () => {
    const doc = laidOut(`<main>${[1, 2, 3].map((n) => `<section class="slide" id="s${n}"><div class="stage"><h2>Slide ${n}</h2><p>w</p></div></section>`).join("")}</main>`, {
      ".slide": [0, 0, 620, 850], ".stage": [0, 250, 620, 349], "h2": [10, 260, 100, 20], "p": [10, 300, 100, 20],
    });
    const shape = deckShape({ width: 620, height: 850 }, slidesOf(doc));
    expect(shape.kind).toBe("stage");
    expect(shape.ratio).toBeCloseTo(620 / 349, 5);
  });

  it("is a page, in the page's own shape, when the slides do not fill the window: a CV's A4 pages", () => {
    const doc = laidOut(three("<p>w</p>"), { ".slide": [80, 0, 794, 1123], "h2": [100, 20, 300, 40], "p": [100, 80, 300, 20] });
    const shape = deckShape({ width: 1100, height: 800 }, slidesOf(doc));
    expect(shape.kind).toBe("page");
    expect(shape.ratio).toBeCloseTo(794 / 1123, 5);
  });

  it("is fluid, and landscape 16:9, when each slide fills the window and reflows in it", () => {
    // Pavel's choice: laid out as on a 1280×720 screen, whatever window it is read in.
    const doc = laidOut(three("<p>w</p>"), { ".slide": [0, 0, 390, 700], "h2": [10, 20, 300, 40], "p": [10, 80, 300, 20] });
    expect(deckShape({ width: 390, height: 700 }, slidesOf(doc))).toEqual({ kind: "fluid", ratio: 16 / 9 });
  });

  it("goes by most of the slides, and is fluid when nothing can be measured", () => {
    const doc = laidOut(`<main>${[1, 2, 3].map((n) => `<section class="slide" id="s${n}">${n === 3 ? "<h2>T</h2><p>x</p>" : `<div class="stage"><h2>T</h2><p>x</p></div>`}</section>`).join("")}</main>`, {
      ".slide": [0, 0, 1000, 800], ".stage": [0, 100, 1000, 600], "h2": [10, 120, 100, 20], "p": [10, 160, 100, 20],
    });
    expect(deckShape({ width: 1000, height: 800 }, slidesOf(doc)).kind).toBe("stage");
    expect(deckShape({ width: 1000, height: 800 }, [])).toEqual({ kind: "fluid", ratio: 16 / 9 });
  });
});

describe("isStacked", () => {
  it("recognises a deck whose slides all occupy the same box", () => {
    // The shape of a script-driven deck: `position:absolute; inset:0` on every
    // slide, one of them visible. Scrolling to any of them is a no-op.
    const rects = Array.from({ length: 26 }, () => ({ top: 0, height: 700 }));
    expect(isStacked(rects)).toBe(true);
  });

  it("is not fooled by sub-pixel drift between the boxes", () => {
    expect(isStacked([{ top: 0, height: 700 }, { top: 0.4, height: 700 }, { top: -0.3, height: 700 }])).toBe(true);
  });

  it("says no to slides that follow each other, whether or not they scroll yet", () => {
    // The same deck with its script blocked: a column, some of it below the fold.
    expect(isStacked([{ top: 0, height: 563 }, { top: 563, height: 563 }, { top: 1126, height: 563 }])).toBe(false);
    // And after the reader has scrolled into it.
    expect(isStacked([{ top: -1200, height: 600 }, { top: -600, height: 600 }, { top: 0, height: 600 }])).toBe(false);
  });

  it("refuses to decide from one slide or none", () => {
    expect(isStacked([{ top: 0, height: 700 }])).toBe(false);
    expect(isStacked([])).toBe(false);
  });
});

describe("isShown", () => {
  const shown = { display: "grid", visibility: "visible", opacity: "1", transform: "none" };

  it("takes the four ways the preview already knows a deck hides a slide", () => {
    expect(isShown(shown)).toBe(true);
    expect(isShown({ ...shown, visibility: "hidden" })).toBe(false);
    expect(isShown({ ...shown, visibility: "collapse" })).toBe(false);
    expect(isShown({ ...shown, display: "none" })).toBe(false);
    expect(isShown({ ...shown, opacity: "0" })).toBe(false);
    expect(isShown({ ...shown, transform: "matrix(1, 0, 0, 1, -1200, 0)" })).toBe(false);
  });

  it("does not mistake a scaled stage for a hidden one", () => {
    expect(isShown({ ...shown, transform: "matrix(0.5, 0, 0, 0.5, 0, 0)" })).toBe(true);
  });

  it("treats a property nothing measured as not hiding anything", () => {
    // jsdom reports "" for opacity and transform. Only a measured zero hides.
    expect(isShown({ ...shown, opacity: "", transform: "" })).toBe(true);
  });
});

describe("shownIndex", () => {
  it("is the first slide the deck is showing", () => {
    expect(shownIndex([false, false, false, false, true, false])).toBe(4);
  });

  it("is 0 when nothing is shown, so the rail still has a place to be", () => {
    expect(shownIndex([false, false, false])).toBe(0);
    expect(shownIndex([])).toBe(0);
  });
});
