// SPDX-License-Identifier: Apache-2.0
// What the delete-forever dialog says will go: each kind counted in the product's words, in one sentence (SPEC §4 "Deleted forever").

import { describe, expect, it, vi } from "vitest";

vi.mock("./api", () => ({ get: vi.fn(), post: vi.fn() }));

import { purgeSentence, type PurgeSummary } from "./purge";

const none = { document: 0, template: 0, design: 0 };

describe("purgeSentence", () => {
  it("names one item by what it is, a document's included", () => {
    expect(purgeSentence({ kind: "document", item: "template", title: "CV", versions: 3 })).toBe(
      "The template “CV” and all 3 of its versions, with their comments, will be deleted for good.",
    );
    expect(purgeSentence({ kind: "document", item: "design", title: "Acme", versions: 1 })).toBe("The design system “Acme” will be deleted for good, with its comments.");
    expect(purgeSentence({ kind: "document", item: "document", title: "Memo", versions: 2 })).toBe(
      "The document “Memo” and all 2 of its versions, with their comments, will be deleted for good.",
    );
  });

  it("counts everything in the Trash by kind, leaving out a kind it has none of", () => {
    const all = (items: Partial<typeof none>, folders: number): PurgeSummary => ({
      kind: "all",
      documents: Object.values({ ...none, ...items }).reduce((a, b) => a + b, 0),
      folders,
      items: { ...none, ...items },
    });
    expect(purgeSentence(all({ template: 1, design: 1 }, 1))).toBe("Everything in your Trash, 1 template, 1 design system and 1 folder, will be deleted for good.");
    expect(purgeSentence(all({ document: 2 }, 0))).toBe("Everything in your Trash, 2 documents, will be deleted for good.");
    expect(purgeSentence(all({ document: 1, template: 2, design: 3 }, 2))).toBe(
      "Everything in your Trash, 1 document, 2 templates, 3 design systems and 2 folders, will be deleted for good.",
    );
  });

  it("counts a folder's contents by kind, and what other people own that stays", () => {
    expect(
      purgeSentence({ kind: "folder", title: "Letters", documents: 2, folders: 0, theirs: 1, items: { ...none, template: 2 }, theirItems: { ...none, template: 1 } }),
    ).toBe("The folder “Letters” and 2 templates of yours in it will be deleted for good. 1 template that other people own will stay in their Trash.");
    expect(purgeSentence({ kind: "folder", title: "Empty", documents: 0, folders: 0, theirs: 0, items: none, theirItems: none })).toBe(
      "The folder “Empty” will be deleted for good.",
    );
  });

  it("names a built-in as one, and a built-in folder's contents as everyone's, not the reader's", () => {
    expect(purgeSentence({ kind: "document", item: "template", title: "CV", versions: 3, builtIn: true })).toBe(
      "The built-in template “CV” and all 3 of its versions, with their comments, will be deleted for good.",
    );
    expect(
      purgeSentence({ kind: "folder", title: "Built in", documents: 1, folders: 0, theirs: 0, items: { ...none, design: 1 }, theirItems: none, builtIn: true }),
    ).toBe("The built-in folder “Built in” and 1 design system in it will be deleted for good.");
  });

  it("reads a server that counts no kinds as counting documents, as it did", () => {
    expect(purgeSentence({ kind: "all", documents: 2, folders: 1 })).toBe("Everything in your Trash, 2 documents and 1 folder, will be deleted for good.");
    expect(purgeSentence({ kind: "folder", title: "Q3", documents: 1, folders: 0, theirs: 2 })).toBe(
      "The folder “Q3” and 1 document of yours in it will be deleted for good. 2 documents that other people own will stay in their Trash.",
    );
    expect(purgeSentence({ kind: "document", title: "Memo", versions: 1 })).toBe("The document “Memo” will be deleted for good, with its comments.");
  });
});
