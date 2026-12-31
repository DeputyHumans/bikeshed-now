// SPDX-License-Identifier: Apache-2.0
// The workspace never calls itself empty while it is still loading, and says when it is busy (SPEC §5, §13).

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes, useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Icon } from "../components/Icon";
import type { DocMeta, FolderMeta } from "../types";

/**
 * The listeners are captured rather than answered, so each test decides which
 * snapshot has landed — the order is the whole point, since the two arrive
 * independently and either can be first.
 */
const { listeners, createFolder, forkDoc, uploadDoc, reading } = vi.hoisted(() => ({
  listeners: {
    docs: null as ((docs: DocMeta[]) => void) | null,
    folders: null as ((folders: FolderMeta[]) => void) | null,
  },
  createFolder: vi.fn(),
  forkDoc: vi.fn(),
  uploadDoc: vi.fn(async () => ({ docId: "new", title: "From the document", format: "html" })),
  /** Your own reads, as Recent asks for them: docId → last read. */
  reading: vi.fn(async (_uid: string, _max: number) => new Map<string, number>()),
}));

vi.mock("../firebase", () => ({ auth: {}, db: {}, rtdb: null }));
/** Where the sign-in gate stands: ready, but for the tests of a page reached signed out. */
const { gate } = vi.hoisted(() => ({ gate: { now: "ready" } }));
vi.mock("../auth", () => ({
  useAuth: () =>
    gate.now === "ready"
      ? { user: { uid: "u1" }, emailLower: "me@example.com", gate: "ready" }
      : { user: null, emailLower: null, gate: gate.now },
}));
vi.mock("../firestore", () => ({
  formatRelative: () => "just now",
  formatTimestamp: () => "29 Oct 2026, 12:00",
  listMyDocs: (_email: string, onData: (docs: DocMeta[]) => void) => {
    listeners.docs = onData;
    return () => {};
  },
  listMyFolders: (_email: string, onData: (folders: FolderMeta[]) => void) => {
    listeners.folders = onData;
    return () => {};
  },
  listMyTeams: () => () => {},
  listMyReading: (uid: string, max: number) => reading(uid, max),
  watchUser: () => () => {},
  // View choices are written to the account (workspace/prefs.ts).
  saveUserProfile: async () => {},
  // The new-version dialog reads what the current version holds.
  getVersion: async () => ({ versionId: "v4", entry: "index.html", format: "html", files: ["index.html"] }),
  // The Use panel reads a template's head to preview it.
  getDoc: async () => ({ currentVersion: "v4" }),
  getPublicDoc: async () => null,
}));
const { trashItem, restoreItem, inheritedFolderAccess } = vi.hoisted(() => ({
  trashItem: vi.fn(async () => ({ ok: true, batch: "b1" })),
  restoreItem: vi.fn(async () => ({ ok: true })),
  inheritedFolderAccess: vi.fn(async () => ({ grants: [], reach: [] })),
}));
vi.mock("../folders", () => ({
  createFolder,
  trashItem,
  restoreItem,
  inheritedFolderAccess,
  renameItem: vi.fn(),
  renameFileOf: vi.fn(),
  moveItem: vi.fn(),
  setFolderAccess: vi.fn(),
}));
vi.mock("../forks", () => ({ forkDoc }));
// Every address asked about is free, and the owner's own list is empty: the
// dialogs' checks have tests of their own (AddressField, RenameDialog, ForkDialog).
vi.mock("../address", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../address")>()),
  checkAddress: vi.fn(async () => ({ status: "available" })),
  listAddresses: vi.fn(async (id: string) => ({ address: id, aliases: [] })),
}));
vi.mock("../upload", async () => ({ ...await vi.importActual<typeof import("../upload")>("../upload"), publishNew: uploadDoc }));
vi.mock("../analytics", () => ({ logEvent: vi.fn() }));
const { backfill } = vi.hoisted(() => ({ backfill: vi.fn() }));
vi.mock("../hooks/useCoverBackfill", () => ({ useCoverBackfill: backfill }));
vi.mock("./SharedFolder", () => ({ SharedFolder: () => <p>SHARED FOLDER</p> }));
// What a folder's address shows somebody signed out (App.tsx WorkspaceRoute).
vi.mock("./Templates", () => ({ PublicFolder: () => <p>PUBLIC FOLDER</p>, Templates: () => null }));

import { DocList } from "./DocList";
import { PublicFolder } from "./Templates";
import { WorkspaceRoute } from "../App";
import { auth as firebaseAuth } from "../firebase";
import { forgetGitHubAvailability } from "../github";
import { handOff } from "../components/githubDraft";
import { renameItem as renamed } from "../folders";
import { forgetViewChoices } from "../workspace/prefs";
import { ToastProvider } from "../components/Toast";

function mount(view?: "recent" | "everything" | "templates" | "designs" | "shared") {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <DocList view={view} />
      </ToastProvider>
    </MemoryRouter>,
  );
}

/** The workspace opened on a path, with Documents there to be navigated up to. */
function mountAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ToastProvider>
        <Routes>
          <Route path="/folder/:folderId" element={<DocList />} />
          <Route path="/everything" element={<p>EVERYTHING</p>} />
          <Route path="/templates" element={<p>TEMPLATES</p>} />
          <Route path="/" element={<p>RECENT</p>} />
        </Routes>
      </ToastProvider>
    </MemoryRouter>,
  );
}

function folderMeta(overrides: Partial<FolderMeta> = {}): FolderMeta {
  return {
    folderId: "plans", name: "Plans", parentId: null, ancestors: [], depth: 0,
    ownerEmail: "me@example.com", members: ["me@example.com"], viewers: [], editors: [],
    ...overrides,
  } as unknown as FolderMeta;
}

const EMPTY = /Nothing here yet/;

beforeEach(() => {
  // The workspace's sort and layout are the account's view choices, copied
  // into this browser; each test is a new tab in a browser that never chose.
  forgetViewChoices();
  window.localStorage.clear();
  // A list's place is kept per history entry; every test is a new visit.
  window.sessionStorage.clear();
  window.history.replaceState(null, "");
  listeners.docs = null;
  listeners.folders = null;
  createFolder.mockReset();
  forkDoc.mockReset();
  uploadDoc.mockClear();
  trashItem.mockClear();
  restoreItem.mockClear();
  reading.mockReset();
  reading.mockImplementation(async () => new Map<string, number>());
  // Whether GitHub sync is on is asked once per account for the tab (github.ts); every test is a new tab.
  forgetGitHubAvailability();
  gate.now = "ready";
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the workspace while it loads", () => {
  it("keeps the skeletons up until folders have arrived too", () => {
    // Documents first, folders still in flight: a workspace holding only
    // folders would otherwise be announced as empty.
    const { container } = mount();

    act(() => listeners.docs!([]));

    expect(screen.queryByText(EMPTY)).toBeNull();
    expect(container.querySelector(".skeleton")).not.toBeNull();

    act(() => listeners.folders!([]));

    expect(screen.queryByText(EMPTY)).not.toBeNull();
    expect(container.querySelector(".skeleton")).toBeNull();
  });
});

describe("creating a folder", () => {
  it("says it is working, and cannot be started twice", async () => {
    vi.stubGlobal("prompt", () => "Plans");
    let finish!: () => void;
    createFolder.mockReturnValue(
      new Promise((resolve) => {
        finish = () => resolve({ folderId: "f1", name: "Plans" });
      }),
    );
    mount();
    const button = screen.getByRole("button", { name: "Folder" }) as HTMLButtonElement;

    fireEvent.click(button);
    fireEvent.click(button);

    expect(createFolder).toHaveBeenCalledTimes(1);
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(button.disabled).toBe(true);

    await act(async () => finish());

    expect(button.getAttribute("aria-busy")).toBe("false");
    expect(button.disabled).toBe(false);
  });

  it("does nothing, and shows nothing, when the prompt is cancelled", () => {
    vi.stubGlobal("prompt", () => null);
    mount();
    const button = screen.getByRole("button", { name: "Folder" });

    fireEvent.click(button);

    expect(createFolder).not.toHaveBeenCalled();
    expect(button.getAttribute("aria-busy")).toBe("false");
  });
});

function docMeta(overrides: Partial<DocMeta> = {}): DocMeta {
  return {
    docId: "q3-plan",
    title: "Q3 plan",
    slug: "q3-plan",
    ownerUid: "u-ana",
    ownerEmail: "ana@example.com",
    currentVersion: "v4",
    viewers: ["me@example.com"],
    editors: [],
    members: ["ana@example.com", "me@example.com"],
    createdAt: null as never,
    updatedAt: null as never,
    ...overrides,
  };
}

describe("a document's way to the Trash", () => {
  it("is its owner's, one click with no question, and Undo brings it back", async () => {
    mount();
    act(() => listeners.folders!([]));
    act(() => listeners.docs!([docMeta({ ownerEmail: "me@example.com", ownerUid: "u-me" })]));
    fireEvent.click(screen.getByRole("button", { name: "Actions" }));
    await act(async () => fireEvent.click(screen.getByRole("menuitem", { name: "Move to Trash" })));
    expect(trashItem).toHaveBeenCalledWith("doc", "q3-plan");
    expect(await screen.findByText("“Q3 plan” is in the Trash.")).toBeTruthy();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Undo" })));
    expect(restoreItem).toHaveBeenCalledWith("doc", "q3-plan");
  });

  it("is offered to nobody else, disabled with the owner's name", () => {
    mount();
    act(() => listeners.folders!([]));
    act(() => listeners.docs!([docMeta()]));
    fireEvent.click(screen.getByRole("button", { name: "Actions" }));
    const item = screen.getByRole("menuitem", { name: "Move to Trash" }) as HTMLButtonElement;
    expect([item.disabled, item.title]).toEqual([true, "Only Ana can move this to the Trash."]);
  });

  it("Move… is its owner's; anyone else it is shared with adds it to a folder of theirs, its home left alone (ADR 0055)", () => {
    mount();
    act(() => listeners.folders!([]));
    act(() => listeners.docs!([docMeta()]));
    fireEvent.click(screen.getByRole("button", { name: "Actions" }));
    expect(screen.queryByRole("menuitem", { name: "Move…" })).toBeNull();
    const item = screen.getByRole("menuitem", { name: "Add to my folder…" }) as HTMLButtonElement;
    expect(item.disabled).toBe(false);
  });
});

describe("where a document is listed (ADR 0055)", () => {
  it("lists at the root a document shared without its folder, and not one filed in a folder I can open", () => {
    mount();
    act(() => listeners.folders!([folderMeta({ folderId: "mine", name: "Mine", ownerEmail: "me@example.com", members: ["me@example.com"] })]));
    act(() =>
      listeners.docs!([
        docMeta({ docId: "loose", title: "Shared alone", folderId: "theirs-private" }),
        docMeta({ docId: "filed", title: "Filed by me", folderId: "theirs-private", placedIn: ["mine"], placements: [{ folderId: "mine", byUid: "u1" }] }),
      ]),
    );
    expect(screen.getByText("Shared alone")).toBeTruthy();
    expect(screen.queryByText("Filed by me")).toBeNull();
  });

  it("lists in a folder what somebody filed there, saying who added it", () => {
    mountAt("/folder/mine");
    act(() => listeners.folders?.([folderMeta({ folderId: "mine", name: "Mine", ownerEmail: "me@example.com", members: ["me@example.com"] })]));
    act(() =>
      listeners.docs?.([
        docMeta({
          docId: "filed",
          title: "Filed by me",
          folderId: "theirs-private",
          placedIn: ["mine"],
          placements: [{ folderId: "mine", byUid: "u1" }],
          updatedAt: (Date.now() - 60_000) as never,
        }),
        docMeta({ docId: "home", title: "Kept here", folderId: "mine" }),
      ]),
    );
    const filed = screen.getByText("Filed by me").closest("article, [role='row'], li, .doc-card") as HTMLElement;
    expect(filed.textContent).toContain("Added by you");
    // Beside its last update, never in its place.
    expect(filed.textContent).toContain("Updated");
    const home = screen.getByText("Kept here").closest("article, [role='row'], li, .doc-card") as HTMLElement;
    expect(home.textContent).not.toContain("Added by");
  });
});

describe("forking from the workspace", () => {
  it("asks for its title and folder first, then forks with them", async () => {
    forkDoc.mockResolvedValue({ docId: "q3-plan-x7k2p9", versionId: "v1", title: "Q3 plan (fork)" });
    mount();
    act(() => listeners.folders!([]));
    act(() => listeners.docs!([docMeta()]));

    fireEvent.click(screen.getByRole("button", { name: "Actions" }));
    expect(screen.queryByRole("menuitem", { name: "Duplicate" })).toBeNull();
    fireEvent.click(screen.getByRole("menuitem", { name: "Fork" }));
    expect(forkDoc).not.toHaveBeenCalled();

    const dialog = screen.getByRole("dialog", { name: "Fork “Q3 plan”" });
    expect((within(dialog).getByLabelText("Title") as HTMLInputElement).value).toBe("Q3 plan (fork)");
    expect((within(dialog).getByLabelText("Address") as HTMLInputElement).value).toBe("q3-plan-fork");
    const forkButton = within(dialog).getByRole("button", { name: "Fork" }) as HTMLButtonElement;
    await waitFor(() => expect(forkButton.disabled).toBe(false));
    await act(async () => fireEvent.click(forkButton));

    expect(forkDoc).toHaveBeenCalledTimes(1);
    expect(forkDoc).toHaveBeenCalledWith("q3-plan", { title: "Q3 plan (fork)", folderId: null, address: "q3-plan-fork" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("marks a fork, and counts the forks of an original", () => {
    mount();
    act(() => listeners.folders!([]));
    act(() =>
      listeners.docs!([
        docMeta({ docId: "fork", forked: true }),
        docMeta({ docId: "original", stats: { forks: 3 } as DocMeta["stats"] }),
        docMeta({ docId: "plain" }),
      ]),
    );

    expect(screen.getAllByTitle("Forked from another document")).toHaveLength(1);
    expect(screen.getByTitle("Forked 3 times").textContent).toContain("3");
  });
});

describe("renaming from the workspace (SPEC §13)", () => {
  const land = (docs: DocMeta[]) => {
    act(() => listeners.folders!([]));
    act(() => listeners.docs!(docs));
  };
  const renameItem = () => vi.mocked(renamed);

  it("opens the Rename dialog, not a prompt, and saves through it", async () => {
    const prompt = vi.fn(() => "Not this");
    vi.stubGlobal("prompt", prompt);
    renameItem().mockResolvedValue({ ok: true });
    mount();
    land([docMeta({ ownerEmail: "me@example.com", ownerUid: "u-me" })]);

    fireEvent.click(screen.getByRole("button", { name: "Actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Rename…" }));
    const dialog = screen.getByRole("dialog", { name: "Rename" });
    const field = within(dialog).getByLabelText("Title") as HTMLInputElement;
    expect(field.value).toBe("Q3 plan");
    fireEvent.change(field, { target: { value: "Q3 plan, final" } });
    await act(async () => fireEvent.click(within(dialog).getByRole("button", { name: "Save" })));

    expect(renameItem()).toHaveBeenCalledWith("doc", "q3-plan", "Q3 plan, final");
    expect(prompt).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("is its owner's and editors', and says who may when it is not the reader's, or that it has expired", () => {
    const item = () => screen.getByRole("menuitem", { name: "Rename…" }) as HTMLButtonElement;
    const view = mount();
    land([docMeta()]);
    fireEvent.click(screen.getByRole("button", { name: "Actions" }));
    expect([item().disabled, item().title]).toEqual([true, "Only Ana and its editors can rename it."]);
    view.unmount();

    const edit = mount();
    land([docMeta({ editors: ["me@example.com"] })]);
    fireEvent.click(screen.getByRole("button", { name: "Actions" }));
    expect(item().disabled).toBe(false);
    edit.unmount();

    mount();
    land([docMeta({ ownerEmail: "me@example.com", expiresAt: Date.now() - 60_000 } as Partial<DocMeta>)]);
    fireEvent.click(screen.getByRole("button", { name: "Actions" }));
    expect([item().disabled, item().title]).toEqual([true, "It has expired: change or clear its expiry to rename it."]);
  });
});

describe("two documents with one title (SPEC §13)", () => {
  const land = (docs: DocMeta[]) => {
    act(() => listeners.folders!([]));
    act(() => listeners.docs!(docs));
  };
  const ids = (container: HTMLElement) => Array.from(container.querySelectorAll(".doc-twin-id")).map((el) => el.textContent);
  const TWINS = [
    docMeta({ docId: "q3-plan", title: "Q3 plan" }),
    docMeta({ docId: "q3-plan-k3x9qa", title: "Q3 plan", forked: true }),
    docMeta({ docId: "budget", title: "Budget" }),
  ];

  it("shows the id of one its fork mark does not tell apart, muted after the title, as a card and as a row", () => {
    const { container } = mount();
    land(TWINS);
    // The fork has its Fork chip; the original, which has none, its id.
    expect(ids(container)).toEqual(["q3-plan"]);
    expect(container.querySelector(".doc-twin-id")?.closest(".doc-card")?.querySelector(".doc-card-title")?.textContent).toBe("Q3 plan");

    fireEvent.click(screen.getByRole("button", { name: "List" }));
    expect(ids(container)).toEqual(["q3-plan"]);
    expect(container.querySelector(".doc-twin-id")?.previousElementSibling?.textContent).toBe("Q3 plan");
  });

  it("shows the address its owner gave it, not its id, as a card and as a row", () => {
    const { container } = mount();
    land([docMeta({ docId: "q3-plan", title: "Q3 plan" }), docMeta({ docId: "q3-plan-k3x9qa", address: "acme-q3", title: "Q3 plan" })]);
    expect(ids(container).sort()).toEqual(["acme-q3", "q3-plan"]);
    fireEvent.click(screen.getByRole("button", { name: "List" }));
    expect(ids(container).sort()).toEqual(["acme-q3", "q3-plan"]);
  });

  it("shows no id where every title on the page is its own", () => {
    const { container } = mount();
    land([docMeta({ docId: "q3-plan", title: "Q3 plan" }), docMeta({ docId: "budget", title: "Budget", forked: true })]);
    expect(ids(container)).toEqual([]);
  });
});

describe("a synced document's file name (SPEC §27)", () => {
  const land = (docs: DocMeta[]) => {
    act(() => listeners.folders!([]));
    act(() => listeners.docs!(docs));
  };
  const names = (container: HTMLElement) => Array.from(container.querySelectorAll(".doc-file-name")).map((el) => [el.closest(".doc-card, .doc-row")?.querySelector(".doc-card-title, .doc-row-title")?.textContent, el.textContent]);
  const MARK = { root: "hb", conn: "c1", state: "synced", version: "v4" } as const;
  const DOCS = () => [
    docMeta({ docId: "travel", title: "Travel", fileName: "travel.md", sync: { ...MARK } }),
    // Moved out of its tree: its name stays stored, unused (O5).
    docMeta({ docId: "left", title: "Left the tree", fileName: "left.md" }),
    docMeta({ docId: "fresh", title: "Not yet named", sync: { ...MARK } }),
  ];

  it("shows on a card and on a row only inside a connected tree, quiet after the title", () => {
    const { container } = mount();
    land(DOCS());
    expect(names(container)).toEqual([["Travel", "travel.md"]]);
    expect(container.querySelector(".doc-file-name")?.previousElementSibling?.classList.contains("doc-card-head")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "List" }));
    expect(names(container)).toEqual([["Travel", "travel.md"]]);
    expect(container.querySelector(".doc-file-name")?.previousElementSibling?.textContent).toBe("Travel");
  });

  it("is in the Rename dialog of a synced document, and of no other", () => {
    mount();
    land([docMeta({ docId: "travel", title: "Travel", ownerEmail: "me@example.com", ownerUid: "u-me", fileName: "travel.md", sync: { ...MARK } })]);
    fireEvent.click(screen.getByRole("button", { name: "Actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Rename…" }));
    const dialog = screen.getByRole("dialog", { name: "Rename" });
    expect((within(dialog).getByLabelText("File name") as HTMLInputElement).value).toBe("travel.md");
    cleanup();

    mount();
    land([docMeta({ docId: "left", title: "Left the tree", ownerEmail: "me@example.com", ownerUid: "u-me", fileName: "left.md" })]);
    fireEvent.click(screen.getByRole("button", { name: "Actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Rename…" }));
    expect(within(screen.getByRole("dialog", { name: "Rename" })).queryByLabelText("File name")).toBeNull();
  });
});

describe("each document's cover", () => {
  const KEY = "0123456789abcdef";
  const PAST = Date.now() - 60_000;
  const cards = (container: HTMLElement) =>
    Array.from(container.querySelectorAll<HTMLElement>(".doc-card")).filter((card) =>
      card.querySelector('a.doc-card-title[href^="/d/"]'),
    );
  const coverOf = (card: HTMLElement) => card.querySelector<HTMLImageElement>(".doc-card-thumb img");

  it("shows the stored image of whichever version it was captured from", () => {
    // The head moves on before an editor captures it again; the old cover is a
    // better picture of the document than none.
    const { container } = mount();
    act(() => listeners.folders!([]));
    act(() =>
      listeners.docs!([docMeta({ currentVersion: "v4", thumb: { versionId: "v3", cover: KEY } })]),
    );

    const img = coverOf(cards(container)[0])!;
    expect(img.getAttribute("src")).toBe(`/thumb/q3-plan/v3/${KEY}/cover.jpg`);
    expect(img.getAttribute("loading")).toBe("lazy");
    expect(img.getAttribute("alt")).toBe("");
  });

  it("opens the document, without being a second stop for the keyboard or a screen reader", () => {
    const { container } = mount();
    act(() => listeners.folders!([]));
    act(() => listeners.docs!([docMeta({ thumb: { versionId: "v4", cover: KEY } })]));

    const link = cards(container)[0].querySelector<HTMLAnchorElement>("a.doc-card-thumb")!;
    expect(link.getAttribute("href")).toBe("/d/q3-plan");
    expect(link.tabIndex).toBe(-1);
    expect(link.getAttribute("aria-hidden")).toBe("true");
  });

  it("stands a plain placeholder in for a document nobody has captured yet", () => {
    const { container } = mount();
    act(() => listeners.folders!([]));
    act(() => listeners.docs!([docMeta()]));

    const card = cards(container)[0];
    expect(card.querySelector(".doc-card-thumb")).not.toBeNull();
    expect(coverOf(card)).toBeNull();
  });

  it("shows an expired document's cover to its owner, and to nobody else", () => {
    // Expired is visible only to the owner (SPEC §17). The server refuses
    // everyone else; the card must not even ask.
    const { container } = mount();
    act(() => listeners.folders!([]));
    act(() =>
      listeners.docs!([
        docMeta({ docId: "theirs", title: "Theirs", expiresAt: PAST, thumb: { versionId: "v4", cover: KEY } }),
        docMeta({
          docId: "mine",
          title: "Mine",
          ownerEmail: "me@example.com",
          expiresAt: PAST,
          thumb: { versionId: "v4", cover: KEY },
        }),
      ]),
    );

    const card = (title: string) =>
      cards(container).find((c) => c.querySelector(".doc-card-title")?.textContent === title)!;
    expect(coverOf(card("Theirs"))).toBeNull();
    expect(coverOf(card("Mine"))?.getAttribute("src")).toBe(`/thumb/mine/v4/${KEY}/cover.jpg`);
  });

  it("keeps folders in a grid of their own, above the documents", () => {
    // A folder card has no cover. Sharing a row with documents that do, it
    // would stretch to their height and stand mostly empty.
    const { container } = mount();
    act(() =>
      listeners.folders!([
        { folderId: "f1", name: "Plans", ownerEmail: "me@example.com", members: ["me@example.com"] } as never,
      ]),
    );
    act(() => listeners.docs!([docMeta({ folderId: null })]));

    const grids = Array.from(container.querySelectorAll(".doc-grid"));
    expect(grids).toHaveLength(2);
    expect(grids[0].querySelector(".doc-card-thumb")).toBeNull();
    expect(grids[0].textContent).toContain("Plans");
    expect(grids[1].querySelector(".doc-card-thumb")).not.toBeNull();
  });
});

describe("filling in missing covers", () => {
  it("hands the documents on screen, and who is looking, to the backfill", () => {
    // Only the cards this view shows: a folder's documents, not the whole
    // workspace, and the account whose edit rights decide what may be stored.
    mount();
    // A folder this account can open, so what is filed there is listed there, not here.
    act(() => listeners.folders!([folderMeta({ folderId: "f9", name: "Nine" })]));
    act(() =>
      listeners.docs!([docMeta({ docId: "here", folderId: null }), docMeta({ docId: "elsewhere", folderId: "f9" })]),
    );

    const [docs, email] = backfill.mock.calls[backfill.mock.calls.length - 1];
    expect((docs as DocMeta[]).map((d) => d.docId)).toEqual(["here"]);
    expect(email).toBe("me@example.com");
  });
});

describe("uploading a new version from the workspace", () => {
  it("is offered to an editor, and opens on the version current now", async () => {
    mount();
    act(() => listeners.folders!([]));
    act(() => listeners.docs!([docMeta({ editors: ["me@example.com"], editorMembers: ["me@example.com"] })]));

    fireEvent.click(screen.getByRole("button", { name: "Actions" }));
    await act(async () => fireEvent.click(screen.getByRole("menuitem", { name: "Upload a new version…" })));

    const dialog = screen.getByRole("dialog");
    expect(dialog.textContent).toContain("next version of Q3 plan, after v4");
    // The list is live: somebody publishing while the dialog is open shows.
    act(() =>
      listeners.docs!([docMeta({ editors: ["me@example.com"], editorMembers: ["me@example.com"], currentVersion: "v5" })]),
    );
    expect(screen.getByRole("status").textContent).toContain("v5 was published while this was open");
  });

  it("is not offered to somebody who may only read it", () => {
    mount();
    act(() => listeners.folders!([]));
    act(() => listeners.docs!([docMeta()]));

    fireEvent.click(screen.getByRole("button", { name: "Actions" }));
    expect(screen.queryByRole("menuitem", { name: "Upload a new version…" })).toBeNull();
  });
});


describe("dropping a new document", () => {
  it("leaves title and address absent so document metadata controls both", async () => {
    const { container } = mount();
    act(() => { listeners.docs!([]); listeners.folders!([]); });
    const file = new File(["<title>Quarterly review</title>"], "q3.html", { type: "text/html" });
    fireEvent.drop(container.querySelector(".workspace-main")!, { dataTransfer: { types: ["Files"], files: [file] } });
    await waitFor(() => expect(uploadDoc).toHaveBeenCalledTimes(1));
    const [plan, options] = uploadDoc.mock.calls[0] as unknown as [{ action: string; file: File }, { title?: string; id?: string; folderId?: string }];
    expect(plan).toMatchObject({ action: "page", file });
    expect(options.title).toBeUndefined();
    expect(options.id).toBeUndefined();
    expect(options.folderId).toBeNull();
    // Into Documents, it is a document: no space is named.
    expect(options).not.toHaveProperty("space");
  });

  it("makes what is dropped into Templates or Design systems one of those (SPEC §26)", async () => {
    for (const [view, space] of [["templates", "templates"], ["designs", "designs"]] as const) {
      uploadDoc.mockClear();
      const { container, unmount } = mount(view);
      act(() => { listeners.docs!([]); listeners.folders!([]); });
      const file = new File(["<title>Q</title>"], "q.html", { type: "text/html" });
      fireEvent.drop(container.querySelector(".workspace-main")!, { dataTransfer: { types: ["Files"], files: [file] } });
      await waitFor(() => expect(uploadDoc).toHaveBeenCalledTimes(1));
      expect((uploadDoc.mock.calls[0] as unknown as [unknown, { space?: string }])[1].space).toBe(space);
      unmount();
    }
  });
});

describe("dropping things that are not one document", () => {
  it("turns away a picture on its own, says what to drop instead, and sends nothing", async () => {
    const { container } = mount();
    act(() => { listeners.docs!([]); listeners.folders!([]); });
    const picture = new File(["png"], "chart.png", { type: "image/png" });
    const page = new File(["<title>Q</title>"], "q.html", { type: "text/html" });
    fireEvent.drop(container.querySelector(".workspace-main")!, { dataTransfer: { types: ["Files"], files: [picture, page] } });
    await waitFor(() => expect(screen.getByText(/chart\.png: chart\.png isn’t a page/)).toBeTruthy());
    // The page beside it is still its own document, as dropped files always were.
    await waitFor(() => expect(uploadDoc).toHaveBeenCalledTimes(1));
    expect((uploadDoc.mock.calls[0] as unknown as [{ file: File }])[0].file).toBe(page);
  });
});

describe("a folder this account is not a member of", () => {
  it("is handed to the shared-folder page once its folders and the platform folders have arrived, and never before", async () => {
    // Before the folders land, every folder looks foreign; deciding then would
    // send a member to the stranger's page for one frame. Built in is listed
    // on its own (SPEC §26), and nobody is a member of it but its keepers.
    let answer!: () => void;
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((resolve) => {
      answer = () => resolve(new Response(JSON.stringify({ builtIn: [], folders: [] }), { status: 200 }));
    })));
    mountAt("/folder/theirs?k=key");
    expect(screen.queryByText("SHARED FOLDER")).toBeNull();
    act(() => listeners.docs?.([]));
    act(() => listeners.folders?.([]));
    await act(async () => {});
    expect(screen.queryByText("SHARED FOLDER")).toBeNull();
    await act(async () => answer());
    expect(screen.getByText("SHARED FOLDER")).toBeTruthy();
  });

  it("still goes to the shared-folder page when the platform folders cannot be listed", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 503 })));
    mountAt("/folder/theirs?k=key");
    act(() => listeners.docs?.([]));
    act(() => listeners.folders?.([]));
    await act(async () => {});
    expect(screen.getByText("SHARED FOLDER")).toBeTruthy();
  });

  it("is the workspace for a member, whatever key the URL carries", () => {
    mountAt("/folder/mine?k=key");
    act(() => listeners.docs?.([]));
    act(() =>
      listeners.folders?.([folderMeta({ folderId: "mine", name: "Mine" })]),
    );
    expect(screen.queryByText("SHARED FOLDER")).toBeNull();
  });
});

describe("the open folder's own actions", () => {
  function openFolder(folders: FolderMeta[]) {
    const view = mountAt("/folder/plans");
    act(() => listeners.docs?.([]));
    act(() => listeners.folders?.(folders));
    return view;
  }

  it("lets its owner share it from inside, without going up a level to its card", async () => {
    openFolder([folderMeta()]);
    fireEvent.click(screen.getByRole("button", { name: "Share" }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
  });

  it("offers everything the card's menu does except Open, and Share only once", () => {
    openFolder([folderMeta()]);
    fireEvent.click(screen.getByRole("button", { name: "Folder actions" }));
    const items = screen.getAllByRole("menuitem").map((b) => b.textContent);
    expect(items).toEqual(["Rename…", "Move…", "Folder design…", "Move to Trash"]);
  });

  it("offers Folder design… on a Documents folder to its owner and editors, and opens it", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ yours: [], shared: [], usedBefore: [], builtIn: [] }), { status: 200 })));
    openFolder([folderMeta()]);
    fireEvent.click(screen.getByRole("button", { name: "Folder actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Folder design…" }));
    expect(await screen.findByRole("dialog", { name: "Design of “Plans”" })).toBeTruthy();
  });

  it("says who may choose another's folder's design, and offers none in Templates", () => {
    const { unmount } = openFolder([folderMeta({ ownerEmail: "dana@example.com", members: ["dana@example.com", "me@example.com"] })]);
    fireEvent.click(screen.getByRole("button", { name: "Folder actions" }));
    const design = screen.getByRole("menuitem", { name: "Folder design…" }) as HTMLButtonElement;
    expect([design.disabled, design.title]).toEqual([true, "Only Dana and the folder's editors can choose its design."]);
    unmount();
    openFolder([folderMeta({ kind: "template" })]);
    fireEvent.click(screen.getByRole("button", { name: "Folder actions" }));
    expect(screen.queryByRole("menuitem", { name: "Folder design…" })).toBeNull();
  });

  it("starts a document's Share with who its folder lets read it, worded as the viewer's Share words it", async () => {
    mountAt("/folder/plans");
    act(() => listeners.folders?.([folderMeta({ members: ["me@example.com", "dana@example.com"] })]));
    act(() => listeners.docs?.([docMeta({ docId: "filed", title: "Plan filed", folderId: "plans", ownerEmail: "me@example.com", ownerUid: "u-me" })]));
    fireEvent.click(screen.getByRole("button", { name: "List" }));
    const row = screen.getByText("Plan filed").closest('[role="row"]') as HTMLElement;
    fireEvent.click(within(row).getByRole("button", { name: "Actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Share…" }));
    await screen.findByRole("dialog");
    const line = document.querySelector("[data-readership]");
    expect(line?.getAttribute("data-readership")).toBe("shared");
    expect(line?.textContent).toMatch(/Shared through Plans/);
  });

  it("says who reads a document on GitHub in its Share, through the folder it is filed in, and names no repository when the root is out of sight", async () => {
    const root = folderMeta({ folderId: "hb", name: "Handbook", sync: { root: "hb", conn: "c1", isRoot: true, state: "connected", repo: "acme/handbook", branch: "main", path: "", visibility: "private" } });
    const sub = folderMeta({ folderId: "plans", name: "Plans", parentId: "hb", ancestors: ["hb"], depth: 1, sync: { root: "hb", conn: "c1" } });
    const share = async (folders: FolderMeta[]) => {
      mountAt("/folder/plans");
      act(() => listeners.folders?.(folders));
      // No marker of its own: the folder it is filed in decides.
      act(() => listeners.docs?.([docMeta({ docId: "filed", title: "Plan filed", folderId: "plans", ownerEmail: "me@example.com", ownerUid: "u-me" })]));
      fireEvent.click(screen.getByRole("button", { name: "List" }));
      const row = screen.getByText("Plan filed").closest('[role="row"]') as HTMLElement;
      fireEvent.click(within(row).getByRole("button", { name: "Actions" }));
      fireEvent.click(screen.getByRole("menuitem", { name: "Share…" }));
      await screen.findByRole("dialog");
      return document.querySelector("[data-github]")?.textContent;
    };
    expect(await share([root, sub])).toBe("acme/handbook on GitHubPrivate: only the people with access to it on GitHub can read it.");
  });

  it("falls back to GitHub alone in Share when the root is not in the person's list", async () => {
    const sub = folderMeta({ folderId: "plans", name: "Plans", sync: { root: "hb", conn: "c1" } });
    mountAt("/folder/plans");
    act(() => listeners.folders?.([sub]));
    act(() => listeners.docs?.([docMeta({ docId: "filed", title: "Plan filed", folderId: "plans", ownerEmail: "me@example.com", ownerUid: "u-me" })]));
    fireEvent.click(screen.getByRole("button", { name: "List" }));
    const row = screen.getByText("Plan filed").closest('[role="row"]') as HTMLElement;
    fireEvent.click(within(row).getByRole("button", { name: "Actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Share…" }));
    await screen.findByRole("dialog");
    expect(document.querySelector("[data-github]")?.textContent).toBe("GitHubWho can read it there is set on GitHub.");
  });

  it("opens Share on a document somebody shared with me, to read who owns it and who has access", async () => {
    mountAt("/folder/plans");
    act(() => listeners.folders?.([folderMeta({ members: ["me@example.com", "dana@example.com"] })]));
    act(() => listeners.docs?.([docMeta({ docId: "theirs", title: "Their plan", folderId: "plans", ownerEmail: "dana@example.com", ownerUid: "u-dana", viewers: ["me@example.com"], members: ["dana@example.com", "me@example.com"] })]));
    fireEvent.click(screen.getByRole("button", { name: "List" }));
    const row = screen.getByText("Their plan").closest('[role="row"]') as HTMLElement;
    fireEvent.click(within(row).getByRole("button", { name: "Actions" }));
    const share = screen.getByRole("menuitem", { name: "Share…" }) as HTMLButtonElement;
    expect(share.disabled).toBe(false);
    fireEvent.click(share);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Owner — cannot be removed").closest("li")?.textContent).toContain("dana@example.com");
    expect(within(dialog).getByText("me@example.com (you)")).toBeTruthy();
    expect(dialog.querySelector("#share-input")).toBeNull();
  });

  it("gives somebody else's folder no Share button, and says in the menu who can", () => {
    openFolder([folderMeta({ ownerEmail: "dana@example.com", members: ["dana@example.com", "me@example.com"] })]);
    expect(screen.queryByRole("button", { name: "Share" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Folder actions" }));
    const share = screen.getByRole("menuitem", { name: "Share…" }) as HTMLButtonElement;
    expect(share.disabled).toBe(true);
    expect(share.title).toBe("Only Dana can change sharing.");
    // Moving it is sharing everything in it with its new parent's readers.
    const move = screen.getByRole("menuitem", { name: "Move…" }) as HTMLButtonElement;
    expect([move.disabled, move.title]).toEqual([true, "Only Dana can move this folder: moving it changes who can read everything in it."]);
  });

  it("goes up a level when the folder being looked at goes to the Trash, rather than stay on one only its owner can see", () => {
    vi.stubGlobal("confirm", () => true);
    openFolder([folderMeta()]);
    fireEvent.click(screen.getByRole("button", { name: "Folder actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Move to Trash" }));
    expect(trashItem).toHaveBeenCalledWith("folder", "plans");
    expect(screen.getByText("EVERYTHING")).toBeTruthy();
  });

  it("goes up to its own space's root from a top-level folder of another space", () => {
    vi.stubGlobal("confirm", () => true);
    openFolder([folderMeta({ kind: "template" })]);
    fireEvent.click(screen.getByRole("button", { name: "Folder actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Move to Trash" }));
    expect(screen.getByText("TEMPLATES")).toBeTruthy();
  });

  it("asks before a folder goes, because it takes other people's documents, and does nothing when told no", () => {
    let asked = "";
    vi.stubGlobal("confirm", (message: string) => {
      asked = message;
      return false;
    });
    openFolder([folderMeta()]);
    fireEvent.click(screen.getByRole("button", { name: "Folder actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Move to Trash" }));
    expect({ asked, called: trashItem.mock.calls.length }).toEqual({
      asked: "Move “Plans” and everything in it to the Trash? Anything in it that other people own goes too, and each of them can restore their own.",
      called: 0,
    });
  });

  it("is not shown on the workspace's top level, which is no folder at all", () => {
    mount();
    act(() => listeners.docs?.([]));
    act(() => listeners.folders?.([folderMeta()]));
    expect(screen.queryByRole("button", { name: "Folder actions" })).toBeNull();
  });
});

describe("GitHub sync from a folder", () => {
  const STATE = "S".repeat(43);
  const VERIFIED = { login: "octo", repos: [{ id: 1, fullName: "acme/handbook", private: true, visibility: "private", defaultBranch: "main", installationId: 9 }] };
  let posted: Array<Record<string, unknown>> = [];
  let releaseFinish: (() => void) | null = null;

  /** The server: GitHub sync on or off for this caller, the ops it answers, and the platform listing for the rest. */
  function serve({ available, holdFinish = false, verified = VERIFIED }: { available: boolean; holdFinish?: boolean; verified?: unknown }) {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.startsWith("/github?")) return new Response(JSON.stringify({ available }), { status: 200 });
        if (url === "/github") {
          const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
          // What fills the window's lists is the dialog's own test's to judge (GitHubDialog.test.tsx).
          if (body.op === "branches") return new Response(JSON.stringify({ branches: ["main"], defaultBranch: "main" }), { status: 200 });
          if (body.op === "folders") return new Response(JSON.stringify({ folders: [] }), { status: 200 });
          posted.push(body);
          const reply = () => new Response(JSON.stringify(body.op === "status" ? { repoFullName: "acme/handbook", branch: "main", path: "docs", state: "connected", owner: true, mappings: [{ folderId: "plans", name: "Plans", path: "docs", state: "connected" }] } : verified), { status: 200 });
          if (body.op === "finish" && holdFinish) return new Promise<Response>((resolve) => (releaseFinish = () => resolve(reply())));
          return reply();
        }
        return new Response(JSON.stringify({ yours: [], shared: [], usedBefore: [], builtIn: [] }), { status: 200 });
      }),
    );
  }

  /** A public repository only, so the plain folder has to be made public first. */
  const PUBLIC_ONLY = { login: "octo", repos: [{ id: 2, fullName: "acme/site", private: false, visibility: "public", defaultBranch: "main", installationId: 9 }] };

  /** The address as the router has it, and how it got there. */
  function Where() {
    const at = useLocation();
    const how = useNavigationType();
    return <output data-testid="where" data-how={how}>{`${at.pathname}${at.search}${at.hash}`}</output>;
  }
  const where = () => screen.getByTestId("where");

  /** The folder's route as the app routes it, sign-in gate and all. */
  async function openFolderAt(path: string, folders: FolderMeta[], docs: DocMeta[] = []) {
    const view = render(
      <MemoryRouter initialEntries={[path]}>
        <ToastProvider>
          <Routes>
            <Route path="/folder/:folderId" element={<><WorkspaceRoute signedOut={<PublicFolder />} /><Where /></>} />
          </Routes>
        </ToastProvider>
      </MemoryRouter>,
    );
    act(() => listeners.docs?.(docs));
    act(() => listeners.folders?.(folders));
    await act(async () => {});
    return view;
  }
  const asksForAvailability = () => vi.mocked(fetch).mock.calls.filter(([url]) => String(url).startsWith("/github?")).length;

  const menuItems = () => {
    fireEvent.click(screen.getByRole("button", { name: "Folder actions" }));
    return screen.getAllByRole("menuitem").map((b) => b.textContent);
  };

  beforeEach(() => {
    posted = [];
    releaseFinish = null;
    (firebaseAuth as { currentUser?: unknown }).currentUser = { getIdToken: async () => "id-token-u1" };
  });
  afterEach(() => {
    delete (firebaseAuth as { currentUser?: unknown }).currentUser;
  });

  it("is offered to the folder's owner once the server says it is on", async () => {
    serve({ available: true });
    await openFolderAt("/folder/plans", [folderMeta()]);
    expect(menuItems()).toEqual(["Rename…", "Move…", "Folder design…", "Connect to GitHub…", "Move to Trash"]);
  });

  it("leaves the menu as it was while the server says it is off", async () => {
    serve({ available: false });
    await openFolderAt("/folder/plans", [folderMeta()]);
    expect(menuItems()).toEqual(["Rename…", "Move…", "Folder design…", "Move to Trash"]);
  });

  it("is hidden, not disabled, from anyone but the folder's owner", async () => {
    serve({ available: true });
    // A folder of their own too, so sync is on for this person: only Dana's folder may lack the item.
    await openFolderAt("/folder/plans", [
      folderMeta({ ownerEmail: "dana@example.com", members: ["dana@example.com", "me@example.com"] }),
      folderMeta({ folderId: "mine", name: "Mine" }),
    ]);
    await waitFor(() => expect(asksForAvailability()).toBe(1));
    await act(async () => {});
    expect(menuItems()).toEqual(["Share…", "Rename…", "Move…", "Folder design…", "Move to Trash"]);
  });

  it("is hidden inside a synced tree", async () => {
    serve({ available: true });
    await openFolderAt("/folder/plans", [folderMeta({ sync: { root: "handbook", conn: "c1" } })]);
    expect(menuItems()).toEqual(["Rename…", "Move…", "Folder design…", "Move to Trash"]);
  });

  it("is hidden on a built-in folder, even to its owner", async () => {
    serve({ available: true });
    await openFolderAt("/folder/plans", [folderMeta({ platform: true })]);
    expect(screen.queryByText("Connect to GitHub…")).toBeNull();
    expect(screen.queryByRole("button", { name: "Folder actions" })).toBeNull();
  });

  it("reads GitHub… on a mapping's root, and opens the connection", async () => {
    serve({ available: true });
    await openFolderAt("/folder/plans", [folderMeta({ sync: { root: "plans", conn: "c1", isRoot: true, state: "connected", repo: "acme/handbook", branch: "main", path: "docs" } })]);
    expect(menuItems()).toEqual(["Rename…", "Move…", "Folder design…", "GitHub…", "Move to Trash"]);
    fireEvent.click(screen.getByRole("menuitem", { name: "GitHub…" }));
    expect(await screen.findByRole("dialog", { name: "“Plans” on GitHub" })).toBeTruthy();
    await waitFor(() => expect(posted).toEqual([{ op: "status", folderId: "plans" }]));
  });

  it("a synced folder's needs-attention chip opens its GitHub window for the owner of its root, and says its sentence to anyone else", async () => {
    serve({ available: true });
    const root = { root: "plans", conn: "c1", isRoot: true, state: "connected", repo: "acme/handbook", branch: "main", path: "docs", attention: { count: 2, folders: { plans: 2 } } };
    await openFolderAt("/folder/plans", [folderMeta({ sync: root } as Partial<FolderMeta>)]);
    const head = document.querySelector(".workspace-head") as HTMLElement;
    await waitFor(() => expect(asksForAvailability()).toBe(1));
    await act(async () => {});
    fireEvent.click(within(head).getByRole("button", { name: "2 need attention" }));
    expect(await screen.findByRole("dialog", { name: "“Plans” on GitHub" })).toBeTruthy();
    await waitFor(() => expect(posted).toEqual([{ op: "status", folderId: "plans" }]));
  });

  it("a synced subfolder's needs-attention chip in the list layout opens its GitHub window for its owner, as its card's does", async () => {
    serve({ available: true });
    const root = { root: "plans", conn: "c1", isRoot: true, state: "connected", repo: "acme/handbook", branch: "main", path: "docs", attention: { count: 2, folders: { plans: 2 } } };
    await openFolderAt("/folder/top", [
      folderMeta({ folderId: "top", name: "Top" }),
      folderMeta({ parentId: "top", ancestors: ["top"], depth: 1, sync: root } as Partial<FolderMeta>),
    ]);
    await waitFor(() => expect(asksForAvailability()).toBe(1));
    await act(async () => {});
    fireEvent.click(screen.getByRole("button", { name: "List" }));
    const row = Array.from(document.querySelectorAll('[role="row"][data-kind="folder"]')).find((r) => r.textContent?.includes("Plans")) as HTMLElement;
    fireEvent.click(within(row).getByRole("button", { name: "2 need attention" }));
    expect(await screen.findByRole("dialog", { name: "“Plans” on GitHub" })).toBeTruthy();
  });

  it("someone else's synced folder's needs-attention chip says its sentence: its GitHub window isn't theirs", async () => {
    serve({ available: true });
    const root = { root: "plans", conn: "c1", isRoot: true, state: "connected", repo: "acme/handbook", branch: "main", path: "docs", attention: { count: 2, folders: { plans: 2 } } };
    await openFolderAt("/folder/plans", [
      folderMeta({ ownerEmail: "dana@example.com", members: ["dana@example.com", "me@example.com"], sync: root } as Partial<FolderMeta>),
      folderMeta({ folderId: "mine", name: "Mine" }),
    ]);
    await waitFor(() => expect(asksForAvailability()).toBe(1));
    await act(async () => {});
    const head = document.querySelector(".workspace-head") as HTMLElement;
    fireEvent.click(within(head).getByRole("button", { name: "2 need attention" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await screen.findByText(/2 items in Plans need attention/, { selector: ":not([title])" })).toBeTruthy();
  });

  it("opens Connect to GitHub… at its start", async () => {
    serve({ available: true });
    await openFolderAt("/folder/plans", [folderMeta()]);
    fireEvent.click(screen.getByRole("button", { name: "Folder actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Connect to GitHub…" }));
    expect(await screen.findByRole("dialog", { name: "Connect “Plans” to GitHub" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Continue on GitHub" })).toBeTruthy();
  });

  it("takes GitHub's code out of the address before the exchange answers, then opens at Choose once the server says sync is on", async () => {
    serve({ available: true, holdFinish: true });
    await openFolderAt(`/folder/plans?k=key#github=${STATE}&code=CODE`, [folderMeta()]);
    await waitFor(() => expect(posted).toEqual([{ op: "finish", state: STATE, code: "CODE" }]));
    expect(releaseFinish).not.toBeNull();
    expect(where().textContent).toBe("/folder/plans?k=key");
    // Replacing the entry, so Back never finds the code either.
    expect(where().dataset.how).toBe("REPLACE");
    await act(async () => releaseFinish!());
    expect(await screen.findByRole("heading", { name: "Where it syncs" })).toBeTruthy();
    expect(posted).toHaveLength(1);
  });

  it("takes the code out of the address when the way back lands signed out, before anything is asked", async () => {
    gate.now = "signed_out";
    serve({ available: true });
    // The browser's own address bar, which the router here only stands in for.
    window.history.replaceState(null, "", `/folder/plans?k=key#github=${STATE}&code=CODE`);
    try {
      await openFolderAt(`/folder/plans?k=key#github=${STATE}&code=CODE`, [folderMeta()]);
      expect(screen.getByText("PUBLIC FOLDER")).toBeTruthy();
      expect(`${window.location.pathname}${window.location.search}${window.location.hash}`).toBe("/folder/plans?k=key");
      expect(where().textContent).toBe("/folder/plans?k=key");
      expect(where().dataset.how).toBe("REPLACE");
      expect(posted).toEqual([]);
    } finally {
      window.history.replaceState(null, "", "/");
    }
  });

  it("drops a way back when the person leaves the folder before the server has answered, rather than opening it over another page", async () => {
    let answer!: () => void;
    serve({ available: true });
    const asked = vi.mocked(fetch).getMockImplementation()!;
    const held = new Promise<void>((resolve) => { answer = resolve; });
    vi.mocked(fetch).mockImplementation(async (url, init) => {
      if (String(url).startsWith("/github?")) await held;
      return asked(url, init);
    });
    let go!: ReturnType<typeof useNavigate>;
    const Go = () => { go = useNavigate(); return null; };
    render(
      <MemoryRouter initialEntries={[`/folder/plans#github=${STATE}&code=CODE`]}>
        <ToastProvider>
          <Go />
          <Routes>
            <Route path="/folder/:folderId" element={<WorkspaceRoute signedOut={<PublicFolder />} />} />
            <Route path="/everything" element={<WorkspaceRoute view="everything" />} />
          </Routes>
        </ToastProvider>
      </MemoryRouter>,
    );
    act(() => listeners.docs?.([]));
    act(() => listeners.folders?.([folderMeta()]));
    act(() => void go("/everything"));
    await act(async () => answer());
    await act(async () => {});
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(posted).toEqual([]);
  });

  it("says so when the folder the way back names isn't in the person's list, rather than doing nothing", async () => {
    serve({ available: true });
    await openFolderAt(`/folder/plans#github=${STATE}&code=CODE`, [folderMeta({ folderId: "other", name: "Other" })]);
    expect((await screen.findByRole("alert")).textContent).toContain("That folder isn't here any more, so it couldn't be connected.");
    expect(where().textContent).toBe("/folder/plans");
    expect(posted).toEqual([]);
  });

  it("asks whether sync is on once for the tab, however often the workspace mounts", async () => {
    serve({ available: true });
    const first = await openFolderAt("/folder/plans", [folderMeta()]);
    await waitFor(() => expect(asksForAvailability()).toBe(1));
    first.unmount();
    await openFolderAt("/folder/plans", [folderMeta()]);
    expect(menuItems()).toContain("Connect to GitHub…");
    expect(asksForAvailability()).toBe(1);
  });

  it("steps aside for Share on a folder that has to be public first, and comes back where it was", async () => {
    serve({ available: true, verified: PUBLIC_ONLY });
    await openFolderAt(`/folder/plans#github=${STATE}&code=CODE`, [folderMeta()]);
    await screen.findByRole("heading", { name: "Where it syncs" });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByRole("heading", { name: "Who can read it" });
    fireEvent.click(screen.getByRole("button", { name: "Open Share" }));
    const share = await screen.findByRole("dialog", { name: "Share “Plans”" });
    expect(screen.queryByRole("dialog", { name: "Connect “Plans” to GitHub" })).toBeNull();
    fireEvent.click(within(share).getByRole("button", { name: "Close" }));
    expect(await screen.findByRole("heading", { name: "Who can read it" })).toBeTruthy();
    expect(posted).toEqual([
      { op: "finish", state: STATE, code: "CODE" },
      { op: "verified", state: STATE },
    ]);
  });

  describe("links to GitHub's own pages", () => {
    const root = () => folderMeta({ folderId: "plans", name: "Plans", sync: { root: "plans", conn: "c1", isRoot: true, state: "connected", repo: "acme/handbook", branch: "main", path: "docs" } });
    const kid = () => folderMeta({ folderId: "kid", name: "Q1", parentId: "plans", sync: { root: "plans", conn: "c1" } });
    const link = () => screen.queryByRole("link", { name: /^Open on GitHub/ }) as HTMLAnchorElement | null;
    let opened: ReturnType<typeof vi.fn>;
    beforeEach(() => {
      opened = vi.fn();
      vi.stubGlobal("open", opened);
    });
    afterEach(() => vi.unstubAllGlobals());
    const actionsOf = () => {
      fireEvent.click(screen.getByRole("button", { name: "Actions" }));
      return screen.getAllByRole("menuitem").map((b) => b.textContent);
    };

    it("puts Open on GitHub in the header of a mapping's root and of a folder beneath it, each to its own path", async () => {
      serve({ available: true });
      await openFolderAt("/folder/plans", [root(), kid()], [sent()]);
      await waitFor(() => expect(link()).not.toBeNull());
      expect(link()!.textContent).toBe("Open on GitHub ↗");
      expect(link()!.getAttribute("aria-label")).toBe("Open on GitHub: docs");
      // The name holds the visible words, arrow aside (WCAG 2.5.3).
      expect(link()!.getAttribute("aria-label")).toContain(link()!.textContent!.replace(" ↗", ""));
      expect(link()!.getAttribute("href")).toBe("https://github.com/acme/handbook/tree/main/docs");
      expect([link()!.target, link()!.rel]).toEqual(["_blank", "noopener noreferrer"]);
      cleanup();
      forgetGitHubAvailability();
      await openFolderAt("/folder/kid", [root(), kid()], [sent()]);
      await waitFor(() => expect(link()).not.toBeNull());
      expect(link()!.getAttribute("aria-label")).toBe("Open on GitHub: docs/Q1");
      expect(link()!.getAttribute("href")).toBe("https://github.com/acme/handbook/tree/main/docs/Q1");
    });

    it("shows none outside a connected tree, or for a folder whose way up is out of the list", async () => {
      serve({ available: true });
      await openFolderAt("/folder/plans", [folderMeta()]);
      await act(async () => {});
      expect(link()).toBeNull();
      cleanup();
      await openFolderAt("/folder/kid", [kid()]);
      await act(async () => {});
      expect(link()).toBeNull();
    });

    it("shows them by the marker alone to a member the flag leaves out, who may not connect: the flag gates connecting, not disclosure", async () => {
      // Dana owns the synced folder; this person reads it, and the server says sync isn't available to them.
      serve({ available: false });
      const theirs = { ownerEmail: "dana@example.com", members: ["dana@example.com", "me@example.com"] };
      const doc = docMeta({ docId: "d1", title: "Plan", ownerEmail: "dana@example.com", folderId: "kid", sync: { root: "plans", conn: "c1", state: "synced", path: "docs/Q1/plan.md", sent: true } } as Partial<DocMeta>);
      await openFolderAt("/folder/kid", [root(), kid()].map((f) => ({ ...f, ...theirs })), [doc]);
      await waitFor(() => expect(link()).not.toBeNull());
      expect(link()!.getAttribute("href")).toBe("https://github.com/acme/handbook/tree/main/docs/Q1");
      expect(actionsOf().filter((t) => /on GitHub/.test(t ?? ""))).toEqual(["Open on GitHub ↗"]);
      fireEvent.click(screen.getByRole("menuitem", { name: "Open on GitHub ↗" }));
      expect(opened).toHaveBeenCalledWith("https://github.com/acme/handbook/blob/main/docs/Q1/plan.md", "_blank", "noopener,noreferrer");
    });

    it("shows them to an owner the flag leaves out, while connecting and managing stay the flag's", async () => {
      // This person owns the mapped root and an unsynced folder beside it, and the server says sync isn't available to them: the
      // links show by the marker, and neither GitHub… on the root nor Connect to GitHub… on the other folder is offered.
      serve({ available: false });
      const mine = folderMeta({ folderId: "mine", name: "Mine" });
      const doc = docMeta({ docId: "d1", title: "Plan", ownerEmail: "me@example.com", folderId: "plans", sync: { root: "plans", conn: "c1", state: "synced", path: "docs/plan.md", sent: true } } as Partial<DocMeta>);
      await openFolderAt("/folder/plans", [root(), mine], [doc]);
      await waitFor(() => expect(link()).not.toBeNull());
      expect(link()!.getAttribute("href")).toBe("https://github.com/acme/handbook/tree/main/docs");
      expect(actionsOf().filter((t) => /on GitHub/.test(t ?? ""))).toEqual(["Open on GitHub ↗"]);
      fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
      expect(menuItems()).toEqual(["Rename…", "Move…", "Folder design…", "Move to Trash"]);
      cleanup();
      await openFolderAt("/folder/mine", [root(), mine], [doc]);
      await waitFor(() => expect(asksForAvailability()).toBeGreaterThan(0));
      await act(async () => {});
      expect(menuItems()).toEqual(["Rename…", "Move…", "Folder design…", "Move to Trash"]);
    });

    it("sends a held loose page's Open on GitHub to the page itself, not a picture that sorts before it in there", async () => {
      serve({ available: true });
      const held = sent({ state: "held", reason: "changed-on-github", detail: ["docs/Q1/a.png"], there: ["docs/Q1/a.png", "docs/Q1/plan.md"] });
      await openFolderAt("/folder/kid", [root(), kid()], [held]);
      await waitFor(() => expect(link()).not.toBeNull());
      expect(actionsOf().filter((t) => /on GitHub/.test(t ?? ""))).toEqual(["Open on GitHub ↗"]);
      fireEvent.click(screen.getByRole("menuitem", { name: "Open on GitHub ↗" }));
      expect(opened).toHaveBeenCalledWith("https://github.com/acme/handbook/blob/main/docs/Q1/plan.md", "_blank", "noopener,noreferrer");
    });

    const sent = (o: object = {}) => docMeta({ docId: "d1", title: "Plan", ownerEmail: "me@example.com", folderId: "kid", sync: { root: "plans", conn: "c1", state: "synced", path: "docs/Q1/plan.md", sent: true, ...o } } as Partial<DocMeta>);

    it("lists one Open on GitHub for a document sent there, opening its page beside, GitHub's Edit and History a click on from it", async () => {
      serve({ available: true });
      await openFolderAt("/folder/kid", [root(), kid()], [sent()]);
      await waitFor(() => expect(link()).not.toBeNull());
      expect(actionsOf().filter((t) => /on GitHub/.test(t ?? ""))).toEqual(["Open on GitHub ↗"]);
      fireEvent.click(screen.getByRole("menuitem", { name: "Open on GitHub ↗" }));
      expect(opened).toHaveBeenCalledWith("https://github.com/acme/handbook/blob/main/docs/Q1/plan.md", "_blank", "noopener,noreferrer");
    });

    it("opens a directory document's directory, and lists nothing for a document never sent or with no file there", async () => {
      serve({ available: true });
      await openFolderAt("/folder/kid", [root(), kid()], [sent({ path: "docs/Q1/deck" })]);
      await waitFor(() => expect(link()).not.toBeNull());
      expect(actionsOf().filter((t) => /on GitHub/.test(t ?? ""))).toEqual(["Open on GitHub ↗"]);
      fireEvent.click(screen.getByRole("menuitem", { name: "Open on GitHub ↗" }));
      expect(opened).toHaveBeenCalledWith("https://github.com/acme/handbook/blob/main/docs/Q1/deck", "_blank", "noopener,noreferrer");
      cleanup();
      for (const never of [{ sent: undefined }, { state: "held", reason: "changed-on-github", there: [] }, { state: "held", reason: "removed-on-github" }]) {
        // Ready once the header shows for a document GitHub has; then the one under test takes its place in the list.
        forgetGitHubAvailability();
        await openFolderAt("/folder/kid", [root(), kid()], [sent()]);
        await waitFor(() => expect(link()).not.toBeNull());
        act(() => listeners.docs?.([sent(never)]));
        await act(async () => {});
        expect(actionsOf().filter((t) => /on GitHub/.test(t ?? ""))).toEqual([]);
        // GitHub holds nothing beneath the folder either, so its header doesn't link there.
        expect(link()).toBeNull();
        cleanup();
      }
    });

    it("links the header only while GitHub holds something beneath the folder: never an empty one, one never sent, or one renamed here before a pass sends it", async () => {
      serve({ available: true });
      // Ready once the header shows for a document GitHub has beneath the folder.
      await openFolderAt("/folder/kid", [root(), kid()], [sent()]);
      await waitFor(() => expect(link()).not.toBeNull());
      // Empty: git keeps no empty directory, so GitHub has nothing at docs/Q1.
      act(() => listeners.docs?.([]));
      await act(async () => {});
      expect(link()).toBeNull();
      // Its only document not sent yet.
      act(() => listeners.docs?.([sent({ sent: undefined })]));
      await act(async () => {});
      expect(link()).toBeNull();
      // Its first document sent.
      act(() => listeners.docs?.([sent()]));
      await act(async () => {});
      expect(link()?.getAttribute("href")).toBe("https://github.com/acme/handbook/tree/main/docs/Q1");
      // Renamed here, while its document still names the directory GitHub has.
      act(() => listeners.folders?.([root(), { ...kid(), name: "Q1 goals" }]));
      await act(async () => {});
      expect(link()).toBeNull();
      // Sent again under its new name.
      act(() => listeners.docs?.([sent({ path: "docs/Q1 goals/plan.md" })]));
      await act(async () => {});
      expect(link()?.getAttribute("href")).toBe("https://github.com/acme/handbook/tree/main/docs/Q1%20goals");
    });
  });

  describe("a synced folder's README", () => {
    const ROOT = { root: "plans", conn: "c1", isRoot: true, state: "connected", repo: "acme/handbook", branch: "main", path: "docs" } as const;
    const synced = (o: Partial<FolderMeta> = {}) => folderMeta({ sync: { ...ROOT }, readme: "r1", ...o });
    const readme = (o: Partial<DocMeta> = {}) => docMeta({ docId: "r1", title: "Plans", folderId: "plans", fileName: "README.md", sync: { root: "plans", conn: "c1", state: "synced", version: "v4" }, ...o } as Partial<DocMeta>);
    const plan = () => docMeta({ docId: "plan", title: "Plan", folderId: "plans", fileName: "plan.md", sync: { root: "plans", conn: "c1", state: "synced", version: "v4" } } as Partial<DocMeta>);
    const frame = () => document.querySelector("iframe.folder-readme-frame");
    const add = () => screen.queryByRole("button", { name: "Add a README" });

    it("shows the README the pass points at below the folder's list, framed with no script", async () => {
      serve({ available: true });
      await openFolderAt("/folder/plans", [synced()], [plan(), readme()]);
      await waitFor(() => expect(frame()).not.toBeNull());
      expect(frame()!.getAttribute("sandbox")).toBe("allow-same-origin allow-popups allow-popups-to-escape-sandbox");
      expect(frame()!.getAttribute("src")).toBe("/content/r1/v4/index.html");
      // Below the list, as GitHub shows a directory's README: after every row and the list's end.
      const row = screen.getByText("Plan").closest(".doc-card, .doc-row")!;
      expect(row.compareDocumentPosition(frame()!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(add()).toBeNull();
    });

    it("shows none in a folder outside a connected tree, whatever its record and its documents still say (O2)", async () => {
      serve({ available: true });
      await openFolderAt("/folder/plans", [folderMeta({ readme: "r1" } as Partial<FolderMeta>)], [readme({ sync: undefined }), docMeta({ docId: "plan", title: "Plan", folderId: "plans" })]);
      await act(async () => {});
      expect(frame()).toBeNull();
      expect(add()).toBeNull();
      expect(document.body.textContent).not.toMatch(/README/);
    });

    it("offers Add a README below the list to the folder's editors when it has none, and to nobody else", async () => {
      serve({ available: true });
      await openFolderAt("/folder/plans", [synced({ readme: undefined })], [plan()]);
      await waitFor(() => expect(add()).not.toBeNull());
      expect(screen.getByText("This folder has no README.")).toBeTruthy();
      const row = screen.getByText("Plan").closest(".doc-card, .doc-row")!;
      expect(row.compareDocumentPosition(add()!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      cleanup();
      forgetGitHubAvailability();
      await openFolderAt("/folder/plans", [synced({ readme: undefined, ownerEmail: "dana@example.com", members: ["dana@example.com", "me@example.com"], editorMembers: ["dana@example.com"] } as Partial<FolderMeta>)], [plan()]);
      await act(async () => {});
      expect(add()).toBeNull();
      expect(screen.queryByText("This folder has no README.")).toBeNull();
    });

    it("offers Add a README on an empty synced folder's empty state to its editors, and hides the frame during a search", async () => {
      serve({ available: true });
      await openFolderAt("/folder/plans", [synced({ readme: undefined })], []);
      await waitFor(() => expect(add()).not.toBeNull());
      expect(screen.getByText(EMPTY)).toBeTruthy();
      expect(screen.getByText("This folder has no README.")).toBeTruthy();
      cleanup();
      forgetGitHubAvailability();
      await openFolderAt("/folder/plans", [synced({ readme: undefined, ownerEmail: "dana@example.com", members: ["dana@example.com", "me@example.com"], editorMembers: ["dana@example.com"] } as Partial<FolderMeta>)], []);
      await act(async () => {});
      expect(screen.getByText(EMPTY)).toBeTruthy();
      expect(add()).toBeNull();
      cleanup();
      forgetGitHubAvailability();
      await openFolderAt("/folder/plans", [synced()], [plan(), readme()]);
      await waitFor(() => expect(frame()).not.toBeNull());
      fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Plan" } });
      expect(frame()).toBeNull();
    });
  });

  it("opens with a failure when GitHub sent the person back without connecting, and takes that out of the address too", async () => {
    serve({ available: true });
    await openFolderAt("/folder/plans#github=failed", [folderMeta()]);
    expect(where().textContent).toBe("/folder/plans");
    expect(where().dataset.how).toBe("REPLACE");
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toMatch(/GitHub didn't connect/);
    expect(posted).toEqual([]);
  });

  it("opens with the owners' request when GitHub says the person asked one, and takes that out of the address too", async () => {
    serve({ available: true });
    await openFolderAt("/folder/plans#github=requested", [folderMeta()]);
    expect(where().textContent).toBe("/folder/plans");
    expect(where().dataset.how).toBe("REPLACE");
    const dialog = await screen.findByRole("dialog", { name: "Connect “Plans” to GitHub" });
    expect(within(dialog).getByRole("status").textContent).toMatch(/^Your request is with the organisation's owners\./);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(posted).toEqual([]);
  });

  it("carries on from the welcome page's hand-off at Who can read it, once: a later visit opens nothing", async () => {
    serve({ available: true });
    handOff({ folderId: "plans", state: STATE, draft: { repoId: 1, branch: "main", rows: [{ folderId: "plans", path: "docs" }] } });
    const first = await openFolderAt("/folder/plans", [folderMeta()]);
    expect(await screen.findByRole("heading", { name: "Who can read it" })).toBeTruthy();
    expect(posted).toEqual([{ op: "verified", state: STATE }]);
    first.unmount();
    posted.length = 0;
    await openFolderAt("/folder/plans", [folderMeta()]);
    await waitFor(() => expect(asksForAvailability()).toBeGreaterThan(0));
    await act(async () => {});
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(posted).toEqual([]);
  });

  it("leaves a hand-off for another folder alone, and never opens it here", async () => {
    serve({ available: true });
    handOff({ folderId: "elsewhere", state: STATE, draft: { repoId: 1, branch: "main", rows: [{ folderId: "elsewhere", path: "" }] } });
    try {
      await openFolderAt("/folder/plans", [folderMeta()]);
      await act(async () => {});
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(posted).toEqual([]);
    } finally {
      handOff(null);
    }
  });

  it("shows nothing of GitHub for a way back while sync is off for the account, made-up or not, and still takes it out of the address", async () => {
    // Anyone can send a link that looks like a way back; with sync off, no screen may show anything of GitHub (SPEC §27, O1).
    for (const back of [`#github=${STATE}&code=CODE`, "#github=failed", "#github=requested"]) {
      serve({ available: false });
      forgetGitHubAvailability();
      const view = await openFolderAt(`/folder/plans?k=key${back}`, [folderMeta()]);
      await waitFor(() => expect(asksForAvailability()).toBe(1));
      await act(async () => {});
      expect(where().textContent, back).toBe("/folder/plans?k=key");
      expect(where().dataset.how, back).toBe("REPLACE");
      expect(screen.queryByRole("dialog"), back).toBeNull();
      expect(screen.queryByRole("alert"), back).toBeNull();
      expect(document.body.textContent, back).not.toMatch(/GitHub/);
      expect(posted, back).toEqual([]);
      view.unmount();
    }
  });
});

describe("each card's length and last update", () => {
  it("says how long it is, when its content last changed, and what changed it when that was not a person", () => {
    mount();
    act(() =>
      listeners.docs?.([
        docMeta({ docId: "by-cli", title: "By the CLI", currentVersion: "v3", latest: { version: "v3", at: null, byEmail: "ana@example.com", channel: "cli", via: "CLI on mbp", origin: "upload", words: 2380 } } as Partial<DocMeta>),
        docMeta({ docId: "by-hand", title: "By hand", currentVersion: "v1", latest: { version: "v1", at: null, byEmail: "ana@example.com", channel: "web", origin: "edit", words: 40 } } as Partial<DocMeta>),
        docMeta({ docId: "older", title: "Not summarized yet", updatedAt: { toMillis: () => 1, toDate: () => new Date(1) } as never }),
      ]),
    );
    act(() => listeners.folders?.([]));
    const card = (title: string) => screen.getByText(title).closest(".doc-card") as HTMLElement;
    expect(card("By the CLI").querySelector(".doc-card-meta")?.textContent).toContain("10 min read");
    expect(card("By the CLI").querySelector(".badge-automated")?.textContent).toBe("agent");
    expect(card("By the CLI").querySelector(".badge-automated")?.getAttribute("title")).toContain("CLI on mbp");
    expect(card("By the CLI").querySelector(".doc-card-meta")?.textContent).not.toContain("CLI on mbp");
    expect(card("By hand").querySelector(".doc-card-meta")?.textContent).toContain("1 min read");
    expect(card("By hand").querySelector(".badge-automated")).toBeNull();
    const older = card("Not summarized yet").querySelector(".doc-card-meta")?.textContent ?? "";
    expect(older).toContain("Updated just now");
    expect(older).not.toContain("min read");
  });
});


describe("the list layout", () => {
  const rows = (container: HTMLElement) =>
    Array.from(container.querySelectorAll<HTMLElement>('[role="rowgroup"]:not(.doc-table-head) [role="row"]'));
  const cell = (row: HTMLElement, col: string) => row.querySelector<HTMLElement>(`[data-col="${col}"]`)?.textContent ?? null;
  const land = (docs: DocMeta[], folders: FolderMeta[] = []) => {
    act(() => listeners.folders!(folders));
    act(() => listeners.docs!(docs));
  };

  it("starts as the grid, and once chosen is still the list after leaving and coming back", () => {
    // Opening a document unmounts the workspace; coming back mounts it again,
    // in the same page. That sequence is the one a person performs.
    const first = mount();
    land([docMeta()]);
    expect(first.container.querySelector(".doc-grid")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Grid" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "List" }));
    expect(screen.getByRole("table", { name: "Documents" })).toBeTruthy();
    expect(first.container.querySelector(".doc-grid")).toBeNull();
    first.unmount();

    const again = mount();
    land([docMeta()]);
    expect(screen.getByRole("button", { name: "List" }).getAttribute("aria-pressed")).toBe("true");
    expect(rows(again.container)).toHaveLength(1);
  });

  it("gives each document its owner, its reads and its menu, and each folder its people", () => {
    const { container } = mount();
    fireEvent.click(screen.getByRole("button", { name: "List" }));
    land(
      [
        docMeta({ docId: "mine", title: "Mine", ownerEmail: "me@example.com", stats: { views: 7 } as never }),
        docMeta({ docId: "theirs", title: "Theirs" }),
      ],
      [folderMeta()],
    );
    const [folderRow, mineRow, theirsRow] = rows(container);
    expect(folderRow.getAttribute("data-kind")).toBe("folder");
    expect(cell(folderRow, "people")).toBe("1 person");
    expect(cell(mineRow, "owner")).toBe("You");
    expect(cell(mineRow, "reads")).toBe("7");
    // By short name, the address the cell's tooltip (ADR 0040).
    expect(cell(theirsRow, "owner")).toBe("Ana");
    expect(theirsRow.querySelector('[data-col="owner"]')?.getAttribute("title")).toBe("ana@example.com");
    expect(cell(theirsRow, "reads")).toBe("0");
    expect(mineRow.querySelector('a.doc-row-title')?.getAttribute("href")).toBe("/d/mine");
    const thumb = mineRow.querySelector<HTMLAnchorElement>("a.doc-row-thumb")!;
    expect(thumb.tabIndex).toBe(-1);
    expect(thumb.getAttribute("aria-hidden")).toBe("true");
    expect(mineRow.querySelector('button[aria-label="Actions"]')).not.toBeNull();
  });

  it("keeps a filed document's owner, update and reads in their columns, and says under its owner who added it", () => {
    // The mark once stood in for all three cells, as Recent's reason does, and
    // every cell after it moved a column left: the menu sat under Updated.
    const { container } = mountAt("/folder/mine");
    fireEvent.click(screen.getByRole("button", { name: "List" }));
    land(
      [
        docMeta({
          docId: "filed",
          title: "Filed by me",
          folderId: "theirs-private",
          placedIn: ["mine"],
          placements: [{ folderId: "mine", byUid: "u1" }],
          updatedAt: (Date.now() - 60_000) as never,
          stats: { views: 3 } as never,
        }),
        docMeta({ docId: "home", title: "Kept here", folderId: "mine", ownerEmail: "me@example.com" }),
      ],
      [folderMeta({ folderId: "mine", name: "Mine", ownerEmail: "me@example.com", members: ["me@example.com"] })],
    );
    const row = (title: string) => rows(container).find((r) => r.textContent?.includes(title)) as HTMLElement;
    const cols = (r: HTMLElement) => Array.from(r.querySelectorAll(":scope > [data-col]")).map((c) => c.getAttribute("data-col"));
    const filed = row("Filed by me");
    expect(cols(filed)).toEqual(cols(row("Kept here")));
    expect(cols(filed)).toEqual(["name", "owner", "updated", "reads", "summary", "actions"]);
    const owner = filed.querySelector<HTMLElement>('[data-col="owner"]')!;
    expect(owner.firstElementChild?.textContent).toBe("Ana");
    expect(owner.querySelector("[data-added-by]")?.textContent).toBe("Added by you");
    expect(cell(filed, "updated")).toContain("Updated");
    expect(cell(filed, "reads")).toBe("3");
    expect(cell(row("Kept here"), "owner")).toBe("You");
  });

  it("says where each one is filed once a search reaches into every folder, a folder it cannot open included", () => {
    const { container } = mount();
    fireEvent.click(screen.getByRole("button", { name: "List" }));
    land(
      [
        docMeta({ docId: "top", title: "Plan at the top", folderId: null }),
        docMeta({ docId: "filed", title: "Plan filed", folderId: "plans" }),
        docMeta({ docId: "hidden", title: "Plan in someone else's folder", folderId: "not-mine" }),
      ],
      [folderMeta()],
    );
    expect(screen.queryByRole("columnheader", { name: "Folder" })).toBeNull();
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "plan" } });
    expect(screen.getByRole("columnheader", { name: "Folder" })).toBeTruthy();
    const where = Object.fromEntries(
      rows(container)
        .filter((r) => r.getAttribute("data-kind") !== "folder")
        .map((r) => [r.querySelector(".doc-row-title")!.textContent, cell(r, "location")]),
    );
    expect(where).toEqual({
      "Plan at the top": "Documents",
      "Plan filed": "Plans",
      "Plan in someone else's folder": "A folder you can't open",
    });
  });

  it("shows the same place on a card while a search is on, and none without one", () => {
    const { container } = mount();
    land([docMeta({ docId: "filed", title: "Plan filed", folderId: "plans" })], [folderMeta()]);
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "plan" } });
    const card = screen.getByText("Plan filed").closest(".doc-card") as HTMLElement;
    expect(card.querySelector(".doc-card-location")?.textContent).toBe("Plans");
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "" } });
    expect(container.querySelector(".doc-card-location")).toBeNull();
  });

  it("sorts from a column header, says which sort is on, and remembers it", () => {
    const first = mount();
    fireEvent.click(screen.getByRole("button", { name: "List" }));
    land([
      docMeta({ docId: "b", title: "Bravo" }),
      docMeta({ docId: "a", title: "alpha" }),
    ]);
    const sort = () => (screen.getByLabelText("Sort") as HTMLSelectElement).value;
    expect(sort()).toBe("recent");
    expect(screen.getByRole("columnheader", { name: /Updated/ }).getAttribute("aria-sort")).toBe("descending");
    fireEvent.click(screen.getByRole("button", { name: /^Name/ }));
    expect(sort()).toBe("name");
    expect(screen.getByRole("columnheader", { name: /Name/ }).getAttribute("aria-sort")).toBe("ascending");
    expect(screen.getByRole("columnheader", { name: /Updated/ }).getAttribute("aria-sort")).toBeNull();
    expect(rows(first.container).map((r) => r.querySelector(".doc-row-title")!.textContent)).toEqual(["alpha", "Bravo"]);
    first.unmount();

    mount();
    land([docMeta()]);
    expect(sort()).toBe("name");
  });

  it("files a document dropped on a folder's row into that folder", async () => {
    const { container } = mount();
    fireEvent.click(screen.getByRole("button", { name: "List" }));
    land([], [folderMeta()]);
    const file = new File(["<title>Q4</title>"], "q4.html", { type: "text/html" });
    fireEvent.drop(rows(container)[0], { dataTransfer: { types: ["Files"], files: [file] } });
    await waitFor(() => expect(uploadDoc).toHaveBeenCalledTimes(1));
    const [, options] = uploadDoc.mock.calls[0] as unknown as [unknown, { folderId?: string | null }];
    expect(options.folderId).toBe("plans");
  });

  it("still switches, for this visit, in a browser that blocks storage", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    mount();
    land([docMeta()]);
    fireEvent.click(screen.getByRole("button", { name: "List" }));
    expect(screen.getByRole("table", { name: "Documents" })).toBeTruthy();
    vi.restoreAllMocks();
  });
});

describe("the sort that reads the record's last read", () => {
  it("says it means anyone's read, not yours", () => {
    mount();
    const labels = Array.from((screen.getByLabelText("Sort") as HTMLSelectElement).options).map((o) => o.textContent);
    expect(labels).toEqual(["Recently updated", "Name", "Most read", "Last read by anyone"]);
  });
});

describe("Recent", () => {
  const HOUR = 3_600_000;
  const ts = (ms: number) => ({ toMillis: () => ms, toDate: () => new Date(ms) }) as never;
  /** A document whose current version was published `ago` ms before now, by `by`. */
  const published = (docId: string, ago: number, by = "ana@example.com", overrides: Partial<DocMeta> = {}) =>
    docMeta({
      docId,
      title: docId,
      currentVersion: "v2",
      latest: { version: "v2", at: ts(Date.now() - ago), byEmail: by, channel: "web", origin: "upload" },
      ...overrides,
    } as Partial<DocMeta>);
  const titles = (container: HTMLElement) =>
    Array.from(container.querySelectorAll(".doc-row-title, .doc-card-title")).map((e) => e.textContent);
  /** A quick filter, found in its own group: the rail has a Shared with me too. */
  const filter = (name: string) => within(screen.getByRole("group", { name: "Show only" })).getByRole("button", { name });
  const land = async (docs: DocMeta[], folders: FolderMeta[] = []) => {
    act(() => listeners.folders!(folders));
    act(() => listeners.docs!(docs));
    await act(async () => {});
  };

  it("lists what you read and what got a new version, newest first, as rows, each saying why it is there", async () => {
    reading.mockImplementation(async () => new Map([["read-it", Date.now() - HOUR]]));
    const { container } = mount("recent");
    await land([published("read-it", 5 * 24 * HOUR), published("changed", 2 * HOUR), published("quiet", 40 * 24 * HOUR)]);
    expect(reading).toHaveBeenCalledWith("u1", 100);
    expect(screen.getByRole("heading", { level: 1, name: "Recent" })).toBeTruthy();
    expect(screen.getByRole("table", { name: "Documents" })).toBeTruthy();
    expect(titles(container)).toEqual(["read-it", "changed"]);
    const why = (title: string) =>
      (screen.getByText(title).closest('[role="row"]') as HTMLElement).querySelector('[data-col="why"]')?.textContent;
    expect(why("read-it")).toBe("You read it just now");
    expect(why("changed")).toBe("New version just now by Ana");
  });

  it("marks what someone else published after you read it, and not what you published yourself", async () => {
    reading.mockImplementation(
      async () =>
        new Map([
          ["theirs", Date.now() - 3 * HOUR],
          ["mine", Date.now() - 3 * HOUR],
        ]),
    );
    mount("recent");
    await land([published("theirs", HOUR), published("mine", HOUR, "me@example.com")]);
    const row = (title: string) => screen.getByText(title).closest('[role="row"]') as HTMLElement;
    expect(row("theirs").textContent).toContain("New since you read it");
    expect(row("mine").textContent).not.toContain("New since you read it");
    expect(row("mine").textContent).toContain("by you");
  });

  it("says New from GitHub of a document GitHub brought that you have not read", async () => {
    mount("recent");
    const arrived = published("arrived", HOUR, "me@example.com", {
      currentVersion: "v1",
      latest: { version: "v1", at: ts(Date.now() - HOUR), byEmail: "me@example.com", channel: "github", origin: "upload" },
    } as Partial<DocMeta>);
    await land([arrived, published("mine", HOUR, "me@example.com", { currentVersion: "v1", latest: { version: "v1", at: ts(Date.now() - HOUR), byEmail: "me@example.com", channel: "web", origin: "upload" } } as Partial<DocMeta>)]);
    const chip = (title: string) => (screen.getByText(title).closest('[role="row"]') as HTMLElement).querySelector(".recent-new")?.textContent ?? null;
    expect(chip("arrived")).toBe("New from GitHub");
    expect(chip("mine")).toBeNull();
  });

  it("narrows with filters that combine, and keeps them for the next visit", async () => {
    reading.mockImplementation(async () => new Map([["read-mine", Date.now() - HOUR], ["read-theirs", Date.now() - 2.5 * HOUR]]));
    const docs = [
      published("read-mine", 2 * HOUR, "me@example.com", { ownerEmail: "me@example.com" }),
      published("read-theirs", 3 * HOUR),
      published("unread-theirs", 5 * HOUR),
    ];
    const first = mount("recent");
    await land(docs);
    expect(titles(first.container)).toEqual(["read-mine", "read-theirs", "unread-theirs"]);
    fireEvent.click(filter("Opened by me"));
    expect(titles(first.container)).toEqual(["read-mine", "read-theirs"]);
    fireEvent.click(filter("Shared with me"));
    expect(titles(first.container)).toEqual(["read-theirs"]);
    fireEvent.click(filter("New since I read"));
    expect(titles(first.container)).toEqual([]);
    expect(screen.getByText("Nothing matches these filters.")).toBeTruthy();
    fireEvent.click(filter("New since I read"));
    first.unmount();

    const again = mount("recent");
    await land(docs);
    expect(filter("Opened by me").getAttribute("aria-pressed")).toBe("true");
    expect(filter("Shared with me").getAttribute("aria-pressed")).toBe("true");
    expect(titles(again.container)).toEqual(["read-theirs"]);
    fireEvent.click(filter("New since I read"));
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(titles(again.container)).toEqual(["read-mine", "read-theirs", "unread-theirs"]);
    expect(["Opened by me", "Shared with me", "New since I read"].map((n) => filter(n).getAttribute("aria-pressed"))).toEqual(["false", "false", "false"]);
  });

  it("lists new versions alone, and says why, when your reads cannot be fetched", async () => {
    // The index still building after a deploy looks exactly like this.
    reading.mockImplementation(async () => {
      throw new Error("FAILED_PRECONDITION: The query requires an index.");
    });
    const { container } = mount("recent");
    await land([published("changed", 2 * HOUR), published("quiet", 40 * 24 * HOUR)]);
    expect(titles(container)).toEqual(["changed"]);
    expect(screen.getByText(/reading history isn't available just now, so this shows new versions only/)).toBeTruthy();
    expect((filter("Opened by me") as HTMLButtonElement).disabled).toBe(true);
    expect((filter("New since I read") as HTMLButtonElement).disabled).toBe(true);
    expect((filter("Shared with me") as HTMLButtonElement).disabled).toBe(false);
  });

  it("never calls itself empty before your reads have answered", async () => {
    let answer: (reads: Map<string, number>) => void = () => {};
    reading.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    const { container } = mount("recent");
    await land([]);
    expect(screen.queryByText("Nothing in the last 30 days")).toBeNull();
    expect(container.querySelector(".doc-row-skeleton")).not.toBeNull();
    await act(async () => answer(new Map()));
    expect(screen.getByText("Nothing in the last 30 days")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Go to Documents" }).getAttribute("href")).toBe("/everything");
  });

  it("has no sort and no new folder, until a search, which reaches every document and is sorted as anywhere else", async () => {
    mount("recent");
    await land([published("a plan", 2 * HOUR), published("an old plan", 60 * 24 * HOUR)]);
    expect(screen.queryByLabelText("Sort")).toBeNull();
    expect(screen.queryByRole("button", { name: /Folder$/ })).toBeNull();
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "plan" } });
    expect(screen.getByLabelText("Sort")).toBeTruthy();
    expect(screen.getAllByText(/plan$/).map((e) => e.textContent)).toEqual(["a plan", "an old plan"]);
  });

  it("marks Recent in the rail, and only Recent", async () => {
    mount("recent");
    await land([]);
    const rail = screen.getByRole("navigation", { name: "Folders" });
    const current = Array.from(rail.querySelectorAll('[aria-current="page"]')).map((e) => e.textContent);
    expect(current).toEqual(["Recent"]);
  });
});

describe("Shared with me", () => {
  it("lists every document somebody else owns, from every folder, one whose folder you cannot open included, and no folders", () => {
    const { container } = mount("shared");
    act(() => listeners.folders!([folderMeta()]));
    act(() =>
      listeners.docs!([
        docMeta({ docId: "mine", title: "Mine", ownerEmail: "me@example.com" }),
        docMeta({ docId: "filed", title: "Filed", folderId: "plans" }),
        docMeta({ docId: "orphan", title: "Orphan", folderId: "not-mine" }),
      ]),
    );
    expect(screen.getByRole("heading", { level: 1, name: "Shared with me" })).toBeTruthy();
    const rows = Array.from(container.querySelectorAll<HTMLElement>('[role="rowgroup"]:not(.doc-table-head) [role="row"]'));
    expect(rows.map((r) => [r.querySelector(".doc-row-title")?.textContent, r.querySelector('[data-col="location"]')?.textContent])).toEqual([
      ["Filed", "Plans"],
      ["Orphan", "A folder you can't open"],
    ]);
    expect(container.querySelector('[data-kind="folder"]')).toBeNull();
    const rail = screen.getByRole("navigation", { name: "Folders" });
    expect(Array.from(rail.querySelectorAll('[aria-current="page"]')).map((e) => e.textContent)).toEqual(["Shared with me"]);
  });

  it("says so when nothing is shared yet, rather than offering to upload", () => {
    mount("shared");
    act(() => listeners.folders!([]));
    act(() => listeners.docs!([docMeta({ ownerEmail: "me@example.com" })]));
    expect(screen.getByText("Nothing shared with you yet")).toBeTruthy();
  });

  it("keeps its own layout, apart from the folders' grid", () => {
    const first = mount("shared");
    act(() => listeners.folders!([]));
    act(() => listeners.docs!([docMeta()]));
    expect(screen.getByRole("button", { name: "List" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Grid" }));
    first.unmount();
    mount("everything");
    act(() => listeners.folders!([]));
    act(() => listeners.docs!([docMeta()]));
    expect(screen.getByRole("button", { name: "Grid" }).getAttribute("aria-pressed")).toBe("true");
  });
});

describe("a long workspace, drawn 25 at a time", () => {
  const HOUR = 3_600_000;
  const ts = (ms: number) => ({ toMillis: () => ms, toDate: () => new Date(ms) }) as never;
  /** Thirty documents at the top level, each with a recent new version, newest first by number. */
  const many = (n = 30, folderId: string | null = null, prefix = "doc") =>
    Array.from({ length: n }, (_, i) =>
      docMeta({
        docId: `${prefix}-${i}`,
        title: `${prefix} ${String(i).padStart(2, "0")}`,
        folderId,
        currentVersion: "v2",
        latest: { version: "v2", at: ts(Date.now() - (i + 1) * HOUR), byEmail: "ana@example.com", channel: "web", origin: "upload" },
      } as Partial<DocMeta>),
    );
  const twoFolders = [folderMeta({ folderId: "a", name: "Alpha" }), folderMeta({ folderId: "b", name: "Beta" })];
  const titles = (container: HTMLElement) =>
    Array.from(container.querySelectorAll(".doc-row-title, .doc-card-title")).map((e) => e.textContent?.trim());
  const rows = (container: HTMLElement) =>
    container.querySelectorAll('[role="rowgroup"]:not(.doc-table-head) [role="row"]').length;
  const land = async (docs: DocMeta[], folders: FolderMeta[] = []) => {
    act(() => listeners.folders!(folders));
    act(() => listeners.docs!(docs));
    await act(async () => {});
  };

  it("draws folders then documents up to 25 as rows, says how many of how many, and the button draws the rest", async () => {
    const { container } = mount("everything");
    fireEvent.click(screen.getByRole("button", { name: "List" }));
    await land(many(), twoFolders);
    expect(rows(container)).toBe(25);
    expect(titles(container).slice(0, 3)).toEqual(["Alpha", "Beta", "doc 00"]);
    expect(screen.getByText("25 of 32")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Show 7 more" }));
    expect(rows(container)).toBe(32);
    expect(screen.queryByRole("button", { name: /^Show \d+ more$/ })).toBeNull();
    // The sentinel and the button are never a row of the table.
    expect(container.querySelector(".doc-table .workspace-more")).toBeNull();
  });

  it("draws the same 25 as cards, in the two grids and no third", async () => {
    const { container } = mount("everything");
    await land(many(), twoFolders);
    const grids = container.querySelectorAll(".doc-grid");
    expect(grids).toHaveLength(2);
    expect(grids[0].querySelectorAll(".doc-card")).toHaveLength(2);
    expect(grids[1].querySelectorAll(".doc-card")).toHaveLength(23);
    fireEvent.click(screen.getByRole("button", { name: "Show 7 more" }));
    expect(container.querySelectorAll(".doc-grid")[1].querySelectorAll(".doc-card")).toHaveLength(30);
  });

  it("counts folders in the batch too, so documents wait behind a long run of folders", async () => {
    const { container } = mount("everything");
    const folders = Array.from({ length: 30 }, (_, i) => folderMeta({ folderId: `f${i}`, name: `Folder ${String(i).padStart(2, "0")}` }));
    await land(many(5), folders);
    const grids = container.querySelectorAll(".doc-grid");
    expect(grids).toHaveLength(1);
    expect(grids[0].querySelectorAll(".doc-card")).toHaveLength(25);
    expect(screen.getByText("25 of 35")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Show 10 more" }));
    expect(container.querySelectorAll(".doc-grid")[1].querySelectorAll(".doc-card")).toHaveLength(5);
  });

  it("hands the backfill only the documents it drew", async () => {
    mount("everything");
    await land(many(), twoFolders);
    const docs = backfill.mock.calls[backfill.mock.calls.length - 1][0] as DocMeta[];
    expect(docs).toHaveLength(23);
  });

  it("starts again at 25 for a search, a new sort and another page, but not when a document arrives", async () => {
    const { container, rerender } = mount("everything");
    fireEvent.click(screen.getByRole("button", { name: "List" }));
    await land(many(), twoFolders);
    const more = () => fireEvent.click(screen.getByRole("button", { name: /^Show \d+ more$/ }));

    more();
    expect(rows(container)).toBe(32);
    act(() => listeners.docs!([...many(), ...many(1, null, "late")]));
    expect(rows(container)).toBe(33);

    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "doc" } });
    expect(rows(container)).toBe(25);
    more();
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "" } });
    expect(rows(container)).toBe(25);

    more();
    fireEvent.change(screen.getByLabelText("Sort"), { target: { value: "name" } });
    expect(rows(container)).toBe(25);

    more();
    rerender(
      <MemoryRouter>
        <ToastProvider>
          <DocList view="shared" />
        </ToastProvider>
      </MemoryRouter>,
    );
    await act(async () => {});
    expect(container.querySelectorAll(".doc-row-title, .doc-card-title")).toHaveLength(25);
  });

  it("comes back from a document as long as it was and scrolled where it was", async () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const first = mount("everything");
    fireEvent.click(screen.getByRole("button", { name: "List" }));
    await land(many(), twoFolders);
    fireEvent.click(screen.getByRole("button", { name: "Show 7 more" }));
    Object.defineProperty(window, "scrollY", { value: 900, configurable: true });
    // Opening a document unmounts the workspace; Back mounts it again in the same history entry.
    first.unmount();
    Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
    const back = mount("everything");
    expect(scrollTo).not.toHaveBeenCalled();
    await land(many(), twoFolders);
    expect(rows(back.container)).toBe(32);
    expect(scrollTo).toHaveBeenCalledWith(0, 900);
  });

  it("does the same on Recent", async () => {
    const { container } = mount("recent");
    await land(many());
    expect(rows(container)).toBe(25);
    expect(screen.getByText("25 of 30")).toBeTruthy();
  });

  it("still says a list is empty, or that nothing matches, from the whole list", async () => {
    mount("everything");
    await land(many(), twoFolders);
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "doc 29" } });
    expect(screen.queryByText(/Nothing matches/)).toBeNull();
    expect(screen.getByText("doc 29")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "no such title" } });
    expect(screen.getByText(/Nothing matches/)).toBeTruthy();
  });
});

describe("the three spaces (SPEC §26)", () => {
  const HOUR = 3_600_000;
  const FOLDERS = [
    folderMeta({ folderId: "plans", name: "Plans" }),
    folderMeta({ folderId: "layouts", name: "Layouts", kind: "template" }),
    folderMeta({ folderId: "invoices", name: "Invoices", kind: "template", parentId: "layouts", ancestors: ["layouts"], depth: 1 }),
    folderMeta({ folderId: "brand", name: "Brand", kind: "design" }),
  ];
  const DOCS = [
    docMeta({ docId: "plan", title: "Plan", ownerEmail: "me@example.com" }),
    docMeta({ docId: "cv", title: "CV", kind: "template", ownerEmail: "me@example.com" }),
    docMeta({ docId: "invoice", title: "Invoice", kind: "template", folderId: "invoices", ownerEmail: "me@example.com" }),
    docMeta({ docId: "acme", title: "Acme", kind: "design", ownerEmail: "me@example.com" }),
  ];
  const land = async (docs: DocMeta[] = DOCS, folders: FolderMeta[] = FOLDERS) => {
    act(() => listeners.folders!(folders));
    act(() => listeners.docs!(docs));
    await act(async () => {});
  };
  const rail = () => screen.getByRole("navigation", { name: "Folders" });
  const names = (el: HTMLElement) => Array.from(el.querySelectorAll(".folder-name")).map((e) => e.textContent);
  const section = (name: string) => within(rail()).getByRole("list", { name });
  const marked = () => Array.from(rail().querySelectorAll('[aria-current="page"]')).map((e) => e.textContent);
  /** What the page lists, folders then documents, by title. */
  const listed = (container: HTMLElement) =>
    Array.from(container.querySelectorAll(".workspace-main .doc-card-title, .workspace-main .doc-row-title")).map((e) => e.textContent?.trim());

  it("shows each space's root in the rail, each followed by its own folders and no other space's", async () => {
    mount("everything");
    await land();
    expect(names(section("Documents"))).toEqual(["Documents", "Plans"]);
    expect(names(section("Templates"))).toEqual(["Templates", "Layouts"]);
    expect(names(section("Design systems"))).toEqual(["Design systems", "Brand"]);
    // A subfolder opens inside its own space's tree.
    fireEvent.click(within(section("Templates")).getByRole("button", { name: "Expand" }));
    expect(names(section("Templates"))).toEqual(["Templates", "Layouts", "Invoices"]);
    expect(names(section("Documents"))).toEqual(["Documents", "Plans"]);
    // The head and the foot are as they were.
    expect(names(rail())).toEqual(["Recent", "Shared with me", "Teams", "Documents", "Plans", "Templates", "Layouts", "Invoices", "Design systems", "Brand", "Trash"]);
    expect(marked()).toEqual(["Documents"]);
  });

  it("sets a space's folders a level below its root, and a subfolder a level below that", async () => {
    mount("everything");
    await land();
    fireEvent.click(within(section("Templates")).getByRole("button", { name: "Expand" }));
    const depth = (name: string) => {
      const row = Array.from(rail().querySelectorAll<HTMLElement>(".folder-link")).find((b) => b.querySelector(".folder-name")?.textContent === name);
      return row?.style.getPropertyValue("--folder-depth") || "0";
    };
    expect(["Documents", "Templates", "Design systems", "Recent", "Trash"].map(depth)).toEqual(["0", "0", "0", "0", "0"]);
    expect(["Plans", "Layouts", "Brand"].map(depth)).toEqual(["1", "1", "1"]);
    expect(depth("Invoices")).toBe("2");
  });

  it("marks the root being looked at, and a folder's own row inside its space", async () => {
    const templates = mount("templates");
    await land();
    expect(marked()).toEqual(["Templates"]);
    templates.unmount();
    mountAt("/folder/invoices");
    await land();
    expect(marked()).toEqual(["Invoices"]);
    expect(within(section("Templates")).getByText("Invoices")).toBeTruthy();
    // Its trail starts at its space.
    expect(screen.getByRole("navigation", { name: "Folder path" }).textContent).toBe("Templates/Layouts/Invoices");
  });

  it("lists at each root only its own kind's items and folders filed at the top, under its own name", async () => {
    const documents = mount("everything");
    await land();
    expect(screen.getByRole("navigation", { name: "Folder path" }).textContent).toBe("Documents");
    expect(listed(documents.container)).toEqual(["Plans", "Plan"]);
    documents.unmount();

    const templates = mount("templates");
    await land();
    expect(screen.getByRole("navigation", { name: "Folder path" }).textContent).toBe("Templates");
    expect(listed(templates.container)).toEqual(["Layouts", "CV"]);
    // Every card here is a template, so none says so.
    expect(templates.container.querySelector(".workspace-main .kind-chip")).toBeNull();
    templates.unmount();

    const designs = mount("designs");
    await land();
    expect(screen.getByRole("navigation", { name: "Folder path" }).textContent).toBe("Design systems");
    expect(listed(designs.container)).toEqual(["Brand", "Acme"]);
  });

  it("says what an empty Templates or Design systems space is for", async () => {
    const templates = mount("templates");
    await land([DOCS[0]], [FOLDERS[0]]);
    expect(screen.getByText("No templates yet")).toBeTruthy();
    expect(screen.getByText("Copy any document as a template, or ask your agent to make one.")).toBeTruthy();
    templates.unmount();
    mount("designs");
    await land([DOCS[0]], [FOLDERS[0]]);
    expect(screen.getByText("No design systems yet")).toBeTruthy();
    expect(screen.getByText("Upload a DESIGN.md, or ask your agent to make one from your website.")).toBeTruthy();
  });

  it("lists every kind together on Recent, a template and a design system each marked, and a document not", async () => {
    reading.mockImplementation(async () => new Map(DOCS.map((d) => [d.docId, Date.now() - HOUR])));
    const { container } = mount("recent");
    await land();
    const row = (title: string) => screen.getByText(title).closest('[role="row"]') as HTMLElement;
    expect(listed(container).sort()).toEqual(["Acme", "CV", "Invoice", "Plan"]);
    expect(row("CV").querySelector(".kind-chip")?.textContent).toBe("Template");
    expect(row("Invoice").querySelector(".kind-chip")?.textContent).toBe("Template");
    expect(row("Acme").querySelector(".kind-chip")?.textContent).toBe("Design system");
    expect(row("Plan").querySelector(".kind-chip")).toBeNull();
    // Each says where it is, its space's root by that space's name.
    expect(row("CV").querySelector('[data-col="location"]')?.textContent).toBe("Templates");
    expect(row("Acme").querySelector('[data-col="location"]')?.textContent).toBe("Design systems");
    expect(row("Plan").querySelector('[data-col="location"]')?.textContent).toBe("Documents");
  });

  it("finds every kind from any root, and marks what is not a document there too", async () => {
    const { container } = mount("everything");
    await land([DOCS[0], docMeta({ docId: "plan-t", title: "Plan template", kind: "template" })]);
    expect(listed(container)).toEqual(["Plans", "Plan"]);
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "plan" } });
    expect(listed(container).sort()).toEqual(["Plan", "Plan template", "Plans"]);
    const card = (title: string) => screen.getByText(title).closest(".doc-card") as HTMLElement;
    expect(card("Plan template").querySelector(".kind-chip")?.textContent).toBe("Template");
    expect(card("Plan").querySelector(".kind-chip")).toBeNull();
  });

  it("offers a move only to folders of the item's own space, and names its root for it", async () => {
    mount("templates");
    await land();
    const cv = screen.getByText("CV").closest(".doc-card") as HTMLElement;
    fireEvent.click(within(cv).getByRole("button", { name: "Actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Move…" }));
    const options = () => within(screen.getByRole("listbox", { name: "Destination" })).getAllByRole("option").map((o) => o.textContent);
    // CV is at the root, so Layouts is closed until it is opened.
    expect(options()).toEqual(["Templates (no folder)", "Layouts"]);
    fireEvent.click(screen.getByRole("button", { name: "Expand Layouts" }));
    expect(options()).toEqual(["Templates (no folder)", "Layouts", "Invoices"]);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    const layouts = screen.getAllByText("Layouts").map((e) => e.closest(".doc-card")).find(Boolean) as HTMLElement;
    fireEvent.click(within(layouts).getByRole("button", { name: "Actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Move…" }));
    // Never into itself or beneath it, and never into another space.
    expect(options()).toEqual(["Templates (no folder)"]);
  });

  it("forks into the folder being looked at only what belongs in it: a template a search found goes to its own root", async () => {
    // Never answered, so the page stays where it is for the second fork.
    forkDoc.mockReturnValue(new Promise(() => {}));
    mountAt("/folder/plans");
    await land([docMeta({ docId: "plan", title: "Plan", folderId: "plans" }), docMeta({ docId: "plan-t", title: "Plan template", kind: "template" })]);
    fireEvent.change(screen.getByLabelText("Search"), { target: { value: "plan" } });
    const fork = async (title: string, verb: string) => {
      const card = screen.getByText(title).closest(".doc-card") as HTMLElement;
      fireEvent.click(within(card).getByRole("button", { name: "Actions" }));
      fireEvent.click(screen.getByRole("menuitem", { name: "Fork" }));
      const button = within(screen.getByRole("dialog")).getByRole("button", { name: verb }) as HTMLButtonElement;
      await waitFor(() => expect(button.disabled).toBe(false));
      await act(async () => fireEvent.click(button));
      fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));
    };
    await fork("Plan", "Fork");
    expect(forkDoc).toHaveBeenLastCalledWith("plan", { title: "Plan (fork)", folderId: "plans", address: "plan-fork" });
    await fork("Plan template", "Copy");
    expect(forkDoc).toHaveBeenLastCalledWith("plan-t", { title: "Plan template (copy)", folderId: null, address: "plan-template-copy" });
  });

  it("makes a folder at a root in that root's space, and one inside a folder in its parent's", async () => {
    vi.stubGlobal("prompt", () => "Letters");
    createFolder.mockResolvedValue({ folderId: "new", name: "Letters" });
    const templates = mount("templates");
    await land();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Folder" })));
    expect(createFolder).toHaveBeenLastCalledWith("Letters", null, "templates");
    templates.unmount();

    const designs = mount("designs");
    await land();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Folder" })));
    expect(createFolder).toHaveBeenLastCalledWith("Letters", null, "designs");
    designs.unmount();

    const documents = mount("everything");
    await land();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Folder" })));
    expect(createFolder).toHaveBeenLastCalledWith("Letters", null, "documents");
    documents.unmount();

    mountAt("/folder/layouts");
    await land();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Folder" })));
    expect(createFolder).toHaveBeenLastCalledWith("Letters", "layouts", undefined);
  });
});

describe("templates in the workspace (SPEC §26)", () => {
  const item = (id: string, title: string, folder: string | null) => ({
    id, title, kind: "template", description: null, folder, owner: "op@example.com", updatedAt: null,
  });
  const CATALOGUE = {
    yours: [], shared: [],
    usedBefore: [item("dana-letter", "Cover letter", null)],
    builtIn: [item("template-invoice", "Invoice", "Sell and bill"), item("template-cv", "CV", "Career")],
  };
  const answer = (catalogue: unknown) =>
    vi.stubGlobal("fetch", vi.fn(async (url: string) =>
      url.startsWith("/template?") ? new Response(JSON.stringify(catalogue), { status: 200 }) : new Response("<html><body></body></html>", { status: 200 }),
    ));
  const land = async (docs: DocMeta[] = [], folders: FolderMeta[] = []) => {
    act(() => listeners.folders!(folders));
    act(() => listeners.docs!(docs));
    await act(async () => {});
  };
  const mine = (overrides: Partial<DocMeta>) => docMeta({ ownerEmail: "me@example.com", members: ["me@example.com"], ...overrides });

  it("shows Used before, of this space's kind alone, above everything in the space", async () => {
    answer({ ...CATALOGUE, usedBefore: [...CATALOGUE.usedBefore, { ...item("dana-brand", "Dana's brand", null), kind: "design" }] });
    const { container } = mount("templates");
    await land([mine({ docId: "mine-t", title: "My letter", kind: "template" })]);
    const headings = Array.from(container.querySelectorAll(".workspace-main h2, .workspace-main h3")).map((h) => h.textContent);
    expect(headings).toEqual(["Used before", "All templates"]);
    const usedBefore = screen.getByRole("region", { name: "Used before" });
    expect(Array.from(usedBefore.querySelectorAll(".doc-card-title")).map((e) => e.textContent)).toEqual(["Cover letter"]);
    expect(screen.queryByRole("region", { name: "Built in" })).toBeNull();
    expect(screen.getByRole("link", { name: "My letter" })).toBeTruthy();
  });

  it("opens the Use panel from a card, and from the address a sign-up comes back to", async () => {
    answer(CATALOGUE);
    const first = mount("templates");
    await land();
    fireEvent.click(within(screen.getByRole("region", { name: "Used before" })).getByRole("button", { name: "Use this template" }));
    expect(screen.getByRole("dialog", { name: "Cover letter" })).toBeTruthy();
    first.unmount();

    render(
      <MemoryRouter initialEntries={["/templates?use=template-invoice"]}>
        <ToastProvider>
          <DocList view="templates" />
        </ToastProvider>
      </MemoryRouter>,
    );
    await land();
    expect(screen.getByRole("dialog", { name: "Invoice" })).toBeTruthy();
  });

  it("offers Use and Send to your agent on the person's own template's card", async () => {
    answer({ yours: [], shared: [], usedBefore: [], builtIn: [] });
    mount("templates");
    await land([mine({ docId: "mine-t", title: "My letter", kind: "template" })]);
    const card = screen.getByRole("link", { name: "My letter" }).closest(".doc-card") as HTMLElement;
    fireEvent.click(within(card).getByRole("button", { name: "Actions" }));
    const items = screen.getAllByRole("menuitem").map((m) => m.textContent);
    expect(items.slice(0, 3)).toEqual(["Use this template", "Open", "Send to your agent"]);
    expect(items).not.toContain("Make a template from this…");
  });

  it("offers Make a template from this on a document's card, and holds sharing and forks back on an unpublished copy", async () => {
    mount("everything");
    await land([mine({ docId: "plan", title: "Plan" }), mine({ docId: "copy", title: "Invoice copy", unpublished: { template: "template-invoice" } })]);
    const plan = screen.getByRole("link", { name: "Plan" }).closest(".doc-card") as HTMLElement;
    fireEvent.click(within(plan).getByRole("button", { name: "Actions" }));
    expect(screen.getByRole("menuitem", { name: "Make a template from this…" })).toBeTruthy();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });

    const copy = screen.getByRole("link", { name: "Invoice copy" }).closest(".doc-card") as HTMLElement;
    expect(within(copy).getByText("Not published yet")).toBeTruthy();
    fireEvent.click(within(copy).getByRole("button", { name: "Actions" }));
    for (const name of ["Share…", "Fork", "Make a template from this…"]) {
      const entry = screen.getByRole("menuitem", { name }) as HTMLButtonElement;
      expect(entry.disabled, name).toBe(true);
      expect(entry.title, name).toMatch(/^Publish it first/);
    }
  });

  it("offers a template to start from in an empty Documents space, and on a Recent that owns nothing", async () => {
    const documents = mount("everything");
    await land();
    expect(screen.getByRole("link", { name: "Start from a template" }).getAttribute("href")).toBe("/templates");
    documents.unmount();

    const recent = mount("recent");
    await land([docMeta({ docId: "theirs", title: "Theirs" })]);
    expect(screen.getByRole("link", { name: "Start from a template" })).toBeTruthy();
    recent.unmount();

    mount("recent");
    await land([mine({ docId: "plan", title: "Plan" })]);
    expect(screen.queryByRole("link", { name: "Start from a template" })).toBeNull();
  });
});

describe("Built in, the platform folders (SPEC §26)", () => {
  const KEY = "0123456789abcdef";
  const pf = (folderId: string, name: string, kind: "template" | "design", ancestors: string[] = []) => ({
    folderId, name, parentId: ancestors[ancestors.length - 1] ?? null, kind, ancestors, ...(ancestors.length ? {} : { platform: true }),
  });
  const ci = (id: string, title: string, kind: "template" | "design", folderId: string, extra: object = {}) => ({
    id, title, kind, description: null, folder: null, folderId, mine: false, updatedAt: null, ...extra,
  });
  /** Templates ▸ Built in ▸ Career, Design systems ▸ Built in ▸ Calm: what an account granted nothing is answered. */
  const LISTING = {
    yours: [], shared: [], usedBefore: [],
    folders: [pf("t-root", "Built in", "template"), pf("d-root", "Built in", "design"), pf("career", "Career", "template", ["t-root"]), pf("calm", "Calm", "design", ["d-root"])],
    builtIn: [
      ci("template-cv", "CV", "template", "career", { thumb: { versionId: "v2", rev: 4, cover: KEY } }),
      ci("template-letter", "Cover letter", "template", "career"),
      ci("editorial", "Editorial", "design", "calm"),
    ],
    maintains: false,
  };
  const answer = (listing: unknown = LISTING) =>
    vi.stubGlobal("fetch", vi.fn(async (url: string) =>
      url.startsWith("/template?") ? new Response(JSON.stringify(listing), { status: 200 }) : new Response("<html><body></body></html>", { status: 200 }),
    ));
  const land = async (docs: DocMeta[] = [], folders: FolderMeta[] = []) => {
    act(() => listeners.folders!(folders));
    act(() => listeners.docs!(docs));
    await act(async () => {});
  };
  const rail = () => screen.getByRole("navigation", { name: "Folders" });
  const names = (el: HTMLElement) => Array.from(el.querySelectorAll(".folder-name")).map((e) => e.textContent);
  const section = (name: string) => within(rail()).getByRole("list", { name });
  const listed = (container: HTMLElement) =>
    Array.from(container.querySelectorAll(".workspace-main .doc-card-title, .workspace-main .doc-row-title")).map((e) => e.textContent?.trim());
  const card = (title: string) => screen.getByRole("link", { name: title }).closest(".doc-card") as HTMLElement;
  const menuOf = (el: HTMLElement) => {
    fireEvent.click(within(el).getByRole("button", { name: "Actions" }));
    return screen.getAllByRole("menuitem") as HTMLButtonElement[];
  };

  /** A superadmin's own records of the same, which their listeners return because they are unioned in as approvers. */
  const BOSS = "me@example.com";
  const KEEPERS = { ownerEmail: "owner@example.com", members: ["owner@example.com", BOSS], editorMembers: ["owner@example.com", BOSS] };
  const OWN_FOLDERS = [
    folderMeta({ ...KEEPERS, folderId: "t-root", name: "Built in", kind: "template", platform: true }),
    folderMeta({ ...KEEPERS, folderId: "career", name: "Career", kind: "template", parentId: "t-root", ancestors: ["t-root"], depth: 1 }),
  ];
  const OWN_CV = docMeta({ ...KEEPERS, docId: "template-cv", title: "CV", kind: "template", folderId: "career", approverMembers: [BOSS] });

  it("lists Built in under Templates and Design systems, in the rail and at each root, to an account granted nothing", async () => {
    answer();
    const templates = mount("templates");
    await land();
    expect(names(section("Documents"))).toEqual(["Documents"]);
    expect(names(section("Templates"))).toEqual(["Templates", "Built in"]);
    expect(names(section("Design systems"))).toEqual(["Design systems", "Built in"]);
    // Not empty: Built in is there to start from.
    expect(listed(templates.container)).toEqual(["Built in"]);
    expect(screen.queryByText("No templates yet")).toBeNull();
    fireEvent.click(within(section("Templates")).getByRole("button", { name: "Expand" }));
    expect(names(section("Templates"))).toEqual(["Templates", "Built in", "Career"]);
    templates.unmount();

    const designs = mount("designs");
    await land();
    expect(listed(designs.container)).toEqual(["Built in"]);
  });

  it("opens a platform folder as the workspace, never the shared-folder page: its trail, covers, Use and Send to your agent", async () => {
    answer();
    forkDoc.mockReturnValue(new Promise(() => {}));
    mountAt("/folder/career");
    await land();
    expect(screen.queryByText("SHARED FOLDER")).toBeNull();
    expect(screen.getByRole("navigation", { name: "Folder path" }).textContent).toBe("Templates/Built in/Career");
    expect(card("CV").querySelector(".doc-card-thumb img")?.getAttribute("src")).toBe(`/thumb/template-cv/v2/${KEY}/cover.jpg`);
    expect(within(card("CV")).getByText("Built in")).toBeTruthy();
    expect(menuOf(card("CV")).map((m) => m.textContent)).toEqual(["Use this template", "Open", "Send to your agent", "Send to another agent…", "Fork"]);
    // A fork is the forker's, at its space's root: never filed into what they do not keep.
    fireEvent.click(screen.getByRole("menuitem", { name: "Fork" }));
    const copying = screen.getByRole("dialog", { name: "Copy “CV”" });
    const copy = within(copying).getByRole("button", { name: "Copy" }) as HTMLButtonElement;
    await waitFor(() => expect(copy.disabled).toBe(false));
    await act(async () => fireEvent.click(copy));
    expect(forkDoc).toHaveBeenLastCalledWith("template-cv", { title: "CV (copy)", folderId: null, address: "cv-copy" });
    fireEvent.click(within(copying).getByRole("button", { name: "Cancel" }));
    menuOf(card("CV"));
    fireEvent.click(screen.getByRole("menuitem", { name: "Use this template" }));
    expect(screen.getByRole("dialog", { name: "CV" })).toBeTruthy();
  });

  it("offers nobody who does not keep it what only its keepers may do: no Upload, Folder, Share, Move, Trash or drop", async () => {
    answer();
    const { container, unmount } = mountAt("/folder/career");
    await land();
    for (const name of ["Upload", "Folder", "Share", "Folder actions"]) expect(screen.queryByRole("button", { name }), name).toBeNull();
    const main = container.querySelector(".workspace-main")!;
    fireEvent.dragEnter(main, { dataTransfer: { types: ["Files"] } });
    expect(main.hasAttribute("data-drop-over")).toBe(false);
    unmount();

    mount("templates");
    await land();
    const builtIn = screen.getAllByRole("link", { name: "Built in" }).map((l) => l.closest(".doc-card")).find(Boolean) as HTMLElement;
    expect(menuOf(builtIn).map((m) => m.textContent)).toEqual(["Open"]);
    fireEvent.dragEnter(builtIn, { dataTransfer: { types: ["Files"] } });
    expect(builtIn.hasAttribute("data-drop-over")).toBe(false);
  });

  it("gives a superadmin who keeps them what an owner has, through their own records", async () => {
    answer({ ...LISTING, maintains: true });
    mountAt("/folder/career");
    await land([OWN_CV], OWN_FOLDERS);
    for (const name of ["Upload", "Folder", "Share"]) expect(screen.getByRole("button", { name }), name).toBeTruthy();
    const entries = menuOf(card("CV"));
    for (const name of ["Share…", "Rename…", "Move…", "Move to Trash"]) {
      expect(entries.find((m) => m.textContent === name)?.disabled, name).toBe(false);
    }
  });

  it("leaves what is built in out of a superadmin's Shared with me, and keeps what people shared", async () => {
    answer({ ...LISTING, maintains: true });
    const { container } = mount("shared");
    await land([OWN_CV, docMeta({ docId: "memo", title: "Ana's memo" })], OWN_FOLDERS);
    expect(listed(container)).toEqual(["Ana's memo"]);
  });

  it("draws an item nobody has captured in its kind's mark, as a card and as a row", async () => {
    answer();
    const { container } = mountAt("/folder/career");
    await land();
    const thumb = (el: Element | null) => el?.querySelector(".doc-card-thumb, .doc-row-thumb")?.innerHTML;
    expect(thumb(card("Cover letter"))).toBe(renderToStaticMarkup(<Icon name="template" size={22} />));
    fireEvent.click(screen.getByRole("button", { name: "List" }));
    const row = within(container.querySelector(".doc-table") as HTMLElement).getByRole("link", { name: "Cover letter" }).closest('[role="row"]');
    expect(thumb(row)).toBe(renderToStaticMarkup(<Icon name="template" size={16} />));
  });

  it("hands the backfill everything beneath the platform folders it draws, so a superadmin's visit fills them in", async () => {
    answer({ ...LISTING, maintains: true });
    const handed = () => ((backfill.mock.calls[backfill.mock.calls.length - 1][0] as DocMeta[]).map((d) => d.docId)).sort();
    const root = mountAt("/folder/t-root");
    await land([OWN_CV], OWN_FOLDERS);
    // Its own page holds the Career folder alone; what is in Career is handed all the same.
    expect(handed()).toEqual(["template-cv", "template-letter"]);
    root.unmount();
    mount("templates");
    await land([OWN_CV], OWN_FOLDERS);
    expect(handed()).toEqual(["template-cv", "template-letter"]);
  });
});

describe("where each item stands with GitHub", () => {
  const ROOT_MARK = { root: "hb", conn: "c1", isRoot: true, state: "connected", repo: "acme/handbook", branch: "main", path: "", visibility: "private" } as const;
  const handbook = () =>
    folderMeta({
      folderId: "hb",
      name: "Handbook",
      sync: { ...ROOT_MARK, attention: { count: 3, folders: { sub: 2 } } },
    } as Partial<FolderMeta>);
  const sub = () =>
    folderMeta({ folderId: "sub", name: "Policies", parentId: "hb", ancestors: ["hb"], depth: 1, sync: { root: "hb", conn: "c1" } } as Partial<FolderMeta>);
  const synced = () => docMeta({ docId: "d-ok", title: "Synced one", folderId: "hb", sync: { root: "hb", conn: "c1", state: "synced", version: "v4" } } as Partial<DocMeta>);
  const held = () =>
    docMeta({ docId: "d-held", title: "Held one", folderId: "hb", sync: { root: "hb", conn: "c1", state: "held", reason: "changed-on-github", path: "a.md" } } as Partial<DocMeta>);
  const plain = () => docMeta({ docId: "d-plain", title: "Plain one", folderId: "hb" });
  const chips = () => Array.from(document.querySelectorAll(".sync-chip")).map((c) => c.getAttribute("aria-label"));

  it("is quiet inside a connected folder: no chip for what is fine, Waiting for what is held, and a rollup on a subfolder", () => {
    mountAt("/folder/hb");
    act(() => listeners.docs?.([synced(), held()]));
    act(() => listeners.folders?.([handbook(), sub()]));
    const doc = (title: string) => screen.getByRole("link", { name: title }).closest(".doc-card") as HTMLElement;
    expect(within(doc("Synced one")).queryByRole("button", { name: "GitHub" })).toBeNull();
    expect(within(doc("Held one")).getByRole("button", { name: "Waiting" })).toBeTruthy();
    expect(within(screen.getByRole("link", { name: /Policies/ }).closest(".doc-card") as HTMLElement).getByRole("button", { name: "2 need attention" })).toBeTruthy();
  });

  it("shows a conflict inside a connected folder as ⑂ and its number, said in full, and the folder's rollup counts it", () => {
    const conflict = docMeta({
      docId: "d-pr",
      title: "Both sides",
      folderId: "sub",
      sync: { root: "hb", conn: "c1", state: "conflict", reason: "changed-on-github", path: "policies/both.md", detail: ["policies/both.md"], version: "v1", pr: 12 },
    } as Partial<DocMeta>);
    // The server counts it in the rollup it mirrors on the root (functions/test/github-pulls.test.js): one here, in Policies.
    const counted = folderMeta({ folderId: "hb", name: "Handbook", sync: { ...ROOT_MARK, attention: { count: 1, folders: { sub: 1 } } } } as Partial<FolderMeta>);
    mountAt("/folder/sub");
    act(() => listeners.docs?.([conflict, { ...synced(), folderId: "sub" }] as DocMeta[]));
    act(() => listeners.folders?.([counted, sub()]));
    const card = (title: string) => screen.getByRole("link", { name: title }).closest(".doc-card") as HTMLElement;
    const chip = within(card("Both sides")).getByRole("button", { name: "Changed on both sides, in pull request #12" });
    expect(chip.querySelector(".chip-label")?.textContent).toBe("#12");
    expect(chip.getAttribute("data-sync")).toBe("conflict");
    // The control: inside the same connected folder, what is fine stays quiet.
    expect(card("Synced one").querySelector(".sync-chip")).toBeNull();
    expect(within(document.querySelector(".workspace-head") as HTMLElement).getByRole("button", { name: "1 needs attention" })).toBeTruthy();
  });

  it("names the open folder in its header, with what needs attention beneath it", () => {
    mountAt("/folder/hb");
    act(() => listeners.docs?.([]));
    act(() => listeners.folders?.([handbook()]));
    const head = document.querySelector(".workspace-head") as HTMLElement;
    expect(within(head).getByRole("button", { name: "GitHub" })).toBeTruthy();
    expect(within(head).getByRole("button", { name: "3 need attention" })).toBeTruthy();
  });

  it("says GitHub for the same document in Recent, where nothing is quiet", async () => {
    reading.mockImplementation(async () => new Map([["d-ok", Date.now() - 60_000]]));
    mount("recent");
    act(() => listeners.docs?.([synced()]));
    act(() => listeners.folders?.([handbook()]));
    await waitFor(() => expect(screen.getByRole("link", { name: "Synced one" })).toBeTruthy());
    expect(chips()).toEqual(["GitHub"]);
  });

  it("draws nothing, and no wrapper, where no item carries a marker", () => {
    mountAt("/folder/plans");
    act(() => listeners.docs?.([plain()].map((d) => ({ ...d, folderId: "plans" }))));
    act(() => listeners.folders?.([folderMeta()]));
    expect(document.querySelector(".sync-chip")).toBeNull();
    expect(document.querySelector(".workspace-head")?.querySelector("button.chip")).toBeNull();
  });

  it("shows the same chips in the list layout", () => {
    mount("everything");
    // Shared directly, not filed under the root: Everything lists it by itself.
    act(() => listeners.docs?.([{ ...synced(), folderId: null }, { ...held(), folderId: null }] as DocMeta[]));
    act(() => listeners.folders?.([handbook()]));
    fireEvent.click(screen.getByRole("button", { name: "List" }));
    const rows = Array.from(document.querySelectorAll('[role="row"]'));
    const inRow = (title: string) => rows.find((r) => r.textContent?.includes(title))?.querySelector(".sync-chip")?.getAttribute("aria-label");
    expect(inRow("Synced one")).toBe("GitHub");
    expect(inRow("Held one")).toBe("Waiting");
    expect(inRow("Handbook")).toBe("GitHub");
  });

  it("puts no chip on a row of a document in the Trash, put there itself or with its folder", () => {
    mount("everything");
    const gone = { at: null, by: "u1", batch: "b1" };
    act(() =>
      listeners.docs?.([
        { ...synced(), folderId: null },
        { ...synced(), docId: "d-gone", title: "Trashed one", folderId: null, trashed: gone },
        { ...held(), title: "Trashed with its folder", folderId: null, trashed: { ...gone, with: { folderId: "sub", name: "Policies" } } },
      ] as DocMeta[]),
    );
    act(() => listeners.folders?.([handbook()]));
    fireEvent.click(screen.getByRole("button", { name: "List" }));
    const rows = Array.from(document.querySelectorAll('[role="row"]'));
    const row = (title: string) => rows.find((r) => r.textContent?.includes(title));
    expect(row("Synced one")?.querySelector(".sync-chip")?.getAttribute("aria-label")).toBe("GitHub");
    expect(row("Trashed one")?.querySelector(".sync-chip")).toBeNull();
    expect(row("Trashed with its folder")?.querySelector(".sync-chip")).toBeNull();
  });
});

describe("documents somebody listed in a synced folder (ADR 0055)", () => {
  const ROOT = folderMeta({ folderId: "hb", name: "Handbook", sync: { root: "hb", conn: "c1", isRoot: true, state: "connected", repo: "acme/handbook", branch: "main", path: "", visibility: "private" } });
  const OTHER = folderMeta({ folderId: "tr", name: "Team notes", sync: { root: "tr", conn: "c2", isRoot: true, state: "connected", repo: "acme/notes", branch: "main", path: "", visibility: "private" } });
  const placed = (docId: string, title: string, extra: Partial<DocMeta> = {}) =>
    docMeta({ docId, title, folderId: "away", placedIn: ["hb"], placements: [{ folderId: "hb", byUid: "u1" }], viewers: ["me@example.com"], ...extra } as Partial<DocMeta>);
  const chipOf = (title: string) => {
    const row = screen.getByText(title).closest("article, [role='row'], li, .doc-card") as HTMLElement;
    return row.querySelector<HTMLElement>(".sync-chip");
  };
  let asked: string[];

  beforeEach(() => {
    asked = [];
    // Signed in, so a nudge would really reach the server: only then does the assertion below mean anything.
    (firebaseAuth as { currentUser?: unknown }).currentUser = { getIdToken: async () => "id-token-u1" };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        asked.push(`${url} ${String(init?.body ?? "")}`);
        return new Response(JSON.stringify({ available: true }), { status: 200 });
      }),
    );
  });

  afterEach(() => {
    delete (firebaseAuth as { currentUser?: unknown }).currentUser;
  });

  function list(docs: DocMeta[]) {
    mountAt("/folder/hb");
    act(() => listeners.folders?.([ROOT, OTHER]));
    act(() => listeners.docs?.(docs));
  }

  it("says a listing that gave no access never reached GitHub, and why", () => {
    list([placed("a", "Without a grant")]);
    const chip = chipOf("Without a grant")!;
    expect(chip.getAttribute("aria-label")).toBe("Not on GitHub");
    expect(chip.getAttribute("title")).toBe("Added without giving Handbook's people access, so it isn't on GitHub.");
  });

  it("says where it is instead when another folder carries it", () => {
    list([placed("b", "Carried elsewhere", { sync: { root: "tr", conn: "c2", state: "synced", version: "v4", via: "tr" } as never })]);
    expect(chipOf("Carried elsewhere")!.getAttribute("title")).toBe("It's on GitHub through Team notes.");
  });

  it("draws nothing for what this folder carries, or what has a grant and no marker yet, and nothing for a home document", () => {
    list([
      placed("c", "Carried here", { editors: ["folder:hb"], sync: { root: "hb", conn: "c1", state: "synced", version: "v4", via: "hb" } as never }),
      placed("d", "Granted, not marked", { editors: ["folder:hb"] }),
      docMeta({ docId: "e", title: "At home", folderId: "hb" }),
    ]);
    expect(chipOf("Carried here")).toBeNull();
    expect(chipOf("Granted, not marked")).toBeNull();
    expect(chipOf("At home")).toBeNull();
  });

  it("makes no request for any document's sync: no list, card or row asks (O3)", async () => {
    list([placed("a", "Without a grant"), placed("b", "Carried elsewhere", { sync: { root: "tr", conn: "c2", state: "synced", version: "v4", via: "tr" } as never }), docMeta({ docId: "e", title: "At home", folderId: "hb", sync: { root: "hb", conn: "c1" } as never })]);
    await act(async () => {});
    expect(asked.filter((line) => line.includes("nudge"))).toEqual([]);
  });
});
