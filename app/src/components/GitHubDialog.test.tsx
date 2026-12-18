// SPDX-License-Identifier: Apache-2.0
// Connect to GitHub… goes to GitHub and back, says who will read what, connects exactly what was chosen, and manages the connection once made (SPEC §27).

import { StrictMode } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { auth } = vi.hoisted(() => ({
  auth: { currentUser: { getIdToken: async () => "id-token-u1" } as null | { getIdToken: () => Promise<string> } },
}));
vi.mock("../firebase", () => ({ auth, db: {}, rtdb: null }));
vi.mock("../github", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../github")>()),
  goToGitHub: vi.fn(),
  tabForGitHub: vi.fn(),
}));

import { goToGitHub, tabForGitHub } from "../github";
import type { FolderMeta } from "../types";
import { saveDraft, chooseRepository, madeRepository, withRepoDefaults } from "./githubDraft";
import { GitHubDialog, type GitHubStart } from "./GitHubDialog";

const ME = "me@example.com";
const folder = (over: Partial<FolderMeta>): FolderMeta =>
  ({ parentId: null, ancestors: [], depth: 0, ownerEmail: ME, members: [ME], viewers: [], editors: [], editorMembers: [ME], ...over }) as FolderMeta;

const HANDBOOK = folder({ folderId: "handbook", name: "Handbook", slug: "handbook", members: [ME, "dana@example.com"] });
const POLICIES = folder({ folderId: "policies", name: "Policies", slug: "policies" });
const THEIRS = folder({ folderId: "theirs", name: "Theirs", ownerEmail: "dana@example.com", members: ["dana@example.com", ME] });
const INSIDE = folder({ folderId: "inside", name: "Inside a synced one", sync: { root: "elsewhere", conn: "c9" } });
const BUILT_IN = folder({ folderId: "built", name: "Built in" });
const FOLDERS = [HANDBOOK, POLICIES, THEIRS, INSIDE, BUILT_IN];
const PUBLIC = { reach: [{ folderId: "handbook", visibility: "public" as const, expiresAt: null }], visibility: "public" as const };

const STATE = "S".repeat(43);
const REPOS = [
  { id: 1, fullName: "acme/handbook", private: true, visibility: "private", defaultBranch: "main", installationId: 9 },
  { id: 2, fullName: "acme/site", private: false, visibility: "public", defaultBranch: "trunk", installationId: 9 },
];
const VERIFIED = { login: "octo", repos: REPOS };

/** The root of a connection, as the reconciler leaves its marker. */
const root = (f: FolderMeta, state = "connected", reason?: string): FolderMeta => ({
  ...f,
  sync: { root: f.folderId, conn: "c1", isRoot: true, state: state as "connected", repo: "acme/handbook", branch: "main", path: `docs/${f.slug}`, ...(reason ? { reason } : {}) },
});

let posted: Array<Record<string, unknown>> = [];
/** What fills the window's lists, apart from what decides anything: asked as the repository and the branch are chosen. */
let lists: Array<Record<string, unknown>> = [];
/** What GitHub's tab was sent to, and whether the browser allows one. */
let tab: { allowed: boolean; went: string[]; closed: number };
let replies: Record<string, () => Response | Promise<Response>> = {};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  posted = [];
  lists = [];
  tab = { allowed: true, went: [], closed: 0 };
  localStorage.clear();
  vi.mocked(tabForGitHub).mockImplementation(() => ({
    go: (url) => {
      if (tab.allowed) tab.went.push(url);
      return tab.allowed;
    },
    close: () => {
      tab.closed += 1;
    },
  }));
  auth.currentUser = { getIdToken: async () => "id-token-u1" };
  replies = {
    start: () => json({ url: "https://github.com/login/oauth/authorize?state=x" }),
    finish: () => json(VERIFIED),
    verified: () => json(VERIFIED),
    branches: () => json({ branches: ["main", "docs", "release/1.0"], defaultBranch: "main" }),
    folders: () => json({ folders: ["docs", "docs/policies", "src"] }),
    connect: () => json({ repo: "acme/handbook", branch: "main", mappings: [{ folderId: "handbook", path: "docs/handbook", state: "marking" }] }),
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      // POST /folder, the app's own New folder, has no op: it is posted as `folder`.
      const op = String(url).startsWith("/folder") ? "folder" : String(body.op);
      (op === "branches" || op === "folders" ? lists : posted).push(op === "folder" ? { op, ...body } : body);
      const reply = replies[op];
      return reply ? reply() : json({ state: "connected" });
    }),
  );
  vi.mocked(goToGitHub).mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

interface Mounted {
  onShare: ReturnType<typeof vi.fn>;
  onShareFolder: ReturnType<typeof vi.fn>;
  onClose: ReturnType<typeof vi.fn>;
  rerender: (folders: FolderMeta[], origin?: FolderMeta) => void;
}

function mount(start: GitHubStart, origin: FolderMeta = HANDBOOK, folders: FolderMeta[] = FOLDERS, strict = false): Mounted {
  const onShare = vi.fn();
  const onShareFolder = vi.fn();
  const onClose = vi.fn();
  const ui = (o: FolderMeta, fs: FolderMeta[]) => {
    const dialog = (
      <GitHubDialog folder={o} folders={fs} me={ME} builtIn={new Set(["built"])} start={start} onShare={onShare} onShareFolder={onShareFolder} onClose={onClose} />
    );
    return strict ? <StrictMode>{dialog}</StrictMode> : dialog;
  };
  const view = render(ui(origin, folders));
  return { onShare, onShareFolder, onClose, rerender: (fs, o = origin) => view.rerender(ui(o, fs)) };
}

const heading = (name: string | RegExp) => screen.findByRole("heading", { name });
/** Confirm open, and done asking what each folder brings in: Connect waits for that answer. */
async function confirmed() {
  await heading("Ready to connect");
  await waitFor(() => expect(screen.queryByText("Checking what each folder brings in…")).toBeNull());
}
const button = (name: string | RegExp) => screen.getByRole("button", { name }) as HTMLButtonElement;
const ops = () => posted.map((p) => p.op);
/** A mapping's line, by its whole text: the part after ⇄ is a span of its own (dialogs.css .sync-pair). */
const isLine = (text: string) => (_: string, el: Element | null) => el?.classList.contains("share-name") === true && el.textContent === text;

/** A SearchList's button, which says what is chosen: `Branch: main`. */
const chosen = (label: string) => {
  const b = screen.getByRole("button", { name: new RegExp(`^${label}: `) });
  return b.getAttribute("aria-label")!.slice(label.length + 2);
};
/** Open a SearchList, type, and press the row that reads `row`. */
async function pick(label: string, row: string, typed?: string) {
  fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${label}: `) }));
  const box = screen.getByRole("combobox", { name: label });
  if (typed !== undefined) fireEvent.change(box, { target: { value: typed } });
  fireEvent.click(await screen.findByText(row, { selector: ".search-list-text" }));
}
/** A path the repository may not have: one it has from the list, any other as a new folder. */
async function setPath(label: string, path: string) {
  fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${label}: `) }));
  fireEvent.click(await screen.findByText("New folder…", { selector: ".search-list-text" }));
  fireEvent.change(screen.getByLabelText("New folder's name"), { target: { value: path } });
  fireEvent.click(button("Use this folder"));
}
/** The lists have come, and what hangs on them has settled. */
const listsIn = () => waitFor(() => expect(lists.map((l) => l.op)).toContain("folders")).then(() => act(async () => {}));

/** Back from GitHub, on Choose, with the private repository chosen. */
async function chooseHandbookRepo(start: GitHubStart = { kind: "finish", state: STATE, code: "CODE" }) {
  const view = mount(start);
  await heading("Where it syncs");
  fireEvent.change(screen.getByLabelText("Repository"), { target: { value: "1" } });
  await listsIn();
  return view;
}

describe("before GitHub", () => {
  it("says what syncing does, links its guide, and goes to GitHub from this folder", async () => {
    mount({ kind: "open" });
    expect(screen.getByRole("dialog", { name: "Connect “Handbook” to GitHub" })).toBeTruthy();
    expect(screen.getByText(/Changes here become commits there, and pushes there become new versions here\./)).toBeTruthy();
    expect(screen.getByText(/Comments, suggestions and sharing stay in Bikeshed\./)).toBeTruthy();
    expect(screen.getByRole("link", { name: "How GitHub sync works, opens in a new tab" }).getAttribute("href")).toBe("/d/docs-github");
    fireEvent.click(button("Continue on GitHub"));
    await waitFor(() => expect(goToGitHub).toHaveBeenCalledWith("https://github.com/login/oauth/authorize?state=x"));
    expect(posted).toEqual([{ op: "start", folderId: "handbook" }]);
  });

  it("shows why it could not start, in the server's words", async () => {
    replies.start = () => json({ error: "A built-in folder can't be connected to GitHub." }, 409);
    mount({ kind: "open" });
    fireEvent.click(button("Continue on GitHub"));
    expect((await screen.findByRole("alert")).textContent).toContain("A built-in folder can't be connected to GitHub.");
    expect(goToGitHub).not.toHaveBeenCalled();
  });

  it("opens with a failure when GitHub sent the person back without connecting, and lets them try again", async () => {
    mount({ kind: "failed" });
    expect(screen.getByRole("alert").className).toContain("banner-error");
    expect(screen.getByRole("alert").textContent).toMatch(/GitHub didn't connect/);
    expect(button("Continue on GitHub").disabled).toBe(false);
  });

  it("opens with the owners' request when GitHub says the person asked one, as news and not a failure, and lets them carry on", async () => {
    mount({ kind: "requested" });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("status").textContent).toBe(
      "Your request is with the organisation's owners. Once they approve it on GitHub, choose Continue on GitHub. Until then nothing is installed and nothing syncs.",
    );
    fireEvent.click(button("Continue on GitHub"));
    await waitFor(() => expect(goToGitHub).toHaveBeenCalled());
    expect(posted).toEqual([{ op: "start", folderId: "handbook" }]);
  });
});

describe("back from GitHub", () => {
  it("exchanges the code once, even when React mounts twice, and opens at Choose", async () => {
    mount({ kind: "finish", state: STATE, code: "CODE" }, HANDBOOK, FOLDERS, true);
    await heading("Where it syncs");
    expect(posted).toEqual([{ op: "finish", state: STATE, code: "CODE" }]);
    expect(screen.getByText(/Signed in to GitHub as @octo/)).toBeTruthy();
    const options = within(screen.getByLabelText("Repository")).getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(["Choose a repository", "acme/handbook · private", "acme/site · public"]);
  });

  it("says why the exchange failed, and goes back to the start", async () => {
    replies.finish = () => json({ error: "GitHub didn't confirm your account. Start again from the folder." }, 502);
    mount({ kind: "finish", state: STATE, code: "CODE" });
    expect((await screen.findByRole("alert")).textContent).toContain("GitHub didn't confirm your account.");
    expect(button("Continue on GitHub")).toBeTruthy();
  });

  it("takes the chosen repository's default branch, and starts the path from the folder's own name", async () => {
    mount({ kind: "finish", state: STATE, code: "CODE" });
    await heading("Where it syncs");
    expect(button("Next").disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Repository"), { target: { value: "2" } });
    expect(chosen("Branch")).toBe("trunk");
    expect(chosen("Path for Handbook")).toBe("handbook");
    expect(button("Next").disabled).toBe(false);
  });

  it("adds a mapping only from the person's own folders that are free to sync", async () => {
    await chooseHandbookRepo();
    fireEvent.click(button("Add a folder"));
    const options = within(screen.getByLabelText("Folder 2")).getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(["Choose a folder", "Policies", "New folder in Documents", "New folder in Templates", "New folder in Design systems"]);
    expect(button("Next").disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Folder 2"), { target: { value: "policies" } });
    expect(button("Next").disabled).toBe(false);
    fireEvent.click(button("Remove folder 2"));
    expect(screen.queryByLabelText("Folder 2")).toBeNull();
  });

  it("says when GitHub's list is incomplete, and how to make room for a repository past it", async () => {
    const note = /^Only the first 1,000 repositories in each account or organisation are listed\. If yours isn't here, ask an organisation owner/;
    mount({ kind: "finish", state: STATE, code: "CODE" });
    await heading("Where it syncs");
    expect(screen.queryByText(note)).toBeNull();
    cleanup();
    replies.finish = () => json({ ...VERIFIED, incomplete: true });
    mount({ kind: "finish", state: STATE, code: "CODE" });
    await heading("Where it syncs");
    expect(screen.getByText(note).textContent).toContain("give Bikeshed's GitHub App access to fewer repositories, or to yours alone.");
    // Carried on after Share, from the server's own record of it.
    cleanup();
    replies.verified = () => json({ ...VERIFIED, incomplete: true });
    mount({ kind: "carryOn", state: STATE, at: "choose", draft: { repoId: null, branch: "", rows: [{ folderId: "handbook", path: "handbook" }] } });
    await heading("Where it syncs");
    expect(screen.getByText(note)).toBeTruthy();
  });

  it("adds a folder to the connection its root is on, from that root", async () => {
    const origin = root(HANDBOOK);
    mount({ kind: "finish", state: STATE, code: "CODE" }, origin, [origin, POLICIES]);
    await heading("Where it syncs");
    expect((screen.getByLabelText("Repository") as HTMLSelectElement).value).toBe("1");
    expect(chosen("Branch")).toBe("main");
    const options = within(screen.getByLabelText("Folder 1")).getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(["Choose a folder", "Policies", "New folder in Documents", "New folder in Templates", "New folder in Design systems"]);
  });
});

describe("who can read it", () => {
  it("puts both audiences side by side", async () => {
    await chooseHandbookRepo();
    fireEvent.click(button("Next"));
    await heading("Who can read it");
    expect(screen.getByText(/Shared through Handbook\. The members of Handbook can read it\./)).toBeTruthy();
    expect(screen.getByText(/Private: acme\/handbook\./)).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(button("Next").disabled).toBe(false);
    // The row's line reads as it always has, and ⇄ and the path wrap as one piece (dialogs.css .sync-pair).
    const line = screen.getByText(isLine("Handbook ⇄ handbook"));
    expect(line.classList.contains("sync-line")).toBe(true);
    expect([...line.querySelectorAll(".sync-pair")].map((p) => p.textContent)).toEqual(["⇄ handbook"]);
  });

  it("refuses a public repository while a folder isn't public, offers Share, and won't go on", async () => {
    const { onShare } = mount({ kind: "finish", state: STATE, code: "CODE" });
    await heading("Where it syncs");
    fireEvent.change(screen.getByLabelText("Repository"), { target: { value: "2" } });
    fireEvent.click(button("Next"));
    await heading("Who can read it");
    const alert = screen.getByRole("alert");
    expect(alert.className).toContain("banner-error");
    expect(alert.textContent).toContain("acme/site is public on GitHub, and Handbook isn't public here. Make Handbook public first, or choose a private repository.");
    expect(button("Next").disabled).toBe(true);
    fireEvent.click(within(alert).getByRole("button", { name: "Open Share" }));
    expect(onShare).toHaveBeenCalledWith(HANDBOOK, {
      kind: "carryOn",
      state: STATE,
      at: "audience",
      draft: { repoId: 2, branch: "trunk", rows: [{ folderId: "handbook", path: "handbook", auto: true }] },
    });
  });

  it("carries on after Share from where it left off, asking GitHub's answer again", async () => {
    const draft = { repoId: 2, branch: "trunk", rows: [{ folderId: "handbook", path: "handbook" }] };
    const now = { ...HANDBOOK, ...PUBLIC };
    mount({ kind: "carryOn", state: STATE, at: "audience", draft }, now, [now, POLICIES]);
    await heading("Who can read it");
    expect(posted).toEqual([{ op: "verified", state: STATE }]);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText(/Public through Handbook\. Anyone can read it\./)).toBeTruthy();
    expect(button("Next").disabled).toBe(false);
  });
});

describe("connecting", () => {
  async function toConfirm() {
    const view = await chooseHandbookRepo();
    await setPath("Path for Handbook", " /docs/handbook/ ");
    fireEvent.click(button("Add a folder"));
    fireEvent.change(screen.getByLabelText("Folder 2"), { target: { value: "policies" } });
    // The repository has a folder of its name, so that is where it would go.
    expect(chosen("Path for Policies")).toBe("docs/policies");
    fireEvent.click(button("Next"));
    await heading("Who can read it");
    fireEvent.click(button("Next"));
    await confirmed();
    return view;
  }

  it("connects exactly what was chosen, and only on the button", async () => {
    await toConfirm();
    expect(screen.getByText(isLine("acme/handbook · main · docs/handbook ⇄ Handbook"))).toBeTruthy();
    // Confirm asks about the branch's rules, and what each row brings in, before anything is connected.
    await waitFor(() => expect(ops()).toEqual(["finish", "branch", "preview"]));
    fireEvent.click(button("Connect"));
    fireEvent.click(button("Connect"));
    await heading(/^Connecting/);
    expect(posted.filter((p) => p.op === "connect")).toEqual([
      {
        op: "connect",
        state: STATE,
        repoId: 1,
        branch: "main",
        mappings: [
          { folderId: "handbook", path: "docs/handbook" },
          { folderId: "policies", path: "docs/policies" },
        ],
      },
    ]);
  });

  it("says a refusal in the server's words, and stays to let it be changed", async () => {
    replies.connect = () => json({ error: "docs/handbook on main already has pages, and Handbook isn't empty. To bring them in, connect an empty folder." }, 409);
    await toConfirm();
    fireEvent.click(button("Connect"));
    const alert = await screen.findByRole("alert");
    expect(alert.className).toContain("banner-error");
    expect(alert.textContent).toBe("docs/handbook on main already has pages, and Handbook isn't empty. To bring them in, connect an empty folder.");
    expect(button("Back")).toBeTruthy();
  });

  it("asks about the branch's rules when Confirm opens, and warns when there are some, still letting it connect", async () => {
    replies.branch = () => json({ rules: true });
    await toConfirm();
    const warning = await screen.findByText("main has protection rules. Bikeshed's App must be allowed to push to it, or the first push will be refused.");
    expect(warning.className).toContain("banner-warn");
    expect(posted.filter((p) => p.op === "branch")).toEqual([{ op: "branch", state: STATE, repoId: 1, branch: "main" }]);
    expect(button("Connect").disabled).toBe(false);
    fireEvent.click(button("Connect"));
    await heading(/^Connecting/);
  });

  it("says nothing of rules when there are none, or when GitHub could not be asked", async () => {
    replies.branch = () => json({ rules: false });
    await toConfirm();
    await waitFor(() => expect(ops()).toContain("branch"));
    // Let the reply settle before judging what was never shown.
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(screen.queryByText(/protection rules/)).toBeNull();
    cleanup();
    localStorage.clear();
    posted = [];
    replies.branch = () => json({ error: "GitHub didn't answer. Try again in a moment." }, 502);
    await toConfirm();
    await waitFor(() => expect(ops()).toContain("branch"));
    // Let the reply settle before judging what was never shown.
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(screen.queryByText(/protection rules/)).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("lists the names a refusal holds out, as a list under its sentence in the error banner", async () => {
    replies.connect = () => json({ error: "These names won't work in a synced folder. Rename them first.", names: ["Handbook/a:b.md", "Handbook/CON"] }, 409);
    await toConfirm();
    fireEvent.click(button("Connect"));
    const alert = await screen.findByRole("alert");
    expect(alert.className).toContain("banner-error");
    expect(within(alert).getByText("These names won't work in a synced folder. Rename them first.")).toBeTruthy();
    expect(within(alert).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Handbook/a:b.md", "Handbook/CON"]);
    // A new try clears them.
    replies.connect = () => json({ error: "Another." }, 409);
    fireEvent.click(button("Connect"));
    await waitFor(() => expect(within(screen.getByRole("alert")).queryAllByRole("listitem")).toHaveLength(0));
  });

  const UNPORTABLE = {
    error: "Some folder names won't work on every computer that clones the repository. Rename these first: Handbook/Q1:Q2 — can't contain “:”.",
    names: ["Handbook/Q1:Q2"],
    folders: [{ id: "q1", name: "Q1:Q2", why: "can't contain “:”" }],
  };
  const QUIET = { markdown: 0, markdownBundles: 0, html: 0, htmlBundles: 0, folders: 0, templates: 0, designs: 0, notSynced: 0, ifShown: 0, leftAlone: 0, matched: 0, sent: 0 };

  it("renames each folder a refusal names in place, then asks the preview again", async () => {
    replies.connect = () => json(UNPORTABLE, 409);
    await toConfirm();
    fireEvent.click(button("Connect"));
    const alert = await screen.findByRole("alert");
    expect(within(alert).getByText("Q1:Q2")).toBeTruthy();
    expect(within(alert).getByText("can't contain “:”")).toBeTruthy();
    const previews = posted.filter((p) => p.op === "preview").length;
    const input = within(alert).getByLabelText("New name for Q1:Q2") as HTMLInputElement;
    expect(input.value).toBe("Q1:Q2");
    fireEvent.change(input, { target: { value: "Q1 and Q2" } });
    fireEvent.click(within(alert).getByRole("button", { name: "Rename" }));
    await waitFor(() => expect(posted.filter((p) => p.op === "preview")).toHaveLength(previews + 1));
    expect(posted.filter((p) => p.op === "rename")).toEqual([{ kind: "folder", id: "q1", op: "rename", name: "Q1 and Q2" }]);
    // The refusal is cleared with the rename, to be judged afresh.
    await waitFor(() => expect(screen.queryByLabelText("New name for Q1:Q2")).toBeNull());
  });

  it("keeps the folders of a refusal at the preview, and renames them there too", async () => {
    replies.preview = () => json(UNPORTABLE, 409);
    await toConfirm();
    const box = screen.getByLabelText("New name for Q1:Q2") as HTMLInputElement;
    expect(box.closest(".banner")?.textContent).toContain("Some folder names won't work");
    const previews = posted.filter((p) => p.op === "preview").length;
    replies.preview = () => json({ rows: [{ folderId: "handbook", path: "docs/handbook", counts: QUIET, notSynced: [] }, { folderId: "policies", path: "docs/policies", counts: QUIET, notSynced: [] }] });
    fireEvent.change(box, { target: { value: "Q1 and Q2" } });
    fireEvent.click(screen.getByRole("button", { name: "Rename" }));
    await waitFor(() => expect(posted.filter((p) => p.op === "preview")).toHaveLength(previews + 1));
    await waitFor(() => expect(screen.queryByLabelText("New name for Q1:Q2")).toBeNull());
  });

  it("says why a rename was refused and keeps the folder listed, without asking the preview again", async () => {
    replies.preview = () => json(UNPORTABLE, 409);
    replies.rename = () => json({ error: "There's already a folder named “Q1 and Q2” there." }, 409);
    await toConfirm();
    const previews = posted.filter((p) => p.op === "preview").length;
    fireEvent.change(screen.getByLabelText("New name for Q1:Q2"), { target: { value: "Q1 and Q2" } });
    fireEvent.click(screen.getByRole("button", { name: "Rename" }));
    expect(await screen.findByText("There's already a folder named “Q1 and Q2” there.")).toBeTruthy();
    expect(posted.filter((p) => p.op === "preview")).toHaveLength(previews);
    expect(screen.getByLabelText("New name for Q1:Q2")).toBeTruthy();
  });

  it("follows the folder's live state to the end", async () => {
    const { rerender } = await chooseHandbookRepo();
    await setPath("Path for Handbook", "docs/handbook");
    fireEvent.click(button("Next"));
    await heading("Who can read it");
    fireEvent.click(button("Next"));
    await confirmed();
    fireEvent.click(button("Connect"));
    await heading(/^Connecting/);
    expect(screen.getByRole("status").textContent).toBe("Connecting Handbook to acme/handbook on main…");
    const marking = root(HANDBOOK, "marking");
    act(() => rerender([marking, POLICIES], marking));
    expect(screen.getByRole("status").textContent).toBe("Connecting Handbook to acme/handbook on main…");
    const done = root(HANDBOOK, "connected");
    act(() => rerender([done, POLICIES], done));
    expect(screen.getByRole("status").textContent).toBe("Handbook is connected to acme/handbook on main.");
    await heading("Connected");
    // Handbook is shared already: nothing to send anyone to.
    expect(screen.queryByRole("button", { name: /^Share / })).toBeNull();
  });

  it("once connected, asks to share a folder only its owner can read, and opens Share on it in place of the window", async () => {
    replies.connect = () => json({ repo: "acme/handbook", branch: "main", mappings: [{ folderId: "policies", path: "docs/policies", state: "marking" }] });
    const { rerender, onShareFolder, onClose } = mount({ kind: "finish", state: STATE, code: "CODE" }, POLICIES);
    await heading("Where it syncs");
    fireEvent.change(screen.getByLabelText("Repository"), { target: { value: "1" } });
    await listsIn();
    fireEvent.click(button("Next"));
    await heading("Who can read it");
    fireEvent.click(button("Next"));
    await confirmed();
    fireEvent.click(button("Connect"));
    await heading(/^Connecting/);
    expect(screen.queryByRole("button", { name: /^Share / }), "not while it is still connecting").toBeNull();
    const done = root(POLICIES, "connected");
    act(() => rerender([HANDBOOK, done], done));
    await heading("Connected");
    const box = screen.getByText((_, el) => el?.classList.contains("github-next") === true);
    expect(box.querySelector("p")?.textContent).toBe("Only you can read Policies here. Share it with the people who should read and comment.");
    fireEvent.click(button("Share Policies"));
    expect(onShareFolder).toHaveBeenCalledWith(done);
    expect(onClose).toHaveBeenCalled();
  });

  const NONE = { markdown: 0, markdownBundles: 0, html: 0, htmlBundles: 0, folders: 0, templates: 0, designs: 0, notSynced: 0, ifShown: 0, leftAlone: 0, matched: 0, sent: 0 };

  it("the dialog shows each row's counts before Connect", async () => {
    replies.preview = () =>
      json({
        rows: [
          {
            folderId: "handbook",
            path: "docs/handbook",
            counts: { ...NONE, markdown: 12, htmlBundles: 2, folders: 3, notSynced: 7, ifShown: 2, leftAlone: 3, matched: 4, sent: 5 },
            notSynced: [
              { path: "docs/handbook/link.md", reason: "link-on-github" },
              { path: "docs/handbook/t1.md", reason: "name-clash-on-github" },
            ],
          },
          { folderId: "policies", path: "docs/policies", counts: NONE, notSynced: [] },
        ],
      });
    await toConfirm();
    await screen.findByText("Brings in 12 Markdown documents, 2 HTML bundles and 3 folders from docs/handbook.");
    expect(posted.filter((p) => p.op === "preview")).toEqual([
      {
        op: "preview",
        state: STATE,
        repoId: 1,
        branch: "main",
        mappings: [
          { folderId: "handbook", path: "docs/handbook" },
          { folderId: "policies", path: "docs/policies" },
        ],
      },
    ]);
    // Each row's lines sit under its own mapping, which keeps its own line.
    const [handbook, policies] = screen.getAllByRole("listitem");
    expect(within(handbook).getByText(isLine("acme/handbook · main · docs/handbook ⇄ Handbook"))).toBeTruthy();
    expect([...handbook.querySelectorAll(".share-sub")].map((e) => e.textContent)).toEqual([
      "Brings in 12 Markdown documents, 2 HTML bundles and 3 folders from docs/handbook.",
      "4 documents are the same on both sides.",
      "Sends 5 documents to docs/handbook.",
      "7 pages won't sync.",
      "2 other files come in only with a page that shows them.",
      "3 other files are left alone.",
      "docs/handbook/link.md: It's a symbolic link, which Bikeshed can't bring in.",
      "docs/handbook/t1.md: A file on GitHub has the same name in another letter case or with another extension, and a folder in Bikeshed can't hold both.",
    ]);
    expect([...policies.querySelectorAll(".share-sub")].map((e) => e.textContent)).toEqual(["Brings in nothing from docs/policies."]);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(button("Connect").disabled).toBe(false);
    fireEvent.click(button("Connect"));
    await heading(/^Connecting/);
  });

  it("a row connecting would refuse says so in connect's words, and Connect waits until it changes", async () => {
    const words = "docs/handbook/README.md is in Handbook and on main, and they differ. Make them the same, rename one, or connect an empty folder.";
    replies.preview = () =>
      json({
        rows: [
          { folderId: "handbook", path: "docs/handbook", counts: { ...NONE, markdown: 2, matched: 1, sent: 3 }, notSynced: [], refusal: words },
          { folderId: "policies", path: "docs/policies", counts: NONE, notSynced: [] },
        ],
      });
    await toConfirm();
    const alert = await screen.findByRole("alert");
    expect(alert.className).toContain("banner-error");
    expect(alert.textContent).toBe(words);
    // The banners stand together, apart from the heading after them, never flush against it.
    const notices = alert.parentElement!;
    expect(notices.className).toBe("dialog-notices");
    expect(notices.nextElementSibling?.textContent).toBe("Ready to connect");
    // The refused row says nothing of what it brings in, so no "Brings in nothing" ever sits beside a refusal; the other row does.
    await screen.findByText("Brings in nothing from docs/policies.");
    const [refusedRow, otherRow] = screen.getAllByRole("listitem");
    expect(refusedRow.querySelectorAll(".share-sub")).toHaveLength(0);
    expect(otherRow.querySelectorAll(".share-sub")).toHaveLength(1);
    expect(button("Connect").disabled).toBe(true);
    expect(posted.filter((p) => p.op === "connect")).toEqual([]);
    // Back to change it: Confirm asks again.
    replies.preview = () => json({ rows: [{ folderId: "handbook", path: "docs/handbook", counts: NONE, notSynced: [] }] });
    fireEvent.click(button("Back"));
    await heading("Who can read it");
    fireEvent.click(button("Next"));
    await heading("Ready to connect");
    await waitFor(() => expect(posted.filter((p) => p.op === "preview")).toHaveLength(2));
    await waitFor(() => expect(button("Connect").disabled).toBe(false));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a preview that fails says why, and never stops Connect", async () => {
    replies.preview = () => json({ error: "GitHub didn't answer. Try again in a moment." }, 502);
    await toConfirm();
    const note = await screen.findByText("GitHub didn't answer. Try again in a moment.");
    expect(note.className).toContain("banner-warn");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(button("Connect").disabled).toBe(false);
    fireEvent.click(button("Connect"));
    await heading(/^Connecting/);
  });

  it("asks what comes in once each time Confirm opens, even as React mounts twice, and Connect waits for the answer, whatever it is", async () => {
    let answer: (r: Response) => void = () => {};
    replies.preview = () => new Promise<Response>((resolve) => (answer = resolve));
    mount({ kind: "finish", state: STATE, code: "CODE" }, HANDBOOK, FOLDERS, true);
    await heading("Where it syncs");
    fireEvent.change(screen.getByLabelText("Repository"), { target: { value: "1" } });
    fireEvent.click(button("Next"));
    await heading("Who can read it");
    fireEvent.click(button("Next"));
    await heading("Ready to connect");
    await waitFor(() => expect(posted.filter((p) => p.op === "preview")).toHaveLength(1));
    expect(screen.getByText("Checking what each folder brings in…").getAttribute("role")).toBe("status");
    expect(button("Connect").disabled).toBe(true);
    fireEvent.click(button("Connect"));
    expect(posted.filter((p) => p.op === "connect")).toEqual([]);
    // A failure lets Connect go: the connect itself refuses what it must.
    act(() => answer(json({ error: "GitHub didn't answer. Try again in a moment." }, 502)));
    await waitFor(() => expect(button("Connect").disabled).toBe(false));
    expect(screen.queryByText("Checking what each folder brings in…")).toBeNull();
    expect(posted.filter((p) => p.op === "preview")).toHaveLength(1);
    // Opening Confirm again asks again, once.
    replies.preview = () => json({ rows: [{ folderId: "handbook", path: "handbook", counts: { markdown: 0, markdownBundles: 0, html: 0, htmlBundles: 0, folders: 0, templates: 0, designs: 0, notSynced: 0, ifShown: 0, leftAlone: 0, matched: 0, sent: 0 }, notSynced: [] }] });
    fireEvent.click(button("Back"));
    await heading("Who can read it");
    fireEvent.click(button("Next"));
    await confirmed();
    expect(posted.filter((p) => p.op === "preview")).toHaveLength(2);
    expect(screen.getByText("Brings in nothing from handbook.")).toBeTruthy();
    fireEvent.click(button("Connect"));
    await heading(/^Connecting/);
    expect(posted.filter((p) => p.op === "preview")).toHaveLength(2);
  });

  it("says so in words when a folder pauses while it connects, rather than go on saying it is connecting", async () => {
    const { rerender } = await chooseHandbookRepo();
    fireEvent.click(button("Next"));
    await heading("Who can read it");
    fireEvent.click(button("Next"));
    await confirmed();
    fireEvent.click(button("Connect"));
    await heading(/^Connecting/);
    const paused = root(HANDBOOK, "paused", "archived");
    act(() => rerender([paused, POLICIES], paused));
    // Said as what to fix: Sync now is in GitHub…, not on this step.
    expect(screen.getByRole("status").textContent).toBe("Handbook is paused: acme/handbook is archived on GitHub. Unarchive it.");
    await heading("Paused");
  });
});

describe("New folder", () => {
  it("New folder makes an empty folder at the space's root, named after the path's last segment (the repository's name for the root), and selects it", async () => {
    replies.folder = () => json({ folderId: "made-policies", name: "policies", space: "Templates" });
    await chooseHandbookRepo();
    fireEvent.click(button("Add a folder"));
    await setPath("Path for folder 2", " /docs/policies/ ");
    fireEvent.change(screen.getByLabelText("Folder 2"), { target: { value: "new:template" } });
    await waitFor(() => expect((screen.getByLabelText("Folder 2") as HTMLSelectElement).value).toBe("made-policies"));
    expect(posted.filter((p) => p.op === "folder")).toEqual([{ op: "folder", name: "policies", parentId: null, space: "templates" }]);
    expect(chosen("Path for policies")).toBe("docs/policies");
    // The first row, from the folder it was opened on: the whole repository makes a folder named as the repository.
    replies.folder = () => json({ folderId: "made-root", name: "handbook", space: "Documents" });
    await pick("Path for Handbook", "Whole repository");
    fireEvent.change(screen.getByLabelText("Folder 1"), { target: { value: "new:document" } });
    await waitFor(() => expect((screen.getByLabelText("Folder 1") as HTMLSelectElement).value).toBe("made-root"));
    expect(posted.filter((p) => p.op === "folder").at(-1)).toEqual({ op: "folder", name: "handbook", parentId: null, space: "documents" });
    // The folder it was opened on is still a choice there, and each made folder is offered once.
    const first = within(screen.getByLabelText("Folder 1")).getAllByRole("option").map((o) => o.textContent);
    expect(first).toEqual(["Handbook", "handbook", "New folder in Documents", "New folder in Templates", "New folder in Design systems"]);
    const second = within(screen.getByLabelText("Folder 2")).getAllByRole("option").map((o) => o.textContent);
    expect(second).toEqual(["Choose a folder", "Policies", "policies (Templates)", "New folder in Documents", "New folder in Templates", "New folder in Design systems"]);

    // The whole repository and a folder of it can't both sync: said here, not at the end.
    expect(screen.getByRole("alert").textContent).toBe("The whole repository can sync with only one folder. Choose a folder on GitHub for each of these.");
    expect(button("Next").disabled).toBe(true);
    fireEvent.click(button("Remove folder 2"));
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(button("Next"));
    await heading("Who can read it");
    fireEvent.click(button("Next"));
    await confirmed();
    fireEvent.click(button("Connect"));
    await heading(/^Connecting/);
    expect(posted.filter((p) => p.op === "connect").at(-1)?.mappings).toEqual([{ folderId: "made-root", path: "" }]);
  });

  it("Add a folder still adds a row when no folder is free, and its only choice is New folder", async () => {
    mount({ kind: "finish", state: STATE, code: "CODE" }, HANDBOOK, [HANDBOOK]);
    await heading("Where it syncs");
    fireEvent.change(screen.getByLabelText("Repository"), { target: { value: "1" } });
    expect(button("Add a folder").disabled).toBe(false);
    fireEvent.click(button("Add a folder"));
    const options = within(screen.getByLabelText("Folder 2")).getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(["Choose a folder", "New folder in Documents", "New folder in Templates", "New folder in Design systems"]);
    replies.folder = () => json({ folderId: "made-policies", name: "policies", space: "Documents" });
    await setPath("Path for folder 2", "docs/policies");
    fireEvent.change(screen.getByLabelText("Folder 2"), { target: { value: "new:document" } });
    await waitFor(() => expect((screen.getByLabelText("Folder 2") as HTMLSelectElement).value).toBe("made-policies"));
  });

  it("a name the server refuses is said in the row in its words, nothing is selected, and no other name is tried", async () => {
    // What POST /folder refuses at a space's root: a name over 120 characters. A name another folder there has is no refusal (4b-R36).
    const refused = "folder name is required (up to 120 characters)";
    const long = "p".repeat(121);
    replies.folder = () => json({ error: refused }, 400);
    await chooseHandbookRepo();
    fireEvent.click(button("Add a folder"));
    await setPath("Path for folder 2", `docs/${long}`);
    fireEvent.change(screen.getByLabelText("Folder 2"), { target: { value: "new:document" } });
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe(refused);
    expect(alert.className).toContain("field-error");
    expect((screen.getByLabelText("Folder 2") as HTMLSelectElement).value).toBe("");
    // Never cut short or made unique: the path's own name, once.
    expect(posted.filter((p) => p.op === "folder")).toEqual([{ op: "folder", name: long, parentId: null, space: "documents" }]);
    expect(button("Next").disabled).toBe(true);
    // Choosing another folder clears it.
    fireEvent.change(screen.getByLabelText("Folder 2"), { target: { value: "policies" } });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("names a new folder after the repository when it takes the whole of it", async () => {
    await chooseHandbookRepo();
    await pick("Path for Handbook", "Whole repository");
    replies.folder = () => json({ folderId: "made", name: "handbook", space: "Documents" });
    fireEvent.change(screen.getByLabelText("Folder 1"), { target: { value: "new:document" } });
    await waitFor(() => expect(posted.filter((p) => p.op === "folder")).toEqual([{ op: "folder", name: "handbook", parentId: null, space: "documents" }]));
  });
});

describe("which repository", () => {
  const onChoose = async (verified: unknown = VERIFIED) => {
    replies.finish = () => json(verified);
    const view = mount({ kind: "finish", state: STATE, code: "CODE" });
    await heading("Where it syncs");
    return view;
  };
  const NONE_YET = { login: "octo", repos: [], accounts: [] };

  it("with none to list, says so in a panel of its own with one button that gives access, and asks for nothing else yet", async () => {
    await onChoose(NONE_YET);
    const panel = screen.getByRole("group", { name: "Bikeshed can't see any of your repositories yet" });
    expect(panel.textContent).toContain("Choose which ones it may use on GitHub, then come back here.");
    expect(button("Choose repositories on GitHub").className).toContain("btn-primary");
    expect(screen.queryByLabelText("Repository")).toBeNull();
    expect(screen.queryByText("Branch")).toBeNull();
    expect(screen.queryByLabelText("Folder 1")).toBeNull();
    expect(button("Next").disabled).toBe(true);
  });

  it("opens GitHub's page for giving access in a tab of its own, keeps this window, and then puts Check again first", async () => {
    await onChoose(NONE_YET);
    expect(button("Check again").className).not.toContain("btn-primary");
    replies.start = () => json({ url: "https://github.com/apps/x/installations/new?state=y" });
    fireEvent.click(button("Choose repositories on GitHub"));
    await waitFor(() => expect(tab.went).toEqual(["https://github.com/apps/x/installations/new?state=y"]));
    expect(posted.at(-1)).toEqual({ op: "start", folderId: "handbook", install: true });
    expect(goToGitHub).not.toHaveBeenCalled();
    await waitFor(() => expect(button("Check again").className).toContain("btn-primary"));
    expect(screen.getByText(/come back and press Check again/)).toBeTruthy();
    // The first trip once more, in this tab: GitHub answers at once for someone signed in.
    replies.start = () => json({ url: "https://github.com/login/oauth/authorize?state=z" });
    fireEvent.click(button("Check again"));
    await waitFor(() => expect(goToGitHub).toHaveBeenCalledWith("https://github.com/login/oauth/authorize?state=z"));
    expect(posted.at(-1)).toEqual({ op: "start", folderId: "handbook" });
  });

  it("goes there in this tab when the browser allows no other, and closes the empty tab when there is no address", async () => {
    tab.allowed = false;
    await onChoose();
    fireEvent.click(button("Give Bikeshed access to more repositories"));
    await waitFor(() => expect(goToGitHub).toHaveBeenCalledWith("https://github.com/login/oauth/authorize?state=x"));
    cleanup();
    vi.mocked(goToGitHub).mockClear();
    await onChoose();
    replies.start = () => json({ error: "No." }, 409);
    fireEvent.click(button("Give Bikeshed access to more repositories"));
    expect((await screen.findByRole("alert")).textContent).toBe("No.");
    expect(tab.closed).toBe(1);
    expect(button("Give Bikeshed access to more repositories").disabled).toBe(false);
    expect(goToGitHub).not.toHaveBeenCalled();
  });

  it("keeps what was chosen through the trip, for this folder and account alone, and forgets it once the window closes", async () => {
    const first = await chooseHandbookRepo();
    await setPath("Path for Handbook", "guides/hand");
    await pick("Branch", "docs");
    cleanup();
    await onChoose();
    expect((screen.getByLabelText("Repository") as HTMLSelectElement).value).toBe("1");
    expect(chosen("Branch")).toBe("docs");
    expect(chosen("Path for Handbook")).toMatch(/^guides\/hand/);
    cleanup();
    mount({ kind: "finish", state: STATE, code: "CODE" }, POLICIES);
    await heading("Where it syncs");
    expect((screen.getByLabelText("Repository") as HTMLSelectElement).value).toBe("");
    cleanup();
    const again = await chooseHandbookRepo();
    expect(localStorage.length).toBe(1);
    fireEvent.click(button("Close"));
    expect(again.onClose).toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
    expect(first.onClose).not.toHaveBeenCalled();
  });

  it("leaves nothing behind once connected", async () => {
    await chooseHandbookRepo();
    fireEvent.click(button("Next"));
    await heading("Who can read it");
    fireEvent.click(button("Next"));
    await confirmed();
    expect(localStorage.length).toBe(1);
    fireEvent.click(button("Connect"));
    await heading(/^Connecting/);
    expect(localStorage.length).toBe(0);
  });

  describe("creating one", () => {
    const ACCOUNTS = [{ login: "acme", all: false }, { login: "octo", all: true }];
    const link = () => screen.getByRole("link", { name: "Create it on GitHub" }) as HTMLAnchorElement;
    const steps = () => screen.getAllByRole("listitem").map((li) => within(li).queryByRole("button")?.textContent ?? within(li).getByRole("link").textContent);

    it("suggests the folder's name, and opens GitHub's own page with it, its owner and Private filled in", async () => {
      await onChoose({ ...VERIFIED, accounts: ACCOUNTS });
      fireEvent.click(screen.getByLabelText("Create a new one"));
      expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("handbook");
      expect((screen.getByLabelText("Owner") as HTMLSelectElement).value).toBe("octo");
      expect(link().href).toBe("https://github.com/new?owner=octo&name=handbook&visibility=private");
      expect([link().target, link().rel]).toEqual(["_blank", "noopener noreferrer"]);
      // All of octo's are the App's already; acme's are chosen one by one.
      expect(steps()).toEqual(["Create it on GitHub", "I've done this"]);
      fireEvent.change(screen.getByLabelText("Owner"), { target: { value: "acme" } });
      expect(steps()).toEqual(["Create it on GitHub", "Give Bikeshed access", "I've done this"]);
      fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Our hand book!" } });
      expect(link().href).toBe("https://github.com/new?owner=acme&name=Our-hand-book-&visibility=private");
      expect(screen.getByText("On GitHub: Our-hand-book-")).toBeTruthy();
      // Nothing of a repository that isn't there yet.
      expect(screen.queryByText("Branch")).toBeNull();
      expect(button("Next").disabled).toBe(true);
    });

    it("asks for no owner when there is one at most, and names none when the App is on no account", async () => {
      await onChoose(NONE_YET);
      fireEvent.click(screen.getByLabelText("Create a new one"));
      expect(screen.queryByLabelText("Owner")).toBeNull();
      expect(link().href).toBe("https://github.com/new?name=handbook&visibility=private");
      expect(steps()).toEqual(["Create it on GitHub", "Give Bikeshed access", "I've done this"]);
    });

    it("finds it after the trip, whole repository chosen, with what that means beneath it", async () => {
      await onChoose({ ...VERIFIED, accounts: ACCOUNTS });
      fireEvent.click(screen.getByLabelText("Create a new one"));
      fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Fresh" } });
      fireEvent.click(button("I've done this"));
      await waitFor(() => expect(goToGitHub).toHaveBeenCalled());
      cleanup();
      replies.branches = () => json({ branches: [], defaultBranch: "main", empty: true });
      const made = { id: 3, fullName: "octo/fresh", private: true, visibility: "private", defaultBranch: "main", installationId: 8 };
      await onChoose({ ...VERIFIED, repos: [...REPOS, { ...made, id: 4, fullName: "acme/fresh" }, made], accounts: ACCOUNTS });
      expect((screen.getByLabelText("Repository") as HTMLSelectElement).value).toBe("3");
      expect(await screen.findByText("octo/fresh is empty, so main starts with Bikeshed's first commit when you press Connect.")).toBeTruthy();
      expect(chosen("Path for Handbook")).toBe("Whole repository");
      expect(screen.getByText("Everything in the repository syncs with Handbook, not just one folder of it.")).toBeTruthy();
      expect(lists.filter((l) => l.op === "folders")).toEqual([]);
      fireEvent.click(button("Next"));
      await heading("Who can read it");
      fireEvent.click(button("Next"));
      await confirmed();
      expect(screen.getByText("octo/fresh is empty, so Connect makes its first commit, on main.")).toBeTruthy();
    });

    it("takes the whole of one made with a README too, where another repository's path would be a new folder", async () => {
      const accounts = [{ login: "octo", all: true }];
      await onChoose({ ...VERIFIED, accounts });
      fireEvent.change(screen.getByLabelText("Repository"), { target: { value: "1" } });
      await listsIn();
      expect(chosen("Path for Handbook")).toBe("handbook (new folder)");
      expect(button("Next").disabled).toBe(false);
      fireEvent.click(screen.getByLabelText("Create a new one"));
      // The one chosen before is out of the way, and can't be gone on with by mistake.
      expect(screen.queryByText("Branch")).toBeNull();
      expect(button("Next").disabled).toBe(true);
      cleanup();
      await onChoose({ ...VERIFIED, repos: [...REPOS, { id: 3, fullName: "octo/handbook", private: true, visibility: "private", defaultBranch: "main", installationId: 8 }], accounts });
      expect((screen.getByLabelText("Repository") as HTMLSelectElement).value).toBe("3");
      await act(async () => {});
      expect(chosen("Path for Handbook")).toBe("Whole repository");
    });

    it("says it can't see it yet, keeps the name, and offers the steps again", async () => {
      await onChoose({ ...VERIFIED, accounts: ACCOUNTS });
      fireEvent.click(screen.getByLabelText("Create a new one"));
      fireEvent.change(screen.getByLabelText("Owner"), { target: { value: "acme" } });
      fireEvent.change(screen.getByLabelText("Name"), { target: { value: "fresh" } });
      expect(screen.queryByText(/can't see/)).toBeNull();
      cleanup();
      await onChoose({ ...VERIFIED, accounts: ACCOUNTS });
      expect(screen.getByText("Bikeshed can't see acme/fresh yet. Check that it's on GitHub under that name, and that Bikeshed has access to it, then check again.")).toBeTruthy();
      expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("fresh");
      expect(button("Give Bikeshed access")).toBeTruthy();
      // Another name is another repository, not looked for yet.
      fireEvent.change(screen.getByLabelText("Name"), { target: { value: "fresher" } });
      expect(screen.queryByText(/can't see/)).toBeNull();
      fireEvent.click(screen.getByLabelText("Use an existing repository"));
      expect(screen.getByLabelText("Repository")).toBeTruthy();
    });
  });
});

describe("which branch", () => {
  it("lists the repository's branches, the default marked, and connects the one chosen", async () => {
    await chooseHandbookRepo();
    expect(lists).toEqual([{ op: "branches", state: STATE, repoId: 1 }, { op: "folders", state: STATE, repoId: 1, branch: "main" }]);
    fireEvent.click(screen.getByRole("button", { name: "Branch: main" }));
    expect(screen.getAllByRole("option").filter((o) => o.closest(".search-list")).map((o) => o.textContent)).toEqual(["maindefault", "docs", "release/1.0", "New branch…"]);
    fireEvent.click(screen.getByText("docs", { selector: ".search-list-text" }));
    expect(chosen("Branch")).toBe("docs");
    await waitFor(() => expect(lists.at(-1)).toEqual({ op: "folders", state: STATE, repoId: 1, branch: "docs" }));
  });

  it("starts a new one from the default, says when it is made, and asks every question of where it starts", async () => {
    await chooseHandbookRepo();
    await pick("Branch", "New branch “handbook sync”…", "handbook sync");
    const box = screen.getByLabelText("New branch", { selector: "input" }) as HTMLInputElement;
    expect(box.value).toBe("handbook sync");
    expect(screen.getByText("Created when you press Connect.")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toBe("A branch's name can't have spaces.");
    expect(button("Next").disabled).toBe(true);
    fireEvent.change(box, { target: { value: "docs" } });
    expect(screen.getByRole("alert").textContent).toBe("There's already a branch docs. Choose it from the list, or use another name.");
    expect(button("Next").disabled).toBe(true);
    fireEvent.change(box, { target: { value: "handbook-sync" } });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(chosen("Starts from")).toBe("main");
    await pick("Starts from", "release/1.0");
    await waitFor(() => expect(lists.at(-1)).toEqual({ op: "folders", state: STATE, repoId: 1, branch: "release/1.0" }));
    replies.branch = () => json({ rules: true });
    fireEvent.click(button("Next"));
    await heading("Who can read it");
    fireEvent.click(button("Next"));
    await confirmed();
    expect(screen.getByText("Connect creates the branch handbook-sync from release/1.0.")).toBeTruthy();
    expect(await screen.findByText("acme/handbook has rules that cover handbook-sync. Bikeshed's App must be allowed to make it and push to it, or GitHub will refuse.")).toBeTruthy();
    fireEvent.click(button("Connect"));
    await heading(/^Connecting/);
    const mappings = [{ folderId: "handbook", path: "handbook" }];
    expect(posted.filter((p) => ["branch", "preview", "connect"].includes(String(p.op)))).toEqual([
      { op: "branch", state: STATE, repoId: 1, branch: "handbook-sync", newBranch: true },
      { op: "preview", state: STATE, repoId: 1, branch: "handbook-sync", newBranch: { from: "release/1.0" }, mappings },
      { op: "connect", state: STATE, repoId: 1, branch: "handbook-sync", newBranch: { from: "release/1.0" }, mappings },
    ]);
  });

  it("goes back to the ones there are, and forgets the new one with another repository", async () => {
    await chooseHandbookRepo();
    await pick("Branch", "New branch…");
    fireEvent.click(button("Use an existing branch"));
    expect(chosen("Branch")).toBe("main");
    await pick("Branch", "New branch…");
    fireEvent.change(screen.getByLabelText("Repository"), { target: { value: "2" } });
    expect(chosen("Branch")).toBe("trunk");
  });

  it("takes a typed name when the branches can't be read, and reads them again when asked", async () => {
    replies.branches = () => json({ error: "GitHub didn't answer." }, 502);
    await chooseHandbookRepo();
    const box = (await screen.findByLabelText("Branch")) as HTMLInputElement;
    fireEvent.change(box, { target: { value: "next" } });
    expect(button("Next").disabled).toBe(false);
    replies.branches = () => json({ branches: ["main", "next"], defaultBranch: "main" });
    fireEvent.click(button("Try again"));
    await waitFor(() => expect(chosen("Branch")).toBe("next"));
  });

  it("offers what was typed when the list isn't all there, and only then", async () => {
    await chooseHandbookRepo();
    fireEvent.click(screen.getByRole("button", { name: "Branch: main" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Branch" }), { target: { value: "far/away" } });
    expect(screen.queryByText("Use far/away")).toBeNull();
    cleanup();
    localStorage.clear();
    replies.branches = () => json({ branches: ["main"], defaultBranch: "main", incomplete: true });
    await chooseHandbookRepo();
    await pick("Branch", "Use far/away", "far/away");
    expect(chosen("Branch")).toBe("far/away");
  });
});

describe("which folder on GitHub", () => {
  it("starts on the repository's folder of that name, and on a new one at the top when there is none", async () => {
    replies.folders = () => json({ folders: ["docs", "docs/Handbook", "old", "old/2024", "old/2024/handbook"] });
    await chooseHandbookRepo();
    await waitFor(() => expect(chosen("Path for Handbook")).toBe("docs/Handbook"));
    // Two as near as each other are a guess, so neither is taken.
    cleanup();
    localStorage.clear();
    replies.folders = () => json({ folders: ["a", "a/handbook", "b", "b/handbook"] });
    await chooseHandbookRepo();
    await waitFor(() => expect(chosen("Path for Handbook")).toBe("handbook (new folder)"));
    expect(screen.getByText("handbook is a new folder. It appears on GitHub with its first file.")).toBeTruthy();
  });

  it("offers the whole repository first, then its folders, then a new one, and leaves a choice alone when the branch changes", async () => {
    await chooseHandbookRepo();
    fireEvent.click(screen.getByRole("button", { name: /^Path for Handbook: / }));
    expect(screen.getAllByRole("option").filter((o) => o.closest(".search-list")).map((o) => o.textContent)).toEqual(["Whole repository", "docs", "docs/policies", "src", "New folder…"]);
    fireEvent.click(screen.getByText("src", { selector: ".search-list-text" }));
    expect(chosen("Path for Handbook")).toBe("src");
    replies.folders = () => json({ folders: ["handbook"] });
    await pick("Branch", "docs");
    await waitFor(() => expect(chosen("Path for Handbook")).toBe("src (new folder)"));
  });

  it("makes a new folder inside one the repository has", async () => {
    await chooseHandbookRepo();
    await pick("Path for Handbook", "New folder “hand”…", "hand");
    expect((screen.getByLabelText("New folder's name") as HTMLInputElement).value).toBe("hand");
    await pick("Inside", "docs");
    expect(screen.getByText("On GitHub: docs/hand. Press Use this folder to choose it.")).toBeTruthy();
    fireEvent.click(button("Use this folder"));
    expect(chosen("Path for Handbook")).toBe("docs/hand (new folder)");
  });

  it("waits for a new folder being named to be used or cancelled, since the row still holds its last path", async () => {
    await chooseHandbookRepo();
    expect(button("Next").disabled).toBe(false);
    const name = () => pick("Path for Handbook", "New folder “hand”…", "hand");
    await name();
    expect(button("Next").disabled).toBe(true);
    fireEvent.click(button("Cancel"));
    expect(button("Next").disabled).toBe(false);
    await name();
    fireEvent.click(button("Use this folder"));
    expect(button("Next").disabled).toBe(false);
    // Another branch takes the half-named folder with it, and nothing is left waiting.
    await name();
    await pick("Branch", "docs");
    await waitFor(() => expect(button("Next").disabled).toBe(false));
  });

  it("takes a typed path when the folders can't be read", async () => {
    replies.folders = () => json({ error: "GitHub didn't answer." }, 502);
    await chooseHandbookRepo();
    const box = (await screen.findByLabelText("Path for Handbook")) as HTMLInputElement;
    expect(box.value).toBe("handbook");
    fireEvent.change(box, { target: { value: "docs/hand" } });
    expect(button("Next").disabled).toBe(false);
  });
});

describe("choices made while GitHub is still answering, or changed after", () => {
  it("doesn't wait for a new folder whose form went when the folders couldn't be read", async () => {
    let fail = () => {};
    replies.folders = () => new Promise<Response>((r) => (fail = () => r(json({ error: "GitHub didn't answer." }, 502))));
    await chooseHandbookRepo();
    fireEvent.click(screen.getByRole("button", { name: /^Path for Handbook: / }));
    fireEvent.click(await screen.findByText("New folder…", { selector: ".search-list-text" }));
    expect(button("Next").disabled).toBe(true);
    await act(async () => fail());
    await screen.findByText(/The repository's folders couldn't be read/);
    expect(button("Next").disabled).toBe(false);
  });

  it("starts an empty repository from its default, whatever branch was named while that was being asked", async () => {
    let answer = () => {};
    replies.branches = () => new Promise<Response>((r) => (answer = () => r(json({ branches: [], defaultBranch: "main", empty: true }))));
    mount({ kind: "finish", state: STATE, code: "CODE" });
    await heading("Where it syncs");
    fireEvent.change(screen.getByLabelText("Repository"), { target: { value: "1" } });
    await pick("Branch", "New branch “docs”…", "docs");
    await act(async () => answer());
    await screen.findByText(/is empty, so main starts with Bikeshed's first commit/);
    fireEvent.click(button("Next"));
    await heading("Who can read it");
    fireEvent.click(button("Next"));
    await confirmed();
    const asked = posted.find((p) => p.op === "preview")!;
    expect([asked.branch, asked.newBranch]).toEqual(["main", undefined]);
  });

  it("takes a removed row's half-named folder away with it, and leaves the next row its own", async () => {
    await chooseHandbookRepo();
    fireEvent.click(button("Add a folder"));
    fireEvent.click(button("Add a folder"));
    await pick("Path for folder 3", "src");
    await pick("Path for folder 2", "New folder “drafts”…", "drafts");
    expect(screen.getByLabelText("New folder's name")).toBeTruthy();
    fireEvent.click(button("Remove folder 2"));
    expect(screen.queryByLabelText("New folder's name")).toBeNull();
    expect(chosen("Path for folder 2")).toBe("src");
  });

  it("reads the branches again on the way back, since one may have been made on GitHub meanwhile", async () => {
    await chooseHandbookRepo();
    fireEvent.click(button("Next"));
    await heading("Who can read it");
    replies.branches = () => json({ branches: ["main", "docs-sync"], defaultBranch: "main" });
    fireEvent.click(button("Back"));
    await listsIn();
    await pick("Branch", "docs-sync");
    expect(chosen("Branch")).toBe("docs-sync");
  });
});

describe("the repository a person made", () => {
  const repo = (id: number, fullName: string) => ({ id, fullName, defaultBranch: "main", private: true, visibility: "private" as const, installationId: 1 });
  const draft = { repoId: null, branch: "", rows: [{ folderId: "handbook", path: "handbook", auto: true as const }], making: { owner: "acme", name: " Team Handbook " } };

  it("is found by the name GitHub's page was given, however it was typed", () => {
    expect(madeRepository([repo(7, "acme/team-handbook")], draft.making)?.id).toBe(7);
  });

  it("is taken whole, and another chosen instead gets a suggestion of its own again", () => {
    const made = withRepoDefaults(draft, [repo(7, "acme/Team-Handbook"), repo(8, "acme/big")], null);
    expect(made).toMatchObject({ repoId: 7, rows: [{ path: "" }] });
    expect(made.rows[0].auto).toBeUndefined();
    expect(chooseRepository(made, repo(8, "acme/big")).rows[0]).toMatchObject({ path: "handbook", auto: true });
  });
});

describe("a draft left by another account, another folder, too long ago, or broken", () => {
  it("is none", async () => {
    const draft = { repoId: 1, branch: "docs", rows: [{ folderId: "handbook", path: "x" }] };
    const now = Date.now();
    const leave = [
      () => saveDraft("other@example.com", "handbook", draft),
      () => saveDraft(ME, "policies", draft),
      () => saveDraft(ME, "handbook", draft, now - 31 * 60 * 1000),
      () => saveDraft(ME, "handbook", { ...draft, rows: [] }),
      () => localStorage.setItem("bikeshed.githubDraft", "{"),
    ];
    for (const left of leave) {
      left();
      mount({ kind: "finish", state: STATE, code: "CODE" });
      await heading("Where it syncs");
      expect((screen.getByLabelText("Repository") as HTMLSelectElement).value).toBe("");
      cleanup();
    }
    saveDraft(ME, "handbook", draft);
    mount({ kind: "finish", state: STATE, code: "CODE" });
    await heading("Where it syncs");
    expect((screen.getByLabelText("Repository") as HTMLSelectElement).value).toBe("1");
  });
});
