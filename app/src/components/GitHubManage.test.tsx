// SPDX-License-Identifier: Apache-2.0
// The manage view lists where each folder syncs, its state in words and what needs attention, and makes only the changes it is asked to (SPEC §27).

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { auth } = vi.hoisted(() => ({
  auth: { currentUser: { getIdToken: async () => "id-token-u1" } as null | { getIdToken: () => Promise<string> } },
}));
vi.mock("../firebase", () => ({ auth, db: {}, rtdb: null }));
vi.mock("../github", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../github")>()),
  goToGitHub: vi.fn(),
}));

import { goToGitHub } from "../github";
import type { FolderMeta } from "../types";
import { GitHubDialog } from "./GitHubDialog";
import { andMore, mappingLine, pausedWords } from "../workspace/sync";

const ME = "me@example.com";
const folder = (over: Partial<FolderMeta>): FolderMeta =>
  ({ parentId: null, ancestors: [], depth: 0, ownerEmail: ME, members: [ME], viewers: [], editors: [], editorMembers: [ME], ...over }) as FolderMeta;

const HANDBOOK = folder({ folderId: "handbook", name: "Handbook", slug: "handbook", members: [ME, "dana@example.com"] });
const POLICIES = folder({ folderId: "policies", name: "Policies", slug: "policies" });
const THEIRS = folder({ folderId: "theirs", name: "Theirs", ownerEmail: "dana@example.com", members: ["dana@example.com", ME] });
const INSIDE = folder({ folderId: "inside", name: "Inside a synced one", sync: { root: "elsewhere", conn: "c9" } });
const BUILT_IN = folder({ folderId: "built", name: "Built in" });
const FOLDERS = [HANDBOOK, POLICIES, THEIRS, INSIDE, BUILT_IN];

/** The root of a connection, as the reconciler leaves its marker. */
const root = (f: FolderMeta, state = "connected", reason?: string): FolderMeta => ({
  ...f,
  sync: { root: f.folderId, conn: "c1", isRoot: true, state: state as "connected", repo: "acme/handbook", branch: "main", path: `docs/${f.slug}`, ...(reason ? { reason } : {}) },
});

let posted: Array<Record<string, unknown>> = [];
let replies: Record<string, () => Response | Promise<Response>> = {};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  posted = [];
  auth.currentUser = { getIdToken: async () => "id-token-u1" };
  replies = {};
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      posted.push(body);
      const reply = replies[String(body.op)];
      return reply ? reply() : json({ state: "connected" });
    }),
  );
  vi.mocked(goToGitHub).mockClear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

interface Mounted {
  onClose: ReturnType<typeof vi.fn>;
  rerender: (folders: FolderMeta[], origin?: FolderMeta) => void;
}

function mount(start: { kind: "open" }, origin: FolderMeta = HANDBOOK, folders: FolderMeta[] = FOLDERS, web?: string): Mounted {
  const onShare = vi.fn();
  const onClose = vi.fn();
  const ui = (o: FolderMeta, fs: FolderMeta[]) => (
    <GitHubDialog folder={o} folders={fs} me={ME} builtIn={new Set(["built"])} start={start} web={web} onShare={onShare} onClose={onClose} />
  );
  const view = render(ui(origin, folders));
  return { onClose, rerender: (fs, o = origin) => view.rerender(ui(o, fs)) };
}

/** A mapping's line, by its whole text: the "⇄ {name}" part of it is a span of its own (dialogs.css .sync-pair). */
const isLine = (text: string) => (_: string, el: Element | null) => el?.classList.contains("share-name") === true && el.textContent === text;
const lineOf = (text: string) => screen.getByText(isLine(text));
const findLine = (text: string) => screen.findByText(isLine(text));

/** A button on one folder's row of the manage view. */
const rowButton = (folderName: string, name: string) => {
  const row = screen.getByText(new RegExp(`⇄ ${folderName}$`)).closest("li") as HTMLElement;
  return within(row).getByRole("button", { name }) as HTMLButtonElement;
};
const button = (name: string | RegExp) => screen.getByRole("button", { name }) as HTMLButtonElement;
const ops = () => posted.map((p) => p.op);

describe("managing a connection", () => {
  const ORIGIN = root(HANDBOOK);
  const STATUS = {
    repoFullName: "acme/handbook",
    branch: "main",
    path: "docs/handbook",
    state: "connected",
    owner: true,
    mappings: [
      { folderId: "handbook", name: "Handbook", path: "docs/handbook", state: "connected" },
      { folderId: "policies", name: "Policies", path: "docs/policies", state: "paused", reason: "by-owner" },
    ],
  };

  async function manage(status: unknown = STATUS, origin: FolderMeta = ORIGIN, web?: string) {
    replies.status = () => json(status);
    // Policies is a root of the same connection, as its marker says while its mapping lasts.
    const view = mount({ kind: "open" }, origin, [origin, root(POLICIES, "paused", "by-owner")], web);
    await screen.findByText((_, el) => el?.classList.contains("share-name") === true && /^acme\/handbook · .+ ⇄ Handbook$/.test(el.textContent ?? ""));
    return view;
  }

  it("lists each of the person's folders on the connection, with its state in words", async () => {
    await manage();
    expect(screen.getByRole("dialog", { name: "“Handbook” on GitHub" })).toBeTruthy();
    expect(posted).toEqual([{ op: "status", folderId: "handbook" }]);
    expect(lineOf("acme/handbook · main · docs/policies ⇄ Policies")).toBeTruthy();
    expect(screen.getByText("Connected")).toBeTruthy();
    expect(screen.getByText("Paused. Resume it to carry on.")).toBeTruthy();
    // A pause of the person's own is undone by Resume, and only by it.
    expect(rowButton("Policies", "Resume")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Sync now" })).toHaveLength(1);
  });

  it("pauses, resumes and syncs now, each with its own op on its own folder", async () => {
    await manage();
    expect(rowButton("Handbook", "Pause").getAttribute("aria-describedby")).toBeTruthy();
    fireEvent.click(rowButton("Handbook", "Pause"));
    await waitFor(() => expect(ops()).toEqual(["status", "pause", "status"]));
    fireEvent.click(rowButton("Policies", "Resume"));
    await waitFor(() => expect(ops()).toContain("resume"));
    await waitFor(() => expect(rowButton("Handbook", "Sync now").disabled).toBe(false));
    fireEvent.click(rowButton("Handbook", "Sync now"));
    await waitFor(() => expect(ops()).toContain("syncNow"));
    expect(posted.filter((p) => p.op !== "status")).toEqual([
      { op: "pause", folderId: "handbook" },
      { op: "resume", folderId: "policies" },
      { op: "syncNow", folderId: "handbook" },
    ]);
  });

  it("asks before removing, saying nothing is deleted on either side", async () => {
    await manage();
    fireEvent.click(rowButton("Policies", "Remove…"));
    expect(ops()).toEqual(["status"]);
    const ask = screen.getByRole("group", { name: "Stop syncing Policies?" });
    expect(ask.textContent).toContain("Nothing is deleted on either side");
    fireEvent.click(within(ask).getByRole("button", { name: "Keep syncing" }));
    expect(screen.queryByRole("group", { name: "Stop syncing Policies?" })).toBeNull();
    fireEvent.click(rowButton("Policies", "Remove…"));
    fireEvent.click(within(screen.getByRole("group", { name: "Stop syncing Policies?" })).getByRole("button", { name: "Remove" }));
    await waitFor(() => expect(ops()).toContain("remove"));
    expect(posted.find((p) => p.op === "remove")).toEqual({ op: "remove", folderId: "policies" });
  });

  it("asks before disconnecting, saying nothing is deleted on either side", async () => {
    await manage();
    fireEvent.click(button("Disconnect…"));
    const ask = screen.getByRole("group", { name: "Disconnect from acme/handbook?" });
    expect(ask.textContent).toContain("Nothing is deleted on either side");
    expect(ops()).toEqual(["status"]);
    fireEvent.click(within(ask).getByRole("button", { name: "Disconnect" }));
    await waitFor(() => expect(ops()).toContain("disconnect"));
    expect(posted.find((p) => p.op === "disconnect")).toEqual({ op: "disconnect", folderId: "handbook" });
  });

  describe("once everything is disconnected", () => {
    const ONE = { ...STATUS, mappings: [STATUS.mappings[0]] };
    const leaving = { ...ONE, state: "removing", mappings: [{ ...STATUS.mappings[0], state: "removing" }] };

    it("goes from asking, through Disconnecting…, to saying it is over, with only Done left", async () => {
      replies.status = () => json(ONE);
      const { rerender, onClose } = mount({ kind: "open" }, ORIGIN, [ORIGIN]);
      await findLine("acme/handbook · main · docs/handbook ⇄ Handbook");
      fireEvent.click(button("Disconnect…"));
      const going = root(HANDBOOK, "removing");
      replies.disconnect = () => json({ mappings: [{ folderId: "handbook", state: "removing" }] });
      replies.status = () => json(leaving);
      fireEvent.click(within(screen.getByRole("group", { name: "Disconnect from acme/handbook?" })).getByRole("button", { name: "Disconnect" }));
      await waitFor(() => expect(ops()).toEqual(["status", "disconnect", "status"]));
      act(() => rerender([going], going));
      expect(button("Disconnecting…").disabled).toBe(true);
      expect(button("Add a folder").disabled).toBe(true);
      expect(screen.getByText("This takes a moment, and goes on if you close this window. Nothing is deleted on either side.")).toBeTruthy();
      expect(screen.queryByRole("heading", { name: "Handbook is disconnected" })).toBeNull();
      // The reconciler has cleared the marker.
      act(() => rerender([HANDBOOK], HANDBOOK));
      expect(screen.getByRole("heading", { name: "Handbook is disconnected" })).toBeTruthy();
      expect(screen.getByText("It no longer syncs with acme/handbook. Nothing was deleted: your documents are still here, and the files are still on GitHub.")).toBeTruthy();
      const dialog = screen.getByRole("dialog");
      expect(dialog.textContent).not.toContain("⇄");
      expect(within(dialog).queryByRole("link")).toBeNull();
      expect(within(dialog).getAllByRole("button").map((b) => b.getAttribute("aria-label") ?? b.textContent)).toEqual(["Close", "Done"]);
      fireEvent.click(button("Done"));
      expect(onClose).toHaveBeenCalled();
    });

    it("says it is over, not that a read failed, when the marker went before the server was asked again", async () => {
      replies.status = () => json(ONE);
      const { rerender } = mount({ kind: "open" }, ORIGIN, [ORIGIN]);
      await findLine("acme/handbook · main · docs/handbook ⇄ Handbook");
      replies.status = () => json({ error: "not found" }, 404);
      fireEvent.click(rowButton("Handbook", "Sync now"));
      expect(await screen.findByRole("alert")).toBeTruthy();
      act(() => rerender([HANDBOOK], HANDBOOK));
      expect(screen.getByRole("heading", { name: "Handbook is disconnected" })).toBeTruthy();
      expect(screen.queryByRole("alert")).toBeNull();
    });

    it("counts several folders, and still offers Disconnect… while one of them syncs", async () => {
      const { rerender } = await manage();
      act(() => rerender([ORIGIN, root(POLICIES, "removing")], ORIGIN));
      expect(button("Disconnect…").disabled).toBe(false);
      act(() => rerender([HANDBOOK, POLICIES], HANDBOOK));
      expect(screen.getByRole("heading", { name: "Your 2 folders are disconnected" })).toBeTruthy();
      expect(screen.getByText(/^They no longer sync with acme\/handbook\./)).toBeTruthy();
    });
  });

  it("offers Sync now beside a pause the system made, after saying what to fix, and no Resume, which would only refuse", async () => {
    await manage(
      { ...STATUS, state: "paused", reason: "archived", mappings: [{ folderId: "handbook", name: "Handbook", path: "docs/handbook", state: "paused", reason: "archived" }] },
      root(HANDBOOK, "paused", "archived"),
    );
    const words = screen.getByText("Paused. acme/handbook is archived on GitHub. Unarchive it, then choose Sync now.");
    const row = words.closest("li") as HTMLElement;
    expect(within(row).queryByRole("button", { name: "Resume" })).toBeNull();
    expect(within(row).queryByRole("button", { name: "Pause" })).toBeNull();
    fireEvent.click(rowButton("Handbook", "Sync now"));
    await waitFor(() => expect(ops()).toEqual(["status", "syncNow", "status"]));
    expect(posted[1]).toEqual({ op: "syncNow", folderId: "handbook" });
  });

  it("renders every pause line from sync.ts, for each reason the system gives", async () => {
    for (const reason of ["by-owner", "flag-off", "app-removed", "repo-gone", "archived", "protected", "write-refused", "tree-too-large", "ignore-too-large", "visibility", "trashed", "owner", "path-gone", "deletes", "unknown"]) {
      cleanup();
      await manage(
        { ...STATUS, state: "paused", reason, mappings: [{ folderId: "handbook", name: "Handbook", path: "docs/handbook", state: "paused", reason }] },
        root(HANDBOOK, "paused", reason),
      );
      expect(screen.getByText(pausedWords(reason, "acme/handbook", "Handbook", true, "main")), reason).toBeTruthy();
    }
  });

  describe("the breaker, and a folder gone from GitHub", () => {
    const HEAD = "abcdef0123456789abcdef0123456789abcdef01";
    const pausedLine = (reason: string, extra: Record<string, unknown> = {}) => ({ folderId: "handbook", name: "Handbook", path: "docs/handbook", state: "paused", reason, ...extra });
    const rowOf = (words: string) => screen.getByText(words).closest("li") as HTMLElement;
    /** The row's "On GitHub:" line. */
    const onGitHub = (row: HTMLElement) => [...row.querySelectorAll(".share-sub")].find((e) => e.textContent?.startsWith("On GitHub: ")) as HTMLElement;

    it("says what GitHub removed, and offers its two answers in place of Sync now, each sending its own op", async () => {
      await manage({ ...STATUS, state: "paused", reason: "deletes", mappings: [pausedLine("deletes", { deletes: { count: 6, head: HEAD } })] }, root(HANDBOOK, "paused", "deletes"));
      const row = rowOf(pausedWords("deletes", "acme/handbook", "Handbook", true, "main"));
      expect(within(row).getByText("GitHub removed 6 documents from docs/handbook in abcdef0.")).toBeTruthy();
      expect(within(row).queryByRole("button", { name: "Sync now" })).toBeNull();
      expect(within(row).queryByRole("button", { name: "Resume" })).toBeNull();
      expect(within(row).getAllByRole("button").map((b) => b.textContent)).toEqual(["Put them in the Trash", "Put them back on GitHub", "Remove…"]);
      // Wider than a phone in one line: the row of buttons is the one that wraps (dialogs.css .member-actions-wrap, held by e2e a47).
      expect(within(row).getByRole("button", { name: "Remove…" }).parentElement?.classList.contains("member-actions-wrap")).toBe(true);
      // Its words go across the row and its buttons beneath them, though it lists no paths: beside four buttons, the words' column
      // is too narrow at a laptop's width (dialogs.css .member-row-full).
      expect(row.classList.contains("member-row-full")).toBe(true);
      fireEvent.click(rowButton("Handbook", "Put them in the Trash"));
      await waitFor(() => expect(ops()).toEqual(["status", "applyDeletes", "status"]));
      await waitFor(() => expect(rowButton("Handbook", "Put them back on GitHub").disabled).toBe(false));
      fireEvent.click(rowButton("Handbook", "Put them back on GitHub"));
      await waitFor(() => expect(ops()).toContain("putBack"));
      expect(posted.filter((p) => p.op !== "status")).toEqual([
        { op: "applyDeletes", folderId: "handbook" },
        { op: "putBack", folderId: "handbook" },
      ]);
    });

    it("keeps Sync now beside the answers while the connection's own pause is what the row says", async () => {
      await manage(
        { ...STATUS, state: "paused", reason: "archived", mappings: [pausedLine("archived", { deletes: { count: 6, head: HEAD } })] },
        root(HANDBOOK, "paused", "archived"),
      );
      const row = rowOf(pausedWords("archived", "acme/handbook", "Handbook", true, "main"));
      expect(within(row).getByText("GitHub removed 6 documents from docs/handbook in abcdef0.")).toBeTruthy();
      expect(row.classList.contains("member-row-full")).toBe(true);
      expect(within(row).getAllByRole("button").map((b) => b.textContent)).toEqual(["Put them in the Trash", "Put them back on GitHub", "Sync now", "Remove…"]);
    });

    it("offers Put them back on GitHub beside a folder gone from GitHub, and Sync now, which checks it again", async () => {
      await manage({ ...STATUS, state: "paused", reason: "path-gone", mappings: [pausedLine("path-gone")] }, root(HANDBOOK, "paused", "path-gone"));
      const row = rowOf(pausedWords("path-gone", "acme/handbook", "Handbook", true, "main"));
      expect(within(row).getAllByRole("button").map((b) => b.textContent)).toEqual(["Put them back on GitHub", "Sync now", "Remove…"]);
      expect(within(row).queryByText(/GitHub removed/)).toBeNull();
      // No breaker, no full row: three buttons leave the words room.
      expect(row.classList.contains("member-row-full")).toBe(false);
      // GitHub has nothing at its path: the path is said, never linked.
      expect([onGitHub(row).textContent, onGitHub(row).querySelector("a")]).toEqual(["On GitHub: docs/handbook", null]);
      fireEvent.click(rowButton("Handbook", "Put them back on GitHub"));
      await waitFor(() => expect(ops()).toEqual(["status", "putBack", "status"]));
      expect(posted[1]).toEqual({ op: "putBack", folderId: "handbook" });
    });

    it("lists the paths GitHub removed under what it says, and how many more past the 50 listed", async () => {
      const items = Array.from({ length: 50 }, (_, i) => `docs/handbook/f${String(i).padStart(2, "0")}.md`);
      await manage({ ...STATUS, state: "paused", reason: "deletes", mappings: [pausedLine("deletes", { deletes: { count: 57, head: HEAD, items } })] }, root(HANDBOOK, "paused", "deletes"));
      const row = rowOf(pausedWords("deletes", "acme/handbook", "Handbook", true, "main"));
      const said = within(row).getByText("GitHub removed 57 documents from docs/handbook in abcdef0.");
      const list = row.querySelector(".sync-removed") as HTMLElement;
      expect(list.tagName).toBe("UL");
      expect(said.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      // Across the whole row, never in the words' column beside four buttons (dialogs.css .member-row-full).
      expect([list.parentElement, row.classList.contains("member-row-full")]).toEqual([row, true]);
      expect(row.querySelector(".share-principal")?.contains(list)).toBe(false);
      // A screen reader hears how many, the paths, then the answers: the list comes before every button in the document.
      const before = within(row)
        .getAllByRole("button")
        .map((b) => [b.textContent, Boolean(list.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)]);
      expect(before).toEqual([
        ["Put them in the Trash", true],
        ["Put them back on GitHub", true],
        ["Remove…", true],
      ]);
      // On screen it stays under the answers: `order` puts the buttons, then the list, after the words.
      const css = readFileSync(resolve(__dirname, "../styles/dialogs.css"), "utf8");
      const orderOf = (sel: string) => Number(new RegExp(`\\.member-row-full > \\.${sel}\\s*\\{[^}]*order:\\s*(\\d+)`).exec(css)?.[1]);
      expect([orderOf("member-actions"), orderOf("sync-removed")]).toEqual([1, 2]);
      expect([...list.querySelectorAll("li")].map((li) => li.textContent)).toEqual([...items, andMore(7)]);
      expect(andMore(7)).toBe("and 7 more");
      // Every one listed: nothing more to say.
      cleanup();
      await manage({ ...STATUS, state: "paused", reason: "deletes", mappings: [pausedLine("deletes", { deletes: { count: 2, head: HEAD, items: items.slice(0, 2) } })] }, root(HANDBOOK, "paused", "deletes"));
      const two = rowOf(pausedWords("deletes", "acme/handbook", "Handbook", true, "main"));
      expect([...two.querySelectorAll(".sync-removed li")].map((li) => li.textContent)).toEqual(items.slice(0, 2));
      // A line from a server that sent no paths says the count alone.
      cleanup();
      await manage({ ...STATUS, state: "paused", reason: "deletes", mappings: [pausedLine("deletes", { deletes: { count: 6, head: HEAD } })] }, root(HANDBOOK, "paused", "deletes"));
      expect(screen.queryByText("GitHub removed 6 documents from docs/handbook in abcdef0.")).toBeTruthy();
      expect(document.querySelector(".sync-removed")).toBeNull();
      // Its words still go across the row, whether or not it lists paths.
      expect(rowOf(pausedWords("deletes", "acme/handbook", "Handbook", true, "main")).classList.contains("member-row-full")).toBe(true);
    });

    it("keeps Put them back on GitHub for a folder gone from GitHub while its connection is paused, by the mapping's own gone", async () => {
      // The connection's pause is what the row says, from the server and from the root's marker alike.
      await manage({ ...STATUS, state: "paused", reason: "archived", mappings: [pausedLine("archived", { gone: true })] }, root(HANDBOOK, "paused", "archived"));
      const row = rowOf(pausedWords("archived", "acme/handbook", "Handbook", true, "main"));
      expect(within(row).getAllByRole("button").map((b) => b.textContent)).toEqual(["Put them back on GitHub", "Sync now", "Remove…"]);
      expect([onGitHub(row).textContent, onGitHub(row).querySelector("a")]).toEqual(["On GitHub: docs/handbook", null]);
      fireEvent.click(rowButton("Handbook", "Put them back on GitHub"));
      await waitFor(() => expect(ops()).toEqual(["status", "putBack", "status"]));
      expect(posted[1]).toEqual({ op: "putBack", folderId: "handbook" });
      // Without it, the same pause offers no answer it doesn't ask.
      cleanup();
      await manage({ ...STATUS, state: "paused", reason: "archived", mappings: [pausedLine("archived")] }, root(HANDBOOK, "paused", "archived"));
      const plain = rowOf(pausedWords("archived", "acme/handbook", "Handbook", true, "main"));
      expect(within(plain).getAllByRole("button").map((b) => b.textContent)).toEqual(["Sync now", "Remove…"]);
      // Its folder still on GitHub, the path links to it.
      expect(onGitHub(plain).querySelector("a")?.textContent).toBe("docs/handbook");
    });
  });

  it("says the mapping line's text as it always has, with ⇄ and the folder's name kept together in one span that wraps as one piece", async () => {
    await manage();
    const line = lineOf("acme/handbook · main · docs/handbook ⇄ Handbook");
    expect(line.textContent).toBe(mappingLine("acme/handbook", "main", "docs/handbook", "Handbook"));
    const pair = line.querySelectorAll(".sync-pair");
    expect([...pair].map((p) => p.textContent)).toEqual(["⇄ Handbook"]);
    expect(line.classList.contains("sync-line")).toBe(true);
    // dialogs.css: the line wraps instead of cutting, and the pair is one inline box, so it moves to a line of its own whole; only a
    // name wider than the line itself wraps inside it, after ⇄ and its first word.
    const css = readFileSync(resolve(__dirname, "../styles/dialogs.css"), "utf8");
    expect(css).toMatch(/\.share-name\.sync-line\s*\{[^}]*white-space:\s*normal;[^}]*\}/);
    expect(css).toMatch(/\.sync-pair\s*\{[^}]*display:\s*inline-block;[^}]*\}/);
  });

  it("says a 409's reason in the app's words, naming the row that was acted on, not the folder the dialog opened on", async () => {
    await manage(
      {
        ...STATUS,
        mappings: [
          { folderId: "handbook", name: "Handbook", path: "docs/handbook", state: "connected" },
          { folderId: "policies", name: "Policies", path: "docs/policies", state: "paused", reason: "by-owner" },
        ],
      },
      root(HANDBOOK, "connected"),
    );
    replies.resume = () => json({ error: "Something neutral.", reason: "trashed" }, 409);
    fireEvent.click(rowButton("Policies", "Resume"));
    const text = (await screen.findByRole("alert")).textContent;
    expect(text).toBe(pausedWords("trashed", "acme/handbook", "Policies", true, "main"));
    expect(text).toContain("Policies is in the Trash");
    expect(text).not.toContain("Handbook");
  });

  it("keeps the server's sentence for a 409 whose code the app doesn't know", async () => {
    for (const reason of ["unknown", "a-code-from-tomorrow"]) {
      await manage();
      replies.resume = () => json({ error: "Policies is paused for a reason this page can't say.", reason }, 409);
      fireEvent.click(rowButton("Policies", "Resume"));
      expect((await screen.findByRole("alert")).textContent, reason).toBe("Policies is paused for a reason this page can't say.");
      cleanup();
    }
  });

  it("says what to fix, then Sync now, for every pause the system makes, and Resume only for the person's own", () => {
    for (const reason of ["flag-off", "app-removed", "repo-gone", "archived", "write-refused", "tree-too-large", "visibility", "trashed", "owner"]) {
      const words = pausedWords(reason, "acme/handbook", "Handbook");
      expect(words, reason).toMatch(/^Paused\. .+, then choose Sync now[.;]/);
      expect(words, reason).not.toMatch(/by itself/);
      expect(pausedWords(reason, "acme/handbook", "Handbook", false), reason).not.toMatch(/Sync now/);
    }
    // Neutral: its owner and the person who connected it may be two people, and either may have paused it.
    expect(pausedWords("by-owner", "acme/handbook", "Handbook")).toBe("Paused. Resume it to carry on.");
    expect(pausedWords("app-removed", "acme/handbook", "Handbook")).toBe(
      "Paused. Bikeshed's GitHub App can't reach acme/handbook any more. Install the App on acme/handbook again, then choose Sync now.",
    );
    expect(pausedWords("write-refused", "acme/handbook", "Handbook")).toBe(
      "Paused. GitHub refused Bikeshed's write to acme/handbook. Check that Bikeshed's App can still write to it, then choose Sync now.",
    );
    expect(pausedWords("tree-too-large", "acme/handbook", "Handbook")).toBe(
      "Paused. A folder synced with the branch holds more files on GitHub than Bikeshed can list at once. Keep fewer files in it, or sync a smaller folder, then choose Sync now.",
    );
  });

  it("says a protected branch's refusal with the real branch, and offers Sync now beside it", async () => {
    await manage(
      { ...STATUS, branch: "release/1.0", state: "paused", reason: "protected", mappings: [{ folderId: "handbook", name: "Handbook", path: "docs/handbook", state: "paused", reason: "protected" }] },
      root(HANDBOOK, "paused", "protected"),
    );
    const words = screen.getByText("Paused. GitHub refused Bikeshed's push to release/1.0. Let Bikeshed's App bypass the branch's rules, or connect another branch.");
    const row = words.closest("li") as HTMLElement;
    expect(within(row).getByRole("button", { name: "Sync now" })).toBeTruthy();
    expect(within(row).queryByRole("button", { name: "Resume" })).toBeNull();
    expect(pausedWords("protected", "acme/handbook", "Handbook", true, "main")).toBe(
      "Paused. GitHub refused Bikeshed's push to main. Let Bikeshed's App bypass the branch's rules, or connect another branch.",
    );
  });

  it("links each mapping to its folder on the branch on GitHub, in a new tab", async () => {
    await manage({ ...STATUS, branch: "release/1.0", mappings: [{ folderId: "handbook", name: "Handbook", path: "docs/hand book", state: "connected" }, { folderId: "policies", name: "Policies", path: "", state: "connected" }] });
    const links = screen.getAllByRole("link") as HTMLAnchorElement[];
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      "https://github.com/acme/handbook/tree/release/1.0/docs/hand%20book",
      "https://github.com/acme/handbook/tree/release/1.0",
    ]);
    for (const a of links) {
      expect(a.getAttribute("target")).toBe("_blank");
      expect(a.getAttribute("rel")).toBe("noopener noreferrer");
    }
  });

  /** The lines the manage view lists under the Handbook row. */
  const listed = () => {
    const row = lineOf("acme/handbook · main · docs/handbook ⇄ Handbook").closest("li") as HTMLElement;
    return within(row).queryAllByRole("listitem").map((li) => li.textContent);
  };

  it("lists what needs attention under its mapping, each with its path, a colon, and the fact naming what is at fault", async () => {
    // Every reason, each entry naming what its reason names, as the server carries it (`detail`), and one the app doesn't know.
    const at = (docId: string, state: string, reason: string, path: string, detail?: string[]) => ({ docId, state, reason, path, ...(detail ? { detail } : {}) });
    const attention = [
      at("d1", "held", "changed-on-github", "docs/handbook/a.md", ["docs/handbook/a.md"]),
      at("d2", "held", "taken-on-github", "docs/handbook/leave.md", ["docs/handbook/leave.md"]),
      at("d3", "refused", "credential", "docs/handbook/keys", ["docs/handbook/keys/AGENTS.md"]),
      at("d4", "refused", "folder-name", "docs/handbook/Q1: plans/d00.md", ["docs/handbook/Q1: plans"]),
      at("d5", "refused", "name-clash", "docs/handbook/plan.md"),
      at("d6", "partial", "name", "docs/handbook/odd", ["docs/handbook/odd/a:b.txt", "docs/handbook/odd/c?d.txt"]),
      at("d7", "partial", "too-large", "docs/handbook/film", ["docs/handbook/film/film.mp4"]),
      at("d8", "refused", "paths-too-long", "docs/handbook/deep"),
      at("d9", "held", "something-new", "docs/handbook/new.md", ["docs/handbook/new.md"]),
      // GitHub removed or renamed it while it waited, as the entry's `there` says (sync.test.ts says the same words): the path once.
      { ...at("e1", "held", "changed-on-github", "docs/handbook/plan.md", ["docs/handbook/plan.md"]), there: [] },
      { ...at("e2", "held", "changed-on-github", "docs/handbook/road.md", ["docs/handbook/road.md"]), there: ["docs/handbook/roadmap.md"] },
    ];
    await manage({ ...STATUS, mappings: [{ ...STATUS.mappings[0], attention, attentionCount: attention.length }, STATUS.mappings[1]] });
    expect(listed()).toEqual([
      "docs/handbook/a.md: docs/handbook/a.md was changed on GitHub after Bikeshed last sent it. Bikeshed never overwrites a change made there, so this document's newer versions stay here for now.",
      "docs/handbook/leave.md: There's already a file at docs/handbook/leave.md on GitHub that Bikeshed didn't put there, and Bikeshed won't overwrite it.",
      "docs/handbook/keys: docs/handbook/keys/AGENTS.md looks like it holds a key or token, so none of this document goes to GitHub.",
      "docs/handbook/Q1: plans/d00.md: A folder above it, docs/handbook/Q1: plans, has a name GitHub can't use, so none of this document goes there.",
      "docs/handbook/plan.md: Its name on GitHub is already taken in its folder, by another item or by one in the Trash, so it isn't sent.",
      "docs/handbook/odd: GitHub can't take these file names, so they stay in Bikeshed: docs/handbook/odd/a:b.txt and docs/handbook/odd/c?d.txt. The rest of the document is on GitHub.",
      "docs/handbook/film: docs/handbook/film/film.mp4 is over 20 MB, the most Bikeshed syncs with GitHub, so it stays in Bikeshed. The rest of the document is on GitHub.",
      "docs/handbook/deep: Its files' paths on GitHub are too long for Bikeshed to keep track of, so none of it goes there.",
      "docs/handbook/new.md: It isn't on GitHub as it is here.",
      "docs/handbook/plan.md: It was removed on GitHub after Bikeshed last sent it, and this document has changed here since. Bikeshed doesn't put back on its own what was removed there, so its newer versions stay here for now.",
      "docs/handbook/road.md: It was renamed on GitHub to docs/handbook/roadmap.md after Bikeshed last sent it, and this document has changed here since. Bikeshed never overwrites a change made there, so its newer versions stay here for now.",
    ]);
    expect(screen.queryByText(/and \d+ more/)).toBeNull();
    // The other mapping has nothing to list.
    const other = lineOf("acme/handbook · main · docs/policies ⇄ Policies").closest("li") as HTMLElement;
    expect(within(other).queryAllByRole("listitem")).toEqual([]);
  });

  it("says an entry written before it carried what is at fault without naming the document's path as the file or folder", async () => {
    const attention = [
      { docId: "d1", state: "refused", reason: "folder-name", path: "docs/handbook/Q1: plans/d00.md" },
      { docId: "d2", state: "partial", reason: "too-large", path: "docs/handbook/film" },
      { docId: "d3", state: "partial", reason: "name", path: "docs/handbook/odd" },
      { docId: "d4", state: "refused", reason: "name", path: "docs/handbook/odder" },
      { docId: "d5", state: "refused", reason: "credential", path: "docs/handbook/keys" },
      { docId: "d6", state: "held", reason: "taken-on-github" },
    ];
    await manage({ ...STATUS, mappings: [{ ...STATUS.mappings[0], attention, attentionCount: attention.length }, STATUS.mappings[1]] });
    expect(listed()).toEqual([
      "docs/handbook/Q1: plans/d00.md: A folder above it has a name GitHub can't use, so none of this document goes there.",
      "docs/handbook/film: A file is over 20 MB, the most Bikeshed syncs with GitHub, so it stays in Bikeshed. The rest of the document is on GitHub.",
      "docs/handbook/odd: GitHub can't take the names of some of its files, so they stay in Bikeshed. The rest of the document is on GitHub.",
      "docs/handbook/odder: GitHub can't take the names of some of its files, so none of this document goes there.",
      "docs/handbook/keys: A file looks like it holds a key or token, so none of this document goes to GitHub.",
      // No path: no empty span before the fact.
      "There's already a file at that path on GitHub that Bikeshed didn't put there, and Bikeshed won't overwrite it.",
    ]);
    const row = lineOf("acme/handbook · main · docs/handbook ⇄ Handbook").closest("li") as HTMLElement;
    const spans = Array.from(row.querySelectorAll(".sync-attention-path")).map((e) => e.textContent);
    expect(spans).toHaveLength(5);
    expect(spans.every((t) => t !== "" && t!.endsWith(": "))).toBe(true);
  });

  it("lists a page that didn't come in as its path, a colon and the fact, with its fix beneath, beside the documents that aren't synced and in the server's order", async () => {
    const attention = [
      { state: "refused", reason: "not-a-template", path: "docs/handbook/README.md", folder: "handbook" },
      { docId: "d1", state: "held", reason: "changed-on-github", path: "docs/handbook/a.md", detail: ["docs/handbook/a.md"] },
      { state: "refused", reason: "taken-in-bikeshed", path: "docs/handbook/plan.md", detail: ["plan"], folder: "handbook" },
      { state: "refused", reason: "no-access", path: "docs/handbook/dana", folder: "policies" },
      { state: "refused", reason: "invalid-on-github", path: "docs/handbook/odd", detail: ["docs/handbook/odd/index.html", "its entry is missing."] },
      { state: "held", reason: "unreadable-on-github", path: "docs/handbook/slow.md", detail: ["docs/handbook/slow.md"] },
      { state: "refused", reason: "something-new", path: "docs/handbook/new" },
    ];
    await manage({ ...STATUS, mappings: [{ ...STATUS.mappings[0], attention, attentionCount: attention.length }, STATUS.mappings[1]] }, ORIGIN, "https://ghe.example.com");
    const row = lineOf("acme/handbook · main · docs/handbook ⇄ Handbook").closest("li") as HTMLElement;
    const shown = within(row).queryAllByRole("listitem").map((li) => li.textContent);
    expect(shown).toEqual([
      "docs/handbook/README.md: A Templates folder holds only templates, so this doesn't sync.Map its folder to a Documents folder, or add it to .bikeshedignore.",
      "docs/handbook/a.md: docs/handbook/a.md was changed on GitHub after Bikeshed last sent it. Bikeshed never overwrites a change made there, so this document's newer versions stay here for now.",
      "docs/handbook/plan.md: plan in Bikeshed already has this name, so this doesn't come in.Rename it on GitHub.",
      "docs/handbook/dana: The person who connected this folder can't add documents to Policies.Give them edit access to it.",
      "docs/handbook/odd: Bikeshed can't take it as it is: its entry is missing.Fix it on GitHub.",
      "docs/handbook/slow.md: Bikeshed couldn't read it from GitHub, so it comes in later.Choose Sync now to try again at once. Otherwise Bikeshed tries again at a later sync.",
      "docs/handbook/new: It doesn't come into Bikeshed.",
    ]);
    // The fix is its own line; a page links to its place on GitHub by the server's address, and a document has no link of its own.
    expect(within(row).getAllByText("Rename it on GitHub.")[0].className).toBe("sync-attention-fix");
    const links = within(row).getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")]);
    expect(links).toContainEqual(["docs/handbook/README.md", "https://ghe.example.com/acme/handbook/tree/main/docs/handbook/README.md"]);
    expect(links.map(([t]) => t)).not.toContain("docs/handbook/a.md");
  });

  it("the manage view lists it with its pull request's link, by the server's address for GitHub", async () => {
    const attention = [
      { docId: "d1", state: "conflict", reason: "changed-on-github", path: "docs/handbook/plan.md", detail: ["docs/handbook/plan.md"], pr: 12 },
      { docId: "d2", state: "conflict", reason: "taken-on-github", path: "docs/handbook/leave.md", detail: ["docs/handbook/leave.md"], pr: 13 },
      // Before it has a number, there is no pull request to open yet.
      { docId: "d3", state: "conflict", reason: "changed-on-github", path: "docs/handbook/new.md", detail: ["docs/handbook/new.md"] },
      // A number on anything but a conflict is no pull request of its.
      { docId: "d4", state: "held", reason: "changed-on-github", path: "docs/handbook/a.md", detail: ["docs/handbook/a.md"], pr: 14 },
    ];
    await manage({ ...STATUS, mappings: [{ ...STATUS.mappings[0], attention, attentionCount: attention.length }, STATUS.mappings[1]] }, ORIGIN, "https://ghe.example.com");
    expect(listed()).toEqual([
      "docs/handbook/plan.md: It changed in Bikeshed and on GitHub. Pull request #12 on GitHub has Bikeshed's copy.Open pull request #12",
      "docs/handbook/leave.md: docs/handbook/leave.md on GitHub has this name too. Pull request #13 on GitHub has this document's copy.Open pull request #13",
      "docs/handbook/new.md: It changed in Bikeshed and on GitHub. Bikeshed is opening a pull request with its copy.",
      "docs/handbook/a.md: docs/handbook/a.md was changed on GitHub after Bikeshed last sent it. Bikeshed never overwrites a change made there, so this document's newer versions stay here for now.",
    ]);
    const row = lineOf("acme/handbook · main · docs/handbook ⇄ Handbook").closest("li") as HTMLElement;
    const pulls = within(row).getAllByRole("link", { name: /^Open pull request/ }) as HTMLAnchorElement[];
    expect(pulls.map((a) => a.getAttribute("href"))).toEqual(["https://ghe.example.com/acme/handbook/pull/12", "https://ghe.example.com/acme/handbook/pull/13"]);
    for (const a of pulls) {
      expect(a.getAttribute("target")).toBe("_blank");
      expect(a.getAttribute("rel")).toBe("noopener noreferrer");
      // On a line of its own beneath the fact, as a page's fix is.
      expect(a.parentElement?.className).toBe("sync-attention-fix");
    }
  });

  it("says how many documents are still going to GitHub on the row, only while the mapping is syncing", async () => {
    const LINE = "Sending 11 documents to GitHub.";
    const lines = (over: object) => ({ ...STATUS, mappings: [{ ...STATUS.mappings[0], sending: 11, ...over }, STATUS.mappings[1]] });
    await manage(lines({ state: "marking" }), root(HANDBOOK, "marking"));
    const row = () => lineOf("acme/handbook · main · docs/handbook ⇄ Handbook").closest("li") as HTMLElement;
    expect(within(row()).getByText(LINE)).toBeTruthy();
    expect(screen.getAllByText(LINE)).toHaveLength(1);
    cleanup();
    await manage(lines({ state: "paused", reason: "by-owner" }), root(HANDBOOK, "paused", "by-owner"));
    expect(screen.queryByText(LINE)).toBeNull();
  });

  it("says how many more are coming from GitHub on the row, only while the mapping is syncing", async () => {
    const LINE = "Bringing in 3 more from GitHub.";
    const lines = (over: object, shown = STATUS.mappings[1]) => ({ ...STATUS, mappings: [{ ...STATUS.mappings[0], arriving: 3, ...over }, shown] });
    await manage(lines({}));
    const row = () => lineOf("acme/handbook · main · docs/handbook ⇄ Handbook").closest("li") as HTMLElement;
    expect(within(row()).getByText(LINE)).toBeTruthy();
    // Nothing is said of the mapping that has none.
    expect(screen.getAllByText(LINE)).toHaveLength(1);
    cleanup();
    // Paused by its owner or by the system: not bringing anything in, though the count stays stored (4b-R43).
    for (const [state, reason] of [["paused", "by-owner"], ["paused", "deletes"], ["paused", "archived"]]) {
      await manage(lines({ state, reason }), root(HANDBOOK, state, reason));
      expect(screen.queryByText(LINE), `${state} ${reason}`).toBeNull();
      cleanup();
    }
    // The connection's pause, which the server folds into each line and the root's marker follows.
    await manage(lines({ state: "paused", reason: "app-removed" }), root(HANDBOOK, "paused", "app-removed"));
    expect(screen.queryByText(LINE)).toBeNull();
    cleanup();
    // Being taken apart: nothing more comes in.
    await manage(lines({ state: "removing" }), root(HANDBOOK, "removing"));
    expect(screen.queryByText(LINE)).toBeNull();
    cleanup();
    // The mapping resumes: the line is back.
    await manage(lines({}), root(HANDBOOK, "marking"));
    expect(screen.getByText(LINE)).toBeTruthy();
  });

  it("drops what needs attention on a disconnected row, and keeps it while one is being disconnected", async () => {
    const attention = [{ docId: "d1", state: "refused", reason: "credential", path: "docs/x", detail: ["docs/x/AGENTS.md"] }];
    // Policies, in the person's list, carries no marker of this connection's any more: its row reads Disconnected.
    replies.status = () => json({ ...STATUS, mappings: [STATUS.mappings[0], { ...STATUS.mappings[1], state: "connected", reason: undefined, attention, attentionCount: 1 }] });
    mount({ kind: "open" }, ORIGIN, [ORIGIN, POLICIES]);
    await screen.findByText((_, el) => el?.classList.contains("share-name") === true && /^acme\/handbook · .+ ⇄ Handbook$/.test(el.textContent ?? ""));
    const policies = screen.getByText("Policies").closest("li") as HTMLElement;
    expect(within(policies).getByText("Disconnected. It no longer syncs with GitHub.")).toBeTruthy();
    expect(within(policies).queryAllByRole("listitem")).toEqual([]);
    cleanup();
    await manage({ ...STATUS, state: "removing", mappings: [{ ...STATUS.mappings[0], state: "removing", attention, attentionCount: 1 }] }, root(HANDBOOK, "removing"));
    expect(screen.getByText("Disconnecting")).toBeTruthy();
    expect(listed()).toEqual(["docs/x: docs/x/AGENTS.md looks like it holds a key or token, so none of this document goes to GitHub."]);
  });

  it("says how many more there are when the count passes the list: 60 documents, 50 listed", async () => {
    const attention = Array.from({ length: 50 }, (_, i) => ({ docId: `d${i}`, state: "held", reason: "credential", path: `docs/handbook/f${i}.md` }));
    await manage({ ...STATUS, mappings: [{ ...STATUS.mappings[0], attention, attentionCount: 60 }, STATUS.mappings[1]] });
    const row = lineOf("acme/handbook · main · docs/handbook ⇄ Handbook").closest("li") as HTMLElement;
    expect(within(row).getAllByText(/looks like it holds a key or token/)).toHaveLength(50);
    expect(within(row).getByText("and 10 more")).toBeTruthy();
  });

  it("links with the address the server gave for GitHub's website, never a fixed one", async () => {
    await manage(STATUS, ORIGIN, "https://ghe.example.com");
    const links = screen.getAllByRole("link") as HTMLAnchorElement[];
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      "https://ghe.example.com/acme/handbook/tree/main/docs/handbook",
      "https://ghe.example.com/acme/handbook/tree/main/docs/policies",
    ]);
  });

  it("follows a root's live state over what the server said", async () => {
    const marking = root(HANDBOOK, "marking");
    const { rerender } = await manage({ ...STATUS, state: "marking", mappings: [{ folderId: "handbook", name: "Handbook", path: "docs/handbook", state: "marking" }] }, marking);
    expect(screen.getByText("Connecting")).toBeTruthy();
    act(() => rerender([ORIGIN, POLICIES], ORIGIN));
    expect(screen.getByText("Connected")).toBeTruthy();
  });

  it("offers Sync now at Connecting too, so a pass that stalled can be started again", async () => {
    const marking = root(HANDBOOK, "marking");
    await manage({ ...STATUS, state: "marking", mappings: [{ folderId: "handbook", name: "Handbook", path: "docs/handbook", state: "marking" }] }, marking);
    expect(screen.getByText("Connecting")).toBeTruthy();
    fireEvent.click(rowButton("Handbook", "Sync now"));
    await waitFor(() => expect(ops()).toEqual(["status", "syncNow", "status"]));
    expect(posted[1]).toEqual({ op: "syncNow", folderId: "handbook" });
  });

  it("says a folder is disconnected once its removal has finished, and offers nothing more for it", async () => {
    const going = { ...POLICIES, sync: { root: "policies", conn: "c1", isRoot: true, state: "removing" as const, repo: "acme/handbook", branch: "main", path: "docs/policies" } };
    const status = {
      ...STATUS,
      mappings: [STATUS.mappings[0], { folderId: "policies", name: "Policies", path: "docs/policies", state: "removing" }],
    };
    replies.status = () => json(status);
    const { rerender } = mount({ kind: "open" }, ORIGIN, [ORIGIN, going]);
    await findLine("acme/handbook · main · docs/policies ⇄ Policies");
    const row = () => screen.getByText(/(^|⇄ )Policies$/, { selector: ".share-name, .sync-pair" }).closest("li") as HTMLElement;
    expect(within(row()).getByText("Disconnecting")).toBeTruthy();
    expect(within(row()).queryAllByRole("button")).toEqual([]);
    // The reconciler has cleared its marker and deleted the mapping: the server's last answer is all that is left.
    act(() => rerender([ORIGIN, POLICIES], ORIGIN));
    expect(within(row()).getByText("Disconnected. It no longer syncs with GitHub.")).toBeTruthy();
    expect(within(row()).queryByText("Disconnecting")).toBeNull();
    expect(within(row()).queryAllByRole("button")).toEqual([]);
    // Nothing that still reads as a pair: no arrows, no path and no link to it.
    expect(row().textContent).toBe("PoliciesDisconnected. It no longer syncs with GitHub.");
    expect(within(row()).queryByRole("link")).toBeNull();
    // Connected again elsewhere meanwhile: its marker names another connection, and this one is still done.
    act(() => rerender([ORIGIN, { ...going, sync: { ...going.sync, conn: "c2", state: "marking" as const } }], ORIGIN));
    expect(within(row()).getByText("Disconnected. It no longer syncs with GitHub.")).toBeTruthy();
    // The other folder is as it was.
    expect(rowButton("Handbook", "Pause")).toBeTruthy();
  });

  it("says a folder is disconnected once its root no longer names this connection, whatever the server last said", async () => {
    const policies = root(POLICIES, "connected");
    const others = { folderId: "elsewhere", name: "Elsewhere", path: "docs/elsewhere", state: "connected" };
    replies.status = () =>
      json({ ...STATUS, mappings: [STATUS.mappings[0], { folderId: "policies", name: "Policies", path: "docs/policies", state: "connected" }, others] });
    const { rerender } = mount({ kind: "open" }, ORIGIN, [ORIGIN, policies]);
    await findLine("acme/handbook · main · docs/policies ⇄ Policies");
    const row = (name: string) => screen.getByText(new RegExp(`(^|⇄ )${name}$`), { selector: ".share-name, .sync-pair" }).closest("li") as HTMLElement;
    expect(within(row("Policies")).getByText("Connected")).toBeTruthy();
    // Removed from another tab: the reconciler cleared its marker, and the answer this view holds still says connected.
    act(() => rerender([ORIGIN, POLICIES], ORIGIN));
    expect(within(row("Policies")).getByText("Disconnected. It no longer syncs with GitHub.")).toBeTruthy();
    expect(within(row("Policies")).queryAllByRole("button")).toEqual([]);
    // Connected again to another branch: its marker names another connection, paused or not.
    act(() => rerender([ORIGIN, { ...policies, sync: { ...policies.sync, root: "policies", conn: "c2", state: "paused" as const, reason: "by-owner" } }], ORIGIN));
    expect(within(row("Policies")).getByText("Disconnected. It no longer syncs with GitHub.")).toBeTruthy();
    expect(within(row("Policies")).queryAllByRole("button")).toEqual([]);
    // A folder the person's list doesn't hold has only the server's answer to go on.
    expect(within(row("Elsewhere")).getByText("Connected")).toBeTruthy();
    expect(rowButton("Handbook", "Pause")).toBeTruthy();
  });

  it("adds a folder by starting again from this one", async () => {
    await manage();
    fireEvent.click(button("Add a folder"));
    await waitFor(() => expect(goToGitHub).toHaveBeenCalled());
    expect(posted.at(-1)).toEqual({ op: "start", folderId: "handbook" });
  });

  it("shows someone who can't manage it the root's live state, not the answer it opened with", async () => {
    replies.status = () => json({ repoFullName: "acme/handbook", branch: "main", path: "docs/handbook", state: "marking" });
    const marking = root(HANDBOOK, "marking");
    const { rerender } = mount({ kind: "open" }, marking, [marking]);
    expect(await screen.findByText("Connecting")).toBeTruthy();
    act(() => rerender([ORIGIN], ORIGIN));
    expect(screen.getByText("Connected")).toBeTruthy();
    expect(screen.queryByText("Connecting")).toBeNull();
  });

  it("tells someone who can't manage it where it syncs, and offers nothing to change", async () => {
    // A folder's owner always can: this is a list gone stale, the folder given away while the dialog opened.
    replies.status = () => json({ repoFullName: "acme/handbook", branch: "main", path: "docs/handbook", state: "paused", reason: "trashed" });
    const trashed = root(HANDBOOK, "paused", "trashed");
    mount({ kind: "open" }, trashed, [trashed]);
    expect(await screen.findByText(/Handbook syncs with docs\/handbook on main of acme\/handbook\./)).toBeTruthy();
    expect(screen.getByText("Paused. Handbook is in the Trash. Restore it.")).toBeTruthy();
    expect(screen.getByText(/Only the folder's owner, or the person who connected it, can change how it syncs\./)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Pause|Resume|Sync now|Remove|Disconnect/ })).toBeNull();
  });

  it("manages a folder its owner didn't connect, as the server says she may", async () => {
    await manage({ ...STATUS, state: "paused", reason: "owner", mappings: [{ folderId: "handbook", name: "Handbook", path: "docs/handbook", state: "paused", reason: "owner" }] }, root(HANDBOOK, "paused", "owner"));
    expect(screen.getByText(/^Paused\. Handbook syncs as the account that connected it/)).toBeTruthy();
    expect(rowButton("Handbook", "Sync now")).toBeTruthy();
    expect(rowButton("Handbook", "Remove…")).toBeTruthy();
  });
});
