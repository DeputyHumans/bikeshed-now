// SPDX-License-Identifier: Apache-2.0
// What a section of a document is, for reading engagement: its slides, else its headings, else ten bands (SPEC §4 "Engagement").

import { OWN_SELECTOR } from "../brand/dom";
import { scanSlides, slideOf, type Slide } from "../viewer/deck";
import { linkableId, slideTarget } from "../viewer/target";

/**
 * A section is a part of a document an owner would name: a slide, or the run
 * from one heading to the next. Defined once, here, for the collector that
 * measures them and for nothing else; the deck's own idea of a slide is reused
 * rather than restated (`viewer/deck.ts`), so the rail and the engagement panel
 * can never disagree about what slide 4 is.
 *
 * Nothing here writes to the document. Reading only.
 */

/** No more are measured; the rest are folded into the last. */
export const MAX_SECTIONS = 100;
/** A label is the start of a heading or a slide's title. */
export const LABEL_MAX = 80;
/** A document with no headings is cut into this many bands of its height. */
export const BANDS = 10;

export type SectionKind = "slide" | "heading" | "opening" | "band";

export interface Section {
  /** `s<order>`: stable for one layout of one version. */
  key: string;
  kind: SectionKind;
  label: string;
  /** Its words, our own nodes, scripts and styles left out. A band's is a tenth of the whole. */
  words: number;
  /** An id that finds the section again, for a link to it. */
  id?: string;
  /** A slide's number from 1, for a slide with no id. */
  slide?: number;
  /** A slide's `outer`, or the heading that starts it; null for the opening and for bands. */
  el: HTMLElement | null;
}

export type Layout = "slides" | "headings" | "bands";

export interface SectionScan {
  layout: Layout;
  sections: Section[];
  /** The slides, when the layout is theirs: their boxes are the sections' boxes. */
  slides: readonly Slide[];
  /** What a beat says its layout was: totals take only beats of one layout per version. */
  sig: string;
}

const SKIP = "script, style, noscript, template";
const HEADINGS = "h1, h2, h3";

function words(text: string): number {
  const m = text.match(/\S+/g);
  return m ? m.length : 0;
}

/** A heading's text with a `<br>` read as a space, as the deck reads a slide's title. */
function textWithBreaks(node: Node): string {
  if (node.nodeType === 3) return node.nodeValue ?? "";
  if ((node as Element).localName === "br") return " ";
  return Array.from(node.childNodes).map(textWithBreaks).join("");
}

export function clip(text: string, max = LABEL_MAX): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length <= max ? flat : `${flat.slice(0, max - 1).trimEnd()}…`;
}

/** Words in `root`, passing over our own nodes and what is never read. */
function wordsIn(root: Node): number {
  let n = 0;
  const doc = root.ownerDocument ?? (root as Document);
  const walker = doc.createTreeWalker(root, 0x1 | 0x4 /* SHOW_ELEMENT | SHOW_TEXT */, {
    acceptNode(node) {
      if (node.nodeType === 1) {
        const el = node as Element;
        return el.matches(OWN_SELECTOR) || el.matches(SKIP) ? 2 /* REJECT */ : 3 /* SKIP, children still walked */;
      }
      return 1; /* ACCEPT */
    },
  });
  for (let t = walker.nextNode(); t; t = walker.nextNode()) n += words(t.nodeValue ?? "");
  return n;
}

/** Whether the element is drawn at all: a heading in a closed `<details>` or under `display: none` starts nothing. */
function rendered(el: Element): boolean {
  return el.getClientRects().length > 0;
}

/** An id that finds the element again, its own or its section's when the heading opens one. */
function idFor(heading: HTMLElement): string | undefined {
  const doc = heading.ownerDocument;
  const finds = (el: Element | null): boolean => !!el && !!el.id && linkableId(el.id) && doc.getElementById(el.id) === el;
  if (finds(heading)) return heading.id;
  const parent = heading.parentElement;
  if (parent && /^(section|article)$/i.test(parent.localName) && parent.querySelector(HEADINGS) === heading && finds(parent)) {
    return parent.id;
  }
  return undefined;
}

/** FNV-1a, 32 bits, in base 36: a short name for a layout, compared and never reversed. */
export function signature(sections: readonly Pick<Section, "kind" | "label">[]): string {
  let h = 0x811c9dc5;
  const text = sections.map((s) => `${s.kind}:${s.label}`).join("\n");
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${sections.length.toString(36)}-${h.toString(36)}`;
}

function finish(layout: Layout, sections: Section[], slides: readonly Slide[] = []): SectionScan {
  return { layout, sections, slides, sig: signature(sections) };
}

function fromSlides(slides: readonly Slide[]): SectionScan {
  const kept = slides.slice(0, MAX_SECTIONS);
  const sections = kept.map((slide, i): Section => {
    const target = slideTarget(slide);
    // The last measured slide speaks for every slide past the cap.
    const extra = i === kept.length - 1 ? slides.slice(MAX_SECTIONS).reduce((n, s) => n + wordsIn(s.el), 0) : 0;
    return {
      key: `s${i}`,
      kind: "slide",
      label: clip(slide.title),
      words: wordsIn(slide.el) + extra,
      ...(target.kind === "id" ? { id: target.id } : { slide: slide.index + 1 }),
      el: slide.outer,
    };
  });
  return finish("slides", sections, slides);
}

function fromHeadings(doc: Document, headings: HTMLElement[]): SectionScan {
  const body = doc.body;
  const starts = headings.slice(0, MAX_SECTIONS);
  const index = new Map(starts.map((h, i) => [h as Node, i]));
  // One walk: each heading moves the count on to its section, each text node adds to the current one.
  const counts = new Array<number>(starts.length).fill(0);
  let before = 0; // words before the first heading
  let hasMediaBefore = false;
  let current = -1;
  const walker = doc.createTreeWalker(body, 0x1 | 0x4, {
    acceptNode(node) {
      if (node.nodeType === 1) {
        const el = node as Element;
        if (el.matches(OWN_SELECTOR) || el.matches(SKIP)) return 2;
        return 1;
      }
      return 1;
    },
  });
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeType === 1) {
      const at = index.get(n);
      if (at !== undefined) current = at;
      else if (current < 0 && /^(img|svg|video|canvas|picture|iframe)$/i.test((n as Element).localName)) hasMediaBefore = true;
      continue;
    }
    const w = words(n.nodeValue ?? "");
    if (current < 0) before += w;
    else counts[current] += w;
  }
  const sections: Section[] = [];
  if (before > 0 || hasMediaBefore) sections.push({ key: "", kind: "opening", label: "Opening", words: before, el: null });
  starts.forEach((h, i) => {
    const id = idFor(h);
    sections.push({ key: "", kind: "heading", label: clip(textWithBreaks(h)) || "Untitled", words: counts[i], ...(id ? { id } : {}), el: h });
  });
  // An opening takes a place, so with a full set of headings the last two share one.
  while (sections.length > MAX_SECTIONS) {
    const last = sections.pop()!;
    sections[sections.length - 1].words += last.words;
  }
  sections.forEach((s, i) => (s.key = `s${i}`));
  return finish("headings", sections);
}

function fromBands(doc: Document): SectionScan {
  const total = wordsIn(doc.body);
  const each = Math.round(total / BANDS);
  const sections = Array.from({ length: BANDS }, (_, i): Section => ({
    key: `s${i}`,
    kind: "band",
    label: `${i * (100 / BANDS)}–${(i + 1) * (100 / BANDS)} %`,
    words: each,
    el: null,
  }));
  return finish("bands", sections);
}

/**
 * The sections of a document as it stands. A deck by the deck's own rules;
 * else every drawn `h1`–`h3` that is not ours, when there are at least two,
 * with an "Opening" before the first when anything is there; else ten bands.
 */
export function scanSections(doc: Document): SectionScan {
  if (!doc.body) return finish("bands", []);
  const deck = scanSlides(doc);
  if (deck.kind === "slides" && deck.slides.length >= 2) return fromSlides(deck.slides);
  const headings = Array.from(doc.body.querySelectorAll<HTMLElement>(HEADINGS)).filter(
    (h) => !h.closest(OWN_SELECTOR) && !h.closest(SKIP) && rendered(h) && (h.textContent ?? "").trim() !== "",
  );
  if (headings.length >= 2) return fromHeadings(doc, headings);
  return fromBands(doc);
}

/**
 * Which section holds a node, or -1. A slide by containment; a heading's
 * section by document order, the last start at or before the node; a band by
 * where the node is drawn (`bandAt`, given by the caller, who can measure).
 */
export function sectionOfNode(scan: SectionScan, node: Node | null, bandAt?: (node: Node) => number): number {
  if (!node) return -1;
  switch (scan.layout) {
    case "slides": {
      const i = slideOf(scan.slides, node);
      return i >= MAX_SECTIONS ? scan.sections.length - 1 : i;
    }
    case "bands":
      return bandAt ? bandAt(node) : -1;
    case "headings": {
      let found = -1;
      for (let i = 0; i < scan.sections.length; i++) {
        const start = scan.sections[i].el;
        if (!start) {
          found = i; // the opening holds whatever comes before the first heading
          continue;
        }
        if (start === node || start.contains(node) || start.compareDocumentPosition(node) & 4 /* FOLLOWING */) found = i;
        else break;
      }
      return found;
    }
  }
}
