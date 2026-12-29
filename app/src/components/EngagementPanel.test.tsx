// SPDX-License-Identifier: Apache-2.0
// The owner, and only the owner, sees how each part was read: sections, drop-off, clicks and every session (SPEC §4 "Engagement", ADR 0062).

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { EngagementReport, SessionRow } from "../engagement/report";
import type { DocMeta } from "../types";

const { fetchEngagement, fetchActivity } = vi.hoisted(() => ({ fetchEngagement: vi.fn(), fetchActivity: vi.fn() }));
vi.mock("../engagement/report", async () => ({ ...(await vi.importActual<typeof import("../engagement/report")>("../engagement/report")), fetchEngagement }));
vi.mock("../activity", async () => ({ ...(await vi.importActual<typeof import("../activity")>("../activity")), fetchActivity }));
vi.mock("../firebase", () => ({ auth: {}, db: {}, rtdb: null }));
vi.mock("../firestore", async () => ({
  ...(await vi.importActual<typeof import("../firestore")>("../firestore")),
  listDocViewers: async () => [],
}));

import { StatsPanel } from "./StatsPanel";
import { ToastProvider } from "./Toast";

const META = { docId: "d", title: "Plan", stats: { views: 4, totalMs: 83_000, commits: 2 } } as unknown as DocMeta;

type Input = EngagementReport["input"];
const MOUSE = { clicks: 0, rageClicks: 0, deadClicks: 0, mouseOver: null, clickHeat: null, restedMost: null, clickedMost: null };
const TOUCH = { taps: 0, rageTaps: 0, deadTaps: 0, swipes: 0, sideSwipes: 0, pinches: 0, longPresses: 0, tapHeat: null, touchHeat: null, tappedMost: null, movedMost: null };
const UNSPLIT = { clicksOrTaps: 0, rageClicksOrTaps: 0, deadClicksOrTaps: 0 };

/** A section as the server gives it for `input`: only that input's kinds. */
const section = (index: number, extra: Partial<EngagementReport["sections"][number]> = {}, input: Input = "all") => ({
  index, kind: "heading" as const, label: `Part ${index}`, words: 230, place: null, ms: 0, reached: 0, reach: 0,
  msPerReader: 0, readRatio: null, pace: null, entries: 0, exits: 0, returns: 0, selections: 0, folds: 0, copies: 0,
  ...(input !== "touch" ? MOUSE : {}), ...(input !== "mouse" ? TOUCH : {}), ...(input === "all" ? UNSPLIT : {}),
  ...extra,
});

const session = (id: string, extra: Partial<SessionRow> = {}): SessionRow => ({
  id, reader: null, signedIn: false, embedded: false, device: "desktop", input: "mouse",
  startedAt: new Date(Date.UTC(2026, 11, 18, 12)).toISOString(), lastBeatAt: null, ms: 90_000, depth: 10,
  entry: 0, exit: 1, selections: 0, observed: { pointer: true, copy: true }, sections: [30_000, 60_000],
  clicks: 0, rageClicks: 0, deadClicks: 0, taps: 0, rageTaps: 0, deadTaps: 0, ...UNSPLIT,
  ...extra,
});

const COVERAGE = {
  sessions: 4, pointer: 3, copy: 3, byInput: 4,
  mouse: { sessions: 3, pointer: 3, copy: 3 },
  touch: { sessions: 1, pointer: 0, copy: 0 },
};

function report(over: Partial<EngagementReport> = {}): EngagementReport {
  const mouseOver = Array.from({ length: 64 }, (_, i) => (i === 0 ? 900 : 0));
  return {
    docId: "d", version: "v2", current: "v2", versions: ["v2", "v1"], input: "all", measured: true, layout: "headings", sig: "2-abc",
    sessions: 4, ms: 80_000, msPerSession: 20_000, coverage: COVERAGE,
    depth: [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 3], reachedEnd: 3, devices: { desktop: 3, phone: 1, tablet: 0 }, inputs: { mouse: 3, touch: 1 },
    interruptions: 2, idles: 0, prints: 1, downloads: 0,
    sections: [
      section(0, { label: "Opening", ms: 20_000, reached: 4, msPerReader: 5_000, words: 10 }),
      section(1, {
        label: "Pricing", place: "#pricing", ms: 60_000, reached: 2, msPerReader: 30_000, readRatio: 0.5, pace: "read", selections: 3,
        clicks: 5, rageClicks: 1, deadClicks: 2, mouseOver, restedMost: "top left", taps: 3, rageTaps: 1,
      }),
    ],
    targets: [
      { d: "img#chart", section: 1, hoverMs: 900, clicks: 4, rageClicks: 1, deadClicks: 2, taps: 0, rageTaps: 0, deadTaps: 0, ...UNSPLIT },
      { d: "button#buy", section: 1, hoverMs: 0, clicks: 0, rageClicks: 0, deadClicks: 0, taps: 3, rageTaps: 1, deadTaps: 0, ...UNSPLIT },
    ],
    links: [{ href: "https://example.com/terms", section: 1, n: 2, out: true }],
    media: [],
    sessionList: {
      items: [
        session("s2", { reader: "ana@example.com", signedIn: true, rageTaps: 1, device: "phone", input: "touch", embedded: true }),
        session("s1"),
      ],
      next: "c1",
    },
    ...over,
  };
}

/** The touch readers' report: one session, a finger's kinds alone. */
function touchReport(): EngagementReport {
  const touchHeat = Array.from({ length: 64 }, (_, i) => (i === 63 ? 500 : 0));
  return report({
    input: "touch", sessions: 1, ms: 20_000, msPerSession: 20_000, reachedEnd: 0, depth: [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    devices: { desktop: 0, phone: 1, tablet: 0 }, coverage: { ...COVERAGE, sessions: 1, pointer: 0, copy: 0 },
    sections: [
      section(0, { label: "Opening", ms: 5_000, reached: 1, msPerReader: 5_000, words: 10 }, "touch"),
      section(1, { label: "Pricing", place: "#pricing", ms: 15_000, reached: 1, msPerReader: 15_000, taps: 3, rageTaps: 1, swipes: 2, sideSwipes: 1, touchHeat, movedMost: "bottom right" }, "touch"),
    ],
    targets: [{ d: "button#buy", section: 1, taps: 3, rageTaps: 1, deadTaps: 0 }],
  });
}

function Where() {
  const at = useLocation();
  return <p data-testid="where">{`${at.pathname}${at.hash}`}</p>;
}

async function open({
  isOwner = true,
  onClose = () => {},
  shownVersion,
  onShowMap,
}: { isOwner?: boolean; onClose?: () => void; shownVersion?: string | null; onShowMap?: (pick: { version: string; layer: string }) => void } = {}) {
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={["/d/d"]}>
        <Routes>
          <Route path="*" element={<><StatsPanel meta={META} canSeeDetail isOwner={isOwner} onClose={onClose} shownVersion={shownVersion} onShowMap={onShowMap} /><Where /></>} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );
  await act(async () => {});
}

async function toEngagement() {
  fireEvent.click(screen.getByRole("button", { name: "Engagement" }));
  await act(async () => {});
}

beforeEach(() => {
  fetchActivity.mockReset();
  fetchActivity.mockResolvedValue({ items: [], next: null });
  fetchEngagement.mockReset();
  fetchEngagement.mockImplementation(async (_doc: string, o: { version?: string | null; sessions?: boolean; before?: string | null; input?: Input }) => {
    const r =
      o.before === "c1"
        ? report({ sessionList: { items: [session("s0", { reader: null, signedIn: true })], next: null } })
        : o.version === "v1"
          ? report({ version: "v1", measured: false, sessions: 0, sections: [], sessionList: { items: [], next: null } })
          : o.input === "touch"
            ? touchReport()
            : report();
    // As the server answers: sessions only when asked for.
    if (!o.sessions) delete r.sessionList;
    return r;
  });
});

describe("who is shown it", () => {
  it("is the owner: an editor sees the Activity panel as it always was, and nothing is asked for", async () => {
    await open({ isOwner: false });
    expect(screen.queryByRole("button", { name: "Engagement" })).toBeNull();
    expect(fetchEngagement).not.toHaveBeenCalled();
  });

  it("is asked for only when the owner opens it", async () => {
    await open();
    expect(fetchEngagement).not.toHaveBeenCalled();
    await toEngagement();
    expect(fetchEngagement).toHaveBeenCalledWith("d", { version: null, sessions: true, input: "all" });
    expect(screen.getByRole("dialog", { name: "How “Plan” was read" })).toBeTruthy();
  });
});

describe("the owner's view", () => {
  it("leads with the sessions, the time, the end and the frustration of each input apart, and says where each could not be heard", async () => {
    await open();
    await toEngagement();
    const tiles = [...document.querySelectorAll(".engagement .stat-tile")].map((t) => t.textContent);
    expect(tiles).toEqual(["4sessions measured", "20sreading, per session", "75%reached the end", "3 · 1rage and dead clicks · taps"]);
    expect(screen.getByText(/3 on computers, 1 on a phone · printed 1 time · readers left and came back 2 times/)).toBeTruthy();
    expect(screen.getByText("Clicks and where the mouse rested heard in 3 of 3 mouse sessions.")).toBeTruthy();
    expect(screen.getByText("Taps and where fingers moved heard in 0 of 1 touch session.")).toBeTruthy();
    expect(screen.getByText("Safari and iPhones report none from a document whose scripts are off.")).toBeTruthy();
  });

  it("gives each section its share of the time, its pace and its reach, with every number printed", async () => {
    await open();
    await toEngagement();
    const table = document.querySelector("table.engagement-table") as HTMLElement;
    const pricing = within(table).getByRole("row", { name: /Pricing/ });
    const cells = within(pricing).getAllByRole("cell").map((c) => c.textContent);
    expect(cells).toEqual(["75%", "30s", "Read", "50%", "3", "5", "3", "1 · 1", "2 · 0"]);
    const heads = within(table).getAllByRole("columnheader").map((c) => c.textContent);
    expect(heads.slice(6)).toEqual(["Clicks (mouse or pen)", "Taps (touch)", "Rage (clicks · taps)", "Dead (clicks · taps)"]);
    const opening = within(table).getByRole("row", { name: /Opening/ });
    expect(within(opening).getAllByRole("cell")[2].textContent, "ten words say nothing of pace").toBe("—");
  });

  it("shows touch readers' reading and a finger's kinds alone when asked, and every reader's again after", async () => {
    await open();
    await toEngagement();
    fireEvent.click(screen.getByRole("button", { name: "Touch" }));
    await act(async () => {});
    expect(fetchEngagement).toHaveBeenLastCalledWith("d", { version: null, sessions: true, input: "touch" });
    expect(screen.getByRole("button", { name: "Touch" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText(/^Touch readers only: 1 of the 4 sessions told apart by what they read with/)).toBeTruthy();
    const table = document.querySelector("table.engagement-table") as HTMLElement;
    const heads = within(table).getAllByRole("columnheader").map((c) => c.textContent);
    expect(heads.slice(6)).toEqual(["Taps (touch)", "Rage taps", "Dead taps", "Swipes (sideways)", "Pinches", "Long presses", "Finger moves"]);
    expect(heads.some((h) => /click|mouse/i.test(h ?? ""))).toBe(false);
    const pricing = within(table).getByRole("row", { name: /Pricing/ });
    expect(within(pricing).getByRole("img", { name: "Pricing: fingers moved most in the bottom right" })).toBeTruthy();
    expect(screen.getByText("Where fingers moved in each part, less to more.")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "What readers tapped" })).toBeTruthy();
    const tiles = [...document.querySelectorAll(".engagement .stat-tile")].map((t) => t.textContent);
    expect(tiles.at(-1)).toBe("1rage and dead taps");

    fireEvent.click(screen.getByRole("button", { name: "All" }));
    await act(async () => {});
    expect(fetchEngagement).toHaveBeenLastCalledWith("d", { version: null, sessions: true, input: "all" });
    expect(screen.queryByText(/readers only/)).toBeNull();
  });

  it("offers the map over the page for the version on screen, opening on the filter's input", async () => {
    const onShowMap = vi.fn();
    await open({ shownVersion: "v2", onShowMap });
    await toEngagement();
    fireEvent.click(screen.getByRole("button", { name: "Show on the page" }));
    expect(onShowMap).toHaveBeenLastCalledWith({ version: "v2", layer: "mouseOver" });
    fireEvent.click(screen.getByRole("button", { name: "Touch" }));
    await act(async () => {});
    fireEvent.click(screen.getByRole("button", { name: "Show on the page" }));
    expect(onShowMap).toHaveBeenLastCalledWith({ version: "v2", layer: "taps" });
  });

  it("says to open a version that is not on screen to see its map, and offers no map where none can be drawn", async () => {
    await open({ shownVersion: "v1", onShowMap: vi.fn() });
    await toEngagement();
    expect(screen.queryByRole("button", { name: "Show on the page" })).toBeNull();
    expect(screen.getByText("Open version v2 to see where its readers’ pointers were on the page.")).toBeTruthy();
    cleanup();
    // No way to draw it (an editor's draft, say): nothing said of it at all.
    await open({ shownVersion: null });
    await toEngagement();
    expect(screen.queryByRole("button", { name: "Show on the page" })).toBeNull();
    expect(screen.queryByText(/to see where its readers/)).toBeNull();
  });

  it("says what no page could tell apart, under All alone", async () => {
    const r = report();
    r.sections[1] = { ...r.sections[1], clicksOrTaps: 4, rageClicksOrTaps: 1 };
    fetchEngagement.mockResolvedValue(r);
    await open();
    await toEngagement();
    expect(screen.getByText("4 clicks or taps (1 rage, 0 dead) came from pages that could not yet tell the two apart, and are counted in neither.")).toBeTruthy();
  });

  it("takes the owner to a section, and closes itself on the way", async () => {
    const onClose = vi.fn();
    await open({ onClose });
    await toEngagement();
    fireEvent.click(within(document.querySelector("table.engagement-table") as HTMLElement).getByRole("link", { name: "Pricing" }));
    expect(screen.getByTestId("where").textContent).toBe("/d/d#pricing");
    expect(onClose).toHaveBeenCalled();
  });

  it("says how far down readers got, in a table as well as columns", async () => {
    await open();
    await toEngagement();
    const table = screen.getByRole("table", { name: "How far down readers got" });
    const rows = within(table).getAllByRole("row").slice(1).map((r) => r.textContent);
    expect(rows[0]).toBe("10% of the way down100%");
    expect(rows[3]).toBe("40% of the way down75%");
    expect(rows[9]).toBe("100% of the way down75%");
  });

  it("lists what was clicked and what was tapped by its structure, never its words", async () => {
    await open();
    await toEngagement();
    expect(screen.getByRole("heading", { name: "What readers clicked or tapped" })).toBeTruthy();
    expect(screen.getByText("img#chart")).toBeTruthy();
    expect(screen.getByText("4 clicks · 1 rage · 2 dead")).toBeTruthy();
    expect(screen.getByText("3 taps · 1 rage")).toBeTruthy();
    expect(screen.getByText("https://example.com/terms")).toBeTruthy();
  });

  it("lists every session, named only where its reader is, and pages back", async () => {
    await open();
    await toEngagement();
    const sessions = [...document.querySelectorAll(".engagement-session-row summary")].map((s) => s.textContent);
    expect(sessions[0]).toContain("1m 30s · 100% down · left at section “Pricing” · 1 rage tap · in an embed · on a phone");
    expect(sessions[1]).toContain("Anonymous reader");
    fireEvent.click(screen.getByRole("button", { name: "Show earlier sessions" }));
    await act(async () => {});
    expect(fetchEngagement).toHaveBeenLastCalledWith("d", { version: "v2", sessions: true, before: "c1", input: "all" });
    expect([...document.querySelectorAll(".engagement-session-row summary")].at(-1)?.textContent).toContain("A former account");
    expect(screen.queryByRole("button", { name: "Show earlier sessions" })).toBeNull();
  });

  it("shows another version on request, and says when nobody has read it", async () => {
    await open();
    await toEngagement();
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "v1" } });
    await act(async () => {});
    expect(fetchEngagement).toHaveBeenLastCalledWith("d", { version: "v1", sessions: true, input: "all" });
    expect(screen.getByText("Nobody else's reading of v1 has been measured yet. Your own visits are left out on purpose, so what you see here is only your readers.")).toBeTruthy();
  });

  it("tells an owner nobody else has read for that their own visits are left out, and lists no sessions", async () => {
    fetchEngagement.mockResolvedValue(report({ versions: [], measured: false, sessions: 0, sections: [], sessionList: { items: [], next: null } }));
    await open();
    await toEngagement();
    expect(screen.getByText("Nobody else's reading of this version has been measured yet. Your own visits are left out on purpose, so what you see here is only your readers.")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Sessions" })).toBeNull();
    expect(screen.queryByText(/No session is listed/)).toBeNull();
  });

  it("says why when it is refused", async () => {
    fetchEngagement.mockRejectedValue(new Error("Only the document's owner can see how it was read."));
    await open();
    await toEngagement();
    expect(screen.getByText("Only the document's owner can see how it was read.")).toBeTruthy();
  });
});
