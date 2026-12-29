// SPDX-License-Identifier: Apache-2.0
// The words the owner's panel says engagement in: times, shares, drop-off, devices, coverage (SPEC §4 "Engagement", ADR 0062).

import { describe, expect, it } from "vitest";
import {
  coverageLines,
  devicesLine,
  percent,
  pointerColumns,
  reachedAtLeast,
  readingTime,
  sessionLine,
  unsplitLine,
  type EngagementReport,
  type SectionReport,
  type SessionRow,
} from "./report";

describe("readingTime", () => {
  it("says seconds, because a section is read in seconds", () => {
    expect(readingTime(0)).toBe("0s");
    expect(readingTime(400)).toBe("0s");
    expect(readingTime(30_000)).toBe("30s");
    expect(readingTime(60_000)).toBe("1m");
    expect(readingTime(90_400)).toBe("1m 30s");
    expect(readingTime(Number.NaN)).toBe("0s");
  });
});

describe("percent", () => {
  it("never says 0% for something that happened, nor divides by nobody", () => {
    expect(percent(3, 4)).toBe("75%");
    expect(percent(1, 1000)).toBe("<1%");
    expect(percent(0, 4)).toBe("0%");
    expect(percent(2, 0)).toBe("0%");
  });
});

describe("reachedAtLeast", () => {
  it("counts every session at or past a tenth, so the drop-off only ever falls", () => {
    const depth = [1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 2]; // under a tenth, 30%, and two to the end
    expect(reachedAtLeast(depth, 1)).toBe(0.75);
    expect(reachedAtLeast(depth, 3)).toBe(0.75);
    expect(reachedAtLeast(depth, 4)).toBe(0.5);
    expect(reachedAtLeast(depth, 10)).toBe(0.5);
    expect(reachedAtLeast([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 5)).toBe(0);
  });
});

describe("devicesLine", () => {
  it("names each device read on, most first, and none that nobody used", () => {
    expect(devicesLine({ desktop: 1, phone: 3, tablet: 0 })).toBe("3 on phones, 1 on a computer");
  });
});

describe("coverageLines", () => {
  const c = (sessions: number, pointer: number) => ({ sessions, pointer, copy: pointer });
  const coverage = { ...c(5, 4), byInput: 5, mouse: c(3, 3), touch: c(2, 1) };
  const r = (input: EngagementReport["input"], over = {}) => ({ input, sessions: 5, coverage: { ...coverage, ...over } });

  it("says where each input could be heard, a line apiece, and why some could not", () => {
    expect(coverageLines(r("all"))).toEqual([
      "Clicks and where the mouse rested heard in 3 of 3 mouse sessions.",
      "Taps and where fingers moved heard in 1 of 2 touch sessions.",
      "Safari and iPhones report none from a document whose scripts are off.",
    ]);
  });

  it("says only the filtered input's, and no excuse where every session of it was heard", () => {
    expect(coverageLines(r("mouse"))).toEqual(["Clicks and where the mouse rested heard in 3 of 3 mouse sessions."]);
    expect(coverageLines(r("touch"))).toEqual([
      "Taps and where fingers moved heard in 1 of 2 touch sessions.",
      "Safari and iPhones report none from a document whose scripts are off.",
    ]);
  });

  it("says how many sessions were read before mouse and touch were told apart", () => {
    expect(coverageLines(r("all", { byInput: 3, mouse: c(2, 2), touch: c(1, 1), pointer: 5, sessions: 5 }))).toEqual([
      "Clicks and where the mouse rested heard in 2 of 2 mouse sessions.",
      "Taps and where fingers moved heard in 1 of 1 touch session.",
      "Told apart by mouse or touch in 3 of 5 sessions: the rest were read before the two were told apart.",
    ]);
  });
});

describe("pointerColumns", () => {
  const s = {
    clicks: 5, rageClicks: 1, deadClicks: 2, taps: 3, rageTaps: 1, deadTaps: 0, swipes: 4, sideSwipes: 3, pinches: 2, longPresses: 1,
  } as SectionReport;
  const row = (input: EngagementReport["input"]) => pointerColumns(input).map((c) => [c.head, c.cell(s)]);

  it("puts a mouse's kinds and a finger's side by side under All, and never adds them", () => {
    expect(row("all")).toEqual([["Clicks (mouse or pen)", "5"], ["Taps (touch)", "3"], ["Rage (clicks · taps)", "1 · 1"], ["Dead (clicks · taps)", "2 · 0"]]);
  });

  it("gives each input only its own kinds", () => {
    expect(row("mouse")).toEqual([["Clicks (mouse or pen)", "5"], ["Rage clicks", "1"], ["Dead clicks", "2"]]);
    expect(row("touch")).toEqual([["Taps (touch)", "3"], ["Rage taps", "1"], ["Dead taps", ""], ["Swipes (sideways)", "4 (3)"], ["Pinches", "2"], ["Long presses", "1"]]);
  });

  it("heads every column with the input it belongs to", () => {
    for (const input of ["mouse", "touch"] as const) {
      for (const c of pointerColumns(input)) expect(`${c.head} ${c.title}`).toMatch(input === "mouse" ? /mouse|click/i : /touch|finger|tap/i);
      for (const c of pointerColumns(input)) expect(c.head).not.toMatch(input === "mouse" ? /tap|touch|finger/i : /click|mouse/i);
    }
  });
});

describe("unsplitLine", () => {
  it("says what no page could tell apart, only when there is some", () => {
    expect(unsplitLine([{ clicksOrTaps: 0 }] as SectionReport[])).toBeNull();
    expect(unsplitLine([{ clicksOrTaps: 4, rageClicksOrTaps: 1, deadClicksOrTaps: 0 }, { clicksOrTaps: 1 }] as SectionReport[])).toBe(
      "5 clicks or taps (1 rage, 0 dead) came from pages that could not yet tell the two apart, and are counted in neither.",
    );
  });
});

describe("sessionLine", () => {
  const sections = [{ label: "Opening" }, { label: "Pricing" }] as SectionReport[];
  const s: SessionRow = {
    id: "s", reader: null, signedIn: false, embedded: false, device: "tablet", input: "touch", startedAt: null, lastBeatAt: null,
    ms: 125_000, depth: 4, entry: 0, exit: 1, selections: 0, observed: { pointer: true, copy: true }, sections: [],
    clicks: 0, rageClicks: 0, deadClicks: 0, taps: 0, rageTaps: 2, deadTaps: 0, clicksOrTaps: 0, rageClicksOrTaps: 0, deadClicksOrTaps: 0,
  };
  it("says the time, the depth, where they left, the frustration by what made it, and the device", () => {
    expect(sessionLine(s, sections, "Section")).toBe("2m 5s · 40% down · left at section “Pricing” · 2 rage taps · on a tablet");
    expect(sessionLine({ ...s, rageClicks: 1, rageClicksOrTaps: 2 }, sections, "Section")).toBe(
      "2m 5s · 40% down · left at section “Pricing” · 1 rage click · 2 rage taps · 2 rage clicks or taps · on a tablet",
    );
    expect(sessionLine({ ...s, depth: -1, exit: -1, rageTaps: 0, embedded: true }, sections, "Slide")).toBe("2m 5s · in an embed · on a tablet");
  });
});
