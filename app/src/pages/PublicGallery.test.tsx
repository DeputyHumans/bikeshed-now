// SPDX-License-Identifier: Apache-2.0
// The public galleries: Built in's folders as chips with counts, a second row inside one, a search kept in the address, a link to the guide for its kind, and Use with your agent (SPEC §26).

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { PublicGallery, templateShape } from "./PublicGallery";
import { ToastProvider } from "../components/Toast";
import { NO_CATALOGUE, type Catalogue, type CatalogueItem } from "../templates";
// Every hand-off button reads one agent choice; here, a stand-in for the account's (ADR 0050).
vi.mock("../agent/choice", () => import("../agent/choiceStub"));

const item = (id: string, title: string, folderId: string, folder: string, extra: Partial<CatalogueItem> = {}): CatalogueItem => ({
  id,
  title,
  kind: "template",
  description: `${title}, described`,
  folder,
  folderId,
  mine: false,
  updatedAt: null,
  ...extra,
});

const CATALOGUE: Catalogue = {
  ...NO_CATALOGUE,
  builtIn: [
    item("seed", "Seed pitch", "fund", "Built in ▸ Pitch and present ▸ Fundraising"),
    item("demo", "Product demo", "sales", "Built in ▸ Pitch and present ▸ Sales"),
    item("deck", "Deck", "pitch", "Built in ▸ Pitch and present"),
    item("deep", "Deep notes", "meet", "Built in ▸ Meet and decide", { purpose: undefined, description: "Reads what sits beneath a meeting's words" }),
  ],
  folders: [
    { folderId: "root", name: "Built in", parentId: null, kind: "template", ancestors: [], platform: true },
    { folderId: "pitch", name: "Pitch and present", parentId: "root", kind: "template", ancestors: ["root"] },
    { folderId: "fund", name: "Fundraising", parentId: "pitch", kind: "template", ancestors: ["root", "pitch"] },
    { folderId: "sales", name: "Sales", parentId: "pitch", kind: "template", ancestors: ["root", "pitch"] },
    { folderId: "meet", name: "Meet and decide", parentId: "root", kind: "template", ancestors: ["root"] },
  ],
};

function Where() {
  const at = useLocation();
  return <p data-testid="where">{`${at.pathname}${at.search}`}</p>;
}

function mount(at = "/templates") {
  render(
    <MemoryRouter initialEntries={[at]}>
      <ToastProvider>
        <PublicGallery kind="template" catalogue={CATALOGUE} />
        <Where />
      </ToastProvider>
    </MemoryRouter>,
  );
}

const chips = (name: string) => within(screen.getByRole("navigation", { name })).getAllByRole("button").map((b) => b.textContent);
const titles = () => screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);

describe("the public gallery", () => {
  it("shows every built-in at once, with Built in's folders as chips that count what each holds, folders inside included", () => {
    mount();
    expect(chips("Folders")).toEqual(["All 4", "Meet and decide 1", "Pitch and present 3"]);
    expect(titles()).toEqual(["Seed pitch", "Product demo", "Deck", "Deep notes"]);
  });

  it("filters to a folder and offers the folders inside it as a second row, keeping where it is in the address", () => {
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Pitch and present 3" }));
    expect(titles()).toEqual(["Seed pitch", "Product demo", "Deck"]);
    expect(chips("Inside Pitch and present")).toEqual(["Fundraising 1", "Sales 1"]);
    fireEvent.click(screen.getByRole("button", { name: "Sales 1" }));
    expect(titles()).toEqual(["Product demo"]);
    expect(screen.getByRole("button", { name: "Pitch and present 3" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByTestId("where").textContent).toBe("/templates?in=sales");
  });

  it("searches names, descriptions and folders, says how many it found, and offers everything again when nothing matches", () => {
    mount("/templates?q=beneath");
    expect(titles()).toEqual(["Deep notes"]);
    expect(screen.getByRole("status").textContent).toBe("1 found");
    fireEvent.change(screen.getByRole("searchbox", { name: "Search templates" }), { target: { value: "spreadsheet" } });
    expect(screen.getByText("Nothing here matches “spreadsheet”.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Show everything" }));
    expect(titles()).toHaveLength(4);
  });

  it("links each gallery to the public guide that explains its kind", () => {
    mount();
    expect(screen.getByRole("link", { name: "How templates work" }).getAttribute("href")).toBe("/d/docs-templates");
    cleanup();
    render(
      <MemoryRouter initialEntries={["/designs"]}>
        <ToastProvider>
          <PublicGallery kind="design" catalogue={NO_CATALOGUE} />
        </ToastProvider>
      </MemoryRouter>,
    );
    expect(screen.getByRole("link", { name: "How design systems work" }).getAttribute("href")).toBe("/d/docs-design-systems");
  });

  it("says what each template makes, from where it is filed", () => {
    expect(templateShape({ folder: "Built in ▸ Pitch and present ▸ Sales" })).toBe("Deck");
    expect(templateShape({ folder: "Built in ▸ Meet and decide" })).toBe("Meeting notes");
    expect(templateShape({ folder: "Built in ▸ Career", format: "markdown" })).toBe("Markdown");
    expect(templateShape({ folder: "Built in ▸ Sell and bill", format: "html" })).toBe("Page");
  });

  it("copies a prompt that makes a document from the template, and offers sign-up back to it", async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    try {
      mount();
      await act(async () => fireEvent.click(screen.getByRole("button", { name: "Use Deep notes with your agent" })));
      const text = (writeText.mock.calls[0] as unknown as [string])[0];
      expect(text.split("\n").slice(0, 2)).toEqual([`Make me a document from the Bikeshed template "Deep notes": ${window.location.origin}/d/deep`, ""]);
      fireEvent.click(screen.getByRole("button", { name: "Sign up" }));
      expect(screen.getByTestId("where").textContent).toBe(`/signup?next=${encodeURIComponent("/templates?use=deep")}`);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
