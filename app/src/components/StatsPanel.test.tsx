// SPDX-License-Identifier: Apache-2.0
// The Activity panel is one feed, newest first, whose filter applies to every row and which pages back (SPEC §17).

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ActivityItem } from "../activity";
import type { DocMeta } from "../types";

const { fetchActivity } = vi.hoisted(() => ({ fetchActivity: vi.fn() }));
vi.mock("../activity", async () => ({ ...(await vi.importActual<typeof import("../activity")>("../activity")), fetchActivity }));
vi.mock("../firebase", () => ({ auth: {}, db: {}, rtdb: null }));
const github = vi.hoisted(() => ({ available: vi.fn() }));
vi.mock("../github", async (importOriginal) => ({ ...(await importOriginal<typeof import("../github")>()), githubAvailability: github.available }));
vi.mock("../firestore", async () => ({
  ...(await vi.importActual<typeof import("../firestore")>("../firestore")),
  listDocViewers: async () => [],
}));

import { repoOf } from "../workspace/sync";
import { StatsPanel } from "./StatsPanel";
import { ToastProvider } from "./Toast";

const META = { docId: "d", title: "Plan", stats: { views: 2, totalMs: 60_000, commits: 2 } } as unknown as DocMeta;
const at = (m: number) => new Date(Date.UTC(2026, 9, 29, 12, m)).toISOString();
const PAGE1: ActivityItem[] = [
  { id: "r1", type: "read", at: at(6), by: "own@example.com", channel: "mcp", via: "personal token “agent”", automated: true, version: "v2", ms: 0 },
  { id: "e4", type: "access.changed", at: at(5), by: "own@example.com", channel: "app", via: "“Claude” (connected app)", automated: true, added: ["a@example.com"] },
  { id: "e2", type: "version.published", at: at(3), by: "own@example.com", channel: "web", automated: false, version: "v2", origin: "edit" },
];
const PAGE2: ActivityItem[] = [
  { id: "e1", type: "version.published", at: at(1), by: "own@example.com", channel: "cli", via: "CLI on mbp", automated: true, version: "v1", origin: "upload" },
];

async function open(meta: DocMeta = META, canSeeDetail = true, repo: { githubRepo?: string | null; emailLower?: string } = {}) {
  render(
    <ToastProvider>
      <MemoryRouter>
        <StatsPanel meta={meta} canSeeDetail={canSeeDetail} onClose={() => {}} {...repo} />
      </MemoryRouter>
    </ToastProvider>,
  );
  await act(async () => {});
}

const rows = () =>
  // The feed is the last list: the Readers list above it is a paragraph when nobody has read it.
  within([...document.querySelectorAll("ul.activity-feed")].at(-1) as HTMLElement)
    .queryAllByRole("listitem")
    .map((li) => li.textContent);

/** What acted, as a row's badge has it: null for a person in the browser. */
const how = (row: number) =>
  [...document.querySelectorAll("ul.activity-feed")].at(-1)!.querySelectorAll("li")[row].querySelector(".badge-automated")?.getAttribute("title") ?? null;

beforeEach(() => {
  github.available.mockReset();
  github.available.mockResolvedValue({ available: true, web: "https://github.example" });
  fetchActivity.mockReset();
  fetchActivity.mockImplementation(async (_doc: string, before?: string) => (before === "c1" ? { items: PAGE2, next: null } : { items: PAGE1, next: "c1" }));
});

describe("the visits", () => {
  it("say how many came through an embed, to any member, and nothing when none did", async () => {
    const embedded = { ...META, stats: { ...META.stats, views: 9, embeds: 4 } } as unknown as DocMeta;
    await open(embedded, false);
    // Four of the nine, not four more: the tile still says nine.
    expect(document.querySelector(".stat-value")?.textContent).toBe("9");
    expect(document.querySelector(".stat-label")?.textContent).toBe("visits · 4 in embeds");
  });

  it("say nothing about embeds for a document nobody has embedded", async () => {
    await open(META, false);
    expect(document.querySelector(".stat-label")?.textContent).toBe("visits");
  });
});

describe("the Activity feed", () => {
  it("is one list, newest first, each row saying who, what, and through what", async () => {
    await open();
    expect(rows()).toEqual([
      expect.stringContaining("Ownread it"),
      expect.stringContaining("gave a@example.com access"),
      expect.stringContaining("published a version from the editor"),
    ]);
    expect(how(0)).toBe("Done through personal token “agent”, not by a person in the browser");
    expect(how(1)).toBe("Done through “Claude” (connected app), not by a person in the browser");
    expect(how(2)).toBeNull();
  });

  it("filters every kind of row, not only reads: an app's grant is automation", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Automation" }));
    expect(rows()).toHaveLength(2);
    expect(rows()[1]).toContain("gave a@example.com access");
    fireEvent.click(screen.getByRole("button", { name: "People" }));
    expect(rows()).toEqual([expect.stringContaining("published a version from the editor")]);
  });

  it("says a date made it private as the date's own doing, with no agent badge", async () => {
    fetchActivity.mockImplementation(async () => ({
      items: [{ id: "x1", type: "doc.expired", at: at(7), by: null, channel: "system", via: "its end date", automated: true, from: "unlisted", expiresAt: Date.parse(at(7)) }],
      next: null,
    }));
    await open();
    expect(rows()).toEqual([expect.stringContaining("Its end datepassed: it is now private, and its link stopped working")]);
    expect(how(0)).toBeNull();
  });

  it("says GitHub, never agent, for what a sync pass brought in, with GitHub's own words as the title", async () => {
    const via = "GitHub, pushed by @dana-k (1a2b3c4)";
    fetchActivity.mockImplementation(async () => ({
      items: [
        { id: "g2", type: "file.renamed", at: at(8), by: "own@example.com", channel: "github", via, automated: true, from: "guide.md", to: "Field Guide.md" },
        { id: "g1", type: "version.published", at: at(7), by: "own@example.com", channel: "github", via, automated: true, version: "v3", origin: "upload" },
      ],
      next: null,
    }));
    await open();
    expect(rows()).toEqual([expect.stringContaining("renamed its file to Field Guide.md"), expect.stringContaining("uploaded a version")]);
    for (const row of [0, 1]) expect(how(row)).toBe(via);
    const feed = [...document.querySelectorAll("ul.activity-feed")].at(-1) as HTMLElement;
    expect(within(feed).getAllByRole("button", { name: "GitHub" })).toHaveLength(2);
    expect(within(feed).queryByRole("button", { name: "agent" })).toBeNull();
  });

  it("shows earlier activity on request, from where the last page ended", async () => {
    await open();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Show earlier activity" }));
    });
    expect(fetchActivity).toHaveBeenLastCalledWith("d", "c1");
    expect(rows()).toHaveLength(4);
    expect(how(3)).toBe("Done through CLI on mbp, not by a person in the browser");
    expect(screen.queryByRole("button", { name: "Show earlier activity" })).toBeNull();
  });

  it("shows a fork as the UTC day it was sent as, even west of Greenwich, where that day's midnight is the day before", async () => {
    const zone = process.env.TZ;
    process.env.TZ = "America/Los_Angeles";
    try {
      fetchActivity.mockImplementation(async () => ({ items: [{ id: "f1", type: "fork.created", at: "2026-10-29" }], next: null }));
      await open();
      expect(rows()).toEqual([expect.stringContaining("Someoneforked a version")]);
      expect(rows()[0]).toContain("29, 2026");
      expect(rows()[0]).not.toContain("28");
    } finally {
      if (zone === undefined) delete process.env.TZ;
      else process.env.TZ = zone;
    }
  });
});

describe("a dropped draft", () => {
  const DROPPED: ActivityItem = { id: "d1", type: "draft.dropped", at: at(7), by: "own@example.com", channel: "github", via: "GitHub, merged by @dana-k (1a2b3c4)", automated: true, pr: 7, merged: true, conn: "c1", login: "dana-k" };
  const synced = (conn: string) => ({ ...META, sync: { state: "synced", conn } }) as unknown as DocMeta;
  const feed = (items: ActivityItem[]) => fetchActivity.mockImplementation(async () => ({ items, next: null }));
  const link = () => screen.queryByRole("link", { name: "#7" });

  it("links its pull request when the repository is known and the connection is the one the document syncs through", async () => {
    feed([DROPPED]);
    await open(synced("c1"), true, { githubRepo: "ana-gh/notes", emailLower: "own@example.com" });
    expect(rows()[0]).toContain("dropped the draft when pull request #7 was merged by @dana-k");
    expect(link()?.getAttribute("href")).toBe("https://github.example/ana-gh/notes/pull/7");
  });

  const NAMED = /ana-gh|notes|github\.example|\/pull\//;
  const page = () => document.body.innerHTML;

  it("is text when the connection is another one, and the repository is named nowhere", async () => {
    feed([DROPPED]);
    await open(synced("c2"), true, { githubRepo: "ana-gh/notes", emailLower: "own@example.com" });
    expect(rows()[0]).toContain("pull request #7 was merged");
    expect(link()).toBeNull();
    expect(page()).not.toMatch(NAMED);
  });

  it("is text when the person's list lacks the root, so the viewer's own lookup finds no repository, and nobody is asked for GitHub's address", async () => {
    feed([DROPPED]);
    // The marker names the repository, as a document's can; the person's folders hold no such root, as for a shared document.
    const meta = { ...META, sync: { state: "synced", conn: "c1", root: "hb", repo: "ana-gh/notes" } } as unknown as DocMeta;
    await open(meta, true, { githubRepo: repoOf(meta.sync, []), emailLower: "own@example.com" });
    expect(repoOf(meta.sync, [])).toBeNull();
    expect(rows()[0]).toContain("pull request #7 was merged");
    expect(link()).toBeNull();
    expect(page()).not.toMatch(NAMED);
    expect(github.available).not.toHaveBeenCalled();
  });

  it("makes no request for GitHub on a document with no such row", async () => {
    await open(synced("c1"), true, { githubRepo: "ana-gh/notes", emailLower: "own@example.com" });
    expect(github.available).not.toHaveBeenCalled();
  });
});
