// SPDX-License-Identifier: Apache-2.0
// GitHub's anchor for a heading, and the heading a GitHub-style link names in a synced document (SPEC §27).

import { describe, expect, it, vi } from "vitest";
import { OWN_ATTR, SUG_LAYER_ID } from "../brand/dom";
import { anchorForFragment, anchorsOf, githubAnchor, githubSlug, headingByGitHubSlug, idReaching } from "./githubSlug";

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

describe("anchorForFragment", () => {
  it("is the heading a fragment names by GitHub's anchor, decoded, where nothing in the page has that id or name", () => {
    const doc = parse(`${PAGE}<section id="cafe"><h2>Café crème</h2></section>`);
    expect(anchorForFragment(doc, "costs")).toBe(doc.querySelector("#travel-costs h2"));
    expect(anchorForFragment(doc, "user-content-costs")).toBe(doc.querySelector("#travel-costs h2"));
    expect(anchorForFragment(doc, "caf%C3%A9-cr%C3%A8me")).toBe(doc.querySelector("#cafe h2"));
  });

  it("is null where the browser finds its own target: an id or an <a name>, as written or decoded, and for an empty fragment", () => {
    const doc = parse(`${PAGE}<p id="café">x</p><a name="a--b"></a><h2>Elsewhere</h2>`);
    // Bikeshed's own id "notes" is the first Notes section, and keeps working as it always did.
    expect(anchorForFragment(doc, "notes")).toBeNull();
    expect(anchorForFragment(doc, "a--b")).toBeNull();
    expect(anchorForFragment(doc, "caf%C3%A9")).toBeNull();
    expect(anchorForFragment(doc, "")).toBeNull();
    expect(anchorForFragment(doc, "%E0%A4%A")).toBeNull();
  });
});

describe("githubAnchor", () => {
  /** An author's own anchor, which GitHub's page names `user-content-install`, after a heading GitHub slugs `install` too. */
  const OWN = `${PAGE}<section id="setup"><h2>Install</h2></section><p><a id="install"></a>Run the installer.</p>`;

  it("takes user-content-<id> to the author's own element of that id first, as GitHub prefixes every id it renders", () => {
    const doc = parse(OWN);
    expect(githubAnchor(doc, "user-content-install")).toBe(doc.getElementById("install"));
    // Bikeshed's own section ids are ids like any other.
    expect(githubAnchor(doc, "user-content-travel-costs")).toBe(doc.getElementById("travel-costs"));
  });

  it("and only then to the heading GitHub's slug names", () => {
    const doc = parse(OWN);
    expect(githubAnchor(doc, "user-content-costs")).toBe(doc.querySelector("#travel-costs h2"));
    // Without the prefix, an anchor is a heading's slug alone: the id itself was the caller's to find.
    expect(githubAnchor(doc, "install")).toBe(doc.querySelector("#setup h2"));
    expect(githubAnchor(doc, "user-content-nowhere")).toBeNull();
  });

  it("serves a link's fragment the same way, decoded", () => {
    const doc = parse(`${OWN}<span id="caf\u00e9"></span>`);
    expect(anchorForFragment(doc, "user-content-install")).toBe(doc.getElementById("install"));
    expect(anchorForFragment(doc, "user-content-caf%C3%A9")).toBe(doc.getElementById("caf\u00e9"));
  });
});

describe("anchorsOf", () => {
  it("slugs the page's headings once for every lookup made through it, and only when one needs them", () => {
    const doc = parse(PAGE);
    const walks = vi.spyOn(doc, "createTreeWalker");
    const anchors = anchorsOf(doc);
    // The browser's own targets need no slug at all.
    expect(anchors.byFragment("travel-costs")).toBeNull();
    expect(walks).not.toHaveBeenCalled();
    expect(anchors.byFragment("costs")).toBe(doc.querySelector("#travel-costs h2"));
    expect(anchors.byFragment("user-content-notes-1")).toBe(doc.querySelector("#notes-2 h3"));
    expect(anchors.byId("a--b")).toBe(doc.querySelector("#a-b h2"));
    expect(anchors.byFragment("nowhere")).toBeNull();
    expect(walks).toHaveBeenCalledTimes(doc.querySelectorAll("h1, h2, h3, h4, h5, h6").length);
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
