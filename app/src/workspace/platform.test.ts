// SPDX-License-Identifier: Apache-2.0
// Built in drawn beside a person's own: the platform folders and items as records, kept once each, and the viewer's trail (SPEC §13, §26).

import { describe, expect, it } from "vitest";

import { NO_CATALOGUE, type Catalogue, type CatalogueItem, type PlatformFolder } from "../templates";
import type { DocMeta, FolderMeta } from "../types";
import { breadcrumbFor, locationOf } from "./tree";
import { builtInFolders, platformOf, viewerTrail, withPlatform } from "./platform";

const pf = (folderId: string, name: string, kind: "template" | "design", ancestors: string[] = []): PlatformFolder => ({
  folderId,
  name,
  parentId: ancestors[ancestors.length - 1] ?? null,
  kind,
  ancestors,
  ...(ancestors.length ? {} : { platform: true as const }),
});
const ci = (id: string, title: string, kind: "template" | "design", folderId: string, extra: Partial<CatalogueItem> = {}): CatalogueItem => ({
  id,
  title,
  kind,
  description: null,
  folder: null,
  folderId,
  mine: false,
  updatedAt: "2026-11-20T10:00:00.000Z",
  ...extra,
});

/** Templates ▸ Built in ▸ Career, and Design systems ▸ Built in ▸ Calm, as a non-member is answered. */
const CATALOGUE: Catalogue = {
  ...NO_CATALOGUE,
  folders: [
    pf("t-root", "Built in", "template"),
    pf("d-root", "Built in", "design"),
    pf("career", "Career", "template", ["t-root"]),
    pf("calm", "Calm", "design", ["d-root"]),
  ],
  builtIn: [
    ci("template-cv", "CV", "template", "career", { thumb: { versionId: "v2", rev: 4, cover: "k1" } }),
    ci("editorial", "Editorial", "design", "calm"),
  ],
};

describe("the platform folders as records", () => {
  it("draws each folder and item as the workspace's own records are drawn, naming nobody", () => {
    const platform = platformOf(CATALOGUE);
    expect(platform.folders.map((f) => [f.folderId, f.name, f.parentId, f.kind, f.ancestors])).toEqual([
      ["t-root", "Built in", null, "template", []],
      ["d-root", "Built in", null, "design", []],
      ["career", "Career", "t-root", "template", ["t-root"]],
      ["calm", "Calm", "d-root", "design", ["d-root"]],
    ]);
    const cv = platform.docs.find((d) => d.docId === "template-cv")!;
    expect([cv.title, cv.kind, cv.folderId, cv.ownerEmail, cv.members, cv.thumb]).toEqual([
      "CV", "template", "career", "", [], { versionId: "v2", rev: 4, cover: "k1" },
    ]);
    // Its time, read the way a record's is.
    expect(cv.updatedAt.toMillis()).toBe(Date.parse("2026-11-20T10:00:00.000Z"));
    expect(locationOf(cv.folderId, platform.folders, "template")).toBe("Built in / Career");
    expect(platformOf(null)).toEqual(platformOf(NO_CATALOGUE));
  });

  it("keeps the person's own record of anything they are listed both ways, and adds the rest after", () => {
    // A superadmin is a member of every platform folder and item (§26), so their listeners return them too.
    const platform = platformOf(CATALOGUE);
    const own = { docId: "template-cv", title: "CV", editorMembers: ["boss@example.com"] } as unknown as DocMeta;
    const mine = { docId: "mine", title: "Mine" } as unknown as DocMeta;
    const docs = withPlatform([mine, own], platform.docs, (d) => d.docId);
    expect(docs.map((d) => d.docId)).toEqual(["mine", "template-cv", "editorial"]);
    expect(docs[1]).toBe(own);
    // Nothing to add, and the list is the one it was given, so nothing that depends on it runs again.
    const both = [...docs];
    expect(withPlatform(both, platform.docs, (d) => d.docId)).toBe(both);
  });

  it("knows a folder for built in by its root, one made inside since the listing came included", () => {
    const platform = platformOf(CATALOGUE);
    const fresh = { folderId: "new", name: "Letters", parentId: "career", ancestors: ["t-root", "career"] } as unknown as FolderMeta;
    const theirs = { folderId: "mine", name: "Mine", parentId: null, ancestors: [] } as unknown as FolderMeta;
    // A superadmin's own record of a root says so itself, even before any listing has answered.
    const root = { folderId: "other-root", name: "Built in", parentId: null, ancestors: [], platform: true } as unknown as FolderMeta;
    const ids = builtInFolders([...platform.folders, fresh, theirs, root], platform);
    expect([...ids].sort()).toEqual(["calm", "career", "d-root", "new", "other-root", "t-root"]);
    // Being public is not being built in: nothing infers it from a folder's visibility.
    const open = { ...theirs, folderId: "open", visibility: "public" } as unknown as FolderMeta;
    expect(builtInFolders([open], platform).has("open")).toBe(false);
  });
});

describe("the viewer's trail", () => {
  it("starts in a design system's own space and runs through its platform folders for a reader who is no member", () => {
    const trail = viewerTrail({ docId: "editorial", record: null, projection: { kind: "design" }, folders: [], platform: platformOf(CATALOGUE) });
    expect(trail.kind).toBe("design");
    expect(trail.folderId).toBe("calm");
    expect(breadcrumbFor(trail.folderId, trail.folders).map((f) => f.name)).toEqual(["Built in", "Calm"]);
  });

  it("reads a member's record first, its folder and kind both", () => {
    const folders = [{ folderId: "mine", name: "Mine", parentId: null, ancestors: [], kind: "design" }] as unknown as FolderMeta[];
    const trail = viewerTrail({
      docId: "editorial",
      record: { kind: "design", folderId: "mine" },
      projection: null,
      folders,
      platform: platformOf(CATALOGUE),
    });
    expect([trail.kind, trail.folderId]).toEqual(["design", "mine"]);
    expect(breadcrumbFor(trail.folderId, trail.folders).map((f) => f.name)).toEqual(["Mine"]);
  });
});
