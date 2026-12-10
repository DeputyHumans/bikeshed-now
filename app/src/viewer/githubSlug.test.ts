// SPDX-License-Identifier: Apache-2.0
// GitHub's anchor for a heading, and the heading a GitHub-style link names in a synced document (SPEC §27).

import { describe, expect, it } from "vitest";
import { OWN_ATTR, SUG_LAYER_ID } from "../brand/dom";
import { githubSlug, headingByGitHubSlug, headingForFragment, idReaching } from "./githubSlug";

function parse(body: string): Document {
  return new DOMParser().parseFromString(`<!DOCTYPE html><html><body>${body}</body></html>`, "text/html");
}

describe("githubSlug", () => {
  it("gives GitHub's anchor for each heading text", () => {
    const vectors: [string, string][] = [
      ["A & B", "a--b"],
      ["Costs (2026)", "costs-2026"],
      ["Café crème", "café-crème"],
      ["user_name", "user_name"],
      ["Hello, World!", "hello-world"],
    ];
    for (const [text, slug] of vectors) expect(githubSlug(text, new Map()), text).toBe(slug);
  });

  it("numbers a repeat from 1, counting every heading before it", () => {
    const seen = new Map<string, number>();
    expect(["Notes", "Notes", "Costs", "Notes"].map((text) => githubSlug(text, seen))).toEqual(["notes", "notes-1", "costs", "notes-2"]);
  });

  it("keeps a mark, a number in any script and a hyphen, and turns every space into its own hyphen", () => {
    expect(githubSlug("Café  ٣ – x-y", new Map())).toBe("café--٣--x-y");
  });
});

/** A synced Markdown page as the server renders it: each heading in a `<section>` with Bikeshed's own id, the heading itself with none. */
const PAGE = `<section id="preamble"><p>Before.</p></section>
  <section id="travel-costs"><h2>Costs</h2><p>Spend wisely.</p></section>
  <section id="notes"><h3>Notes</h3><p>One.</p></section>
  <section id="notes-2"><h3>Notes</h3><p>Two.</p></section>
  <section id="a-b"><h2>A &amp; B</h2><p>Both.</p></section>`;

describe("headingByGitHubSlug", () => {
  it("finds the heading GitHub's anchor names, with or without the user-content- prefix", () => {
    const doc = parse(PAGE);
    const costs = doc.querySelector("#travel-costs h2");
    expect(headingByGitHubSlug(doc, "costs")).toBe(costs);
    expect(headingByGitHubSlug(doc, "user-content-costs")).toBe(costs);
    expect(headingByGitHubSlug(doc, "a--b")).toBe(doc.querySelector("#a-b h2"));
  });

  it("counts repeats in document order across every level, as GitHub does", () => {
    const doc = parse(`<h1>Notes</h1>${PAGE}`);
    expect(headingByGitHubSlug(doc, "notes")?.localName).toBe("h1");
    expect(headingByGitHubSlug(doc, "notes-1")).toBe(doc.querySelector("#notes h3"));
    expect(headingByGitHubSlug(doc, "user-content-notes-2")).toBe(doc.querySelector("#notes-2 h3"));
  });

  it("finds nothing for a slug no heading has, or for an empty one", () => {
    const doc = parse(PAGE);
    expect(headingByGitHubSlug(doc, "spending")).toBeNull();
    expect(headingByGitHubSlug(doc, "Costs")).toBeNull();
    expect(headingByGitHubSlug(doc, "")).toBeNull();
    expect(headingByGitHubSlug(doc, "user-content-")).toBeNull();
  });

  it("reads the document's own headings only, never one in a layer of ours or our words inside one", () => {
    const doc = parse(PAGE);
    // A layer of ours before the page, holding a heading of its own: it neither matches nor shifts GitHub's count.
    const layer = doc.createElement("div");
    layer.id = SUG_LAYER_ID;
    layer.setAttribute(OWN_ATTR, "sug-labels");
    layer.innerHTML = "<h3>Notes</h3><h2>Costs</h2>";
    doc.body.prepend(layer);
    const costs = doc.querySelector("#travel-costs h2")!;
    const own = doc.createElement("span");
    own.setAttribute(OWN_ATTR, "peers");
    own.textContent = " Bo";
    costs.appendChild(own);
    expect(headingByGitHubSlug(doc, "costs")).toBe(costs);
    expect(headingByGitHubSlug(doc, "notes")).toBe(doc.querySelector("#notes h3"));
    expect(headingByGitHubSlug(doc, "notes-1")).toBe(doc.querySelector("#notes-2 h3"));

    // None of its words count, and it takes no place in the count either: two
    // headings GitHub slugs to nothing are "" and "-1" with a heading of ours before them.
    const bare = parse(`<h2 id="first">?</h2><h2 id="second">!</h2>`);
    bare.body.prepend(layer.cloneNode(true));
    expect(headingByGitHubSlug(bare, "-1")).toBe(bare.getElementById("second"));
  });
});

describe("headingForFragment", () => {
  it("is the heading a fragment names by GitHub's anchor, decoded, where nothing in the page has that id or name", () => {
    const doc = parse(`${PAGE}<section id="cafe"><h2>Café crème</h2></section>`);
    expect(headingForFragment(doc, "costs")).toBe(doc.querySelector("#travel-costs h2"));
    expect(headingForFragment(doc, "user-content-costs")).toBe(doc.querySelector("#travel-costs h2"));
    expect(headingForFragment(doc, "caf%C3%A9-cr%C3%A8me")).toBe(doc.querySelector("#cafe h2"));
  });

  it("is null where the browser finds its own target: an id or an <a name>, as written or decoded, and for an empty fragment", () => {
    const doc = parse(`${PAGE}<p id="café">x</p><a name="a--b"></a><h2>Elsewhere</h2>`);
    // Bikeshed's own id "notes" is the first Notes section, and keeps working as it always did.
    expect(headingForFragment(doc, "notes")).toBeNull();
    expect(headingForFragment(doc, "a--b")).toBeNull();
    expect(headingForFragment(doc, "caf%C3%A9")).toBeNull();
    expect(headingForFragment(doc, "")).toBeNull();
    expect(headingForFragment(doc, "%E0%A4%A")).toBeNull();
  });
});

describe("idReaching", () => {
  it("is the heading's own id, or else its section's, where that id finds it", () => {
    const doc = parse(`${PAGE}<section id="own"><h2 id="own-heading">Own</h2></section><h2>Loose</h2>
      <section id="twice"></section><section id="twice"><h2>Shadowed</h2></section>`);
    expect(idReaching(doc.querySelector("#travel-costs h2")!)).toBe("travel-costs");
    expect(idReaching(doc.getElementById("own-heading")!)).toBe("own-heading");
    expect(idReaching(Array.from(doc.querySelectorAll("h2")).find((h) => h.textContent === "Loose")!)).toBeNull();
    // Taken first by another element, so a link to it would land there instead.
    expect(idReaching(doc.querySelector("#twice h2")!)).toBeNull();
  });
});
