// SPDX-License-Identifier: Apache-2.0
// The gallery shows Built in by category and Used before, each card with Use and Send to your agent (SPEC §26).

import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TemplateGallery } from "./TemplateGallery";
import { ToastProvider } from "./Toast";
import { AGENTS_RULE } from "../agent/rule";
import { NO_CATALOGUE, type CatalogueItem } from "../templates";

const item = (id: string, title: string, folder: string | null, extra: Partial<CatalogueItem> = {}): CatalogueItem => ({
  id,
  title,
  kind: "template",
  description: `${title}, described`,
  folder,
  owner: "op@example.com",
  updatedAt: null,
  ...extra,
});

const CATALOGUE = {
  ...NO_CATALOGUE,
  builtIn: [item("template-invoice", "Invoice", "Sell and bill"), item("template-quote", "Quote", "Sell and bill"), item("template-cv", "CV", "Career")],
  usedBefore: [item("dana-letter", "Cover letter", null, { owner: "dana@example.com" })],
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
  it("groups Built in by category, then lists Used before", () => {
    mount({ catalogue: CATALOGUE, onUse: () => {} });
    const builtIn = screen.getByRole("region", { name: "Built in" });
    expect(within(builtIn).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Sell and bill", "Career"]);
    expect(titles(within(builtIn).getByRole("region", { name: "Sell and bill" }))).toEqual(["Invoice", "Quote"]);
    expect(titles(within(builtIn).getByRole("region", { name: "Career" }))).toEqual(["CV"]);
    expect(titles(screen.getByRole("region", { name: "Used before" }))).toEqual(["Cover letter"]);
    // What each one is for, from its page.
    expect(screen.getByText("Invoice, described")).toBeTruthy();
  });

  it("gives every card Use and Send to your agent, and Use the item", () => {
    const onUse = vi.fn();
    mount({ catalogue: CATALOGUE, onUse });
    const card = screen.getByRole("link", { name: "Quote" }).closest(".doc-card") as HTMLElement;
    fireEvent.click(within(card).getByRole("button", { name: "Use this template" }));
    expect(onUse).toHaveBeenCalledWith(CATALOGUE.builtIn[1]);
    expect(within(card).getByRole("button", { name: "Send Quote to your agent" })).toBeTruthy();
  });

  it("copies a reader's hand-off for the template, and says so", async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    mount({ catalogue: CATALOGUE, onUse: () => {} });
    fireEvent.click(screen.getByRole("button", { name: "Send CV to your agent" }));
    expect(await screen.findByText("Copied: paste it to your agent")).toBeTruthy();
    const text = (writeText.mock.calls[0] as unknown as [string])[0];
    expect(text).toContain(`${window.location.origin}/d/template-cv.md, ask me what it needs`);
    expect(text.endsWith(AGENTS_RULE)).toBe(true);
  });

  it("leaves Use off a design system's card, which opens its page", () => {
    mount({ catalogue: { ...NO_CATALOGUE, builtIn: [item("plain", "Plain", "Built in", { kind: "design" })] } });
    expect(screen.queryByRole("button", { name: "Use this template" })).toBeNull();
    expect(screen.getByRole("link", { name: "Plain" }).getAttribute("href")).toBe("/d/plain");
  });

  it("draws each card's stored cover, as a document's card does, and its title as a card only without one", () => {
    mount({
      catalogue: {
        ...NO_CATALOGUE,
        builtIn: [
          item("template-invoice", "Invoice", "Sell and bill", { thumb: { versionId: "v3", rev: 4, cover: "k9" } }),
          item("template-quote", "Quote", "Sell and bill"),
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

  it("is not there at all when there is nothing built in and nothing used before", () => {
    const { container } = mount({ catalogue: NO_CATALOGUE, onUse: () => {} });
    expect(container.querySelector(".template-gallery")).toBeNull();
  });
});
