// SPDX-License-Identifier: Apache-2.0
// What an artboard is, how it is named, and how it pages as a slide (SPEC §6d, §20).

import { describe, expect, it } from "vitest";
import { artboardFileName, parseArtboardSize, scanArtboards } from "./artboards";
import { scanSlides } from "./deck";

const doc = (body: string) => new DOMParser().parseFromString(`<!doctype html><html><body>${body}</body></html>`, "text/html");

describe("artboards", () => {
  it("reads WxH with an x or a ×, within 16 to 4096 a side, and nothing else", () => {
    expect(parseArtboardSize("1080x1350")).toEqual({ width: 1080, height: 1350 });
    expect(parseArtboardSize(" 1200 × 628 ")).toEqual({ width: 1200, height: 628 });
    expect(parseArtboardSize("320X50")).toEqual({ width: 320, height: 50 });
    for (const bad of ["", "1080", "1080x", "8x8", "5000x100", "1080x1350px", "-10x10", "1e3x1e3", null, undefined]) {
      expect(parseArtboardSize(bad as string), String(bad)).toBeNull();
    }
  });

  it("lists each in document order, named by data-title, then a heading, then its size, and skips one inside another or one of no size", () => {
    const d = doc(`
      <section data-artboard="1080x1350" data-title="Carousel, card 1"><h2>Ignored, there is a title</h2></section>
      <section data-artboard="1200x628"><h2>  Spring   sale  </h2><div data-artboard="300x250"><h3>Nested</h3></div></section>
      <section data-artboard="300x250"></section>
      <section data-artboard="huge"><h2>Not an artboard</h2></section>`);
    const boards = scanArtboards(d);
    expect(boards.map((b) => [b.index, b.title, b.size.width, b.size.height])).toEqual([
      [0, "Carousel, card 1", 1080, 1350],
      [1, "Spring sale", 1200, 628],
      [2, "Artboard 3, 300 × 250", 300, 250],
    ]);
    expect(scanArtboards(null)).toEqual([]);
  });

  it("names each file by its order, its title and the pixels it holds", () => {
    const [a] = scanArtboards(doc(`<section data-artboard="1080x1350" data-title="Spring: 20% off / today!"></section>`));
    expect(artboardFileName(a, 1)).toBe("01-Spring-20-off-today-1080x1350.png");
    expect(artboardFileName(a, 2)).toBe("01-Spring-20-off-today-2160x2700.png");
  });

  it("two or more artboards page as slides before any other rule; one alone is not a deck", () => {
    const two = doc(`<section data-artboard="1080x1080"><h2>One</h2></section><section data-artboard="1080x1920"><h2>Two</h2></section>`);
    const scan = scanSlides(two);
    expect(scan.kind).toBe("slides");
    if (scan.kind === "slides") expect(scan.slides.map((s) => s.title)).toEqual(["One", "Two"]);
    expect(scanSlides(doc(`<section data-artboard="1080x1080"><h2>One</h2></section><p>Text</p>`)).kind).toBe("none");
  });
});
