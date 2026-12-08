// SPDX-License-Identifier: Apache-2.0
// Which units new on GitHub come into Bikeshed, and where, and which wait and why, weighed against the names Bikeshed holds (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");

/** Required when a test runs, so a missing module fails the tests that use it and not the whole file. */
const lib = () => require("../lib/lib/github/arrivals.js");
const { classify } = require("../lib/lib/github/classify.js");
const { planInbound } = require("../lib/lib/github/inbound.js");

const A = "a".repeat(40);
const B = "b".repeat(40);
const C = "c".repeat(40);
const blob = (sha = A) => ({ sha, mode: "100644", type: "blob" });
const link = () => ({ sha: "f".repeat(40), mode: "120000", type: "blob" });
/** A branch's entries: a path alone is an ordinary file; a pair gives its entry. */
const branch = (paths) => new Map(paths.map((p) => (typeof p === "string" ? [p, blob()] : p)));

/** Dana connected her Handbook, R, at docs. Its folders as Bikeshed has them, each with its directory on the branch. */
const ROOT = { R: { parentId: null, name: "Handbook", dir: "docs" } };
const folder = (parentId, name, dir) => ({ parentId, name, dir });
/** The names a Bikeshed folder holds: its live documents' file names and its live subfolders' names. */
const held = (documents = [], folders = []) => ({ documents, folders });

/** Every input a test below plans, for the property that order changes nothing. */
const cases = [];

/** Classifies `paths` under docs as GitHub has them, then plans their arrival in Bikeshed's folders as they are. */
function arrive(paths, { space = "document", folders = {}, names = {}, reservations = {} } = {}) {
  const all = { ...ROOT, ...folders };
  const known = { folders: new Set(Object.values(all).map((f) => f.dir)), claimed: new Set() };
  const classified = classify({ root: "docs", space, entries: branch(paths), ignored: () => false, known });
  const input = { mapping: { folderId: "R", path: "docs", space }, classified, folders: all, names, reservations };
  cases.push(input);
  return lib().planArrivals(input);
}

/** A plan as one line per action, then one per page not synced. */
const short = (plan) => [
  ...plan.actions.map((a) => (a.kind === "drop" ? `drop ${a.docId}` : `create ${a.unit.path}${a.docId ? ` as ${a.docId}` : ""}`)),
  ...plan.notSynced.map((n) => `${n.reason} ${n.path}${n.detail ? ` (${n.detail.join(", ")})` : ""} in ${n.folder}`),
];

test("a unit in a known folder comes in there", () => {
  const plan = arrive(["docs/policies/travel.md", "docs/policies/img/map.png"], {
    folders: { P: folder("R", "policies", "docs/policies") },
    names: { R: held([], ["policies"]), P: held(["leave.md"]) },
  });
  // Its directory is P's, and a folder of exactly its directory's name is that folder, never a name in its way.
  const travel = { kind: "markdown", dir: "docs/policies", name: "travel.md", path: "docs/policies/travel.md", page: "docs/policies/travel.md", files: ["docs/policies/travel.md"] };
  assert.deepEqual(plan, { actions: [{ kind: "create", unit: travel }], notSynced: [] });
});

test("a unit in a new directory comes in, its folders to be made", () => {
  // Nothing in Bikeshed is called teams, and a name is weighed only in the folder the unit would sit in: plan.md is the root's,
  // not teams/'s.
  const plan = arrive(["docs/teams/berlin/onboarding.md", "docs/teams/plan.md"], { names: { R: held(["plan.md", "teams-overview.md"], ["team"]) } });
  assert.deepEqual(short(plan), ["create docs/teams/berlin/onboarding.md", "create docs/teams/plan.md"]);
  assert.deepEqual(
    plan.actions.map((a) => a.unit.dir),
    ["docs/teams/berlin", "docs/teams"],
  );
});

test("a name a Bikeshed document holds makes the unit taken-in-bikeshed", () => {
  const plan = arrive(["docs/Plan.md", "docs/guide.md", "docs/site/index.html", "docs/site/app.css", "docs/Archive.md", "docs/manual.md", "docs/policies/Leave.md", "docs/notes.md", "docs/v1.md"], {
    folders: { P: folder("R", "policies", "docs/policies"), X: folder("R", "archive", "docs/archive"), M: folder("R", "manual", "docs/manual"), V: folder("R", "v1.html", "docs/v1.html") },
    names: {
      // A document's file name and its directory form, a folder's name alone, each in any case (ruling 4b-R17). manual.md meets
      // two names, which Bikeshed can hold side by side, and names the first.
      R: held(["plan.md", "guide.html", "site.md", "manual.md.html", "notes-2.md"], ["archive", "manual", "policies", "v1.html"]),
      P: held(["leave.md"]),
    },
  });
  assert.deepEqual(short(plan), [
    "create docs/notes.md",
    "create docs/v1.md",
    "taken-in-bikeshed docs/Archive.md (archive) in R",
    "taken-in-bikeshed docs/Plan.md (plan.md) in R",
    "taken-in-bikeshed docs/guide.md (guide.html) in R",
    "taken-in-bikeshed docs/manual.md (manual) in R",
    "taken-in-bikeshed docs/policies/Leave.md (leave.md) in P",
    "taken-in-bikeshed docs/site (site.md) in R",
  ]);
});

test("a directory whose name a Bikeshed item holds in another case makes everything beneath it taken-in-bikeshed", () => {
  const plan = arrive(
    [
      "docs/guide/a.md",
      "docs/guide/sub/b.md",
      "docs/guide/site/index.html",
      "docs/notes/x.md",
      "docs/Café/menu.md",
      "docs/team/z.md",
      "docs/team/sub/y.md",
      "docs/team/sub/deeper/w.md",
    ],
    {
      folders: { G: folder("R", "Guide", "docs/Guide"), K: folder("R", "Café", "docs/Café"), T: folder("R", "team", "docs/team") },
      names: { R: held(["Notes.md"], ["Café", "Guide", "team"]), T: held(["Sub.html"]) },
    },
  );
  // Each directory in the way is one entry, which accounts for everything beneath it, as a directory the classifier reports does.
  // Another letter case or another normal form is another folder; a folder of exactly the name is the same one.
  assert.deepEqual(short(plan), [
    "create docs/team/z.md",
    "taken-in-bikeshed docs/Café (Café) in R",
    "taken-in-bikeshed docs/guide (Guide) in R",
    "taken-in-bikeshed docs/notes (Notes.md) in R",
    "taken-in-bikeshed docs/team/sub (Sub.html) in T",
  ]);
});

test("a directory in the way accounts for what the classifier says beneath it, so each problem counts once (ruling 4b-R24)", () => {
  const plan = arrive(["docs/guide/a.md", ["docs/guide/l.md", link()], "docs/guide/sub/x.md", "docs/guide/sub/X.md", "docs/guides.md", ["docs/other/l.md", link()]], {
    folders: { G: folder("R", "Guide", "docs/Guide") },
    names: { R: held([], ["Guide"]) },
  });
  // docs/guide waits for Guide, and with it the link and the case twins beneath it; a link beside it, and a name that only starts
  // the same, are their own.
  assert.deepEqual(short(plan), ["create docs/guides.md", "taken-in-bikeshed docs/guide (Guide) in R", "link-on-github docs/other/l.md in R"]);
});

test("a reservation is reused for its page, and dropped when no unit needs it", () => {
  const plan = arrive(["docs/travel.md", "docs/site/index.html", "docs/site/app.css", "docs/Plan.md"], {
    names: { R: held(["plan.md"]) },
    reservations: {
      // A bundle's by its page; two for one page, of which the first by id is reused; one for a page gone from GitHub; and one
      // for a page Bikeshed now holds the name of, which comes in under a new id once it is renamed.
      r2: { path: "docs/site/index.html" },
      r1: { path: "docs/travel.md" },
      r0: { path: "docs/travel.md" },
      r3: { path: "docs/gone.md" },
      r4: { path: "docs/Plan.md" },
    },
  });
  assert.deepEqual(short(plan), ["drop r1", "drop r3", "drop r4", "create docs/site as r2", "create docs/travel.md as r0", "taken-in-bikeshed docs/Plan.md (plan.md) in R"]);
});

test("pages the classifier won't sync keep its reasons, each in the Bikeshed folder at its directory or the nearest above", () => {
  const folders = { F: folder("R", "a", "docs/a") };
  const plan = arrive(["docs/Plan.md", "docs/plan.md", "docs/a/b/c/x.md", "docs/a/b/c/X.md", ["docs/a/l.md", link()]], { folders, names: { R: held([], ["a"]) } });
  assert.deepEqual(plan.notSynced, [
    { path: "docs/a/b/c/x.md", reason: "name-clash-on-github", detail: ["docs/a/b/c/X.md"], folder: "F" },
    { path: "docs/a/l.md", reason: "link-on-github", folder: "F" },
    { path: "docs/plan.md", reason: "name-clash-on-github", detail: ["docs/Plan.md"], folder: "R" },
  ]);
  assert.deepEqual(short(plan).slice(0, 2), ["create docs/Plan.md", "create docs/a/b/c/X.md"]);
  // A Templates mapping's README and a Design systems mapping's loose page.
  assert.deepEqual(short(arrive(["docs/README.md", "docs/a/README.md", "docs/invoice/index.html"], { space: "template", folders })), [
    "create docs/invoice",
    "not-a-template docs/README.md in R",
    "not-a-template docs/a/README.md in F",
  ]);
  assert.deepEqual(short(arrive(["docs/Acme.md", "docs/acme/DESIGN.md"], { space: "design" })), ["create docs/acme", "not-a-design docs/Acme.md in R"]);
});

test("a new Deck.html beside a synced deck/ directory document is taken-in-bikeshed", () => {
  // The classifier leaves deck/ to its record and gives it no name, so Deck.html comes out of it a unit: deck.html, the name the
  // record's document holds in Bikeshed, is what keeps it out.
  const DECK = { "docs/deck/index.html": A, "docs/deck/app.css": B };
  const github = new Map(Object.entries({ ...DECK, "docs/Deck.html": C }).map(([p, sha]) => [p, blob(sha)]));
  const deck = { root: "R", folder: "R", ownerUid: "dana", live: true, currentVersion: "v1", draft: false, page: "index.html", shape: "directory", fileName: "deck.html" };
  const { claims } = planInbound({
    mappings: [{ folderId: "R", path: "docs", ownerUid: "dana", live: 1 }],
    docs: { d1: deck },
    records: { d1: { root: "R", path: "docs/deck", paths: DECK, version: "v1" } },
    github,
    renames: { R: [] },
    folders: { R: { ...ROOT.R, ownerUid: "dana" } },
  });
  const classified = classify({ root: "docs", space: "document", entries: github, ignored: () => false, known: { folders: new Set(["docs"]), claimed: new Set(claims) } });
  assert.deepEqual({ ...classified, units: classified.units.map((u) => u.path) }, { units: ["docs/Deck.html"], folders: [], notSynced: [], leftAlone: [] });
  const input = { mapping: { folderId: "R", path: "docs", space: "document" }, classified, folders: ROOT, names: { R: held(["deck.html"]) }, reservations: {} };
  cases.push(input);
  assert.deepEqual(lib().planArrivals(input), { actions: [], notSynced: [{ path: "docs/Deck.html", reason: "taken-in-bikeshed", detail: ["deck.html"], folder: "R" }] });
});

test("a page whose name meets, in any case, a file a record holds beside it waits taken-in-bikeshed, though no live document holds that name", () => {
  // Each claimed path is a record's on the branch: b.md a document's in the Trash with GitHub's change kept (ruling R69), Plan's
  // plan.md the place a record keeps for GitHub's rename while its document waits, c the directory of a directory document. A
  // document has let go of each name in Bikeshed, and its file is still there: what comes in beside it would be a second document
  // for one path in a clone, and the rename it waits on would read as a removal.
  const claimed = ["docs/b.md", "docs/other/plan.md", "docs/c", "docs/c/index.md", "docs/c/notes.txt", "docs/plan.md"];
  const paths = ["docs/B.md", "docs/other/Plan.md", "docs/C.md", "docs/c/notes.txt", "docs/c/index.md", "docs/b.md", "docs/other/plan.md", "docs/plan.md", "docs/Other2/x.md", "docs/Plan/y.md", "docs/free.md"];
  const all = { ...ROOT };
  const known = { folders: new Set(["docs"]), claimed: new Set(claimed) };
  const classified = classify({ root: "docs", space: "document", entries: branch(paths), ignored: () => false, known });
  assert.deepEqual(classified.units.map((u) => u.path).sort(), ["docs/B.md", "docs/C.md", "docs/Other2/x.md", "docs/Plan/y.md", "docs/free.md", "docs/other/Plan.md"], "the classifier leaves what records hold to them");
  const input = { mapping: { folderId: "R", path: "docs", space: "document" }, classified, folders: all, names: {}, reservations: {}, claimed };
  cases.push(input);
  assert.deepEqual(short(lib().planArrivals(input)), [
    "create docs/Other2/x.md",
    "create docs/free.md",
    "taken-in-bikeshed docs/B.md (b.md) in R",
    "taken-in-bikeshed docs/C.md (c) in R",
    // A directory to be made whose name meets a file a record holds in its parent, and a page in one whose name meets a file a
    // record holds in it: Bikeshed has no folder there yet, and the record's file is there all the same.
    "taken-in-bikeshed docs/Plan (plan.md) in R",
    "taken-in-bikeshed docs/other/Plan.md (plan.md) in R",
  ]);
});

// ── Order ───────────────────────────────────────────────────────────────

/** A small seeded generator, so a failure names its case and comes back the same. */
function prng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}
test("a page at exactly a never-sent document's path joins it and is no page entry, unless something else is in its way", () => {
  // plan.md was never sent: GitHub's plan.md is that document's, which the send carries in a pull request (call 11).
  const plan = arrive(["docs/plan.md", "docs/guide.md", "docs/policies/leave.md"], {
    folders: { P: folder("R", "policies", "docs/policies") },
    names: { R: { documents: ["plan.md", "guide.md"], folders: ["policies"], unsent: ["plan.md"] }, P: { documents: ["leave.md"], folders: [], unsent: ["leave.md"] } },
  });
  // guide.md was sent, its record elsewhere since Bikeshed moved it: GitHub's guide.md is in its way as any name is.
  assert.deepEqual(short(plan), ["taken-in-bikeshed docs/guide.md (guide.md) in R"]);
  // A bundle or a folder of the name is no page at its path: in its way, as before.
  const dir = arrive(["docs/plan/index.md", "docs/plan/a.png"], { names: { R: { documents: ["plan.md"], folders: [], unsent: ["plan.md"] } } });
  assert.deepEqual(short(dir), ["taken-in-bikeshed docs/plan (plan.md) in R"]);
});

/** A never-sent document laid out as a directory, by the unit it would come back as (lib/github/laidout.ts `asUnit`). */
const dirOfUnsent = (fileName, kind, page) => ({ fileName, kind, page });

test("a unit whose directory is exactly a never-sent document's directory joins it, whatever its kind; a name in its way still holds it (ruling 5a-R31)", () => {
  // guide.md, site.html, invoice and acme were never sent, each laid out as a directory: what GitHub has there is that document's.
  const bundles = arrive(["docs/guide/index.md", "docs/guide/img/map.png", "docs/site/index.html", "docs/site/style.css", "docs/notes.md"], {
    names: {
      R: {
        documents: ["guide.md", "site.html", "notes.md"], folders: [], unsent: ["guide.md", "site.html"],
        unsentDirs: { guide: dirOfUnsent("guide.md", "markdown-bundle", "index.md"), site: dirOfUnsent("site.html", "html-bundle", "index.html") },
      },
    },
  });
  // notes.md was sent: in its way as any name is.
  assert.deepEqual(short(bundles), ["taken-in-bikeshed docs/notes.md (notes.md) in R"]);
  assert.deepEqual(short(arrive(["docs/invoice/index.html"], { space: "template", names: { R: { documents: ["invoice"], folders: [], unsent: ["invoice"], unsentDirs: { invoice: dirOfUnsent("invoice", "template", "index.html") } } } })), []);
  // A design's source is DESIGN.md however GitHub spells it.
  assert.deepEqual(short(arrive(["docs/acme/design.md"], { space: "design", names: { R: { documents: ["acme"], folders: [], unsent: ["acme"], unsentDirs: { acme: dirOfUnsent("acme", "design", "DESIGN.md") } } } })), []);
  // Another document's name in its way, or a folder still to be made on the way: no join.
  const blocked = arrive(["docs/guide/index.md", "docs/team/site/index.html"], {
    names: { R: { documents: ["guide.md", "guide.html"], folders: [], unsent: ["guide.md"], unsentDirs: { guide: dirOfUnsent("guide.md", "markdown-bundle", "index.md"), site: dirOfUnsent("site.html", "html-bundle", "index.html") } } },
  });
  assert.deepEqual(short(blocked), ["create docs/team/site", "taken-in-bikeshed docs/guide (guide.html) in R"]);
});

test("a unit of another kind or page at a never-sent document's directory is no part of it: an HTML bundle against a Markdown one, a template's page against another (ruling 5a-R36)", () => {
  const names = (want) => ({ R: { documents: ["guide.md"], folders: [], unsent: ["guide.md"], unsentDirs: { guide: want } } });
  // GitHub's HTML bundle where a Markdown bundle never sent goes: in its way, not joined.
  assert.deepEqual(short(arrive(["docs/guide/index.html", "docs/guide/more.png"], { names: names(dirOfUnsent("guide.md", "markdown-bundle", "index.md")) })), ["taken-in-bikeshed docs/guide (guide.md) in R"]);
  // A template whose page is index.md where the template never sent has index.html.
  const tpl = arrive(["docs/guide/index.md"], { space: "template", names: { R: { documents: ["guide"], folders: [], unsent: ["guide"], unsentDirs: { guide: dirOfUnsent("guide", "template", "index.html") } } } });
  assert.deepEqual(short(tpl), ["taken-in-bikeshed docs/guide (guide) in R"]);
});

test("one differing only in letter case stays taken-in-bikeshed, as does one meeting another name too", () => {
  const plan = arrive(["docs/Plan.md", "docs/notes.md"], {
    names: { R: { documents: ["plan.md", "notes.md", "notes.html"], folders: [], unsent: ["plan.md", "notes.md"] } },
  });
  assert.deepEqual(short(plan), ["taken-in-bikeshed docs/Plan.md (plan.md) in R", "taken-in-bikeshed docs/notes.md (notes.html) in R"]);
});

function shuffled(list, seed) {
  const out = [...list];
  const rnd = prng(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
const reorder = (o, seed) => Object.fromEntries(shuffled(Object.entries(o), seed));

test("the plan is the same however its input is ordered", () => {
  assert.ok(cases.length >= 9, `every test above is a case: ${cases.length}`);
  cases.forEach((input, n) => {
    const want = lib().planArrivals(input);
    for (let seed = 1; seed <= 5; seed++) {
      const s = n * 10 + seed;
      const c = input.classified;
      const reordered = {
        mapping: input.mapping,
        classified: { units: shuffled(c.units, s), folders: shuffled(c.folders, s + 1), notSynced: shuffled(c.notSynced, s + 2), leftAlone: shuffled(c.leftAlone, s + 3) },
        folders: reorder(input.folders, s + 4),
        names: Object.fromEntries(shuffled(Object.entries(input.names), s + 5).map(([id, h]) => [id, { documents: shuffled(h.documents, s + 6), folders: shuffled(h.folders, s + 7), ...(h.unsent ? { unsent: shuffled(h.unsent, s + 10) } : {}), ...(h.unsentDirs ? { unsentDirs: reorder(h.unsentDirs, s + 11) } : {}) }])),
        reservations: reorder(input.reservations, s + 8),
        ...(input.claimed ? { claimed: shuffled(input.claimed, s + 9) } : {}),
      };
      assert.deepEqual(lib().planArrivals(reordered), want, `case ${n}, seed ${seed}`);
    }
  });
});
