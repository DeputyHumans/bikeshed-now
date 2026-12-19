// SPDX-License-Identifier: Apache-2.0
// What a section is: slides, else headings, else bands; our own nodes never count (SPEC §4 "Engagement").

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BANDS, MAX_SECTIONS, scanSections, sectionOfNode, signature } from "./sections";

/** jsdom draws nothing, so every element reads as undrawn; this draws all but those marked hidden. */
function drawAllBut(hidden = "[data-undrawn]") {
  Object.defineProperty(Element.prototype, "getClientRects", {
    configurable: true,
    value(this: Element) {
      return this.closest(hidden) ? [] : [{ top: 0, left: 0, width: 10, height: 10 }];
    },
  });
}

function docOf(html: string): Document {
  const doc = document.implementation.createHTMLDocument("t");
  doc.body.innerHTML = html;
  return doc;
}

beforeEach(() => drawAllBut());
afterEach(() => {
  delete (Element.prototype as { getClientRects?: unknown }).getClientRects;
});

describe("sections by heading", () => {
  const html = `
    <p>Three opening words</p>
    <h2 id="alpha">Alpha</h2><p>one two three</p>
    <section id="beta-sec"><h3>Beta<br>part</h3><p>four five</p></section>
    <h2>Gamma</h2><p>six</p>`;

  it("starts a section at each drawn heading, with an Opening before the first", () => {
    const scan = scanSections(docOf(html));
    expect(scan.layout).toBe("headings");
    expect(scan.sections.map((s) => [s.key, s.kind, s.label, s.words, s.id])).toEqual([
      ["s0", "opening", "Opening", 3, undefined],
      ["s1", "heading", "Alpha", 4, "alpha"],
      // A <br> is a space; the section's id stands in for a heading that opens it.
      ["s2", "heading", "Beta part", 4, "beta-sec"],
      ["s3", "heading", "Gamma", 2, undefined],
    ]);
  });

  it("has no Opening when nothing comes before the first heading", () => {
    const scan = scanSections(docOf(`<h2>A</h2><p>x</p><h2>B</h2><p>y</p>`));
    expect(scan.sections.map((s) => s.kind)).toEqual(["heading", "heading"]);
  });

  it("passes over our own nodes, scripts and undrawn headings", () => {
    const scan = scanSections(
      docOf(`
        <h2>Real one</h2><p>a b</p>
        <div data-bshd="sug-labels"><h2>Ours</h2><p>never counted</p></div>
        <details data-undrawn><h2>Folded away</h2></details>
        <script>var x = "not words";</script>
        <h2>Real two</h2><p>c</p>`),
    );
    // A folded heading starts nothing, but its words are still the section's: a reader can open it.
    expect(scan.sections.map((s) => [s.label, s.words])).toEqual([
      ["Real one", 6],
      ["Real two", 3],
    ]);
  });

  it("an author's own data-bshd value is theirs, not ours, and counts", () => {
    const scan = scanSections(docOf(`<h2>One</h2><div data-bshd="mine"><h2>Two</h2></div>`));
    expect(scan.sections.map((s) => s.label)).toEqual(["One", "Two"]);
  });

  it("folds the headings past the cap into the last section, an Opening included", () => {
    const many = Array.from({ length: MAX_SECTIONS + 20 }, (_, i) => `<h2>H${i}</h2><p>w</p>`).join("");
    for (const lead of ["", "<p>opening</p>"]) {
      const scan = scanSections(docOf(lead + many));
      expect(scan.sections).toHaveLength(MAX_SECTIONS);
      const total = scan.sections.reduce((n, s) => n + s.words, 0);
      expect(total).toBe((MAX_SECTIONS + 20) * 2 + (lead ? 1 : 0));
    }
  });

  it("finds the section a node is in by document order", () => {
    const doc = docOf(html);
    const scan = scanSections(doc);
    expect(sectionOfNode(scan, doc.querySelector("p"))).toBe(0);
    expect(sectionOfNode(scan, doc.querySelector("#alpha"))).toBe(1);
    expect(sectionOfNode(scan, doc.querySelector("#beta-sec p"))).toBe(2);
    expect(sectionOfNode(scan, doc.body.lastElementChild)).toBe(3);
    expect(sectionOfNode(scan, null)).toBe(-1);
  });
});

describe("sections of a deck", () => {
  it("are its slides, named as the rail names them, linked by id or number", () => {
    const doc = docOf(`
      <section class="slide" id="intro"><h2>Intro</h2><p>a b</p></section>
      <section class="slide"><h2>Middle</h2></section>
      <section class="slide"><h2>End</h2><p>c</p></section>`);
    const scan = scanSections(doc);
    expect(scan.layout).toBe("slides");
    expect(scan.sections.map((s) => [s.label, s.words, s.id, s.slide])).toEqual([
      ["Intro", 3, "intro", undefined],
      ["Middle", 1, undefined, 2],
      ["End", 2, undefined, 3],
    ]);
    expect(sectionOfNode(scan, doc.querySelectorAll("p")[1])).toBe(2);
  });
});

describe("a document without headings", () => {
  it("is cut into bands, each given a tenth of its words", () => {
    const scan = scanSections(docOf(`<p>${"word ".repeat(40)}</p><h2>Only one</h2>`));
    expect(scan.layout).toBe("bands");
    expect(scan.sections).toHaveLength(BANDS);
    expect(scan.sections[0]).toMatchObject({ kind: "band", label: "0–10 %", words: 4 });
    expect(scan.sections[9].label).toBe("90–100 %");
  });

  it("a band holds what the caller measures there", () => {
    const doc = docOf(`<p>x</p>`);
    const scan = scanSections(doc);
    expect(sectionOfNode(scan, doc.querySelector("p"), () => 7)).toBe(7);
    expect(sectionOfNode(scan, doc.querySelector("p"))).toBe(-1);
  });
});

describe("the layout's signature", () => {
  it("is the same for the same layout and differs when a label does", () => {
    const a = signature([{ kind: "heading", label: "One" }, { kind: "heading", label: "Two" }]);
    expect(signature([{ kind: "heading", label: "One" }, { kind: "heading", label: "Two" }])).toBe(a);
    expect(signature([{ kind: "heading", label: "One" }, { kind: "heading", label: "Too" }])).not.toBe(a);
    expect(a).toMatch(/^[0-9a-z]+-[0-9a-z]+$/);
  });
});
