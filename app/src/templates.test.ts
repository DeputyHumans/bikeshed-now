// SPDX-License-Identifier: Apache-2.0
// Which design a new document wears and why, who reads it once published, and what the template requests send (SPEC §25, §26).

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  byCategory,
  composePreview,
  copyAsTemplate,
  detailsDesignLine,
  firstPublishWords,
  folderDesign,
  landingPicks,
  makeFromTemplate,
  makingPart,
  putInWords,
  resolveUseDesign,
  useDesignLine,
  type CatalogueItem,
} from "./templates";
import type { FolderMeta } from "./types";

const ME = "me@example.com";

function folder(overrides: Partial<FolderMeta>): FolderMeta {
  return {
    folderId: "f",
    name: "F",
    parentId: null,
    ancestors: [],
    depth: 0,
    ownerEmail: ME,
    members: [ME],
    viewers: [],
    editors: [],
    editorMembers: [ME],
    ...overrides,
  } as FolderMeta;
}

function item(id: string, title: string, folderName: string | null, kind: "template" | "design" = "template"): CatalogueItem {
  return { id, title, kind, description: null, folder: folderName, owner: "owner@example.com", updatedAt: null };
}

describe("the design line", () => {
  const ACME = { id: "acme", title: "Acme" };
  it("says why it is that design", () => {
    expect(useDesignLine(ACME, "folder")).toBe("Acme · this folder's design");
    expect(useDesignLine(ACME, "template")).toBe("Acme · its own design");
    expect(useDesignLine(ACME, "chosen")).toBe("Acme · chosen here");
    expect(useDesignLine(null, null)).toBe("No design");
  });

  it("follows the rule: chosen, else the folder's, else the template's, else none", () => {
    const folderOne = { id: "house", title: "House" };
    expect(resolveUseDesign({ chosen: undefined, folder: folderOne, template: ACME })).toEqual({ design: folderOne, reason: "folder" });
    expect(resolveUseDesign({ chosen: undefined, folder: null, template: ACME })).toEqual({ design: ACME, reason: "template" });
    expect(resolveUseDesign({ chosen: undefined, folder: null, template: null })).toEqual({ design: null, reason: null });
    // Chosen wins, and "No design" is a choice too.
    expect(resolveUseDesign({ chosen: ACME, folder: folderOne, template: null })).toEqual({ design: ACME, reason: "chosen" });
    expect(resolveUseDesign({ chosen: null, folder: folderOne, template: ACME })).toEqual({ design: null, reason: null });
  });

  it("takes a folder's design from the nearest folder that sets one", () => {
    const folders = [
      folder({ folderId: "clients", name: "Clients", design: { id: "acme", title: "Acme" } }),
      folder({ folderId: "invoices", name: "Invoices", parentId: "clients", ancestors: ["clients"], depth: 1 }),
      folder({ folderId: "y2026", name: "2026", parentId: "invoices", ancestors: ["clients", "invoices"], depth: 2, design: { id: "q", title: "Quiet" } }),
    ];
    expect(folderDesign("invoices", folders)).toEqual({ id: "acme", title: "Acme" });
    expect(folderDesign("y2026", folders)).toEqual({ id: "q", title: "Quiet" });
    expect(folderDesign(null, folders)).toBeNull();
  });

  it("says in Details why a document wears what it wears, and when it is gone", () => {
    expect(detailsDesignLine({ title: "Acme", reason: "folder", available: true })).toBe("Acme · its folder's design when it was made");
    expect(detailsDesignLine({ title: "Acme", reason: "template", available: false })).toBe("Acme · its template's design · no longer available");
  });
});

describe("who will read it once it is published", () => {
  it("says only you for no folder or a folder of your own", () => {
    expect(firstPublishWords(undefined, ME)).toBe("Publish: only you will be able to read it");
    expect(firstPublishWords(folder({ name: "Mine" }), ME)).toBe("Publish: only you will be able to read it");
  });

  it("names the folder whose members will", () => {
    expect(firstPublishWords(folder({ name: "Invoices", members: [ME, "fin@example.com"] }), ME)).toBe(
      "Publish: the members of Invoices will be able to read it",
    );
  });

  it("says anyone, when the folder's link or level reaches it", () => {
    const reach = (visibility: "public" | "unlisted") => [{ folderId: "f", visibility, expiresAt: null }];
    expect(firstPublishWords(folder({ name: "Press", reach: reach("public") }), ME)).toBe("Publish: anyone will be able to read it");
    expect(firstPublishWords(folder({ name: "Press", reach: reach("unlisted") }), ME)).toBe("Publish: anyone with Press's link will be able to read it");
  });

  it("puts that under Put in, after the copy's own privacy", () => {
    expect(putInWords(undefined, ME)).toBe("Only you can read it until you publish it, and only you after.");
    expect(putInWords(folder({ name: "Invoices", members: [ME, "fin@example.com"] }), ME)).toBe(
      "Only you can read it until you publish it. Then the members of Invoices will be able to.",
    );
  });
});

describe("the catalogue", () => {
  it("groups the built-ins by category, in the order the server sent them", () => {
    const groups = byCategory([item("a", "Invoice", "Sell and bill"), item("b", "Quote", "Sell and bill"), item("c", "CV", "Career")]);
    expect(groups.map((g) => [g.category, g.items.map((i) => i.title)])).toEqual([
      ["Sell and bill", ["Invoice", "Quote"]],
      ["Career", ["CV"]],
    ]);
  });

  it("picks the landing's four by title, in the landing's order, skipping what is missing", () => {
    const builtIn = [
      item("w", "Agent work report", "Run the team"),
      item("i", "Invoice", "Sell and bill"),
      item("d", "Pitch deck", "Raise and report"),
      item("x", "Invoice", "Design", "design"),
    ];
    expect(landingPicks(builtIn).map((i) => i.id)).toEqual(["i", "d", "w"]);
    expect(landingPicks([])).toEqual([]);
  });
});

describe("the requests", () => {
  afterEach(() => vi.unstubAllGlobals());
  const answered = () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ docId: "new", versionId: "v0" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    return () => JSON.parse(String((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body));
  };

  it("uses a template with POST /template op use, leaving the design to the rule unless one is chosen", async () => {
    let body = answered();
    await makeFromTemplate({ templateId: "template-invoice", title: "Invoice INV-1", folderId: "invoices" });
    expect(body()).toEqual({ op: "use", templateId: "template-invoice", title: "Invoice INV-1", folderId: "invoices" });

    body = answered();
    await makeFromTemplate({ templateId: "cv", folderId: null, design: null, k: "key" });
    expect(body()).toEqual({ op: "use", templateId: "cv", folderId: null, design: null, k: "key" });
  });

  it("copies a document as a template with POST /fork asTemplate", async () => {
    let body = answered();
    await copyAsTemplate("q3-plan", null);
    expect(body()).toEqual({ op: "create", docId: "q3-plan", asTemplate: true });
    body = answered();
    await copyAsTemplate("q3-plan", "layouts");
    expect(body()).toEqual({ op: "create", docId: "q3-plan", asTemplate: true, folderId: "layouts" });
  });
});

describe("the Use panel's preview", () => {
  const PAGE =
    '<!doctype html><html><head><link rel="stylesheet" href="_design/design.css"><link rel="stylesheet" href="own.css"><script>alert(1)</script></head><body><h1>Dana Kim</h1><script src="x.js"></script></body></html>';
  const parse = (html: string) => new DOMParser().parseFromString(html, "text/html");

  it("runs nothing, and resolves the page's files against its own version", () => {
    const doc = parse(composePreview(PAGE, "/content/cv/v2/", undefined));
    expect(doc.querySelectorAll("script")).toHaveLength(0);
    expect(doc.querySelector("base")?.getAttribute("href")).toBe("/content/cv/v2/");
    expect(doc.querySelector("h1")?.textContent).toBe("Dana Kim");
    expect(Array.from(doc.querySelectorAll("link")).map((l) => l.getAttribute("href"))).toEqual(["_design/design.css", "own.css"]);
  });

  it("swaps only the design's stylesheet for the one chosen, or takes it off for none", () => {
    const swapped = parse(composePreview(PAGE, "/content/cv/v2/", "/content/acme/v4/_design/design.css"));
    expect(Array.from(swapped.querySelectorAll("link")).map((l) => l.getAttribute("href"))).toEqual(["/content/acme/v4/_design/design.css", "own.css"]);
    const none = parse(composePreview(PAGE, "/content/cv/v2/", null));
    expect(Array.from(none.querySelectorAll("link")).map((l) => l.getAttribute("href"))).toEqual(["own.css"]);
  });
});

describe("the instructions the Use panel shows", () => {
  it("is the template's part for making a document, not the part a document inherits", () => {
    const agents = [
      "<!-- SPDX -->",
      "",
      "## Making a document from this template",
      "",
      "- **Ask first:** who is billed.",
      "",
      "## Working on a document made from it",
      "",
      "### Rules",
      "- Recheck the totals.",
    ].join("\n");
    expect(makingPart(agents)).toBe("- **Ask first:** who is billed.");
    expect(makingPart("## Rules\n- none")).toBeNull();
  });
});
