// SPDX-License-Identifier: Apache-2.0
// What an item's kind is, and the space each kind lives in (SPEC §26 "Three spaces").

import { describe, expect, it } from "vitest";
import { kindOf, kindOfView, SPACE } from "./spaces";

describe("kindOf", () => {
  it("reads a template and a design system, and everything else as a document, as the server does", () => {
    expect(kindOf({ kind: "template" })).toBe("template");
    expect(kindOf({ kind: "design" })).toBe("design");
    // Absent is a document, so nothing made before spaces moves.
    for (const item of [{}, { kind: undefined }, { kind: "Template" }, { kind: "document" }, { kind: 3 }, null, undefined]) {
      expect(kindOf(item)).toBe("document");
    }
  });
});

describe("each space", () => {
  it("has its name, its root and what POST /folder calls it, and Documents keeps Everything's address", () => {
    expect([SPACE.document.name, SPACE.document.root, SPACE.document.param]).toEqual(["Documents", "/everything", "documents"]);
    expect([SPACE.template.name, SPACE.template.root, SPACE.template.param]).toEqual(["Templates", "/templates", "templates"]);
    expect([SPACE.design.name, SPACE.design.root, SPACE.design.param]).toEqual(["Design systems", "/designs", "designs"]);
  });

  it("is the space of its root's page, and of no other", () => {
    expect([kindOfView("everything"), kindOfView("templates"), kindOfView("designs")]).toEqual(["document", "template", "design"]);
    for (const view of ["recent", "shared", "folder", "trash"]) expect(kindOfView(view)).toBeNull();
  });
});
