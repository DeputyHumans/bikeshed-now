// SPDX-License-Identifier: Apache-2.0
// A version brought in from GitHub says how many open comments stayed on the one it replaced (SPEC §27).

import { fireEvent, render, renderHook, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import type { DocVersion } from "../types";
import { leftBehindWords } from "../workspace/sync";
import { ViewerBanners } from "../components/ViewerBanners";
import { useLeftBehind, useLeftBehindBanner } from "./useLeftBehind";

const v = (versionId: string, extra: Record<string, unknown> = {}) => ({ versionId, ...extra }) as unknown as DocVersion;
const SHA = "1a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d";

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

describe("the comments banner is wired to the viewer", () => {
  const versions = [v("v1"), v("v2", { github: { commit: SHA }, threadsLeftBehind: 2, parentVersion: "v1" })];

  /** What DocViewer does with the hook: the strip's `leftBehind` is its answer, at the address the reader is on. */
  function Strip({ viewing, linkKey }: { viewing: string; linkKey: string }) {
    const leftBehind = useLeftBehindBanner(versions, viewing, "d1", linkKey);
    const { pathname, search } = useLocation();
    return (
      <>
        <ViewerBanners leftBehind={leftBehind} />
        <p data-testid="at">{`${pathname}${search}`}</p>
      </>
    );
  }
  const visit = (viewing: string, linkKey = "") =>
    render(
      <MemoryRouter initialEntries={[`/d/d1/${viewing}`]}>
        <Routes>
          <Route path="/d/:docId/:versionId" element={<Strip viewing={viewing} linkKey={linkKey} />} />
        </Routes>
      </MemoryRouter>,
    );

  it("shows the sentence on the version from GitHub, and its button opens the version they stayed on, under the same link key", () => {
    visit("v2", "a b");
    expect(screen.getByText(leftBehindWords(2, "v1"))).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Open v1" }));
    expect(screen.getByTestId("at").textContent).toBe("/d/d1/v1?k=a%20b");
  });

  it("says nothing on the version they stayed on, and DocViewer hands the strip this hook's answer", () => {
    visit("v1");
    expect(screen.queryByText(/open comments? stay/)).toBeNull();
    const source = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), "../pages/DocViewer.tsx"), "utf8");
    expect(source).toMatch(/const leftBehind = useLeftBehindBanner\(/);
    expect(source).toMatch(/<ViewerBanners[^>]*?\bleftBehind=\{leftBehind\}/s);
  });
});
