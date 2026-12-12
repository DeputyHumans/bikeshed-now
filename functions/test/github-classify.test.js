// SPDX-License-Identifier: Apache-2.0
// What a mapping's files on GitHub are to Bikeshed, by the layout table, and how that inverts where the send puts them (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");

/** Required when a test runs, so a missing module fails the tests that use it and not the whole file. */
const lib = () => require("../lib/lib/github/classify.js");
const { layoutOf } = require("../lib/lib/github/layout.js");
const { parseIgnore, ignoring } = require("../lib/lib/github/ignore.js");
const { nameKey, directoryForm } = require("../lib/lib/github/names.js");
const { isLeftOut } = require("../lib/lib/bundle.js");

const SHA = "a".repeat(40);
const blob = (sha = SHA) => ({ sha, mode: "100644", type: "blob" });
const link = () => ({ sha: "f".repeat(40), mode: "120000", type: "blob" });
const submodule = () => ({ sha: "e".repeat(40), mode: "160000", type: "commit" });
/** A branch's entries: a path alone is an ordinary file; a pair gives its entry. */
const branch = (paths) => new Map(paths.map((p) => (typeof p === "string" ? [p, blob()] : p)));

/** Classify `paths` under the mapping `docs` (or `root`), whose own folder is always known. */
function run(paths, { root = "docs", space = "document", ignored = () => false, folders = [], claimed = [] } = {}) {
  return lib().classify({ root, space, entries: branch(paths), ignored, known: { folders: new Set([root, ...folders]), claimed: new Set(claimed) } });
}

const unit = (kind, path, page, files) => {
  const at = path.lastIndexOf("/");
  return { kind, dir: at === -1 ? "" : path.slice(0, at), name: path.slice(at + 1), path, page, files: [...files].sort() };
};
const loose = (kind, path) => unit(kind, path, path, [path]);
const none = { units: [], folders: [], notSynced: [], leftAlone: [] };

// ── The design's Scenarios, a push under docs/ in a Documents mapping ───────────────────────────

test("policies/travel.md is a Markdown document in a folder policies, and the image beside it is left alone", () => {
  const c = run(["docs/policies/travel.md", "docs/policies/img/map.png"]);
  assert.deepEqual(c, { ...none, units: [loose("markdown", "docs/policies/travel.md")], folders: ["docs/policies"], leftAlone: ["docs/policies/img/map.png"] });
  assert.equal(lib().fileNameOf(c.units[0]), "travel.md");
});

test("AGENTS.md, CLAUDE.md, CONTRIBUTING.md, index.md and notes.markdown are each a Markdown document of that name", () => {
  const names = ["AGENTS.md", "CLAUDE.md", "CONTRIBUTING.md", "index.md", "notes.markdown"];
  const c = run(names.map((n) => `docs/${n}`));
  assert.deepEqual(c, { ...none, units: names.map((n) => loose("markdown", `docs/${n}`)) });
  assert.deepEqual(c.units.map(lib().fileNameOf), names);
});

test("guide/index.md with only images beside it is one Markdown bundle, guide, named guide.md", () => {
  const files = ["docs/guide/index.md", "docs/guide/img/a.png", "docs/guide/logo.svg"];
  const c = run(files);
  assert.deepEqual(c, { ...none, units: [unit("markdown-bundle", "docs/guide", "docs/guide/index.md", files)] });
  assert.equal(lib().fileNameOf(c.units[0]), "guide.md");
  // A root AGENTS.md or VOICE.md is the bundle's too.
  const withAgents = [...files, "docs/guide/AGENTS.md", "docs/guide/VOICE.md"];
  assert.deepEqual(run(withAgents).units, [unit("markdown-bundle", "docs/guide", "docs/guide/index.md", withAgents)]);
});

test("guide/ holding index.md and faq.md is a folder of two documents, index.md one like any other", () => {
  const c = run(["docs/guide/index.md", "docs/guide/faq.md", "docs/guide/a.png"]);
  assert.deepEqual(c, { ...none, units: [loose("markdown", "docs/guide/faq.md"), loose("markdown", "docs/guide/index.md")], folders: ["docs/guide"], leftAlone: ["docs/guide/a.png"] });
  // At any depth, and a nested AGENTS.md is no root one.
  for (const other of ["docs/guide/sub/more.md", "docs/guide/sub/AGENTS.md", "docs/guide/notes.markdown"]) {
    const d = run(["docs/guide/index.md", other]);
    assert.deepEqual(d.units.map((u) => u.path), [other, "docs/guide/index.md"].sort(), other);
    assert.ok(d.folders.includes("docs/guide"), other);
  }
});

test("site/index.html with CSS, JS and more pages is one HTML bundle, site, named site.html, holding them all", () => {
  const files = ["docs/site/index.html", "docs/site/about.html", "docs/site/notes.md", "docs/site/app.css", "docs/site/js/app.js"];
  const c = run(files);
  assert.deepEqual(c, { ...none, units: [unit("html-bundle", "docs/site", "docs/site/index.html", files)] });
  assert.equal(lib().fileNameOf(c.units[0]), "site.html");
  // index.htm does as well.
  assert.deepEqual(run(["docs/site/index.htm", "docs/site/a.png"]).units, [unit("html-bundle", "docs/site", "docs/site/index.htm", ["docs/site/index.htm", "docs/site/a.png"])]);
});

test("pricing.htm is an HTML document of that name", () => {
  const c = run(["docs/pricing.htm", "docs/plans.html"]);
  assert.deepEqual(c, { ...none, units: [loose("html", "docs/plans.html"), loose("html", "docs/pricing.htm")] });
  assert.deepEqual(c.units.map(lib().fileNameOf), ["plans.html", "pricing.htm"]);
});

test("README.md is a Markdown document, in the mapping's folder and in any other", () => {
  const c = run(["docs/README.md", "docs/guide/README.md", "docs/guide/a.md"]);
  assert.deepEqual(c.units, [loose("markdown", "docs/README.md"), loose("markdown", "docs/guide/README.md"), loose("markdown", "docs/guide/a.md")]);
});

test("in a Templates mapping, invoice/index.html with AGENTS.md is a template named invoice", () => {
  const files = ["docs/invoice/index.html", "docs/invoice/AGENTS.md", "docs/invoice/logo.png"];
  const c = run(files, { space: "template" });
  assert.deepEqual(c, { ...none, units: [unit("template", "docs/invoice", "docs/invoice/index.html", files)] });
  assert.equal(lib().fileNameOf(c.units[0]), "invoice");
});

test("in a Design systems mapping, acme/DESIGN.md with fonts is a design named acme, and what its build writes is left alone", () => {
  const files = ["docs/acme/DESIGN.md", "docs/acme/VOICE.md", "docs/acme/fonts/a.woff2"];
  const written = ["docs/acme/index.html", "docs/acme/exports/tailwind.css", "docs/acme/_design/tokens.css"];
  const c = run([...files, ...written], { space: "design" });
  assert.deepEqual(c, { ...none, units: [unit("design", "docs/acme", "docs/acme/DESIGN.md", files)], leftAlone: written.sort() });
  assert.equal(lib().fileNameOf(c.units[0]), "acme");
  // DESIGN.md in any case.
  assert.deepEqual(run(["docs/acme/design.md"], { space: "design" }).units, [unit("design", "docs/acme", "docs/acme/design.md", ["docs/acme/design.md"])]);
});

test("a file no page is, report.pdf, logo.png, a .txt or an .rst, is left alone", () => {
  const files = ["docs/report.pdf", "docs/logo.png", "docs/notes.txt", "docs/guide.rst"];
  assert.deepEqual(run(files), { ...none, leftAlone: files.sort() });
});

test("LICENSE, .github/ and package.json are left alone, pages in .github/ included", () => {
  const files = ["docs/LICENSE", "docs/package.json", "docs/.github/workflows/ci.yml", "docs/.github/PULL_REQUEST_TEMPLATE.md", "docs/.bikeshedignore"];
  assert.deepEqual(run(files), { ...none, leftAlone: files.sort() });
});

// ── The three spaces, row by row ───────────────────────────────────────────────────────────────

/** What one space makes of a fixture, in short: `kind path` for a unit, `reason path` for a page that doesn't sync. */
const short = (c) => [...c.units.map((u) => `${u.kind} ${u.path}`), ...c.notSynced.map((n) => `${n.reason} ${n.path}`)];

const ROWS = [
  {
    row: "a directory with index.html at its root",
    paths: ["docs/x/index.html", "docs/x/a.png"],
    document: ["html-bundle docs/x"],
    template: ["template docs/x"],
    design: ["not-a-design docs/x/index.html"],
  },
  {
    row: "a directory whose only Markdown page is index.md",
    paths: ["docs/x/index.md", "docs/x/a.png"],
    document: ["markdown-bundle docs/x"],
    template: ["template docs/x"],
    design: ["not-a-design docs/x/index.md"],
  },
  {
    row: "a directory with DESIGN.md at its root",
    paths: ["docs/x/DESIGN.md", "docs/x/fonts/a.woff2"],
    document: ["markdown docs/x/DESIGN.md"],
    template: ["template docs/x/DESIGN.md"],
    design: ["design docs/x"],
  },
  {
    row: "any other directory",
    paths: ["docs/x/notes.md", "docs/x/a.png"],
    document: ["markdown docs/x/notes.md"],
    template: ["template docs/x/notes.md"],
    design: ["not-a-design docs/x/notes.md"],
  },
  {
    row: "README.md directly in a folder, in any case",
    paths: ["docs/README.md", "docs/x/readme.markdown"],
    document: ["markdown docs/README.md", "markdown docs/x/readme.markdown"],
    template: ["not-a-template docs/README.md", "not-a-template docs/x/readme.markdown"],
    design: ["not-a-design docs/README.md", "not-a-design docs/x/readme.markdown"],
  },
  {
    row: "any other page directly in a folder",
    paths: ["docs/plan.md", "docs/deck.html", "docs/x.htm", "docs/y.markdown"],
    document: ["html docs/deck.html", "markdown docs/plan.md", "html docs/x.htm", "markdown docs/y.markdown"],
    template: ["template docs/deck.html", "template docs/plan.md", "template docs/x.htm", "template docs/y.markdown"],
    design: ["not-a-design docs/deck.html", "not-a-design docs/plan.md", "not-a-design docs/x.htm", "not-a-design docs/y.markdown"],
  },
];

for (const r of ROWS) {
  test(`each space's column: ${r.row}`, () => {
    for (const space of ["document", "template", "design"]) assert.deepEqual(short(run(r.paths, { space })), r[space], space);
  });
}

test("a single-page template is the page itself, named as its file", () => {
  const c = run(["docs/notes.md"], { space: "template" });
  assert.deepEqual(c.units, [loose("template", "docs/notes.md")]);
  assert.equal(lib().fileNameOf(c.units[0]), "notes.md");
});

// ── Every page is accounted for ────────────────────────────────────────────────────────────────

/** Every row above, and links, twins, ignored files and what a unit leaves out, in one repository. */
const EVERY_ROW = [
  "docs/policies/travel.md", "docs/policies/img/map.png",
  "docs/AGENTS.md", "docs/CLAUDE.md", "docs/CONTRIBUTING.md", "docs/index.md", "docs/notes.markdown", "docs/README.md",
  "docs/guide/index.md", "docs/guide/img/a.png",
  "docs/handbook/index.md", "docs/handbook/faq.md", "docs/handbook/sub/more.md",
  "docs/site/index.html", "docs/site/about.html", "docs/site/notes.md", "docs/site/app.css", "docs/site/_design/x.md", "docs/site/node_modules/m/README.md",
  "docs/invoice/index.html", "docs/invoice/AGENTS.md",
  "docs/acme/DESIGN.md", "docs/acme/fonts/a.woff2", "docs/acme/index.html", "docs/acme/exports/x.html",
  "docs/pricing.htm", "docs/report.pdf", "docs/LICENSE", "docs/.github/PULL_REQUEST_TEMPLATE.md",
  "docs/Plan.md", "docs/plan.md", "docs/Twins/a.md", "docs/twins/b.md", "docs/twins/c.png",
  ["docs/linked.md", link()], ["docs/site/linked.html", link()], ["docs/logo-link.png", link()], ["docs/vendor", submodule()],
  "docs/drafts/wip.md", "docs/scratch.tmp.md",
];
const IGNORE = ignoring(parseIgnore("drafts/\n*.tmp.md\n"));
const PAGE = /\.(md|markdown|html|htm)$/i;
const at = (p, path) => p === path || p.startsWith(path + "/");

test("every page is a unit's page, inside a unit, or at or beneath a not-synced path", () => {
  for (const space of ["document", "template", "design"]) {
    const c = run(EVERY_ROW, { space, ignored: IGNORE });
    const pages = EVERY_ROW.map((e) => (typeof e === "string" ? e : e[0])).filter((p) => PAGE.test(p));
    for (const p of pages) {
      // What every folder leaves out, a dot-path or node_modules/, and what .bikeshedignore matches, are no page of the mapping's.
      if (isLeftOut(p.slice("docs/".length)) || IGNORE(p, false)) {
        assert.ok(c.leftAlone.includes(p), `${space}: ${p} is left alone`);
        continue;
      }
      const ok = c.units.some((u) => u.page === p || u.files.includes(p) || at(p, u.path)) || c.notSynced.some((n) => at(p, n.path));
      assert.ok(ok, `${space}: ${p} is accounted for`);
    }
  }
});

test("every file is held by a unit, left alone, or not synced, and nothing a unit holds is anything else", () => {
  for (const space of ["document", "template", "design"]) {
    const c = run(EVERY_ROW, { space, ignored: IGNORE });
    const held = c.units.flatMap((u) => u.files);
    assert.equal(new Set(held).size, held.length, `${space}: no file is held twice`);
    for (const e of EVERY_ROW) {
      const p = typeof e === "string" ? e : e[0];
      const covered = c.notSynced.some((n) => at(p, n.path));
      const kinds = [held.includes(p), c.leftAlone.includes(p), covered && !c.leftAlone.includes(p)].filter(Boolean).length;
      assert.equal(kinds, 1, `${space}: ${p} is exactly one`);
      if (held.includes(p)) assert.ok(!covered, `${space}: ${p} is held and not synced`);
    }
    for (const u of c.units) assert.ok(u.files.includes(u.page), `${space}: ${u.path} holds its page`);
    for (const list of [c.units.map((u) => u.path), c.folders, c.notSynced.map((n) => n.path), c.leftAlone]) assert.deepEqual(list, [...list].sort(), `${space}: in path order`);
  }
});

// ── Links, submodules, .bikeshedignore and what a unit leaves out ──────────────────────────────

test("a page that is a link is not synced link-on-github, inside a bundle too; any other link and a submodule are left alone", () => {
  const c = run([["docs/x.md", link()], ["docs/img.png", link()], ["docs/vendor", submodule()], "docs/site/index.html", ["docs/site/about.html", link()], ["docs/site/a.png", link()]]);
  assert.deepEqual(c.units, [unit("html-bundle", "docs/site", "docs/site/index.html", ["docs/site/index.html"])]);
  assert.deepEqual(c.notSynced, [{ path: "docs/site/about.html", reason: "link-on-github" }, { path: "docs/x.md", reason: "link-on-github" }]);
  assert.deepEqual(c.leftAlone, ["docs/img.png", "docs/site/a.png", "docs/vendor"]);
  // A link named index.html makes no bundle: the directory is a folder.
  const d = run([["docs/site/index.html", link()], "docs/site/about.html"]);
  assert.deepEqual(short(d), ["html docs/site/about.html", "link-on-github docs/site/index.html"]);
});

test(".bikeshedignore: a matched file never comes in, and a directory whose page is matched is no bundle", () => {
  // Mapped at the repository's root, where the patterns are read from.
  const ignored = ignoring(parseIgnore("drafts/\n*.tmp.md\nsite/index.html\nguide/faq.md\n"));
  const d = run(["drafts/a.md", "x.tmp.md", "site/index.html", "site/about.html", "site/app.css", "guide/index.md", "guide/faq.md", "guide/a.png"], { root: "", ignored });
  assert.deepEqual(d.units, [unit("markdown-bundle", "guide", "guide/index.md", ["guide/index.md", "guide/a.png"]), loose("html", "site/about.html")]);
  assert.deepEqual(d.leftAlone, ["drafts/a.md", "guide/faq.md", "site/app.css", "site/index.html", "x.tmp.md"]);
  assert.deepEqual(d.folders, ["site"]);
  // A plain function asked of a directory alone leaves everything beneath it.
  const e = run(["docs/old/a.md", "docs/old/sub/b.md", "docs/new.md"], { ignored: (p, dir) => dir && p === "docs/old" });
  assert.deepEqual(short(e), ["markdown docs/new.md"]);
  assert.deepEqual(e.leftAlone, ["docs/old/a.md", "docs/old/sub/b.md"]);
});

test("a unit holds every file beneath it but what every folder leaves out and _design/", () => {
  const files = ["docs/site/index.html", "docs/site/exports/x.css", "docs/site/index.md"];
  const out = ["docs/site/.DS_Store", "docs/site/node_modules/x.js", "docs/site/_design/tokens.css", "docs/site/__MACOSX/x", "docs/site/Thumbs.db"];
  const c = run([...files, ...out]);
  assert.deepEqual(c, { ...none, units: [unit("html-bundle", "docs/site", "docs/site/index.html", files)], leftAlone: out.sort() });
  // A _design/ Markdown page makes no folder of a Markdown bundle either.
  assert.deepEqual(short(run(["docs/guide/index.md", "docs/guide/_design/DESIGN.md"])), ["markdown-bundle docs/guide"]);
});

// ── The mapping, and what Bikeshed already has ─────────────────────────────────────────────────

test("the mapping's own directory is a folder, whatever it holds, and nothing outside it counts", () => {
  const c = run(["docs/index.html", "docs/about.html", "Docs/x.md", "other/y.md", "docs"]);
  assert.deepEqual(c, { ...none, units: [loose("html", "docs/about.html"), loose("html", "docs/index.html")] });
  const r = run(["index.md", "a.png", "guide/index.md"], { root: "" });
  assert.deepEqual(r, { ...none, units: [unit("markdown-bundle", "guide", "guide/index.md", ["guide/index.md"]), loose("markdown", "index.md")], leftAlone: ["a.png"] });
});

test("a known folder with an index.html now at its root stays a folder", () => {
  const c = run(["docs/site/index.html", "docs/site/about.html", "docs/site/app.css"], { folders: ["docs/site"] });
  assert.deepEqual(c, { ...none, units: [loose("html", "docs/site/about.html"), loose("html", "docs/site/index.html")], folders: ["docs/site"], leftAlone: ["docs/site/app.css"] });
  // So does one whose only Markdown page is index.md, or that holds a DESIGN.md, and one above a known folder.
  assert.deepEqual(short(run(["docs/guide/index.md"], { folders: ["docs/guide"] })), ["markdown docs/guide/index.md"]);
  assert.deepEqual(short(run(["docs/acme/DESIGN.md"], { space: "design", folders: ["docs/acme"] })), ["not-a-design docs/acme/DESIGN.md"]);
  assert.deepEqual(short(run(["docs/site/index.html", "docs/site/sub/a.md"], { folders: ["docs/site/sub"] })), ["html docs/site/index.html", "markdown docs/site/sub/a.md"]);
});

test("claimed paths are never units", () => {
  // A one-file document's record, a directory document's (its files and its main path), and a rename waiting at GitHub's place.
  const claimed = ["docs/plan.md", "docs/guide", "docs/guide/index.md", "docs/guide/a.png", "docs/archive/old.md"];
  const c = run([...claimed.filter((p) => p !== "docs/guide"), "docs/new.md"], { claimed });
  assert.deepEqual(c, { ...none, units: [loose("markdown", "docs/new.md")] });
  // A directory holding a claimed file is never a unit: what else is there comes in as it would in a folder.
  const d = run(["docs/site/index.html", "docs/site/about.html", "docs/site/a.png"], { claimed: ["docs/site/about.html"] });
  assert.deepEqual(d, { ...none, units: [loose("html", "docs/site/index.html")], folders: ["docs/site"], leftAlone: ["docs/site/a.png"] });
});

test("a claimed directory accounts for everything beneath it: nothing there is a unit, a folder, a page that won't sync or left alone (ruling 4b-R20)", () => {
  // A record's main path with files beneath it is a directory document's: a page GitHub added there, a subdirectory, a dot-file
  // and a file .bikeshedignore matches are all its.
  const paths = ["docs/deck/index.html", "docs/deck/notes.md", "docs/deck/sub/index.md", "docs/deck/.DS_Store", "docs/deck/draft.tmp.md", ["docs/deck/link.md", link()]];
  const c = run(paths, { claimed: ["docs/deck"], ignored: (p) => p.endsWith(".tmp.md") });
  assert.deepEqual(c, none);
  // And it is no twin of anything beside it: a page of its name comes in, for the arrivals plan to weigh against Bikeshed's names.
  assert.deepEqual(short(run(["docs/deck/index.html", "docs/Deck.html"], { claimed: ["docs/deck"] })), ["html docs/Deck.html"]);
});

test("a synced design's index.html and exports/ on GitHub read the same on every pass over one head, reported nowhere (ruling 4b-R20)", () => {
  const sources = ["docs/acme/DESIGN.md", "docs/acme/fonts/a.woff2"];
  const written = ["docs/acme/index.html", "docs/acme/exports/x.html", "docs/acme/_design/tokens.css"];
  // The pass that brings it in: what its build writes is left alone, and no page of it is reported.
  const first = run([...sources, ...written], { space: "design" });
  assert.deepEqual(first, { ...none, units: [unit("design", "docs/acme", "docs/acme/DESIGN.md", sources)], leftAlone: [...written].sort() });
  // Every pass after, its record claims its files and its directory: nothing of it is anything here, and the next pass agrees.
  const claimed = ["docs/acme", ...sources];
  const next = run([...sources, ...written], { space: "design", claimed });
  assert.deepEqual(next, none);
  assert.deepEqual(run([...sources, ...written], { space: "design", claimed }), next);
  assert.deepEqual(next.notSynced, first.notSynced);
});

test("a synced HTML bundle's _design/ page on GitHub reads the same on every pass over one head, reported nowhere (ruling 4b-R20)", () => {
  const files = ["docs/site/index.html", "docs/site/app.css"];
  const first = run([...files, "docs/site/_design/x.html"]);
  assert.deepEqual(first, { ...none, units: [unit("html-bundle", "docs/site", "docs/site/index.html", files)], leftAlone: ["docs/site/_design/x.html"] });
  const claimed = ["docs/site", ...files];
  const next = run([...files, "docs/site/_design/x.html"], { claimed });
  assert.deepEqual(next, none);
  assert.deepEqual(run([...files, "docs/site/_design/x.html"], { claimed }), next);
  assert.deepEqual(next.notSynced, first.notSynced);
});

// ── Case twins ─────────────────────────────────────────────────────────────────────────────────

test("Plan.md and plan.md keep Plan.md", () => {
  const c = run(["docs/Plan.md", "docs/plan.md"]);
  assert.deepEqual(c, { ...none, units: [loose("markdown", "docs/Plan.md")], notSynced: [{ path: "docs/plan.md", reason: "name-clash-on-github", detail: ["docs/Plan.md"] }] });
});

test("case twins among units, folders and pages keep the first in code-unit order, and a directory reported accounts for everything beneath it", () => {
  const c = run(["docs/Guide/index.md", "docs/guide/a.md", "docs/guide/b.png", "docs/guide/sub/c.md", "docs/Notes.md/index.md", "docs/notes.md"]);
  assert.deepEqual(short(c), ["markdown-bundle docs/Guide", "markdown-bundle docs/Notes.md", "name-clash-on-github docs/guide", "name-clash-on-github docs/notes.md"]);
  assert.deepEqual(c.notSynced.map((n) => n.detail), [["docs/Guide"], ["docs/Notes.md"]]);
  assert.deepEqual(c.leftAlone, []);
  assert.deepEqual(c.folders, []);
  // Composed and decomposed are one name too, and a twin inside a folder is found there.
  const cafe = ["docs/x/café.md", "docs/x/café.md"].sort();
  const d = run(cafe);
  assert.equal(nameKey(cafe[0]), nameKey(cafe[1]));
  assert.deepEqual(short(d), [`markdown ${cafe[0]}`, `name-clash-on-github ${cafe[1]}`]);
  // A directory with no page, and a non-page file, are no twin of anything.
  assert.deepEqual(short(run(["docs/IMG/x.png", "docs/img/index.md", "docs/Img"])), ["markdown-bundle docs/img"]);
});

test("a known folder keeps its name against a twin GitHub added, whatever their order (ruling 4b-R18)", () => {
  const c = run(["docs/guide/a.md", "docs/Guide/b.md"], { folders: ["docs/guide"] });
  assert.deepEqual(short(c), ["markdown docs/guide/a.md", "name-clash-on-github docs/Guide"]);
  assert.deepEqual(c.notSynced[0].detail, ["docs/guide"]);
  // Guide.md and guide.html come before guide in code-unit order, and each holds its name in Bikeshed: the folder still wins.
  const d = run(["docs/guide/a.md", "docs/Guide.md", "docs/guide.html"], { folders: ["docs/guide"] });
  assert.deepEqual(short(d), ["markdown docs/guide/a.md", "name-clash-on-github docs/Guide.md", "name-clash-on-github docs/guide.html"]);
  assert.deepEqual(d.notSynced.map((n) => n.detail), [["docs/guide"], ["docs/guide"]]);
});

test("names are twins as Bikeshed's are, a name and its directory form in any case: guide.md beside a folder guide/ (ruling 4b-R17)", () => {
  const c = run(["docs/guide.md", "docs/guide/x.md", "docs/guide/y.md"]);
  assert.deepEqual(short(c), ["markdown docs/guide/x.md", "markdown docs/guide/y.md", "name-clash-on-github docs/guide.md"]);
  assert.deepEqual(c.notSynced[0].detail, ["docs/guide"]);
  assert.deepEqual(c.folders, ["docs/guide"]);
});

test("names are twins as Bikeshed's are: guide.md beside guide.html, and site.md beside an HTML bundle site/ (ruling 4b-R17)", () => {
  const c = run(["docs/guide.md", "docs/guide.html", "docs/site.md", "docs/site/index.html", "docs/site/app.css"]);
  assert.deepEqual(short(c), ["html docs/guide.html", "html-bundle docs/site", "name-clash-on-github docs/guide.md", "name-clash-on-github docs/site.md"]);
  assert.deepEqual(c.notSynced.map((n) => n.detail), [["docs/guide.html"], ["docs/site"]]);
});

test("names are twins as Bikeshed's are: a page beside a Markdown bundle of its stem, whichever comes first (ruling 4b-R17)", () => {
  const bundle = ["docs/guide/index.md", "docs/guide/a.png"];
  const c = run(["docs/guide.md", ...bundle]);
  assert.deepEqual(short(c), ["markdown-bundle docs/guide", "name-clash-on-github docs/guide.md"]);
  assert.deepEqual(c.notSynced[0].detail, ["docs/guide"]);
  // Guide.md comes first: the bundle is the twin, and its files are accounted for by it, neither held nor left alone.
  const d = run(["docs/Guide.md", ...bundle]);
  assert.deepEqual(d, { ...none, units: [loose("markdown", "docs/Guide.md")], notSynced: [{ path: "docs/guide", reason: "name-clash-on-github", detail: ["docs/Guide.md"] }] });
  // The bundle holds guide.md in Bikeshed, so a folder named guide.md beside it is its twin too.
  const e = run([...bundle, "docs/guide.md/a.md"]);
  assert.deepEqual(short(e), ["markdown-bundle docs/guide", "name-clash-on-github docs/guide.md"]);
  assert.deepEqual(e.notSynced[0].detail, ["docs/guide"]);
});

test("a directory with no page at or beneath it is no folder and no twin: setup.md beside setup/ holding only images comes in (ruling 4b-R17)", () => {
  const c = run(["docs/setup.md", "docs/setup/a.png", "docs/setup/img/b.png"]);
  assert.deepEqual(c, { ...none, units: [loose("markdown", "docs/setup.md")], leftAlone: ["docs/setup/a.png", "docs/setup/img/b.png"] });
});

test("a page that will never sync takes no name: README.md beside readme.html in Templates, the template comes in and README.md stays not-a-template (ruling 4b-R21)", () => {
  const c = run(["docs/README.md", "docs/readme.html"], { space: "template" });
  assert.deepEqual(c, { ...none, units: [loose("template", "docs/readme.html")], notSynced: [{ path: "docs/README.md", reason: "not-a-template" }] });
  // Nor does a link, whatever comes after it: a.md comes in beside a link A.md.
  assert.deepEqual(short(run([["docs/A.md", link()], "docs/a.md"])), ["markdown docs/a.md", "link-on-github docs/A.md"]);
});

test("a page that will never sync takes no name: Acme.md beside a design acme/ in Design systems, the design comes in (ruling 4b-R21)", () => {
  const c = run(["docs/Acme.md", "docs/acme/DESIGN.md"], { space: "design" });
  assert.deepEqual(c, { ...none, units: [unit("design", "docs/acme", "docs/acme/DESIGN.md", ["docs/acme/DESIGN.md"])], notSynced: [{ path: "docs/Acme.md", reason: "not-a-design" }] });
});

test("a name loses only to one that is kept, and a folder holds its name alone, extension and all", () => {
  // B.md meets the folder B and is not kept; the folder b.md meets only B.md, so it is.
  const c = run(["docs/B/x.md", "docs/B.md", "docs/b.md/y.md"]);
  assert.deepEqual(short(c), ["markdown docs/B/x.md", "markdown docs/b.md/y.md", "name-clash-on-github docs/B.md"]);
  assert.deepEqual(c.notSynced[0].detail, ["docs/B"]);
  // A folder named notes.md holds notes.md, never notes, so notes.html beside it is no twin.
  assert.deepEqual(short(run(["docs/notes.md/a.md", "docs/notes.html"])), ["html docs/notes.html", "markdown docs/notes.md/a.md"]);
});

// ── layoutOf, inverted ─────────────────────────────────────────────────────────────────────────

/** A 32-bit generator (mulberry32), as the other properties here use: every seed has its own long sequence. */
function prng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CASES = 500;
const FIRST_SEED = 20261206;
const join = (...parts) => parts.filter((p) => p !== "").join("/");
const STEMS = ["plan", "Roadmap", "notes", "índice", "deck", "README", "index", "AGENTS", "a b", "x.y", "Übersicht", "2026"];
const FOLDER_NAMES = ["guides", "Policies", "archive", "Über", "notes.md", "img"];
/** Files beside a page: pictures, styles, data, a file some build names exports/, case twins and a name no clone holds, which the layout leaves. */
const ASSETS = ["img/a.png", "img/A.png", "a.png", "style.css", "data/x.json", "fonts/f.woff2", "exports/x.css", "a:b.png", ".DS_Store", "_design/tokens.css", "node_modules/m.js"];
const OTHER_PAGES = ["about.html", "notes.md", "sub/page.html", "README.md"];

/**
 * One generated world: a mapping of one space at a root, its folders, and in
 * them items of that space's kind with names unique as Bikeshed keeps them
 * (N5: a name and its directory form, in any case). Documents are Markdown
 * or HTML, one file or a directory; templates and designs are directories,
 * their names sometimes carrying a page's extension. Not generated, as the
 * layout table can't read them back: a Markdown version holding a Markdown
 * page besides its page and a root AGENTS.md or VOICE.md, and an HTML
 * directory document whose page isn't index.html or index.htm, as the plan
 * excludes; and two more the plan doesn't name: a directory document named
 * with `.markdown` or `.htm`, since a directory keeps no extension and comes
 * back as `.md` or `.html`, and a Markdown directory document whose page
 * isn't index.md, which the narrow Markdown-bundle row reads as a folder.
 * A loose page that shows files elsewhere (`loose`) is Task 9's case.
 */
function generate(seed) {
  const r = prng(seed);
  const pick = (xs) => xs[Math.floor(r() * xs.length)];
  const some = (xs, n) => xs.filter(() => r() < n);
  const space = pick(["document", "template", "design"]);
  const root = pick(["", "docs", "docs/handbook"]);
  const folders = [{ dir: root, used: new Set() }];
  for (let i = Math.floor(r() * 3); i > 0; i--) {
    const parent = pick(folders);
    const name = pick(FOLDER_NAMES);
    if (parent.used.has(nameKey(name))) continue;
    parent.used.add(nameKey(name));
    folders.push({ dir: join(parent.dir, name), used: new Set() });
  }
  const items = [];
  for (let i = 1 + Math.floor(r() * 6); i > 0; i--) {
    const f = pick(folders);
    let input;
    if (space === "document") {
      const markdown = r() < 0.5;
      const files = markdown
        ? ["index.md", "index.html", ...(r() < 0.25 ? ["AGENTS.md"] : []), ...(r() < 0.15 ? ["VOICE.md"] : []), ...some(ASSETS, 0.15)]
        : [pick(["index.html", "index.htm"]), ...some(ASSETS, 0.15), ...some(OTHER_PAGES, 0.1)];
      input = {
        kind: "document", format: markdown ? "markdown" : "html", dir: f.dir, files: files.map((rel) => ({ rel, size: 1 })),
        entry: markdown ? "index.html" : files[0], sourceEntry: markdown ? "index.md" : null, ...(r() < 0.15 ? { shape: "directory" } : {}),
      };
      const directory = layoutOf({ ...input, fileName: "x.md" }).directory;
      const ext = markdown ? (directory ? ".md" : pick([".md", ".markdown"])) : directory ? ".html" : pick([".html", ".htm"]);
      input.fileName = pick(STEMS) + ext;
    } else if (space === "template") {
      const markdown = r() < 0.5;
      const files = markdown
        ? ["index.md", "index.html", ...(r() < 0.5 ? ["AGENTS.md"] : []), ...(r() < 0.15 ? ["VOICE.md"] : []), ...some(ASSETS, 0.15)]
        : [pick(["index.html", "index.htm"]), ...(r() < 0.5 ? ["AGENTS.md"] : []), ...some(ASSETS, 0.15), ...some(OTHER_PAGES, 0.1)];
      input = {
        kind: "template", format: markdown ? "markdown" : "html", dir: f.dir, files: files.map((rel) => ({ rel, size: 1 })),
        entry: markdown ? "index.html" : files[0], sourceEntry: markdown ? "index.md" : null, fileName: pick(STEMS) + pick(["", "", ".md", ".html"]),
      };
    } else {
      const files = ["DESIGN.md", "index.html", "_design/tokens.css", "exports/tailwind.css", ...(r() < 0.3 ? ["VOICE.md"] : []), ...(r() < 0.3 ? ["AGENTS.md"] : []), ...(r() < 0.2 ? ["docs/usage.md"] : []), ...some(ASSETS, 0.15)];
      input = { kind: "design", format: "html", dir: f.dir, files: files.map((rel) => ({ rel, size: 1 })), entry: "index.html", sourceEntry: "DESIGN.md", fileName: pick(STEMS) + pick(["", "", ".md"]) };
    }
    const keys = [nameKey(input.fileName), nameKey(directoryForm(input.fileName))];
    if (keys.some((k) => f.used.has(k))) continue;
    for (const k of keys) f.used.add(k);
    items.push(input);
  }
  return { space, root, folders: folders.map((f) => f.dir), items };
}

const KIND = { markdown: ["markdown", "markdown-bundle"], html: ["html", "html-bundle"] };

test("what layoutOf sends classifies back as the same unit, with the same fileName and files", () => {
  const { classify, fileNameOf } = lib();
  let units = 0;
  const kinds = new Set();
  for (let seed = FIRST_SEED; seed < FIRST_SEED + CASES; seed++) {
    const g = generate(seed);
    const entries = new Map([[join(g.root, "LICENSE"), blob()], [join(g.root, ".github/workflows/ci.yml"), blob()]]);
    const want = [];
    for (const item of g.items) {
      const out = layoutOf(item);
      if (out.paths.length === 0) continue;
      for (const { repoPath } of out.paths) entries.set(repoPath, blob());
      const page = item.sourceEntry ?? (item.format === "markdown" ? "index.md" : item.entry);
      const path = out.directory ? out.paths[0].repoPath.slice(0, out.paths[0].repoPath.length - out.paths[0].rel.length - 1) : join(item.dir, item.fileName);
      const kind = item.kind !== "document" ? item.kind : KIND[item.format][out.directory ? 1 : 0];
      want.push({ kind, path, page: out.paths.find((p) => p.rel === page).repoPath, files: out.paths.map((p) => p.repoPath).sort(), fileName: item.fileName });
    }
    const c = classify({ root: g.root, space: g.space, entries, ignored: () => false, known: { folders: new Set(g.folders), claimed: new Set() } });
    const got = c.units.map((u) => ({ kind: u.kind, path: u.path, page: u.page, files: u.files, fileName: fileNameOf(u) }));
    const label = `seed ${seed}: ${JSON.stringify(g)}`;
    assert.deepEqual(got, want.sort((a, b) => (a.path < b.path ? -1 : 1)), label);
    assert.deepEqual(c.notSynced, [], label);
    for (const f of c.folders) assert.ok(g.folders.includes(f), `${label}: ${f} is one of its folders`);
    units += got.length;
    for (const u of got) kinds.add(u.kind);
  }
  // The generator reaches every kind, and enough of them to mean something.
  assert.deepEqual([...kinds].sort(), ["design", "html", "html-bundle", "markdown", "markdown-bundle", "template"]);
  assert.ok(units > CASES * 2, `${units} units`);
});

test("a directory is read against the paths a never-sent document writes there first, then as the unit it comes back as, and a path of its in another letter case only waits (rulings 5a-R37, 5a-R39)", () => {
  const { directoryReading } = lib();
  const at = (p) => (typeof p === "string" ? `docs/d/${p}` : [`docs/d/${p[0]}`, p[1]]);
  const MD = { kind: "markdown-bundle", page: "index.md" };
  const HTML = { kind: "html-bundle", page: "index.html" };
  const read = (writes, paths, { kind = "document", unit = MD, ignored = () => false, owned } = {}) =>
    directoryReading({ dir: "docs/d", kind, unit, writes: writes.map(at), github: branch([...paths.map(at), "docs/d.md", "docs/dd/x.md"]), ignored, ...(owned ? { owned } : {}) });
  const own = { as: "own", more: [] };
  // Its own copy, however the classifier reads it: an HTML bundle whose page is slides.html, a Markdown bundle holding chapter.md
  // or CLAUDE.md, one whose page is README.md or index.markdown, a template whose page is main.html, and the usual bundle.
  for (const [files, unit] of [
    [["slides.html", "style.css"], { kind: "html-bundle", page: "slides.html" }],
    [["index.md", "chapter.md", "CLAUDE.md", "shot.png"], MD],
    [["README.md", "shot.png"], { kind: "markdown-bundle", page: "README.md" }],
    [["index.markdown"], { kind: "markdown-bundle", page: "index.markdown" }],
    [["index.md", "shot.png"], MD],
  ]) {
    assert.deepEqual(read(files, files, { unit }), own, files.join(", "));
  }
  assert.deepEqual(read(["main.html", "README.md"], ["main.html", "README.md"], { kind: "template", unit: { kind: "template", page: "main.html" } }), own);
  // Only some of its paths there, every page there its own: its own still, the rest sent.
  assert.deepEqual(read(["index.md", "shot.png"], ["index.md"]), own);
  // A file more beside its own pages: its own, the file more named, a pull request's to carry (ruling 5a-R33).
  assert.deepEqual(read(["index.md", "shot.png"], ["index.md", "shot.png", "more.png", "img/more.svg"]), { as: "own", more: ["docs/d/img/more.svg", "docs/d/more.png"] });
  // The unit it comes back as, holding pages more as the classifier holds them, an AGENTS.md or a VOICE.md in a Markdown bundle,
  // another page in an HTML bundle, a README beside a template's page or a design's DESIGN.md: its own, each page more a file more
  // (ruling 5a-R39).
  assert.deepEqual(read(["index.md", "shot.png"], ["index.md", "shot.png", "AGENTS.md", "VOICE.md"]), { as: "own", more: ["docs/d/AGENTS.md", "docs/d/VOICE.md"] });
  assert.deepEqual(read(["index.html", "style.css"], ["index.html", "style.css", "about.html", "sub/notes.md"], { unit: HTML }), { as: "own", more: ["docs/d/about.html", "docs/d/sub/notes.md"] });
  assert.deepEqual(read(["index.html"], ["index.html", "README.md"], { kind: "template", unit: { kind: "template", page: "index.html" } }), { as: "own", more: ["docs/d/README.md"] });
  assert.deepEqual(read(["DESIGN.md"], ["DESIGN.md", "README.md"], { kind: "design", unit: { kind: "design", page: "DESIGN.md" } }), { as: "own", more: ["docs/d/README.md"] });
  // A page it doesn't write where GitHub's directory is no such unit is the other kind, each such page named and only those (ruling
  // 5a-R36): a folder as MkDocs lays one out, an HTML bundle against a Markdown one, a template's other page, and a page beside an
  // entry the classifier never reads as a bundle's.
  assert.deepEqual(read(["index.md", "shot.png"], ["index.md", "shot.png", "notes.md", "sub/setup.md"]), { as: "clash", pages: ["docs/d/notes.md", "docs/d/sub/setup.md"] });
  assert.deepEqual(read(["index.md", "shot.png"], ["index.html", "more.png"]), { as: "clash", pages: ["docs/d/index.html"] });
  assert.deepEqual(read(["index.html"], ["index.md"], { kind: "template", unit: { kind: "template", page: "index.html" } }), { as: "clash", pages: ["docs/d/index.md"] });
  assert.deepEqual(read(["slides.html", "style.css"], ["slides.html", "style.css", "about.html"], { unit: { kind: "html-bundle", page: "slides.html" } }), { as: "clash", pages: ["docs/d/about.html"] });
  // Its page alone is not enough: a Markdown bundle where it comes back as an HTML one, its page index.md all the same.
  assert.deepEqual(read(["index.md"], ["index.md", "AGENTS.md"], { unit: { kind: "html-bundle", page: "index.md" } }), { as: "clash", pages: ["docs/d/AGENTS.md"] });
  // One of its paths in another letter case, instead of it or beside it, page or not, waits: never its own, never adopted. The other
  // kind comes first.
  assert.deepEqual(read(["index.md", "shot.png"], ["Index.md", "shot.png"]), { as: "case", pairs: [{ mine: "docs/d/index.md", theirs: "docs/d/Index.md" }] });
  assert.deepEqual(read(["index.md", "shot.png"], ["index.md", "Index.md", "shot.png"]), { as: "case", pairs: [{ mine: "docs/d/index.md", theirs: "docs/d/Index.md" }] });
  assert.deepEqual(read(["index.md", "shot.png"], ["index.md", "shot.png", "SHOT.png"]), { as: "case", pairs: [{ mine: "docs/d/shot.png", theirs: "docs/d/SHOT.png" }] });
  assert.deepEqual(read(["index.md", "shot.png"], ["SHOT.png"]), { as: "case", pairs: [{ mine: "docs/d/shot.png", theirs: "docs/d/SHOT.png" }] });
  assert.deepEqual(read(["DESIGN.md"], ["design.md"], { kind: "design", unit: { kind: "design", page: "DESIGN.md" } }), { as: "case", pairs: [{ mine: "docs/d/DESIGN.md", theirs: "docs/d/design.md" }] });
  assert.deepEqual(read(["index.md", "shot.png"], ["Index.md", "notes.md"]), { as: "clash", pages: ["docs/d/notes.md"] });
  // No page there: no difference, and it goes beside (ruling 5a-R35).
  assert.deepEqual(read(["index.md", "shot.png"], ["logo.png", "shot.png"]), { as: "beside" });
  assert.deepEqual(read(["index.md"], []), { as: "beside" });
  // Only what a unit could hold counts: a link, a dot-path, node_modules, what .bikeshedignore matches, what a record accounts for,
  // and what a design's build writes, are no page and no file more.
  const extras = [["notes.md", link()], ".notes/a.md", "node_modules/a/README.md", "drafts/x.md", "old.md"];
  assert.deepEqual(read(["index.md"], ["index.md", ...extras], { ignored: (p) => p.startsWith("docs/d/drafts/"), owned: (p) => p === "docs/d/old.md" }), own);
  assert.deepEqual(read(["DESIGN.md"], ["DESIGN.md", "index.html", "exports/tokens.html", "_design/x.md"], { kind: "design", unit: { kind: "design", page: "DESIGN.md" } }), own);
  // Without those rules each is a page: the same files, none of them left out, are the other kind.
  assert.deepEqual(read(["index.md"], ["index.md", "drafts/x.md", "old.md"]), { as: "clash", pages: ["docs/d/drafts/x.md", "docs/d/old.md"] });
  assert.deepEqual(read(["DESIGN.md"], ["DESIGN.md", "index.html"]), { as: "clash", pages: ["docs/d/index.html"] });
});

test("a file another record waits at beneath a never-sent document's directory is in its way, whatever else is there: never a file more a pull request would take, never left out as one the record moves (rulings 5a-R36, 5a-R38)", () => {
  const { directoryReading } = lib();
  const at = (p) => (typeof p === "string" ? `docs/d/${p}` : [`docs/d/${p[0]}`, p[1]]);
  const MD = { kind: "markdown-bundle", page: "index.md" };
  const read = (paths, { owned, claimed } = {}) =>
    directoryReading({ dir: "docs/d", kind: "document", unit: MD, writes: ["index.md", "shot.png"].map(at), github: branch(paths.map(at)), ignored: () => false, ...(owned ? { owned } : {}), ...(claimed ? { claimed } : {}) });
  // GitHub renamed another document's page here as an AGENTS.md: the unit it comes back as would hold it as a page more, but it is
  // that record's, waiting, so it is in the way, named alone.
  assert.deepEqual(read(["index.md", "shot.png", "AGENTS.md"], { claimed: (p) => p === "docs/d/AGENTS.md" }), { as: "clash", pages: ["docs/d/AGENTS.md"] });
  // A picture of a bundle GitHub moved in beneath it, or its own paths: in the way all the same, before a letter case or a page more.
  assert.deepEqual(read(["index.md", "shot.png", "sub/index.md", "sub/x.png", "Index.md"], { claimed: (p) => p.startsWith("docs/d/sub/") }), { as: "clash", pages: ["docs/d/sub/index.md", "docs/d/sub/x.png"] });
  assert.deepEqual(read(["index.md", "shot.png"], { claimed: (p) => p === "docs/d/shot.png" }), { as: "clash", pages: ["docs/d/shot.png"] });
  // Where a record has its files, which the send moves with it, is no part of it, as before; a place claimed both ways is in the way.
  assert.deepEqual(read(["index.md", "shot.png", "notes.md"], { owned: (p) => p === "docs/d/notes.md" }), { as: "own", more: [] });
  assert.deepEqual(read(["index.md", "shot.png", "notes.md"], { owned: (p) => p === "docs/d/notes.md", claimed: (p) => p === "docs/d/notes.md" }), { as: "clash", pages: ["docs/d/notes.md"] });
  // Only what a unit could hold: a link another record names there is no file of any.
  assert.deepEqual(read(["index.md", "shot.png", ["l.md", link()]], { claimed: (p) => p === "docs/d/l.md" }), { as: "own", more: [] });
  // With nothing claimed, the same files are what they were: a page more of the unit, or the other kind.
  assert.deepEqual(read(["index.md", "shot.png", "AGENTS.md"]), { as: "own", more: ["docs/d/AGENTS.md"] });
});

test("whatever a directory document's layout sends reads back as its own, however the classifier reads it; a file more is named, a page more is a file more only inside the unit it comes back as, and its page in another letter case waits (rulings 5a-R37, 5a-R39)", () => {
  const { directoryReading, classify } = lib();
  let read = 0;
  const pages = new Set();
  const more = { own: 0, clash: 0 };
  for (let seed = FIRST_SEED; seed < FIRST_SEED + CASES; seed++) {
    const r = prng(seed);
    const pick = (xs) => xs[Math.floor(r() * xs.length)];
    const some = (xs, n) => xs.filter(() => r() < n);
    const kind = pick(["document", "template", "design"]);
    const markdown = kind !== "design" && r() < 0.5;
    // The pages the classifier can't read back as the unit, beside those it can.
    const page = kind === "design" ? "DESIGN.md" : markdown ? pick(["index.md", "README.md", "index.markdown", "guide.md"]) : pick(["index.html", "index.htm", "slides.html", "deck/start.html"]);
    const rendered = markdown ? page.replace(/\.(md|markdown)$/, ".html") : null;
    const files = [...new Set([page, ...(rendered ? [rendered] : []), ...some(OTHER_PAGES, 0.3), ...some(["AGENTS.md", "VOICE.md", "CLAUDE.md", "chapter.md"], 0.2), ...some(ASSETS, 0.3), ...(kind === "design" ? ["index.html", "_design/tokens.css", "exports/tailwind.css"] : [])])];
    const item = {
      kind, format: markdown ? "markdown" : "html", dir: pick(["", "docs"]), fileName: pick(STEMS) + (kind === "document" ? (markdown ? ".md" : ".html") : ""), shape: "directory",
      files: files.map((rel) => ({ rel, size: 1 })), entry: kind === "design" ? "index.html" : markdown ? rendered : page, sourceEntry: kind === "design" ? "DESIGN.md" : markdown ? page : null,
    };
    const out = layoutOf(item);
    if (!out.directory || out.paths.length === 0) continue;
    const dir = out.paths[0].repoPath.slice(0, out.paths[0].repoPath.length - out.paths[0].rel.length - 1);
    const writes = out.paths.map((p) => p.repoPath);
    const unit = { kind: kind === "document" ? (markdown ? "markdown-bundle" : "html-bundle") : kind, page };
    const pagePath = `${dir}/${page}`;
    // GitHub holds exactly what it sends, as `less` leaves it, and what `more` adds, and, outside its directory, a LICENSE and a page
    // of its name.
    const github = (extra, less = []) => [...writes.filter((p) => !less.includes(p)).map((p) => [p, blob()]), [join(item.dir, "LICENSE"), blob()], [`${dir}.md`, blob()], ...extra.map((p) => [p, blob()])];
    const reading = (extra, less) => directoryReading({ dir, kind, unit, writes, github: github(extra, less), ignored: () => false });
    const label = `seed ${seed}: ${JSON.stringify(item)}`;
    assert.deepEqual(reading([]), { as: "own", more: [] }, label);
    assert.deepEqual(reading([`${dir}/zz/more.png`]), { as: "own", more: [`${dir}/zz/more.png`] }, label);
    // A page more: a file more where the classifier, reading what GitHub holds there, finds the unit it comes back as, else the other kind.
    const held = new Map(github([`${dir}/zz/more.png`, `${dir}/zz/more.md`]).filter(([p]) => p.startsWith(`${dir}/`) && !isLeftOut(p.slice(dir.length + 1)) && !(kind === "design" && /^(index\.html|_design\/|exports\/)/.test(p.slice(dir.length + 1)))));
    const units = classify({ root: dir.includes("/") ? dir.slice(0, dir.lastIndexOf("/")) : "", space: kind, entries: held, ignored: () => false, known: { folders: new Set(), claimed: new Set() } }).units;
    const inside = units.length === 1 && units[0].path === dir && units[0].kind === unit.kind && (kind === "design" || units[0].page === pagePath);
    assert.deepEqual(
      reading([`${dir}/zz/more.png`, `${dir}/zz/more.md`]),
      inside ? { as: "own", more: [`${dir}/zz/more.md`, `${dir}/zz/more.png`] } : { as: "clash", pages: [`${dir}/zz/more.md`] },
      label,
    );
    more[inside ? "own" : "clash"] += 1;
    // Its page in another letter case, beside its page or instead of it, waits.
    const shout = `${dir}/${page.toUpperCase()}`;
    assert.deepEqual(reading([shout]), { as: "case", pairs: [{ mine: pagePath, theirs: shout }] }, label);
    assert.deepEqual(reading([shout], [pagePath]), { as: "case", pairs: [{ mine: pagePath, theirs: shout }] }, label);
    read += 1;
    pages.add(page);
  }
  assert.ok(read > CASES * 0.9, `${read} layouts read`);
  assert.equal(pages.size, 9, "every page the generator names, the classifier's misreadings among them");
  assert.ok(more.own > CASES / 10 && more.clash > CASES / 10, `a page more read both ways: ${JSON.stringify(more)}`);
});
