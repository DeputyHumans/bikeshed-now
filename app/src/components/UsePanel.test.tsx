// SPDX-License-Identifier: Apache-2.0
// The Use panel says which design and why, files the copy where it is told, and opens it to be filled in (SPEC §25, §26).

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { FolderMeta } from "../types";

vi.mock("../auth", () => ({ useAuth: () => ({ user: { uid: "u1" }, emailLower: "me@example.com", gate: "ready" }) }));
vi.mock("../firestore", () => ({
  getDoc: vi.fn(async () => ({ currentVersion: "v2" })),
  getVersion: vi.fn(async () => ({ versionId: "v2", entry: "index.html" })),
  getPublicDoc: vi.fn(async () => null),
}));

import { UsePanel } from "./UsePanel";
import { ToastProvider } from "./Toast";

const ME = "me@example.com";
const folder = (overrides: Partial<FolderMeta>): FolderMeta =>
  ({ parentId: null, ancestors: [], depth: 0, ownerEmail: ME, members: [ME], viewers: [], editors: [], editorMembers: [ME], ...overrides }) as FolderMeta;

const FOLDERS = [
  folder({ folderId: "career", name: "Career" }),
  folder({ folderId: "clients", name: "Clients", members: [ME, "fin@example.com"], design: { id: "house", title: "House" } }),
  folder({ folderId: "layouts", name: "Layouts", kind: "template" }),
];

const DESIGNS = {
  yours: [{ id: "mine", title: "Mine", kind: "design", description: null, folder: null, owner: ME, updatedAt: null }],
  shared: [],
  usedBefore: [],
  builtIn: [{ id: "plain", title: "Plain", kind: "design", description: null, folder: "Built in", owner: "op@example.com", updatedAt: null }],
};

let posted: Array<{ url: string; body: unknown }> = [];

beforeEach(() => {
  posted = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        posted.push({ url, body: JSON.parse(String(init.body)) });
        return new Response(JSON.stringify({ docId: "dana-kim-cv", versionId: "v0", title: "Dana Kim: CV", unpublished: true }), { status: 200 });
      }
      if (url.startsWith("/template?")) return new Response(JSON.stringify(DESIGNS), { status: 200 });
      if (url.endsWith("AGENTS.md")) return new Response("## Making a document from this template\n\n- Ask for the dates.\n\n## Working on a document made from it\n\nKeep it short.", { status: 200 });
      return new Response('<html><head><link rel="stylesheet" href="_design/design.css"></head><body><h1>Dana Kim</h1></body></html>', { status: 200 });
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

function Where() {
  const at = useLocation();
  return <output data-testid="where">{at.pathname + at.search}</output>;
}

function mount(props: Partial<Parameters<typeof UsePanel>[0]> = {}) {
  const onClose = vi.fn();
  render(
    <MemoryRouter initialEntries={["/templates"]}>
      <ToastProvider>
        <Routes>
          <Route path="*" element={<Where />} />
        </Routes>
        <UsePanel
          target={{ id: "cv", title: "CV", design: { id: "acme", title: "Acme" } }}
          folders={FOLDERS}
          onClose={onClose}
          {...props}
        />
      </ToastProvider>
    </MemoryRouter>,
  );
  return { onClose };
}

const line = () => screen.getByTestId("design-line").textContent;
const settle = () => act(async () => {});

describe("the Use panel", () => {
  it("previews the template inert, and shows its instructions for agents", async () => {
    mount();
    await settle();
    const frame = screen.getByTitle("Preview of CV") as HTMLIFrameElement;
    expect(frame.getAttribute("sandbox")).toBe("allow-same-origin");
    expect(frame.getAttribute("srcdoc")).toContain("<h1>Dana Kim</h1>");
    expect(frame.getAttribute("srcdoc")).toContain('<base href="/content/cv/v2/">');
    expect(screen.getByText("Instructions for agents")).toBeTruthy();
    expect(screen.getByText("- Ask for the dates.")).toBeTruthy();
    expect(screen.queryByText("Keep it short.")).toBeNull();
  });

  it("says the design is the template's own until the folder chosen has one, and why", async () => {
    mount();
    await settle();
    expect(line()).toBe("Acme · its own design");
    fireEvent.click(screen.getByRole("button", { name: /Put in/ }));
    fireEvent.click(within(screen.getByRole("listbox", { name: "Put in" })).getByRole("option", { name: "Clients" }));
    expect(line()).toBe("House · this folder's design");
    expect(screen.getByText("Only you can read it until you publish it. Then the members of Clients will be able to.")).toBeTruthy();
    // The preview is dressed in it.
    await settle();
    expect(screen.getByTitle("Preview of CV").getAttribute("srcdoc")).toContain('href="/content/house/v2/_design/design.css"');
  });

  it("offers only Documents folders, and starts in the one the person came from", async () => {
    mount({ fromFolderId: "career" });
    await settle();
    expect(screen.getByRole("button", { name: /Put in/ }).textContent).toBe("Documents ▸ Career");
    fireEvent.click(screen.getByRole("button", { name: /Put in/ }));
    const options = within(screen.getByRole("listbox", { name: "Put in" })).getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(["Documents (no folder)", "Career", "Clients"]);
  });

  it("never starts in a template folder", async () => {
    mount({ fromFolderId: "layouts" });
    await settle();
    expect(screen.getByRole("button", { name: /Put in/ }).textContent).toBe("Documents");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Use this template" })));
    expect(posted[0].body).toMatchObject({ folderId: null });
  });

  it("uses the template with the title and folder chosen, and opens the copy in the editor", async () => {
    const { onClose } = mount({ fromFolderId: "career" });
    await settle();
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Dana Kim: CV" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Use this template" })));
    expect(posted).toEqual([{ url: "/template", body: { op: "use", templateId: "cv", title: "Dana Kim: CV", folderId: "career" } }]);
    expect(onClose).toHaveBeenCalled();
    expect(screen.getByTestId("where").textContent).toBe("/d/dana-kim-cv?edit=1");
  });

  it("sends the design chosen, and null for No design", async () => {
    mount();
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Change" }));
    await settle();
    const designs = () => within(screen.getByRole("listbox", { name: "Design" })).getAllByRole("option").map((o) => o.textContent);
    expect(designs()).toEqual(["Plain", "Mine", "No design"]);
    fireEvent.click(screen.getByRole("option", { name: "Mine" }));
    expect(line()).toBe("Mine · chosen here");
    fireEvent.click(screen.getByRole("button", { name: "Change" }));
    fireEvent.click(screen.getByRole("option", { name: "No design" }));
    expect(line()).toBe("No design");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Use this template" })));
    expect(posted[0].body).toEqual({ op: "use", templateId: "cv", title: "CV", folderId: null, design: null });
  });
});
