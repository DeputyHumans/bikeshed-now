// SPDX-License-Identifier: Apache-2.0
// What names a mapping's root is decided once, in github.ts, and every sentence in sync.ts asks it (SPEC §27).

import { describe, expect, it, vi } from "vitest";
import type { FolderMeta } from "../types";

const asked = vi.hoisted(() => ({ calls: 0 }));
vi.mock("../github", async (importOriginal) => {
  const real = await importOriginal<typeof import("../github")>();
  return {
    ...real,
    syncRootOf: (folder: Parameters<typeof real.syncRootOf>[0]) => {
      asked.calls += 1;
      return real.syncRootOf(folder);
    },
  };
});

import { syncRootOf } from "../github";
import { disconnecting, folderChips, repoOf } from "./sync";

const folder = (folderId: string, sync: FolderMeta["sync"]) => ({ folderId, name: folderId, sync }) as FolderMeta;
const root = folder("hb", { root: "hb", conn: "c1", isRoot: true, state: "removing", repo: "acme/handbook", branch: "main", path: "" });

describe("one root lookup", () => {
  it("serves sync.ts and github.ts: every sentence asks github.ts's, and a lookalike is no root to either", () => {
    asked.calls = 0;
    expect(repoOf({ root: "hb" }, [root])).toBe("acme/handbook");
    expect(disconnecting(root)).toBe(true);
    expect(folderChips(root, [root], { quiet: false }).map((c) => c.kind)).toEqual(["disconnecting"]);
    expect(asked.calls).toBeGreaterThanOrEqual(3);

    // Not the root of its own mapping: another folder's name, no connection, or no isRoot. Neither side takes it for one.
    for (const lookalike of [
      folder("sub", { root: "hb", conn: "c1", isRoot: true, repo: "acme/handbook" }),
      folder("hb", { root: "hb", conn: "", isRoot: true, repo: "acme/handbook" }),
      folder("hb", { root: "hb", conn: "c1", repo: "acme/handbook" }),
    ]) {
      expect(syncRootOf(lookalike)).toBeNull();
      expect(repoOf({ root: lookalike.folderId }, [lookalike])).toBeNull();
      expect(disconnecting(lookalike)).toBe(false);
    }
  });
});
