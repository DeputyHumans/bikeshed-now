// SPDX-License-Identifier: Apache-2.0
// The Git Data API through the client and the fake: blobs, trees, commits and a ref that moves only forward (SPEC §27).

const { test, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { fakeGithub } = require("./github-fake.js");
const gh = require("../lib/lib/github/client.js");
const { gitBlobSha } = require("../lib/lib/github/gitsha.js");

const R = "/repos/acme/docs";
let fake;
let api;
beforeEach(() => {
  fake = fakeGithub({
    installations: [{ id: 7, account: { login: "acme" } }],
    repos: { 7: [{ id: 99, full_name: "acme/docs", private: true, default_branch: "main", permissions: { push: true } }] },
    branches: { 99: { main: { sha: "c0", tree: "t0" } } },
    trees: { "99:t0": { tree: [{ path: "a.md", type: "blob", mode: "100644", sha: gitBlobSha(Buffer.from("old a\n")) }, { path: "dir/b.md", type: "blob", mode: "100644", sha: gitBlobSha(Buffer.from("old b\n")) }] } },
    commits: { "99:c0": { message: "initial", tree: "t0", parents: [] } },
  });
  gh.setTransport(fake.transport);
  api = gh.userApi("ghu_test");
});
const head = async () => (await api.get(`${R}/branches/main`)).commit;
const entry = (over) => ({ mode: "100644", type: "blob", ...over });

async function commit(tree, message = "m") {
  const h = await head();
  const t = await api.post(`${R}/git/trees`, { base_tree: h.commit.tree.sha, tree });
  const c = await api.post(`${R}/git/commits`, { message, tree: t.sha, parents: [h.sha] });
  return { h, t, c };
}

test("a blob is named by git's formula, whichever encoding it comes in", async () => {
  const a = await api.post(`${R}/git/blobs`, { content: "hello\n", encoding: "utf-8" });
  assert.equal(a.sha, "ce013625030ba8dba906f756967f9e9ca394464a");
  const b = await api.post(`${R}/git/blobs`, { content: Buffer.from([0, 1, 2, 0xff, 0, 0xfe]).toString("base64"), encoding: "base64" });
  assert.equal(b.sha, "fa4b76aff4afc799de394af8d2c9a38a935b7341");
  const bad = await api.post(`${R}/git/blobs`, { content: "x", encoding: "latin1" }).catch((e) => e);
  assert.equal(bad.status, 422);
});

test("a round trip: build a tree on the head, commit, move the ref, and read it all back", async () => {
  const { c } = await commit([
    entry({ path: "a.md", content: "new a\n" }),
    entry({ path: "c/d.md", content: "d\n" }),
    entry({ path: "dir/b.md", sha: null }),
  ], "docs: change things");
  const moved = await api.patch(`${R}/git/refs/heads/main`, { sha: c.sha, force: false });
  assert.equal(moved.object.sha, c.sha);
  const h = await head();
  assert.equal(h.sha, c.sha);
  const listing = await api.get(`${R}/git/trees/${h.commit.tree.sha}?recursive=1`);
  const byPath = Object.fromEntries(listing.tree.map((e) => [e.path, e.sha]));
  assert.deepEqual(byPath, {
    "a.md": gitBlobSha(Buffer.from("new a\n")),
    "c/d.md": gitBlobSha(Buffer.from("d\n")),
  });
  const log = await api.get(`${R}/commits?sha=main&per_page=30`);
  assert.deepEqual(log.map((x) => x.commit.message), ["docs: change things", "initial"]);
});

test("a tree entry may name a blob made beforehand by its sha", async () => {
  const blob = await api.post(`${R}/git/blobs`, { content: Buffer.from([0, 255]).toString("base64"), encoding: "base64" });
  const { c } = await commit([entry({ path: "x.bin", sha: blob.sha })]);
  await api.patch(`${R}/git/refs/heads/main`, { sha: c.sha, force: false });
  const h = await head();
  const listing = await api.get(`${R}/git/trees/${h.commit.tree.sha}?recursive=1`);
  assert.equal(listing.tree.find((e) => e.path === "x.bin").sha, blob.sha);
  const unknown = await api.post(`${R}/git/trees`, { base_tree: "t0", tree: [entry({ path: "y", sha: "f".repeat(40) })] }).catch((e) => e);
  assert.equal(unknown.status, 422);
});

test("a tree refuses deleting a path that does not exist, and both a sha and content, with 422", async () => {
  const gone = await api.post(`${R}/git/trees`, { base_tree: "t0", tree: [entry({ path: "nope.md", sha: null })] }).catch((e) => e);
  assert.deepEqual([gone.status, gone.permanent], [422, true]);
  const both = await api.post(`${R}/git/trees`, { base_tree: "t0", tree: [entry({ path: "a.md", sha: gitBlobSha(Buffer.from("old a\n")), content: "x" })] }).catch((e) => e);
  assert.equal(both.status, 422);
  const noBase = await api.post(`${R}/git/trees`, { base_tree: "nope", tree: [entry({ path: "a.md", content: "x" })] }).catch((e) => e);
  assert.equal(noBase.status, 422);
});

test("without a base_tree a tree holds only what it names", async () => {
  const t = await api.post(`${R}/git/trees`, { tree: [entry({ path: "only.md", content: "o" })] });
  const { c } = { c: await api.post(`${R}/git/commits`, { message: "m", tree: t.sha, parents: [(await head()).sha] }) };
  await api.patch(`${R}/git/refs/heads/main`, { sha: c.sha, force: false });
  const listing = await api.get(`${R}/git/trees/${t.sha}?recursive=1`);
  assert.deepEqual(listing.tree.map((e) => e.path), ["only.md"]);
});

test("a commit records whether an author or committer was sent", async () => {
  const t = await api.post(`${R}/git/trees`, { base_tree: "t0", tree: [entry({ path: "a.md", content: "z" })] });
  await api.post(`${R}/git/commits`, { message: "plain", tree: t.sha, parents: ["c0"] });
  await api.post(`${R}/git/commits`, { message: "with author", tree: t.sha, parents: ["c0"], author: { name: "n", email: "e@example.com" } });
  const made = Object.values(fake.state.commits).filter((c) => c.message !== "initial");
  assert.deepEqual(made.map((c) => [c.message, c.authorSent, c.committerSent]), [["plain", false, false], ["with author", true, false]]);
});

test("moving the ref to a commit that does not descend from the head is 422, and the head stays", async () => {
  const first = await commit([entry({ path: "a.md", content: "1" })], "first");
  const sibling = await commit([entry({ path: "a.md", content: "2" })], "sibling");
  await api.patch(`${R}/git/refs/heads/main`, { sha: first.c.sha, force: false });
  const e = await api.patch(`${R}/git/refs/heads/main`, { sha: sibling.c.sha, force: false }).catch((x) => x);
  assert.deepEqual([e.status, e.permanent], [422, true]);
  assert.equal((await head()).sha, first.c.sha);
  const missing = await api.patch(`${R}/git/refs/heads/main`, { sha: "e".repeat(40), force: false }).catch((x) => x);
  assert.equal(missing.status, 422);
  const nobranch = await api.patch(`${R}/git/refs/heads/nope`, { sha: first.c.sha, force: false }).catch((x) => x);
  assert.equal(nobranch.status, 404);
});

test("a protected branch refuses the move with 422 and an arbitrary message, and the head stays", async () => {
  fake.state.protected = { 99: { main: "Changes must be made through a pull request." } };
  const { c } = await commit([entry({ path: "a.md", content: "p" })]);
  const e = await api.patch(`${R}/git/refs/heads/main`, { sha: c.sha, force: false }).catch((x) => x);
  assert.deepEqual([e.status, e.permanent], [422, true]);
  assert.match(e.message, /pull request/);
  assert.equal((await head()).sha, "c0");
  delete fake.state.protected;
  await api.patch(`${R}/git/refs/heads/main`, { sha: c.sha, force: false });
  assert.equal((await head()).sha, c.sha);
});

test("the commit list is newest first, honours per_page, and ends in seeded history", async () => {
  fake.state.history = { 99: { main: ["fix: older", "feat: oldest"] } };
  const one = await commit([entry({ path: "a.md", content: "1" })], "one");
  await api.patch(`${R}/git/refs/heads/main`, { sha: one.c.sha, force: false });
  const two = await commit([entry({ path: "a.md", content: "2" })], "two");
  await api.patch(`${R}/git/refs/heads/main`, { sha: two.c.sha, force: false });
  const all = await api.get(`${R}/commits?sha=main&per_page=30`);
  assert.deepEqual(all.map((x) => x.commit.message), ["two", "one", "initial", "fix: older", "feat: oldest"]);
  const some = await api.get(`${R}/commits?sha=main&per_page=2`);
  assert.deepEqual(some.map((x) => x.commit.message), ["two", "one"]);
  const none = await api.get(`${R}/commits?sha=nope&per_page=2`).catch((x) => x);
  assert.equal(none.status, 404);
});

test("the writes are served by repository id as well as by name", async () => {
  const blob = await api.post("/repositories/99/git/blobs", { content: "q", encoding: "utf-8" });
  assert.equal(blob.sha, gitBlobSha(Buffer.from("q")));
  assert.equal(crypto.createHash("sha1").update("blob 1\0q").digest("hex"), blob.sha);
});
