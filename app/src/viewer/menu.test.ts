// SPDX-License-Identifier: Apache-2.0
// The viewer's ⋮ for every kind of reader and document: its groups, its two submenus, and how short it stays (SPEC §7, ADR 0057).

import { describe, expect, it, vi } from "vitest";
import { tidySeparators, type MenuEntry, type MenuItem } from "../components/Menu";
import { withoutShown } from "../components/ViewerToolbar";
import { submenu, viewerMenu, type ViewerMenuInput } from "./menu";

const GITHUB: MenuEntry[] = [{ id: "gh-open", label: "Open on GitHub ↗", onSelect: () => {} }];

/** An owner's Markdown document synced to GitHub, read on a laptop: the menu reported crowded on 2026-12-14. */
function input(o: Partial<ViewerMenuInput> = {}): ViewerMenuInput {
  return {
    markdown: true,
    source: true,
    files: 2,
    artboards: 0,
    condensed: false,
    deck: false,
    others: { shown: true, set: vi.fn() },
    notes: null,
    signedIn: true,
    member: true,
    owner: true,
    sharer: true,
    kind: "document",
    template: false,
    trashed: false,
    unpublished: false,
    forkVersion: false,
    forking: false,
    rename: true,
    upload: true,
    design: true,
    instructions: true,
    scripts: false,
    github: GITHUB,
    on: {
      html: vi.fn(),
      source: vi.fn(),
      zip: vi.fn(),
      print: vi.fn(),
      image: vi.fn(),
      slideLink: vi.fn(),
      rename: vi.fn(),
      upload: vi.fn(),
      design: vi.fn(),
      instructions: vi.fn(),
      scripts: vi.fn(),
      marking: vi.fn(),
      share: vi.fn(),
      fork: vi.fn(),
      makeTemplate: vi.fn(),
      tryDesign: vi.fn(),
      details: vi.fn(),
      stats: vi.fn(),
      trash: vi.fn(),
      restore: vi.fn(),
    },
    ...o,
  };
}

/** What a reader sees: the menu less what the bar shows, its separators tidied as Menu draws them. */
const shown = (entries: MenuEntry[], bar: string[] = []) => tidySeparators(withoutShown(entries, bar));
const rows = (entries: MenuEntry[]) => entries.filter((e): e is MenuItem => !("separator" in e) && !("heading" in e));
const labels = (entries: MenuEntry[]) => rows(entries).map((e) => e.label);
const inside = (entries: MenuEntry[], id: string) => labels((rows(entries).find((e) => e.id === id)?.items ?? []) as MenuEntry[]);

describe("the viewer's ⋮ (ADR 0057)", () => {
  it("is eleven rows in five groups for the owner of a synced Markdown document, where it was twenty-eight", () => {
    const menu = shown(viewerMenu(input()), ["share"]);
    expect(menu.map((e) => ("separator" in e ? "—" : (e as MenuItem).label))).toEqual([
      "Download",
      "Hide comments and cursors",
      "—",
      "Rename…",
      "Upload a new version…",
      "Settings",
      "—",
      "Fork…",
      "Make a template from this…",
      "—",
      "Details and versions…",
      "Activity…",
      "Open on GitHub ↗",
      "—",
      "Move to Trash",
    ]);
    expect(inside(menu, "download")).toEqual(["Rendered HTML", "Markdown source", "All files (.zip)", "Image…"]);
    expect(inside(menu, "settings")).toEqual(["Design…", "Instructions for agents…", "Marking on exports…"]);
  });

  it("lists no versions and no headings: Details lists every version, and separators group the rows", () => {
    const menu = viewerMenu(input());
    expect(menu.some((e) => "heading" in e)).toBe(false);
    expect(labels(menu).some((l) => /^v\d/.test(l))).toBe(false);
  });

  const readers: [string, Partial<ViewerMenuInput>][] = [
    ["owner", {}],
    ["editor", { owner: false }],
    ["member who reads", { owner: false, rename: false, upload: false, design: false, instructions: false }],
    ["stranger signed in", { member: false, owner: false, sharer: false, rename: false, upload: false, design: false, instructions: false }],
    ["signed out", { signedIn: false, member: false, owner: false, sharer: false, rename: false, upload: false, design: false, instructions: false }],
  ];
  const documents: [string, Partial<ViewerMenuInput>][] = [
    ["HTML page", { markdown: false, source: false, files: 1, github: [] }],
    ["Markdown, synced", {}],
    ["deck with notes, synced", { deck: true, notes: { shown: true, set: vi.fn() }, markdown: false, source: false, artboards: 3 }],
    ["copy not yet published", { unpublished: true }],
    ["in the Trash", { trashed: true }],
    ["template", { kind: "template", template: true }],
    ["design system", { kind: "design", design: false }],
    ["older version", { forkVersion: true }],
    ["on a phone", { condensed: true }],
    ["with scripts", { scripts: true }],
  ];
  const every = readers.flatMap(([who, r]) => documents.map(([what, d]) => [`${who}, ${what}`, { ...r, ...d }] as const));
  /** What DocViewer's bar shows in the one slot: Share for its members, Fork for everyone else, neither before a first publish. */
  const barOf = (m: ViewerMenuInput) => (m.unpublished ? [] : m.member && m.sharer && !m.trashed ? ["share"] : ["fork"]);

  it.each(every)("%s: no more than thirteen rows, each submenu of two or more, separators only between rows", (_, o) => {
    const menu = shown(viewerMenu(input(o)), barOf(input(o)));
    expect(rows(menu).length).toBeLessThanOrEqual(o.condensed ? 14 : 13);
    for (const row of rows(menu)) if (row.items) expect(rows(row.items as MenuEntry[]).length).toBeGreaterThanOrEqual(2);
    expect("separator" in menu[0]).toBe(false);
    expect("separator" in menu[menu.length - 1]).toBe(false);
    menu.forEach((e, i) => {
      if ("separator" in e) expect("separator" in menu[i - 1]).toBe(false);
    });
  });

  it("draws Settings flat for a reader with one setting, and leaves it out with none", () => {
    // A reader of a version with an AGENTS.md reads it; they choose no design and mark no export.
    const reader = viewerMenu(input({ member: false, owner: false, sharer: false, design: false, instructions: true }));
    expect(labels(reader)).toContain("Instructions for agents…");
    expect(labels(reader)).not.toContain("Settings");
    const none = viewerMenu(input({ member: false, owner: false, sharer: false, design: false, instructions: false }));
    expect(labels(none).filter((l) => /Settings|Design…|Instructions|Marking/.test(l))).toEqual([]);
  });

  it("keeps the way to its scripts in Settings, where they can be stopped once they run", () => {
    expect(inside(viewerMenu(input({ scripts: true })), "settings")).toEqual(["Design…", "Instructions for agents…", "Scripts…", "Marking on exports…"]);
    const reader = viewerMenu(input({ member: false, owner: false, sharer: false, design: false, instructions: false, scripts: true }));
    expect(labels(reader)).toContain("Scripts…");
  });

  it("tells a member that Details holds the versions, and nobody else, who are shown none there", () => {
    expect(labels(viewerMenu(input()))).toContain("Details and versions…");
    expect(labels(viewerMenu(input({ member: false, owner: false, sharer: false })))).toContain("Details…");
  });

  it("downloads what the version holds: HTML always, its Markdown, its files, its artboards, and on a phone Print", () => {
    expect(inside(viewerMenu(input({ markdown: false, source: false, files: 1 })), "download")).toEqual(["HTML", "Image…"]);
    expect(inside(viewerMenu(input({ artboards: 4 })), "download")).toContain("Images…");
    expect(inside(viewerMenu(input({ condensed: true })), "download")).toEqual(["Rendered HTML", "Markdown source", "All files (.zip)", "Print or save as PDF", "Image…"]);
  });

  it("names the copy for what is copied", () => {
    const fork = (o: Partial<ViewerMenuInput>) => rows(viewerMenu(input(o))).find((e) => e.id === "fork")?.label;
    expect(fork({})).toBe("Fork…");
    expect(fork({ forkVersion: true })).toBe("Fork this version…");
    expect(fork({ kind: "template", template: true })).toBe("Copy the template…");
    expect(fork({ kind: "template", template: true, forkVersion: true })).toBe("Copy this version of the template…");
  });

  it("says why sharing and copying wait for a copy not yet published", () => {
    const menu = rows(viewerMenu(input({ unpublished: true })));
    for (const id of ["share", "fork", "make-template"]) {
      const row = menu.find((e) => e.id === id);
      expect(row?.disabled, id).toBe(true);
      expect(row?.reason, id).toMatch(/^Publish it first/);
    }
  });

  it("offers Restore for its owner in the Trash, and no sharing or marking there", () => {
    const menu = labels(viewerMenu(input({ trashed: true })));
    expect(menu).toContain("Restore from Trash");
    expect(menu).not.toContain("Move to Trash");
    expect(menu).not.toContain("Share…");
    expect(inside(viewerMenu(input({ trashed: true })), "settings")).not.toContain("Marking on exports…");
  });

  it("offers a design system's page Try it on a document…, and no template from it", () => {
    const menu = labels(viewerMenu(input({ kind: "design", design: false })));
    expect(menu).toContain("Try it on a document…");
    expect(menu).not.toContain("Make a template from this…");
  });

  it("lists a deck's slide link and its notes switch with the other reading rows", () => {
    const menu = viewerMenu(input({ deck: true, notes: { shown: true, set: vi.fn() } }));
    expect(labels(menu).slice(0, 4)).toEqual(["Download", "Copy link to this slide", "Hide comments and cursors", "Hide speaker notes"]);
  });

  it("does what each row says", () => {
    const i = input({ deck: true, scripts: true });
    const all = rows(viewerMenu(i)).flatMap((e) => (e.items ? rows(e.items as MenuEntry[]) : [e]));
    const wired: Record<string, keyof ViewerMenuInput["on"]> = {
      html: "html",
      source: "source",
      zip: "zip",
      image: "image",
      "copy-slide-link": "slideLink",
      rename: "rename",
      "upload-version": "upload",
      design: "design",
      agents: "instructions",
      scripts: "scripts",
      marking: "marking",
      share: "share",
      fork: "fork",
      "make-template": "makeTemplate",
      details: "details",
      stats: "stats",
      trash: "trash",
    };
    for (const [id, action] of Object.entries(wired)) {
      all.find((e) => e.id === id)?.onSelect?.();
      expect(i.on[action], id).toHaveBeenCalledOnce();
    }
    all.find((e) => e.id === "others")?.onSelect?.();
    expect(i.others.set).toHaveBeenCalledWith(false);
  });
});

describe("submenu", () => {
  const a = { id: "a", label: "A" };
  const b = { id: "b", label: "B" };
  it("is a row that drills into two or more, the one row itself for one, and nothing for none", () => {
    expect(submenu("s", "S", [a, b])).toEqual([{ id: "s", label: "S", items: [a, b] }]);
    expect(submenu("s", "S", [a])).toEqual([a]);
    expect(submenu("s", "S", [])).toEqual([]);
  });
});
