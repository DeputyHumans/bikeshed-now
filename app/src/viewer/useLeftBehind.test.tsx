// SPDX-License-Identifier: Apache-2.0
// A version brought in from GitHub says how many open comments stayed on the one it replaced (SPEC §27).

import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { DocVersion } from "../types";
import { leftBehindWords, useLeftBehind } from "./useLeftBehind";

const v = (versionId: string, extra: Record<string, unknown> = {}) => ({ versionId, ...extra }) as unknown as DocVersion;
const SHA = "1a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d";

describe("the words of the comments banner", () => {
  it("says the count and the version they stayed on, word for word", () => {
    expect(leftBehindWords(3, "v2")).toBe("This version came from GitHub. 3 open comments stay on v2, where they were made.");
    expect(leftBehindWords(1, "v2")).toBe("This version came from GitHub. 1 open comment stays on v2, where it was made.");
  });
});

describe("the comments banner's facts", () => {
  const versions = [v("v1"), v("v2"), v("v3", { github: { commit: SHA }, threadsLeftBehind: 2, parentVersion: "v2" })];
  const left = (list: DocVersion[], viewing: string | undefined) => renderHook(() => useLeftBehind(list, viewing)).result.current;

  it("the banner shows the count and opens the version, only for a version from GitHub with threads left behind", () => {
    expect(left(versions, "v3")).toEqual({ words: leftBehindWords(2, "v2"), version: "v2" });
    // Not on the version they stayed on, nor on one before it.
    expect(left(versions, "v2")).toBeNull();
    expect(left(versions, "v1")).toBeNull();
    // A version from GitHub that left none behind, and one with the count but no commit (a person's, or an agent's).
    expect(left([v("v1"), v("v2", { github: { commit: SHA } })], "v2")).toBeNull();
    expect(left([v("v1"), v("v2", { github: { commit: SHA }, threadsLeftBehind: 0 })], "v2")).toBeNull();
    expect(left([v("v1"), v("v2", { threadsLeftBehind: 2 })], "v2")).toBeNull();
    expect(left(versions, undefined)).toBeNull();
    // It names the version it was made from, which is not always the one before it.
    expect(left([v("v1"), v("v2"), v("v3", { github: { commit: SHA }, threadsLeftBehind: 4, parentVersion: "v1" })], "v3")?.version).toBe("v1");
  });

  it("names the version before it when the record names no parent, and none when there is nothing before", () => {
    expect(left([v("v1"), v("v2", { github: { commit: SHA }, threadsLeftBehind: 1 })], "v2")).toEqual({ words: leftBehindWords(1, "v1"), version: "v1" });
    expect(left([v("v1", { github: { commit: SHA }, threadsLeftBehind: 1 })], "v1")).toBeNull();
  });
});
