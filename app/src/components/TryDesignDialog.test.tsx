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

// Every hand-off button reads one agent choice; here, a stand-in for the account's (ADR 0050).
vi.mock("../agent/choice", () => import("../agent/choiceStub"));

vi.mock("../firestore", () => ({
  listMyDocs: (_me: string, onData: (docs: DocMeta[]) => void) => {
    onData(MINE);
    return () => {};
  },
}));

let posted: Array<Record<string, unknown>> = [];
/** What the preview answers instead of a page: a refusal, with its status and body. */
let refusal: { status: number; body: Record<string, unknown> } | null = null;
beforeEach(() => {
  posted = [];
  refusal = null;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      posted.push(body);
      if (body.op === "preview" && refusal) return new Response(JSON.stringify(refusal.body), { status: refusal.status });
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

  function mount() {
    const onClose = vi.fn();
    render(
      <MemoryRouter>
        <ToastProvider>
          <TryDesignDialog design={{ id: "ledger", title: "Ledger" }} emailLower={ME} onClose={onClose} />
        </ToastProvider>
      </MemoryRouter>,
    );
    return { onClose };
  }

  it("offers a page that sets its own styles to its agent, to make design-aware and then dress in this design", async () => {
    refusal = { status: 409, body: { error: "this page sets its own styles, so no design can dress it until it is design-aware: …", reason: "self-styled" } };
    const writeText = vi.fn(async (_: string) => {});
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    const { onClose } = mount();
    fireEvent.click(screen.getByRole("option", { name: /newest/ }));
    await act(async () => {});
    // Words for the person, not the agent's.
    expect(screen.getByText("This page sets its own styles, so no design can dress it until it is design-aware.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Use Ledger on/ })).toBeNull();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Have your agent make it design-aware" })));
    const text = writeText.mock.calls[0][0];
    expect(text.split("\n")[0]).toBe(`Make the Bikeshed document "newest", at ${window.location.origin}/d/newest (id newest, version v3), design-aware, so that a design system can dress it.`);
    expect(text).toContain(`Follow the steps at ${window.location.origin}/skills/bs-design/references/design-aware.md,`);
    expect(text).toContain('then restyle it in the design system "Ledger" (design: "ledger")');
    expect(onClose).toHaveBeenCalled();
  });

  it("offers no agent for any other refusal, and says it as it is", async () => {
    refusal = { status: 409, body: { error: "restyling waits for the review", unresolvedCount: 2, pendingSuggestions: 0 } };
    mount();
    fireEvent.click(screen.getByRole("option", { name: /newest/ }));
    await act(async () => {});
    expect(screen.queryByRole("button", { name: /design-aware/ })).toBeNull();
    expect(screen.getByRole("button", { name: /Use Ledger on/ }).hasAttribute("disabled")).toBe(true);
  });
});
