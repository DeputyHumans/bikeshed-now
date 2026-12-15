// SPDX-License-Identifier: Apache-2.0
// Everyone who reads a held document sees its chip; only its owner and editors are told how to fix it (SPEC §27).

import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DocMeta, FolderMeta } from "../types";

const github = vi.hoisted(() => ({ available: vi.fn(), nudge: vi.fn() }));
vi.mock("../github", async (importOriginal) => ({ ...(await importOriginal<typeof import("../github")>()), githubAvailability: github.available, nudge: github.nudge }));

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
  sync: { root: "hb", conn: "c1", state: "held", reason: "changed-on-github", path: "docs/plan.md", detail: ["docs/plan.md"], version: "v1" },
} as unknown as DocMeta;

const notice = (email: string) => renderHook(() => useSyncNotice(held, [ROOT], email));

beforeEach(() => {
  github.nudge.mockReset();
  github.nudge.mockResolvedValue(undefined);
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

describe("a document changed on both sides on the viewer", () => {
  const conflict = { ...held, sync: { ...held.sync, state: "conflict", reason: "changed-on-github", pr: 12 } } as unknown as DocMeta;
  const run = (email: string) => renderHook(() => useSyncNotice(conflict, [ROOT], email));

  it("owners and editors get the banner with Open pull request #12, readers only the chip", async () => {
    for (const email of ["ana@example.com", "eli@example.com"]) {
      const { result } = run(email);
      expect(result.current.chip?.name).toBe("Changed on both sides, in pull request #12");
      expect(result.current.banner?.fact).toBe("It changed in Bikeshed and on GitHub. Pull request #12 on GitHub has Bikeshed's copy.");
      expect(result.current.banner?.fix).toBe("Merge it to keep Bikeshed's changes, or close it to keep GitHub's.");
      // The pull request's address is the deployment's GitHub website's, known once GET /github has answered.
      await waitFor(() => expect(result.current.banner?.pull).toEqual({ url: "https://git.test/acme/handbook/pull/12", label: "Open pull request #12" }));
      // And GitHub's copy beside it, to weigh closing against (ruling 5a-R44).
      expect(result.current.banner?.link, "GitHub's copy").toBe("https://git.test/acme/handbook/tree/main/docs/plan.md");
    }
    github.available.mockClear();
    const { result } = run("rae@example.com");
    expect(result.current.chip?.label).toBe("#12");
    expect(result.current.banner).toBeNull();
    expect(github.available, "a reader's chip asks nothing").not.toHaveBeenCalled();
  });

  it("before the pull request has a number, says it is opening one and offers no button", () => {
    const opening = { ...conflict, sync: { ...conflict.sync, pr: undefined } } as unknown as DocMeta;
    const { result } = renderHook(() => useSyncNotice(opening, [ROOT], "ana@example.com"));
    expect(result.current.chip?.label).toBe("Changed on both sides");
    expect(result.current.banner).toEqual({ fact: "It changed in Bikeshed and on GitHub. Bikeshed is opening a pull request with its copy.", fix: "", link: null, pull: null, removed: false });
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

describe("opening a document asks for a pass over its connection", () => {
  it("opening a synced document asks for a pass once, and an unsynced one asks nothing", () => {
    const { rerender } = renderHook(({ meta }) => useSyncNotice(meta, [ROOT], "rae@example.com"), { initialProps: { meta: held } });
    expect(github.nudge).toHaveBeenCalledTimes(1);
    expect(github.nudge).toHaveBeenCalledWith("d1");
    // The record changing under the reader is not another opening.
    rerender({ meta: { ...held, title: "Plan, revised" } as DocMeta });
    rerender({ meta: { ...held, sync: { ...held.sync!, state: "synced" } } as DocMeta });
    expect(github.nudge).toHaveBeenCalledTimes(1);

    github.nudge.mockClear();
    const plain = { ...held, docId: "d2", sync: undefined } as unknown as DocMeta;
    renderHook(() => useSyncNotice(plain, [ROOT], "rae@example.com"));
    renderHook(() => useSyncNotice(null, [ROOT], "rae@example.com"));
    expect(github.nudge).not.toHaveBeenCalled();
  });

  it("is sent once per opening: a record that loses its marker for a moment and has it again is the same opening", () => {
    const { rerender } = renderHook(({ meta }) => useSyncNotice(meta, [ROOT], "rae@example.com"), { initialProps: { meta: held as DocMeta | null } });
    expect(github.nudge).toHaveBeenCalledTimes(1);
    // The record read again without its marker, then with it, as a listener's first answer or a cached one can be.
    rerender({ meta: { ...held, sync: undefined } as unknown as DocMeta });
    rerender({ meta: held });
    rerender({ meta: null });
    rerender({ meta: { ...held } });
    expect(github.nudge).toHaveBeenCalledTimes(1);
    // Another document is another opening, and coming back to the first is one more.
    rerender({ meta: { ...held, docId: "d2" } as DocMeta });
    rerender({ meta: held });
    expect(github.nudge.mock.calls).toEqual([["d1"], ["d2"], ["d1"]]);
  });

  it("asks again for another document opened in the same view, and a refused nudge changes nothing", async () => {
    github.nudge.mockRejectedValue(new Error("nope"));
    const { rerender, result } = renderHook(({ meta }) => useSyncNotice(meta, [ROOT], "rae@example.com"), { initialProps: { meta: held } });
    rerender({ meta: { ...held, docId: "d9" } as DocMeta });
    await waitFor(() => expect(github.nudge).toHaveBeenCalledTimes(2));
    expect(github.nudge).toHaveBeenLastCalledWith("d9");
    expect(result.current.chip?.label).toBe("Waiting");
  });
});

describe("a document somebody listed in a synced folder", () => {
  const DANA = { folderId: "dh", name: "Dana's Handbook", sync: { root: "hb", conn: "c1" } } as unknown as FolderMeta;
  const placed = (sync: object) =>
    ({
      docId: "d1",
      title: "Travel policy",
      ownerEmail: "sam@example.com",
      editors: ["dana@example.com"],
      viewers: [],
      currentVersion: "v2",
      placements: [{ folderId: "dh", byUid: "u-dana" }],
      sync: { root: "hb", conn: "c1", via: "dh", ...sync },
    }) as unknown as DocMeta;
  const run = (meta: DocMeta, email: string, uid = "u-sam") => renderHook(() => useSyncNotice(meta, [ROOT, DANA], email, uid));

  it("says on its chip that it is on GitHub through the folder", () => {
    expect(run(placed({ state: "synced", version: "v2" }), "dana@example.com").result.current.chip?.explanation).toBe("On GitHub through Dana's Handbook");
  });

  it("tells an editor why a public or internal repository holds it, by the repository's visibility, and what to do", () => {
    const under = (visibility: string) => {
      const root = { ...ROOT, sync: { ...ROOT.sync, visibility } } as unknown as FolderMeta;
      return renderHook(() => useSyncNotice(placed({ state: "held", reason: "public-repo" }), [root, DANA], "dana@example.com", "u-sam")).result.current;
    };
    expect(under("public").chip?.explanation).toBe("acme/handbook is public and this document isn't, so it isn't on GitHub.");
    expect(under("public").banner?.fix).toBe("Its owner can make it public, or it can be taken out of Dana's Handbook.");
    expect(under("internal").chip?.explanation).toBe("acme/handbook is internal and this document isn't public, so it isn't on GitHub.");
    expect(under("internal").banner?.fact).toBe("acme/handbook is internal and this document isn't public, so it isn't on GitHub.");
  });

  it("names the person who added it, or says you", () => {
    const moved = placed({ state: "held", reason: "moved-on-github", detail: ["b.md"] });
    expect(run(moved, "sam@example.com", "u-dana").result.current.chip?.explanation).toBe("It was moved on GitHub to b.md, and only you can move it here.");
    expect(run(moved, "sam@example.com", "u-sam").result.current.chip?.explanation).toContain("and only someone can move it here.");
  });

  it("asks only for a document that carries a marker (O3)", () => {
    github.nudge.mockClear();
    run({ ...placed({}), sync: undefined } as DocMeta, "dana@example.com");
    expect(github.nudge).not.toHaveBeenCalled();
    run(placed({ state: "synced", version: "v2" }), "dana@example.com");
    expect(github.nudge).toHaveBeenCalledWith("d1");
  });
});
