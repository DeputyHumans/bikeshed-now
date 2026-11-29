// SPDX-License-Identifier: Apache-2.0
// "Try it on a document": your documents, newest change first, one previewed wearing the design, and using it is a restyle of that one (SPEC §25).

import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ToastProvider } from "./Toast";
import { TRY_ON, TryDesignDialog, documentsToTry } from "./TryDesignDialog";
import type { DocMeta } from "../types";

const ME = "dana@example.com";
const at = (ms: number) => ({ toMillis: () => ms });
const doc = (docId: string, ms: number, extra: Partial<DocMeta> = {}) =>
  ({ docId, title: docId, currentVersion: "v3", ownerEmail: ME, members: [ME], editorMembers: [ME], updatedAt: at(ms), ...extra }) as unknown as DocMeta;

const MINE = [
  doc("older", 1),
  doc("newest", 9, { latest: { at: at(9), description: "Q3 plan, described" } } as unknown as Partial<DocMeta>),
  doc("a-template", 8, { kind: "template" } as Partial<DocMeta>),
  doc("trashed", 7, { trashed: true } as unknown as Partial<DocMeta>),
  doc("theirs", 6, { ownerEmail: "sam@example.com", editorMembers: ["sam@example.com"] }),
];

vi.mock("../firestore", () => ({
  listMyDocs: (_me: string, onData: (docs: DocMeta[]) => void) => {
    onData(MINE);
    return () => {};
  },
}));

let posted: Array<Record<string, unknown>> = [];
beforeEach(() => {
  posted = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      posted.push(body);
      if (body.op === "preview") return new Response(JSON.stringify({ html: `<html><body>${String(body.docId)} in ${String(body.design)}</body></html>`, design: null }), { status: 200 });
      if (body.op === "restyle") return new Response(JSON.stringify({ docId: body.docId, versionId: "v4", deduped: false, design: { id: "ledger", version: "v1", title: "Ledger" } }), { status: 200 });
      return new Response("{}", { status: 200 });
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe("Try it on a document", () => {
  it("offers the documents you can edit, newest change first, never a template, a design or one in the Trash", () => {
    expect(documentsToTry(MINE, ME).map((d) => d.docId)).toEqual(["newest", "older"]);
    const many = Array.from({ length: TRY_ON + 5 }, (_, i) => doc(`d${i}`, i));
    expect(documentsToTry(many, ME)).toHaveLength(TRY_ON);
  });

  it("previews the one chosen wearing the design, and uses it as a restyle of that document's current version", async () => {
    const onClose = vi.fn();
    render(
      <MemoryRouter>
        <ToastProvider>
          <TryDesignDialog design={{ id: "ledger", title: "Ledger" }} emailLower={ME} onClose={onClose} />
        </ToastProvider>
      </MemoryRouter>,
    );
    expect(screen.getByRole("button", { name: "Choose a document" }).hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByRole("option", { name: /newest/ }));
    await act(async () => {});
    expect(posted).toEqual([{ op: "preview", docId: "newest", design: "ledger" }]);
    expect(screen.getByTitle("Preview of newest").getAttribute("srcdoc")).toContain("newest in ledger");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Use Ledger on “newest”" })));
    expect(posted.at(-1)).toEqual({ op: "restyle", docId: "newest", baseVersion: "v3", design: "ledger" });
    expect(screen.getByText("“newest” now wears Ledger, as v4.")).toBeTruthy();
    expect(onClose).toHaveBeenCalled();
  });
});
