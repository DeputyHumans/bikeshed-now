// SPDX-License-Identifier: Apache-2.0
// Installed from GitHub: each welcome says only what is certain, uses no code it did not ask for, and hands its flow to the connect window (SPEC §27).

import { StrictMode } from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation, useNavigationType } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AuthGate } from "../auth";

/** The gate, driven directly: the sequences that matter are a gate changing under a mounted route. */
const auth = vi.hoisted(() => ({
  gate: "signed_out" as AuthGate,
  user: null as null | { uid: string; email: string; getIdToken: () => Promise<string> },
  signIn: (() => Promise.resolve()) as (provider: string) => Promise<void>,
  signOut: (() => Promise.resolve()) as () => Promise<void>,
  error: null as string | null,
  linkPrompt: null as null | { email: string; existingProvider: string },
}));
vi.mock("../auth", () => ({
  useAuth: () => ({
    gate: auth.gate,
    user: auth.user,
    emailLower: auth.user ? "ana@example.com" : "",
    signIn: auth.signIn,
    signOut: auth.signOut,
    error: auth.error,
    linkPrompt: auth.linkPrompt,
    movingTo: null,
  }),
}));
vi.mock("../firebase", () => ({ auth: { get currentUser() { return auth.user; } }, db: {}, rtdb: null }));
vi.mock("../github", async (importOriginal) => ({ ...(await importOriginal<typeof import("../github")>()), goToGitHub: vi.fn() }));
/** The person's folders, as the workspace's listener would hand them over. */
const listed = vi.hoisted(() => ({ folders: [] as unknown[] }));
vi.mock("../firestore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../firestore")>()),
  listMyFolders: (_: string, onData: (f: unknown[]) => void) => {
    onData(listed.folders);
    return () => {};
  },
}));
/** Which welcome the build shows, read at render as App reads it. */
const build = vi.hoisted(() => ({ value: "everyone" as "off" | "superadmins" | "everyone" }));
vi.mock("../config", async (importOriginal) => {
  const real = await importOriginal<typeof import("../config")>();
  return { ...real, get GITHUB_SYNC() { return build.value; } };
});
vi.mock("../accountPreferences", () => ({ useAccountPreferences: () => true }));
vi.mock("../analytics", () => ({ initAnalytics: () => {}, logPageView: () => {}, analyticsConfigured: () => false }));
vi.mock("./DocList", () => ({ DocList: () => <p>WORKSPACE</p> }));
vi.mock("./SignUp", () => ({ SignUp: () => <p>SIGN-IN SCREEN</p> }));

import { App, GitHubWelcomeRoute } from "../App";
import { ToastProvider } from "../components/Toast";
import { handedTo, handOff } from "../components/githubDraft";
import { forgetGitHubAvailability, goToGitHub } from "../github";

const STATE = "S".repeat(43);
const PRIVATE_REPO = { id: 1, fullName: "acme/handbook", private: true, visibility: "private", defaultBranch: "main", installationId: 9 };
const PUBLIC_REPO = { id: 2, fullName: "acme/website", private: false, visibility: "public", defaultBranch: "trunk", installationId: 9 };

/** What the server says, and every op and write it was sent. */
let server: { available: boolean; app?: string; verified: unknown; finish?: () => Response; folders: string[] };
let posted: Record<string, unknown>[];
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  forgetGitHubAvailability();
  handOff(null);
  build.value = "everyone";
  auth.gate = "signed_out";
  auth.user = null;
  auth.error = null;
  auth.linkPrompt = null;
  auth.signIn = vi.fn(async () => {});
  auth.signOut = vi.fn(async () => {});
  listed.folders = [];
  posted = [];
  server = { available: true, app: "bikeshed-test", verified: { login: "octo", repos: [PRIVATE_REPO] }, folders: ["docs", "src"] };
  vi.mocked(goToGitHub).mockClear();
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText: vi.fn(async () => {}) } });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (String(url).startsWith("/github?")) return json({ available: auth.user !== null && server.available, web: "https://github.com", ...(server.app ? { app: server.app } : {}) });
      const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      if (url === "/github") {
        if (body.op === "branches") return json({ branches: ["main", "trunk"], defaultBranch: "main" });
        if (body.op === "folders") return json({ folders: server.folders });
        posted.push(body);
        if (body.op === "start") return json({ url: `https://github.com/login/oauth/authorize?state=${body.install ? "install" : "x"}` });
        if (body.op === "finish") return server.finish ? server.finish() : json(server.verified);
        return json({});
      }
      posted.push({ to: url, ...body });
      if (url === "/folder") return json({ folderId: "f-new", name: body.name });
      if (url === "/visibility") return json({ visibility: "public", linkToken: null, expiresAt: null });
      return json({}, 404);
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function signedIn() {
  auth.gate = "ready";
  auth.user = { uid: "u1", email: "ana@example.com", getIdToken: async () => "id-token-u1" };
}

function Where() {
  const at = useLocation();
  return <output data-testid="where" data-how={useNavigationType()}>{`${at.pathname}${at.search}${at.hash}`}</output>;
}
const where = () => screen.getByTestId("where");

function open(hash = "", which: "everyone" | "superadmins" = "everyone", strict = false) {
  const tree = () => {
    const routes = (
      <MemoryRouter initialEntries={[`/welcome/github${hash}`]}>
        <ToastProvider>
          <Routes>
            <Route path="/welcome/github" element={<GitHubWelcomeRoute build={which} />} />
            <Route path="/folder/:folderId" element={<p>FOLDER PAGE</p>} />
          </Routes>
          <Where />
        </ToastProvider>
      </MemoryRouter>
    );
    return strict ? <StrictMode>{routes}</StrictMode> : routes;
  };
  const view = render(tree());
  return { ...view, again: () => view.rerender(tree()) };
}

const heading = (name: string | RegExp) => screen.findByRole("heading", { level: 1, name });
const button = (name: string | RegExp) => screen.getByRole("button", { name }) as HTMLButtonElement;
const ops = () => posted.map((p) => p.op ?? p.to);
/** Every answer has come, and what hangs on them has settled. */
const settled = () => act(async () => {});

describe("signed out", () => {
  it("says it worked and that nothing has happened, takes the word out of the address, and offers the team's note and the way out", async () => {
    open("#github=installed");
    await heading("Bikeshed is installed. Nothing syncs yet.");
    expect(where().textContent).toBe("/welcome/github");
    expect(where().dataset.how).toBe("REPLACE");
    expect(screen.getByText(/^Your repositories are as you left them\./)).toBeTruthy();
    expect(screen.getByText(/this time so Bikeshed can see your email address/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Other ways to sign in" }).getAttribute("href")).toBe(`/signup?next=${encodeURIComponent("/welcome/github#github=installed")}`);
    await waitFor(() => expect(screen.getByRole("link", { name: "Uninstall it on GitHub ↗" }).getAttribute("href")).toBe("https://github.com/apps/bikeshed-test"));
    expect(screen.getByRole("link", { name: "How GitHub sync works, opens in a new tab" }).getAttribute("href")).toBe("/d/docs-github");
    fireEvent.click(button("Copy a note for them"));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      "Bikeshed's GitHub App is installed on our repositories. If you can push to one, you can connect it to a folder where people read and comment: http://localhost:3000/welcome/github",
    );
    expect(posted).toEqual([]);
  });

  it("to a colleague, or anyone who arrives with nothing, says only what is true for anyone, with no team's note and no uninstall", async () => {
    open();
    await heading("Connect a repository to a folder here");
    await settled();
    expect(screen.queryByText("Copy a note for them")).toBeNull();
    expect(screen.queryByText(/Uninstall/)).toBeNull();
    expect(screen.getByRole("link", { name: "Other ways to sign in" }).getAttribute("href")).toBe(`/signup?next=${encodeURIComponent("/welcome/github")}`);
  });

  it("after an owner was asked: helps the request along and offers something that needs nobody's approval", async () => {
    open("#github=requested");
    await heading("Your request is with the organisation's owners");
    fireEvent.click(button("Copy a note for the owner"));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(expect.stringMatching(/^I've asked to install Bikeshed's GitHub App in our organisation\. .* It can't change workflows or repository settings\.$/));
    await waitFor(() => expect(screen.getByRole("link", { name: "Install it on your own GitHub account ↗" }).getAttribute("href")).toBe("https://github.com/apps/bikeshed-test/installations/new"));
    expect(screen.getByRole("link", { name: "Publish a document" }).getAttribute("href")).toBe("/");
  });

  it("while sync is open only to its testers, tells the truth and lets a tester sign in", async () => {
    open("#github=installed", "superadmins");
    await heading("GitHub sync isn't open to everyone yet");
    expect(screen.getByRole("link", { name: "Trying it already? Sign in" }).getAttribute("href")).toBe(`/signup?next=${encodeURIComponent("/welcome/github#github=installed")}`);
    expect(screen.queryByRole("button", { name: "Continue with GitHub" })).toBeNull();
    await waitFor(() => expect(screen.getByRole("link", { name: "uninstall it on GitHub ↗" }).getAttribute("href")).toBe("https://github.com/apps/bikeshed-test"));
  });

  it("while sync is open only to its testers, tells somebody who only asked where the request is, and offers no uninstall", async () => {
    open("#github=requested", "superadmins");
    await heading("GitHub sync isn't open to everyone yet");
    expect(document.body.textContent).toContain("Your request is with your organisation's owners.");
    expect(document.body.textContent).not.toMatch(/installed|uninstall/i);
    expect(screen.getByRole("link", { name: "Trying it already? Sign in" }).getAttribute("href")).toBe(`/signup?next=${encodeURIComponent("/welcome/github#github=requested")}`);
  });

  it("Continue with GitHub signs in here, then goes straight on to GitHub with a flow of the page's own", async () => {
    const view = open("#github=installed");
    await heading("Bikeshed is installed. Nothing syncs yet.");
    fireEvent.click(button("Continue with GitHub"));
    expect(auth.signIn).toHaveBeenCalledWith("github");
    signedIn();
    view.again();
    await heading("Taking you to GitHub");
    await waitFor(() => expect(goToGitHub).toHaveBeenCalledWith("https://github.com/login/oauth/authorize?state=x"));
    expect(posted).toEqual([{ op: "start" }]);
  });

  it("sends an address another account signs in with to the sign-in screen, which comes back here", async () => {
    const view = open("#github=installed");
    await heading("Bikeshed is installed. Nothing syncs yet.");
    auth.linkPrompt = { email: "ana@example.com", existingProvider: "google" };
    view.again();
    await waitFor(() => expect(where().textContent).toBe(`/signup?next=${encodeURIComponent("/welcome/github#github=installed")}`));
  });
});

describe("what the address can't do", () => {
  it("never exchanges a code that came without the page's own state, whatever else the address says", async () => {
    signedIn();
    for (const hash of ["#github=installed&code=EVIL", "#github=requested&code=EVIL", "#github=expired&code=EVIL", "#github=failed&code=EVIL", "#code=EVIL"]) {
      posted = [];
      const view = open(hash, "everyone", true);
      await settled();
      await settled();
      expect(where().textContent, hash).toBe("/welcome/github");
      expect(posted, hash).toEqual([]);
      view.unmount();
    }
  });

  it("shows nothing that came in the address, made up or not", async () => {
    signedIn();
    for (const hash of ["#github=installed&code=EVIL-1&installation_id=666&account=acme-evil", "#github=%3Cb%3EEVIL-2%3C%2Fb%3E", "#github=requested&repo=acme%2Fevil-3"]) {
      const view = open(hash);
      await settled();
      await settled();
      const text = document.body.textContent ?? "";
      expect(where().textContent, `${hash}: none of it stays in the address either`).toBe("/welcome/github");
      for (const bit of ["EVIL", "666", "acme-evil", "acme/evil"]) expect(text, `${hash}: ${bit}`).not.toContain(bit);
      view.unmount();
    }
  });
});

describe("signed in", () => {
  it("installed: no pitch, which account, and one press to GitHub", async () => {
    signedIn();
    open("#github=installed");
    await heading("Bikeshed is installed. Nothing syncs yet.");
    expect(screen.getByText(/Signed in as ana@example\.com\./)).toBeTruthy();
    fireEvent.click(button("Use another account"));
    expect(auth.signOut).toHaveBeenCalled();
    fireEvent.click(button("Choose a repository"));
    await waitFor(() => expect(goToGitHub).toHaveBeenCalled());
    expect(posted).toEqual([{ op: "start" }]);
  });

  it("where the server says sync isn't on for the account, says it isn't open and asks for nothing", async () => {
    signedIn();
    server.available = false;
    open("#github=installed");
    await heading("GitHub sync isn't open to everyone yet");
    await settled();
    expect(screen.queryByRole("link", { name: /Sign in/ })).toBeNull();
    expect(posted).toEqual([]);
  });

  it("where the server says sync isn't on for the account, tells somebody who only asked where the request is, and offers no uninstall", async () => {
    signedIn();
    server.available = false;
    open("#github=requested");
    await heading("GitHub sync isn't open to everyone yet");
    await settled();
    expect(document.body.textContent).toContain("Your request is with your organisation's owners.");
    expect(document.body.textContent).not.toMatch(/installed|uninstall/i);
    expect(posted).toEqual([]);
  });

  it("took over 30 minutes, or was cancelled: says so, and starts again in one press", async () => {
    signedIn();
    const late = open("#github=expired");
    await heading("That took longer than 30 minutes");
    fireEvent.click(button("Choose a repository"));
    await waitFor(() => expect(posted).toEqual([{ op: "start" }]));
    late.unmount();
    posted = [];
    open("#github=failed");
    await heading("GitHub didn't sign you in");
    fireEvent.click(button("Try again"));
    await waitFor(() => expect(posted).toEqual([{ op: "start" }]));
  });
});

describe("back from GitHub: what to sync", () => {
  it("exchanges the code once, even when React mounts twice, and fills everything in: the only repository, its docs folder, a new folder of its name", async () => {
    signedIn();
    open(`#github=${STATE}&code=CODE`, "everyone", true);
    await heading("Choose what to sync");
    expect(where().textContent).toBe("/welcome/github");
    expect(posted).toEqual([{ op: "finish", state: STATE, code: "CODE" }]);
    expect(screen.getByText("Signed in to GitHub as @octo.")).toBeTruthy();
    expect((screen.getByLabelText("Repository") as HTMLSelectElement).value).toBe("1");
    await waitFor(() => expect(screen.getByRole("button", { name: "Folder on GitHub: docs" })).toBeTruthy());
    expect((screen.getByLabelText("New folder's name") as HTMLInputElement).value).toBe("handbook");
    expect(screen.getByText("Only you can read the new folder until you share it. Who can read it on GitHub stays the same.")).toBeTruthy();
    expect(ops()).toEqual(["finish"]);
  });

  it("makes the folder only on Continue, then hands the flow to it, to carry on at Who can read it", async () => {
    signedIn();
    open(`#github=${STATE}&code=CODE`);
    await heading("Choose what to sync");
    await waitFor(() => expect(button("Continue").disabled).toBe(false));
    expect(ops()).toEqual(["finish"]);
    fireEvent.click(button("Continue"));
    await waitFor(() => expect(where().textContent).toBe("/folder/f-new"));
    expect(posted.slice(1)).toEqual([{ to: "/folder", name: "handbook", parentId: null, space: "documents" }]);
    expect(handedTo("f-new")).toEqual({ folderId: "f-new", state: STATE, draft: { repoId: 1, branch: "main", rows: [{ folderId: "f-new", path: "docs" }] } });
  });

  it("takes the whole repository when it has no docs folder, and one of the person's own folders when chosen", async () => {
    signedIn();
    server.folders = ["src"];
    listed.folders = [
      { folderId: "mine", name: "Mine", parentId: null, ancestors: [], ownerEmail: "ana@example.com", members: ["ana@example.com"] },
      { folderId: "theirs", name: "Theirs", parentId: null, ancestors: [], ownerEmail: "dana@example.com", members: ["dana@example.com", "ana@example.com"] },
      { folderId: "built", name: "Built in", parentId: null, ancestors: [], ownerEmail: "ana@example.com", members: ["ana@example.com"], platform: true },
      { folderId: "synced", name: "Synced", parentId: null, ancestors: [], ownerEmail: "ana@example.com", members: ["ana@example.com"], sync: { root: "synced", conn: "c1" } },
    ];
    open(`#github=${STATE}&code=CODE`);
    await heading("Choose what to sync");
    await waitFor(() => expect(screen.getByRole("button", { name: "Folder on GitHub: Whole repository" })).toBeTruthy());
    fireEvent.click(screen.getByLabelText("One of your folders"));
    const options = within(screen.getByLabelText("Your folder")).getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(["Choose a folder", "Mine"]);
    expect(button("Continue").disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Your folder"), { target: { value: "mine" } });
    fireEvent.click(button("Continue"));
    await waitFor(() => expect(where().textContent).toBe("/folder/mine"));
    expect(posted.slice(1)).toEqual([]);
    expect(handedTo("mine")?.draft.rows).toEqual([{ folderId: "mine", path: "" }]);
  });

  it("for a public repository, says the folder must be public too, and makes it public as its button says", async () => {
    signedIn();
    server.verified = { login: "octo", repos: [PUBLIC_REPO] };
    open(`#github=${STATE}&code=CODE`);
    await heading("Choose what to sync");
    expect(screen.getByText("acme/website is public on GitHub, so its folder here has to be public too. Anyone will be able to read the documents in it.")).toBeTruthy();
    await waitFor(() => expect(button("Create a public folder").disabled).toBe(false));
    fireEvent.click(button("Create a public folder"));
    await waitFor(() => expect(where().textContent).toBe("/folder/f-new"));
    expect(posted.slice(1)).toEqual([
      { to: "/folder", name: "website", parentId: null, space: "documents" },
      { to: "/visibility", folderId: "f-new", visibility: "public" },
    ]);
    expect(handedTo("f-new")?.draft).toEqual({ repoId: 2, branch: "trunk", rows: [{ folderId: "f-new", path: "docs" }] });
  });

  it("with nothing it can push to, says so, with GitHub's page for more and Check again", async () => {
    signedIn();
    server.verified = { login: "octo", repos: [] };
    open(`#github=${STATE}&code=CODE`);
    await heading("Bikeshed can't see a repository you can push to");
    fireEvent.click(button("Choose repositories on GitHub ↗"));
    await waitFor(() => expect(goToGitHub).toHaveBeenCalledWith("https://github.com/login/oauth/authorize?state=install"));
    expect(posted.slice(1)).toEqual([{ op: "start", install: true }]);
  });

  it("a code that has run out, or was used, is the 30-minute screen; any other failure is the cancelled one", async () => {
    signedIn();
    server.finish = () => json({ error: "nope" }, 404);
    const gone = open(`#github=${STATE}&code=CODE`);
    await heading("That took longer than 30 minutes");
    gone.unmount();
    server.finish = () => json({ error: "GitHub didn't confirm your account. Start again from the folder." }, 502);
    open(`#github=${STATE}&code=CODE`);
    await heading("GitHub didn't sign you in");
    expect(document.body.textContent).not.toContain("from the folder");
  });
});

describe("the app's route", () => {
  const app = (path: string) =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <ToastProvider>
          <App />
          <Where />
        </ToastProvider>
      </MemoryRouter>,
    );

  it("is there only where the build turns sync on: elsewhere the address goes home and nothing about GitHub shows", async () => {
    build.value = "off";
    const off = app("/welcome/github#github=installed");
    await settled();
    expect(where().textContent).toBe("/");
    expect(screen.queryByText(/Bikeshed is installed/)).toBeNull();
    off.unmount();
    build.value = "everyone";
    app("/welcome/github#github=installed");
    await heading("Bikeshed is installed. Nothing syncs yet.");
  });
});
