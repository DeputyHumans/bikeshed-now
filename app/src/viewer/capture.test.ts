// SPDX-License-Identifier: Apache-2.0
// What counts as a capture of nothing, and how a preview's fonts reach its image (SPEC §6d).

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import { backgroundOf, cropOnCanvas, drawUntilSettled, embedFontCss, fontsFor, framesShown, inlinePictures, inlinePseudoPictures, inlineSvgStyles, isUniform, lightColorScheme, onCover, settleFrame, standIn, withoutCornerShapes } from "./capture";

/** An RGBA buffer of `n` pixels, each from `colour(i)`. */
function pixels(n: number, colour: (i: number) => [number, number, number]): Uint8ClampedArray {
  const out = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i++) {
    const [r, g, b] = colour(i);
    out.set([r, g, b, 255], i * 4);
  }
  return out;
}

describe("isUniform", () => {
  it("calls a flat field a capture of nothing, JPEG noise and all", () => {
    expect(isUniform(pixels(10_000, () => [255, 255, 255]))).toBe(true);
    expect(isUniform(pixels(10_000, (i) => [250 + (i % 5), 252, 249 + (i % 3)]))).toBe(true);
  });

  it("calls anything drawn on it content", () => {
    // One dark band across an otherwise white slide: a heading.
    expect(isUniform(pixels(10_000, (i) => (i > 4_000 && i < 4_400 ? [20, 20, 30] : [255, 255, 255])))).toBe(false);
  });
});

describe("embedFontCss", () => {
  afterEach(() => {
    document.head.innerHTML = "";
  });

  it("resolves an inline sheet's fonts against the document's base, not this page", async () => {
    // The preview's <base> is the content proxy. Resolved against the app page
    // instead, every font request misses and every heading falls back.
    document.head.innerHTML =
      `<base href="/content/doc1/v3/">` +
      `<style>@font-face{font-family:Deck;src:url("fonts/deck.woff2") format("woff2")}</style>`;
    const load = vi.fn(async (url: string) => `data:font/woff2;base64,${btoa(url)}`);

    const css = await embedFontCss(document, load);

    expect(load).toHaveBeenCalledWith(new URL("/content/doc1/v3/fonts/deck.woff2", location.href).href);
    expect(css).toContain("font-family: Deck");
    expect(css).toContain('url("data:font/woff2;base64,');
    expect(css).not.toContain("fonts/deck.woff2");
  });

  it("leaves a font that is already inline alone", async () => {
    document.head.innerHTML = `<style>@font-face{font-family:Inline;src:url(data:font/woff2;base64,AAAA)}</style>`;
    const load = vi.fn();
    const css = await embedFontCss(document, load);
    expect(load).not.toHaveBeenCalled();
    expect(css).toContain("Inline");
  });

  it("drops a face whose font will not load, so the text falls back rather than the capture failing", async () => {
    document.head.innerHTML =
      `<style>@font-face{font-family:Gone;src:url(gone.woff2)}` +
      `@font-face{font-family:Here;src:url(here.woff2)}</style>`;
    const css = await embedFontCss(document, async (url) =>
      url.endsWith("gone.woff2") ? null : "data:font/woff2;base64,AAAA",
    );
    expect(css).not.toContain("Gone");
    expect(css).toContain("Here");
  });

  it("ignores everything in a sheet that is not a font", async () => {
    document.head.innerHTML = `<style>h1{font-family:Deck} .x{background:url(bg.png)}</style>`;
    const load = vi.fn();
    expect(await embedFontCss(document, load)).toBe("");
    expect(load).not.toHaveBeenCalled();
  });
});

describe("fontsFor", () => {
  const docAt = (base: string) =>
    new DOMParser().parseFromString(`<!doctype html><html><head><base href="${base}"></head><body></body></html>`, "text/html");

  it("reads a document's fonts once for all its slides, and another document's afresh", async () => {
    // One capturer makes every cover a workspace visit or the operator's run
    // owes, one document after another. Kept for the whole run, the first
    // document's fonts dressed every later one, whose names then broke in a
    // fallback face.
    const embed = vi.fn(async (doc: Document) => `fonts of ${doc.baseURI}`);
    const fonts = fontsFor(embed);
    const a = "https://bikeshed.example/content/a/v1/";
    const b = "https://bikeshed.example/content/b/v3/";
    expect(await fonts(docAt(a))).toBe(`fonts of ${a}`);
    expect(await fonts(docAt(a))).toBe(`fonts of ${a}`);
    expect(embed).toHaveBeenCalledTimes(1);
    expect(await fonts(docAt(b))).toBe(`fonts of ${b}`);
    expect(embed).toHaveBeenCalledTimes(2);
    expect(await fonts(docAt(a))).toBe(`fonts of ${a}`);
  });
});

describe("inlineSvgStyles", () => {
  afterEach(() => {
    document.head.innerHTML = "";
    document.body.innerHTML = "";
  });

  // html-to-image copies every computed style onto every HTML element, but it
  // deep-copies an <svg> and never visits what is inside. A shape coloured by a
  // class rule then has no colour at all in the image, and SVG's default fill
  // is black: a logo sheet came out as a grid of black squares.
  it("writes a shape's class-driven paint onto the shape itself", () => {
    document.head.innerHTML = `<style>.f-paper{fill:rgb(248, 247, 243)} .s-ink{stroke:rgb(35, 37, 32);stroke-width:2.4px}</style>`;
    document.body.innerHTML =
      `<svg viewBox="-4 -4 32 32"><path id="tile" class="f-paper" d="M-4-4h32v32H-4z"/>` +
      `<path id="arm" class="s-ink" fill="none" d="M7 6L8 5"/></svg>`;

    inlineSvgStyles(document);

    const tile = document.getElementById("tile") as unknown as SVGElement;
    const arm = document.getElementById("arm") as unknown as SVGElement;
    expect(tile.style.getPropertyValue("fill")).toBe("rgb(248, 247, 243)");
    expect(arm.style.getPropertyValue("stroke")).toBe("rgb(35, 37, 32)");
    expect(arm.style.getPropertyValue("stroke-width")).toBe("2.4px");
  });

  it("leaves a symbol's content to take its colour from wherever it is used", () => {
    // A sprite's <use fill="…"> colours the symbol through inheritance. Its
    // in-place value written on the shape would override every use of it.
    document.head.innerHTML = `<style>.glyph{fill:rgb(9, 9, 9)}</style>`;
    document.body.innerHTML =
      `<svg><defs><path id="def" class="glyph" d="M0 0h1v1z"/></defs>` +
      `<symbol id="sym"><path id="inner" class="glyph" d="M0 0h1v1z"/></symbol>` +
      `<use href="#sym"/></svg>`;

    inlineSvgStyles(document);

    expect(document.getElementById("inner")!.getAttribute("style")).toBeNull();
    expect(document.getElementById("def")!.getAttribute("style")).toBeNull();
  });

  it("runs on every capture, after the reveal and before the image is drawn", () => {
    // jsdom cannot rasterise, so the order is pinned on the source. The colour
    // scheme is settled first, so everything after computes the light values;
    // the svg styles are inlined after the reveal pass, so they are the
    // revealed ones; and both before the image, or they are in nobody's picture.
    const src = readFileSync(join(__dirname, "capture.ts"), "utf8");
    const body = src.slice(src.indexOf("async function capture("));
    const scheme = body.indexOf("lightColorScheme(doc)");
    const reveal = body.indexOf("revealHidden(doc)");
    const inline = body.indexOf("inlineSvgStyles(doc");
    const draw = body.indexOf("toPicture(");
    expect(scheme).toBeGreaterThan(0);
    expect(reveal).toBeGreaterThan(scheme);
    expect(inline).toBeGreaterThan(reveal);
    expect(draw).toBeGreaterThan(inline);
  });

  it("does nothing outside an svg", () => {
    document.head.innerHTML = `<style>.p{color:rgb(1, 2, 3)} .f{fill:rgb(4, 5, 6)}</style>`;
    document.body.innerHTML = `<svg><path class="f" d="M0 0h1v1z"/></svg><p id="p" class="p">text</p>`;
    inlineSvgStyles(document);
    expect(document.getElementById("p")!.getAttribute("style")).toBeNull();
  });
});

describe("inlinePseudoPictures", () => {
  /** jsdom computes no pseudo-element, so what one computes to is given here, by the element's id. */
  function computes(styles: Record<string, Record<string, string>>) {
    const real = window.getComputedStyle.bind(window);
    vi.spyOn(window, "getComputedStyle").mockImplementation((el, pseudo) =>
      pseudo
        ? ({ getPropertyValue: (name: string) => styles[`${el.id}${pseudo}`]?.[name] ?? (name === "content" ? "none" : "") } as CSSStyleDeclaration)
        : real(el),
    );
  }
  const written = () => document.head.querySelector("style")?.textContent ?? "";

  afterEach(() => {
    vi.restoreAllMocks();
    document.head.innerHTML = "";
    document.body.innerHTML = "";
  });

  it("gives a ::before or ::after the same pictures as data, leaving the rest of the value", async () => {
    document.body.innerHTML = '<div id="water"></div><div id="plain"></div>';
    computes({
      "water::after": { content: '""', "background-image": 'linear-gradient(red, blue), url("https://docs.example.com/d/assets/water.svg")', "mask-image": "linear-gradient(black, transparent)" },
      "water::before": { content: '""', "mask-image": 'url("https://docs.example.com/d/assets/water.svg")' },
      // Negative control: a pseudo-element that is not there draws nothing, whatever it is told to.
      "plain::before": { content: "none", "background-image": 'url("https://docs.example.com/d/assets/never.svg")' },
    });
    const asked: string[] = [];
    await inlinePseudoPictures(document, undefined, async (url) => (asked.push(url), "data:image/svg+xml;base64,AAAA"));
    expect(asked).toEqual(["https://docs.example.com/d/assets/water.svg"]);
    expect(written()).toContain('[data-capture-picture="0"]::after{background-image:linear-gradient(red, blue), url("data:image/svg+xml;base64,AAAA")!important}');
    expect(written()).toContain('[data-capture-picture="0"]::before{mask-image:url("data:image/svg+xml;base64,AAAA")!important}');
    expect(document.getElementById("water")!.getAttribute("data-capture-picture")).toBe("0");
    expect(document.getElementById("plain")!.hasAttribute("data-capture-picture")).toBe(false);
  });

  it("leaves a picture that will not load, and fetches none below a cover's first screen", async () => {
    document.body.innerHTML = '<div id="gone"></div><div id="below"></div>';
    const picture = (name: string) => ({ content: '""', "background-image": `url("https://docs.example.com/d/${name}.png")` });
    computes({ "gone::before": picture("gone"), "below::before": picture("below") });
    document.getElementById("below")!.getBoundingClientRect = () => ({ top: 900 }) as DOMRect;
    const asked: string[] = [];
    await inlinePseudoPictures(document, 720, async (url) => (asked.push(url), null));
    expect(asked).toEqual(["https://docs.example.com/d/gone.png"]);
    expect(written()).toContain('url("https://docs.example.com/d/gone.png")');
  });

  it("passes over what is switched off, and all inside it", async () => {
    document.body.innerHTML = '<div id="shown"></div><nav style="display: none"><div id="closed"></div></nav>';
    const picture = (name: string) => ({ content: '""', "background-image": `url("https://docs.example.com/d/${name}.webp")` });
    computes({ "shown::before": picture("shown"), "closed::before": picture("closed") });
    const asked: string[] = [];
    await inlinePseudoPictures(document, 720, async (url) => (asked.push(url), "data:image/webp;base64,AAAA"));
    expect(asked).toEqual(["https://docs.example.com/d/shown.webp"]);
    expect(document.getElementById("closed")!.hasAttribute("data-capture-picture")).toBe(false);
  });

  it("writes nothing into a page whose pseudo-elements have no pictures", async () => {
    document.body.innerHTML = '<div id="water"></div>';
    computes({ "water::before": { content: '"\u201c"', "background-image": "none" } });
    await inlinePseudoPictures(document);
    expect(document.head.querySelector("style")).toBeNull();
  });

  it("runs on every capture, and on every frame a cover shows, before the image is drawn", () => {
    const src = readFileSync(join(__dirname, "capture.ts"), "utf8");
    const capture = src.slice(src.indexOf("async function capture("));
    expect(capture.indexOf("await inlinePseudoPictures(doc")).toBeGreaterThan(capture.indexOf("lightColorScheme(doc"));
    expect(capture.indexOf("toPicture(doc.body")).toBeGreaterThan(capture.indexOf("await inlinePseudoPictures(doc"));
    const settle = src.slice(src.indexOf("export async function settleFrame("), src.indexOf("export function standIn("));
    expect(settle).toContain("await inlinePseudoPictures(inner");
  });
});

describe("inlinePictures", () => {
  const XLINK = "http://www.w3.org/1999/xlink";
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("turns every picture into data, asking for each address once, and holds its size", async () => {
    document.body.innerHTML =
      '<style>#a{width:300px;height:200px}</style><img id="a" src="/d/pics/a.webp" srcset="/d/pics/a2.webp 2x">' +
      '<picture><source srcset="/d/pics/wide.webp"><img id="b" src="/d/pics/a.webp"></picture>' +
      `<svg><image id="c" xmlns:xlink="${XLINK}" xlink:href="/d/pics/c.webp"></image></svg>` +
      '<img id="d" src="data:image/gif;base64,AAAA">';
    document.querySelector("#c")!.setAttributeNS(XLINK, "xlink:href", "/d/pics/c.webp");
    // jsdom has no `href` on an SVG image; a browser reads either spelling through it.
    Object.defineProperty(document.querySelector("#c"), "href", { value: { baseVal: "/d/pics/c.webp" } });
    const asked: string[] = [];

    await inlinePictures(document.body, undefined, async (url) => (asked.push(new URL(url).pathname), `data:image/webp;base64,${btoa(url.slice(-6))}`));

    expect(asked).toEqual(["/d/pics/a.webp", "/d/pics/c.webp"]);
    const [a, b, d] = ["a", "b", "d"].map((id) => document.getElementById(id) as HTMLImageElement);
    expect(a.src).toBe(`data:image/webp;base64,${btoa("a.webp")}`);
    expect(a.hasAttribute("srcset")).toBe(false);
    expect(a.style.width).toBe("300px");
    expect(a.style.getPropertyPriority("height")).toBe("important");
    // A <source> would be asked before the img, at an address an image may not load.
    expect(b.src).toBe(a.src);
    expect(document.querySelector("source")).toBeNull();
    expect(document.querySelector("#c")!.getAttribute("href")).toBe(`data:image/webp;base64,${btoa("c.webp")}`);
    expect(document.querySelector("#c")!.hasAttributeNS(XLINK, "href")).toBe(false);
    expect(d.src).toBe("data:image/gif;base64,AAAA");
  });

  it("leaves out what is not drawn, and gives one that will not load an empty picture", async () => {
    document.body.innerHTML = '<img id="lost" src="/d/lost.webp"><img id="below" src="/d/below.webp">';
    await inlinePictures(document.body, (node) => node.id !== "below", async () => null);
    expect((document.getElementById("lost") as HTMLImageElement).src).toMatch(/^data:image\/gif/);
    expect((document.getElementById("below") as HTMLImageElement).src).toContain("/d/below.webp");
  });

  it("asks for nothing that stands in something left out", async () => {
    document.body.innerHTML = '<nav id="closed"><p><img src="/d/closed.webp"></p></nav><img src="/d/shown.webp">';
    const asked: string[] = [];
    await inlinePictures(document.body, (node) => node.id !== "closed", async (url) => (asked.push(new URL(url).pathname), null));
    expect(asked).toEqual(["/d/shown.webp"]);
  });

  it("runs in every engine, before the library copies anything", () => {
    const src = readFileSync(join(__dirname, "capture.ts"), "utf8");
    const draw = src.slice(src.indexOf("async function toPicture("));
    expect(draw.indexOf("await inlinePictures(node, options.filter)")).toBeGreaterThan(0);
    expect(draw.indexOf('"GestureEvent" in window')).toBeGreaterThan(draw.indexOf("await inlinePictures("));
    expect(draw.indexOf("toSvg(node")).toBeGreaterThan(draw.indexOf("await inlinePictures("));
  });
});

describe("withoutCornerShapes", () => {
  it("leaves out the shapes and keeps the radii, and Safari's drawing uses it", () => {
    expect(withoutCornerShapes(["border-top-left-radius", "corner-top-left-shape", "corner-start-end-shape", "color"])).toEqual(["border-top-left-radius", "color"]);
    const src = readFileSync(join(__dirname, "capture.ts"), "utf8");
    expect(src).toContain("toSvg(node, { ...options, includeStyleProperties })");
  });
});

describe("lightColorScheme", () => {
  afterEach(() => {
    document.head.innerHTML = "";
  });

  const media = () =>
    Array.from(document.styleSheets).flatMap((sheet) => [
      ...(sheet.media?.mediaText ? [`sheet ${sheet.media.mediaText}`] : []),
      ...Array.from(sheet.cssRules).flatMap(function walk(rule): string[] {
        const own = (rule as CSSMediaRule).media ? [(rule as CSSMediaRule).media.mediaText] : [];
        const nested = (rule as CSSGroupingRule).cssRules;
        return [...own, ...(nested ? Array.from(nested).flatMap(walk) : [])];
      }),
    ]);

  // A stored image is shown to every member, so it cannot depend on whether
  // the editor who happened to capture it runs their system dark. A document
  // with its own dark palette was stored dark for everyone.
  it("answers every colour-scheme preference as light, leaving the rest of each query", () => {
    document.head.innerHTML =
      `<style>@media (prefers-color-scheme: dark){:root{--paper:#252823}}` +
      `@media screen and (prefers-color-scheme:light){.b{color:blue}}` +
      `@media not (prefers-color-scheme: dark){.c{color:green}}</style>`;
    lightColorScheme(document);
    expect(media()).toEqual(["(max-width: 0px)", "screen and (min-width: 0px)", "not (max-width: 0px)"]);
  });

  it("reaches a preference nested in another rule, or on the sheet itself", () => {
    document.head.innerHTML =
      `<style>@supports (display: grid){@media (prefers-color-scheme: dark){.a{color:red}}}</style>` +
      `<style media="(prefers-color-scheme: dark)">.d{color:white}</style>`;
    lightColorScheme(document);
    expect(media()).toEqual(["(max-width: 0px)"]);
    expect(document.querySelectorAll("style")[1].getAttribute("media")).toBe("(max-width: 0px)");
  });

  it("leaves every other media query alone", () => {
    document.head.innerHTML = `<style>@media (max-width: 600px){.a{color:red}} @media print{.b{color:black}}</style>`;
    lightColorScheme(document);
    expect(media()).toEqual(["(max-width: 600px)", "print"]);
  });
});

describe("a page's frames on its cover", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  /** A frame in this page, placed and sized as a browser would lay it out, which jsdom does not. */
  function placed(top: number, height: number, width = 1280): HTMLIFrameElement {
    const frame = document.createElement("iframe");
    document.body.appendChild(frame);
    frame.getBoundingClientRect = () => ({ left: 0, top, width, height, right: width, bottom: top + height, x: 0, y: top, toJSON: () => "" });
    Object.defineProperty(frame, "clientWidth", { value: width });
    Object.defineProperty(frame, "clientHeight", { value: height });
    return frame;
  }

  it("are those the first screen shows, cut at its foot", () => {
    const poster = placed(108, 612);
    const tall = placed(400, 5000);
    placed(720, 300); // below the first screen
    placed(0, 0, 0); // in a panel that is not shown
    placed(-400, 300); // above it
    expect(framesShown(document).map(({ frame, top, width, height }) => [frame === poster ? "poster" : frame === tall ? "tall" : "other", top, width, height])).toEqual([
      ["poster", 108, 1280, 612],
      ["tall", 400, 1280, 320],
    ]);
  });

  it("are settled as the page is: light, and with their motion finished, and nothing hidden shown", async () => {
    const inner = placed(108, 612).contentDocument!;
    inner.head.innerHTML = "<style>@media (prefers-color-scheme: dark){body{color:white}}</style>";
    inner.body.innerHTML = '<nav id="menu" style="opacity:0">Menu</nav>';
    // jsdom computes no pseudo-element, and says so on every one it is asked for.
    const view = inner.defaultView!;
    const real = view.getComputedStyle.bind(view);
    vi.spyOn(view, "getComputedStyle").mockImplementation((el) => real(el));
    await settleFrame(inner);
    expect((inner.styleSheets[0].cssRules[0] as CSSMediaRule).media.mediaText).toBe("(max-width: 0px)");
    expect(inner.querySelectorAll("style")[1]?.textContent).toMatch(/^html,body\{overflow:hidden\}.*animation-duration:0s!important.*transition:none!important/);
    expect(inner.getElementById("menu")!.getAttributeNames()).toEqual(["id", "style"]);
    // Negative control: the page around it is not the frame's to settle.
    expect(document.head.querySelector("style")).toBeNull();
  });

  it("show the page through them where they paint no ground of their own", () => {
    const inner = placed(108, 612).contentDocument!;
    expect(backgroundOf(inner)).toBeNull();
    inner.documentElement.style.backgroundColor = "rgb(18, 88, 70)";
    expect(backgroundOf(inner)).toBe("rgb(18, 88, 70)");
    inner.body.style.backgroundColor = "rgb(226, 148, 30)";
    expect(backgroundOf(inner)).toBe("rgb(226, 148, 30)");
  });

  it("are not copied from a hidden panel, nor is anything below the first screen", () => {
    const hidden = document.createElement("div");
    hidden.getBoundingClientRect = () => ({ top: 0, width: 0 }) as DOMRect;
    // An empty box that is not a frame costs nothing to copy, and keeps the page's shape.
    expect([placed(108, 612), placed(0, 0, 0), placed(720, 300), hidden, document.createTextNode("words")].map((node) => onCover(node))).toEqual([true, false, false, true, true]);
  });

  it("leaves out what is switched off, which measures as a point at the top, but never a style or an SVG's defs", () => {
    document.body.innerHTML = '<nav style="display: none"></nav><p>shown</p><style>p { color: red }</style><svg><defs style="display: none"></defs></svg>';
    const [nav, p, style] = Array.from(document.body.children);
    expect([nav, p, style, document.querySelector("defs")!].map((el) => onCover(el))).toEqual([false, true, true, true]);
  });

  it("leaves out a panel that waits hidden over the page, unless it holds its place there or shows something of its own", () => {
    document.body.innerHTML =
      '<nav style="position: fixed; visibility: hidden"><b>Closed</b></nav>' +
      '<p style="visibility: hidden">keeps its place</p>' +
      '<div style="position: absolute; visibility: hidden"><b style="visibility: visible">shown</b></div>' +
      '<nav style="position: fixed"><b>Open</b></nav>';
    expect(Array.from(document.body.children).map((el) => onCover(el))).toEqual([false, true, true, true]);
  });

  it("ends a frame's first screen where the page's does, not a whole screen down the frame", () => {
    const at = (top: number) => Object.assign(document.createElement("div"), { getBoundingClientRect: () => ({ top, width: 10 }) as DOMRect });
    expect([at(600), at(612), at(700)].map((el) => onCover(el, 612))).toEqual([true, false, false]);
    expect(readFileSync(join(__dirname, "capture.ts"), "utf8")).toContain("filter: (node) => onCover(node, height)");
  });

  it("leave a box of their size in their place", () => {
    const frame = placed(108, 612);
    frame.style.cssText = "display:inline;width:400px;height:300px;margin-top:8px";
    const box = standIn(frame);
    expect([box.tagName, box.style.width, box.style.height, box.style.marginTop, box.style.display]).toEqual(["DIV", "400px", "300px", "8px", "inline-block"]);
  });

  it("are drawn before the page, for a cover alone, and laid on it before its image is made", () => {
    const src = readFileSync(join(__dirname, "capture.ts"), "utf8");
    const body = src.slice(src.indexOf("async function capture("));
    const frames = body.indexOf("opts.page ? await drawFrames(doc) : []");
    const page = body.indexOf("toPicture(doc.body");
    const laid = body.indexOf("drawImage(f.picture");
    const read = body.indexOf("isUniform(");
    expect(frames).toBeGreaterThan(0);
    expect(page).toBeGreaterThan(frames);
    expect(laid).toBeGreaterThan(page);
    expect(read).toBeGreaterThan(laid);
  });
});

describe("drawUntilSettled", () => {
  /** Draws that come out as `drawings`, the last of them from then on, and how long was waited in all. */
  async function settle(drawings: string[]) {
    let drawn = 0;
    let waited = 0;
    await drawUntilSettled(
      () => drawings[Math.min(drawn++, drawings.length - 1)],
      async (ms) => (waited += ms),
    );
    return { drawn, waited };
  }

  it("draws again until a picture that came late is there", async () => {
    // Empty twice over, so two equal drawings in a row are not enough on their own this soon.
    expect(await settle(["empty", "empty", "empty", "half", "whole"])).toEqual({ drawn: 6, waited: 500 });
  });

  it("waits a moment even where the first drawing had everything", async () => {
    expect(await settle(["whole"])).toEqual({ drawn: 4, waited: 300 });
  });

  it("gives up on a drawing that never settles", async () => {
    let n = 0;
    let waited = 0;
    await drawUntilSettled(() => String(n++), async (ms) => (waited += ms));
    expect(waited).toBe(3_000);
  });
});

describe("cropOnCanvas", () => {
  it("is the content box in the canvas's own pixels", () => {
    // A 4:3 stage between bands on a 1280×720 screen, drawn at half size.
    expect(cropOnCanvas({ left: 160, top: 0, width: 960, height: 720 }, 0.5, { width: 640, height: 360 })).toEqual({ sx: 80, sy: 0, sw: 480, sh: 360 });
    // A CV's page on a screen grown to hold it.
    expect(cropOnCanvas({ left: 243, top: 8, width: 794, height: 1123 }, 0.5, { width: 640, height: 582 })).toEqual({ sx: 122, sy: 4, sw: 397, sh: 562 });
  });

  it("stays inside the canvas, and is never empty", () => {
    expect(cropOnCanvas({ left: -40, top: 700, width: 2000, height: 50 }, 0.5, { width: 640, height: 360 })).toEqual({ sx: 0, sy: 350, sw: 640, sh: 10 });
    expect(cropOnCanvas({ left: 0, top: 0, width: 0, height: 0 }, 0.5, { width: 640, height: 360 })).toEqual({ sx: 0, sy: 0, sw: 1, sh: 1 });
  });
});
