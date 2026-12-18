// SPDX-License-Identifier: Apache-2.0
// Ingest, in the pass: what GitHub changed in documents both sides have comes home through Bikeshed's own write paths, as the folder's owner on channel github (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createHash, randomBytes } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { Timestamp } = require("firebase-admin/firestore");
const { useWorldEnv, world, md, html, gitSha, sha256, GIT, C, CONN, MIN, at, IN, folder, owned, account } = require("./github-world.js");
const { setTransport } = require("../lib/lib/github/client.js");
const { UNREADABLE_KEPT, rememberUnreadable, skipsUnreadable } = require("../lib/lib/github/ingest.js");
const { MAX_FILE_BYTES } = require("../lib/lib/github/laidout.js");
const { HARD_STOP_MS } = require("../lib/lib/github/send.js");
const { MAX_BUNDLE_BYTES } = require("../lib/config.js");

useWorldEnv();

const MiB = 1024 * 1024;
/**
 * A file a MiB inside the most Bikeshed syncs: every scenario here that needs a large file both sides sync is sized from it, and
 * every count and clock from the budget it exercises, so a change of the cap moves them all.
 */
const FILM = MAX_FILE_BYTES - MiB;
/** How long ingest gives a read of `bytes` as GitHub lists them: 10 s, and a second a megabyte begun, at most 240 s. */
const readMs = (bytes) => Math.min(240_000, 10_000 + Math.ceil(bytes / 1_000_000) * 1000);
/** What a pass is started with to have `leftMs` before its hard stop on the world's clock, and, given `aheadMs`, its deadline that far ahead. */
const leaving = (w, leftMs, aheadMs) => ({ startedAt: w.clock + leftMs - HARD_STOP_MS, ...(aheadMs === undefined ? {} : { deadlineMs: HARD_STOP_MS - leftMs + aheadMs }) });

const stateOf = (w, id) => {
  const s = w.doc(id).sync ?? {};
  return [s.state, s.reason, s.path];
};
const versionOf = (w, id, v) => w.store.get(`docs/${id}/versions/${v}`);
/** A version's file as it was stored, as text. */
const textOf = (w, id, v, rel) => {
  const ver = versionOf(w, id, v);
  const i = ver.files.indexOf(rel);
  return i === -1 ? undefined : w.bucket.objects.get(`docs/${id}/blobs/${ver.hashes[i]}`)?.toString("utf8");
};
/** Every write the pass asked GitHub for. */
const gitWrites = (w) => w.gh.requests.filter((r) => r.method !== "GET" && r.path.includes("/git/")).map((r) => `${r.method} ${r.path}`);
/** A draft of the current version as the editor saves one, its page and rendering stored under its own prefix. */
const draftOf = (w, id, prefix, markdown) => {
  w.bucket.objects.set(`${prefix}/index.md`, Buffer.from(markdown));
  w.bucket.objects.set(`${prefix}/index.html`, Buffer.from(`<p>${markdown}</p>`));
  return { baseVersion: w.doc(id).currentVersion, entry: "index.html", sourceEntry: "index.md", storagePrefix: prefix };
};
const eventsOf = (w, id) => [...w.store.entries()].filter(([k]) => k.startsWith(`docs/${id}/events/`)).map(([, v]) => v);
/** Everything Bikeshed holds but the kicks and the connection, which a pass's lease moves. */
const snapshot = (w) => JSON.stringify([...w.store.entries()].filter(([p]) => !p.startsWith("githubKicks/") && p !== CONN).sort());
/** Shaped like a token, made here and now, so nothing token-shaped is ever committed. */
const token = () => ["gh", "p_", randomBytes(18).toString("hex")].join("");
const folders = (w, name) => [...w.store.entries()].filter(([k, v]) => /^folders\/[^/]+$/.test(k) && v.name === name).map(([k, v]) => ({ id: k.slice("folders/".length), ...v }));

/** A design system, Acme, published into Ana's folder as a publish stores one: its DESIGN.md compiled whole. Answers its DESIGN.md. */
async function publishAcme(w, id = "d") {
  const { compileUpload } = require("../lib/lib/design/bundle.js");
  const { extractBundle } = require("../lib/lib/bundle.js");
  const acme = readFileSync(join(__dirname, "fixtures", "design", "acme", "DESIGN.md"), "utf8");
  const c = await compileUpload(extractBundle(Buffer.from(acme), "DESIGN.md", 1e7), "Acme");
  const files = Object.fromEntries(c.files.map((f) => [f.rel, f.data]));
  w.publish(id, "hb", { title: "Acme", kind: "design", files, format: c.format, entry: c.entry, sourceEntry: c.sourceEntry, extra: { design: c.design } });
  return acme;
}

/** Ana's folder holding `plan`, sent once. */
async function sentPlan(text = "# Plan\n") {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md(text) });
  w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  await w.pass();
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/plan.md"]);
  w.clock += MIN;
  w.gh.requests.length = 0;
  return w;
}

// --- An edit --------------------------------------------------------------------------

test("an edit on GitHub becomes the next version, by the owner on channel github, with GitHub's exact bytes", async () => {
  const w = await sentPlan();
  w.store.get("docs/plan").trusted = true;
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  const commits = w.commits().length;
  const head = w.head().sha;
  w.store.get(CONN).lastPush = { login: "dana-gh", after: head, at };
  w.gh.requests.length = 0;
  await w.pass();
  assert.equal(w.doc("plan").currentVersion, "v2");
  const v2 = versionOf(w, "plan", "v2");
  assert.deepEqual(v2.publishedBy, { uid: "u-ana", email: "ana@example.com", channel: "github", tokenId: "github:hb", via: `GitHub, pushed by @dana-gh (${head.slice(0, 7)})` });
  assert.equal(v2.publishedByEmail, "ana@example.com");
  assert.deepEqual(v2.github, { commit: head, conn: C });
  assert.equal(textOf(w, "plan", "v2", "index.md"), "# Plan, edited on GitHub\n");
  assert.equal(w.doc("plan").trusted, false, "trust is withdrawn, as by any update");
  assert.deepEqual(gitWrites(w), [], "nothing goes back to GitHub");
  assert.equal(w.commits().length, commits);
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/plan.md"]);
  assert.equal(w.doc("other").currentVersion, "v1", "a document GitHub left alone gets nothing");

  // A head no push named is GitHub's alone.
  w.push({ "docs/plan.md": "# Plan, edited again\n" });
  w.clock += MIN;
  await w.pass();
  assert.equal(versionOf(w, "plan", "v3").publishedBy.via, `GitHub (${w.head().sha.slice(0, 7)})`);
});

const FIXTURES = [
  { name: "Markdown with CRLF", publish: (w) => w.publish("d", "hb", { title: "D", ...md("# D\r\n\r\nOne.\r\n") }), path: "docs/d.md", edit: "# D\r\n\r\nTwo.\r\n" },
  { name: "Markdown with a BOM", publish: (w) => w.publish("d", "hb", { title: "D", ...md("﻿# D\n\nOne.\n") }), path: "docs/d.md", edit: "﻿# D\n\nTwo.\n" },
  { name: "Markdown with no final newline", publish: (w) => w.publish("d", "hb", { title: "D", ...md("# D\n\nOne.") }), path: "docs/d.md", edit: "# D\n\nTwo." },
  {
    name: "HTML with a comment before <html>",
    publish: (w) => w.publish("d", "hb", { title: "D", ...html("<!-- Licence: MIT -->\n<!doctype html>\n<html><head><title>D</title></head><body><p>One</p></body></html>\n") }),
    path: "docs/d.html",
    edit: "<!-- Licence: MIT -->\n<!doctype html>\n<html><head><title>D</title></head><body><p>Two</p></body></html>\n",
  },
  {
    name: "a directory document",
    publish: (w) => w.publish("d", "hb", { title: "D", files: { "index.md": "# D\n\n![](img/logo.png)\n", "index.html": "<p>D</p>", "img/logo.png": "PNG one" }, format: "markdown", entry: "index.html", sourceEntry: "index.md" }),
    path: "docs/d/index.md",
    edit: "# D, edited\n\n![](img/logo.png)\n",
    also: { "docs/d/img/logo.png": "PNG two" },
  },
  {
    name: "a template",
    publish: (w) => w.publish("d", "hb", { title: "D", kind: "template", files: { "index.md": "# [Title]\n", "index.html": "<p>[Title]</p>", "AGENTS.md": "A template for notes.\n" }, format: "markdown", entry: "index.html", sourceEntry: "index.md" }),
    path: "docs/d/index.md",
    edit: "# [Title]\n\n[Body]\n",
  },
  {
    name: "a design",
    publish: (w) => publishAcme(w),
    path: "docs/acme/DESIGN.md",
    edit: (acme) => `${acme}\nOne more line of prose.\n`,
  },
];

for (const f of FIXTURES) {
  test(`after an import the next pass writes nothing to either side: ${f.name}`, async () => {
    const w = world();
    const was = await f.publish(w);
    await w.pass();
    assert.ok(Object.hasOwn(w.files(), f.path), `${f.path} was sent: ${Object.keys(w.files()).join(", ")}`);
    const edit = typeof f.edit === "function" ? f.edit(was) : f.edit;
    w.push({ [f.path]: edit, ...(f.also ?? {}) });
    w.clock += MIN;
    await w.pass();
    assert.equal(w.doc("d").currentVersion, "v2", "GitHub's change came in");
    assert.deepEqual(stateOf(w, "d")[0], "synced");
    assert.equal(w.files()[f.path], edit, "GitHub keeps its bytes");
    const head = w.head().sha;
    const before = snapshot(w);
    w.gh.requests.length = 0;
    w.clock += MIN;
    await w.pass();
    assert.equal(w.doc("d").currentVersion, "v2", "no new version");
    assert.deepEqual(gitWrites(w), [], "no write to GitHub");
    assert.equal(w.head().sha, head);
    assert.equal(snapshot(w), before, "nothing in Bikeshed changed");
    assert.deepEqual(stateOf(w, "d")[0], "synced");
  });
}

test("a directory document GitHub shrank to its page stays a directory, so nothing of it moves on GitHub", async () => {
  const w = world();
  w.publish("d", "hb", { title: "D", files: { "index.md": "# D\n", "index.html": "<p>D</p>", "notes.txt": "one\n" }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  await w.pass();
  w.push({ "docs/d/notes.txt": null });
  w.clock += MIN;
  w.gh.requests.length = 0;
  await w.pass();
  assert.deepEqual(versionOf(w, "d", "v2").files.slice().sort(), ["index.html", "index.md"]);
  assert.deepEqual(gitWrites(w), [], "its page stays where it is");
  assert.deepEqual(Object.keys(w.files()).filter((p) => p.startsWith("docs/")), ["docs/d/index.md"]);
  assert.deepEqual(stateOf(w, "d"), ["synced", undefined, "docs/d"]);
});

test("the send records an import in the same pass", async () => {
  const w = world();
  w.publish("d", "hb", { title: "D", files: { "index.md": "# D\n", "index.html": "<p>D</p>", "notes.txt": "one\n", "old.txt": "old\n" }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  await w.pass();
  w.push({ "docs/d/index.md": "# D, edited\n", "docs/d/notes.txt": "two\n", "docs/d/old.txt": null, "docs/d/new.txt": "new\n" });
  w.clock += MIN;
  await w.pass();
  const rec = w.item("d");
  const github = Object.fromEntries(Object.entries(w.files()).filter(([p]) => p.startsWith("docs/d/")).map(([p, t]) => [p, gitSha(t)]));
  assert.deepEqual(rec.paths, github);
  assert.equal(rec.version, "v2");
  assert.equal(rec.commit, w.head().sha);
  assert.deepEqual(versionOf(w, "d", "v2").files.slice().sort(), ["index.html", "index.md", "new.txt", "notes.txt"], "the file GitHub removed is gone from the version");
});

// --- What holds a change --------------------------------------------------------------

test("someone in the editor holds editing, and the change comes in once they've left", async () => {
  const w = await sentPlan();
  w.rtdb = { status: { plan: { peers: { s1: { uid: "u-ana", email: "ana@example.com", mode: "edit" } } } }, editAccess: { plan: { "ana@example,com": true } } };
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  await w.pass();
  assert.equal(w.doc("plan").currentVersion, "v1", "nothing is lost under the editor");
  assert.deepEqual(stateOf(w, "plan"), ["held", "editing", "docs/plan.md"]);
  assert.deepEqual(w.doc("plan").sync.detail, ["docs/plan.md"]);
  assert.equal(w.item("plan").version, "v1", "what was agreed stays");
  assert.deepEqual(gitWrites(w), [], "and nothing is sent");
  w.rtdb = { status: {}, editAccess: {} };
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("plan").currentVersion, "v2");
  assert.equal(textOf(w, "plan", "v2", "index.md"), "# Plan, edited on GitHub\n");
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/plan.md"]);
});

test("a rename that came in while its edit waits for the editor keeps GitHub's place, and is never read as a deletion", async () => {
  const w = await sentPlan();
  w.rtdb = { status: { plan: { peers: { s1: { uid: "u-ana", email: "ana@example.com", mode: "edit" } } } }, editAccess: { plan: { "ana@example,com": true } } };
  w.push({ "docs/plan.md": null, "docs/roadmap.md": "# Roadmap\n" }, { renames: { "docs/plan.md": "docs/roadmap.md" } });
  await w.pass();
  assert.deepEqual([w.doc("plan").fileName, w.doc("plan").currentVersion], ["roadmap.md", "v1"], "a name is no edit, so it comes in; the edit waits");
  assert.deepEqual(stateOf(w, "plan").slice(0, 2), ["held", "editing"]);
  assert.equal(w.item("plan").moved, "docs/roadmap.md");
  // GitHub moves on, and its compare no longer names the rename.
  w.push({ "README.md": "# Notes, again\n" });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("plan").trashed, undefined, "never read as a deletion");
  assert.deepEqual(stateOf(w, "plan").slice(0, 2), ["held", "editing"]);
  w.rtdb = { status: {}, editAccess: {} };
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.doc("plan").fileName, w.doc("plan").currentVersion], ["roadmap.md", "v2"]);
  assert.equal(textOf(w, "plan", "v2", "index.md"), "# Roadmap\n");
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/roadmap.md"]);
  assert.equal(w.item("plan").moved, undefined, "its paths settled, so the place it waited at goes");
});

test("a pending suggestion holds suggestion", async () => {
  const w = await sentPlan();
  w.store.set("docs/plan/versions/v1/annotations/s1", { resolved: false, suggestion: { state: "pending" }, anchor: { exact: "Plan" } });
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  await w.pass();
  assert.equal(w.doc("plan").currentVersion, "v1");
  assert.deepEqual(stateOf(w, "plan"), ["held", "suggestion", "docs/plan.md"]);
  assert.deepEqual(w.doc("plan").sync.detail, ["docs/plan.md"]);
});

test("accepted suggestions hold accepted", async () => {
  // A saved draft is a change Bikeshed made, which the send holds changed-on-github; accepted suggestions are met when the draft
  // they went into is saved after the pass looked, as here, while GitHub's file is read.
  const w = await sentPlan();
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  const sha = gitSha("# Plan, edited on GitHub\n");
  w.tap({
    before: (req, path) => {
      if (path.endsWith(`/git/blobs/${sha}`) && !w.store.get("docs/plan").draft) {
        w.store.set("docs/plan/versions/v1/annotations/s1", { resolved: true, suggestion: { state: "accepted" }, anchor: { exact: "Plan" } });
        w.store.get("docs/plan").draft = { baseVersion: "v1", entry: "index.html", storagePrefix: "docs/plan/drafts/one" };
      }
    },
  });
  await w.pass();
  assert.equal(w.doc("plan").currentVersion, "v1");
  assert.deepEqual(stateOf(w, "plan"), ["held", "accepted", "docs/plan.md"]);
  assert.ok(w.doc("plan").draft, "the draft stays");
});

// What each way out of a Bikeshed gate does to GitHub's waiting change, which the gate's words say (app/src/workspace/sync.ts
// itemWords): only a pass brings it in, and none of these starts one (github-triggers.test.js), so it is the next pass's.

/** A document held for a pending suggestion, GitHub's edit waiting: the suggestion's record, to decide. */
async function heldForSuggestion() {
  const w = await sentPlan();
  w.store.set("docs/plan/versions/v1/annotations/s1", { resolved: false, suggestion: { state: "pending" }, anchor: { exact: "Plan" } });
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  await w.pass();
  assert.deepEqual(stateOf(w, "plan"), ["held", "suggestion", "docs/plan.md"]);
  w.clock += MIN;
  return { w, s1: w.store.get("docs/plan/versions/v1/annotations/s1") };
}

for (const decided of ["rejected", "withdrawn"]) {
  test(`a suggestion ${decided} lets GitHub's waiting change in at the next pass`, async () => {
    const { w, s1 } = await heldForSuggestion();
    Object.assign(s1, { resolved: true, suggestion: { state: decided } });
    await w.pass();
    assert.equal(w.doc("plan").currentVersion, "v2");
    assert.equal(textOf(w, "plan", "v2", "index.md"), "# Plan, edited on GitHub\n");
    assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/plan.md"]);
  });
}

test("a suggestion accepted saves a draft, so GitHub's waiting change stays out, a change on both sides that a pull request carries", async () => {
  const { w, s1 } = await heldForSuggestion();
  Object.assign(s1, { resolved: true, suggestion: { state: "accepted" } });
  w.store.get("docs/plan").draft = draftOf(w, "plan", "docs/plan/drafts/one", "# Plan, as suggested\n");
  const head = w.head().sha;
  await w.pass();
  assert.equal(w.doc("plan").currentVersion, "v1", "nothing over the draft");
  assert.deepEqual(stateOf(w, "plan").slice(0, 2), ["conflict", "changed-on-github"]);
  assert.equal(w.files()["docs/plan.md"], "# Plan, edited on GitHub\n", "and GitHub's change stays on GitHub");
  assert.equal(w.head().sha, head, "nothing written to the branch");
  assert.equal(w.item("plan").pr.number, 1, "the draft goes in a pull request (lib/github/pulls.ts)");
});

test("accepted suggestions' draft published is a newer version here, so GitHub's waiting change stays out, a change on both sides in a pull request", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  const sha = gitSha("# Plan, edited on GitHub\n");
  w.tap({
    before: (req, path) => {
      if (path.endsWith(`/git/blobs/${sha}`) && !w.store.get("docs/plan").draft && w.doc("plan").currentVersion === "v1") {
        w.store.set("docs/plan/versions/v1/annotations/s1", { resolved: true, suggestion: { state: "accepted" }, anchor: { exact: "Plan" } });
        w.store.get("docs/plan").draft = { baseVersion: "v1", entry: "index.html", storagePrefix: "docs/plan/drafts/one" };
      }
    },
  });
  await w.pass();
  assert.deepEqual(stateOf(w, "plan"), ["held", "accepted", "docs/plan.md"]);
  // The draft is published, as Save as new version does: a version, and the draft gone.
  delete w.store.get("docs/plan").draft;
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan, as accepted\n") });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("plan").currentVersion, "v2");
  assert.equal(textOf(w, "plan", "v2", "index.md"), "# Plan, as accepted\n", "Bikeshed's version, not GitHub's");
  assert.deepEqual(stateOf(w, "plan").slice(0, 2), ["conflict", "changed-on-github"]);
  assert.equal(w.files()["docs/plan.md"], "# Plan, edited on GitHub\n");
});

test("an editor closed with a draft left keeps GitHub's waiting change out, a change on both sides that a pull request carries", async () => {
  const w = await sentPlan();
  w.rtdb = { status: { plan: { peers: { s1: { uid: "u-ana", email: "ana@example.com", mode: "edit" } } } }, editAccess: { plan: { "ana@example,com": true } } };
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  await w.pass();
  assert.deepEqual(stateOf(w, "plan"), ["held", "editing", "docs/plan.md"]);
  w.rtdb = { status: {}, editAccess: {} };
  w.store.get("docs/plan").draft = draftOf(w, "plan", "docs/plan/drafts/one", "# Plan, edited here\n");
  const head = w.head().sha;
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("plan").currentVersion, "v1");
  assert.deepEqual(stateOf(w, "plan").slice(0, 2), ["conflict", "changed-on-github"]);
  assert.equal(w.files()["docs/plan.md"], "# Plan, edited on GitHub\n");
  assert.equal(w.head().sha, head, "nothing written to the branch");
});

test("an expired document holds expired", async () => {
  const w = await sentPlan();
  w.store.get("docs/plan").expiresAt = Timestamp.fromMillis(Date.now() - 60_000);
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  await w.pass();
  assert.equal(w.doc("plan").currentVersion, "v1");
  assert.deepEqual(stateOf(w, "plan"), ["held", "expired", "docs/plan.md"]);
  assert.deepEqual(w.doc("plan").sync.detail, ["docs/plan.md"]);
});

test("an owner who can't edit holds no-access", async () => {
  const w = world();
  // Ben's, in Ana's folder, and Ana not among its editors.
  w.publish("bens", "hb", { title: "Bens", ...md("# Ben's\n"), by: "ben" });
  await w.pass();
  w.push({ "docs/bens.md": "# Ben's, edited on GitHub\n" });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("bens").currentVersion, "v1");
  assert.deepEqual(stateOf(w, "bens"), ["held", "no-access", "docs/bens.md"]);
  assert.deepEqual(w.mapping("hb").attention, [{ docId: "bens", state: "held", reason: "no-access", path: "docs/bens.md", detail: ["docs/bens.md"] }]);
});

test("someone else's document takes a content edit from GitHub, as its folder's owner makes it", async () => {
  const w = world();
  w.publish("bens", "hb", { title: "Bens", ...md("# Ben's\n"), by: "ben" });
  const d = w.doc("bens");
  Object.assign(d, { editorMembers: [...d.editorMembers, "ana@example.com"], members: [...d.members, "ana@example.com"] });
  await w.pass();
  w.push({ "docs/bens.md": "# Ben's, edited on GitHub\n" });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("bens").currentVersion, "v2");
  assert.equal(versionOf(w, "bens", "v2").publishedBy.uid, "u-ana");
  assert.deepEqual(stateOf(w, "bens"), ["synced", undefined, "docs/bens.md"]);
});

test("a credential in GitHub's CLAUDE.md holds credential-on-github, and nothing of the change comes in", async () => {
  const w = world();
  w.publish("guide", "hb", { title: "Guide", files: { "index.md": "# Guide\n", "index.html": "<p>Guide</p>", "CLAUDE.md": "Be brief.\n" }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  await w.pass();
  const secret = token();
  w.push({ "docs/guide/index.md": "# Guide, edited\n", "docs/guide/CLAUDE.md": `Deploy with ${secret}\n` });
  w.clock += MIN;
  w.gh.requests.length = 0;
  await w.pass();
  assert.equal(w.doc("guide").currentVersion, "v1", "nothing of it came in, its page included");
  assert.deepEqual(stateOf(w, "guide"), ["held", "credential-on-github", "docs/guide"]);
  assert.deepEqual(w.doc("guide").sync.detail, ["docs/guide/CLAUDE.md"]);
  assert.ok(![...w.bucket.objects.values()].some((b) => b.toString("utf8").includes(secret)), "the credential was never stored");
  assert.deepEqual(gitWrites(w), []);
});

test("a 26 MB text file holds too-large-on-github", async () => {
  const w = world();
  w.publish("guide", "hb", { title: "Guide", files: { "index.md": "# Guide\n", "index.html": "<p>Guide</p>", "notes.txt": "short\n" }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  await w.pass();
  const big = "x".repeat(26 * 1024 * 1024);
  w.push({ "docs/guide/index.md": "# Guide, edited\n", "docs/guide/notes.txt": big });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("guide").currentVersion, "v1");
  assert.deepEqual(stateOf(w, "guide"), ["held", "too-large-on-github", "docs/guide"]);
  assert.deepEqual(w.doc("guide").sync.detail, ["docs/guide/notes.txt"]);
  assert.equal(w.asked("GET", `/git/blobs/${gitSha(big)}`).length, 0, "its size, as GitHub lists it, is enough: it is never read");
  // GitHub listing no size, the read stops at the cap all the same.
  for (const e of w.gh.state.trees[`101:${w.head().tree}`].tree) delete e.size;
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("guide").currentVersion, "v1");
  assert.deepEqual(stateOf(w, "guide"), ["held", "too-large-on-github", "docs/guide"]);
});

test("a file that isn't a picture, a film or a recording, over the most Bikeshed syncs though a version could hold it, holds too-large-on-github, by the size GitHub lists or the read's cap", async () => {
  const w = world();
  w.publish("guide", "hb", { title: "Guide", files: { "index.md": "# Guide\n", "index.html": "<p>Guide</p>", "data.csv": "a,b\n" }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  await w.pass();
  const size = MAX_FILE_BYTES + 2_000_000;
  assert.ok(size < MAX_BUNDLE_BYTES, `a version holds a file of ${size} bytes that isn't a picture, a film or a recording`);
  const big = Buffer.alloc(size, "a,b\n");
  w.push({ "docs/guide/index.md": "# Guide, edited\n", "docs/guide/data.csv": big });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("guide").currentVersion, "v1", "nothing of the change came in, its page included");
  assert.deepEqual(stateOf(w, "guide"), ["held", "too-large-on-github", "docs/guide"]);
  assert.deepEqual(w.doc("guide").sync.detail, ["docs/guide/data.csv"]);
  assert.equal(w.asked("GET", `/git/blobs/${gitSha(big)}`).length, 0, "its size, as GitHub lists it, is enough: it is never read");
  // GitHub listing no size, the read asks for no more than the most Bikeshed syncs, and stops there.
  for (const e of w.gh.state.trees[`101:${w.head().tree}`].tree) delete e.size;
  const caps = [];
  w.tap({ before: (req, path) => { if (req.method === "GET" && path.endsWith(`/git/blobs/${gitSha(big)}`)) caps.push(req.maxBytes); } });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(caps, [MAX_FILE_BYTES], "read once, capped at the most Bikeshed syncs");
  assert.equal(w.doc("guide").currentVersion, "v1");
  assert.deepEqual(stateOf(w, "guide"), ["held", "too-large-on-github", "docs/guide"]);
});

test("a file turned into an LFS pointer on GitHub holds lfs-on-github, and nothing of the change comes in", async () => {
  const w = world();
  w.publish("guide", "hb", { title: "Guide", files: { "index.md": "# Guide\n", "index.html": "<p>Guide</p>", "logo.png": "PNG bytes" }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  await w.pass();
  const pointer = "version https://git-lfs.github.com/spec/v1\noid sha256:4d7a214614ab2935c943f9e0ff69d22eadbb8f32b1258daaa5e2ca24d17e2393\nsize 12345\n";
  w.push({ "docs/guide/index.md": "# Guide, edited\n", "docs/guide/logo.png": pointer });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("guide").currentVersion, "v1");
  assert.deepEqual(stateOf(w, "guide"), ["held", "lfs-on-github", "docs/guide"]);
  assert.deepEqual(w.doc("guide").sync.detail, ["docs/guide/logo.png"]);
});

test("a DESIGN.md on GitHub that won't compile holds invalid-on-github naming it, nothing of it comes in, and the next pass tries again", async () => {
  const w = world();
  const acme = await publishAcme(w);
  await w.pass();
  const broken = "---\nname: [broken\n---\n\n## Overview\n";
  w.push({ "docs/acme/DESIGN.md": broken });
  w.clock += MIN;
  w.gh.requests.length = 0;
  await w.pass();
  assert.equal(w.doc("d").currentVersion, "v1", "nothing of it came in");
  assert.deepEqual(stateOf(w, "d"), ["held", "invalid-on-github", "docs/acme"]);
  assert.deepEqual(w.doc("d").sync.detail, ["docs/acme/DESIGN.md"]);
  assert.deepEqual(gitWrites(w), [], "and nothing is sent over it");
  // The next pass reads GitHub's file again, and is refused again.
  const asked = w.asked("GET", `/git/blobs/${gitSha(broken)}`).length;
  w.clock += MIN;
  await w.pass();
  assert.equal(w.asked("GET", `/git/blobs/${gitSha(broken)}`).length, asked + 1, "tried again");
  assert.deepEqual(stateOf(w, "d")[1], "invalid-on-github");
  // Put right on GitHub, it comes in.
  w.push({ "docs/acme/DESIGN.md": `${acme}\nOne more line of prose.\n` });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("d").currentVersion, "v2");
  assert.deepEqual(stateOf(w, "d"), ["synced", undefined, "docs/acme"]);
});

/** How long a blob or a compare GitHub couldn't give is not asked for again. */
const HOUR = 60 * MIN;
/** The SHA a GitHub path for a blob or a compare ends in: `<sha>`, or `<base>...<head>`. */
const lastOf = (path) => path.slice(path.lastIndexOf("/") + 1);
/** A document holding a picture beside its Markdown, as a publish stores one. */
const withPicture = (title) => ({ title, files: { "index.md": `# ${title}\n`, "index.html": "<p>x</p>", "a.png": Buffer.from([1, 2, 3]) }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });

/** A blob read answered as a timeout is, every time: the client's own error for it. */
const timesOut = () => {
  const e = new Error("The operation was aborted due to timeout");
  e.name = "TimeoutError";
  throw e;
};

test("a file GitHub can't serve in time holds its document unreadable-on-github and never stops the rest of the connection (ruling R86)", async () => {
  const w = world({ maps: ["hb", "ben"] });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  w.publish("bn", "ben-notes", { title: "bn", by: "ben", ...md("# Ben 1\n") });
  await w.pass();
  w.clock += MIN;
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  w.publish("bn", "ben-notes", { by: "ben", ...md("# Ben 2\n") });
  let reads = 0;
  w.tap({ before: (req, path) => (req.method === "GET" && path.includes("/git/blobs/") ? (reads++, timesOut()) : undefined) });
  const { outcome } = await w.pass();
  assert.equal(outcome, "done", "the pass ends as any does");
  assert.equal(reads, 3, "asked three times");
  const twoSeconds = w.slept.indexOf(2000);
  assert.ok(twoSeconds > 0 && w.slept[twoSeconds - 1] === 1000, `a second, then two, apart: ${w.slept}`);
  assert.equal(w.files()["ben/bn.md"], "# Ben 2\n", "Ben's new version still went");
  assert.deepEqual(stateOf(w, "plan"), ["held", "unreadable-on-github", "docs/plan.md"]);
  assert.deepEqual(w.doc("plan").sync.detail, ["docs/plan.md"]);
  assert.equal(w.doc("plan").currentVersion, "v1");
  assert.equal(w.conn().state, "active");
  // GitHub serves it again: the first pass once the hour it is remembered for is over takes it.
  setTransport(w.gh.transport);
  w.clock += HOUR;
  await w.pass();
  assert.equal(w.doc("plan").currentVersion, "v2");
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/plan.md"]);
});

test("a file GitHub refuses for good, or whose bytes aren't the blob named, holds its document unreadable-on-github, never as a conflict", async () => {
  for (const answer of [{ status: 404, headers: {}, body: JSON.stringify({ message: "Not Found" }) }, { status: 200, headers: {}, body: "", bytes: Buffer.from("not the blob\n") }]) {
    const w = await sentPlan();
    w.push({ "docs/plan.md": "# Plan, edited\n" });
    w.tap({ before: (req, path) => (req.method === "GET" && path.includes("/git/blobs/") ? answer : undefined) });
    await w.pass();
    assert.deepEqual(stateOf(w, "plan"), ["held", "unreadable-on-github", "docs/plan.md"], String(answer.status));
    assert.equal(w.doc("plan").currentVersion, "v1");
  }
});

test("a file GitHub fails to serve twice and serves the third time comes in", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": "# Plan, edited\n" });
  let n = 0;
  w.tap({ before: (req, path) => (req.method === "GET" && path.includes("/git/blobs/") && ++n <= 2 ? { status: 502, headers: {}, body: "{}" } : undefined) });
  await w.pass();
  assert.equal(w.doc("plan").currentVersion, "v2");
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/plan.md"]);
});

test("a blob read has the time the size GitHub lists needs, and none starts that would run past the hard stop", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": "# Plan, edited\n" }, { sizes: { "docs/plan.md": 1000 } });
  const asked = [];
  w.tap({ before: (req, path) => { if (req.method === "GET" && path.includes("/git/blobs/")) asked.push(req.timeoutMs); } });
  await w.pass();
  assert.deepEqual(asked, [11_000], "10 s, and a second a megabyte begun");
  // A picture GitHub lists a MiB inside the most Bikeshed syncs, with 9 s too little left before the hard stop for it: the pass
  // hands over, reading nothing.
  const v = await sentPlan();
  v.publish("pic", "hb", { title: "Pic", files: { "index.md": "# Pic\n", "index.html": "<p>x</p>", "a.png": Buffer.from([1, 2, 3]) }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  v.clock += MIN;
  await v.pass();
  v.push({ "docs/pic/a.png": Buffer.from([4, 5, 6]) }, { sizes: { "docs/pic/a.png": FILM } });
  const started = [];
  v.tap({ before: (req, path) => { if (req.method === "GET" && path.includes("/git/blobs/")) started.push(req.timeoutMs); } });
  v.clock += MIN;
  const left = readMs(FILM) - 9_000;
  const { outcome } = await v.pass(leaving(v, left));
  assert.deepEqual(started, [], `no read starts with ${left / 1000} s left for one that may take ${readMs(FILM) / 1000}`);
  assert.equal(outcome, "continued");
  v.clock += MIN;
  await v.drain();
  assert.equal(v.doc("pic").currentVersion, "v2", "the continuation, with its own time, takes it");
  assert.deepEqual(started, [readMs(FILM)], "asking for the time its listed size needs, which the hard stop was weighed against");
});

test("a compare GitHub can't give, after three tries, is a loop without renames: nothing stalls, and a rename reads as a removal behind the breaker (ruling R86)", async () => {
  const w = world({ maps: ["hb", "ben"] });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  w.publish("bn", "ben-notes", { title: "bn", by: "ben", ...md("# Ben 1\n") });
  await w.pass();
  w.clock += MIN;
  w.push({ "docs/plan.md": null, "docs/roadmap.md": "# Plan\n" }, { renames: { "docs/plan.md": "docs/roadmap.md" } });
  w.publish("bn", "ben-notes", { by: "ben", ...md("# Ben 2\n") });
  let compares = 0;
  w.tap({ before: (req, path) => (req.method === "GET" && path.includes("/compare/") ? (compares++, { status: 504, headers: {}, body: "{}" }) : undefined) });
  const { outcome } = await w.pass();
  assert.equal(outcome, "done");
  assert.ok(compares >= 3, `asked ${compares} times`);
  assert.equal(w.files()["ben/bn.md"], "# Ben 2\n", "Ben's new version still went");
  assert.equal(w.doc("plan").trashed !== undefined, true, "with no rename to follow, one of two gone is the Trash, the way back");
  assert.equal(w.files()["docs/roadmap.md"], "# Plan\n", "GitHub's copy stays, new on GitHub, for an import");
  assert.equal(w.conn().state, "active");
});

test("a compare GitHub fails twice and gives the third time is followed", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": null, "docs/roadmap.md": "# Plan\n" }, { renames: { "docs/plan.md": "docs/roadmap.md" } });
  let n = 0;
  w.tap({ before: (req, path) => (req.method === "GET" && path.includes("/compare/") && ++n <= 2 ? { status: 502, headers: {}, body: "{}" } : undefined) });
  await w.pass();
  assert.equal(w.doc("plan").fileName, "roadmap.md");
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/roadmap.md"]);
});

test("three blobs GitHub can't serve in time hold their documents and let the rest through", async () => {
  const w = world({ maps: ["hb", "ben"] });
  for (const id of ["p1", "p2", "p3"]) w.publish(id, "hb", withPicture(id));
  w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  w.publish("bn", "ben-notes", { title: "bn", by: "ben", ...md("# Ben 1\n") });
  await w.pass();
  w.clock += MIN;
  // Three pictures a MiB inside the most Bikeshed syncs, each read given the time its size needs and taking all of it, as one GitHub
  // never answers does.
  const pictures = { "docs/p1/a.png": Buffer.from([4]), "docs/p2/a.png": Buffer.from([5]), "docs/p3/a.png": Buffer.from([6]) };
  const stalled = new Set(Object.values(pictures).map(gitSha));
  w.push({ ...pictures, "docs/other.md": "# Other, edited on GitHub\n" }, { sizes: Object.fromEntries(Object.keys(pictures).map((p) => [p, FILM])) });
  w.publish("bn", "ben-notes", { by: "ben", ...md("# Ben 2\n") });
  /** Each read of a stalled picture, with the pass it was asked in. */
  const reads = [];
  let pass = 0;
  w.tap({
    before: (req, path) => {
      if (req.method !== "GET" || !path.includes("/git/blobs/") || !stalled.has(lastOf(path))) return undefined;
      reads.push([pass, lastOf(path)]);
      w.clock += req.timeoutMs;
      return timesOut();
    },
  });
  for (pass = 1; pass <= 3; pass++) {
    w.clock += MIN;
    await w.pass();
  }
  for (const id of ["p1", "p2", "p3"]) assert.deepEqual(stateOf(w, id), ["held", "unreadable-on-github", `docs/${id}`], id);
  assert.equal(w.doc("other").currentVersion, "v2", "another document's edit came in");
  assert.equal(w.files()["ben/bn.md"], "# Ben 2\n", "Ben's folder sent");
  assert.equal(w.conn().state, "active");
  for (const sha of stalled) {
    const passes = [...new Set(reads.filter(([, s]) => s === sha).map(([n]) => n))];
    assert.equal(passes.length, 1, `each is asked for in one pass alone, not again once it failed: ${passes}`);
  }
  assert.deepEqual(reads.filter(([n]) => n === 3), [], "the third pass asks for none of them");
});

test("a blob that failed is read again after an hour", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  const failedAt = w.clock;
  let reads = 0;
  w.tap({ before: (req, path) => (req.method === "GET" && path.includes("/git/blobs/") ? (reads++, timesOut()) : undefined) });
  await w.pass();
  assert.equal(reads, 3);
  assert.deepEqual(stateOf(w, "plan"), ["held", "unreadable-on-github", "docs/plan.md"]);
  assert.deepEqual(w.conn().unreadable, { [`blob:${gitSha("# Plan, edited on GitHub\n")}`]: failedAt }, "the connection keeps when it failed");
  // GitHub would serve it now, but within the hour nothing asks: the document is held at once, naming the file.
  w.tap({ before: (req, path) => { if (req.method === "GET" && path.includes("/git/blobs/")) reads++; } });
  w.clock = failedAt + HOUR - 1;
  await w.pass();
  assert.equal(reads, 3, "not asked within the hour");
  assert.deepEqual(stateOf(w, "plan"), ["held", "unreadable-on-github", "docs/plan.md"]);
  assert.deepEqual(w.doc("plan").sync.detail, ["docs/plan.md"]);
  w.clock = failedAt + HOUR;
  await w.pass();
  assert.equal(reads, 4, "asked again once the hour is over");
  assert.equal(w.doc("plan").currentVersion, "v2");
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/plan.md"]);
});

test("Sync now asks GitHub again for a file it couldn't read, within the hour", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  let reads = 0;
  w.tap({ before: (req, path) => (req.method === "GET" && path.includes("/git/blobs/") ? (reads++, timesOut()) : undefined) });
  await w.pass();
  assert.equal(reads, 3);
  // GitHub would serve it now, but a pass within the hour doesn't ask.
  w.tap({ before: (req, path) => { if (req.method === "GET" && path.includes("/git/blobs/")) reads++; } });
  w.clock += MIN;
  await w.pass();
  assert.equal(reads, 3, "not asked without Sync now");
  assert.deepEqual(stateOf(w, "plan"), ["held", "unreadable-on-github", "docs/plan.md"]);
  // Sync now is the person asking it to try again: the connection forgets, and the pass it starts asks.
  assert.equal((await w.op({ op: "syncNow", folderId: "hb" })).status, 200);
  assert.equal(w.conn().unreadable, undefined, "what GitHub couldn't give is forgotten with the kick");
  w.clock += MIN;
  await w.drain();
  assert.equal(reads, 4, "asked again");
  assert.equal(w.doc("plan").currentVersion, "v2");
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/plan.md"]);
});

test("a blob GitHub refuses for good is not asked for again within the hour, and Sync now forgets it", async () => {
  const answers = [
    ["refused", { status: 404, headers: {}, body: JSON.stringify({ message: "Not Found" }) }],
    ["served as other bytes", { status: 200, headers: {}, body: "", bytes: Buffer.from("not the blob\n") }],
  ];
  for (const [label, answer] of answers) {
    const w = await sentPlan();
    w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
    const refusedAt = w.clock;
    let reads = 0;
    w.tap({ before: (req, path) => (req.method === "GET" && path.includes("/git/blobs/") ? (reads++, answer) : undefined) });
    await w.pass();
    assert.equal(reads, 1, `${label}: asked once`);
    assert.deepEqual(stateOf(w, "plan"), ["held", "unreadable-on-github", "docs/plan.md"], label);
    assert.deepEqual(w.conn().unreadable, { [`blob:${gitSha("# Plan, edited on GitHub\n")}`]: refusedAt }, `${label}: the connection keeps when`);
    // GitHub would serve it now, but within the hour nothing asks: the document is held at once, naming the file.
    w.tap({ before: (req, path) => { if (req.method === "GET" && path.includes("/git/blobs/")) reads++; } });
    w.clock = refusedAt + HOUR - 1;
    await w.pass();
    assert.equal(reads, 1, `${label}: not asked within the hour`);
    assert.deepEqual(stateOf(w, "plan"), ["held", "unreadable-on-github", "docs/plan.md"], label);
    assert.deepEqual(w.doc("plan").sync.detail, ["docs/plan.md"], label);
    // Sync now is the person asking it to try again: the connection forgets, and the pass it starts asks.
    assert.equal((await w.op({ op: "syncNow", folderId: "hb" })).status, 200);
    assert.equal(w.conn().unreadable, undefined, `${label}: forgotten with the kick`);
    await w.drain();
    assert.equal(reads, 2, `${label}: asked again`);
    assert.equal(w.doc("plan").currentVersion, "v2", label);
    assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/plan.md"], label);
  }
});

test("compares failing for two mappings plan both with no renames, and aren't asked again from the same base within an hour", async () => {
  const w = world({ maps: ["hb", "ben"] });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  w.publish("pic", "hb", withPicture("Pic"));
  w.publish("bn", "ben-notes", { title: "bn", by: "ben", ...md("# Ben\n") });
  w.publish("bo", "ben-notes", { title: "bo", by: "ben", ...md("# Bo\n") });
  await w.pass();
  // A push of GitHub's, and an edit Bikeshed sends on top of it: each folder last read one head, and the connection agreed another.
  w.clock += MIN;
  w.push({ "README.md": "# Notes, again\n" });
  w.publish("other", "hb", md("# Other, second\n"));
  await w.pass();
  const [seen, agreed] = [w.mapping("hb").seenSha, w.conn().headSha];
  assert.ok(seen && agreed && seen !== agreed);
  assert.equal(w.mapping("ben-notes").seenSha, seen);
  // Each folder renames a document, and a picture changes, listed a MiB inside the most Bikeshed syncs. GitHub gives neither compare.
  w.clock += MIN;
  w.push(
    { "docs/plan.md": null, "docs/roadmap.md": "# Plan\n", "ben/bn.md": null, "ben/notes.md": "# Ben\n", "docs/pic/a.png": Buffer.from([4, 5, 6]) },
    { renames: { "docs/plan.md": "docs/roadmap.md", "ben/bn.md": "ben/notes.md" }, sizes: { "docs/pic/a.png": FILM } },
  );
  const head = w.head().sha;
  const compares = [];
  w.tap({ before: (req, path) => (req.method === "GET" && path.includes("/compare/") ? (compares.push(lastOf(path)), { status: 504, headers: {}, body: "{}" }) : undefined) });
  // 5 s before the deadline, so the hard stop decides, and 9 s less than the picture's read needs before it: time for a compare's
  // 10 s, too little for the picture, so the pass hands over and neither folder finishes this head.
  const left = readMs(FILM) - 9_000;
  assert.ok(left - 10_000 >= 5_000, `a compare has 5 s to spare at least: ${left} ms left`);
  const { outcome } = await w.pass(leaving(w, left, 5_000));
  assert.equal(outcome, "continued");
  assert.deepEqual([...compares].sort(), [...Array(3).fill(`${agreed}...${head}`), ...Array(3).fill(`${seen}...${head}`)].sort(), "each base asked three times, once for both folders");
  assert.deepEqual(Object.keys(w.conn().unreadable ?? {}).sort(), [`compare:${agreed}...${head}`, `compare:${seen}...${head}`].sort());
  // The continuation compares from the same bases to the same head: neither is asked again, and neither folder follows a rename.
  w.clock += MIN;
  await w.pass();
  assert.equal(compares.length, 6, "neither compare asked again");
  assert.equal(w.doc("pic").currentVersion, "v2", "the continuation, with time of its own, takes the picture");
  assert.equal(w.doc("plan").trashed?.by, "u-ana", "with no rename to follow, one of three gone is the Trash");
  assert.equal(w.doc("bn").trashed?.by, "u-ben", "in Ben's folder too");
  assert.equal(w.conn().state, "active");
});

test("a loop hands over only when it tried no unit, and keeps the holds it decided", async () => {
  const w = await sentPlan();
  w.publish("pic", "hb", withPicture("Pic"));
  await w.pass();
  w.clock += MIN;
  // GitHub renames plan with an edit whose file it can't serve in time, and changes pic's picture, listed a MiB inside the most
  // Bikeshed syncs.
  w.push(
    { "docs/plan.md": null, "docs/roadmap.md": "# Roadmap\n", "docs/pic/a.png": Buffer.from([4, 5, 6]) },
    { renames: { "docs/plan.md": "docs/roadmap.md" }, sizes: { "docs/pic/a.png": FILM } },
  );
  const roadmap = gitSha("# Roadmap\n");
  const reads = [];
  w.tap({
    before: (req, path) => {
      if (req.method !== "GET" || !path.includes("/git/blobs/")) return undefined;
      reads.push(lastOf(path));
      return lastOf(path) === roadmap ? timesOut() : undefined;
    },
  });
  // 5 s before the deadline, and 9 s less than the picture's read needs before the hard stop: time for plan's file, too little for
  // the picture.
  const left = readMs(FILM) - 9_000;
  assert.ok(left - readMs("# Roadmap\n".length) >= 5_000, `plan's file has 5 s to spare at least: ${left} ms left`);
  const { outcome, loops } = await w.pass(leaving(w, left, 5_000));
  assert.equal(outcome, "continued");
  assert.deepEqual(reads, [roadmap, roadmap, roadmap], "plan's file asked three times, the picture never");
  assert.equal(loops, 2, "the loop that tried plan went on, the picture waiting for the next; that loop, trying nothing, handed over");
  assert.equal(w.item("plan").moved, "docs/roadmap.md", "and kept what it decided of plan: GitHub's place, where its rename waits with its edit");
  // The continuation, with time of its own, takes the picture; plan waits on GitHub's file without its being asked for again.
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("pic").currentVersion, "v2");
  assert.deepEqual(stateOf(w, "plan"), ["held", "unreadable-on-github", "docs/plan.md"]);
  assert.deepEqual(w.doc("plan").sync.detail, ["docs/roadmap.md"]);
  assert.equal(w.doc("plan").fileName, "plan.md", "its rename waits with it");
  assert.deepEqual(reads.filter((s) => s === roadmap).length, 3);
  // A unit tried is also one read and ready, which is written before the next loop, and one held, unread, for the sizes GitHub lists.
  // Pictures a MiB inside the most Bikeshed syncs, one more than the 500 MiB a version holds has room for.
  const names = Array.from({ length: Math.floor((500 * MiB) / FILM) + 1 }, (_, n) => `p${String(n).padStart(3, "0")}.png`);
  const rows = [
    ["ready", (v) => v.publish("other", "hb", { title: "Other", ...md("# Other\n") }), { "docs/other.md": "# Other, edited on GitHub\n" }, {}, (v) => assert.equal(v.doc("other").currentVersion, "v2", "written in the loop that read it")],
    [
      "held for its listed size",
      (v) => v.publish("album", "hb", { title: "Album", files: { "index.md": "# Album\n", "index.html": "<p>Album</p>", ...Object.fromEntries(names.map((n) => [n, `${n} one`])) }, format: "markdown", entry: "index.html", sourceEntry: "index.md" }),
      Object.fromEntries(names.map((n) => [`docs/album/${n}`, `${n} two`])),
      Object.fromEntries(names.map((n) => [`docs/album/${n}`, FILM])),
      (v) => assert.equal(v.doc("album").currentVersion, "v1"),
    ],
  ];
  for (const [label, publish, change, sizes, kept] of rows) {
    const v = world();
    v.publish("pic", "hb", withPicture("Pic"));
    publish(v);
    await v.pass();
    v.clock += MIN;
    v.push({ ...change, "docs/pic/a.png": Buffer.from([4, 5, 6]) }, { sizes: { ...sizes, "docs/pic/a.png": FILM } });
    const tried = await v.pass(leaving(v, left, 5_000));
    assert.deepEqual([tried.outcome, tried.loops], ["continued", 2], label);
    kept(v);
  }
});

test("the connection remembers at most 200 failures, the newest, and only while the pass holds its lease", async () => {
  const w = world();
  const p = { db: w.db, connId: C, holder: "h", run: "r", now: () => w.clock, leaseMs: MIN };
  const key = (i) => `blob:${String(i).padStart(40, "0")}`;
  const older = Object.fromEntries(Array.from({ length: UNREADABLE_KEPT - 1 }, (_, i) => [key(i), w.clock - HOUR + i]));
  Object.assign(w.store.get(CONN), { unreadable: older, lease: { holder: "h", run: "r", until: Timestamp.fromMillis(w.clock + MIN) } });
  const fresh = [`blob:${"f".repeat(40)}`, `compare:${"a".repeat(40)}...${"b".repeat(40)}`, `blob:${"e".repeat(40)}`];
  await rememberUnreadable(p, fresh);
  const kept = w.conn().unreadable;
  assert.equal(Object.keys(kept).length, UNREADABLE_KEPT);
  for (const k of fresh) assert.equal(kept[k], w.clock, k);
  assert.deepEqual([kept[key(0)], kept[key(1)], kept[key(2)]], [undefined, undefined, w.clock - HOUR + 2], "the two oldest go");
  assert.equal(skipsUnreadable(w.conn(), fresh[0], w.clock + HOUR - 1), true);
  assert.equal(skipsUnreadable(w.conn(), fresh[0], w.clock + HOUR), false, "an hour on, it is asked for again");
  assert.equal(skipsUnreadable(w.conn(), `blob:${"d".repeat(40)}`, w.clock), false, "one never remembered is asked for");
  assert.equal(skipsUnreadable({}, fresh[0], w.clock), false, "and so is everything on a connection that remembers none");
  // Another attempt holds the lease: nothing is kept, and the pass learns it lost it.
  w.store.get(CONN).lease = { holder: "other", run: "x", until: Timestamp.fromMillis(w.clock + MIN) };
  const before = JSON.stringify(w.conn().unreadable);
  await assert.rejects(rememberUnreadable(p, [`blob:${"d".repeat(40)}`]), { name: "LeaseLost" });
  assert.equal(JSON.stringify(w.conn().unreadable), before);
});

test("a Markdown document's rendering found on GitHub is never taken into its version", async () => {
  const w = world();
  w.publish("guide", "hb", { title: "Guide", files: { "index.md": "# Guide\n", "index.html": "<p>Guide</p>", "notes.txt": "one\n" }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  await w.pass();
  w.push({ "docs/guide/index.md": "# Guide, edited\n", "docs/guide/index.html": "<p>Somebody's own rendering</p>" });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("guide").currentVersion, "v2");
  assert.equal(textOf(w, "guide", "v2", "index.md"), "# Guide, edited\n");
  assert.doesNotMatch(textOf(w, "guide", "v2", "index.html"), /Somebody's own rendering/, "the page is rendered from its Markdown");
  assert.deepEqual(stateOf(w, "guide"), ["synced", undefined, "docs/guide"]);
});

// --- A file over the most Bikeshed syncs, which Bikeshed holds and never sends (ruling 4b-R52) ------------

/** One byte over the most Bikeshed syncs: a film that never goes, as any larger one never does. */
const BIG = MAX_FILE_BYTES + 1;
/** A guide whose film Bikeshed holds: `film` its bytes, the film over the most Bikeshed syncs when the version's sizes say so. */
const filmGuide = (film, page = "# Guide\n") => ({ title: "Guide", files: { "index.md": page, "index.html": "<p>Guide</p>", "film.mp4": film }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });

test("a film one byte over the most Bikeshed syncs, though a branch would hold it, stays in Bikeshed too-large, and the connection carries on", async () => {
  const w = world();
  w.publish("guide", "hb", filmGuide("FILM"));
  await w.pass();
  w.publish("guide", "hb", { ...filmGuide("FILM, longer here", "# Guide, revised\n"), sizes: { "film.mp4": MAX_FILE_BYTES + 1 } });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "guide"), ["partial", "too-large", "docs/guide"], "the page went, the film never");
  assert.equal(w.item("guide").paths["docs/guide/film.mp4"], gitSha("FILM"), "its record keeps the film last agreed");
  assert.equal(w.conn().state, "active", "nothing paused");
});

test("the most Bikeshed syncs either way is 20 MB, half the 42 MB GitHub's API refused, though a branch holds 100 MiB", () => {
  // Measured on a real repository: GitHub's create-blob API took 41.5 MB and refused 42 MB with 422 (lib/github/laidout.ts).
  assert.equal(MAX_FILE_BYTES, 20 * 1000 * 1000);
});

test("a film of exactly the most Bikeshed syncs goes", async () => {
  const w = world();
  w.publish("guide", "hb", { ...filmGuide("FILM, at the most"), sizes: { "film.mp4": MAX_FILE_BYTES } });
  await w.pass();
  assert.deepEqual(stateOf(w, "guide"), ["synced", undefined, "docs/guide"]);
  assert.equal(w.item("guide").paths["docs/guide/film.mp4"], gitSha("FILM, at the most"));
});

test("a film Bikeshed made over the most it syncs waits as changed on both sides when GitHub changes it, never replaced", async () => {
  const w = world();
  w.publish("guide", "hb", filmGuide("FILM"));
  await w.pass();
  w.publish("guide", "hb", { ...filmGuide("FILM, longer here"), sizes: { "film.mp4": BIG } });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "guide"), ["partial", "too-large", "docs/guide"], "sent in part, the film never");
  w.push({ "docs/guide/film.mp4": "FILM, cut on GitHub" });
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.pass();
  }
  assert.equal(textOf(w, "guide", w.doc("guide").currentVersion, "film.mp4"), "FILM, longer here", "Bikeshed's film is its current version's");
  assert.deepEqual(stateOf(w, "guide").slice(0, 2), ["held", "changed-on-github"]);
});

test("GitHub's edit elsewhere in a document whose film Bikeshed holds over the most it syncs still comes in, beside Bikeshed's film", async () => {
  const w = world();
  w.publish("guide", "hb", filmGuide("FILM"));
  await w.pass();
  w.publish("guide", "hb", { ...filmGuide("FILM, longer here"), sizes: { "film.mp4": BIG } });
  w.clock += MIN;
  await w.pass();
  // GitHub still has the film as both sides last agreed it: only its page changed, which is no change of the film.
  w.push({ "docs/guide/index.md": "# Guide, edited on GitHub\n" });
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.pass();
  }
  const v = w.doc("guide").currentVersion;
  assert.equal(textOf(w, "guide", v, "index.md"), "# Guide, edited on GitHub\n", "GitHub's edit came in");
  assert.equal(textOf(w, "guide", v, "film.mp4"), "FILM, longer here", "beside Bikeshed's film");
  assert.deepEqual(stateOf(w, "guide"), ["partial", "too-large", "docs/guide"]);
});

test("a copy over the most Bikeshed syncs is never downloaded to be hashed, however many passes weigh it: what it comes to is known from its size", async () => {
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
  const w = world();
  w.push({ "docs/alpha.md": "# Alpha\n\n![Map](img/map.png)\n", "docs/beta.md": "# Beta\n\n![Map](img/map.png)\n", "docs/img/map.png": PNG });
  await w.pass();
  const ver = versionOf(w, "beta", w.doc("beta").currentVersion);
  const files = Object.fromEntries(ver.files.map((rel, i) => [rel, w.bucket.objects.get(`docs/beta/blobs/${ver.hashes[i]}`)]));
  files["img/map.png"] = Buffer.concat([PNG, Buffer.from("huge here")]);
  w.publish("beta", "hb", { files, format: ver.format, entry: ver.entry, sourceEntry: ver.sourceEntry, sizes: { "img/map.png": BIG } });
  w.clock += MIN;
  await w.pass();
  const now = versionOf(w, "beta", w.doc("beta").currentVersion);
  const key = `docs/beta/blobs/${now.hashes[now.files.indexOf("img/map.png")]}`;
  const before = w.bucket.downloads.filter((k) => k === key).length;
  // GitHub changes beta's page, then the picture: each pass weighs beta's copy again.
  w.push({ "docs/beta.md": "# Beta, edited on GitHub\n\n![Map](img/map.png)\n" });
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.pass();
  }
  w.push({ "docs/img/map.png": Buffer.concat([PNG, Buffer.from("two")]) });
  for (let i = 0; i < 3; i++) {
    w.clock += MIN;
    await w.pass();
  }
  assert.equal(w.bucket.downloads.filter((k) => k === key).length, before, "never downloaded");
});

/**
 * A guide sent without a film, then given one over the most Bikeshed syncs that never goes, so its record never names the film's
 * path: one a directory from the start, and one the film makes a directory, whose record names its page alone.
 */
const UNSENT_FILM = [
  ["a directory from the start", { "notes.txt": "Notes\n" }],
  ["a directory once the film is in", {}],
];
async function unsentFilm(others, folderId = "hb", dir = "docs/guide") {
  const w = world();
  const guide = (files) => ({ title: "Guide", files: { "index.md": "# Guide\n", "index.html": "<p>Guide</p>", ...others, ...files }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  w.publish("guide", folderId, guide({}));
  await w.pass();
  w.publish("guide", folderId, { ...guide({ "film.mp4": "FILM, Bikeshed's" }), sizes: { "film.mp4": BIG } });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "guide"), ["partial", "too-large", dir], "sent in part, the film never");
  assert.equal(Object.hasOwn(w.item("guide").paths, `${dir}/film.mp4`), false, "its record never names the film");
  assert.equal(w.item("guide").version, w.doc("guide").currentVersion, "and agrees the version that holds it");
  return w;
}
const fromGithub = (w, id) => [...w.store.entries()].filter(([k, v]) => k.startsWith(`docs/${id}/versions/`) && v.publishedBy?.channel === "github").map(([k]) => k);

/** What GitHub may put at a path that isn't an ordinary file: a link, or a submodule's commit. */
const NOT_A_FILE = [
  ["a link", { mode: "120000", type: "blob" }],
  ["a submodule", { mode: "160000", type: "commit", sha: "c".repeat(40) }],
];
for (const [label, others] of UNSENT_FILM) {
  test(`a film Bikeshed added over the most it syncs and never sent waits as changed on both sides when GitHub adds a file at its path, Bikeshed's film kept: ${label}`, async () => {
    const w = await unsentFilm(others);
    const v = w.doc("guide").currentVersion;
    w.push({ "docs/guide/film.mp4": "FILM, GitHub's" });
    for (let i = 0; i < 3; i++) {
      w.clock += MIN;
      await w.pass();
    }
    assert.equal(textOf(w, "guide", w.doc("guide").currentVersion, "film.mp4"), "FILM, Bikeshed's", "Bikeshed's film is its current version's");
    assert.equal(w.doc("guide").currentVersion, v);
    assert.deepEqual(stateOf(w, "guide").slice(0, 2), ["held", "changed-on-github"]);
    assert.ok(w.doc("guide").sync.detail.includes("docs/guide/film.mp4"), `the film's path is named: ${w.doc("guide").sync.detail}`);
    assert.deepEqual(fromGithub(w, "guide"), [], "no version came from GitHub");
    const ver = versionOf(w, "guide", v);
    const film = `docs/guide/blobs/${ver.hashes[ver.files.indexOf("film.mp4")]}`;
    assert.deepEqual(w.bucket.downloads.filter((k) => k === film), [], "the film is weighed by its size, never downloaded");
  });

  test(`GitHub's edit to index.md in the same document still comes in beside the unsent film: ${label}`, async () => {
    const w = await unsentFilm(others);
    w.push({ "docs/guide/index.md": "# Guide, edited on GitHub\n" });
    for (let i = 0; i < 3; i++) {
      w.clock += MIN;
      await w.pass();
    }
    const v = w.doc("guide").currentVersion;
    assert.equal(textOf(w, "guide", v, "index.md"), "# Guide, edited on GitHub\n", "GitHub's edit came in");
    assert.equal(textOf(w, "guide", v, "film.mp4"), "FILM, Bikeshed's", "beside Bikeshed's film");
    assert.deepEqual(stateOf(w, "guide"), ["partial", "too-large", "docs/guide"]);
  });

  for (const [what, entry] of NOT_A_FILE) {
    test(`${what} GitHub puts at an unsent film's path doesn't count: GitHub's edit elsewhere in the document still comes in, and the film stays Bikeshed's (ruling 5a-R3): ${label}`, async () => {
      const w = await unsentFilm(others);
      w.push({ "docs/guide/index.md": "# Guide, edited on GitHub\n", "docs/guide/film.mp4": "elsewhere/film.mp4" });
      Object.assign(w.gh.state.trees[`101:${w.head().tree}`].tree.find((e) => e.path === "docs/guide/film.mp4"), entry);
      for (let i = 0; i < 3; i++) {
        w.clock += MIN;
        await w.pass();
      }
      const v = w.doc("guide").currentVersion;
      assert.equal(textOf(w, "guide", v, "index.md"), "# Guide, edited on GitHub\n", "GitHub's edit came in");
      assert.equal(textOf(w, "guide", v, "film.mp4"), "FILM, Bikeshed's", "beside Bikeshed's film");
      assert.deepEqual(stateOf(w, "guide").slice(0, 2), ["partial", "too-large"], "nothing waits on it");
    });
  }
}

/** GitHub moving a document holding an unsent film, or its folder: where from and to, and what Bikeshed's side is then. */
const UNSENT_FILM_MOVES = [
  ["renamed", "hb", "docs/guide", "docs/manual", (w, film) => assert.equal(w.doc("guide").fileName, film ? "guide.md" : "manual.md")],
  ["its folder moved", "guides", "docs/Guides/guide", "docs/Manuals/guide", (w) => assert.equal(w.store.get("folders/guides").name, "Manuals", "the folder follows GitHub either way")],
];
for (const [label, folderId, from, to, placed] of UNSENT_FILM_MOVES) {
  for (const film of [true, false]) {
    const what = `${label}, ${film ? "with" : "without"} GitHub's film there`;
    test(`GitHub's move of a document holding an unsent film, or of its folder, waits where GitHub has a file at the film's place, and is followed where it hasn't, Bikeshed's film kept: ${what}`, async () => {
      const w = await unsentFilm({ "notes.txt": "Notes\n" }, folderId, from);
      const v = w.doc("guide").currentVersion;
      const moved = { [`${to}/index.md`]: "# Guide\n", [`${to}/notes.txt`]: "Notes\n", ...(film ? { [`${to}/film.mp4`]: "FILM, GitHub's" } : {}) };
      w.push({ [`${from}/index.md`]: null, [`${from}/notes.txt`]: null, ...moved }, { renames: { [`${from}/index.md`]: `${to}/index.md`, [`${from}/notes.txt`]: `${to}/notes.txt` } });
      for (let i = 0; i < 3; i++) {
        w.clock += MIN;
        await w.pass();
      }
      assert.equal(textOf(w, "guide", w.doc("guide").currentVersion, "film.mp4"), "FILM, Bikeshed's", `${what}: Bikeshed's film is its current version's`);
      assert.deepEqual(fromGithub(w, "guide"), [], `${what}: no version came from GitHub`);
      placed(w, film);
      if (film) {
        assert.deepEqual(stateOf(w, "guide").slice(0, 2), ["held", "changed-on-github"], `${what}: it waits`);
        assert.equal(w.item("guide").moved, to, `${what}: GitHub's place kept for when it no longer does`);
        assert.equal(w.doc("guide").currentVersion, v, what);
      } else {
        assert.deepEqual(stateOf(w, "guide"), ["partial", "too-large", to], `${what}: followed, the film still never sent`);
      }
    });
  }
}

for (const [what, entry] of NOT_A_FILE) {
  test(`GitHub's rename of a document holding an unsent film onto a place where ${what} stands at the film's path is followed, Bikeshed's film kept (ruling 5a-R3)`, async () => {
    const w = await unsentFilm({ "notes.txt": "Notes\n" });
    const [from, to] = ["docs/guide", "docs/manual"];
    w.push({ [`${from}/index.md`]: null, [`${from}/notes.txt`]: null, [`${to}/index.md`]: "# Guide\n", [`${to}/notes.txt`]: "Notes\n", [`${to}/film.mp4`]: "elsewhere/film.mp4" }, { renames: { [`${from}/index.md`]: `${to}/index.md`, [`${from}/notes.txt`]: `${to}/notes.txt` } });
    Object.assign(w.gh.state.trees[`101:${w.head().tree}`].tree.find((e) => e.path === `${to}/film.mp4`), entry);
    for (let i = 0; i < 3; i++) {
      w.clock += MIN;
      await w.pass();
    }
    assert.equal(w.doc("guide").fileName, "manual.md", "GitHub's rename was followed");
    assert.deepEqual(stateOf(w, "guide"), ["partial", "too-large", to]);
    assert.equal(textOf(w, "guide", w.doc("guide").currentVersion, "film.mp4"), "FILM, Bikeshed's");
    assert.deepEqual(fromGithub(w, "guide"), [], "no version came from GitHub");
  });
}

/** A film's entry in the branch's tree now: its git SHA and the size GitHub lists. */
const onGithub = (w, path) => w.gh.state.trees[`101:${w.head().tree}`].tree.find((e) => e.path === path);
/** Over the most Bikeshed syncs now, though of a size it sent while its cap was 40 MB: a film that went to GitHub before then. */
const SENT_BEFORE = MAX_FILE_BYTES + 10_000_000;
const FILM_BEFORE = "FILM, sent under the cap before";

/**
 * A guide whose film both sides agreed while Bikeshed sent films of its size: the send's own record, naming the film's repository
 * path at its git SHA and keeping that SHA under the film's SHA-256, as the send keyed it then, with the film the size it always
 * was, in the version Bikeshed holds and as GitHub lists it. The film is sent small, then given its size on both sides, since no
 * send makes that record now.
 */
async function filmSentBefore() {
  const w = world();
  w.publish("guide", "hb", filmGuide(FILM_BEFORE));
  await w.pass();
  const ver = versionOf(w, "guide", w.doc("guide").currentVersion);
  ver.sizes[ver.files.indexOf("film.mp4")] = SENT_BEFORE;
  onGithub(w, "docs/guide/film.mp4").size = SENT_BEFORE;
  assert.deepEqual(stateOf(w, "guide"), ["synced", undefined, "docs/guide"]);
  assert.equal(w.item("guide").paths["docs/guide/film.mp4"], gitSha(FILM_BEFORE), "its record agrees the film with GitHub");
  assert.deepEqual(w.item("guide").gitOf[sha256(FILM_BEFORE)], { gitSha: gitSha(FILM_BEFORE), text: true }, "keyed by the film's bytes, as the send keys a file it sends");
  w.gh.requests.length = 0;
  return w;
}

test("a film both sides agreed before the most Bikeshed syncs came down below its size stays on GitHub as it is, and the document reads partial too-large naming it", async () => {
  const w = await filmSentBefore();
  const [head, v] = [w.head().sha, w.doc("guide").currentVersion];
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.pass();
  }
  assert.deepEqual(gitWrites(w), [], "nothing written to GitHub, the film neither sent again nor deleted");
  assert.equal(w.head().sha, head, "no commit");
  assert.equal(onGithub(w, "docs/guide/film.mp4")?.sha, gitSha(FILM_BEFORE), "GitHub keeps the film both sides agreed");
  assert.deepEqual(stateOf(w, "guide"), ["partial", "too-large", "docs/guide"]);
  assert.deepEqual(w.doc("guide").sync.detail, ["docs/guide/film.mp4"]);
  assert.equal(w.doc("guide").currentVersion, v, "nothing came in");
  assert.deepEqual(fromGithub(w, "guide"), [], "no version came from GitHub");
  assert.equal(w.item("guide").paths["docs/guide/film.mp4"], gitSha(FILM_BEFORE), "its record still names the film where it is");
  assert.equal(w.conn().state, "active", "nothing paused");
});

/** That guide once a pass has met it with the cap where it is now: partial too-large, its record still naming the film. */
async function filmLeftOut() {
  const w = await filmSentBefore();
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "guide"), ["partial", "too-large", "docs/guide"]);
  w.gh.requests.length = 0;
  return w;
}

test("GitHub's edit elsewhere in a document whose film both sides agreed before the cap came down comes in, beside Bikeshed's film, which is never read from GitHub", async () => {
  const w = await filmLeftOut();
  w.push({ "docs/guide/index.md": "# Guide, edited on GitHub\n" });
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.pass();
  }
  const v = w.doc("guide").currentVersion;
  assert.deepEqual(fromGithub(w, "guide"), [`docs/guide/versions/${v}`], "GitHub's edit came in as the next version");
  assert.equal(textOf(w, "guide", v, "index.md"), "# Guide, edited on GitHub\n");
  assert.equal(textOf(w, "guide", v, "film.mp4"), FILM_BEFORE, "beside Bikeshed's film");
  assert.equal(w.asked("GET", `/git/blobs/${gitSha(FILM_BEFORE)}`).length, 0, "the film is never read from GitHub");
  assert.deepEqual(gitWrites(w), [], "nothing written to GitHub");
  assert.equal(onGithub(w, "docs/guide/film.mp4")?.sha, gitSha(FILM_BEFORE), "GitHub keeps the film");
  assert.deepEqual(stateOf(w, "guide"), ["partial", "too-large", "docs/guide"]);
});

for (const [label, sizes] of [
  ["within the most Bikeshed syncs", {}],
  ["over it", { "docs/guide/film.mp4": SENT_BEFORE }],
]) {
  test(`GitHub's change to a film both sides agreed before the cap came down waits as changed on both sides, never replacing Bikeshed's (ruling 4b-R52): GitHub's film ${label}`, async () => {
    const w = await filmLeftOut();
    const v = w.doc("guide").currentVersion;
    w.push({ "docs/guide/film.mp4": "FILM, cut on GitHub" }, { sizes });
    for (let i = 0; i < 2; i++) {
      w.clock += MIN;
      await w.pass();
    }
    assert.equal(w.doc("guide").currentVersion, v, label);
    assert.equal(textOf(w, "guide", v, "film.mp4"), FILM_BEFORE, `${label}: Bikeshed's film is its current version's`);
    assert.deepEqual(fromGithub(w, "guide"), [], `${label}: no version came from GitHub`);
    assert.deepEqual(stateOf(w, "guide").slice(0, 2), ["held", "changed-on-github"], label);
    assert.ok(w.doc("guide").sync.detail.includes("docs/guide/film.mp4"), `${label}: the film's path is named: ${w.doc("guide").sync.detail}`);
    assert.deepEqual(gitWrites(w), [], `${label}: nothing written to GitHub`);
    assert.equal(w.files()["docs/guide/film.mp4"], "FILM, cut on GitHub", `${label}: GitHub keeps its film`);
  });
}

// --- Renames, moves and deletions ------------------------------------------------------

test("a rename renames the file name, logs file.renamed and mints no version", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": null, "docs/roadmap.md": "# Plan\n" }, { renames: { "docs/plan.md": "docs/roadmap.md" } });
  const commits = w.commits().length;
  await w.pass();
  assert.equal(w.doc("plan").fileName, "roadmap.md");
  assert.equal(w.doc("plan").currentVersion, "v1", "no version");
  const renamed = eventsOf(w, "plan").filter((e) => e.type === "file.renamed");
  assert.equal(renamed.length, 1);
  assert.deepEqual(renamed[0].data, { from: "plan.md", to: "roadmap.md" });
  assert.equal(renamed[0].actor.channel, "github");
  assert.equal(renamed[0].actor.uid, "u-ana");
  assert.equal(w.commits().length, commits, "nothing goes back to GitHub");
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/roadmap.md"]);
  assert.equal(w.item("plan").path, "docs/roadmap.md");
  assert.equal(w.item("plan").moved, undefined);
});

test("a template's directory on GitHub is its name, a page's extension and all, and GitHub's rename of it is its new name, sent nowhere again", async () => {
  const w = world();
  w.publish("t", "hb", { title: "T", kind: "template", files: { "index.html": "<p>[Title]</p>", "AGENTS.md": "A template for notes.\n" }, format: "html", entry: "index.html" });
  w.store.get("docs/t").fileName = "notes.md";
  await w.pass();
  const sent = () => Object.keys(w.files()).filter((p) => p.startsWith("docs/")).sort();
  assert.deepEqual(sent(), ["docs/notes.md/AGENTS.md", "docs/notes.md/index.html"]);
  assert.deepEqual(stateOf(w, "t"), ["synced", undefined, "docs/notes.md"]);
  assert.equal(w.item("t").path, "docs/notes.md");

  w.push(
    { "docs/notes.md/index.html": null, "docs/notes.md/AGENTS.md": null, "docs/memo.md/index.html": "<p>[Title]</p>", "docs/memo.md/AGENTS.md": "A template for notes.\n" },
    { renames: { "docs/notes.md/index.html": "docs/memo.md/index.html", "docs/notes.md/AGENTS.md": "docs/memo.md/AGENTS.md" } },
  );
  w.clock += MIN;
  w.gh.requests.length = 0;
  // Where it is written ahead that GitHub has it, in case the pass dies after the rename, is GitHub's directory.
  const ahead = [];
  const set = w.store.set;
  w.store.set = function (k, v) {
    if (k === `${CONN}/items/t` && v?.moved !== undefined) ahead.push(v.moved);
    return set.call(w.store, k, v);
  };
  await w.pass();
  w.store.set = set;
  assert.deepEqual([...new Set(ahead)], ["docs/memo.md"]);
  assert.equal(w.doc("t").fileName, "memo.md");
  assert.equal(w.doc("t").currentVersion, "v1", "no version");
  assert.deepEqual(gitWrites(w), [], "nothing moves back");
  assert.deepEqual(sent(), ["docs/memo.md/AGENTS.md", "docs/memo.md/index.html"]);
  assert.deepEqual(stateOf(w, "t"), ["synced", undefined, "docs/memo.md"]);
  assert.equal(w.item("t").path, "docs/memo.md");
  assert.equal(w.item("t").moved, undefined);
  w.clock += MIN;
  w.gh.requests.length = 0;
  await w.pass();
  assert.deepEqual(gitWrites(w), [], "and the next pass writes nothing");
});

test("a rename Bikeshed refuses waits as move-refused-on-github, naming GitHub's place, and the document stays", async () => {
  const w = await sentPlan();
  // Never sent, but holding the name in Bikeshed's folder.
  w.store.set("docs/held", { docId: "held", title: "Held", folderId: "hb", ownerUid: "u-ana", ownerEmail: "ana@example.com", fileName: "roadmap.md", visibility: "private", createdAt: at, updatedAt: at, sync: IN("hb") });
  w.push({ "docs/plan.md": null, "docs/roadmap.md": "# Plan\n" }, { renames: { "docs/plan.md": "docs/roadmap.md" } });
  await w.pass();
  assert.equal(w.doc("plan").fileName, "plan.md");
  assert.equal(w.doc("plan").trashed, undefined);
  // Its owner's own document: "only its owner can move it here" would not be true, so it says Bikeshed couldn't make the move.
  assert.deepEqual(stateOf(w, "plan"), ["held", "move-refused-on-github", "docs/plan.md"]);
  assert.deepEqual(w.doc("plan").sync.detail, ["docs/roadmap.md"]);
  assert.equal(w.item("plan").moved, "docs/roadmap.md", "kept, so a later pass still knows where it went");
});

for (const editor of [true, false]) {
  test(`a rename into another owner's mapping is a removal from its own, never a move across, whether or not its owner can edit that folder (${editor ? "she can" : "she can't read it"}; ruling R85)`, async () => {
    const w = world({ maps: ["hb", "ben"] });
    if (editor) {
      const f = w.store.get("folders/ben-notes");
      for (const k of ["members", "suggesterMembers", "editorMembers"]) f[k] = [...f[k], "ana@example.com"];
      f.editors = [...(f.editors ?? []), "ana@example.com"];
    }
    w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
    w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
    w.publish("bn", "ben-notes", { title: "bn", by: "ben", ...md("# Ben\n") });
    await w.pass();
    w.clock += MIN;
    w.push({ "docs/plan.md": null, "ben/plan.md": "# Plan\n" }, { renames: { "docs/plan.md": "ben/plan.md" } });
    await w.pass();
    w.clock += MIN;
    await w.pass();
    assert.equal(w.doc("plan").folderId, "hb", "it never moves into Ben's folder");
    assert.deepEqual(w.doc("plan").members, ["ana@example.com"], "so Ben gains nothing");
    assert.equal(w.doc("plan").trashed !== undefined, true, "gone from Handbook on GitHub, one of two: the Trash, which the breaker weighs");
    assert.equal(w.item("plan"), undefined, "its record goes with it");
    assert.equal(w.files()["ben/plan.md"], "# Plan\n", "the file in Ben's folder is new there, and stays for an import");
    assert.equal(w.doc("bn").sync.state, "synced");
  });
}

for (const alone of [false, true]) {
  test(`a listing ${alone ? "put in the Trash with its folder" : "taken out"} by GitHub's move across mappings lets the document sync through its other listing there, never beside a new one of its name (ruling 4b-R57)`, async () => {
    // Sam's S1 is listed by Ana in Guides and, later, by Ben in his own synced folder: it syncs through Ana's listing, the older.
    const w = world({ maps: ["hb", "ben"] });
    w.users["u-sam"] = account("sam");
    w.store.set("folders/sams", folder("sams", "Sam's", null, [], "sam"));
    w.publish("s1", "sams", { title: "S1", by: "sam", ...md("# S1\n") });
    Object.assign(w.doc("s1"), { editors: ["ana@example.com", "ben@example.com"] });
    await w.run(() => persistDocMembership(w.db, w.db.collection("docs").doc("s1")));
    await fileAs(w, "s1", { folder: "guides", role: "editor" }, "ana");
    await fileAs(w, "s1", { folder: "ben-notes", role: "editor" }, "ben");
    await aged(w, "s1", ["guides", "ben-notes"]);
    w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
    // With another document in Guides, GitHub's removal takes Ana's listing out; alone there, Guides goes to the Trash with it.
    if (!alone) w.publish("keep", "guides", { title: "Keep", ...md("# Keep\n") });
    w.publish("bn", "ben-notes", { title: "bn", by: "ben", ...md("# Ben\n") });
    await w.pass();
    assert.deepEqual([w.doc("s1").sync?.via, w.doc("s1").sync?.path], ["guides", "docs/Guides/s1.md"]);
    // GitHub moves its copy into Ben's folder: a removal from Handbook, and a file new in Ben's (ruling R85).
    const bytes = w.files()["docs/Guides/s1.md"];
    w.push({ "docs/Guides/s1.md": null, "ben/s1.md": bytes }, { renames: { "docs/Guides/s1.md": "ben/s1.md" } });
    for (let i = 0; i < 3; i++) {
      w.clock += MIN;
      await w.pass();
    }
    // Ben's listing is where it syncs from now, and lays it out at exactly that path: the identical file there is its own, adopted.
    assert.deepEqual(docIds(w), alone ? ["bn", "other", "s1"] : ["bn", "keep", "other", "s1"], "no second document of its name came in");
    if (alone) assert.ok(w.store.get("folders/guides").trashed, "Guides went to the Trash, its listing with it");
    else assert.deepEqual(w.doc("s1").placements.map((p) => p.folderId), ["ben-notes"], "Ana's listing went with GitHub's removal");
    assert.deepEqual(stateOf(w, "s1"), ["synced", undefined, "ben/s1.md"]);
    assert.equal(w.files()["ben/s1.md"], bytes, "nothing on GitHub is overwritten");
    assert.deepEqual((w.mapping("ben-notes").attention ?? []).filter((a) => a.docId === undefined), [], "and nothing waits for a name");
  });
}

/** Ana's two synced folders on one branch: Handbook on docs, and Notes on ben, the folder Ben's world gives Ben, hers here. */
function anasTwo() {
  const w = world({ maps: ["hb", "ben"] });
  Object.assign(w.store.get("folders/ben-notes"), owned("ana"), { name: "Notes" });
  Object.assign(w.mapping("ben-notes"), { ownerUid: "u-ana", ownerEmail: "ana@example.com", githubLogin: "ana-gh" });
  return w;
}

test("GitHub's move of a document into another mapping of the same owner moves it there: same id, comments and address, its record now that mapping's (ruling R85)", async () => {
  const w = anasTwo();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  w.publish("note", "ben-notes", { title: "Note", ...md("# Note\n") });
  w.doc("plan").address = "the-plan";
  w.store.set("addresses/the-plan", { docId: "plan" });
  w.store.set("docs/plan/versions/v1/annotations/t1", { resolved: false, anchor: { exact: "Plan" }, authorEmail: "ana@example.com" });
  await w.pass();
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/plan.md"]);
  // GitHub moves it into her other folder, editing it on the way.
  w.push({ "docs/plan.md": null, "ben/plan.md": "# Plan, moved\n" }, { renames: { "docs/plan.md": "ben/plan.md" } });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("plan").folderId, "ben-notes", "the same document, moved into Notes");
  assert.equal(w.doc("plan").trashed, undefined, "never put in the Trash");
  assert.equal(w.doc("plan").currentVersion, "v2", "GitHub's edit on the way came in");
  assert.equal(textOf(w, "plan", "v2", "index.md"), "# Plan, moved\n");
  assert.deepEqual(w.store.get("docs/plan/versions/v1/annotations/t1").anchor, { exact: "Plan" }, "its comments stay with it");
  assert.deepEqual([w.doc("plan").address, w.store.get("addresses/the-plan").docId], ["the-plan", "plan"], "and its address");
  assert.deepEqual(docIds(w), ["note", "other", "plan"], "nothing new came in for GitHub's copy");
  assert.equal(w.item("plan").root, "ben-notes", "its record is Notes' now");
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "ben/plan.md"]);
  assert.equal(w.files()["ben/plan.md"], "# Plan, moved\n", "nothing on GitHub is overwritten");
  assert.equal(w.files()["docs/plan.md"], undefined);
  const head = w.head().sha;
  w.clock += MIN;
  await w.pass();
  assert.equal(w.head().sha, head, "and the next pass writes nothing");
  assert.equal(w.doc("plan").currentVersion, "v2");
});

test("a listing GitHub moved into another mapping of the same owner moves her own placement into that mapping's folder, its home where it is (ruling R85)", async () => {
  const w = anasTwo();
  w.users["u-sam"] = account("sam");
  w.store.set("folders/sams", folder("sams", "Sam's", null, [], "sam"));
  w.publish("s1", "sams", { title: "S1", by: "sam", ...md("# S1\n") });
  Object.assign(w.doc("s1"), { editors: ["ana@example.com"] });
  await w.run(() => persistDocMembership(w.db, w.db.collection("docs").doc("s1")));
  await fileAs(w, "s1", { folder: "guides", role: "editor" }, "ana");
  w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  w.publish("note", "ben-notes", { title: "Note", ...md("# Note\n") });
  await w.pass();
  assert.deepEqual([w.doc("s1").sync?.via, w.doc("s1").sync?.path], ["guides", "docs/Guides/s1.md"]);
  const bytes = w.files()["docs/Guides/s1.md"];
  w.push({ "docs/Guides/s1.md": null, "ben/s1.md": bytes }, { renames: { "docs/Guides/s1.md": "ben/s1.md" } });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("s1").folderId, "sams", "its home stays");
  assert.deepEqual(w.doc("s1").placements.map((p) => p.folderId), ["ben-notes"], "Ana's listing moved into Notes");
  assert.equal(roleThere(w.doc("s1"), "ben-notes"), "editor", "keeping its role");
  assert.equal(w.item("s1").root, "ben-notes", "its record is Notes' now");
  assert.deepEqual(stateOf(w, "s1"), ["synced", undefined, "ben/s1.md"]);
  assert.deepEqual(docIds(w), ["note", "other", "s1"], "nothing new came in for GitHub's copy");
  assert.equal(w.files()["ben/s1.md"], bytes);
});

for (const who of ["ana", "ben"]) {
  test(`a move into another mapping counts as ${who === "ana" ? "neither a removal from the first, for the breaker, nor a file new in the second, when one person owns both" : "a removal behind the breaker, plus new documents in the second, between two owners"} (ruling R85)`, async () => {
    const w = who === "ana" ? anasTwo() : world({ maps: ["hb", "ben"] });
    // Handbook holds three, two of which GitHub moves: as removals, two of three trip its breaker. The third keeps docs a folder on
    // GitHub, which would otherwise read as gone before anything is planned.
    w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
    w.publish("memo", "hb", { title: "Memo", ...md("# Memo\n") });
    w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
    w.publish("note", "ben-notes", { title: "Note", by: who, ...md("# Note\n") });
    await w.pass();
    w.push({ "docs/plan.md": null, "docs/memo.md": null, "ben/plan.md": "# Plan\n", "ben/memo.md": "# Memo\n" }, { renames: { "docs/plan.md": "ben/plan.md", "docs/memo.md": "ben/memo.md" } });
    for (let i = 0; i < 2; i++) {
      w.clock += MIN;
      await w.pass();
    }
    const fresh = docIds(w).filter((id) => !["memo", "note", "other", "plan"].includes(id));
    if (who === "ana") {
      assert.equal(w.mapping("hb").state, "connected", "the breaker never tripped");
      for (const id of ["plan", "memo"]) {
        assert.deepEqual([w.doc(id).folderId, w.doc(id).trashed, w.item(id).root], ["ben-notes", undefined, "ben-notes"], id);
        assert.deepEqual(stateOf(w, id), ["synced", undefined, `ben/${id}.md`], id);
      }
      assert.deepEqual(fresh, [], "nothing new came in");
      assert.equal(w.mapping("ben-notes").arriving, undefined, "and nothing waits to");
      assert.deepEqual((w.mapping("ben-notes").attention ?? []).filter((a) => a.docId === undefined), [], "nor is listed as not coming in");
    } else {
      assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason, w.mapping("hb").deletes?.count], ["paused", "deletes", 2], "two of three removals trip it");
      for (const id of ["plan", "memo"]) assert.deepEqual([w.doc(id).folderId, w.doc(id).trashed], ["hb", undefined], id);
      assert.deepEqual(fresh.map((id) => [w.doc(id).folderId, w.doc(id).ownerUid]), [["ben-notes", "u-ben"], ["ben-notes", "u-ben"]], "each file is new in Ben's folder, and his");
    }
  });
}

test("a document moved into another mapping of the same owner is that mapping's once the move is made, even while its edit waits, compared from that mapping's base (rulings R85, 5a-R10)", async () => {
  const w = anasTwo();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  w.publish("note", "ben-notes", { title: "Note", ...md("# Note\n") });
  await w.pass();
  // A pending suggestion refuses GitHub's edit, never its move, which is no edit: the record that waits is the one the move left.
  w.store.set("docs/plan/versions/v1/annotations/s1", { resolved: false, suggestion: { state: "pending" }, anchor: { exact: "Plan" } });
  w.push({ "docs/plan.md": null, "ben/plan.md": "# Plan, moved\n" }, { renames: { "docs/plan.md": "ben/plan.md" } });
  // Notes still compares from the branch's first head, as one with something left would; Handbook from the connection's.
  const base = w.commits().at(-1).sha;
  w.mapping("ben-notes").seenSha = base;
  assert.notEqual(base, w.mapping("hb").seenSha ?? w.conn().headSha, "the two compare from heads of their own");
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.doc("plan").folderId, w.doc("plan").currentVersion], ["ben-notes", "v1"], "moved, its edit waiting");
  assert.deepEqual(stateOf(w, "plan"), ["held", "suggestion", "docs/plan.md"]);
  assert.deepEqual([w.item("plan").root, w.item("plan").moved, w.item("plan").over], ["ben-notes", "ben/plan.md", base], "its record Notes', keeping GitHub's place, compared from Notes' base");
  // The suggestion settled, the next pass takes the edit there, as Notes'.
  w.store.get("docs/plan/versions/v1/annotations/s1").resolved = true;
  w.store.get("docs/plan/versions/v1/annotations/s1").suggestion.state = "rejected";
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("plan").currentVersion, "v2");
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "ben/plan.md"]);
  assert.equal(w.item("plan").root, "ben-notes");
  assert.equal(w.files()["ben/plan.md"], "# Plan, moved\n");
});

test("a rename into another mapping of the same owner that only that mapping's compare names is followed: each keeps its own base (ruling R85)", async () => {
  const w = anasTwo();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  w.publish("note", "ben-notes", { title: "Note", ...md("# Note\n") });
  await w.pass();
  const before = w.head().sha;
  w.push({ "docs/plan.md": null, "ben/plan.md": "# Plan\n" }, { renames: { "docs/plan.md": "ben/plan.md" } });
  // Handbook compares from the head the move made, so its compare names nothing; Notes still compares from the head before it.
  w.mapping("hb").seenSha = w.head().sha;
  w.conn().headSha = w.head().sha;
  w.mapping("ben-notes").seenSha = before;
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.doc("plan").folderId, w.doc("plan").trashed, w.item("plan")?.root], ["ben-notes", undefined, "ben-notes"], "followed into Notes, never put in the Trash");
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "ben/plan.md"]);
  assert.deepEqual(docIds(w), ["note", "other", "plan"], "nothing new came in");
});

test("a folder GitHub moved whole into another mapping of the same owner moves there with what it holds, each record that mapping's (ruling R85)", async () => {
  const w = anasTwo();
  w.publish("a", "guides", { title: "A", ...md("# A\n") });
  w.publish("b", "guides", { title: "B", ...md("# B\n") });
  w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  w.publish("note", "ben-notes", { title: "Note", ...md("# Note\n") });
  await w.pass();
  // B is edited on the way, which a pending suggestion holds: its record is the one the folder's move left, Notes'.
  w.store.set("docs/b/versions/v1/annotations/s1", { resolved: false, suggestion: { state: "pending" }, anchor: { exact: "B" } });
  w.push({ "docs/Guides/a.md": null, "docs/Guides/b.md": null, "ben/Guides/a.md": "# A\n", "ben/Guides/b.md": "# B, edited\n" }, { renames: { "docs/Guides/a.md": "ben/Guides/a.md", "docs/Guides/b.md": "ben/Guides/b.md" } });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.store.get("folders/guides").parentId, w.store.get("folders/guides").trashed], ["ben-notes", undefined], "Guides moved into Notes, whole");
  assert.equal(w.store.get("folders/guides").sync?.root, "ben-notes", "and syncs through Notes");
  for (const id of ["a", "b"]) assert.deepEqual([w.doc(id).folderId, w.doc(id).trashed, w.item(id).root], ["guides", undefined, "ben-notes"], id);
  assert.deepEqual(stateOf(w, "a"), ["synced", undefined, "ben/Guides/a.md"]);
  assert.deepEqual([stateOf(w, "b")[0], stateOf(w, "b")[1], w.item("b").moved], ["held", "suggestion", "ben/Guides/b.md"], "B waits for its suggestion, its record Notes' already");
  assert.deepEqual(docIds(w), ["a", "b", "note", "other"], "nothing new came in");
});

test("a pass that stops after taking a document into another mapping of the same owner, before its record became that mapping's, loses nothing of GitHub's: the next takes GitHub's edit (ruling R85)", async () => {
  const w = anasTwo();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  w.publish("note", "ben-notes", { title: "Note", ...md("# Note\n") });
  await w.pass();
  w.push({ "docs/plan.md": null, "ben/plan.md": "# Plan, moved\n" }, { renames: { "docs/plan.md": "ben/plan.md" } });
  // As a pass leaves it that stops right after the move: GitHub's place written ahead, the document moved, its record still Handbook's.
  w.item("plan").moved = "ben/plan.md";
  await w.run(() => require("../lib/lib/management.js").moveDocument(anasCtx(w), "plan", "ben-notes"));
  assert.equal(w.item("plan").root, "hb");
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("plan").currentVersion, "v2", "GitHub's edit came in");
  assert.equal(w.files()["ben/plan.md"], "# Plan, moved\n", "and was never sent over");
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "ben/plan.md"]);
  assert.equal(w.item("plan").root, "ben-notes", "its record is Notes' once the send agrees it");
  assert.deepEqual(docIds(w), ["note", "other", "plan"]);
});

/** GitHub refusing every compare from now on, as one it can't give: only a place a record keeps can still say where a document went. */
const noCompares = (w) => w.tap({ before: (req, path) => (req.method === "GET" && path.includes("/compare/") ? { status: 404, headers: {}, body: JSON.stringify({ message: "Not Found" }) } : undefined) });
/** Ana's own manage op on one of her mappings. */
const manageAs = (w, op, root) => w.run(() => require("../lib/lib/github/mappings.js").manageMapping(anasCtx(w), op, root));
/** The branch's files beneath `dir`, path to text. */
const filesIn = (w, dir) => Object.fromEntries(Object.entries(w.files()).filter(([p]) => p.startsWith(`${dir}/`)));

test("a document GitHub moved into a paused folder of the same owner keeps its file there while it is in the Trash, as the Trash page says", async () => {
  const w = anasTwo();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  w.publish("note", "ben-notes", { title: "Note", ...md("# Note\n") });
  await w.pass();
  await manageAs(w, "pause", "ben-notes");
  w.push({ "docs/plan.md": null, "ben/plan.md": "# Plan, moved\n" }, { renames: { "docs/plan.md": "ben/plan.md" } });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "plan").slice(0, 2), ["held", "folder-paused"]);
  w.doc("plan").trashed = { at: w.clock, by: "u-ana" };
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.pass();
    assert.equal(w.files()["ben/plan.md"], "# Plan, moved\n", `pass ${i + 1}: nothing of it is taken off GitHub`);
  }
});

test("GitHub's move into another mapping of the same owner that is paused waits for it, never the Trash, and follows once it is resumed, whatever compare says by then (ruling 5a-R12)", async () => {
  const w = anasTwo();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  w.publish("note", "ben-notes", { title: "Note", ...md("# Note\n") });
  w.store.set("docs/plan/versions/v1/annotations/t1", { resolved: false, anchor: { exact: "Plan" }, authorEmail: "ana@example.com" });
  await w.pass();
  await manageAs(w, "pause", "ben-notes");
  w.push({ "docs/plan.md": null, "ben/plan.md": "# Plan, moved\n" }, { renames: { "docs/plan.md": "ben/plan.md" } });
  const notes = filesIn(w, "ben");
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.pass();
  }
  assert.deepEqual([w.doc("plan").folderId, w.doc("plan").trashed, w.doc("plan").currentVersion], ["hb", undefined, "v1"], "it waits in Handbook, never in the Trash");
  assert.deepEqual([...stateOf(w, "plan"), w.doc("plan").sync.detail], ["held", "folder-paused", "docs/plan.md", ["ben"]], "waiting for Notes on GitHub");
  assert.deepEqual([w.item("plan").root, w.item("plan").moved], ["hb", "ben/plan.md"], "its record keeps GitHub's place in Notes");
  assert.equal(w.mapping("hb").state, "connected", "no removal for the breaker to weigh");
  assert.deepEqual(filesIn(w, "ben"), notes, "and nothing in Notes on GitHub is touched");
  // Resumed, while GitHub no longer gives any compare: the place its record keeps says where it went.
  noCompares(w);
  await manageAs(w, "resume", "ben-notes");
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.pass();
  }
  assert.deepEqual([w.doc("plan").folderId, w.doc("plan").trashed, w.doc("plan").currentVersion], ["ben-notes", undefined, "v2"], "the same document, followed into Notes with GitHub's edit");
  assert.deepEqual(w.store.get("docs/plan/versions/v1/annotations/t1").anchor, { exact: "Plan" }, "its comments with it");
  assert.equal(w.item("plan").root, "ben-notes");
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "ben/plan.md"]);
  assert.deepEqual(docIds(w), ["note", "other", "plan"], "and the file never came in as a new document");
  assert.equal(w.files()["ben/plan.md"], "# Plan, moved\n");
});

test("a pass that stops after taking a document into another mapping of the same owner never sends Bikeshed's copy over GitHub's edit while that edit waits (ruling R85)", async () => {
  const w = anasTwo();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  w.publish("note", "ben-notes", { title: "Note", ...md("# Note\n") });
  await w.pass();
  w.push({ "docs/plan.md": null, "ben/plan.md": "# Plan, moved\n" }, { renames: { "docs/plan.md": "ben/plan.md" } });
  // As a pass leaves it that stops right after the move: GitHub's place written ahead, the document moved, its record still Handbook's.
  w.item("plan").moved = "ben/plan.md";
  await w.run(() => require("../lib/lib/management.js").moveDocument(anasCtx(w), "plan", "ben-notes"));
  // A pending suggestion refuses GitHub's edit: the document waits for it, and nothing of Bikeshed's goes over GitHub's.
  w.store.set("docs/plan/versions/v1/annotations/s1", { resolved: false, suggestion: { state: "pending" }, anchor: { exact: "Plan" } });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["ben/plan.md"], "# Plan, moved\n", "GitHub's edit stays on GitHub");
  assert.deepEqual([w.doc("plan").currentVersion, ...stateOf(w, "plan").slice(0, 2)], ["v1", "held", "suggestion"]);
  assert.deepEqual([w.item("plan").root, w.item("plan").moved], ["ben-notes", "ben/plan.md"], "its record is Notes' now, keeping GitHub's place");
});

test("after a pass stops between taking a document into another mapping of the same owner and its record write, nothing is written or deleted in that mapping while it is paused, and the move completes once it is resumed (ruling 5a-R13)", async () => {
  const w = anasTwo();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  w.publish("note", "ben-notes", { title: "Note", ...md("# Note\n") });
  await w.pass();
  w.push({ "docs/plan.md": null, "ben/plan.md": "# Plan, moved\n" }, { renames: { "docs/plan.md": "ben/plan.md" } });
  w.item("plan").moved = "ben/plan.md";
  await w.run(() => require("../lib/lib/management.js").moveDocument(anasCtx(w), "plan", "ben-notes"));
  await manageAs(w, "pause", "ben-notes");
  const notes = filesIn(w, "ben");
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.pass();
  }
  assert.deepEqual(filesIn(w, "ben"), notes, "nothing in Notes on GitHub is written or deleted while it is paused");
  assert.deepEqual([w.item("plan")?.root, w.item("plan")?.moved], ["hb", "ben/plan.md"], "its record waits as the pass left it");
  assert.deepEqual([w.doc("plan").folderId, w.doc("plan").currentVersion], ["ben-notes", "v1"], "and so does the document, in Notes");
  await manageAs(w, "resume", "ben-notes");
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.doc("plan").folderId, w.doc("plan").currentVersion], ["ben-notes", "v2"], "the move completes, with GitHub's edit");
  assert.equal(w.item("plan").root, "ben-notes", "its record Notes'");
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "ben/plan.md"]);
  assert.equal(w.files()["ben/plan.md"], "# Plan, moved\n");
  assert.deepEqual(docIds(w), ["note", "other", "plan"]);
});

/** Notes' entries for pages that don't come in, or wait: those with no document. */
const pagesOf = (w, root) => (w.mapping(root)?.attention ?? []).filter((a) => a.docId === undefined).map((a) => [a.path, a.state, a.reason, a.detail]);
/** Plan in Handbook, with a comment, Other beside it, and Note in Notes, all sent once. */
async function threeSent(w) {
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  w.publish("note", "ben-notes", { title: "Note", ...md("# Note\n") });
  w.store.set("docs/plan/versions/v1/annotations/t1", { resolved: false, anchor: { exact: "Plan" }, authorEmail: "ana@example.com" });
  await w.pass();
}
const passes = async (w, n) => {
  for (let i = 0; i < n; i++) {
    w.clock += MIN;
    await w.pass();
  }
};

test("GitHub's move out of a paused mapping into another of the same owner never comes in there as a new document: the file waits, claimed, and its document follows once the first is resumed, whatever compare says by then (ruling 5a-R15)", async () => {
  const w = anasTwo();
  await threeSent(w);
  await manageAs(w, "pause", "hb");
  w.push({ "docs/plan.md": null, "ben/plan.md": "# Plan, moved\n" }, { renames: { "docs/plan.md": "ben/plan.md" } });
  await passes(w, 2);
  assert.deepEqual(docIds(w), ["note", "other", "plan"], "nothing new came in for it");
  assert.deepEqual([w.doc("plan").folderId, w.doc("plan").trashed], ["hb", undefined], "it waits in Handbook");
  assert.deepEqual(pagesOf(w, "ben-notes"), [["ben/plan.md", "held", "folder-paused", ["docs"]]], "Notes says the file waits for Handbook");
  assert.deepEqual(Object.keys(w.mapping("ben-notes").parked ?? {}), ["plan"], "Notes remembers it");
  // Notes reads on, so its own compare no longer names the move: what it remembers still keeps the file out.
  w.push({ "ben/note.md": "# Note, edited\n" });
  await passes(w, 2);
  assert.deepEqual(docIds(w), ["note", "other", "plan"], "still nothing new");
  noCompares(w);
  await manageAs(w, "resume", "hb");
  await passes(w, 2);
  assert.deepEqual([w.doc("plan").folderId, w.doc("plan").trashed, w.doc("plan").currentVersion], ["ben-notes", undefined, "v2"], "the same document, followed into Notes with GitHub's edit");
  assert.deepEqual(w.store.get("docs/plan/versions/v1/annotations/t1").anchor, { exact: "Plan" }, "its comments with it");
  assert.equal(w.item("plan").root, "ben-notes");
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "ben/plan.md"]);
  assert.deepEqual(docIds(w), ["note", "other", "plan"], "and nothing came in for its file");
  assert.equal(w.mapping("ben-notes").parked, undefined, "Notes no longer remembers it");
  assert.deepEqual(pagesOf(w, "ben-notes"), []);
});

test("GitHub's move out of a mapping its breaker paused into another of the same owner waits too, and follows once the breaker is answered (ruling 5a-R15)", async () => {
  const w = anasTwo();
  w.publish("memo", "hb", { title: "Memo", ...md("# Memo\n") });
  w.publish("memo2", "hb", { title: "Memo 2", ...md("# Memo 2\n") });
  await threeSent(w);
  // Two of four removed: Handbook's breaker trips.
  w.push({ "docs/memo.md": null, "docs/memo-2.md": null });
  await passes(w, 1);
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason], ["paused", "deletes"]);
  w.push({ "docs/plan.md": null, "ben/plan.md": "# Plan\n" }, { renames: { "docs/plan.md": "ben/plan.md" } });
  await passes(w, 2);
  assert.deepEqual(docIds(w), ["memo", "memo2", "note", "other", "plan"], "nothing new came in for it");
  assert.deepEqual(pagesOf(w, "ben-notes"), [["ben/plan.md", "held", "folder-paused", ["docs"]]]);
  await manageAs(w, "applyDeletes", "hb");
  await passes(w, 2);
  assert.deepEqual([w.doc("plan").folderId, w.doc("plan").trashed, w.item("plan").root], ["ben-notes", undefined, "ben-notes"], "followed into Notes");
  assert.deepEqual(docIds(w), ["memo", "memo2", "note", "other", "plan"], "and nothing came in for its file");
});

test("moving every document of one mapping into another of the same owner follows each in the pass that finds the first folder gone: the same documents, with their comments, nothing new (ruling 5a-R15)", async () => {
  const w = anasTwo();
  await threeSent(w);
  w.store.set("docs/other/versions/v1/annotations/t2", { resolved: false, anchor: { exact: "Other" }, authorEmail: "ana@example.com" });
  // Everything of docs goes to ben: docs is gone from GitHub, which pauses Handbook path-gone before anything of it is planned.
  w.push({ "docs/plan.md": null, "docs/other.md": null, "ben/plan.md": "# Plan\n", "ben/other.md": "# Other\n" }, { renames: { "docs/plan.md": "ben/plan.md", "docs/other.md": "ben/other.md" } });
  await passes(w, 1);
  for (const id of ["plan", "other"]) {
    assert.deepEqual([w.doc(id).folderId, w.doc(id).trashed, w.item(id)?.root], ["ben-notes", undefined, "ben-notes"], `${id} followed into Notes`);
  }
  assert.deepEqual(docIds(w), ["note", "other", "plan"], "nothing new came in");
  await passes(w, 2);
  for (const id of ["plan", "other"]) assert.deepEqual(stateOf(w, id), ["synced", undefined, `ben/${id}.md`], id);
  assert.deepEqual([w.store.get("docs/plan/versions/v1/annotations/t1").anchor, w.store.get("docs/other/versions/v1/annotations/t2").anchor], [{ exact: "Plan" }, { exact: "Other" }], "their comments with them");
  assert.deepEqual(docIds(w), ["note", "other", "plan"]);
  assert.equal(w.mapping("hb").state, "connected", "Handbook, its records all gone with them, names nothing gone and resumes");
});

test("a file waiting in a mapping for its document's paused mapping comes in as new once that mapping is removed (ruling 5a-R15)", async () => {
  const w = anasTwo();
  await threeSent(w);
  await manageAs(w, "pause", "hb");
  w.push({ "docs/plan.md": null, "ben/plan.md": "# Plan, moved\n" }, { renames: { "docs/plan.md": "ben/plan.md" } });
  await passes(w, 2);
  assert.deepEqual(docIds(w), ["note", "other", "plan"]);
  await manageAs(w, "remove", "hb");
  await passes(w, 3);
  assert.equal(w.mapping("hb"), undefined, "Handbook no longer syncs");
  const fresh = docIds(w).filter((id) => !["note", "other", "plan"].includes(id));
  assert.deepEqual(fresh.map((id) => [w.doc(id).folderId, w.doc(id).sync?.path]), [["ben-notes", "ben/plan.md"]], "the file came in as a new document");
  assert.deepEqual([w.doc("plan").folderId, w.doc("plan").trashed], ["hb", undefined], "and the first stays in Handbook");
  assert.equal(w.mapping("ben-notes").parked, undefined);
});

test("a file waiting in a mapping for its document's paused mapping comes in as new once that document is deleted for good (ruling 5a-R15)", async () => {
  const w = anasTwo();
  await threeSent(w);
  await manageAs(w, "pause", "hb");
  w.push({ "docs/plan.md": null, "ben/plan.md": "# Plan, moved\n" }, { renames: { "docs/plan.md": "ben/plan.md" } });
  await passes(w, 2);
  assert.deepEqual(docIds(w), ["note", "other", "plan"]);
  Object.assign(w.doc("plan"), { trashed: { at, by: "u-ana", batch: "b1" }, purgedAt: at });
  await passes(w, 2);
  const fresh = docIds(w).filter((id) => !["note", "other", "plan"].includes(id));
  assert.deepEqual(fresh.map((id) => [w.doc(id).folderId, w.doc(id).sync?.path]), [["ben-notes", "ben/plan.md"]], "the file came in as a new document");
  assert.equal(w.mapping("ben-notes").parked, undefined, "and nothing waits for the one deleted");
});

test("a file waiting in a mapping for its document's paused mapping, renamed into a never-sent bundle's directory there, stays that document's: the bundle waits, no pull request takes the file (rulings 5a-R15, 5a-R38)", async () => {
  // What Notes remembers of Handbook's record is that record's, waiting, as the send reads the bundle's directory beside it
  // (send.ts `ownedByRecords`): never an AGENTS.md more of the bundle's, which a taken pull request would delete from GitHub.
  const w = anasTwo();
  await threeSent(w);
  await manageAs(w, "pause", "hb");
  w.publish("guide", "ben-notes", { title: "Guide", files: { "index.md": "# Guide\n", "index.html": "<p>Guide</p>", "shot.png": PNG }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  w.push({ "ben/guide/index.md": "# Guide\n", "ben/guide/shot.png": PNG, "docs/plan.md": null, "ben/guide/AGENTS.md": "# Plan, moved\n" }, { renames: { "docs/plan.md": "ben/guide/AGENTS.md" } });
  const head = w.head().sha;
  const github = w.files();
  for (let i = 0; i < 3; i++) {
    w.clock += MIN;
    await w.pass();
    assert.deepEqual(Object.keys(w.mapping("ben-notes").parked ?? {}), ["plan"], `pass ${i + 1}: Notes remembers it`);
    assert.deepEqual([stateOf(w, "guide"), w.doc("guide").sync.detail], [["held", "taken-on-github", "ben/guide"], ["ben/guide/AGENTS.md"]], `pass ${i + 1}: the bundle waits, naming it`);
    assert.deepEqual([(w.gh.state.pulls[101] ?? []).length, w.head().sha, w.files()], [0, head, github], `pass ${i + 1}: no pull request, nothing written`);
    assert.deepEqual([w.doc("plan").folderId, w.doc("plan").trashed, w.doc("guide").currentVersion, docIds(w)], ["hb", undefined, "v1", ["guide", "note", "other", "plan"]], `pass ${i + 1}: nothing taken in or put in the Trash`);
    assert.deepEqual(pagesOf(w, "ben-notes"), [["ben/guide", "refused", "taken-in-bikeshed", ["guide.md"]], ["ben/guide/AGENTS.md", "held", "folder-paused", ["docs"]]], `pass ${i + 1}: ingest reads the directory as the send does, never the bundle's own, so GitHub's directory waits beside the file waiting for Handbook`);
  }
});

/** Passes that may throw, as a pass a wait GitHub asked for stops: each error's message, in order. */
const passesThrough = async (w, n) => {
  const errors = [];
  for (let i = 0; i < n; i++) {
    w.clock += MIN;
    try {
      await w.pass();
    } catch (error) {
      errors.push(String(error?.message ?? error));
    }
  }
  return errors;
};

test("a loop that stops before following a move out of a resumed mapping never loses where it went: the next follows it, whatever compare says (ruling 5a-R16)", async () => {
  const w = anasTwo();
  await threeSent(w);
  await manageAs(w, "pause", "hb");
  w.push({ "docs/plan.md": null, "ben/plan.md": "# Plan, moved\n" }, { renames: { "docs/plan.md": "ben/plan.md" } });
  await passes(w, 2);
  w.push({ "ben/note.md": "# Note, edited\n" });
  await passes(w, 2);
  assert.deepEqual(Object.keys(w.mapping("ben-notes").parked ?? {}), ["plan"]);
  await manageAs(w, "resume", "hb");
  // No compare from now on, and the first file read of the loop that resumes Handbook answered with a wait: that loop stops.
  let once = true;
  w.tap({
    before: (req, path) => {
      if (req.method === "GET" && path.includes("/compare/")) return { status: 404, headers: {}, body: JSON.stringify({ message: "Not Found" }) };
      if (once && req.method === "GET" && path.includes("/git/blobs/")) {
        once = false;
        return { status: 429, headers: { "retry-after": "60" }, body: "{}" };
      }
      return undefined;
    },
  });
  const stopped = await passesThrough(w, 1);
  assert.equal(stopped.length, 1, "the loop stopped");
  assert.equal(w.item("plan").moved, "ben/plan.md", "its record keeps where it went before Notes lets the claim go");
  w.clock += 5 * MIN;
  assert.deepEqual(await passesThrough(w, 3), []);
  assert.deepEqual([w.doc("plan").folderId, w.doc("plan").trashed, w.doc("plan").currentVersion], ["ben-notes", undefined, "v2"], "the same document, followed");
  assert.deepEqual(docIds(w), ["note", "other", "plan"], "and nothing new came in");
});

/**
 * Plan claimed in Notes, where GitHub moved it while Handbook was paused, Notes' compare having moved on since: then Ana resumes
 * Handbook, and the same window renames the claimed file within Notes, before any pass. `edit` is what the rename brings.
 */
async function claimedThenRenamed(w, edit = "# Plan\n") {
  await threeSent(w);
  await manageAs(w, "pause", "hb");
  w.push({ "docs/plan.md": null, "ben/plan.md": "# Plan\n" }, { renames: { "docs/plan.md": "ben/plan.md" } });
  await passes(w, 2);
  w.push({ "ben/note.md": "# Note, edited\n" });
  await passes(w, 2);
  assert.equal(w.mapping("ben-notes").parked?.plan?.place, "ben/plan.md", "Notes remembers where it claimed it");
  const notesBase = w.mapping("ben-notes").seenSha;
  await manageAs(w, "resume", "hb");
  w.push({ "ben/plan.md": null, "ben/archive/plan.md": edit }, { renames: { "ben/plan.md": "ben/archive/plan.md" } });
  return notesBase;
}
/** Every compare refused but Notes' own, from the head it reads from. */
const onlyNotesCompares = (w, notesBase, also = () => undefined) =>
  w.tap({
    before: (req, path) => {
      if (req.method === "GET" && path.includes("/compare/") && !path.includes(`/compare/${notesBase}...`)) return { status: 404, headers: {}, body: JSON.stringify({ message: "Not Found" }) };
      return also(req, path);
    },
  });
/** Plan, the same document, followed to Notes' archive with its comments, and nothing in the Trash or new beside it. */
function followedToArchive(w, version) {
  assert.deepEqual(docIds(w), ["note", "other", "plan"], "nothing came in as a new document");
  assert.deepEqual(docIds(w).filter((id) => w.doc(id).trashed !== undefined), [], "nothing went to the Trash");
  const [archive] = folders(w, "archive");
  assert.deepEqual([w.doc("plan").folderId, archive?.parentId, w.doc("plan").currentVersion], [archive?.id, "ben-notes", version], "followed into Notes' archive");
  assert.deepEqual(w.store.get("docs/plan/versions/v1/annotations/t1").anchor, { exact: "Plan" }, "its comments with it");
  assert.equal(w.item("plan").root, "ben-notes");
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "ben/archive/plan.md"]);
}

for (const sourceCompare of [true, false]) {
  test(`a claimed file renamed inside the target between the last resting pass and the resume pass keeps its claim when the source's compare is ${sourceCompare ? "usable" : "refused"} (ruling 5a-R15)`, async () => {
    const w = anasTwo();
    const notesBase = await claimedThenRenamed(w);
    if (!sourceCompare) onlyNotesCompares(w, notesBase);
    await passes(w, 4);
    followedToArchive(w, "v1");
  });
}

test("a loop that stops before following a claimed file renamed inside the target, the source's compare refused, never loses where it went (rulings 5a-R15, 5a-R16)", async () => {
  const w = anasTwo();
  const notesBase = await claimedThenRenamed(w, "# Plan, archived\n");
  // The first file read of the loop that resumes Handbook answered with a wait: that loop stops once Notes lets the claim go.
  let once = true;
  onlyNotesCompares(w, notesBase, (req, path) => {
    if (once && req.method === "GET" && path.includes("/git/blobs/")) {
      once = false;
      return { status: 429, headers: { "retry-after": "60" }, body: "{}" };
    }
    return undefined;
  });
  assert.equal((await passesThrough(w, 1)).length, 1, "the loop stopped");
  assert.equal(w.mapping("ben-notes").parked, undefined, "Notes let the claim go");
  assert.equal(w.item("plan").moved, "ben/archive/plan.md", "its record keeps where Notes' compare says it went");
  w.clock += 5 * MIN;
  assert.deepEqual(await passesThrough(w, 3), []);
  followedToArchive(w, "v2");
});

for (const edited of [true, false]) {
  test(`a pass after one that stopped part way through a merge, ${edited ? "with" : "without"} GitHub's edit on the way, finishes it (ruling 5a-R16)`, async () => {
    const w = anasTwo();
    await threeSent(w);
    w.push(
      { "docs/plan.md": null, "docs/other.md": null, "ben/plan.md": edited ? "# Plan, moved\n" : "# Plan\n", "ben/other.md": "# Other\n" },
      { renames: { "docs/plan.md": "ben/plan.md", "docs/other.md": "ben/other.md" } },
    );
    // As the merge pass leaves it that stops right after taking Plan: GitHub's place written ahead, Plan moved, its record Handbook's.
    w.item("plan").moved = "ben/plan.md";
    await w.run(() => require("../lib/lib/management.js").moveDocument(anasCtx(w), "plan", "ben-notes"));
    assert.deepEqual(await passesThrough(w, 3), [], "no pass throws");
    assert.deepEqual(docIds(w), ["note", "other", "plan"], "nothing new came in");
    for (const id of ["plan", "other"]) assert.deepEqual([w.doc(id).folderId, w.item(id).root, ...stateOf(w, id)], ["ben-notes", "ben-notes", "synced", undefined, `ben/${id}.md`], id);
    assert.equal(w.doc("plan").currentVersion, edited ? "v2" : "v1");
  });
}

test("a mapping paused by hand while a pass runs, its folder emptied into another of the same owner, has nothing followed out of it: its files wait, claimed, until it is resumed (ruling 5a-R16)", async () => {
  const w = anasTwo();
  await threeSent(w);
  w.push({ "docs/plan.md": null, "docs/other.md": null, "ben/plan.md": "# Plan\n", "ben/other.md": "# Other\n" }, { renames: { "docs/plan.md": "ben/plan.md", "docs/other.md": "ben/other.md" } });
  // Ana pauses Handbook after the pass listed it, as it reads the branch.
  let paused = false;
  w.tap({
    before: async (req, path) => {
      if (!paused && req.method === "GET" && path.includes("/git/trees/")) {
        paused = true;
        await manageAs(w, "pause", "hb");
      }
      return undefined;
    },
  });
  await passes(w, 2);
  assert.equal(paused, true);
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason === "path-gone"], ["paused", false], "paused by hand, as Ana left it");
  for (const id of ["plan", "other"]) assert.deepEqual([w.doc(id).folderId, w.item(id).root], ["hb", "hb"], `${id} stays in Handbook`);
  assert.deepEqual(docIds(w), ["note", "other", "plan"], "and nothing new came in: its files wait in Notes");
  await manageAs(w, "resume", "hb");
  await passes(w, 3);
  for (const id of ["plan", "other"]) assert.deepEqual([w.doc(id).folderId, w.item(id).root], ["ben-notes", "ben-notes"], `${id} followed once resumed`);
  assert.deepEqual(docIds(w), ["note", "other", "plan"]);
});

test("a document a merge takes whose edit waits is the other mapping's at once, compared from that mapping's base (rulings 5a-R10, 5a-R15)", async () => {
  const w = anasTwo();
  await threeSent(w);
  w.store.set("docs/plan/versions/v1/annotations/s1", { resolved: false, suggestion: { state: "pending" }, anchor: { exact: "Plan" } });
  const base = w.mapping("ben-notes").seenSha ?? w.conn().headSha;
  w.push({ "docs/plan.md": null, "docs/other.md": null, "ben/plan.md": "# Plan, moved\n", "ben/other.md": "# Other\n" }, { renames: { "docs/plan.md": "ben/plan.md", "docs/other.md": "ben/other.md" } });
  await passes(w, 1);
  assert.deepEqual([w.doc("plan").folderId, w.doc("plan").currentVersion, ...stateOf(w, "plan").slice(0, 2)], ["ben-notes", "v1", "held", "suggestion"], "moved with the merge, its edit waiting");
  assert.deepEqual([w.item("plan").root, w.item("plan").moved, w.item("plan").over], ["ben-notes", "ben/plan.md", base], "its record Notes', compared from Notes' base");
});

/** Ana, in her own browser. */
const anasCtx = (w) => ({ db: w.db, caller: { uid: "u-ana", emailLower: "ana@example.com", email: "ana@example.com", channel: "web" }, actor: { uid: "u-ana", email: "ana@example.com", channel: "web" } });
/** Run `act` once, as GitHub's compare is first asked for: while the pass is under way, after it listed what it moves. */
function duringThePass(w, act) {
  let done = false;
  w.tap({
    before: async (req, path) => {
      if (done || req.method !== "GET" || !path.includes("/compare/")) return undefined;
      done = true;
      await act();
      return undefined;
    },
  });
  return () => assert.equal(done, true, "it happened during the pass");
}

test("GitHub's move never overwrites a move its owner made during the pass, out of the synced folder included (ruling R87)", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": null, "docs/Guides/plan.md": "# Plan\n" }, { renames: { "docs/plan.md": "docs/Guides/plan.md" } });
  const happened = duringThePass(w, () => require("../lib/lib/management.js").moveDocument(anasCtx(w), "plan", "plain"));
  await w.pass();
  happened();
  assert.equal(w.doc("plan").folderId, "plain", "her move out stands");
  assert.equal(w.doc("plan").sync, undefined, "and it is marked by no tree");
  assert.deepEqual(w.doc("plan").members, ["ana@example.com"]);
  assert.equal(w.files()["docs/Guides/plan.md"], undefined, "it left the tree, so GitHub's copy goes from where GitHub put it (ruling R64)");
  assert.equal(w.files()["docs/plan.md"], undefined, "and nothing is sent back");
  assert.equal(eventsOf(w, "plan").filter((e) => e.actor?.channel === "github").length, 0, "GitHub wrote nothing of it");
});

test("GitHub's rename never overwrites a name given in Bikeshed during the pass: Bikeshed's name wins, and it waits as changed on both sides (ruling R87)", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": null, "docs/roadmap.md": "# Plan\n" }, { renames: { "docs/plan.md": "docs/roadmap.md" } });
  const happened = duringThePass(w, () => require("../lib/lib/management.js").renameFile(anasCtx(w), "plan", "mine.md", { typed: true }));
  await w.pass();
  happened();
  assert.equal(w.doc("plan").fileName, "mine.md");
  assert.deepEqual(stateOf(w, "plan").slice(0, 2), ["held", "changed-on-github"]);
  assert.equal(w.item("plan").moved, "docs/roadmap.md", "GitHub's place stays known");
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "docs/other.md", "docs/roadmap.md"], "nothing sent beside GitHub's copy");
});

test("GitHub's rename of a folder never overwrites a name or a parent given in Bikeshed during the pass (ruling R87)", async () => {
  const w = world();
  w.publish("a", "guides", { title: "A", ...md("# A\n") });
  w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  await w.pass();
  w.clock += MIN;
  w.push({ "docs/Guides/a.md": null, "docs/Archive/a.md": "# A\n" }, { renames: { "docs/Guides/a.md": "docs/Archive/a.md" } });
  const happened = duringThePass(w, () => require("../lib/lib/management.js").organizeFolder(anasCtx(w), "guides", "rename", { name: "Manuals" }));
  await w.pass();
  happened();
  assert.deepEqual([w.store.get("folders/guides").name, w.store.get("folders/guides").parentId], ["Manuals", "hb"], "her name stands");
  assert.equal(w.doc("a").folderId, "guides");
  assert.deepEqual(stateOf(w, "a").slice(0, 2), ["held", "changed-on-github"], "moved on both sides, Bikeshed's place wins");
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "docs/Archive/a.md", "docs/other.md"], "nothing sent beside GitHub's copy");
});

test("GitHub's move of a folder never leaves its copy of a document its owner moved out of the folder during the pass: Bikeshed's place wins, and it waits as changed on both sides (ruling R87)", async () => {
  // Seed 20261563 of the fuzz, made small: the pass moves the folder as it listed it, with the document still inside.
  const w = world();
  w.publish("a", "guides", { title: "A", ...md("# A\n") });
  w.publish("b", "guides", { title: "B", ...md("# B\n") });
  w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  await w.pass();
  w.clock += MIN;
  w.push({ "docs/Guides/a.md": null, "docs/Guides/b.md": null, "docs/Manuals/a.md": "# A\n", "docs/Manuals/b.md": "# B\n" }, { renames: { "docs/Guides/a.md": "docs/Manuals/a.md", "docs/Guides/b.md": "docs/Manuals/b.md" } });
  const happened = duringThePass(w, () => require("../lib/lib/management.js").moveDocument(anasCtx(w), "a", "hb"));
  await w.pass();
  happened();
  assert.equal(w.store.get("folders/guides").name, "Manuals", "the folder followed GitHub");
  assert.equal(w.doc("a").folderId, "hb", "her move stands");
  assert.deepEqual(stateOf(w, "a").slice(0, 2), ["held", "changed-on-github"], "moved on both sides, Bikeshed's place wins");
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "docs/Manuals/a.md", "docs/Manuals/b.md", "docs/other.md"], "nothing sent beside GitHub's copy, so it is on GitHub once");
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "a").slice(0, 2), ["held", "changed-on-github"], "and so it stays");
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "docs/Manuals/a.md", "docs/Manuals/b.md", "docs/other.md"]);
});

test("a document a pass took with its folder where GitHub moved it, before its record caught up, and that its owner moves out during the next pass, waits as changed on both sides, on GitHub once (ruling R87)", async () => {
  // Seed 20261566 of the fuzz, made small: the next pass finds it where its record keeps GitHub's place, with nothing to do.
  const w = world();
  w.publish("a", "guides", { title: "A", ...md("# A\n") });
  w.publish("b", "guides", { title: "B", ...md("# B\n") });
  w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  await w.pass();
  w.clock += MIN;
  w.push({ "docs/Guides/a.md": null, "docs/Guides/b.md": null, "docs/Manuals/a.md": "# A\n", "docs/Manuals/b.md": "# B\n" }, { renames: { "docs/Guides/a.md": "docs/Manuals/a.md", "docs/Guides/b.md": "docs/Manuals/b.md" } });
  await passDyingAfter(w, "folders/guides");
  assert.equal(w.store.get("folders/guides").name, "Manuals");
  assert.deepEqual([w.item("a").path, w.item("a").moved], ["docs/Guides/a.md", "docs/Manuals/a.md"], "its record not caught up");
  // GitHub edits b, which the next pass brings home, so the send reads both trees again after Ana's move.
  w.push({ "docs/Manuals/b.md": "# B, edited\n" });
  const happened = duringThePass(w, () => require("../lib/lib/management.js").moveDocument(anasCtx(w), "a", "hb"));
  await w.pass();
  happened();
  assert.equal(w.doc("b").currentVersion, "v2");
  assert.equal(w.doc("a").folderId, "hb", "her move stands");
  assert.deepEqual(stateOf(w, "a").slice(0, 2), ["held", "changed-on-github"]);
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "docs/Manuals/a.md", "docs/Manuals/b.md", "docs/other.md"], "nothing sent beside GitHub's copy, so it is on GitHub once");
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "a").slice(0, 2), ["held", "changed-on-github"], "and so it stays");
});

test("a move Bikeshed made and hasn't sent survives a pass that also sees GitHub move the file: into a folder GitHub moved it into too and then renamed, it is agreed there, and stays in that folder when GitHub moves the folder again (ruling R87)", async () => {
  // Seed 93000138 of the fuzz, made small: the pass weighed where Bikeshed had it before its folder followed GitHub, held it, and
  // the next pass read its place as one a pass had followed GitHub to, so GitHub's next move took it out of the folder Ana chose.
  const w = world();
  w.publish("a", "hb", { title: "A", ...md("# A\n") });
  w.publish("b", "guides", { title: "B", ...md("# B\n") });
  w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  await w.pass();
  w.clock += MIN;
  await require("../lib/lib/management.js").moveDocument(anasCtx(w), "a", "guides");
  w.push({ "docs/a.md": null, "docs/Guides/b.md": null, "docs/Manuals/a.md": "# A\n", "docs/Manuals/b.md": "# B\n" }, { renames: { "docs/a.md": "docs/Manuals/a.md", "docs/Guides/b.md": "docs/Manuals/b.md" } });
  await w.pass();
  assert.equal(w.store.get("folders/guides").name, "Manuals", "the folder followed GitHub");
  assert.equal(w.doc("a").folderId, "guides");
  assert.deepEqual(stateOf(w, "a"), ["synced", undefined, "docs/Manuals/a.md"], "both sides have it in that folder: agreed, nothing waits");
  w.clock += MIN;
  w.push({ "docs/Manuals/a.md": null, "docs/Manuals/b.md": null, "docs/Handbooks/a.md": "# A\n", "docs/Handbooks/b.md": "# B\n" }, { renames: { "docs/Manuals/a.md": "docs/Handbooks/a.md", "docs/Manuals/b.md": "docs/Handbooks/b.md" } });
  await w.pass();
  assert.equal(w.store.get("folders/guides").name, "Handbooks", "the folder followed GitHub again");
  assert.equal(w.doc("a").folderId, "guides", "her move stands: it is in the folder she put it in");
  assert.deepEqual(folders(w, "Handbooks").map((f) => f.id), ["guides"], "no second folder");
  assert.deepEqual(stateOf(w, "a"), ["synced", undefined, "docs/Handbooks/a.md"]);
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "docs/Handbooks/a.md", "docs/Handbooks/b.md", "docs/other.md"]);
});

for (const [label, ana] of [["can't read", null], ["can only read", "viewer"]]) {
  test(`a move into a folder its owner ${label} waits as move-refused-on-github, never as an edit right on the document she has`, async () => {
    const w = await sentPlan();
    // Ben's folder inside Handbook, which Ana ${label}.
    const locked = folder("locked", "Locked", "hb", ["hb"], "ben", { sync: IN("hb") });
    if (ana) Object.assign(locked, { viewers: ["ana@example.com"], members: [...locked.members, "ana@example.com"] });
    w.store.set("folders/locked", locked);
    w.push({ "docs/plan.md": null, "docs/Locked/plan.md": "# Plan\n" }, { renames: { "docs/plan.md": "docs/Locked/plan.md" } });
    await w.pass();
    assert.equal(w.doc("plan").folderId, "hb");
    assert.deepEqual(stateOf(w, "plan"), ["held", "move-refused-on-github", "docs/plan.md"]);
    assert.deepEqual(w.doc("plan").sync.detail, ["docs/Locked/plan.md"]);
  });
}

test("a move into a folder Bikeshed lacks makes the folder with GitHub's name, and a second pass makes no other", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": null, "docs/other.md": null, "docs/Old notes/plan.md": "# Plan\n", "docs/Old notes/other.md": "# Other\n" });
  await w.pass();
  const made = folders(w, "Old notes");
  assert.equal(made.length, 1, "one folder for both");
  assert.equal(made[0].parentId, "hb");
  assert.equal(made[0].ownerUid, "u-ana");
  assert.deepEqual([made[0].sync.root, made[0].sync.conn], ["hb", C], "part of the synced tree from the start");
  for (const id of ["plan", "other"]) {
    assert.equal(w.doc(id).folderId, made[0].id, id);
    assert.equal(w.doc(id).currentVersion, "v1", id);
    assert.equal(w.doc(id).trashed, undefined, id);
  }
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/Old notes/plan.md"]);
  const moved = eventsOf(w, "plan").filter((e) => e.type === "doc.moved");
  assert.equal(moved.length, 1);
  assert.equal(moved[0].actor.channel, "github");
  w.push({ "docs/Old notes/plan.md": "# Plan, edited\n" });
  w.clock += MIN;
  await w.pass();
  assert.equal(folders(w, "Old notes").length, 1, "no other");
  assert.equal(w.doc("plan").currentVersion, "v2");
});

test("a rename with an edit into another folder moves the document and gives it GitHub's version", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": null, "docs/Guides/roadmap.md": "# Roadmap\n" }, { renames: { "docs/plan.md": "docs/Guides/roadmap.md" } });
  await w.pass();
  assert.deepEqual([w.doc("plan").folderId, w.doc("plan").fileName, w.doc("plan").currentVersion], ["guides", "roadmap.md", "v2"]);
  assert.equal(textOf(w, "plan", "v2", "index.md"), "# Roadmap\n");
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/Guides/roadmap.md"]);
  assert.equal(w.doc("plan").trashed, undefined, "never trashed and made again");
});

test("moveDocument logs file.renamed with the full SHA: GitHub's move with a new name names its pusher only when their push named that head in full", async () => {
  for (const named of [true, false]) {
    const w = await sentPlan();
    w.push({ "docs/plan.md": null, "docs/Guides/roadmap.md": "# Plan\n" }, { renames: { "docs/plan.md": "docs/Guides/roadmap.md" } });
    const head = w.head().sha;
    // The webhook keeps the head a push names as GitHub gives it, in full: its first seven characters name no push.
    w.store.get(CONN).lastPush = { login: "dana-gh", after: named ? head : head.slice(0, 7), at };
    await w.pass();
    const via = named ? `GitHub, pushed by @dana-gh (${head.slice(0, 7)})` : `GitHub (${head.slice(0, 7)})`;
    const logged = eventsOf(w, "plan").filter((e) => e.actor?.channel === "github").map((e) => [e.type, e.data, e.actor.via]);
    assert.deepEqual(logged, [["doc.moved", { from: "hb", to: "guides" }, via], ["file.renamed", { from: "plan.md", to: "roadmap.md" }, via]], `named in full: ${named}`);
  }
});

test("an edit taken in at a head Bikeshed's own App pushed names no pusher: the App's bot pushed the head, not the edit; another bot is named as any pusher is", async () => {
  for (const [login, named] of [["bikeshed-test[bot]", false], ["Bikeshed-Test[bot]", false], ["dependabot[bot]", true], ["dana-gh", true]]) {
    const w = await sentPlan();
    w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
    const head = w.head().sha;
    w.store.get(CONN).lastPush = { login, after: head, at };
    await w.pass();
    const via = named ? `GitHub, pushed by @${login} (${head.slice(0, 7)})` : `GitHub (${head.slice(0, 7)})`;
    assert.equal(w.store.get(`docs/plan/versions/v2`).publishedBy.via, via, login);
  }
});

/** Run `act` with the folder's id the moment a pass makes a folder named `name`; answers that id once it has. */
function onceMade(w, name, act) {
  let made;
  const own = w.store.set;
  w.store.set = function (k, v) {
    const out = own.call(this, k, v);
    if (made === undefined && /^folders\/[^/]+$/.test(k) && v?.name === name) {
      made = k.slice("folders/".length);
      act(made);
    }
    return out;
  };
  return () => made;
}
/** Plan passes its date. */
const lapses = (w) => { w.store.get("docs/plan").expiresAt = Timestamp.fromMillis(Date.now() - 60_000); };

test("a folder ingest made for a move that is then refused is gone again", async () => {
  // Plan passes its date as the first folder on the way to GitHub's place for it is made, after the pass found it movable: the move
  // is refused, and the two folders made for it hold nothing.
  const w = await sentPlan();
  w.push({ "docs/plan.md": null, "docs/Archive/2026/plan.md": "# Plan\n" }, { renames: { "docs/plan.md": "docs/Archive/2026/plan.md" } });
  const made = onceMade(w, "Archive", () => lapses(w));
  await w.pass();
  assert.ok(made(), "the pass made it");
  assert.deepEqual(stateOf(w, "plan"), ["held", "expired", "docs/plan.md"]);
  assert.equal(w.doc("plan").folderId, "hb");
  assert.deepEqual([...folders(w, "Archive"), ...folders(w, "2026")], [], "neither is left, in the Trash or out of it");
  // A folder GitHub moved into a new one, renamed in Bikeshed during the pass: Bikeshed's name stands, and the folder made for the move goes.
  const v = world();
  v.publish("a", "guides", { title: "A", ...md("# A\n") });
  v.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  await v.pass();
  v.clock += MIN;
  v.push({ "docs/Guides/a.md": null, "docs/Archive/Guides/a.md": "# A\n" }, { renames: { "docs/Guides/a.md": "docs/Archive/Guides/a.md" } });
  const happened = duringThePass(v, () => require("../lib/lib/management.js").organizeFolder(anasCtx(v), "guides", "rename", { name: "Manuals" }));
  await v.pass();
  happened();
  assert.deepEqual([v.store.get("folders/guides").name, v.store.get("folders/guides").parentId], ["Manuals", "hb"], "her name stands");
  assert.deepEqual(folders(v, "Archive"), [], "and nothing is left of the folder made for GitHub's move");
});

test("GitHub's move into a new folder makes none when its owner moved the document during the pass", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": null, "docs/Archive/plan.md": "# Plan\n" }, { renames: { "docs/plan.md": "docs/Archive/plan.md" } });
  const happened = duringThePass(w, () => require("../lib/lib/management.js").moveDocument(anasCtx(w), "plan", "plain"));
  const writes = writesOf(w);
  await w.pass();
  writes.stop();
  happened();
  assert.equal(w.doc("plan").folderId, "plain", "her move stands");
  assert.deepEqual(writes.folders, [], "and no folder was made for GitHub's");
});

/** A document Ben listed in folder `id` from his own, outside every tree. */
const listedIn = (id) => ({
  docId: "listed", title: "Listed", folderId: "plain", ...owned("ben"), visibility: "private", createdAt: at, updatedAt: at,
  placements: [{ folderId: id, byUid: "u-ben", role: null, at }], placedIn: [id],
});
for (const [label, reach] of [
  ["a document at home in it", (w, id) => { w.store.get("docs/other").folderId = id; }],
  ["a listing in it", (w, id) => { w.store.set("docs/listed", listedIn(id)); }],
  ["a folder made in it", (w, id) => { w.store.set("folders/inner", folder("inner", "Inner", id, ["hb", id])); }],
  ["renamed", (w, id) => { w.store.get(`folders/${id}`).name = "Old notes"; }],
]) {
  test(`a folder ingest made for a refused move stays once Bikeshed reached it: ${label}`, async () => {
    const w = await sentPlan();
    w.push({ "docs/plan.md": null, "docs/Archive/plan.md": "# Plan\n" }, { renames: { "docs/plan.md": "docs/Archive/plan.md" } });
    // The moment the pass makes it, Plan passes its date, so the move is refused, and somebody in Bikeshed reaches the folder.
    const madeId = onceMade(w, "Archive", (id) => {
      lapses(w);
      reach(w, id);
    });
    await w.pass();
    const made = madeId();
    assert.ok(made, "the pass made it");
    assert.deepEqual(stateOf(w, "plan").slice(0, 2), ["held", "expired"]);
    assert.equal(w.store.has(`folders/${made}`), true, "it stays");
    assert.equal(w.store.get(`folders/${made}`).trashed ?? null, null, "in no Trash");
  });
}

test("a pass that lost its lease deletes no folder it made for a refused move", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": null, "docs/Archive/plan.md": "# Plan\n" }, { renames: { "docs/plan.md": "docs/Archive/plan.md" } });
  // As Plan is read to be moved, once the folder for it is made, it has passed its date, and another attempt has taken the lease.
  const get = w.store.get.bind(w.store);
  let taken = false;
  w.store.get = (k) => {
    if (!taken && k === "docs/plan" && folders(w, "Archive").length > 0) {
      taken = true;
      get("docs/plan").expiresAt = Timestamp.fromMillis(Date.now() - 60_000);
      w.store.set(CONN, { ...get(CONN), lease: { holder: "another", run: "r", until: Timestamp.fromMillis(w.clock + 10 * MIN) } });
    }
    return get(k);
  };
  assert.equal((await w.pass()).outcome, "lost");
  assert.ok(taken);
  assert.equal(folders(w, "Archive").length, 1, "the folder is left for the pass that holds the lease");
});

test("a deletion puts the document in the Trash, by the owner, and the next pass removes its record", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": null });
  await w.pass();
  assert.equal(w.doc("plan").trashed?.by, "u-ana");
  const trashed = eventsOf(w, "plan").filter((e) => e.type === "doc.trashed");
  assert.equal(trashed.length, 1);
  assert.equal(trashed[0].actor.channel, "github");
  assert.equal(w.item("plan"), undefined, "nothing of it is left to agree");
  assert.equal(w.doc("plan").sync.state, undefined, "and nothing to say");
  assert.equal(w.doc("other").trashed, undefined);
  const before = snapshot(w);
  w.clock += MIN;
  await w.pass();
  assert.equal(snapshot(w), before, "the next pass has nothing to do");
});

test("someone else's document removed on GitHub is held, and its owner trashing it settles it", async () => {
  const w = world();
  w.publish("bens", "hb", { title: "Bens", ...md("# Ben's\n"), by: "ben" });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  w.push({ "docs/bens.md": null });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("bens").trashed, undefined, "only its owner puts it in the Trash");
  assert.deepEqual(stateOf(w, "bens"), ["held", "removed-on-github", "docs/bens.md"]);
  assert.ok(w.item("bens"), "its record stays");
  w.doc("bens").trashed = { at, by: "u-ben", batch: "b1" };
  w.clock += MIN;
  await w.pass();
  assert.equal(w.item("bens"), undefined);
  assert.equal(w.doc("bens").sync.state, undefined);
});

test("a held rename survives a pass whose compare no longer shows it", async () => {
  const w = world();
  // Two of Ben's documents, which Ana reads and can't edit: one GitHub renames where it is, which her edit rights hold, and one it
  // moves to another directory, which waits for Ben.
  w.publish("bens", "hb", { title: "Bens", ...md("# Ben's\n"), by: "ben" });
  w.publish("bm", "hb", { title: "Bm", ...md("# Ben's memo\n"), by: "ben" });
  for (const id of ["bens", "bm"]) w.doc(id).members.push("ana@example.com");
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  w.push({ "docs/bens.md": null, "docs/ben-notes.md": "# Ben's\n", "docs/bm.md": null, "docs/Ben/bm.md": "# Ben's memo\n" }, { renames: { "docs/bens.md": "docs/ben-notes.md", "docs/bm.md": "docs/Ben/bm.md" } });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "bens"), ["held", "no-access", "docs/bens.md"]);
  assert.deepEqual(w.doc("bens").sync.detail, ["docs/ben-notes.md"]);
  assert.equal(w.item("bens").moved, "docs/ben-notes.md");
  assert.deepEqual(stateOf(w, "bm"), ["held", "moved-on-github", "docs/bm.md"]);
  assert.equal(w.item("bm").moved, "docs/Ben/bm.md");
  w.push({ "docs/plan.md": "# Plan, edited\n" });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("plan").currentVersion, "v2", "the pass did read the new head");
  for (const id of ["bens", "bm"]) assert.equal(w.doc(id).trashed, undefined, `${id} never read as a deletion`);
  assert.deepEqual(stateOf(w, "bens"), ["held", "no-access", "docs/bens.md"]);
  assert.equal(w.item("bens").moved, "docs/ben-notes.md");
  assert.deepEqual(stateOf(w, "bm"), ["held", "moved-on-github", "docs/bm.md"]);
  assert.equal(w.item("bm").moved, "docs/Ben/bm.md");
});

test("a rename GitHub makes of a file Bikeshed's own commit made is a rename", async () => {
  const w = await sentPlan();
  // GitHub's change comes in, so ingest reads a head of its own; Bikeshed's new document then goes out in a commit after it.
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  w.publish("x", "hb", { title: "X", ...md("# X\n") });
  await w.pass();
  assert.equal(w.files()["docs/x.md"], "# X\n");
  assert.notEqual(w.mapping("hb").seenSha, w.conn().headSha, "the head ingest read is older than Bikeshed's commit");
  w.push({ "docs/x.md": null, "docs/y.md": "# X\n" }, { renames: { "docs/x.md": "docs/y.md" } });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("x").trashed, undefined, "never read as a deletion");
  assert.equal(w.doc("x").fileName, "y.md");
  assert.deepEqual(stateOf(w, "x"), ["synced", undefined, "docs/y.md"]);
});

test("a rename GitHub pushes while the send is under way comes home before the send plans again", async () => {
  const w = await sentPlan();
  w.publish("plan", "hb", md("# Plan, second\n"));
  let pushed = false;
  w.tap({
    before: (req, path) => {
      if (req.method === "POST" && path.endsWith("/git/commits") && !pushed) {
        pushed = true;
        w.push({ "docs/other.md": null, "docs/elsewhere.md": "# Other\n" }, { renames: { "docs/other.md": "docs/elsewhere.md" } });
      }
    },
  });
  assert.deepEqual(await w.pass(), { outcome: "done", loops: 2 }, "the loop started over");
  assert.equal(w.doc("other").fileName, "elsewhere.md", "renamed in the same pass");
  assert.equal(w.doc("other").trashed, undefined);
  assert.deepEqual(stateOf(w, "other"), ["synced", undefined, "docs/elsewhere.md"]);
  assert.equal(w.files()["docs/plan.md"], "# Plan, second\n", "and Bikeshed's version went, on top of GitHub's push");
  assert.deepEqual(w.commits()[0].parents, [w.commits()[1].sha]);
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("other").trashed, undefined, "nor a pass later");
});

test("a mapping with a document it couldn't take keeps the head it compares from, after the send moves the connection's", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": null, "docs/roadmap.md": "# Roadmap\n" }, { renames: { "docs/plan.md": "docs/roadmap.md" } });
  w.publish("other", "hb", md("# Other, second\n"));
  // GitHub won't hand over the renamed file's bytes this time.
  w.gh.state.fail[`/repositories/101/git/blobs/${gitSha("# Roadmap\n")}`] = 404;
  await w.pass();
  assert.equal(w.doc("plan").currentVersion, "v1");
  assert.equal(w.doc("plan").fileName, "plan.md", "nothing of its change came in");
  assert.equal(w.files()["docs/other.md"], "# Other, second\n", "the rest went, moving the connection's head");
  delete w.gh.state.fail[`/repositories/101/git/blobs/${gitSha("# Roadmap\n")}`];
  w.push({ "README.md": "# Notes, again\n" });
  // GitHub refused it for good, so it is asked for again once the hour it is remembered for is over.
  w.clock += HOUR;
  await w.pass();
  assert.equal(w.doc("plan").trashed, undefined, "never read as a deletion");
  assert.deepEqual([w.doc("plan").fileName, w.doc("plan").currentVersion], ["roadmap.md", "v2"]);
});

// --- The breaker, and a folder gone from GitHub ----------------------------------------

const answer = (r) => ({ status: r.status, body: r.body });
/** The SHA the fake GitHub lists for a top-level directory of the branch's head: it names a directory by what is under it. */
const treeOf = (w, dir) => {
  const under = w.gh.state.trees[`101:${w.head().tree}`].tree.filter((e) => e.type !== "tree" && e.path.startsWith(`${dir}/`)).map((e) => `${e.path.slice(dir.length + 1)} ${e.sha}`);
  return createHash(GIT).update(`dir\n${under.join("\n")}`).digest("hex");
};
const ids = (n, from = 0) => Array.from({ length: n }, (_, i) => `d${String(from + i).padStart(2, "0")}`);
const removing = (docs) => Object.fromEntries(docs.map((d) => [`docs/${d}.md`, null]));

/** Ana's folder holding `n` documents, d00 onwards, sent once. */
async function sentMany(n) {
  const w = world();
  for (const d of ids(n)) w.publish(d, "hb", { title: d, ...md(`# ${d}\n`) });
  await w.pass();
  w.clock += MIN;
  w.gh.requests.length = 0;
  return w;
}

/** Eight documents, six of which GitHub removes: the mapping pauses `deletes`. */
async function sixRemoved() {
  const w = await sentMany(8);
  w.push(removing(ids(6)));
  await w.pass();
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason], ["paused", "deletes"]);
  w.clock += MIN;
  w.gh.requests.length = 0;
  return w;
}

test("six deletions pause the mapping deletes, trash nothing, and list what was removed", async () => {
  const w = await sentMany(8);
  const gone = ids(6);
  // The same push edits d06, which still comes home: only the deletions wait.
  w.push({ ...removing(gone), "docs/d06.md": "# d06, edited on GitHub\n" });
  const head = w.head().sha;
  await w.pass();
  const m = w.mapping("hb");
  assert.deepEqual([m.state, m.reason], ["paused", "deletes"]);
  assert.deepEqual({ ...m.deletes, at: null, tree: null }, { count: 6, head, at: null, tree: null, items: gone.map((d) => ({ docId: d, path: `docs/${d}.md` })) });
  assert.equal(typeof m.deletes.at?.toMillis, "function", "when it tripped");
  assert.equal(m.deletes.tree, treeOf(w, "docs"), "the folder as GitHub has it, which an answer stands for");
  for (const d of ids(8)) assert.equal(w.doc(d).trashed, undefined, d);
  assert.equal(w.doc("d06").currentVersion, "v2", "GitHub's edit beside them came home");
  assert.deepEqual([w.store.get("folders/hb").sync.state, w.store.get("folders/hb").sync.reason], ["paused", "deletes"], "the root says so");
  // The send leaves the mapping alone: nothing goes back to GitHub, and the removed documents keep their last status, held for nothing.
  assert.deepEqual(gitWrites(w), []);
  assert.deepEqual(Object.keys(w.files()).filter((p) => p.startsWith("docs/")), ["docs/d06.md", "docs/d07.md"]);
  for (const d of gone) assert.deepEqual(stateOf(w, d), ["synced", undefined, `docs/${d}.md`], d);
  // Only its two ops clear it: a pass leaves it as it is.
  const before = snapshot(w);
  w.clock += MIN;
  await w.pass();
  assert.equal(snapshot(w), before);
});

test("one deletion in a mapping of two goes through", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": null });
  await w.pass();
  assert.equal(w.doc("plan").trashed?.by, "u-ana");
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").deletes], ["connected", undefined]);
});

test("Put them in the Trash lets the next pass trash up to the count, then clears", async () => {
  const w = await sixRemoved();
  assert.deepEqual(answer(await w.op({ op: "applyDeletes", folderId: "hb" })), { status: 200, body: { state: "connected" } });
  const m = w.mapping("hb");
  assert.deepEqual([m.state, m.reason, m.deletes, m.allowDeletes?.count], ["connected", undefined, undefined, 6]);
  await w.drain();
  for (const d of ids(6)) assert.equal(w.doc(d).trashed?.by, "u-ana", d);
  for (const d of ids(2, 6)) assert.equal(w.doc(d).trashed, undefined, d);
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").allowDeletes], ["connected", undefined], "spent, and cleared");
  assert.deepEqual([w.store.get("folders/hb").sync.state, w.store.get("folders/hb").sync.reason], ["connected", undefined]);
});

test("a push removing more after Apply trips again", async () => {
  const w = await sixRemoved();
  await w.op({ op: "applyDeletes", folderId: "hb" });
  w.push(removing(["d06"]));
  const head = w.head().sha;
  await w.drain();
  for (const d of ids(8)) assert.equal(w.doc(d).trashed, undefined, d);
  const m = w.mapping("hb");
  assert.deepEqual([m.state, m.reason, m.deletes?.count, m.deletes?.head, m.allowDeletes], ["paused", "deletes", 7, head, undefined]);
});

test("Put them in the Trash holds across the loops a large removal takes", async () => {
  const w = await sentMany(110);
  const gone = ids(104);
  w.push(removing(gone));
  await w.pass();
  assert.deepEqual([w.mapping("hb").reason, w.mapping("hb").deletes.count], ["deletes", 104]);
  await w.op({ op: "applyDeletes", folderId: "hb" });
  await w.drain();
  for (const d of gone) assert.equal(w.doc(d).trashed?.by, "u-ana", d);
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").allowDeletes], ["connected", undefined], "the loop after the first 100 didn't trip again");
});

/** One push for each list of documents, each pass finished before the next push, `apart` between them. */
async function removeInTurn(w, pushes, apart = MIN) {
  for (const docs of pushes) {
    if (w.mapping("hb").state !== "connected") return;
    w.push(removing(docs));
    await w.pass();
    await w.drain();
    w.clock += apart;
  }
}
const trashedOf = (w, n) => ids(n).filter((d) => w.doc(d).trashed !== undefined);
const inTurn = (n, each) => Array.from({ length: n / each }, (_, i) => ids(each, i * each));

test("removals over a day pause a folder on the push that reaches a fifth of it, and name what already went", async () => {
  const w = await sentMany(60);
  await removeInTurn(w, inTurn(40, 2));
  const m = w.mapping("hb");
  assert.deepEqual([m.state, m.reason, m.deletes?.count, m.deletes?.earlier], ["paused", "deletes", 2, 10], "the sixth push makes 12 of 60");
  assert.deepEqual(trashedOf(w, 60), ids(10), "the five pushes before it went through, and nothing of the sixth");
  const shown = (await w.op({ op: "status", folderId: "hb" })).body.mappings[0].deletes;
  assert.deepEqual([shown.count, shown.earlier], [2, 10], "whoever answers is told both");
});

test("eight documents removed one at a time pause the folder at the sixth", async () => {
  const w = await sentMany(8);
  await removeInTurn(w, inTurn(8, 1));
  assert.deepEqual([w.mapping("hb").reason, w.mapping("hb").deletes?.count, w.mapping("hb").deletes?.earlier], ["deletes", 1, 5]);
  assert.deepEqual(trashedOf(w, 8), ids(5));
});

test("a few documents tidied out of a large folder never ask, and neither does a small folder emptied one by one", async () => {
  const large = await sentMany(80);
  await removeInTurn(large, inTurn(10, 1));
  assert.deepEqual([large.mapping("hb").state, trashedOf(large, 80).length], ["connected", 10], "10 of 80 is under a fifth");
  const small = await sentMany(5);
  await removeInTurn(small, inTurn(4, 1));
  assert.deepEqual([small.mapping("hb").state, trashedOf(small, 5).length], ["connected", 4], "never more than five");
});

test("a removal more than a day old is no longer counted", async () => {
  const w = await sentMany(8);
  await removeInTurn(w, inTurn(5, 1));
  w.clock += 24 * HOUR;
  await removeInTurn(w, [["d05"]]);
  assert.deepEqual([w.mapping("hb").state, trashedOf(w, 8).length], ["connected", 6]);
  assert.deepEqual(Object.keys(w.mapping("hb").removals), ["d05"], "and what is kept is the last day's");
});

test("Put them in the Trash starts the day's count again, and Put them back on GitHub keeps it", async () => {
  const trashed = await sentMany(60);
  await removeInTurn(trashed, inTurn(12, 2));
  assert.equal(trashed.mapping("hb").reason, "deletes");
  await trashed.op({ op: "applyDeletes", folderId: "hb" });
  await trashed.drain();
  assert.deepEqual([trashed.mapping("hb").state, trashed.mapping("hb").removals, trashedOf(trashed, 60).length], ["connected", undefined, 12]);
  trashed.clock += MIN;
  await removeInTurn(trashed, [ids(2, 12)]);
  assert.deepEqual([trashed.mapping("hb").state, trashedOf(trashed, 60).length], ["connected", 14]);

  const back = await sentMany(60);
  await removeInTurn(back, inTurn(12, 2));
  await back.op({ op: "putBack", folderId: "hb" });
  await back.drain();
  back.clock += MIN;
  assert.deepEqual([back.mapping("hb").state, trashedOf(back, 60).length], ["connected", 10]);
  await removeInTurn(back, [ids(2, 20)]);
  assert.deepEqual([back.mapping("hb").reason, back.mapping("hb").deletes?.earlier], ["deletes", 10], "ten still went in the last day");
});

test("what a person puts in the Trash in Bikeshed is not counted", async () => {
  const w = await sentMany(30);
  await removeInTurn(w, inTurn(4, 2));
  for (const d of ids(4, 10)) Object.assign(w.doc(d), { trashed: { at, by: "u-ana", batch: "b" } });
  await w.kick();
  await w.drain();
  assert.deepEqual([w.mapping("hb").state, Object.keys(w.mapping("hb").removals).sort()], ["connected", ids(4)]);
});

test("a removal that waits for a later loop is counted once", async () => {
  const w = await sentMany(110);
  // A loop takes 100 units, the edits before the removals, so each loop until the last plans the three removals again.
  w.push({ ...Object.fromEntries(ids(105, 5).map((d) => [`docs/${d}.md`, `# ${d}, edited on GitHub\n`])), ...removing(ids(3)) });
  await w.pass();
  await w.drain();
  assert.deepEqual([w.mapping("hb").state, Object.keys(w.mapping("hb").removals).sort(), trashedOf(w, 110)], ["connected", ids(3), ids(3)]);
});

test("a push removing more after Put back trips again, and puts nothing back", async () => {
  const w = await sixRemoved();
  await w.op({ op: "putBack", folderId: "hb" });
  w.push(removing(["d06"]));
  await w.drain();
  const m = w.mapping("hb");
  assert.deepEqual([m.state, m.reason, m.deletes?.count, m.putBack], ["paused", "deletes", 7, undefined]);
  for (const d of ids(7)) assert.deepEqual(Object.keys(w.item(d).paths), [`docs/${d}.md`], `${d} keeps its record`);
  for (const d of ids(8)) assert.equal(w.doc(d).trashed, undefined, d);
  assert.deepEqual(gitWrites(w), [], "nothing was sent");
});

test("Put them in the Trash never takes what a push after it removed, even between the loops it takes", async () => {
  const w = await sentMany(160);
  const first = ids(104);
  const later = ids(50, 104);
  w.push(removing(first));
  await w.pass();
  assert.deepEqual([w.mapping("hb").reason, w.mapping("hb").deletes?.count], ["deletes", 104]);
  await w.op({ op: "applyDeletes", folderId: "hb" });
  // A push removing 50 more lands as the second loop reads the branch, once the first has taken its 100.
  let reads = 0;
  w.tap({ before: (req, path) => { if (req.method === "GET" && path.includes("/branches/") && ++reads === 2) w.push(removing(later)); } });
  await w.drain();
  assert.ok(reads >= 2, "the push landed between the loops");
  assert.equal(first.filter((d) => w.doc(d).trashed?.by === "u-ana").length, 100, "the first loop took what it was allowed");
  for (const d of later) assert.equal(w.doc(d).trashed, undefined, d);
  const m = w.mapping("hb");
  assert.deepEqual([m.state, m.reason, m.deletes?.count, m.deletes?.head, m.allowDeletes], ["paused", "deletes", 54, w.head().sha, undefined], "what is left, and what the push removed, are asked again");
});

test("Put them in the Trash takes no more than the count it was given, even while GitHub leaves the folder as it was", async () => {
  const w = await sentMany(8);
  // A draft saved in Bikeshed: GitHub's removal of d06 is Bikeshed's to weigh, so the breaker doesn't count it.
  w.store.get("docs/d06").draft = { baseVersion: "v1", entry: "index.html", storagePrefix: "docs/d06/drafts/one" };
  w.push(removing(ids(7)));
  const head = w.head().sha;
  await w.pass();
  assert.deepEqual([w.mapping("hb").reason, w.mapping("hb").deletes?.count], ["deletes", 6]);
  await w.op({ op: "applyDeletes", folderId: "hb" });
  // The draft is discarded: with the folder on GitHub as it was, GitHub's removal of d06 counts too, which nobody was asked about.
  delete w.store.get("docs/d06").draft;
  await w.drain();
  for (const d of ids(8)) assert.equal(w.doc(d).trashed, undefined, d);
  const m = w.mapping("hb");
  assert.deepEqual([m.state, m.reason, m.deletes?.count, m.deletes?.head], ["paused", "deletes", 7, head]);
});

test("Put them back on GitHub never reverts what a later push removed, even when the count still fits", async () => {
  const w = await sixRemoved();
  assert.deepEqual(answer(await w.op({ op: "putBack", folderId: "hb" })), { status: 200, body: { state: "connected" } });
  // Before the pass: a push restores two of the six and removes two others, so as many are gone as were put back.
  w.push({ "docs/d00.md": "# d00\n", "docs/d01.md": "# d01\n", "docs/d06.md": null, "docs/d07.md": null });
  const head = w.head().sha;
  await w.drain();
  const files = w.files();
  assert.deepEqual([files["docs/d06.md"], files["docs/d07.md"]], [undefined, undefined], "the later push's removals stand on GitHub");
  for (const d of ["d06", "d07"]) assert.deepEqual(Object.keys(w.item(d).paths), [`docs/${d}.md`], `${d} keeps its record`);
  for (const d of ids(8)) assert.equal(w.doc(d).trashed, undefined, d);
  const m = w.mapping("hb");
  assert.deepEqual([m.state, m.reason, m.deletes?.count, m.deletes?.head, m.putBack], ["paused", "deletes", 6, head, undefined], "and the question is asked again, of this commit");
});

test("Put them back on GitHub is spent once GitHub changes the folder, and a deletion under the breaker then goes ahead", async () => {
  const w = await sixRemoved();
  await w.op({ op: "putBack", folderId: "hb" });
  // Before the pass, GitHub restores five of the six itself: one removal is left, in a folder nobody answered about.
  w.push({ "docs/d00.md": "# d00\n", "docs/d01.md": "# d01\n", "docs/d02.md": "# d02\n", "docs/d03.md": "# d03\n", "docs/d04.md": "# d04\n" });
  await w.drain();
  assert.equal(w.doc("d05").trashed?.by, "u-ana", "a single deletion goes through, as any would");
  assert.equal(w.files()["docs/d05.md"], undefined, "and isn't sent back");
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason, w.mapping("hb").putBack], ["connected", undefined, undefined], "the answer is spent");
});

test("Put them back on GitHub puts back no more than the count it was given, even while GitHub leaves the folder as it was", async () => {
  const w = await sentMany(8);
  w.store.get("docs/d06").draft = { baseVersion: "v1", entry: "index.html", storagePrefix: "docs/d06/drafts/one" };
  w.push(removing(ids(7)));
  const head = w.head().sha;
  await w.pass();
  assert.deepEqual([w.mapping("hb").reason, w.mapping("hb").deletes?.count], ["deletes", 6]);
  await w.op({ op: "putBack", folderId: "hb" });
  delete w.store.get("docs/d06").draft;
  await w.drain();
  for (const d of ids(7)) assert.deepEqual(Object.keys(w.item(d).paths), [`docs/${d}.md`], `${d} keeps its record`);
  const m = w.mapping("hb");
  assert.deepEqual([m.state, m.reason, m.deletes?.count, m.deletes?.head], ["paused", "deletes", 7, head]);
});

test("an obstacle while paused deletes leaves the question as it is, and the pass after the answer pauses for the obstacle", async () => {
  const w = await sixRemoved();
  const asked = JSON.stringify(w.mapping("hb").deletes);
  // Ben owns the folder now, and Ana, who connected it, still reads it: the mapping can't sync as her.
  Object.assign(w.store.get("folders/hb"), { ownerUid: "u-ben", ownerEmail: "ben@example.com", members: ["ben@example.com", "ana@example.com"] });
  w.clock += MIN;
  await w.kick("op", "101", "syncNow");
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason, JSON.stringify(w.mapping("hb").deletes)], ["paused", "deletes", asked], "the question stays");
  assert.deepEqual(answer(await w.op({ op: "applyDeletes", folderId: "hb" })), { status: 200, body: { state: "connected" } });
  await w.drain();
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason], ["paused", "owner"], "answered, the obstacle pauses it");
  for (const d of ids(8)) assert.equal(w.doc(d).trashed, undefined, d);
});

test("Pause then Resume on a deletes pause changes nothing", async () => {
  const w = await sixRemoved();
  const before = snapshot(w);
  const kicks = w.store.size;
  assert.deepEqual(answer(await w.op({ op: "pause", folderId: "hb" })), { status: 200, body: { state: "paused", reason: "deletes" } });
  assert.equal(snapshot(w), before, "Pause leaves the question as it is");
  const resumed = await w.op({ op: "resume", folderId: "hb" });
  assert.deepEqual([resumed.status, resumed.body?.reason], [409, "deletes"]);
  assert.equal(snapshot(w), before, "and Resume can't get round it");
  assert.equal(w.store.size, kicks, "nor ask for a pass");
});

for (const [op, answered] of [
  ["applyDeletes", (w) => { for (const d of ids(6)) assert.equal(w.doc(d).trashed?.by, "u-ana", d); }],
  ["putBack", (w) => { const files = w.files(); for (const d of ids(6)) assert.equal(files[`docs/${d}.md`], `# ${d}\n`, d); }],
]) {
  test(`an answer stands while Bikeshed's own commits for another folder move the branch on: ${op}`, async () => {
    const w = world({ maps: ["hb", "ben"] });
    for (const d of ids(8)) w.publish(d, "hb", { title: d, ...md(`# ${d}\n`) });
    w.publish("bn", "ben-notes", { title: "bn", by: "ben", ...md("# Ben 1\n") });
    await w.pass();
    w.clock += MIN;
    // GitHub removes six of Ana's eight while Ben edits his note, so the pass that trips sends his edit.
    w.push(removing(ids(6)));
    const pushed = w.head().sha;
    w.publish("bn", "ben-notes", { by: "ben", ...md("# Ben 2\n") });
    await w.kick("doc", "bn");
    assert.deepEqual([w.mapping("hb").reason, w.mapping("hb").deletes?.head], ["deletes", pushed]);
    assert.equal(w.files()["ben/bn.md"], "# Ben 2\n");
    assert.notEqual(w.head().sha, pushed, "Bikeshed's own commit moved the branch on before anyone answered");
    assert.deepEqual(answer(await w.op({ op, folderId: "hb" })), { status: 200, body: { state: "connected" } });
    await w.drain();
    answered(w);
    const m = w.mapping("hb");
    assert.deepEqual([m.state, m.reason, m.deletes, m.allowDeletes, m.putBack], ["connected", undefined, undefined, undefined, undefined], "answered, and the answer spent");
  });
}

test("six removals of someone else's documents hold each removed-on-github and pause nothing", async () => {
  const w = world();
  for (const d of ids(10)) w.publish(d, "hb", { title: d, by: d < "d08" ? "ben" : "ana", ...md(`# ${d}\n`) });
  await w.pass();
  w.clock += MIN;
  w.push(removing(ids(6)));
  await w.pass();
  const m = w.mapping("hb");
  assert.deepEqual([m.state, m.reason, m.deletes], ["connected", undefined, undefined], "only their owner can put them in the Trash, so nothing asks about them");
  for (const d of ids(6)) assert.deepEqual(stateOf(w, d).slice(0, 2), ["held", "removed-on-github"], d);
  for (const d of ids(10)) assert.equal(w.doc(d).trashed, undefined, d);
});

test("Put them back on GitHub sends every removed document again, and the pause clears", async () => {
  const w = await sentMany(60);
  const gone = ids(55);
  w.push(removing(gone));
  await w.pass();
  const m = w.mapping("hb");
  assert.deepEqual([m.state, m.reason, m.deletes.count, m.deletes.items.length], ["paused", "deletes", 55, 50], "it lists the first 50");
  assert.deepEqual(m.deletes.items.at(-1), { docId: "d49", path: "docs/d49.md" });
  assert.deepEqual(answer(await w.op({ op: "putBack", folderId: "hb" })), { status: 200, body: { state: "connected" } });
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").deletes, w.mapping("hb").putBack?.count], ["connected", undefined, 55]);
  await w.drain();
  const files = w.files();
  for (const d of gone) assert.equal(files[`docs/${d}.md`], `# ${d}\n`, d);
  for (const d of ids(60)) assert.equal(w.doc(d).trashed, undefined, d);
  for (const d of gone) assert.deepEqual(stateOf(w, d), ["synced", undefined, `docs/${d}.md`], d);
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason, w.mapping("hb").putBack], ["connected", undefined, undefined]);
  w.clock += MIN;
  w.gh.requests.length = 0;
  await w.pass();
  assert.deepEqual(gitWrites(w), [], "the next pass sends nothing");
  for (const d of ids(60)) assert.equal(w.doc(d).trashed, undefined, d);
});

for (const [label, gone, back] of [
  [
    "absent",
    { "docs/plan.md": null, "docs/other.md": null },
    (w) => {
      const files = w.files();
      assert.deepEqual([files["docs/plan.md"], files["docs/other.md"]], ["# Plan\n", "# Other\n"]);
      assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/plan.md"]);
    },
  ],
  [
    "now a file",
    { "docs/plan.md": null, "docs/other.md": null, docs: "Not a folder any more.\n" },
    // A file stands where the folder goes: nothing is written over it, and each document says so.
    (w) => {
      assert.equal(w.files().docs, "Not a folder any more.\n");
      assert.deepEqual(stateOf(w, "plan").slice(0, 2), ["held", "taken-on-github"]);
    },
  ],
]) {
  test(`a mapping path gone while its records name files pauses path-gone, and Put back restores it: ${label}`, async () => {
    const w = await sentPlan();
    w.push(gone);
    await w.pass();
    assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason], ["paused", "path-gone"]);
    assert.deepEqual([w.store.get("folders/hb").sync.state, w.store.get("folders/hb").sync.reason], ["paused", "path-gone"], "the root says so");
    assert.deepEqual([w.doc("plan").trashed, w.doc("other").trashed], [undefined, undefined], "nothing was removed here");
    assert.deepEqual(gitWrites(w), []);
    assert.equal(w.mapping("hb").deletes, undefined, "never read as deletions");
    // Still gone a pass later: it stays as it is.
    const before = snapshot(w);
    w.clock += MIN;
    await w.pass();
    assert.equal(snapshot(w), before);
    // The op writes no item record: the pass that follows lets each go of its files, under the lease.
    const records = () => JSON.stringify(w.items().sort().map((k) => [k, w.store.get(k)]));
    const had = records();
    assert.deepEqual(answer(await w.op({ op: "putBack", folderId: "hb" })), { status: 200, body: { state: "connected" } });
    assert.equal(records(), had, "the op itself writes no item record");
    assert.deepEqual([w.mapping("hb").reason, w.mapping("hb").putBack?.every], [undefined, true]);
    await w.drain();
    assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason, w.mapping("hb").putBack], ["connected", undefined, undefined]);
    assert.deepEqual([w.doc("plan").trashed, w.doc("other").trashed], [undefined, undefined]);
    back(w);
  });
}

test("a path-gone mapping keeps Put back while its connection is paused: status says it is gone, and Put back takes effect when the connection resumes", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": null, "docs/other.md": null });
  await w.pass();
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason], ["paused", "path-gone"]);
  // The repository is archived: the connection's pause is the one the row says, over the mapping's own.
  w.gh.state.repos[7][0].archived = true;
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.conn().state, w.conn().reason], ["paused", "archived"]);
  const line = () => w.op({ op: "status", folderId: "hb" }).then((r) => r.body.mappings[0]);
  const shown = await line();
  assert.deepEqual([shown.state, shown.reason, shown.gone], ["paused", "archived", true], "the connection's pause, and that the mapping's own folder is gone from GitHub");
  assert.deepEqual(answer(await w.op({ op: "putBack", folderId: "hb" })), { status: 200, body: { state: "paused", reason: "archived" } });
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason, w.mapping("hb").putBack?.every], ["connected", undefined, true]);
  assert.equal(Object.hasOwn(await line(), "gone"), false, "answered: no longer gone");
  // Nothing moves while the connection is paused.
  w.clock += MIN;
  w.gh.requests.length = 0;
  await w.drain();
  assert.deepEqual(gitWrites(w), []);
  assert.equal(w.mapping("hb").putBack?.every, true, "the answer waits for the connection");
  // Unarchived: the next pass puts both back, and spends the answer.
  w.gh.state.repos[7][0].archived = false;
  w.clock += MIN;
  await w.pass();
  await w.drain();
  assert.deepEqual([w.conn().state, w.mapping("hb").state, w.mapping("hb").putBack], ["active", "connected", undefined]);
  assert.deepEqual([w.files()["docs/plan.md"], w.files()["docs/other.md"]], ["# Plan\n", "# Other\n"]);
});

test("status lists the paths GitHub removed beside the count, the first 50 of them, only while the mapping is paused deletes", async () => {
  const w = await sentMany(60);
  w.push(removing(ids(55)));
  const head = w.head().sha;
  await w.pass();
  const line = (await w.op({ op: "status", folderId: "hb" })).body.mappings[0];
  assert.deepEqual(line.deletes, { count: 55, head, items: ids(50).map((d) => `docs/${d}.md`) }, "paths, not titles or ids: a listing's title may be a document the manager can't open");
  await w.op({ op: "applyDeletes", folderId: "hb" });
  assert.equal(Object.hasOwn((await w.op({ op: "status", folderId: "hb" })).body.mappings[0], "deletes"), false);
});

test("Put them back on GitHub for a gone folder that is back on GitHub before the pass lets nothing go, and GitHub's edit comes in", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": null, "docs/other.md": null });
  await w.pass();
  assert.equal(w.mapping("hb").reason, "path-gone");
  await w.op({ op: "putBack", folderId: "hb" });
  // Before the pass, someone puts the folder back on GitHub, one of its files edited.
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n", "docs/other.md": "# Other\n" });
  await w.drain();
  assert.equal(w.doc("plan").currentVersion, "v2", "GitHub's edit came in");
  assert.equal(textOf(w, "plan", "v2", "index.md"), "# Plan, edited on GitHub\n");
  assert.deepEqual([stateOf(w, "plan"), stateOf(w, "other")], [["synced", undefined, "docs/plan.md"], ["synced", undefined, "docs/other.md"]], "nothing is held taken-on-github");
  assert.deepEqual([Object.keys(w.item("plan").paths), Object.keys(w.item("other").paths)], [["docs/plan.md"], ["docs/other.md"]], "no record let go of its files");
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason, w.mapping("hb").putBack], ["connected", undefined, undefined], "the answer is spent");
});

test("Put them back on GitHub for a gone folder leaves alone a document GitHub moved into another folder of the same owner: a person's close of its pull request then keeps GitHub's copy there, never the Trash (rulings R85, 5a-R15)", async () => {
  // Seed 93001369 of the fuzz, made small: Put back let the moved document's record go of GitHub's place with its files, so the
  // close read GitHub's copy as removed and put the document in the Trash while GitHub had it.
  const w = anasTwo();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("note", "ben-notes", { title: "Note", ...md("# Note\n") });
  w.publish("keep", "ben-notes", { title: "Keep", ...md("# Keep\n") });
  await w.pass();
  // GitHub moves Note into Handbook and renames it while Bikeshed changes it: a pull request carries Bikeshed's copy.
  w.push({ "ben/note.md": null, "docs/note-r.md": "# Note\n" }, { renames: { "ben/note.md": "docs/note-r.md" } });
  w.publish("note", "ben-notes", md("# Note, in Bikeshed\n"));
  await passes(w, 1);
  assert.deepEqual([w.doc("note").sync.state, w.doc("note").sync.pr, w.item("note").moved], ["conflict", 1, "docs/note-r.md"]);
  // Then GitHub removes what is left of Notes, and Ana answers Put them back on GitHub.
  w.push({ "ben/keep.md": null });
  await passes(w, 1);
  assert.deepEqual([w.mapping("ben-notes").state, w.mapping("ben-notes").reason], ["paused", "path-gone"]);
  await w.op({ op: "putBack", folderId: "ben-notes" });
  await w.drain();
  assert.equal(w.item("note").moved, "docs/note-r.md", "GitHub's place stays known");
  assert.deepEqual([w.mapping("ben-notes").state, w.mapping("ben-notes").reason], ["connected", undefined], "and the answer stands: Notes isn't asked again");
  assert.equal(w.files()["ben/keep.md"], "# Keep\n", "what GitHub removed is put back");
  // A person closes the pull request: GitHub's copy is the document's.
  w.closePull(1);
  await w.drain();
  await passes(w, 1);
  assert.equal(w.doc("note").trashed, undefined, "never the Trash while GitHub has it");
  assert.deepEqual([w.doc("note").folderId, w.item("note").root, w.item("note").path], ["hb", "hb", "docs/note-r.md"], "followed into Handbook, where GitHub put it");
  assert.equal(textOf(w, "note", w.doc("note").currentVersion, "index.md"), "# Note\n", "GitHub's copy is its next version");
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "ben/keep.md", "docs/note-r.md", "docs/plan.md"]);
});

test("a mapping's folder put back on GitHub clears path-gone, and nothing was removed here", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": null, "docs/other.md": null });
  await w.pass();
  assert.equal(w.mapping("hb").reason, "path-gone");
  w.push({ "docs/plan.md": "# Plan\n", "docs/other.md": "# Other\n" });
  w.clock += MIN;
  w.gh.requests.length = 0;
  await w.pass();
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason], ["connected", undefined]);
  assert.deepEqual([w.store.get("folders/hb").sync.state, w.store.get("folders/hb").sync.reason], ["connected", undefined]);
  assert.deepEqual([w.doc("plan").trashed, w.doc("plan").currentVersion], [undefined, "v1"]);
  assert.deepEqual(gitWrites(w), [], "both sides agree again");
});

test("a fresh mapping whose path doesn't exist yet is not path-gone", async () => {
  const w = world({ maps: ["hb", "ben"] });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  assert.ok(w.item("plan"), "Ana's folder has a record, so the branch is read");
  assert.equal(Object.keys(w.files()).some((p) => p.startsWith("ben/")), false, "Ben's path isn't on the branch");
  w.publish("ideas", "ben-notes", { title: "Ideas", ...md("# Ideas\n"), by: "ben" });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.mapping("ben-notes").state, w.mapping("ben-notes").reason], ["connected", undefined]);
  assert.equal(w.files()["ben/ideas.md"], "# Ideas\n");
});

test("a rename GitHub makes while a folder waits on the breaker is followed once it is answered, never read as removed", async () => {
  const w = world({ maps: ["hb", "ben"] });
  for (const d of ids(4)) w.publish(d, "hb", { title: d, ...md(`# ${d}\n`) });
  w.publish("bn", "ben-notes", { title: "bn", by: "ben", ...md("# Ben\n") });
  await w.pass();
  w.clock += MIN;
  // The first change GitHub makes in Ana's folder removes two of its four: it pauses before it has read a head of its own.
  w.push(removing(ids(2)));
  const tripped = w.head().sha;
  await w.pass();
  assert.deepEqual([w.mapping("hb").reason, w.mapping("hb").deletes.count], ["deletes", 2]);
  assert.equal(w.mapping("hb").seenSha, tripped, "it was decided at the head that tripped it, and waits there");
  // While it waits, GitHub renames one it kept, and a pass for Ben's folder agrees the head the rename is in.
  w.push({ "docs/d02.md": null, "docs/kept.md": "# d02\n" }, { renames: { "docs/d02.md": "docs/kept.md" } });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.conn().headSha, w.head().sha, "the connection's head is past the rename");
  await w.op({ op: "applyDeletes", folderId: "hb" });
  await w.drain();
  // GitHub changed the folder since the question, so it is asked again, of the same two: the rename is followed.
  assert.deepEqual([w.mapping("hb").reason, w.mapping("hb").deletes?.items.map((i) => i.docId)], ["deletes", ids(2)]);
  assert.equal(w.doc("d02").fileName, "kept.md");
  await w.op({ op: "applyDeletes", folderId: "hb" });
  await w.drain();
  for (const d of ids(2)) assert.equal(w.doc(d).trashed?.by, "u-ana", d);
  assert.equal(w.doc("d02").trashed, undefined, "never read as removed");
  assert.deepEqual(stateOf(w, "d02"), ["synced", undefined, "docs/kept.md"]);
});

test("a document renamed inside a folder GitHub puts back is followed, never read as removed", async () => {
  const w = world({ maps: ["hb", "ben"] });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  w.publish("bn", "ben-notes", { title: "bn", by: "ben", ...md("# Ben 1\n") });
  await w.pass();
  w.clock += MIN;
  w.push({ "docs/plan.md": null, "docs/other.md": null });
  await w.pass();
  assert.equal(w.mapping("hb").reason, "path-gone");
  // While it is gone, Ben's folder sends a commit, which moves the connection's head on.
  w.publish("bn", "ben-notes", { by: "ben", ...md("# Ben 2\n") });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["ben/bn.md"], "# Ben 2\n");
  // GitHub puts the folder back, Plan renamed in it.
  w.push({ "docs/roadmap.md": "# Plan\n", "docs/other.md": "# Other\n" });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason], ["connected", undefined]);
  assert.equal(w.doc("plan").trashed, undefined, "never read as removed");
  assert.equal(w.doc("plan").fileName, "roadmap.md");
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/roadmap.md"]);
  assert.deepEqual(Object.keys(w.files()).filter((p) => p.startsWith("docs/")).sort(), ["docs/other.md", "docs/roadmap.md"], "nothing of it sent twice");
});

// --- An import is agreed with its version ----------------------------------------------

/**
 * A pass that dies once a write to `key` has landed: the transaction holding
 * it completes, and every write after it fails, the lease's release included.
 * The next pass takes the lease once it has run out.
 */
async function passDyingAfter(w, key) {
  const { store } = w;
  const own = { set: store.set, delete: store.delete, clear: store.clear };
  let dead = false;
  let landed = false;
  let restoring = false;
  const died = () => {
    throw Object.assign(new Error("the pass died"), { code: 14 });
  };
  store.set = function (k, v) {
    if (dead && !restoring) died();
    const out = own.set.call(store, k, v);
    // Once the write's whole transaction is in.
    if (k === key && !restoring && !landed) {
      landed = true;
      queueMicrotask(() => {
        dead = true;
      });
    }
    return out;
  };
  store.delete = function (k) {
    if (dead && !restoring) died();
    return own.delete.call(store, k);
  };
  // A transaction refused part way puts the store back as it was: the fake's own bookkeeping, not a write.
  store.clear = function () {
    restoring = true;
    queueMicrotask(() => {
      restoring = false;
    });
    return own.clear.call(store);
  };
  try {
    await w.pass();
  } catch (error) {
    if (!dead) throw error;
  } finally {
    Object.assign(store, own);
  }
  assert.ok(landed, `${key} was written before the pass died`);
  w.clock += require("../lib/lib/github/lease.js").LEASE_MS + MIN;
}

for (const edit of [false, true]) {
  test(`GitHub's move and rename of a document is one write, so a pass dying right after it leaves no change on both sides (${edit ? "with" : "no"} edit; ruling R88)`, async () => {
    const w = await sentPlan();
    w.push({ "docs/plan.md": null, "docs/Guides/roadmap.md": edit ? "# Roadmap\n" : "# Plan\n" }, { renames: { "docs/plan.md": "docs/Guides/roadmap.md" } });
    await passDyingAfter(w, "docs/plan");
    assert.deepEqual([w.doc("plan").folderId, w.doc("plan").fileName], ["guides", "roadmap.md"], "moved and renamed together, before the pass died");
    const events = eventsOf(w, "plan").filter((e) => e.type === "doc.moved" || e.type === "file.renamed");
    assert.deepEqual(events.map((e) => [e.type, e.actor.channel]), [["doc.moved", "github"], ["file.renamed", "github"]], "each said, by GitHub");
    assert.deepEqual(events[1].data, { from: "plan.md", to: "roadmap.md" });
    await w.pass();
    w.clock += MIN;
    await w.pass();
    assert.deepEqual([w.doc("plan").folderId, w.doc("plan").fileName, w.doc("plan").currentVersion], ["guides", "roadmap.md", edit ? "v2" : "v1"]);
    assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/Guides/roadmap.md"]);
  });
}

test("a document a pass moved where GitHub put it, dying before its record caught up, follows GitHub's next rename from there", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": null, "docs/Guides/plan.md": "# Plan\n" }, { renames: { "docs/plan.md": "docs/Guides/plan.md" } });
  await passDyingAfter(w, "docs/plan");
  assert.equal(w.doc("plan").folderId, "guides");
  assert.deepEqual([w.item("plan").path, w.item("plan").moved], ["docs/plan.md", "docs/Guides/plan.md"], "its record kept GitHub's place, not caught up");
  w.push({ "docs/Guides/plan.md": null, "docs/Guides/roadmap.md": "# Plan\n" }, { renames: { "docs/Guides/plan.md": "docs/Guides/roadmap.md" } });
  // Every place written ahead for it is where GitHub has it: the rename is in the folder it is in now, never the one its record names.
  const ahead = [];
  const set = w.store.set;
  w.store.set = function (k, v) {
    if (k === `${CONN}/items/plan` && v?.moved !== undefined) ahead.push(v.moved);
    return set.call(w.store, k, v);
  };
  await w.pass();
  w.store.set = set;
  assert.deepEqual([...new Set(ahead)], ["docs/Guides/roadmap.md"]);
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.doc("plan").folderId, w.doc("plan").fileName], ["guides", "roadmap.md"]);
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/Guides/roadmap.md"]);
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "docs/Guides/roadmap.md", "docs/other.md"]);
});

test("a document both sides moved to one place, in a loop that couldn't agree its record, follows GitHub's next rename once both compares have moved past the first, never read as removed", async () => {
  const w = world({ maps: ["hb", "ben"] });
  for (const d of ids(4)) w.publish(d, "hb", { title: d, ...md(`# ${d}\n`) });
  await w.pass();
  w.clock += MIN;
  // Ana moves d00 into Guides as GitHub does, in a push removing two others, which trips the breaker: the send leaves the folder alone.
  await w.run(() => require("../lib/lib/management.js").moveDocument(asPerson(w, "ana"), "d00", "guides"));
  w.push({ "docs/d00.md": null, "docs/Guides/d00.md": "# d00\n", "docs/d02.md": null, "docs/d03.md": null }, { renames: { "docs/d00.md": "docs/Guides/d00.md" } });
  await w.pass();
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason], ["paused", "deletes"]);
  assert.deepEqual([w.item("d00").path, w.item("d00").moved], ["docs/d00.md", "docs/Guides/d00.md"], "its record not agreed, but keeping where GitHub has it");
  // Ben publishes in his folder, and the send's commit moves the connection's head past GitHub's move too.
  w.publish("bn", "ben-notes", { title: "bn", by: "ben", ...md("# bn\n") });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.conn().headSha, w.head().sha);
  // GitHub renames it, and puts back what it removed; Put them back on GitHub resumes the folder.
  w.push({ "docs/Guides/d00.md": null, "docs/Guides/r00.md": "# d00\n", "docs/d02.md": "# d02\n", "docs/d03.md": "# d03\n" }, { renames: { "docs/Guides/d00.md": "docs/Guides/r00.md" } });
  assert.equal(answer(await w.op({ op: "putBack", folderId: "hb" })).status, 200);
  w.clock += MIN;
  await w.pass();
  w.clock += MIN;
  await w.pass();
  const d = w.doc("d00");
  assert.equal(d.trashed, undefined, "renamed, never put in the Trash while GitHub has it");
  assert.deepEqual([d.folderId, d.fileName], ["guides", "r00.md"]);
  assert.deepEqual(stateOf(w, "d00"), ["synced", undefined, "docs/Guides/r00.md"]);
  assert.deepEqual([w.item("d00").path, w.item("d00").moved], ["docs/Guides/r00.md", undefined]);
});

test("a document a pass took where GitHub moved it, dying before its record caught up, waits move-refused-on-github when GitHub's next rename is refused, pass after pass, never changed on both sides (ruling R93)", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": null, "docs/Guides/plan.md": "# Plan\n" }, { renames: { "docs/plan.md": "docs/Guides/plan.md" } });
  await passDyingAfter(w, "docs/plan");
  assert.equal(w.doc("plan").folderId, "guides");
  assert.deepEqual([w.item("plan").path, w.item("plan").moved], ["docs/plan.md", "docs/Guides/plan.md"], "its record not caught up");
  // Never sent, but holding the name GitHub renames it to, in the folder it is in now.
  w.store.set("docs/held", { docId: "held", title: "Held", folderId: "guides", ownerUid: "u-ana", ownerEmail: "ana@example.com", fileName: "roadmap.md", visibility: "private", createdAt: at, updatedAt: at, sync: IN("hb") });
  w.push({ "docs/Guides/plan.md": null, "docs/Guides/roadmap.md": "# Plan\n" }, { renames: { "docs/Guides/plan.md": "docs/Guides/roadmap.md" } });
  await w.pass();
  assert.deepEqual([w.doc("plan").folderId, w.doc("plan").fileName], ["guides", "plan.md"], "the rename refused");
  assert.deepEqual(stateOf(w, "plan").slice(0, 2), ["held", "move-refused-on-github"]);
  assert.deepEqual([w.item("plan").moved, w.item("plan").followed], ["docs/Guides/roadmap.md", "docs/Guides/plan.md"]);
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.pass();
    assert.deepEqual(stateOf(w, "plan").slice(0, 2), ["held", "move-refused-on-github"], `still refused, never changed on both sides, pass ${i + 1}`);
  }
  // The name freed: the rename comes in from where the pass took it, and nothing is kept.
  delete w.store.get("docs/held").fileName;
  w.store.delete("docs/held");
  w.clock += MIN;
  await w.pass();
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.doc("plan").folderId, w.doc("plan").fileName], ["guides", "roadmap.md"]);
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/Guides/roadmap.md"]);
  assert.deepEqual([w.item("plan").path, w.item("plan").moved, w.item("plan").followed], ["docs/Guides/roadmap.md", undefined, undefined]);
});

test("a document moved on from where a pass took it keeps no trace of that place, even while GitHub's edit waits for the editor (ruling R93)", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": null, "docs/Guides/plan.md": "# Plan\n" }, { renames: { "docs/plan.md": "docs/Guides/plan.md" } });
  await passDyingAfter(w, "docs/plan");
  assert.deepEqual([w.item("plan").path, w.item("plan").moved], ["docs/plan.md", "docs/Guides/plan.md"], "its record not caught up");
  // GitHub renames it with an edit while Ana is in the editor: the name comes in, and the edit waits.
  w.rtdb = { status: { plan: { peers: { s1: { uid: "u-ana", email: "ana@example.com", mode: "edit" } } } }, editAccess: { plan: { "ana@example,com": true } } };
  // Edited, so compare finds the rename by likeness from wherever it starts, its record's own place included, as GitHub's would.
  w.push({ "docs/Guides/plan.md": null, "docs/Guides/roadmap.md": "# Roadmap\n" }, { renames: { "docs/Guides/plan.md": "docs/Guides/roadmap.md", "docs/plan.md": "docs/Guides/roadmap.md" } });
  await w.pass();
  assert.deepEqual([w.doc("plan").folderId, w.doc("plan").fileName, w.doc("plan").currentVersion], ["guides", "roadmap.md", "v1"]);
  assert.deepEqual(stateOf(w, "plan").slice(0, 2), ["held", "editing"]);
  assert.deepEqual([w.item("plan").moved, w.item("plan").followed], ["docs/Guides/roadmap.md", undefined], "GitHub's place, and nothing of where it was before: a move back there would be Ana's own");
});

test("GitHub's move and rename of a folder is one write, so a pass dying right after it leaves nothing held (ruling R88)", async () => {
  const w = world();
  w.publish("a", "guides", { title: "A", ...md("# A\n") });
  w.publish("b", "guides", { title: "B", ...md("# B\n") });
  w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  await w.pass();
  assert.deepEqual(stateOf(w, "a"), ["synced", undefined, "docs/Guides/a.md"]);
  w.clock += MIN;
  w.push({ "docs/Guides/a.md": null, "docs/Guides/b.md": null, "docs/Archive/Old/a.md": "# A\n", "docs/Archive/Old/b.md": "# B\n" }, { renames: { "docs/Guides/a.md": "docs/Archive/Old/a.md", "docs/Guides/b.md": "docs/Archive/Old/b.md" } });
  await passDyingAfter(w, "folders/guides");
  const [archive] = folders(w, "Archive");
  assert.deepEqual([w.store.get("folders/guides").name, w.store.get("folders/guides").parentId], ["Old", archive.id], "moved and renamed together, before the pass died");
  await w.pass();
  w.clock += MIN;
  await w.pass();
  assert.equal(w.store.get("folders/guides").name, "Old");
  assert.deepEqual(stateOf(w, "a"), ["synced", undefined, "docs/Archive/Old/a.md"]);
  assert.deepEqual(stateOf(w, "b"), ["synced", undefined, "docs/Archive/Old/b.md"]);
});

test("a folder GitHub moves carries only what is still in it: a document that left keeps the place GitHub renamed it to, and leaves GitHub from there", async () => {
  const w = world();
  w.publish("a", "guides", { title: "A", ...md("# A\n") });
  w.publish("plan", "guides", { title: "Plan", ...md("# Plan\n") });
  w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  await w.pass();
  // A draft here, holding just what was agreed, and a rename on GitHub: the rename waits for the draft, GitHub's place kept, and
  // there is nothing of Bikeshed's for a pull request to carry (lib/github/pulls.ts).
  w.doc("plan").draft = draftOf(w, "plan", "docs/plan/drafts/d1", "# Plan\n");
  w.push({ "docs/Guides/plan.md": null, "docs/Guides/roadmap.md": "# Plan\n" }, { renames: { "docs/Guides/plan.md": "docs/Guides/roadmap.md" } });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "plan").slice(0, 2), ["held", "editing"]);
  assert.equal(w.item("plan").moved, "docs/Guides/roadmap.md");
  // Ana moves it out of every tree, and GitHub renames the folder it was in.
  await w.run(() => require("../lib/lib/management.js").moveDocument({ db: w.db, caller: { uid: "u-ana", emailLower: "ana@example.com", channel: "web" }, actor: { uid: "u-ana", email: "ana@example.com", channel: "web" } }, "plan", "plain"));
  w.push({ "docs/Guides/a.md": null, "docs/Guides/roadmap.md": null, "docs/Archive/a.md": "# A\n", "docs/Archive/roadmap.md": "# Plan\n" }, { renames: { "docs/Guides/a.md": "docs/Archive/a.md", "docs/Guides/roadmap.md": "docs/Archive/roadmap.md" } });
  w.clock += MIN;
  await w.pass();
  w.clock += MIN;
  await w.pass();
  assert.equal(w.store.get("folders/guides").name, "Archive", "the folder moved with GitHub's name");
  assert.deepEqual(stateOf(w, "a"), ["synced", undefined, "docs/Archive/a.md"]);
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "docs/Archive/a.md", "docs/other.md"], "the document that left is gone from where GitHub had it, never from a place the folder's move made up");
  assert.equal(w.item("plan"), undefined);
});

test("a rename with an edit whose pass dies once it is in is agreed with it, and never held as Bikeshed's change", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": null, "docs/roadmap.md": "# Roadmap\n" }, { renames: { "docs/plan.md": "docs/roadmap.md" } });
  await passDyingAfter(w, "docs/plan/versions/v2");
  assert.equal(w.doc("plan").currentVersion, "v2", "the import landed before the pass died");
  await w.pass();
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/roadmap.md"]);
  const rec = w.item("plan");
  assert.deepEqual([rec.version, rec.path, rec.paths, rec.moved], ["v2", "docs/roadmap.md", { "docs/roadmap.md": gitSha("# Roadmap\n") }, undefined], "agreed with the version");
  const head = w.head().sha;
  w.gh.requests.length = 0;
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([gitWrites(w), w.head().sha], [[], head], "the next pass writes nothing to GitHub");
});

test("a rename GitHub makes after a pass died once it had taken the rename before is followed, never read as a removal", async () => {
  // Seed 20261217 of the fuzz: the import's record agrees GitHub's head, which neither the mapping's compare nor the connection
  // had reached when the pass died, so a compare from either names the first path, never the one its record agrees.
  const w = await sentPlan();
  w.push({ "docs/plan.md": null, "docs/roadmap.md": "# Roadmap\n" }, { renames: { "docs/plan.md": "docs/roadmap.md" } });
  await passDyingAfter(w, "docs/plan/versions/v2");
  assert.deepEqual([w.doc("plan").currentVersion, w.item("plan").path], ["v2", "docs/roadmap.md"], "the import landed, and its record with it");
  assert.notEqual(w.mapping("hb").seenSha, w.head().sha, "but the mapping never finished that head");
  w.push({ "docs/roadmap.md": null, "docs/final.md": "# Roadmap\n" }, { renames: { "docs/roadmap.md": "docs/final.md" } });
  await w.pass();
  assert.equal(w.doc("plan").trashed, undefined, "renamed, not removed");
  assert.deepEqual([w.doc("plan").fileName, w.doc("plan").currentVersion], ["final.md", "v2"]);
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/final.md"]);
  assert.deepEqual(Object.keys(w.files()).filter((p) => p.startsWith("docs/")).sort(), ["docs/final.md", "docs/other.md"]);
  // Settled: the next pass writes nothing to either side.
  const head = w.head().sha;
  const before = snapshot(w);
  w.gh.requests.length = 0;
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([gitWrites(w), w.head().sha], [[], head], "nothing goes to GitHub");
  assert.equal(snapshot(w), before, "and nothing in Bikeshed changes");
});

/** A page that came in loose with the picture it shows, its pass dying once the batch that makes it is in: the mapping never finished that head. */
async function arrivedLooseThenDied() {
  const w = await sentPlan();
  w.push({ "docs/New/n3.md": "# N3\n\n![Map](img/i4.png)\n", "docs/New/img/i4.png": PNG });
  await passDyingAfter(w, "docs/n3");
  assert.deepEqual([w.item("n3").path, w.item("n3").shown?.base], ["docs/New/n3.md", "docs/New"], "the page came in loose, and its record with it");
  assert.notEqual(w.mapping("hb").seenSha, w.head().sha, "but the mapping never finished that head");
  return w;
}

test("a loose page GitHub renames after its arrival's pass died is followed, never read as a removal, though its picture stayed where it was (ruling 4b-R48)", async () => {
  // Seed 20261753 of the fuzz: the base compare lists the picture, added since, so the page's own rename was never looked for.
  const w = await arrivedLooseThenDied();
  w.push({ "docs/New/n3.md": null, "docs/New/n3-r9.md": "# N3\n\n![Map](img/i4.png)\n" }, { renames: { "docs/New/n3.md": "docs/New/n3-r9.md" } });
  await w.pass();
  assert.equal(w.doc("n3").trashed, undefined, "renamed, not removed");
  assert.deepEqual([w.doc("n3").fileName, w.doc("n3").currentVersion], ["n3-r9.md", "v1"]);
  assert.deepEqual(stateOf(w, "n3"), ["synced", undefined, "docs/New/n3-r9.md"]);
  assert.deepEqual(Object.keys(w.item("n3").paths).sort(), ["docs/New/img/i4.png", "docs/New/n3-r9.md"], "it still writes its picture");
  assert.deepEqual(Object.keys(w.files()).filter((p) => p.startsWith("docs/New/")).sort(), ["docs/New/img/i4.png", "docs/New/n3-r9.md"]);
  await writesNothing(w);
});

test("a loose page GitHub moves after its arrival's pass died is followed into the folder it went to, never read as a removal (ruling 4b-R48)", async () => {
  // Seed 20262115 of the fuzz: the same, with the page moved to another directory and its picture left behind.
  const w = await arrivedLooseThenDied();
  w.push({ "docs/New/n3.md": null, "docs/Moved/n3.md": "# N3\n\n![Map](img/i4.png)\n" }, { renames: { "docs/New/n3.md": "docs/Moved/n3.md" } });
  await w.pass();
  assert.equal(w.doc("n3").trashed, undefined, "moved, not removed");
  assert.deepEqual([w.doc("n3").fileName, w.doc("n3").folderId], ["n3.md", folders(w, "Moved")[0]?.id]);
  assert.deepEqual(stateOf(w, "n3"), ["synced", undefined, "docs/Moved/n3.md"]);
  assert.ok(Object.hasOwn(w.files(), "docs/New/img/i4.png"), "its picture stays where it was");
  await writesNothing(w);
});

test("a path used twice in an import's unfinished window: the rename the bases name stands, and the import's own compare gives only what they don't list (rulings R73, 4b-R48)", async () => {
  const w = world();
  w.publish("d", "hb", { title: "D", files: { "index.md": "# D\n", "index.html": "<p>D</p>", "notes.txt": "one\n" }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  await w.pass();
  const base = w.mapping("hb").seenSha ?? w.store.get(CONN).headSha;
  // GitHub moves D's directory, and then a page comes in showing a file at D's old notes.txt: the path used twice. Its import's
  // record is built here as a pass that died once it was in would leave it, its mapping still comparing from the base.
  w.push({ "docs/d/index.md": null, "docs/d/notes.txt": null, "docs/a/index.md": "# D\n", "docs/a/notes.txt": "one\n" });
  const page = "# N\n\n![Notes](d/notes.txt)\n";
  w.push({ "docs/n.md": page, "docs/d/notes.txt": "two\n" });
  const commit = w.head().sha;
  w.publish("n", "hb", { title: "N", files: { "index.md": page, "index.html": "<p>N</p>", "d/notes.txt": "two\n" }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  w.doc("n").fileName = "n.md";
  w.store.set(`${CONN}/items/n`, { root: "hb", path: "docs/n.md", paths: { "docs/n.md": gitSha(page), "docs/d/notes.txt": gitSha("two\n") }, version: "v1", commit, at, gitOf: {}, over: base, shown: { base: "docs", copies: {} } });
  // GitHub then renames that page and the file it shows. The compare from the base names docs/d/notes.txt going to docs/a, D's;
  // the one from the import's commit names it going to docs/b.txt. Taken from both, the path would be named twice, no rename at
  // all, and D's move would read as a removal.
  w.push({ "docs/n.md": null, "docs/m.md": page, "docs/d/notes.txt": null, "docs/b.txt": "two\n" });
  const compares = [];
  w.tap({ before: (req, path) => (path.includes("/compare/") ? void compares.push(decodeURIComponent(path.split("/compare/")[1]).split("...")[0]) : undefined) });
  w.clock += MIN;
  await w.pass();
  assert.ok(compares.includes(commit), "the import's own head was compared, for the file of it the bases don't list");
  assert.equal(w.doc("d").trashed, undefined, "D moved, never removed");
  assert.deepEqual(stateOf(w, "d"), ["synced", undefined, "docs/a"]);
  assert.deepEqual(Object.keys(w.item("d").paths).sort(), ["docs/a/index.md", "docs/a/notes.txt"], "with its notes, as the bases name them");
  assert.deepEqual([w.doc("n").fileName, stateOf(w, "n")], ["m.md", ["synced", undefined, "docs/m.md"]], "and the page follows its own rename");
});

test("a rename of a path an earlier document used is followed, never cancelled by an older record's compare", async () => {
  // K's record is from the first commit. D1 once had docs/x.md, which GitHub renamed; D2 took the name; GitHub then moves D2's
  // file and edits K. A compare from K's commit names x.md going to D1's new place, which K's record has nothing to do with.
  const w = world();
  w.publish("k", "hb", { title: "K", ...md("# K\n") });
  w.publish("d1", "hb", { title: "X", ...md("# X one\n") });
  for (const id of ["o1", "o2", "o3", "o4", "o5", "o6"]) w.publish(id, "hb", { title: id.toUpperCase(), ...md(`# ${id}\n`) });
  await w.pass();
  const kCommit = w.item("k").commit;
  w.clock += MIN;
  w.push({ "docs/x.md": null, "docs/y.md": "# X one\n" }, { renames: { "docs/x.md": "docs/y.md" } });
  await w.pass();
  assert.equal(w.doc("d1").fileName, "y.md");
  w.clock += MIN;
  w.publish("d2", "hb", { title: "X", ...md("# X two\n") });
  await w.pass();
  assert.deepEqual([w.doc("d2").fileName, w.files()["docs/x.md"]], ["x.md", "# X two\n"], "D2 takes the name D1 left");
  w.clock += MIN;
  w.gh.requests.length = 0;
  // The same bytes leaving x.md and arriving at z.md: compare names the rename itself.
  w.push({ "docs/x.md": null, "docs/z.md": "# X two\n", "docs/k.md": "# K, edited\n" });
  await w.pass();
  assert.deepEqual([w.doc("d2").trashed ?? null, w.doc("d2").fileName], [null, "z.md"], "renamed, never put in the Trash");
  assert.deepEqual(stateOf(w, "d2"), ["synced", undefined, "docs/z.md"]);
  assert.equal(w.doc("k").currentVersion, "v2", "K's edit came in");
  assert.deepEqual(w.asked("GET", `/compare/${kCommit}...`), [], "and nothing was compared from K's old head, which K didn't need");
  assert.deepEqual(Object.keys(w.files()).filter((p) => /^docs\/[xyz]\.md$/.test(p)).sort(), ["docs/y.md", "docs/z.md"]);
});

/** Ben's document in Ana's Handbook beside six of hers, sent; then GitHub removes Ben's, which waits for him, removed-on-github. */
async function bensRemoved() {
  const w = world();
  w.store.set("folders/bens", folder("bens", "Ben's", null, [], "ben"));
  w.publish("bens", "hb", { title: "Bens", ...md("# Ben's\n"), by: "ben" });
  for (const id of ["o1", "o2", "o3", "o4", "o5", "o6"]) w.publish(id, "hb", { title: id.toUpperCase(), ...md(`# ${id}\n`) });
  await w.pass();
  w.clock += MIN;
  w.push({ "docs/bens.md": null });
  await w.pass();
  assert.deepEqual(stateOf(w, "bens").slice(0, 2), ["held", "removed-on-github"]);
  return w;
}

test("a removal that waits for its owner is never compared again from its record's old head, so the same bytes elsewhere are no rename of it", async () => {
  const w = await bensRemoved();
  // Passes over a branch GitHub left as it was ask GitHub for no compare at all (ruling R73).
  for (let i = 0; i < 3; i++) {
    w.clock += MIN;
    w.gh.requests.length = 0;
    const before = snapshot(w);
    await w.pass();
    assert.deepEqual(w.asked("GET", "/compare/"), [], `pass ${i + 1} compares nothing`);
    assert.equal(snapshot(w), before, `pass ${i + 1} changes nothing`);
  }
  // Somebody adds a file with the same bytes elsewhere: a new file, never Ben's document moved.
  w.clock += MIN;
  w.push({ "docs/archive/old-bens.md": "# Ben's\n" });
  await w.pass();
  assert.deepEqual(stateOf(w, "bens").slice(0, 2), ["held", "removed-on-github"], "still waiting for Ben, as removed");
  assert.equal(w.item("bens").moved, undefined);
  // Ben puts it in the Trash: that settles it, and the file somebody added stays theirs on GitHub.
  await w.run(() => trashDocument({ db: w.db, caller: { uid: "u-ben", emailLower: "ben@example.com", channel: "web" }, actor: { uid: "u-ben", email: "ben@example.com", channel: "web" } }, "bens"));
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.pass();
  }
  assert.equal(w.item("bens"), undefined);
  assert.equal(w.files()["docs/archive/old-bens.md"], "# Ben's\n");
});

test("a file with a removed document's bytes somewhere else is never taken off GitHub when the document leaves its folder", async () => {
  const w = await bensRemoved();
  w.clock += MIN;
  w.push({ "docs/archive/old-bens.md": "# Ben's\n" }, { message: "Keep a copy of Ben's old page" });
  await w.pass();
  // Ben moves his document out of Handbook: what goes is what its record names, never a file it doesn't (ruling R64).
  const { moveDocument } = require("../lib/lib/management.js");
  await w.run(() => moveDocument({ db: w.db, caller: { uid: "u-ben", emailLower: "ben@example.com", channel: "web" }, actor: { uid: "u-ben", email: "ben@example.com", channel: "web" } }, "bens", "bens"));
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.pass();
  }
  assert.equal(w.files()["docs/archive/old-bens.md"], "# Ben's\n", "the copy somebody kept stays");
  assert.equal(w.item("bens"), undefined);
});

test("a path used twice is followed for the document there now, beside a removal that waits for its owner", async () => {
  // The reused path with a held removal in place of an old record: x.md was D1's when Ben's record was agreed, so a compare from
  // that head pairs x.md with D1's new place. Neither that head nor any record's own compare may cancel D2's rename.
  const w = world();
  w.publish("bens", "hb", { title: "Bens", ...md("# Ben's\n"), by: "ben" });
  w.publish("d1", "hb", { title: "X", ...md("# X one\n") });
  for (const id of ["o1", "o2", "o3", "o4", "o5", "o6"]) w.publish(id, "hb", { title: id.toUpperCase(), ...md(`# ${id}\n`) });
  await w.pass();
  w.clock += MIN;
  w.push({ "docs/bens.md": null });
  await w.pass();
  assert.deepEqual(stateOf(w, "bens").slice(0, 2), ["held", "removed-on-github"]);
  w.clock += MIN;
  w.push({ "docs/x.md": null, "docs/y.md": "# X one\n" }, { renames: { "docs/x.md": "docs/y.md" } });
  await w.pass();
  w.clock += MIN;
  w.publish("d2", "hb", { title: "X", ...md("# X two\n") });
  await w.pass();
  assert.equal(w.doc("d2").fileName, "x.md");
  w.clock += MIN;
  w.push({ "docs/x.md": null, "docs/z.md": "# X two\n" });
  await w.pass();
  assert.deepEqual([w.doc("d2").trashed ?? null, w.doc("d2").fileName], [null, "z.md"]);
  assert.deepEqual(stateOf(w, "d2"), ["synced", undefined, "docs/z.md"]);
  assert.deepEqual(stateOf(w, "bens").slice(0, 2), ["held", "removed-on-github"]);
});

test("an edit and a rename the loop that trips the breaker took are agreed with them, so they are synced once it is answered", async () => {
  const w = await sentMany(4);
  w.push({ ...removing(ids(2)), "docs/d02.md": null, "docs/kept.md": "# d02, edited\n" }, { renames: { "docs/d02.md": "docs/kept.md" } });
  await w.pass();
  assert.equal(w.mapping("hb").reason, "deletes");
  assert.deepEqual([w.doc("d02").fileName, w.doc("d02").currentVersion], ["kept.md", "v2"], "the tripping loop took them");
  await w.op({ op: "putBack", folderId: "hb" });
  await w.drain();
  assert.deepEqual(stateOf(w, "d02"), ["synced", undefined, "docs/kept.md"]);
  assert.equal(w.files()["docs/kept.md"], "# d02, edited\n", "GitHub keeps its bytes");
  assert.deepEqual([w.item("d02").version, w.item("d02").moved], ["v2", undefined]);
});

test("GitHub's edit of a document Bikeshed moved comes in, and the send then moves it with GitHub's text", async () => {
  const w = await sentPlan();
  w.store.get("docs/plan").folderId = "guides";
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  await w.pass();
  assert.equal(textOf(w, "plan", "v2", "index.md"), "# Plan, edited on GitHub\n");
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/Guides/plan.md"]);
  assert.deepEqual([w.files()["docs/Guides/plan.md"], w.files()["docs/plan.md"]], ["# Plan, edited on GitHub\n", undefined]);
});

test("a file GitHub adds to a directory document Bikeshed moved goes with it, and nothing of it is left behind", async () => {
  const w = world();
  w.publish("d", "hb", { title: "D", files: { "index.md": "# D\n", "index.html": "<p>D</p>", "notes.txt": "one\n" }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  await w.pass();
  w.store.get("docs/d").folderId = "guides";
  w.push({ "docs/d/x3.txt": "three\n" });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(versionOf(w, "d", "v2").files.slice().sort(), ["index.html", "index.md", "notes.txt", "x3.txt"]);
  const theirs = Object.keys(w.files()).filter((p) => p.startsWith("docs/")).sort();
  assert.deepEqual(theirs, ["docs/Guides/d/index.md", "docs/Guides/d/notes.txt", "docs/Guides/d/x3.txt"], "no copy at the old place");
  assert.deepEqual(stateOf(w, "d"), ["synced", undefined, "docs/Guides/d"]);
  assert.deepEqual(Object.keys(w.item("d").paths).sort(), theirs);
});

test("someone else's document GitHub edited and then renamed where it is comes in renamed, never changed on both sides, even when the edit's pass died once it was in", async () => {
  const w = world();
  w.publish("bens", "hb", { title: "Bens", ...md("# Ben's\n"), by: "ben" });
  const d = w.doc("bens");
  Object.assign(d, { editorMembers: [...d.editorMembers, "ana@example.com"], members: [...d.members, "ana@example.com"] });
  await w.pass();
  w.push({ "docs/bens.md": "# Ben's, edited on GitHub\n" });
  w.clock += MIN;
  await passDyingAfter(w, "docs/bens/versions/v2");
  w.push({ "docs/bens.md": null, "docs/ben-notes.md": "# Ben's, edited on GitHub\n" }, { renames: { "docs/bens.md": "docs/ben-notes.md" } });
  await w.pass();
  assert.deepEqual(stateOf(w, "bens"), ["synced", undefined, "docs/ben-notes.md"]);
  assert.deepEqual([w.doc("bens").fileName, w.doc("bens").folderId, w.doc("bens").currentVersion], ["ben-notes.md", "hb", "v2"], "renamed where it is, and no version more");
  assert.equal(w.item("bens").version, "v2", "its edit is agreed");
});

// --- What a version records -----------------------------------------------------------

test("threads left on the base are counted on the new version", async () => {
  const w = await sentPlan();
  w.store.set("docs/plan/versions/v1/annotations/t1", { resolved: false, anchor: { exact: "Plan" }, authorEmail: "ben@example.com" });
  w.store.set("docs/plan/versions/v1/annotations/t2", { resolved: true, anchor: { exact: "Plan" }, authorEmail: "ben@example.com" });
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  await w.pass();
  assert.equal(versionOf(w, "plan", "v2").threadsLeftBehind, 1);
  w.push({ "docs/plan.md": "# Plan, edited again\n" });
  w.clock += MIN;
  await w.pass();
  assert.equal(versionOf(w, "plan", "v3").threadsLeftBehind, undefined, "none open on v2");
});

test("the threads an import leaves are counted for its head in the write that mints it, so a pass dying right after keeps the count (ruling 4b-R42)", async () => {
  const w = await sentPlan();
  w.store.set("docs/plan/versions/v1/annotations/t1", { resolved: false, anchor: { exact: "Plan" }, authorEmail: "ben@example.com" });
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  const head = w.head().sha;
  await passDyingAfter(w, "docs/plan/versions/v2");
  assert.equal(w.doc("plan").currentVersion, "v2");
  assert.deepEqual(w.conn().leftBehind, { head, count: 1 }, "counted with the version, before the pass died");
  await w.pass();
  const said = (w.gh.state.statuses[101]?.[head] ?? []).map((s) => [s.state, s.description]);
  assert.deepEqual(said, [["success", "Synced with Bikeshed; 1 open comment stays on an earlier version"]], "so the next pass at that head says it");
});

test("a version a Bikeshed commit carried names that commit", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  const first = w.head().sha;
  assert.deepEqual(versionOf(w, "plan", "v1").github, { commit: first, conn: C });
  w.publish("plan", "hb", md("# Plan, second\n"));
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(versionOf(w, "plan", "v2").github, { commit: w.head().sha, conn: C });
  assert.deepEqual(versionOf(w, "plan", "v1").github, { commit: first, conn: C }, "an earlier version keeps its own");
  // A version GitHub's commit made keeps that commit, whatever carries it later.
  w.push({ "docs/plan.md": "# Plan, from GitHub\n" });
  const theirs = w.head().sha;
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(versionOf(w, "plan", "v3").github, { commit: theirs, conn: C });
  w.store.get("docs/plan").folderId = "guides";
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/Guides/plan.md"], "# Plan, from GitHub\n");
  assert.deepEqual(versionOf(w, "plan", "v3").github, { commit: theirs, conn: C });
});

test("ingest keeps each imported file's git SHA, so the send reads no bytes back", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  w.bucket.downloads.length = 0;
  await w.pass();
  assert.equal(w.doc("plan").currentVersion, "v2");
  assert.deepEqual(w.bucket.downloads, [], "no Storage read in the whole pass");
  const kept = w.store.get(`${CONN}/hashes/${sha256("# Plan, edited on GitHub\n")}`);
  assert.equal(kept.gitSha, gitSha("# Plan, edited on GitHub\n"));
  assert.equal(kept.text, true);
  assert.deepEqual(w.item("plan").gitOf[sha256("# Plan, edited on GitHub\n")], { gitSha: gitSha("# Plan, edited on GitHub\n"), text: true });
});

// --- The loop's budget, the lease, and what never ingests --------------------------------

test("a loop takes at most 100 documents and 200 MiB, and the rest wait with dirty", async () => {
  const w = world();
  const ids = Array.from({ length: 101 }, (_, i) => `d${String(i).padStart(3, "0")}`);
  for (const id of ids) w.publish(id, "hb", { title: id, ...md(`# ${id}\n`) });
  await w.pass();
  w.push(Object.fromEntries(ids.map((id) => [`docs/${id}.md`, `# ${id}, edited\n`])));
  w.clock += MIN;
  let reads = 0;
  let firstLoop = null;
  w.tap({
    before: (req, path) => {
      if (req.method === "GET" && path.endsWith("/branches/main") && ++reads === 2) firstLoop = ids.filter((id) => w.doc(id).currentVersion === "v2").length;
    },
  });
  assert.deepEqual(await w.pass(), { outcome: "done", loops: 2 }, "the rest waited for a loop of its own");
  assert.equal(firstLoop, 100, "the first loop took 100");
  assert.deepEqual(ids.filter((id) => w.doc(id).currentVersion !== "v2"), [], "and the second the rest");
  for (const id of ids) assert.deepEqual(stateOf(w, id)[0], "synced", id);

  // Films a MiB inside the most Bikeshed syncs, one more than 200 MiB holds as GitHub lists them.
  const b = world();
  const fit = Math.floor((200 * MiB) / FILM);
  const films = Array.from({ length: fit + 1 }, (_, n) => `f${String(n).padStart(3, "0")}`);
  for (const id of films) b.publish(id, "hb", { title: id, files: { "index.md": `# ${id}\n`, "index.html": `<p>${id}</p>`, "film.png": `${id} one` }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  await b.pass();
  b.push(Object.fromEntries(films.map((id) => [`docs/${id}/film.png`, `${id} two`])), { sizes: Object.fromEntries(films.map((id) => [`docs/${id}/film.png`, FILM])) });
  b.clock += MIN;
  let bReads = 0;
  let bFirst = null;
  b.tap({
    before: (req, path) => {
      if (req.method === "GET" && path.endsWith("/branches/main") && ++bReads === 2) bFirst = films.filter((id) => b.doc(id).currentVersion === "v2");
    },
  });
  assert.deepEqual(await b.pass(), { outcome: "done", loops: 2 });
  assert.deepEqual(bFirst, films.slice(0, fit), `${fit} films, ${((fit * FILM) / MiB).toFixed(1)} MiB, in the first loop, as GitHub lists them; the next would pass 200`);
  assert.equal(b.doc(films[fit]).currentVersion, "v2");
});

test("a rename the loop's budget left for the next loop is still a rename there", async () => {
  const w = world();
  const ids = Array.from({ length: 101 }, (_, i) => `d${String(i).padStart(3, "0")}`);
  for (const id of ids) w.publish(id, "hb", { title: id, ...md(`# ${id}\n`) });
  await w.pass();
  const changes = {};
  const renames = {};
  for (const id of ids) {
    changes[`docs/${id}.md`] = null;
    changes[`docs/${id}-renamed.md`] = `# ${id}\n`;
    renames[`docs/${id}.md`] = `docs/${id}-renamed.md`;
  }
  w.push(changes, { renames });
  w.clock += MIN;
  assert.deepEqual(await w.pass(), { outcome: "done", loops: 2 });
  assert.deepEqual(ids.filter((id) => w.doc(id).trashed), [], "nothing read as a deletion");
  assert.deepEqual(ids.filter((id) => w.doc(id).fileName !== `${id}-renamed.md`), []);
  assert.equal(w.mapping("hb").seenSha, w.head().sha);
});

test("ingest checks the lease before every Bikeshed write, and stops when it has lost it", async () => {
  const w = world();
  w.publish("a", "hb", { title: "A", ...md("# A\n") });
  w.publish("b", "hb", { title: "B", ...md("# B\n") });
  await w.pass();
  w.push({ "docs/a.md": "# A, edited\n", "docs/b.md": "# B, edited\n" });
  w.clock += MIN;
  // Another attempt takes the lease the moment the first version is written.
  const set = w.store.set.bind(w.store);
  w.store.set = (k, v) => {
    set(k, v);
    if (k === "docs/a/versions/v2") set(CONN, { ...w.store.get(CONN), lease: { holder: "another", run: "r", until: Timestamp.fromMillis(w.clock + 10 * MIN) } });
    return w.store;
  };
  assert.equal((await w.pass()).outcome, "lost");
  assert.equal(w.doc("a").currentVersion, "v2");
  assert.equal(w.doc("b").currentVersion, "v1", "nothing written once the lease was gone");
  assert.equal(w.mapping("hb").seenSha, undefined, "nor the head it read");
});

// --- What a newer head or a newer Bikeshed change overtook ---------------------------------

test("a draft saved while GitHub's file is read is never replaced by the import, and the change waits", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  const sha = gitSha("# Plan, edited on GitHub\n");
  const draft = draftOf(w, "plan", "docs/plan/drafts/one", "# Plan, a draft\n");
  // Saved in the editor, now closed, after the pass listed the folder.
  w.tap({ before: (req, path) => { if (path.endsWith(`/git/blobs/${sha}`) && !w.store.get("docs/plan").draft) w.store.get("docs/plan").draft = { ...draft }; } });
  await w.pass();
  assert.equal(w.doc("plan").currentVersion, "v1", "no version over the draft");
  assert.deepEqual(w.doc("plan").draft, draft, "the draft stays");
  assert.equal(w.item("plan").version, "v1");
  assert.deepEqual(stateOf(w, "plan").slice(0, 2), ["held", "changed-on-github"], "changed on both sides");
  w.clock += MIN;
  await w.pass();
  // Now the send sees the draft too: a change on both sides, which a pull request carries.
  assert.deepEqual([w.doc("plan").currentVersion, ...stateOf(w, "plan").slice(0, 2)], ["v1", "conflict", "changed-on-github"]);
  assert.deepEqual(w.doc("plan").draft, draft);
});

test("a document Bikeshed published again while the pass read GitHub's files is never put in the Trash for GitHub's deletion", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": null, "docs/other.md": "# Other, edited on GitHub\n" });
  const sha = gitSha("# Other, edited on GitHub\n");
  let published = false;
  w.tap({
    before: (req, path) => {
      if (path.endsWith(`/git/blobs/${sha}`) && !published) {
        published = true;
        w.publish("plan", "hb", md("# Plan, second, from Bikeshed\n"));
      }
    },
  });
  await w.pass();
  assert.equal(w.doc("other").currentVersion, "v2", "the rest came in");
  assert.equal(w.doc("plan").trashed, undefined, "Bikeshed's newer version stays");
  assert.equal(w.doc("plan").currentVersion, "v2");
  assert.equal(w.item("plan").version, "v1", "its record stays, so its change is not lost");
  assert.deepEqual(stateOf(w, "plan").slice(0, 2), ["held", "changed-on-github"], "changed on both sides");
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("plan").trashed, undefined);
});

/** Ana's folder with ten documents, `plan`, and Guides holding `setup` and `deploy`, sent; then GitHub removes Guides and edits `plan`. */
async function guidesRemoved() {
  const w = world();
  for (let i = 0; i < 10; i++) w.publish(`f${i}`, "hb", { title: `F${i}`, ...md(`# F${i}\n`) });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("setup", "guides", { title: "Setup", ...md("# Setup\n") });
  w.publish("deploy", "guides", { title: "Deploy", ...md("# Deploy\n") });
  await w.pass();
  assert.deepEqual(Object.keys(w.files()).filter((p) => p.startsWith("docs/Guides/")).sort(), ["docs/Guides/deploy.md", "docs/Guides/setup.md"]);
  w.push({ "docs/Guides/setup.md": null, "docs/Guides/deploy.md": null, "docs/plan.md": "# Plan, edited on GitHub\n" });
  w.clock += MIN;
  return w;
}

test("a folder GitHub removed stays, with everything in it, while Bikeshed published a document in it during the loop", async () => {
  const w = await guidesRemoved();
  const sha = gitSha("# Plan, edited on GitHub\n");
  w.tap({ before: (req, path) => { if (path.endsWith(`/git/blobs/${sha}`) && w.doc("deploy").currentVersion === "v1") w.publish("deploy", "guides", md("# Deploy, second\n")); } });
  await w.pass();
  assert.equal(w.doc("plan").currentVersion, "v2", "the rest came in");
  assert.equal(w.store.get("folders/guides").trashed ?? null, null, "the folder stays");
  assert.equal(w.doc("deploy").trashed ?? null, null, "Bikeshed's newer version stays");
  assert.equal(w.doc("setup").trashed ?? null, null, "and nothing else in it went");
  assert.equal(w.doc("deploy").currentVersion, "v2");
  assert.deepEqual([w.item("deploy").version, w.item("setup").version], ["v1", "v1"], "their records stay");
  assert.deepEqual(stateOf(w, "deploy").slice(0, 2), ["held", "changed-on-github"], "changed on both sides");
  // The next pass decides each on its own: GitHub's deletion takes the one Bikeshed left alone, and the other waits.
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("deploy").trashed ?? null, null);
  assert.deepEqual(stateOf(w, "deploy").slice(0, 2), ["held", "changed-on-github"]);
  assert.equal(w.doc("setup").trashed?.by, "u-ana");
  assert.equal(w.store.get("folders/guides").trashed ?? null, null);
});

test("a folder GitHub removed comes back whole when Bikeshed publishes a document in it while it goes to the Trash", async () => {
  const w = await guidesRemoved();
  // Published the moment the folder itself is written to the Trash: only the documents' own writes can see it.
  const set = w.store.set.bind(w.store);
  let fired = false;
  w.store.set = (k, v) => {
    set(k, v);
    if (k === "folders/guides" && v?.trashed && !fired) {
      fired = true;
      // The document the walk reaches after `setup`, so `setup` has gone by then.
      w.publish("deploy", "guides", md("# Deploy, second\n"));
    }
    return w.store;
  };
  await w.pass();
  assert.ok(fired, "the folder's own Trash write was reached");
  assert.deepEqual(eventsOf(w, "setup").map((e) => `${e.type} ${e.actor.channel}`), ["doc.trashed github", "doc.restored github"], "setup went, and came back");
  assert.equal(w.store.get("folders/guides").trashed ?? null, null, "the folder is back");
  assert.equal(w.doc("deploy").trashed ?? null, null, "Bikeshed's newer version stays");
  assert.equal(w.doc("setup").trashed ?? null, null, "and what had already gone came back");
  assert.equal(w.doc("deploy").currentVersion, "v2");
  assert.deepEqual([w.item("setup").version, w.item("deploy").version], ["v1", "v1"], "their records stay");
  assert.deepEqual(stateOf(w, "deploy").slice(0, 2), ["held", "changed-on-github"]);
});

/** Ten documents and Guides holding `setup` and `deploy`, sent, with `also` run before; then GitHub removes Guides. */
async function guidesGone(also = () => {}, opts = {}) {
  const w = world(opts);
  for (let i = 0; i < 10; i++) w.publish(`f${i}`, "hb", { title: `F${i}`, ...md(`# F${i}\n`) });
  w.publish("setup", "guides", { title: "Setup", ...md("# Setup\n") });
  w.publish("deploy", "guides", { title: "Deploy", ...md("# Deploy\n") });
  also(w);
  await w.pass();
  w.push({ "docs/Guides/setup.md": null, "docs/Guides/deploy.md": null });
  w.clock += MIN;
  w.gh.requests.length = 0;
  return w;
}

/** Run `fn` once, at the pass's first read of a tree: after ingest's listing, before anything is written. */
function onceListed(w, fn) {
  let fired = false;
  w.tap({ before: (req, path) => { if (!fired && req.method === "GET" && path.includes("/git/trees/")) { fired = true; fn(); } } });
  return () => fired;
}

test("a folder GitHub removed stays while Bikeshed moves a document into it during the loop", async () => {
  const w = await guidesGone((v) => v.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") }));
  const fired = onceListed(w, () => { w.store.get("docs/plan").folderId = "guides"; });
  await w.pass();
  assert.ok(fired());
  assert.equal(w.store.get("folders/guides").trashed ?? null, null, "the folder stays");
  assert.equal(w.doc("plan").trashed ?? null, null, "the document Bikeshed moved in stays");
  assert.equal(w.files()["docs/plan.md"], "# Plan\n", "and its file stays on GitHub");
  // The next pass decides each on its own: GitHub's deletions take the two it removed, and the send moves the other.
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.doc("setup").trashed?.by, w.doc("deploy").trashed?.by], ["u-ana", "u-ana"]);
  assert.equal(w.doc("plan").trashed ?? null, null);
  assert.equal(w.files()["docs/Guides/plan.md"], "# Plan\n");
});

test("a document GitHub removed that its owner moves out of the folder during the loop is never put in the Trash", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": null });
  // Read in Handbook; by the time the Trash would take it, Ana has filed it outside every synced folder.
  const fired = onceListed(w, () => { w.store.get("docs/plan").folderId = "plain"; });
  await w.pass();
  assert.ok(fired());
  assert.deepEqual([w.doc("plan").trashed ?? null, w.doc("plan").folderId], [null, "plain"], "no longer the folder's to put in the Trash");
  // The next pass finds it gone from the folder, and from GitHub, so nothing of it is left to say.
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("plan").trashed ?? null, null);
  assert.equal(w.item("plan"), undefined);
});

test("a folder GitHub removed stays while Bikeshed moves a folder into it during the loop", async () => {
  const w = await guidesGone((v) => {
    v.store.set("folders/archive", folder("archive", "Archive", "hb", ["hb"], "ana", { sync: IN("hb") }));
    v.publish("old", "archive", { title: "Old", ...md("# Old\n") });
  });
  assert.equal(w.files()["docs/Archive/old.md"], "# Old\n");
  const fired = onceListed(w, () => Object.assign(w.store.get("folders/archive"), { parentId: "guides", ancestors: ["hb", "guides"], depth: 2 }));
  await w.pass();
  assert.ok(fired());
  assert.equal(w.store.get("folders/guides").trashed ?? null, null, "the folder stays");
  assert.equal(w.store.get("folders/archive").trashed ?? null, null, "so does the folder Bikeshed moved in");
  assert.equal(w.doc("old").trashed ?? null, null, "and what it holds");
});

test("a folder GitHub removed stays while Bikeshed moves it during the loop", async () => {
  const w = await guidesGone((v) => v.store.set("folders/older", folder("older", "Older", "hb", ["hb"], "ana", { sync: IN("hb") })));
  const fired = onceListed(w, () => Object.assign(w.store.get("folders/guides"), { parentId: "older", ancestors: ["hb", "older"], depth: 2 }));
  await w.pass();
  assert.ok(fired());
  assert.equal(w.store.get("folders/guides").trashed ?? null, null, "the folder Bikeshed moved stays");
  assert.deepEqual([w.doc("setup").trashed ?? null, w.doc("deploy").trashed ?? null], [null, null], "and so does everything in it");
  assert.notEqual(w.doc("setup").sync?.reason, "removed-on-github", "held by nothing of ingest's");
});

test("a folder GitHub removed goes to the Trash without another mapping's root inside it, which stays where it is", async () => {
  const w = await guidesGone(
    (v) => {
      v.publish("ideas", "ben-notes", { title: "Ideas", ...md("# Ideas\n"), by: "ben" });
      // Mappings never nest; were one ever inside another's folder, its tree is its own.
      v.store.get("folders/ben-notes").parentId = "guides";
    },
    { maps: ["hb", "ben"] },
  );
  Object.assign(w.mapping("ben-notes"), { state: "paused", reason: "by-owner" });
  await w.pass();
  assert.equal(w.store.get("folders/guides").trashed?.by, "u-ana", "the folder GitHub removed goes");
  assert.deepEqual([w.doc("setup").trashed?.by, w.doc("deploy").trashed?.by], ["u-ana", "u-ana"]);
  assert.equal(w.store.get("folders/ben-notes").trashed ?? null, null, "the other mapping's root stays");
  assert.equal(w.doc("ideas").trashed ?? null, null, "with everything in it");
});

test("what a loop kept of a document is dropped when GitHub's head moves on, so a rename after it is never read as a deletion", async () => {
  const w = await sentPlan();
  const pointer = "version https://git-lfs.github.com/spec/v1\noid sha256:4d7a214614ab2935c943f9e0ff69d22eadbb8f32b1258daaa5e2ca24d17e2393\nsize 12345\n";
  // Renamed into LFS: held, and kept for the pass's next loop.
  w.push({ "docs/plan.md": null, "docs/roadmap.md": pointer }, { renames: { "docs/plan.md": "docs/roadmap.md" } });
  w.publish("other", "hb", md("# Other, second\n"));
  let pushed = false;
  w.tap({
    before: (req, path) => {
      if (req.method === "POST" && path.endsWith("/git/commits") && !pushed) {
        pushed = true;
        // While the send is under way, GitHub renames it again, out of LFS.
        w.push({ "docs/roadmap.md": null, "docs/final.md": "# Plan, final\n" }, { renames: { "docs/roadmap.md": "docs/final.md" } });
      }
    },
  });
  assert.deepEqual(await w.pass(), { outcome: "done", loops: 2 });
  assert.equal(w.doc("plan").trashed, undefined);
  assert.deepEqual([w.doc("plan").fileName, w.doc("plan").currentVersion], ["final.md", "v2"], "the new head was decided afresh");
  assert.equal(textOf(w, "plan", "v2", "index.md"), "# Plan, final\n");
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/final.md"]);
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("plan").trashed, undefined, "nor a pass later");
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/final.md"]);
});

test("a change GitHub lists as more than a version holds waits too-large-on-github, naming its largest file, and none of it is read", async () => {
  const w = world();
  const names = ["a", "b", "c", "d", "e", "f"].map((n) => `${n}.png`);
  w.publish("album", "hb", { title: "Album", files: { "index.md": "# Album\n", "index.html": "<p>Album</p>", ...Object.fromEntries(names.map((n) => [n, `${n} one`])) }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  await w.pass();
  const MiB = 1024 * 1024;
  // 545 MiB as GitHub lists them, each a picture under its own cap; the bytes here are small.
  const sizes = Object.fromEntries(names.map((n) => [`docs/album/${n}`, (n === "d.png" ? 95 : 90) * MiB]));
  w.push(Object.fromEntries(names.map((n) => [`docs/album/${n}`, `${n} two`])), { sizes });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("album").currentVersion, "v1");
  assert.deepEqual(stateOf(w, "album"), ["held", "too-large-on-github", "docs/album"]);
  assert.deepEqual(w.doc("album").sync.detail, ["docs/album/d.png"]);
  assert.deepEqual(names.filter((n) => w.asked("GET", `/git/blobs/${gitSha(`${n} two`)}`).length > 0), [], "nothing of it was read");
});

test("ingest maps too-large by code: a change that takes the version over Bikeshed's caps waits too-large-on-github, however the refusal is worded", async () => {
  const publish = require("../lib/lib/publish.js");
  const real = publish.reviseDocument;
  // As many pictures a MiB inside the most Bikeshed syncs as the 500 MiB a version holds has room for, as the version's record
  // holds them; the bytes here are small. A picture GitHub adds a MiB larger than the room left, and so within the most Bikeshed
  // syncs, takes the version over.
  const kept = Math.floor((500 * MiB) / FILM);
  const over = 500 * MiB - kept * FILM + MiB;
  for (const words of [null, "Bikeshed can't take this version as it is"]) {
    const w = world();
    const names = Array.from({ length: kept }, (_, n) => `p${String(n).padStart(3, "0")}.png`);
    w.publish("album", "hb", { title: "Album", files: { "index.md": "# Album\n", "index.html": "<p>Album</p>", ...Object.fromEntries(names.map((n) => [n, `${n} one`])) }, format: "markdown", entry: "index.html", sourceEntry: "index.md", sizes: Object.fromEntries(names.map((n) => [n, FILM])) });
    await w.pass();
    assert.deepEqual(stateOf(w, "album"), ["synced", undefined, "docs/album"]);
    // What GitHub's change lists is well under a version's cap; what the version would come to is over it, so only the publish can say.
    w.push({ "docs/album/index.md": "# Album, more\n", "docs/album/z.png": Buffer.alloc(over, 1) });
    w.clock += MIN;
    // The control: the same refusal in other words.
    if (words) publish.reviseDocument = async (...args) => {
      const r = await real(...args);
      return "error" in r && !("status" in r) ? { ...r, error: words } : r;
    };
    try {
      await w.pass();
    } finally {
      publish.reviseDocument = real;
    }
    const label = words ? "reworded" : "as worded";
    assert.equal(w.doc("album").currentVersion, "v1", label);
    assert.deepEqual(stateOf(w, "album"), ["held", "too-large-on-github", "docs/album"], label);
  }
});

test("a paused mapping ingests nothing", async () => {
  const w = world({ maps: ["hb", "ben"] });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  w.publish("ideas", "ben-notes", { title: "Ideas", ...md("# Ideas\n"), by: "ben" });
  await w.pass();
  Object.assign(w.mapping("hb"), { state: "paused", reason: "by-owner" });
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n", "docs/other.md": null, "ben/ideas.md": "# Ideas, edited on GitHub\n" });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("ideas").currentVersion, "v2", "the connected mapping beside it takes its change");
  assert.equal(w.doc("plan").currentVersion, "v1");
  assert.equal(w.doc("other").trashed, undefined);
  assert.equal(w.asked("GET", `/git/blobs/${gitSha("# Plan, edited on GitHub\n")}`).length, 0);
});

test("while GitHub's wait lies ahead, nothing comes in", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  w.store.get(CONN).retryAt = Timestamp.fromMillis(w.clock + 10 * MIN);
  w.gh.requests.length = 0;
  await assert.rejects(w.pass(), (e) => e.name === "GithubError" && !e.permanent);
  assert.equal(w.doc("plan").currentVersion, "v1");
  assert.deepEqual(w.gh.requests, [], "GitHub was asked nothing");
});

test("a document GitHub changed in a folder whose part of the branch is too large is left alone", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  w.gh.state.trees[`101:${w.head().tree}`].truncated = ["docs"];
  await w.pass();
  assert.equal(w.doc("plan").currentVersion, "v1");
  assert.deepEqual([w.conn().state, w.conn().reason], ["paused", "tree-too-large"]);
});

// --- A document someone else filed in a synced folder (ADR 0055, decision 3, rulings R45–R49) -------------------------
//
// Dana connected Handbook, and Ben can edit Guides inside it. Sam owns Travel, at home in a folder of his outside every
// synced tree, and shares it; Dana or Ben lists it in Handbook or Guides. Everything GitHub does to it comes in as Dana, through
// Bikeshed's own filing, renaming and revising, and only as far as Bikeshed lets her.

const { persistDocMembership } = require("../lib/lib/folders.js");
const { fileDocument } = require("../lib/lib/placements.js");
const { restoreFolder, trashDocument } = require("../lib/lib/trash.js");
const { manageMapping } = require("../lib/lib/github/mappings.js");

/** What a person's request carries, in Bikeshed's own browser. */
const asPerson = (w, who) => ({ db: w.db, caller: { uid: `u-${who}`, emailLower: `${who}@example.com`, channel: "web" }, actor: { uid: `u-${who}`, email: `${who}@example.com`, channel: "web" } });

/** The world, Dana's: Handbook, Guides and the mapping are hers, Ben can edit Guides, and Sam's folder is outside every tree. */
function danas(opts) {
  const w = world(opts);
  for (const id of ["hb", "guides"]) Object.assign(w.store.get(`folders/${id}`), owned("dana"));
  const guides = w.store.get("folders/guides");
  for (const key of ["members", "suggesterMembers", "editorMembers"]) guides[key] = [...guides[key], "ben@example.com"].sort();
  guides.editors = ["ben@example.com"];
  Object.assign(w.mapping("hb"), { ownerUid: "u-dana", ownerEmail: "dana@example.com", githubLogin: "dana-gh" });
  for (const who of ["dana", "sam"]) {
    w.users[`u-${who}`] = account(who);
    w.store.set(`users/u-${who}`, { uid: `u-${who}`, email: `${who}@example.com` });
  }
  w.store.set("profiles/u-dana", { name: "Dana R", chosen: true });
  w.store.set("folders/sams", folder("sams", "Sam's", null, [], "sam"));
  return w;
}

/** Sam's `id`, at home in his folder, shared as `shares` says. */
async function sams(w, id, shares) {
  const title = id[0].toUpperCase() + id.slice(1);
  w.publish(id, "sams", { title, by: "sam", ...md(`# ${title}\n`) });
  Object.assign(w.doc(id), shares);
  await w.run(() => persistDocMembership(w.db, w.db.collection("docs").doc(id)));
}

/** File `id` as `who` does from the Move dialog. */
const fileAs = (w, id, request, who) =>
  w.run(() => fileDocument(asPerson(w, who), { id, ref: w.db.collection("docs").doc(id), data: w.doc(id) }, request));

/** Each listing's time, oldest first by the order given, so which is older never rests on a millisecond. */
async function aged(w, id, order) {
  const d = w.doc(id);
  d.placements = d.placements.map((p) => ({ ...p, at: Timestamp.fromMillis(1000 + order.indexOf(p.folderId)) }));
  await w.run(() => persistDocMembership(w.db, w.db.collection("docs").doc(id)));
}

/** The role a folder's people get through a document's listing there, as its grants say. */
const roleThere = (d, folderId) => ["viewer", "suggester", "editor", "approver"].find((r) => (d[`${r}s`] ?? []).includes(`folder:${folderId}`)) ?? null;

test("GitHub's edit of a placed document comes in when Dana can edit it, as a version of Sam's document badged GitHub", async () => {
  const w = danas();
  // Ben lists it in Guides giving its people Editor: Dana can edit it through that listing alone.
  await sams(w, "travel", { editors: ["ben@example.com"] });
  await fileAs(w, "travel", { folder: "guides", role: "editor" }, "ben");
  assert.ok(w.doc("travel").editorMembers.includes("dana@example.com") && !w.doc("travel").editors.includes("dana@example.com"), "Dana edits it through Guides' grant, not her own");
  await w.pass();
  assert.deepEqual(stateOf(w, "travel"), ["synced", undefined, "docs/Guides/travel.md"]);
  w.push({ "docs/Guides/travel.md": "# Travel, edited on GitHub\n" });
  const head = w.head().sha;
  w.store.get(CONN).lastPush = { login: "dana-gh", after: head, at };
  w.clock += MIN;
  w.gh.requests.length = 0;
  await w.pass();
  const d = w.doc("travel");
  assert.deepEqual([d.currentVersion, d.ownerUid, d.folderId, d.placedIn], ["v2", "u-sam", "sams", ["guides"]], "a version of Sam's document, which stays where he keeps it");
  const v2 = versionOf(w, "travel", "v2");
  assert.deepEqual(v2.publishedBy, { uid: "u-dana", email: "dana@example.com", channel: "github", tokenId: "github:hb", via: `GitHub, pushed by @dana-gh (${head.slice(0, 7)})` }, "badged GitHub, made as Dana");
  assert.equal(v2.publishedByEmail, "dana@example.com");
  assert.deepEqual(v2.github, { commit: head, conn: C });
  assert.equal(textOf(w, "travel", "v2", "index.md"), "# Travel, edited on GitHub\n");
  assert.deepEqual(gitWrites(w), [], "nothing goes back to GitHub");
  assert.deepEqual(stateOf(w, "travel"), ["synced", undefined, "docs/Guides/travel.md"]);
});

test("GitHub's edit waits no-access when Dana can only view it, and comes in once she can edit", async () => {
  const w = danas();
  await sams(w, "travel", { editors: ["ben@example.com"] });
  await fileAs(w, "travel", { folder: "guides", role: "viewer" }, "ben");
  await w.pass();
  assert.deepEqual(stateOf(w, "travel"), ["synced", undefined, "docs/Guides/travel.md"], "a Viewer listing still syncs");
  w.push({ "docs/Guides/travel.md": "# Travel, edited on GitHub\n" });
  w.clock += MIN;
  w.gh.requests.length = 0;
  await w.pass();
  assert.equal(w.doc("travel").currentVersion, "v1", "Bikeshed's own check refused it");
  assert.deepEqual(stateOf(w, "travel"), ["held", "no-access", "docs/Guides/travel.md"]);
  assert.deepEqual(w.doc("travel").sync.detail, ["docs/Guides/travel.md"]);
  assert.deepEqual(gitWrites(w), [], "GitHub keeps its edit");
  assert.equal(w.files()["docs/Guides/travel.md"], "# Travel, edited on GitHub\n");
  // Ben gives Guides' people Editor instead, in the same listing.
  await fileAs(w, "travel", { folder: "guides", role: "editor" }, "ben");
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("travel").currentVersion, "v2");
  assert.deepEqual([versionOf(w, "travel", "v2").publishedBy.uid, versionOf(w, "travel", "v2").publishedBy.channel], ["u-dana", "github"]);
  assert.equal(textOf(w, "travel", "v2", "index.md"), "# Travel, edited on GitHub\n");
  assert.deepEqual(stateOf(w, "travel"), ["synced", undefined, "docs/Guides/travel.md"]);
});

test("GitHub deleting a placed document takes it out of Handbook, leaves Sam's document where it is, and counts toward the breaker", async () => {
  const w = danas();
  w.publish("plan", "hb", { title: "Plan", by: "dana", ...md("# Plan\n") });
  w.publish("other", "hb", { title: "Other", by: "dana", ...md("# Other\n") });
  await sams(w, "travel", { editors: ["dana@example.com"] });
  await fileAs(w, "travel", { folder: "hb", role: "editor" }, "dana");
  await w.pass();
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "docs/other.md", "docs/plan.md", "docs/travel.md"]);
  // Two of three removed at once: the breaker's to ask about, the listing counted as the Trash would be.
  w.push({ "docs/plan.md": null, "docs/travel.md": null });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason], ["paused", "deletes"]);
  assert.equal(w.mapping("hb").deletes.count, 2);
  assert.deepEqual(w.mapping("hb").deletes.items, [{ docId: "plan", path: "docs/plan.md" }, { docId: "travel", path: "docs/travel.md" }]);
  assert.deepEqual(w.doc("travel").placedIn, ["hb"], "nothing is taken out before the answer");
  assert.equal(w.doc("plan").trashed, undefined);
  // Put them in the Trash: Dana's own goes there, and Sam's only out of Handbook.
  await w.run(() => manageMapping(asPerson(w, "dana"), "applyDeletes", "hb"));
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("plan").trashed?.by, "u-dana");
  const d = w.doc("travel");
  assert.deepEqual([d.trashed ?? null, d.ownerUid, d.folderId, d.currentVersion], [null, "u-sam", "sams", "v1"], "Sam's document stays where he keeps it, as it was");
  assert.deepEqual([d.placedIn, d.placements, roleThere(d, "hb")], [[], [], null], "out of Handbook, and Handbook's people with it");
  assert.equal(d.sync, undefined, "nothing of it syncs any more");
  assert.equal(w.item("travel"), undefined);
  const placed = eventsOf(w, "travel").filter((e) => e.type === "doc.placed").at(-1);
  assert.deepEqual([placed.actor.uid, placed.actor.channel, placed.data.from, placed.data.to], ["u-dana", "github", "hb", null]);
  assert.equal(w.mapping("hb").state, "connected");
});

test("GitHub moving a placed document Dana added moves her placement, keeping its role", async () => {
  const w = danas({ maps: ["hb", "ben"] });
  // Her own Setup stays in Guides, so GitHub's move is of the one file, not of the folder.
  w.publish("setup", "guides", { title: "Setup", by: "dana", ...md("# Setup\n") });
  await sams(w, "travel", { editors: ["dana@example.com", "ben@example.com"] });
  // Dana may give up to Editor, and gives Guides' people Suggester.
  await fileAs(w, "travel", { folder: "guides", role: "suggester" }, "dana");
  // Ben lists it in his own synced folder too, later: Dana's listing, the older, is the one it syncs through.
  await fileAs(w, "travel", { folder: "ben-notes", role: "viewer" }, "ben");
  await aged(w, "travel", ["guides", "ben-notes"]);
  assert.equal(w.doc("travel").sync.via, "guides");
  await w.pass();
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "docs/Guides/setup.md", "docs/Guides/travel.md"]);
  const age = w.doc("travel").placements.find((p) => p.folderId === "guides").at.toMillis();
  w.push({ "docs/Guides/travel.md": null, "docs/Archive/travel.md": "# Travel\n" }, { renames: { "docs/Guides/travel.md": "docs/Archive/travel.md" } });
  w.clock += MIN;
  w.gh.requests.length = 0;
  await w.pass();
  const [archive] = folders(w, "Archive");
  assert.deepEqual([archive?.parentId, archive?.ownerUid], ["hb", "u-dana"], "the folder GitHub named, made as Dana");
  const d = w.doc("travel");
  assert.deepEqual([d.folderId, d.ownerUid, d.currentVersion], ["sams", "u-sam", "v1"], "its home is no part of it");
  const mine = d.placements.find((p) => p.byUid === "u-dana");
  assert.deepEqual([mine.folderId, mine.at.toMillis()], [archive.id, age], "her listing moved, as old as it was");
  assert.deepEqual([roleThere(d, archive.id), roleThere(d, "guides")], ["suggester", null], "keeping its role");
  assert.deepEqual(d.placements.find((p) => p.byUid === "u-ben").folderId, "ben-notes", "Ben's listing stays");
  assert.equal(d.sync.via, archive.id, "and it still syncs through hers");
  assert.deepEqual(gitWrites(w), [], "GitHub already has it where it went");
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "docs/Archive/travel.md", "docs/Guides/setup.md"]);
  assert.deepEqual(stateOf(w, "travel"), ["synced", undefined, "docs/Archive/travel.md"]);
  assert.equal(w.item("travel").moved, undefined);
});

test("GitHub moving and renaming a placed document Dana added moves and renames her listing in one write, so a pass dying right after it leaves nothing held (ruling R88)", async () => {
  const w = danas();
  w.publish("setup", "guides", { title: "Setup", by: "dana", ...md("# Setup\n") });
  await sams(w, "travel", { editors: ["dana@example.com", "ben@example.com"] });
  await fileAs(w, "travel", { folder: "guides", role: "suggester" }, "dana");
  await w.pass();
  assert.deepEqual(stateOf(w, "travel"), ["synced", undefined, "docs/Guides/travel.md"]);
  w.push({ "docs/Guides/travel.md": null, "docs/Archive/trips.md": "# Travel\n" }, { renames: { "docs/Guides/travel.md": "docs/Archive/trips.md" } });
  w.clock += MIN;
  await passDyingAfter(w, "docs/travel");
  const [archive] = folders(w, "Archive");
  const d = w.doc("travel");
  assert.deepEqual([d.folderId, d.placements.find((p) => p.byUid === "u-dana").folderId, d.fileName], ["sams", archive.id, "trips.md"], "her listing moved and renamed together, before the pass died");
  assert.deepEqual(eventsOf(w, "travel").filter((e) => e.actor?.channel === "github").map((e) => e.type), ["doc.placed", "file.renamed"], "each said, by GitHub");
  await w.pass();
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "travel"), ["synced", undefined, "docs/Archive/trips.md"]);
});

test("GitHub moving a placed document someone else added waits moved-on-github", async () => {
  const w = danas();
  w.publish("setup", "guides", { title: "Setup", by: "dana", ...md("# Setup\n") });
  await sams(w, "travel", { editors: ["ben@example.com"] });
  await fileAs(w, "travel", { folder: "guides", role: "editor" }, "ben");
  await w.pass();
  w.push({ "docs/Guides/travel.md": null, "docs/Archive/travel.md": "# Travel\n" }, { renames: { "docs/Guides/travel.md": "docs/Archive/travel.md" } });
  w.clock += MIN;
  w.gh.requests.length = 0;
  await w.pass();
  assert.deepEqual(stateOf(w, "travel").slice(0, 2), ["held", "moved-on-github"]);
  assert.deepEqual(w.doc("travel").sync.detail, ["docs/Archive/travel.md"]);
  assert.equal(w.item("travel").moved, "docs/Archive/travel.md", "GitHub's place is kept");
  const d = w.doc("travel");
  assert.deepEqual([d.folderId, d.placedIn, d.placements.map((p) => p.byUid), roleThere(d, "guides")], ["sams", ["guides"], ["u-ben"], "editor"], "Ben's listing stays where he made it");
  assert.deepEqual(folders(w, "Archive"), [], "and no folder is made for it");
  assert.deepEqual(gitWrites(w), []);
});

test("a listing both sides moved to one place while the breaker held its folder, renamed on GitHub and then taken out, leaves GitHub from where GitHub has it (ruling R64)", async () => {
  // Seed 20261216 of the fuzz, made small.
  const w = danas({ maps: ["hb", "ben"] });
  for (const id of ["x1", "x2", "x3"]) w.publish(id, "hb", { title: id, by: "dana", ...md(`# ${id}\n`) });
  await sams(w, "travel", { editors: ["dana@example.com"] });
  await fileAs(w, "travel", { folder: "guides", role: "editor" }, "dana");
  await w.pass();
  // Dana moves her listing to Handbook as GitHub moves the file there, in a push removing two others: the breaker trips.
  await fileAs(w, "travel", { folder: "hb", role: "editor" }, "dana");
  w.push({ "docs/Guides/travel.md": null, "docs/travel.md": "# Travel\n", "docs/x1.md": null, "docs/x2.md": null }, { renames: { "docs/Guides/travel.md": "docs/travel.md" } });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason], ["paused", "deletes"]);
  assert.deepEqual([w.item("travel").path, w.item("travel").moved], ["docs/Guides/travel.md", "docs/travel.md"]);
  w.publish("bn", "ben-notes", { title: "bn", by: "ben", ...md("# bn\n") });
  w.clock += MIN;
  await w.pass();
  // GitHub renames it and puts back what it removed; Dana takes her listing out; Put them back on GitHub resumes the folder.
  w.push({ "docs/travel.md": null, "docs/trips.md": "# Travel\n", "docs/x1.md": "# x1\n", "docs/x2.md": "# x2\n" }, { renames: { "docs/travel.md": "docs/trips.md" } });
  await fileAs(w, "travel", { removeFrom: "hb" }, "dana");
  await w.run(() => manageMapping(asPerson(w, "dana"), "putBack", "hb"));
  w.clock += MIN;
  await w.pass();
  w.clock += MIN;
  await w.pass();
  assert.equal(w.mapping("hb").state, "connected");
  assert.deepEqual(Object.keys(w.files()).sort(), ["README.md", "ben/bn.md", "docs/x1.md", "docs/x2.md", "docs/x3.md"], "nothing of it is left on GitHub, so nothing there comes home as a document of its own");
  assert.equal(w.item("travel"), undefined);
});

test("a listing Ben made, which GitHub's folder rename carried before its record caught up, waits moved-on-github when GitHub moves it on, pass after pass, never changed on both sides (ruling R93)", async () => {
  const w = danas();
  w.publish("setup", "guides", { title: "Setup", by: "dana", ...md("# Setup\n") });
  await sams(w, "travel", { editors: ["ben@example.com"] });
  await fileAs(w, "travel", { folder: "guides", role: "editor" }, "ben");
  await w.pass();
  assert.deepEqual(stateOf(w, "travel"), ["synced", undefined, "docs/Guides/travel.md"]);
  // GitHub renames Guides, and the pass that follows it dies once the folder is renamed, before any record catches up.
  w.push({ "docs/Guides/setup.md": null, "docs/Guides/travel.md": null, "docs/Manuals/setup.md": "# Setup\n", "docs/Manuals/travel.md": "# Travel\n" }, { renames: { "docs/Guides/setup.md": "docs/Manuals/setup.md", "docs/Guides/travel.md": "docs/Manuals/travel.md" } });
  w.clock += MIN;
  await passDyingAfter(w, "folders/guides");
  assert.equal(w.store.get("folders/guides").name, "Manuals");
  assert.deepEqual([w.item("travel").path, w.item("travel").moved], ["docs/Guides/travel.md", "docs/Manuals/travel.md"], "its record not caught up");
  // Then GitHub moves Travel out of the folder: Ben's listing, which only Ben may move.
  w.push({ "docs/Manuals/travel.md": null, "docs/travel.md": "# Travel\n" }, { renames: { "docs/Manuals/travel.md": "docs/travel.md" } });
  await w.pass();
  assert.deepEqual(stateOf(w, "travel").slice(0, 2), ["held", "moved-on-github"]);
  assert.deepEqual([w.item("travel").moved, w.item("travel").followed], ["docs/travel.md", "docs/Manuals/travel.md"], "GitHub's place, and the place the pass took it to beside it");
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.pass();
    assert.deepEqual(stateOf(w, "travel").slice(0, 2), ["held", "moved-on-github"], `still waiting for Ben, pass ${i + 1}`);
  }
  assert.deepEqual(w.doc("travel").sync.detail, ["docs/travel.md"]);
  // GitHub moves it back into the folder, where Bikeshed has it: synced there, its record caught up, and nothing is kept.
  w.push({ "docs/travel.md": null, "docs/Manuals/travel.md": "# Travel\n" }, { renames: { "docs/travel.md": "docs/Manuals/travel.md" } });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "travel"), ["synced", undefined, "docs/Manuals/travel.md"]);
  assert.deepEqual([w.item("travel").path, w.item("travel").moved, w.item("travel").followed], ["docs/Manuals/travel.md", undefined, undefined]);
  assert.deepEqual(w.doc("travel").placements.map((p) => [p.byUid, p.folderId]), [["u-ben", "guides"]], "Ben's listing never moved");
});

/**
 * Sam's Travel, which Dana lists in Guides, beside three of her own in Handbook, sent once; then GitHub moves it to Handbook, and the
 * pass that follows dies once her listing is there, before its record catches up.
 */
async function travelTakenUp() {
  const w = danas();
  for (const id of ["x1", "x2", "x3"]) w.publish(id, "hb", { title: id, by: "dana", ...md(`# ${id}\n`) });
  await sams(w, "travel", { editors: ["dana@example.com"] });
  await fileAs(w, "travel", { folder: "guides", role: "editor" }, "dana");
  await w.pass();
  assert.deepEqual([...stateOf(w, "travel"), w.item("travel").by], ["synced", undefined, "docs/Guides/travel.md", "u-dana"]);
  w.push({ "docs/Guides/travel.md": null, "docs/travel.md": "# Travel\n" }, { renames: { "docs/Guides/travel.md": "docs/travel.md" } });
  w.clock += MIN;
  await passDyingAfter(w, "docs/travel");
  assert.deepEqual(w.doc("travel").placements.map((p) => [p.byUid, p.folderId]), [["u-dana", "hb"]], "her listing followed GitHub");
  assert.deepEqual([w.item("travel").path, w.item("travel").moved, w.item("travel").by], ["docs/Guides/travel.md", "docs/travel.md", "u-dana"], "its record not caught up");
  return w;
}
const listedAt = (w, id) => w.doc(id).placements.map((p) => [p.byUid, p.folderId]);

test("a listing GitHub moves back to the place Bikeshed followed it to stays listed, its followed mark and by kept (seed 96001258; ruling R93)", async () => {
  const w = await travelTakenUp();
  // GitHub moves it on to Archive, and the pass taking it there dies once its record keeps both places.
  w.push({ "docs/travel.md": null, "docs/Archive/travel.md": "# Travel\n" }, { renames: { "docs/travel.md": "docs/Archive/travel.md" } });
  await passDyingAfter(w, `${CONN}/items/travel`);
  assert.deepEqual(listedAt(w, "travel"), [["u-dana", "hb"]], "the pass died before taking it on");
  const was = w.item("travel");
  assert.deepEqual([was.path, was.moved, was.followed, was.by], ["docs/Guides/travel.md", "docs/Archive/travel.md", "docs/travel.md", "u-dana"]);
  // Then GitHub moves it back where the pass took it, which no compare names, in a push removing two others: the breaker trips, so
  // nothing agrees its record after ingest.
  w.push({ "docs/Archive/travel.md": null, "docs/travel.md": "# Travel\n", "docs/x1.md": null, "docs/x2.md": null });
  noCompares(w);
  await w.pass();
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason], ["paused", "deletes"]);
  assert.deepEqual(listedAt(w, "travel"), [["u-dana", "hb"]], "still listed where GitHub has it, never taken out");
  const r = w.item("travel");
  assert.deepEqual([r.path, r.moved, r.followed, r.by], ["docs/Guides/travel.md", "docs/travel.md", undefined, "u-dana"], "GitHub's place where Bikeshed has it, which its next move is followed from");
  // Put back: agreed where both sides have it, its adder kept.
  w.tap({});
  await w.run(() => manageMapping(asPerson(w, "dana"), "putBack", "hb"));
  w.clock += MIN;
  await w.pass();
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "travel"), ["synced", undefined, "docs/travel.md"]);
  assert.deepEqual([w.item("travel").path, w.item("travel").moved, w.item("travel").by], ["docs/travel.md", undefined, "u-dana"]);
  assert.deepEqual(Object.keys(w.files()).filter((p) => p.endsWith("travel.md")), ["docs/travel.md"], "once on GitHub, where GitHub put it");
});

for (const edit of [false, true]) {
  test(`a listing GitHub moves back to its record's place from where Bikeshed followed it follows it back, its by kept (${edit ? "with" : "no"} edit; seed 94002684; ruling R93)`, async () => {
    const w = await travelTakenUp();
    // GitHub moves it back to Guides in a push removing two others: the breaker trips, so nothing agrees its record after ingest.
    const text = edit ? "# Travel, edited\n" : "# Travel\n";
    w.push({ "docs/travel.md": null, "docs/Guides/travel.md": text, "docs/x1.md": null, "docs/x2.md": null }, { renames: { "docs/travel.md": "docs/Guides/travel.md" } });
    await w.pass();
    assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason], ["paused", "deletes"]);
    assert.deepEqual([w.doc("travel").folderId, listedAt(w, "travel"), w.doc("travel").currentVersion], ["sams", [["u-dana", "guides"]], edit ? "v2" : "v1"], "her listing followed back, GitHub's edit with it");
    const r = w.item("travel");
    assert.equal(r.by, "u-dana", "its record names who added the listing where it is");
    assert.equal(r.path, "docs/Guides/travel.md");
    // Put back: nothing is moved back over GitHub's move home.
    await w.run(() => manageMapping(asPerson(w, "dana"), "putBack", "hb"));
    w.clock += MIN;
    await w.pass();
    w.clock += MIN;
    await w.pass();
    assert.deepEqual(stateOf(w, "travel"), ["synced", undefined, "docs/Guides/travel.md"]);
    assert.deepEqual([w.item("travel").path, w.item("travel").moved, w.item("travel").followed, w.item("travel").by], ["docs/Guides/travel.md", undefined, undefined, "u-dana"]);
    assert.deepEqual(Object.keys(w.files()).filter((p) => p.endsWith("travel.md")), ["docs/Guides/travel.md"], "once on GitHub, where GitHub put it");
    assert.equal(w.files()["docs/Guides/travel.md"], text);
  });
}

test("a listing GitHub moves back to its record's place while a draft is saved waits, pass after pass, keeping both places, and is followed back once the draft goes, never carried in a pull request (seed 94002684; rulings R87, R93)", async () => {
  const w = await travelTakenUp();
  w.doc("travel").draft = draftOf(w, "travel", "docs/travel/drafts/d1", "# Travel, drafted\n");
  w.push({ "docs/travel.md": null, "docs/Guides/travel.md": "# Travel\n" }, { renames: { "docs/travel.md": "docs/Guides/travel.md" } });
  for (let i = 0; i < 2; i++) {
    await w.pass();
    w.clock += MIN;
    const r = w.item("travel");
    assert.deepEqual(stateOf(w, "travel").slice(0, 2), ["held", "changed-on-github"], `changed on both sides, a move against a draft, pass ${i + 1}`);
    assert.deepEqual([r.path, r.moved, r.followed], ["docs/Guides/travel.md", "docs/Guides/travel.md", "docs/travel.md"], `GitHub's place, its record's own, beside where the pass took it, pass ${i + 1}`);
    assert.equal(r.pr, undefined, `no pull request of its own, pass ${i + 1}`);
    assert.deepEqual(w.gh.state.pulls[101] ?? [], [], `a move is no change a pull request carries, pass ${i + 1}`);
    assert.deepEqual(listedAt(w, "travel"), [["u-dana", "hb"]]);
  }
  // Dana discards the draft: GitHub's move home is followed, and nothing of it is left at the place the pass took it to.
  delete w.doc("travel").draft;
  await w.pass();
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(listedAt(w, "travel"), [["u-dana", "guides"]], "her listing followed back");
  assert.deepEqual(stateOf(w, "travel"), ["synced", undefined, "docs/Guides/travel.md"]);
  assert.deepEqual([w.item("travel").path, w.item("travel").moved, w.item("travel").followed, w.item("travel").by], ["docs/Guides/travel.md", undefined, undefined, "u-dana"]);
  assert.deepEqual(Object.keys(w.files()).filter((p) => p.endsWith("travel.md")), ["docs/Guides/travel.md"], "once on GitHub, where GitHub put it");
  assert.deepEqual(w.gh.state.pulls[101] ?? [], []);
});

test("GitHub renaming a placed document renames its file when Dana can edit it, and waits no-access when she can't", async () => {
  const w = danas();
  await sams(w, "travel", { editors: ["ben@example.com"] });
  await sams(w, "visa", { editors: ["ben@example.com"] });
  await fileAs(w, "travel", { folder: "guides", role: "editor" }, "ben");
  await fileAs(w, "visa", { folder: "guides", role: "viewer" }, "ben");
  await w.pass();
  w.push(
    { "docs/Guides/travel.md": null, "docs/Guides/trips.md": "# Travel\n", "docs/Guides/visa.md": null, "docs/Guides/visas.md": "# Visa\n" },
    { renames: { "docs/Guides/travel.md": "docs/Guides/trips.md", "docs/Guides/visa.md": "docs/Guides/visas.md" } },
  );
  w.clock += MIN;
  w.gh.requests.length = 0;
  await w.pass();
  assert.deepEqual([w.doc("travel").fileName, w.doc("travel").folderId, w.doc("travel").placedIn], ["trips.md", "sams", ["guides"]]);
  assert.deepEqual(stateOf(w, "travel"), ["synced", undefined, "docs/Guides/trips.md"]);
  const renamed = eventsOf(w, "travel").find((e) => e.type === "file.renamed");
  assert.deepEqual([renamed.actor.uid, renamed.actor.channel, renamed.data.to], ["u-dana", "github", "trips.md"]);
  assert.equal(w.doc("visa").fileName, "visa.md", "Bikeshed's own check refused it");
  assert.deepEqual(stateOf(w, "visa").slice(0, 2), ["held", "no-access"]);
  assert.deepEqual(w.doc("visa").sync.detail, ["docs/Guides/visas.md"]);
  assert.equal(w.item("visa").moved, "docs/Guides/visas.md");
  assert.deepEqual(gitWrites(w), [], "GitHub keeps both where it put them");
});

/**
 * Ben's document at home in Dana's Handbook, trusted, sent once. Its membership is worked out as any is, so Dana, whose folder it
 * is in, can edit it; `reader` gives it a record whose membership lets her read it and no more, which is what `renameFile` judges.
 */
async function bensAtHome(w, { reader = false } = {}) {
  w.publish("bens", "hb", { title: "Bens", by: "ben", ...md("# Ben's\n") });
  if (reader) {
    const d = w.doc("bens");
    d.members = [...d.members, "dana@example.com"].sort();
  } else {
    await w.run(() => persistDocMembership(w.db, w.db.collection("docs").doc("bens")));
  }
  w.doc("bens").trusted = true;
  await w.pass();
  assert.deepEqual(stateOf(w, "bens"), ["synced", undefined, "docs/bens.md"]);
  assert.equal(w.doc("bens").editorMembers.includes("dana@example.com"), !reader);
  w.clock += MIN;
  w.gh.requests.length = 0;
}

test("GitHub renaming Ben's document where it is renames its file when Dana can edit it, mints no version, and logs file.renamed as GitHub", async () => {
  const w = danas();
  await bensAtHome(w);
  w.push({ "docs/bens.md": null, "docs/ben-notes.md": "# Ben's\n" }, { renames: { "docs/bens.md": "docs/ben-notes.md" } });
  await w.pass();
  const d = w.doc("bens");
  assert.deepEqual([d.fileName, d.title, d.folderId, d.ownerUid, d.currentVersion, d.trusted], ["ben-notes.md", "Bens", "hb", "u-ben", "v1", true], "its file name alone changes");
  assert.deepEqual(stateOf(w, "bens"), ["synced", undefined, "docs/ben-notes.md"]);
  assert.deepEqual([w.item("bens").path, w.item("bens").moved], ["docs/ben-notes.md", undefined]);
  const byGithub = eventsOf(w, "bens").filter((e) => e.actor?.channel === "github");
  assert.deepEqual(byGithub.map((e) => [e.type, e.audience, e.actor.uid, e.data]), [["file.renamed", "editors", "u-dana", { from: "bens.md", to: "ben-notes.md" }]]);
  assert.deepEqual(gitWrites(w), [], "GitHub keeps it where it put it");
});

test("GitHub renaming Ben's document where it is waits no-access, there naming GitHub's place, when Dana can't edit it", async () => {
  const w = danas();
  await bensAtHome(w, { reader: true });
  w.push({ "docs/bens.md": null, "docs/ben-notes.md": "# Ben's\n" }, { renames: { "docs/bens.md": "docs/ben-notes.md" } });
  await w.pass();
  assert.equal(w.doc("bens").fileName, "bens.md", "Bikeshed's own check refused it");
  assert.deepEqual(stateOf(w, "bens"), ["held", "no-access", "docs/bens.md"]);
  assert.deepEqual([w.doc("bens").sync.detail, w.doc("bens").sync.there], [["docs/ben-notes.md"], ["docs/ben-notes.md"]], "its links go where GitHub has it");
  assert.equal(w.item("bens").moved, "docs/ben-notes.md");
  assert.deepEqual(eventsOf(w, "bens").filter((e) => e.type === "file.renamed"), []);
  assert.deepEqual(gitWrites(w), [], "GitHub keeps it where it put it");
});

test("GitHub moving Ben's document to another directory still waits moved-on-github", async () => {
  const w = danas();
  await bensAtHome(w);
  w.push({ "docs/bens.md": null, "docs/Archive/bens.md": "# Ben's\n" }, { renames: { "docs/bens.md": "docs/Archive/bens.md" } });
  await w.pass();
  const d = w.doc("bens");
  assert.deepEqual([d.folderId, d.fileName], ["hb", "bens.md"], "only Ben moves its home");
  assert.deepEqual(stateOf(w, "bens"), ["held", "moved-on-github", "docs/bens.md"]);
  assert.deepEqual([d.sync.detail, d.sync.there], [["docs/Archive/bens.md"], ["docs/Archive/bens.md"]]);
  assert.equal(w.item("bens").moved, "docs/Archive/bens.md");
  assert.deepEqual(folders(w, "Archive"), [], "and no folder is made for it");
  assert.deepEqual(gitWrites(w), []);
});

test("GitHub moving Ben's document and renaming it at once waits whole, its new name never taken alone", async () => {
  const w = danas();
  await bensAtHome(w);
  w.push({ "docs/bens.md": null, "docs/Archive/ben-notes.md": "# Ben's\n" }, { renames: { "docs/bens.md": "docs/Archive/ben-notes.md" } });
  await w.pass();
  const d = w.doc("bens");
  assert.deepEqual([d.folderId, d.fileName], ["hb", "bens.md"], "neither its home nor its name");
  assert.deepEqual(stateOf(w, "bens"), ["held", "moved-on-github", "docs/bens.md"]);
  assert.deepEqual([d.sync.detail, d.sync.there], [["docs/Archive/ben-notes.md"], ["docs/Archive/ben-notes.md"]]);
  assert.equal(w.item("bens").moved, "docs/Archive/ben-notes.md");
  assert.deepEqual(eventsOf(w, "bens").filter((e) => e.type === "file.renamed"), []);
  assert.deepEqual(folders(w, "Archive"), [], "and no folder is made for it");
  assert.deepEqual(gitWrites(w), []);
});

test("GitHub's edit of a template listing named notes.md comes in at its directory, notes.md/, and its removal names who added the listing there now (ruling R77)", async () => {
  const w = danas();
  for (const id of ["hb", "guides"]) w.store.get(`folders/${id}`).kind = "template";
  // A public repository, and Guides as public as Handbook, so a private template's copy goes.
  Object.assign(w.gh.state.repos[7][0], { visibility: "public", private: false });
  Object.assign(w.store.get(CONN), { visibility: "public", private: false });
  const open = [{ folderId: "hb", visibility: "public", expiresAt: null }];
  Object.assign(w.store.get("folders/hb"), { visibility: "public", reach: open });
  Object.assign(w.store.get("folders/guides"), { reach: open });
  // Sam's public template, which Ben lists in Guides: its record is sent through Ben's listing.
  w.publish("tpl", "sams", { title: "Tpl", by: "sam", kind: "template", files: { "index.html": "<p>[Title]</p>", "AGENTS.md": "A template.\n" }, format: "html", entry: "index.html" });
  Object.assign(w.doc("tpl"), { fileName: "notes.md", visibility: "public", editors: ["ben@example.com", "dana@example.com"] });
  await w.run(() => persistDocMembership(w.db, w.db.collection("docs").doc("tpl")));
  await fileAs(w, "tpl", { folder: "guides", role: "editor" }, "ben");
  await w.pass();
  assert.deepEqual(stateOf(w, "tpl"), ["synced", undefined, "docs/Guides/notes.md"]);
  assert.equal(w.item("tpl").by, "u-ben");
  // Ben takes his listing out and Dana lists it in Guides, at the same place. GitHub edits it, and it turns private, so it goes.
  await fileAs(w, "tpl", { removeFrom: "guides" }, "ben");
  await fileAs(w, "tpl", { folder: "guides", role: "editor" }, "dana");
  w.push({ "docs/Guides/notes.md/index.html": "<p>[Title], edited on GitHub</p>" });
  w.doc("tpl").visibility = "private";
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("tpl").currentVersion, "v2", "GitHub's edit came in");
  assert.equal(w.files()["docs/Guides/notes.md/index.html"], undefined);
  assert.match(w.commits()[0].message, /added to Guides by Dana R/, "the listing at its place is Dana's now");
});

test("a listing's rename leaves the listing as Bikeshed has it when the listing moved during the pass", async () => {
  const w = danas();
  // Dana edits Travel in her own right, so nothing about where Ben lists it decides whether she may rename it.
  await sams(w, "travel", { editors: ["dana@example.com", "ben@example.com"] });
  await fileAs(w, "travel", { folder: "guides", role: "editor" }, "ben");
  await w.pass();
  assert.deepEqual(stateOf(w, "travel"), ["synced", undefined, "docs/Guides/travel.md"]);
  w.store.set("folders/bens", folder("bens", "Ben's", null, [], "ben"));
  w.push({ "docs/Guides/travel.md": null, "docs/Guides/trips.md": "# Travel\n" }, { renames: { "docs/Guides/travel.md": "docs/Guides/trips.md" } });
  w.clock += MIN;
  // Ben moves his listing out of Guides while the pass runs: Travel's home and its name are as the pass read them, its listing isn't.
  const happened = duringThePass(w, () => fileAs(w, "travel", { folder: "bens", role: "viewer" }, "ben"));
  await w.pass();
  happened();
  const d = w.doc("travel");
  assert.deepEqual([d.fileName, d.folderId, d.placedIn], ["travel.md", "sams", ["bens"]], "Bikeshed's state stands");
  assert.deepEqual(eventsOf(w, "travel").filter((e) => e.type === "file.renamed"), [], "GitHub renamed nothing");
  assert.notEqual(d.sync?.reason, "no-access", "and no refusal is claimed");
});

/** Each record a pass writes, but the connection and the kicks, and each folder it makes or deletes, until `stop`. */
function writesOf(w) {
  const own = { set: w.store.set, delete: w.store.delete };
  const out = { writes: [], folders: [] };
  const counted = (k) => k !== CONN && !k.startsWith("githubKicks/");
  const isFolder = (k) => /^folders\/[^/]+$/.test(k);
  w.store.set = function (k, v) {
    if (counted(k)) out.writes.push(k);
    if (isFolder(k) && !this.has(k)) out.folders.push(`made ${k}`);
    return own.set.call(this, k, v);
  };
  w.store.delete = function (k) {
    if (counted(k)) out.writes.push(k);
    if (isFolder(k) && this.has(k)) out.folders.push(`deleted ${k}`);
    return own.delete.call(this, k);
  };
  out.stop = () => Object.assign(w.store, own);
  return out;
}

const RECENTLY = () => Timestamp.fromMillis(Date.now() - 60_000);
for (const [label, setUp, held] of [
  [
    "a document past its date",
    async () => {
      const w = await sentPlan();
      w.store.get("docs/plan").expiresAt = RECENTLY();
      w.push({ "docs/plan.md": null, "docs/Archive/plan.md": "# Plan\n" }, { renames: { "docs/plan.md": "docs/Archive/plan.md" } });
      return [w, "plan"];
    },
    ["held", "expired", "docs/plan.md"],
  ],
  [
    "a document its folder's owner may not move",
    async () => {
      const w = await sentPlan();
      // Bikeshed decides who may move it by the owner's address, which here is no longer the one the folder's mapping acts as.
      w.store.get("docs/plan").ownerEmail = "ana@elsewhere.example.com";
      w.push({ "docs/plan.md": null, "docs/Archive/plan.md": "# Plan\n" }, { renames: { "docs/plan.md": "docs/Archive/plan.md" } });
      return [w, "plan"];
    },
    ["held", "no-access", "docs/plan.md"],
  ],
  [
    "a document GitHub gives a name Bikeshed can't hold",
    async () => {
      const w = await sentPlan();
      const long = `${"x".repeat(300)}.md`;
      w.push({ "docs/plan.md": null, [`docs/Archive/${long}`]: "# Plan\n" }, { renames: { "docs/plan.md": `docs/Archive/${long}` } });
      return [w, "plan"];
    },
    ["held", "move-refused-on-github", "docs/plan.md"],
  ],
  ...[
    // Frozen: Sam's document passed its date.
    ["a listing of a document frozen past its date", (w) => { w.doc("travel").expiresAt = RECENTLY(); }, "expired"],
    // Sam keeps sharing it to himself now, so Dana may no longer give Guides' people the role her listing gives them.
    ["a listing whose role its maker may no longer give", (w) => { w.doc("travel").reshare = false; }, "no-access"],
    // Sam keeps another document named trips.md beside it at home, the name GitHub gives Travel.
    ["a listing whose new name its document's home has", (w) => {
      const { sync: _, ...travel } = w.doc("travel");
      w.store.set("docs/trips", { ...travel, docId: "trips", title: "Trips", fileName: "trips.md", placements: [], placedIn: [] });
    }, "move-refused-on-github", "trips.md"],
  ].map(([what, change, reason, name = "travel.md"]) => [
    what,
    async () => {
      const w = danas();
      w.publish("setup", "guides", { title: "Setup", by: "dana", ...md("# Setup\n") });
      await sams(w, "travel", { editors: ["dana@example.com", "ben@example.com"] });
      await fileAs(w, "travel", { folder: "guides", role: "suggester" }, "dana");
      await w.pass();
      assert.deepEqual(stateOf(w, "travel"), ["synced", undefined, "docs/Guides/travel.md"]);
      change(w);
      w.push({ "docs/Guides/travel.md": null, [`docs/Archive/${name}`]: "# Travel\n" }, { renames: { "docs/Guides/travel.md": `docs/Archive/${name}` } });
      w.clock += MIN;
      return [w, "travel"];
    },
    ["held", reason, "docs/Guides/travel.md"],
  ]),
]) {
  test(`a move Bikeshed refuses for the document itself makes no folder, and the next pass writes nothing: ${label}`, async () => {
    const [w, id] = await setUp();
    const first = writesOf(w);
    await w.pass();
    first.stop();
    assert.deepEqual(stateOf(w, id), held);
    assert.deepEqual(first.folders, [], "no folder made, nor one deleted");
    assert.deepEqual(folders(w, "Archive"), []);
    const before = snapshot(w);
    w.gh.requests.length = 0;
    w.clock += MIN;
    const second = writesOf(w);
    await w.pass();
    second.stop();
    assert.deepEqual(second.folders, [], "nor on the next pass");
    assert.deepEqual(second.writes, [], "which writes nothing at all");
    assert.equal(snapshot(w), before);
    assert.deepEqual(gitWrites(w), []);
    assert.deepEqual(stateOf(w, id), held);
  });
}

test("a move refused expired, no-access or folder-paused carries there naming GitHub's place, which its record keeps as moved", async () => {
  const moved = (w) => w.push({ "docs/plan.md": null, "docs/Archive/plan.md": "# Plan\n" }, { renames: { "docs/plan.md": "docs/Archive/plan.md" } });
  for (const [reason, change] of [
    ["expired", (w) => { w.store.get("docs/plan").expiresAt = RECENTLY(); }],
    // Bikeshed decides who may move it by the owner's address, which here is no longer the one the folder's mapping acts as.
    ["no-access", (w) => { w.store.get("docs/plan").ownerEmail = "ana@elsewhere.example.com"; }],
  ]) {
    const w = await sentPlan();
    change(w);
    moved(w);
    await w.pass();
    assert.deepEqual(stateOf(w, "plan"), ["held", reason, "docs/plan.md"], reason);
    assert.equal(w.item("plan").moved, "docs/Archive/plan.md", `${reason}: its record keeps GitHub's place`);
    assert.deepEqual(w.doc("plan").sync.there, ["docs/Archive/plan.md"], `${reason}: and its status says GitHub has it there, never at its own path`);
    assert.deepEqual(w.mapping("hb").attention.find((a) => a.docId === "plan").there, ["docs/Archive/plan.md"], `${reason}: as the manage view's entry does`);
  }
  // A directory document: its directory, where GitHub moved it, beside its files there, so the app finds the directory.
  const d = world();
  d.publish("deck", "hb", { title: "Deck", files: { "index.md": "# Deck\n", "index.html": "<p>Deck</p>", "a.png": "pixels" }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  d.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  await d.pass();
  assert.deepEqual(stateOf(d, "deck"), ["synced", undefined, "docs/deck"]);
  d.store.get("docs/deck").expiresAt = RECENTLY();
  d.clock += MIN;
  d.push({ "docs/deck/index.md": null, "docs/deck/a.png": null, "docs/Archive/deck/index.md": "# Deck\n", "docs/Archive/deck/a.png": "pixels" }, { renames: { "docs/deck/index.md": "docs/Archive/deck/index.md", "docs/deck/a.png": "docs/Archive/deck/a.png" } });
  await d.pass();
  assert.deepEqual(stateOf(d, "deck"), ["held", "expired", "docs/deck"]);
  assert.deepEqual(d.doc("deck").sync.there, ["docs/Archive/deck", "docs/Archive/deck/a.png", "docs/Archive/deck/index.md"]);
  // Into another mapping of the same owner that is paused: it waits for that folder, naming where GitHub has it in it.
  const p = anasTwo();
  p.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  p.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  p.publish("note", "ben-notes", { title: "Note", ...md("# Note\n") });
  await p.pass();
  await manageAs(p, "pause", "ben-notes");
  p.push({ "docs/plan.md": null, "ben/plan.md": "# Plan, moved\n" }, { renames: { "docs/plan.md": "ben/plan.md" } });
  for (let i = 0; i < 2; i++) {
    p.clock += MIN;
    await p.pass();
  }
  assert.deepEqual([...stateOf(p, "plan"), p.item("plan").moved], ["held", "folder-paused", "docs/plan.md", "ben/plan.md"]);
  assert.deepEqual(p.doc("plan").sync.there, ["ben/plan.md"], "folder-paused: GitHub's place in the paused folder");
  // A hold whose record keeps no such place says nothing of where GitHub has it, as before: its own path is still GitHub's.
  const e = await sentPlan();
  e.store.get("docs/plan").expiresAt = RECENTLY();
  e.push({ "docs/plan.md": "# Plan, changed on GitHub\n" });
  await e.pass();
  assert.deepEqual(stateOf(e, "plan"), ["held", "expired", "docs/plan.md"]);
  assert.equal(Object.hasOwn(e.doc("plan").sync, "there"), false);
});

/** Dana's Plan, and Sam's Travel listed by `by` in `folder`, both sent; then GitHub removes Travel, alone, which never trips the breaker. */
async function travelRemoved(w, { by = "dana", folder: into = "hb", shares = { editors: ["dana@example.com"] } } = {}) {
  w.publish("plan", "hb", { title: "Plan", by: "dana", ...md("# Plan\n") });
  await sams(w, "travel", shares);
  await fileAs(w, "travel", { folder: into, role: "editor" }, by);
  await w.pass();
  const path = stateOf(w, "travel")[2];
  assert.equal(w.files()[path], "# Travel\n");
  w.push({ [path]: null });
  w.clock += MIN;
  return path;
}

test("GitHub's removal of a listing someone took out during the loop waits, held by nothing, as Bikeshed has it", async () => {
  const w = danas();
  await travelRemoved(w);
  const fired = onceListed(w, () => Object.assign(w.store.get("docs/travel"), { placements: [], placedIn: [] }));
  await w.pass();
  assert.ok(fired());
  assert.notEqual(w.doc("travel").sync?.reason, "no-access", "no refusal of edit rights is claimed");
  assert.equal(eventsOf(w, "travel").some((e) => e.type === "doc.placed" && e.actor.channel === "github"), false, "and nothing was taken out by GitHub");
  assert.notEqual(w.mapping("hb").seenSha, w.head().sha, "its folder never finished this head, so the next pass decides again");
});

test("GitHub's removal of a listing the folder's owner may not take out holds no-access", async () => {
  const w = danas();
  // Ben's own folder inside Guides, which Dana can't edit: only Ben can take his listing out of it.
  w.store.set("folders/bens-sub", folder("bens-sub", "Bens", "guides", ["hb", "guides"], "ben", { sync: IN("hb") }));
  const path = await travelRemoved(w, { by: "ben", folder: "bens-sub", shares: { editors: ["ben@example.com"], viewers: ["dana@example.com"] } });
  assert.equal(path, "docs/Guides/Bens/travel.md");
  await w.pass();
  assert.deepEqual(stateOf(w, "travel"), ["held", "no-access", path]);
  assert.deepEqual(w.doc("travel").sync.detail, [path]);
  assert.deepEqual(w.doc("travel").placedIn, ["bens-sub"], "the listing stays");
  assert.equal(w.mapping("hb").seenSha, w.head().sha, "a hold is decided: its folder finished this head");
});

test("GitHub's removal of a listing of an expired document holds expired", async () => {
  const w = danas();
  const path = await travelRemoved(w);
  w.doc("travel").expiresAt = 1;
  await w.pass();
  assert.deepEqual(stateOf(w, "travel"), ["held", "expired", path]);
  assert.deepEqual(w.doc("travel").placedIn, ["hb"], "the listing stays");
});

test("GitHub's removal of a listing whose document was deleted during the loop waits, held by nothing", async () => {
  const w = danas();
  await travelRemoved(w);
  const fired = onceListed(w, () => w.store.delete("docs/travel"));
  await w.pass();
  assert.ok(fired());
  assert.notEqual(w.mapping("hb").seenSha, w.head().sha, "never claimed as no-access: its folder never finished this head");
});

/** Ten of Dana's documents in Handbook, so two removals never trip the breaker, and Guides holding her `setup` and Sam's `travel`, which Ben listed there. */
async function guidesWithTravel() {
  const w = danas();
  for (let i = 0; i < 10; i++) w.publish(`f${i}`, "hb", { title: `F${i}`, by: "dana", ...md(`# F${i}\n`) });
  w.publish("setup", "guides", { title: "Setup", by: "dana", ...md("# Setup\n") });
  await sams(w, "travel", { editors: ["ben@example.com"] });
  await fileAs(w, "travel", { folder: "guides", role: "editor" }, "ben");
  await w.pass();
  assert.deepEqual([stateOf(w, "setup"), stateOf(w, "travel")], [["synced", undefined, "docs/Guides/setup.md"], ["synced", undefined, "docs/Guides/travel.md"]]);
  w.clock += MIN;
  return w;
}

test("GitHub removing a folder holding a placed document takes the folder to the Trash with the placement kept, and restoring it lists it again", async () => {
  const w = await guidesWithTravel();
  w.push({ "docs/Guides/setup.md": null, "docs/Guides/travel.md": null });
  await w.pass();
  assert.equal(w.mapping("hb").state, "connected", "two of twelve: no trip");
  assert.equal(w.store.get("folders/guides").trashed?.by, "u-dana", "the folder goes, as one");
  assert.equal(w.doc("setup").trashed?.by, "u-dana");
  const d = w.doc("travel");
  assert.deepEqual([d.trashed ?? null, d.folderId, d.placedIn, roleThere(d, "guides")], [null, "sams", ["guides"], "editor"], "Sam's document stays, still listed in Guides");
  assert.equal(d.sync, undefined, "a folder in the Trash gives nothing, so it syncs nowhere meanwhile");
  // Guides comes back, and with it the listing, which the next pass sends again.
  await w.run(() => restoreFolder(asPerson(w, "dana"), "guides"));
  assert.equal(w.doc("travel").sync.via, "guides");
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/Guides/travel.md"], "# Travel\n");
  assert.equal(w.files()["docs/Guides/setup.md"], "# Setup\n");
  assert.deepEqual(stateOf(w, "travel"), ["synced", undefined, "docs/Guides/travel.md"]);
});

test("a placed document never blocks a folder's move or Trash as someone else's document would", async () => {
  const w = await guidesWithTravel();
  // GitHub renames Guides to Manuals: the folder moves as one, and the listing, which names it, goes with it.
  w.push(
    { "docs/Guides/setup.md": null, "docs/Guides/travel.md": null, "docs/Manuals/setup.md": "# Setup\n", "docs/Manuals/travel.md": "# Travel\n" },
    { renames: { "docs/Guides/setup.md": "docs/Manuals/setup.md", "docs/Guides/travel.md": "docs/Manuals/travel.md" } },
  );
  w.gh.requests.length = 0;
  await w.pass();
  assert.equal(w.store.get("folders/guides").name, "Manuals");
  assert.deepEqual(folders(w, "Manuals").map((f) => f.id), ["guides"], "no other folder made");
  assert.deepEqual([w.doc("travel").folderId, w.doc("travel").placedIn], ["sams", ["guides"]]);
  assert.deepEqual([stateOf(w, "setup"), stateOf(w, "travel")], [["synced", undefined, "docs/Manuals/setup.md"], ["synced", undefined, "docs/Manuals/travel.md"]]);
  assert.deepEqual(gitWrites(w), []);
  // GitHub removes Manuals: the folder goes to the Trash as one, the listing kept in it.
  w.push({ "docs/Manuals/setup.md": null, "docs/Manuals/travel.md": null });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.store.get("folders/guides").trashed?.by, "u-dana");
  assert.equal(w.doc("setup").trashed?.by, "u-dana");
  assert.deepEqual([w.doc("travel").trashed ?? null, w.doc("travel").folderId, w.doc("travel").placedIn], [null, "sams", ["guides"]]);
  assert.notEqual(w.doc("travel").sync?.reason, "removed-on-github", "held by nothing of ingest's");
});

test("a folder GitHub removed stays while Bikeshed files a document listed in it at home there during the loop", async () => {
  const w = await guidesWithTravel();
  w.push({ "docs/Guides/setup.md": null, "docs/Guides/travel.md": null });
  // Read as Ben's listing in Guides; by the time the folder goes, Guides is its home, where its listing said it was.
  const fired = onceListed(w, () => { w.store.get("docs/travel").folderId = "guides"; });
  await w.pass();
  assert.ok(fired());
  assert.equal(w.store.get("folders/guides").trashed ?? null, null, "the folder stays");
  assert.equal(w.doc("travel").trashed ?? null, null, "and Sam's document, at home in it now, is never put in the Trash");
  assert.equal(w.doc("setup").trashed ?? null, null, "nor anything else in it");
});

// --- .bikeshedignore: left alone, both ways ----------------------------------------------------------

/** The branch as a pass reads it beneath `paths`. */
async function branchRead(w, paths) {
  const { readBranch } = require("../lib/lib/github/send.js");
  const { installationApi } = require("../lib/lib/github/client.js");
  return w.run(() => readBranch({ p: { db: w.db, connId: C, now: () => w.clock }, conn: { ...w.conn() }, hooks: { refreshRoots: async () => {}, settleMapping: async () => {}, past: () => false } }, installationApi(7, 101), paths));
}

const docIds = (w) => [...w.store.keys()].filter((k) => /^docs\/[^/]+$/.test(k)).map((k) => k.slice("docs/".length)).sort();

test("an ignored page never comes in", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  w.push({ ".bikeshedignore": "drafts/\n*.tmp.md\n", "docs/drafts/x.md": "# X\n", "docs/drafts/y.html": "<p>y</p>\n", "docs/notes.tmp.md": "# Scratch\n" });
  const head = w.head().sha;
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(docIds(w), ["plan"], "no document made");
  assert.deepEqual(folders(w, "drafts"), [], "no folder made");
  assert.equal(w.head().sha, head, "nothing written to GitHub");
  assert.equal(w.files()["docs/drafts/x.md"], "# X\n");
  // The branch as a pass reads it says so of each, which is what decides what comes in.
  const read = await branchRead(w, ["docs"]);
  assert.equal(read.ignored("docs/drafts/x.md", false), true);
  assert.equal(read.ignored("docs/drafts/y.html", false), true);
  assert.equal(read.ignored("docs/notes.tmp.md", false), true);
  assert.equal(read.ignored("docs/plan.md", false), false);
});

/**
 * The pass after one that committed writes nothing to GitHub, and only moves each mapping's compare base on to the commit; the one
 * after that writes nothing anywhere.
 */
async function settles(w) {
  const head = w.head().sha;
  w.gh.requests.length = 0;
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(gitWrites(w), [], "nothing written to GitHub");
  assert.equal(w.head().sha, head);
  const before = snapshot(w);
  w.clock += MIN;
  await w.pass();
  assert.equal(snapshot(w), before, "nothing written in Bikeshed either");
  assert.equal(w.head().sha, head);
}

/** Four documents in Guides and one beside it, all synced. */
async function guides(w) {
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("setup", "guides", { title: "Setup", ...md("# Setup\n") });
  w.publish("notes", "guides", { title: "Notes", ...md("# Notes\n") });
  w.publish("deploy", "guides", { title: "Deploy", ...html("<p>Deploy</p>\n") });
  w.publish("faq", "guides", { title: "FAQ", ...md("# FAQ\n") });
  await w.pass();
  assert.deepEqual(Object.keys(w.files()).filter((p) => p.startsWith("docs/Guides/")).sort(), ["docs/Guides/deploy.html", "docs/Guides/faq.md", "docs/Guides/notes.md", "docs/Guides/setup.md"]);
}
const GUIDES = ["setup", "notes", "deploy", "faq"];

/** Guides ignored, then changed on both sides while it is: GitHub edits setup and removes notes; Bikeshed revises deploy and puts faq in the Trash. */
async function changedWhileIgnored(w) {
  w.push({ ".bikeshedignore": "Guides/\n", "docs/Guides/setup.md": "# Setup, edited on GitHub\n", "docs/Guides/notes.md": null });
  w.publish("deploy", "guides", { title: "Deploy", ...html("<p>Deploy, revised here</p>\n") });
  w.doc("faq").trashed = { at, by: "u-ana", batch: "b1" };
  w.clock += MIN;
  await w.pass();
}

test("a synced document whose path becomes ignored keeps its record, writes nothing, deletes nothing on either side, and takes nothing from GitHub", async () => {
  const w = world();
  await guides(w);
  // What each record agrees with GitHub; its cache of the current version's git SHAs (`gitOf`) moves, as any refused item's does.
  const records = () => JSON.stringify(GUIDES.map((id) => (({ root, path, paths, version, commit, at: when }) => ({ root, path, paths, version, commit, at: when }))(w.item(id))));
  const had = records();
  const asked = w.gh.requests.length;
  await changedWhileIgnored(w);
  assert.deepEqual(w.gh.requests.slice(asked).filter((r) => r.method === "GET" && r.path.includes("/git/blobs/")).map((r) => r.path.slice(r.path.lastIndexOf("/") + 1)).filter((sha) => sha !== gitSha("Guides/\n")), [], "no file it matches is read from GitHub");
  const head = w.head().sha;
  // Nothing taken from GitHub: no import, nothing put in the Trash, and no breaker asked.
  assert.equal(w.doc("setup").currentVersion, "v1", "GitHub's edit doesn't come in");
  assert.equal(w.doc("notes").trashed, undefined, "GitHub's removal doesn't put it in the Trash");
  assert.equal(w.mapping("hb").state, "connected");
  // Nothing written to GitHub, nothing deleted there.
  assert.equal(w.commits()[0].message, "Edit on GitHub", "no commit after the push");
  assert.equal(w.files()["docs/Guides/deploy.html"], "<p>Deploy</p>\n", "Bikeshed's revision stays here");
  assert.equal(w.files()["docs/Guides/faq.md"], "# FAQ\n", "the Trash removes nothing there");
  assert.equal(w.files()["docs/Guides/setup.md"], "# Setup, edited on GitHub\n");
  assert.equal(w.files()["docs/Guides/notes.md"], undefined, "nothing put back");
  // Each keeps its record, and says why it doesn't sync.
  assert.equal(records(), had, "every record as it was");
  for (const id of ["setup", "notes", "deploy"]) assert.deepEqual(stateOf(w, id).slice(0, 2), ["refused", "ignored"], id);
  // And the next pass does the same: nothing.
  const before = snapshot(w);
  w.gh.requests.length = 0;
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(gitWrites(w), []);
  assert.equal(w.head().sha, head);
  assert.equal(snapshot(w), before, "nothing written in Bikeshed either");
});

test("Review Focus 4: removing the line resumes it from its record, with no conflict", async () => {
  const w = world();
  await guides(w);
  await changedWhileIgnored(w);
  // While the line stands, neither side's change has gone anywhere.
  assert.deepEqual([w.doc("setup").currentVersion, w.files()["docs/Guides/deploy.html"]], ["v1", "<p>Deploy</p>\n"]);
  w.push({ ".bikeshedignore": null });
  w.clock += MIN;
  await w.pass();
  // No version is made but GitHub's one edit: none from a record that moved while the line stood, nor from either side's own change.
  assert.deepEqual(["plan", "setup", "notes", "deploy", "faq"].map((id) => w.doc(id).currentVersion), ["v1", "v2", "v1", "v2", "v1"]);
  // Each side's change, made while it was ignored, goes the way it would have: GitHub's comes in, Bikeshed's goes out.
  assert.equal(w.doc("setup").currentVersion, "v2");
  assert.equal(textOf(w, "setup", "v2", "index.md"), "# Setup, edited on GitHub\n");
  assert.ok(w.doc("notes").trashed, "GitHub's removal puts it in the Trash");
  assert.equal(w.files()["docs/Guides/deploy.html"], "<p>Deploy, revised here</p>\n");
  assert.equal(w.files()["docs/Guides/faq.md"], undefined, "the Trash takes it off GitHub");
  // None of them waits on a conflict.
  for (const id of ["setup", "deploy"]) assert.deepEqual(stateOf(w, id).slice(0, 2), ["synced", undefined], id);
  assert.deepEqual(w.mapping("hb").attention ?? [], []);
  assert.equal(w.mapping("hb").state, "connected");
  // Settled.
  await settles(w);
});

/** A Markdown directory document's files, the file `*.psd` matches among them when `psd` is given. */
const guideWith = (index, psd) => ({ title: "Guide", files: { "index.md": index, "index.html": "<p>Guide</p>", "img/a.png": "PNG", ...(psd !== null ? { "art.psd": psd } : {}) }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });

test("a file .bikeshedignore matches inside a directory document is left out both ways, and GitHub's change to the rest comes in (ruling 4b-R15)", async () => {
  const w = world();
  w.publish("guide", "hb", guideWith("# Guide\n", "PSD"));
  await w.pass();
  assert.equal(w.item("guide").paths["docs/guide/art.psd"], gitSha("PSD"));
  // Ignored, and changed on GitHub, its page and the file it matches alike.
  w.push({ ".bikeshedignore": "*.psd\n", "docs/guide/index.md": "# Guide, edited on GitHub\n", "docs/guide/art.psd": "PSD, changed on GitHub" });
  const head = w.head().sha;
  w.clock += MIN;
  w.gh.requests.length = 0;
  await w.pass();
  assert.equal(w.asked("GET", `/git/blobs/${gitSha("PSD, changed on GitHub")}`).length, 0, "the file it matches is never read from GitHub");
  assert.equal(w.doc("guide").currentVersion, "v2", "the page's change comes in");
  assert.equal(textOf(w, "guide", "v2", "index.md"), "# Guide, edited on GitHub\n");
  assert.equal(textOf(w, "guide", "v2", "art.psd"), "PSD", "the file it matches keeps Bikeshed's bytes");
  assert.equal(w.head().sha, head, "nothing written to GitHub");
  assert.equal(w.files()["docs/guide/art.psd"], "PSD, changed on GitHub", "and that file keeps GitHub's, neither written nor deleted");
  assert.equal(w.item("guide").paths["docs/guide/art.psd"], gitSha("PSD"), "its record keeps what both sides last agreed there");
  assert.deepEqual(stateOf(w, "guide"), ["partial", "ignored", "docs/guide"]);
  assert.deepEqual(w.doc("guide").sync.detail, ["docs/guide/art.psd"]);
});

test("ingest meeting a path that costs too much to match, one nobody knew of when the branch was read, pauses the connection and changes nothing", async () => {
  const w = world();
  w.publish("guide", "hb", guideWith("# Guide\n", "PSD"));
  await w.pass();
  // GitHub changes the page, and a newer version here holds a file the record doesn't name, asked only once what differs is worked out.
  w.push({ ".bikeshedignore": `*${"a".repeat(120)}b*\n`.repeat(8_400), "docs/guide/index.md": "# Guide, edited on GitHub\n" });
  const next = guideWith("# Guide\n", "PSD");
  next.files[`${"a".repeat(235)}.png`] = "PNG";
  w.publish("guide", "hb", next);
  const [had, head] = [JSON.stringify([w.doc("guide").currentVersion, w.item("guide")]), w.head().sha];
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.conn().state, w.conn().reason], ["paused", "ignore-too-large"]);
  assert.equal(JSON.stringify([w.doc("guide").currentVersion, w.item("guide")]), had, "GitHub's edit doesn't come in, and its record stays");
  assert.equal(w.head().sha, head, "and nothing goes");
});

test("a Bikeshed edit to a document holding a file .bikeshedignore matches goes to GitHub, that file stays byte for byte there, and is never deleted, even once it leaves the version (ruling 4b-R15)", async () => {
  const w = world();
  w.publish("guide", "hb", guideWith("# Guide\n", "PSD"));
  await w.pass();
  w.push({ ".bikeshedignore": "*.psd\n" });
  w.publish("guide", "hb", guideWith("# Guide, edited here\n", "PSD, changed here"));
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/guide/index.md"], "# Guide, edited here\n", "the edit goes");
  assert.equal(w.files()["docs/guide/img/a.png"], "PNG");
  assert.equal(w.files()["docs/guide/art.psd"], "PSD", "the file it matches stays byte for byte");
  assert.deepEqual(stateOf(w, "guide"), ["partial", "ignored", "docs/guide"]);
  assert.equal(w.item("guide").paths["docs/guide/art.psd"], gitSha("PSD"), "its record keeps what both sides last agreed there");
  await settles(w);
  // Taken out of the version, it is still never deleted, and the record lets go of it.
  w.publish("guide", "hb", guideWith("# Guide, edited here\n", null));
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/guide/art.psd"], "PSD");
  assert.deepEqual(stateOf(w, "guide").slice(0, 2), ["synced", undefined]);
  assert.deepEqual(Object.keys(w.item("guide").paths).sort(), ["docs/guide/img/a.png", "docs/guide/index.md"]);
});

test("a directory document whose page .bikeshedignore matches is refused whole: nothing of it is written or deleted, and the rest of its files aren't sent (ruling 4b-R16)", async () => {
  const w = world();
  w.publish("guide", "hb", guideWith("# Guide\n", null));
  await w.pass();
  const had = w.item("guide");
  w.push({ ".bikeshedignore": "index.md\n" });
  const edited = guideWith("# Guide, edited here\n", null);
  w.publish("guide", "hb", { ...edited, files: { ...edited.files, "img/a.png": "PNG, changed here", "img/b.png": "PNG two" } });
  const head = w.head().sha;
  w.clock += MIN;
  await w.pass();
  assert.equal(w.head().sha, head, "nothing written to GitHub");
  assert.equal(w.files()["docs/guide/index.md"], "# Guide\n");
  assert.equal(w.files()["docs/guide/img/a.png"], "PNG", "the rest of it isn't sent");
  assert.equal(w.files()["docs/guide/img/b.png"], undefined);
  assert.deepEqual(stateOf(w, "guide").slice(0, 2), ["refused", "ignored"]);
  assert.deepEqual([w.item("guide").paths, w.item("guide").version], [had.paths, had.version], "its record stays");
});

test("a directory document whose page .bikeshedignore matches takes nothing from GitHub either, and never reads as its page gone (ruling 4b-R16)", async () => {
  const w = world();
  w.publish("guide", "hb", guideWith("# Guide\n", null));
  await w.pass();
  w.push({ ".bikeshedignore": "index.md\n", "docs/guide/img/a.png": "PNG, changed on GitHub" });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("guide").currentVersion, "v1", "GitHub's change to the rest of it doesn't come in");
  assert.deepEqual(stateOf(w, "guide").slice(0, 2), ["refused", "ignored"]);
  assert.equal(w.files()["docs/guide/img/a.png"], "PNG, changed on GitHub");
});

test("a file .bikeshedignore matches that GitHub adds inside a directory document brings nothing in, and stays on GitHub", async () => {
  const w = world();
  w.publish("guide", "hb", guideWith("# Guide\n\n![](img/a.png)\n", null));
  await w.pass();
  assert.ok(Object.hasOwn(w.files(), "docs/guide/img/a.png"));
  w.push({ ".bikeshedignore": "*.psd\n", "docs/guide/art.psd": "PSD" });
  const head = w.head().sha;
  w.clock += MIN;
  w.gh.requests.length = 0;
  await w.pass();
  assert.equal(w.asked("GET", `/git/blobs/${gitSha("PSD")}`).length, 0, "the file it matches is never read from GitHub");
  assert.equal(w.doc("guide").currentVersion, "v1", "the file it matches is no file of the document's");
  assert.deepEqual(stateOf(w, "guide").slice(0, 2), ["synced", undefined]);
  assert.equal(w.head().sha, head, "and nothing removes it from GitHub");
  assert.equal(w.files()["docs/guide/art.psd"], "PSD");
});

test("a .bikeshedignore line matching a file over the most Bikeshed syncs that GitHub adds inside a directory document lets GitHub's change to the rest come in, that file never read", async () => {
  const w = world();
  w.publish("guide", "hb", { title: "Guide", files: { "index.md": "# Guide\n", "index.html": "<p>Guide</p>", "notes.txt": "Notes\n" }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  await w.pass();
  const page = "# Guide, edited on GitHub\n\n![v](v.mp4)\n";
  w.push({ ".bikeshedignore": "docs/guide/*.mp4\n", "docs/guide/index.md": page, "docs/guide/v.mp4": "film v" }, { sizes: { "docs/guide/v.mp4": MAX_FILE_BYTES + 1 } });
  const head = w.head().sha;
  w.clock += MIN;
  w.gh.requests.length = 0;
  await w.pass();
  assert.equal(w.doc("guide").currentVersion, "v2", "GitHub's change came in");
  assert.equal(textOf(w, "guide", "v2", "index.md"), page);
  assert.deepEqual(versionOf(w, "guide", "v2").files.slice().sort(), ["index.html", "index.md", "notes.txt"], "without the film");
  assert.equal(w.asked("GET", `/git/blobs/${gitSha("film v")}`).length, 0, "the film is never read");
  assert.deepEqual(stateOf(w, "guide"), ["synced", undefined, "docs/guide"]);
  assert.equal(w.head().sha, head, "nothing written to GitHub");
  assert.equal(w.files()["docs/guide/v.mp4"], "film v", "the film stays on GitHub");
});

test("a document GitHub moves to a place .bikeshedignore matches reads as removed, behind the breaker, and follows it nowhere", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("notes", "hb", { title: "Notes", ...md("# Notes\n") });
  await w.pass();
  w.push({ ".bikeshedignore": "drafts/\n", "docs/plan.md": null, "docs/drafts/plan.md": "# Plan\n" }, { renames: { "docs/plan.md": "docs/drafts/plan.md" } });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(folders(w, "drafts"), [], "no folder made for it");
  assert.equal(w.doc("plan").folderId, "hb", "not moved");
  assert.ok(w.doc("plan").trashed, "in the Trash, as one moved out of the folder's sync is");
  assert.equal(w.files()["docs/drafts/plan.md"], "# Plan\n", "and left alone on GitHub");
});

test("the breaker weighs only what syncs: documents .bikeshedignore leaves alone don't count among a folder's live documents", async () => {
  const w = world();
  for (const id of ["a", "b", "c"]) w.publish(id, "hb", { title: id, ...md(`# ${id}\n`) });
  for (let i = 0; i < 8; i++) w.publish(`g${i}`, "guides", { title: `G${i}`, ...md(`# G${i}\n`) });
  await w.pass();
  // Two of the three that sync are removed: two in three trips it, whatever Guides holds.
  w.push({ ".bikeshedignore": "Guides/\n", "docs/a.md": null, "docs/b.md": null });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason], ["paused", "deletes"]);
  assert.equal(w.doc("a").trashed, undefined);
  assert.equal(w.doc("b").trashed, undefined);
});

test("a folder GitHub moves whole, holding a document .bikeshedignore leaves alone, doesn't move as one: that document stays, and the rest follow one by one", async () => {
  const w = world();
  w.publish("setup", "guides", { title: "Setup", ...md("# Setup\n") });
  w.publish("deploy", "guides", { title: "Deploy", ...md("# Deploy\n") });
  await w.pass();
  w.push(
    { ".bikeshedignore": "setup.md\n", "docs/Guides/setup.md": null, "docs/Guides/deploy.md": null, "docs/Manuals/setup.md": "# Setup\n", "docs/Manuals/deploy.md": "# Deploy\n" },
    { renames: { "docs/Guides/setup.md": "docs/Manuals/setup.md", "docs/Guides/deploy.md": "docs/Manuals/deploy.md" } },
  );
  w.clock += MIN;
  await w.pass();
  assert.equal(w.store.get("folders/guides").name, "Guides", "the folder isn't moved");
  assert.equal(w.doc("setup").folderId, "guides", "nor what it leaves alone");
  const [manuals] = folders(w, "Manuals");
  assert.equal(w.doc("deploy").folderId, manuals?.id, "the rest follows GitHub");
});

test("a folder GitHub moves into a place .bikeshedignore matches goes to the Trash, behind the breaker, and is followed nowhere", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  w.publish("setup", "guides", { title: "Setup", ...md("# Setup\n") });
  await w.pass();
  w.push({ ".bikeshedignore": "drafts/\n", "docs/Guides/setup.md": null, "docs/drafts/Guides/setup.md": "# Setup\n" }, { renames: { "docs/Guides/setup.md": "docs/drafts/Guides/setup.md" } });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(folders(w, "drafts"), [], "no folder made for it");
  assert.equal(w.store.get("folders/guides").parentId, "hb", "not moved");
  assert.ok(w.store.get("folders/guides").trashed, "in the Trash, as a folder moved out of the sync is");
  assert.equal(w.files()["docs/drafts/Guides/setup.md"], "# Setup\n", "and left alone on GitHub");
});

test("a document taken out of the folder's sync lets go of its copy where GitHub moved it to a place .bikeshedignore matches, and removes nothing there", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  await w.run(() => require("../lib/lib/management.js").moveDocument(anasCtx(w), "plan", "plain"));
  w.push({ ".bikeshedignore": "drafts/\n", "docs/plan.md": null, "docs/drafts/plan.md": "# Plan\n" }, { renames: { "docs/plan.md": "docs/drafts/plan.md" } });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/drafts/plan.md"], "# Plan\n", "left alone on GitHub");
  assert.equal(w.item("plan"), undefined, "its record goes: nothing of it is left where it was");
});

test("a synced document whose path becomes ignored, then moved in Bikeshed out of what it matches, goes to its new place, and its copy there stays as it is (ruling 4b-R14)", async () => {
  const w = world();
  await guides(w);
  const was = w.files()["docs/Guides/setup.md"];
  w.push({ ".bikeshedignore": "Guides/\n" });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "setup").slice(0, 2), ["refused", "ignored"]);
  await w.run(() => require("../lib/lib/management.js").moveDocument(anasCtx(w), "setup", "hb"));
  w.clock += MIN;
  await w.pass();
  assert.equal(w.files()["docs/setup.md"], "# Setup\n", "it goes where it is now");
  assert.equal(w.files()["docs/Guides/setup.md"], was, "the copy it left stays on GitHub, as it was");
  assert.deepEqual(Object.keys(w.item("setup").paths), ["docs/setup.md"], "and its record names only the new place");
  assert.equal(w.item("setup").path, "docs/setup.md");
  assert.deepEqual(stateOf(w, "setup"), ["synced", undefined, "docs/setup.md"]);
  assert.equal(w.doc("setup").trashed, undefined);
  // Settled.
  await settles(w);
});

test("a document moved in Bikeshed into a place .bikeshedignore matches takes nothing from GitHub, though its record is elsewhere", async () => {
  const w = world();
  w.store.set("folders/drafts", folder("drafts", "drafts", "hb", ["hb"], "ana", { sync: IN("hb") }));
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  await w.run(() => require("../lib/lib/management.js").moveDocument(anasCtx(w), "plan", "drafts"));
  w.push({ ".bikeshedignore": "drafts/\n", "docs/plan.md": "# Plan, edited on GitHub\n" });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("plan").currentVersion, "v1", "GitHub's edit doesn't come into a document left alone where it is");
  assert.equal(w.doc("plan").trashed, undefined);
  assert.deepEqual(stateOf(w, "plan").slice(0, 2), ["refused", "ignored"]);
  assert.deepEqual(Object.keys(w.item("plan").paths), ["docs/plan.md"], "its record stays");
  assert.equal(w.files()["docs/plan.md"], "# Plan, edited on GitHub\n");
  assert.equal(w.files()["docs/drafts/plan.md"], undefined);
});

test("a file a record names that .bikeshedignore matches is no file of the document's: GitHub's change to the rest comes in, and that file stays as it is on both sides", async () => {
  const w = world();
  w.publish("guide", "hb", { title: "Guide", files: { "index.md": "# Guide\n\n![](img/a.png)\n", "index.html": "<p>Guide</p>", "img/a.png": "PNG" }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  await w.pass();
  assert.ok(Object.hasOwn(w.item("guide").paths, "docs/guide/img/a.png"));
  w.push({ ".bikeshedignore": "*.png\n", "docs/guide/index.md": "# Guide, edited on GitHub\n\n![](img/a.png)\n", "docs/guide/img/a.png": "PNG, changed on GitHub" });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("guide").currentVersion, "v2", "the edit to its page comes in");
  assert.equal(textOf(w, "guide", "v2", "index.md"), "# Guide, edited on GitHub\n\n![](img/a.png)\n");
  assert.equal(textOf(w, "guide", "v2", "img/a.png"), "PNG", "the file it matches keeps Bikeshed's bytes");
  assert.equal(w.files()["docs/guide/img/a.png"], "PNG, changed on GitHub", "and GitHub's");
  // Bikeshed's copy of that file stays out of what is sent, and the rest of it syncs.
  assert.deepEqual(stateOf(w, "guide").slice(0, 2), ["partial", "ignored"]);
  assert.equal(w.item("guide").paths["docs/guide/img/a.png"], gitSha("PNG"), "its record still agrees the bytes both sides last had there");
  // The line goes: GitHub's change to that file, made while it was left alone, comes in, and nothing overwrites it.
  w.push({ ".bikeshedignore": null });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("guide").currentVersion, "v3");
  assert.equal(textOf(w, "guide", "v3", "img/a.png"), "PNG, changed on GitHub");
  assert.equal(w.files()["docs/guide/img/a.png"], "PNG, changed on GitHub");
  assert.deepEqual(stateOf(w, "guide").slice(0, 2), ["synced", undefined]);
});

for (const legacy of [false, true]) test(`a file both sides changed while .bikeshedignore left it alone waits as changed on GitHub once the line goes, as one never left alone would${legacy ? ", for versions under their own prefix" : ""}`, async () => {
  const w = world();
  w.publish("guide", "hb", { ...guideWith("# Guide\n", "PSD"), legacy });
  await w.pass();
  w.push({ ".bikeshedignore": "*.psd\n" });
  w.publish("guide", "hb", { ...guideWith("# Guide, edited here\n", "PSD, changed here"), legacy });
  w.clock += MIN;
  await w.pass();
  w.push({ "docs/guide/art.psd": "PSD, changed on GitHub" });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("guide").currentVersion, "v2");
  w.push({ ".bikeshedignore": null });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("guide").currentVersion, "v2", "GitHub's change doesn't replace Bikeshed's");
  const here = legacy ? w.bucket.objects.get("docs/guide/v2/art.psd")?.toString("utf8") : textOf(w, "guide", "v2", "art.psd");
  assert.equal(here, "PSD, changed here");
  assert.equal(w.files()["docs/guide/art.psd"], "PSD, changed on GitHub", "nor Bikeshed's GitHub's");
  assert.deepEqual(stateOf(w, "guide").slice(0, 2), ["held", "changed-on-github"]);
  assert.deepEqual(w.doc("guide").sync.detail, ["docs/guide/art.psd"]);
  assert.deepEqual(w.mapping("hb").attention.map((a) => [a.docId, a.reason]), [["guide", "changed-on-github"]]);
});

/** A directory document synced, then its page matched by `*.md`: what its record agreed then, to check it is kept. */
async function pageMatched(w) {
  w.publish("guide", "hb", guideWith("# Guide\n", null));
  await w.pass();
  const had = { paths: w.item("guide").paths, version: w.item("guide").version, path: w.item("guide").path };
  w.push({ ".bikeshedignore": "*.md\n" });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "guide").slice(0, 2), ["refused", "ignored"]);
  return had;
}
const agreed = (w, id) => ({ paths: w.item(id)?.paths, version: w.item(id)?.version, path: w.item(id)?.path });

test("a document whose page .bikeshedignore matches is left alone when GitHub removes the rest of its files: nothing is put in the Trash, and its record stays (ruling 4b-R16)", async () => {
  const w = world();
  const had = await pageMatched(w);
  w.push({ "docs/guide/img/a.png": null });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("guide").trashed, undefined);
  assert.equal(w.doc("guide").currentVersion, "v1");
  assert.deepEqual(agreed(w, "guide"), had);
  assert.equal(w.files()["docs/guide/index.md"], "# Guide\n", "nothing removed on GitHub");
  assert.equal(w.mapping("hb").state, "connected");
});

test("a document whose page .bikeshedignore matches is left alone when GitHub renames its directory: neither moved nor put in the Trash, its record stays, and GitHub's copy too (ruling 4b-R16)", async () => {
  const w = world();
  const had = await pageMatched(w);
  w.push(
    { "docs/guide/img/a.png": null, "docs/guide/index.md": null, "docs/guide2/img/a.png": "PNG", "docs/guide2/index.md": "# Guide\n" },
    { renames: { "docs/guide/img/a.png": "docs/guide2/img/a.png", "docs/guide/index.md": "docs/guide2/index.md" } },
  );
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("guide").trashed, undefined);
  assert.deepEqual([w.doc("guide").folderId, w.doc("guide").fileName], ["hb", "guide.md"]);
  assert.deepEqual(agreed(w, "guide"), had);
  assert.deepEqual([w.files()["docs/guide2/index.md"], w.files()["docs/guide2/img/a.png"]], ["# Guide\n", "PNG"]);
});

test("a document whose page .bikeshedignore matches, put in the Trash in Bikeshed, removes nothing from GitHub and keeps its record (ruling 4b-R16)", async () => {
  const w = world();
  const had = await pageMatched(w);
  await w.run(() => require("../lib/lib/trash.js").trashDocument(anasCtx(w), "guide"));
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.files()["docs/guide/index.md"], w.files()["docs/guide/img/a.png"]], ["# Guide\n", "PNG"], "nothing removed on GitHub");
  assert.deepEqual(agreed(w, "guide"), had);
});

test("a document moved out of an ignored place onto a path GitHub already holds waits as taken on GitHub, its record keeping the old place, and GitHub's removal of the old copy puts nothing in the Trash", async () => {
  const w = world();
  await guides(w);
  w.push({ ".bikeshedignore": "Guides/\n" });
  w.clock += MIN;
  await w.pass();
  // Moved into the folder while someone pushes a file of its name there: neither comes in over the other (lib/github/arrive.ts).
  await w.run(() => require("../lib/lib/management.js").moveDocument(anasCtx(w), "setup", "hb"));
  w.push({ "docs/setup.md": "# Someone else's\n" });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "setup").slice(0, 2), ["held", "taken-on-github"]);
  assert.deepEqual(w.doc("setup").sync.detail, ["docs/setup.md"]);
  assert.equal(w.files()["docs/setup.md"], "# Someone else's\n", "GitHub's file isn't overwritten");
  assert.equal(w.files()["docs/Guides/setup.md"], "# Setup\n", "nor the old copy removed");
  assert.deepEqual([w.item("setup").path, Object.keys(w.item("setup").paths)], ["docs/Guides/setup.md", ["docs/Guides/setup.md"]], "its record keeps the old place");
  w.push({ "docs/Guides/setup.md": null });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.doc("setup").trashed, undefined, "the old copy's removal is GitHub's business in a place the line leaves alone");
  assert.deepEqual(stateOf(w, "setup").slice(0, 2), ["held", "taken-on-github"]);
});

for (const [act, how] of [
  ["moved to another folder", (w) => require("../lib/lib/management.js").moveDocument(anasCtx(w), "guide", "guides")],
  ["put in the Trash", (w) => require("../lib/lib/trash.js").trashDocument(anasCtx(w), "guide")],
  ["moved out of the folder's sync", (w) => require("../lib/lib/management.js").moveDocument(anasCtx(w), "guide", "plain")],
]) {
  test(`a file .bikeshedignore matches inside a document stays on GitHub as it was when the document is ${act} (ruling 4b-R15)`, async () => {
    const w = world();
    w.publish("guide", "hb", guideWith("# Guide\n", "PSD"));
    await w.pass();
    w.push({ ".bikeshedignore": "*.psd\n" });
    w.clock += MIN;
    await w.pass();
    await w.run(() => how(w));
    w.clock += MIN;
    await w.pass();
    assert.equal(w.files()["docs/guide/art.psd"], "PSD", "never deleted");
    assert.equal(w.files()["docs/guide/index.md"], undefined, "while the rest of what it sent goes from there");
    assert.equal(w.files()["docs/Guides/guide/art.psd"], undefined, "and nothing it matches is sent anywhere");
    if (act === "moved to another folder") {
      assert.equal(w.files()["docs/Guides/guide/index.md"], "# Guide\n");
      assert.deepEqual(Object.keys(w.item("guide").paths).sort(), ["docs/Guides/guide/img/a.png", "docs/Guides/guide/index.md"], "its record names only the new place");
    } else {
      assert.equal(w.item("guide"), undefined, "its record goes with the rest");
    }
  });
}

for (const [kind, published, line] of [
  ["an HTML bundle whose page is deck.html", { title: "Deck", files: { "deck.html": "<p>Deck</p>", "style.css": "p{}" }, format: "html", entry: "deck.html" }, "*.html\n"],
  ["a Markdown bundle whose page is guide.md", { title: "Deck", files: { "guide.md": "# Guide\n", "guide.html": "<p>Guide</p>", "img/a.png": "PNG" }, format: "markdown", entry: "guide.html", sourceEntry: "guide.md" }, "*.md\n"],
]) {
  for (const [act, how] of [
    ["put in the Trash", (w) => require("../lib/lib/trash.js").trashDocument(anasCtx(w), "deck")],
    ["moved out of the folder's sync", (w) => require("../lib/lib/management.js").moveDocument(anasCtx(w), "deck", "plain")],
  ]) {
    test(`${kind}, its page matched by .bikeshedignore, ${act}, keeps every file on GitHub and its record (ruling 4b-R16)`, async () => {
      const w = world();
      w.publish("deck", "hb", published);
      await w.pass();
      const sent = Object.fromEntries(Object.entries(w.files()).filter(([p]) => p.startsWith("docs/deck/")));
      assert.ok(Object.keys(sent).length >= 2, Object.keys(sent).join(", "));
      const had = agreed(w, "deck");
      w.push({ ".bikeshedignore": line });
      w.clock += MIN;
      await w.pass();
      assert.deepEqual(stateOf(w, "deck").slice(0, 2), ["refused", "ignored"]);
      await w.run(() => how(w));
      w.clock += MIN;
      await w.pass();
      assert.deepEqual(Object.fromEntries(Object.entries(w.files()).filter(([p]) => p.startsWith("docs/deck/"))), sent, "nothing removed on GitHub");
      assert.deepEqual(agreed(w, "deck"), had, "its record stays");
    });
  }
}

test("a document deleted for good whose record names a file .bikeshedignore matches removes nothing from GitHub, since its page can't be known", async () => {
  const w = world();
  w.publish("guide", "hb", guideWith("# Guide\n", "PSD"));
  await w.pass();
  const sent = Object.fromEntries(Object.entries(w.files()).filter(([p]) => p.startsWith("docs/guide/")));
  const had = agreed(w, "guide");
  w.push({ ".bikeshedignore": "*.psd\n" });
  w.clock += MIN;
  await w.pass();
  Object.assign(w.doc("guide"), { trashed: { at, by: "u-ana", batch: "b1" }, purgedAt: at });
  w.store.delete("docs/guide/versions/v1");
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(Object.fromEntries(Object.entries(w.files()).filter(([p]) => p.startsWith("docs/guide/"))), sent, "nothing removed on GitHub");
  assert.deepEqual(agreed(w, "guide"), had, "its record stays");
});

test("an HTML bundle whose page is deck.html and only another file of which .bikeshedignore matches, put in the Trash, leaves GitHub but for that file, its page read from its version", async () => {
  const w = world();
  w.publish("deck", "hb", { title: "Deck", files: { "deck.html": "<p>Deck</p>", "style.css": "p{}", "art.psd": "PSD" }, format: "html", entry: "deck.html" });
  await w.pass();
  w.push({ ".bikeshedignore": "*.psd\n" });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "deck").slice(0, 2), ["partial", "ignored"]);
  await w.run(() => require("../lib/lib/trash.js").trashDocument(anasCtx(w), "deck"));
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(Object.fromEntries(Object.entries(w.files()).filter(([p]) => p.startsWith("docs/deck/"))), { "docs/deck/art.psd": "PSD" }, "the Trash takes the rest off GitHub");
  assert.equal(w.item("deck"), undefined, "and its record goes");
});

/**
 * Bikeshed changes art.psd while `*.psd` is left alone, and its version goes; GitHub then changes art.psd and img/a.png, and the
 * pass that takes img/a.png home stops before its send settles the document (`stop`); then the line goes.
 */
async function changedThenStopped(w, stop) {
  w.publish("guide", "hb", guideWith("# Guide\n", "PSD"));
  w.publish("d1", "hb", { title: "D1", ...md("# D1\n") });
  w.publish("d2", "hb", { title: "D2", ...md("# D2\n") });
  await w.pass();
  w.push({ ".bikeshedignore": "*.psd\n" });
  w.publish("guide", "hb", guideWith("# Guide\n", "PSD, changed here"));
  w.clock += MIN;
  await w.pass();
  await stop();
  assert.equal(w.doc("guide").currentVersion, "v3", "GitHub's change to the rest of it came in");
  assert.equal(textOf(w, "guide", "v3", "art.psd"), "PSD, changed here");
}

/** Once the line is gone: GitHub's change to art.psd waits beside Bikeshed's, and neither replaces the other. */
function heldBothWays(w) {
  assert.equal(w.doc("guide").currentVersion, "v3", "GitHub's change to the file doesn't replace Bikeshed's");
  assert.equal(textOf(w, "guide", "v3", "art.psd"), "PSD, changed here");
  assert.equal(w.files()["docs/guide/art.psd"], "PSD, changed on GitHub");
  assert.deepEqual(stateOf(w, "guide").slice(0, 2), ["held", "changed-on-github"]);
  assert.deepEqual(w.doc("guide").sync.detail, ["docs/guide/art.psd"]);
}

test("a file Bikeshed changed while .bikeshedignore left it alone still reads as changed once the line goes, though the pass that took GitHub's change to the rest home handed over before sending", async () => {
  const w = world();
  await changedThenStopped(w, async () => {
    w.push({ "docs/guide/art.psd": "PSD, changed on GitHub", "docs/guide/img/a.png": "PNG, changed on GitHub" });
    w.clock += MIN;
    assert.equal((await w.pass({ deadlineMs: 0 })).outcome, "continued", "it handed over");
  });
  w.push({ ".bikeshedignore": null });
  w.clock += MIN;
  await w.pass();
  await w.pass();
  heldBothWays(w);
});

for (const answer of ["putBack", "applyDeletes"]) {
  test(`a file Bikeshed changed while .bikeshedignore left it alone still reads as changed once the line goes, though the breaker paused its folder in the loop that took GitHub's change to the rest home (${answer})`, async () => {
    const w = world();
    await changedThenStopped(w, async () => {
      w.push({ "docs/guide/art.psd": "PSD, changed on GitHub", "docs/guide/img/a.png": "PNG, changed on GitHub", "docs/d1.md": null, "docs/d2.md": null });
      w.clock += MIN;
      await w.pass();
      assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason], ["paused", "deletes"]);
    });
    w.push({ ".bikeshedignore": null });
    w.clock += MIN;
    assert.equal((await w.op({ op: answer, folderId: "hb" })).status, 200);
    await w.drain();
    w.clock += MIN;
    await w.pass();
    assert.equal(w.mapping("hb").state, "connected");
    heldBothWays(w);
  });
}

// --- New files (lib/github/arrive.ts) ----------------------------------------------------------

test("ingest reads the branch when no record names a file, so a page pushed to an empty connected folder comes in", async () => {
  const w = world();
  assert.deepEqual(w.items(), [], "no record names anything");
  w.push({ "docs/first.md": "# First\n" });
  w.gh.requests.length = 0;
  await w.pass();
  assert.ok(w.asked("GET", "/git/trees/").length > 0, "the branch was read");
  assert.equal(w.doc("first")?.fileName, "first.md");
  assert.deepEqual(stateOf(w, "first"), ["synced", undefined, "docs/first.md"]);
});

// --- A loose page's shown files, both ways (lib/github/shown.ts) ----------------------------------

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0xff, 0xfe]);
const PNG2 = Buffer.concat([PNG, Buffer.from("two")]);
const PNG3 = Buffer.concat([PNG, Buffer.from("three")]);
/** A version's file as it was stored, as bytes, and the files it holds. */
const bytesOf = (w, id, v, rel) => {
  const ver = versionOf(w, id, v);
  const i = ver.files.indexOf(rel);
  return i === -1 ? undefined : w.bucket.objects.get(`docs/${id}/blobs/${ver.hashes[i]}`);
};
const filesOf = (w, id, v) => [...versionOf(w, id, v).files].sort();
/** Two pages that show one picture, as GitHub has them: alpha first by path. */
const SHARED = { "docs/alpha.md": "# Alpha\n\n![Map](img/map.png)\n", "docs/beta.md": "# Beta\n\n![Map](img/map.png)\n", "docs/img/map.png": PNG };

/** The pass after: nothing written to GitHub, nothing changed in Bikeshed. */
async function writesNothing(w, label = "the next pass writes nothing") {
  const head = w.head().sha;
  const was = snapshot(w);
  w.gh.requests.length = 0;
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(gitWrites(w), [], label);
  assert.equal(w.head().sha, head, label);
  assert.equal(snapshot(w), was, `${label}: nothing changed in Bikeshed`);
}

test("Review Focus 3: an image two pages show comes into both, the first page by path writes it, and GitHub's change reaches both", async () => {
  const w = world();
  w.push(SHARED);
  await w.pass();
  assert.deepEqual([Object.keys(w.item("alpha").paths).sort(), w.item("beta").shown.copies], [["docs/alpha.md", "docs/img/map.png"], { "docs/img/map.png": gitSha(PNG) }]);
  w.push({ "docs/img/map.png": PNG2 });
  w.clock += MIN;
  // What the import agrees is written with its version: the copy's new hash with it, never left for the send to put right.
  const agreed = [];
  const set = w.store.set;
  w.store.set = function (key, value) {
    if (key === `${CONN}/items/beta`) agreed.push(JSON.parse(JSON.stringify(value.shown)));
    return set.call(w.store, key, value);
  };
  await w.pass();
  w.store.set = set;
  assert.deepEqual(agreed, [{ base: "docs", copies: { "docs/img/map.png": gitSha(PNG2) } }], "agreed once, in the import's own transaction");
  for (const id of ["alpha", "beta"]) {
    assert.equal(w.doc(id).currentVersion, "v2", id);
    assert.deepEqual(bytesOf(w, id, "v2", "img/map.png"), PNG2, `${id} has GitHub's new picture`);
    assert.equal(textOf(w, id, "v2", "index.md"), SHARED[`docs/${id}.md`], `${id}'s page as it was`);
    assert.deepEqual(stateOf(w, id), ["synced", undefined, `docs/${id}.md`], id);
  }
  assert.deepEqual(w.item("alpha").paths["docs/img/map.png"], gitSha(PNG2), "the writer agrees GitHub's new bytes");
  assert.deepEqual(w.item("beta").shown, { base: "docs", copies: { "docs/img/map.png": gitSha(PNG2) } }, "and so does the copy");
  assert.deepEqual(w.item("beta").paths, { "docs/beta.md": gitSha(SHARED["docs/beta.md"]) });
  assert.deepEqual(gitWrites(w), [], "nothing goes back");
  await writesNothing(w);
});

test("a copy Bikeshed changed stays Bikeshed's change when a pass dies once its commit is in, before its record knows the copy's bytes: GitHub's change to it holds the page changed-on-github (ruling 4b-R33)", async () => {
  const w = world();
  w.push(SHARED);
  await w.pass();
  // In one interval: beta's copy and its page changed in Bikeshed, and the picture changed on alpha, which writes it.
  const page = (text, picture) => ({ files: { "index.md": text, "index.html": `<p>${text}</p>`, "img/map.png": picture }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  w.publish("beta", "hb", page(SHARED["docs/beta.md"], PNG2));
  w.publish("beta", "hb", page("# Beta\n\nEdited in Bikeshed.\n\n![Map](img/map.png)\n", PNG2));
  w.publish("alpha", "hb", page(SHARED["docs/alpha.md"], PNG3));
  // The pass sends alpha's picture and beta's page, and dies once the branch has moved, before any record is written.
  let lost = false;
  w.tap({
    after: (req) => {
      if (req.method === "PATCH" && !lost) {
        lost = true;
        throw new TypeError("fetch failed", { cause: Object.assign(new Error("other side closed"), { code: "UND_ERR_SOCKET" }) });
      }
    },
  });
  w.clock += MIN;
  await assert.rejects(w.pass());
  setTransport(w.gh.transport);
  assert.deepEqual(w.files()["docs/img/map.png"], PNG3.toString("utf8"), "alpha's picture is on GitHub");
  // The next pass settles the commit's records, then weighs GitHub's change to beta's copy against Bikeshed's bytes for it.
  w.clock += require("../lib/lib/github/lease.js").LEASE_MS + MIN;
  await w.pass();
  w.clock += MIN;
  await w.pass();
  const d = w.doc("beta");
  assert.deepEqual(bytesOf(w, "beta", d.currentVersion, "img/map.png"), PNG2, "Bikeshed's copy is never replaced");
  assert.deepEqual(stateOf(w, "beta").slice(0, 2), ["held", "changed-on-github"]);
  assert.deepEqual(w.doc("beta").sync.detail, ["docs/img/map.png"]);
});

test("a file the page writes stays in its version when GitHub edits the page to stop showing it, and a copy it stops showing leaves", async () => {
  const w = world();
  w.push(SHARED);
  await w.pass();
  w.push({ "docs/alpha.md": "# Alpha\n\nNo map now.\n", "docs/beta.md": "# Beta\n\nNo map here either.\n" });
  w.clock += MIN;
  const agreed = [];
  const set = w.store.set;
  w.store.set = function (key, value) {
    if (key === `${CONN}/items/beta`) agreed.push(JSON.parse(JSON.stringify(value.shown)));
    return set.call(w.store, key, value);
  };
  await w.pass();
  w.store.set = set;
  assert.deepEqual(agreed, [{ base: "docs", copies: {} }], "the import lets go of the copy itself, in its own transaction");
  assert.deepEqual(filesOf(w, "alpha", "v2"), ["img/map.png", "index.html", "index.md"], "what it writes stays while GitHub has it");
  assert.deepEqual(Object.keys(w.item("alpha").paths).sort(), ["docs/alpha.md", "docs/img/map.png"]);
  assert.deepEqual(filesOf(w, "beta", "v2"), ["index.html", "index.md"], "a copy it no longer shows leaves it");
  assert.deepEqual(w.item("beta").shown, { base: "docs", copies: {} });
  assert.deepEqual(gitWrites(w), []);
  assert.ok(w.files()["docs/img/map.png"] !== undefined, "and nothing is deleted on GitHub");
  await writesNothing(w);
});

test("a shown file gone from GitHub leaves the version, and one newly shown comes in", async () => {
  const w = world();
  w.push({ "docs/travel.md": "# Travel\n\n![A](img/a.png)\n", "docs/img/a.png": PNG, "docs/img/b.png": PNG2 });
  await w.pass();
  assert.deepEqual(filesOf(w, "travel", "v1"), ["img/a.png", "index.html", "index.md"]);
  w.push({ "docs/img/a.png": null });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(filesOf(w, "travel", "v2"), ["index.html", "index.md"], "gone from GitHub, gone from its version");
  assert.deepEqual(Object.keys(w.item("travel").paths), ["docs/travel.md"]);
  w.push({ "docs/travel.md": "# Travel\n\n![B](img/b.png)\n" });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(filesOf(w, "travel", "v3"), ["img/b.png", "index.html", "index.md"], "what it shows now comes in");
  assert.deepEqual(bytesOf(w, "travel", "v3", "img/b.png"), PNG2);
  assert.deepEqual(w.item("travel").paths, { "docs/img/b.png": gitSha(PNG2), "docs/travel.md": gitSha("# Travel\n\n![B](img/b.png)\n") });
  assert.deepEqual(gitWrites(w), []);
  await writesNothing(w);
});

test("a page newly showing a file another page writes holds a copy of it, and a stylesheet's change brings what it shows", async () => {
  const w = world();
  w.push({ ...SHARED, "docs/gamma.html": '<!doctype html><title>Gamma</title><link rel="stylesheet" href="css/g.css">\n', "docs/css/g.css": "body { color: red }\n", "docs/img/bg.png": PNG3 });
  await w.pass();
  w.push({ "docs/gamma.html": '<!doctype html><title>Gamma</title><link rel="stylesheet" href="css/g.css"><img src="img/map.png">\n' });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(filesOf(w, "gamma", "v2"), ["css/g.css", "img/map.png", "index.html"]);
  assert.deepEqual(w.item("gamma").shown.copies, { "docs/img/map.png": gitSha(PNG) }, "alpha writes it already: gamma holds a copy");
  w.push({ "docs/css/g.css": "body { background: url(../img/bg.png) }\n" });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(filesOf(w, "gamma", "v3"), ["css/g.css", "img/bg.png", "img/map.png", "index.html"], "what its stylesheet shows now comes in");
  assert.equal(w.item("gamma").paths["docs/img/bg.png"], gitSha(PNG3));
  assert.deepEqual(gitWrites(w), []);
  await writesNothing(w);
});

test("a re-scan never takes a loose page's version past what a version holds, by the sizes GitHub lists, nor reads what doesn't fit (ruling 4b-R34)", async () => {
  const w = world();
  // Films a MiB inside the most Bikeshed syncs, one more than the 500 MiB a version holds has room for.
  const fit = Math.floor((500 * MiB) / FILM);
  const films = Array.from({ length: fit + 1 }, (_, n) => `img/v${String(n).padStart(3, "0")}.mp4`);
  const show = (list) => `# Films\n\n${list.map((f) => `![${f}](${f})`).join("\n")}\n`;
  const sizes = Object.fromEntries(films.map((f) => [`docs/${f}`, FILM]));
  w.push({ "docs/films.md": show(films.slice(0, fit)), ...Object.fromEntries(films.map((f, n) => [`docs/${f}`, `film ${n}`])), "docs/img/z.png": PNG }, { sizes });
  await w.pass();
  assert.equal(filesOf(w, "films", "v1").filter((f) => f.endsWith(".mp4")).length, fit);
  w.gh.requests.length = 0;
  w.push({ "docs/films.md": show([...films, "img/z.png"]) }, { sizes });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(filesOf(w, "films", "v2"), [...films.slice(0, fit), "img/z.png", "index.html", "index.md"], "the last film doesn't fit; what follows it does");
  const reads = w.gh.requests.filter((r) => r.method === "GET" && r.path.includes("/git/blobs/")).map((r) => r.path.slice(r.path.lastIndexOf("/") + 1));
  assert.equal(reads.includes(gitSha(`film ${fit}`)), false, "and it is never read");
  await writesNothing(w);
});
