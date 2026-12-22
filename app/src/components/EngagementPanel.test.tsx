// SPDX-License-Identifier: Apache-2.0
// The owner, and only the owner, sees how each part was read: sections, drop-off, clicks and every session (SPEC §4 "Engagement", ADR 0062).

import { act, fireEvent, render, screen, within } from "@testing-library/react";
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

const section = (index: number, extra: Partial<EngagementReport["sections"][number]> = {}) => ({
  index, kind: "heading" as const, label: `Part ${index}`, words: 230, place: null, ms: 0, reached: 0, reach: 0,
  msPerReader: 0, readRatio: null, pace: null, entries: 0, exits: 0, returns: 0, selections: 0, folds: 0,
  clicks: 0, rage: 0, dead: 0, copies: 0, heat: null, restedMost: null, ...extra,
});

const session = (id: string, extra: Partial<SessionRow> = {}): SessionRow => ({
  id, reader: null, signedIn: false, embedded: false, device: "desktop", input: "mouse",
  startedAt: new Date(Date.UTC(2026, 11, 18, 12)).toISOString(), lastBeatAt: null, ms: 90_000, depth: 10,
  entry: 0, exit: 1, clicks: 0, rage: 0, dead: 0, selections: 0, observed: { pointer: true, copy: true }, sections: [30_000, 60_000],
  ...extra,
});

function report(over: Partial<EngagementReport> = {}): EngagementReport {
  const heat = Array.from({ length: 64 }, (_, i) => (i === 0 ? 900 : 0));
  return {
    docId: "d", version: "v2", current: "v2", versions: ["v2", "v1"], measured: true, layout: "headings",
    sessions: 4, ms: 80_000, msPerSession: 20_000, coverage: { sessions: 4, pointer: 3, copy: 3 },
    depth: [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 3], reachedEnd: 3, devices: { desktop: 3, phone: 1, tablet: 0 }, inputs: { mouse: 3, touch: 1 },
    interruptions: 2, idles: 0, prints: 1, downloads: 0,
    sections: [
      section(0, { label: "Opening", ms: 20_000, reached: 4, msPerReader: 5_000, words: 10 }),
      section(1, { label: "Pricing", place: "#pricing", ms: 60_000, reached: 2, msPerReader: 30_000, readRatio: 0.5, pace: "read", clicks: 5, rage: 1, dead: 2, selections: 3, heat, restedMost: "top left" }),
    ],
    targets: [{ d: "img#chart", section: 1, clicks: 4, rage: 1, dead: 2, hoverMs: 900 }],
    links: [{ href: "https://example.com/terms", section: 1, n: 2, out: true }],
    media: [],
    sessionList: {
      items: [
        session("s2", { reader: "ana@example.com", signedIn: true, rage: 1, device: "phone", embedded: true }),
        session("s1"),
      ],
      next: "c1",
    },
    ...over,
  };
}

function Where() {
  const at = useLocation();
  return <p data-testid="where">{`${at.pathname}${at.hash}`}</p>;
}

async function open({ isOwner = true, onClose = () => {} }: { isOwner?: boolean; onClose?: () => void } = {}) {
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={["/d/d"]}>
        <Routes>
          <Route path="*" element={<><StatsPanel meta={META} canSeeDetail isOwner={isOwner} onClose={onClose} /><Where /></>} />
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
  fetchEngagement.mockImplementation(async (_doc: string, o: { version?: string | null; sessions?: boolean; before?: string | null }) => {
    const r =
      o.before === "c1"
        ? report({ sessionList: { items: [session("s0", { reader: null, signedIn: true })], next: null } })
        : o.version === "v1"
          ? report({ version: "v1", measured: false, sessions: 0, sections: [], sessionList: { items: [], next: null } })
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
    expect(fetchEngagement).toHaveBeenCalledWith("d", { version: null, sessions: true });
    expect(screen.getByRole("dialog", { name: "How “Plan” was read" })).toBeTruthy();
  });
});

describe("the owner's view", () => {
  it("leads with the sessions, the time, the end and the frustration, and says where clicks could not be heard", async () => {
    await open();
    await toEngagement();
    const tiles = [...document.querySelectorAll(".engagement .stat-tile")].map((t) => t.textContent);
    expect(tiles).toEqual(["4sessions measured", "20sreading, per session", "75%reached the end", "3rage and dead clicks · in 3 of 4 sessions"]);
    expect(screen.getByText(/3 on computers, 1 on a phone · printed 1 time · readers left and came back 2 times/)).toBeTruthy();
    expect(screen.getByText(/measured in 3 of 4 sessions: Safari and iPhones report none/)).toBeTruthy();
  });

  it("gives each section its share of the time, its pace and its reach, with every number printed", async () => {
    await open();
    await toEngagement();
    const table = document.querySelector("table.engagement-table") as HTMLElement;
    const pricing = within(table).getByRole("row", { name: /Pricing/ });
    const cells = within(pricing).getAllByRole("cell").map((c) => c.textContent);
    expect(cells.slice(0, 7)).toEqual(["75%", "30s", "Read", "50%", "3", "5", "1 · 2"]);
    const opening = within(table).getByRole("row", { name: /Opening/ });
    expect(within(opening).getAllByRole("cell")[2].textContent, "ten words say nothing of pace").toBe("—");
    expect(within(pricing).getByRole("img", { name: "Pricing: the mouse rested most in the top left" })).toBeTruthy();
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

  it("lists what was clicked by its structure, never its words", async () => {
    await open();
    await toEngagement();
    expect(screen.getByText("img#chart")).toBeTruthy();
    expect(screen.getByText("4 clicks · 1 rage · 2 dead")).toBeTruthy();
    expect(screen.getByText("https://example.com/terms")).toBeTruthy();
  });

  it("lists every session, named only where its reader is, and pages back", async () => {
    await open();
    await toEngagement();
    const sessions = [...document.querySelectorAll(".engagement-session-row summary")].map((s) => s.textContent);
    expect(sessions[0]).toContain("1m 30s · 100% down · left at section “Pricing” · 1 rage click · in an embed · on a phone");
    expect(sessions[1]).toContain("Anonymous reader");
    fireEvent.click(screen.getByRole("button", { name: "Show earlier sessions" }));
    await act(async () => {});
    expect(fetchEngagement).toHaveBeenLastCalledWith("d", { version: "v2", sessions: true, before: "c1" });
    expect([...document.querySelectorAll(".engagement-session-row summary")].at(-1)?.textContent).toContain("A former account");
    expect(screen.queryByRole("button", { name: "Show earlier sessions" })).toBeNull();
  });

  it("shows another version on request, and says when nobody has read it", async () => {
    await open();
    await toEngagement();
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "v1" } });
    await act(async () => {});
    expect(fetchEngagement).toHaveBeenLastCalledWith("d", { version: "v1", sessions: true });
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
