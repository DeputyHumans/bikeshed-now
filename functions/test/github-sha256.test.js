// SPDX-License-Identifier: Apache-2.0
// A SHA-256 repository syncs as a SHA-1 one does: its format learned and kept, every name in it, and nothing sent twice (SPEC §27).

// The world and the fake read the format when they load, so it is set before either is.
process.env.BIKESHED_TEST_GIT_FORMAT = "sha256";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { useWorldEnv, world, md, gitSha, sha256, README, BASE } = require("./github-world.js");

useWorldEnv();

/** Git's SHA-1 name for the bytes, which a SHA-256 repository never uses. */
const sha1Of = (s) => createHash("sha1").update(`blob ${Buffer.byteLength(s)}\0`).update(s).digest("hex");

test("the world under test is a SHA-256 repository: its head and every blob are named in 64 hex characters", () => {
  const w = world();
  assert.equal(BASE.length, 64);
  assert.equal(w.head().sha.length, 64);
  assert.equal(gitSha(README), createHash("sha256").update(`blob ${Buffer.byteLength(README)}\0`).update(README).digest("hex"));
});

test("a connection that doesn't say its format learns it from the head, keeps it, and sends each file under its SHA-256 name once", async () => {
  const w = world();
  delete w.conn().objectFormat;
  w.publish("welcome", "hb", { title: "Welcome", ...md("# Welcome\n") });
  assert.deepEqual(await w.pass(), { outcome: "done", loops: 1 });
  assert.equal(w.conn().objectFormat, "sha256", "kept on the connection");
  assert.equal(w.files()["docs/welcome.md"], "# Welcome\n");
  assert.deepEqual(w.item("welcome").paths, { "docs/welcome.md": gitSha("# Welcome\n") });
  assert.deepEqual(w.item("welcome").gitOf, { [sha256("# Welcome\n")]: { gitSha: gitSha("# Welcome\n"), text: true } });
  assert.equal(w.doc("welcome").sync.state, "synced");
  // Nothing goes again: what Bikeshed holds is what GitHub has, by its SHA-256 name.
  const commits = w.commits().length;
  await w.kick();
  assert.equal(w.commits().length, commits, "no second commit");
});

test("GitHub's edit in a SHA-256 repository comes in, its bytes checked against their SHA-256 name, and goes nowhere back", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  const commits = w.commits().length;
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  await w.pass();
  assert.equal(w.doc("plan").currentVersion, "v2", "a version from GitHub");
  assert.equal(w.doc("plan").sync.state, "synced", "not held unreadable");
  assert.deepEqual(w.item("plan").paths, { "docs/plan.md": gitSha("# Plan, edited on GitHub\n") });
  assert.equal(w.commits().length, commits + 1, "GitHub's commit alone: nothing echoed back");
});

test("a SHA-1 name an earlier pass kept for a file is worked out again in SHA-256, so the file isn't sent again for nothing", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  const commits = w.commits().length;
  // As a build before SHA-256 was known kept it: the SHA-1 name of the same bytes.
  w.item("plan").gitOf = { [sha256("# Plan\n")]: { gitSha: sha1Of("# Plan\n"), text: true } };
  await w.kick();
  assert.equal(w.commits().length, commits, "the same bytes, so no commit");
  assert.equal(w.doc("plan").sync.state, "synced");
});

test("a conflict in a SHA-256 repository opens its pull request with the working copy under SHA-256 names", async () => {
  const w = world();
  w.publish("deck", "hb", { title: "Deck", ...md("# Deck\n") });
  await w.pass();
  w.push({ "docs/deck.md": "# Deck, edited on GitHub\n" });
  w.publish("deck", "hb", { title: "Deck", ...md("# Deck, second\n") });
  await w.pass();
  assert.equal(w.doc("deck").sync.state, "conflict");
  const pr = w.item("deck").pr;
  assert.equal(pr.head.length, 64, "the branch's commit is a SHA-256 one");
  assert.deepEqual(pr.paths, { "docs/deck.md": gitSha("# Deck, second\n") });
  assert.equal(w.files()["docs/deck.md"], "# Deck, edited on GitHub\n", "the connected branch keeps GitHub's");
});

test("a draft against GitHub's edit in a SHA-256 repository goes in a pull request named in SHA-256, laid over the version", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  // A saved draft of the current version, as the editor keeps one.
  const storagePrefix = "docs/plan/drafts/d1";
  w.bucket.objects.set(`${storagePrefix}/index.md`, Buffer.from("# Plan, a draft\n"));
  w.bucket.objects.set(`${storagePrefix}/index.html`, Buffer.from("<p># Plan, a draft</p>"));
  w.doc("plan").draft = { baseVersion: w.doc("plan").currentVersion, storagePrefix, entry: "index.html", sourceEntry: "index.md", bytes: 16, updatedByEmail: "ana@example.com" };
  w.clock += 60_000;
  await w.pass();
  const pr = w.item("plan").pr;
  assert.deepEqual(pr.paths, { "docs/plan.md": gitSha("# Plan, a draft\n") }, "the draft's page, by its SHA-256 name");
  assert.deepEqual(pr.carried, { version: "v1", draft: storagePrefix });
  assert.equal(w.doc("plan").sync.state, "conflict");
});
