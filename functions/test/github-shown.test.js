// SPDX-License-Identifier: Apache-2.0
// What a page that came from GitHub loose shows, where each of its files sits in its version, and which page writes a file several show (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");

const lib = () => require("../lib/lib/github/shown.js");
const blob = () => ({ type: "blob", mode: "100644", sha: "a".repeat(40) });
const entriesOf = (...paths) => new Map(paths.map((p) => [p, blob()]));

// --- An address, resolved ---------------------------------------------------------------

test("resolveShown takes an address relative to the file that names it, its query and fragment dropped and its escapes read", () => {
  const { resolveShown } = lib();
  assert.equal(resolveShown("../img/map.png", "docs/policies/travel.md", "docs"), "docs/img/map.png");
  assert.equal(resolveShown("./img/a.png?v=2#top", "docs/a.md", "docs"), "docs/img/a.png");
  assert.equal(resolveShown("img/my%20map.png", "docs/a.md", "docs"), "docs/img/my map.png");
  assert.equal(resolveShown("img//a.png", "docs/a.md", ""), "docs/img/a.png");
  assert.equal(resolveShown("a.png", "a.md", ""), "a.png", "at the repository's root, a mapping of the whole repository");
});

test("resolveShown gives nothing for another site, a scheme, a rooted address, data:, a bad escape, or anything outside the mapping", () => {
  const { resolveShown } = lib();
  for (const url of ["https://x.example/a.png", "//x.example/a.png", "/img/a.png", "data:image/png;base64,iVBOR", "mailto:a@example.com", "javascript:alert(1)", "#top", "?v=1", "", "img/%zz.png", "img/a%2Fb.png"]) {
    assert.equal(resolveShown(url, "docs/a.md", "docs"), null, url);
  }
  assert.equal(resolveShown("../../a.png", "docs/a.md", ""), null, "above the repository");
  assert.equal(resolveShown("../other/a.png", "docs/a.md", "docs"), null, "outside the mapping, a ../ that leaves its root");
  assert.equal(resolveShown("../docs2/a.png", "docs/a.md", "docs"), null, "a sibling whose name starts with the mapping's is outside it");
});

// --- What a page shows ---------------------------------------------------------------------

test("shownFrom keeps what the branch holds and may be shown, once each, in the order the page shows them", () => {
  const { shownFrom } = lib();
  const entries = entriesOf("docs/img/a.png", "docs/img/b.png", "docs/css/site.css");
  const text = '![b](img/b.png)\n<img src="img/a.png">\n![b again](img/b.png)\n<link rel=stylesheet href="css/site.css">\n![gone](img/gone.png)';
  assert.deepEqual(shownFrom(text, "markdown", "docs/a.md", entries, "docs", () => true), ["docs/img/b.png", "docs/img/a.png", "docs/css/site.css"]);
  assert.deepEqual(shownFrom(text, "markdown", "docs/a.md", entries, "docs", (p) => p !== "docs/img/a.png"), ["docs/img/b.png", "docs/css/site.css"], "what may not be shown is left out");
});

test("a reference outside the mapping, to a page, into a bundle, or a data: URL brings nothing", () => {
  const { shownFrom, eligibility } = lib();
  const entries = entriesOf("docs/img/a.png", "other/b.png", "docs/about.md", "docs/guide/index.md", "docs/guide/c.png", "docs/.hidden/d.png", "docs/x/_design/e.css", "docs/ignored/f.png");
  entries.set("docs/link.png", { type: "blob", mode: "120000", sha: "b".repeat(40) });
  const eligible = eligibility({ root: "docs", entries, ignored: (p) => p.startsWith("docs/ignored/"), directories: ["docs/guide"] });
  const text = [
    "![a](img/a.png)",
    "![outside](../other/b.png)",
    "![page](about.md)",
    "![bundle](guide/c.png)",
    "![data](data:image/png;base64,iVBORw0KGgo=)",
    "![hidden](.hidden/d.png)",
    "![generated](x/_design/e.css)",
    "![ignored](ignored/f.png)",
    "![link](link.png)",
  ].join("\n");
  assert.deepEqual(shownFrom(text, "markdown", "docs/a.md", entries, "docs", eligible), ["docs/img/a.png"]);
});

test("at most 200 files and 2 levels: a page's own, then what its stylesheets show, never what those show", async () => {
  const { scanShown, SHOWN_MAX } = lib();
  assert.equal(SHOWN_MAX, 200);
  const css = {
    "docs/a.css": '@import "b.css"; .x { background: url(img/from-a.png) }',
    "docs/b.css": "@font-face { src: url(fonts/deep.woff2) }",
  };
  const entries = entriesOf("docs/a.css", "docs/b.css", "docs/img/from-a.png", "docs/fonts/deep.woff2");
  const read = async (p) => css[p] ?? null;
  const shown = await scanShown("docs/p.html", '<link rel="stylesheet" href="a.css">', read, entries, "docs", () => true);
  assert.deepEqual(shown, ["docs/a.css", "docs/b.css", "docs/img/from-a.png"], "b.css comes in as a.css shows it, but what b.css shows is a third level");

  const many = Array.from({ length: 205 }, (_, i) => `docs/img/${String(i).padStart(3, "0")}.png`);
  const lots = entriesOf(...many, "docs/a.css", "docs/img/from-a.png");
  const text = ['<link rel="stylesheet" href="a.css">', ...many.map((p) => `<img src="${p.slice("docs/".length)}">`)].join("\n");
  const capped = await scanShown("docs/p.html", text, async (p) => (p === "docs/a.css" ? css[p] : null), lots, "docs", () => true);
  assert.equal(capped.length, 200);
  assert.deepEqual(capped.slice(0, 2), ["docs/a.css", "docs/img/000.png"]);
  assert.equal(capped.includes("docs/img/from-a.png"), false, "the page's own fill the 200 first");
});

// --- One writer ------------------------------------------------------------------------------

test("assignWriters keeps a file's writer while its record writes it, and otherwise gives it to the first page by path that shows it", () => {
  const { assignWriters } = lib();
  const shows = {
    b: { page: "docs/b.md", shown: ["docs/img/map.png", "docs/img/b.png"] },
    a: { page: "docs/a.md", shown: ["docs/img/map.png"] },
    z: { page: "docs/A.md", shown: ["docs/img/b.png"] },
  };
  assert.deepEqual(assignWriters(shows, {}), { "docs/img/map.png": "a", "docs/img/b.png": "z" }, "code-unit order: A before a before b");
  assert.deepEqual(assignWriters(shows, { "docs/img/map.png": "b" }), { "docs/img/map.png": "b", "docs/img/b.png": "z" }, "the writer stays while its record writes it");
  assert.deepEqual(assignWriters({ __proto__: null, x: { page: "p.md", shown: ["__proto__"] } }, {}), Object.fromEntries([["__proto__", "x"]]), "a path is a path, whatever it is called");
});

test("two pages arriving in one pass that show one new file: exactly one writes it", () => {
  const { assignWriters } = lib();
  const shows = { "travel-2": { page: "docs/b/travel.md", shown: ["docs/img/map.png"] }, travel: { page: "docs/a/travel.md", shown: ["docs/img/map.png"] } };
  const writers = assignWriters(shows, {});
  assert.deepEqual(writers, { "docs/img/map.png": "travel" });
  assert.deepEqual(assignWriters(Object.fromEntries(Object.entries(shows).reverse()), {}), writers, "whatever order they are given in");
});

// --- The version --------------------------------------------------------------------------------

test("a loose page's version sits at the lowest directory it and what it shows share, the page at its own path there, or index.* at its root", () => {
  const { versionRoot, relIn, pageRelIn } = lib();
  assert.equal(versionRoot("docs/policies/travel.md", ["docs/img/map.png"]), "docs");
  assert.equal(versionRoot("docs/pricing.html", ["docs/css/site.css", "docs/fonts/a.woff2"]), "docs");
  assert.equal(versionRoot("docs/notes.md", []), "docs", "with nothing shown, the page's own directory");
  assert.equal(versionRoot("a/b.md", ["c/d.png"]), "");
  assert.equal(relIn("docs", "docs/img/map.png"), "img/map.png");
  assert.equal(relIn("", "img/map.png"), "img/map.png");
  assert.equal(pageRelIn("docs/policies/travel.md", "docs"), "policies/travel.md");
  assert.equal(pageRelIn("docs/pricing.html", "docs"), "index.html");
  assert.equal(pageRelIn("docs/notes.md", "docs"), "index.md");
  assert.equal(pageRelIn("docs/Notes.MARKDOWN", "docs"), "index.md");
});

test("placedAt finds each recorded file's place in the version: beneath a base it was laid out from first, else by the longest path it ends with", () => {
  const { placedAt } = lib();
  const got = placedAt(["docs/img/a.png", "notes/img/new.png", "elsewhere/deep/x/b.png"], ["img/a.png", "img/new.png", "x/b.png", "b.png", "unused.png"], ["notes", "docs"]);
  assert.deepEqual(Object.fromEntries(got), { "docs/img/a.png": "img/a.png", "notes/img/new.png": "img/new.png", "elsewhere/deep/x/b.png": "x/b.png" });
  assert.deepEqual(Object.fromEntries(placedAt(["docs/a.png", "docs/docs/a.png"], ["a.png", "docs/a.png"], ["docs"])), { "docs/a.png": "a.png", "docs/docs/a.png": "docs/a.png" }, "a base first, so a path that ends with another rel isn't taken for it");
  assert.deepEqual(Object.fromEntries(placedAt(["gone/z.png"], ["a.png"], [""])), {}, "a file its version no longer holds has no place in it");
});

// --- The hand-over -------------------------------------------------------------------------------

test("handOver gives a file no record writes any more to the first page by path holding it as a copy, with that copy's agreed hash", () => {
  const { handOver } = lib();
  const records = new Map([
    ["b", { path: "docs/b.md", paths: { "docs/b.md": "1".repeat(40) }, shown: { base: "docs", copies: { "docs/img/map.png": "2".repeat(40) } } }],
    ["c", { path: "docs/c.md", paths: { "docs/c.md": "3".repeat(40) }, shown: { base: "docs", copies: { "docs/img/map.png": "4".repeat(40) } } }],
    ["d", { path: "docs/d.md", paths: { "docs/d.md": "5".repeat(40), "docs/img/kept.png": "6".repeat(40) }, shown: { base: "docs", copies: {} } }],
    ["e", { path: "docs/e.md", paths: { "docs/e.md": "7".repeat(40) }, shown: { base: "docs", copies: { "docs/img/kept.png": "6".repeat(40) } } }],
  ]);
  const out = handOver(records, () => true);
  assert.deepEqual([...out.keys()], ["b"]);
  assert.deepEqual(out.get("b"), { paths: { "docs/b.md": "1".repeat(40), "docs/img/map.png": "2".repeat(40) }, copies: {} });
  assert.deepEqual([...handOver(records, (id) => id !== "b").keys()], ["c"], "only a page still here takes it");
  records.set("w", { path: "docs/a.md", paths: { "docs/a.md": "8".repeat(40), "docs/img/map.png": "9".repeat(40) }, shown: { base: "docs", copies: {} } });
  assert.deepEqual([...handOver(records, () => true).keys()], [], "nothing moves while a record writes it");
});

test("handOver gives nothing a page still writes by its version, nor anything .bikeshedignore leaves out (ruling 4b-R46)", () => {
  const { handOver } = lib();
  const records = new Map([
    // Put back let a's record go of its files: its version still writes the picture, which b holds a copy of.
    ["a", { path: "docs/a.md", paths: {}, shown: { base: "docs", copies: {} } }],
    ["b", { path: "docs/b.md", paths: { "docs/b.md": "1".repeat(40) }, shown: { base: "docs", copies: { "docs/img/map.png": "2".repeat(40), "docs/img/left.png": "3".repeat(40) } } }],
  ]);
  assert.deepEqual([...handOver(records, () => true).keys()], ["b"], "with nothing said, b takes both");
  const out = handOver(records, () => true, { writing: new Map([["docs/img/map.png", "a"]]), skip: (p) => p === "docs/img/left.png" });
  assert.deepEqual([...out.keys()], [], "a keeps its picture, and the one the line leaves out goes to nobody");
});

test("writesOf: what a loose page's version writes but its record doesn't name, each where its layout puts it, its page and its copies aside (ruling 4b-R46)", () => {
  const { writesOf } = lib();
  const rels = ["index.md", "img/map.png", "img/own.png", "css/site.css"];
  // Put back let its record go of every file: all but its page and its copy are its to write, beside the page at its version's root.
  assert.deepEqual(writesOf({ path: "docs/a.md", paths: {}, shown: { base: "docs", copies: { "docs/img/map.png": "1".repeat(40) } } }, rels, "index.md", "docs/a.md"), ["docs/css/site.css", "docs/img/own.png"]);
  // A file its record names already is no claim; nor, once Bikeshed moved the page, is any it wrote where it was.
  assert.deepEqual(writesOf({ path: "docs/a.md", paths: { "docs/a.md": "2".repeat(40), "docs/img/own.png": "3".repeat(40) }, shown: { base: "docs", copies: {} } }, rels, "index.md", "docs/a.md"), ["docs/css/site.css", "docs/img/map.png"]);
  assert.deepEqual(writesOf({ path: "docs/a.md", paths: {}, shown: { base: "docs", copies: {} } }, ["sub/a.md", "img/x.png"], "sub/a.md", "docs/sub/a.md"), ["docs/img/x.png"], "a page below its version's root leaves the root where it was");
});

// --- A copy, compared --------------------------------------------------------------------------------

test("copyStates: a copy changed only in Bikeshed is shared-file, one GitHub changed to something else too is changed-on-github, and one Bikeshed dropped or left alone is neither", () => {
  const { copyStates } = lib();
  const A = "a".repeat(40);
  const B = "b".repeat(40);
  const G = "c".repeat(40);
  const copies = { "docs/one.png": A, "docs/two.png": A, "docs/three.png": A, "docs/four.png": A, "docs/five.png": A, "docs/six.png": A, "docs/seven.png": A, "docs/eight.png": A };
  const bikeshed = new Map([["docs/one.png", B], ["docs/two.png", B], ["docs/three.png", A], ["docs/four.png", G], ["docs/six.png", B], ["docs/seven.png", null], ["docs/eight.png", null]]);
  const github = new Map([["docs/one.png", A], ["docs/two.png", G], ["docs/three.png", G], ["docs/four.png", G], ["docs/five.png", G], ["docs/six.png", A], ["docs/seven.png", G], ["docs/eight.png", A]]);
  assert.deepEqual(copyStates(copies, bikeshed, github, (p) => p === "docs/six.png"), {
    // One too large to compare (null) is too large for GitHub to hold, so never the bytes agreed: Bikeshed's change while GitHub has
    // what was agreed, and a change on both sides once GitHub has something else too (ruling 4b-R52).
    shared: ["docs/eight.png", "docs/one.png"],
    changed: ["docs/seven.png", "docs/three.png", "docs/two.png"],
    // What its record keeps once the pass agrees them: both sides holding the same new bytes agree them, a copy its version no longer
    // holds is no copy of it any more, and one left alone, or too large to compare, stays as it was.
    copies: { "docs/eight.png": A, "docs/four.png": G, "docs/one.png": A, "docs/seven.png": A, "docs/six.png": A, "docs/three.png": A, "docs/two.png": A },
  });
});

// --- The layout read back (ruling 4b-R2) ---------------------------------------------------------

/** A 32-bit generator (mulberry32), as the classifier's own property uses. */
function prng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test("a loose layout classifies back as the same loose page with the same name, and its other files are eligible shown files, never units", () => {
  const { classify, fileNameOf } = require("../lib/lib/github/classify.js");
  const { layoutOf } = require("../lib/lib/github/layout.js");
  const { nameKey } = require("../lib/lib/github/names.js");
  const { versionRoot, relIn, pageRelIn, eligibility } = lib();
  const join = (...parts) => parts.filter((p) => p !== "").join("/");
  const STEMS = ["travel", "Pricing", "notes", "índice", "a b", "2026", "README"];
  const DIRS = ["", "guides", "guides/deep", "policies"];
  const ASSETS = ["img/a.png", "a.png", "css/site.css", "fonts/f.woff2", "js/app.js", "media/clip.mp4"];
  let pages = 0;
  let shown = 0;
  for (let seed = 20261206; seed < 20261206 + 300; seed++) {
    const r = prng(seed);
    const pick = (xs) => xs[Math.floor(r() * xs.length)];
    const root = pick(["", "docs"]);
    const entries = new Map();
    const want = [];
    const used = new Map();
    for (let i = 1 + Math.floor(r() * 4); i > 0; i--) {
      const dir = join(root, pick(DIRS));
      const markdown = r() < 0.5;
      const name = pick(STEMS) + (markdown ? pick([".md", ".markdown"]) : pick([".html", ".htm"]));
      const keys = used.get(dir) ?? new Set();
      if (keys.has(nameKey(name.replace(/\.[^.]+$/, "")))) continue;
      keys.add(nameKey(name.replace(/\.[^.]+$/, "")));
      used.set(dir, keys);
      const page = join(dir, name);
      // What it shows: beside it, beneath it, or in a directory beside one above it, never a page.
      const mine = [...new Set(ASSETS.filter(() => r() < 0.3).map((a) => join(pick([dir, root, join(root, "assets")]), a)))];
      const base = versionRoot(page, mine);
      const pageRel = pageRelIn(page, base);
      // As a compile names them: a Markdown page's rendering beside it, the entry, which is never sent.
      const rendered = pageRel.replace(/\.(md|markdown)$/i, ".html");
      const files = [{ rel: pageRel, size: 1 }, ...(markdown ? [{ rel: rendered, size: 1 }] : []), ...mine.map((p) => ({ rel: relIn(base, p), size: 1 }))];
      const out = layoutOf({
        kind: "document", format: markdown ? "markdown" : "html", fileName: name, dir, files, entry: markdown ? rendered : pageRel, sourceEntry: markdown ? pageRel : null, loose: { base, copies: [], at: {} },
      });
      assert.equal(out.directory, false, `seed ${seed}`);
      for (const { repoPath } of out.paths) entries.set(repoPath, blob());
      want.push({ page, name, kind: markdown ? "markdown" : "html", shown: mine });
    }
    const c = classify({ root, space: "document", entries, ignored: () => false, known: { folders: new Set(DIRS.map((d) => join(root, d))), claimed: new Set() } });
    const label = `seed ${seed}: ${JSON.stringify(want)}`;
    const got = c.units.map((u) => ({ path: u.path, page: u.page, kind: u.kind, files: u.files, fileName: fileNameOf(u) }));
    assert.deepEqual(got, want.map((w) => ({ path: w.page, page: w.page, kind: w.kind, files: [w.page], fileName: w.name })).sort((a, b) => (a.path < b.path ? -1 : 1)), label);
    assert.deepEqual(c.notSynced, [], label);
    const eligible = eligibility({ root, entries, ignored: () => false, directories: c.units.filter((u) => u.path !== u.page).map((u) => u.path) });
    for (const w of want) {
      for (const p of w.shown) {
        assert.ok(c.leftAlone.includes(p), `${label}: ${p} is no unit's`);
        assert.ok(eligible(p), `${label}: ${p} may be shown`);
      }
    }
    pages += want.length;
    shown += want.reduce((n, w) => n + w.shown.length, 0);
  }
  assert.ok(pages > 500 && shown > 500, `${pages} pages, ${shown} files shown`);
});

test("shownAgain: a copy no longer shown leaves, what the page writes stays, and what it newly shows beneath its root comes in, its own or a copy", () => {
  const { shownAgain } = lib();
  const got = shownAgain({
    docId: "b",
    shown: ["docs/img/new.png", "docs/img/theirs.png", "docs/img/kept.png", "other/out.png", "docs/img/taken.png"],
    root: "docs",
    writes: new Map([["docs/img/old.png", "img/old.png"]]),
    copies: new Map([["docs/img/kept.png", "img/kept.png"], ["docs/img/gone.png", "img/gone.png"]]),
    held: new Set(["index.md", "img/old.png", "img/kept.png", "img/gone.png", "img/taken.png"]),
    writers: { "docs/img/new.png": "b", "docs/img/theirs.png": "a", "docs/img/kept.png": "a", "other/out.png": "b", "docs/img/taken.png": "b" },
  });
  assert.deepEqual(got, {
    drop: [["docs/img/gone.png", "img/gone.png"]],
    add: [
      { path: "docs/img/new.png", rel: "img/new.png", copy: false },
      { path: "docs/img/theirs.png", rel: "img/theirs.png", copy: true },
    ],
  }, "a file outside its root, or at a path its version already holds for something else, doesn't come in");
});

test("eligibility and the classifier read a page alike: what one takes for a page, the other never shows", () => {
  const { classify } = require("../lib/lib/github/classify.js");
  const { eligibility } = lib();
  const names = ["a.md", "A.MD", "b.markdown", "c.html", "d.HTM", "e.htm", "f.mdx", "g.txt", "h.png", "README.md", "i.md.png", "j.html.bak", "k.Markdown", "l.shtml", "m.xhtml", "n.MarkDown"];
  let pages = 0;
  for (const name of names) {
    const path = `docs/${name}`;
    const entries = new Map([[path, blob()]]);
    const c = classify({ root: "docs", space: "document", entries, ignored: () => false, known: { folders: new Set(["docs"]), claimed: new Set() } });
    const page = c.units.some((u) => u.page === path) || c.notSynced.some((n) => n.path === path);
    if (page) pages += 1;
    assert.equal(eligibility({ root: "docs", entries, ignored: () => false, directories: [] })(path), !page, name);
  }
  assert.equal(pages, 9, "both readings meet pages and files that aren't");
});

test("versionRoom admits each file within its own cap and what a version holds, by the sizes GitHub lists, and a file that doesn't fit takes nothing", () => {
  const { versionRoom } = lib();
  const sizes = { "a.mp4": 90, "b.mp4": 120, "c.png": 30, "d.css": 30, "e.png": 1 };
  const room = versionRoom(1, 10, { files: 3, bytes: 140, fileCap: (p) => (p.endsWith(".css") ? 25 : 100) }, (p) => sizes[p]);
  assert.deepEqual(Object.keys(sizes).map((p) => room.admit(p)), [true, false, true, false, false], "b over its own cap, d over a stylesheet's, e past the three files a version holds here");
  assert.equal(room.bytes(), 130);
  const tight = versionRoom(1, 10, { files: 10, bytes: 101, fileCap: () => 100 }, (p) => sizes[p]);
  assert.deepEqual(["a.mp4", "c.png", "e.png"].map((p) => tight.admit(p)), [true, false, true], "c would pass what a version holds; e, after it, still fits");
});
