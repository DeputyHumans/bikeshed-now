// SPDX-License-Identifier: Apache-2.0
// Which design a new document wears and why, who reads it once published, and what the template requests send (SPEC §25, §26).

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  copyAsTemplate,
  detailsDesignLine,
  fetchCatalogue,
  fetchCataloguePage,
  fetchDesignPage,
  firstPublishNotice,
  firstPublishWords,
  folderDesign,
  LANDING_TEMPLATES,
  landingPicks,
  makeFromTemplate,
  putInWords,
  readership,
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
  return { id, title, kind, description: null, folder: folderName, mine: false, updatedAt: null };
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
    // Chosen when it was made, or since by a restyle, which records it as chosen too.
    expect(detailsDesignLine({ title: "Acme", reason: "chosen", available: true })).toBe("Acme · chosen for it");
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

describe("the readership a first publish announces, and Share repeats", () => {
  const reach = (visibility: "public" | "unlisted", expiresAt: number | null = null) => [{ folderId: "f", visibility, expiresAt }];

  it("is Private, behind a lock, for no folder or a folder only you are in", () => {
    const alone = { words: "only you", level: "private", label: "Private", icon: "lock" };
    expect(readership(undefined, ME)).toEqual(alone);
    expect(readership(folder({ name: "Mine" }), ME)).toEqual(alone);
  });

  it("is Shared through the folder, with the people mark, when others are in it", () => {
    expect(readership(folder({ name: "Sales", members: [ME, "fin@example.com"] }), ME)).toEqual({
      words: "the members of Sales",
      level: "shared",
      label: "Shared through Sales",
      icon: "team",
      through: "Sales",
    });
  });

  it("is Public through the folder, with the globe, when anyone can read what is in it", () => {
    expect(readership(folder({ name: "Sales", members: [ME, "fin@example.com"], reach: reach("public") }), ME)).toEqual({
      words: "anyone",
      level: "public",
      label: "Public through Sales",
      icon: "globe",
      through: "Sales",
    });
  });

  it("is Anyone with the link through the folder, with the eye, when its link reaches it, and not once that link has ended", () => {
    expect(readership(folder({ name: "Sales", reach: reach("unlisted") }), ME)).toEqual({
      words: "anyone with Sales's link",
      level: "unlisted",
      label: "Anyone with the link, through Sales",
      icon: "eye",
      through: "Sales",
    });
    expect(readership(folder({ name: "Sales", reach: reach("unlisted", Date.now() - 1000) }), ME).level).toBe("private");
  });

  it("words the notice from it: who can read it, then the status that opens Share", () => {
    expect(firstPublishNotice(undefined, ME)).toEqual({ message: "Published. Only you can read it.", label: "Private", icon: "lock" });
    expect(firstPublishNotice(folder({ name: "Sales", members: [ME, "fin@example.com"] }), ME)).toEqual({
      message: "Published. The members of Sales can read it.",
      label: "Shared through Sales",
      icon: "team",
    });
    expect(firstPublishNotice(folder({ name: "Sales", reach: reach("public") }), ME)).toEqual({
      message: "Published. Anyone can read it.",
      label: "Public through Sales",
      icon: "globe",
    });
    expect(firstPublishNotice(folder({ name: "Sales", reach: reach("unlisted") }), ME)).toEqual({
      message: "Published. Anyone with Sales's link can read it.",
      label: "Anyone with the link, through Sales",
      icon: "eye",
    });
  });
});

describe("the catalogue", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("picks the landing's four by id, in the landing's order, whatever they are called now, skipping what is missing", () => {
    // The ids are the catalogue's slugs (content/templates/*/*/manifest.json),
    // which stay put when a superadmin renames one in its folder (SPEC §26).
    expect(LANDING_TEMPLATES).toEqual(["template-invoice", "template-client-proposal", "template-pitch-deck", "template-agent-work-report"]);
    const builtIn = [
      item("template-agent-work-report", "Agent report", "Built in ▸ Run the team"),
      item("someone-elses-invoice", "Invoice", "Built in ▸ Sell and bill"),
      item("template-invoice", "Bill a client", "Built in ▸ Sell and bill"),
      item("template-pitch-deck", "Pitch deck", "Built in ▸ Raise and report"),
    ];
    expect(landingPicks(builtIn).map((i) => i.id)).toEqual(["template-invoice", "template-pitch-deck", "template-agent-work-report"]);
    expect(landingPicks([])).toEqual([]);
  });

  it("reads the platform folders and whether the caller keeps them, and asks for both spaces when given none", async () => {
    const folders = [{ folderId: "root", name: "Built in", parentId: null, kind: "template", ancestors: [], platform: true }];
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ builtIn: [], folders, maintains: true }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await fetchCatalogue(null)).toEqual({ yours: [], shared: [], usedBefore: [], recent: [], builtIn: [], folders, maintains: true });
    expect((fetchMock.mock.calls[0] as unknown as [string])[0]).toBe("/template?");
    // Signed out the answer has neither the person's lists nor any say in keeping the folders.
    fetchMock.mockImplementation(async () => new Response(JSON.stringify({ builtIn: [] }), { status: 200 }));
    expect(await fetchCatalogue("designs")).toMatchObject({ folders: [], maintains: false });
    expect((fetchMock.mock.calls[1] as unknown as [string])[0]).toBe("/template?space=designs");
  });

  it("keeps how many each list holds in all, which says when a list was cut", async () => {
    const sources = { recent: 2, team: 150, yours: 350, builtIn: 62, folders: { quiet: 7 } };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ yours: [], sources }), { status: 200 })));
    expect((await fetchCatalogue("designs")).sources).toEqual(sources);
  });

  it("asks for one page of one list of designs, under a search and facets, from a cursor", async () => {
    const page = { items: [item("zinnia", "Zinnia Notebook", null, "design")], next: null, total: 1, sources: { recent: 0, team: 0, yours: 1, builtIn: 0, folders: {} } };
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(page), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await fetchDesignPage({ source: "all", q: "zinnia notebook", facets: "ground:dark,type:serif", cursor: "25" })).toEqual(page);
    expect((fetchMock.mock.calls[0] as unknown as [string])[0]).toBe("/template?space=designs&source=all&q=zinnia+notebook&facets=ground%3Adark%2Ctype%3Aserif&cursor=25");
    await fetchDesignPage({ source: "yours", q: "", facets: "", cursor: "50" });
    expect((fetchMock.mock.calls[1] as unknown as [string])[0]).toBe("/template?space=designs&source=yours&cursor=50");
  });

  it("pages templates the same way, in their own space and with no facets", async () => {
    const page = { items: [item("invoice", "Invoice", null)], next: null, total: 1, sources: { recent: 0, team: 0, yours: 0, builtIn: 1, folders: {} } };
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(page), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await fetchCataloguePage("templates", { source: "builtin", q: "invoice", facets: "", cursor: "0" })).toEqual(page);
    expect((fetchMock.mock.calls[0] as unknown as [string])[0]).toBe("/template?space=templates&source=builtin&q=invoice&cursor=0");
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

describe("who reads it on GitHub as well", () => {
  const root = folder({ folderId: "hb", name: "Handbook", sync: { root: "hb", conn: "c1", isRoot: true, state: "connected", repo: "acme/handbook", visibility: "private" } });
  const inside = folder({ folderId: "plans", name: "Plans", sync: { root: "hb", conn: "c1" } });

  it("leaves a synced folder's readership as it is: Share says GitHub on its own row", () => {
    expect(readership(inside, ME)).toEqual(readership(folder({ folderId: "plans", name: "Plans" }), ME));
    expect(Object.keys(readership(inside, ME))).not.toContain("github");
  });

  it("says nothing of GitHub for a folder with no marker, root or not", () => {
    expect(firstPublishNotice(folder({ name: "Mine" }), ME, null).message).toBe("Published. Only you can read it.");
    expect(firstPublishNotice(folder({ name: "Mine" }), ME, root).message).toBe("Published. Only you can read it.");
    expect(putInWords(folder({ name: "Mine" }), ME, root)).toBe("Only you can read it until you publish it, and only you after.");
  });

  it("falls back to GitHub, without the repository, when the root is not in the list", () => {
    expect(firstPublishNotice(inside, ME, null).message).toBe("Published. Only you can read it. It also goes to GitHub.");
    expect(firstPublishWords(inside, ME, null)).toBe("Publish: only you will be able to read it. It also goes to GitHub");
  });

  it("promises nothing while the folder's mapping is being disconnected", () => {
    const going = folder({ folderId: "hb", name: "Handbook", sync: { root: "hb", conn: "c1", isRoot: true, state: "removing", repo: "acme/handbook", visibility: "private" } });
    expect(firstPublishNotice(inside, ME, going).message).toBe("Published. Only you can read it.");
    expect(firstPublishWords(inside, ME, going)).toBe("Publish: only you will be able to read it");
    expect(putInWords(inside, ME, going)).toBe("Only you can read it until you publish it, and only you after.");
  });

  it("adds the sentence to the first-publish notice, the button and Put in", () => {
    expect(firstPublishNotice(inside, ME, root).message).toBe("Published. Only you can read it. It also goes to acme/handbook on GitHub.");
    expect(firstPublishWords(inside, ME, root)).toBe("Publish: only you will be able to read it. It also goes to acme/handbook on GitHub");
    expect(putInWords(inside, ME, null)).toBe("Only you can read it until you publish it, and only you after. It also goes to GitHub.");
    expect(firstPublishNotice(folder({ name: "Mine" }), ME).message).toBe("Published. Only you can read it.");
  });
});
