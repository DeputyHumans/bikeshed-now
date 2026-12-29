// SPDX-License-Identifier: Apache-2.0
// The reading map over a real frame: one layer at a time, in the viewer's DOM and never the document's, drawn only over the page it was measured on (SPEC §17, ADR 0062).

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { EngagementReport, SectionReport } from "../engagement/report";
import { scanSections } from "../engagement/sections";

const { fetchEngagement, measureLayout } = vi.hoisted(() => ({ fetchEngagement: vi.fn(), measureLayout: vi.fn() }));
vi.mock("../engagement/report", async () => ({ ...(await vi.importActual<typeof import("../engagement/report")>("../engagement/report")), fetchEngagement }));
// jsdom lays nothing out, so the boxes are the browser's part and are given here.
vi.mock("../engagement/collector", async () => ({ ...(await vi.importActual<typeof import("../engagement/collector")>("../engagement/collector")), measureLayout }));

import { ReadingMap } from "./ReadingMap";

const at = (cells: Record<number, number>) => Array.from({ length: 64 }, (_, i) => cells[i] ?? 0);

function frame(): Document {
  const iframe = document.createElement("iframe");
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument!;
  doc.open();
  doc.write("<!doctype html><html><body><h1>Plan</h1><p>Why.</p><h2>Pricing</h2><p>What it costs.</p><h2>Terms</h2><p>The rest.</p></body></html>");
  doc.close();
  return doc;
}

let doc: Document;
let mutations: MutationObserver;
// Every record the observer is handed: a callback empties the queue `takeRecords` reads.
let written: MutationRecord[];

function report(over: Partial<EngagementReport> = {}, sections: Partial<SectionReport>[] = []): EngagementReport {
  const scan = scanSections(doc);
  return {
    docId: "d", version: "v2", current: "v2", versions: ["v2"], input: "all", measured: true, layout: scan.layout, sig: scan.sig,
    sessions: 3, ms: 0, msPerSession: 0,
    coverage: { sessions: 3, pointer: 3, copy: 3, byInput: 3, mouse: { sessions: 2, pointer: 2, copy: 2 }, touch: { sessions: 1, pointer: 1, copy: 1 } },
    depth: [], reachedEnd: 0, devices: { desktop: 2, phone: 1, tablet: 0 }, inputs: { mouse: 2, touch: 1 }, interruptions: 0, idles: 0, prints: 0, downloads: 0,
    sections: scan.sections.map((s, index) => ({
      index, kind: s.kind, label: s.label, words: 3, place: null, ms: 0, reached: 0, reach: 0, msPerReader: 0, readRatio: null, pace: null,
      entries: 0, exits: 0, returns: 0, selections: 0, folds: 0, copies: 0, ...sections[index],
    })) as SectionReport[],
    targets: [], links: [], media: [],
    ...over,
  } as EngagementReport;
}

// The first three sections stacked down a 600-tall viewport, the middle one most in view; whatever the layout, a box is a box.
const BOXES = [
  { top: -100, bottom: 100, left: 0, right: 800 },
  { top: 100, bottom: 500, left: 0, right: 800 },
  { top: 500, bottom: 900, left: 0, right: 800 },
];

const READ = [
  { clicks: 0 },
  { label: "Pricing", clickHeat: at({ 9: 3 }), clicks: 3, rageClicks: 1, deadClicks: 0, clickedMost: "top left", mouseOver: at({ 0: 900, 1: 300 }), tapHeat: at({ 63: 2 }), taps: 2, rageTaps: 0, deadTaps: 0 },
  { label: "Terms", touchHeat: at({ 5: 1_200 }) },
];

async function open(r: EngagementReport, layer: "mouseOver" | "clicks" | "taps" | "fingerMoves" = "clicks") {
  fetchEngagement.mockResolvedValue(r);
  const onClose = vi.fn();
  render(<ReadingMap docId="d" version="v2" frameDoc={doc} epoch={1} layer={layer} onClose={onClose} />);
  await act(async () => {});
  return onClose;
}

const cells = () => Array.from(document.querySelectorAll<HTMLElement>(".reading-map-cell")).map((c) => `${c.dataset.section}:${c.dataset.cell}`);

beforeEach(() => {
  doc = frame();
  measureLayout.mockReturnValue({ vw: 800, vh: 600, boxes: BOXES, bottom: 0.7 });
  written = [];
  mutations = new MutationObserver((records) => written.push(...records));
  mutations.observe(doc, { subtree: true, childList: true, attributes: true, characterData: true });
});

afterEach(() => {
  // The map is ours: it must never have written a thing into the page it is drawn over.
  written.push(...mutations.takeRecords());
  expect(written.map((m) => `${m.type} ${(m.target as Element).localName ?? m.target.nodeName} ${m.attributeName ?? ""}`)).toEqual([]);
  mutations.disconnect();
  cleanup();
  document.body.innerHTML = "";
  vi.clearAllMocks();
});

describe("the reading map", () => {
  it("asks for every reader's report of the version on screen, which alone holds every grid", async () => {
    await open(report({}, READ));
    expect(fetchEngagement).toHaveBeenCalledWith("d", { version: "v2", input: "all" });
  });

  it("draws the layer asked for, in the viewer's own DOM, hidden from assistive technology and never in the page", async () => {
    await open(report({}, READ));
    expect(cells()).toEqual(["1:9"]);
    const layer = document.querySelector(".reading-map") as HTMLElement;
    expect(layer.getAttribute("aria-hidden")).toBe("true");
    expect(layer.dataset.layer).toBe("clicks");
    expect(doc.querySelector(".reading-map, .reading-map-cell")).toBeNull();
    // Cell 9 is row 1, column 1 of Pricing's 800 by 400 box.
    expect((document.querySelector(".reading-map-cell") as HTMLElement).style).toMatchObject({ top: "150px", left: "100px", width: "100px", height: "50px" });
  });

  it("switches to one other layer at a time, and never draws two at once", async () => {
    await open(report({}, READ));
    fireEvent.click(screen.getByRole("button", { name: "Mouse over" }));
    expect(cells()).toEqual(["1:0", "1:1"]);
    fireEvent.click(screen.getByRole("button", { name: "Taps" }));
    expect(cells()).toEqual(["1:63"]);
    fireEvent.click(screen.getByRole("button", { name: "Finger moves" }));
    expect(cells()).toEqual(["2:5"]);
    expect(screen.getByRole("button", { name: "Finger moves" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText(/Where fingers moved \(touch\)/)).toBeTruthy();
    expect(screen.getByText("Phones lay the page out narrower, so this lands here only roughly.")).toBeTruthy();
  });

  it("says in words what the section most in view holds of the layer shown", async () => {
    await open(report({}, READ));
    expect(screen.getByText("Pricing: 3 clicks, 1 rage, 0 dead, most in the top left.")).toBeTruthy();
    expect(screen.getByText(/Where clicks landed \(mouse or pen\)/)).toBeTruthy();
    expect(screen.getByText("Clicks and where the mouse rested heard in 2 of 2 mouse sessions.")).toBeTruthy();
  });

  it("offers a layer with nothing to draw disabled, and says why", async () => {
    const r = report({ coverage: { sessions: 2, pointer: 2, copy: 2, byInput: 2, mouse: { sessions: 2, pointer: 2, copy: 2 }, touch: { sessions: 0, pointer: 0, copy: 0 } } }, [
      {}, { clickHeat: at({ 9: 3 }), mouseOver: at({ 0: 900 }) }, {},
    ]);
    await open(r, "taps");
    // Asked for taps, it opens on the first layer with anything to draw.
    expect(screen.getByRole("button", { name: "Mouse over" }).getAttribute("aria-pressed")).toBe("true");
    expect((screen.getByRole("button", { name: "Taps" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "Finger moves" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Taps, Finger moves: No reader used touch.")).toBeTruthy();
  });

  it("draws nothing over a page laid out otherwise than the one it was measured on, and says so", async () => {
    await open(report({ sig: "3-other" }, READ));
    expect(document.querySelector(".reading-map")).toBeNull();
    expect(screen.getByRole("status").textContent).toBe("This page is laid out differently from when it was read, so the map can’t be drawn over it.");
  });

  it("draws nothing for a version nobody's reading of has been measured", async () => {
    await open(report({ measured: false, sig: null }, READ));
    expect(document.querySelector(".reading-map")).toBeNull();
    expect(screen.getByRole("status").textContent).toMatch(/has been measured yet/);
  });

  it("measures again when the page scrolls, and draws only the cells in view", async () => {
    await open(report({}, READ));
    const scrollBy = async (dy: number) => {
      measureLayout.mockReturnValue({ vw: 800, vh: 600, boxes: BOXES.map((b) => ({ ...b, top: b.top - dy, bottom: b.bottom - dy })), bottom: 1 });
      await act(async () => {
        doc.defaultView!.dispatchEvent(new Event("scroll"));
      });
    };
    await scrollBy(100);
    expect((document.querySelector(".reading-map-cell") as HTMLElement).style.top).toBe("50px");
    await scrollBy(400);
    // Pricing's cell is above the viewport now, and Terms, with no clicks, is the most in view.
    expect(cells()).toEqual([]);
    expect(screen.getByText("Terms: no clicks here.")).toBeTruthy();
  });

  it("closes on Escape, in the viewer or in the page", async () => {
    const onClose = await open(report({}, READ));
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.keyDown(doc.defaultView!, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByRole("button", { name: "Close the reading map" }));
    expect(onClose).toHaveBeenCalledTimes(3);
  });
});
