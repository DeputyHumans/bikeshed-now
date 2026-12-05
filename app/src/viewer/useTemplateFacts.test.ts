// SPDX-License-Identifier: Apache-2.0
// What a document wears is asked once per version, the template it came from is linked while it can be read, and a design's day comes from what its reader can read (SPEC §25, §26).

import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { designBinding, fetchCatalogue, getDoc, getPublicDoc } = vi.hoisted(() => ({
  designBinding: vi.fn(),
  fetchCatalogue: vi.fn(),
  getDoc: vi.fn(),
  getPublicDoc: vi.fn(),
}));

vi.mock("../templates", async () => {
  const actual = await vi.importActual<typeof import("../templates")>("../templates");
  return { ...actual, designBinding, fetchCatalogue };
});
vi.mock("../firestore", () => ({ getDoc, getPublicDoc }));

import { useBinding, useDesignDay, useMadeFrom } from "./useTemplateFacts";

const settle = () => act(async () => {});
const DAY = Date.UTC(2026, 11, 3, 12);

beforeEach(() => {
  designBinding.mockReset();
  fetchCatalogue.mockReset();
  getDoc.mockReset();
  getPublicDoc.mockReset();
});

describe("what a document wears", () => {
  it("is asked once per version, and kept while the same version is on screen", async () => {
    designBinding.mockResolvedValue({ docId: "q3", design: { id: "acme", version: "v4", title: "Acme", available: true } });
    const view = renderHook(({ enabled, version }) => useBinding("q3", enabled, version), { initialProps: { enabled: false, version: "v4" } });
    await settle();
    expect(designBinding).not.toHaveBeenCalled();
    expect(view.result.current).toBeNull();

    view.rerender({ enabled: true, version: "v4" });
    await settle();
    expect(view.result.current?.design?.id).toBe("acme");
    // Details closing and opening again asks nothing more.
    view.rerender({ enabled: false, version: "v4" });
    view.rerender({ enabled: true, version: "v4" });
    await settle();
    expect(designBinding).toHaveBeenCalledTimes(1);
    expect(view.result.current?.design?.id).toBe("acme");

    // A restyle is a new version, which may wear something else.
    designBinding.mockResolvedValue({ docId: "q3" });
    view.rerender({ enabled: true, version: "v5" });
    expect(view.result.current).toBeNull();
    await settle();
    expect(designBinding).toHaveBeenCalledTimes(2);
    expect(view.result.current?.design).toBeUndefined();
  });

  it("is asked again at a new revision of the same version, after a restyle that made no version", async () => {
    designBinding.mockResolvedValue({ docId: "q3", design: { id: "acme", version: "v1", title: "Acme", available: true, current: "v2", outOfDate: true } });
    const view = renderHook(({ revision }) => useBinding("q3", true, "v4", revision), { initialProps: { revision: 0 } });
    await settle();
    expect(view.result.current?.design?.outOfDate).toBe(true);
    view.rerender({ revision: 0 });
    await settle();
    expect(designBinding).toHaveBeenCalledTimes(1);

    // The update recorded the design's latest version as worn: the offer must go without a reload.
    designBinding.mockResolvedValue({ docId: "q3", design: { id: "acme", version: "v2", title: "Acme", available: true, current: "v2", outOfDate: false } });
    view.rerender({ revision: 1 });
    await settle();
    expect(designBinding).toHaveBeenCalledTimes(2);
    expect(view.result.current?.design?.outOfDate).toBe(false);
  });
});

describe("what it was made from", () => {
  it("is linked only while its owner can still read the template, which is when the catalogue lists it", async () => {
    fetchCatalogue.mockResolvedValue({ yours: [], shared: [], usedBefore: [{ id: "cv" }], builtIn: [] });
    const { result } = renderHook(() => useMadeFrom({ id: "cv", version: "v2", title: "CV" }, true));
    expect(result.current).toEqual({ id: "cv", title: "CV", readable: false });
    await settle();
    expect(result.current).toEqual({ id: "cv", title: "CV", readable: true });

    fetchCatalogue.mockResolvedValue({ yours: [], shared: [], usedBefore: [], builtIn: [] });
    const gone = renderHook(() => useMadeFrom({ id: "cv", version: "v2", title: "CV" }, true));
    await settle();
    expect(gone.result.current?.readable).toBe(false);
  });
});

describe("the day a design changed", () => {
  it("comes from the design's record for a member", async () => {
    getDoc.mockResolvedValue({ currentVersion: "v5", latest: { version: "v5", at: { toMillis: () => DAY } } });
    const { result } = renderHook(() => useDesignDay("acme", true));
    await settle();
    expect(result.current).toBe(new Date(DAY).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }));
    expect(getPublicDoc).not.toHaveBeenCalled();
  });

  it("comes from its projection for anyone else who can read it, and is unknown when neither says", async () => {
    getDoc.mockRejectedValue(Object.assign(new Error("denied"), { code: "permission-denied" }));
    getPublicDoc.mockResolvedValue({ updatedAt: DAY });
    const { result } = renderHook(() => useDesignDay("plain", true));
    await settle();
    expect(result.current).toBe(new Date(DAY).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }));

    getPublicDoc.mockResolvedValue(null);
    const unknown = renderHook(() => useDesignDay("secret", true));
    await settle();
    expect(unknown.result.current).toBeNull();
  });

  it("asks nothing unless it is wanted", async () => {
    renderHook(() => useDesignDay("acme", false));
    await settle();
    expect(getDoc).not.toHaveBeenCalled();
  });
});
