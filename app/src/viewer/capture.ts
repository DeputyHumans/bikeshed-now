// SPDX-License-Identifier: Apache-2.0
// Turn a preview document into the JPEG a stored thumbnail is, in an editor's browser (SPEC §2, §6d).

import { toCanvas, toSvg } from "html-to-image";

import type { Box, StageSize } from "./deck";
import { buildPagePreviewDoc, FINAL_STATE_CSS, fitPreview, revealHidden } from "./preview";
import { THUMB_MAX_IMAGE_BYTES, THUMB_PIXEL_RATIO, THUMB_QUALITY, THUMB_STAGE } from "../thumbs";

/**
 * A capture renders a preview — the same separate document the rail shows,
 * built by `viewer/preview.ts` — in a frame of this app's own, and rasterises
 * it. It never touches the reader's frame, so it puts nothing in the document
 * and has no place in the decoration ordering `DocViewer` documents.
 *
 * The frame is sandboxed `allow-same-origin` with no scripts, like every
 * preview. It sits at the top left at full stage size with `opacity:0`, not
 * off-screen: a frame off-screen gets its lazy images deferred, and its
 * rendering throttled, which is exactly what a capture cannot wait out.
 */

/** A 1×1 transparent GIF, for an image that will not load: one 404 must not lose the slide. */
const PLACEHOLDER =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

/** No preview waits longer than this to load, nor its fonts or first images. */
const LOAD_TIMEOUT_MS = 15_000;
const SETTLE_TIMEOUT_MS = 4_000;

/** How often a drawing is made again in Safari's engine, for how long at least, and at most. */
const REDRAW_EVERY_MS = 100;
const REDRAW_MIN_MS = 300;
const REDRAW_MAX_MS = 3_000;

/**
 * The part of a rasterised preview a slide's image is: its content box, in the
 * canvas's own pixels, whole pixels kept inside the canvas. A slide is stored
 * in its content's shape (SPEC §6d), as the slide list shows it, so a CV's
 * page is a portrait image and a letterboxed stage is its stage alone.
 */
export function cropOnCanvas(crop: Box, pixelRatio: number, canvas: StageSize): { sx: number; sy: number; sw: number; sh: number } {
  const sx = Math.max(0, Math.min(canvas.width - 1, Math.round(crop.left * pixelRatio)));
  const sy = Math.max(0, Math.min(canvas.height - 1, Math.round(crop.top * pixelRatio)));
  const sw = Math.max(1, Math.min(canvas.width - sx, Math.round(crop.width * pixelRatio)));
  const sh = Math.max(1, Math.min(canvas.height - sy, Math.round(crop.height * pixelRatio)));
  return { sx, sy, sw, sh };
}

/** The frame's next paint, so a frame laid out again is measured as it now is. */
function nextFrame(view: Window | null): Promise<void> {
  return new Promise((resolve) => (view ? view.requestAnimationFrame(() => resolve()) : resolve()));
}

export interface Captured {
  blob: Blob;
  /** Every sampled pixel the same colour: a blank slide, or a capture of nothing. */
  uniform: boolean;
}

export interface Capturer {
  /**
   * Render one preview and return it as a JPEG, or null if it could not be
   * rendered at all. `page` is a whole document's first screen rather than a
   * slide: only what lies in that screen is rasterised.
   */
  capture(html: string, opts?: { page?: boolean }): Promise<Captured | null>;
  dispose(): void;
}

/**
 * A document's cover, the one way it is made: the published entry parsed
 * without running anything, its first screen built into the page preview the
 * viewer captures, and captured the same way. For a deck that first screen is
 * its first slide, since without its script a deck shows its slides top to
 * bottom. The workspace's backfill and the operator's capture page
 * (`capture/entry.ts`) both call this, so a cover is the same whoever made it.
 *
 * Null when nothing was drawn, and for a document every reader runs the
 * scripts of (trusted) that has scripts: a capture that runs none could show
 * everybody a page none of them sees. An untrusted document is sandboxed for
 * every reader, so its first screen without scripts is exactly theirs.
 */
export async function captureCover(capturer: Capturer, html: string, baseHref: string, trusted: boolean): Promise<Captured | null> {
  if (trusted && /<script\b/i.test(html)) return null;
  const source = new DOMParser().parseFromString(html, "text/html");
  const shot = await capturer.capture(buildPagePreviewDoc(source, baseHref), { page: true });
  return shot && !shot.uniform ? shot : null;
}

function timeout<T>(ms: number, value: T): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

/**
 * True when the sampled pixels span less than a few levels in every channel.
 *
 * Sampled on a stride rather than read whole: a 640×360 capture is 230,400
 * pixels, and the question is only whether ANYTHING is drawn. Six levels of
 * spread is JPEG noise on a flat field, not content.
 */
export function isUniform(pixels: Uint8ClampedArray, stride = 7): boolean {
  const min = [255, 255, 255];
  const max = [0, 0, 0];
  for (let i = 0; i + 2 < pixels.length; i += 4 * stride) {
    for (let c = 0; c < 3; c++) {
      const v = pixels[i + c];
      if (v < min[c]) min[c] = v;
      if (v > max[c]) max[c] = v;
    }
  }
  return max.every((hi, c) => hi - min[c] < 6);
}

async function dataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { credentials: "same-origin" });
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/** Every `@font-face` reachable from a sheet, with the URL its own urls resolve against. */
function fontFaces(sheet: CSSStyleSheet, base: string, out: { css: string; base: string }[]): boolean {
  let rules: CSSRuleList;
  try {
    rules = sheet.cssRules;
  } catch {
    return false; // another origin's sheet: its rules are not ours to read
  }
  for (const rule of Array.from(rules)) {
    if (rule.cssText.startsWith("@font-face")) {
      out.push({ css: rule.cssText, base });
    } else if (rule.cssText.startsWith("@import")) {
      const imported = (rule as CSSImportRule).styleSheet;
      if (imported) fontFaces(imported, imported.href ?? base, out);
    }
  }
  return true;
}

/**
 * The document's web fonts as CSS with every font inlined, for html-to-image.
 *
 * html-to-image finds fonts itself, but not inside a frame: it tests each node
 * with `instanceof HTMLElement` from THIS window, which nothing in a frame
 * passes, so only the root's font was ever embedded and every heading fell
 * back. It also resolves a `<style>`'s relative urls against this page rather
 * than the document's `<base>`. So the fonts are read here, from the preview's
 * own sheets, each url resolved against its sheet — or, for an inline sheet,
 * against the document's base, which is the content proxy.
 *
 * A sheet from another origin cannot be read as rules; it is fetched as text
 * and parsed, as the browser already did to render it. A font that will not
 * load is dropped, and the text falls back to the face the browser would use.
 */
export async function embedFontCss(
  doc: Document,
  load: (url: string) => Promise<string | null> = dataUrl,
): Promise<string> {
  const faces: { css: string; base: string }[] = [];
  for (const sheet of Array.from(doc.styleSheets)) {
    const base = sheet.href ?? doc.baseURI;
    if (fontFaces(sheet, base, faces) || !sheet.href) continue;
    try {
      const res = await fetch(sheet.href);
      const parsed = new CSSStyleSheet();
      parsed.replaceSync(await res.text());
      fontFaces(parsed, sheet.href, faces);
    } catch {
      /* unreadable either way: its fonts fall back */
    }
  }

  const inlined = await Promise.all(
    faces.map(async ({ css, base }) => {
      let out = css;
      for (const [whole, quoted, bare] of css.matchAll(/url\(\s*(?:["']([^"']+)["']|([^)\s]+))\s*\)/g)) {
        const raw = quoted ?? bare;
        if (raw.startsWith("data:")) continue;
        const data = await load(new URL(raw, base).href);
        if (!data) return "";
        out = out.replace(whole, `url("${data}")`);
      }
      return out;
    }),
  );
  return inlined.filter(Boolean).join("\n");
}

const PREFERS_DARK = /\(\s*prefers-color-scheme\s*:\s*dark\s*\)/gi;
const PREFERS_LIGHT = /\(\s*prefers-color-scheme\s*:\s*light\s*\)/gi;

/**
 * A query's colour-scheme preference, answered as light. The replacements are
 * conditions the capture frame settles one way forever — it is 1280 px wide,
 * so `max-width: 0px` never holds and `min-width: 0px` always does — which
 * keeps the rest of each query, `not` and `and` included, meaning what it did.
 */
function answeredLight(list: MediaList | null | undefined): void {
  if (!list || !/prefers-color-scheme/i.test(list.mediaText)) return;
  list.mediaText = list.mediaText
    .replace(PREFERS_DARK, "(max-width: 0px)")
    .replace(PREFERS_LIGHT, "(min-width: 0px)");
}

function lightRules(rules: CSSRuleList): void {
  for (const rule of Array.from(rules)) {
    // A media rule and an import both carry their query as `media`.
    answeredLight((rule as CSSMediaRule).media);
    const imported = (rule as CSSImportRule).styleSheet;
    if (imported) lightSheet(imported);
    const nested = (rule as CSSGroupingRule).cssRules;
    if (nested) lightRules(nested);
  }
}

function lightSheet(sheet: CSSStyleSheet): void {
  let rules: CSSRuleList;
  try {
    rules = sheet.cssRules;
  } catch {
    return; // another origin's sheet: its rules are not ours to read
  }
  lightRules(rules);
}

/**
 * Show the document as it looks to a reader who prefers light, whatever this
 * browser prefers.
 *
 * A stored image is shown to every member, so it cannot depend on how the
 * editor who happened to capture it has set their system: a document with its
 * own dark palette was stored dark, for everybody, whenever that editor ran
 * dark. The frame cannot be told what to prefer — Chrome ignores the frame
 * element's `color-scheme` there — so the document's own queries are answered
 * instead. Light, because it is what a document shows when nobody says
 * otherwise. A document that declares itself dark (`color-scheme: dark`, a
 * dark background) is dark by design and stays so; only the preference is
 * settled.
 */
export function lightColorScheme(doc: Document): void {
  // A `<link media>` or `<style media>` keeps its query on the element, and
  // the sheet's own list follows the attribute.
  for (const el of Array.from(doc.querySelectorAll("style[media], link[media]"))) {
    const query = el.getAttribute("media") ?? "";
    if (!/prefers-color-scheme/i.test(query)) continue;
    el.setAttribute(
      "media",
      query.replace(PREFERS_DARK, "(max-width: 0px)").replace(PREFERS_LIGHT, "(min-width: 0px)"),
    );
  }
  for (const sheet of Array.from(doc.styleSheets)) lightSheet(sheet);
}

const SVG_NS = "http://www.w3.org/2000/svg";

/**
 * What a stylesheet sets on an SVG shape or its text: paint, line, opacity,
 * visibility and type. Geometry is left alone — it lives in attributes, which
 * a copy keeps anyway.
 */
const SVG_STYLE = [
  "fill", "fill-opacity", "fill-rule",
  "stroke", "stroke-width", "stroke-opacity", "stroke-linecap", "stroke-linejoin",
  "stroke-dasharray", "stroke-dashoffset", "stroke-miterlimit",
  "paint-order", "vector-effect", "opacity", "visibility", "display", "color",
  "stop-color", "stop-opacity", "flood-color", "flood-opacity", "lighting-color",
  "clip-path", "mask", "filter", "mix-blend-mode",
  "marker-start", "marker-mid", "marker-end",
  "font-family", "font-size", "font-style", "font-weight", "letter-spacing",
  "text-anchor", "dominant-baseline", "text-decoration",
] as const;

/** Containers whose content renders where it stands, whatever refers to it. */
const RENDERS_IN_PLACE = new Set([
  "linearGradient", "radialGradient", "pattern", "clipPath", "mask", "marker", "filter",
]);

/**
 * Content a `<use>` may draw elsewhere. A sprite is coloured through
 * inheritance from the `<use>`, so its in-place values are the wrong ones to
 * freeze: written onto the shape, they would override every use of it.
 */
function drawnByReference(el: Element): boolean {
  for (let p = el.parentElement; p; p = p.parentElement) {
    if (p.localName === "symbol") return true;
    if (RENDERS_IN_PLACE.has(p.localName)) return false;
    if (p.localName === "defs") return true;
  }
  return false;
}

/**
 * Write what each element inside an `<svg>` computes to onto the element
 * itself, in the capture's own copy, so the image keeps it.
 *
 * html-to-image copies every computed style onto every HTML element it clones,
 * which is why a stylesheet never has to travel into the image. An `<svg>` it
 * copies whole instead, and never visits what is inside: a shape coloured by a
 * class rule arrives with no colour, and SVG's default fill is black. A sheet
 * of logo marks, each drawn on a tile filled by `.f-paper`, came out as a grid
 * of black squares — while the live preview, which has the stylesheet, was
 * right. This does for an svg's content what the library does for HTML: shapes
 * and text get their paint and type, and HTML inside a `foreignObject` (a Marp
 * slide is one) gets its whole computed style, exactly as the library would.
 *
 * The values are the computed ones, so nothing the preview shows changes; they
 * only stop depending on a stylesheet the image will not have. Everything is
 * read before anything is written. `firstScreen` limits it to svgs that start
 * within a page cover's first screen, since nothing below it is drawn.
 */
export function inlineSvgStyles(doc: Document, firstScreen?: number): void {
  const view = doc.defaultView;
  if (!view) return;
  const roots = Array.from(doc.querySelectorAll("svg")).filter(
    (svg) =>
      !svg.parentElement?.closest("svg") &&
      (firstScreen === undefined || svg.getBoundingClientRect().top < firstScreen),
  );

  const writes: [ElementCSSInlineStyle, [string, string, string][]][] = [];
  for (const root of roots) {
    for (const el of Array.from(root.querySelectorAll("*"))) {
      if (drawnByReference(el)) continue;
      const computed = view.getComputedStyle(el);
      const names = el.namespaceURI === SVG_NS ? SVG_STYLE : Array.from(computed);
      const entries: [string, string, string][] = [];
      for (const name of names) {
        const value = computed.getPropertyValue(name);
        if (value) entries.push([name, value, computed.getPropertyPriority(name)]);
      }
      writes.push([el as unknown as ElementCSSInlineStyle, entries]);
    }
  }
  for (const [el, entries] of writes) {
    for (const [name, value, priority] of entries) el.style?.setProperty(name, value, priority);
  }
}

/**
 * Whether an element is switched off, `display: none`, so that neither it nor
 * anything in it is drawn. It still measures as a point at the top of the page,
 * so a test of where it lies keeps it: a closed menu whose every part draws a
 * large picture went into the image whole, and one such cover was 118 MB of
 * text before anything was drawn. A `style` is never drawn and still counts.
 *
 * A menu that is seen closing waits with `visibility: hidden` instead, because
 * Safari and Firefox take a popover's `display` away at once. That is off too
 * when it stands out of the flow, so that nothing moves into its place, and
 * nothing in it asks to be seen again.
 *
 * The namespace, not `instanceof`, because the nodes belong to a frame's
 * window; and HTML alone, because an SVG `defs` is used without being shown.
 */
function switchedOff(el: Element): boolean {
  if (el.namespaceURI !== "http://www.w3.org/1999/xhtml" || el.localName === "style") return false;
  const view = el.ownerDocument.defaultView;
  const computed = view?.getComputedStyle(el);
  if (!view || !computed) return false;
  if (computed.display === "none") return true;
  if (computed.visibility !== "hidden" || !["absolute", "fixed"].includes(computed.position)) return false;
  return !Array.from(el.querySelectorAll("*")).some((inner) => view.getComputedStyle(inner).visibility === "visible");
}

/** What can put a picture in a `::before` or an `::after`. */
const PSEUDO_PICTURES = ["background-image", "mask-image", "border-image-source", "content"] as const;
const CSS_URL = /url\((["']?)(.+?)\1\)/g;

/**
 * Put the pictures of `::before` and `::after` into the capture's own copy as
 * data, so the image keeps them.
 *
 * html-to-image fetches a picture an element's own styles name, but a
 * pseudo-element has no styles of its own to write to: it copies one as a rule,
 * addresses and all, and an image may load nothing. So a printed ground or the
 * water behind a menu, which a stylesheet draws in a `::before`, was missing
 * from every cover while the page showed it. Here each such element is given a
 * rule naming the same pictures as data, which the library then copies.
 *
 * A picture that will not load is left as it was, and so is one already data.
 * An element that is switched off, or inside one that is, is passed over.
 * `firstScreen` limits it to what a cover shows.
 */
export async function inlinePseudoPictures(
  doc: Document,
  firstScreen?: number,
  load: (url: string) => Promise<string | null> = dataUrl,
): Promise<void> {
  const view = doc.defaultView;
  if (!view) return;
  const found: { el: Element; pseudo: string; name: string; value: string; urls: string[] }[] = [];
  const drawn = doc.createTreeWalker(doc.body, NodeFilter.SHOW_ELEMENT, (node) =>
    switchedOff(node as Element) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  );
  for (let el: Element | null = doc.body; el; el = drawn.nextNode() as Element | null) {
    if (firstScreen !== undefined && el.getBoundingClientRect().top >= firstScreen) continue;
    for (const pseudo of ["::before", "::after"]) {
      const computed = view.getComputedStyle(el, pseudo);
      if (["", "none", "normal"].includes(computed.getPropertyValue("content"))) continue;
      for (const name of PSEUDO_PICTURES) {
        const value = computed.getPropertyValue(name);
        const urls = Array.from(value.matchAll(CSS_URL), (m) => m[2]).filter((url) => !/^(data:|#)/.test(url));
        if (urls.length) found.push({ el, pseudo, name, value, urls });
      }
    }
  }
  if (found.length === 0) return;

  const pictures = new Map(
    await Promise.all(
      Array.from(new Set(found.flatMap((f) => f.urls)), async (url) => [url, await load(new URL(url, doc.baseURI).href)] as const),
    ),
  );
  const marks = new Map<Element, number>();
  const rules = found.map(({ el, pseudo, name, value }) => {
    if (!marks.has(el)) marks.set(el, marks.size);
    const held = value.replace(CSS_URL, (whole, _quote, url: string) => (pictures.get(url) ? `url("${pictures.get(url)}")` : whole));
    return `[data-capture-picture="${marks.get(el)}"]${pseudo}{${name}:${held}!important}`;
  });
  for (const [el, n] of marks) el.setAttribute("data-capture-picture", String(n));
  const style = doc.createElement("style");
  style.textContent = rules.join("\n");
  (doc.head ?? doc.documentElement).appendChild(style);
}

/**
 * Put the pictures an `<img>` or an SVG `<image>` shows into the capture's own
 * copy as data.
 *
 * html-to-image does this itself, then waits for each copy to say it has
 * loaded. The copies belong to the preview's document, which runs no scripts,
 * and Safari's engine calls no listener there: the wait never ended, so no
 * page with a picture on its first screen got a cover. It also resolves an
 * address inside a `<picture>` or an `<svg>` against this page rather than the
 * document, in every engine, and left those blank. A picture that is already
 * data is one the library has nothing to fetch or to wait for.
 *
 * Each is held at the size it has, because a new address takes a moment to
 * measure and the library reads sizes at once. `shown` limits it to what is
 * drawn, and nothing is drawn in something that is not; one that will not load
 * becomes the same empty picture as elsewhere.
 */
export async function inlinePictures(
  root: HTMLElement,
  shown: (node: HTMLElement) => boolean = () => true,
  load: (url: string) => Promise<string | null> = dataUrl,
): Promise<void> {
  const view = root.ownerDocument.defaultView;
  const copied = (el: Element | null): boolean => !el || el === root || (shown(el as HTMLElement) && copied(el.parentElement));
  const found = Array.from(root.querySelectorAll<HTMLImageElement | SVGImageElement>("img, image")).flatMap((el) => {
    const address = "currentSrc" in el ? el.currentSrc || el.src : el.href.baseVal;
    return address && !address.startsWith("data:") && copied(el) ? [{ el, url: new URL(address, root.ownerDocument.baseURI).href }] : [];
  });
  const pictures = new Map(
    await Promise.all(Array.from(new Set(found.map((f) => f.url)), async (url) => [url, (await load(url)) ?? PLACEHOLDER] as const)),
  );
  for (const { el, url } of found) {
    const data = pictures.get(url) ?? PLACEHOLDER;
    if (!("currentSrc" in el)) {
      el.removeAttributeNS("http://www.w3.org/1999/xlink", "href");
      el.setAttribute("href", data);
      continue;
    }
    const { width, height } = view?.getComputedStyle(el) ?? { width: "", height: "" };
    if (width && width !== "auto") el.style.setProperty("width", width, "important");
    if (height && height !== "auto") el.style.setProperty("height", height, "important");
    el.src = data;
    el.removeAttribute("srcset");
    if (el.parentElement?.localName === "picture") for (const source of Array.from(el.parentElement.querySelectorAll("source"))) source.remove();
  }
}

/**
 * Draw again and again until two drawings agree, at least `REDRAW_MIN_MS` after
 * the first. Safari's engine calls an SVG ready, and decoded, before the
 * pictures inside a heavy one are: the first drawing leaves them out, and is
 * what starts them decoding. `draw` returns something equal only for equal drawings.
 */
export async function drawUntilSettled(
  draw: () => string,
  wait: (ms: number) => Promise<unknown> = (ms) => timeout(ms, undefined),
): Promise<void> {
  let last = draw();
  for (let waited = REDRAW_EVERY_MS; waited <= REDRAW_MAX_MS; waited += REDRAW_EVERY_MS) {
    await wait(REDRAW_EVERY_MS);
    const next = draw();
    if (next === last && waited >= REDRAW_MIN_MS) return;
    last = next;
  }
}

/**
 * Every style property but the shape of a corner. Safari's engine writes a
 * rounded corner out as one `corner` property, radius and shape together, and
 * cannot read that back inside an image: every rounded corner came out square.
 * Without the shape it writes `border-radius`.
 */
export function withoutCornerShapes(names: Iterable<string>): string[] {
  return Array.from(names).filter((name) => !name.startsWith("corner-"));
}

/** html-to-image's `toCanvas`, and in Safari's engine the same picture drawn until it holds everything. */
async function toPicture(node: HTMLElement, options: NonNullable<Parameters<typeof toCanvas>[1]> & { width: number; height: number }): Promise<HTMLCanvasElement> {
  await inlinePictures(node, options.filter);
  if (!("GestureEvent" in window)) return toCanvas(node, options);
  const img = new Image();
  const includeStyleProperties = withoutCornerShapes(Array.from(window.getComputedStyle(document.documentElement)));
  img.src = await toSvg(node, { ...options, includeStyleProperties });
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = options.width * THUMB_PIXEL_RATIO;
  canvas.height = options.height * THUMB_PIXEL_RATIO;
  const small = document.createElement("canvas");
  small.width = 64;
  small.height = 36;
  const [full, sample] = [canvas.getContext("2d"), small.getContext("2d", { willReadFrequently: true })];
  if (!full || !sample) return canvas;
  await drawUntilSettled(() => {
    full.clearRect(0, 0, canvas.width, canvas.height);
    if (options.backgroundColor) {
      full.fillStyle = options.backgroundColor;
      full.fillRect(0, 0, canvas.width, canvas.height);
    }
    full.drawImage(img, 0, 0, canvas.width, canvas.height);
    sample.clearRect(0, 0, 64, 36);
    sample.drawImage(canvas, 0, 0, 64, 36);
    return sample.getImageData(0, 0, 64, 36).data.join();
  });
  return canvas;
}

/** The colour behind the content, since html-to-image draws the body and not the canvas; null where the document paints none. */
export function backgroundOf(doc: Document): string | null {
  const view = doc.defaultView;
  for (const el of [doc.body, doc.documentElement]) {
    const bg = view?.getComputedStyle(el).backgroundColor;
    if (bg && bg !== "transparent" && bg !== "rgba(0, 0, 0, 0)") return bg;
  }
  return null;
}

/** Images within the first screen that have not finished, waited for up to a limit. */
async function firstScreenImages(doc: Document): Promise<void> {
  const pending = Array.from(doc.images).filter(
    (img) => !img.complete && img.getBoundingClientRect().top < THUMB_STAGE.height,
  );
  if (pending.length === 0) return;
  const settled = Promise.all(
    pending.map(
      (img) =>
        new Promise<void>((resolve) => {
          img.addEventListener("load", () => resolve(), { once: true });
          img.addEventListener("error", () => resolve(), { once: true });
        }),
    ),
  );
  await Promise.race([settled, timeout(SETTLE_TIMEOUT_MS, undefined)]);
}

/** What a page shows in a frame on its first screen: the frame, the document in it, and where it stands. */
interface ShownFrame {
  frame: HTMLIFrameElement;
  inner: Document;
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * The frames a page's first screen shows, each with a document of the page's
 * own origin: a design system's own poster above all, which is the whole of
 * its cover under the tabs (SPEC §25). Another site's frame has no document to
 * read, and one in a hidden panel takes no room; both are left as they are.
 */
export function framesShown(doc: Document): ShownFrame[] {
  return Array.from(doc.querySelectorAll("iframe")).flatMap((frame) => {
    const inner = frame.contentDocument;
    const box = frame.getBoundingClientRect();
    const left = box.left + frame.clientLeft;
    const top = box.top + frame.clientTop;
    const width = frame.clientWidth;
    const height = Math.min(frame.clientHeight, THUMB_STAGE.height - top);
    return inner?.body && width >= 1 && height >= 1 && box.bottom > 0 ? [{ frame, inner, left, top, width, height }] : [];
  });
}

/**
 * Whether a page's cover copies this node. The cover is the first screen: what
 * lies below it is not drawn, so its images are not worth fetching. Nor is a
 * frame in a hidden panel, such as a design's component sheets: html-to-image
 * would copy the document in it whole, and ask for its pictures at addresses
 * resolved against the wrong page. Nor is anything switched off. `height` is
 * where the first screen ends, less for a frame that starts part way down it.
 *
 * `nodeType`, because the nodes belong to the frame's window and fail an
 * `instanceof` from this one.
 */
export function onCover(node: Node, height: number = THUMB_STAGE.height): boolean {
  if (node.nodeType !== 1) return true;
  const el = node as Element;
  const box = el.getBoundingClientRect();
  return box.top < height && !(el.localName === "iframe" && box.width === 0) && !switchedOff(el);
}

/**
 * Settle what a frame shows as the page around it is settled: light whatever
 * this browser prefers, its motion finished, its fonts and first images in.
 * Nothing hidden is revealed, because a reader whose scripts are blocked sees
 * it hidden too, and a menu that waits transparent would open over the cover.
 */
export async function settleFrame(inner: Document): Promise<void> {
  lightColorScheme(inner);
  const style = inner.createElement("style");
  style.textContent = "html,body{overflow:hidden}" + FINAL_STATE_CSS;
  (inner.head ?? inner.documentElement).appendChild(style);
  await Promise.race([inner.fonts?.ready, timeout(SETTLE_TIMEOUT_MS, undefined)]);
  await firstScreenImages(inner);
  inlineSvgStyles(inner, THUMB_STAGE.height);
  await inlinePseudoPictures(inner, THUMB_STAGE.height);
}

/**
 * An empty box standing where a frame stood, so nothing after it moves up.
 *
 * html-to-image draws a frame as its document's body wearing the FRAME's
 * styles, so the page in it lost its background and padding, and everything
 * in it was copied twice. A frame is therefore drawn on its own and laid over
 * the page where it stands; this keeps its place in the page.
 */
export function standIn(frame: HTMLIFrameElement): HTMLElement {
  const computed = frame.ownerDocument.defaultView?.getComputedStyle(frame);
  const box = frame.ownerDocument.createElement("div");
  for (const name of Array.from(computed ?? [])) box.style.setProperty(name, computed!.getPropertyValue(name));
  // A frame is sized even where it is inline; a box is not.
  if (computed?.display === "inline") box.style.display = "inline-block";
  return box;
}

/** Each frame's picture, with a stand-in left in its place; one that cannot be drawn is left to html-to-image. */
async function drawFrames(doc: Document): Promise<{ picture: HTMLCanvasElement; left: number; top: number }[]> {
  const drawn = await Promise.all(
    framesShown(doc).map(async ({ frame, inner, left, top, width, height }) => {
      try {
        await settleFrame(inner);
        const picture = await toPicture(inner.body, {
          width,
          height,
          pixelRatio: THUMB_PIXEL_RATIO,
          // None, where it paints none, so the page shows through it as it does to a reader.
          backgroundColor: backgroundOf(inner) ?? undefined,
          imagePlaceholder: PLACEHOLDER,
          fontEmbedCSS: await embedFontCss(inner),
          cacheBust: false,
          filter: (node) => onCover(node, height),
        });
        return { frame, picture, left, top };
      } catch {
        return null;
      }
    }),
  );
  // Only once every frame is drawn: one taken out of the page loses its document.
  return drawn.flatMap((d) => {
    if (!d) return [];
    d.frame.replaceWith(standIn(d.frame));
    return [{ picture: d.picture, left: d.left, top: d.top }];
  });
}

function toJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
}

/**
 * The fonts a capture embeds, read once per document. Every slide of one
 * carries the same stylesheets, so its fonts are fetched once for all of them;
 * another document carries its own, at another base. Only the document in
 * hand is kept: one capturer makes every cover a workspace visit or the
 * operator's run owes, one document after another, and the first document's
 * fonts used to dress every later one, whose names then broke in a fallback.
 */
export function fontsFor(embed: (doc: Document) => Promise<string> = embedFontCss): (doc: Document) => Promise<string> {
  let held: { base: string; fonts: Promise<string> } | null = null;
  return (doc) => {
    if (held?.base !== doc.baseURI) held = { base: doc.baseURI, fonts: embed(doc) };
    return held.fonts;
  };
}

export function createCapturer(host: Document = document): Capturer {
  let frame: HTMLIFrameElement | null = null;
  const fontsOf = fontsFor();

  function ensureFrame(): HTMLIFrameElement {
    if (frame) return frame;
    frame = host.createElement("iframe");
    frame.setAttribute("sandbox", "allow-same-origin");
    frame.setAttribute("aria-hidden", "true");
    frame.tabIndex = -1;
    frame.style.cssText =
      `position:fixed;top:0;left:0;width:${THUMB_STAGE.width}px;height:${THUMB_STAGE.height}px;` +
      "opacity:0;pointer-events:none;z-index:-1;border:0";
    host.body.appendChild(frame);
    return frame;
  }

  async function capture(html: string, opts: { page?: boolean } = {}): Promise<Captured | null> {
    const el = ensureFrame();
    // Every capture starts as a 1280×720 screen; a slide that needed more grew it last time.
    el.style.width = `${THUMB_STAGE.width}px`;
    el.style.height = `${THUMB_STAGE.height}px`;
    const loaded = new Promise<boolean>((resolve) => {
      el.onload = () => resolve(true);
    });
    el.srcdoc = html;
    if (!(await Promise.race([loaded, timeout(LOAD_TIMEOUT_MS, false)]))) return null;

    const doc = el.contentDocument;
    if (!doc?.body) return null;
    // First, so everything that reads a computed style below reads the light one.
    lightColorScheme(doc);
    revealHidden(doc);
    await Promise.race([doc.fonts.ready, timeout(SETTLE_TIMEOUT_MS, undefined)]);
    if (opts.page) await firstScreenImages(doc);
    // Last, once the reveal pass has settled what everything computes to.
    inlineSvgStyles(doc, opts.page ? THUMB_STAGE.height : undefined);
    await inlinePseudoPictures(doc, opts.page ? THUMB_STAGE.height : undefined);
    const frames = opts.page ? await drawFrames(doc) : [];

    // A slide is laid out as large as its content needs and stored as that
    // content alone (`fitPreview`), as the slide list shows it. A page's cover
    // is its first screen, as before.
    let layout: StageSize = THUMB_STAGE;
    let crop: Box | null = null;
    if (!opts.page) {
      let fit = fitPreview(doc, layout);
      if (fit && (fit.layout.width !== layout.width || fit.layout.height !== layout.height)) {
        layout = fit.layout;
        el.style.width = `${layout.width}px`;
        el.style.height = `${layout.height}px`;
        await nextFrame(doc.defaultView);
        fit = fitPreview(doc, layout);
      }
      crop = fit?.crop ?? null;
    }

    // Read once per document, not once per slide (fontsFor).
    const fonts = fontsOf(doc);

    const drawn = await toPicture(doc.body, {
      width: layout.width,
      height: layout.height,
      pixelRatio: THUMB_PIXEL_RATIO,
      backgroundColor: backgroundOf(doc) ?? "#ffffff",
      imagePlaceholder: PLACEHOLDER,
      fontEmbedCSS: await fonts,
      cacheBust: false,
      filter: opts.page ? (node) => onCover(node) : undefined,
    });

    const onPage = frames.length ? drawn.getContext("2d") : null;
    for (const f of frames) onPage?.drawImage(f.picture, Math.round(f.left * THUMB_PIXEL_RATIO), Math.round(f.top * THUMB_PIXEL_RATIO));

    let canvas = drawn;
    if (crop) {
      const { sx, sy, sw, sh } = cropOnCanvas(crop, THUMB_PIXEL_RATIO, { width: drawn.width, height: drawn.height });
      const cut = host.createElement("canvas");
      cut.width = sw;
      cut.height = sh;
      cut.getContext("2d")?.drawImage(drawn, sx, sy, sw, sh, 0, 0, sw, sh);
      canvas = cut;
    }
    const context = canvas.getContext("2d");
    const uniform = context
      ? isUniform(context.getImageData(0, 0, canvas.width, canvas.height).data)
      : false;
    let blob = await toJpeg(canvas, THUMB_QUALITY);
    if (blob && blob.size > THUMB_MAX_IMAGE_BYTES) blob = await toJpeg(canvas, 0.5);
    if (!blob || blob.size > THUMB_MAX_IMAGE_BYTES) return null;
    return { blob, uniform };
  }

  return {
    capture,
    dispose() {
      frame?.remove();
      frame = null;
    },
  };
}
