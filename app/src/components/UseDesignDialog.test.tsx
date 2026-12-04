// SPDX-License-Identifier: Apache-2.0
// Use this design system: a template chosen on the design picker's machinery, seen wearing the design, then the Use panel with it chosen (SPEC §25, §26).

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CatalogueItem } from "../templates";

vi.mock("../auth", () => ({ useAuth: () => ({ user: { uid: "u1" }, emailLower: "me@example.com", gate: "ready" }) }));
vi.mock("../firestore", () => ({
  getDoc: vi.fn(async () => null),
  getVersion: vi.fn(async () => null),
  // Every template here is public: its current version and page from the mirror.
  getPublicDoc: vi.fn(async (id: string) => ({ currentVersion: "v3", entry: `${id}.html` })),
}));

import { coverUrl } from "../thumbs";
import { PREVIEW_SETTLE_MS, UseDesignDialog } from "./UseDesignDialog";
import { ToastProvider } from "./Toast";
// Every hand-off button reads one agent choice; here, a stand-in for the account's (ADR 0050).
vi.mock("../agent/choice", () => import("../agent/choiceStub"));

const template = (id: string, title: string, extra: Partial<CatalogueItem> = {}): CatalogueItem => ({
  id,
  title,
  kind: "template",
  description: `${title}, described`,
  folder: null,
  mine: false,
  updatedAt: null,
  ...extra,
});

const COVER = { versionId: "v3", rev: 2, cover: "c1" };
const CATALOGUE = {
  yours: [template("my-memo", "My memo", { mine: true, design: { id: "acme", title: "Acme" } })],
  shared: [],
  usedBefore: [template("cv", "CV")],
  recent: [],
  builtIn: [
    template("invoice", "Invoice", { folder: "Built in ▸ Money", folderId: "money", thumb: COVER }),
    template("pitch", "Pitch deck", { folder: "Built in ▸ Money", folderId: "money" }),
    template("letter", "Letter", { folder: "Built in ▸ Letters", folderId: "letters" }),
  ],
  folders: [
    { folderId: "t-root", name: "Built in", parentId: null, kind: "template", ancestors: [], platform: true },
    { folderId: "money", name: "Money", parentId: "t-root", kind: "template", ancestors: ["t-root"] },
    { folderId: "letters", name: "Letters", parentId: "t-root", kind: "template", ancestors: ["t-root"] },
  ],
  maintains: false,
};

let posted: Array<{ url: string; body: Record<string, unknown> }> = [];
let got: string[] = [];
/** Which templates no design can dress: their preview is refused, as a page that sets its own styles is. */
let selfStyled = new Set<string>();
let sources: Record<string, unknown> | undefined;

beforeEach(() => {
  posted = [];
  got = [];
  selfStyled = new Set();
  sources = undefined;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;
        posted.push({ url, body });
        if (body.op === "preview") {
          if (selfStyled.has(String(body.docId))) return new Response(JSON.stringify({ error: "this page sets its own styles" }), { status: 409 });
          return new Response(JSON.stringify({ html: `<html><body><p>${String(body.docId)} in ${String(body.design)}</p></body></html>`, design: null }), { status: 200 });
        }
        if (body.op === "file") return new Response(JSON.stringify({ path: "AGENTS.md", version: "v3", exists: false, markdown: "", html: "" }), { status: 200 });
        return new Response(JSON.stringify({ docId: "my-invoice", versionId: "v0", title: "Invoice", unpublished: true }), { status: 200 });
      }
      got.push(url);
      const p = new URL(url, "http://localhost").searchParams;
      if (p.get("source")) {
        const q = (p.get("q") ?? "").toLowerCase();
        const items = [...CATALOGUE.yours, ...CATALOGUE.builtIn].filter((i) => i.title.toLowerCase().includes(q));
        return new Response(JSON.stringify({ items, next: null, total: items.length, sources: { recent: 0, team: 0, yours: 1, builtIn: items.length - 1, folders: {} } }), { status: 200 });
      }
      return new Response(JSON.stringify({ ...CATALOGUE, ...(sources ? { sources } : {}) }), { status: 200 });
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

function Where() {
  const at = useLocation();
  return <output data-testid="where">{at.pathname + at.search}</output>;
}

function mount(props: { address?: string; linkKey?: string } = {}) {
  const onTry = vi.fn();
  const onClose = vi.fn();
  render(
    <MemoryRouter initialEntries={["/d/brand"]}>
      <ToastProvider>
        <Routes>
          <Route path="*" element={<Where />} />
        </Routes>
        <UseDesignDialog design={{ id: "brand", title: "Brand" }} folders={[]} onTry={onTry} onClose={onClose} {...props} />
      </ToastProvider>
    </MemoryRouter>,
  );
  return { onTry, onClose };
}

const settle = () => act(async () => {});
const list = () => screen.getByRole("listbox", { name: "Templates" });
const names = () => within(list()).queryAllByRole("option").map((o) => o.getAttribute("aria-label"));
const look = (name: string) =>
  fireEvent.click(within(screen.getByRole("navigation", { name: "Where to look" })).getAllByRole("button").find((b) => b.querySelector(".design-source-name")?.textContent === name)!);
const previews = () => posted.filter((p) => p.body.op === "preview").map((p) => [p.body.docId, p.body.design]);

describe("Use this design system, step one: a template", () => {
  it("lists the templates from their own space, with covers, sources with counts, Used before, and no facets", async () => {
    mount();
    await settle();
    expect(screen.getByRole("dialog", { name: "Use Brand" })).toBeTruthy();
    expect(got[0]).toBe("/template?space=templates");
    const sourceNames = within(screen.getByRole("navigation", { name: "Where to look" })).getAllByRole("button").map((b) => b.querySelector(".design-source-name")?.textContent);
    expect(sourceNames).toEqual(["Suggested", "Used before", "Yours", "Everything", "Built in", "Money", "Letters"]);
    expect(screen.getByLabelText("4 templates")).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Narrow by" })).toBeNull();
    look("Built in");
    expect(names()).toEqual(["Invoice", "Pitch deck", "Letter"]);
    // A cover where one was captured, the template mark where not.
    const invoice = screen.getByRole("option", { name: "Invoice" });
    expect(invoice.querySelector("img")?.getAttribute("src")).toBe(coverUrl("invoice", COVER));
    expect(screen.getByRole("option", { name: "Pitch deck" }).querySelector("img")).toBeNull();
    expect(screen.getByRole("searchbox", { name: "Search templates" })).toBeTruthy();
    // Nothing previewed until one is chosen.
    expect(screen.getByText("Choose a template to see it wearing Brand.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Choose a template" }).hasAttribute("disabled")).toBe(true);
  });

  it("searches by name, and a list the catalogue cut is searched by the server in the template space", async () => {
    mount();
    await settle();
    look("Everything");
    fireEvent.change(screen.getByRole("searchbox", { name: "Search templates" }), { target: { value: "pitch" } });
    expect(names()).toEqual(["Pitch deck"]);
    expect(got.filter((u) => u.includes("source="))).toEqual([]);
  });

  it("asks the server, in the template space, when a list is longer than the catalogue carries", async () => {
    sources = { recent: 0, team: 0, yours: 1, builtIn: 40, folders: {} };
    mount();
    await settle();
    look("Everything");
    fireEvent.change(screen.getByRole("searchbox", { name: "Search templates" }), { target: { value: "letter" } });
    await settle();
    // From where what is in hand stops, as the design picker pages: one match is in hand already.
    const asked = got.find((u) => u.includes("source="));
    expect(asked).toBe("/template?space=templates&source=all&q=letter&cursor=1");
    expect(names()).toEqual(["Letter"]);
  });

  it("previews the template chosen wearing this design, by both ids, and the arrows once they rest", async () => {
    mount();
    await settle();
    look("Built in");
    fireEvent.click(screen.getByRole("option", { name: "Invoice" }));
    await settle();
    await settle();
    expect(previews()).toEqual([["invoice", "brand"]]);
    expect((screen.getByTitle("Preview of Invoice") as HTMLIFrameElement).getAttribute("srcdoc")).toContain("invoice in brand");
    expect(screen.getByRole("option", { name: "Invoice" }).getAttribute("aria-selected")).toBe("true");
    // An arrow moves the highlight at once, and the preview after a rest.
    vi.useFakeTimers();
    try {
      fireEvent.keyDown(screen.getByRole("option", { name: "Invoice" }), { key: "ArrowDown" });
      expect(screen.getByRole("option", { name: "Pitch deck" }).getAttribute("aria-selected")).toBe("true");
      expect(previews()).toEqual([["invoice", "brand"]]);
      await act(async () => vi.advanceTimersByTime(PREVIEW_SETTLE_MS));
    } finally {
      vi.useRealTimers();
    }
    await settle();
    await settle();
    expect(previews()).toEqual([["invoice", "brand"], ["pitch", "brand"]]);
  });

  it("shows a template as it is where the server says no design can dress it", async () => {
    selfStyled = new Set(["letter"]);
    mount();
    await settle();
    look("Built in");
    fireEvent.click(screen.getByRole("option", { name: "Letter" }));
    await settle();
    await settle();
    const frame = screen.getByTitle("Preview of Letter") as HTMLIFrameElement;
    expect(frame.hasAttribute("srcdoc")).toBe(false);
    expect(frame.getAttribute("src")).toBe("/content/letter/v3/letter.html");
    expect(frame.getAttribute("sandbox")).toBe("allow-same-origin");
  });

  it("offers Try it on a document instead, quietly, under the templates", async () => {
    const { onTry } = mount();
    await settle();
    const link = screen.getByRole("button", { name: "Or dress one of your documents" });
    expect(link.className).toContain("btn-quiet");
    fireEvent.click(link);
    expect(onTry).toHaveBeenCalledOnce();
  });
});

describe("Use this design system, step one: Send to your agent", () => {
  /** What each press copied, in order. */
  function clipboard() {
    const writeText = vi.fn(async (_: string) => {});
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    return async () => {
      await act(async () => fireEvent.click(screen.getByRole("button", { name: "Send to your agent" })));
      return writeText.mock.calls.at(-1)![0];
    };
  }

  it("hands over the design alone until a template is highlighted, then that template in it, the one highlighted when pressed", async () => {
    const press = clipboard();
    mount();
    await settle();
    const alone = await press();
    expect(alone.split("\n")[0]).toBe(`Use the Bikeshed design system "Brand", at ${window.location.origin}/d/brand, for my documents.`);
    expect(alone).toContain('offer a template that fits from list_templates or write it without one, and publish it with design: "brand"');
    expect(alone).not.toContain("template:");

    look("Built in");
    fireEvent.click(screen.getByRole("option", { name: "Invoice" }));
    await settle();
    const invoice = await press();
    expect(invoice.split("\n")[0]).toBe(`Make me a document from the Bikeshed template "Invoice", at ${window.location.origin}/d/invoice, dressed in the design system "Brand".`);
    expect(invoice).toContain('Then publish it with template: "invoice", design: "brand", give me the link');

    fireEvent.click(screen.getByRole("option", { name: "Letter" }));
    await settle();
    expect(await press()).toContain('Then publish it with template: "letter", design: "brand", give me the link');
  });

  it("links the design by the address and key it was opened at, and passes the key", async () => {
    const press = clipboard();
    mount({ address: "brand-kit", linkKey: "dk" });
    await settle();
    const text = await press();
    expect(text.split("\n")[0]).toBe(`Use the Bikeshed design system "Brand", at ${window.location.origin}/d/brand-kit?k=dk, for my documents.`);
    expect(text).toContain('A link key opened it: pass k: "dk" on every call about it.');
  });
});

describe("Use this design system, step two: the Use panel with the design chosen", () => {
  it("continues to the Use panel wearing it, goes Back with the template still highlighted, and Use makes the document in it and opens the editor", async () => {
    mount();
    await settle();
    look("Built in");
    fireEvent.click(screen.getByRole("option", { name: "Invoice" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Continue with “Invoice”" }));
    await settle();
    expect(screen.getByRole("dialog", { name: "Invoice" })).toBeTruthy();
    expect(screen.getByTestId("design-line").textContent).toBe("Brand · chosen here");

    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    await settle();
    expect(screen.getByRole("dialog", { name: "Use Brand" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Continue with “Invoice”" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Continue with “Invoice”" }));
    await settle();
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Invoice 42" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Use this template" })));
    expect(posted.filter((p) => p.url === "/template").map((p) => p.body)).toEqual([
      { op: "use", templateId: "invoice", title: "Invoice 42", folderId: null, design: "brand" },
    ]);
    expect(screen.getByTestId("where").textContent).toBe("/d/my-invoice?edit=1");
  });

  it("offers New folder in Put in there too", async () => {
    mount();
    await settle();
    look("Built in");
    fireEvent.click(screen.getByRole("option", { name: "Invoice" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue with “Invoice”" }));
    await settle();
    fireEvent.click(screen.getByRole("button", { name: /Put in/ }));
    expect(screen.getByRole("button", { name: "New folder" })).toBeTruthy();
  });
});
