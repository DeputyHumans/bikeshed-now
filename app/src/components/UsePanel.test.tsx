// SPDX-License-Identifier: Apache-2.0
// The Use panel says which design and why, files the copy where it is told, and opens it to be filled in (SPEC §25, §26).

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { FolderMeta } from "../types";

vi.mock("../auth", () => ({ useAuth: () => ({ user: { uid: "u1" }, emailLower: "me@example.com", gate: "ready" }) }));
vi.mock("../firestore", () => ({
  getDoc: vi.fn(async () => ({ currentVersion: "v2" })),
  getVersion: vi.fn(async () => ({ versionId: "v2", entry: "index.html" })),
  getPublicDoc: vi.fn(async () => null),
}));

import { getVersion } from "../firestore";
import { UsePanel } from "./UsePanel";
import { ToastProvider } from "./Toast";
// Every hand-off button reads one agent choice; here, a stand-in for the account's (ADR 0050).
vi.mock("../agent/choice", () => import("../agent/choiceStub"));

const ME = "me@example.com";
const folder = (overrides: Partial<FolderMeta>): FolderMeta =>
  ({ parentId: null, ancestors: [], depth: 0, ownerEmail: ME, members: [ME], viewers: [], editors: [], editorMembers: [ME], ...overrides }) as FolderMeta;

const FOLDERS = [
  folder({ folderId: "career", name: "Career" }),
  folder({ folderId: "clients", name: "Clients", members: [ME, "fin@example.com"], design: { id: "house", title: "House" } }),
  folder({ folderId: "layouts", name: "Layouts", kind: "template" }),
];

const DESIGNS = {
  yours: [{ id: "mine", title: "Mine", kind: "design", description: null, folder: null, mine: true, updatedAt: null }],
  shared: [],
  usedBefore: [],
  builtIn: [{ id: "plain", title: "Plain", kind: "design", description: null, folder: "Built in", mine: false, updatedAt: null }],
};

let posted: Array<{ url: string; body: Record<string, unknown> }> = [];
/** What `op: "preview"` answers for a design: the server's page, or a refusal. */
let previews: (design: string | null) => Response;
const used = () => posted.filter((p) => p.url === "/template");
const asked = () => posted.filter((p) => p.body.op === "preview").map((p) => p.body.design);

beforeEach(() => {
  posted = [];
  previews = (design) =>
    new Response(JSON.stringify({ html: `<html><body><h1>Dana Kim</h1><p>in ${design ?? "none"}</p></body></html>`, design: null }), { status: 200 });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;
        posted.push({ url, body });
        if (body.op === "preview") return previews(body.design as string | null);
        if (url === "/folder") return new Response(JSON.stringify({ folderId: "new-1", name: body.name }), { status: 200 });
        if (body.op === "file") {
          return new Response(JSON.stringify({ path: "AGENTS.md", version: "v2", exists: true, markdown: "", html: "<html><body><h2>Making a document from this template</h2><ul><li>Ask for the dates.</li></ul></body></html>" }), { status: 200 });
        }
        return new Response(JSON.stringify({ docId: "dana-kim-cv", versionId: "v0", title: "Dana Kim: CV", unpublished: true }), { status: 200 });
      }
      if (url.startsWith("/template?space=templates")) {
        const cv = { id: "cv", title: "CV", kind: "template", description: null, folder: null, mine: true, updatedAt: null, design: { id: "acme", title: "Acme" } };
        return new Response(JSON.stringify({ yours: [cv], shared: [], usedBefore: [], builtIn: [] }), { status: 200 });
      }
      if (url.startsWith("/template?")) return new Response(JSON.stringify(DESIGNS), { status: 200 });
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

/** Where the picker looks, by the name on its side. */
const look = (name: string) =>
  fireEvent.click(within(screen.getByRole("navigation", { name: "Where to look" })).getAllByRole("button").find((b) => b.querySelector(".design-source-name")?.textContent === name)!);

describe("the Use panel", () => {
  it("previews the template as the server dresses it in the design the rule picked, inert, and asks nothing before that is known", async () => {
    mount();
    await settle();
    const frame = screen.getByTitle("Preview of CV") as HTMLIFrameElement;
    expect(frame.getAttribute("sandbox")).toBe("allow-same-origin");
    expect(frame.getAttribute("srcdoc")).toContain("<h1>Dana Kim</h1><p>in acme</p>");
    // One preview, in its own design: none of no design first.
    expect(asked()).toEqual(["acme"]);
  });

  it("opened from the template's own page, finds its design first, and previews nothing in no design meanwhile", async () => {
    mount({ target: { id: "cv", title: "CV" } });
    await settle();
    await settle();
    expect(line()).toBe("Acme · its own design");
    expect(asked()).toEqual(["acme"]);
  });

  it("shows its instructions for agents in the panel its page has, read from the server, inert", async () => {
    mount();
    await settle();
    expect(posted.find((p) => p.body.op === "file")?.body).toEqual({ op: "file", docId: "cv", path: "AGENTS.md" });
    const details = screen.getByText("Instructions for agents", { selector: "summary" }).closest("details") as HTMLElement;
    const frame = within(details).getByTitle("Instructions for agents") as HTMLIFrameElement;
    expect(frame.getAttribute("sandbox")).toBe("");
    expect(frame.getAttribute("srcdoc")).toContain("<li>Ask for the dates.</li>");
    expect(within(details).getByText("Readers and their agents see these.")).toBeTruthy();
  });

  it("says the design is the template's own until the folder chosen has one, and why", async () => {
    mount();
    await settle();
    expect(line()).toBe("Acme · its own design");
    fireEvent.click(screen.getByRole("button", { name: /Put in/ }));
    fireEvent.click(within(screen.getByRole("listbox", { name: "Put in" })).getByRole("option", { name: "Clients" }));
    expect(line()).toBe("House · this folder's design");
    expect(screen.getByText("Only you can read it until you publish it. Then the members of Clients will be able to.")).toBeTruthy();
    // The preview is dressed in it, by the server.
    await settle();
    expect(asked()).toEqual(["acme", "house"]);
    expect(screen.getByTitle("Preview of CV").getAttribute("srcdoc")).toContain("in house");
  });

  it("shows the template as it is where no design can dress it", async () => {
    previews = () => new Response(JSON.stringify({ error: "this page sets its own styles" }), { status: 409 });
    mount();
    await settle();
    const frame = screen.getByTitle("Preview of CV") as HTMLIFrameElement;
    expect(frame.hasAttribute("srcdoc")).toBe(false);
    expect(frame.getAttribute("src")).toBe("/content/cv/v2/index.html");
    expect(frame.getAttribute("sandbox")).toBe("allow-same-origin");
  });

  it("offers only Documents folders, and starts in the one the person came from", async () => {
    mount({ fromFolderId: "career" });
    await settle();
    expect(screen.getByRole("button", { name: /Put in/ }).textContent).toBe("Documents ▸ Career");
    fireEvent.click(screen.getByRole("button", { name: /Put in/ }));
    const options = within(screen.getByRole("listbox", { name: "Put in" })).getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(["Documents (no folder)", "Career", "Clients"]);
  });

  it("says under Put in that a synced folder sends it to GitHub too, with the repository when the root is in the list", async () => {
    const root = folder({ folderId: "hb", name: "Handbook", sync: { root: "hb", conn: "c1", isRoot: true, state: "connected", repo: "acme/handbook", visibility: "private" } });
    const sub = folder({ folderId: "plans", name: "Plans", parentId: "hb", ancestors: ["hb"], depth: 1, sync: { root: "hb", conn: "c1" } });
    mount({ folders: [root, sub], fromFolderId: "plans" });
    await settle();
    expect(document.body.textContent).toContain("It also goes to acme/handbook on GitHub.");
    cleanup();
    mount({ folders: [sub], fromFolderId: "plans" });
    await settle();
    expect(document.body.textContent).toContain("It also goes to GitHub.");
    expect(document.body.textContent).not.toContain("acme/handbook");
  });

  it("never starts in a template folder", async () => {
    mount({ fromFolderId: "layouts" });
    await settle();
    expect(screen.getByRole("button", { name: /Put in/ }).textContent).toBe("Documents");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Use this template" })));
    expect(used()[0].body).toMatchObject({ folderId: null });
  });

  it("uses the template with the title and folder chosen, and opens the copy in the editor", async () => {
    const { onClose } = mount({ fromFolderId: "career" });
    await settle();
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Dana Kim: CV" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Use this template" })));
    expect(used()).toEqual([{ url: "/template", body: { op: "use", templateId: "cv", title: "Dana Kim: CV", folderId: "career" } }]);
    expect(onClose).toHaveBeenCalled();
    expect(screen.getByTestId("where").textContent).toBe("/d/dana-kim-cv?edit=1");
  });

  it("sends the design chosen, and null for No design, which only a Markdown template is offered", async () => {
    vi.mocked(getVersion).mockResolvedValueOnce({ versionId: "v2", entry: "index.html", format: "markdown" } as never);
    mount();
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Change" }));
    await settle();
    const designs = () => within(screen.getByRole("listbox", { name: "Design" })).getAllByRole("option").map((o) => o.getAttribute("aria-label"));
    look("Everything");
    expect(designs()).toEqual(["Mine", "Plain", "No design"]);
    fireEvent.click(screen.getByRole("option", { name: "Mine" }));
    expect(line()).toBe("Mine · chosen here");
    fireEvent.click(screen.getByRole("button", { name: "Change" }));
    fireEvent.click(screen.getByRole("option", { name: "No design" }));
    expect(line()).toBe("No design");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Use this template" })));
    expect(used()[0].body).toEqual({ op: "use", templateId: "cv", title: "CV", folderId: null, design: null });
  });

  it("offers an HTML template no No design: its page links the design's stylesheet", async () => {
    mount();
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Change" }));
    await settle();
    look("Everything");
    const designs = within(screen.getByRole("listbox", { name: "Design" })).getAllByRole("option").map((o) => o.getAttribute("aria-label"));
    expect(designs).toEqual(["Mine", "Plain"]);
  });

  it("shares the picker: the folder's design suggested and chosen, the arrows preview another, and Enter picks it", async () => {
    mount({ fromFolderId: "clients" });
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Change" }));
    await settle();
    const house = screen.getByRole("option", { name: "House" });
    expect(house.getAttribute("aria-selected")).toBe("true");
    expect(Array.from(house.querySelectorAll(".chip")).map((c) => c.textContent)).toContain("This folder's");
    look("Everything");
    const mine = screen.getByRole("option", { name: "Mine" });
    mine.focus();
    fireEvent.keyDown(mine, { key: "ArrowDown" });
    await settle();
    // Previewed, and still open to look further.
    expect(line()).toBe("Plain · chosen here");
    expect(asked()).toEqual(["house", "plain"]);
    expect(screen.getByRole("listbox", { name: "Design" })).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("option", { name: "Plain" }), { key: "Enter" });
    expect(screen.queryByRole("listbox", { name: "Design" })).toBeNull();
    expect(line()).toBe("Plain · chosen here");
  });

  it("makes a new folder from Put in, inside the one chosen, files the copy there, and names it before the folder list holds it", async () => {
    mount({ fromFolderId: "clients" });
    await settle();
    fireEvent.click(screen.getByRole("button", { name: /Put in/ }));
    fireEvent.click(screen.getByRole("button", { name: "New folder" }));
    fireEvent.change(screen.getByRole("textbox", { name: "New folder name" }), { target: { value: "Acme" } });
    await act(async () => fireEvent.keyDown(screen.getByRole("textbox", { name: "New folder name" }), { key: "Enter" }));
    expect(posted.find((p) => p.url === "/folder")?.body).toEqual({ name: "Acme", parentId: "clients" });
    // Chosen at once, the list closed, and the place said by its name, though `folders` has not got it.
    expect(screen.queryByRole("listbox", { name: "Put in" })).toBeNull();
    expect(screen.getByRole("button", { name: /Put in/ }).textContent).toBe("Documents ▸ Clients ▸ Acme");
    // Inside Clients it has Clients' members, so they will read it, and it wears what Clients passes down.
    expect(screen.getByText("Only you can read it until you publish it. Then the members of Acme will be able to.")).toBeTruthy();
    expect(line()).toBe("House · this folder's design");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Use this template" })));
    expect(used()[0].body).toMatchObject({ folderId: "new-1" });
  });

  it("starts with the design it is handed, as if chosen here, sends it, and goes Back when asked", async () => {
    const onBack = vi.fn();
    // Handed only the template's id and title, as the template step knows them.
    mount({ target: { id: "cv", title: "CV" }, presetDesign: { id: "brand", title: "Brand" }, onBack });
    await settle();
    expect(line()).toBe("Brand · chosen here");
    // The preview is the template wearing it, and only it, without waiting to learn the template's own design.
    expect(asked()).toEqual(["brand"]);
    expect(vi.mocked(fetch).mock.calls.some(([url]) => String(url).startsWith("/template?space=templates"))).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(onBack).toHaveBeenCalledOnce();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Use this template" })));
    expect(used()[0].body).toEqual({ op: "use", templateId: "cv", title: "CV", folderId: null, design: "brand" });
    expect(screen.getByTestId("where").textContent).toBe("/d/dana-kim-cv?edit=1");
  });

  /** What Send to your agent copies, pressed now. */
  async function handedOver(): Promise<string> {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    fireEvent.click(screen.getByRole("button", { name: "Send to your agent" }));
    expect(await screen.findByText("Copied: paste it to your agent")).toBeTruthy();
    return (writeText.mock.calls[0] as unknown as [string])[0];
  }

  it("hands its agent the making of a document from the template, never a change to the template", async () => {
    mount({ target: { id: "cv", title: "CV" } });
    await settle();
    const text = await handedOver();
    expect(text.split("\n")[0]).toBe(`Make me a document from the Bikeshed template "CV", at ${window.location.origin}/d/cv.`);
    expect(text).toContain(`Read the template's brief at ${window.location.origin}/d/cv.md and follow it`);
    expect(text).toContain('Then publish it with template: "cv", give me the link, and watch it for comments until I tell you to stop.');
    expect(text).not.toMatch(/Watch the Bikeshed template|update_document/);
  });

  it("hands over what the person chose when it is pressed: the design handed in, the title typed, the place picked", async () => {
    mount({ target: { id: "cv", title: "CV" }, presetDesign: { id: "brand", title: "Brand" }, fromFolderId: "career" });
    await settle();
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Dana Kim: CV" } });
    const text = await handedOver();
    expect(text.split("\n")[0]).toBe(`Make me a document from the Bikeshed template "CV", at ${window.location.origin}/d/cv, dressed in the design system "Brand".`);
    expect(text).toContain('Then publish it with template: "cv", design: "brand", title: "Dana Kim: CV", folder: "career" (Documents ▸ Career), give me the link');
  });

  it("has no Back where nothing came before it", async () => {
    mount();
    await settle();
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
  });
});
