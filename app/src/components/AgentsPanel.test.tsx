// SPDX-License-Identifier: Apache-2.0
// Instructions for agents show an item's AGENTS.md inert, headed by who reads it, with Add or Edit for its editors alone (SPEC §26).

import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AgentsPanel } from "./AgentsPanel";

let file: { exists: boolean; html: string };
let asked: Array<Record<string, unknown>> = [];

beforeEach(() => {
  asked = [];
  file = { exists: true, html: "<html><body><h1>Instructions for agents</h1><p>Recheck the totals.</p></body></html>" };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init?: RequestInit) => {
      asked.push(JSON.parse(String(init?.body)));
      return new Response(JSON.stringify({ path: "AGENTS.md", version: "v3", markdown: "", ...file }), { status: 200 });
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

function mount(props: Partial<Parameters<typeof AgentsPanel>[0]> = {}) {
  const onEdit = vi.fn();
  render(<AgentsPanel docId="invoice-14" kind="document" version="v3" canEdit={false} onEdit={onEdit} onClose={() => {}} {...props} />);
  return { onEdit };
}
const settle = () => act(async () => {});

describe("Instructions for agents", () => {
  it("shows the file as rendered, in a frame that runs nothing, headed by who reads it", async () => {
    mount({ linkKey: "tok" });
    await settle();
    expect(asked).toEqual([{ op: "file", docId: "invoice-14", path: "AGENTS.md", k: "tok" }]);
    const frame = screen.getByTitle("Instructions for agents") as HTMLIFrameElement;
    expect(frame.getAttribute("sandbox")).toBe("");
    expect(frame.getAttribute("srcdoc")).toContain("<p>Recheck the totals.</p>");
    expect(screen.getByText("Readers and their agents see these.")).toBeTruthy();
  });

  it("is a reader's to read, with nothing to change", async () => {
    mount();
    await settle();
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Add instructions for agents" })).toBeNull();
  });

  it("gives an editor Edit, which opens them", async () => {
    const { onEdit } = mount({ canEdit: true });
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it("gives an editor of an item with none Add instructions for agents, and a reader the plain fact", async () => {
    file = { exists: false, html: "<html><body><h1>Instructions for agents</h1></body></html>" };
    mount({ canEdit: true, kind: "template" });
    await settle();
    expect(screen.queryByTitle("Instructions for agents")).toBeNull();
    expect(screen.getByText(/This template has no instructions for agents\. Add some to tell agents how to work with it\./)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add instructions for agents" })).toBeTruthy();
  });

  it("says why an editor cannot change them yet", async () => {
    mount({ canEdit: true, editBlocked: "Publish it first: until then its instructions can't be saved." });
    await settle();
    const edit = screen.getByRole("button", { name: "Edit" }) as HTMLButtonElement;
    expect(edit.disabled).toBe(true);
    expect(edit.title).toBe("Publish it first: until then its instructions can't be saved.");
  });
});
