// SPDX-License-Identifier: Apache-2.0
// Everyone who reads a held document sees its chip; only its owner and editors are told how to fix it (SPEC §27).

import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DocMeta, FolderMeta } from "../types";

const github = vi.hoisted(() => ({ available: vi.fn() }));
vi.mock("../github", async (importOriginal) => ({ ...(await importOriginal<typeof import("../github")>()), githubAvailability: github.available }));

import { useSyncNotice } from "./useSyncNotice";

const ROOT = {
  folderId: "hb",
  name: "Handbook",
  sync: { root: "hb", conn: "c1", isRoot: true, state: "connected", repo: "acme/handbook", branch: "main", path: "", visibility: "private" },
} as unknown as FolderMeta;

const held = {
  docId: "d1",
  title: "Plan",
  ownerEmail: "ana@example.com",
  editors: ["eli@example.com"],
  viewers: ["rae@example.com"],
  currentVersion: "v2",
  sync: { root: "hb", conn: "c1", state: "held", reason: "changed-on-github", path: "docs/plan.md", version: "v1" },
} as unknown as DocMeta;

const notice = (email: string) => renderHook(() => useSyncNotice(held, [ROOT], email));

beforeEach(() => {
  github.available.mockReset();
  github.available.mockResolvedValue({ available: true, web: "https://git.test" });
});

describe("a held document on the viewer", () => {
  it("shows a reader the chip and its fact, and no banner", () => {
    const { result } = notice("rae@example.com");
    expect(result.current.chip?.label).toBe("Waiting");
    expect(result.current.chip?.explanation).toContain("was changed on GitHub");
    expect(result.current.banner).toBeNull();
    expect(github.available).not.toHaveBeenCalled();
  });

  it("tells an editor the fact and the fix, and links to the file once GitHub's address is known", async () => {
    const { result } = notice("eli@example.com");
    expect(result.current.chip?.label).toBe("Waiting");
    expect(result.current.banner?.fact).toContain("docs/plan.md was changed on GitHub");
    expect(result.current.banner?.fix).toBe("Open it on GitHub to see the change.");
    await waitFor(() => expect(result.current.banner?.link).toBe("https://git.test/acme/handbook/tree/main/docs/plan.md"));
  });

  it("tells its owner too", () => {
    expect(notice("ana@example.com").result.current.banner?.fix).toBe("Open it on GitHub to see the change.");
  });

  it("still says nothing without the root, and never crashes", () => {
    const { result } = renderHook(() => useSyncNotice(held, [], "eli@example.com"));
    expect(result.current.banner?.link).toBeNull();
    expect(github.available).not.toHaveBeenCalled();
  });
});

describe("a document in the Trash on the viewer", () => {
  const behind = { ...held, sync: { root: "hb", conn: "c1", state: "synced", path: "docs/plan.md", version: "v1" } } as unknown as DocMeta;

  it("says nothing of GitHub to its owner, never Syncing, when it went to the Trash itself", () => {
    const trashed = { ...behind, trashed: { at: null, by: "u1", batch: "b1" } } as unknown as DocMeta;
    expect(renderHook(() => useSyncNotice(behind, [ROOT], "ana@example.com")).result.current.chip?.label).toBe("Syncing");
    const { result } = renderHook(() => useSyncNotice(trashed, [ROOT], "ana@example.com"));
    expect(result.current.chip).toBeNull();
    expect(result.current.banner).toBeNull();
  });

  it("says nothing either when it went with its folder, held or not, and asks GitHub nothing", () => {
    const withFolder = { ...held, trashed: { at: null, by: "u1", batch: "b1", with: { folderId: "sub", name: "Policies" } } } as unknown as DocMeta;
    const { result } = renderHook(() => useSyncNotice(withFolder, [ROOT], "ana@example.com"));
    expect(result.current.chip).toBeNull();
    expect(result.current.banner).toBeNull();
    expect(github.available).not.toHaveBeenCalled();
  });
});
