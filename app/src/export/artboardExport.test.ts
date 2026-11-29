// SPDX-License-Identifier: Apache-2.0
// An artboard downloads at its own size, one as a PNG and several as one zip (SPEC §20).

import { afterEach, describe, expect, it, vi } from "vitest";

const toPng = vi.hoisted(() => vi.fn(async () => "data:image/png;base64,iVBORw0KGgo="));
vi.mock("html-to-image", () => ({ toPng, toCanvas: vi.fn() }));
vi.mock("./cleanImage", () => ({ withCleanImageNode: (node: HTMLElement, fn: (n: HTMLElement) => unknown) => fn(node) }));
vi.mock("../viewer/capture", () => ({ embedFontCss: async () => "", inlineSvgStyles: () => {} }));

import { artboardPng, downloadArtboards } from "./image";
import { scanArtboards } from "../viewer/artboards";

const doc = () =>
  new DOMParser().parseFromString(
    `<!doctype html><html><body><section data-artboard="1080x1350" data-title="Card one"></section><section data-artboard="1200x628" data-title="Link post"></section></body></html>`,
    "text/html",
  );

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("artboard images", () => {
  it("render at exactly the declared size times the scale, whatever the window shows it at", async () => {
    const [card] = scanArtboards(doc());
    const bytes = await artboardPng(card, { scale: 2 });
    expect([...bytes.slice(0, 4)]).toEqual([137, 80, 78, 71]);
    const opts = (toPng.mock.calls[0] as unknown[])[1] as Record<string, unknown>;
    expect(opts).toMatchObject({ width: 1080, height: 1350, canvasWidth: 1080, canvasHeight: 1350, pixelRatio: 2 });
    expect(opts.style).toMatchObject({ width: "1080px", height: "1350px", maxWidth: "none", transform: "none", margin: "0" });
  });

  it("one downloads as its PNG; several as one stored zip named for the document, each image named for itself", async () => {
    const saved: { type: string; name: string; blob: Blob }[] = [];
    let blob: Blob | null = null;
    vi.stubGlobal("URL", { createObjectURL: (b: Blob) => ((blob = b), "blob:x"), revokeObjectURL: () => {} });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      saved.push({ type: blob!.type, name: this.download, blob: blob! });
    });
    const boards = scanArtboards(doc());
    const seen: number[] = [];
    await downloadArtboards([boards[0]], { scale: 1, name: "Spring launch" });
    await downloadArtboards(boards, { scale: 1, name: "Spring launch", onProgress: (done) => seen.push(done) });
    expect(saved.map((s) => [s.type, s.name])).toEqual([
      ["image/png", "01-Card-one-1080x1350.png"],
      ["application/zip", "Spring-launch-images.zip"],
    ]);
    expect(seen).toEqual([1, 2]);
    const bytes = await new Promise<Uint8Array>((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(new Uint8Array(r.result as ArrayBuffer));
      r.readAsArrayBuffer(saved[1].blob);
    });
    const zip = new TextDecoder("latin1").decode(bytes);
    expect(zip).toContain("01-Card-one-1080x1350.png");
    expect(zip).toContain("02-Link-post-1200x628.png");
  });
});
