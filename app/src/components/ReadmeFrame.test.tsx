// SPDX-License-Identifier: Apache-2.0
// A synced folder's README below its list: its current version framed with no script, and Add a README where it has none (SPEC §27).

import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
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
// Where a synced page's links go, as the server answers `POST /github {op: "links"}` (viewer/useSyncedLinks.ts).
const { syncedLinks } = vi.hoisted(() => ({ syncedLinks: vi.fn(async (_docId: string, _entry: string, _hrefs: string[]) => ({}) as Record<string, string>) }));
vi.mock("../github", async (importOriginal) => ({ ...(await importOriginal<typeof import("../github")>()), syncedLinks }));

import { LINK_ATTR } from "../brand/dom";
import { getDoc, getVersion } from "../firestore";
import { READING_SANDBOX } from "../viewer/frameMode";
import { authorHref } from "../viewer/outboundLinks";
import { forgetSyncedLinks } from "../viewer/useSyncedLinks";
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

/** Where the app is, as the router has it. */
function Where() {
  const at = useLocation();
  return <p data-testid="where">{`${at.pathname}${at.hash}`}</p>;
}

function mount(f: FolderMeta, docs: DocMeta[], editor = false) {
  return render(
    <MemoryRouter initialEntries={["/folder/plans"]}>
      <ToastProvider>
        <Routes>
          <Route path="/folder/:id" element={<FolderReadme folder={f} docs={docs} editor={editor} />} />
          <Route path="*" element={null} />
        </Routes>
        <Where />
      </ToastProvider>
    </MemoryRouter>,
  );
}
const where = () => screen.getByTestId("where").textContent;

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

/** The README's page as the frame would load it: at its content address, so its links are asked about from there. */
function loadPage(html: string, { deaf = false } = {}): Document {
  const inner = fill(html);
  Object.defineProperty(inner, "URL", { configurable: true, value: `${window.location.origin}/content/r1/v3/index.html` });
  if (deaf) {
    // WebKit, in a frame sandboxed without scripts: every listener the parent adds is accepted and never called (viewer/frameWatch.ts).
    const never = () => {};
    Object.defineProperty(inner, "addEventListener", { configurable: true, value: never });
    Object.defineProperty(inner.defaultView!, "addEventListener", { configurable: true, value: never });
  }
  act(() => {
    fireEvent.load(frame()!);
  });
  return inner;
}
const click = (el: Element) => act(() => {
  el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
});

const LINKED = `<h1>Plans</h1><p><a id="travel" href="./travel.md#costs">Travel</a> <a id="gh" href="../elsewhere/x.md">Elsewhere</a></p><h2 id="toc-target">Contents</h2><p><a id="toc" href="#whats-new">What's new</a></p><h2>What's new?</h2>`;
const ANSWER = { "./travel.md#costs": "/d/travel#costs", "../elsewhere/x.md": "https://github.com/acme/handbook/blob/main/elsewhere/x.md" };

beforeEach(() => {
  vi.mocked(getDoc).mockReset();
  vi.mocked(getDoc).mockImplementation(async () => ({ currentVersion: "v3" }) as never);
  vi.mocked(getVersion).mockReset();
  vi.mocked(getVersion).mockImplementation(async () => ({ versionId: "v3", entry: "index.html", format: "markdown" }) as never);
  uploadDoc.mockClear();
  renameFileOf.mockClear();
  syncedLinks.mockReset();
  syncedLinks.mockResolvedValue(ANSWER);
  forgetSyncedLinks();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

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

  it("follows the page's height up to 80% of the viewport, and opens a link out of it beside it", async () => {
    const opened = vi.fn();
    vi.stubGlobal("open", opened);
    mount(folder(), [doc()]);
    await waitFor(() => expect(frame()).not.toBeNull());
    const inner = fill(`<h1>Plans</h1><p><a id="out" href="https://example.com/guide">Guide</a></p>`);
    Object.defineProperty(inner.documentElement, "scrollHeight", { configurable: true, get: () => 640 });
    act(() => {
      fireEvent.load(frame()!);
    });
    expect(frame()!.style.height).toBe("640px");
    expect(frame()!.style.maxHeight).toBe("80vh");
    click(inner.getElementById("out")!);
    expect(opened).toHaveBeenCalledWith("https://example.com/guide", "_blank", "noopener,noreferrer");
    expect(where()).toBe("/folder/plans");
  });

  it("follows its page's height on every load, getting shorter too, still capped at 80vh", async () => {
    mount(folder(), [doc()]);
    await waitFor(() => expect(frame()).not.toBeNull());
    const inner = fill(`<h1>Plans</h1>`);
    // As browsers measure a page in a frame: never less than the frame's own height (CSSOM `scrollHeight`).
    let content = 640;
    // The frame's own height is its inline one, or the stylesheet's 240px without one.
    const own = () => (frame()!.style.height === "" ? 240 : parseFloat(frame()!.style.height));
    Object.defineProperty(inner.documentElement, "scrollHeight", { configurable: true, get: () => Math.max(content, own()) });
    act(() => {
      fireEvent.load(frame()!);
    });
    expect(frame()!.style.height).toBe("640px");
    content = 200;
    act(() => {
      fireEvent.load(frame()!);
    });
    expect(frame()!.style.height).toBe("200px");
    expect(frame()!.style.maxHeight).toBe("80vh");
  });

  it("never frames a mixed address: a pointer that moves to another document shows nothing until that document's own head is read", async () => {
    let release: (() => void) | null = null;
    vi.mocked(getDoc).mockImplementation(async (id: string) => {
      if (id === "r2") await new Promise<void>((resolve) => (release = resolve));
      return { currentVersion: id === "r2" ? "v7" : "v3" } as never;
    });
    vi.mocked(getVersion).mockImplementation(async (_id: string, v: string) => ({ versionId: v, entry: v === "v7" ? "page.html" : "index.html", format: "markdown" }) as never);
    const docs = [doc(), doc({ docId: "r2", currentVersion: "v7" })];
    const seen: string[] = [];
    const watch = new MutationObserver(() => {
      const src = frame()?.getAttribute("src");
      if (src && !seen.includes(src)) seen.push(src);
    });
    watch.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["src"] });
    const view = render(
      <MemoryRouter>
        <ToastProvider>
          <FolderReadme folder={folder()} docs={docs} editor={false} />
        </ToastProvider>
      </MemoryRouter>,
    );
    await waitFor(() => expect(frame()?.getAttribute("src")).toBe("/content/r1/v3/index.html"));
    view.rerender(
      <MemoryRouter>
        <ToastProvider>
          <FolderReadme folder={folder({ readme: "r2" })} docs={docs} editor={false} />
        </ToastProvider>
      </MemoryRouter>,
    );
    await act(async () => {});
    expect(frame()).toBeNull();
    await act(async () => release!());
    await waitFor(() => expect(frame()?.getAttribute("src")).toBe("/content/r2/v7/page.html"));
    await act(async () => {});
    watch.disconnect();
    expect(seen).toEqual(["/content/r1/v3/index.html", "/content/r2/v7/page.html"]);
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

describe("the README's links, as the viewer's", () => {
  it("asks where its relative links go, follows one to another synced page in the app, and opens a GitHub link beside it", async () => {
    const opened = vi.fn();
    vi.stubGlobal("open", opened);
    mount(folder(), [doc()]);
    await waitFor(() => expect(frame()).not.toBeNull());
    const page = loadPage(LINKED);
    await waitFor(() => expect(syncedLinks).toHaveBeenCalledWith("r1", "index.html", ["./travel.md#costs", "../elsewhere/x.md"]));
    await act(async () => {});
    click(page.getElementById("gh")!);
    expect(opened).toHaveBeenCalledWith("https://github.com/acme/handbook/blob/main/elsewhere/x.md", "_blank", "noopener,noreferrer");
    expect(where()).toBe("/folder/plans");
    click(page.getElementById("travel")!);
    expect(where()).toBe("/d/travel#costs");
    expect(opened).toHaveBeenCalledTimes(1);
  });

  it("scrolls to a GitHub anchor inside the frame, leaving the app where it is", async () => {
    mount(folder(), [doc()]);
    await waitFor(() => expect(frame()).not.toBeNull());
    const page = loadPage(LINKED);
    const heading = [...page.querySelectorAll("h2")].find((h) => h.textContent === "What's new?")!;
    const scrolled = vi.fn();
    Object.defineProperty(heading, "scrollIntoView", { configurable: true, value: scrolled });
    click(page.getElementById("toc")!);
    expect(scrolled).toHaveBeenCalledTimes(1);
    expect(where()).toBe("/folder/plans");
  });

  it("follows no GitHub anchor in a README that isn't Markdown", async () => {
    vi.mocked(getVersion).mockResolvedValueOnce({ versionId: "v3", entry: "index.html", format: "html" } as never);
    mount(folder(), [doc()]);
    await waitFor(() => expect(frame()).not.toBeNull());
    const page = loadPage(LINKED);
    const heading = [...page.querySelectorAll("h2")].find((h) => h.textContent === "What's new?")!;
    const scrolled = vi.fn();
    Object.defineProperty(heading, "scrollIntoView", { configurable: true, value: scrolled });
    click(page.getElementById("toc")!);
    expect(scrolled).not.toHaveBeenCalled();
  });

  it("where the frame hears no clicks, gives each link where it goes and opens it beside, keeping the author's href to put back", async () => {
    mount(folder(), [doc()]);
    await waitFor(() => expect(frame()).not.toBeNull());
    const page = loadPage(LINKED, { deaf: true });
    const travel = page.getElementById("travel")!;
    await waitFor(() => expect(travel.getAttribute("href")).toBe(`${window.location.origin}/d/travel#costs`));
    expect([travel.getAttribute("target"), travel.getAttribute("rel")]).toEqual(["_blank", "noopener noreferrer"]);
    const gh = page.getElementById("gh")!;
    expect([gh.getAttribute("href"), gh.getAttribute("target")]).toEqual(["https://github.com/acme/handbook/blob/main/elsewhere/x.md", "_blank"]);
    // Saved as the viewer saves it, so what the author wrote is what restoreLinks puts back.
    for (const [el, href] of [[travel, "./travel.md#costs"], [gh, "../elsewhere/x.md"]] as const) {
      expect(el.hasAttribute(LINK_ATTR)).toBe(true);
      expect(authorHref(el)).toBe(href);
    }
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

  it("keeps the document when it can't be named README.md, and says so in the server's words", async () => {
    renameFileOf.mockRejectedValueOnce(new Error("Another document here is named README.md."));
    mount(folder({ readme: undefined }), [], true);
    fireEvent.click(add()!);
    expect(await screen.findByText("Added the README, but couldn't name it README.md: Another document here is named README.md.")).toBeTruthy();
    expect(renameFileOf).toHaveBeenCalledWith("new-readme", "README.md");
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
