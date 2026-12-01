// SPDX-License-Identifier: Apache-2.0
// What the design requests send, what wears a design, who is offered what, and the words for what holds a change back (SPEC §2, §25, §26).

import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError, ConflictError } from "./api";
import {
  designUnreadable,
  designUpdatedWords,
  offersDesign,
  offersInstructions,
  offersRestyle,
  offersUseDesign,
  previewDesign,
  previewSourceEdit,
  readSourceFile,
  refusalWords,
  restyle,
  reviewHeld,
  saveSourceFile,
  setFolderDesign,
  sourceTabs,
  wearsDesign,
} from "./designs";

afterEach(() => vi.unstubAllGlobals());

function answered(reply: unknown = {}) {
  const calls: Array<{ url: string; body: unknown }> = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init?.body)) });
      return new Response(JSON.stringify(reply), { status: 200 });
    }),
  );
  return calls;
}

describe("the requests", () => {
  it("restyles the version on screen, with a note and a link key only when there are any", async () => {
    const calls = answered({ docId: "q3", versionId: "v5", deduped: false });
    await restyle({ docId: "q3", baseVersion: "v4", design: "acme" });
    await restyle({ docId: "q3", baseVersion: "v4", design: null, note: "Plainer", k: "tok" });
    expect(calls).toEqual([
      { url: "/design", body: { op: "restyle", docId: "q3", baseVersion: "v4", design: "acme" } },
      { url: "/design", body: { op: "restyle", docId: "q3", baseVersion: "v4", design: null, note: "Plainer", k: "tok" } },
    ]);
  });

  it("sets and clears a folder's design, and previews a document in one", async () => {
    const calls = answered({ html: "<p>x</p>" });
    await setFolderDesign("clients", "acme");
    await setFolderDesign("clients", null);
    await previewDesign("q3", "acme", "tok");
    await previewDesign("q3", null);
    expect(calls.map((c) => c.body)).toEqual([
      { op: "folder", folderId: "clients", design: "acme" },
      { op: "folder", folderId: "clients", design: null },
      { op: "preview", docId: "q3", design: "acme", k: "tok" },
      { op: "preview", docId: "q3", design: null },
    ]);
  });

  it("reads, previews and saves a source file against the version it opened", async () => {
    const calls = answered({ docId: "acme", versionId: "v3", deduped: false });
    await readSourceFile("acme", "VOICE.md");
    await previewSourceEdit("acme", "DESIGN.md", "<html></html>");
    await saveSourceFile({ docId: "acme", path: "AGENTS.md", baseVersion: "v2", html: "<html></html>", note: "Lean" });
    expect(calls.map((c) => c.body)).toEqual([
      { op: "file", docId: "acme", path: "VOICE.md" },
      { op: "file-preview", docId: "acme", path: "DESIGN.md", html: "<html></html>" },
      { op: "file-save", docId: "acme", path: "AGENTS.md", baseVersion: "v2", html: "<html></html>", note: "Lean" },
    ]);
  });
});

describe("what wears a design", () => {
  const page = (head: string) => new DOMParser().parseFromString(`<html><head>${head}</head><body></body></html>`, "text/html");

  it("is a page that links the design's stylesheet, as the server reads it", () => {
    for (const href of ["_design/design.css", "./_design/design.css", "../_design/design.css", "_design/design.css?v=2"]) {
      expect(wearsDesign(page(`<link rel="stylesheet" href="${href}">`)), href).toBe(true);
    }
  });

  it("is not a page that styles itself, or names the file anywhere else", () => {
    expect(wearsDesign(page('<link rel="stylesheet" href="own.css">'))).toBe(false);
    expect(wearsDesign(page('<link rel="stylesheet" href="https://example.com/_design/design.css">'))).toBe(false);
    expect(wearsDesign(page('<link rel="stylesheet" href="x_design/design.css">'))).toBe(false);
    expect(wearsDesign(null)).toBe(false);
  });
});

describe("what holds a change back", () => {
  it("counts the review's open threads, and which of them are suggested edits", () => {
    expect(reviewHeld(0, 0)).toBeNull();
    expect(reviewHeld(1)).toBe("after the review: 1 open thread");
    expect(reviewHeld(3)).toBe("after the review: 3 open threads");
    expect(reviewHeld(3, 1)).toBe("after the review: 3 open threads, 1 of them a suggested edit");
    expect(reviewHeld(3, 2)).toBe("after the review: 3 open threads, 2 of them suggested edits");
    expect(reviewHeld(1, 1)).toBe("after the review: 1 suggested edit waiting");
    expect(reviewHeld(2, 2)).toBe("after the review: 2 suggested edits waiting");
  });

  it("says a review's refusal by its counts, and anything else in the server's own words", () => {
    const review = new ConflictError("restyling waits for the review: Resolve all comments before publishing a new version.", { unresolvedCount: 3, pendingSuggestions: 0 });
    expect(refusalWords(review, "restyle")).toBe("You can restyle it after the review: 3 open threads.");
    expect(refusalWords(review, "save")).toBe("You can save it after the review: 3 open threads.");
    const stale = new ConflictError("the document is at v5 now, not v4: reload, then restyle", { currentVersion: "v5" });
    expect(refusalWords(stale, "restyle")).toBe("The document is at v5 now, not v4: reload, then restyle.");
    expect(designUnreadable(new ApiError("no design system", 404))).toBe(true);
    expect(designUnreadable(stale)).toBe(false);
  });

  it("says what changed in a design: its note, or the day, or just that it did", () => {
    expect(designUpdatedWords({ title: "Acme", note: "Accent darkened for contrast" }, "3 Dec 2026")).toBe("Acme design updated: Accent darkened for contrast.");
    expect(designUpdatedWords({ title: "Acme" }, "3 Dec 2026")).toBe("Acme design updated on 3 Dec 2026.");
    expect(designUpdatedWords({ title: "Acme" }, null)).toBe("Acme design updated.");
  });
});

describe("who is offered what", () => {
  it("offers Design… to editors of a document or a template, on the version a restyle is made from, never on a design system", () => {
    const base = { signedIn: true, editor: true, kind: "document" as const, writable: true };
    expect(offersDesign(base)).toBe(true);
    expect(offersDesign({ ...base, kind: "template" })).toBe(true);
    expect(offersDesign({ ...base, kind: "design" })).toBe(false);
    expect(offersDesign({ ...base, editor: false })).toBe(false);
    // An older version, or one frozen in the Trash or past its date.
    expect(offersDesign({ ...base, writable: false })).toBe(false);
    expect(offersDesign({ ...base, signedIn: false })).toBe(false);
  });

  it("offers Use this design system to every reader of a design system, signed in or out, and on nothing else", () => {
    expect(offersUseDesign({ kind: "design", signedIn: true })).toBe(true);
    expect(offersUseDesign({ kind: "design", signedIn: false })).toBe(true);
    expect(offersUseDesign({ kind: "template", signedIn: true })).toBe(false);
    expect(offersUseDesign({ kind: "document", signedIn: false })).toBe(false);
  });

  it("offers the instructions to editors always, and to readers where the version may hold them", () => {
    const reader = { signedIn: true, editor: false };
    expect(offersInstructions({ ...reader, version: { files: ["index.html", "AGENTS.md"] } })).toBe(true);
    expect(offersInstructions({ ...reader, version: { files: ["index.html"] } })).toBe(false);
    expect(offersInstructions({ ...reader, version: null })).toBe(true);
    expect(offersInstructions({ signedIn: true, editor: true, version: { files: ["index.html"] } })).toBe(true);
    expect(offersInstructions({ signedIn: false, editor: false, version: { files: ["AGENTS.md"] } })).toBe(false);
  });

  it("offers a restyle when the design has moved on and the person reading can still read it and edit this", () => {
    const base = { design: { outOfDate: true, available: true }, editor: true, canWrite: true, unpublished: false, reading: true };
    expect(offersRestyle(base)).toBe(true);
    expect(offersRestyle({ ...base, design: { outOfDate: false, available: true } })).toBe(false);
    expect(offersRestyle({ ...base, design: { outOfDate: true, available: false } })).toBe(false);
    expect(offersRestyle({ ...base, design: null })).toBe(false);
    expect(offersRestyle({ ...base, editor: false })).toBe(false);
    expect(offersRestyle({ ...base, canWrite: false })).toBe(false);
    expect(offersRestyle({ ...base, unpublished: true })).toBe(false);
    expect(offersRestyle({ ...base, reading: false })).toBe(false);
  });

  it("opens a design system's sources as present, and anything else's instructions alone", () => {
    expect(sourceTabs("design", { files: ["DESIGN.md", "index.html"] }, "DESIGN.md")).toEqual(["DESIGN.md"]);
    expect(sourceTabs("design", { files: ["DESIGN.md", "VOICE.md", "AGENTS.md"] }, "DESIGN.md")).toEqual(["DESIGN.md", "VOICE.md", "AGENTS.md"]);
    // Adding one from the instructions panel opens it beside the rest.
    expect(sourceTabs("design", { files: ["DESIGN.md", "VOICE.md"] }, "AGENTS.md")).toEqual(["DESIGN.md", "VOICE.md", "AGENTS.md"]);
    expect(sourceTabs("document", { files: ["index.html"] }, "AGENTS.md")).toEqual(["AGENTS.md"]);
    expect(sourceTabs("template", null, "AGENTS.md")).toEqual(["AGENTS.md"]);
  });
});
