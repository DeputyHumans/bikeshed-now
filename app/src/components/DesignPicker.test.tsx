// SPDX-License-Identifier: Apache-2.0
// The one design picker: covers or swatches, names and badges, grouped, filtered past eight, and a listbox a keyboard drives (SPEC §25).

import { fireEvent, render, screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { DesignPicker } from "./DesignPicker";
import { Icon } from "./Icon";
import { NO_CATALOGUE, type Catalogue, type CatalogueItem, type DesignRef } from "../templates";

const item = (id: string, title: string, extra: Partial<CatalogueItem> = {}): CatalogueItem => ({
  id,
  title,
  kind: "design",
  description: `${title}, described`,
  folder: null,
  mine: false,
  updatedAt: null,
  ...extra,
});

const SWATCH = { colors: ["#112233", "#445566", "#778899", "#fafafa", "#101010"], font: "Fraunces" };

/**
 * A superadmin's answer: Editorial is built in and, as they are a member of
 * it, listed among what is shared with them too. Aurora's folder path is not
 * given, only its folder.
 */
const CATALOGUE: Catalogue = {
  ...NO_CATALOGUE,
  yours: [item("mine", "Mine", { mine: true, thumb: { versionId: "v2", rev: 4, cover: "k1" } }), item("house", "House", { mine: true })],
  shared: [item("team", "Team", { description: null }), item("editorial", "Editorial")],
  builtIn: [
    item("plain", "Plain", { folder: "Built in ▸ Calm", folderId: "calm", swatch: SWATCH }),
    item("editorial", "Editorial", { folder: "Built in ▸ Calm", folderId: "calm" }),
    item("aurora", "Aurora", { folderId: "vibrant" }),
  ],
  folders: [
    { folderId: "d-root", name: "Built in", parentId: null, kind: "design", ancestors: [], platform: true },
    { folderId: "calm", name: "Calm", parentId: "d-root", kind: "design", ancestors: ["d-root"] },
    { folderId: "vibrant", name: "Vibrant", parentId: "d-root", kind: "design", ancestors: ["d-root"] },
  ],
};

function Harness({
  initial,
  onChoose,
  ...props
}: Partial<Parameters<typeof DesignPicker>[0]> & { initial?: DesignRef | null }) {
  const [value, setValue] = useState<DesignRef | null | undefined>(initial);
  return (
    <DesignPicker
      catalogue={CATALOGUE}
      value={value}
      onChoose={(design, how) => {
        setValue(design);
        onChoose?.(design, how);
      }}
      {...props}
    />
  );
}

const list = () => screen.getByRole("listbox", { name: "Design" });
const names = () => within(list()).getAllByRole("option").map((o) => o.getAttribute("aria-label"));
const card = (name: string) => screen.getByRole("option", { name });
const badges = (name: string) => Array.from(card(name).querySelectorAll(".design-card-badges .chip")).map((b) => b.textContent);

describe("the design picker", () => {
  it("groups this folder's, yours, shared with you, then Built in by its folder, each design once, first", () => {
    render(<Harness folder={{ id: "house", title: "House" }} />);
    expect(Array.from(list().querySelectorAll(".design-group-title")).map((h) => h.textContent)).toEqual([
      "This folder's",
      "Yours",
      "Shared with you",
      "Built in ▸ Calm",
      "Built in ▸ Vibrant",
    ]);
    // House is the folder's, so it is listed there alone; Editorial is built
    // in, so a superadmin finds it there and not among what was shared.
    expect(names()).toEqual(["House", "Mine", "Team", "Plain", "Editorial", "Aurora"]);
    const group = (title: string) => screen.getByRole("group", { name: title });
    expect(within(group("Built in ▸ Vibrant")).getAllByRole("option").map((o) => o.getAttribute("aria-label"))).toEqual(["Aurora"]);
  });

  it("draws each design's cover, else its swatch of five colours and Aa in its heading font, else the design mark", () => {
    render(<Harness />);
    expect(card("Mine").querySelector(".design-card-visual img")?.getAttribute("src")).toBe("/thumb/mine/v2/k1/cover.jpg");
    const swatch = card("Plain").querySelector(".design-swatch") as HTMLElement;
    expect(Array.from(swatch.querySelectorAll(".design-swatch-stripes > span")).map((s) => (s as HTMLElement).style.backgroundColor)).toEqual([
      "rgb(17, 34, 51)",
      "rgb(68, 85, 102)",
      "rgb(119, 136, 153)",
      "rgb(250, 250, 250)",
      "rgb(16, 16, 16)",
    ]);
    const type = swatch.querySelector(".design-swatch-type") as HTMLElement;
    expect(type.textContent).toBe("Aa");
    expect(type.style.fontFamily).toContain("Fraunces");
    expect(card("House").querySelector(".design-card-visual")?.innerHTML).toBe(renderToStaticMarkup(<Icon name="design" size={20} />));
  });

  it("draws the mark, not a swatch, from colours that are not five #rrggbb", () => {
    render(
      <DesignPicker
        catalogue={{ ...NO_CATALOGUE, yours: [item("odd", "Odd", { swatch: { colors: ["#112233", "red; background: url(x)"], font: null } })] }}
        value={undefined}
        onChoose={() => {}}
      />,
    );
    expect(card("Odd").querySelector(".design-swatch")).toBeNull();
    expect(card("Odd").querySelector(".design-card-visual svg")).not.toBeNull();
  });

  it("names each card by its title alone, says what it is for in one line, and badges it", () => {
    render(<Harness folder={{ id: "house", title: "House" }} current={{ id: "house", title: "House" }} updateAvailable />);
    expect(card("Mine").querySelector(".design-card-description")?.textContent).toBe("Mine, described");
    expect(card("Team").querySelector(".design-card-description")).toBeNull();
    expect(badges("House")).toEqual(["Current", "This folder's", "Update available"]);
    expect(badges("Plain")).toEqual(["Built in"]);
    expect(badges("Mine")).toEqual([]);
    // What a card says beside its name is its description, to a screen reader too.
    const described = card("House").getAttribute("aria-describedby")!.split(" ").map((id) => document.getElementById(id)?.textContent);
    expect(described.join(" ")).toContain("Current");
  });

  it("offers no design as a card, last, only where it is asked to, with what it means", () => {
    const { unmount } = render(<Harness />);
    expect(names()).not.toContain("No design");
    unmount();
    render(<Harness none={{ label: "No design", description: "Bikeshed's own look for Markdown" }} current={null} />);
    expect(names().at(-1)).toBe("No design");
    expect(card("No design").textContent).toContain("Bikeshed's own look for Markdown");
    expect(badges("No design")).toEqual(["Current"]);
  });

  it("marks the one chosen selected, and only it", () => {
    render(<Harness initial={{ id: "team", title: "Team" }} />);
    expect(within(list()).getAllByRole("option").filter((o) => o.getAttribute("aria-selected") === "true").map((o) => o.getAttribute("aria-label"))).toEqual(["Team"]);
    fireEvent.click(card("Aurora"));
    expect(card("Aurora").getAttribute("aria-selected")).toBe("true");
    expect(card("Team").getAttribute("aria-selected")).toBe("false");
  });

  it("filters past eight designs, by name or what each is for, and never at eight", () => {
    const many = (n: number) => ({ ...NO_CATALOGUE, yours: Array.from({ length: n }, (_, i) => item(`d${i}`, i === 2 ? "Warm organic" : `Design ${i}`)) });
    const { unmount } = render(<DesignPicker catalogue={many(8)} value={undefined} onChoose={() => {}} />);
    expect(screen.queryByRole("searchbox", { name: "Filter designs" })).toBeNull();
    unmount();
    render(<DesignPicker catalogue={many(9)} value={undefined} onChoose={() => {}} />);
    fireEvent.change(screen.getByRole("searchbox", { name: "Filter designs" }), { target: { value: "ORGANIC" } });
    expect(names()).toEqual(["Warm organic"]);
    fireEvent.change(screen.getByRole("searchbox", { name: "Filter designs" }), { target: { value: "8, described" } });
    expect(names()).toEqual(["Design 8"]);
  });

  it("is one tab stop, on the card chosen; the arrows, Home and End move and preview, Enter or a click picks, Ctrl or ⌘ + Enter submits", () => {
    const onChoose = vi.fn();
    const onSubmit = vi.fn();
    render(<Harness initial={{ id: "mine", title: "Mine" }} onChoose={onChoose} onSubmit={onSubmit} />);
    const stops = () => within(list()).getAllByRole("option").filter((o) => o.tabIndex === 0).map((o) => o.getAttribute("aria-label"));
    expect(stops()).toEqual(["Mine"]);
    card("Mine").focus();
    fireEvent.keyDown(card("Mine"), { key: "ArrowDown" });
    expect(document.activeElement).toBe(card("House"));
    expect(onChoose).toHaveBeenLastCalledWith({ id: "house", title: "House" }, { commit: false });
    expect(stops()).toEqual(["House"]);
    fireEvent.keyDown(card("House"), { key: "ArrowUp" });
    expect(document.activeElement).toBe(card("Mine"));
    fireEvent.keyDown(card("Mine"), { key: "End" });
    expect(document.activeElement).toBe(card("Aurora"));
    fireEvent.keyDown(card("Aurora"), { key: "ArrowRight" });
    expect(document.activeElement).toBe(card("Aurora"));
    fireEvent.keyDown(card("Aurora"), { key: "Home" });
    expect(document.activeElement).toBe(card("Mine"));
    expect(onChoose).toHaveBeenLastCalledWith({ id: "mine", title: "Mine" }, { commit: false });
    fireEvent.keyDown(card("Mine"), { key: "Enter" });
    expect(onChoose).toHaveBeenLastCalledWith({ id: "mine", title: "Mine" }, { commit: true });
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.keyDown(card("Mine"), { key: "Enter", ctrlKey: true });
    fireEvent.keyDown(card("Mine"), { key: "Enter", metaKey: true });
    expect(onSubmit).toHaveBeenCalledTimes(2);
    fireEvent.click(card("Plain"));
    expect(onChoose).toHaveBeenLastCalledWith({ id: "plain", title: "Plain" }, { commit: true });
  });

  it("starts the tab stop on the first card when nothing is chosen, and says so while the list is on its way", () => {
    const { unmount } = render(<DesignPicker catalogue={null} value={undefined} onChoose={() => {}} />);
    expect(screen.getByText("Finding design systems…")).toBeTruthy();
    unmount();
    render(<Harness />);
    expect(within(list()).getAllByRole("option").filter((o) => o.tabIndex === 0).map((o) => o.getAttribute("aria-label"))).toEqual(["Mine"]);
  });
});
