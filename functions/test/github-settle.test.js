// SPDX-License-Identifier: Apache-2.0
// Settling a pull request of Bikeshed's that GitHub merged or a person closed: the document becomes exactly GitHub's copy (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const { useWorldEnv, world, md, html, gitSha, MIN, C, at } = require("./github-world.js");
const { isTrashed } = require("../lib/lib/acl.js");
const { UNAGREED } = require("../lib/lib/github/inbound.js");
const { listedHash } = require("./stored.js");
const { installationApi } = require("../lib/lib/github/client.js");

useWorldEnv();

const pulls = (w) => w.gh.state.pulls[101] ?? [];
/** Every branch Bikeshed could have made. */
const ours = (w) => Object.keys(w.gh.state.branches[101]).filter((b) => b.startsWith("bikeshed/")).sort();
/** What a document's marker says, with its pull request's number. */
const said = (w, id) => {
  const s = w.doc(id).sync ?? {};
  return { state: s.state, ...(s.reason ? { reason: s.reason } : {}), path: s.path, ...(s.pr !== undefined ? { pr: s.pr } : {}) };
};
/** A document's versions, oldest first. */
const versions = (w, id) => [...w.store.keys()].filter((k) => k.startsWith(`docs/${id}/versions/`) && k.split("/").length === 4).map((k) => k.split("/")[3]).sort();
/** The text a version holds at `rel`. */
function textOf(w, id, v, rel = "index.md") {
  const rec = w.store.get(`docs/${id}/versions/${v}`);
  return w.bucket.objects.get(`docs/${id}/blobs/${rec.hashes[rec.files.indexOf(rel)]}`)?.toString("utf8");
}
/** A draft of a Markdown document's current version, as the editor saves one: its source and its rendering under a prefix of its own. */
function draft(w, id, markdown) {
  const storagePrefix = `docs/${id}/drafts/${randomBytes(8).toString("hex")}`;
  w.bucket.objects.set(`${storagePrefix}/index.md`, Buffer.from(markdown));
  w.bucket.objects.set(`${storagePrefix}/index.html`, Buffer.from(`<p>${markdown}</p>`));
  w.doc(id).draft = { baseVersion: w.doc(id).currentVersion, storagePrefix, entry: "index.html", sourceEntry: "index.md", bytes: markdown.length, updatedByEmail: "ana@example.com" };
  return storagePrefix;
}
const drafted = (w, prefix) => [...w.bucket.objects.keys()].some((k) => k.startsWith(`${prefix}/`));

const PLAN = "# Plan\n";
const GITHUB = "# Plan, on GitHub\n";
const BIKESHED = "# Plan, in Bikeshed\n";

/**
 * Plan synced; then GitHub edits it and Bikeshed publishes v2, with `drafted` a draft of v2 too: the next pass opens pull request #1
 * carrying Bikeshed's working copy. The commit both sides agreed, and the draft's prefix.
 */
async function opened(w, { drafted: text } = {}) {
  w.publish("plan", "hb", { title: "Plan", ...md(PLAN) });
  await w.pass();
  const agreed = w.item("plan").commit;
  w.push({ "docs/plan.md": GITHUB });
  w.publish("plan", "hb", md(BIKESHED));
  const prefix = text ? draft(w, "plan", text) : undefined;
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([pulls(w).length, w.item("plan").pr.number, said(w, "plan").state], [1, 1, "conflict"]);
  assert.deepEqual(w.item("plan").pr.carried, { version: "v2", ...(prefix ? { draft: prefix } : {}) });
  w.clock += MIN;
  return { agreed, prefix };
}

/** The record agrees GitHub's head: plan.md there with `text`, at `version`, its pull request let go of. */
function agrees(w, text, version, place = "docs/plan.md") {
  const rec = w.item("plan");
  assert.deepEqual([rec.path, rec.paths, rec.version, rec.commit, rec.pr], [place, { [place]: gitSha(text) }, version, w.head().sha, undefined]);
}

test("merged unchanged: no new version when the head is the carried version's bytes; the record agrees the head; pr dropped; the branch deleted", async () => {
  const w = world();
  await opened(w);
  // The person resolves the page to Bikeshed's copy and merges.
  w.gh.mergePull(101, 1, { method: "merge", files: { "docs/plan.md": BIKESHED } });
  await w.kick();
  assert.deepEqual(versions(w, "plan"), ["v1", "v2"], "no new version");
  assert.equal(w.doc("plan").currentVersion, "v2");
  agrees(w, BIKESHED, "v2");
  assert.deepEqual(ours(w), [], "the branch deleted");
  assert.deepEqual(said(w, "plan"), { state: "synced", path: "docs/plan.md" });
  // Settled, the next pass leaves it as it is.
  const head = w.head().sha;
  w.clock += MIN;
  await w.kick();
  assert.deepEqual([versions(w, "plan"), w.head().sha, pulls(w).length], [["v1", "v2"], head, 1]);
});

test("merged with a person's resolution (files override): the next version is exactly the head's copy, based on the carried version, badged GitHub", async () => {
  const w = world();
  await opened(w);
  const head = w.gh.mergePull(101, 1, { method: "merge", files: { "docs/plan.md": "# Plan, resolved\n" } });
  await w.kick();
  assert.deepEqual(versions(w, "plan"), ["v1", "v2", "v3"]);
  const v3 = w.store.get("docs/plan/versions/v3");
  assert.equal(textOf(w, "plan", "v3"), "# Plan, resolved\n");
  assert.deepEqual([v3.parentVersion, v3.github, v3.publishedBy.channel], ["v2", { commit: head, conn: C }, "github"]);
  agrees(w, "# Plan, resolved\n", "v3");
  assert.deepEqual([ours(w), said(w, "plan").state], [[], "synced"]);
});

test("squash and rebase merges settle the same as a merge commit", async () => {
  for (const method of ["merge", "squash", "rebase"]) {
    const w = world();
    await opened(w);
    w.gh.mergePull(101, 1, { method, files: { "docs/plan.md": "# Plan, resolved\n" } });
    await w.kick();
    assert.deepEqual([versions(w, "plan"), textOf(w, "plan", "v3"), w.store.get("docs/plan/versions/v3").parentVersion], [["v1", "v2", "v3"], "# Plan, resolved\n", "v2"], method);
    agrees(w, "# Plan, resolved\n", "v3");
    assert.deepEqual(ours(w), [], method);
  }
});

test("merged with the carried draft as it was: the next version is the draft's copy, and the draft is gone", async () => {
  // The draft's bytes are GitHub's copy now, never mistaken for the published version's.
  const w = world();
  const { prefix } = await opened(w, { drafted: "# Plan, a draft\n" });
  w.gh.mergePull(101, 1, { method: "merge", files: { "docs/plan.md": "# Plan, a draft\n" } });
  await w.kick();
  assert.deepEqual([versions(w, "plan"), textOf(w, "plan", "v3"), w.store.get("docs/plan/versions/v3").parentVersion], [["v1", "v2", "v3"], "# Plan, a draft\n", "v2"]);
  assert.deepEqual([w.doc("plan").draft, drafted(w, prefix)], [undefined, false]);
  agrees(w, "# Plan, a draft\n", "v3");
});

test("closed when GitHub's copy is what both sides last agreed: it still becomes the next version", async () => {
  // GitHub went back to the agreed copy while the pull request was open: closing it keeps that copy, so Bikeshed's change goes.
  const w = world();
  await opened(w);
  w.push({ "docs/plan.md": PLAN });
  w.closePull(1);
  await w.kick();
  assert.deepEqual([versions(w, "plan"), textOf(w, "plan", "v3"), w.store.get("docs/plan/versions/v3").parentVersion], [["v1", "v2", "v3"], PLAN, "v2"]);
  agrees(w, PLAN, "v3");
});

/** Plan renamed to roadmap.md in Bikeshed with a new version while GitHub edited plan.md: pull request #1 carries roadmap.md and gives up plan.md. */
async function renamedInBikeshed(w) {
  w.publish("plan", "hb", { title: "Plan", ...md(PLAN) });
  await w.pass();
  w.push({ "docs/plan.md": GITHUB });
  w.doc("plan").fileName = "roadmap.md";
  w.publish("plan", "hb", md("# Roadmap\n"));
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([w.item("plan").path, Object.keys(w.item("plan").pr.paths), pulls(w).length], ["docs/plan.md", ["docs/roadmap.md"], 1]);
  w.clock += MIN;
}

test("merged after Bikeshed renamed it: no version, and the record agrees GitHub has it at the new name", async () => {
  const w = world();
  await renamedInBikeshed(w);
  // GitHub edited plan.md and the pull request deletes it: the person resolves it gone.
  w.gh.mergePull(101, 1, { method: "merge", files: { "docs/plan.md": null } });
  assert.deepEqual([w.files()["docs/plan.md"], w.files()["docs/roadmap.md"]], [undefined, "# Roadmap\n"]);
  await w.kick();
  assert.deepEqual(versions(w, "plan"), ["v1", "v2"]);
  agrees(w, "# Roadmap\n", "v2", "docs/roadmap.md");
  assert.deepEqual([ours(w), said(w, "plan").state, said(w, "plan").path], [[], "synced", "docs/roadmap.md"]);
  assert.deepEqual([...w.store.keys()].filter((k) => /^docs\/[^/]+$/.test(k)), ["docs/plan"], "no twin of it came in");
  assert.deepEqual((w.mapping("hb").attention ?? []).filter((a) => a.docId === undefined), [], "and the file there is its, never a page that doesn't come in");
});

test("merged after Bikeshed renamed it, held by a pending suggestion, then a new version: never put in the Trash, and a new pull request opens", async () => {
  // While the settle is held, its record keeps GitHub's place, where Bikeshed has it too: let go of later, it is still found there.
  const w = world();
  await renamedInBikeshed(w);
  w.store.set("docs/plan/versions/v2/annotations/s1", { resolved: false, suggestion: { state: "pending" }, anchor: { exact: "Roadmap" } });
  // Someone edits it on the pull request's branch, then merges: the settle has a version to make, which the suggestion holds.
  w.push({ "docs/roadmap.md": "# Roadmap, resolved\n" }, { branch: "bikeshed/roadmap" });
  w.gh.mergePull(101, 1, { method: "merge", files: { "docs/plan.md": null } });
  await w.kick();
  assert.deepEqual([said(w, "plan").reason, w.item("plan").moved], ["suggestion", "docs/roadmap.md"]);
  w.publish("plan", "hb", md("# Roadmap, third\n"));
  w.clock += MIN;
  await w.kick();
  assert.equal(isTrashed(w.doc("plan")), false);
  assert.deepEqual([versions(w, "plan"), w.doc("plan").fileName], [["v1", "v2", "v3"], "roadmap.md"]);
  assert.deepEqual(pulls(w).map((p) => [p.number, p.state]), [[1, "closed"], [2, "open"]]);
  assert.deepEqual([w.item("plan").pr.carried, said(w, "plan").state, said(w, "plan").pr], [{ version: "v3" }, "conflict", 2]);
});

test("closed after Bikeshed renamed it, GitHub back at what both last agreed: that copy comes in at GitHub's place, and the rename is then sent", async () => {
  const w = world();
  await renamedInBikeshed(w);
  w.push({ "docs/plan.md": PLAN });
  w.closePull(1);
  await w.kick();
  assert.deepEqual([versions(w, "plan"), textOf(w, "plan", "v3"), w.store.get("docs/plan/versions/v3").parentVersion], [["v1", "v2", "v3"], PLAN, "v2"]);
  assert.equal(w.doc("plan").fileName, "roadmap.md", "Bikeshed's rename stands");
  // The rename is Bikeshed's change, which the send makes: GitHub's copy, at the name Bikeshed gave it.
  assert.deepEqual([w.files()["docs/plan.md"], w.files()["docs/roadmap.md"]], [undefined, PLAN]);
  agrees(w, PLAN, "v3", "docs/roadmap.md");
  assert.deepEqual([ours(w), said(w, "plan").state], [[], "synced"]);
});

test("closed by a person: the next version is exactly GitHub's copy, and the carried draft is gone", async () => {
  const w = world();
  const { prefix } = await opened(w, { drafted: "# Plan, a draft\n" });
  w.closePull(1);
  await w.kick();
  assert.deepEqual(versions(w, "plan"), ["v1", "v2", "v3"]);
  assert.equal(textOf(w, "plan", "v3"), GITHUB);
  assert.equal(w.store.get("docs/plan/versions/v3").parentVersion, "v2");
  assert.equal(w.doc("plan").draft, undefined, "the draft went with the version");
  assert.equal(drafted(w, prefix), false);
  agrees(w, GITHUB, "v3");
  assert.deepEqual([ours(w), said(w, "plan").state], [[], "synced"]);
});

/** The `draft.dropped` entries a document's history holds. */
const droppedEntries = (w, id) => [...w.store.entries()].filter(([k, v]) => k.startsWith(`docs/${id}/events/`) && v.type === "draft.dropped").map(([, v]) => v);

test("a merged pull request's settle that drops the draft logs draft.dropped for editors, with pr, merged true, conn and login", async () => {
  const w = world();
  await opened(w, { drafted: "# Plan, a draft\n" });
  w.mergePull(1, { files: { "docs/plan.md": "# Plan, a draft\n" }, login: "dana-k" });
  await w.kick();
  const [e, ...rest] = droppedEntries(w, "plan");
  assert.deepEqual(rest, [], "one entry");
  assert.equal(e.audience, "editors");
  assert.deepEqual(e.data, { pr: 1, merged: true, conn: C, login: "dana-k" });
  assert.equal(e.data.conn, w.store.get("docs/plan/versions/v3").github.conn, "the connection a version carries");
  assert.equal(e.actor.channel, "github");
  assert.match(e.actor.via, /merged by @dana-k/);
  assert.equal(w.doc("plan").draft, undefined);
});

test("a closed one logs merged false", async () => {
  const w = world();
  await opened(w, { drafted: "# Plan, a draft\n" });
  w.closePull(1, { login: "dana-k" });
  await w.kick();
  const [e] = droppedEntries(w, "plan");
  assert.deepEqual([e.data.pr, e.data.merged, e.data.login], [1, false, "dana-k"]);
});

test("a deduped settle (dropDraftAlone) logs it too", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...html("<p>Plan</p>") });
  await w.pass();
  w.push({ "docs/plan.html": "<p>Plan, on GitHub</p>" });
  const page = Buffer.from("<p>Plan, in Bikeshed</p>");
  w.publish("plan", "hb", { ...html(page.toString()), extra: { contentHash: listedHash([{ rel: "index.html", data: page }]), hashVersion: 2 } });
  const prefix = `docs/plan/drafts/${randomBytes(8).toString("hex")}`;
  w.bucket.objects.set(`${prefix}/index.html`, Buffer.from("<p>Plan, a draft</p>"));
  w.doc("plan").draft = { baseVersion: "v2", storagePrefix: prefix, entry: "index.html", bytes: 20, updatedByEmail: "ana@example.com" };
  w.clock += MIN;
  await w.pass();
  w.push({ "docs/plan.html": "<p>Plan, in Bikeshed</p>" });
  w.closePull(1);
  w.clock += MIN;
  await w.kick();
  assert.deepEqual(versions(w, "plan"), ["v1", "v2"], "no version");
  const [e] = droppedEntries(w, "plan");
  assert.deepEqual(e.data, { pr: 1, merged: false, conn: C, login: "dana-k" });
  assert.match(e.actor.via, /closed by @dana-k/);
  assert.equal(e.audience, "editors");
});

test("a draft the person committed or discarded mid-pass is no draft dropped: the version is minted and nothing says one went", async () => {
  const w = world();
  await opened(w, { drafted: "# Plan, a draft\n" });
  w.mergePull(1, { files: { "docs/plan.md": "# Plan, a draft\n" } });
  let gone = false;
  // After the pass's first read of GitHub's copy, the draft goes: the person discards it before the version is made.
  w.tap({ after: (req, path) => { if (!gone && req.method === "GET" && path.includes("/git/blobs/")) { gone = true; w.doc("plan").draft = undefined; } } });
  await w.kick();
  assert.equal(gone, true, "the draft went mid-pass");
  assert.deepEqual(versions(w, "plan"), ["v1", "v2", "v3"], "the settle's version is minted");
  assert.deepEqual(droppedEntries(w, "plan"), [], "no draft was dropped, so nothing says so");
});

test("a settle nobody was seen to close or merge names no login, and the key is absent", async () => {
  const w = world();
  await opened(w, { drafted: "# Plan, a draft\n" });
  // GitHub's own merge with no delivery of who did it: the settle has no closer to name.
  w.mergePull(1, { files: { "docs/plan.md": "# Plan, a draft\n" }, delivered: false });
  w.clock += 5 * MIN;
  await w.kick();
  const [e] = droppedEntries(w, "plan");
  assert.deepEqual(e.data, { pr: 1, merged: true, conn: C });
  assert.equal("login" in e.data, false, "the key is absent, not null");
  assert.equal(e.actor.via.includes("by @"), false);
});

test("a settle that keeps the draft logs nothing", async () => {
  const w = world();
  w.publish("keep", "hb", { title: "Keep", ...md("# Keep\n") });
  await opened(w, { drafted: "# Plan, a draft\n" });
  w.push({ "docs/plan.md": null });
  w.closePull(1);
  await w.kick();
  assert.equal(w.doc("plan").draft != null, true, "the draft stays");
  assert.deepEqual(droppedEntries(w, "plan"), []);
});

test("a settle with no draft to drop logs nothing", async () => {
  const w = world();
  await opened(w);
  w.closePull(1);
  await w.kick();
  assert.deepEqual(droppedEntries(w, "plan"), []);
});

test("closed with a carried draft when GitHub's copy equals the published version: no version, and the draft is gone", async () => {
  // An HTML page, so the version is its bytes alone, with no rendering of the test's own making beside it.
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...html("<p>Plan</p>") });
  await w.pass();
  w.push({ "docs/plan.html": "<p>Plan, on GitHub</p>" });
  // Its hash, as a publish keeps one, which a revise of the same bytes is deduplicated by.
  const page = Buffer.from("<p>Plan, in Bikeshed</p>");
  w.publish("plan", "hb", { ...html(page.toString()), extra: { contentHash: listedHash([{ rel: "index.html", data: page }]), hashVersion: 2 } });
  const prefix = `docs/plan/drafts/${randomBytes(8).toString("hex")}`;
  w.bucket.objects.set(`${prefix}/index.html`, Buffer.from("<p>Plan, a draft</p>"));
  w.doc("plan").draft = { baseVersion: "v2", storagePrefix: prefix, entry: "index.html", bytes: 20, updatedByEmail: "ana@example.com" };
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(w.item("plan").pr.carried, { version: "v2", draft: prefix });
  // GitHub comes round to Bikeshed's published copy, which the open pull request leaves to its merge; then the person closes it.
  w.push({ "docs/plan.html": "<p>Plan, in Bikeshed</p>" });
  w.closePull(1);
  w.clock += MIN;
  await w.kick();
  assert.deepEqual(versions(w, "plan"), ["v1", "v2"], "no version");
  assert.equal(w.doc("plan").draft, undefined, "the draft is gone");
  assert.equal(drafted(w, prefix), false);
  agrees(w, "<p>Plan, in Bikeshed</p>", "v2", "docs/plan.html");
  assert.deepEqual([ours(w), said(w, "plan").state], [[], "synced"]);
});

test("a carried draft holding accepted suggestions is dropped by a close; the threads stay where they are", async () => {
  const w = world();
  await opened(w, { drafted: "# Plan, a draft with a suggestion\n" });
  w.store.set("docs/plan/versions/v2/annotations/s1", { resolved: true, suggestion: { state: "accepted" }, anchor: { exact: "Plan" } });
  w.store.set("docs/plan/versions/v2/annotations/t1", { resolved: false, anchor: { exact: "Plan" }, authorEmail: "ana@example.com" });
  w.closePull(1);
  await w.kick();
  assert.equal(textOf(w, "plan", "v3"), GITHUB);
  assert.equal(w.doc("plan").draft, undefined);
  assert.deepEqual(w.store.get("docs/plan/versions/v2/annotations/s1").suggestion, { state: "accepted" }, "the accepted suggestion stays on v2");
  assert.equal(w.store.get("docs/plan/versions/v2/annotations/t1").resolved, false, "and so does the open thread");
  assert.equal(w.store.get("docs/plan/versions/v3").threadsLeftBehind, 1);
});

test("closed when GitHub removed the file: the document goes to the Trash behind the breaker", async () => {
  // Another document keeps the folder on GitHub, so it is a removal, never a folder gone.
  {
    const w = world();
    w.publish("keep", "hb", { title: "Keep", ...md("# Keep\n") });
    await opened(w);
    w.push({ "docs/plan.md": null });
    w.closePull(1);
    await w.kick();
    assert.equal(isTrashed(w.doc("plan")), true, "GitHub's removal applies");
    // In the Trash, with nothing on GitHub, nothing is left to agree: its record goes, its pull request let go of and its branch deleted.
    assert.deepEqual([versions(w, "plan"), w.item("plan"), ours(w), w.mapping("hb").state], [["v1", "v2"], undefined, [], "connected"]);
  }
  // Two at once, of three live documents: the breaker pauses the folder, and neither goes to the Trash.
  const w = world();
  w.publish("keep", "hb", { title: "Keep", ...md("# Keep\n") });
  w.publish("notes", "hb", { title: "Notes", ...md("# Notes\n") });
  await opened(w);
  w.push({ "docs/notes.md": "# Notes, on GitHub\n" });
  w.publish("notes", "hb", md("# Notes, in Bikeshed\n"));
  w.clock += MIN;
  await w.kick();
  assert.deepEqual(pulls(w).map((p) => p.head), ["bikeshed/plan", "bikeshed/notes"]);
  w.push({ "docs/plan.md": null, "docs/notes.md": null });
  w.closePull(1);
  w.closePull(2);
  w.clock += MIN;
  await w.kick();
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason], ["paused", "deletes"]);
  assert.deepEqual([isTrashed(w.doc("plan")), isTrashed(w.doc("notes"))], [false, false]);
  assert.deepEqual([w.doc("plan").currentVersion, w.doc("notes").currentVersion], ["v2", "v2"]);
});

test("a carried draft survives a removal-settle into the Trash, for Restore to give back (ruling 5a-R28)", async () => {
  const w = world();
  w.publish("keep", "hb", { title: "Keep", ...md("# Keep\n") });
  const { prefix } = await opened(w, { drafted: "# Plan, a draft\n" });
  w.push({ "docs/plan.md": null });
  w.closePull(1);
  await w.kick();
  assert.equal(isTrashed(w.doc("plan")), true, "GitHub's removal applies");
  assert.deepEqual([w.doc("plan").draft?.storagePrefix, drafted(w, prefix), versions(w, "plan")], [prefix, true, ["v1", "v2"]], "the draft stays with it");
  assert.deepEqual(ours(w), []);
});

for (const end of ["closed", "merged"]) {
  test(`a pull request ${end} whose document's folder GitHub removed whole, a draft carried: the folder goes to the Trash with it, the draft kept (ruling 5a-R28)`, async () => {
    // What it carried is Bikeshed's side as the settle weighs it, so the folder's removal finds nothing changed in Bikeshed: never refused
    // for that draft, which would leave the folder, and the breaker's answer spent, for good.
    const w = world();
    w.publish("keep", "hb", { title: "Keep", ...md("# Keep\n") });
    w.publish("plan", "guides", { title: "Plan", ...md(PLAN) });
    await w.pass();
    w.push({ "docs/Guides/plan.md": GITHUB });
    const prefix = draft(w, "plan", "# Plan, a draft\n");
    w.clock += MIN;
    await w.pass();
    assert.deepEqual([w.item("plan").pr.number, w.item("plan").pr.carried.draft], [1, prefix]);
    w.push({ "docs/Guides/plan.md": null });
    if (end === "merged") w.gh.mergePull(101, 1, { method: "merge", files: { "docs/Guides/plan.md": null } });
    else w.closePull(1);
    await settles(w);
    assert.deepEqual([isTrashed(w.store.get("folders/guides")), isTrashed(w.doc("plan"))], [true, true], "the folder and the document in the Trash");
    assert.deepEqual([w.doc("plan").draft?.storagePrefix, drafted(w, prefix), versions(w, "plan")], [prefix, true, ["v1"]], "the draft stays with it");
    assert.deepEqual([w.mapping("hb").state, w.item("plan"), ours(w)], ["connected", undefined, []]);
  });
}

test("when GitHub renamed and edited it: the rename is followed and the content is GitHub's", async () => {
  const w = world();
  await opened(w);
  w.push({ "docs/plan.md": null, "docs/roadmap.md": "# Roadmap\n" }, { renames: { "docs/plan.md": "docs/roadmap.md" } });
  w.closePull(1);
  await w.kick();
  assert.equal(w.doc("plan").fileName, "roadmap.md", "the rename is followed");
  assert.deepEqual([versions(w, "plan"), textOf(w, "plan", "v3"), w.store.get("docs/plan/versions/v3").parentVersion], [["v1", "v2", "v3"], "# Roadmap\n", "v2"]);
  agrees(w, "# Roadmap\n", "v3", "docs/roadmap.md");
  assert.deepEqual([ours(w), said(w, "plan").state, said(w, "plan").path], [[], "synced", "docs/roadmap.md"]);
});

test("stale: a version or draft made after it was last carried is never dropped; a new pull request opens", async () => {
  // A version made after the close, before any pass carried it.
  {
    const w = world();
    await opened(w);
    w.closePull(1);
    w.publish("plan", "hb", md("# Plan, third\n"));
    await w.kick();
    assert.deepEqual([w.doc("plan").currentVersion, versions(w, "plan")], ["v3", ["v1", "v2", "v3"]], "nothing of GitHub's came in over it");
    assert.deepEqual(pulls(w).map((p) => [p.number, p.state]), [[1, "closed"], [2, "open"]], "a new pull request");
    assert.deepEqual([w.item("plan").pr.number, w.item("plan").pr.carried], [2, { version: "v3" }]);
    assert.deepEqual(said(w, "plan"), { state: "conflict", reason: "changed-on-github", path: "docs/plan.md", pr: 2 });
  }
  // A draft saved after the last carry: it stays, and the new pull request carries it.
  {
    const w = world();
    await opened(w);
    w.closePull(1);
    const prefix = draft(w, "plan", "# Plan, a later draft\n");
    await w.kick();
    assert.deepEqual([versions(w, "plan"), w.doc("plan").draft?.storagePrefix, drafted(w, prefix)], [["v1", "v2"], prefix, true], "the draft is never dropped");
    assert.deepEqual(pulls(w).map((p) => [p.number, p.state]), [[1, "closed"], [2, "open"]]);
    assert.deepEqual(w.item("plan").pr.carried, { version: "v2", draft: prefix });
  }
  // Merged as it was, then a version made before any pass settled it: GitHub's copy is the carried version's bytes, so a revise onto
  // that version would change nothing; the version made since still stands, and a new pull request carries it.
  {
    const w = world();
    w.publish("plan", "hb", { title: "Plan", ...html("<p>Plan</p>") });
    await w.pass();
    w.push({ "docs/plan.html": "<p>Plan, on GitHub</p>" });
    const page = Buffer.from("<p>Plan, in Bikeshed</p>");
    w.publish("plan", "hb", { ...html(page.toString()), extra: { contentHash: listedHash([{ rel: "index.html", data: page }]), hashVersion: 2 } });
    w.clock += MIN;
    await w.pass();
    w.gh.mergePull(101, 1, { method: "merge", files: { "docs/plan.html": "<p>Plan, in Bikeshed</p>" } });
    w.publish("plan", "hb", html("<p>Plan, third</p>"));
    w.clock += MIN;
    await w.kick();
    assert.deepEqual([w.doc("plan").currentVersion, versions(w, "plan")], ["v3", ["v1", "v2", "v3"]]);
    assert.deepEqual(pulls(w).map((p) => [p.number, p.state]), [[1, "closed"], [2, "open"]], "a new pull request");
    assert.deepEqual(w.item("plan").pr.carried, { version: "v3" });
  }
  // A version GitHub refused to carry for the hour: the pull request held an older copy, so its close drops nothing either.
  {
    const w = world();
    await opened(w);
    w.publish("plan", "hb", md("# Plan, third\n"));
    let refusing = true;
    w.tap({ before: (req, path) => (refusing && req.method === "POST" && path.endsWith("/git/trees") ? { status: 422, headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "refused" }) } : undefined) });
    await w.kick();
    assert.deepEqual(w.item("plan").pr.carried, { version: "v2" }, "carried no further for the hour");
    refusing = false;
    w.closePull(1);
    w.clock += MIN;
    await w.kick();
    assert.deepEqual([w.doc("plan").currentVersion, versions(w, "plan")], ["v3", ["v1", "v2", "v3"]], "v3 stays, nothing dropped");
    assert.equal(w.item("plan").pr, undefined, "the closed one let go of");
    assert.deepEqual(said(w, "plan"), { state: "held", reason: "changed-on-github", path: "docs/plan.md" }, "and a new one waits out the hour");
  }
});

test("a draft carried after the person closed it is never dropped: the pull request is let go of, and a new one carries it", async () => {
  // The pulls step lists the pull request open; the person closes it before Bikeshed carries a draft saved since onto its branch.
  const w = world();
  await opened(w, { drafted: "# Plan, draft one\n" });
  const later = draft(w, "plan", "# Plan, draft two\n");
  let listed = false;
  w.tap({
    after: (req, path) => {
      if (!listed && req.method === "GET" && path === "/repositories/101/pulls") {
        listed = true;
        queueMicrotask(() => w.closePull(1));
      }
    },
  });
  await w.kick();
  w.tap({});
  assert.deepEqual([pulls(w)[0].state, w.item("plan").pr.carried.draft], ["closed", later], "carried onto a pull request already closed");
  w.clock += MIN;
  await w.kick();
  assert.deepEqual([versions(w, "plan"), w.doc("plan").draft?.storagePrefix, drafted(w, later)], [["v1", "v2"], later, true], "nothing dropped, nothing of GitHub's taken");
  assert.deepEqual(pulls(w).map((p) => [p.number, p.state]), [[1, "closed"], [2, "open"]]);
  assert.deepEqual(w.item("plan").pr.carried, { version: "v2", draft: later });
});

test("a compare GitHub refuses for good never settles a pull request Bikeshed may have carried past its close: it lets go (call 6)", async () => {
  // As above, but GitHub can't say whether Bikeshed's commit is past the head it closed at (a 404 for good): that is no "behind",
  // so nothing settles, the draft stays, and a new pull request carries it.
  const w = world();
  await opened(w, { drafted: "# Plan, draft one\n" });
  const later = draft(w, "plan", "# Plan, draft two\n");
  let listed = false;
  w.tap({
    after: (req, path) => {
      if (!listed && req.method === "GET" && path === "/repositories/101/pulls") {
        listed = true;
        queueMicrotask(() => w.closePull(1));
      }
    },
  });
  await w.kick();
  let compares = 0;
  w.tap({
    before: (req, path) => {
      if (req.method !== "GET" || !path.includes("/compare/")) return undefined;
      compares += 1;
      return { status: 404, headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "Not Found" }) };
    },
  });
  w.clock += MIN;
  await w.kick();
  w.clock += MIN;
  await w.kick();
  assert.ok(compares > 0, "the settle asked GitHub");
  assert.deepEqual([versions(w, "plan"), w.doc("plan").draft?.storagePrefix, drafted(w, later)], [["v1", "v2"], later, true], "nothing dropped, nothing of GitHub's taken");
  assert.deepEqual(pulls(w).map((p) => [p.number, p.state]), [[1, "closed"], [2, "open"]]);
  assert.deepEqual(w.item("plan").pr.carried, { version: "v2", draft: later });
});

test("a merged pull request carried past its merge, or that GitHub can't place, keeps what the merge left as its record's GitHub side", async () => {
  // Its pull request carries Bikeshed's rename to roadmap.md; the person merges it, deleting plan.md, right after the pulls step lists
  // it open, so v3 is carried onto a branch already merged. Nothing settles, as before, but what the merge left is the record's GitHub
  // place, never a file in the document's way: changed on both sides, a new pull request carries v3, and merged, GitHub has the
  // document once. The same when GitHub can't say for good whether v3 was in what it merged.
  for (const variant of ["carried past", "unknown for good"]) {
    const w = world();
    await renamedInBikeshed(w);
    w.publish("plan", "hb", md("# Roadmap, third\n"));
    let listed = false;
    w.tap({
      after: (req, path) => {
        if (!listed && req.method === "GET" && path === "/repositories/101/pulls") {
          listed = true;
          queueMicrotask(() => w.gh.mergePull(101, 1, { method: "merge", files: { "docs/plan.md": null } }));
        }
      },
    });
    await w.kick();
    assert.deepEqual([pulls(w)[0].state, w.item("plan").pr.carried, w.files()["docs/roadmap.md"]], ["closed", { version: "v3" }, "# Roadmap\n"], `${variant}: v3 carried past the merge`);
    const notFound = { status: 404, headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "Not Found" }) };
    w.tap(variant === "unknown for good" ? { before: (req, path) => (req.method === "GET" && path.includes("/compare/") ? notFound : undefined) } : {});
    for (let i = 0; i < 2; i++) {
      w.clock += 3 * MIN;
      await w.kick();
      assert.deepEqual([said(w, "plan").state, said(w, "plan").reason, said(w, "plan").pr], ["conflict", "changed-on-github", 2], `${variant}, pass ${i + 1}: never held taken-on-github by its own copy`);
      const rec = w.item("plan");
      assert.deepEqual([rec.path, rec.moved, rec.version, rec.pr.carried], ["docs/plan.md", "docs/roadmap.md", "v1", { version: "v3" }], "its record keeps the merge's place as GitHub's");
      assert.deepEqual([pulls(w).map((p) => p.state), docIds(w), versions(w, "plan")], [["closed", "open"], ["plan"], ["v1", "v2", "v3"]], "a new pull request, nothing dropped");
    }
    w.tap({});
    // #2 starts from the commit its record agrees, where roadmap.md was none, when GitHub could say that commit is behind the head:
    // both sides added roadmap.md, which the person resolves. Otherwise it starts from the head, and merges as it stands.
    w.mergePull(2, { method: "merge", ...(variant === "carried past" ? { files: { "docs/roadmap.md": "# Roadmap, third\n" } } : {}) });
    await settles(w, 2);
    assert.deepEqual([said(w, "plan").state, w.item("plan").path, versions(w, "plan"), docIds(w)], ["synced", "docs/roadmap.md", ["v1", "v2", "v3"], ["plan"]], `${variant}: settled`);
    assert.deepEqual(Object.entries(w.files()).filter(([p]) => p.startsWith("docs/")), [["docs/roadmap.md", "# Roadmap, third\n"]], `${variant}: once, where Bikeshed has it`);
  }
});

test("a person's commit on the branch after Bikeshed's last, then a close, still settles", async () => {
  // The other way round: the head GitHub closed it at descends from Bikeshed's commit, so what Bikeshed carried was in it.
  const w = world();
  await opened(w);
  w.push({ "docs/plan.md": "# Plan, resolved\n" }, { branch: "bikeshed/plan" });
  w.closePull(1);
  await w.kick();
  assert.deepEqual([versions(w, "plan"), textOf(w, "plan", "v3")], [["v1", "v2", "v3"], GITHUB]);
  agrees(w, GITHUB, "v3");
});

test("the carried draft discarded, then the pull request merged: nothing of it is taken, and a new pull request opens", async () => {
  const w = world();
  await opened(w, { drafted: "# Plan, a discarded draft\n" });
  delete w.doc("plan").draft;
  w.gh.mergePull(101, 1, { method: "merge", files: { "docs/plan.md": "# Plan, a discarded draft\n" } });
  await w.kick();
  assert.deepEqual([versions(w, "plan"), w.doc("plan").currentVersion], [["v1", "v2"], "v2"], "the discarded draft never comes back as a version");
  assert.deepEqual(pulls(w).map((p) => [p.number, p.state]), [[1, "closed"], [2, "open"]]);
  assert.deepEqual(w.item("plan").pr.carried, { version: "v2" });
});

test("a deduplicated settle that let go of its draft and stopped before its record agreed still comes to agree", async () => {
  // As a pass that died between the revise and the record leaves it: the pull request seen closed, its draft gone, GitHub's copy the
  // version it carried.
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...html("<p>Plan</p>") });
  await w.pass();
  w.push({ "docs/plan.html": "<p>Plan, on GitHub</p>" });
  const page = Buffer.from("<p>Plan, in Bikeshed</p>");
  w.publish("plan", "hb", { ...html(page.toString()), extra: { contentHash: listedHash([{ rel: "index.html", data: page }]), hashVersion: 2 } });
  const prefix = `docs/plan/drafts/${randomBytes(8).toString("hex")}`;
  w.bucket.objects.set(`${prefix}/index.html`, Buffer.from("<p>Plan, a draft</p>"));
  w.doc("plan").draft = { baseVersion: "v2", storagePrefix: prefix, entry: "index.html", bytes: 20, updatedByEmail: "ana@example.com" };
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(w.item("plan").pr.carried, { version: "v2", draft: prefix });
  w.push({ "docs/plan.html": "<p>Plan, in Bikeshed</p>" });
  w.closePull(1);
  const pr = w.item("plan").pr;
  w.item("plan").pr = { ...pr, closed: { merged: false, at: Date.parse(pulls(w)[0].closedAt), bot: false } };
  delete w.doc("plan").draft;
  w.clock += MIN;
  await w.kick();
  assert.deepEqual([versions(w, "plan"), w.doc("plan").draft], [["v1", "v2"], undefined]);
  agrees(w, "<p>Plan, in Bikeshed</p>", "v2", "docs/plan.html");
  assert.deepEqual([ours(w), pulls(w).length, said(w, "plan").state], [[], 1, "synced"], "let go of, and no new pull request: both sides agree");
});

test("a bot's close opens a new pull request and changes nothing in Bikeshed", async () => {
  const w = world();
  const { prefix } = await opened(w, { drafted: "# Plan, a draft\n" });
  // The webhook keeps who closed it, at the time GitHub says it closed.
  w.closePull(1, { login: "stale[bot]", bot: true });
  await w.kick();
  assert.deepEqual([versions(w, "plan"), w.doc("plan").draft?.storagePrefix, drafted(w, prefix)], [["v1", "v2"], prefix, true], "nothing changed in Bikeshed");
  assert.deepEqual(pulls(w).map((p) => [p.number, p.state]), [[1, "closed"], [2, "open"]]);
  assert.deepEqual([w.item("plan").pr.number, w.item("plan").pr.carried], [2, { version: "v2", draft: prefix }]);
  assert.deepEqual(said(w, "plan"), { state: "conflict", reason: "changed-on-github", path: "docs/plan.md", pr: 2 });
});

test("a bot's close whose webhook comes after the pulls step saw it changes nothing in Bikeshed", async () => {
  // The pulls step reads it closed before the delivery: no closer yet, so it marks it. The webhook then keeps the bot as its closer
  // while the next loop has begun, after that loop read the connection: ingest, asking afresh, lets it go instead of settling.
  const w = world();
  const { prefix } = await opened(w, { drafted: "# Plan, a draft\n" });
  w.closePull(1, { delivered: false });
  let marked = false;
  let delivered = false;
  w.tap({
    after: (req, path) => {
      if (req.method !== "GET") return;
      if (path === "/repositories/101/pulls/1") marked = true;
      else if (marked && !delivered && path === "/repositories/101/branches/main") {
        delivered = true;
        w.conn().closers = { 1: { login: "stale[bot]", bot: true, at: Date.parse(pulls(w)[0].closedAt) } };
      }
    },
  });
  await w.kick();
  w.tap({});
  assert.equal(delivered, true);
  assert.deepEqual([versions(w, "plan"), w.doc("plan").draft?.storagePrefix, drafted(w, prefix)], [["v1", "v2"], prefix, true], "nothing changed in Bikeshed");
  assert.deepEqual(pulls(w).map((p) => [p.number, p.state]), [[1, "closed"], [2, "open"]]);
});

test("a missed webhook reads the close as a person's", async () => {
  // No closer kept at all, and one kept for an earlier close of the same pull request, a bot's: each is a person's close now.
  for (const kept of [undefined, (closedAt) => ({ 1: { login: "stale[bot]", bot: true, at: closedAt - 60_000 } })]) {
    const w = world();
    await opened(w);
    w.closePull(1, { delivered: false });
    if (kept) w.conn().closers = kept(Date.parse(pulls(w)[0].closedAt));
    // While its webhook may still be on its way, nothing settles: a bot may have closed it.
    await w.kick();
    assert.deepEqual([versions(w, "plan"), w.item("plan").pr.closed?.merged, ours(w)], [["v1", "v2"], false, ["bikeshed/plan"]]);
    w.clock += 3 * MIN;
    await w.kick();
    assert.deepEqual([versions(w, "plan"), textOf(w, "plan", "v3")], [["v1", "v2", "v3"], GITHUB]);
    agrees(w, GITHUB, "v3");
    assert.equal(pulls(w).length, 1, "no new pull request");
  }
});

test("the branch deleted with the pull request open reads as a person's close", async () => {
  const w = world();
  await opened(w);
  // GitHub closes a pull request whose head branch goes; with no closer kept for it once its webhook could have come, a person's.
  w.gh.deleteBranch(101, "bikeshed/plan");
  assert.equal(pulls(w)[0].state, "closed");
  w.clock += 3 * MIN;
  await w.kick();
  assert.deepEqual([versions(w, "plan"), textOf(w, "plan", "v3")], [["v1", "v2", "v3"], GITHUB]);
  agrees(w, GITHUB, "v3");
  assert.deepEqual([ours(w), pulls(w).length], [[], 1]);
});

test("a pending suggestion holds the settle as suggestion; it settles once that is answered", async () => {
  const w = world();
  await opened(w);
  w.store.set("docs/plan/versions/v2/annotations/s1", { resolved: false, suggestion: { state: "pending" }, anchor: { exact: "Plan" } });
  w.closePull(1);
  await w.kick();
  assert.deepEqual(said(w, "plan"), { state: "held", reason: "suggestion", path: "docs/plan.md" });
  assert.deepEqual([versions(w, "plan"), w.item("plan").pr.closed.merged, ours(w)], [["v1", "v2"], false, ["bikeshed/plan"]], "nothing settled yet");
  Object.assign(w.store.get("docs/plan/versions/v2/annotations/s1"), { resolved: true, suggestion: { state: "rejected" } });
  w.clock += MIN;
  await w.kick();
  assert.deepEqual([versions(w, "plan"), textOf(w, "plan", "v3")], [["v1", "v2", "v3"], GITHUB]);
  agrees(w, GITHUB, "v3");
  assert.deepEqual(ours(w), []);
});

test("reopened before the settle ran: nothing settles", async () => {
  const w = world();
  await opened(w);
  w.closePull(1);
  // The pulls step sees it closed and marks it; before the next loop settles it, the person reopens it.
  let seen = false;
  w.tap({
    after: (req, path) => {
      if (!seen && req.method === "GET" && path.endsWith("/pulls/1")) {
        seen = true;
        queueMicrotask(() => w.gh.reopenPull(101, 1));
      }
    },
  });
  await w.kick();
  assert.equal(seen, true);
  assert.deepEqual([versions(w, "plan"), pulls(w)[0].state, ours(w)], [["v1", "v2"], "open", ["bikeshed/plan"]]);
  const pr = w.item("plan").pr;
  assert.deepEqual([pr.number, pr.closed, pr.closing], [1, undefined, undefined], "open again");
  assert.deepEqual(said(w, "plan"), { state: "conflict", reason: "changed-on-github", path: "docs/plan.md", pr: 1 });
});

test("seen closed in its grace, then reopened and merged before a pass saw it open: weighed as the merge it is, its branch deleted at the head GitHub merged, and what it left the record's (seeds 98000315, 98000695; ruling 5a-R56)", async () => {
  // A bot's close whose webhook is missed, marked closed unmerged by the pulls step while its grace runs; then a person reopens it and
  // merges it, a commit of theirs on the branch's head.
  const closedThenMerged = async (w) => {
    w.push({ "docs/plan.md": "# Plan, theirs on the branch\n" }, { branch: "bikeshed/plan" });
    const theirs = w.gh.state.branches[101]["bikeshed/plan"].sha;
    w.closePull(1, { login: "stale[bot]", bot: true, delivered: false });
    await w.kick();
    assert.deepEqual([w.item("plan").pr.closed?.merged, said(w, "plan").state], [false, "conflict"], "in its grace, marked closed");
    w.gh.reopenPull(101, 1);
    w.mergePull(1, { method: "merge", files: { "docs/plan.md": "# Plan, theirs on the branch\n" } });
    assert.equal(pulls(w)[0].sha, theirs, "GitHub merged their head");
    w.clock += MIN;
    return theirs;
  };
  // Bikeshed's side as it carried it: the merge settles, and its branch goes at the head GitHub merged.
  {
    const w = world();
    await opened(w);
    await closedThenMerged(w);
    await w.kick();
    assert.deepEqual([versions(w, "plan"), textOf(w, "plan", "v3")], [["v1", "v2", "v3"], "# Plan, theirs on the branch\n"]);
    agrees(w, "# Plan, theirs on the branch\n", "v3");
    assert.deepEqual([ours(w), pulls(w).length], [[], 1], "the branch deleted, no new pull request");
  }
  // Moved in Bikeshed into Guides while it was open, which it carried; a version after the merge lets it go as stale. What the merge
  // left where GitHub has it is the record's GitHub side, never a copy no record names, and its branch still goes at the merged head.
  {
    const w = world();
    await opened(w);
    w.doc("plan").folderId = "guides";
    await w.kick();
    assert.deepEqual(Object.keys(w.item("plan").pr.paths), ["docs/Guides/plan.md"], "the move carried");
    w.push({ "docs/Guides/plan.md": "# Plan, theirs on the branch\n" }, { branch: "bikeshed/plan" });
    w.closePull(1, { login: "stale[bot]", bot: true, delivered: false });
    w.clock += MIN;
    await w.kick();
    assert.equal(w.item("plan").pr.closed?.merged, false, "in its grace, marked closed");
    w.gh.reopenPull(101, 1);
    w.mergePull(1, { method: "merge", files: { "docs/plan.md": null } });
    w.publish("plan", "hb", md("# Plan, third\n"));
    w.doc("plan").folderId = "guides";
    w.clock += MIN;
    await w.kick();
    assert.deepEqual([w.files()["docs/plan.md"], w.files()["docs/Guides/plan.md"]], [undefined, "# Plan, theirs on the branch\n"], "GitHub has it once, where the merge put it");
    const rec = w.item("plan");
    assert.deepEqual([rec.path, rec.moved, rec.version], ["docs/plan.md", "docs/Guides/plan.md", "v1"], "its record keeps the merge's place as GitHub's");
    assert.deepEqual([said(w, "plan").state, said(w, "plan").reason, said(w, "plan").pr], ["conflict", "changed-on-github", 2], "a new pull request carries the version");
    assert.deepEqual([ours(w), pulls(w)[1].head, w.gh.state.branches[101]["bikeshed/plan"].sha === pulls(w)[0].sha], [["bikeshed/plan"], "bikeshed/plan", false], "the merged branch deleted, its name the new pull request's");
    assert.deepEqual([versions(w, "plan"), docIds(w)], [["v1", "v2", "v3"], ["plan"]], "nothing dropped, and no second document");
  }
});

/** A document never sent whose exact path GitHub has: pull request #1 of kind taken, carrying its copy. */
async function taken(w) {
  w.push({ "docs/plan.md": GITHUB });
  w.publish("plan", "hb", { title: "Plan", ...md(BIKESHED) });
  await w.pass();
  assert.deepEqual([w.item("plan").pr.kind, w.item("plan").pr.number, said(w, "plan").reason], ["taken", 1, "taken-on-github"]);
  w.clock += MIN;
}

test("taken, closed: GitHub's file becomes the document's next version", async () => {
  const w = world();
  await taken(w);
  w.closePull(1);
  await w.kick();
  assert.deepEqual([versions(w, "plan"), textOf(w, "plan", "v2"), w.store.get("docs/plan/versions/v2").parentVersion], [["v1", "v2"], GITHUB, "v1"]);
  agrees(w, GITHUB, "v2");
  assert.deepEqual([ours(w), said(w, "plan").state, w.files()["docs/plan.md"]], [[], "synced", GITHUB]);
});

test("taken, closed after the file was renamed away: the document is sent as new", async () => {
  const w = world();
  await taken(w);
  w.push({ "docs/plan.md": null, "docs/plan-github.md": GITHUB }, { renames: { "docs/plan.md": "docs/plan-github.md" } });
  w.closePull(1);
  await w.kick();
  assert.deepEqual(versions(w, "plan"), ["v1"], "the document keeps its own copy");
  assert.equal(w.files()["docs/plan.md"], BIKESHED, "sent as new, at its path");
  assert.deepEqual([w.item("plan").paths, w.item("plan").version, w.item("plan").pr], [{ "docs/plan.md": gitSha(BIKESHED) }, "v1", undefined]);
  assert.deepEqual([ours(w), said(w, "plan").state], [[], "synced"]);
  // GitHub's renamed file is a document of its own.
  const twin = [...w.store.keys()].filter((k) => /^docs\/[^/]+$/.test(k) && k !== "docs/plan").map((k) => w.store.get(k));
  assert.deepEqual(twin.map((d) => d.fileName), ["plan-github.md"]);
});

test("taken, merged: the record agrees the head", async () => {
  const w = world();
  await taken(w);
  w.gh.mergePull(101, 1, { method: "squash" });
  assert.equal(w.files()["docs/plan.md"], BIKESHED);
  await w.kick();
  assert.deepEqual(versions(w, "plan"), ["v1"], "no new version");
  agrees(w, BIKESHED, "v1");
  assert.deepEqual([ours(w), said(w, "plan").state], [[], "synced"]);
});

for (const withDraft of [false, true]) {
  test(`a taken pull request whose document was renamed in Bikeshed while it was open settles at its new name when merged${withDraft ? ", the draft it carried dropped" : ""}`, async () => {
    // A record of the pull request's alone names no file, and its `path` is where the document was when the pull request opened: the
    // shape is read from what the pull request carried where the document is now, so a page renamed since still settles as a page.
    const w = world();
    w.push({ "docs/plan.md": GITHUB });
    w.publish("plan", "hb", { title: "Plan", ...md(BIKESHED) });
    await w.pass();
    assert.equal(w.item("plan").pr.kind, "taken");
    w.clock += MIN;
    w.doc("plan").fileName = "roadmap.md";
    const prefix = withDraft ? draft(w, "plan", "# Plan, a draft\n") : undefined;
    await w.kick();
    assert.deepEqual(Object.keys(w.item("plan").pr.paths), ["docs/roadmap.md"], "carried at its new name");
    w.clock += MIN;
    w.gh.mergePull(101, 1, { method: "squash" });
    await w.kick();
    w.clock += MIN;
    await w.kick();
    assert.deepEqual(versions(w, "plan"), withDraft ? ["v1", "v2"] : ["v1"], "the merged copy is the next version, none when it is the same");
    if (withDraft) assert.deepEqual([textOf(w, "plan", "v2"), w.doc("plan").draft, drafted(w, prefix)], ["# Plan, a draft\n", undefined, false]);
    const rec = w.item("plan");
    assert.deepEqual([w.doc("plan").sync.state, rec.path, Object.keys(rec.paths), rec.version, rec.pr], ["synced", "docs/roadmap.md", ["docs/roadmap.md"], withDraft ? "v2" : "v1", undefined]);
  });
}

test("a taken pull request whose document was renamed in Bikeshed while it was open settles when merged, though .bikeshedignore now leaves the name it opened at alone: never a conflict with no pull request open (ruling 5a-R42)", async () => {
  // Seed 93001495 of the fuzz, made small: the record of the pull request's alone keeps the path it opened at, which names no file
  // of the document; read as where the line leaves it alone, the record was planned nothing, so the merge was never settled. The
  // draft it carries makes the merged copy differ from the version, so nothing else agrees it either.
  const w = world();
  w.push({ "docs/plan.md": GITHUB });
  w.publish("plan", "hb", { title: "Plan", ...md(BIKESHED) });
  await w.pass();
  assert.equal(w.item("plan").pr.kind, "taken");
  w.clock += MIN;
  w.doc("plan").fileName = "roadmap.md";
  const prefix = draft(w, "plan", "# Plan, a draft\n");
  await w.kick();
  assert.deepEqual([Object.keys(w.item("plan").pr.paths), w.item("plan").path], [["docs/roadmap.md"], "docs/plan.md"], "carried at its new name, the record where it opened");
  w.clock += MIN;
  w.push({ ".bikeshedignore": "/docs/plan.md\n" });
  w.gh.mergePull(101, 1, { method: "squash" });
  await w.kick();
  w.clock += MIN;
  await w.kick();
  const rec = w.item("plan");
  assert.deepEqual([w.doc("plan").sync.state, w.doc("plan").sync.pr, rec.path, Object.keys(rec.paths), rec.version, rec.pr], ["synced", undefined, "docs/roadmap.md", ["docs/roadmap.md"], "v2", undefined]);
  assert.deepEqual([textOf(w, "plan", "v2"), w.doc("plan").draft, drafted(w, prefix)], ["# Plan, a draft\n", undefined, false], "the merged copy is the next version, the draft it carried dropped");
  assert.deepEqual(ours(w), [], "its branch deleted");
});

test("a taken pull request for a directory whose document became one file while it was open, a draft carried, settles when merged: the draft's copy the next version, the draft dropped", async () => {
  // The shape a pull request's record is settled by is where its document is now, read from what it carried: a page by then.
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0xff, 0xfe]);
  const w = world();
  w.publish("guide", "hb", { title: "Guide", files: { "index.md": "# Guide\n", "index.html": "<p>Guide</p>", "shot.png": PNG }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  w.push({ "docs/guide/index.md": "# Guide\n", "docs/guide/shot.png": PNG, "docs/guide/more.png": Buffer.concat([PNG, Buffer.from([2])]) });
  await w.pass();
  assert.equal(w.item("guide").pr.kind, "taken");
  w.clock += MIN;
  w.publish("guide", "hb", md("# Guide, one file\n"));
  const prefix = draft(w, "guide", "# Guide, a draft\n");
  await w.kick();
  assert.deepEqual(Object.keys(w.item("guide").pr.paths), ["docs/guide.md"], "carried as one file now");
  w.clock += MIN;
  w.gh.mergePull(101, 1, { method: "squash" });
  await w.kick();
  w.clock += MIN;
  await w.kick();
  assert.deepEqual(versions(w, "guide"), ["v1", "v2", "v3"]);
  assert.deepEqual([textOf(w, "guide", "v3"), w.doc("guide").draft, drafted(w, prefix)], ["# Guide, a draft\n", undefined, false]);
  const rec = w.item("guide");
  assert.deepEqual([w.doc("guide").sync.state, rec.path, Object.keys(rec.paths), rec.version, rec.pr], ["synced", "docs/guide.md", ["docs/guide.md"], "v3", undefined]);
});

// --- A taken pull request carried after a rename or a change of shape ------------------------------------------------

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0xff, 0xfe]);
/** GitHub's own files: the plan, or the guide's directory with a file more than the document's, as they were before any pull request. */
const THEIRS = {
  plan: { "docs/plan.md": GITHUB },
  guide: { "docs/guide/index.md": "# Guide\n", "docs/guide/shot.png": PNG, "docs/guide/more.png": Buffer.concat([PNG, Buffer.from([2])]) },
};
/** Each way a never-sent document moves or changes shape while its taken pull request is open, with the paths its copy then has. */
const MOVES = [
  ["renamed", "plan", (w) => (w.doc("plan").fileName = "roadmap.md"), ["docs/roadmap.md"]],
  ["made a bundle", "plan", (w) => w.publish("plan", "hb", { files: { "index.md": "# Plan, a bundle\n", "index.html": "<p>Plan</p>", "shot.png": PNG }, format: "markdown", entry: "index.html", sourceEntry: "index.md" }), ["docs/plan/index.md", "docs/plan/shot.png"]],
  ["a bundle made one file", "guide", (w) => w.publish("guide", "hb", md("# Guide, one file\n")), ["docs/guide.md"]],
  ["a bundle renamed", "guide", (w) => (w.doc("guide").fileName = "manual.md"), ["docs/manual/index.md", "docs/manual/shot.png"]],
];
/** The document, never sent, where GitHub has its own file or directory: taken pull request #1 open; then `move` while it is. */
async function takenThenMoved(w, id, move) {
  if (id === "plan") w.publish("plan", "hb", { title: "Plan", ...md(BIKESHED) });
  else w.publish("guide", "hb", { title: "Guide", files: { "index.md": "# Guide\n", "index.html": "<p>Guide</p>", "shot.png": PNG }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  w.push(THEIRS[id]);
  await w.pass();
  assert.deepEqual([w.item(id).pr.kind, w.item(id).pr.number], ["taken", 1]);
  w.clock += MIN;
  move(w);
  await w.kick();
  w.clock += MIN;
  await w.kick();
}
/** What a tree holds at each of `files`' paths, path to git SHA, the branch's head by default. */
const holds = (w, files, tree = w.head().tree) => {
  const at = new Map(w.gh.state.trees[`101:${tree}`].tree.map((e) => [e.path, e.sha]));
  return Object.fromEntries(Object.keys(files).map((p) => [p, at.get(p)]));
};
/** `files` as GitHub names them, path to git SHA. */
const named = (files) => Object.fromEntries(Object.entries(files).map(([p, b]) => [p, gitSha(b)]));

for (const [label, id, move, mine] of MOVES) {
  test(`a taken pull request carried after its document was ${label} in Bikeshed puts GitHub's original back as it was, never deletes it: merged, GitHub's files stay, and the document is its copy where it is now (call 5)`, async () => {
    const w = world();
    await takenThenMoved(w, id, move);
    assert.deepEqual(Object.keys(w.item(id).pr.paths).sort(), mine, "carried where it is now");
    assert.deepEqual(holds(w, THEIRS[id], w.gh.state.branches[101][w.item(id).pr.branch].tree), named(THEIRS[id]), "the branch has GitHub's files as they were");
    w.gh.mergePull(101, 1, { method: "squash" });
    await w.kick();
    w.clock += MIN;
    await w.kick();
    assert.deepEqual(holds(w, THEIRS[id]), named(THEIRS[id]), "every file GitHub had is still there, as it was");
    assert.deepEqual(Object.keys(w.files()).filter((p) => mine.includes(p)).sort(), mine, "and the document's copy beside them");
    assert.deepEqual([said(w, id).state, Object.keys(w.item(id).paths).sort(), w.item(id).pr], ["synced", mine, undefined]);
    assert.deepEqual([...w.store.keys()].filter((k) => /^docs\/[^/]+$/.test(k)).filter((k) => w.store.get(k).trashed !== undefined), [], "nothing in the Trash");
  });
}

test("a taken pull request whose document gives up a file where it still is deletes it there, as the pull request takes that directory: merged, the directory is exactly its copy (call 5)", async () => {
  // Only a path given up elsewhere goes back to GitHub's start: in the directory the pull request still takes, shot.png goes, as
  // more.png went when it opened.
  const w = world();
  const other = Buffer.concat([PNG, Buffer.from([7])]);
  await takenThenMoved(w, "guide", (x) => x.publish("guide", "hb", { files: { "index.md": "# Guide\n", "index.html": "<p>Guide</p>", "other.png": other }, format: "markdown", entry: "index.html", sourceEntry: "index.md" }));
  const head = w.gh.state.branches[101][w.item("guide").pr.branch].tree;
  const mine = { "docs/guide/index.md": "# Guide\n", "docs/guide/other.png": other };
  assert.deepEqual(holds(w, { ...THEIRS.guide, ...mine }, head), { ...named(mine), "docs/guide/shot.png": undefined, "docs/guide/more.png": undefined }, "the branch's directory is its copy alone");
  w.gh.mergePull(101, 1, { method: "squash" });
  await w.kick();
  w.clock += MIN;
  await w.kick();
  assert.deepEqual(Object.keys(w.files()).filter((p) => p.startsWith("docs/")).sort(), Object.keys(mine));
  assert.deepEqual([said(w, "guide").state, Object.keys(w.item("guide").paths).sort(), w.item("guide").pr], ["synced", Object.keys(mine), undefined]);
});

for (const [label, id, move, mine] of MOVES) {
  test(`a taken pull request closed after its document was ${label} in Bikeshed never loses GitHub's file: it stays as it was, and the document keeps its own copy where it is now (call 6)`, async () => {
    const w = world();
    await takenThenMoved(w, id, move);
    w.closePull(1);
    await w.kick();
    w.clock += MIN;
    await w.kick();
    assert.deepEqual(holds(w, THEIRS[id]), named(THEIRS[id]), "every file GitHub had is still there, as it was");
    assert.deepEqual([said(w, id).state, Object.keys(w.item(id).paths).sort(), w.item(id).pr], ["synced", mine, undefined]);
    assert.deepEqual([...w.store.keys()].filter((k) => /^docs\/[^/]+$/.test(k)).filter((k) => w.store.get(k).trashed !== undefined), [], "nothing in the Trash");
  });
}

for (const end of ["merged", "closed"]) {
  test(`a page GitHub adds inside a never-sent document's directory while its taken pull request is open is never absorbed by the settle, ${end}: the pull request is let go of, and the page waits as arrivals decide (ruling 5a-R36)`, async () => {
    // GitHub's directory had index.md, shot.png and more.png when the pull request opened: those are the document's, what its pull
    // request carries and what it started from. notes.md, pushed after, is neither: the settle never makes it the document's, and the
    // document is weighed again as one never sent, beside a folder of pages (ruling 5a-R36).
    const w = world();
    w.publish("guide", "hb", { title: "Guide", files: { "index.md": "# Guide\n", "index.html": "<p>Guide</p>", "shot.png": PNG }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
    w.push(THEIRS.guide);
    await w.pass();
    assert.deepEqual([w.item("guide").pr.kind, w.item("guide").pr.number], ["taken", 1]);
    w.clock += MIN;
    w.push({ "docs/guide/notes.md": "# Notes\n" });
    await w.kick();
    if (end === "merged") w.gh.mergePull(101, 1, { method: "merge" });
    else w.closePull(1);
    for (let i = 0; i < 3; i++) {
      w.clock += 3 * MIN;
      await w.kick();
    }
    assert.deepEqual(versions(w, "guide"), ["v1"], "nothing of GitHub's taken into it");
    assert.deepEqual([said(w, "guide").state, said(w, "guide").reason, w.doc("guide").sync.detail, w.item("guide")?.pr], ["held", "taken-on-github", ["docs/guide/notes.md"], undefined], "it waits, naming the page, its pull request let go of");
    assert.deepEqual([pulls(w).map((p) => p.state), ours(w)], [["closed"], []], "no new pull request while the page is there, and its branch gone");
    assert.equal(w.files()["docs/guide/notes.md"], "# Notes\n", "the page stays GitHub's");
    assert.deepEqual((w.mapping("hb").attention ?? []).filter((a) => a.docId === undefined).map((a) => [a.state, a.reason, a.path]), [["refused", "taken-in-bikeshed", "docs/guide"]], "and waits as arrivals decide");
    // Moved out of the directory, the page comes in as its own document, and the document is weighed as it would be with no page there.
    w.push({ "docs/guide/notes.md": null, "docs/notes.md": "# Notes\n" }, { renames: { "docs/guide/notes.md": "docs/notes.md" } });
    for (let i = 0; i < 2; i++) {
      w.clock += MIN;
      await w.kick();
    }
    const notes = [...w.store.keys()].filter((k) => /^docs\/[^/]+$/.test(k) && w.store.get(k).fileName === "notes.md");
    assert.equal(notes.length, 1, "the page is a document of its own");
    assert.deepEqual(versions(w, "guide"), ["v1"]);
    if (end === "merged") assert.deepEqual([said(w, "guide").state, Object.keys(w.item("guide").paths).sort()], ["synced", ["docs/guide/index.md", "docs/guide/shot.png"]], "merged, its copy is GitHub's already: adopted");
    else assert.deepEqual([said(w, "guide").state, said(w, "guide").reason, pulls(w).length], ["conflict", "taken-on-github", 2], "closed, GitHub's more.png still differs: a pull request of its own again");
  });
}

test("a picture GitHub adds inside a never-sent document's directory while its taken pull request is open is never taken by the settle either: the settle takes only the document's own files, and a pull request of its own carries the difference (call 6)", async () => {
  const w = world();
  w.publish("guide", "hb", { title: "Guide", files: { "index.md": "# Guide\n", "index.html": "<p>Guide</p>", "shot.png": PNG }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  w.push(THEIRS.guide);
  await w.pass();
  w.clock += MIN;
  const extra = Buffer.concat([PNG, Buffer.from([9])]);
  w.push({ "docs/guide/extra.png": extra });
  await w.kick();
  w.closePull(1);
  for (let i = 0; i < 3; i++) {
    w.clock += 3 * MIN;
    await w.kick();
  }
  assert.deepEqual(versions(w, "guide"), ["v1"], "nothing of GitHub's taken into it");
  assert.deepEqual([pulls(w).map((p) => [p.number, p.state]), said(w, "guide").state, said(w, "guide").reason], [[[1, "closed"], [2, "open"]], "conflict", "taken-on-github"], "let go of, and a pull request of its own carries the difference");
  assert.deepEqual(holds(w, { ...THEIRS.guide, "docs/guide/extra.png": extra }), named({ ...THEIRS.guide, "docs/guide/extra.png": extra }), "GitHub's files as they were");
});

for (const [label, add] of [["a picture", { "docs/guide/diagram.png": Buffer.concat([PNG, Buffer.from([5])]) }], ["a page", { "docs/guide/AGENTS.md": "# Agents\n" }]]) {
  test(`${label} a person adds on a taken pull request's own branch and merges is the document's: what they merge becomes the next version, no pull request after (ruling 5a-R42)`, async () => {
    // The head GitHub merged holds it: it came in through the pull request, never pushed beside it, so the settle takes it.
    const w = world();
    w.publish("guide", "hb", { title: "Guide", files: { "index.md": "# Guide\n", "index.html": "<p>Guide</p>", "shot.png": PNG }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
    w.push(THEIRS.guide);
    await w.pass();
    w.clock += MIN;
    w.push(add, { branch: w.item("guide").pr.branch });
    w.gh.mergePull(101, 1, { method: "merge" });
    for (let i = 0; i < 3; i++) {
      w.clock += 3 * MIN;
      await w.kick();
    }
    const [path] = Object.keys(add);
    assert.deepEqual([said(w, "guide").state, versions(w, "guide")], ["synced", ["v1", "v2"]]);
    assert.deepEqual(w.store.get(`docs/guide/versions/v2`).files.slice().sort(), [path.slice("docs/guide/".length), "index.html", "index.md", "shot.png"].sort(), "the merged file is in the next version");
    assert.deepEqual([pulls(w).map((p) => [p.number, p.state]), w.item("guide").pr, ours(w)], [[[1, "closed"]], undefined, []], "settled, no new pull request, and the branch deleted at the head GitHub merged, a person's commit, as GitHub's Delete branch does (ruling 5a-R56)");
    assert.deepEqual(holds(w, add), named(add), "and GitHub keeps it");
  });
}

test("a close in its grace, or a bot's, reads nothing of a taken pull request's directory: only a close that would settle asks what was there (ruling 5a-R42)", async () => {
  // GitHub's more.png is outside what the pull request carries, so a settle reads where its branch started; a close that won't
  // settle yet, or ever, never does.
  for (const bot of [false, true]) {
    const w = world();
    w.publish("guide", "hb", { title: "Guide", files: { "index.md": "# Guide\n", "index.html": "<p>Guide</p>", "shot.png": PNG }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
    w.push(THEIRS.guide);
    await w.pass();
    const base = w.item("guide").pr.base;
    w.clock += MIN;
    if (bot) w.closePull(1, { login: "tidy[bot]", bot: true });
    else w.closePull(1, { delivered: false });
    w.gh.requests.length = 0;
    await w.kick();
    assert.deepEqual(w.asked("GET", `/git/commits/${base}`), [], bot ? "a bot's close" : "in its grace");
    if (bot) continue;
    w.clock += 3 * MIN;
    await w.kick();
    assert.equal(w.asked("GET", `/git/commits/${base}`).length, 1, "past it, the settle asks once");
    assert.deepEqual([said(w, "guide").state, versions(w, "guide")], ["synced", ["v1", "v2"]], "and settles as GitHub's copy, more.png included");
  }
});

test("a close takes nothing from its pull request's branch: a page a person put there and pushed to the connected branch too is never taken by the settle (ruling 5a-R42)", async () => {
  // Only a merge brings what its head holds; a closed pull request's branch never reached the connected one, so the page there came
  // beside the pull request, and the settle lets go.
  const w = world();
  w.publish("guide", "hb", { title: "Guide", files: { "index.md": "# Guide\n", "index.html": "<p>Guide</p>", "shot.png": PNG }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  w.push(THEIRS.guide);
  await w.pass();
  w.clock += MIN;
  w.push({ "docs/guide/notes.md": "# Notes\n" }, { branch: w.item("guide").pr.branch });
  w.push({ "docs/guide/notes.md": "# Notes\n" });
  w.closePull(1);
  for (let i = 0; i < 3; i++) {
    w.clock += 3 * MIN;
    await w.kick();
  }
  assert.deepEqual([versions(w, "guide"), said(w, "guide").state, w.doc("guide").sync.detail], [["v1"], "held", ["docs/guide/notes.md"]], "nothing taken in, the page in its way");
});

/** Guide never sent, GitHub's own copy of it at its directory with more.png beside: taken pull request #1 open. */
async function guideTaken(w) {
  w.publish("guide", "hb", { title: "Guide", files: { "index.md": "# Guide\n", "index.html": "<p>Guide</p>", "shot.png": PNG }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  w.push(THEIRS.guide);
  await w.pass();
  assert.deepEqual([w.item("guide").pr.kind, w.item("guide").pr.number], ["taken", 1]);
  w.clock += MIN;
}
const settles = async (w, n = 3) => {
  for (let i = 0; i < n; i++) {
    w.clock += 3 * MIN;
    await w.kick();
  }
};

for (const shape of ["a page pushed to the connected branch", "a page GitHub renamed in"]) {
  test(`Update branch brings ${shape} into a taken pull request's branch, then a merge: the page is none of the pull request's, so nothing is taken in and nothing goes to the Trash (ruling 5a-R43)`, async () => {
    // Update branch merges the connected branch into the pull request's: its head then holds the page, but its own changes, its
    // head against where it left the connected branch, don't.
    const w = world();
    const renamed = shape.includes("renamed");
    if (renamed) {
      w.publish("y", "hb", { title: "Y", ...md("# Y\n") });
      await w.pass();
    }
    await guideTaken(w);
    const page = renamed ? "docs/guide/AGENTS.md" : "docs/guide/notes.md";
    const text = renamed ? w.files()["docs/y.md"] : "# Notes\n";
    w.push(renamed ? { "docs/y.md": null, [page]: text } : { [page]: text }, renamed ? { renames: { "docs/y.md": page } } : {});
    await w.kick();
    w.updateBranch(1);
    assert.equal(w.files(w.gh.state.branches[101]["bikeshed/guide"].tree)[page], text, "the pull request's branch holds the page");
    w.gh.mergePull(101, 1, { method: "merge" });
    await settles(w, 4);
    assert.deepEqual([said(w, "guide").state, said(w, "guide").reason, w.doc("guide").sync.detail, versions(w, "guide")], ["held", "taken-on-github", [page], ["v1"]], "Guide waits beside the page, nothing taken in");
    assert.deepEqual([pulls(w).map((p) => [p.number, p.state]), w.files()[page]], [[[1, "closed"]], text], "no pull request takes it, and GitHub keeps it");
    if (renamed) assert.deepEqual([said(w, "y").state, said(w, "y").reason, w.item("y").moved, !!w.doc("y").trashed], ["held", "move-refused-on-github", page, false], "Y waits, never the Trash");
  });
}

test("a file a person adds on a taken pull request's own branch is the pull request's, Update branch or not: merged, the document's next version holds it (ruling 5a-R43)", async () => {
  const w = world();
  await guideTaken(w);
  const diagram = Buffer.concat([PNG, Buffer.from([5])]);
  w.push({ "docs/guide/diagram.png": diagram }, { branch: w.item("guide").pr.branch });
  w.push({ "docs/elsewhere.md": "# Elsewhere\n" });
  w.updateBranch(1);
  w.gh.mergePull(101, 1, { method: "merge" });
  await settles(w);
  assert.deepEqual([said(w, "guide").state, versions(w, "guide")], ["synced", ["v1", "v2"]]);
  assert.ok(w.store.get("docs/guide/versions/v2").files.includes("diagram.png"), "the merged file is in the next version");
  assert.deepEqual(pulls(w).map((p) => [p.number, p.state]), [[1, "closed"]]);
});

for (const end of ["closed", "merged"]) {
  test(`a page GitHub renames onto a path a taken pull request carries is another record's, so the settle never takes it, ${end}: the renamed document waits, never the Trash (ruling 5a-R43)`, async () => {
    // GitHub removes its own copy, then renames Y onto index.md, which the pull request carries: Y's record keeps that place, and the
    // settle lets the pull request go instead of making Y's page the document's.
    const w = world();
    w.publish("y", "hb", { title: "Y", ...md("# Y\n") });
    await w.pass();
    const text = w.files()["docs/y.md"];
    w.publish("guide", "hb", { title: "Guide", files: { "index.md": "# Guide\n", "index.html": "<p>Guide</p>", "shot.png": PNG }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
    w.push({ "docs/guide/index.md": "# Guide, GitHub's\n", "docs/guide/shot.png": PNG });
    w.clock += MIN;
    await w.kick();
    assert.equal(w.item("guide").pr.number, 1);
    w.push({ "docs/guide/index.md": null, "docs/guide/shot.png": null });
    w.clock += MIN;
    await w.kick();
    w.push({ "docs/y.md": null, "docs/guide/index.md": text }, { renames: { "docs/y.md": "docs/guide/index.md" } });
    w.clock += MIN;
    await w.kick();
    if (end === "merged") w.gh.mergePull(101, 1, { method: "merge", files: { "docs/guide/index.md": "# Guide\n" } });
    else w.closePull(1);
    await settles(w);
    assert.deepEqual([said(w, "y").state, said(w, "y").reason, w.item("y").moved, !!w.doc("y").trashed], ["held", "move-refused-on-github", "docs/guide/index.md", false], "Y waits, never the Trash");
    assert.deepEqual([said(w, "guide").state, said(w, "guide").reason, versions(w, "guide"), Object.keys(w.item("guide")?.paths ?? {})], ["held", "taken-on-github", ["v1"], []], "Guide takes nothing in, and holds no record of it");
    assert.deepEqual(pulls(w).map((p) => [p.number, p.state]), [[1, "closed"]]);
  });
}

test("a page GitHub renames onto the exact path a one-file taken pull request carries, then a close: the document waits taken-on-github, never a new pull request each close", async () => {
  // As the directory's case above, for a document of one file: Y's record keeps docs/plan.md, the settle lets the pull request go, and
  // the send holds the document where another record claims its exact path rather than opening a pull request for it again.
  const w = world();
  w.publish("y", "hb", { title: "Y", ...md("# Y\n") });
  await w.pass();
  const text = w.files()["docs/y.md"];
  await taken(w);
  w.push({ "docs/plan.md": null });
  w.clock += MIN;
  await w.kick();
  w.push({ "docs/y.md": null, "docs/plan.md": text }, { renames: { "docs/y.md": "docs/plan.md" } });
  w.clock += MIN;
  await w.kick();
  assert.deepEqual([said(w, "y").reason, w.item("y").moved, pulls(w).map((p) => [p.number, p.state])], ["move-refused-on-github", "docs/plan.md", [[1, "open"]]], "Y waits where its record keeps it, and the pull request stays open");
  w.closePull(1);
  await settles(w);
  assert.deepEqual([said(w, "plan").state, said(w, "plan").reason, versions(w, "plan"), w.item("plan")?.pr], ["held", "taken-on-github", ["v1"], undefined], "the document waits, its copy kept, with no pull request");
  assert.deepEqual(pulls(w).map((p) => [p.number, p.state]), [[1, "closed"]], "and no new one opens");
  assert.deepEqual([said(w, "y").reason, !!w.doc("y").trashed, w.files()["docs/plan.md"]], ["move-refused-on-github", false, text], "Y's page stays where GitHub put it, Y never the Trash");
});

test("a taken pull request closed while someone edits its document, its folder renamed on GitHub since it opened, waits editing and keeps GitHub's place, pass after pass", async () => {
  // Its record names no file, so its shape is what its pull request carried, a page: read as a directory, the place GitHub has it was
  // written and let go of every other pass, and no pass was ever quiet.
  const w = world();
  w.publish("keep", "guides", { title: "Keep", ...md("# Keep\n") });
  await w.pass();
  const keep = w.files()["docs/Guides/keep.md"];
  w.publish("plan", "guides", { title: "Plan", ...md(BIKESHED) });
  w.push({ "docs/Guides/plan.md": GITHUB });
  w.clock += MIN;
  await w.kick();
  assert.deepEqual([w.item("plan").pr.kind, w.item("plan").pr.number], ["taken", 1]);
  w.push(
    { "docs/Guides/plan.md": null, "docs/Guides/keep.md": null, "docs/Handbook/plan.md": GITHUB, "docs/Handbook/keep.md": keep },
    { renames: { "docs/Guides/plan.md": "docs/Handbook/plan.md", "docs/Guides/keep.md": "docs/Handbook/keep.md" } },
  );
  w.clock += MIN;
  await w.kick();
  assert.equal(w.store.get("folders/guides").name, "Handbook", "the folder followed GitHub");
  w.rtdb = { status: { plan: { peers: { s1: { uid: "u-ana", email: "ana@example.com", mode: "edit" } } } }, editAccess: { plan: { "ana@example,com": true } } };
  w.closePull(1);
  await settles(w);
  assert.deepEqual([said(w, "plan").state, said(w, "plan").reason, w.item("plan").moved], ["held", "editing", "docs/Handbook/plan.md"]);
  const snap = () => JSON.stringify(w.item("plan"));
  const was = snap();
  for (let i = 0; i < 3; i++) {
    w.clock += 3 * MIN;
    await w.kick();
    assert.equal(snap(), was, `pass ${i + 1} leaves its record as it was`);
  }
});

test("a loose page's pull request merged as it carried it, nothing to bring, keeps on its record the picture another page writes, as a copy", async () => {
  // Two pages from GitHub show one picture, the first by path writing it and the second holding a copy. A settle with nothing to bring
  // agreed only the page, so the second's record lost the copy and its version held a file another record writes.
  const PIC = Buffer.concat([PNG, Buffer.from(" pic")]);
  const w = world();
  w.push({ "docs/one.md": "# One\n\n![one](img/pic.png)\n", "docs/two.md": "# Two\n\n![two](img/pic.png)\n", "docs/img/pic.png": PIC });
  await w.pass();
  assert.deepEqual([w.item("one").paths["docs/img/pic.png"], w.item("two").shown.copies], [gitSha(PIC), { "docs/img/pic.png": gitSha(PIC) }]);
  const mine = "# Two, in Bikeshed\n\n![two](img/pic.png)\n";
  w.publish("two", "hb", { files: { "index.md": mine, "index.html": "<p>Two</p>", "img/pic.png": PIC }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  w.push({ "docs/two.md": "# Two, on GitHub\n\n![two](img/pic.png)\n" });
  w.clock += MIN;
  await w.kick();
  assert.equal(w.item("two").pr.number, 1);
  w.gh.mergePull(101, 1, { method: "squash", files: { "docs/two.md": mine } });
  await settles(w);
  assert.deepEqual([said(w, "two").state, versions(w, "two"), w.item("two").pr], ["synced", ["v1", "v2"], undefined], "settled with no new version");
  assert.deepEqual([w.item("two").paths, w.item("two").shown.copies], [{ "docs/two.md": gitSha(mine) }, { "docs/img/pic.png": gitSha(PIC) }], "the copy kept");
  assert.deepEqual(w.item("one").paths, { "docs/one.md": w.item("one").paths["docs/one.md"], "docs/img/pic.png": gitSha(PIC) }, "the first page still writes it");
});

test("a merged taken pull request whose files GitHub won't list can't say which files it brought: let go of, nothing taken in on a guess (ruling 5a-R43)", async () => {
  // A 404, and any other refusal for good, a 403 say, which would otherwise keep it waiting, read as open, for good (ruling 6a-R9).
  for (const status of [404, 403]) {
    const w = world();
    await guideTaken(w);
    w.push({ "docs/guide/diagram.png": Buffer.concat([PNG, Buffer.from([5])]) }, { branch: w.item("guide").pr.branch });
    w.gh.mergePull(101, 1, { method: "merge" });
    w.gh.state.fail["/repositories/101/pulls/1/files"] = status;
    await settles(w);
    assert.equal(w.asked("GET", "/pulls/1/files").length > 0, true, `${status}: it asked`);
    assert.deepEqual([versions(w, "guide"), said(w, "guide").state, pulls(w).map((p) => [p.number, p.state])], [["v1"], "conflict", [[1, "closed"], [2, "open"]]], `${status}: let go of, and the difference in a pull request of its own`);
  }
  // A 401, a credential GitHub no longer takes, says nothing of the pull request: it waits, read as open, for the pass's reach to pause
  // the connection, and the merge is still answered once GitHub reads it again (ruling 6a-R15).
  const w = world();
  await guideTaken(w);
  w.push({ "docs/guide/diagram.png": Buffer.concat([PNG, Buffer.from([5])]) }, { branch: w.item("guide").pr.branch });
  w.gh.mergePull(101, 1, { method: "merge" });
  w.gh.state.fail["/repositories/101/pulls/1/files"] = 401;
  await settles(w);
  assert.equal(w.asked("GET", "/pulls/1/files").length > 0, true, "401: it asked");
  assert.deepEqual([versions(w, "guide"), said(w, "guide").state, said(w, "guide").pr, pulls(w).map((p) => [p.number, p.state])], [["v1"], "conflict", 1, [[1, "closed"]]], "401: it waits, never let go of");
  assert.deepEqual([w.item("guide").pr.closed?.merged, w.item("guide").pr.closing], [true, undefined], "401: still to settle");
  delete w.gh.state.fail["/repositories/101/pulls/1/files"];
  await settles(w);
  assert.deepEqual([w.item("guide").pr, pulls(w).length, said(w, "guide").state], [undefined, 1, "synced"], "401: settled once GitHub answers, no second pull request");
});

// --- A pull request retargeted, a merged one's branch, and who a settle names (ruling 5a-R56, 5a-R60) ------------------

/** A person retargets pull request `n` to `base` on GitHub, as Edit does beside its title. */
const retarget = (n, base) => installationApi(7, 101).patch(`/repositories/101/pulls/${n}`, { base });
/** A branch `name` made on GitHub at the connected branch's head. */
const branchAtHead = (w, name) => (w.gh.state.branches[101][name] = { ...w.gh.state.branches[101].main });

for (const end of ["merged", "closed"]) {
  test(`a pull request retargeted to another branch and ${end} there is let go of as a bot's close is: nothing dropped, nothing settles, and a new one opens while the document is still changed on both sides (ruling 5a-R56)`, async () => {
    const w = world();
    const { prefix } = await opened(w, { drafted: "# Plan, a draft\n" });
    const mainHead = w.head().sha;
    branchAtHead(w, "release");
    await retarget(1, "release");
    assert.equal(pulls(w)[0].base, "release");
    if (end === "merged") w.gh.mergePull(101, 1, { method: "merge", files: { "docs/plan.md": "# Plan, a draft\n" } });
    else w.gh.closePull(101, 1);
    // Its delivery names another branch, so no closer is kept for this connection: past the grace, it would read as a person's.
    const marked = [];
    w.tap({ before: () => void marked.push(w.item("plan")?.pr?.closed !== undefined) });
    w.clock += 3 * MIN;
    await w.kick();
    w.clock += MIN;
    await w.kick();
    w.tap({});
    assert.ok(!marked.includes(true), "never marked closed for ingest: the pulls step lets it go as soon as it sees it");
    assert.deepEqual([versions(w, "plan"), w.doc("plan").currentVersion], [["v1", "v2"], "v2"], "no version from the connected branch's copy");
    assert.deepEqual([w.doc("plan").draft?.storagePrefix, drafted(w, prefix)], [prefix, true], "the draft is kept, its bytes too");
    assert.deepEqual([w.head().sha, w.files()["docs/plan.md"]], [mainHead, GITHUB], "the connected branch as it was");
    assert.deepEqual(pulls(w).map((p) => [p.number, p.state, p.merged, p.base]), [[1, "closed", end === "merged", "release"], [2, "open", false, "main"]]);
    assert.deepEqual([w.item("plan").pr.number, w.item("plan").pr.carried], [2, { version: "v2", draft: prefix }]);
    assert.deepEqual(said(w, "plan"), { state: "conflict", reason: "changed-on-github", path: "docs/plan.md", pr: 2 });
  });
}

test("one seen closed, then reopened, retargeted and merged into another branch before ingest settles it, is let go of: ingest reads the branch it went into (ruling 5a-R56)", async () => {
  const w = world();
  const { prefix } = await opened(w, { drafted: "# Plan, a draft\n" });
  // The pulls step saw it closed by a person, for the next loop's ingest to settle.
  w.closePull(1);
  const closedAt = Date.parse(pulls(w)[0].closedAt);
  w.item("plan").pr = { ...w.item("plan").pr, closed: { merged: false, at: closedAt, bot: false } };
  // Then a person reopens it, retargets it, and merges it there.
  await installationApi(7, 101).patch("/repositories/101/pulls/1", { state: "open" });
  branchAtHead(w, "release");
  await retarget(1, "release");
  w.gh.mergePull(101, 1, { method: "merge", files: { "docs/plan.md": "# Plan, a draft\n" } });
  w.clock += 3 * MIN;
  await w.kick();
  assert.deepEqual([versions(w, "plan"), w.doc("plan").draft?.storagePrefix, drafted(w, prefix)], [["v1", "v2"], prefix, true], "nothing dropped, nothing taken");
  assert.deepEqual(pulls(w).map((p) => [p.number, p.state, p.base]), [[1, "closed", "release"], [2, "open", "main"]]);
});

for (const [method, done] of [["merge", "merged"], ["squash", "squashed"], ["rebase", "rebased"]]) {
  test(`a ${done} pull request whose head is a person's commit, Update branch's say, has its branch deleted while its head is still the one GitHub merged, as GitHub's Delete branch does (ruling 5a-R56)`, async () => {
    const w = world();
    await opened(w, { drafted: "# Plan, a draft\n" });
    w.updateBranch(1, { files: { "docs/plan.md": "# Plan, resolved on the branch\n" } });
    const merged = w.gh.state.branches[101]["bikeshed/plan"].sha;
    w.mergePull(1, { method });
    assert.equal(pulls(w)[0].sha, merged, "GitHub merged the person's head");
    w.clock += MIN;
    await w.kick();
    assert.deepEqual([versions(w, "plan"), textOf(w, "plan", "v3"), w.doc("plan").draft], [["v1", "v2", "v3"], "# Plan, resolved on the branch\n", undefined]);
    assert.deepEqual(ours(w), [], "the branch deleted");
    assert.equal(w.item("plan").pr, undefined);
  });
}

test("a merged pull request's branch a person pushed to after the merge stays: only the head GitHub merged, or Bikeshed's own, is deleted (ruling 5a-R56)", async () => {
  const w = world();
  await opened(w);
  w.updateBranch(1, { files: { "docs/plan.md": "# Plan, resolved on the branch\n" } });
  w.mergePull(1, { method: "merge" });
  // Before any pass reads the merge, a person goes on with the branch.
  w.push({ "docs/plan.md": "# Plan, more on the branch\n" }, { branch: "bikeshed/plan" });
  const theirs = w.gh.state.branches[101]["bikeshed/plan"].sha;
  w.clock += MIN;
  await w.kick();
  assert.deepEqual([versions(w, "plan"), textOf(w, "plan", "v3")], [["v1", "v2", "v3"], "# Plan, resolved on the branch\n"]);
  assert.deepEqual([ours(w), w.gh.state.branches[101]["bikeshed/plan"].sha, w.item("plan").pr], [["bikeshed/plan"], theirs, undefined], "their branch stays as they left it");
});

test("a person's close of a pull request whose head is their commit leaves the branch: only a merge deletes at the head GitHub took (ruling 5a-R56)", async () => {
  const w = world();
  await opened(w);
  w.updateBranch(1, { files: { "docs/plan.md": "# Plan, resolved on the branch\n" } });
  w.closePull(1);
  w.clock += MIN;
  await w.kick();
  assert.deepEqual([versions(w, "plan"), textOf(w, "plan", "v3")], [["v1", "v2", "v3"], GITHUB]);
  assert.deepEqual(ours(w), ["bikeshed/plan"], "a closed pull request's branch with a person's commit on top stays");
});

test("the version a settle makes names who merged or closed the pull request, by the webhook's sender, and only GitHub when no delivery named one (ruling 5a-R60)", async () => {
  const short = (w) => w.head().sha.slice(0, 7);
  // Merged: the merger, never the push the merge made.
  const m = world();
  await opened(m);
  m.mergePull(1, { files: { "docs/plan.md": "# Plan, resolved\n" }, login: "dana-k" });
  await m.kick();
  assert.equal(m.store.get("docs/plan/versions/v3").publishedBy.via, `GitHub, merged by @dana-k (${short(m)})`);
  assert.deepEqual([m.store.get("docs/plan/versions/v3").publishedBy.channel, m.store.get("docs/plan/versions/v3").publishedBy.uid], ["github", "u-ana"], "still the folder's owner, on GitHub's channel");
  // Closed by a person.
  const c = world();
  await opened(c);
  c.closePull(1, { login: "erin-k" });
  await c.kick();
  assert.equal(textOf(c, "plan", "v3"), GITHUB);
  assert.equal(c.store.get("docs/plan/versions/v3").publishedBy.via, `GitHub, closed by @erin-k (${short(c)})`);
  // No delivery: a close past its grace, and a merge, each say GitHub and the head alone.
  const n = world();
  await opened(n);
  n.closePull(1, { delivered: false });
  n.clock += 3 * MIN;
  await n.kick();
  assert.equal(n.store.get("docs/plan/versions/v3").publishedBy.via, `GitHub (${short(n)})`);
  const g = world();
  await opened(g);
  g.mergePull(1, { files: { "docs/plan.md": "# Plan, resolved\n" }, delivered: false });
  await g.kick();
  assert.equal(g.store.get("docs/plan/versions/v3").publishedBy.via, `GitHub (${short(g)})`);
  // A closer kept for an earlier close of the same number names nobody now.
  const e = world();
  await opened(e);
  e.closePull(1, { delivered: false });
  e.conn().closers = { 1: { login: "old-k", bot: false, at: Date.parse(pulls(e)[0].closedAt) - 60_000 } };
  e.clock += 3 * MIN;
  await e.kick();
  assert.equal(e.store.get("docs/plan/versions/v3").publishedBy.via, `GitHub (${short(e)})`);
});

// --- What a pull request let go of leaves on GitHub (call 6, decisions 4 and 5) ------------------------------------------------------

/** The documents Bikeshed has, by id. */
const docIds = (w) => [...w.store.keys()].filter((k) => /^docs\/[^/]+$/.test(k)).map((k) => k.slice("docs/".length)).sort();
/** What the branch holds in the mapped folder, path to text. */
const mapped = (w) => Object.fromEntries(Object.entries(w.files()).filter(([p]) => p.startsWith("docs/")));

test("a merged pull request let go of because Bikeshed changed since keeps GitHub's copy as the record's GitHub side, and the next pass opens a new pull request", async () => {
  // Never sent, its taken pull request merged; then a draft and a rename in Bikeshed before any pass settles it (seed 95000210). The
  // merged copy is the record's, agreeing nothing, so it is never written beside: changed on both sides, a new pull request carries
  // the rename and the draft, and merged, GitHub has the document once, where Bikeshed has it.
  {
    const w = world();
    await taken(w);
    w.mergePull(1, { method: "squash" });
    const prefix = draft(w, "plan", "# Plan, a later draft\n");
    w.doc("plan").fileName = "roadmap.md";
    await w.kick();
    assert.deepEqual([w.files()["docs/plan.md"], w.files()["docs/roadmap.md"]], [BIKESHED, undefined], "nothing written beside the merged copy");
    const rec = w.item("plan");
    assert.deepEqual([rec.path, rec.paths, rec.version], ["docs/plan.md", { "docs/plan.md": UNAGREED }, null], "the merged copy is its record's, agreeing nothing");
    assert.deepEqual(pulls(w).map((p) => [p.number, p.state]), [[1, "closed"], [2, "open"]], "a new pull request");
    assert.deepEqual([rec.pr.number, rec.pr.kind, rec.pr.carried, Object.keys(rec.pr.paths)], [2, "changed", { version: "v1", draft: prefix }, ["docs/roadmap.md"]]);
    assert.deepEqual([said(w, "plan").state, said(w, "plan").reason, said(w, "plan").pr], ["conflict", "changed-on-github", 2]);
    assert.deepEqual([versions(w, "plan"), drafted(w, prefix)], [["v1"], true], "nothing dropped");
    w.mergePull(2, { method: "merge" });
    w.clock += MIN;
    await w.kick();
    assert.deepEqual([w.files()["docs/plan.md"], w.files()["docs/roadmap.md"]], [undefined, "# Plan, a later draft\n"], "once, where Bikeshed has it");
    assert.deepEqual([said(w, "plan").state, w.item("plan").path, w.item("plan").pr, docIds(w)], ["synced", "docs/roadmap.md", undefined, ["plan"]]);
  }
  // Sent, moved in Bikeshed into Guides while its pull request was open, which carried the move; merged, the person deleting the page
  // where it was; then a version before any pass settles it (seed 97001836). The record keeps GitHub's place as `moved`, so the copy
  // there is never a document of its own, and a new pull request carries the version there.
  {
    const w = world();
    await opened(w);
    w.doc("plan").folderId = "guides";
    const prefix = draft(w, "plan", "# Plan, a draft in Guides\n");
    await w.kick();
    assert.deepEqual([Object.keys(w.item("plan").pr.paths), w.item("plan").pr.carried.draft], [["docs/Guides/plan.md"], prefix], "the move carried");
    w.mergePull(1, { method: "merge", files: { "docs/plan.md": null } });
    w.publish("plan", "hb", md("# Plan, third\n"));
    w.doc("plan").folderId = "guides";
    w.clock += MIN;
    await w.kick();
    assert.deepEqual([w.files()["docs/plan.md"], w.files()["docs/Guides/plan.md"]], [undefined, "# Plan, a draft in Guides\n"], "GitHub has it once, where the merge put it");
    assert.deepEqual([said(w, "plan").state, said(w, "plan").reason, said(w, "plan").pr], ["conflict", "changed-on-github", 2], "never held taken-on-github by its own copy");
    assert.deepEqual(pulls(w).map((p) => [p.number, p.state]), [[1, "closed"], [2, "open"]], "a new pull request");
    const rec = w.item("plan");
    assert.deepEqual([rec.path, rec.moved, rec.version], ["docs/plan.md", "docs/Guides/plan.md", "v1"], "its record keeps GitHub's place");
    assert.deepEqual([rec.pr.number, rec.pr.carried, Object.keys(rec.pr.paths)], [2, { version: "v3" }, ["docs/Guides/plan.md"]]);
    assert.deepEqual([versions(w, "plan"), docIds(w)], [["v1", "v2", "v3"], ["plan"]], "nothing dropped, and no second document");
  }
});

test("a merged copy at the document's own path never holds it taken-on-github", async () => {
  // GitHub deletes the file while its pull request is open, so its record names no file; the merge puts Bikeshed's copy back, and a
  // draft comes before any pass settles it (seeds 96000324, 97001185). The copy is its record's, never a file in its way.
  const w = world();
  await opened(w);
  // GitHub removes the folder, which pauses it path-gone; Put back lets its record go of its file, which its open pull request keeps
  // from being sent again (lib/github/breaker.ts).
  w.push({ "docs/plan.md": null });
  w.clock += MIN;
  await w.kick();
  assert.deepEqual([w.mapping("hb").state, w.mapping("hb").reason], ["paused", "path-gone"]);
  const ctx = { db: w.db, caller: { uid: "u-ana", emailLower: "ana@example.com", email: "ana@example.com", channel: "web" }, actor: { uid: "u-ana", email: "ana@example.com", channel: "web" } };
  await w.run(() => require("../lib/lib/github/mappings.js").manageMapping(ctx, "putBack", "hb"));
  w.clock += MIN;
  await w.kick();
  assert.deepEqual([w.item("plan").paths, w.item("plan").version, w.files()["docs/plan.md"]], [{}, "v1", undefined], "its record names no file");
  w.mergePull(1, { method: "merge", files: { "docs/plan.md": "# Plan, resolved\n" } });
  const prefix = draft(w, "plan", "# Plan, a later draft\n");
  w.clock += MIN;
  await w.kick();
  assert.deepEqual([said(w, "plan").state, said(w, "plan").reason, said(w, "plan").pr], ["conflict", "changed-on-github", 2], "never held taken-on-github by its own copy");
  const rec = w.item("plan");
  assert.deepEqual([rec.path, rec.paths, rec.version], ["docs/plan.md", { "docs/plan.md": UNAGREED }, "v1"], "the merged copy is its record's");
  assert.deepEqual([rec.pr.carried, w.files()["docs/plan.md"], versions(w, "plan"), drafted(w, prefix)], [{ version: "v2", draft: prefix }, "# Plan, resolved\n", ["v1", "v2"], true]);
});

test("a merged copy its record took as its own comes in as the next version once Bikeshed has nothing of its own against it", async () => {
  // The pull request carries a draft of the version its record agrees; GitHub removes the folder and Put back lets the record go of its
  // file; the person merges a resolution, and a draft saved since lets it go: the merged copy is the record's, agreeing nothing, and a
  // new pull request carries the draft. The draft is discarded and a bot closes that one. The version the record agrees never reads
  // as Bikeshed's change against the copy it took: GitHub's copy comes in, and nothing waits for good.
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md(PLAN) });
  await w.pass();
  w.push({ "docs/plan.md": GITHUB });
  draft(w, "plan", "# Plan, a draft\n");
  w.clock += MIN;
  await w.kick();
  assert.deepEqual([w.item("plan").pr.number, w.item("plan").pr.carried.version], [1, "v1"]);
  w.push({ "docs/plan.md": null });
  w.clock += MIN;
  await w.kick();
  const ctx = { db: w.db, caller: { uid: "u-ana", emailLower: "ana@example.com", email: "ana@example.com", channel: "web" }, actor: { uid: "u-ana", email: "ana@example.com", channel: "web" } };
  await w.run(() => require("../lib/lib/github/mappings.js").manageMapping(ctx, "putBack", "hb"));
  w.clock += MIN;
  await w.kick();
  assert.deepEqual(w.item("plan").paths, {});
  w.mergePull(1, { method: "merge", files: { "docs/plan.md": "# Plan, resolved\n" } });
  draft(w, "plan", "# Plan, a later draft\n");
  w.clock += MIN;
  await w.kick();
  assert.deepEqual([w.item("plan").paths, w.item("plan").version, w.item("plan").pr.number], [{ "docs/plan.md": UNAGREED }, "v1", 2]);
  delete w.doc("plan").draft;
  w.closePull(2, { login: "stale[bot]", bot: true });
  await settles(w);
  assert.deepEqual([said(w, "plan").state, said(w, "plan").reason, versions(w, "plan")], ["synced", undefined, ["v1", "v2"]], "never held for good");
  assert.equal(textOf(w, "plan", "v2"), "# Plan, resolved\n", "GitHub's copy is the next version");
  assert.deepEqual([w.item("plan").paths, w.item("plan").version, w.item("plan").pr], [{ "docs/plan.md": gitSha("# Plan, resolved\n") }, "v2", undefined]);
});

test("a merged pull request of a document in the Trash keeps its record, so the copy never arrives as a new document", async () => {
  // Its pull request carries Bikeshed's rename; the document goes to the Trash, and the person merges before any pass closes it
  // (seed 96000131). The merged copy is its record's, a change of GitHub's held for Restore, never a document of its own.
  const w = world();
  await renamedInBikeshed(w);
  w.doc("plan").trashed = { at, by: "u-ana", batch: "b1" };
  w.mergePull(1, { method: "merge", files: { "docs/plan.md": null } });
  await w.kick();
  w.clock += MIN;
  await w.kick();
  assert.deepEqual([w.files()["docs/plan.md"], w.files()["docs/roadmap.md"]], [undefined, "# Roadmap\n"]);
  const rec = w.item("plan");
  assert.ok(rec, "its record stays");
  assert.ok([rec.path, rec.moved, ...Object.keys(rec.paths)].includes("docs/roadmap.md"), "and claims the merged copy");
  assert.deepEqual([said(w, "plan").state, said(w, "plan").reason, docIds(w)], ["held", "changed-on-github", ["plan"]], "held in the Trash, no second document");
});

/** A Markdown document with a second file, so it is a directory on GitHub. */
const deck = (page, other) => ({ files: { "index.md": page, "index.html": `<p>${page}</p>`, ...other }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });

test("a settle judges the page at the record's moved when it has one, and takes what the merge left where it was with it", async () => {
  // A directory's pull request open; GitHub moves its page into Guides, which its record keeps as `moved`; the merge puts the pull
  // request's other file back where it was (seed 96000635). The page is where GitHub moved it: followed there, never held as gone. The
  // settle takes GitHub's copy whole, the file the merge left behind included, so the next version holds it, its record names it
  // where GitHub has it, and the send moves it to the rest: nothing is left on GitHub that no record names.
  const w = world();
  w.publish("deck", "hb", { title: "Deck", ...deck("# Deck\n", { "notes.txt": "notes\n" }) });
  await w.pass();
  w.push({ "docs/deck/notes.txt": null });
  w.publish("deck", "hb", deck("# Deck\n", { "notes.txt": "notes, two\n" }));
  w.clock += MIN;
  await w.kick();
  assert.deepEqual([w.item("deck").pr.number, said(w, "deck").state], [1, "conflict"]);
  w.push({ "docs/deck/index.md": null, "docs/Guides/deck/index.md": "# Deck\n" }, { renames: { "docs/deck/index.md": "docs/Guides/deck/index.md" } });
  w.clock += MIN;
  await w.kick();
  assert.equal(w.item("deck").moved, "docs/Guides/deck");
  w.mergePull(1, { method: "merge", files: { "docs/deck/notes.txt": "notes, two\n" } });
  assert.deepEqual(Object.keys(w.files()).filter((p) => p.includes("deck")).sort(), ["docs/Guides/deck/index.md", "docs/deck/notes.txt"], "the merge left the other file behind");
  w.clock += MIN;
  await w.kick();
  assert.notEqual(said(w, "deck").reason, "page-gone-on-github", "its page is on GitHub");
  assert.deepEqual([w.doc("deck").folderId, w.item("deck").path, w.item("deck").pr], ["guides", "docs/Guides/deck", undefined], "followed where GitHub has it, settled");
  assert.deepEqual([versions(w, "deck"), w.store.get("docs/deck/versions/v3")?.files.slice().sort()], [["v1", "v2", "v3"], ["index.html", "index.md", "notes.txt"]], "the next version is GitHub's copy whole");
  assert.deepEqual([textOf(w, "deck", "v3"), textOf(w, "deck", "v3", "notes.txt")], ["# Deck\n", "notes, two\n"]);
  w.clock += MIN;
  await w.kick();
  assert.deepEqual(mapped(w), { "docs/Guides/deck/index.md": "# Deck\n", "docs/Guides/deck/notes.txt": "notes, two\n" }, "once, where its page is");
  const named = new Set(w.items().flatMap((k) => Object.keys(w.store.get(k).paths ?? {})));
  assert.deepEqual(Object.keys(mapped(w)).filter((p) => !named.has(p)), [], "every file on GitHub is a record's");
  assert.deepEqual([said(w, "deck").state, docIds(w)], ["synced", ["deck"]]);
});

test("GitHub's move of a taken file moves the claim, never a second document", async () => {
  // Never sent, its taken pull request open; GitHub moves the file it is taken by (seed 96000678). Nothing new comes in while the pull
  // request is open: its record keeps GitHub's place, pass after pass.
  const w = world();
  await taken(w);
  w.push({ "docs/plan.md": null, "docs/Guides/plan-github.md": GITHUB }, { renames: { "docs/plan.md": "docs/Guides/plan-github.md" } });
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.kick();
    assert.deepEqual([docIds(w), w.item("plan").moved, w.item("plan").pr.number], [["plan"], "docs/Guides/plan-github.md", 1], `pass ${i + 1}`);
    assert.deepEqual([said(w, "plan").state, said(w, "plan").reason, pulls(w).map((p) => p.state)], ["conflict", "taken-on-github", ["open"]]);
    assert.deepEqual(Object.keys(w.files()).filter((p) => p.includes("plan")), ["docs/Guides/plan-github.md"], "nothing written");
  }
  // Merged, the merge follows GitHub's rename and puts Bikeshed's copy where GitHub moved the file; renamed in Bikeshed before the
  // settle, it is let go of as stale. The copy there is its record's, never written a second time nor a document of its own, and a
  // new pull request carries the rename.
  w.mergePull(1, { method: "squash" });
  w.doc("plan").fileName = "roadmap.md";
  w.clock += MIN;
  await w.kick();
  assert.deepEqual([w.files()["docs/plan.md"], w.files()["docs/roadmap.md"], w.files()["docs/Guides/plan-github.md"]], [undefined, undefined, BIKESHED], "once, where the merge put it");
  assert.deepEqual([docIds(w), said(w, "plan").state, said(w, "plan").reason, said(w, "plan").pr], [["plan"], "conflict", "changed-on-github", 2]);
  const rec = w.item("plan");
  assert.deepEqual([rec.path, rec.paths, rec.moved, rec.version], ["docs/Guides/plan-github.md", { "docs/Guides/plan-github.md": UNAGREED }, undefined, null]);
  assert.deepEqual([rec.pr.number, Object.keys(rec.pr.paths)], [2, ["docs/roadmap.md"]]);
});

/**
 * Never sent, its taken pull request merged with a person's resolution, then a draft before any pass settles it: let go of as stale,
 * the merged copy is its record's, agreeing nothing, and pull request #2 carries the draft. Owned by `by`; `docs/keep.md` beside it,
 * which comes in as a document of its own, so the folder stays on GitHub when the copy goes. The draft's prefix.
 */
async function claimedByMerge(w, by = "ana") {
  w.push({ "docs/plan.md": GITHUB, "docs/keep.md": "# Keep\n" });
  w.publish("plan", "hb", { title: "Plan", ...md(BIKESHED), by });
  await w.pass();
  assert.deepEqual([w.item("plan").pr.kind, w.item("plan").pr.number], ["taken", 1]);
  w.clock += MIN;
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  w.mergePull(1, { method: "merge", files: { "docs/plan.md": "# Plan, resolved\n" } });
  const prefix = draft(w, "plan", "# Plan, a later draft\n");
  await w.kick();
  const rec = w.item("plan");
  assert.deepEqual([rec.path, rec.paths, rec.version, rec.pr.number, said(w, "plan").state], ["docs/plan.md", { "docs/plan.md": UNAGREED }, null, 2, "conflict"]);
  w.clock += MIN;
  return prefix;
}
/** The first lines of the branch's commits since `sha`, newest first. */
const since = (w, sha) => {
  const out = [];
  for (const c of w.commits()) {
    if (c.sha === sha) break;
    out.push(c.message.split("\n")[0]);
  }
  return out;
};

test("GitHub's removal of what a let-go pull request left a never-sent document waits as any removal does, and either way out works", async () => {
  // GitHub removes the merged copy while #2 is open, and a bot closes #2: changed on both sides by a removal, it waits as a document
  // GitHub removed while Bikeshed changed it does (ruling 5a-R19), nothing of GitHub's put back by a commit (ruling 6a-R11). Put back on
  // GitHub, a new pull request carries Bikeshed's side and the file stays as GitHub has it; moved to the Trash, the document leaves
  // sync, nothing written. A person's close of #2 instead settles it as GitHub has it, removed: the Trash, its draft kept.
  for (const exit of ["put back", "the Trash", "a person's close"]) {
    const w = world();
    const prefix = await claimedByMerge(w);
    w.push({ "docs/plan.md": null });
    const removed = w.head().sha;
    await w.kick();
    assert.deepEqual([w.item("plan").paths, said(w, "plan").state, said(w, "plan").pr], [{ "docs/plan.md": UNAGREED }, "conflict", 2], `${exit}: the open pull request holds it`);
    if (exit === "a person's close") {
      w.closePull(2);
      await settles(w);
      assert.deepEqual([w.doc("plan").trashed !== undefined, w.doc("plan").draft?.storagePrefix, w.item("plan"), mapped(w)], [true, prefix, undefined, { "docs/keep.md": "# Keep\n" }], "the Trash, its draft kept");
      assert.deepEqual(since(w, removed), [], "nothing written");
      continue;
    }
    w.closePull(2, { login: "stale[bot]", bot: true });
    await settles(w);
    assert.deepEqual([said(w, "plan").state, said(w, "plan").reason, w.doc("plan").sync.there, said(w, "plan").pr], ["held", "changed-on-github", [], undefined], `${exit}: waits, nothing on GitHub`);
    assert.deepEqual([w.item("plan").paths, w.item("plan").pr, pulls(w).map((p) => p.state)], [{ "docs/plan.md": UNAGREED }, undefined, ["closed", "closed"]]);
    assert.deepEqual([since(w, removed), mapped(w)], [[], { "docs/keep.md": "# Keep\n" }], "never sent again where a person removed it");
    if (exit === "put back") {
      w.push({ "docs/plan.md": "# Plan, put back\n" });
      const back = w.head().sha;
      await settles(w);
      assert.deepEqual([said(w, "plan").state, said(w, "plan").pr, pulls(w).map((p) => p.state)], ["conflict", 3, ["closed", "closed", "open"]], "a new pull request carries Bikeshed's side");
      assert.deepEqual([since(w, back), w.files()["docs/plan.md"]], [[], "# Plan, put back\n"], "nothing written over what was put back");
      w.mergePull(3, { method: "merge" });
      await settles(w);
      assert.deepEqual([said(w, "plan").state, mapped(w), versions(w, "plan"), textOf(w, "plan", "v2")], ["synced", { "docs/keep.md": "# Keep\n", "docs/plan.md": "# Plan, a later draft\n" }, ["v1", "v2"], "# Plan, a later draft\n"]);
    } else {
      w.doc("plan").trashed = { at, by: "u-ana", batch: "b1" };
      await settles(w);
      assert.deepEqual([w.item("plan"), said(w, "plan").state, since(w, removed), mapped(w)], [undefined, undefined, [], { "docs/keep.md": "# Keep\n" }], "out of sync, nothing written");
      assert.deepEqual([w.doc("plan").draft?.storagePrefix, docIds(w)], [prefix, ["keep", "plan"]], "nothing dropped");
    }
  }
});

test("GitHub's rename or move of what a let-go pull request left a never-sent document is followed, never moved back", async () => {
  // GitHub renames the merged copy in place, or moves it into Guides, while #2 is open: its record keeps GitHub's place, so the copy
  // never comes in beside the document, and #2's settle follows it as any document's does. With no pull request open, a bot having
  // closed #2, the document follows at once, its record naming GitHub's place, and a new pull request carries the draft there. In
  // every ending GitHub has the document once, where GitHub put it, and Bikeshed never commits a move of GitHub's file (ruling 6a-R12).
  for (const [shape, to, folder, fileName] of [
    ["renamed in place", "docs/plan-gh.md", "hb", "plan-gh.md"],
    ["moved into Guides", "docs/Guides/plan-gh.md", "guides", "plan-gh.md"],
  ]) {
    for (const [ending, text] of [
      ["merged", "# Plan, a later draft\n"],
      ["closed", "# Plan, resolved\n"],
      ["closed by a bot", "# Plan, a later draft\n"],
    ]) {
      const w = world();
      await claimedByMerge(w);
      w.push({ "docs/plan.md": null, [to]: "# Plan, resolved\n" }, { renames: { "docs/plan.md": to } });
      const renamed = w.head().sha;
      for (let i = 0; i < 2; i++) {
        await w.kick();
        w.clock += MIN;
        const rec = w.item("plan");
        assert.deepEqual([docIds(w), rec.path, rec.paths, rec.moved], [["keep", "plan"], "docs/plan.md", { "docs/plan.md": UNAGREED }, to], `${shape}, ${ending}, pass ${i + 1}: its record keeps GitHub's place`);
        assert.deepEqual([said(w, "plan").state, said(w, "plan").pr, w.doc("plan").sync.there, w.doc("plan").fileName], ["conflict", 2, [to], "plan.md"]);
      }
      if (ending === "merged") w.mergePull(2, { method: "merge" });
      else if (ending === "closed") w.closePull(2);
      else {
        w.closePull(2, { login: "stale[bot]", bot: true });
        w.clock += 3 * MIN;
        await w.kick();
        // In the pass that follows it, its record names GitHub's place, so the copy there is never in its way.
        const rec = w.item("plan");
        assert.deepEqual([w.doc("plan").folderId, w.doc("plan").fileName, rec.path, rec.paths, rec.moved], [folder, fileName, to, { [to]: UNAGREED }, undefined], `${shape}: followed at once`);
        assert.deepEqual([said(w, "plan").state, said(w, "plan").reason], ["conflict", "changed-on-github"], `${shape}: changed on both sides, never taken-on-github by its own copy`);
        await settles(w);
        assert.deepEqual([pulls(w).map((p) => p.state), said(w, "plan").state, said(w, "plan").pr], [["closed", "closed", "open"], "conflict", 3], "a new pull request carries the draft there");
        w.mergePull(3, { method: "merge" });
      }
      await settles(w);
      assert.deepEqual([said(w, "plan").state, w.doc("plan").folderId, w.doc("plan").fileName, docIds(w)], ["synced", folder, fileName, ["keep", "plan"]], `${shape}, ${ending}: where GitHub put it`);
      assert.deepEqual(mapped(w), { "docs/keep.md": "# Keep\n", [to]: text }, `${shape}, ${ending}: once`);
      assert.deepEqual([versions(w, "plan"), textOf(w, "plan", "v2")], [["v1", "v2"], text], `${shape}, ${ending}: nothing lost`);
      assert.deepEqual(since(w, renamed).filter((m) => !m.startsWith("Merge pull request")), [], `${shape}, ${ending}: no commit of Bikeshed's moves GitHub's file`);
    }
  }
});

test("GitHub's move of what a let-go pull request left somebody else's never-sent document waits for its owner, and a move refused never reads as Bikeshed's", async () => {
  // Ben's document in Ana's folder, its claimed copy moved into Guides: the mapping's owner follows no move of somebody else's, so it
  // waits `moved-on-github`, its record keeping GitHub's place. Renamed in place instead, the rename is the mapping owner's to make,
  // which Bikeshed refuses here: held with GitHub's place, its record still naming where it was, so no pull request moves it back.
  for (const [shape, to] of [
    ["moved into Guides", "docs/Guides/plan-gh.md"],
    ["renamed in place", "docs/plan-gh.md"],
  ]) {
    const w = world();
    await claimedByMerge(w, "ben");
    w.push({ "docs/plan.md": null, [to]: "# Plan, resolved\n" }, { renames: { "docs/plan.md": to } });
    const renamed = w.head().sha;
    await w.kick();
    w.closePull(2, { login: "stale[bot]", bot: true });
    await settles(w);
    const rec = w.item("plan");
    assert.deepEqual([said(w, "plan").state, w.doc("plan").sync.there, rec.path, rec.paths, rec.moved], ["held", [to], "docs/plan.md", { "docs/plan.md": UNAGREED }, to], `${shape}: waits, keeping GitHub's place`);
    if (shape === "moved into Guides") assert.equal(said(w, "plan").reason, "moved-on-github");
    assert.deepEqual([w.doc("plan").folderId, w.doc("plan").fileName, docIds(w), pulls(w).map((p) => p.state)], ["hb", "plan.md", ["keep", "plan"], ["closed", "closed"]], `${shape}: no second document, no pull request`);
    assert.deepEqual([since(w, renamed), mapped(w)], [[], { "docs/keep.md": "# Keep\n", [to]: "# Plan, resolved\n" }], `${shape}: nothing written`);
  }
});

// --- What a pull request's branch holds, and one GitHub has no more (decisions 6 and 7, ruling 6a-R9) -----------------

/** GitHub's answer for a pull request it has no more. */
const NOT_FOUND = { status: 404, headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "Not Found" }) };
/** A pass that dies just after the branch of a pull request of Bikeshed's moves, or just before. */
function dieAtMove(w, when) {
  let died = false;
  w.tap({
    [when]: (req, path) => {
      if (!died && req.method === "PATCH" && path.includes("/git/refs/heads/bikeshed/")) {
        died = true;
        throw new Error("the pass died");
      }
    },
  });
}
/** Each read of pull request `n` past the first `after` answered `answer`, as GitHub answers one it has no more or won't show. */
function unreadable(w, n, { answer = NOT_FOUND, after = 0 } = {}) {
  let reads = 0;
  w.tap({
    before: (req, path) => {
      if (req.method !== "GET" || path !== `/repositories/101/pulls/${n}`) return undefined;
      reads += 1;
      return reads > after ? answer : undefined;
    },
  });
  return () => reads;
}

for (const seen of ["open", "closed", "merged"]) {
  test(`a pull request GitHub answers 404 for is let go: no settle, no drop, Bikeshed's branch deleted, a new one opened while still in conflict (${seen === "open" ? "its record open" : `its record marked ${seen}`})`, async () => {
    // Closed by nobody (decision 6). Recorded open, GitHub's list of those open leaves it out and reading it answers 404. Marked closed
    // or merged by the pulls step, GitHub answers 404 when ingest asks again before settling it. Either way nothing of Bikeshed's is
    // dropped, nothing of GitHub's becomes a version, and the document, still changed on both sides, gets a new pull request. Merged
    // by a squash, since the new one's commit carries what #1's did from the same start, and the fake names a commit by its tree,
    // parents and message alone, where GitHub's carries the time too: a merge commit would hold it already.
    const w = world();
    const { prefix } = await opened(w, { drafted: "# Plan, a draft\n" });
    let reads;
    if (seen === "open") {
      pulls(w)[0].state = "gone";
      reads = unreadable(w, 1);
    } else {
      if (seen === "merged") w.mergePull(1, { method: "squash", files: { "docs/plan.md": "# Plan, resolved\n" } });
      else w.closePull(1);
      reads = unreadable(w, 1, { after: 1 });
    }
    await w.kick();
    w.tap({});
    assert.ok(reads() > (seen === "open" ? 0 : 1), "GitHub was asked and answered 404");
    assert.deepEqual([versions(w, "plan"), w.doc("plan").draft?.storagePrefix, drafted(w, prefix)], [["v1", "v2"], prefix, true], "nothing settled, nothing dropped");
    assert.equal(w.asked("DELETE", "/git/refs/heads/bikeshed/plan").length, 1, "Bikeshed's branch deleted");
    assert.deepEqual(pulls(w).map((p) => [p.number, p.state]), [[1, seen === "open" ? "gone" : "closed"], [2, "open"]], "a new pull request");
    assert.deepEqual([w.item("plan").pr.number, w.item("plan").pr.carried], [2, { version: "v2", draft: prefix }]);
    assert.deepEqual(said(w, "plan"), { state: "conflict", reason: "changed-on-github", path: "docs/plan.md", pr: 2 });
    if (seen === "merged") assert.equal(w.files()["docs/plan.md"], "# Plan, resolved\n", "what the merge left stays GitHub's");
  });
}

test("a pull request GitHub answers 404 for after a merge that carried a rename, a version made since: what the merge left is the record's GitHub side, never a copy that holds the document taken-on-github", async () => {
  // Seen merged, carrying Bikeshed's rename to roadmap.md, then gone: nothing settles, but the merge happened, so what it left where
  // GitHub has the document is its record's (decisions 4 and 6). The document, changed since, goes in a new pull request.
  const w = world();
  await renamedInBikeshed(w);
  w.mergePull(1, { method: "squash", files: { "docs/plan.md": null } });
  w.publish("plan", "hb", md("# Roadmap, third\n"));
  unreadable(w, 1, { after: 1 });
  await settles(w, 4);
  w.tap({});
  assert.deepEqual([said(w, "plan").state, said(w, "plan").reason, said(w, "plan").pr], ["conflict", "changed-on-github", 2], "never held taken-on-github by its own copy");
  const rec = w.item("plan");
  assert.deepEqual([rec.path, rec.moved, rec.version], ["docs/plan.md", "docs/roadmap.md", "v1"], "its record keeps the merge's place as GitHub's");
  assert.deepEqual([versions(w, "plan"), docIds(w), pulls(w).map((p) => p.state)], [["v1", "v2", "v3"], ["plan"], ["closed", "open"]], "nothing dropped, no second document");
  assert.deepEqual(Object.entries(w.files()).filter(([p]) => p.startsWith("docs/")), [["docs/roadmap.md", "# Roadmap\n"]], "once on GitHub");
});

test("a pull request GitHub refuses for good to show is let go of as one it answers 404 for, and one it can't show for now waits, read as open (ruling 6a-R9)", async () => {
  // A refusal for good never ends, so waiting on it would hold the document for good: it is closed by nobody, as a 404 is. A failure
  // for now waits, its close not taken and nothing sent beside it, and settles once GitHub answers.
  const forbidden = { status: 403, headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "Resource not accessible by integration" }) };
  const failing = { status: 502, headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "Bad Gateway" }) };
  for (const seen of ["open", "closed"]) {
    const w = world();
    const { prefix } = await opened(w, { drafted: "# Plan, a draft\n" });
    if (seen === "open") pulls(w)[0].state = "gone";
    else w.closePull(1);
    unreadable(w, 1, { answer: forbidden, after: seen === "open" ? 0 : 1 });
    await w.kick();
    w.tap({});
    assert.deepEqual([versions(w, "plan"), w.doc("plan").draft?.storagePrefix, drafted(w, prefix)], [["v1", "v2"], prefix, true], `${seen}, refused for good: nothing settled, nothing dropped`);
    assert.deepEqual([pulls(w).length, w.item("plan").pr.number, said(w, "plan").pr], [2, 2, 2], `${seen}, refused for good: let go of, and a new one opens`);
  }
  const w = world();
  const { prefix } = await opened(w, { drafted: "# Plan, a draft\n" });
  w.closePull(1);
  unreadable(w, 1, { answer: failing, after: 1 });
  for (let i = 0; i < 2; i++) {
    await w.kick();
    assert.deepEqual([versions(w, "plan"), w.doc("plan").draft?.storagePrefix, pulls(w).length], [["v1", "v2"], prefix, 1], `failing for now, pass ${i + 1}: it waits`);
    assert.deepEqual([w.item("plan").pr.closed?.merged, said(w, "plan").state, said(w, "plan").pr], [false, "conflict", 1], `failing for now, pass ${i + 1}: read as open`);
    w.clock += MIN;
  }
  w.tap({});
  await w.kick();
  assert.deepEqual([versions(w, "plan"), textOf(w, "plan", "v3"), w.doc("plan").draft], [["v1", "v2", "v3"], GITHUB, undefined], "settled once GitHub answers");
  agrees(w, GITHUB, "v3");
});

test("a landed next is counted as carried when the step reads the branch, so a merge of exactly it settles and drops the draft", async () => {
  // Seed 96001132: the draft's commit, written ahead, landed before its record caught up, the pass dying there, and a person merged
  // or closed exactly that branch before any pass carried it further. Seeing it closed, the pulls step reads what the head GitHub
  // closed it at holds, which is the document's working copy with the draft, so the record says it carried that draft: the settle
  // takes GitHub's copy and drops it (decision 7). Merged, the draft is the next version; closed, GitHub's copy is.
  for (const end of ["merged", "closed"]) {
    const w = world();
    await opened(w);
    const prefix = draft(w, "plan", "# Plan, a draft\n");
    dieAtMove(w, "after");
    await assert.rejects(w.kick());
    w.tap({});
    const pr = w.item("plan").pr;
    assert.deepEqual([w.gh.state.branches[101]["bikeshed/plan"].sha, pr.carried], [pr.next, { version: "v2" }], `${end}: landed, its record behind`);
    if (end === "merged") w.mergePull(1, { files: { "docs/plan.md": "# Plan, a draft\n" } });
    else w.closePull(1);
    w.clock += MIN;
    await w.kick();
    const text = end === "merged" ? "# Plan, a draft\n" : GITHUB;
    assert.deepEqual(versions(w, "plan"), ["v1", "v2", "v3"], `${end}: settled`);
    assert.equal(textOf(w, "plan", "v3"), text, `${end}: the next version is GitHub's copy`);
    assert.deepEqual([w.doc("plan").draft, drafted(w, prefix)], [undefined, false], `${end}: the draft it carried is gone`);
    agrees(w, text, "v3");
    assert.deepEqual([ours(w), pulls(w).length, said(w, "plan").state], [[], 1, "synced"], `${end}: no new pull request`);
  }
});

test("a 401 while reading what the head GitHub closed a pull request at holds marks nothing that loop, and once GitHub answers, a merge of exactly the landed next settles (ruling 6a-R15)", async () => {
  // A credential GitHub no longer takes says nothing of what the pull request carried, so the record is never left holding `next`
  // for ingest to let go of as stale: the loop can't say what closed, and the next one that can settles it.
  const w = world();
  await opened(w);
  const prefix = draft(w, "plan", "# Plan, a draft\n");
  dieAtMove(w, "after");
  await assert.rejects(w.kick());
  w.tap({});
  const next = w.item("plan").pr.next;
  w.mergePull(1, { files: { "docs/plan.md": "# Plan, a draft\n" } });
  const unauthorised = { status: 401, headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "Bad credentials" }) };
  let refused = 0;
  w.tap({
    before: (req, path) => {
      if (req.method !== "GET" || path !== `/repositories/101/git/commits/${next}`) return undefined;
      refused += 1;
      return unauthorised;
    },
  });
  w.clock += MIN;
  await w.kick();
  w.tap({});
  assert.ok(refused > 0, "the head was read and refused");
  const pr = w.item("plan").pr;
  assert.deepEqual([pr.closed, pr.next, pr.carried, versions(w, "plan"), w.doc("plan").draft?.storagePrefix], [undefined, next, { version: "v2" }, ["v1", "v2"], prefix], "nothing marked, nothing settled, nothing dropped");
  w.clock += MIN;
  await w.kick();
  assert.deepEqual(versions(w, "plan"), ["v1", "v2", "v3"], "settled once GitHub answers");
  assert.equal(textOf(w, "plan", "v3"), "# Plan, a draft\n");
  assert.deepEqual([w.doc("plan").draft, drafted(w, prefix), pulls(w).length], [undefined, false, 1], "the draft it carried dropped, no new pull request");
  agrees(w, "# Plan, a draft\n", "v3");
});

test("a landed next whose draft was discarded since, then merged: the discarded draft never comes back as a version, and a new pull request opens", async () => {
  // What the head GitHub merged holds is the draft, and the working copy is the version without it: the record never says the pull
  // request carried the copy as it is now, so the settle lets it go as stale, nothing dropped and nothing of the draft taken (decision 7).
  // Squashed, since the new pull request's commit carries what #1's first did from the same start, and the fake names a commit by its
  // tree, parents and message alone, where GitHub's carries the time too: a merge commit would hold it already.
  const w = world();
  await opened(w);
  draft(w, "plan", "# Plan, a draft\n");
  dieAtMove(w, "after");
  await assert.rejects(w.kick());
  w.tap({});
  delete w.doc("plan").draft;
  w.mergePull(1, { method: "squash", files: { "docs/plan.md": "# Plan, a draft\n" } });
  w.clock += MIN;
  await w.kick();
  assert.deepEqual([versions(w, "plan"), w.doc("plan").currentVersion], [["v1", "v2"], "v2"], "the discarded draft never comes back as a version");
  assert.deepEqual(pulls(w).map((p) => [p.number, p.state]), [[1, "closed"], [2, "open"]]);
  assert.deepEqual([w.item("plan").pr.carried, said(w, "plan").state], [{ version: "v2" }, "conflict"]);
});

// --- A record .bikeshedignore leaves alone (decision 8, rulings 6a-R20 and 6a-R21) ---------------------------------------------------

const SHOWN = "# Plan\n\n![Map](img/map.png)\n";
const DRAFT = "# Plan, a draft\n\n![Map](img/map.png)\n";
const MAP_GITHUB = Buffer.concat([PNG, Buffer.from("on GitHub")]);
const MAP_BIKESHED = Buffer.concat([PNG, Buffer.from("in Bikeshed")]);
/** Plan as Bikeshed publishes it loose, its map beside it. */
const shownPlan = (map) => ({ files: { "index.md": SHOWN, "index.html": "<p>Plan</p>", "img/map.png": map }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });

/**
 * Plan, a page GitHub brought loose with the map it shows, synced. GitHub edits the map, and Bikeshed publishes v2 with a map of its
 * own and moves plan into Guides, with `drafted` a draft of v2 too: the next pass opens pull request #1, carrying the page to
 * docs/Guides/plan.md and Bikeshed's map, as seeds 95000016 and 97001417 had it. The draft's prefix.
 */
async function movedOut(w, { drafted: text } = {}) {
  w.push({ "docs/plan.md": SHOWN, "docs/img/map.png": PNG });
  await w.pass();
  w.push({ "docs/img/map.png": MAP_GITHUB });
  w.publish("plan", "hb", shownPlan(MAP_BIKESHED));
  w.doc("plan").folderId = "guides";
  const prefix = text ? draft(w, "plan", text) : undefined;
  w.clock += MIN;
  await w.pass();
  assert.deepEqual([pulls(w).map((p) => [p.number, p.state]), said(w, "plan").state, Object.keys(w.item("plan").pr.paths).sort()], [[[1, "open"]], "conflict", ["docs/Guides/plan.md", "docs/img/map.png"]]);
  w.clock += MIN;
  return prefix;
}

/**
 * Pull request #1 of `id` finished as when its document leaves sync, nothing settled, and none opened again: Bikeshed's branch
 * deleted, its record's `pr` let go of, the document in no conflict, its versions and any draft as they were, no draft said dropped,
 * and nothing written to the connected branch since GitHub's head was `head`, so nothing of GitHub's where the line leaves it alone is
 * touched; the passes after change nothing. Its record keeps its place and version: what else it keeps the caller says.
 */
async function forgotten(w, prefix, comments, head, id = "plan", place = "docs/plan.md") {
  for (let i = 0; i < 3; i++) {
    w.clock += 3 * MIN;
    await w.kick();
  }
  assert.deepEqual([versions(w, id), w.doc(id).draft?.storagePrefix, prefix === undefined || drafted(w, prefix), droppedEntries(w, id)], [["v1", "v2"], prefix, true, []], "nothing settled, nothing dropped");
  assert.deepEqual([w.item(id).pr, said(w, id).pr, ours(w)], [undefined, undefined, []], "its pr let go of, Bikeshed's branch deleted");
  assert.notEqual(said(w, id).state, "conflict", "the conflict gone");
  assert.deepEqual([pulls(w).length, pulls(w)[0].comments], [1, comments], "none opened again");
  assert.deepEqual([w.item(id).path, w.item(id).version, w.head().sha], [place, "v1", head], "its record's place and version as they were, and nothing written on GitHub");
  w.clock += 3 * MIN;
  await w.kick();
  assert.deepEqual([w.head().sha, pulls(w).length, versions(w, id)], [head, 1, ["v1", "v2"]], "the next pass changes nothing");
}

/** The line goes: the record of `id` is decided again, changed on both sides, and pull request #2 carries Bikeshed's copy. */
async function lineGoes(w, id = "plan") {
  w.push({ ".bikeshedignore": null });
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.kick();
  }
  assert.deepEqual([pulls(w).map((p) => [p.number, p.state]), said(w, id).state, said(w, id).reason, said(w, id).pr], [[[1, "closed"], [2, "open"]], "conflict", "changed-on-github", 2], "changed on both sides: a new pull request");
}

for (const [ending, map, text, resolve, settled] of [
  ["kept GitHub's map", MAP_GITHUB, undefined, { "docs/img/map.png": MAP_BIKESHED }, ["v1", "v2"]],
  ["kept GitHub's map, a draft carried", MAP_GITHUB, DRAFT, { "docs/img/map.png": MAP_BIKESHED }, ["v1", "v2", "v3"]],
  ["took what it carried, the draft and Bikeshed's map", MAP_BIKESHED, DRAFT, undefined, ["v1", "v2", "v3"]],
]) {
  test(`a merged pull request of a document whose path is now ignored is forgotten, its branch deleted, and the conflict gone: the merge ${ending} (decision 8, seeds 95000016 and 97001417)`, async () => {
    // Planned nothing while the line leaves its record alone, it is never settled: it is forgotten, as a pull request is when its
    // document leaves sync, never left waiting for a settle that can't come, its branch and its conflict for good. What the merge
    // left where Bikeshed has the document is its record's GitHub side, so it is never a copy no record names, nor one the document
    // is held taken-on-github by, and once the line goes the document converges (ruling 6a-R20).
    const w = world();
    const prefix = await movedOut(w, { drafted: text });
    w.push({ ".bikeshedignore": "/docs/plan.md\n" });
    // Squashed: the fake names a commit by its tree, parents and message alone, so a merge commit would hold already the commit the
    // next pull request starts with, where GitHub's carries the time too.
    const head = w.mergePull(1, { method: "squash", files: { "docs/img/map.png": map } });
    await forgotten(w, prefix, [], head);
    assert.equal(pulls(w)[0].merged, true);
    assert.deepEqual([w.item("plan").moved, said(w, "plan")], ["docs/Guides/plan.md", { state: "refused", reason: "ignored", path: "docs/plan.md" }], "the merge's place its record's GitHub side, and the document left alone");
    assert.deepEqual([docIds(w), Object.keys(mapped(w)).sort()], [["plan"], ["docs/Guides/plan.md", "docs/img/map.png"]], "no document of its own, and nothing written beside");
    await lineGoes(w);
    w.mergePull(2, { method: "squash", ...(resolve ? { files: resolve } : {}) });
    for (let i = 0; i < 2; i++) {
      w.clock += MIN;
      await w.kick();
    }
    assert.deepEqual([versions(w, "plan"), said(w, "plan"), ours(w), docIds(w)], [settled, { state: "synced", path: "docs/Guides/plan.md" }, [], ["plan"]]);
    assert.deepEqual([w.item("plan").path, w.item("plan").moved, w.item("plan").pr, Object.keys(mapped(w)).sort()], ["docs/Guides/plan.md", undefined, undefined, ["docs/Guides/plan.md", "docs/img/map.png"]], "once, where Bikeshed has it");
    if (text) assert.deepEqual([textOf(w, "plan", "v3"), w.doc("plan").draft], [DRAFT, undefined], "the draft the new pull request carried is its merge's");
  });
}

test("a pull request a person closed of a document whose path is now ignored is forgotten the same way, the draft it carried kept (decision 8, seed 97001417)", async () => {
  const w = world();
  const prefix = await movedOut(w, { drafted: DRAFT });
  w.push({ ".bikeshedignore": "/docs/plan.md\n" });
  w.closePull(1);
  await forgotten(w, prefix, [], w.head().sha);
  assert.deepEqual([pulls(w)[0].merged, w.item("plan").moved, said(w, "plan")], [false, undefined, { state: "refused", reason: "ignored", path: "docs/plan.md" }]);
  await lineGoes(w);
  assert.equal(w.doc("plan").draft?.storagePrefix, prefix);
});

test("an open one is closed by Bikeshed with its comment, its branch deleted, and none opens again while the line stands (decision 8)", async () => {
  const w = world();
  const prefix = await movedOut(w, { drafted: DRAFT });
  w.push({ ".bikeshedignore": "/docs/plan.md\n" });
  const head = w.head().sha;
  await w.kick();
  const [pr] = pulls(w);
  assert.deepEqual([pr.state, pr.merged, pr.comments], ["closed", false, ["Bikeshed closed this: `plan.md` no longer syncs with `main`."]]);
  assert.deepEqual(said(w, "plan"), { state: "refused", reason: "ignored", path: "docs/plan.md" });
  await forgotten(w, prefix, ["Bikeshed closed this: `plan.md` no longer syncs with `main`."], head);
  await lineGoes(w);
});

test("a document whose record's place .bikeshedignore leaves alone, moved out in Bikeshed and changed on both sides, opens no pull request: it is left alone until the line goes, then a pull request carries it and settles (decision 8, seeds 95000016 and 97001417)", async () => {
  // A pull request opened for such a record could never settle: ingest plans nothing for it while the line stands. So the document
  // stands refused `ignored`, as one at that place does, nothing of it written, and is picked up from its record once the line goes.
  const w = world();
  w.push({ "docs/plan.md": SHOWN, "docs/img/map.png": PNG });
  await w.pass();
  w.push({ ".bikeshedignore": "/docs/plan.md\n" });
  w.clock += MIN;
  await w.pass();
  w.push({ "docs/img/map.png": MAP_GITHUB });
  w.publish("plan", "hb", shownPlan(MAP_BIKESHED));
  w.doc("plan").folderId = "guides";
  const head = w.head().sha;
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.kick();
  }
  assert.deepEqual([pulls(w), ours(w), w.head().sha], [[], [], head], "no pull request, no branch, nothing written");
  assert.deepEqual(said(w, "plan"), { state: "refused", reason: "ignored", path: "docs/plan.md" });
  assert.deepEqual([w.item("plan").path, w.item("plan").version, versions(w, "plan")], ["docs/plan.md", "v1", ["v1", "v2"]]);
  // The line goes: picked up from its record, changed on both sides, the move and Bikeshed's map carried in a pull request, which a
  // merge keeping GitHub's map settles.
  w.push({ ".bikeshedignore": null });
  w.clock += MIN;
  await w.kick();
  assert.deepEqual([pulls(w).map((p) => [p.number, p.state]), said(w, "plan").state], [[[1, "open"]], "conflict"]);
  w.mergePull(1, { files: { "docs/img/map.png": MAP_GITHUB } });
  for (let i = 0; i < 2; i++) {
    w.clock += MIN;
    await w.kick();
  }
  const v3 = w.store.get("docs/plan/versions/v3");
  assert.deepEqual([versions(w, "plan"), w.bucket.objects.get(`docs/plan/blobs/${v3.hashes[v3.files.indexOf("img/map.png")]}`), said(w, "plan"), ours(w)], [["v1", "v2", "v3"], MAP_GITHUB, { state: "synced", path: "docs/Guides/plan.md" }, []]);
  assert.deepEqual([w.item("plan").path, w.item("plan").version, w.item("plan").pr], ["docs/Guides/plan.md", "v3", undefined]);
});

/** Each directory deck a line leaves alone by its record's page: a Markdown one at index.md, and an HTML one whose page is not an index. */
const DECKS = [
  ["a Markdown deck, the line on its index.md", "/docs/deck/index.md", (a) => ({ files: { "index.md": "# Deck\n", "index.html": "<p>Deck</p>", "a.txt": a }, format: "markdown", entry: "index.html", sourceEntry: "index.md" })],
  ["an HTML deck whose page is slides.html, the line on that page", "/docs/deck/slides.html", (a) => ({ files: { "slides.html": "<section>Deck</section>", "a.txt": a }, format: "html", entry: "slides.html" })],
];

for (const [kind, line, deck] of DECKS) {
  test(`so does a directory document whose page the line leaves alone where its record has it, ${kind}: no pull request opens for it while the line stands, and once it goes one carries it and settles (decision 8, ruling 6a-R21)`, async () => {
    // Without its page there, ingest reads its record as no document at all, and plans nothing for it (ruling 4b-R16); the send reads
    // the record by the same test, the document's own page included, so it opens no pull request ingest could never settle.
    const w = world();
    w.publish("deck", "hb", deck("A\n"));
    await w.pass();
    w.push({ ".bikeshedignore": `${line}\n` });
    w.clock += MIN;
    await w.pass();
    w.push({ "docs/deck/a.txt": "A, on GitHub\n" });
    w.publish("deck", "hb", deck("A, in Bikeshed\n"));
    w.doc("deck").folderId = "guides";
    const head = w.head().sha;
    for (let i = 0; i < 2; i++) {
      w.clock += MIN;
      await w.kick();
    }
    assert.deepEqual([pulls(w), ours(w), w.head().sha, said(w, "deck")], [[], [], head, { state: "refused", reason: "ignored", path: "docs/deck" }]);
    // The line goes: changed on both sides, the move and Bikeshed's file carried in a pull request, whose merge settles it.
    w.push({ ".bikeshedignore": null });
    w.clock += MIN;
    await w.kick();
    assert.deepEqual([pulls(w).map((p) => [p.number, p.state]), said(w, "deck").state, said(w, "deck").pr], [[[1, "open"]], "conflict", 1]);
    w.mergePull(1, { method: "squash", files: { "docs/deck/a.txt": null } });
    for (let i = 0; i < 2; i++) {
      w.clock += MIN;
      await w.kick();
    }
    assert.deepEqual([said(w, "deck"), w.item("deck").path, w.item("deck").pr, ours(w), versions(w, "deck")], [{ state: "synced", path: "docs/Guides/deck" }, "docs/Guides/deck", undefined, [], ["v1", "v2"]]);
  });

  test(`a merged pull request of a directory document whose page is now ignored, ${kind}, is forgotten as a page's is, and converges once the line goes (decision 8, rulings 6a-R20 and 6a-R21)`, async () => {
    const w = world();
    w.publish("deck", "hb", deck("A\n"));
    await w.pass();
    w.push({ "docs/deck/a.txt": "A, on GitHub\n" });
    w.publish("deck", "hb", deck("A, in Bikeshed\n"));
    w.doc("deck").folderId = "guides";
    w.clock += MIN;
    await w.pass();
    assert.deepEqual([pulls(w).map((p) => [p.number, p.state]), said(w, "deck").state], [[[1, "open"]], "conflict"]);
    w.clock += MIN;
    w.push({ ".bikeshedignore": `${line}\n` });
    // The person keeps GitHub's file where it was, the move otherwise merged.
    const head = w.mergePull(1, { method: "squash", files: { "docs/deck/a.txt": "A, on GitHub\n" } });
    await forgotten(w, undefined, [], head, "deck", "docs/deck");
    assert.deepEqual([w.item("deck").moved, said(w, "deck")], ["docs/Guides/deck", { state: "refused", reason: "ignored", path: "docs/deck" }], "the merge's place its record's GitHub side, and the document left alone");
    assert.deepEqual(docIds(w).filter((id) => id !== "plan"), ["deck"], "no document of its own");
    await lineGoes(w, "deck");
    w.mergePull(2, { method: "squash", files: { "docs/deck/a.txt": null } });
    for (let i = 0; i < 2; i++) {
      w.clock += MIN;
      await w.kick();
    }
    assert.deepEqual([said(w, "deck"), w.item("deck").path, w.item("deck").moved, w.item("deck").pr, ours(w), versions(w, "deck")], [{ state: "synced", path: "docs/Guides/deck" }, "docs/Guides/deck", undefined, undefined, [], ["v1", "v2"]]);
    assert.deepEqual(Object.keys(mapped(w)).filter((p) => p.includes("deck")).sort(), [...Object.keys(deck("").files).filter((f) => f !== "index.html").map((f) => `docs/Guides/deck/${f}`)].sort(), "once, where Bikeshed has it");
  });
}
