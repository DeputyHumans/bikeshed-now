// SPDX-License-Identifier: Apache-2.0
// The gallery is Used before, each card with Use and Send to your agent; what is built in is in its space's folders (SPEC §26).

import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TemplateGallery } from "./TemplateGallery";
import { ToastProvider } from "./Toast";
import { NO_CATALOGUE, type CatalogueItem } from "../templates";
// Every hand-off button reads one agent choice; here, a stand-in for the account's (ADR 0050).
vi.mock("../agent/choice", () => import("../agent/choiceStub"));

const item = (id: string, title: string, folder: string | null, extra: Partial<CatalogueItem> = {}): CatalogueItem => ({
  id,
  title,
  kind: "template",
  description: `${title}, described`,
  folder,
  mine: false,
  updatedAt: null,
  ...extra,
});

const CATALOGUE = {
  ...NO_CATALOGUE,
  builtIn: [item("template-invoice", "Invoice", "Built in ▸ Sell and bill", { folderId: "sell" })],
  usedBefore: [item("dana-letter", "Cover letter", null), item("dana-quote", "Quote", null), item("dana-cv", "CV", null)],
};

function mount(props: Parameters<typeof TemplateGallery>[0]) {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <TemplateGallery {...props} />
      </ToastProvider>
    </MemoryRouter>,
  );
}

const titles = (el: HTMLElement) => Array.from(el.querySelectorAll(".doc-card-title")).map((e) => e.textContent);

afterEach(() => vi.unstubAllGlobals());

describe("the template gallery", () => {
  it("lists Used before, and leaves what is built in to its folders", () => {
    const { container } = mount({ catalogue: CATALOGUE, onUse: () => {} });
    expect(titles(screen.getByRole("region", { name: "Used before" }))).toEqual(["Cover letter", "Quote", "CV"]);
    expect(screen.queryByRole("region", { name: "Built in" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Invoice" })).toBeNull();
    expect(Array.from(container.querySelectorAll("h2, h3")).map((h) => h.textContent)).toEqual(["Used before"]);
    // What each one is for, from its page.
    expect(screen.getByText("Quote, described")).toBeTruthy();
  });

  it("gives every card Use and Send to your agent, and Use the item", () => {
    const onUse = vi.fn();
    mount({ catalogue: CATALOGUE, onUse });
    const card = screen.getByRole("link", { name: "Quote" }).closest(".doc-card") as HTMLElement;
    fireEvent.click(within(card).getByRole("button", { name: "Use this template" }));
    expect(onUse).toHaveBeenCalledWith(CATALOGUE.usedBefore[1]);
    expect(within(card).getByRole("button", { name: "Send Quote to your agent" })).toBeTruthy();
  });

  it("copies a reader's hand-off for the template, and says so", async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    mount({ catalogue: CATALOGUE, onUse: () => {} });
    fireEvent.click(screen.getByRole("button", { name: "Send CV to your agent" }));
    expect(await screen.findByText("Copied: paste it to your agent")).toBeTruthy();
    const text = (writeText.mock.calls[0] as unknown as [string])[0];
    // A card is for using the template: making a document from it leads, not watching the template.
    expect(text.split("\n")[0]).toBe(`Make me a document from the Bikeshed template "CV", at ${window.location.origin}/d/dana-cv.`);
    expect(text).toContain(`brief at ${window.location.origin}/d/dana-cv.md and follow it: ask me what it needs`);
    expect(text).not.toContain("AGENTS.md comes first");
  });

  it("leaves Use off a design system's card, which opens its page", () => {
    mount({ catalogue: { ...NO_CATALOGUE, usedBefore: [item("plain", "Plain", null, { kind: "design" })] } });
    expect(screen.queryByRole("button", { name: "Use this template" })).toBeNull();
    expect(screen.getByRole("link", { name: "Plain" }).getAttribute("href")).toBe("/d/plain");
  });

  it("draws each card's stored cover, as a document's card does, and its title as a card only without one", () => {
    mount({
      catalogue: {
        ...NO_CATALOGUE,
        usedBefore: [
          item("template-invoice", "Invoice", null, { thumb: { versionId: "v3", rev: 4, cover: "k9" } }),
          item("template-quote", "Quote", null),
        ],
      },
      onUse: () => {},
    });
    const card = (title: string) => screen.getByRole("link", { name: title }).closest(".doc-card") as HTMLElement;
    expect(card("Invoice").querySelector("img")?.getAttribute("src")).toBe("/thumb/template-invoice/v3/k9/cover.jpg");
    expect(card("Invoice").querySelector(".template-card-cover")).toBeNull();
    expect(card("Quote").querySelector("img")).toBeNull();
    expect(card("Quote").querySelector(".template-card-cover")?.textContent).toBe("Quote");
  });

  it("is not there at all when nothing was used before, however much is built in", () => {
    const { container } = mount({ catalogue: { ...CATALOGUE, usedBefore: [] }, onUse: () => {} });
    expect(container.querySelector(".template-gallery")).toBeNull();
  });
});
