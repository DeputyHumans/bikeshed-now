// SPDX-License-Identifier: Apache-2.0
// A deep or a crowded repository is read in time that grows with its size, with the answers a plain reading gives (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { withFakeAdmin, fakeFirestore } = require("./fakes.js");
const { useWorldEnv, world, md } = require("./github-world.js");
const { SLACK } = require("./slack.js");

/** Required when a test runs, so a missing module fails the tests that use it and not the whole file. */
const lib = (name) => require(`../lib/lib/github/${name}.js`);

useWorldEnv();

const blob = (sha = "a".repeat(40)) => ({ sha, mode: "100644", type: "blob", size: 5 });
/** `n` pages in a directory `depth` directories beneath docs. */
const deep = (depth, n) => Array.from({ length: n }, (_, i) => `docs/${"x/".repeat(depth)}p${i}.md`);
const known = { folders: new Set(["docs"]), claimed: new Set() };
const classified = (paths, ignored = () => false) => lib("classify").classify({ root: "docs", space: "document", entries: new Map(paths.map((p) => [p, blob()])), ignored, known });
/** Runs `run`, which must be done in `ms`: several times what it takes, and a small part of what it took when each file asked about each directory above it. */
const within = async (ms, run) => {
  const started = performance.now();
  const out = await run();
  const took = performance.now() - started;
  assert.ok(took < ms * SLACK, `took ${took.toFixed(0)} ms, over ${ms * SLACK}`);
  return out;
};
/** The same numbers every run. */
const random = (seed) => (n) => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) % n;
};

test("what a directory is, is worked out once, from the one above it, however many paths run through it", () => {
  const asked = [];
  const at = lib("directories").perDirectory("docs", "top", (above, dir) => (asked.push(dir), `${above}>${dir.slice(dir.lastIndexOf("/") + 1)}`));
  assert.equal(at("docs"), "top");
  assert.equal(at("docs/a/b/c"), "top>a>b>c");
  for (let i = 0; i < 100; i++) assert.equal(at("docs/a/b/d"), "top>a>b>d");
  assert.equal(at("docs/a"), "top>a");
  assert.deepEqual(asked, ["docs/a", "docs/a/b", "docs/a/b/c", "docs/a/b/d"]);
  // What it makes may be undefined, and is still made once.
  const none = [];
  const nothing = lib("directories").perDirectory("", undefined, (_, dir) => void none.push(dir));
  nothing("a/b");
  nothing("a/b");
  assert.deepEqual(none, ["a", "a/b"]);
});

test("an index of paths and a run of sorted ones answer as comparing every two does", () => {
  const { PathIndex, SortedPaths } = lib("directories");
  const r = random(7);
  const path = () => Array.from({ length: 1 + r(5) }, () => ["a", "b", "ab", "a!", "__proto__"][r(5)]).join("/");
  const inside = (p, dir) => p.startsWith(`${dir}/`);
  for (let round = 0; round < 2_000; round++) {
    const entries = Array.from({ length: r(9) }, (_, id) => ({ key: path(), id }));
    const index = new PathIndex();
    for (const e of entries) index.add(e);
    const key = path();
    const clashes = (e, k) => e.key === k || inside(e.key, k) || inside(k, e.key);
    const ids = (list) => list.map((e) => e.id).sort((a, b) => a - b);
    assert.deepEqual(ids(index.against(key)), ids(entries.filter((e) => clashes(e, key))));
    for (const id of [0, 3]) {
      const is = (e) => e.id === id;
      assert.equal(index.someFrom(key, is), entries.some((e) => is(e) && (e.key === key || inside(e.key, key))));
      assert.equal(index.someAbove(key, is), entries.some((e) => is(e) && inside(key, e.key)));
    }
    // Joined, the same entries are together as joining every two that clash makes.
    const sets = (join) => {
      const of = entries.map((_, i) => i);
      join((a, b) => { const [x, y] = [of[a.id], of[b.id]]; of.forEach((v, i) => { if (v === Math.max(x, y)) of[i] = Math.min(x, y); }); });
      return of;
    };
    assert.deepEqual(sets((join) => index.joinClashing(join)), sets((join) => { for (const a of entries) for (const b of entries) if (a !== b && clashes(a, b.key)) join(a, b); }));
    const sorted = new SortedPaths(new Set(entries.map((e) => e.key)));
    for (const dir of [key, ""]) {
      const want = [...new Set(entries.map((e) => e.key))].filter((p) => dir === "" || inside(p, dir)).sort();
      assert.deepEqual(sorted.beneath(dir), want);
      assert.equal(sorted.any(dir), want.length > 0);
    }
  }
});

test("400 pages 800 directories deep are classified at once, each directory asked of the ignore file once", async () => {
  const asked = new Map();
  const c = await within(3_000, () => classified(deep(800, 400), (p) => (asked.set(p, (asked.get(p) ?? 0) + 1), false)));
  assert.deepEqual([c.units.length, c.folders.length, c.leftAlone.length], [400, 800, 0]);
  assert.deepEqual([asked.size, Math.max(...asked.values())], [1_200, 1]);
});

test("a path deeper than a call can nest is classified, not thrown on", () => {
  const c = classified(deep(4_000, 1));
  assert.deepEqual([c.units.length, c.folders.length], [1, 4_000]);
});

test("4,000 new pages beside 4,000 documents, and 4,000 pages that won't sync, are weighed by name and not one against another", async () => {
  const { planArrivals } = lib("arrivals");
  const held = Array.from({ length: 4_000 }, (_, i) => `q${i}.md`);
  const twins = Array.from({ length: 4_000 }, (_, i) => [`docs/t${i}.md`, `docs/T${i}.md`]).flat();
  const plan = await within(1_500, () =>
    planArrivals({
      mapping: { folderId: "R", path: "docs", space: "document" },
      classified: classified([...Array.from({ length: 4_000 }, (_, i) => `docs/p${i}.md`), "docs/Q7.md", ...twins]),
      folders: { R: { parentId: null, name: "R", dir: "docs" } },
      names: { R: { documents: held, folders: [] } },
      reservations: {},
      claimed: held.map((n) => `docs/${n}`),
    }),
  );
  assert.equal(plan.actions.length, 8_000);
  assert.equal(plan.notSynced.length, 4_001);
  assert.deepEqual(plan.notSynced.find((n) => n.path === "docs/Q7.md"), { path: "docs/Q7.md", reason: "taken-in-bikeshed", detail: ["q7.md"], folder: "R" });
});

/** The plan of one directory document whose files moved from `was` to `now`, every file of one content, and which add moves which delete. */
const moved = (was, now) => {
  const sha = "1".repeat(40);
  const plan = lib("outbound").planOutbound({
    items: [{ docId: "b", root: "hb", folder: "hb", state: "live", path: "docs/new", version: "v1", layout: { paths: now.map((repoPath) => ({ repoPath, gitSha: sha, size: 1 })) } }],
    records: { b: { paths: Object.fromEntries(was.map((p) => [p, sha])), version: "v1", root: "hb" } },
    github: Object.fromEntries(was.map((p) => [p, sha])),
  });
  return Object.fromEntries(plan.writes.filter((w) => w.from !== undefined).map((w) => [w.repoPath, w.from]));
};

test("6,000 identical files that moved pair with their own places, and not by comparing every two", async () => {
  const at = (dir) => Array.from({ length: 6_000 }, (_, i) => `docs/${dir}/x${i}/a.txt`);
  const from = await within(2_500, () => moved(at("old"), at("new")));
  assert.equal(Object.keys(from).length, 6_000);
  for (const [to, was] of Object.entries(from)) assert.equal(was, to.replace("/new/", "/old/"));
});

test("a moved file pairs with the one nearest its place, as weighing every two in order does", () => {
  const r = random(11);
  const tail = (a, b) => {
    const [x, y] = [a.split("/").reverse(), b.split("/").reverse()];
    let n = 0;
    while (n < x.length && n < y.length && x[n] === y[n]) n++;
    return n;
  };
  const byString = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  for (let round = 0; round < 500; round++) {
    const some = (dir) => [...new Set(Array.from({ length: 2 + r(7) }, () => `docs/${dir}/${Array.from({ length: r(4) }, () => ["a", "b", "c"][r(3)] + "/").join("")}f.txt`))];
    const [was, now] = [some("old"), some("new")];
    const pairs = now.flatMap((add) => was.map((del) => ({ add, del, n: tail(add, del) }))).sort((a, b) => b.n - a.n || byString(a.add, b.add) || byString(a.del, b.del));
    const want = {};
    const used = new Set();
    for (const { add, del } of pairs) if (!used.has(add) && !used.has(del)) (want[add] = del), used.add(add).add(del);
    assert.deepEqual(moved(was, now), Object.fromEntries(Object.entries(want).sort(([a], [b]) => byString(a, b))));
  }
});

test("a pass brings in 400 pages 400 directories deep, and the next does nothing, in seconds", async () => {
  const w = world();
  w.publish("a", "hb", md("# A\n"));
  await w.pass();
  w.push(Object.fromEntries(deep(400, 400).map((p) => [p, "same\n"])));
  const pages = () => [...w.store].filter(([p, d]) => /^docs\/[^/]+$/.test(p) && /^p\d+\.md$/.test(d.fileName)).length;
  assert.equal((await within(10_000, () => w.pass())).outcome, "done");
  assert.equal(pages(), 400);
  const before = [w.head().sha, w.store.size];
  assert.equal((await within(1_200, () => w.pass())).outcome, "done");
  assert.deepEqual([w.head().sha, w.store.size], before);
});

test("a deep folder renamed on GitHub moves whole, once, though each folder above its pages moved with it", async () => {
  const w = world();
  const was = deep(300, 100);
  w.push(Object.fromEntries(was.map((p) => [p, "same\n"])));
  await w.pass();
  const folders = () => [...w.store].filter(([p, d]) => /^folders\/[^/]+$/.test(p) && d.depth >= 1 && !d.trashed);
  const [before, docs] = [folders(), [...w.store.keys()].filter((p) => /^docs\/[^/]+$/.test(p)).sort()];
  const renames = Object.fromEntries(was.map((p) => [p, p.replace("docs/x/", "docs/y/")]));
  w.push({ ...Object.fromEntries(was.map((p) => [p, null])), ...Object.fromEntries(Object.values(renames).map((p) => [p, "same\n"])) }, { renames });
  assert.equal((await within(10_000, () => w.pass())).outcome, "done");
  assert.deepEqual(folders().map(([p]) => p).sort(), before.map(([p]) => p).sort(), "the same folders, none made");
  assert.deepEqual([...w.store.keys()].filter((p) => /^docs\/[^/]+$/.test(p)).sort(), docs, "the same documents");
  const names = before.map(([p, d]) => [d.name, w.store.get(p).name]);
  assert.equal(names.filter(([a, b]) => a !== b).length, 1, "one folder has a new name");
});

test("a folder's design is found with two reads however deep the folder, its nearest ancestor's first", async () => {
  const { folderDesign } = require("../lib/lib/design/apply.js");
  const ids = Array.from({ length: 300 }, (_, i) => `f${i}`);
  const seed = Object.fromEntries(ids.map((id, i) => [`folders/${id}`, { name: id, ancestors: ids.slice(0, i), ...(i === 3 || i === 9 ? { design: { id: `design-${i}` } } : {}) }]));
  const { db } = fakeFirestore(seed);
  const reads = [];
  const counted = {
    getAll: (...args) => (reads.push(args[args.length - 1]), db.getAll(...args)),
    collection: (name) => ({ doc: (id) => { const ref = db.collection(name).doc(id); return { ...ref, path: ref.path, get: () => (reads.push(id), ref.get()) }; } }),
  };
  await withFakeAdmin({ db }, async () => {
    assert.deepEqual(await folderDesign(counted, "f299"), { id: "design-9", from: "f9" });
    assert.deepEqual(reads, ["f299", { fieldMask: ["design"] }], "the folder, then every one above it at once, and of those only their design");
    assert.deepEqual(await folderDesign(counted, "f9"), { id: "design-9", from: "f9" });
    assert.deepEqual(await folderDesign(counted, "f5"), { id: "design-3", from: "f3" });
    assert.equal(await folderDesign(counted, "f2"), null);
    assert.equal(await folderDesign(counted, "f0"), null);
  });
});
