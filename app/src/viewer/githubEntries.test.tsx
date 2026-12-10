// SPDX-License-Identifier: Apache-2.0
// The viewer's menu offers a synced document's pages on GitHub only once it has reached there, and asks nothing before (SPEC §27).

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DocMeta, FolderMeta } from "../types";

const github = vi.hoisted(() => ({ available: vi.fn() }));
vi.mock("../github", async (importOriginal) => ({ ...(await importOriginal<typeof import("../github")>()), githubAvailability: github.available }));

import { githubEntries, useDocGitHubEntries } from "./githubEntries";

const ROOT = {
  folderId: "hb",
  name: "Handbook",
  sync: { root: "hb", conn: "c1", isRoot: true, state: "connected", repo: "acme/handbook", branch: "main", path: "docs" },
} as unknown as FolderMeta;
const doc = (sync?: object) => ({ docId: "d1", title: "Plan", sync } as unknown as DocMeta);
const sent = { root: "hb", conn: "c1", state: "synced", path: "docs/plan.md", sent: true };

beforeEach(() => {
  github.available.mockReset();
  github.available.mockResolvedValue({ available: true, web: "https://git.test" });
});

describe("a synced document's entries in the viewer", () => {
  it("lists View, Edit and History on GitHub once the document has reached there", async () => {
    const { result } = renderHook(() => useDocGitHubEntries(doc(sent), [ROOT], "me@example.com"));
    await waitFor(() => expect(result.current.map((e) => ("label" in e ? e.label : ""))).toEqual(["View on GitHub ↗", "Edit on GitHub ↗", "History on GitHub ↗"]));
    const open = vi.fn();
    vi.stubGlobal("open", open);
    act(() => (result.current[2] as { onSelect: () => void }).onSelect());
    expect(open).toHaveBeenCalledWith("https://git.test/acme/handbook/commits/main/docs/plan.md", "_blank", "noopener,noreferrer");
    vi.unstubAllGlobals();
  });

  it("asks nothing and lists nothing for a document never sent, an unsynced one, or a root the person cannot read", async () => {
    for (const [meta, folders] of [[doc({ ...sent, sent: undefined }), [ROOT]], [doc(undefined), [ROOT]], [doc(sent), []]] as const) {
      github.available.mockClear();
      const { result } = renderHook(() => useDocGitHubEntries(meta, folders, "me@example.com"));
      await act(async () => {});
      expect(result.current).toEqual([]);
      if (!meta.sync?.sent) expect(github.available).not.toHaveBeenCalled();
    }
  });

  it("lists them, at the server's address for GitHub, for a reader the flag leaves out: the flag gates connecting, not disclosure", async () => {
    github.available.mockResolvedValue({ available: false, web: "https://git.test" });
    const { result } = renderHook(() => useDocGitHubEntries(doc(sent), [ROOT], "me@example.com"));
    await waitFor(() => expect(result.current.map((e) => ("label" in e ? e.label : ""))).toEqual(["View on GitHub ↗", "Edit on GitHub ↗", "History on GitHub ↗"]));
    const open = vi.fn();
    vi.stubGlobal("open", open);
    act(() => (result.current[0] as { onSelect: () => void }).onSelect());
    expect(open).toHaveBeenCalledWith("https://git.test/acme/handbook/blob/main/docs/plan.md", "_blank", "noopener,noreferrer");
    vi.unstubAllGlobals();
  });

  it("is what DocViewer puts under This document", () => {
    expect(githubEntries(null)).toEqual([]);
    const source = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), "../pages/DocViewer.tsx"), "utf8");
    expect(source).toMatch(/const githubMenu = useDocGitHubEntries\(doc\.meta, folders, emailLower\)/);
    expect(source).toMatch(/entries\.push\(\.\.\.githubMenu\)/);
  });
});
