// SPDX-License-Identifier: Apache-2.0
// GitHub sync's client: offered only when the server says so, every op sent as the account on screen, and refusals in words (SPEC §27).

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { auth } = vi.hoisted(() => ({
  auth: { currentUser: null as null | { getIdToken: () => Promise<string> } },
}));
vi.mock("./firebase", () => ({ auth, db: {}, rtdb: null }));

import { postWithIdToken } from "./api";
import {
  branchRules,
  connect,
  commitUrl,
  docOnGitHub,
  folderOnGitHub,
  folderRepoPath,
  githubUrl,
  connectionStatus,
  disconnect,
  finishConnect,
  forgetGitHubAvailability,
  gitHubReturnOf,
  githubAvailability,
  goToGitHub,
  insideSyncedTree,
  isDirectory,
  nudge,
  onGitHubUrl,
  pauseMapping,
  placeOnGitHub,
  preview,
  pullUrl,
  removeMapping,
  resumeMapping,
  startConnect,
  stripGitHubReturnFromAddress,
  syncNow,
  syncRootOf,
  welcomeReturnOf,
  syncedLinks,
  verifiedRepos,
  withoutGitHubReturn,
} from "./github";
import type { FolderMeta } from "./types";

interface Sent {
  url: string;
  method: string;
  authorization: string | null;
  credentials: RequestCredentials | undefined;
  body: unknown;
}

let sent: Sent[] = [];
let answer: (url: string) => Response = () => new Response("{}", { status: 200 });

beforeEach(() => {
  forgetGitHubAvailability();
  sent = [];
  answer = () => new Response("{}", { status: 200 });
  auth.currentUser = { getIdToken: async () => "id-token-u1" };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      sent.push({
        url,
        method: init?.method ?? "GET",
        authorization: new Headers(init?.headers).get("Authorization"),
        credentials: init?.credentials,
        body: init?.body ? JSON.parse(String(init.body)) : undefined,
      });
      return answer(url);
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe("whether GitHub sync is offered", () => {
  it("asks GET /github, with the session cookie and no ID token", async () => {
    answer = () => json({ available: true });
    expect(await githubAvailability("me@example.com")).toEqual({ available: true, web: "https://github.com" });
    expect(sent).toEqual([{ url: "/github?", method: "GET", authorization: null, credentials: "same-origin", body: undefined }]);
  });

  it("keeps the server's web address only when it is an http or https one", async () => {
    for (const [web, want] of [
      ["http://127.0.0.1:9999", "http://127.0.0.1:9999"],
      ["https://git.example.com/", "https://git.example.com"],
      ["javascript:alert(1)", "https://github.com"],
      ["not a url", "https://github.com"],
      [7, "https://github.com"],
      [undefined, "https://github.com"],
    ] as const) {
      forgetGitHubAvailability();
      answer = () => json({ available: true, web });
      expect(await githubAvailability("me@example.com"), String(web)).toEqual({ available: true, web: want });
    }
  });

  it("links through the server's web address", () => {
    expect(onGitHubUrl("http://127.0.0.1:9999", "acme/handbook", "main", "docs")).toBe("http://127.0.0.1:9999/acme/handbook/tree/main/docs");
  });

  it("carries a refusal's reason code on the error", async () => {
    answer = () => json({ error: "Nope.", reason: "archived" }, 409);
    await expect(resumeMapping("plans")).rejects.toSatisfy((e: { reason?: unknown }) => e.reason === "archived");
    answer = () => json({ error: "Nope." }, 409);
    await expect(resumeMapping("plans")).rejects.toSatisfy((e: { reason?: unknown }) => e.reason === undefined);
  });

  it("is off when the server says anything but a plain yes", async () => {
    for (const reply of [json({ available: false }), json({ available: "yes" }), json({}), new Response("<html>", { status: 200 })]) {
      forgetGitHubAvailability();
      answer = () => reply;
      expect(await githubAvailability("me@example.com")).toEqual({ available: false, web: "https://github.com" });
    }
  });

  it("is off when the server cannot be asked or refuses, rather than failing the page", async () => {
    answer = () => new Response("", { status: 503 });
    expect(await githubAvailability("me@example.com")).toEqual({ available: false, web: "https://github.com" });
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))));
    expect(await githubAvailability("me@example.com")).toEqual({ available: false, web: "https://github.com" });
  });

  it("is asked once per account for the tab, again for another account or once forgotten, and never kept from a failure", async () => {
    answer = () => json({ available: true });
    await Promise.all([githubAvailability("me@example.com"), githubAvailability("me@example.com")]);
    await githubAvailability("me@example.com");
    expect(sent).toHaveLength(1);
    await githubAvailability("dana@example.com");
    expect(sent).toHaveLength(2);
    forgetGitHubAvailability();
    await githubAvailability("me@example.com");
    expect(sent).toHaveLength(3);
    forgetGitHubAvailability();
    answer = () => new Response("", { status: 503 });
    expect(await githubAvailability("me@example.com")).toEqual({ available: false, web: "https://github.com" });
    answer = () => json({ available: true });
    expect(await githubAvailability("me@example.com")).toEqual({ available: true, web: "https://github.com" });
    expect(sent).toHaveLength(5);
  });
});

describe("the App the welcome links to", () => {
  it("keeps the server's slug only when it is one, and none at all when the server names none", async () => {
    for (const [app, want] of [
      ["bikeshed-now", "bikeshed-now"],
      ["Example-App2", "Example-App2"],
      ["../evil", undefined],
      ["a/b", undefined],
      ["-dash", undefined],
      ["", undefined],
      [7, undefined],
      [undefined, undefined],
    ] as const) {
      forgetGitHubAvailability();
      answer = () => json({ available: false, web: "https://github.com", app });
      const got = await githubAvailability("");
      expect(got.app, String(app)).toBe(want);
      expect("app" in got, String(app)).toBe(want !== undefined);
    }
  });
});

describe("each op", () => {
  it("starts the welcome page's own flow with no folder at all", async () => {
    await startConnect({});
    await startConnect({ install: true });
    expect(sent.map((s) => s.body)).toEqual([{ op: "start" }, { op: "start", install: true }]);
  });

  it("posts its body to /github with the account's ID token", async () => {
    await startConnect({ folderId: "plans" });
    await startConnect({ folderId: "plans", install: true });
    await finishConnect("STATE", "CODE");
    await verifiedRepos("STATE");
    await connect({ state: "STATE", repoId: 7, branch: "main", mappings: [{ folderId: "plans", path: "docs/plans" }] });
    await connectionStatus("plans");
    await pauseMapping("plans");
    await resumeMapping("plans");
    await removeMapping("plans");
    await syncNow("plans");
    await disconnect("plans");
    // The ID token is the only credential: the session cookie is never sent with a decision.
    expect(sent.map((s) => [s.url, s.method, s.authorization, s.credentials])).toEqual(Array(11).fill(["/github", "POST", "Bearer id-token-u1", "omit"]));
    expect(sent.map((s) => s.body)).toEqual([
      { op: "start", folderId: "plans" },
      { op: "start", folderId: "plans", install: true },
      { op: "finish", state: "STATE", code: "CODE" },
      { op: "verified", state: "STATE" },
      { op: "connect", state: "STATE", repoId: 7, branch: "main", mappings: [{ folderId: "plans", path: "docs/plans" }] },
      { op: "status", folderId: "plans" },
      { op: "pause", folderId: "plans" },
      { op: "resume", folderId: "plans" },
      { op: "remove", folderId: "plans" },
      { op: "syncNow", folderId: "plans" },
      { op: "disconnect", folderId: "plans" },
    ]);
  });

  it("asks what connecting would bring in with the ID token and connect's body, and says a spent flow in the flow's words", async () => {
    const rows = [{ folderId: "plans", path: "docs", counts: { markdown: 2, markdownBundles: 0, html: 0, htmlBundles: 0, folders: 1, templates: 0, designs: 0, notSynced: 0, leftAlone: 0 }, notSynced: [] }];
    answer = () => json({ rows });
    expect(await preview({ state: "STATE", repoId: 7, branch: "main", mappings: [{ folderId: "plans", path: "docs" }] })).toEqual({ rows });
    expect(sent[sent.length - 1]).toMatchObject({
      url: "/github",
      authorization: "Bearer id-token-u1",
      credentials: "omit",
      body: { op: "preview", state: "STATE", repoId: 7, branch: "main", mappings: [{ folderId: "plans", path: "docs" }] },
    });
    answer = () => new Response(null, { status: 404 });
    await expect(preview({ state: "STATE", repoId: 7, branch: "main", mappings: [] })).rejects.toThrow("That connection to GitHub has run out, or was already used. Start again from the folder.");
  });

  it("asks about a branch's rules with the ID token, and carries the names a refusal lists", async () => {
    answer = () => json({ rules: true });
    expect(await branchRules({ state: "STATE", repoId: 7, branch: "release/1.0" })).toEqual({ rules: true });
    expect(sent[sent.length - 1]).toMatchObject({ url: "/github", authorization: "Bearer id-token-u1", credentials: "omit", body: { op: "branch", state: "STATE", repoId: 7, branch: "release/1.0" } });
    answer = () => json({ error: "These names won't work.", names: ["a:b", "CON"] }, 409);
    await expect(connect({ state: "S", repoId: 7, branch: "main", mappings: [{ folderId: "plans", path: "docs" }] })).rejects.toMatchObject({ status: 409, names: ["a:b", "CON"] });
    answer = () => json({ error: "No." }, 409);
    await expect(connect({ state: "S", repoId: 7, branch: "main", mappings: [{ folderId: "plans", path: "docs" }] })).rejects.toSatisfy((e: { names?: unknown }) => e.names === undefined);
  });

  it("links a path on a branch, each segment encoded and the branch's slashes kept", () => {
    expect(onGitHubUrl("https://github.com", "acme/handbook", "main", "docs/plans")).toBe("https://github.com/acme/handbook/tree/main/docs/plans");
    expect(onGitHubUrl("https://github.com", "acme/handbook", "release/1.0", "")).toBe("https://github.com/acme/handbook/tree/release/1.0");
    expect(onGitHubUrl("https://github.com", "acme/handbook", "a b/c#d", "x y/é?")).toBe("https://github.com/acme/handbook/tree/a%20b/c%23d/x%20y/%C3%A9%3F");
  });

  it("asks nothing while nobody is signed in, and says to sign in again", async () => {
    auth.currentUser = null;
    await expect(pauseMapping("plans")).rejects.toThrow("Your sign-in has expired. Sign in again to continue.");
    expect(sent).toEqual([]);
  });

  it("shows the server's words for a refusal", async () => {
    answer = () => json({ error: "docs/handbook on main already has pages, and Plans isn't empty. To bring them in, connect an empty folder." }, 409);
    await expect(connect({ state: "S", repoId: 7, branch: "main", mappings: [{ folderId: "plans", path: "docs/handbook" }] })).rejects.toMatchObject({
      status: 409,
      message: "docs/handbook on main already has pages, and Plans isn't empty. To bring them in, connect an empty folder.",
    });
  });

  it("puts a bare 404 or 403 in words of its own, since the server says nothing about what exists", async () => {
    answer = () => new Response(null, { status: 404 });
    await expect(finishConnect("S", "C")).rejects.toThrow("That connection to GitHub has run out, or was already used. Start again from the folder.");
    await expect(verifiedRepos("S")).rejects.toThrow("That connection to GitHub has run out, or was already used. Start again from the folder.");
    await expect(connectionStatus("plans")).rejects.toThrow("This folder isn't synced with GitHub any more.");
    await expect(startConnect({ folderId: "plans" })).rejects.toThrow("GitHub sync isn't available for this folder.");
    answer = () => new Response(null, { status: 403 });
    await expect(removeMapping("plans")).rejects.toThrow("Only the folder's owner, or the person who connected it, can change how it syncs.");
    await expect(startConnect({ folderId: "plans" })).rejects.toThrow("Only the folder's owner can connect it to GitHub.");
  });
});

describe("the ID-token post the consent page and GitHub's ops share", () => {
  it("sends the token as a bearer, and says a 401 is an expired sign-in whatever the server wrote", async () => {
    answer = () => json({ error: "Sign in to continue." }, 401);
    await expect(postWithIdToken("/oauth/consent", { action: "describe" }, "tok")).rejects.toMatchObject({
      status: 401,
      message: "Your sign-in has expired. Sign in again to continue.",
    });
    expect(sent[0]).toEqual({ url: "/oauth/consent", method: "POST", authorization: "Bearer tok", credentials: "omit", body: { action: "describe" } });
  });

  it("falls back to the status when the server gives no words and the caller has none", async () => {
    answer = () => new Response("oops", { status: 500 });
    await expect(postWithIdToken("/oauth/consent", {}, "tok", { notFound: "gone" })).rejects.toThrow("That didn't work (500).");
  });
});

describe("the way back from GitHub", () => {
  it("reads a code to exchange, or a refusal, from the address's fragment, which no server is sent", () => {
    expect(gitHubReturnOf("#github=STATE&code=CODE")).toEqual({ kind: "finish", state: "STATE", code: "CODE" });
    expect(gitHubReturnOf("#github=failed")).toEqual({ kind: "failed" });
    expect(gitHubReturnOf("#github=STATE")).toEqual({ kind: "failed" });
    expect(gitHubReturnOf("#github=requested")).toEqual({ kind: "requested" });
    expect(gitHubReturnOf("#top")).toBeNull();
    expect(gitHubReturnOf("")).toBeNull();
  });

  it("reads the welcome page's own: a code to exchange, or which welcome to show, and never a code beside a word", () => {
    expect(welcomeReturnOf("#github=STATE&code=CODE")).toEqual({ kind: "finish", state: "STATE", code: "CODE" });
    for (const kind of ["installed", "requested", "expired", "failed"] as const) {
      expect(welcomeReturnOf(`#github=${kind}`)).toEqual({ kind });
      expect(welcomeReturnOf(`#github=${kind}&code=CODE`), kind).toEqual({ kind });
    }
    expect(welcomeReturnOf("#github=STATE")).toEqual({ kind: "failed" });
    expect(welcomeReturnOf("#code=CODE")).toBeNull();
    expect(welcomeReturnOf("#top")).toBeNull();
    expect(welcomeReturnOf("")).toBeNull();
  });

  it("takes both out of the address bar at once, keeping the query and the history entry's state", () => {
    window.history.replaceState({ usr: null, key: "k1", idx: 0 }, "", "/folder/plans?k=key#github=STATE&code=CODE");
    stripGitHubReturnFromAddress();
    expect(`${window.location.pathname}${window.location.search}${window.location.hash}`).toBe("/folder/plans?k=key");
    expect(window.history.state).toEqual({ usr: null, key: "k1", idx: 0 });
    window.history.replaceState(null, "", "/");
  });

  it("takes both parameters out of the fragment, and only them", () => {
    expect(withoutGitHubReturn("#github=STATE&code=CODE")).toBe("");
    expect(withoutGitHubReturn("#github=STATE&code=CODE&k=key")).toBe("#k=key");
    expect(withoutGitHubReturn("#code=CODE")).toBe("");
    expect(withoutGitHubReturn("#top")).toBeNull();
    expect(withoutGitHubReturn("")).toBeNull();
  });
});

describe("leaving for GitHub", () => {
  it("refuses an address that is not a web page", () => {
    expect(() => goToGitHub("javascript:alert(1)")).toThrow();
    expect(() => goToGitHub("/relative")).toThrow();
  });
});

describe("where a folder stands", () => {
  const folder = (over: Partial<FolderMeta>) => ({ folderId: "plans", ...over }) as FolderMeta;

  it("is a mapping's root only when its marker names it as the root", () => {
    const root = folder({ sync: { root: "plans", conn: "c1", isRoot: true, state: "connected", repo: "acme/handbook", branch: "main", path: "docs" } });
    expect(syncRootOf(root)?.repo).toBe("acme/handbook");
    expect(insideSyncedTree(root)).toBe(false);
  });

  it("is inside a synced tree when its marker names another root", () => {
    const inside = folder({ sync: { root: "handbook", conn: "c1" } });
    expect(syncRootOf(inside)).toBeNull();
    expect(insideSyncedTree(inside)).toBe(true);
    // A stale isRoot that names another folder is still inside, never a root.
    expect(insideSyncedTree(folder({ sync: { root: "handbook", conn: "c1", isRoot: true } }))).toBe(true);
  });

  it("is neither without a marker", () => {
    expect(syncRootOf(folder({}))).toBeNull();
    expect(insideSyncedTree(folder({}))).toBe(false);
  });
});

describe("a commit's address", () => {
  it("is the web address, the repository and the full commit, and falls back to GitHub's own for an address that isn't a web one", () => {
    const sha = "1a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d";
    expect(commitUrl("https://git.test/", "acme/handbook", sha)).toBe(`https://git.test/acme/handbook/commit/${sha}`);
    expect(commitUrl("javascript:alert(1)", "acme/handbook", sha)).toBe(`https://github.com/acme/handbook/commit/${sha}`);
    expect(commitUrl("https://git.test", "acme/hand book", sha)).toBe(`https://git.test/acme/hand%20book/commit/${sha}`);
  });
});

describe("a pull request's address", () => {
  it("the pull request link uses the deployment's GitHub web base, and falls back to GitHub's own for an address that isn't a web one", () => {
    expect(pullUrl("https://ghe.example.com/", "acme/handbook", 12)).toBe("https://ghe.example.com/acme/handbook/pull/12");
    expect(pullUrl("http://127.0.0.1:9999", "acme/handbook", 12)).toBe("http://127.0.0.1:9999/acme/handbook/pull/12");
    expect(pullUrl("javascript:alert(1)", "acme/handbook", 12)).toBe("https://github.com/acme/handbook/pull/12");
    expect(pullUrl("https://git.test", "acme/hand book", 3)).toBe("https://git.test/acme/hand%20book/pull/3");
  });
});

describe("the nudge", () => {
  it("posts the document as the account on screen, whatever the answer, and never throws", async () => {
    answer = () => new Response(null, { status: 204 });
    await expect(nudge("d1")).resolves.toBeUndefined();
    answer = () => new Response(null, { status: 404 });
    await expect(nudge("d1")).resolves.toBeUndefined();
    expect(sent.map((s) => [s.url, s.method, s.authorization, s.credentials, s.body])).toEqual(Array(2).fill(["/github", "POST", "Bearer id-token-u1", "omit", { op: "nudge", docId: "d1" }]));
  });

  it("asks nothing of someone with no token", async () => {
    auth.currentUser = null;
    await nudge("d1");
    expect(sent).toEqual([]);
  });
});

describe("where a synced page's links go", () => {
  const HREFS = ["../policies/travel.md#costs", "../elsewhere/x.md", "../a.md", "../b.md", "../c.md", "../d.md", "../e.md"];

  it("asks as the account on screen, and keeps only an app page or an http(s) address for an href it asked about", async () => {
    answer = () =>
      json({
        links: {
          "../policies/travel.md#costs": "/d/travel-policy#costs",
          "../elsewhere/x.md": "https://github.com/acme/handbook/blob/main/docs/elsewhere/x.md",
          "../a.md": "javascript:alert(1)",
          "../b.md": "//evil.example/x",
          "../c.md": "/content/d1/v1/index.html",
          "../d.md": 7,
          "../never-asked.md": "/d/somewhere",
        },
      });
    const got = await syncedLinks("d1", "index.html", HREFS);
    expect(sent.map((s) => [s.url, s.method, s.authorization, s.credentials, s.body])).toEqual([
      ["/github", "POST", "Bearer id-token-u1", "omit", { op: "links", docId: "d1", entry: "index.html", hrefs: HREFS }],
    ]);
    expect({ ...got }).toEqual({
      "../policies/travel.md#costs": "/d/travel-policy#costs",
      "../elsewhere/x.md": "https://github.com/acme/handbook/blob/main/docs/elsewhere/x.md",
    });
  });

  it("holds an href named like an object's own property as any other, and inherits nothing", async () => {
    answer = () => new Response('{"links":{"__proto__":"/d/a","constructor":"/d/b"}}', { status: 200 });
    const got = await syncedLinks("d1", "index.html", ["__proto__", "constructor", "toString"]);
    expect(Object.keys(got)).toEqual(["__proto__", "constructor"]);
    expect(got["__proto__"]).toBe("/d/a");
    expect(got.toString).toBeUndefined();
  });

  it("asks nothing with no token or no href, and a refusal rejects", async () => {
    expect(await syncedLinks("d1", "index.html", [])).toEqual({});
    auth.currentUser = null;
    expect(await syncedLinks("d1", "index.html", HREFS)).toEqual({});
    expect(sent).toEqual([]);
    auth.currentUser = { getIdToken: async () => "id-token-u1" };
    answer = () => new Response(null, { status: 404 });
    await expect(syncedLinks("d1", "index.html", HREFS)).rejects.toThrow();
  });
});

describe("links to GitHub's pages (SPEC §27)", () => {
  const W = "https://github.com";
  const folder = (o: Partial<FolderMeta> & { folderId: string }): FolderMeta => ({ name: o.folderId, parentId: null, ...o }) as FolderMeta;
  const root = folder({ folderId: "r", name: "Handbook", sync: { root: "r", conn: "c", isRoot: true, repo: "acme/handbook", branch: "main", path: "docs" } });
  const mid = folder({ folderId: "m", name: "Plans", parentId: "r", sync: { root: "r", conn: "c" } });
  const leaf = folder({ folderId: "l", name: "Q1 plans", parentId: "m", sync: { root: "r", conn: "c" } });
  const all = [root, mid, leaf];

  it("builds both forms, each segment encoded and the branch's slashes kept", () => {
    for (const form of ["tree", "blob"] as const) {
      expect(githubUrl(W, "acme/handbook", "release/1.0", "a b/c#d.md", form)).toBe(`${W}/acme/handbook/${form}/release/1.0/a%20b/c%23d.md`);
    }
    expect(githubUrl(W, "acme/handbook", "main", "", "tree")).toBe(`${W}/acme/handbook/tree/main`);
    expect(onGitHubUrl(W, "acme/handbook", "main", "docs")).toBe(githubUrl(W, "acme/handbook", "main", "docs", "tree"));
  });

  it("names a folder's path in the repository: its root's path and the folders beneath it, or null with one missing", () => {
    expect(folderRepoPath(root, all)).toBe("docs");
    expect(folderRepoPath(mid, all)).toBe("docs/Plans");
    expect(folderRepoPath(leaf, all)).toBe("docs/Plans/Q1 plans");
    expect(folderRepoPath(leaf, [root, leaf])).toBeNull();
    expect(folderRepoPath(leaf, [mid, leaf])).toBeNull();
    expect(folderRepoPath(folder({ folderId: "x" }), [...all, folder({ folderId: "x" })])).toBeNull();
    const top = folder({ folderId: "r2", name: "Top", sync: { root: "r2", conn: "c", isRoot: true, repo: "a/b", branch: "main", path: "" } });
    expect(folderRepoPath(top, [top])).toBe("");
    expect(folderRepoPath(folder({ folderId: "k", name: "K", parentId: "r2", sync: { root: "r2", conn: "c" } }), [top])).toBe("K");
  });

  const doc = (sync: object | undefined) => ({ sync }) as Parameters<typeof docOnGitHub>[0];
  it("gives a document sent to GitHub its one page there, a page's or a directory's", () => {
    expect(docOnGitHub(doc({ root: "r", conn: "c", state: "synced", path: "docs/a b.md", sent: true }), all, W)).toEqual({
      view: `${W}/acme/handbook/blob/main/docs/a%20b.md`,
    });
    expect(docOnGitHub(doc({ root: "r", conn: "c", path: "docs/deck", sent: true }), all, W)).toEqual({ view: `${W}/acme/handbook/blob/main/docs/deck` });
  });

  it("gives nothing to a document never sent, one GitHub holds no file of, or one whose root can't be read", () => {
    expect(docOnGitHub(doc({ root: "r", conn: "c", path: "docs/a.md" }), all, W)).toBeNull();
    expect(docOnGitHub(doc({ root: "r", conn: "c", state: "held", reason: "changed-on-github", path: "docs/a.md", sent: true, there: [] }), all, W)).toBeNull();
    expect(docOnGitHub(doc({ root: "r", conn: "c", path: "docs/a.md", sent: true }), [mid, leaf], W)).toBeNull();
    expect(docOnGitHub(doc(undefined), all, W)).toBeNull();
  });

  it("goes to where GitHub moved it when it holds nothing at its own place", () => {
    const got = docOnGitHub(doc({ root: "r", conn: "c", state: "held", reason: "changed-on-github", path: "docs/a.md", there: ["docs/b.md", "docs/c.md"] }), all, W);
    expect(got).toEqual({ view: `${W}/acme/handbook/blob/main/docs/b.md` });
  });

  it("stays on a held document's own place while GitHub still has it there, whatever sorts before it in there", () => {
    // A loose page held for a picture GitHub changed: `there` holds the picture and the page, sorted, so the picture comes first.
    const page = docOnGitHub(doc({ root: "r", conn: "c", state: "held", reason: "changed-on-github", path: "docs/plan.md", sent: true, detail: ["docs/a.png"], there: ["docs/a.png", "docs/plan.md"] }), all, W);
    expect(page).toEqual({ view: `${W}/acme/handbook/blob/main/docs/plan.md` });
    // A directory document's own place is its directory, never a file in it, as when it isn't held.
    const deck = docOnGitHub(doc({ root: "r", conn: "c", state: "held", reason: "changed-on-github", path: "docs/deck", sent: true, there: ["docs/deck/a.png", "docs/deck/index.md"] }), all, W);
    expect(deck).toEqual({ view: `${W}/acme/handbook/blob/main/docs/deck` });
  });

  describe("a directory document GitHub moved (Task 10's reproduction of ruling R87's race)", () => {
    // Moved on both sides in one pass: for that pass its status names the files where GitHub moved them, not the directory.
    const moved = (there: string[]) => doc({ root: "r", conn: "c", state: "held", reason: "changed-on-github", path: "docs/Guides/a", sent: true, there });
    const toFolder = { view: `${W}/acme/handbook/tree/main/docs` };

    it("opens the mapping's folder, never a file inside it, while its status names no directory: no picture, and no page", () => {
      expect(docOnGitHub(moved(["docs/Manuals/a/img/a.png", "docs/Manuals/a/index.md"]), all, W)).toEqual(toFolder);
      expect(docOnGitHub(moved(["docs/Manuals/a/README.md", "docs/Manuals/a/img/a.png", "docs/Manuals/a/index.md"]), all, W)).toEqual(toFolder);
      // One file named alone could be anything of it.
      expect(docOnGitHub(moved(["docs/Manuals/a/index.md"]), all, W)).toEqual(toFolder);
      expect(placeOnGitHub({ path: "docs/Guides/a", there: ["docs/Manuals/a/README.md", "docs/Manuals/a/index.md"] })).toBe(false);
    });

    it("opens its directory once its status names it, as the next pass's does", () => {
      expect(docOnGitHub(moved(["docs/Manuals/a", "docs/Manuals/a/README.md", "docs/Manuals/a/img/a.png", "docs/Manuals/a/index.md"]), all, W)).toEqual({
        view: `${W}/acme/handbook/blob/main/docs/Manuals/a`,
      });
    });

    it("opens the repository's root for a mapping there", () => {
      const top = folder({ folderId: "r", name: "Top", sync: { root: "r", conn: "c", isRoot: true, repo: "acme/site", branch: "main", path: "" } });
      expect(docOnGitHub(moved(["Manuals/a/index.md"]), [top], W)).toEqual({ view: `${W}/acme/site/tree/main` });
    });

    it("opens a directory document as its directory, wherever its place is", () => {
      // A directory GitHub moved to a name like a page's: still a directory, by its own path's name here, its status predating `shape`.
      expect(docOnGitHub(moved(["docs/Manuals/a.md", "docs/Manuals/a.md/index.md"]), all, W)).toEqual({
        view: `${W}/acme/handbook/blob/main/docs/Manuals/a.md`,
      });
    });
  });

  it("gives nothing to a document whose reason says GitHub holds nothing at its path, when its status doesn't say where", () => {
    // Removed there, moved there without the pass following, or withheld from a public repository, whose files go: its own path
    // is a page GitHub would 404.
    for (const reason of ["removed-on-github", "moved-on-github", "move-refused-on-github", "public-repo"]) {
      expect(docOnGitHub(doc({ root: "r", conn: "c", state: "held", reason, path: "docs/a.md", sent: true }), all, W), reason).toBeNull();
    }
    // A hold Bikeshed keeps for itself leaves GitHub's copy where it was.
    expect(docOnGitHub(doc({ root: "r", conn: "c", state: "held", reason: "editing", path: "docs/a.md", sent: true }), all, W)?.view).toBe(`${W}/acme/handbook/blob/main/docs/a.md`);
  });

  describe("a synced folder's own page on GitHub", () => {
    const sentAt = (path: string, o: object = {}) => ({ sync: { root: "r", conn: "c", state: "synced", path, sent: true, ...o } }) as Parameters<typeof folderOnGitHub>[2][number];
    const tree = (path: string) => `${W}/acme/handbook/tree/main/${path}`;

    it("links a folder only once GitHub holds a document's file at or beneath its path", () => {
      // Just made, or holding only what was never sent: git keeps no empty directory, so GitHub has nothing there.
      expect(folderOnGitHub(leaf, all, [], W)).toBeNull();
      expect(folderOnGitHub(leaf, all, [sentAt("docs/Plans/Q1 plans/a.md", { sent: undefined })], W)).toBeNull();
      // Its first document sent.
      expect(folderOnGitHub(leaf, all, [sentAt("docs/Plans/Q1 plans/a.md")], W)).toEqual({ href: tree("docs/Plans/Q1%20plans"), name: "Open on GitHub: docs/Plans/Q1 plans" });
      // One sent further down holds every folder above it, the root's included.
      expect(folderOnGitHub(mid, all, [sentAt("docs/Plans/Q1 plans/a.md")], W)?.href).toBe(tree("docs/Plans"));
      expect(folderOnGitHub(root, all, [sentAt("docs/Plans/Q1 plans/a.md")], W)?.href).toBe(tree("docs"));
      // A directory document's own place is a directory GitHub holds.
      expect(folderOnGitHub(leaf, all, [sentAt("docs/Plans/Q1 plans/deck")], W)?.href).toBe(tree("docs/Plans/Q1%20plans"));
    });

    it("links none for a folder renamed or moved here before a pass sends it, whose documents still name where GitHub has them", () => {
      const renamed = { ...leaf, name: "Q1 goals" };
      expect(folderOnGitHub(renamed, [root, mid, renamed], [sentAt("docs/Plans/Q1 plans/a.md")], W)).toBeNull();
      // A path that only starts the same is another directory.
      expect(folderOnGitHub(mid, all, [sentAt("docs/Plans-old/a.md"), sentAt("docs/Plansx")], W)).toBeNull();
    });

    it("counts only what GitHub holds now: where its status says GitHub moved it, and nothing removed there", () => {
      const moved = sentAt("docs/Plans/a.md", { state: "held", reason: "changed-on-github", there: ["docs/Plans/Q1 plans/a.md"] });
      expect(folderOnGitHub(leaf, all, [moved], W)?.href).toBe(tree("docs/Plans/Q1%20plans"));
      expect(folderOnGitHub(leaf, all, [sentAt("docs/Plans/Q1 plans/a.md", { state: "held", reason: "changed-on-github", there: [] })], W)).toBeNull();
      for (const reason of ["removed-on-github", "moved-on-github", "move-refused-on-github", "public-repo"]) {
        expect(folderOnGitHub(leaf, all, [sentAt("docs/Plans/Q1 plans/a.md", { state: "held", reason })], W), reason).toBeNull();
      }
    });

    it("counts only the folder's own mapping, and needs the root and every folder between in the list", () => {
      expect(folderOnGitHub(leaf, all, [sentAt("docs/Plans/Q1 plans/a.md", { conn: "other" })], W)).toBeNull();
      expect(folderOnGitHub(leaf, all, [sentAt("docs/Plans/Q1 plans/a.md", { root: "elsewhere" })], W)).toBeNull();
      expect(folderOnGitHub(leaf, [root, leaf], [sentAt("docs/Plans/Q1 plans/a.md")], W)).toBeNull();
      expect(folderOnGitHub(folder({ folderId: "x" }), [...all, folder({ folderId: "x" })], [sentAt("docs/a.md")], W)).toBeNull();
    });

    it("links a root mapped at the repository's root by the repository's name, once anything of it is there", () => {
      const top = folder({ folderId: "r2", name: "Top", sync: { root: "r2", conn: "c2", isRoot: true, repo: "acme/site", branch: "main", path: "" } });
      expect(folderOnGitHub(top, [top], [], W)).toBeNull();
      expect(folderOnGitHub(top, [top], [{ sync: { root: "r2", conn: "c2", state: "synced", path: "a.md", sent: true } }] as Parameters<typeof folderOnGitHub>[2], W)).toEqual({ href: `${W}/acme/site/tree/main`, name: "Open on GitHub: acme/site" });
    });
  });

  it("decides where GitHub has a document by the rule its words use: its own place, else where GitHub moved it, else none", () => {
    const at = (path: string, there?: string[]) => placeOnGitHub({ path, ...(there ? { there } : {}) });
    expect(at("docs/plan.md", ["docs/a.png", "docs/plan.md"])).toBe("docs/plan.md");
    expect(at("docs/deck", ["docs/deck/a.png"])).toBe("docs/deck");
    expect(at("docs/plan.md", ["docs/plans/plan.md"])).toBe("docs/plans/plan.md");
    // A path that only starts the same is somewhere else.
    expect(at("docs/deck", ["docs/deck-2", "docs/deck-2/index.md"])).toBe("docs/deck-2");
    expect(at("docs/deck", ["docs/deck-2/index.md"])).toBe(false);
    expect(at("docs/plan.md", [])).toBeNull();
    // A status that doesn't say keeps what it always had.
    expect(at("docs/plan.md")).toBeUndefined();
  });

  describe("a document's shape, from its status (`shape`)", () => {
    const tree = (path: string) => `${W}/acme/handbook/tree/main/${path}`;
    const blob = (path: string) => `${W}/acme/handbook/blob/main/${path}`;

    it("a template named notes.md is a directory document: its page on GitHub is its directory", () => {
      expect(isDirectory({ shape: "directory", path: "docs/notes.md" })).toBe(true);
      const sent = { root: "r", conn: "c", path: "docs/notes.md", shape: "directory", sent: true };
      expect(docOnGitHub(doc({ ...sent, state: "synced" }), all, W)).toEqual({ view: blob("docs/notes.md") });
      // GitHub moved it, and its status names the directory and a file in it: the directory, never the file.
      const moved = { ...sent, state: "held", reason: "changed-on-github" };
      expect(docOnGitHub(doc({ ...moved, there: ["docs/Manuals/notes.md", "docs/Manuals/notes.md/index.md"] }), all, W)).toEqual({ view: blob("docs/Manuals/notes.md") });
      // Its status naming only a file in it, as in the pass that sees a move on both sides: the mapping's folder, never that file.
      expect(docOnGitHub(doc({ ...moved, there: ["docs/Manuals/notes.md/index.md"] }), all, W)).toEqual({ view: tree("docs") });
      // A one-file document GitHub moved, its status naming only a file in that name: the file, which is the page.
      expect(docOnGitHub(doc({ ...moved, shape: "file", there: ["docs/Manuals/notes.md/index.md"] }), all, W)).toEqual({ view: blob("docs/Manuals/notes.md/index.md") });
    });

    it("a status written before shape keeps today's reading", () => {
      // By its path's name: a page where it ends like one, a directory where it doesn't.
      expect(isDirectory({ path: "docs/notes.md" })).toBe(false);
      expect(isDirectory({ path: "docs/deck" })).toBe(true);
      expect(docOnGitHub(doc({ root: "r", conn: "c", state: "synced", path: "docs/deck", sent: true }), all, W)).toEqual({ view: blob("docs/deck") });
      const moved = { root: "r", conn: "c", state: "held", reason: "changed-on-github", path: "docs/notes.md", sent: true, there: ["docs/Manuals/notes.md/index.md"] };
      expect(docOnGitHub(doc(moved), all, W)?.view).toBe(blob("docs/Manuals/notes.md/index.md"));
    });
  });

  describe("a move Bikeshed didn't follow, whatever held it", () => {
    const blob = (path: string) => `${W}/acme/handbook/blob/main/${path}`;
    const held = (reason: string, o: object = {}) => doc({ root: "r", conn: "c", state: "held", reason, path: "docs/Plans/Q1 plans/a.md", sent: true, detail: ["docs/Archive/a.md"], there: ["docs/Archive/a.md"], ...o });

    it("a move refused expired, no-access or folder-paused carries there naming GitHub's place, and the document's Open on GitHub goes there", () => {
      for (const reason of ["expired", "no-access", "folder-paused", "move-refused-on-github", "link-on-github"]) {
        expect(docOnGitHub(held(reason), all, W), reason).toEqual({ view: blob("docs/Archive/a.md") });
      }
      // A directory document: its directory, never a file in it.
      const deck = held("expired", { path: "docs/deck", shape: "directory", there: ["docs/Archive/deck", "docs/Archive/deck/index.md"] });
      expect(docOnGitHub(deck, all, W)).toEqual({ view: blob("docs/Archive/deck") });
    });

    it("a folder a refused move emptied on GitHub shows no Open on GitHub", () => {
      const docs = [held("expired").sync, held("no-access").sync, held("folder-paused").sync].map((sync) => ({ sync })) as Parameters<typeof folderOnGitHub>[2];
      expect(folderOnGitHub(leaf, all, docs, W)).toBeNull();
      expect(folderOnGitHub(mid, all, docs, W)).toBeNull();
      // The folder GitHub moved them into, beneath the root, holds them.
      expect(folderOnGitHub(root, all, docs, W)?.href).toBe(`${W}/acme/handbook/tree/main/docs`);
    });
  });
});
