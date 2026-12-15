// SPDX-License-Identifier: Apache-2.0
// Put it back on GitHub for one document GitHub removed while it changed here: who may ask, what the next pass lets go of, and what it sends (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { useWorldEnv, world, md, owned } = require("./github-world.js");

useWorldEnv();

const MIN = 60_000;
const stateOf = (w, id) => {
  const s = w.doc(id).sync ?? {};
  return [s.state, s.reason, s.there];
};

/** Plan, sent; then removed on GitHub and changed here: held, with nothing of it on GitHub. */
async function removedThere() {
  const w = world();
  // Another document keeps the folder on GitHub: with none, removing the page would remove the folder.
  w.publish("notes", "hb", { title: "Notes", ...md("# Notes\n") });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan, changed here\n") });
  w.push({ "docs/plan.md": null });
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "plan"), ["held", "changed-on-github", []], "held, GitHub holding none of it");
  assert.equal(w.files()["docs/plan.md"], undefined);
  return w;
}

test("Put it back on GitHub sends a document GitHub removed and Bikeshed changed since, from its current version, and it syncs again", async () => {
  const w = await removedThere();
  const r = await w.op({ op: "putBackDoc", docId: "plan" });
  assert.deepEqual([r.status, r.body], [200, { asked: true }]);
  assert.ok(w.mapping("hb").putBackDocs?.plan, "the ask is kept on its mapping for the next pass");
  w.clock += MIN;
  await w.drain();
  assert.equal(w.files()["docs/plan.md"], "# Plan, changed here\n", "back on GitHub, as it is here now");
  assert.deepEqual(stateOf(w, "plan").slice(0, 2), ["synced", undefined]);
  assert.equal(w.item("plan").version, "v2");
  assert.equal(w.mapping("hb").putBackDocs?.plan, undefined, "the ask is spent");
  assert.equal(w.doc("plan").trashed, undefined, "never trashed");
});

test("an ask for a document GitHub has something of again by the next pass lets go of nothing, and is spent", async () => {
  const w = await removedThere();
  assert.equal((await w.op({ op: "putBackDoc", docId: "plan" })).status, 200);
  // Somebody put it back on GitHub themselves before the pass ran.
  w.push({ "docs/plan.md": "# Plan, back on GitHub\n" });
  w.clock += MIN;
  await w.drain();
  assert.equal(w.files()["docs/plan.md"], "# Plan, back on GitHub\n", "GitHub's copy is never written over");
  assert.equal(w.mapping("hb").putBackDocs?.plan, undefined, "the ask is spent");
  assert.notEqual(w.item("plan").paths["docs/plan.md"], undefined, "its record still names its file");
});

test("Put it back on GitHub is refused for a document that isn't held as removed there, for a reader who can't edit it, and for one the caller can't read", async () => {
  const w = await removedThere();
  const synced = await w.op({ op: "putBackDoc", docId: "notes" });
  assert.deepEqual([synced.status, synced.body.reason], [409, "not-removed"], "a synced document");
  // Ana can read it, not edit it.
  Object.assign(w.doc("plan"), owned("ben"), { viewers: ["ana@example.com"], members: ["ben@example.com", "ana@example.com"] });
  assert.equal((await w.op({ op: "putBackDoc", docId: "plan" })).status, 403);
  Object.assign(w.doc("plan"), owned("ben"));
  assert.equal((await w.op({ op: "putBackDoc", docId: "plan" })).status, 404);
  assert.equal((await w.op({ op: "putBackDoc", docId: "nope" })).status, 404);
  assert.equal(w.mapping("hb").putBackDocs, undefined, "nothing asked");
});

test("Put it back on GitHub is refused for a document in the Trash, which is restored first", async () => {
  const w = await removedThere();
  w.doc("plan").trashed = { at: new Date(w.clock), by: "ana@example.com" };
  const r = await w.op({ op: "putBackDoc", docId: "plan" });
  assert.deepEqual([r.status, r.body.trashed], [409, true]);
  assert.equal(w.mapping("hb").putBackDocs, undefined, "nothing asked");
});
