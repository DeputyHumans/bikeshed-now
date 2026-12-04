// SPDX-License-Identifier: Apache-2.0
// "Make a template from this…" copies as-is into Templates, warning first, or hands the general one to an agent (SPEC §26).

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MakeTemplateDialog } from "./MakeTemplateDialog";
import { ToastProvider } from "./Toast";
import type { FolderMeta } from "../types";
// Every hand-off button reads one agent choice; here, a stand-in for the account's (ADR 0050).
vi.mock("../agent/choice", () => import("../agent/choiceStub"));

const FOLDERS = [
  { folderId: "plans", name: "Plans", parentId: null, ancestors: [], depth: 0, members: [] },
  { folderId: "layouts", name: "Layouts", parentId: null, ancestors: [], depth: 0, members: [], kind: "template" },
] as unknown as FolderMeta[];

let posted: unknown[] = [];
beforeEach(() => {
  posted = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init?: RequestInit) => {
      posted.push(JSON.parse(String(init?.body)));
      return new Response(JSON.stringify({ docId: "q3-plan-template", versionId: "v1", title: "Q3 plan" }), { status: 200 });
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

function Where() {
  return <output data-testid="where">{useLocation().pathname}</output>;
}

function mount() {
  const onClose = vi.fn();
  render(
    <MemoryRouter initialEntries={["/d/q3-plan"]}>
      <ToastProvider>
        <Routes>
          <Route path="*" element={<Where />} />
        </Routes>
        <MakeTemplateDialog doc={{ id: "q3-plan", title: "Q3 plan", version: "v4" }} folders={FOLDERS} onClose={onClose} />
      </ToastProvider>
    </MemoryRouter>,
  );
  return { onClose };
}

describe("Make a template from this", () => {
  it("warns that its words go to everyone who uses it, and offers only template folders", () => {
    mount();
    expect(screen.getByText("Its words, names and numbers go to everyone who uses it.")).toBeTruthy();
    const options = within(screen.getByRole("listbox", { name: "Put the template in" })).getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(["Templates (no folder)", "Layouts"]);
  });

  it("copies it as a template into the folder chosen, and opens the copy", async () => {
    mount();
    fireEvent.click(screen.getByRole("option", { name: "Layouts" }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Copy it as a template" })));
    expect(posted).toEqual([{ op: "create", docId: "q3-plan", asTemplate: true, folderId: "layouts" }]);
    expect(screen.getByTestId("where").textContent).toBe("/d/q3-plan-template");
  });

  it("copies it into the Templates root when no folder is chosen", async () => {
    mount();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Copy it as a template" })));
    expect(posted).toEqual([{ op: "create", docId: "q3-plan", asTemplate: true }]);
  });

  it("hands the general template to the agent: the procedure's address, and this document's", async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    const { onClose } = mount();
    fireEvent.click(screen.getByRole("button", { name: "Send to your agent" }));
    expect(await screen.findByText("Copied: paste it to your agent")).toBeTruthy();
    const text = (writeText.mock.calls[0] as unknown as [string])[0];
    expect(text.split("\n")[0]).toMatch(new RegExp(`^Make a general template from the Bikeshed document ".+", at ${window.location.origin}/d/q3-plan `));
    expect(text).toContain(`${window.location.origin}/skills/bs-design/references/templates.md`);
    expect(text).not.toContain("AGENTS.md comes first");
    expect(onClose).toHaveBeenCalled();
    expect(posted).toEqual([]);
  });
});
