// SPDX-License-Identifier: Apache-2.0
// A document's details tell a member its whole story and a reader without the record only its length and date (SPEC §4, §17).

import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { originOfVersion } from "../provenance";
import { ToastProvider } from "./Toast";
import type { DocMeta, DocVersion, PublicDoc } from "../types";

vi.mock("../firebase", () => ({ auth: {}, db: {}, rtdb: null }));
const github = vi.hoisted(() => ({ available: vi.fn() }));
vi.mock("../github", async (importOriginal) => ({ ...(await importOriginal<typeof import("../github")>()), githubAvailability: github.available }));

import { DetailsPanel } from "./DetailsPanel";

const ts = (iso: string) => ({ toDate: () => new Date(iso), toMillis: () => Date.parse(iso) }) as never;
const META = {
  docId: "plan",
  title: "Plan",
  ownerEmail: "ana@example.com",
  currentVersion: "v2",
  createdAt: ts("2026-10-01T09:00:00Z"),
  updatedAt: ts("2026-10-29T12:00:00Z"),
  latest: { version: "v2", at: ts("2026-10-28T12:00:00Z"), byEmail: "ana@example.com", channel: "app", via: "“Claude” (connected app)", origin: "edit", words: 2380 },
  draft: { updatedAt: ts("2026-10-29T10:00:00Z"), updatedByEmail: "bo@example.com" },
} as unknown as DocMeta;
const VERSIONS = [
  { versionId: "v1", publishedAt: ts("2026-10-01T09:00:00Z"), publishedByEmail: "ana@example.com", publishedBy: { channel: "web" }, publishedVia: "upload", words: 300 },
  { versionId: "v2", publishedAt: ts("2026-10-28T12:00:00Z"), publishedByEmail: "ana@example.com", publishedBy: { channel: "app", via: "“Claude” (connected app)" }, origin: "edit", words: 2380 },
] as unknown as DocVersion[];

function open(props: Partial<Parameters<typeof DetailsPanel>[0]>) {
  render(
    <ToastProvider>
      <MemoryRouter>
        <DetailsPanel title="Plan" docId="plan" meta={null} publicDoc={null} versions={[]} viewing="v2" words={undefined} slides={0} showDraft={false} onClose={() => {}} {...props} />
      </MemoryRouter>
    </ToastProvider>,
  );
  return screen.getByRole("dialog");
}

describe("a document's details", () => {
  it("tell a member how long it is, when it was made and updated, by whom and through what, and every version", () => {
    const dialog = open({ meta: META, versions: VERSIONS, words: 2380, showDraft: true });
    expect(dialog.textContent).toContain("10 min read · 2,380 words");
    // By name, the address under the pointer (ADR 0040).
    expect(dialog.textContent).toContain("by Ana");
    expect(dialog.textContent).not.toContain("@example.com");
    expect(dialog.querySelector(".person")?.getAttribute("title")).toBe("ana@example.com");
    const chips = within(dialog).getAllByRole("button", { name: "agent" });
    expect(chips.length).toBeGreaterThan(0);
    for (const chip of chips) expect(chip.getAttribute("title")).toContain("“Claude” (connected app)");
    expect(dialog.textContent).not.toContain("connected app");
    expect(dialog.textContent).toContain("Changes saved");
    const rows = [...dialog.querySelectorAll(".details-versions li")].map((li) => li.textContent);
    expect(rows[0]).toMatch(/^v2 · current.*published from the editor.*agent/);
    expect(rows[1]).toMatch(/^v1.*uploaded by Ana/);
    expect(rows[1]).not.toContain("agent");
  });

  it("say GitHub, never agent, for a version a sync pass brought in, with GitHub's own words as the title", () => {
    const via = "GitHub, pushed by @dana-k (1a2b3c4)";
    const fromGithub = { ...META, latest: { ...META.latest, channel: "github", via, origin: "upload" } } as unknown as DocMeta;
    const versions = [VERSIONS[0], { ...VERSIONS[1], publishedBy: { channel: "github", via }, origin: "upload" }] as unknown as DocVersion[];
    const dialog = open({ meta: fromGithub, versions });
    const chips = within(dialog).getAllByRole("button", { name: "GitHub" });
    expect(chips).toHaveLength(2);
    for (const chip of chips) expect(chip.getAttribute("title")).toBe(via);
    expect(within(dialog).queryByRole("button", { name: "agent" })).toBeNull();
  });

  it("say when the current version was published, falling back as the card does for a document not summarized yet", () => {
    const unsummarized = { ...META, latest: undefined } as unknown as DocMeta;
    const dialog = open({ meta: unsummarized, versions: VERSIONS });
    expect(within(dialog).getByText("Updated").nextElementSibling?.textContent).not.toBe("…");
  });

  it("say nothing of who published from a summary that is of an older version", () => {
    const behind = { ...META, latest: { ...META.latest, version: "v1" } } as unknown as DocMeta;
    const dialog = open({ meta: behind, versions: VERSIONS });
    expect(within(dialog).getByText("Updated").nextElementSibling?.textContent).not.toMatch(/\(v1\)/);
  });

  it("keep an unpublished draft to the document's editors", () => {
    expect(open({ meta: META, versions: VERSIONS, showDraft: false }).textContent).not.toContain("Changes saved");
  });

  it("tell a reader without the record its length and date and nobody's name", () => {
    // POST /unlock's answer, as JSON carries it: the time in epoch milliseconds.
    const publicDoc = { currentVersion: "v2", words: 476, updatedAt: Date.parse("2026-10-28T12:00:00Z") } as unknown as PublicDoc;
    const dialog = open({ publicDoc, words: 476 });
    expect(dialog.textContent).toContain("2 min read · 476 words");
    expect(within(dialog).getByText("Updated").nextElementSibling?.textContent, "the date the answer carries").toMatch(/2026/);
    expect(dialog.textContent).not.toMatch(/@|via|Created|Versions/);
  });

  it("read an older version's arrival from the field it was stored in, a duplicate as the fork it was", () => {
    const older = [
      { versionId: "v1", publishedAt: ts("2026-09-01T09:00:00Z"), publishedByEmail: "ana@example.com", publishedVia: "duplicate" },
      { versionId: "v2", publishedAt: ts("2026-09-02T09:00:00Z"), publishedByEmail: "ana@example.com", publishedVia: "editor" },
    ] as unknown as DocVersion[];
    const rows = [...open({ meta: META, versions: older }).querySelectorAll(".details-versions li")].map((li) => li.textContent);
    expect(rows[0]).toContain("published from the editor");
    expect(rows[1]).toContain("made as a fork");
  });

  it("read how a version arrived exactly as the server does (origin-vectors.json)", () => {
    const file = join(__dirname, "..", "..", "..", "functions", "test", "fixtures", "origin-vectors.json");
    const { cases } = JSON.parse(readFileSync(file, "utf8")) as { cases: Array<{ name: string; version: Record<string, unknown>; origin: string | null }> };
    expect(cases.length).toBeGreaterThan(5);
    for (const c of cases) expect(originOfVersion(c.version), c.name).toBe(c.origin);
  });

  it("say a deck's slides, and an uncounted document as such", () => {
    expect(open({ slides: 12 }).textContent).toContain("Not counted yet · 12 slides");
  });
});

describe("templates in a document's details (SPEC §26)", () => {
  it("tell a template's owner how many times it was used, as a number", () => {
    expect(open({ meta: META, uses: 3 }).textContent).toContain("UsedUsed 3 times");
  });

  it("say what it was made from, linked while it can still be read, and its title alone once it cannot", () => {
    const dialog = open({ meta: META, madeFrom: { id: "template-invoice", title: "Invoice", readable: true } });
    expect(within(dialog).getByRole("link", { name: "Invoice" }).getAttribute("href")).toBe("/d/template-invoice");
  });

  it("keep a gone template's title, with no link", () => {
    const dialog = open({ meta: META, madeFrom: { id: "gone", title: "Old invoice", readable: false } });
    expect(dialog.textContent).toContain("Made fromOld invoice");
    expect(within(dialog).queryByRole("link", { name: "Old invoice" })).toBeNull();
  });

  it("say which design it wears and why", () => {
    expect(open({ meta: META, design: { title: "Acme", reason: "folder", available: true } }).textContent).toContain(
      "DesignAcme · its folder's design when it was made",
    );
  });

  it("say none of it to anybody else", () => {
    const text = open({ meta: META }).textContent ?? "";
    expect(text).not.toMatch(/Made from|Used|Design/);
  });
});

describe("a version that came from GitHub", () => {
  const SHA = "1a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d";
  const FROM_GITHUB = [
    VERSIONS[0],
    { versionId: "v2", publishedAt: ts("2026-10-28T12:00:00Z"), publishedByEmail: "ana@example.com", publishedBy: { channel: "github", via: "GitHub, pushed by @dana (1a2b3c4)" }, origin: "upload", github: { commit: SHA } },
  ] as unknown as DocVersion[];
  beforeEach(() => github.available.mockReset());
  const rows = (dialog: HTMLElement) => [...dialog.querySelectorAll(".details-versions li")].map((li) => li.textContent);

  it("History links a version that names a commit to it on GitHub, and shows the commit short where the repository isn't known", async () => {
    github.available.mockResolvedValue({ available: true, web: "https://git.test" });
    const dialog = open({ meta: META, versions: FROM_GITHUB, githubRepo: "acme/handbook" });
    const link = await within(dialog).findByRole("link", { name: "1a2b3c4" });
    expect(link.getAttribute("href")).toBe(`https://git.test/acme/handbook/commit/${SHA}`);
    expect(rows(dialog)[0]).toContain("GitHub");
    // The other version names none.
    expect(within(dialog).getAllByRole("link", { name: /^1a2b3c4$/ })).toHaveLength(1);
  });

  it("shows the commit short, with no link, where the repository isn't known or the address can't be had", async () => {
    github.available.mockResolvedValue({ available: true, web: "https://git.test" });
    const unknown = open({ meta: META, versions: FROM_GITHUB, githubRepo: null });
    expect(within(unknown).queryByRole("link", { name: "1a2b3c4" })).toBeNull();
    expect(rows(unknown)[0]).toContain("1a2b3c4");
    expect(rows(unknown)[0]).not.toContain(SHA);
    expect(github.available).not.toHaveBeenCalled();
  });

  it("a version records the connection it was sent through, and History doesn't link its commit to another repository after the document moves to that repository's mapping", async () => {
    github.available.mockResolvedValue({ available: true, web: "https://git.test" });
    const [HERE, THERE] = ["1".repeat(64), "2".repeat(64)];
    const [LEGACY, OTHER] = ["0f1e2d3c4b5a69788796a5b4c3d2e1f00f1e2d3c", "9a8b7c6d5e4f30211203f4e5d6c7b8a99a8b7c6d"];
    // v1 was named before versions kept their connection; v2 went through another repository's connection, before the document moved
    // into this one's mapping; v3 came through the connection it syncs through now.
    const versions = [
      { ...VERSIONS[0], github: { commit: LEGACY } },
      { ...VERSIONS[1], github: { commit: OTHER, conn: THERE } },
      { ...FROM_GITHUB[1], versionId: "v3", github: { commit: SHA, conn: HERE } },
    ] as unknown as DocVersion[];
    const dialog = open({ meta: { ...META, currentVersion: "v3", sync: { root: "site", conn: HERE } } as unknown as DocMeta, versions, githubRepo: "acme/site" });
    expect((await within(dialog).findByRole("link", { name: "1a2b3c4" })).getAttribute("href")).toBe(`https://git.test/acme/site/commit/${SHA}`);
    expect(within(dialog).getByRole("link", { name: "0f1e2d3" }).getAttribute("href")).toBe(`https://git.test/acme/site/commit/${LEGACY}`);
    expect(within(dialog).queryByRole("link", { name: "9a8b7c6" })).toBeNull();
    expect(rows(dialog).find((r) => r?.startsWith("v2"))).toContain("9a8b7c6");
  });

  it("shows a commit from the connection the document syncs through as text where the person's list doesn't hold the document's root, and asks nothing", () => {
    github.available.mockClear();
    const HERE = "1".repeat(64);
    const versions = [VERSIONS[0], { ...FROM_GITHUB[1], github: { commit: SHA, conn: HERE } }] as unknown as DocVersion[];
    const dialog = open({ meta: { ...META, sync: { root: "site", conn: HERE } } as unknown as DocMeta, versions, githubRepo: null });
    expect(within(dialog).queryByRole("link", { name: "1a2b3c4" })).toBeNull();
    expect(rows(dialog)[0]).toContain("1a2b3c4");
    expect(github.available).not.toHaveBeenCalled();
  });

  it("asks for GitHub's address only for a version that names a commit", () => {
    github.available.mockClear();
    open({ meta: META, versions: VERSIONS, githubRepo: "acme/handbook" });
    expect(github.available).not.toHaveBeenCalled();
  });
});
