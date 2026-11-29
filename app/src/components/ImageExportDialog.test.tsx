// SPDX-License-Identifier: Apache-2.0
// Download images: a document's artboards listed with their sizes, chosen, and downloaded in one go (SPEC §20).

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const downloadArtboards = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("../export/image", async (original) => ({ ...(await original<typeof import("../export/image")>()), downloadArtboards }));
vi.mock("../analytics", () => ({ logEvent: () => {} }));
vi.mock("./Toast", () => ({ useToast: () => ({ error: vi.fn() }) }));

import { ImageExportDialog } from "./ImageExportDialog";

const docWith = (body: string) => new DOMParser().parseFromString(`<!doctype html><html><body>${body}</body></html>`, "text/html");
const boards = docWith(`<section data-artboard="1080x1350" data-title="Card one"></section><section data-artboard="1200x628" data-title="Link post"></section><section id="notes"><p>Notes</p></section>`);

afterEach(() => vi.clearAllMocks());

describe("ImageExportDialog with artboards", () => {
  it("is Download images: every artboard chosen with its size, one button saying what it will make", async () => {
    render(<ImageExportDialog doc={boards} title="Spring launch" version="v3" user="pat@example.com" onClose={() => {}} />);
    expect(screen.getByRole("dialog", { name: "Download images" })).toBeTruthy();
    const card = screen.getByRole("checkbox", { name: "Card one" }) as HTMLInputElement;
    const link = screen.getByRole("checkbox", { name: "Link post" }) as HTMLInputElement;
    expect(card.checked && link.checked).toBe(true);
    expect(screen.getByText("1080 × 1350")).toBeTruthy();
    const go = screen.getByRole("button", { name: "Download 2 images as a .zip" });

    fireEvent.click(screen.getByRole("radio", { name: /Twice the size/ }));
    expect(screen.getByText("2160 × 2700")).toBeTruthy();
    fireEvent.click(link);
    fireEvent.click(screen.getByRole("button", { name: "Download 1 image" }));
    await waitFor(() => expect(downloadArtboards).toHaveBeenCalledTimes(1));
    const [chosen, opts] = downloadArtboards.mock.calls[0] as unknown as [{ title: string }[], { scale: number; name: string }];
    expect(chosen.map((a) => a.title)).toEqual(["Card one"]);
    expect(opts).toMatchObject({ scale: 2, name: "Spring launch" });
    expect(go).toBeTruthy();
  });

  it("with nothing chosen the button says so and does nothing", () => {
    render(<ImageExportDialog doc={boards} title="Spring launch" version="v3" user="" onClose={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Choose none" }));
    const go = screen.getByRole("button", { name: "Choose an artboard" }) as HTMLButtonElement;
    expect(go.disabled).toBe(true);
  });

  it("a document without artboards keeps Export an image, with no artboard controls", () => {
    render(<ImageExportDialog doc={docWith(`<section id="a"><p>x</p></section>`)} title="Notes" version="v1" user="" onClose={() => {}} />);
    expect(screen.getByRole("dialog", { name: "Export an image" })).toBeTruthy();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });
});
