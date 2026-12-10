// SPDX-License-Identifier: Apache-2.0
// A synced page asks once per opening where its relative links go, and only a signed-in reader of a marked document asks (SPEC §27).

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { syncedLinks } = vi.hoisted(() => ({ syncedLinks: vi.fn() }));
vi.mock("../github", async (importOriginal) => ({ ...(await importOriginal<typeof import("../github")>()), syncedLinks }));

import { asksSyncedLinks, carriesMarker, followsGitHubAnchors, forgetSyncedLinks, githubAnchorsOf, hrefsToAsk, useSyncedLinks } from "./useSyncedLinks";
import type { FrameMode } from "./frameMode";

const PAGE = "https://bikeshed.example/content/d1/v1/README.html";

/** A frame's page at `url`, holding `body`. */
function page(body: string, url = PAGE): Document {
  const doc = document.implementation.createHTMLDocument("page");
  doc.body.innerHTML = body;
  Object.defineProperty(doc, "URL", { configurable: true, value: url });
  return doc;
}

const BODY = `<a href="../policies/travel.md#costs">travel</a>
  <a href="../policies/travel.md#costs">travel, again</a>
  <a href="../elsewhere/x.md">elsewhere</a>
  <map><area href="../area.md" alt="area"></map>
  <a href="#costs">costs</a>
  <a href="https://example.com/x.md">out</a>
  <a href="//example.com/x.md">out</a>
  <a href="/docs/x.md">root</a>
  <a href="mailto:ana@example.com">mail</a>
  <a href=" javascript:alert(1)">no</a>
  <a href="">empty</a>
  <a href="${"x".repeat(2049)}">long</a>
  <a>none</a>`;

const ANSWER = { "../policies/travel.md#costs": "/d/travel-policy#costs", "../elsewhere/x.md": "https://github.com/acme/handbook/blob/main/docs/elsewhere/x.md" };

interface Props {
  enabled: boolean;
  account: string | null;
  version: string | null;
  doc: Document | null;
  epoch: number;
}

function mount(initial: Props) {
  return renderHook((p: Props) => useSyncedLinks({ ...p, docId: "d1" }), { initialProps: initial });
}

/** Let the answer arrive. */
const settle = () => act(async () => {
  await Promise.resolve();
  await Promise.resolve();
});

beforeEach(() => {
  forgetSyncedLinks();
  syncedLinks.mockReset();
  syncedLinks.mockResolvedValue({ ...ANSWER });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the hrefs a page asks about", () => {
  it("are its own relative links, each once, in the order it holds them", () => {
    expect(hrefsToAsk(page(BODY))).toEqual(["../policies/travel.md#costs", "../elsewhere/x.md", "../area.md"]);
  });

  it("are at most 200", () => {
    const many = Array.from({ length: 250 }, (_, i) => `<a href="p/${i}.md">${i}</a>`).join("");
    const asked = hrefsToAsk(page(many));
    expect(asked).toHaveLength(200);
    expect(asked[199]).toBe("p/199.md");
  });
});

describe("useSyncedLinks", () => {
  it("asks once per load about the page's relative links, and resolves each it was answered", async () => {
    const doc = page(BODY);
    const { result } = mount({ enabled: true, account: "u1", version: "v1", doc, epoch: 1 });
    expect(result.current).toBeUndefined();
    await settle();
    expect(syncedLinks.mock.calls).toEqual([["d1", "README.html", ["../policies/travel.md#costs", "../elsewhere/x.md", "../area.md"]]]);
    const resolve = result.current!;
    expect(resolve("../policies/travel.md#costs")).toBe("/d/travel-policy#costs");
    expect(resolve("../elsewhere/x.md")).toBe("https://github.com/acme/handbook/blob/main/docs/elsewhere/x.md");
    expect(resolve("../area.md")).toBeUndefined();
    expect(resolve("constructor")).toBeUndefined();
  });

  it("asks nothing while it is not enabled: an unconnected document, a signed-out reader, the editor (O2)", async () => {
    const doc = page(BODY);
    const { result, rerender } = mount({ enabled: false, account: "u1", version: "v1", doc, epoch: 1 });
    await settle();
    rerender({ enabled: false, account: "u1", version: "v1", doc, epoch: 2 });
    await settle();
    expect(syncedLinks).not.toHaveBeenCalled();
    expect(result.current).toBeUndefined();
    // Nor with no account, no frame or no link to ask about.
    mount({ enabled: true, account: null, version: "v1", doc, epoch: 1 });
    mount({ enabled: true, account: "u1", version: "v1", doc: null, epoch: 1 });
    mount({ enabled: true, account: "u1", version: "v1", doc: page(`<a href="#x">x</a><a href="https://example.com">y</a>`), epoch: 1 });
    mount({ enabled: true, account: "u1", version: "v1", doc: page(BODY, "about:blank"), epoch: 1 });
    await settle();
    expect(syncedLinks).not.toHaveBeenCalled();
  });

  it("keeps an answer by account, document, version and page, and asks again for a draft every load", async () => {
    const { result, rerender } = mount({ enabled: true, account: "u1", version: "v1", doc: page(BODY), epoch: 1 });
    await settle();
    // The same page loaded again: a new document, the answer kept.
    const again = page(BODY);
    rerender({ enabled: true, account: "u1", version: "v1", doc: again, epoch: 2 });
    await settle();
    expect(syncedLinks).toHaveBeenCalledTimes(1);
    expect(result.current?.("../elsewhere/x.md")).toBe(ANSWER["../elsewhere/x.md"]);
    // Another page of the version, another account, another version: each asks.
    rerender({ enabled: true, account: "u1", version: "v1", doc: page(BODY, "https://bikeshed.example/content/d1/v1/sub/page.html"), epoch: 3 });
    await settle();
    rerender({ enabled: true, account: "u2", version: "v1", doc: page(BODY), epoch: 4 });
    await settle();
    rerender({ enabled: true, account: "u2", version: "v2", doc: page(BODY, "https://bikeshed.example/content/d1/v2/README.html"), epoch: 5 });
    await settle();
    expect(syncedLinks.mock.calls.map((c) => c[1])).toEqual(["README.html", "sub/page.html", "README.html", "README.html"]);
    // A draft changes under its editors, so it is never kept.
    rerender({ enabled: true, account: "u2", version: null, doc: page(BODY, "https://bikeshed.example/draft/d1/README.html?r=6"), epoch: 6 });
    await settle();
    rerender({ enabled: true, account: "u2", version: null, doc: page(BODY, "https://bikeshed.example/draft/d1/README.html?r=7"), epoch: 7 });
    await settle();
    expect(syncedLinks).toHaveBeenCalledTimes(6);
  });

  it("keeps no failure, so the next load asks again", async () => {
    syncedLinks.mockRejectedValueOnce(new Error("offline"));
    const { result, rerender } = mount({ enabled: true, account: "u1", version: "v1", doc: page(BODY), epoch: 1 });
    await settle();
    expect(result.current).toBeUndefined();
    rerender({ enabled: true, account: "u1", version: "v1", doc: page(BODY), epoch: 2 });
    await settle();
    expect(syncedLinks).toHaveBeenCalledTimes(2);
    expect(result.current?.("../policies/travel.md#costs")).toBe("/d/travel-policy#costs");
  });

  it("never lends one page's answer to the next", async () => {
    let answer!: (links: Record<string, string>) => void;
    syncedLinks.mockReturnValueOnce(new Promise((r) => (answer = r)));
    const first = page(BODY);
    const { result, rerender } = mount({ enabled: true, account: "u1", version: null, doc: first, epoch: 1 });
    const second = page(BODY, "https://bikeshed.example/draft/d1/README.html?r=2");
    syncedLinks.mockReturnValueOnce(new Promise(() => {}));
    rerender({ enabled: true, account: "u1", version: null, doc: second, epoch: 2 });
    await act(async () => answer({ ...ANSWER }));
    expect(result.current).toBeUndefined();
  });

  it("drops the answer as soon as the frame holds another page", async () => {
    const { result, rerender } = mount({ enabled: true, account: "u1", version: null, doc: page(BODY), epoch: 1 });
    await settle();
    expect(result.current).toBeDefined();
    syncedLinks.mockReturnValueOnce(new Promise(() => {}));
    rerender({ enabled: true, account: "u1", version: null, doc: page(BODY, "https://bikeshed.example/draft/d1/other.html?r=2"), epoch: 2 });
    expect(result.current).toBeUndefined();
  });
});

describe("who asks", () => {
  const READING: FrameMode = { kind: "reading", versionId: "v1", draft: false, sandboxed: true };
  const EDITING: FrameMode = { kind: "editing", baseVersion: "v1" };
  const MARKED = { root: "r", conn: "c" };

  it("is a signed-in reader of a document that carries a marker, while reading", () => {
    expect(asksSyncedLinks({ signedIn: true, sync: MARKED, mode: READING })).toBe(true);
    expect(asksSyncedLinks({ signedIn: false, sync: MARKED, mode: READING })).toBe(false);
    expect(asksSyncedLinks({ signedIn: true, sync: undefined, mode: READING })).toBe(false);
    expect(asksSyncedLinks({ signedIn: true, sync: { root: "r", conn: "" }, mode: READING })).toBe(false);
    expect(asksSyncedLinks({ signedIn: true, sync: MARKED, mode: EDITING })).toBe(false);
  });

  it("follows GitHub's anchors only in a synced Markdown document: GitHub serves an HTML file as source and slugs nothing in it", () => {
    expect(followsGitHubAnchors({ sync: MARKED, format: "markdown" })).toBe(true);
    expect(followsGitHubAnchors({ sync: MARKED, format: "html" })).toBe(false);
    expect(followsGitHubAnchors({ sync: undefined, format: "markdown" })).toBe(false);
    expect(followsGitHubAnchors({ sync: { conn: "" }, format: "markdown" })).toBe(false);
  });

  it("leaves it open while a synced document's format is still on its way, and decides at once for one that isn't synced", () => {
    // Its format comes with its version, which may arrive after the frame is measured: until then nobody can say.
    expect(githubAnchorsOf({ sync: MARKED, format: "html", formatSettled: false })).toBeNull();
    expect(githubAnchorsOf({ sync: MARKED, format: "markdown", formatSettled: true })).toBe(true);
    expect(githubAnchorsOf({ sync: MARKED, format: "html", formatSettled: true })).toBe(false);
    expect(githubAnchorsOf({ sync: undefined, format: "html", formatSettled: false })).toBe(false);
    expect(githubAnchorsOf({ sync: { conn: "" }, format: "markdown", formatSettled: false })).toBe(false);
  });

  it("reads a document as synced only while it carries a marker: a connection's id", () => {
    expect(carriesMarker(MARKED)).toBe(true);
    for (const sync of [undefined, null, { conn: "" }, { conn: 7 as unknown as string }]) expect(carriesMarker(sync), JSON.stringify(sync)).toBe(false);
  });
});

describe("DocViewer's wiring", () => {
  it("asks only as asksSyncedLinks says, and hands the answer to the annotation layer, which comes before the editor", () => {
    const source = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), "../pages/DocViewer.tsx"), "utf8");
    expect(source).toMatch(/useSyncedLinks\(\{\s*enabled: asksSyncedLinks\(\{ signedIn, sync: doc\.meta\?\.sync, mode \}\),/);
    // Only a document with a marker reads its links or its anchors as GitHub does (O2); the answer, when there is one, goes with them.
    expect(source).toMatch(/const synced = carriesMarker\(doc\.meta\?\.sync\);/);
    // GitHub's anchors in a synced Markdown document only, by the version's format, left open until that format is settled.
    expect(source).toMatch(/const githubAnchors = githubAnchorsOf\(\{ sync: doc\.meta\?\.sync, format: doc\.format, formatSettled: doc\.formatSettled \}\);/);
    expect(source).toMatch(/links: synced \? \{ resolve: syncedLinkTo, go: navigate, githubAnchors: githubAnchors === true \} : undefined,/);
    expect(source).toMatch(/useTarget\(\{[^}]*\n {4}githubAnchors,\n {2}\}\);/);
    const order = ["const syncedLinkTo = useSyncedLinks(", "const annotationLayer = useAnnotationLayer(", "const editor = useInlineEditor("].map((s) => source.indexOf(s));
    expect(order.every((at) => at > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
});
