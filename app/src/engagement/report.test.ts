// SPDX-License-Identifier: Apache-2.0
// The words the owner's panel says engagement in: times, shares, drop-off, devices, coverage (SPEC §4 "Engagement", ADR 0062).

import { describe, expect, it } from "vitest";
import { coverageLine, devicesLine, hottest, percent, reachedAtLeast, readingTime, sessionLine, type SectionReport, type SessionRow } from "./report";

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

describe("coverageLine", () => {
  it("says nothing when every session could be heard, and why when some could not", () => {
    expect(coverageLine({ sessions: 4, pointer: 4, copy: 4 })).toBeNull();
    expect(coverageLine({ sessions: 0, pointer: 0, copy: 0 })).toBeNull();
    expect(coverageLine({ sessions: 4, pointer: 3, copy: 3 })).toBe(
      "Clicks and where the mouse rested were measured in 3 of 4 sessions: Safari and iPhones report none from a document whose scripts are off.",
    );
    expect(coverageLine({ sessions: 2, pointer: 0, copy: 0 })).toMatch(/^Clicks and where the mouse rested couldn't be measured in any session/);
  });
});

describe("hottest", () => {
  it("names where the pointer rested most on the grid, row by row", () => {
    const at = (cell: number) => Array.from({ length: 64 }, (_, i) => (i === cell ? 5 : i === 63 - cell ? 1 : 0));
    expect(hottest(at(0))).toBe("the top left");
    expect(hottest(at(7))).toBe("the top right");
    expect(hottest(at(8 * 7))).toBe("the bottom left");
    expect(hottest(at(8 * 3 + 3))).toBe("the middle");
    expect(hottest(new Array(64).fill(0))).toBeNull();
  });
});

describe("sessionLine", () => {
  const sections = [{ label: "Opening" }, { label: "Pricing" }] as SectionReport[];
  const s: SessionRow = {
    id: "s", reader: null, signedIn: false, embedded: false, device: "tablet", input: "touch", startedAt: null, lastBeatAt: null,
    ms: 125_000, depth: 4, entry: 0, exit: 1, clicks: 0, rage: 2, dead: 0, selections: 0, observed: { pointer: true, copy: true }, sections: [],
  };
  it("says the time, the depth, where they left, the frustration and the device", () => {
    expect(sessionLine(s, sections, "Section")).toBe("2m 5s · 40% down · left at section “Pricing” · 2 rage clicks · on a tablet");
    expect(sessionLine({ ...s, depth: -1, exit: -1, rage: 0, embedded: true }, sections, "Slide")).toBe("2m 5s · in an embed · on a tablet");
  });
});
