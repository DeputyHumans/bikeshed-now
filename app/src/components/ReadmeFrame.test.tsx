// SPDX-License-Identifier: Apache-2.0
// A synced folder's README below its list: its current version framed with no script, and Add a README where it has none (SPEC §27).

import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { DocMeta, FolderMeta } from "../types";

vi.mock("../auth", () => ({ useAuth: () => ({ user: { uid: "u1" }, emailLower: "me@example.com", gate: "ready" }) }));
vi.mock("../firestore", () => ({
  getDoc: vi.fn(async () => ({ currentVersion: "v3" })),
  getVersion: vi.fn(async () => ({ versionId: "v3", entry: "index.html", format: "markdown" })),
  getPublicDoc: vi.fn(async () => null),
}));
vi.mock("../agent/choice", () => import("../agent/choiceStub"));
const { uploadDoc, renameFileOf } = vi.hoisted(() => ({
  uploadDoc: vi.fn(async () => ({ docId: "new-readme", versionId: "v1", title: "Plans", fileCount: 1, bytes: 8, format: "markdown" })),
  renameFileOf: vi.fn(async () => ({ fileName: "README.md" })),
}));
vi.mock("../upload", () => ({ uploadDoc }));
vi.mock("../folders", () => ({ renameFileOf }));

import { getDoc } from "../firestore";
import { READING_SANDBOX } from "../viewer/frameMode";
import { readmeOf } from "../workspace/sync";
import { FolderReadme } from "./ReadmeFrame";
import { ToastProvider } from "./Toast";

const ME = "me@example.com";
const MARK = { root: "plans", conn: "c1" };

function folder(overrides: Partial<FolderMeta> = {}): FolderMeta {
  return {
    folderId: "plans", name: "Plans", parentId: null, ancestors: [], depth: 0, ownerEmail: ME, members: [ME], viewers: [], editors: [], editorMembers: [ME],
    sync: { ...MARK, isRoot: true, state: "connected", repo: "acme/handbook", branch: "main", path: "docs" },
    readme: "r1",
    ...overrides,
  } as unknown as FolderMeta;
}

function doc(overrides: Partial<DocMeta> = {}): DocMeta {
  return {
    docId: "r1", title: "Plans", slug: "plans", ownerUid: "u1", ownerEmail: ME, currentVersion: "v3", viewers: [], editors: [], members: [ME],
    folderId: "plans", fileName: "README.md", sync: { ...MARK, state: "synced", version: "v3" },
    createdAt: null as never, updatedAt: null as never,
    ...overrides,
  } as DocMeta;
}

function mount(f: FolderMeta, docs: DocMeta[], editor = false) {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <FolderReadme folder={f} docs={docs} editor={editor} />
      </ToastProvider>
    </MemoryRouter>,
  );
}

const frame = () => document.querySelector("iframe");
const add = () => screen.queryByRole("button", { name: "Add a README" });
/** jsdom never loads a frame's `src`, so its page is written here to stand in for the README that would have loaded. */
function fill(html: string): Document {
  const inner = frame()!.contentDocument!;
  inner.open();
  inner.write(`<!doctype html><html><head></head><body>${html}</body></html>`);
  inner.close();
  return inner;
}
/** A file's text, read as the browser reads it: jsdom's File has no `text()`. */
const textOf = (file: File) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.readAsText(file);
  });

beforeEach(() => {
  vi.mocked(getDoc).mockClear();
  uploadDoc.mockClear();
  renameFileOf.mockClear();
});
afterEach(() => cleanup());

describe("the README frame", () => {
  it("frames the README's current version under the reading sandbox, from the head's page", async () => {
    mount(folder(), [doc()]);
    await waitFor(() => expect(frame()).not.toBeNull());
    expect(frame()!.getAttribute("sandbox")).toBe(READING_SANDBOX);
    expect(frame()!.getAttribute("sandbox")).not.toContain("allow-scripts");
    expect(frame()!.getAttribute("src")).toBe("/content/r1/v3/index.html");
    expect(vi.mocked(getDoc)).toHaveBeenCalledWith("r1");
    expect(screen.getByRole("link", { name: "README.md" }).getAttribute("href")).toBe("/d/r1");
    expect(add()).toBeNull();
  });

  it("follows the page's height up to 80% of the viewport, and opens its links beside it", async () => {
    mount(folder(), [doc()]);
    await waitFor(() => expect(frame()).not.toBeNull());
    const inner = fill(`<h1>Plans</h1><p><a id="out" href="https://example.com/guide">Guide</a></p>`);
    Object.defineProperty(inner.documentElement, "scrollHeight", { configurable: true, get: () => 640 });
    act(() => {
      fireEvent.load(frame()!);
    });
    expect(frame()!.style.height).toBe("640px");
    expect(frame()!.style.maxHeight).toBe("80vh");
    const link = inner.getElementById("out")!;
    expect([link.getAttribute("target"), link.getAttribute("rel"), link.getAttribute("href")]).toEqual(["_blank", "noopener noreferrer", "https://example.com/guide"]);
  });

  it("shows nothing for a stale pointer: another folder's document, one in the Trash, one renamed away, one not in the list", async () => {
    for (const docs of [
      [doc({ folderId: "elsewhere" })],
      [doc({ trashed: { at: null, by: "u1" } as never })],
      [doc({ fileName: "guide.md" })],
      [doc({ docId: "other" })],
    ]) {
      mount(folder(), docs);
      await act(async () => {});
      expect(frame()).toBeNull();
      cleanup();
    }
    expect(vi.mocked(getDoc)).not.toHaveBeenCalled();
  });

  it("shows nothing in a folder outside a connected tree, whatever its record still points at (O2)", async () => {
    mount(folder({ sync: undefined }), [doc({ sync: undefined })], true);
    await act(async () => {});
    expect(frame()).toBeNull();
    expect(add()).toBeNull();
    expect(screen.queryByText("This folder has no README.")).toBeNull();
  });
});

describe("readmeOf", () => {
  it("is the pointed document only when it is at home in that folder, live, and named a README", () => {
    const f = folder();
    expect(readmeOf(f, doc())?.docId).toBe("r1");
    expect(readmeOf(f, doc({ fileName: "readme.markdown" }))?.docId).toBe("r1");
    expect(readmeOf(f, null)).toBeNull();
    expect(readmeOf(f, doc({ docId: "r2" }))).toBeNull();
    expect(readmeOf(f, doc({ folderId: "elsewhere" }))).toBeNull();
    expect(readmeOf(f, doc({ trashed: { at: null, by: "u1" } as never }))).toBeNull();
    expect(readmeOf(f, doc({ unpublished: { template: "t" } }))).toBeNull();
    expect(readmeOf(f, doc({ expiresAt: 1 }))).toBeNull();
    expect(readmeOf(f, doc({ fileName: "README.txt" }))).toBeNull();
    expect(readmeOf(f, doc({ fileName: undefined }))).toBeNull();
    expect(readmeOf(f, doc({ kind: "template" }))).toBeNull();
    expect(readmeOf(f, doc({ sync: { root: "other", conn: "c1" } as never }))).toBeNull();
    expect(readmeOf(folder({ readme: undefined }), doc())).toBeNull();
    expect(readmeOf(folder({ sync: undefined }), doc())).toBeNull();
  });
});

describe("Add a README", () => {
  it("shows only to the folder's editors when there's none, uploads README.md, then sets its file name", async () => {
    mount(folder({ readme: undefined }), [doc({ docId: "plan", title: "Plan", fileName: "plan.md" })], false);
    await act(async () => {});
    expect(add()).toBeNull();
    expect(screen.queryByText("This folder has no README.")).toBeNull();
    cleanup();

    let landed: (() => void) | null = null;
    uploadDoc.mockImplementationOnce(() => new Promise((resolve) => (landed = () => resolve({ docId: "new-readme", versionId: "v1", title: "Plans", fileCount: 1, bytes: 8, format: "markdown" }))));
    mount(folder({ readme: undefined }), [doc({ docId: "plan", title: "Plan", fileName: "plan.md" })], true);
    expect(screen.getByText("This folder has no README.")).toBeTruthy();
    fireEvent.click(add()!);
    expect(uploadDoc).toHaveBeenCalledTimes(1);
    const [file, opts] = uploadDoc.mock.calls[0] as unknown as [File, { title: string; folderId: string }];
    expect(file.name).toBe("README.md");
    expect(await textOf(file)).toBe("# Plans\n");
    expect(opts).toMatchObject({ title: "Plans", folderId: "plans" });
    expect(renameFileOf).not.toHaveBeenCalled();
    expect((add() as HTMLButtonElement).disabled).toBe(true);
    await act(async () => landed!());
    await waitFor(() => expect(renameFileOf).toHaveBeenCalledWith("new-readme", "README.md"));
  });

  it("is not offered when a stale pointer hides nothing new: a README already at home there, which the next pass points at", async () => {
    mount(folder({ readme: undefined }), [doc()], true);
    await act(async () => {});
    expect(add()).toBeNull();
    expect(frame()).toBeNull();
  });

  it("is not offered in a Templates or Design systems folder", async () => {
    mount(folder({ readme: undefined, kind: "template" }), [], true);
    await act(async () => {});
    expect(add()).toBeNull();
  });

  it("says what went wrong when the upload is refused, and offers it again", async () => {
    uploadDoc.mockRejectedValueOnce(new Error("You cannot upload to that folder."));
    mount(folder({ readme: undefined }), [], true);
    fireEvent.click(add()!);
    expect(await screen.findByText("You cannot upload to that folder.")).toBeTruthy();
    expect(renameFileOf).not.toHaveBeenCalled();
    await waitFor(() => expect((add() as HTMLButtonElement).disabled).toBe(false));
  });
});
