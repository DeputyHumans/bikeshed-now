// SPDX-License-Identifier: Apache-2.0
// Moving says who gains and loses access before it is done and what it does on GitHub, and filing a shared document leaves its home alone (SPEC §13, §27, ADR 0055).

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MoveDialog } from "./MoveDialog";
import { ToastProvider } from "./Toast";
import type { FilingOutcome } from "../folders";
import type { FolderMeta } from "../types";

const { fileDocument, moveItem } = vi.hoisted(() => ({
  // A dry run answers what it would do; the move itself, what it did.
  fileDocument: vi.fn(
    async (_id: string, request: { targetFolderId?: string | null; role?: string; dryRun?: boolean }): Promise<FilingOutcome> => ({
      kind: "placed",
      folder: request.targetFolderId ?? null,
      role: request.role === "none" ? null : ((request.role ?? "editor") as FilingOutcome["role"]),
      gains: request.role === "none" ? [] : [{ email: "pal@example.com", from: null, to: "viewer" }],
      loses: [],
      dryRun: request.dryRun === true,
    }),
  ),
  moveItem: vi.fn(async () => ({ ok: true as const })),
}));
vi.mock("../folders", async () => {
  const actual = await vi.importActual<typeof import("../folders")>("../folders");
  return { ...actual, fileDocument, moveItem };
});

const ME = "me@example.com";
const folder = (overrides: Partial<FolderMeta>): FolderMeta =>
  ({ parentId: null, ancestors: [], depth: 0, ownerEmail: ME, members: [ME], viewers: [], editors: [], editorMembers: [ME], ...overrides }) as FolderMeta;
// Mine; one shared with me to read, with one inside it I may edit.
const FOLDERS = [
  folder({ folderId: "mine", name: "Mine" }),
  folder({ folderId: "theirs", name: "Theirs", ownerEmail: "o@example.com", members: ["o@example.com", ME], viewers: [ME], editorMembers: ["o@example.com"] }),
  folder({ folderId: "inner", name: "Inner", parentId: "theirs", ancestors: ["theirs"], depth: 1, ownerEmail: "o@example.com", editors: [ME], editorMembers: ["o@example.com", ME] }),
];

function open(props: Partial<Parameters<typeof MoveDialog>[0]> = {}) {
  const onMoved = vi.fn();
  render(
    <ToastProvider>
      <MoveDialog
        kind="doc"
        id="d1"
        title="Plan"
        currentFolderId={null}
        space="document"
        folders={FOLDERS}
        filing
        ownerName="Ana"
        me={ME}
        upTo="editor"
        onClose={vi.fn()}
        onMoved={onMoved}
        {...props}
      />
    </ToastProvider>,
  );
  return onMoved;
}

const option = (name: string) => screen.getByRole("option", { name: new RegExp(name) }) as HTMLButtonElement;

afterEach(() => vi.clearAllMocks());

describe("filing a document shared with you", () => {
  it("offers only folders you can edit, drawing the one above greyed so the tree keeps its shape, closed until it is opened", () => {
    open();
    expect(option("Mine").disabled).toBe(false);
    expect(screen.queryByRole("option", { name: /Inner/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Expand Theirs" }));
    expect(option("Inner").disabled).toBe(false);
    expect(option("Theirs").disabled).toBe(true);
    expect(screen.getByText(/It stays where Ana keeps it, and is listed in your folder too/)).toBeTruthy();
  });

  it("asks the server who would gain access before anything can be confirmed, and says it", async () => {
    const onMoved = open();
    const add = screen.getByRole("button", { name: "Add" }) as HTMLButtonElement;
    expect(add.disabled).toBe(true);
    fireEvent.click(option("Mine"));
    expect(fileDocument).toHaveBeenLastCalledWith("d1", { targetFolderId: "mine", dryRun: true });
    expect(add.disabled).toBe(true);
    expect(await screen.findByText(/pal@example.com \(can read\)/)).toBeTruthy();
    expect(add.disabled).toBe(false);
    // The role the preview showed is the one sent, not the server's default again.
    fireEvent.click(add);
    await waitFor(() => expect(fileDocument).toHaveBeenLastCalledWith("d1", { targetFolderId: "mine", role: "editor" }));
    await waitFor(() => expect(onMoved).toHaveBeenCalledWith("mine", expect.objectContaining({ kind: "placed", dryRun: false })));
    // Where it is listed now and who got access there, never that the folder's link reaches it.
    const said = await screen.findByText(/is in “Mine” now/);
    expect(said.textContent).toBe("“Plan” is in “Mine” now, and stays where Ana keeps it. 1 person there has access now.");
  });

  it("takes it out of your folder, its home untouched", async () => {
    fileDocument.mockImplementation(async (_id, request) => ({ kind: "unplaced", folder: null, role: null, gains: [], loses: [], dryRun: request.dryRun === true }));
    open({ currentFolderId: "mine" });
    fireEvent.click(option("None of my folders"));
    expect(await screen.findByText("Nobody gains or loses access.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Take out" }));
    await waitFor(() => expect(fileDocument).toHaveBeenLastCalledWith("d1", { targetFolderId: null }));
    expect(await screen.findByText("“Plan” is no longer in your folder. It stays where Ana keeps it.")).toBeTruthy();
  });

  it("offers that folder's people roles up to the filer's own, or nobody new, and previews each", async () => {
    open({ upTo: "suggester" });
    fireEvent.click(option("Mine"));
    const select = (await screen.findByLabelText("That folder’s people")) as HTMLSelectElement;
    expect([...select.options].map((o) => o.value)).toEqual(["none", "viewer", "suggester"]);
    fireEvent.change(select, { target: { value: "none" } });
    await waitFor(() => expect(fileDocument).toHaveBeenLastCalledWith("d1", { targetFolderId: "mine", role: "none", dryRun: true }));
    expect(await screen.findByText("Nobody gains or loses access.")).toBeTruthy();
  });

  it("a reader files it to list it, told it gives nobody access, and sends just that", async () => {
    fileDocument.mockImplementation(async (_id, request) => ({ kind: "placed", folder: request.targetFolderId ?? null, role: null, gains: [], loses: [], dryRun: request.dryRun === true }));
    open({ upTo: null });
    fireEvent.click(option("Mine"));
    expect(screen.queryByLabelText("That folder’s people")).toBeNull();
    expect(screen.getByText(/It gives nobody new access/)).toBeTruthy();
    expect(await screen.findByText("Nobody gains or loses access.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(fileDocument).toHaveBeenLastCalledWith("d1", { targetFolderId: "mine", role: "none" }));
  });
});

describe("moving a document its owner keeps", () => {
  it("previews who loses access too, and sends no role", async () => {
    fileDocument.mockImplementation(async (_id, request) => ({ kind: "home", folder: request.targetFolderId ?? null, role: null, gains: [], loses: [{ email: "old@example.com", from: "viewer", to: null }], dryRun: request.dryRun === true }));
    open({ filing: false, currentFolderId: "mine", upTo: null });
    fireEvent.click(option("Documents"));
    expect(await screen.findByText(/Loses access:/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Move" }));
    await waitFor(() => expect(fileDocument).toHaveBeenLastCalledWith("d1", { targetFolderId: null }));
  });
});

describe("the Move dialog and GitHub", () => {
  // A synced tree, a second one, and two folders outside every tree, all mine.
  const SYNCED = [
    folder({ folderId: "hb", name: "Handbook", sync: { root: "hb", conn: "c1", isRoot: true, state: "connected", repo: "acme/handbook", visibility: "private" } } as Partial<FolderMeta>),
    folder({ folderId: "plans", name: "Plans", parentId: "hb", ancestors: ["hb"], depth: 1, sync: { root: "hb", conn: "c1" } } as Partial<FolderMeta>),
    folder({ folderId: "ot", name: "Other", sync: { root: "ot", conn: "c2", isRoot: true, state: "connected", repo: "acme/other", visibility: "public" } } as Partial<FolderMeta>),
    folder({ folderId: "free", name: "Free" }),
    folder({ folderId: "free2", name: "Free two" }),
  ];
  const openMove = (currentFolderId: string | null) => {
    cleanup();
    open({ filing: false, folders: SYNCED, currentFolderId, upTo: null });
  };
  const hints = () => Array.from(document.querySelectorAll("[data-github-move]")).map((e) => e.textContent);
  const pick = (name: string) => fireEvent.click(screen.getByRole("option", { name }));
  /** A folder closed because the document is not on its way. */
  const expand = (name: string) => fireEvent.click(screen.getByRole("button", { name: `Expand ${name}` }));

  it("says nothing more between two folders that are not synced (O2)", () => {
    openMove("free");
    pick("Free two");
    expect(hints()).toEqual([]);
    expect(screen.getByText(/Moving changes who can see this/)).toBeTruthy();
  });

  it("says into, out of and within as the target changes", () => {
    openMove("free");
    expand("Handbook");
    pick("Plans");
    expect(hints()).toEqual(["Moving it into Plans sends it to acme/handbook on GitHub. Private: only the people with access to it on GitHub can read it."]);
    pick("Free two");
    expect(hints()).toEqual([]);
    openMove("plans");
    pick("Free");
    expect(hints()).toEqual(["Moving it out of Plans removes it from acme/handbook on GitHub. GitHub's history keeps it."]);
    pick("Handbook");
    expect(hints()).toEqual(["It moves on GitHub too."]);
    pick("Other");
    expect(hints()).toEqual([
      "Moving it out of Plans removes it from acme/handbook on GitHub. GitHub's history keeps it.",
      "Moving it into Other sends it to acme/other on GitHub. Public: anyone can read it.",
    ]);
    pick("Plans");
    expect(hints()).toEqual([]);
  });

  it("says its own words once, whatever the owner's dry run answers of GitHub", async () => {
    // The server answers `github` on a home move too, for an agent: here the words for the folder chosen say it already.
    for (const github of [{ withheld: false }, { withheld: false, paused: true as const }]) {
      fileDocument.mockImplementation(async (_id, request) => ({ kind: "home", folder: request.targetFolderId ?? null, role: null, gains: [], loses: [], dryRun: request.dryRun === true, github }));
      openMove("free");
      const before = fileDocument.mock.calls.length;
      expand("Handbook");
      pick("Plans");
      expect(await screen.findByText("Nobody gains or loses access.")).toBeTruthy();
      expect(fileDocument.mock.calls.length).toBe(before + 1);
      expect(hints()).toEqual(["Moving it into Plans sends it to acme/handbook on GitHub. Private: only the people with access to it on GitHub can read it."]);
      pick("Free two");
      expect(hints()).toEqual([]);
      openMove("plans");
      pick("Handbook");
      expect(await screen.findByText("Nobody gains or loses access.")).toBeTruthy();
      expect(hints()).toEqual(["It moves on GitHub too."]);
    }
  });

  it("says what moving out does when the document's folder isn't in the person's list", () => {
    cleanup();
    // Its home is a folder this list doesn't hold: only the document's own marker knows it is synced.
    open({
      filing: false,
      folders: SYNCED.filter((f) => f.folderId !== "plans"),
      currentFolderId: "plans",
      upTo: null,
      doc: { folderId: "plans", sync: { root: "hb", conn: "c1" } },
    });
    pick("Free");
    expect(hints()).toEqual(["Moving it out of its folder removes it from acme/handbook on GitHub. GitHub's history keeps it."]);
  });
});

describe("filing a document into a synced folder", () => {
  const TREE = [
    folder({ folderId: "hb", name: "Handbook", sync: { root: "hb", conn: "c1", isRoot: true, state: "connected", repo: "acme/handbook", visibility: "private" } } as Partial<FolderMeta>),
    folder({ folderId: "pub", name: "Site", sync: { root: "pub", conn: "c2", isRoot: true, state: "connected", repo: "acme/site", visibility: "public" } } as Partial<FolderMeta>),
    folder({ folderId: "wiki", name: "Wiki", sync: { root: "wiki", conn: "c3", isRoot: true, state: "connected", repo: "acme/wiki", visibility: "internal" } } as Partial<FolderMeta>),
    folder({ folderId: "home", name: "Travel" }),
    folder({ folderId: "plain", name: "Plain" }),
  ];
  const DOC = { sync: undefined, folderId: "home" };
  // What the server's dry run says of each synced folder (`github`): the folder it would sync through instead (`through`), or
  // whether that folder's repository withholds it (`withheld`, the send's own rule): for a document that isn't public now, a
  // public or internal one does. A folder outside every tree gets no answer about GitHub.
  let answers: Record<string, { withheld: boolean; paused?: true } | { through: string }>;
  const withheldAt = (map: Record<string, boolean>) => Object.fromEntries(Object.entries(map).map(([k, v]) => [k, { withheld: v }]));
  const hints = () => Array.from(document.querySelectorAll("[data-github-move]")).map((e) => e.textContent);
  // The server's answer for a filing that gives its people a role, whatever an earlier case left in place.
  beforeEach(() => {
    answers = withheldAt({ hb: false, pub: true, wiki: true });
    fileDocument.mockImplementation(async (_id, request) => {
      const there = request.targetFolderId ? answers[request.targetFolderId] : undefined;
      return {
        kind: "placed",
        folder: request.targetFolderId ?? null,
        role: request.role === "none" ? null : ((request.role ?? "editor") as FilingOutcome["role"]),
        gains: [],
        loses: [],
        dryRun: request.dryRun === true,
        ...(request.dryRun === true && there !== undefined ? { github: there } : {}),
      };
    });
  });
  const fileInto = async (name: string, props: Partial<Parameters<typeof MoveDialog>[0]> = {}) => {
    cleanup();
    open({ folders: TREE, doc: DOC, ...props });
    fireEvent.click(screen.getByRole("option", { name }));
    await waitFor(() => expect(fileDocument).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByText("Working out who gains access")).toBeNull());
  };

  it("says it also goes to the repository when that folder's people get access", async () => {
    await fileInto("Handbook");
    expect(hints()).toEqual(["It also goes to acme/handbook on GitHub."]);
  });

  it("says it won't go when no one new gets access, and follows the choice", async () => {
    await fileInto("Handbook");
    fireEvent.change(screen.getByLabelText("That folder’s people"), { target: { value: "none" } });
    await waitFor(() => expect(hints()).toEqual(["It won't go to GitHub, since Handbook's people get no access."]));
  });

  it("says what the dry run says the send does: a public or internal repository withholds a document that isn't public now", async () => {
    await fileInto("Site");
    expect(hints()).toEqual(["It won't go to GitHub: acme/site is public and this document isn't."]);
    await fileInto("Wiki");
    expect(hints()).toEqual(["It won't go to GitHub: acme/wiki is internal and this document isn't public."]);
    // Public through its home folder, though private itself: the server says it goes, and so does the preview.
    answers = { ...answers, ...withheldAt({ pub: false, wiki: false }) };
    await fileInto("Site");
    expect(hints()).toEqual(["It also goes to acme/site on GitHub."]);
    await fileInto("Wiki");
    expect(hints()).toEqual(["It also goes to acme/wiki on GitHub."]);
  });

  it("says it won't go from the folder chosen when the dry run says an older listing or its home comes first", async () => {
    // Held through Plain, an older listing that gives access: Plain stays where it syncs from (ruling R45).
    answers = { ...answers, hb: { through: "plain" } };
    await fileInto("Handbook", { doc: { ...DOC, sync: { root: "pub", conn: "c2", state: "held", reason: "public-repo", via: "plain" } } });
    expect(hints()).toEqual(["It won't go to GitHub from Handbook: it syncs through Plain instead."]);
  });

  it("says it goes once the folder syncs again when the dry run says sync is off", async () => {
    answers = { ...answers, hb: { withheld: false, paused: true } };
    await fileInto("Handbook");
    expect(hints()).toEqual(["It goes to acme/handbook on GitHub once Handbook syncs again."]);
  });

  it("asks for nothing more than the dry run it already makes", async () => {
    await fileInto("Wiki");
    // One dry run for the folder chosen, and nothing else asked of the server.
    expect(fileDocument.mock.calls.map(([, request]) => [request.targetFolderId, request.dryRun])).toEqual([["wiki", true]]);
  });

  it("says a document already on GitHub does not go again", async () => {
    answers = { ...answers, hb: { through: "plain" } };
    await fileInto("Handbook", { doc: { ...DOC, sync: { root: "pub", conn: "c2", state: "synced", via: "plain" } } });
    expect(hints()).toEqual(["It's already on GitHub through Plain, so it won't go again."]);
  });

  it("says nothing of GitHub for a folder that is not synced, and never the move sentences", async () => {
    await fileInto("Plain");
    expect(hints()).toEqual([]);
    expect(document.body.textContent).not.toContain("Moving it into");
  });

  it("says nothing until the dry run has answered", () => {
    cleanup();
    fileDocument.mockImplementationOnce(() => new Promise(() => {}));
    open({ folders: TREE, doc: DOC });
    fireEvent.click(screen.getByRole("option", { name: "Handbook" }));
    expect(hints()).toEqual([]);
  });
});
