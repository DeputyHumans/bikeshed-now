// SPDX-License-Identifier: Apache-2.0
// Reading the branch: its head, each mapping's own part of its tree, read one segment at a time, and what GitHub's compare says (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { fakeGithub } = require("./github-fake.js");
const { setTransport, installationApi, GithubError } = require("../lib/lib/github/client.js");
const { useWorldEnv, world, REPO, gitSha } = require("./github-world.js");

/** Required when a test runs, so a missing module fails the tests that use it and not the whole file. */
const branch = () => require("../lib/lib/github/branch.js");

useWorldEnv();

const HEAD = "c".repeat(40);
const ROOT = "f".repeat(40);
const blob = (path, extra = {}) => ({ path, mode: "100644", type: "blob", sha: gitSha(path), ...extra });

/** A repository whose branch holds `entries`, read as the App. */
function repo(entries, extra = {}) {
  const gh = fakeGithub({
    installations: [{ id: 7, account: { login: "ana-gh" } }],
    repos: { 7: [REPO()] },
    branches: { 101: { main: { sha: HEAD, tree: ROOT } } },
    trees: { [`101:${ROOT}`]: { tree: entries, ...extra } },
  });
  setTransport(gh.transport);
  const api = installationApi(7, 101);
  return {
    gh,
    api,
    /** Every tree GitHub was asked for, in order. */
    trees: () => gh.requests.filter((r) => r.path.includes("/git/trees/")).map((r) => r.path),
    /** The sha a directory's listing names, as GitHub gives it in its parent's. */
    async dirSha(path) {
      const all = (await api.get(`/repositories/101/git/trees/${ROOT}?recursive=1`)).tree;
      gh.requests.length = 0;
      return all.find((e) => e.path === path && e.type === "tree").sha;
    },
  };
}

const viewOf = (v) => ({ folder: v.folder, entries: Object.fromEntries(v.entries) });
const at = (path) => ({ sha: gitSha(path), mode: "100644", type: "blob" });

test("each mapping reads only beneath its path: one segment at a time, then its own subtree whole, however large the rest", async () => {
  const many = Array.from({ length: 10_000 }, (_, i) => blob(`vendor/pkg-${String(i).padStart(5, "0")}/index.js`));
  // GitHub would cut a listing of the whole branch short: a read of it would be seen.
  const r = repo([...many, blob("README.md"), blob("docs/c.md"), blob("docs/a/one.md"), blob("docs/a/img/x.png"), blob("docs/b/two.md")], { truncated: [""] });
  const docs = await r.dirSha("docs");
  const [a, b] = [await r.dirSha("docs/a"), await r.dirSha("docs/b")];
  const views = await branch().readMappingTrees(r.api, 101, ROOT, ["docs/a", "docs/b"]);
  assert.deepEqual(r.trees(), [
    `/repositories/101/git/trees/${ROOT}`,
    `/repositories/101/git/trees/${docs}`,
    `/repositories/101/git/trees/${a}?recursive=1`,
    `/repositories/101/git/trees/${b}?recursive=1`,
  ], "the root and docs once each, shared by both mappings, and only their own subtrees whole");
  assert.deepEqual([...views.keys()], ["docs/a", "docs/b"]);
  assert.deepEqual(viewOf(views.get("docs/a")), { folder: true, entries: { "docs/a/img/x.png": at("docs/a/img/x.png"), "docs/a/one.md": at("docs/a/one.md") } });
  assert.deepEqual(viewOf(views.get("docs/b")), { folder: true, entries: { "docs/b/two.md": at("docs/b/two.md") } });
  const seen = [...views.values()].flatMap((v) => [...v.entries.keys()]);
  for (const outside of ["README.md", "docs/c.md", "vendor/pkg-00000/index.js"]) assert.ok(!seen.includes(outside), `${outside} is outside every mapping`);
});

test("a mapping whose parent holds nothing but it reads its own files at their own paths, each directory by its own listing", async () => {
  const r = repo([blob("README.md"), blob("docs/handbook/logo.png"), blob("docs/handbook/welcome.html")]);
  assert.notEqual(await r.dirSha("docs"), await r.dirSha("docs/handbook"), "a tree is named by what it holds, so a folder and its only folder differ, as in git");
  const views = await branch().readMappingTrees(r.api, 101, ROOT, ["docs/handbook"]);
  assert.deepEqual(viewOf(views.get("docs/handbook")), {
    folder: true,
    entries: { "docs/handbook/logo.png": at("docs/handbook/logo.png"), "docs/handbook/welcome.html": at("docs/handbook/welcome.html") },
  });
});

test("a mapping at the root reads the root tree whole, and keeps a link and a submodule at their paths with their modes", async () => {
  const r = repo([blob("README.md"), blob("docs/a.md"), blob("link", { mode: "120000" }), { path: "vendor/lib", mode: "160000", type: "commit", sha: "d".repeat(40) }]);
  const views = await branch().readMappingTrees(r.api, 101, ROOT, [""]);
  assert.deepEqual(r.trees(), [`/repositories/101/git/trees/${ROOT}?recursive=1`]);
  assert.deepEqual(viewOf(views.get("")), {
    folder: true,
    entries: {
      "README.md": at("README.md"),
      "docs/a.md": at("docs/a.md"),
      link: { sha: gitSha("link"), mode: "120000", type: "blob" },
      "vendor/lib": { sha: "d".repeat(40), mode: "160000", type: "commit" },
    },
  });
});

test("a file or a submodule where a mapping's folder should be ends the walk and stands in the way; a path that isn't there is no folder and holds nothing", async () => {
  const r = repo([blob("docs"), { path: "vendor/lib", mode: "160000", type: "commit", sha: "d".repeat(40) }, blob("notes/a.md")]);
  const views = await branch().readMappingTrees(r.api, 101, ROOT, ["docs", "docs/deeper", "vendor/lib/x", "missing/here"]);
  assert.deepEqual(viewOf(views.get("docs")), { folder: false, entries: { docs: at("docs") } });
  assert.deepEqual(viewOf(views.get("docs/deeper")), { folder: false, entries: { docs: at("docs") } }, "the file above it, at its own path");
  assert.deepEqual(viewOf(views.get("vendor/lib/x")), { folder: false, entries: { "vendor/lib": { sha: "d".repeat(40), mode: "160000", type: "commit" } } });
  assert.deepEqual(viewOf(views.get("missing/here")), { folder: false, entries: {} });
  assert.ok(r.trees().every((p) => !p.endsWith("?recursive=1")), "nothing read whole: no mapping is a folder");
});

test("a mapping's path is walked in every spelling a clone takes for it, and each directory it names read whole; nothing else beside is", async () => {
  const r = repo([
    blob("docs/a/one.md"), blob("docs/c.md"), blob("Docs/A/x.md"), blob("Docs/b.md"), blob("DOCS"), blob("Other/y.md"),
    blob("Cafe\u0301/menu.md"), blob("notes/z.md"),
  ]);
  const [other, docsB] = [await r.dirSha("Other"), await r.dirSha("Docs")];
  const views = await branch().readMappingTrees(r.api, 101, ROOT, ["docs/a", "caf\u00e9"]);
  assert.deepEqual(viewOf(views.get("docs/a")), {
    folder: true,
    entries: { "docs/a/one.md": at("docs/a/one.md"), "Docs/A/x.md": at("Docs/A/x.md"), DOCS: at("DOCS") },
  }, "its own folder, the twin of it under a twin of its parent, and a file where its parent should be; nothing else of either parent");
  assert.deepEqual(viewOf(views.get("caf\u00e9")), { folder: false, entries: { "Cafe\u0301/menu.md": at("Cafe\u0301/menu.md") } }, "an accent spelled the other way is the same name; the path as spelled is no folder");
  assert.ok(r.trees().some((p) => p.endsWith(docsB)), "the twin parent is walked");
  assert.ok(!r.trees().some((p) => p.includes(other)), "a folder by another name is never read");
});

test("a subtree GitHub truncates, or over the client's cap, pauses tree-too-large; a large tree elsewhere doesn't", async () => {
  const r = repo([blob("docs/a.md"), blob("notes/b.md")], { truncated: ["docs"] });
  const { Paused } = branch();
  await assert.rejects(branch().readMappingTrees(r.api, 101, ROOT, ["notes", "docs"]), (e) => e instanceof Paused && e.reason === "tree-too-large");
  const ok = await branch().readMappingTrees(r.api, 101, ROOT, ["notes"]);
  assert.deepEqual(viewOf(ok.get("notes")), { folder: true, entries: { "notes/b.md": at("notes/b.md") } });

  const capped = repo([blob("docs/a.md")]);
  const docs = await capped.dirSha("docs");
  capped.gh.state.fail[`/repositories/101/git/trees/${docs}`] = () => { throw Object.assign(new GithubError("GitHub's response is too large", 200, true), { tooLarge: true }); };
  await assert.rejects(branch().readMappingTrees(capped.api, 101, ROOT, ["docs"]), (e) => e instanceof Paused && e.reason === "tree-too-large");
});

test("a tree GitHub refuses for good pauses read-refused; one it can't answer now is thrown for a retry", async () => {
  const r = repo([blob("docs/a.md")]);
  const { Paused } = branch();
  r.gh.state.fail[`/repositories/101/git/trees/${ROOT}`] = { status: 403, body: JSON.stringify({ message: "Resource not accessible by integration" }) };
  await assert.rejects(branch().readMappingTrees(r.api, 101, ROOT, ["docs"]), (e) => e instanceof Paused && e.reason === "read-refused" && e.status === 403);
  r.gh.state.fail[`/repositories/101/git/trees/${ROOT}`] = 502;
  await assert.rejects(branch().readMappingTrees(r.api, 101, ROOT, ["docs"]), (e) => e instanceof GithubError && !e.permanent);
});

test("the head is the branch's commit and tree; a branch GitHub doesn't have is null; a lasting refusal pauses read-refused, a rate limit doesn't", async () => {
  const r = repo([blob("README.md")]);
  const { readHead, Paused } = branch();
  assert.deepEqual(await readHead(r.api, 101, "main"), { sha: HEAD, tree: ROOT });
  assert.deepEqual(r.gh.requests.filter((q) => q.path.includes("/branches/")).map((q) => q.path), ["/repositories/101/branches/main"]);
  assert.equal(await readHead(r.api, 101, "gone"), null);
  r.gh.deleteBranch(101, "main");
  assert.equal(await readHead(r.api, 101, "main"), null, "deleted on GitHub");
  r.gh.state.fail["/repositories/101/branches/main"] = { status: 403, body: JSON.stringify({ message: "Resource not accessible by integration" }) };
  await assert.rejects(readHead(r.api, 101, "main"), (e) => e instanceof Paused && e.reason === "read-refused" && e.status === 403);
  r.gh.state.fail["/repositories/101/branches/main"] = { status: 403, headers: { "x-ratelimit-remaining": "0", "x-ratelimit-reset": String(Math.floor(Date.now() / 1000) + 60) } };
  await assert.rejects(readHead(r.api, 101, "main"), (e) => e instanceof GithubError && !e.permanent, "GitHub's rate limit is waited out, never a pause");
});

test("how one commit stands to another is three answers: it descends, it doesn't, or GitHub can't say, which is never a no", async () => {
  const w = world();
  const api = installationApi(7, 101);
  const { descent, descendsFrom } = branch();
  const one = w.head().sha;
  w.push({ "docs/plan.md": "# Plan\n" });
  const two = w.head().sha;
  assert.deepEqual([await descent(api, 101, one, two), await descent(api, 101, two, two)], ["descends", "descends"], "ahead, and identical");
  assert.equal(await descent(api, 101, two, one), "not", "history that went back");
  assert.equal(await descent(api, 101, "0".repeat(40), two), "unknown", "a base GitHub doesn't know, a 404 for good");
  w.tap({ before: (req, path) => (path.includes("/compare/") ? { status: 200, headers: { "content-type": "application/json" }, body: JSON.stringify({ files: [] }) } : undefined) });
  assert.equal(await descent(api, 101, one, two), "unknown", "an answer that names no status");
  w.tap({ before: (req, path) => (path.includes("/compare/") ? { status: 200, headers: { "content-type": "application/json" }, body: JSON.stringify({ status: "behind" }) } : undefined) });
  assert.equal(await descent(api, 101, one, two), "not", "behind");
  w.tap({ before: (req, path) => (path.includes("/compare/") ? { status: 502, headers: {}, body: "" } : undefined) });
  await assert.rejects(descent(api, 101, one, two), (e) => e instanceof GithubError && !e.permanent, "a failure GitHub may recover from is thrown");
  w.tap({});
  // descendsFrom keeps its yes or no: GitHub unable to say is a no there, as its callers read it.
  assert.deepEqual([await descendsFrom(api, 101, one, two), await descendsFrom(api, 101, two, one), await descendsFrom(api, 101, "0".repeat(40), two)], [true, false, false]);
});

test("compare is usable only ahead or identical with fewer than 300 files, and names GitHub's renames and every path it lists", async () => {
  const w = world();
  const api = installationApi(7, 101);
  const { compareCommits } = branch();
  const base = w.head().sha;
  assert.deepEqual(await compareCommits(api, 101, base, base), { usable: true, renames: [], paths: [] });
  w.push({ "docs/plan.md": "# Plan\n", "docs/old.md": "# Old\n" });
  const one = w.head().sha;
  w.push({ "docs/old.md": null, "docs/new.md": "# Old, renamed\n", "docs/plan.md": "# Plan, edited\n" }, { renames: { "docs/old.md": "docs/new.md" } });
  const two = w.head().sha;
  assert.deepEqual(await compareCommits(api, 101, one, two), { usable: true, renames: [["docs/old.md", "docs/new.md"]], paths: ["docs/new.md", "docs/old.md", "docs/plan.md"] }, "both sides of a rename, and an edit");
  assert.ok(w.asked("GET", `/repositories/101/compare/${one}...${two}`).length === 1);
  assert.deepEqual(await compareCommits(api, 101, two, one), { usable: false, renames: [], paths: [] }, "history that went back is not ahead");
  assert.deepEqual(await compareCommits(api, 101, "0".repeat(40), two), { usable: false, renames: [], paths: [] }, "a base GitHub no longer knows");

  const files = (n, tag) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`bulk/${tag}-${String(i).padStart(3, "0")}.md`, `${tag} ${i}\n`]));
  w.push(files(299, "a"));
  assert.equal((await compareCommits(api, 101, two, w.head().sha)).usable, true, "299 files");
  const three = w.head().sha;
  w.push(files(300, "b"));
  assert.deepEqual(await compareCommits(api, 101, three, w.head().sha), { usable: false, renames: [], paths: [] }, "300 files may be GitHub's cap, so some may be missing");
});
