// SPDX-License-Identifier: Apache-2.0
// The one design picker, for hundreds: Suggested first, sources with counts, a search and facets, 25 cards at a time, a listbox a keyboard drives (SPEC §25).

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DesignPicker, PICKER_PAGE } from "./DesignPicker";
import { Icon } from "./Icon";
import { NO_CATALOGUE, type Catalogue, type CatalogueItem, type DesignFacets, type DesignRef } from "../templates";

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
const facets = (ground: DesignFacets["ground"], hue: DesignFacets["hue"], type: DesignFacets["type"], energy: DesignFacets["energy"]): DesignFacets => ({ ground, hue, type, energy });

/**
 * A superadmin's answer: Editorial is built in and, as they are a member of
 * it, listed among what is shared with them too. Aurora's folder path is not
 * given, only its folder. They applied Aurora, then Team, then Plain lately.
 */
const CATALOGUE: Catalogue = {
  ...NO_CATALOGUE,
  yours: [item("mine", "Mine", { mine: true, thumb: { versionId: "v2", rev: 4, cover: "k1" } }), item("house", "House", { mine: true })],
  shared: [item("team", "Team", { description: null }), item("editorial", "Editorial")],
  recent: [item("aurora", "Aurora", { folderId: "loud" }), item("team", "Team", { description: null }), item("plain", "Plain", { folder: "Built in ▸ Quiet", folderId: "quiet" }), item("mine", "Mine", { mine: true })],
  builtIn: [
    item("plain", "Plain", { folder: "Built in ▸ Quiet", folderId: "quiet", swatch: SWATCH, facets: facets("light", "neutral", "sans", "calm"), purpose: "For memos that stay out of the way." }),
    item("editorial", "Editorial", { folder: "Built in ▸ Quiet", folderId: "quiet", facets: facets("light", "red", "serif", "lively") }),
    item("aurora", "Aurora", { folderId: "loud", facets: facets("dark", "green", "sans", "loud") }),
  ],
  folders: [
    { folderId: "d-root", name: "Built in", parentId: null, kind: "design", ancestors: [], platform: true },
    { folderId: "quiet", name: "Quiet", parentId: "d-root", kind: "design", ancestors: ["d-root"] },
    { folderId: "loud", name: "Loud", parentId: "d-root", kind: "design", ancestors: ["d-root"] },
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

/**
 * A person with more designs than a whole answer lists of a list: 350 of
 * their own and 150 of their team's, of which the catalogue carries the first
 * 50 of each by title, and says how many there are. The last of each by title
 * is past the cut.
 */
const pad = (i: number) => String(i).padStart(3, "0");
const OWN = Array.from({ length: 350 }, (_, i) =>
  i === 349 ? item("zinnia-notebook", "Zinnia Notebook", { mine: true, facets: facets("dark", "pink", "serif", "calm") }) : item(`own-${pad(i)}`, `Own ${pad(i)}`, { mine: true }),
);
const TEAM = Array.from({ length: 150 }, (_, i) => (i === 149 ? item("zinnia-transit", "Zinnia Transit") : item(`mate-${pad(i)}`, `Mate ${pad(i)}`)));
const CROWDED: Catalogue = {
  ...CATALOGUE,
  yours: OWN.slice(0, 50),
  shared: TEAM.slice(0, 50),
  recent: [],
  sources: { recent: 0, team: 150, yours: 350, builtIn: 3, folders: { "d-root": 3, quiet: 2, loud: 1 } },
};

/**
 * The server's side of `GET /template?space=designs&source=…`, as
 * lib/catalogue.ts answers it: every word in the name, description, folder or
 * purpose, every facet, theirs then the team's then what is built in, 25 from
 * the cursor, and every list's count under the same search. Each request it
 * was asked is kept.
 */
function serve(): URLSearchParams[] {
  const asked: URLSearchParams[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const p = new URL(url, "http://localhost").searchParams;
      asked.push(p);
      const words = (p.get("q") ?? "").toLowerCase().split(/\s+/).filter(Boolean);
      const want = (p.get("facets") ?? "").split(",").filter(Boolean).map((kv) => kv.split(":") as [keyof DesignFacets, string]);
      const ok = (i: CatalogueItem) =>
        want.every(([k, v]) => i.facets?.[k] === v) && words.every((w) => `${i.title} ${i.description ?? ""} ${i.folder ?? ""} ${i.purpose ?? ""}`.toLowerCase().includes(w));
      const yours = OWN.filter(ok);
      const team = TEAM.filter(ok);
      const builtIn = CATALOGUE.builtIn.filter(ok);
      const source = p.get("source");
      const list = source === "yours" ? yours : source === "team" ? team : source === "builtin" ? builtIn : [...yours, ...team, ...builtIn];
      const at = Number(p.get("cursor") ?? "0");
      const sources = {
        recent: 0,
        team: team.length,
        yours: yours.length,
        builtIn: builtIn.length,
        folders: { "d-root": builtIn.length, quiet: builtIn.filter((i) => i.folderId === "quiet").length, loud: builtIn.filter((i) => i.folderId === "loud").length },
      };
      const page = { items: list.slice(at, at + 25), next: at + 25 < list.length ? String(at + 25) : null, total: list.length, sources };
      return new Response(JSON.stringify(page), { status: 200 });
    }),
  );
  return asked;
}

const list = () => screen.getByRole("listbox", { name: "Design" });
const names = () => within(list()).queryAllByRole("option").map((o) => o.getAttribute("aria-label"));
const card = (name: string) => screen.getByRole("option", { name });
const badges = (name: string) => Array.from(card(name).querySelectorAll(".design-card-badges .chip")).map((b) => b.textContent);
const groupTitles = () => Array.from(list().querySelectorAll(".design-group-title")).map((h) => h.textContent);
const sources = () => within(screen.getByRole("navigation", { name: "Where to look" })).getAllByRole("button");
const source = (name: string) => sources().find((b) => b.querySelector(".design-source-name")?.textContent === name)!;
const count = (name: string) => source(name).querySelector(".design-source-count")?.textContent;
const search = () => screen.getByRole("searchbox", { name: "Search designs" });
const facet = (name: string) => screen.getByRole("button", { name });

describe("the design picker", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("opens on Suggested: what it wears, this folder's and the last three applied, each once, and no design last where offered", () => {
    render(<Harness current={{ id: "house", title: "House" }} folder={{ id: "plain", title: "Plain" }} none={{ label: "No design", description: "Bikeshed's own look for Markdown" }} />);
    expect(source("Suggested").getAttribute("aria-current")).toBe("true");
    expect(groupTitles()).toEqual(["Suggested"]);
    expect(names()).toEqual(["House", "Plain", "Aurora", "Team", "Mine", "No design"]); // the last three applied, after what it wears and its folder's
    expect(badges("House")).toContain("Current");
    expect(badges("Plain")).toEqual(["This folder's", "Built in"]);
  });

  it("opens on Built in, by folder, when it has nothing to suggest", () => {
    render(<Harness catalogue={{ ...CATALOGUE, recent: [] }} />);
    expect(source("Built in").getAttribute("aria-current")).toBe("true");
    expect(groupTitles()).toEqual(["Built in ▸ Quiet", "Built in ▸ Loud"]);
    expect(names()).toEqual(["Plain", "Editorial", "Aurora"]);
  });

  it("searches everywhere from Built in when it opened there, and only in a place the person chose", () => {
    // Someone who made a design and has applied none: it opens on Built in, and
    // typing their design's name must find it, not say no design here is called that.
    render(<Harness catalogue={{ ...CATALOGUE, recent: [] }} />);
    fireEvent.change(search(), { target: { value: "mine" } });
    expect(names()).toEqual(["Mine"]);
    fireEvent.change(search(), { target: { value: "" } });
    fireEvent.click(source("Built in"));
    fireEvent.change(search(), { target: { value: "mine" } });
    expect(names()).toEqual([]);
    expect(screen.getByRole("button", { name: "Look everywhere" })).toBeTruthy();
  });

  it("names where to look with how many each holds, and shows one place at a time", () => {
    render(<Harness />);
    expect(sources().map((b) => b.querySelector(".design-source-name")?.textContent)).toEqual(["Suggested", "Recent", "Your team", "Yours", "Everything", "Built in", "Quiet", "Loud"]);
    expect([count("Recent"), count("Your team"), count("Yours"), count("Everything"), count("Built in"), count("Quiet"), count("Loud")]).toEqual(["4", "1", "2", "6", "3", "2", "1"]);
    fireEvent.click(source("Recent"));
    expect(names()).toEqual(["Aurora", "Team", "Plain", "Mine"]);
    fireEvent.click(source("Your team"));
    expect(names()).toEqual(["Team"]); // a built-in shared with a superadmin is listed once, under Built in
    fireEvent.click(source("Loud"));
    expect(groupTitles()).toEqual(["Built in ▸ Loud"]);
    expect(names()).toEqual(["Aurora"]);
    fireEvent.click(source("Everything"));
    expect(groupTitles()).toEqual(["Yours", "Your team", "Built in ▸ Quiet", "Built in ▸ Loud"]);
    expect(names()).toEqual(["Mine", "House", "Team", "Plain", "Editorial", "Aurora"]);
  });

  it("searches everywhere from Suggested, by name, what each is for or its purpose, and says how many it found", () => {
    render(<Harness />);
    fireEvent.change(search(), { target: { value: "OUT OF THE WAY" } });
    expect(names()).toEqual(["Plain"]);
    expect(screen.getByRole("status").textContent).toBe("1 design found");
    expect(count("Everything")).toBe("1");
    expect(count("Loud")).toBe("0");
    fireEvent.change(search(), { target: { value: "house, described" } });
    expect(names()).toEqual(["House"]);
  });

  it("narrows by facets drawn from each design's tokens, one value a facet, and a second press lets go", () => {
    render(<Harness />);
    fireEvent.click(source("Everything"));
    fireEvent.click(facet("Dark"));
    expect(facet("Dark").getAttribute("aria-pressed")).toBe("true");
    expect(names()).toEqual(["Aurora"]); // a design with no facets yet meets no facet
    fireEvent.click(facet("Light"));
    expect(names()).toEqual(["Plain", "Editorial"]);
    fireEvent.click(facet("Serif"));
    expect(names()).toEqual(["Editorial"]);
    fireEvent.click(facet("Serif"));
    expect(names()).toEqual(["Plain", "Editorial"]);
  });

  it("says what matched nothing and offers to let go of each part of it", () => {
    render(<Harness />);
    fireEvent.click(source("Loud"));
    fireEvent.click(facet("Serif"));
    expect(names()).toEqual([]);
    expect(screen.getByText("No design here is Serif.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Look everywhere" }));
    expect(names()).toEqual(["Editorial"]);
    fireEvent.click(facet("Dark"));
    fireEvent.click(screen.getByRole("button", { name: "Clear Dark" }));
    expect(names()).toEqual(["Editorial"]);
  });

  it("draws each design's cover, else its swatch of five colours and Aa in its heading font, else the design mark", () => {
    render(<Harness />);
    fireEvent.click(source("Everything"));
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
    fireEvent.click(source("Everything"));
    expect(card("Odd").querySelector(".design-swatch")).toBeNull();
    expect(card("Odd").querySelector(".design-card-visual svg")).not.toBeNull();
  });

  it("names each card by its title alone, says what it is for in one line, and badges it", () => {
    render(<Harness folder={{ id: "house", title: "House" }} current={{ id: "house", title: "House" }} updateAvailable />);
    fireEvent.click(source("Everything"));
    expect(card("Mine").querySelector(".design-card-description")?.textContent).toBe("Mine, described");
    expect(card("Team").querySelector(".design-card-description")).toBeNull();
    expect(badges("House")).toEqual(["Current", "This folder's", "Update available"]);
    expect(badges("Plain")).toEqual(["Built in"]);
    expect(badges("Mine")).toEqual([]);
    // What a card says beside its name is its description, to a screen reader too.
    const described = card("House").getAttribute("aria-describedby")!.split(" ").map((id) => document.getElementById(id)?.textContent);
    expect(described.join(" ")).toContain("Current");
  });

  it("marks the one chosen selected, and only it", () => {
    render(<Harness initial={{ id: "team", title: "Team" }} />);
    expect(within(list()).getAllByRole("option").filter((o) => o.getAttribute("aria-selected") === "true").map((o) => o.getAttribute("aria-label"))).toEqual(["Team"]);
    fireEvent.click(card("Aurora"));
    expect(card("Aurora").getAttribute("aria-selected")).toBe("true");
    expect(card("Team").getAttribute("aria-selected")).toBe("false");
  });

  it("draws 25 cards at a time and the rest as the list scrolls, or on asking", () => {
    const many = { ...NO_CATALOGUE, yours: Array.from({ length: 60 }, (_, i) => item(`d${i}`, `Design ${i}`)) };
    render(<DesignPicker catalogue={many} value={undefined} onChoose={() => {}} />);
    fireEvent.click(source("Everything"));
    expect(names()).toHaveLength(PICKER_PAGE);
    fireEvent.click(screen.getByRole("button", { name: "Show more (35 left)" }));
    expect(names()).toHaveLength(2 * PICKER_PAGE);
    // The keyboard reaches the next lot too: End on the last card drawn draws more.
    const last = card("Design 49");
    last.focus();
    fireEvent.keyDown(last, { key: "End" });
    expect(names()).toHaveLength(60);
  });

  it("previews a card under the pointer without choosing it, and stops when the pointer leaves the cards", () => {
    const onPreview = vi.fn();
    const onChoose = vi.fn();
    render(<Harness onPreview={onPreview} onChoose={onChoose} />);
    fireEvent.mouseEnter(card("Aurora"));
    expect(onPreview).toHaveBeenLastCalledWith({ id: "aurora", title: "Aurora" });
    fireEvent.mouseLeave(list());
    expect(onPreview).toHaveBeenLastCalledWith(null);
    expect(onChoose).not.toHaveBeenCalled();
  });

  it("is one tab stop, on the card chosen; the arrows, Home and End move and preview, Enter or a click picks, Ctrl or ⌘ + Enter submits", () => {
    const onChoose = vi.fn();
    const onSubmit = vi.fn();
    render(<Harness initial={{ id: "mine", title: "Mine" }} onChoose={onChoose} onSubmit={onSubmit} />);
    fireEvent.click(source("Everything"));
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

  it("applies from the search alone: the words, Enter picks the first found, Ctrl or ⌘ + Enter applies", () => {
    const onChoose = vi.fn();
    const onSubmit = vi.fn();
    render(<Harness onChoose={onChoose} onSubmit={onSubmit} />);
    fireEvent.change(search(), { target: { value: "edit" } });
    fireEvent.keyDown(search(), { key: "Enter" });
    expect(onChoose).toHaveBeenLastCalledWith({ id: "editorial", title: "Editorial" }, { commit: true });
    fireEvent.keyDown(search(), { key: "Enter", metaKey: true });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(search(), { key: "ArrowDown" });
    expect(document.activeElement).toBe(card("Editorial"));
  });

  it("counts every design each list holds, not only those the catalogue carries", () => {
    serve();
    render(<Harness catalogue={CROWDED} />);
    expect([count("Your team"), count("Yours"), count("Everything"), count("Built in")]).toEqual(["150", "350", "503", "3"]);
  });

  it("finds by name a design past what the catalogue carries, and Enter in the search picks it", async () => {
    const asked = serve();
    const onChoose = vi.fn();
    const onSubmit = vi.fn();
    // Wearing one, it opens on Suggested, and a search from there looks everywhere.
    render(<Harness catalogue={CROWDED} current={{ id: "own-000", title: "Own 000" }} onChoose={onChoose} onSubmit={onSubmit} />);
    expect(source("Suggested").getAttribute("aria-current")).toBe("true");
    fireEvent.change(search(), { target: { value: "Zinnia Notebook" } });
    expect(await screen.findByRole("option", { name: "Zinnia Notebook" })).toBeTruthy();
    expect(names()).toEqual(["Zinnia Notebook"]);
    expect(Object.fromEntries(asked[0])).toEqual({ space: "designs", source: "all", q: "zinnia notebook", cursor: "0" });
    expect([count("Yours"), count("Your team"), count("Everything")]).toEqual(["1", "0", "1"]);
    expect(screen.getByRole("status").textContent).toBe("1 design found");
    fireEvent.keyDown(search(), { key: "Enter" });
    expect(onChoose).toHaveBeenLastCalledWith({ id: "zinnia-notebook", title: "Zinnia Notebook" }, { commit: true });
    fireEvent.keyDown(search(), { key: "Enter", ctrlKey: true });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    // The team's last by name, and a facet with no words at all, reach past the cut too.
    fireEvent.change(search(), { target: { value: "zinnia transit" } });
    expect(await screen.findByRole("option", { name: "Zinnia Transit" })).toBeTruthy();
    expect(groupTitles()).toEqual(["Your team"]);
    fireEvent.change(search(), { target: { value: "" } });
    fireEvent.click(facet("Dark"));
    expect(await screen.findByRole("option", { name: "Zinnia Notebook" })).toBeTruthy();
    expect(Object.fromEntries(asked.at(-1)!)).toEqual({ space: "designs", source: "all", facets: "ground:dark", cursor: "0" });
    expect(names()).toEqual(["Zinnia Notebook", "Aurora"]);
    // A search that holds more than a page is counted by the server, not by the cards in hand.
    fireEvent.click(facet("Dark"));
    fireEvent.change(search(), { target: { value: "own" } });
    await waitFor(() => expect(count("Yours")).toBe("349"));
    expect(Object.fromEntries(asked.at(-1)!)).toEqual({ space: "designs", source: "all", q: "own", cursor: "50" });
    expect(screen.getByRole("status").textContent).toBe("349 designs found");
  });

  // Drawing a long list to its end is slow in jsdom and slower on a CI runner:
  // these two walks took 5.2 s and 12.2 s there, against vitest's default 5 s.
  // The limit only bounds a hang; what they assert is unchanged.
  const LONG_WALK_MS = 60_000;

  it("draws a list past what the catalogue carries as it scrolls, asking for the rest from where the catalogue stops", async () => {
    const asked = serve();
    render(<Harness catalogue={CROWDED} />);
    fireEvent.click(source("Yours"));
    expect(names()).toHaveLength(PICKER_PAGE);
    fireEvent.click(screen.getByRole("button", { name: "Show more (325 left)" }));
    expect(names()).toHaveLength(50);
    expect(asked).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Show more (300 left)" }));
    await waitFor(() => expect(names()).toHaveLength(75));
    expect(Object.fromEntries(asked[0])).toEqual({ space: "designs", source: "yours", cursor: "50" });
    expect(names()[50]).toBe("Own 050");
    for (let left = 275; left > 0; left -= PICKER_PAGE) {
      fireEvent.click(screen.getByRole("button", { name: `Show more (${left} left)` }));
      await waitFor(() => expect(names()).toHaveLength(350 - left + PICKER_PAGE));
    }
    expect(names().at(-1)).toBe("Zinnia Notebook");
    expect(new Set(names()).size).toBe(350);
    expect(screen.queryByRole("button", { name: /^Show more/ })).toBeNull();
    expect(asked.map((p) => p.get("cursor"))).toEqual(["50", "75", "100", "125", "150", "175", "200", "225", "250", "275", "300", "325"]);
  }, LONG_WALK_MS);

  it("draws Everything to its end, every design once, never asking again for what the catalogue carries", async () => {
    const asked = serve();
    render(<Harness catalogue={CROWDED} />);
    fireEvent.click(source("Everything"));
    for (let i = 0; i < 40 && screen.queryByRole("button", { name: /^Show more/ }); i += 1) {
      const before = names().length;
      fireEvent.click(screen.getByRole("button", { name: /^Show more/ }));
      await waitFor(() => expect(names().length).toBeGreaterThan(before));
    }
    expect(names()).toHaveLength(503);
    expect(new Set(names()).size).toBe(503);
    expect(groupTitles()).toEqual(["Yours", "Your team", "Built in ▸ Quiet", "Built in ▸ Loud"]);
    // Theirs from where the catalogue's 50 stop, then the team's from where its 50 stop.
    const yours = Array.from({ length: 12 }, (_, i) => String(50 + 25 * i));
    expect(asked.map((p) => p.get("cursor"))).toEqual([...yours, "400", "425", "450", "475"]);
  }, LONG_WALK_MS);

  it("asks the server nothing when the catalogue carries every design", () => {
    const asked = serve();
    render(<Harness catalogue={{ ...CATALOGUE, sources: { recent: 4, team: 2, yours: 2, builtIn: 3, folders: { "d-root": 3, quiet: 2, loud: 1 } } }} />);
    fireEvent.change(search(), { target: { value: "edit" } });
    fireEvent.click(source("Yours"));
    expect(asked).toEqual([]);
  });

  it("starts the tab stop on the first card when nothing is chosen, and says so while the list is on its way", () => {
    const { unmount } = render(<DesignPicker catalogue={null} value={undefined} onChoose={() => {}} />);
    expect(screen.getByText("Finding design systems…")).toBeTruthy();
    unmount();
    render(<Harness />);
    expect(within(list()).getAllByRole("option").filter((o) => o.tabIndex === 0).map((o) => o.getAttribute("aria-label"))).toEqual(["Aurora"]);
  });
});
