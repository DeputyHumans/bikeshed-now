// SPDX-License-Identifier: Apache-2.0
// The commit status: how Bikeshed took each push, told to GitHub as `bikeshed/sync` on the head a pass read and on its own commit (SPEC §27).

const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const { useWorldEnv, world, md, gitSha, CONN, MIN, BASE } = require("./github-world.js");

useWorldEnv();

/** Where the deployment says it lives, so a status can link to its folder. */
const ORIGIN = "https://bikeshed.example.com";
let origin;
beforeEach(() => {
  origin = process.env.BIKESHED_PUBLIC_ORIGIN;
  process.env.BIKESHED_PUBLIC_ORIGIN = ORIGIN;
});
afterEach(() => {
  if (origin === undefined) delete process.env.BIKESHED_PUBLIC_ORIGIN;
  else process.env.BIKESHED_PUBLIC_ORIGIN = origin;
});

const status = () => require("../lib/lib/github/status.js");

/** Every status GitHub took for `sha`, oldest first, as the fake keeps them. */
const posted = (w, sha) => w.gh.state.statuses[101]?.[sha] ?? [];
/** Every status POST the pass made, whatever GitHub answered. */
const statusPosts = (w) => w.asked("POST", "/statuses/");
const said = (w, sha) => posted(w, sha).map((s) => [s.state, s.description]);
/** One status as GitHub took it, linked to the Handbook folder. */
const one = (state, description, target_url = `${ORIGIN}/folder/hb`) => ({ state, description, context: "bikeshed/sync", target_url });
const stateOf = (w, id) => {
  const s = w.doc(id).sync ?? {};
  return [s.state, s.reason, s.path];
};
/** Shaped like a token, made here and now, so nothing token-shaped is ever committed. */
const token = () => ["gh", "p_", randomBytes(18).toString("hex")].join("");
/** Run `fn` with console.warn caught, answering what it said. */
async function quietly(fn) {
  const keep = console.warn;
  const logged = [];
  console.warn = (...a) => logged.push(a.map(String).join(" "));
  try {
    await fn();
  } finally {
    console.warn = keep;
  }
  return logged;
}

/** A Handbook with one document sent, and the clock a minute on. */
async function sentPlan() {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  assert.deepEqual(stateOf(w, "plan"), ["synced", undefined, "docs/plan.md"]);
  w.clock += MIN;
  w.gh.requests.length = 0;
  return w;
}

// --- What it says -----------------------------------------------------------------------

const tally = (x = {}) => ({ synced: 3, waiting: 0, notSynced: 0, pulls: 0, arriving: 0, paused: [], leftBehind: 0, ...x });

test("statusFor: the first row that applies, in its words", () => {
  const { statusFor } = status();
  const t = (x) => statusFor(tally(x));
  assert.deepEqual(t({}), { state: "success", description: "Synced with Bikeshed" });
  assert.deepEqual(t({ waiting: 2 }), { state: "pending", description: "Bikeshed: 2 waiting" });
  assert.deepEqual(t({ waiting: 2, arriving: 40 }), { state: "pending", description: "Bikeshed is bringing in 40 more" });
  assert.deepEqual(t({ notSynced: 3 }), { state: "failure", description: "Bikeshed: 3 not synced" });
  assert.deepEqual(t({ notSynced: 1, waiting: 2, arriving: 40 }), { state: "failure", description: "Bikeshed: 1 not synced, 2 waiting" });
  assert.deepEqual(t({ paused: ["docs"], notSynced: 3, waiting: 1 }), { state: "error", description: "Bikeshed paused docs" });
  assert.deepEqual(t({ paused: [""] }), { state: "error", description: "Bikeshed paused the whole repository" }, "the repository's root is the whole repository");
  assert.deepEqual(t({ paused: ["docs", "site"] }), { state: "error", description: "Bikeshed paused 2 folders" });
  assert.deepEqual(t({ leftBehind: 4 }), { state: "success", description: "Synced with Bikeshed; 4 open comments stay on earlier versions" });
  assert.deepEqual(t({ waiting: 1, leftBehind: 1 }), { state: "pending", description: "Bikeshed: 1 waiting; 1 open comment stays on an earlier version" });
  assert.deepEqual(t({ synced: 0 }), { state: "success", description: "Synced with Bikeshed" }, "nothing at all is nothing wrong");
});

test("conflicts count as {c} in pull requests in the failure row, never as not synced, the parts that apply joined in order", () => {
  const { statusFor, countOf } = status();
  const t = (x) => statusFor(tally(x));
  assert.deepEqual(t({ pulls: 2 }), { state: "failure", description: "Bikeshed: 2 in pull requests" });
  assert.deepEqual(t({ pulls: 1, waiting: 3 }), { state: "failure", description: "Bikeshed: 1 in pull requests, 3 waiting" });
  assert.deepEqual(t({ notSynced: 1, pulls: 2, waiting: 3 }), { state: "failure", description: "Bikeshed: 1 not synced, 2 in pull requests, 3 waiting" });
  assert.deepEqual(t({ pulls: 2, leftBehind: 1 }), { state: "failure", description: "Bikeshed: 2 in pull requests; 1 open comment stays on an earlier version" });
  assert.deepEqual(t({ pulls: 2, paused: ["docs"] }), { state: "error", description: "Bikeshed paused docs" }, "a pause comes first");
  const counted = countOf([
    { state: "conflict", reason: "changed-on-github" },
    { state: "conflict", reason: "taken-on-github" },
    { state: "held", reason: "changed-on-github" },
    { state: "held", reason: "editing" },
  ]);
  assert.deepEqual(counted, { synced: 0, waiting: 1, notSynced: 1, pulls: 2 }, "a conflict is in a pull request; the same reason held is not synced");
});

test("the description never passes 140 characters: the comments go first, and a path is cut only between its folders", () => {
  const { statusFor } = status();
  const long = Array.from({ length: 30 }, (_, i) => `folder-${i}`).join("/");
  const { state, description } = statusFor(tally({ paused: [long], leftBehind: 12 }));
  assert.equal(state, "error");
  assert.ok(description.length <= 140, `${description.length}: ${description}`);
  assert.ok(!description.includes("open comment"), "the comments clause is dropped first");
  assert.ok(description.startsWith("Bikeshed paused folder-0/"));
  assert.ok(description.endsWith("/…"), description);
  const shown = description.slice("Bikeshed paused ".length, -1);
  assert.ok(long.startsWith(shown), "whole folders only, never part of a name");
  // A path that fits with its comments keeps them; one that fits without them drops only them.
  const fits = statusFor(tally({ paused: ["docs/handbook"], leftBehind: 2 })).description;
  assert.equal(fits, "Bikeshed paused docs/handbook; 2 open comments stay on earlier versions");
  const just = "d".repeat(120);
  assert.equal(statusFor(tally({ paused: [just], leftBehind: 2 })).description, `Bikeshed paused ${just}`);
  // Whatever the tally, at most 140, and a path cut only where a folder's name or a word ends.
  for (let i = 0; i < 300; i++) {
    const n = () => (i % 3 === 0 ? 0 : Math.floor(Math.random() * 10 ** (1 + (i % 9))));
    const path = Array.from({ length: 1 + (i % 25) }, (_, j) => "ab cdé".repeat(1 + ((i + j) % 7))).join("/");
    const t = tally({ waiting: n(), notSynced: n(), arriving: n(), leftBehind: n(), paused: i % 4 === 0 ? [path] : [] });
    const d = statusFor(t).description;
    assert.ok(d.length <= 140, `${d.length}: ${d}`);
    if (!d.endsWith("…")) continue;
    const kept = d.slice("Bikeshed paused ".length, -1);
    assert.ok(path.startsWith(kept) && (kept === "" || kept.endsWith("/") || path[kept.length] === " "), `cut inside a word: ${d}`);
  }
});

test("postStatus waits its second after the last write, and starts none that could run past the hard stop", async () => {
  const { fakeFirestore } = require("./fakes.js");
  const { db, store } = fakeFirestore({ [CONN]: { repoId: 101, state: "active", lease: { holder: "h", run: "r" } } });
  const asked = [];
  const api = { post: async (path, body, options) => { asked.push([path, body, options.timeoutMs]); return {}; } };
  const slept = [];
  let clock = 1_000_000;
  const p = { db, connId: CONN.split("/")[1], holder: "h", run: "r", now: () => clock, leaseMs: 60_000, sleep: async (ms) => { slept.push(ms); clock += ms; }, lastPostAt: clock - 300, hardStop: clock + 700 + 11_000 - 1 };
  const said = { state: "success", description: "Synced with Bikeshed" };
  await status().postStatus(p, api, store.get(CONN), BASE, said);
  assert.deepEqual([asked, slept], [[], []], "a second's wait and a write's 11 s would pass the hard stop: none starts");
  p.hardStop += 1;
  await status().postStatus(p, api, store.get(CONN), BASE, said);
  assert.deepEqual(slept, [700], "what is left of the second after the last write");
  assert.deepEqual(asked, [[`/repositories/101/statuses/${BASE}`, { ...said, context: "bikeshed/sync" }, 11_000]]);
  assert.equal(p.lastPostAt, clock, "and it is the last write now");
  assert.deepEqual([store.get(CONN).status.sha, store.get(CONN).status.state], [BASE, "success"]);
});

// --- Posted as a pass ends ----------------------------------------------------------------

test("a clean push gets success \"Synced with Bikeshed\"", async () => {
  const w = await sentPlan();
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  const pushed = w.head().sha;
  await w.pass();
  assert.equal(w.doc("plan").currentVersion, "v2", "GitHub's edit came in");
  assert.deepEqual(posted(w, pushed), [one("success", "Synced with Bikeshed")]);
  const kept = w.conn().status;
  assert.deepEqual([kept.sha, kept.state, kept.description, kept.at.toMillis()], [pushed, "success", "Synced with Bikeshed", w.clock], "the connection keeps what it said last");
  assert.equal(statusPosts(w)[0].headers.Authorization.startsWith("Bearer ghs_fake_7_"), true, "as the App, through its installation");
});

test("Bikeshed's own commit gets its status, and so does the head the pass read", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  const own = w.head().sha;
  assert.notEqual(own, BASE, "Bikeshed made a commit");
  assert.deepEqual(posted(w, own), [one("success", "Synced with Bikeshed")]);
  assert.deepEqual(posted(w, BASE), [one("success", "Synced with Bikeshed")]);
  assert.deepEqual(statusPosts(w).map((r) => r.path), [`/repositories/101/statuses/${BASE}`, `/repositories/101/statuses/${own}`], "the head read first, so its own commit's is the one kept");
  assert.equal(w.conn().status.sha, own);
});

test("nothing is posted when nothing changed, and a Bikeshed edit posts only on its own commit", async () => {
  const w = await sentPlan();
  await w.kick("webhook", "101", "push");
  await w.kick("op", "hb", "syncNow");
  assert.deepEqual(statusPosts(w), [], "the same head, state and words: nothing to tell GitHub");
  const before = w.head().sha;
  w.publish("plan", "hb", md("# Plan, second\n"));
  w.clock += MIN;
  await w.pass();
  const own = w.head().sha;
  assert.notEqual(own, before);
  assert.deepEqual(statusPosts(w).map((r) => r.path), [`/repositories/101/statuses/${own}`], "the head it read says the same as before");
  assert.deepEqual(posted(w, own), [one("success", "Synced with Bikeshed")]);
});

test("a waiting document makes it pending", async () => {
  const w = await sentPlan();
  w.rtdb = { status: { plan: { peers: { s1: { uid: "u-ana", email: "ana@example.com", mode: "edit" } } } }, editAccess: { plan: { "ana@example,com": true } } };
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  const pushed = w.head().sha;
  await w.pass();
  assert.deepEqual(stateOf(w, "plan"), ["held", "editing", "docs/plan.md"]);
  assert.deepEqual(posted(w, pushed), [one("pending", "Bikeshed: 1 waiting")]);
  // The editor leaves, and the same head is taken whole.
  w.rtdb = { status: {}, editAccess: {} };
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(said(w, pushed), [["pending", "Bikeshed: 1 waiting"], ["success", "Synced with Bikeshed"]]);
});

test("a page not synced makes it failure", async () => {
  const w = world();
  w.push({ "docs/CLAUDE.md": `# Claude\n\nDeploy with ${token()}\n`, "docs/plain.md": "# Plain\n" });
  const pushed = w.head().sha;
  await w.pass();
  assert.ok(w.doc("plain"), "the other page came in");
  assert.deepEqual(posted(w, pushed), [one("failure", "Bikeshed: 1 not synced")]);
});

test("a document refused in Bikeshed makes it failure, and one waiting beside it is counted too", async () => {
  const w = await sentPlan();
  w.publish("keys", "hb", { title: "Keys", files: { "index.md": "# Keys\n", "index.html": "<p>Keys</p>", "AGENTS.md": `Deploy with ${token()}\n` }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  w.rtdb = { status: { plan: { peers: { s1: { uid: "u-ana", email: "ana@example.com", mode: "edit" } } } }, editAccess: { plan: { "ana@example,com": true } } };
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  const pushed = w.head().sha;
  await w.pass();
  assert.deepEqual(stateOf(w, "keys").slice(0, 2), ["refused", "credential"]);
  assert.deepEqual(said(w, pushed), [["failure", "Bikeshed: 1 not synced, 1 waiting"]]);
});

test("a document .bikeshedignore leaves in part is not counted, nor is a loose page's copy kept in Bikeshed", async () => {
  const w = world();
  const guide = (index, psd) => ({ title: "Guide", files: { "index.md": index, "index.html": "<p>Guide</p>", "img/a.png": "PNG", "art.psd": psd }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  w.publish("guide", "hb", guide("# Guide\n", "PSD"));
  await w.pass();
  w.push({ ".bikeshedignore": "*.psd\n", "docs/guide/index.md": "# Guide, edited on GitHub\n", "docs/guide/art.psd": "PSD, changed on GitHub" });
  const ignoring = w.head().sha;
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(stateOf(w, "guide"), ["partial", "ignored", "docs/guide"]);
  assert.deepEqual(said(w, ignoring), [["success", "Synced with Bikeshed"]], "kept off GitHub on purpose, so not counted");

  // Two loose pages showing one picture: the second's copy changed in Bikeshed stays there, by design.
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0xff, 0xfe]);
  w.push({ "docs/alpha.md": "# Alpha\n\n![Map](img/map.png)\n", "docs/beta.md": "# Beta\n\n![Map](img/map.png)\n", "docs/img/map.png": PNG });
  const shared = w.head().sha;
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(w.item("beta").shown.copies, { "docs/img/map.png": gitSha(PNG) });
  const text = "# Beta\n\n![Map](img/map.png)\n";
  w.publish("beta", "hb", { files: { "index.md": text, "index.html": `<p>${text}</p>`, "img/map.png": Buffer.concat([PNG, Buffer.from("two")]) }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.head().sha, shared, "nothing committed");
  assert.deepEqual(stateOf(w, "beta"), ["partial", "shared-file", "docs/beta.md"]);
  assert.deepEqual(said(w, shared), [["success", "Synced with Bikeshed"]], "the push was taken whole: nothing more to say");
  assert.equal(w.conn().status.description, "Synced with Bikeshed");
});

test("a paused mapping makes it error, said on the head even when nothing else sends", async () => {
  const w = world({ maps: ["hb", "ben"] });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  Object.assign(w.mapping("ben-notes"), { state: "paused", reason: "by-owner" });
  await w.pass();
  const own = w.head().sha;
  assert.deepEqual(said(w, own), [["error", "Bikeshed paused ben"]]);
  assert.equal(posted(w, own)[0].target_url, null, "two mappings: no one folder to link to");

  // Only one mapping, and it is paused: nothing sends, and the branch's head is read to say so.
  const v = world();
  Object.assign(v.mapping("hb"), { state: "paused", reason: "by-owner" });
  v.push({ "docs/new.md": "# New\n" });
  const pushed = v.head().sha;
  await v.pass();
  assert.equal(v.store.get("docs/new"), undefined, "a paused mapping brings in nothing");
  assert.deepEqual(posted(v, pushed), [one("error", "Bikeshed paused docs")]);
  await v.pass();
  assert.equal(statusPosts(v).length, 1, "and says it once");

  // A push that would remove many documents pauses its folder for the breaker before anything is sent: that push is told so.
  const b = world();
  b.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  b.publish("other", "hb", { title: "Other", ...md("# Other\n") });
  b.publish("third", "hb", { title: "Third", ...md("# Third\n") });
  await b.pass();
  b.push({ "docs/plan.md": null, "docs/other.md": null });
  const removing = b.head().sha;
  b.clock += MIN;
  await b.pass();
  assert.deepEqual([b.mapping("hb").state, b.mapping("hb").reason], ["paused", "deletes"]);
  assert.deepEqual(posted(b, removing), [one("error", "Bikeshed paused docs")]);
});

test("a connection's own pause posts nothing, since it may be GitHub that refuses", async () => {
  const w = world({ maps: ["hb", "ben"] });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  const asked = statusPosts(w).length;
  w.gh.state.protected = { 101: { main: "Protected branch update failed" } };
  Object.assign(w.mapping("ben-notes"), { state: "paused", reason: "by-owner" });
  w.publish("plan", "hb", md("# Plan, second\n"));
  w.clock += MIN;
  await quietly(() => w.pass());
  assert.deepEqual([w.conn().state, w.conn().reason], ["paused", "protected"]);
  assert.equal(statusPosts(w).length, asked, "nothing posted, not even the folder's own pause");
});

test("arriving makes it pending \"Bikeshed is bringing in 40 more\"", async () => {
  const w = world();
  w.push(Object.fromEntries(Array.from({ length: 140 }, (_, n) => [`docs/p${String(n).padStart(3, "0")}.md`, `# P${n}\n`])));
  const pushed = w.head().sha;
  await w.pass();
  assert.equal(w.mapping("hb").arriving, undefined, "all came in");
  assert.deepEqual(said(w, pushed), [["pending", "Bikeshed is bringing in 40 more"], ["success", "Synced with Bikeshed"]], "said while they came, then when they had");
});

test("an import that left comments says so, and a later pass at the head keeps it", async () => {
  const w = await sentPlan();
  for (const t of ["t1", "t2"]) w.store.set(`docs/plan/versions/v1/annotations/${t}`, { resolved: false, anchor: { exact: "Plan" }, authorEmail: "ben@example.com" });
  w.store.set("docs/plan/versions/v1/annotations/t3", { resolved: true, anchor: { exact: "Plan" }, authorEmail: "ben@example.com" });
  w.push({ "docs/plan.md": "# Plan, edited on GitHub\n" });
  const pushed = w.head().sha;
  await w.pass();
  assert.equal(w.store.get(`docs/plan/versions/${w.doc("plan").currentVersion}`).threadsLeftBehind, 2);
  assert.deepEqual(said(w, pushed), [["success", "Synced with Bikeshed; 2 open comments stay on earlier versions"]]);
  // A later pass at the same head imports nothing: what it said stands, so nothing flips.
  w.clock += MIN;
  await w.kick("op", "hb", "syncNow");
  assert.equal(statusPosts(w).length, 1, "nothing new to say");
  // One with something else to say at that head still says it.
  w.publish("keys", "hb", { title: "Keys", files: { "index.md": "# Keys\n", "index.html": "<p>Keys</p>", "AGENTS.md": `Deploy with ${token()}\n` }, format: "markdown", entry: "index.html", sourceEntry: "index.md" });
  w.clock += MIN;
  await w.pass();
  assert.equal(w.head().sha, pushed, "nothing committed");
  assert.deepEqual(said(w, pushed).at(-1), ["failure", "Bikeshed: 1 not synced; 2 open comments stay on earlier versions"]);
  // A commit of Bikeshed's own is no import: its status leaves them out.
  w.publish("plan", "hb", md("# Plan, from Bikeshed\n"));
  w.clock += MIN;
  await w.pass();
  assert.notEqual(w.head().sha, pushed);
  assert.deepEqual(said(w, w.head().sha), [["failure", "Bikeshed: 1 not synced"]]);
});

/** Plan, sent, with `n` open threads on its current version, then edited on GitHub: the head whose import leaves them behind. */
function threadsThenEdit(w, n, text = "# Plan, edited on GitHub\n") {
  const v = w.doc("plan").currentVersion;
  for (let i = 0; i < n; i++) w.store.set(`docs/plan/versions/${v}/annotations/t${v}-${i}`, { resolved: false, anchor: { exact: "Plan" }, authorEmail: "ben@example.com" });
  w.push({ "docs/plan.md": text });
  return w.head().sha;
}

test("an import whose status post failed still says its comments on the next pass at that head", async () => {
  const w = await sentPlan();
  w.gh.state.fail["/repositories/101/statuses/"] = 502;
  const before = w.conn().status;
  const pushed = threadsThenEdit(w, 2);
  await quietly(() => w.pass());
  assert.equal(w.doc("plan").currentVersion, "v2", "GitHub's edit came in");
  assert.deepEqual([w.conn().status, posted(w, pushed)], [before, []], "GitHub took nothing");
  assert.deepEqual(w.conn().leftBehind, { head: pushed, count: 2 }, "counted with the version");
  delete w.gh.state.fail["/repositories/101/statuses/"];
  w.clock += MIN;
  await w.kick("op", "hb", "syncNow");
  assert.deepEqual(said(w, pushed), [["success", "Synced with Bikeshed; 2 open comments stay on earlier versions"]]);
});

test("an import whose loop handed over before posting still says its comments on the next pass at that head", async () => {
  const w = await sentPlan();
  const pushed = threadsThenEdit(w, 2);
  assert.equal((await w.pass({ deadlineMs: 0 })).outcome, "continued", "it handed over");
  assert.equal(w.doc("plan").currentVersion, "v2", "after GitHub's edit came in");
  assert.deepEqual(statusPosts(w), [], "and before any status");
  w.clock += MIN;
  await w.pass();
  assert.deepEqual(said(w, pushed), [["success", "Synced with Bikeshed; 2 open comments stay on earlier versions"]]);
});

test("comments the 140 characters left out come back at that head once the pause that crowded them out lifts", async () => {
  const w = world({ maps: ["hb", "ben"] });
  const long = "a-long-folder-name/".repeat(5) + "end";
  Object.assign(w.mapping("ben-notes"), { state: "paused", reason: "by-owner", path: long });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  w.clock += MIN;
  const pushed = threadsThenEdit(w, 2);
  await w.pass();
  assert.deepEqual(said(w, pushed), [["error", `Bikeshed paused ${long}`]], "the path fits, its comments don't");
  Object.assign(w.mapping("ben-notes"), { state: "connected", path: "ben" });
  delete w.mapping("ben-notes").reason;
  w.clock += MIN;
  await w.pass();
  assert.equal(w.head().sha, pushed, "the same head");
  assert.deepEqual(said(w, pushed).at(-1), ["success", "Synced with Bikeshed; 2 open comments stay on earlier versions"]);
});

test("a new head starts its own count: one that leaves no comments says none, and the next counts only its own", async () => {
  const w = await sentPlan();
  const first = threadsThenEdit(w, 2);
  await w.pass();
  assert.deepEqual(said(w, first), [["success", "Synced with Bikeshed; 2 open comments stay on earlier versions"]]);
  w.clock += MIN;
  const second = threadsThenEdit(w, 0, "# Plan, edited again\n");
  await w.pass();
  assert.equal(w.doc("plan").currentVersion, "v3");
  assert.deepEqual(said(w, second), [["success", "Synced with Bikeshed"]], "nothing left behind by this head's import");
  w.clock += MIN;
  const third = threadsThenEdit(w, 1, "# Plan, edited a third time\n");
  await w.pass();
  assert.deepEqual(w.conn().leftBehind, { head: third, count: 1 });
  assert.deepEqual(said(w, third), [["success", "Synced with Bikeshed; 1 open comment stays on an earlier version"]], "its own, not the first head's too");
});

test("a refused status pauses nothing and isn't asked again within the hour", async () => {
  const w = world();
  w.gh.state.fail["/repositories/101/statuses/"] = 403;
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  const logged = await quietly(() => w.pass());
  assert.equal(w.files()["docs/plan.md"], "# Plan\n", "the push went");
  assert.deepEqual([w.conn().state, w.mapping("hb").state, w.conn().status], ["active", "connected", undefined], "nothing paused, and nothing said");
  assert.equal(w.conn().statusRefusedAt, w.clock);
  assert.equal(statusPosts(w).length, 1, "the first refusal stops the second");
  assert.ok(logged.some((l) => l.includes("[github] status refused") && l.includes("403")), logged.join("\n"));
  const refusedAt = w.clock;
  // Within the hour, a pass with something to say asks nothing.
  w.publish("plan", "hb", md("# Plan, second\n"));
  w.clock = refusedAt + 59 * MIN;
  await w.pass();
  assert.equal(w.files()["docs/plan.md"], "# Plan, second\n");
  assert.equal(statusPosts(w).length, 1, "not asked again within the hour");
  // GitHub refusing with 404 is a refusal too; once the hour has passed it is asked again.
  w.gh.state.fail["/repositories/101/statuses/"] = 404;
  w.publish("plan", "hb", md("# Plan, third\n"));
  w.clock = refusedAt + 61 * MIN;
  await quietly(() => w.pass());
  assert.equal(statusPosts(w).length, 2);
  assert.equal(w.conn().statusRefusedAt, w.clock);
  // The App given statuses again: the next try after the hour says it, and the refusal is forgotten.
  delete w.gh.state.fail["/repositories/101/statuses/"];
  w.publish("plan", "hb", md("# Plan, fourth\n"));
  w.clock += 61 * MIN;
  await w.pass();
  assert.deepEqual(said(w, w.head().sha), [["success", "Synced with Bikeshed"]]);
  assert.equal(w.conn().statusRefusedAt, undefined);
});

test("any other failure to post is logged, changes nothing, and the next pass tries again", async () => {
  const w = world();
  w.gh.state.fail["/repositories/101/statuses/"] = 502;
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  const logged = await quietly(() => w.pass());
  assert.deepEqual([w.conn().state, w.conn().status, w.conn().statusRefusedAt, w.conn().retryAt], ["active", undefined, undefined, undefined]);
  assert.equal(w.files()["docs/plan.md"], "# Plan\n");
  assert.ok(logged.some((l) => l.includes("[github] status not posted")), logged.join("\n"));
  delete w.gh.state.fail["/repositories/101/statuses/"];
  w.clock += MIN;
  await w.kick("op", "hb", "syncNow");
  assert.deepEqual(said(w, w.head().sha), [["success", "Synced with Bikeshed"]]);
});

test("the description GitHub is sent never passes 140 characters, even for a long path", async () => {
  const w = world({ maps: ["hb", "ben"] });
  const long = Array.from({ length: 20 }, (_, i) => `a-long-folder-name-${i}`).join("/");
  Object.assign(w.mapping("ben-notes"), { state: "paused", reason: "by-owner", path: long });
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  const [s] = posted(w, w.head().sha);
  assert.equal(s.state, "error", "GitHub took it");
  assert.ok(s.description.length <= 140 && s.description.startsWith("Bikeshed paused a-long-folder-name-0/"), s.description);
});

test("target_url only with one mapping, and only ever the folder in Bikeshed", async () => {
  const w = world();
  w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await w.pass();
  for (const r of statusPosts(w)) assert.deepEqual(r.json, { state: "success", description: "Synced with Bikeshed", context: "bikeshed/sync", target_url: `${ORIGIN}/folder/hb` });
  const v = world({ maps: ["hb", "ben"] });
  v.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
  await v.pass();
  assert.ok(statusPosts(v).length > 0);
  for (const r of statusPosts(v)) assert.deepEqual(r.json, { state: "success", description: "Synced with Bikeshed", context: "bikeshed/sync" });
});

test("a status changes nothing in Bikeshed: the documents, records, mappings and folders are as a pass that posts none leaves them", async () => {
  const run = async (silent) => {
    const w = world();
    // Refused a minute ago: this pass asks GitHub nothing about a status, and reads nothing for one.
    if (silent) w.store.get(CONN).statusRefusedAt = w.clock - MIN;
    w.publish("plan", "hb", { title: "Plan", ...md("# Plan\n") });
    await w.pass();
    assert.equal(statusPosts(w).length, silent ? 0 : 2);
    return JSON.stringify([...w.store.entries()].filter(([p]) => !p.startsWith("githubKicks/") && p !== CONN).sort());
  };
  assert.equal(await run(false), await run(true));
});
