// SPDX-License-Identifier: Apache-2.0
// The Trash page: this account's trashed items, where each came from, Restore, and Delete forever where email is on (SPEC §4).

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DocMeta, FolderMeta } from "../types";

const listeners = vi.hoisted(() => ({
  docs: null as ((d: DocMeta[]) => void) | null,
  folders: null as ((f: FolderMeta[]) => void) | null,
  asked: [] as string[],
}));
const { restoreItem, listTrash } = vi.hoisted(() => ({
  restoreItem: vi.fn(async () => ({ ok: true })),
  // GET /organize: the server's list of this Trash, which says what is built in.
  listTrash: vi.fn(async (): Promise<{ documents: unknown[]; folders: unknown[] }> => ({ documents: [], folders: [] })),
}));
const api = vi.hoisted(() => ({
  available: false,
  get: vi.fn(async (path: string) => (path === "/purge" ? { available: api.available, retentionDays: 30 } : {})),
  post: vi.fn(async (_path: string, body: { op: string }): Promise<unknown> =>
    body.op === "code"
      ? { sentTo: "m•••@example.com", expiresInMinutes: 10, summary: { kind: "document", title: "Memo", versions: 3 } }
      : { documents: 1, folders: 0 },
  ),
}));
vi.mock("../api", () => ({ get: api.get, post: api.post }));
vi.mock("../auth", () => ({ useAuth: () => ({ emailLower: "me@example.com" }) }));
vi.mock("../firestore", () => ({
  listMyDocs: (_e: string, on: typeof listeners.docs, _err: unknown, which: string) => { listeners.docs = on; listeners.asked.push(`docs:${which}`); return () => {}; },
  listMyFolders: (_e: string, on: typeof listeners.folders, _err: unknown, which: string) => { listeners.folders = on; listeners.asked.push(`folders:${which}`); return () => {}; },
  formatRelative: () => "2h ago",
  formatTimestamp: () => "Oct 30, 2026, 9:00 AM",
}));
vi.mock("../folders", () => ({ restoreItem, listTrash }));
vi.mock("../components/FolderTree", () => ({ FolderTree: () => <nav aria-label="Folders" /> }));

import { Trash } from "./Trash";
import { ToastProvider } from "../components/Toast";

const mark = (ms: number, along?: { folderId: string; name: string }) => ({ at: { toMillis: () => ms } as never, by: "u-me", batch: `b${ms}`, ...(along ? { with: along } : {}) });

function mount() {
  render(
    <MemoryRouter>
      <ToastProvider>
        <Trash />
      </ToastProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  restoreItem.mockClear();
  listTrash.mockReset();
  listTrash.mockImplementation(async () => ({ documents: [], folders: [] }));
  api.available = false;
  api.get.mockClear();
  api.post.mockReset();
  listeners.docs = null;
  listeners.folders = null;
  listeners.asked = [];
});

/** The two listings the page asks for: the Trash's documents, and every folder, trashed or not. */
function deliver({ docs = [] as DocMeta[], folders = [] as FolderMeta[] }) {
  act(() => listeners.folders!(folders));
  act(() => listeners.docs!(docs));
}

describe("the Trash page", () => {
  it("links to how the Trash works", () => {
    mount();
    expect(screen.getByRole("link", { name: /^How the Trash works/ }).getAttribute("href")).toBe("/d/docs-sharing#trash");
  });

  it("lists folders and documents together, newest first, each saying where it came from, and a document opens", () => {
    mount();
    deliver({
      folders: [{ folderId: "plans", name: "Plans" } as FolderMeta, { folderId: "q3", name: "Q3", parentId: null, trashed: mark(2) } as unknown as FolderMeta],
      docs: [
        { docId: "memo", title: "Memo", folderId: "plans", trashed: mark(3) } as unknown as DocMeta,
        { docId: "notes", title: "Notes", folderId: "q3", trashed: mark(2, { folderId: "q3", name: "Q3" }) } as unknown as DocMeta,
      ],
    });
    expect(listeners.asked).toEqual(["docs:trash", "folders:all"]);
    const rows = screen.getAllByRole("listitem").map((li) => li.textContent);
    expect(rows).toEqual([
      expect.stringContaining("MemoDocument · from “Plans”"),
      expect.stringContaining("Q3Folder in Documents, with everything in it"),
      expect.stringContaining("NotesDocument · with the folder “Q3”"),
    ]);
    expect(screen.getByRole("link", { name: "Memo" }).getAttribute("href")).toBe("/d/memo");
    expect(screen.queryByRole("link", { name: "Q3" })).toBeNull();
  });

  it("is one list for every space, and each row says in words whether it is a document, a template or a design system, and a folder which space it is in", () => {
    mount();
    deliver({
      folders: [
        { folderId: "career", name: "Career", kind: "template" } as FolderMeta,
        { folderId: "letters", name: "Letters", kind: "template", parentId: null, trashed: mark(6) } as unknown as FolderMeta,
        { folderId: "brands", name: "Brands", kind: "design", parentId: null, trashed: mark(5) } as unknown as FolderMeta,
      ],
      docs: [
        { docId: "cv", title: "CV", kind: "template", folderId: "career", trashed: mark(4) } as unknown as DocMeta,
        { docId: "acme", title: "Acme", kind: "design", trashed: mark(3) } as unknown as DocMeta,
        { docId: "memo", title: "Memo", trashed: mark(2) } as unknown as DocMeta,
      ],
    });
    const list = screen.getByRole("list");
    const rows = within(list).getAllByRole("listitem").map((li) => li.textContent);
    expect(rows).toEqual([
      expect.stringContaining("LettersFolder in Templates, with everything in it"),
      expect.stringContaining("BrandsFolder in Design systems, with everything in it"),
      expect.stringContaining("CVTemplate · from “Career”"),
      expect.stringContaining("AcmeDesign system"),
      expect.stringContaining("MemoDocument"),
    ]);
    // Words, not a mark alone: the kind is in the row's own text, which no
    // narrow-screen rule hides, and the icon beside it says nothing.
    for (const li of within(list).getAllByRole("listitem")) {
      const caption = li.querySelector(".trash-name .caption");
      expect(caption?.textContent).toMatch(/^(Document|Template|Design system|Folder in (Documents|Templates|Design systems))\b/);
      expect(caption?.closest("[aria-hidden='true']")).toBeNull();
    }
    // A template and a design system open as a document does.
    expect(screen.getByRole("link", { name: "CV" }).getAttribute("href")).toBe("/d/cv");
    expect(screen.getByRole("link", { name: "Acme" }).getAttribute("href")).toBe("/d/acme");
  });

  describe("what a row says about GitHub", () => {
    /** A mapping's root, as the reconciler leaves its marker. */
    const rootFolder = (folderId: string, name: string, extra: Record<string, unknown> = {}) =>
      ({ folderId, name, parentId: null, sync: { root: folderId, conn: "c1", isRoot: true, state: "connected", repo: "acme/handbook", ...extra } }) as unknown as FolderMeta;
    const along = (folderId: string, name: string, ms: number) => mark(ms, { folderId, name });
    /** A row's lines that mention GitHub. */
    const said = (title: string) =>
      Array.from(screen.getByText(title).closest("li")!.querySelectorAll(".trash-name > .caption"))
        .map((c) => c.textContent!)
        .filter((t) => t.includes("GitHub"));

    it("under a mapped root in the Trash, what went with it stays on GitHub, and the root's own row says its sync is paused", () => {
      // The review's probe: Handbook in the Trash, Plans and Memo with it.
      mount();
      deliver({
        folders: [
          { ...rootFolder("hb", "Handbook", { state: "paused", reason: "trashed" }), trashed: mark(5) } as FolderMeta,
          { folderId: "plans", name: "Plans", parentId: "hb", trashed: along("hb", "Handbook", 5), sync: { root: "hb", conn: "c1" } } as unknown as FolderMeta,
        ],
        docs: [
          { docId: "memo", title: "Memo", folderId: "hb", trashed: along("hb", "Handbook", 5), sync: { root: "hb", conn: "c1", state: "synced", version: "v1" } } as unknown as DocMeta,
          { docId: "free", title: "Free", trashed: mark(2) } as unknown as DocMeta,
        ],
      });
      expect(said("Handbook")).toEqual(["Its sync with GitHub is paused while it's in the Trash."]);
      expect(said("Plans")).toEqual(["It stays on GitHub while Handbook is in the Trash."]);
      expect(said("Memo")).toEqual(["It stays on GitHub while Handbook is in the Trash."]);
      expect(said("Free")).toEqual([]);
    });

    it("says it was removed, and that Restore sends it back, only under a root it can see that is connected and not in the Trash", () => {
      mount();
      deliver({
        folders: [
          rootFolder("hb", "Handbook"),
          { folderId: "plans", name: "Plans", parentId: "hb", trashed: mark(4), sync: { root: "hb", conn: "c1" } } as unknown as FolderMeta,
        ],
        docs: [{ docId: "memo", title: "Memo", folderId: "hb", trashed: mark(3), sync: { root: "hb", conn: "c1", state: "synced", version: "v1" } } as unknown as DocMeta],
      });
      expect(said("Plans")).toEqual(["Removed from GitHub with it. Restore sends it back."]);
      expect(said("Memo")).toEqual(["Removed from GitHub with it. Restore sends it back."]);
    });

    it("under a paused root, says it stays on GitHub while that root isn't syncing", () => {
      mount();
      deliver({
        folders: [rootFolder("hb", "Handbook", { state: "paused", reason: "visibility" })],
        docs: [{ docId: "memo", title: "Memo", folderId: "hb", trashed: mark(3), sync: { root: "hb", conn: "c1", state: "synced", version: "v1" } } as unknown as DocMeta],
      });
      expect(said("Memo")).toEqual(["It stays on GitHub while Handbook isn't syncing."]);
    });

    it("under a root the list doesn't hold, says what Bikeshed does, never that it is done", () => {
      mount();
      deliver({ docs: [{ docId: "memo", title: "Memo", trashed: mark(3), sync: { root: "elsewhere", conn: "c1", state: "synced", version: "v1" } } as unknown as DocMeta] });
      expect(said("Memo")).toEqual(["If its sync with GitHub is running, Bikeshed takes it off GitHub, and Restore sends it back."]);
    });

    it("for a document that never reached GitHub, says nothing of GitHub and promises no Restore", () => {
      mount();
      deliver({
        folders: [rootFolder("hb", "Handbook")],
        docs: [
          { docId: "keys", title: "Keys", folderId: "hb", trashed: mark(3), sync: { root: "hb", conn: "c1", state: "refused", reason: "credential", detail: ["docs/keys/.env"] } } as unknown as DocMeta,
          { docId: "older", title: "Older", folderId: "hb", trashed: mark(2), sync: { root: "hb", conn: "c1", state: "refused", reason: "credential", version: "v1" } } as unknown as DocMeta,
        ],
      });
      expect(said("Keys")).toEqual([]);
      // Refused with an earlier version on GitHub: that version goes, and Restore would be refused again.
      expect(said("Older")).toEqual(["It's no longer on GitHub."]);
    });
  });

  it("restores the item a row names, with its kind", async () => {
    mount();
    deliver({ folders: [{ folderId: "q3", name: "Q3", trashed: mark(2) } as unknown as FolderMeta] });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Restore" })));
    expect(restoreItem).toHaveBeenCalledWith("folder", "q3");
    expect(await screen.findByText("“Q3” is back where it was, with its sharing.")).toBeTruthy();
  });

  it("says when it is empty, and that it empties itself", async () => {
    mount();
    deliver({});
    await act(async () => {});
    expect(screen.getByText("Your Trash is empty.")).toBeTruthy();
    expect(document.body.textContent).toContain("Anything still here 30 days after it arrived is deleted forever.");
    expect(screen.queryByRole("button", { name: "Empty trash" })).toBeNull();
  });

  it("where email is off, says each row's day and offers no way to delete it sooner", async () => {
    mount();
    deliver({ docs: [{ docId: "memo", title: "Memo", trashed: mark(Date.UTC(2026, 9, 30, 12)) } as unknown as DocMeta] });
    await act(async () => {});
    expect(api.get).toHaveBeenCalledWith("/purge", {});
    expect(screen.getByRole("listitem").textContent).toMatch(/deleted forever on Nov 29, 2026/);
    expect(document.body.textContent).not.toContain("or sooner");
    expect(screen.queryByRole("button", { name: "Delete forever" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Empty trash" })).toBeNull();
  });

  it("where email is on, deletes a row forever only with the code that was emailed for it", async () => {
    api.available = true;
    mount();
    deliver({ docs: [{ docId: "memo", title: "Memo", trashed: mark(Date.UTC(2026, 9, 30, 12)) } as unknown as DocMeta] });
    await act(async () => {});
    expect(document.body.textContent).toContain("or sooner if you delete it yourself");
    expect(screen.getByRole("button", { name: "Empty trash" })).toBeTruthy();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Delete forever" })));
    expect(screen.getByRole("dialog").textContent).toContain("“Memo” will be deleted for good");
    expect(api.post).not.toHaveBeenCalled();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Email me a code" })));
    expect(api.post).toHaveBeenCalledWith("/purge", { op: "code", target: { kind: "document", id: "memo" } });
    const dialog = screen.getByRole("dialog");
    expect(dialog.textContent).toContain("“Memo” and all 3 of its versions, with their comments, will be deleted for good. This can't be undone.");
    expect(dialog.textContent).toContain("we sent to m•••@example.com. It expires in 10 minutes.");
    const confirm = within(dialog).getByRole("button", { name: "Delete forever" });
    expect((confirm as HTMLButtonElement).disabled).toBe(true);
    expect((within(dialog).getByRole("button", { name: /Send another code in \d+ s/ }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/six-digit code/), { target: { value: "12 34-56" } });
    await act(async () => fireEvent.click(confirm));
    expect(api.post).toHaveBeenLastCalledWith("/purge", { op: "confirm", target: { kind: "document", id: "memo" }, code: "123456" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await screen.findByText("Deleted forever.")).toBeTruthy();
  });

  it("deleting a template or a design system forever names what it is, before the code and after", async () => {
    api.available = true;
    api.post.mockImplementation(async (_p: string, body: { op: string; target?: { id?: string } }) =>
      body.target?.id === "cv"
        ? { sentTo: "m•••@example.com", expiresInMinutes: 10, summary: { kind: "document", item: "template", title: "CV", versions: 3 } }
        : { sentTo: "m•••@example.com", expiresInMinutes: 10, summary: { kind: "all", documents: 2, folders: 1, items: { document: 0, template: 1, design: 1 } } },
    );
    mount();
    deliver({
      docs: [
        { docId: "cv", title: "CV", kind: "template", trashed: mark(2) } as unknown as DocMeta,
        { docId: "acme", title: "Acme", kind: "design", trashed: mark(1) } as unknown as DocMeta,
      ],
    });
    await act(async () => {});
    const row = screen.getAllByRole("listitem").find((li) => li.textContent?.startsWith("CV"))!;
    await act(async () => fireEvent.click(within(row).getByRole("button", { name: "Delete forever" })));
    expect(screen.getByRole("dialog").textContent).toContain("The template “CV” will be deleted for good");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Email me a code" })));
    expect(screen.getByRole("dialog").textContent).toContain("The template “CV” and all 3 of its versions, with their comments, will be deleted for good.");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Keep it" })));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Empty trash" })));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Email me a code" })));
    expect(screen.getByRole("dialog").textContent).toContain("Everything in your Trash, 1 template, 1 design system and 1 folder, will be deleted for good.");
  });

  it("keeps the dialog open and says why when the code is refused", async () => {
    api.available = true;
    api.post.mockImplementation(async (_p: string, body: { op: string }) => {
      if (body.op === "code") return { sentTo: "m•••@example.com", expiresInMinutes: 10, summary: { kind: "all", documents: 2, folders: 1 } };
      throw new Error("that code is not right");
    });
    mount();
    deliver({ docs: [{ docId: "memo", title: "Memo", trashed: mark(1) } as unknown as DocMeta] });
    await act(async () => {});
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Empty trash" })));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Email me a code" })));
    expect(screen.getByRole("dialog").textContent).toContain("Everything in your Trash, 2 documents and 1 folder, will be deleted for good.");
    fireEvent.change(screen.getByLabelText(/six-digit code/), { target: { value: "000000" } });
    await act(async () => fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete forever" })));
    expect(screen.getByRole("alert").textContent).toBe("that code is not right");
    expect(screen.getByRole("dialog")).toBeTruthy();
  });
});

/** A line of GET /organize, as `list_trash` gives it. */
const line = (kind: "document" | "folder", id: string, title: string, space: string, extra: Record<string, unknown> = {}) => ({
  kind, id, title, space, trashedAt: 5, deletesAt: 5 + 30 * 86_400_000, batch: `b-${id}`, with: null, was: null, builtIn: true, ...extra,
});

describe("a superadmin's Trash, which lists the built-ins too (SPEC §4, §26)", () => {
  /** Built in is OP's: CV in Career, and the design Built in root, both trashed. Mine is this account's own built-in; Notes its own document. */
  function superadmin() {
    listTrash.mockImplementation(async () => ({
      documents: [
        line("document", "cv", "CV", "Templates", { was: "career" }),
        line("document", "mine", "Mine", "Templates", { was: "career" }),
        line("document", "notes", "Notes", "Documents", { builtIn: false }),
      ],
      folders: [line("folder", "builtin-d", "Built in", "Design systems")],
    }));
    mount();
    deliver({
      folders: [{ folderId: "career", name: "Career", kind: "template" } as FolderMeta],
      docs: [
        { docId: "mine", title: "Mine", kind: "template", folderId: "career", trashed: mark(4) } as unknown as DocMeta,
        { docId: "notes", title: "Notes", trashed: mark(3) } as unknown as DocMeta,
      ],
    });
  }
  const caption = (title: string) =>
    screen.getAllByRole("listitem").find((li) => li.querySelector(".trash-name > a, .trash-name > strong")?.textContent === title)?.querySelector(".caption")?.textContent;

  it("lists every built-in once, its own included, each saying Built in beside its kind, in words", async () => {
    superadmin();
    await act(async () => {});
    expect(listTrash).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole("listitem").map((li) => li.querySelector(".trash-name > a, .trash-name > strong")?.textContent).sort()).toEqual(["Built in", "CV", "Mine", "Notes"]);
    expect(caption("CV")).toMatch(/^Template · Built in · from “Career”/);
    expect(caption("Mine")).toMatch(/^Template · Built in · from “Career”/);
    expect(caption("Built in")).toMatch(/^Folder in Design systems · Built in, with everything in it/);
    expect(caption("Notes")).toMatch(/^Document · deleted forever/);
    expect(screen.getByRole("link", { name: "CV" }).getAttribute("href")).toBe("/d/cv");
  });

  it("restores a built-in it does not own, and reads the Trash again", async () => {
    superadmin();
    await act(async () => {});
    const row = screen.getAllByRole("listitem").find((li) => li.textContent?.startsWith("CV"))!;
    await act(async () => fireEvent.click(within(row).getByRole("button", { name: "Restore" })));
    expect(restoreItem).toHaveBeenCalledWith("doc", "cv");
    expect(listTrash).toHaveBeenCalledTimes(2);
  });

  it("deletes a built-in forever one at a time, naming it as built in, and says Empty trash leaves the built-ins it does not own", async () => {
    api.available = true;
    api.post.mockImplementation(async (_p: string, body: { op: string; target?: { id?: string } }) =>
      body.target?.id === "cv"
        ? { sentTo: "s•••@example.com", expiresInMinutes: 10, summary: { kind: "document", item: "template", title: "CV", versions: 1, builtIn: true } }
        : { sentTo: "s•••@example.com", expiresInMinutes: 10, summary: { kind: "all", documents: 2, folders: 0, items: { document: 1, template: 1, design: 0 } } },
    );
    superadmin();
    await act(async () => {});
    const row = screen.getAllByRole("listitem").find((li) => li.textContent?.startsWith("CV"))!;
    await act(async () => fireEvent.click(within(row).getByRole("button", { name: "Delete forever" })));
    expect(screen.getByRole("dialog").textContent).toContain("The built-in template “CV” will be deleted for good");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Email me a code" })));
    expect(screen.getByRole("dialog").textContent).toContain("The built-in template “CV” will be deleted for good, with its comments.");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Keep it" })));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Empty trash" })));
    const LEAVES = "Built-ins that aren't yours stay in the Trash: delete them one at a time.";
    expect(screen.getByRole("dialog").textContent).toContain(LEAVES);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Email me a code" })));
    expect(screen.getByRole("dialog").textContent).toContain("Everything in your Trash, 1 document and 1 template, will be deleted for good.");
    expect(screen.getByRole("dialog").textContent).toContain(LEAVES);
  });

  it("offers no Empty trash when only others' built-ins are listed, and says nothing of built-ins to anyone else", async () => {
    api.available = true;
    listTrash.mockImplementation(async () => ({ documents: [line("document", "cv", "CV", "Templates")], folders: [] }));
    mount();
    deliver({});
    await act(async () => {});
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Empty trash" })).toBeNull();
  });
});
