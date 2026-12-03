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
}));

import { goToGitHub } from "../github";
import type { FolderMeta } from "../types";
import { GitHubDialog, type GitHubStart } from "./GitHubDialog";
import { pausedWords } from "../workspace/sync";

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
let replies: Record<string, () => Response | Promise<Response>> = {};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  posted = [];
  auth.currentUser = { getIdToken: async () => "id-token-u1" };
  replies = {
    start: () => json({ url: "https://github.com/login/oauth/authorize?state=x" }),
    finish: () => json(VERIFIED),
    verified: () => json(VERIFIED),
    connect: () => json({ repo: "acme/handbook", branch: "main", mappings: [{ folderId: "handbook", path: "docs/handbook", state: "marking" }] }),
  };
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
  vi.unstubAllGlobals();
});

interface Mounted {
  onShare: ReturnType<typeof vi.fn>;
  onClose: ReturnType<typeof vi.fn>;
  rerender: (folders: FolderMeta[], origin?: FolderMeta) => void;
}

function mount(start: GitHubStart, origin: FolderMeta = HANDBOOK, folders: FolderMeta[] = FOLDERS, strict = false): Mounted {
  const onShare = vi.fn();
  const onClose = vi.fn();
  const ui = (o: FolderMeta, fs: FolderMeta[]) => {
    const dialog = (
      <GitHubDialog folder={o} folders={fs} me={ME} builtIn={new Set(["built"])} start={start} onShare={onShare} onClose={onClose} />
    );
    return strict ? <StrictMode>{dialog}</StrictMode> : dialog;
  };
  const view = render(ui(origin, folders));
  return { onShare, onClose, rerender: (fs, o = origin) => view.rerender(ui(o, fs)) };
}

const heading = (name: string | RegExp) => screen.findByRole("heading", { name });
/** A button on one folder's row of the manage view. */
const rowButton = (folderName: string, name: string) => {
  const row = screen.getByText(new RegExp(`⇄ ${folderName}$`)).closest("li") as HTMLElement;
  return within(row).getByRole("button", { name }) as HTMLButtonElement;
};
const button = (name: string | RegExp) => screen.getByRole("button", { name }) as HTMLButtonElement;
const ops = () => posted.map((p) => p.op);

/** Back from GitHub, on Choose, with the private repository chosen. */
async function chooseHandbookRepo(start: GitHubStart = { kind: "finish", state: STATE, code: "CODE" }) {
  const view = mount(start);
  await heading("Where it syncs");
  fireEvent.change(screen.getByLabelText("Repository"), { target: { value: "1" } });
  return view;
}

describe("before GitHub", () => {
  it("says what syncing does, and goes to GitHub from this folder", async () => {
    mount({ kind: "open" });
    expect(screen.getByRole("dialog", { name: "Connect “Handbook” to GitHub" })).toBeTruthy();
    expect(screen.getByText(/Changes here become commits there, and pushes there become new versions here\./)).toBeTruthy();
    expect(screen.getByText(/Comments, suggestions and sharing stay in Bikeshed\./)).toBeTruthy();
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
    expect((screen.getByLabelText("Branch") as HTMLInputElement).value).toBe("trunk");
    expect((screen.getByLabelText("Path for Handbook") as HTMLInputElement).value).toBe("handbook");
    expect(button("Next").disabled).toBe(false);
  });

  it("adds a mapping only from the person's own folders that are free to sync", async () => {
    await chooseHandbookRepo();
    fireEvent.click(button("Add a mapping"));
    const options = within(screen.getByLabelText("Folder 2")).getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(["Choose a folder", "Policies"]);
    expect(button("Next").disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Folder 2"), { target: { value: "policies" } });
    expect(button("Next").disabled).toBe(false);
    fireEvent.click(button("Remove folder 2"));
    expect(screen.queryByLabelText("Folder 2")).toBeNull();
  });

  it("asks GitHub's install page when the repository isn't listed", async () => {
    mount({ kind: "finish", state: STATE, code: "CODE" });
    await heading("Where it syncs");
    fireEvent.click(button("Can't see your repository?"));
    await waitFor(() => expect(goToGitHub).toHaveBeenCalled());
    expect(posted.at(-1)).toEqual({ op: "start", folderId: "handbook", install: true });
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
    expect((screen.getByLabelText("Branch") as HTMLInputElement).value).toBe("main");
    const options = within(screen.getByLabelText("Folder 1")).getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(["Choose a folder", "Policies"]);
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
      draft: { repoId: 2, branch: "trunk", rows: [{ folderId: "handbook", path: "handbook" }] },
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
    fireEvent.change(screen.getByLabelText("Branch"), { target: { value: " main " } });
    fireEvent.change(screen.getByLabelText("Path for Handbook"), { target: { value: " /docs/handbook/ " } });
    fireEvent.click(button("Add a mapping"));
    fireEvent.change(screen.getByLabelText("Folder 2"), { target: { value: "policies" } });
    fireEvent.change(screen.getByLabelText("Path for Policies"), { target: { value: "docs/policies" } });
    fireEvent.click(button("Next"));
    await heading("Who can read it");
    fireEvent.click(button("Next"));
    await heading("Ready to connect");
    return view;
  }

  it("connects exactly what was chosen, and only on the button", async () => {
    await toConfirm();
    expect(screen.getByText("acme/handbook · main · docs/handbook ⇄ Handbook")).toBeTruthy();
    await waitFor(() => expect(ops()).toEqual(["finish", "branch"]));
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
    replies.connect = () => json({ error: "docs/handbook on main already has pages. Connecting to a folder that has pages comes with importing." }, 409);
    await toConfirm();
    fireEvent.click(button("Connect"));
    const alert = await screen.findByRole("alert");
    expect(alert.className).toContain("banner-error");
    expect(alert.textContent).toBe("docs/handbook on main already has pages. Connecting to a folder that has pages comes with importing.");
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

  it("follows the folder's live state to the end", async () => {
    const { rerender } = await chooseHandbookRepo();
    fireEvent.change(screen.getByLabelText("Path for Handbook"), { target: { value: "docs/handbook" } });
    fireEvent.click(button("Next"));
    await heading("Who can read it");
    fireEvent.click(button("Next"));
    await heading("Ready to connect");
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
  });

  it("says so in words when a folder pauses while it connects, rather than go on saying it is connecting", async () => {
    const { rerender } = await chooseHandbookRepo();
    fireEvent.click(button("Next"));
    await heading("Who can read it");
    fireEvent.click(button("Next"));
    await heading("Ready to connect");
    fireEvent.click(button("Connect"));
    await heading(/^Connecting/);
    const paused = root(HANDBOOK, "paused", "archived");
    act(() => rerender([paused, POLICIES], paused));
    // Said as what to fix: Sync now is in GitHub…, not on this step.
    expect(screen.getByRole("status").textContent).toBe("Handbook is paused: acme/handbook is archived on GitHub. Unarchive it.");
    await heading("Paused");
  });
});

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

  async function manage(status: unknown = STATUS, origin: FolderMeta = ORIGIN) {
    replies.status = () => json(status);
    // Policies is a root of the same connection, as its marker says while its mapping lasts.
    const view = mount({ kind: "open" }, origin, [origin, root(POLICIES, "paused", "by-owner")]);
    await screen.findByText(/^acme\/handbook · .+ ⇄ Handbook$/);
    return view;
  }

  it("lists each of the person's folders on the connection, with its state in words", async () => {
    await manage();
    expect(screen.getByRole("dialog", { name: "“Handbook” on GitHub" })).toBeTruthy();
    expect(posted).toEqual([{ op: "status", folderId: "handbook" }]);
    expect(screen.getByText("acme/handbook · main · docs/policies ⇄ Policies")).toBeTruthy();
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
    for (const reason of ["by-owner", "flag-off", "app-removed", "repo-gone", "archived", "protected", "write-refused", "tree-too-large", "visibility", "trashed", "owner", "unknown"]) {
      cleanup();
      await manage(
        { ...STATUS, state: "paused", reason, mappings: [{ folderId: "handbook", name: "Handbook", path: "docs/handbook", state: "paused", reason }] },
        root(HANDBOOK, "paused", reason),
      );
      expect(screen.getByText(pausedWords(reason, "acme/handbook", "Handbook", true, "main")), reason).toBeTruthy();
    }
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
      "Paused. The branch holds more files than Bikeshed can read at once. Connect a branch with fewer files, then choose Sync now.",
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
    await screen.findByText("acme/handbook · main · docs/policies ⇄ Policies");
    const row = () => screen.getByText("acme/handbook · main · docs/policies ⇄ Policies").closest("li") as HTMLElement;
    expect(within(row()).getByText("Disconnecting")).toBeTruthy();
    expect(within(row()).queryAllByRole("button")).toEqual([]);
    // The reconciler has cleared its marker and deleted the mapping: the server's last answer is all that is left.
    act(() => rerender([ORIGIN, POLICIES], ORIGIN));
    expect(within(row()).getByText("Disconnected. It no longer syncs with GitHub.")).toBeTruthy();
    expect(within(row()).queryByText("Disconnecting")).toBeNull();
    expect(within(row()).queryAllByRole("button")).toEqual([]);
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
    await screen.findByText("acme/handbook · main · docs/policies ⇄ Policies");
    const row = (name: string) => screen.getByText(new RegExp(`⇄ ${name}$`)).closest("li") as HTMLElement;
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
    expect(screen.getByText(/Only the folder's owner can change how it syncs\./)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Pause|Resume|Sync now|Remove|Disconnect/ })).toBeNull();
  });

  it("manages a folder its owner didn't connect, as the server says she may", async () => {
    await manage({ ...STATUS, state: "paused", reason: "owner", mappings: [{ folderId: "handbook", name: "Handbook", path: "docs/handbook", state: "paused", reason: "owner" }] }, root(HANDBOOK, "paused", "owner"));
    expect(screen.getByText(/^Paused\. Handbook syncs as the account that connected it/)).toBeTruthy();
    expect(rowButton("Handbook", "Sync now")).toBeTruthy();
    expect(rowButton("Handbook", "Remove…")).toBeTruthy();
  });
});
