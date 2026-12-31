// SPDX-License-Identifier: Apache-2.0
// After a new version: which teams its owner is offered, and what one press sends (SPEC §6c, ADR 0066).

import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../components/Toast";

const post = vi.hoisted(() => vi.fn(async (_path: string, _body: Record<string, unknown>): Promise<unknown> => ({ trusted: true })));
const get = vi.hoisted(() => vi.fn(async (_path: string): Promise<unknown> => ({})));
vi.mock("../api", () => ({ post, get }));

import { useScriptsAgain } from "./useScriptsAgain";

const BASE = { docId: "d1", versionId: "v3", before: ["t1", "t2"] as unknown, offer: true };
const hook = (over: Partial<typeof BASE> = {}) =>
  renderHook((p: typeof BASE) => useScriptsAgain(p), { initialProps: { ...BASE, ...over }, wrapper: ToastProvider });

beforeEach(() => {
  post.mockReset();
  post.mockResolvedValue({ trusted: true });
  get.mockReset();
  get.mockResolvedValue({ canTrustForEveryone: false, teams: [{ teamId: "t1", name: "Design" }, { teamId: "t9", name: "Never on" }] });
});

describe("useScriptsAgain", () => {
  it("offers the teams it ran for that the server still allows, and runs them on the version on screen", async () => {
    const { result } = hook();
    // t2 is no longer shared with, or no longer its owner's; t9 never ran it.
    await waitFor(() => expect(result.current?.teams).toBe("Design"));
    act(() => result.current!.onAgain());
    expect(result.current!.busy).toBe(true);
    await waitFor(() => expect(result.current!.busy).toBe(false));
    expect(post.mock.calls).toEqual([["/trust", { docId: "d1", team: "t1", versionId: "v3", trusted: true }]]);
  });

  it("asks nothing, and offers nothing, when no team ran it or this is not the moment", () => {
    expect(hook({ before: undefined }).result.current).toBeNull();
    expect(hook({ offer: false }).result.current).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });

  it("goes once it is on again, and is no longer remembered", async () => {
    const { result, rerender } = hook();
    await waitFor(() => expect(result.current).not.toBeNull());
    rerender({ ...BASE, before: undefined });
    expect(result.current).toBeNull();
  });
});
