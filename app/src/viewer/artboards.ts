// SPDX-License-Identifier: Apache-2.0
// What an artboard is: an element of an exact size a document marks `data-artboard="WxH"` (SPEC §6d, §20).

/**
 * A social post, an ad or a phone screen is made to an exact size, and is
 * worth something only as an image of that size. A document says which of
 * its elements are artboards with `data-artboard="1080x1350"` (an `x` or a
 * `×`), and names each with `data-title` or a heading. The viewer pages
 * through them as slides, and Images…, under Download in ⋮, renders each at its size.
 *
 * The attribute is the document's own, like `class="slide"`: it is not one
 * of Bikeshed's decorations, which are stripped by value (`brand/dom.ts`).
 */

export const ARTBOARD_ATTR = "data-artboard";

/** The smallest and largest side an artboard may declare, in CSS pixels. */
export const ARTBOARD_MIN = 16;
export const ARTBOARD_MAX = 4096;

export interface ArtboardSize {
  width: number;
  height: number;
}

export interface Artboard {
  index: number;
  title: string;
  size: ArtboardSize;
  el: HTMLElement;
}

/** `1080x1350` or `1080×1350` to a size, or null when it is not one within bounds. */
export function parseArtboardSize(value: string | null | undefined): ArtboardSize | null {
  const m = /^\s*(\d{2,4})\s*[x×]\s*(\d{2,4})\s*$/i.exec(String(value ?? ""));
  if (!m) return null;
  const width = Number(m[1]);
  const height = Number(m[2]);
  const ok = (n: number) => n >= ARTBOARD_MIN && n <= ARTBOARD_MAX;
  return ok(width) && ok(height) ? { width, height } : null;
}

function titleOf(el: Element, index: number, size: ArtboardSize): string {
  const given = el.getAttribute("data-title")?.trim();
  if (given) return given;
  const heading = el.querySelector("h1, h2, h3, h4")?.textContent?.replace(/\s+/g, " ").trim();
  if (heading) return heading.length > 80 ? `${heading.slice(0, 79)}…` : heading;
  return `Artboard ${index + 1}, ${size.width} × ${size.height}`;
}

/**
 * Every artboard in a document, in document order. One inside another is
 * the outer one's content, not an artboard of its own.
 */
export function scanArtboards(doc: Document | null): Artboard[] {
  if (!doc?.body) return [];
  const marked = Array.from(doc.querySelectorAll<HTMLElement>(`[${ARTBOARD_ATTR}]`)).filter(
    (el) => !el.parentElement?.closest(`[${ARTBOARD_ATTR}]`),
  );
  const out: Artboard[] = [];
  for (const el of marked) {
    const size = parseArtboardSize(el.getAttribute(ARTBOARD_ATTR));
    if (!size) continue;
    out.push({ index: out.length, title: titleOf(el, out.length, size), size, el });
  }
  return out;
}

/** A file name for an artboard's image: its title and size, safe in any file system. */
export function artboardFileName(a: Artboard, scale: number): string {
  const base = a.title.replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || `artboard-${a.index + 1}`;
  const w = a.size.width * scale;
  const h = a.size.height * scale;
  return `${String(a.index + 1).padStart(2, "0")}-${base}-${w}x${h}.png`;
}
