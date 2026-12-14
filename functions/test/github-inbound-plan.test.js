// SPDX-License-Identifier: Apache-2.0
// What a push changed in documents Bikeshed already syncs, decided from both sides and the record between them (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { planInbound, trips, shapeOf, UNAGREED } = require("../lib/lib/github/inbound.js");
const { layoutOf } = require("../lib/lib/github/layout.js");
const { classify } = require("../lib/lib/github/classify.js");

// Git SHAs, one letter each, so a row reads as which content is where.
const A = "a".repeat(40);
const B = "b".repeat(40);
const C = "c".repeat(40);
const D = "d".repeat(40);
const E = "e".repeat(40);
const L = "f".repeat(40);

/** A branch's entries: a SHA alone is an ordinary file; anything else is given whole. */
const blob = (sha, mode = "100644") => ({ sha, mode, type: "blob" });
const link = (sha) => ({ sha, mode: "120000", type: "blob" });
const submodule = (sha) => ({ sha, mode: "160000", type: "commit" });
const branch = (entries) => new Map(Object.entries(entries).map(([p, v]) => [p, typeof v === "string" ? blob(v) : v]));

/** Dana connected `docs` to her root folder R; Lee files documents into it too. */
const DANA = "dana";
const LEE = "lee";
const mapping = (extra = {}) => ({ folderId: "R", path: "docs", ownerUid: DANA, live: 10, ...extra });
const ROOT = { R: { parentId: null, name: "docs", dir: "docs", ownerUid: DANA } };
const folder = (parentId, name, dir, ownerUid = DANA) => ({ parentId, name, dir, ownerUid });

/** A one-file Markdown document in the root, as its record left it, nobody having changed it since. */
const doc = (extra = {}) => ({ root: "R", folder: "R", ownerUid: DANA, live: true, currentVersion: "v1", draft: false, page: "index.md", shape: "file", fileName: "plan.md", ...extra });
const dirDoc = (fileName, extra = {}) => doc({ shape: "directory", fileName, ...extra });
const rec = (path, paths, extra = {}) => ({ root: "R", path, paths, version: "v1", ...extra });

function input({ docs, records, github, renames = { R: [] }, folders = {}, mappings = [mapping()] }) {
  return { mappings, docs, records, github: branch(github), renames, folders: { ...ROOT, ...folders } };
}

const NO_DELETES = { R: { count: 0, items: [] } };
const plan = ({ actions = [], holds = {}, deletes = NO_DELETES, leftAt = {}, followed = {}, metAt = {} } = {}) => ({ actions, holds, deletes, leftAt, followed, metAt });
const revise = (docId, put, remove = [], baseVersion = "v1") => ({ kind: "revise", docId, put: put.map(([repoPath, rel, sha]) => ({ repoPath, rel, sha })), remove, baseVersion });

/** Every input a test below plans, for the property that spelling and order change nothing. */
const cases = [];
/** Plans `row` and compares all but its claims, which the tests under "What the records claim" read on their own. */
function check(name, row, want) {
  cases.push(row);
  const { claims, ...rest } = planInbound(row);
  assert.deepEqual(rest, want, name);
}

// A directory document, docs/plan/, with its page and two pictures.
const PLAN_DIR = { "docs/plan/index.md": A, "docs/plan/a.png": B, "docs/plan/b.png": C };

test("an edit on GitHub only revises with exactly the changed files", () => {
  check(
    "a directory document and a one-file document, each edited",
    input({
      docs: { d1: dirDoc("plan.md"), d2: doc({ fileName: "notes.md" }) },
      records: { d1: rec("docs/plan", PLAN_DIR), d2: rec("docs/notes.md", { "docs/notes.md": A }) },
      github: { ...PLAN_DIR, "docs/plan/a.png": D, "docs/notes.md": B },
    }),
    plan({ actions: [revise("d1", [["docs/plan/a.png", "a.png", D]]), revise("d2", [["docs/notes.md", "index.md", B]])] }),
  );
});

test("an edit on both sides plans nothing", () => {
  check(
    "a newer version, a saved draft, and the Trash each count as Bikeshed changing it",
    input({
      docs: { d1: doc({ currentVersion: "v2" }), d2: doc({ fileName: "b.md", draft: true }), d3: doc({ fileName: "c.md", live: false }) },
      records: { d1: rec("docs/plan.md", { "docs/plan.md": A }), d2: rec("docs/b.md", { "docs/b.md": A }), d3: rec("docs/c.md", { "docs/c.md": A }) },
      github: { "docs/plan.md": B, "docs/c.md": C },
    }),
    plan(),
  );
});

test("a file GitHub adds to a directory document while Bikeshed has a draft of it holds it changed-on-github, as an edit there does", () => {
  // The send weighs only the files a record names, so it would never see this one: with nothing of Bikeshed's to send, the
  // document would read synced while GitHub has a file Bikeshed hasn't, for as long as the draft stands. A newer version is
  // sent, and GitHub's file comes in after it; the Trash lets it go as no change of what was agreed (ruling R69): both are left
  // to the send, as before.
  check(
    "an added file, and one added beside an edit, with a draft; one with a newer version; one in the Trash",
    input({
      docs: { d1: dirDoc("plan.md", { draft: true }), d2: dirDoc("two.md", { draft: true }), d3: dirDoc("three.md", { currentVersion: "v2" }), d4: dirDoc("four.md", { live: false }) },
      records: {
        d1: rec("docs/plan", PLAN_DIR),
        d2: rec("docs/two", { "docs/two/index.md": A, "docs/two/a.png": B }),
        d3: rec("docs/three", { "docs/three/index.md": A }),
        d4: rec("docs/four", { "docs/four/index.md": A }),
      },
      github: { ...PLAN_DIR, "docs/plan/c.png": D, "docs/two/index.md": A, "docs/two/a.png": C, "docs/two/z.png": E, "docs/three/index.md": A, "docs/three/x.png": D, "docs/four/index.md": A, "docs/four/x.png": D },
    }),
    plan({
      holds: {
        d1: { reason: "changed-on-github", detail: ["docs/plan/c.png"], pullable: true },
        d2: { reason: "changed-on-github", detail: ["docs/two/a.png", "docs/two/z.png"], pullable: true },
      },
    }),
  );
});

test("a file removed inside a directory document is removed from the version", () => {
  const { "docs/plan/b.png": _, ...rest } = PLAN_DIR;
  check(
    "b.png gone",
    input({ docs: { d1: dirDoc("plan.md") }, records: { d1: rec("docs/plan", PLAN_DIR) }, github: rest }),
    plan({ actions: [revise("d1", [], ["b.png"])] }),
  );
});

test("a file added inside a directory document is put", () => {
  check(
    "a picture added in a subdirectory, beside files every folder leaves out and a generated copy",
    input({
      docs: { d1: dirDoc("plan.md") },
      records: { d1: rec("docs/plan", PLAN_DIR) },
      github: { ...PLAN_DIR, "docs/plan/img/c.png": D, "docs/plan/.DS_Store": E, "docs/plan/node_modules/x.js": E, "docs/plan/_design/tokens.css": E },
    }),
    plan({ actions: [revise("d1", [["docs/plan/img/c.png", "img/c.png", D]])] }),
  );
});

test("a design's written files on GitHub are not its", () => {
  const DESIGN = { "docs/brand/DESIGN.md": A, "docs/brand/fonts/a.woff2": B };
  check(
    "index.html, exports/ and _design/ beside a design's sources",
    input({
      docs: { d1: dirDoc("brand", { kind: "design", page: "DESIGN.md" }) },
      records: { d1: rec("docs/brand", DESIGN) },
      github: { ...DESIGN, "docs/brand/index.html": E, "docs/brand/exports/tailwind.css": E, "docs/brand/_design/tokens.css": E },
    }),
    plan(),
  );
  check(
    "the same files in a document are its, but for _design/, which no document sends",
    input({
      docs: { d1: dirDoc("deck.html", { page: "index.html" }) },
      records: { d1: rec("docs/deck", { "docs/deck/index.html": A, "docs/deck/app.css": B }) },
      github: { "docs/deck/index.html": A, "docs/deck/app.css": B, "docs/deck/exports/x.css": E, "docs/deck/_design/tokens.css": E },
    }),
    plan({ actions: [revise("d1", [["docs/deck/exports/x.css", "exports/x.css", E]])] }),
  );
});

test("a file added beside a one-file document is not its", () => {
  check(
    "docs/plan.png and docs/plan/x.png beside docs/plan.md",
    input({ docs: { d1: doc() }, records: { d1: rec("docs/plan.md", { "docs/plan.md": A }) }, github: { "docs/plan.md": A, "docs/plan.png": B, "docs/plan/x.png": C } }),
    plan(),
  );
});

test("a case twin of a document's path is not its", () => {
  check(
    "Docs/plan/ and docs/Plan/ beside docs/plan/, and Docs/a.md where docs/a.md was",
    input({
      docs: { d1: dirDoc("plan.md"), d2: doc({ fileName: "a.md" }) },
      records: { d1: rec("docs/plan", PLAN_DIR), d2: rec("docs/a.md", { "docs/a.md": A }) },
      github: { ...PLAN_DIR, "Docs/plan/x.png": D, "docs/Plan/y.png": D, "Docs/a.md": A },
      renames: { R: null },
    }),
    plan({ actions: [{ kind: "trash", docId: "d2" }], deletes: { R: { count: 1, items: [{ docId: "d2", path: "docs/a.md" }] } } }),
  );
});

test("a rename in the same folder renames the file", () => {
  check(
    "a one-file document, and a directory document keeping its page's extension in its file name",
    input({
      docs: { d1: doc(), d2: dirDoc("deck.html", { page: "index.html" }) },
      records: { d1: rec("docs/plan.md", { "docs/plan.md": A }), d2: rec("docs/deck", { "docs/deck/index.html": B, "docs/deck/app.css": C }) },
      github: { "docs/guide.md": A, "docs/slides/index.html": B, "docs/slides/app.css": C },
      renames: { R: [["docs/plan.md", "docs/guide.md"], ["docs/deck/index.html", "docs/slides/index.html"], ["docs/deck/app.css", "docs/slides/app.css"]] },
    }),
    plan({ actions: [{ kind: "rename", docId: "d1", fileName: "guide.md" }, { kind: "rename", docId: "d2", fileName: "slides.html" }] }),
  );
});

test("a template's or a design's directory is its name verbatim, so GitHub's rename of it is its new name, a page's extension and all", () => {
  check(
    "a template named notes.md renamed to memo.md, and a design named acme.md renamed to brand",
    input({
      docs: { d1: dirDoc("notes.md", { kind: "template", page: "index.html" }), d2: dirDoc("acme.md", { kind: "design", page: "DESIGN.md" }) },
      records: { d1: rec("docs/notes.md", { "docs/notes.md/index.html": A, "docs/notes.md/AGENTS.md": B }), d2: rec("docs/acme.md", { "docs/acme.md/DESIGN.md": C }) },
      github: { "docs/memo.md/index.html": A, "docs/memo.md/AGENTS.md": B, "docs/brand/DESIGN.md": C },
      renames: { R: [["docs/notes.md/index.html", "docs/memo.md/index.html"], ["docs/notes.md/AGENTS.md", "docs/memo.md/AGENTS.md"], ["docs/acme.md/DESIGN.md", "docs/brand/DESIGN.md"]] },
    }),
    plan({ actions: [{ kind: "rename", docId: "d1", fileName: "memo.md" }, { kind: "rename", docId: "d2", fileName: "brand" }] }),
  );
});

test("a rename into another folder moves it", () => {
  check(
    "docs/plan.md to docs/archive/plan.md",
    input({
      docs: { d1: doc() },
      records: { d1: rec("docs/plan.md", { "docs/plan.md": A }) },
      github: { "docs/archive/plan.md": A },
      renames: { R: [["docs/plan.md", "docs/archive/plan.md"]] },
    }),
    plan({ actions: [{ kind: "move", docId: "d1", toDir: "docs/archive", fileName: "plan.md" }] }),
  );
});

test("a rename with an edit moves it and revises it", () => {
  check(
    "a one-file document renamed into another folder and edited in the same commit",
    input({
      docs: { d1: doc() },
      records: { d1: rec("docs/plan.md", { "docs/plan.md": A }) },
      github: { "docs/archive/plan-v2.md": B },
      renames: { R: [["docs/plan.md", "docs/archive/plan-v2.md"]] },
    }),
    plan({ actions: [{ kind: "move", docId: "d1", toDir: "docs/archive", fileName: "plan-v2.md" }, revise("d1", [["docs/archive/plan-v2.md", "index.md", B]])] }),
  );
  check(
    "a directory document renamed with one picture edited, one deleted and one added",
    input({
      docs: { d1: dirDoc("plan.md") },
      records: { d1: rec("docs/plan", PLAN_DIR) },
      github: { "docs/guide/index.md": A, "docs/guide/a.png": D, "docs/guide/c.png": E },
      renames: { R: [["docs/plan/index.md", "docs/guide/index.md"], ["docs/plan/a.png", "docs/guide/a.png"]] },
    }),
    plan({ actions: [{ kind: "rename", docId: "d1", fileName: "guide.md" }, revise("d1", [["docs/guide/a.png", "a.png", D], ["docs/guide/c.png", "c.png", E]], ["b.png"])] }),
  );
});

test("a vanished document with compare unusable is a deletion", () => {
  check(
    "the same bytes elsewhere make no rename when compare can't be used",
    input({
      docs: { d1: doc() },
      records: { d1: rec("docs/plan.md", { "docs/plan.md": A }) },
      github: { "docs/archive/plan.md": A },
      renames: { R: null },
    }),
    plan({ actions: [{ kind: "trash", docId: "d1" }], deletes: { R: { count: 1, items: [{ docId: "d1", path: "docs/plan.md" }] } } }),
  );
});

test("a rename out of every synced folder is a deletion", () => {
  check(
    "docs/plan.md to elsewhere/plan.md, which no mapping reads, though the read holds it there",
    input({
      docs: { d1: doc() },
      records: { d1: rec("docs/plan.md", { "docs/plan.md": A }) },
      github: { "elsewhere/plan.md": A },
      renames: { R: [["docs/plan.md", "elsewhere/plan.md"]] },
    }),
    plan({ actions: [{ kind: "trash", docId: "d1" }], deletes: { R: { count: 1, items: [{ docId: "d1", path: "docs/plan.md" }] } } }),
  );
});

/** Dana's second mapping on the same branch: `ben` to her folder S. */
const OTHER = { folderId: "S", path: "ben", ownerUid: DANA, live: 10 };
const OTHER_ROOT = { S: { parentId: null, name: "ben", dir: "ben", ownerUid: DANA } };
/** The same path mapped by Ben, to his folder S: another owner's mapping. */
const BENS = { ...OTHER, ownerUid: "ben" };
const BENS_ROOT = { S: { ...OTHER_ROOT.S, ownerUid: "ben" } };
const NONE_DELETED = { R: { count: 0, items: [] }, S: { count: 0, items: [] } };

test("a file a compare names renamed both into another mapping and within its own is renamed within its own: the place within comes first (ruling 4b-R59)", () => {
  // A compare from an older base spans Bikeshed's own commit, which sent an identical copy into ben's folder, and GitHub's rename of
  // Guides: git pairs the file with both. Ben's is Dana's too, so the place there is one a rename may land on (ruling R85), but the
  // place within its own mapping comes first, so it is no second place.
  check(
    "docs/Guides/a.md to ben/a.md and to docs/Manuals/a.md",
    input({
      mappings: [mapping(), OTHER],
      docs: { d1: doc({ folder: "F", fileName: "a.md" }), d2: doc({ folder: "F", fileName: "b.md" }) },
      records: { d1: rec("docs/Guides/a.md", { "docs/Guides/a.md": A }), d2: rec("docs/Guides/b.md", { "docs/Guides/b.md": B }) },
      github: { "ben/a.md": A, "docs/Manuals/a.md": A, "docs/Manuals/b.md": B },
      renames: { R: [["docs/Guides/a.md", "ben/a.md"], ["docs/Guides/a.md", "docs/Manuals/a.md"], ["docs/Guides/b.md", "docs/Manuals/b.md"]], S: [] },
      folders: { ...OTHER_ROOT, F: folder("R", "Guides", "docs/Guides") },
    }),
    plan({ actions: [{ kind: "moveFolder", folderId: "F", toDir: "docs", name: "Manuals" }], deletes: NONE_DELETED }),
  );
});

test("between two owners, a rename into the other's mapping is a deletion in its own, behind the breaker, and the file there is new to that mapping (ruling R85)", () => {
  check(
    "docs/plan.md to ben/plan.md, ben's mapped by Ben",
    input({
      mappings: [mapping(), BENS],
      docs: { d1: doc() },
      records: { d1: rec("docs/plan.md", { "docs/plan.md": A }) },
      github: { "ben/plan.md": A },
      renames: { R: [["docs/plan.md", "ben/plan.md"]], S: [] },
      folders: BENS_ROOT,
    }),
    plan({ actions: [{ kind: "trash", docId: "d1" }], deletes: { R: { count: 1, items: [{ docId: "d1", path: "docs/plan.md" }] }, S: { count: 0, items: [] } } }),
  );
  check(
    "the same, named only by Ben's compare",
    input({
      mappings: [mapping(), BENS],
      docs: { d1: doc() },
      records: { d1: rec("docs/plan.md", { "docs/plan.md": A }) },
      github: { "ben/plan.md": A },
      renames: { R: [], S: [["docs/plan.md", "ben/plan.md"]] },
      folders: BENS_ROOT,
    }),
    plan({ actions: [{ kind: "trash", docId: "d1" }], deletes: { R: { count: 1, items: [{ docId: "d1", path: "docs/plan.md" }] }, S: { count: 0, items: [] } } }),
  );
  check(
    "a folder of docs moved whole into Ben's: each document gone from its own mapping, never a folder moved across",
    input({
      mappings: [mapping(), BENS],
      docs: { d1: doc({ folder: "F", fileName: "a.md" }), d2: doc({ folder: "F", fileName: "b.md" }) },
      records: { d1: rec("docs/notes/a.md", { "docs/notes/a.md": A }), d2: rec("docs/notes/b.md", { "docs/notes/b.md": B }) },
      github: { "ben/notes/a.md": A, "ben/notes/b.md": B },
      renames: { R: [["docs/notes/a.md", "ben/notes/a.md"], ["docs/notes/b.md", "ben/notes/b.md"]], S: [] },
      folders: { ...BENS_ROOT, F: folder("R", "notes", "docs/notes") },
    }),
    plan({ actions: [{ kind: "trashFolder", folderId: "F" }], deletes: { R: { count: 2, items: [{ docId: "d1", path: "docs/notes/a.md" }, { docId: "d2", path: "docs/notes/b.md" }] }, S: { count: 0, items: [] } } }),
  );
  check(
    "someone else's document renamed into Ben's waits removed-on-github, which no move of its owner's can answer there",
    input({
      mappings: [mapping(), BENS],
      docs: { d1: doc({ ownerUid: LEE }) },
      records: { d1: rec("docs/plan.md", { "docs/plan.md": A }) },
      github: { "ben/plan.md": A },
      renames: { R: [["docs/plan.md", "ben/plan.md"]], S: [] },
      folders: BENS_ROOT,
    }),
    plan({ holds: { d1: { reason: "removed-on-github" } }, deletes: NONE_DELETED }),
  );
  check(
    "a document that left Dana's tree, renamed on GitHub into Ben's: its record keeps no place in Ben's to remove",
    input({
      mappings: [mapping(), BENS],
      docs: { d1: doc({ root: "X", folder: "X" }) },
      records: { d1: rec("docs/plan.md", { "docs/plan.md": A }) },
      github: { "ben/plan.md": A },
      renames: { R: [["docs/plan.md", "ben/plan.md"]], S: [] },
      folders: BENS_ROOT,
    }),
    plan({ deletes: NONE_DELETED }),
  );
});

test("GitHub's move of a document into another mapping of the same owner moves it there, into that mapping, as any move within one is followed (ruling R85)", () => {
  check(
    "docs/plan.md to ben/plan.md, both mappings Dana's",
    input({
      mappings: [mapping(), OTHER],
      docs: { d1: doc() },
      records: { d1: rec("docs/plan.md", { "docs/plan.md": A }) },
      github: { "ben/plan.md": A },
      renames: { R: [["docs/plan.md", "ben/plan.md"]], S: [] },
      folders: OTHER_ROOT,
    }),
    plan({ actions: [{ kind: "move", docId: "d1", toDir: "ben", fileName: "plan.md", into: "S" }], deletes: NONE_DELETED }),
  );
  check(
    "into a directory of ben's Bikeshed has no folder for, renamed and edited on the way",
    input({
      mappings: [mapping(), OTHER],
      docs: { d1: doc() },
      records: { d1: rec("docs/plan.md", { "docs/plan.md": A }) },
      github: { "ben/archive/roadmap.md": B },
      renames: { R: [["docs/plan.md", "ben/archive/roadmap.md"]], S: [] },
      folders: OTHER_ROOT,
    }),
    plan({ actions: [{ kind: "move", docId: "d1", toDir: "ben/archive", fileName: "roadmap.md", into: "S" }, revise("d1", [["ben/archive/roadmap.md", "index.md", B]])], deletes: NONE_DELETED }),
  );
  check(
    "a folder of docs moved whole into ben's moves as one, into ben's",
    input({
      mappings: [mapping(), OTHER],
      docs: { d1: doc({ folder: "F", fileName: "a.md" }), d2: doc({ folder: "F", fileName: "b.md" }) },
      records: { d1: rec("docs/notes/a.md", { "docs/notes/a.md": A }), d2: rec("docs/notes/b.md", { "docs/notes/b.md": B }) },
      github: { "ben/notes/a.md": A, "ben/notes/b.md": B },
      renames: { R: [["docs/notes/a.md", "ben/notes/a.md"], ["docs/notes/b.md", "ben/notes/b.md"]], S: [] },
      folders: { ...OTHER_ROOT, F: folder("R", "notes", "docs/notes") },
    }),
    plan({ actions: [{ kind: "moveFolder", folderId: "F", toDir: "ben", name: "notes", into: "S" }], deletes: NONE_DELETED }),
  );
  check(
    "someone else's document at home in Dana's folder waits moved-on-github, naming GitHub's place, as a move within her mapping waits for its owner",
    input({
      mappings: [mapping(), OTHER],
      docs: { d1: doc({ ownerUid: LEE }) },
      records: { d1: rec("docs/plan.md", { "docs/plan.md": A }) },
      github: { "ben/plan.md": A },
      renames: { R: [["docs/plan.md", "ben/plan.md"]], S: [] },
      folders: OTHER_ROOT,
    }),
    plan({ holds: { d1: { reason: "moved-on-github", detail: ["ben/plan.md"], moved: "ben/plan.md", there: ["ben/plan.md"] } }, deletes: NONE_DELETED }),
  );
  check(
    "a document that left Dana's tree, renamed on GitHub into ben's: its record keeps that place, so the send removes it there (ruling R64)",
    input({
      mappings: [mapping(), OTHER],
      docs: { d1: doc({ root: "X", folder: "X" }) },
      records: { d1: rec("docs/plan.md", { "docs/plan.md": A }) },
      github: { "ben/plan.md": A },
      renames: { R: [["docs/plan.md", "ben/plan.md"]], S: [] },
      folders: OTHER_ROOT,
    }),
    plan({ leftAt: { d1: "ben/plan.md" }, deletes: NONE_DELETED }),
  );
});

test("a listing moved into another mapping of the same owner moves the owner's own placement into that mapping's folder, and one somebody else made waits for them (ruling R85)", () => {
  check(
    "Lee's documents listed in Dana's root, by Dana and by Sam, both moved into ben's",
    input({
      mappings: [mapping(), OTHER],
      docs: { d1: doc({ ownerUid: LEE, placedBy: DANA }), d2: doc({ ownerUid: LEE, placedBy: "sam", fileName: "b.md" }) },
      records: { d1: rec("docs/plan.md", { "docs/plan.md": A }), d2: rec("docs/b.md", { "docs/b.md": B }) },
      github: { "ben/plan.md": A, "ben/b.md": B },
      renames: { R: [["docs/plan.md", "ben/plan.md"], ["docs/b.md", "ben/b.md"]], S: [] },
      folders: OTHER_ROOT,
    }),
    plan({
      actions: [{ kind: "place", docId: "d1", toDir: "ben", fileName: "plan.md", into: "S" }],
      holds: { d2: { reason: "moved-on-github", detail: ["ben/b.md"], moved: "ben/b.md", there: ["ben/b.md"] } },
      deletes: NONE_DELETED,
    }),
  );
});

test("a move into another mapping of the same owner counts as neither a removal from its own, for the breaker, nor a file new in the other, for arrivals (ruling R85)", () => {
  // Both of Dana's documents in docs move into ben's: as removals, two of two would trip the breaker.
  const row = input({
    mappings: [mapping({ live: 2 }), OTHER],
    docs: { d1: doc(), d2: doc({ fileName: "b.md" }) },
    records: { d1: rec("docs/plan.md", { "docs/plan.md": A }), d2: rec("docs/b.md", { "docs/b.md": B }) },
    github: { "ben/plan.md": A, "ben/b.md": B },
    renames: { R: [["docs/plan.md", "ben/plan.md"], ["docs/b.md", "ben/b.md"]], S: [] },
    folders: OTHER_ROOT,
  });
  check(
    "both moved, none deleted",
    row,
    plan({
      actions: [
        { kind: "move", docId: "d1", toDir: "ben", fileName: "plan.md", into: "S" },
        { kind: "move", docId: "d2", toDir: "ben", fileName: "b.md", into: "S" },
      ],
      deletes: NONE_DELETED,
    }),
  );
  const { claims } = planInbound(row);
  assert.deepEqual(claims, ["ben/b.md", "ben/plan.md"], "where GitHub moved them is their records'");
  const known = { folders: new Set(["ben"]), claimed: new Set(claims) };
  assert.deepEqual(classify({ root: "ben", space: "document", entries: row.github, ignored: () => false, known }), { units: [], folders: [], notSynced: [], leftAlone: [] }, "so nothing in ben's is new");
});

test("a rename into another mapping of the same owner that only that mapping's compare names is followed: each compares from its own base (ruling R85)", () => {
  // Docs read the head after the move already, so its compare from there names nothing; ben's compares from an older head.
  for (const [name, R] of [["docs' compare names nothing", []], ["docs' compare can't be had", null]]) {
    check(
      name,
      input({
        mappings: [mapping(), OTHER],
        docs: { d1: doc() },
        records: { d1: rec("docs/plan.md", { "docs/plan.md": A }) },
        github: { "ben/plan.md": A },
        renames: { R, S: [["docs/plan.md", "ben/plan.md"]] },
        folders: OTHER_ROOT,
      }),
      plan({ actions: [{ kind: "move", docId: "d1", toDir: "ben", fileName: "plan.md", into: "S" }], deletes: NONE_DELETED }),
    );
  }
  check(
    "a rename within ben's, from where a record of docs' last agreed its document, is no rename of that record's: ben's compare gives only what came into ben's from outside",
    input({
      mappings: [mapping(), OTHER],
      // Taken from ben's into docs' by a pass, its record docs' since, at the place GitHub put it, which GitHub has since deleted.
      docs: { d1: doc() },
      records: { d1: rec("ben/plan.md", { "ben/plan.md": A }, { moved: "docs/plan.md" }) },
      github: { "ben/other.md": A },
      renames: { R: [], S: [["ben/plan.md", "ben/other.md"]] },
      folders: OTHER_ROOT,
    }),
    plan({ actions: [{ kind: "trash", docId: "d1" }], deletes: { R: { count: 1, items: [{ docId: "d1", path: "ben/plan.md" }] }, S: { count: 0, items: [] } } }),
  );
  check(
    "a rename within docs that only ben's compare names is no rename of docs': ben's compare names only what lands in ben's",
    input({
      mappings: [mapping(), OTHER],
      docs: { d1: doc() },
      records: { d1: rec("docs/plan.md", { "docs/plan.md": A }) },
      github: { "docs/roadmap.md": A },
      renames: { R: [], S: [["docs/plan.md", "docs/roadmap.md"]] },
      folders: OTHER_ROOT,
    }),
    plan({ actions: [{ kind: "trash", docId: "d1" }], deletes: { R: { count: 1, items: [{ docId: "d1", path: "docs/plan.md" }] }, S: { count: 0, items: [] } } }),
  );
});

test("a document a pass took into another mapping of the same owner, which stopped before its record became that mapping's, is decided as its record's: GitHub's edit that came with the move comes in (ruling R85)", () => {
  check(
    "its record still docs', keeping GitHub's place in ben's, where Bikeshed has it now",
    input({
      mappings: [mapping(), OTHER],
      docs: { d1: doc({ root: "S", folder: "S" }) },
      records: { d1: rec("docs/plan.md", { "docs/plan.md": A }, { moved: "ben/plan.md" }) },
      github: { "ben/plan.md": B },
      renames: { R: [], S: [] },
      folders: OTHER_ROOT,
    }),
    { ...plan({ actions: [revise("d1", [["ben/plan.md", "index.md", B]])], deletes: NONE_DELETED }), rehome: { d1: "S" } },
  );
  // Decided as ben's, which its record becomes first: a move GitHub made since is planned from there.
  for (const [name, to, action] of [
    ["moved on within ben's", "ben/archive/plan.md", { kind: "move", docId: "d1", toDir: "ben/archive", fileName: "plan.md" }],
    ["moved back into docs", "docs/back/plan.md", { kind: "move", docId: "d1", toDir: "docs/back", fileName: "plan.md", into: "R" }],
  ]) {
    // Moved on from where a pass took it, which its record keeps beside GitHub's new place until it lands (ruling R93).
    check(
      name,
      input({
        mappings: [mapping(), OTHER],
        docs: { d1: doc({ root: "S", folder: "S" }) },
        records: { d1: rec("docs/plan.md", { "docs/plan.md": A }, { moved: "ben/plan.md" }) },
        github: { [to]: A },
        renames: { R: [], S: [["ben/plan.md", to]] },
        folders: OTHER_ROOT,
      }),
      { ...plan({ actions: [action], deletes: NONE_DELETED, followed: { d1: "ben/plan.md" } }), rehome: { d1: "S" } },
    );
  }
});

/** Ben's folder S, mapped by Dana, taking no changes this pass: paused, say. Nothing of the branch beneath it is read. */
const RESTING = { folderId: "S", path: "ben", ownerUid: DANA };

test("GitHub's move into a mapping of the same owner that takes no changes this pass waits for it, keeping GitHub's place, never the Trash (ruling 5a-R12)", () => {
  const row = (extra) => input({ docs: { d1: doc() }, records: { d1: rec("docs/plan.md", { "docs/plan.md": A }) }, github: {}, renames: { R: [["docs/plan.md", "ben/plan.md"]] }, ...extra });
  const waits = { reason: "folder-paused", detail: ["ben"], moved: "ben/plan.md" };
  check("compare names the move into ben's", { ...row({}), resting: [RESTING] }, plan({ holds: { d1: waits } }));
  check(
    "a later pass, whose compare no longer names it: the place its record keeps says where it went",
    { ...row({ records: { d1: rec("docs/plan.md", { "docs/plan.md": A }, { moved: "ben/plan.md" }) }, renames: { R: [] } }), resting: [RESTING] },
    plan({ holds: { d1: waits } }),
  );
  check(
    "changed in Bikeshed too, it waits as changed on both sides, keeping GitHub's place",
    { ...row({ docs: { d1: doc({ currentVersion: "v2" }) } }), resting: [RESTING] },
    plan({ holds: { d1: { reason: "changed-on-github", detail: ["docs/plan.md"], moved: "ben/plan.md", there: ["ben/plan.md"] } } }),
  );
  check(
    "someone else's document waits for its owner, as within one mapping",
    { ...row({ docs: { d1: doc({ ownerUid: LEE }) } }), resting: [RESTING] },
    plan({ holds: { d1: { reason: "moved-on-github", detail: ["ben/plan.md"], moved: "ben/plan.md", there: ["ben/plan.md"] } } }),
  );
  check(
    "another owner's mapping is read as before: a removal, behind the breaker",
    { ...row({}), resting: [{ ...RESTING, ownerUid: "ben" }] },
    plan({ actions: [{ kind: "trash", docId: "d1" }], deletes: { R: { count: 1, items: [{ docId: "d1", path: "docs/plan.md" }] } } }),
  );
});

test("a record keeping GitHub's place in a mapping that takes no changes this pass, its document in no tree this pass reads, waits exactly as it is (ruling 5a-R13)", () => {
  const kept = rec("docs/plan.md", { "docs/plan.md": A }, { moved: "ben/plan.md" });
  const waits = { holds: { d1: { reason: "folder-paused", detail: ["ben"] } } };
  check(
    "taken into ben's by a pass that stopped before its record became ben's, while ben's is paused",
    { ...input({ docs: {}, records: { d1: kept }, github: {}, renames: { R: [] } }), resting: [RESTING] },
    { ...plan(waits), waiting: ["d1"] },
  );
  check(
    "moved out of docs in Bikeshed while it waits for ben's, whoever's ben's is: nothing there is removed for it",
    { ...input({ docs: { d1: doc({ root: "X", folder: "X" }) }, records: { d1: kept }, github: {}, renames: { R: [] } }), resting: [{ ...RESTING, ownerUid: "ben" }] },
    { ...plan(waits), waiting: ["d1"] },
  );
});

test("a record whose document left its tree keeps where GitHub moved it, so the send removes it there, and nowhere another record names (ruling R64)", () => {
  check(
    "four of Dana's documents moved out of her tree in Bikeshed: one renamed on GitHub, one whose record keeps GitHub's place, one where it was, and one renamed onto another record's path",
    input({
      docs: { d5: doc({ fileName: "e.md" }) },
      records: {
        d1: rec("docs/plan.md", { "docs/plan.md": A }),
        d2: rec("docs/b.md", { "docs/b.md": B }, { moved: "docs/x/b.md" }),
        d3: rec("docs/c.md", { "docs/c.md": C }),
        d4: rec("docs/d.md", { "docs/d.md": D }),
        d5: rec("docs/e.md", { "docs/e.md": E }),
      },
      github: { "docs/archive/plan.md": A, "docs/x/b.md": B, "docs/c.md": C, "docs/e.md": D },
      renames: { R: [["docs/plan.md", "docs/archive/plan.md"], ["docs/d.md", "docs/e.md"]] },
    }),
    plan({ actions: [revise("d5", [["docs/e.md", "index.md", D]])], leftAt: { d1: "docs/archive/plan.md", d2: "docs/x/b.md" } }),
  );
});

test("someone else's document removed holds removed-on-github, and moved holds moved-on-github, but edited revises", () => {
  check(
    "three of Lee's documents in Dana's folder",
    input({
      docs: { d1: doc({ ownerUid: LEE, fileName: "a.md" }), d2: doc({ ownerUid: LEE, fileName: "b.md" }), d3: doc({ ownerUid: LEE, fileName: "c.md" }) },
      records: { d1: rec("docs/a.md", { "docs/a.md": A }), d2: rec("docs/b.md", { "docs/b.md": B }), d3: rec("docs/c.md", { "docs/c.md": C }) },
      github: { "docs/x/b.md": B, "docs/c.md": D },
      renames: { R: [["docs/b.md", "docs/x/b.md"]] },
    }),
    plan({
      actions: [revise("d3", [["docs/c.md", "index.md", D]])],
      holds: { d1: { reason: "removed-on-github" }, d2: { reason: "moved-on-github", detail: ["docs/x/b.md"], moved: "docs/x/b.md", there: ["docs/x/b.md"] } },
      // Only Lee can put d1 in the Trash, so the breaker, which guards what a pass would trash, doesn't count it.
      deletes: NO_DELETES,
    }),
  );
});

test("a home document's rename in place is planned rename whoever owns it, and a move of somebody else's waits for them whole, renamed too or not", () => {
  check(
    "five of Lee's documents at home in Dana's folder: a page, a directory document and a page in a folder beneath, each renamed where it is; one moved; one moved and renamed",
    input({
      docs: {
        d1: doc({ ownerUid: LEE, fileName: "a.md" }),
        d2: dirDoc("deck.html", { ownerUid: LEE, page: "index.html" }),
        d3: doc({ ownerUid: LEE, folder: "G", fileName: "c.md" }),
        d4: doc({ ownerUid: LEE, fileName: "d.md" }),
        d5: doc({ ownerUid: LEE, fileName: "e.md" }),
      },
      records: {
        d1: rec("docs/a.md", { "docs/a.md": A }),
        d2: rec("docs/deck", { "docs/deck/index.html": B }),
        d3: rec("docs/Guides/c.md", { "docs/Guides/c.md": C }),
        d4: rec("docs/d.md", { "docs/d.md": D }),
        d5: rec("docs/e.md", { "docs/e.md": E }),
      },
      github: { "docs/a2.md": A, "docs/slides/index.html": B, "docs/Guides/c2.md": C, "docs/x/d.md": D, "docs/x/e2.md": E },
      renames: { R: [["docs/a.md", "docs/a2.md"], ["docs/deck/index.html", "docs/slides/index.html"], ["docs/Guides/c.md", "docs/Guides/c2.md"], ["docs/d.md", "docs/x/d.md"], ["docs/e.md", "docs/x/e2.md"]] },
      folders: { G: folder("R", "Guides", "docs/Guides") },
    }),
    plan({
      // A name is renameFile's to judge, as the mapping's owner, who must be able to edit it; a home is its owner's alone to move,
      // and a new name that comes with a move waits with it.
      actions: [{ kind: "rename", docId: "d1", fileName: "a2.md" }, { kind: "rename", docId: "d2", fileName: "slides.html" }, { kind: "rename", docId: "d3", fileName: "c2.md" }],
      holds: {
        d4: { reason: "moved-on-github", detail: ["docs/x/d.md"], moved: "docs/x/d.md", there: ["docs/x/d.md"] },
        d5: { reason: "moved-on-github", detail: ["docs/x/e2.md"], moved: "docs/x/e2.md", there: ["docs/x/e2.md"] },
      },
    }),
  );
});

test("a directory document whose page is gone while other files remain holds page-gone-on-github", () => {
  const { "docs/plan/index.md": _, ...rest } = PLAN_DIR;
  check(
    "index.md gone, the pictures still there",
    input({ docs: { d1: dirDoc("plan.md") }, records: { d1: rec("docs/plan", PLAN_DIR) }, github: rest }),
    plan({ holds: { d1: { reason: "page-gone-on-github", detail: ["docs/plan/index.md"] } } }),
  );
});

test("a document Bikeshed moved that GitHub moved elsewhere holds changed-on-github, remembering GitHub's place", () => {
  const folders = { F: folder("R", "notes", "docs/notes"), G: folder("R", "archive", "docs/archive") };
  check(
    "moved to notes in Bikeshed and to archive on GitHub",
    input({
      docs: { d1: doc({ folder: "F" }) },
      records: { d1: rec("docs/plan.md", { "docs/plan.md": A }) },
      github: { "docs/archive/plan.md": A },
      renames: { R: [["docs/plan.md", "docs/archive/plan.md"]] },
      folders,
    }),
    plan({ holds: { d1: { reason: "changed-on-github", detail: ["docs/plan.md"], moved: "docs/archive/plan.md", there: ["docs/archive/plan.md"], pullable: true } } }),
  );
  check(
    "moved to archive on both sides, GitHub editing it too: no move, but the edit comes in",
    input({
      docs: { d1: doc({ folder: "G" }), d2: doc({ folder: "G", fileName: "b.md" }) },
      records: { d1: rec("docs/plan.md", { "docs/plan.md": A }), d2: rec("docs/b.md", { "docs/b.md": B }) },
      github: { "docs/archive/plan.md": A, "docs/archive/b.md": C },
      renames: { R: [["docs/plan.md", "docs/archive/plan.md"], ["docs/b.md", "docs/archive/b.md"]] },
      folders,
    }),
    plan({ actions: [revise("d2", [["docs/archive/b.md", "index.md", C]])], metAt: { d1: "docs/archive/plan.md", d2: "docs/archive/b.md" } }),
  );
  check(
    "moved in Bikeshed, edited in place on GitHub: revised as usual",
    input({
      docs: { d1: doc({ folder: "F" }) },
      records: { d1: rec("docs/plan.md", { "docs/plan.md": A }) },
      github: { "docs/plan.md": B },
      folders,
    }),
    plan({ actions: [revise("d1", [["docs/plan.md", "index.md", B]])] }),
  );
});

test("a document GitHub moved to where Bikeshed has it keeps GitHub's place for its record until the send agrees it there, so no later compare must find the rename again", () => {
  const folders = { G: folder("R", "archive", "docs/archive") };
  check(
    "moved to archive on both sides, one of them edited on GitHub too",
    input({
      docs: { d1: doc({ folder: "G" }), d2: doc({ folder: "G", fileName: "b.md" }) },
      records: { d1: rec("docs/plan.md", { "docs/plan.md": A }), d2: rec("docs/b.md", { "docs/b.md": B }) },
      github: { "docs/archive/plan.md": A, "docs/archive/b.md": C },
      renames: { R: [["docs/plan.md", "docs/archive/plan.md"], ["docs/b.md", "docs/archive/b.md"]] },
      folders,
    }),
    plan({ actions: [revise("d2", [["docs/archive/b.md", "index.md", C]])], metAt: { d1: "docs/archive/plan.md", d2: "docs/archive/b.md" } }),
  );
  check(
    "its record keeps that place already, compare unusable: nothing to keep again",
    input({
      docs: { d1: doc({ folder: "G" }) },
      records: { d1: rec("docs/plan.md", { "docs/plan.md": A }, { moved: "docs/archive/plan.md" }) },
      github: { "docs/archive/plan.md": A },
      renames: { R: null },
      folders,
    }),
    plan(),
  );
});

test("a recorded moved keeps its hold whatever compare says now", () => {
  check(
    "compare unusable: Lee's document stays held at GitHub's place, Dana's moves there, one moved back is nothing",
    input({
      docs: { d1: doc({ ownerUid: LEE, fileName: "b.md" }), d2: doc({ fileName: "c.md" }), d3: doc({ ownerUid: LEE, fileName: "e.md" }) },
      records: {
        d1: rec("docs/b.md", { "docs/b.md": B }, { moved: "docs/x/b.md" }),
        d2: rec("docs/c.md", { "docs/c.md": C }, { moved: "docs/x/c.md" }),
        d3: rec("docs/e.md", { "docs/e.md": E }, { moved: "docs/x/e.md" }),
      },
      github: { "docs/x/b.md": B, "docs/x/c.md": C, "docs/e.md": E },
      renames: { R: null },
    }),
    plan({
      actions: [{ kind: "move", docId: "d2", toDir: "docs/x", fileName: "c.md" }],
      holds: { d1: { reason: "moved-on-github", detail: ["docs/x/b.md"], moved: "docs/x/b.md", there: ["docs/x/b.md"] } },
    }),
  );
  check(
    "moved on again since: compare's rename from GitHub's last place is followed",
    input({
      docs: { d1: doc({ ownerUid: LEE, fileName: "b.md" }) },
      records: { d1: rec("docs/b.md", { "docs/b.md": B }, { moved: "docs/x/b.md" }) },
      github: { "docs/y/b.md": B },
      renames: { R: [["docs/x/b.md", "docs/y/b.md"]] },
    }),
    plan({ holds: { d1: { reason: "moved-on-github", detail: ["docs/y/b.md"], moved: "docs/y/b.md", there: ["docs/y/b.md"] } } }),
  );
});

test("a rename that meets a draft is held with moved, and comes in as a move once the draft is gone, with compare unusable", () => {
  const records = { d1: rec("docs/plan.md", { "docs/plan.md": A }), d2: rec("docs/b.md", { "docs/b.md": B }), d3: rec("docs/c.md", { "docs/c.md": C }) };
  const github = { "docs/archive/plan.md": D, "docs/archive/b.md": B, "docs/archive/c.md": C };
  check(
    "renamed on GitHub while Bikeshed has a draft, a newer version, and the document in the Trash",
    input({
      docs: { d1: doc({ draft: true }), d2: doc({ fileName: "b.md", currentVersion: "v2" }), d3: doc({ fileName: "c.md", live: false }) },
      records,
      github,
      renames: { R: [["docs/plan.md", "docs/archive/plan.md"], ["docs/b.md", "docs/archive/b.md"], ["docs/c.md", "docs/archive/c.md"]] },
    }),
    plan({
      holds: {
        d1: { reason: "changed-on-github", detail: ["docs/plan.md"], moved: "docs/archive/plan.md", there: ["docs/archive/plan.md"], pullable: true },
        d2: { reason: "changed-on-github", detail: ["docs/b.md"], moved: "docs/archive/b.md", there: ["docs/archive/b.md"], pullable: true },
        d3: { reason: "changed-on-github", detail: ["docs/c.md"], moved: "docs/archive/c.md", there: ["docs/archive/c.md"], pullable: true },
      },
    }),
  );
  const moved = (id, path) => ({ ...records[id], moved: path });
  check(
    "the draft gone and the Trash left, compare unusable: the recorded moved comes in as a move, with GitHub's edit; the newer version still waits",
    input({
      docs: { d1: doc(), d2: doc({ fileName: "b.md", currentVersion: "v2" }), d3: doc({ fileName: "c.md" }) },
      records: { d1: moved("d1", "docs/archive/plan.md"), d2: moved("d2", "docs/archive/b.md"), d3: moved("d3", "docs/archive/c.md") },
      github,
      renames: { R: null },
    }),
    plan({
      actions: [
        { kind: "move", docId: "d1", toDir: "docs/archive", fileName: "plan.md" },
        { kind: "move", docId: "d3", toDir: "docs/archive", fileName: "c.md" },
        revise("d1", [["docs/archive/plan.md", "index.md", D]]),
      ],
      holds: { d2: { reason: "changed-on-github", detail: ["docs/b.md"], moved: "docs/archive/b.md", there: ["docs/archive/b.md"], pullable: true } },
    }),
  );
});

test("a document a pass already took to the place its record keeps is followed from there when GitHub renames it again, never held as Bikeshed's change", () => {
  check(
    "renamed to roadmap.md, its record not caught up, then renamed again to final.md",
    input({
      docs: { d1: doc({ fileName: "roadmap.md" }) },
      records: { d1: rec("docs/plan.md", { "docs/plan.md": A }, { moved: "docs/roadmap.md" }) },
      github: { "docs/final.md": A },
      renames: { R: [["docs/roadmap.md", "docs/final.md"]] },
    }),
    plan({ actions: [{ kind: "rename", docId: "d1", fileName: "final.md" }], followed: { d1: "docs/roadmap.md" } }),
  );
  check(
    "moved into Guides, its record not caught up, then renamed there: a rename where it is now",
    input({
      docs: { d1: doc({ folder: "G" }) },
      records: { d1: rec("docs/plan.md", { "docs/plan.md": A }, { moved: "docs/Guides/plan.md" }) },
      github: { "docs/Guides/roadmap.md": A },
      renames: { R: [["docs/Guides/plan.md", "docs/Guides/roadmap.md"]] },
      folders: { G: folder("R", "Guides", "docs/Guides") },
    }),
    plan({ actions: [{ kind: "rename", docId: "d1", fileName: "roadmap.md" }], followed: { d1: "docs/Guides/plan.md" } }),
  );
  check(
    "moved into Guides, its record not caught up, then moved back up with a new name: a move from where it is now",
    input({
      docs: { d1: doc({ folder: "G" }) },
      records: { d1: rec("docs/plan.md", { "docs/plan.md": A }, { moved: "docs/Guides/plan.md" }) },
      github: { "docs/roadmap.md": A },
      renames: { R: [["docs/Guides/plan.md", "docs/roadmap.md"]] },
      folders: { G: folder("R", "Guides", "docs/Guides") },
    }),
    plan({ actions: [{ kind: "move", docId: "d1", toDir: "docs", fileName: "roadmap.md" }], followed: { d1: "docs/Guides/plan.md" } }),
  );
});

test("a place a pass took a document to, following GitHub, stays GitHub's while the document waits for GitHub's next move, never read as Bikeshed's (ruling R93)", () => {
  // Sam's document, which Lee listed in Guides; the pass took the listing with Guides when GitHub renamed it from notes, and its
  // record never caught up: a pass died, or it waited for something else.
  const SAM = "sam";
  const folders = { G: folder("R", "Guides", "docs/Guides"), H: folder("R", "Archive", "docs/Archive") };
  const listing = doc({ ownerUid: SAM, folder: "G", fileName: "b.md", placedBy: LEE });
  const waits = { d1: { reason: "moved-on-github", detail: ["docs/b.md"], moved: "docs/b.md", there: ["docs/b.md"] } };
  check(
    "GitHub moves it out of Guides: it waits for Lee, its record keeping where the pass took it beside GitHub's place",
    input({ docs: { d1: listing }, records: { d1: rec("docs/notes/b.md", { "docs/notes/b.md": B }, { moved: "docs/Guides/b.md" }) }, github: { "docs/b.md": B }, renames: { R: [["docs/Guides/b.md", "docs/b.md"]] }, folders }),
    plan({ holds: waits, followed: { d1: "docs/Guides/b.md" } }),
  );
  const kept = rec("docs/notes/b.md", { "docs/notes/b.md": B }, { moved: "docs/b.md", followed: "docs/Guides/b.md" });
  check(
    "the next pass, compare unusable: it still waits for Lee, never changed on both sides",
    input({ docs: { d1: listing }, records: { d1: kept }, github: { "docs/b.md": B }, renames: { R: null }, folders }),
    plan({ holds: waits, followed: { d1: "docs/Guides/b.md" } }),
  );
  check(
    "GitHub edits it there too: still waiting for Lee",
    input({ docs: { d1: listing }, records: { d1: kept }, github: { "docs/b.md": C }, renames: { R: [] }, folders }),
    plan({ holds: waits, followed: { d1: "docs/Guides/b.md" } }),
  );
  check(
    "Lee moves the listing to Archive in Bikeshed meanwhile: changed on both sides, and where the pass took it is forgotten",
    input({ docs: { d1: { ...listing, folder: "H" } }, records: { d1: kept }, github: { "docs/b.md": B }, renames: { R: [] }, folders }),
    plan({ holds: { d1: { reason: "changed-on-github", detail: ["docs/notes/b.md"], moved: "docs/b.md", there: ["docs/b.md"], pullable: true } } }),
  );
  check(
    "Lee moves the listing where GitHub has it: nothing waits, and nothing is kept",
    input({ docs: { d1: { ...listing, folder: "R" } }, records: { d1: kept }, github: { "docs/b.md": B }, renames: { R: [] }, folders }),
    plan(),
  );
  check(
    "Dana's own document, taken to Guides, which GitHub moves on to Archive: a move from where it is, keeping where the pass took it in case the move is refused",
    input({
      docs: { d1: doc({ folder: "G", fileName: "b.md" }) },
      records: { d1: rec("docs/notes/b.md", { "docs/notes/b.md": B }, { moved: "docs/Archive/b.md", followed: "docs/Guides/b.md" }) },
      github: { "docs/Archive/b.md": B },
      renames: { R: null },
      folders,
    }),
    plan({ actions: [{ kind: "move", docId: "d1", toDir: "docs/Archive", fileName: "b.md" }], followed: { d1: "docs/Guides/b.md" } }),
  );
  check(
    "the same with a draft saved in Bikeshed since: changed on both sides, and still GitHub's place it was taken to, for when the draft goes",
    input({
      docs: { d1: doc({ folder: "G", fileName: "b.md", draft: true }) },
      records: { d1: rec("docs/notes/b.md", { "docs/notes/b.md": B }, { moved: "docs/Archive/b.md", followed: "docs/Guides/b.md" }) },
      github: { "docs/Archive/b.md": B },
      renames: { R: null },
      folders,
    }),
    plan({ holds: { d1: { reason: "changed-on-github", detail: ["docs/notes/b.md"], moved: "docs/Archive/b.md", there: ["docs/Archive/b.md"], pullable: true } }, followed: { d1: "docs/Guides/b.md" } }),
  );
});

test("a listing GitHub moves back to the place Bikeshed followed it to stays listed, its followed mark kept (seeds 94002684, 96001258; ruling R93)", () => {
  // Sam's document, which Dana listed; a pass took her listing where GitHub moved it, and its record never caught up: a pass died,
  // the folder was paused, or it waited for an editor. No compare names the way back: it spans none of it, or can't be used.
  const SAM = "sam";
  const folders = { G: folder("R", "Guides", "docs/Guides"), H: folder("R", "Archive", "docs/Archive") };
  const listing = (extra = {}) => doc({ ownerUid: SAM, fileName: "b.md", placedBy: DANA, ...extra });
  const onward = rec("docs/notes/b.md", { "docs/notes/b.md": B }, { moved: "docs/Archive/b.md", followed: "docs/Guides/b.md" });
  for (const renames of [null, []]) {
    const how = renames === null ? "compare unusable" : "compare naming nothing";
    check(
      `taken to Guides, moved on to Archive, then back to Guides, ${how}: GitHub's place is where Bikeshed has it, never a removal`,
      input({ docs: { d1: listing({ folder: "G" }) }, records: { d1: onward }, github: { "docs/Guides/b.md": B }, renames: { R: renames }, folders }),
      plan({ metAt: { d1: "docs/Guides/b.md" } }),
    );
  }
  check(
    "the same, edited on GitHub there: the edit comes in where Bikeshed has it",
    input({ docs: { d1: listing({ folder: "G" }) }, records: { d1: onward }, github: { "docs/Guides/b.md": C }, renames: { R: null }, folders }),
    plan({ actions: [revise("d1", [["docs/Guides/b.md", "index.md", C]])], metAt: { d1: "docs/Guides/b.md" } }),
  );
  check(
    "the same with the document in the Trash: it waits where GitHub has it, so its record outlives the Trash (ruling R72)",
    input({ docs: { d1: listing({ folder: "G", live: false }) }, records: { d1: onward }, github: { "docs/Guides/b.md": B }, renames: { R: null }, folders }),
    plan({ holds: { d1: { reason: "changed-on-github", detail: ["docs/notes/b.md"], moved: "docs/Guides/b.md", there: ["docs/Guides/b.md"], pullable: true } } }),
  );
  const home = rec("docs/Guides/b.md", { "docs/Guides/b.md": B }, { moved: "docs/b.md" });
  const homeRow = (d, github = { "docs/Guides/b.md": B }) => input({ docs: { d1: d }, records: { d1: home }, github, renames: { R: [] }, folders });
  check(
    "taken from Guides to the root, then moved back to Guides, its record's own place: followed back, keeping where the pass took it in case the move is refused",
    homeRow(listing({ folder: "R" })),
    plan({ actions: [{ kind: "place", docId: "d1", toDir: "docs/Guides", fileName: "b.md" }], followed: { d1: "docs/b.md" } }),
  );
  check(
    "the same, compare naming the way back: followed back as it names it",
    input({ docs: { d1: listing({ folder: "R" }) }, records: { d1: home }, github: { "docs/Guides/b.md": B }, renames: { R: [["docs/b.md", "docs/Guides/b.md"]] }, folders }),
    plan({ actions: [{ kind: "place", docId: "d1", toDir: "docs/Guides", fileName: "b.md" }], followed: { d1: "docs/b.md" } }),
  );
  check(
    "the same, edited on GitHub on the way: followed back with its edit",
    homeRow(listing({ folder: "R" }), { "docs/Guides/b.md": C }),
    plan({ actions: [{ kind: "place", docId: "d1", toDir: "docs/Guides", fileName: "b.md" }, revise("d1", [["docs/Guides/b.md", "index.md", C]])], followed: { d1: "docs/b.md" } }),
  );
  check(
    "the same with a draft saved in Bikeshed: changed on both sides, GitHub's place and where the pass took it kept, for when the draft goes",
    homeRow(listing({ folder: "R", draft: true })),
    plan({ holds: { d1: { reason: "changed-on-github", detail: ["docs/Guides/b.md"], moved: "docs/Guides/b.md", there: ["docs/Guides/b.md"], pullable: true } }, followed: { d1: "docs/b.md" } }),
  );
  check("Dana moves her listing to Archive meanwhile: her move, which the send takes to GitHub, and nothing comes in", homeRow(listing({ folder: "H" })), plan());
  check(
    "Dana's own document, taken to the root and moved back: its home follows",
    homeRow(doc({ folder: "R", fileName: "b.md" })),
    plan({ actions: [{ kind: "move", docId: "d1", toDir: "docs/Guides", fileName: "b.md" }], followed: { d1: "docs/b.md" } }),
  );
  check(
    "Lee's listing, which a folder's move took there: it waits for Lee, keeping where the pass took it",
    homeRow(listing({ folder: "R", placedBy: LEE })),
    plan({ holds: { d1: { reason: "moved-on-github", detail: ["docs/Guides/b.md"], moved: "docs/Guides/b.md", there: ["docs/Guides/b.md"] } }, followed: { d1: "docs/b.md" } }),
  );
  check(
    "Dana's own document moved back to Guides, where another document's record names that place now: no rename may land there, and nothing comes in for it",
    input({
      docs: { d1: doc({ folder: "R", fileName: "b.md" }), d2: doc({ folder: "G", fileName: "b.md" }) },
      records: { d1: home, d2: rec("docs/Guides/b.md", { "docs/Guides/b.md": C }) },
      github: { "docs/Guides/b.md": B },
      renames: { R: [] },
      folders,
    }),
    plan({ actions: [revise("d2", [["docs/Guides/b.md", "index.md", B]])] }),
  );
  check(
    "renamed to roadmap.md, its record not caught up, then renamed back: renamed back where it is",
    input({ docs: { d1: doc({ fileName: "roadmap.md" }) }, records: { d1: rec("docs/plan.md", { "docs/plan.md": A }, { moved: "docs/roadmap.md" }) }, github: { "docs/plan.md": A }, renames: { R: [] } }),
    plan({ actions: [{ kind: "rename", docId: "d1", fileName: "plan.md" }], followed: { d1: "docs/roadmap.md" } }),
  );
});

test("a recorded moved whose files went back to the recorded path ends the hold with no move", () => {
  check(
    "Lee's document back and edited, Dana's back as agreed, and one back while Bikeshed has a draft",
    input({
      docs: { d1: doc({ ownerUid: LEE, fileName: "b.md" }), d2: doc({ fileName: "c.md" }), d3: doc({ fileName: "e.md", draft: true }) },
      records: {
        d1: rec("docs/b.md", { "docs/b.md": B }, { moved: "docs/x/b.md" }),
        d2: rec("docs/c.md", { "docs/c.md": C }, { moved: "docs/x/c.md" }),
        d3: rec("docs/e.md", { "docs/e.md": E }, { moved: "docs/x/e.md" }),
      },
      github: { "docs/b.md": D, "docs/c.md": C, "docs/e.md": A },
      renames: { R: [["docs/x/b.md", "docs/b.md"], ["docs/x/c.md", "docs/c.md"], ["docs/x/e.md", "docs/e.md"]] },
    }),
    plan({ actions: [revise("d1", [["docs/b.md", "index.md", D]])] }),
  );
  check(
    "the same with compare unusable: Lee's document is revised where it is, never read as removed",
    input({
      docs: { d1: doc({ ownerUid: LEE, fileName: "b.md" }), d2: doc({ fileName: "c.md" }) },
      records: { d1: rec("docs/b.md", { "docs/b.md": B }, { moved: "docs/x/b.md" }), d2: rec("docs/c.md", { "docs/c.md": C }, { moved: "docs/x/c.md" }) },
      github: { "docs/b.md": D, "docs/c.md": E },
      renames: { R: null },
    }),
    plan({ actions: [revise("d1", [["docs/b.md", "index.md", D]]), revise("d2", [["docs/c.md", "index.md", E]])] }),
  );
});

test("a folder renamed on GitHub is one moveFolder", () => {
  check(
    "docs/notes/ to docs/guides/, with a subfolder and an edit inside",
    input({
      docs: { d1: doc({ folder: "F", fileName: "a.md" }), d2: dirDoc("b.md", { folder: "G" }) },
      records: { d1: rec("docs/notes/a.md", { "docs/notes/a.md": A }), d2: rec("docs/notes/sub/b", { "docs/notes/sub/b/index.md": B, "docs/notes/sub/b/x.png": C }) },
      github: { "docs/guides/a.md": D, "docs/guides/sub/b/index.md": B, "docs/guides/sub/b/x.png": C },
      renames: { R: [["docs/notes/a.md", "docs/guides/a.md"], ["docs/notes/sub/b/index.md", "docs/guides/sub/b/index.md"], ["docs/notes/sub/b/x.png", "docs/guides/sub/b/x.png"]] },
      folders: { F: folder("R", "notes", "docs/notes"), G: folder("F", "sub", "docs/notes/sub") },
    }),
    plan({ actions: [{ kind: "moveFolder", folderId: "F", toDir: "docs", name: "guides" }, revise("d1", [["docs/guides/a.md", "index.md", D]])] }),
  );
  check(
    "into a folder Bikeshed already has, the documents move one by one",
    input({
      docs: { d1: doc({ folder: "F", fileName: "a.md" }) },
      records: { d1: rec("docs/notes/a.md", { "docs/notes/a.md": A }) },
      github: { "docs/guides/a.md": A },
      renames: { R: [["docs/notes/a.md", "docs/guides/a.md"]] },
      folders: { F: folder("R", "notes", "docs/notes"), H: folder("R", "guides", "docs/guides") },
    }),
    plan({ actions: [{ kind: "move", docId: "d1", toDir: "docs/guides", fileName: "a.md" }] }),
  );
});

test("a folder never moves whole while a document in it, in the Trash too, waits on a rename GitHub made of it elsewhere (ruling 4b-R55)", () => {
  // Guides holds Dana's g and Sam's s2, listed there by Lee, which GitHub moved out to docs/s2.md, its rename waiting, and Sam then
  // put in the Trash. GitHub moves g to docs/moved, so nothing is left at docs/Guides. Moved whole, the folder would take s2's
  // record to docs/moved/s2.md, where GitHub has nothing, and the conflict GitHub's copy is would be forgotten (ruling R72).
  check(
    "g moves alone, and s2 waits in the Trash where GitHub has it",
    input({
      docs: { g: doc({ folder: "F", fileName: "g.md" }), s2: doc({ folder: "F", ownerUid: "sam", placedBy: LEE, fileName: "s2.md", live: false }) },
      records: { g: rec("docs/Guides/g.md", { "docs/Guides/g.md": A }), s2: rec("docs/Guides/s2.md", { "docs/Guides/s2.md": B }, { moved: "docs/s2.md" }) },
      github: { "docs/moved/g.md": A, "docs/s2.md": C },
      renames: { R: [["docs/Guides/g.md", "docs/moved/g.md"]] },
      folders: { F: folder("R", "Guides", "docs/Guides") },
    }),
    plan({
      actions: [{ kind: "move", docId: "g", toDir: "docs/moved", fileName: "g.md" }],
      holds: { s2: { reason: "changed-on-github", detail: ["docs/Guides/s2.md"], moved: "docs/s2.md", there: ["docs/s2.md"], pullable: true } },
    }),
  );
});

test("a folder never moves whole past a document listed in it whose rename waits, its record still where the folder was before (ruling 4b-R56)", () => {
  // Guides is at docs/Guides2 since an earlier move. Sam's s2, listed there by Lee, waited through it: its record still names
  // docs/Guides/s2.md and keeps docs/Guides2/s2.md as `moved`. GitHub renames docs/Guides2 again, taking s2, and moves Sam's s1,
  // listed there by Dana, to docs/moved. Moved whole on s1's rename alone, the folder would take s2's listing where GitHub never
  // put it, and s2 would read as moved in Bikeshed too.
  check(
    "Dana's listing moves alone, and s2 waits for Lee where GitHub has it",
    input({
      docs: { s1: doc({ folder: "F", ownerUid: "sam", placedBy: DANA, fileName: "s1.md" }), s2: doc({ folder: "F", ownerUid: "sam", placedBy: LEE, fileName: "s2.md" }) },
      records: { s1: rec("docs/Guides2/s1.md", { "docs/Guides2/s1.md": A }), s2: rec("docs/Guides/s2.md", { "docs/Guides/s2.md": B }, { moved: "docs/Guides2/s2.md" }) },
      github: { "docs/moved/s1.md": A, "docs/Guides3/s2.md": C },
      renames: { R: [["docs/Guides2/s1.md", "docs/moved/s1.md"], ["docs/Guides2/s2.md", "docs/Guides3/s2.md"]] },
      folders: { F: folder("R", "Guides2", "docs/Guides2") },
    }),
    plan({
      actions: [{ kind: "place", docId: "s1", toDir: "docs/moved", fileName: "s1.md" }],
      holds: { s2: { reason: "moved-on-github", detail: ["docs/Guides3/s2.md"], moved: "docs/Guides3/s2.md", there: ["docs/Guides3/s2.md"] } },
      followed: { s2: "docs/Guides2/s2.md" },
    }),
  );
});

test("a document in the Trash whose file GitHub moved keeps its record when the folder it moved to is then ignored", () => {
  // g went to the Trash in Guides. GitHub renamed docs/Guides to docs/GuidesR1, and a pass followed it with the folder, keeping
  // docs/GuidesR1/g.md as g's `moved` before it died. GitHub then moved g on, out to docs/g-m2.md, and .bikeshedignore came to
  // leave docs/GuidesR1 alone. Where Bikeshed has g now is in that folder, but a document in the Trash goes nowhere until it is
  // restored: only its record's place says whether it is left alone, as the send judges it, so GitHub's move is the conflict it
  // was (ruling R72), and its record keeps GitHub's place.
  const row = {
    ...input({
      docs: { g: doc({ folder: "F", fileName: "g.md", live: false }) },
      records: { g: rec("docs/Guides/g.md", { "docs/Guides/g.md": A }, { moved: "docs/GuidesR1/g.md" }) },
      github: { "docs/g-m2.md": A },
      renames: { R: [["docs/Guides/g.md", "docs/g-m2.md"]] },
      folders: { F: folder("R", "GuidesR1", "docs/GuidesR1") },
    }),
    ignored: (p) => p === "docs/GuidesR1" || p.startsWith("docs/GuidesR1/"),
  };
  check(
    "g waits in the Trash where GitHub moved it, the place the pass followed it to kept beside (ruling R93)",
    row,
    plan({ holds: { g: { reason: "changed-on-github", detail: ["docs/Guides/g.md"], moved: "docs/g-m2.md", there: ["docs/g-m2.md"], pullable: true } }, followed: { g: "docs/GuidesR1/g.md" } }),
  );
  // Live there, it is left alone, as ever (ruling 4b-R14): only the Trash makes Bikeshed's place no place of its.
  check("live in the ignored folder, g is left alone", { ...row, docs: { g: doc({ folder: "F", fileName: "g.md" }) } }, { ...plan(), alone: ["g"] });
});

// ── A place a rename may not land on ────────────────────────────────────

const deck = (fileName, extra = {}) => dirDoc(fileName, { page: "index.html", ...extra });
const gone = (docId, path) => ({ R: { count: 1, items: [{ docId, path }] } });

test("a directory document deleted while one of its files moved into another directory document is a deletion", () => {
  check(
    "deck A gone, its logo moved into deck B",
    input({
      docs: { a: deck("a.html"), b: deck("b.html") },
      records: { a: rec("docs/a", { "docs/a/index.html": A, "docs/a/app.css": B, "docs/a/logo.png": C }), b: rec("docs/b", { "docs/b/index.html": D, "docs/b/app.css": E }) },
      github: { "docs/b/index.html": D, "docs/b/app.css": E, "docs/b/logo.png": C },
      renames: { R: [["docs/a/logo.png", "docs/b/logo.png"]] },
    }),
    plan({ actions: [revise("b", [["docs/b/logo.png", "logo.png", C]]), { kind: "trash", docId: "a" }], deletes: gone("a", "docs/a") }),
  );
});

test("a page moved up into its folder's directory is no rename of its document", () => {
  check(
    "docs/notes/plan/index.md to docs/notes/index.md, the picture removed, the folder holding another document",
    input({
      docs: { p: dirDoc("plan.md", { folder: "N" }), o: doc({ folder: "N", fileName: "other.md" }) },
      records: { p: rec("docs/notes/plan", { "docs/notes/plan/index.md": A, "docs/notes/plan/x.png": B }), o: rec("docs/notes/other.md", { "docs/notes/other.md": C }) },
      github: { "docs/notes/index.md": A, "docs/notes/other.md": C },
      renames: { R: [["docs/notes/plan/index.md", "docs/notes/index.md"]] },
      folders: { N: folder("R", "notes", "docs/notes") },
    }),
    plan({ actions: [{ kind: "trash", docId: "p" }], deletes: gone("p", "docs/notes/plan") }),
  );
});

test("a directory document deleted while one of its files moved elsewhere is a deletion, not a page gone", () => {
  check(
    "deck A gone, its logo moved into docs/assets",
    input({
      docs: { a: deck("a.html") },
      records: { a: rec("docs/a", { "docs/a/index.html": A, "docs/a/logo.png": C }) },
      github: { "docs/assets/logo.png": C, "docs/assets/other.png": D },
      renames: { R: [["docs/a/logo.png", "docs/assets/logo.png"]] },
    }),
    plan({ actions: [{ kind: "trash", docId: "a" }], deletes: gone("a", "docs/a") }),
  );
});

test("a folder whose document moved into another directory document is not moved onto it", () => {
  check(
    "docs/old/a.md to docs/b/a.md, inside deck B",
    input({
      docs: { a: doc({ folder: "O", fileName: "a.md" }), b: deck("b.html") },
      records: { a: rec("docs/old/a.md", { "docs/old/a.md": A }), b: rec("docs/b", { "docs/b/index.html": C, "docs/b/app.css": D }) },
      github: { "docs/b/a.md": A, "docs/b/index.html": C, "docs/b/app.css": D },
      renames: { R: [["docs/old/a.md", "docs/b/a.md"]] },
      folders: { O: folder("R", "old", "docs/old") },
    }),
    plan({ actions: [revise("b", [["docs/b/a.md", "a.md", A]]), { kind: "trashFolder", folderId: "O" }], deletes: gone("a", "docs/old/a.md") }),
  );
});

test("a rename onto a folder's directory is refused", () => {
  check(
    "docs/plan/ renamed whole to docs/empty/, an empty folder's directory",
    input({
      docs: { d1: dirDoc("plan.md") },
      records: { d1: rec("docs/plan", { "docs/plan/index.md": A, "docs/plan/a.png": B }) },
      github: { "docs/empty/index.md": A, "docs/empty/a.png": B },
      renames: { R: [["docs/plan/index.md", "docs/empty/index.md"], ["docs/plan/a.png", "docs/empty/a.png"]] },
      folders: { E: folder("R", "empty", "docs/empty") },
    }),
    plan({ actions: [{ kind: "trash", docId: "d1" }], deletes: gone("d1", "docs/plan") }),
  );
});

test("a rename into the directory a never-sent document's pull request opened at is weighed as with no record there at all: never a removal (ruling 5a-R42)", () => {
  // Guide never sent, its taken pull request open: its record names no file, only where the pull request opened. Y's rename into
  // that directory is Y's rename, the same plan as before the pull request existed, never Y gone.
  const y = { y: doc({ fileName: "y.md" }) };
  const github = { "docs/guide/index.md": A, "docs/guide/more.png": B, "docs/guide/AGENTS.md": C };
  const row = (records, docs) => input({ docs: { ...y, ...docs }, records: { y: rec("docs/y.md", { "docs/y.md": C }), ...records }, github, renames: { R: [["docs/y.md", "docs/guide/AGENTS.md"]] } });
  const pr = { guide: { root: "R", path: "docs/guide", paths: {}, version: null, pr: true, carries: ["docs/guide/index.md", "docs/guide/shot.png"] } };
  const guide = { guide: dirDoc("guide.md") };
  const { claims: _a, ...withPr } = planInbound(row(pr, guide));
  const { claims: _b, ...without } = planInbound(row({}, guide));
  // For the spelling and order property, which respells what records name: its carries are no part of the rename.
  const { carries: _carries, ...bare } = pr.guide;
  cases.push(row({ guide: bare }, guide));
  assert.deepEqual(withPr, without, "the same plan, record or none");
  assert.equal(withPr.actions.some((a) => a.kind === "trash" && a.docId === "y"), false, "Y is never put in the Trash");
  assert.deepEqual(withPr.deletes, NO_DELETES);
  // A record that names files there still refuses the rename, as before.
  const sent = { guide: { root: "R", path: "docs/guide", paths: { "docs/guide/index.md": A }, version: "v1" } };
  assert.deepEqual(planInbound(row(sent, guide)).deletes, gone("y", "docs/y.md"));
});

test("a rename onto a path another record names is refused, even one whose document is gone", () => {
  check(
    "docs/a.md renamed to docs/B.md, which a lingering record names as docs/b.md",
    input({
      docs: { a: doc({ fileName: "a.md" }) },
      records: { a: rec("docs/a.md", { "docs/a.md": A }), x: rec("docs/b.md", { "docs/b.md": B }) },
      github: { "docs/B.md": A },
      renames: { R: [["docs/a.md", "docs/B.md"]] },
    }),
    plan({ actions: [{ kind: "trash", docId: "a" }], deletes: gone("a", "docs/a.md") }),
  );
});

test("a rename onto a directory holding a path another record names is refused", () => {
  check(
    "docs/plan/ renamed to docs/x/, where a lingering record names docs/x/y.md",
    input({
      docs: { d1: dirDoc("plan.md") },
      records: { d1: rec("docs/plan", { "docs/plan/index.md": A, "docs/plan/a.png": B }), x: rec("docs/x/y.md", { "docs/x/y.md": C }) },
      github: { "docs/x/index.md": A, "docs/x/a.png": B, "docs/x/y.md": C },
      renames: { R: [["docs/plan/index.md", "docs/x/index.md"], ["docs/plan/a.png", "docs/x/a.png"]] },
    }),
    plan({ actions: [{ kind: "trash", docId: "d1" }], deletes: gone("d1", "docs/plan") }),
  );
});

// ── What keeps a folder from moving as one ──────────────────────────────

/** docs/notes/ moved to docs/guides/ on GitHub, with two documents in it. */
const notes = ({ docs, records = {}, folders = {} }) =>
  input({
    docs,
    records: { a: rec("docs/notes/a.md", { "docs/notes/a.md": A }), b: rec("docs/notes/b.md", { "docs/notes/b.md": B }), ...records },
    github: { "docs/guides/a.md": A, "docs/guides/b.md": B },
    renames: { R: [["docs/notes/a.md", "docs/guides/a.md"], ["docs/notes/b.md", "docs/guides/b.md"]] },
    folders: { F: folder("R", "notes", "docs/notes"), ...folders },
  });
const toGuides = (docId, fileName) => ({ kind: "move", docId, toDir: "docs/guides", fileName });

test("a folder holding someone else's document never moves as one", () => {
  check(
    "Lee's document beside Dana's",
    notes({ docs: { a: doc({ folder: "F", fileName: "a.md" }), b: doc({ folder: "F", fileName: "b.md", ownerUid: LEE }) } }),
    plan({ actions: [toGuides("a", "a.md")], holds: { b: { reason: "moved-on-github", detail: ["docs/guides/b.md"], moved: "docs/guides/b.md", there: ["docs/guides/b.md"] } } }),
  );
});

test("a folder someone else owns never moves as one", () => {
  check(
    "Lee's folder holding Dana's documents",
    notes({ docs: { a: doc({ folder: "F", fileName: "a.md" }), b: doc({ folder: "F", fileName: "b.md" }) }, folders: { F: folder("R", "notes", "docs/notes", LEE) } }),
    plan({ actions: [toGuides("a", "a.md"), toGuides("b", "b.md")] }),
  );
});

test("a folder holding a document Bikeshed changed never moves as one", () => {
  check(
    "a draft on b",
    notes({ docs: { a: doc({ folder: "F", fileName: "a.md" }), b: doc({ folder: "F", fileName: "b.md", draft: true }) } }),
    plan({ actions: [toGuides("a", "a.md")], holds: { b: { reason: "changed-on-github", detail: ["docs/notes/b.md"], moved: "docs/guides/b.md", there: ["docs/guides/b.md"], pullable: true } } }),
  );
});

test("a folder holding a document whose rename already waits never moves as one", () => {
  check(
    "a's record keeps GitHub's place from an earlier push",
    notes({ docs: { a: doc({ folder: "F", fileName: "a.md" }), b: doc({ folder: "F", fileName: "b.md" }) }, records: { a: rec("docs/notes/a.md", { "docs/notes/a.md": A }, { moved: "docs/guides/a.md" }) } }),
    plan({ actions: [toGuides("a", "a.md"), toGuides("b", "b.md")] }),
  );
});

test("a folder whose recorded document Bikeshed keeps in another folder at the same directory never moves as one", () => {
  check(
    "two folders claim docs/notes, a in one and b in the other",
    notes({ docs: { a: doc({ folder: "F", fileName: "a.md" }), b: doc({ folder: "X", fileName: "b.md" }) }, folders: { X: folder("R", "notes", "docs/notes") } }),
    plan({ actions: [toGuides("a", "a.md"), toGuides("b", "b.md")] }),
  );
});

test("a folder holding a document Bikeshed moved within it since its record never moves as one", () => {
  check(
    "a moved into the subfolder sub in Bikeshed",
    notes({ docs: { a: doc({ folder: "G", fileName: "a.md" }), b: doc({ folder: "F", fileName: "b.md" }) }, folders: { G: folder("F", "sub", "docs/notes/sub") } }),
    plan({ actions: [toGuides("b", "b.md")], holds: { a: { reason: "changed-on-github", detail: ["docs/notes/a.md"], moved: "docs/guides/a.md", there: ["docs/guides/a.md"], pullable: true } } }),
  );
});

test("a folder emptied of the owner's documents is one trashFolder", () => {
  check(
    "docs/old/ gone, with a subfolder",
    input({
      docs: { d1: doc({ folder: "F", fileName: "a.md" }), d2: doc({ folder: "F", fileName: "b.md" }), d3: doc({ folder: "G", fileName: "c.md" }) },
      records: { d1: rec("docs/old/a.md", { "docs/old/a.md": A }), d2: rec("docs/old/b.md", { "docs/old/b.md": B }), d3: rec("docs/old/sub/c.md", { "docs/old/sub/c.md": C }) },
      github: { "docs/keep.md": A },
      folders: { F: folder("R", "old", "docs/old"), G: folder("F", "sub", "docs/old/sub") },
    }),
    plan({
      actions: [{ kind: "trashFolder", folderId: "F" }],
      deletes: { R: { count: 3, items: [{ docId: "d1", path: "docs/old/a.md" }, { docId: "d2", path: "docs/old/b.md" }, { docId: "d3", path: "docs/old/sub/c.md" }] } },
    }),
  );
});

test("a folder holding another's document is trashed document by document", () => {
  check(
    "Dana's and Lee's documents in docs/old/, both gone",
    input({
      docs: { d1: doc({ folder: "F", fileName: "a.md" }), d2: doc({ folder: "F", fileName: "b.md", ownerUid: LEE }) },
      records: { d1: rec("docs/old/a.md", { "docs/old/a.md": A }), d2: rec("docs/old/b.md", { "docs/old/b.md": B }) },
      github: {},
      folders: { F: folder("R", "old", "docs/old") },
    }),
    plan({
      actions: [{ kind: "trash", docId: "d1" }],
      holds: { d2: { reason: "removed-on-github" } },
      deletes: { R: { count: 1, items: [{ docId: "d1", path: "docs/old/a.md" }] } },
    }),
  );
  check(
    "a document Bikeshed has not sent yet keeps its folder",
    input({
      docs: { d1: doc({ folder: "F", fileName: "a.md" }), d2: doc({ folder: "F", fileName: "new.md", currentVersion: "v3" }) },
      records: { d1: rec("docs/old/a.md", { "docs/old/a.md": A }) },
      github: {},
      folders: { F: folder("R", "old", "docs/old") },
    }),
    plan({ actions: [{ kind: "trash", docId: "d1" }], deletes: { R: { count: 1, items: [{ docId: "d1", path: "docs/old/a.md" }] } } }),
  );
});

test("two places compare names for one path are no rename, so a stale pair would cancel a real one", () => {
  // What ingest must never hand the plan: an older range's rename of a path a document used before, beside the real one.
  const row = (renames) =>
    input({ docs: { d2: doc({ fileName: "x.md" }) }, records: { d2: rec("docs/x.md", { "docs/x.md": A }) }, github: { "docs/z.md": A, "docs/y.md": B }, renames: { R: renames } });
  check("the bases' pair alone", row([["docs/x.md", "docs/z.md"]]), plan({ actions: [{ kind: "rename", docId: "d2", fileName: "z.md" }] }));
  check(
    "with an older range's pair for the same path",
    row([["docs/x.md", "docs/z.md"], ["docs/x.md", "docs/y.md"]]),
    plan({ actions: [{ kind: "trash", docId: "d2" }], deletes: { R: { count: 1, items: [{ docId: "d2", path: "docs/x.md" }] } } }),
  );
});

// ── A document somebody else listed here (ADR 0055, decision 3, rulings R45–R49) ──────────────

test("a listing gone from GitHub is taken out of its folder, whoever made it, never put in the Trash, and counts for the breaker", () => {
  check(
    "Lee's document Dana listed, and Dana's own document Lee listed, both gone",
    input({
      docs: { p1: doc({ ownerUid: LEE, placedBy: DANA, fileName: "a.md" }), p2: doc({ placedBy: LEE, fileName: "b.md" }), d3: doc({ fileName: "c.md" }) },
      records: { p1: rec("docs/a.md", { "docs/a.md": A }), p2: rec("docs/b.md", { "docs/b.md": B }), d3: rec("docs/c.md", { "docs/c.md": C }) },
      github: { "docs/c.md": C },
    }),
    plan({
      actions: [{ kind: "unplace", docId: "p1" }, { kind: "unplace", docId: "p2" }],
      deletes: { R: { count: 2, items: [{ docId: "p1", path: "docs/a.md" }, { docId: "p2", path: "docs/b.md" }] } },
    }),
  );
  check(
    "one Bikeshed changed too is left to the send",
    input({ docs: { p1: doc({ ownerUid: LEE, placedBy: DANA, currentVersion: "v2" }) }, records: { p1: rec("docs/plan.md", { "docs/plan.md": A }) }, github: {} }),
    plan(),
  );
});

test("a listing GitHub renamed is renamed where it is, and moved only when the mapping's owner made it and the document isn't hers", () => {
  check(
    "four listings, renamed or moved on GitHub",
    input({
      docs: {
        p1: doc({ ownerUid: LEE, placedBy: DANA, fileName: "a.md" }),
        p2: doc({ ownerUid: LEE, placedBy: LEE, fileName: "b.md" }),
        p3: doc({ ownerUid: LEE, placedBy: LEE, fileName: "c.md" }),
        p4: doc({ placedBy: DANA, fileName: "d.md" }),
      },
      records: { p1: rec("docs/a.md", { "docs/a.md": A }), p2: rec("docs/b.md", { "docs/b.md": B }), p3: rec("docs/c.md", { "docs/c.md": C }), p4: rec("docs/d.md", { "docs/d.md": D }) },
      github: { "docs/x/a2.md": A, "docs/x/b.md": B, "docs/c2.md": C, "docs/x/d.md": D },
      renames: { R: [["docs/a.md", "docs/x/a2.md"], ["docs/b.md", "docs/x/b.md"], ["docs/c.md", "docs/c2.md"], ["docs/d.md", "docs/x/d.md"]] },
    }),
    plan({
      // Dana's listing of Lee's document moves; Lee's waits for Lee; a name is anybody's who may edit it; and a document of her own is
      // only ever moved home by its owner, never through a listing.
      actions: [{ kind: "place", docId: "p1", toDir: "docs/x", fileName: "a2.md" }, { kind: "rename", docId: "p3", fileName: "c2.md" }],
      holds: {
        p2: { reason: "moved-on-github", detail: ["docs/x/b.md"], moved: "docs/x/b.md", there: ["docs/x/b.md"] },
        p4: { reason: "moved-on-github", detail: ["docs/x/d.md"], moved: "docs/x/d.md", there: ["docs/x/d.md"] },
      },
    }),
  );
});

test("a folder holding a listing of somebody else's document moves and goes to the Trash as one, where their document at home keeps it", () => {
  check(
    "Lee's document Lee listed in docs/notes/, beside Dana's, the folder renamed",
    notes({ docs: { a: doc({ folder: "F", fileName: "a.md" }), b: doc({ folder: "F", fileName: "b.md", ownerUid: LEE, placedBy: LEE }) } }),
    plan({ actions: [{ kind: "moveFolder", folderId: "F", toDir: "docs", name: "guides" }] }),
  );
  check(
    "the same with Lee's document at home there",
    notes({ docs: { a: doc({ folder: "F", fileName: "a.md" }), b: doc({ folder: "F", fileName: "b.md", ownerUid: LEE }) } }),
    plan({ actions: [toGuides("a", "a.md")], holds: { b: { reason: "moved-on-github", detail: ["docs/guides/b.md"], moved: "docs/guides/b.md", there: ["docs/guides/b.md"] } } }),
  );
  const gone = (b) =>
    input({
      docs: { d1: doc({ folder: "F", fileName: "a.md" }), d2: doc({ folder: "F", fileName: "b.md", ownerUid: LEE, ...b }) },
      records: { d1: rec("docs/old/a.md", { "docs/old/a.md": A }), d2: rec("docs/old/b.md", { "docs/old/b.md": B }) },
      github: {},
      folders: { F: folder("R", "old", "docs/old") },
    });
  const both = { R: { count: 2, items: [{ docId: "d1", path: "docs/old/a.md" }, { docId: "d2", path: "docs/old/b.md" }] } };
  check("Lee's listing in docs/old/, both gone: the folder goes, the listing with it, both counted", gone({ placedBy: LEE }), plan({ actions: [{ kind: "trashFolder", folderId: "F" }], deletes: both }));
  check(
    "Lee's document at home in docs/old/: only its owner can put it in the Trash",
    gone({}),
    plan({ actions: [{ kind: "trash", docId: "d1" }], holds: { d2: { reason: "removed-on-github" } }, deletes: { R: { count: 1, items: [{ docId: "d1", path: "docs/old/a.md" }] } } }),
  );
});

test("a symlink and a submodule are left alone, and an LFS pointer is a blob the read judges", () => {
  // Only a pointer's bytes say it is one, and the plan has none: ingest reads the blob it is told to put and leaves a pointer alone.
  check(
    "a link, a submodule and a pointer added inside a directory document",
    input({
      docs: { d1: dirDoc("plan.md") },
      records: { d1: rec("docs/plan", PLAN_DIR) },
      github: { ...PLAN_DIR, "docs/plan/latest": link(E), "docs/plan/vendor": submodule(E), "docs/plan/big.bin": L },
    }),
    plan({ actions: [revise("d1", [["docs/plan/big.bin", "big.bin", L]])] }),
  );
  check(
    "an executable is an ordinary file",
    input({ docs: { d1: doc() }, records: { d1: rec("docs/plan.md", { "docs/plan.md": A }) }, github: { "docs/plan.md": blob(B, "100755") } }),
    plan({ actions: [revise("d1", [["docs/plan.md", "index.md", B]])] }),
  );
});

test("a recorded file turned into a symlink or a submodule holds the document and imports nothing of it", () => {
  check(
    "a picture turned into a link beside an edit, and a one-file document turned into a submodule",
    input({
      docs: { d1: dirDoc("plan.md"), d2: doc({ fileName: "x.md" }) },
      records: { d1: rec("docs/plan", PLAN_DIR), d2: rec("docs/x.md", { "docs/x.md": A }) },
      github: { ...PLAN_DIR, "docs/plan/index.md": D, "docs/plan/a.png": link(E), "docs/x.md": submodule(E) },
    }),
    plan({ holds: { d1: { reason: "link-on-github", detail: ["docs/plan/a.png"] }, d2: { reason: "link-on-github", detail: ["docs/x.md"] } } }),
  );
});

test("trips: 1 of 2 no, 2 of 10 yes, 2 of 11 no, 6 of 100 yes, 5 of 100 no", () => {
  assert.equal(trips(1, 2), false);
  assert.equal(trips(2, 10), true);
  assert.equal(trips(2, 11), false);
  assert.equal(trips(6, 100), true);
  assert.equal(trips(5, 100), false);
});

test("the directory shape sticks when GitHub leaves only the page", () => {
  const row = input({ docs: { d1: dirDoc("plan.md") }, records: { d1: rec("docs/plan", PLAN_DIR) }, github: { "docs/plan/index.md": A } });
  check("only index.md left", row, plan({ actions: [revise("d1", [], ["a.png", "b.png"])] }));
  // The record says it is a directory, and so it stays one, at the same path, once its version holds only its page.
  assert.equal(shapeOf(row.records.d1), "directory");
  assert.equal(shapeOf(rec("docs/plan.md", { "docs/plan.md": A })), "file");
  const page = { kind: "document", format: "markdown", fileName: "plan.md", dir: "docs", entry: "index.html", sourceEntry: "index.md", files: [{ rel: "index.md", size: 1 }, { rel: "index.html", size: 1 }] };
  assert.deepEqual(layoutOf({ ...page, shape: "directory" }).paths, [{ repoPath: "docs/plan/index.md", rel: "index.md" }]);
  assert.deepEqual(layoutOf(page).paths, [{ repoPath: "docs/plan.md", rel: "index.md" }], "without a shape it would become a file");
});

// ── What the records claim ──────────────────────────────────────────────

test("claims hold every footprint, at its place, its moved place and a rename's target", () => {
  /** .bikeshedignore leaves Handbook/private alone. */
  const ignored = (p) => p === "docs/private" || p.startsWith("docs/private/");
  const row = {
    ...input({
      docs: {
        // As agreed: a file, with a picture beside it that is no part of it, and a directory, with a picture and a generated copy added.
        d1: doc(),
        d2: dirDoc("guide.md"),
        // As agreed at its place, while the place its record keeps for a rename still holds a copy.
        d3: doc({ fileName: "notes.md" }),
        // Renamed on GitHub: a file and a directory, followed, and a file waiting for a draft.
        d4: doc({ fileName: "draft.md" }),
        d5: dirDoc("deck.html", { page: "index.html" }),
        d6: doc({ fileName: "memo.md", draft: true }),
        // Moved in Bikeshed into the folder .bikeshedignore leaves alone, so it is planned nothing: its record's place is still its.
        d7: doc({ fileName: "secret.md", folder: "P" }),
        // A file that is a link on GitHub now, which its record still accounts for.
        d9: doc({ fileName: "linked.md" }),
        // d8's document left the tree, and GitHub moved its file.
      },
      records: {
        d1: rec("docs/plan.md", { "docs/plan.md": A }),
        d2: rec("docs/guide", { "docs/guide/index.md": A, "docs/guide/a.png": B }),
        d3: rec("docs/notes.md", { "docs/notes.md": A }, { moved: "docs/archive/notes.md" }),
        d4: rec("docs/draft.md", { "docs/draft.md": A }),
        d5: rec("docs/deck", { "docs/deck/index.html": A, "docs/deck/app.css": B }),
        d6: rec("docs/memo.md", { "docs/memo.md": A }),
        d7: rec("docs/secret.md", { "docs/secret.md": A }),
        d8: rec("docs/gone.md", { "docs/gone.md": A }),
        d9: rec("docs/linked.md", { "docs/linked.md": A }),
      },
      github: {
        "docs/plan.md": A,
        "docs/plan.png": B,
        "docs/guide/index.md": A,
        "docs/guide/a.png": B,
        "docs/guide/b.png": C,
        "docs/guide/_design/x.css": C,
        "docs/notes.md": A,
        "docs/archive/notes.md": A,
        "docs/final.md": A,
        "docs/slides/index.html": A,
        "docs/slides/app.css": B,
        "docs/memo-2.md": A,
        "docs/secret.md": A,
        "docs/elsewhere/gone.md": A,
        "docs/linked.md": link(L),
      },
      renames: {
        R: [
          ["docs/draft.md", "docs/final.md"],
          ["docs/deck/index.html", "docs/slides/index.html"],
          ["docs/deck/app.css", "docs/slides/app.css"],
          ["docs/memo.md", "docs/memo-2.md"],
          ["docs/gone.md", "docs/elsewhere/gone.md"],
        ],
      },
      folders: { P: folder("R", "private", "docs/private") },
    }),
    ignored,
  };
  check("the plan the claims are read beside", row, {
    ...plan({
      actions: [
        { kind: "rename", docId: "d4", fileName: "final.md" },
        { kind: "rename", docId: "d5", fileName: "slides.html" },
        revise("d2", [["docs/guide/b.png", "b.png", C]]),
      ],
      holds: { d6: { reason: "changed-on-github", detail: ["docs/memo.md"], moved: "docs/memo-2.md", there: ["docs/memo-2.md"], pullable: true }, d9: { reason: "link-on-github", detail: ["docs/linked.md"] } },
      leftAt: { d8: "docs/elsewhere/gone.md" },
    }),
    alone: ["d7"],
  });
  assert.deepEqual(planInbound(row).claims, [
    // d3 at the place its record keeps.
    "docs/archive/notes.md",
    // d5's directory at its place, which GitHub emptied: whatever lands there is its, as inbound reads it.
    "docs/deck",
    // d8, where GitHub moved what left the tree.
    "docs/elsewhere/gone.md",
    // d4 where GitHub renamed it.
    "docs/final.md",
    // d2's directory and its files, the new picture included; its generated copy is the directory's, and no file of it.
    "docs/guide",
    "docs/guide/a.png",
    "docs/guide/b.png",
    "docs/guide/index.md",
    // d9, a link now, held for it.
    "docs/linked.md",
    // d6 at GitHub's place, while it waits.
    "docs/memo-2.md",
    "docs/notes.md",
    "docs/plan.md",
    // d7, planned nothing, at its record's place.
    "docs/secret.md",
    // d5 where GitHub renamed it, its directory and its files.
    "docs/slides",
    "docs/slides/app.css",
    "docs/slides/index.html",
  ]);
});

test("claims fed to the classifier leave a synced design's written files and a bundle's _design/ to their records, reported nowhere (ruling 4b-R20)", () => {
  const SITE = { "docs/site/index.html": A, "docs/site/app.css": B };
  const ACME = { "brand/acme/DESIGN.md": A, "brand/acme/fonts/a.woff2": B };
  const WRITTEN = { "docs/site/_design/x.html": C, "brand/acme/index.html": C, "brand/acme/exports/x.html": C, "brand/acme/_design/tokens.css": C };
  const row = input({
    mappings: [mapping(), mapping({ folderId: "D", path: "brand" })],
    docs: { d1: dirDoc("site.html", { page: "index.html" }), d2: dirDoc("acme", { kind: "design", page: "DESIGN.md", root: "D", folder: "D" }) },
    records: { d1: rec("docs/site", SITE), d2: rec("brand/acme", ACME, { root: "D" }) },
    github: { ...SITE, ...ACME, ...WRITTEN },
    renames: { R: [], D: [] },
    folders: { D: folder(null, "brand", "brand") },
  });
  check("both as agreed", row, plan({ deletes: { R: { count: 0, items: [] }, D: { count: 0, items: [] } } }));
  const { claims } = planInbound(row);
  assert.deepEqual(claims, ["brand/acme", "brand/acme/DESIGN.md", "brand/acme/fonts/a.woff2", "docs/site", "docs/site/app.css", "docs/site/index.html"]);
  const none = { units: [], folders: [], notSynced: [], leftAlone: [] };
  for (const [root, space] of [["docs", "document"], ["brand", "design"]]) {
    const known = { folders: new Set([root]), claimed: new Set(claims) };
    assert.deepEqual(classify({ root, space, entries: row.github, ignored: () => false, known }), none, root);
  }
});

/** Dana's docs mapping taking no changes this pass, paused, say, while ben's is served. */
const DOCS_RESTING = { folderId: "R", path: "docs", ownerUid: DANA };
const S_ONLY = { S: { count: 0, items: [] } };

test("a record of a mapping taking no changes, whose file GitHub moved into a served mapping of the same owner, is claimed there and remembered, never new there (ruling 5a-R15)", () => {
  const row = (over = {}, extra = {}) => ({
    ...input({ mappings: [OTHER], docs: {}, records: { d1: rec("docs/plan.md", { "docs/plan.md": A }) }, github: { "ben/plan.md": A }, renames: { S: [["docs/plan.md", "ben/plan.md"]] }, folders: OTHER_ROOT, ...over }),
    resting: [DOCS_RESTING],
    ...extra,
  });
  const claimed = (name, r, parked) => {
    check(name, r, { ...plan({ deletes: S_ONLY }), ...(parked ? { parked } : {}) });
    return planInbound(r).claims;
  };
  const there = { d1: { root: "S", place: "ben/plan.md", from: "docs" } };
  assert.deepEqual(claimed("ben's own compare names it", row(), there), ["ben/plan.md"], "ben's claims it");
  const remembered = { parked: { d1: { root: "S", place: "ben/plan.md" } } };
  assert.deepEqual(claimed("remembered, with ben's compare moved on", row({ renames: { S: [] } }, remembered), there), ["ben/plan.md"]);
  claimed(
    "remembered, and renamed within ben's since",
    row({ github: { "ben/archive/plan.md": A }, renames: { S: [["ben/plan.md", "ben/archive/plan.md"]] } }, remembered),
    { d1: { root: "S", place: "ben/archive/plan.md", from: "docs" } },
  );
  claimed("its document deleted for good: nothing waits for it", row({}, { forgotten: ["d1"] }));
  claimed("gone from ben's too: nothing there to claim", row({ github: {}, renames: { S: [] } }, remembered));
  claimed("ben's is another owner's: the file is new there, as before", row({ mappings: [BENS], folders: BENS_ROOT }));
});

test("a record a served mapping remembers is followed there once its own mapping is served, whatever compare says, keeping that place as its own first (rulings 5a-R15, 5a-R16)", () => {
  check(
    "docs resumed, no compare naming the move",
    {
      ...input({ mappings: [mapping(), OTHER], docs: { d1: doc() }, records: { d1: rec("docs/plan.md", { "docs/plan.md": A }) }, github: { "ben/plan.md": A }, renames: { R: [], S: [] }, folders: OTHER_ROOT }),
      parked: { d1: { root: "S", place: "ben/plan.md" } },
    },
    // Its record keeps the place before the claim is let go, so a loop that stops before the move loses nothing.
    { ...plan({ actions: [{ kind: "move", docId: "d1", toDir: "ben", fileName: "plan.md", into: "S" }], deletes: NONE_DELETED }), adopted: { d1: "ben/plan.md" } },
  );
  // The claimed file renamed within ben's in the same window as the resume, before any pass: ben's own compare names where it went,
  // whatever docs' own compare can say.
  for (const own of [[["docs/plan.md", "ben/archive/plan.md"]], null]) {
    check(
      `docs resumed, the remembered file renamed within ben's since, docs' compare ${own ? "usable" : "unusable"}`,
      {
        ...input({ mappings: [mapping(), OTHER], docs: { d1: doc() }, records: { d1: rec("docs/plan.md", { "docs/plan.md": A }) }, github: { "ben/archive/plan.md": A }, renames: { R: own, S: [["ben/plan.md", "ben/archive/plan.md"]] }, folders: OTHER_ROOT }),
        parked: { d1: { root: "S", place: "ben/plan.md" } },
      },
      { ...plan({ actions: [{ kind: "move", docId: "d1", toDir: "ben/archive", fileName: "plan.md", into: "S" }], deletes: NONE_DELETED }), adopted: { d1: "ben/archive/plan.md" } },
    );
  }
});

test("a mapping whose folder is gone from GitHub follows each record GitHub moved into another of the same owner, and leaves every other exactly as it is (ruling 5a-R15)", () => {
  check(
    "docs gone: plan moved into ben's, Lee's renamed there, b.md gone with it",
    input({
      mappings: [mapping({ gone: true }), OTHER],
      docs: { d1: doc(), d2: doc({ fileName: "b.md" }), d3: doc({ fileName: "c.md", ownerUid: LEE }) },
      records: { d1: rec("docs/plan.md", { "docs/plan.md": A }), d2: rec("docs/b.md", { "docs/b.md": B }), d3: rec("docs/c.md", { "docs/c.md": C }) },
      github: { "ben/plan.md": A, "ben/c.md": C },
      renames: { S: [["docs/plan.md", "ben/plan.md"], ["docs/c.md", "ben/c.md"]] },
      folders: OTHER_ROOT,
    }),
    {
      ...plan({
        actions: [{ kind: "move", docId: "d1", toDir: "ben", fileName: "plan.md", into: "S" }],
        holds: { d3: { reason: "moved-on-github", detail: ["ben/c.md"], moved: "ben/c.md", there: ["ben/c.md"] } },
        deletes: NONE_DELETED,
      }),
      departing: ["d1", "d3"],
    },
  );
});

// ── Spelling and order ──────────────────────────────────────────────────

/** Names every rule reads, kept as they are: a page, what layout leaves out, and what a design writes. */
const KEPT = new Set(["index.md", "index.html", "DESIGN.md", "AGENTS.md", "_design", "exports", "node_modules", ".DS_Store"]);
/** Respells a path's every segment but those, each letter becoming another with its case kept, its extension kept, so twins stay twins and every sort order changes. */
const respell = (p) =>
  p.split("/").map((seg) => {
    if (KEPT.has(seg)) return seg;
    const dot = seg.lastIndexOf(".");
    const [stem, ext] = dot > 0 ? [seg.slice(0, dot), seg.slice(dot)] : [seg, ""];
    return stem.replace(/[a-z]/gi, (c) => {
      const swapped = String.fromCharCode(219 - c.toLowerCase().charCodeAt(0));
      return c === c.toLowerCase() ? swapped : swapped.toUpperCase();
    }) + ext;
  }).join("/");

function respelled(row) {
  const paths = (o) => Object.fromEntries(Object.entries(o).map(([p, sha]) => [respell(p), sha]));
  return {
    mappings: row.mappings.map((m) => ({ ...m, path: respell(m.path) })),
    docs: Object.fromEntries(Object.entries(row.docs).map(([id, d]) => [id, { ...d, fileName: respell(d.fileName), page: respell(d.page) }])),
    records: Object.fromEntries(Object.entries(row.records).map(([id, r]) => [id, { ...r, path: respell(r.path), paths: paths(r.paths), ...(r.moved ? { moved: respell(r.moved) } : {}), ...(r.followed ? { followed: respell(r.followed) } : {}) }])),
    github: new Map([...row.github].map(([p, e]) => [respell(p), e])),
    renames: Object.fromEntries(Object.entries(row.renames).map(([m, list]) => [m, list && list.map(([a, b]) => [respell(a), respell(b)])])),
    folders: Object.fromEntries(Object.entries(row.folders).map(([id, f]) => [id, { ...f, name: respell(f.name), dir: respell(f.dir) }])),
    // Respelling twice gives the path back, so what .bikeshedignore leaves alone is asked of the path as it was.
    ...(row.ignored ? { ignored: (p, dir) => row.ignored(respell(p), dir) } : {}),
    ...(row.resting ? { resting: row.resting.map((r) => ({ ...r, path: respell(r.path) })) } : {}),
    ...(row.parked ? { parked: Object.fromEntries(Object.entries(row.parked).map(([id, e]) => [id, { ...e, place: respell(e.place) }])) } : {}),
    ...(row.forgotten ? { forgotten: row.forgotten } : {}),
  };
}

/** A plan with every path renamed by `map`, each list in an order no spelling decides. */
function substance(p, map = (x) => x) {
  const sorted = (list) => [...list].sort();
  const action = (a) => {
    if (a.kind === "revise") return { ...a, put: a.put.map((f) => ({ repoPath: map(f.repoPath), rel: map(f.rel), sha: f.sha })).sort((x, y) => (x.repoPath < y.repoPath ? -1 : 1)), remove: sorted(a.remove.map(map)) };
    if (a.kind === "rename") return { ...a, fileName: map(a.fileName) };
    if (a.kind === "move" || a.kind === "place") return { ...a, toDir: map(a.toDir), fileName: map(a.fileName) };
    if (a.kind === "moveFolder") return { ...a, toDir: map(a.toDir), name: map(a.name) };
    return a;
  };
  return {
    actions: p.actions.map(action),
    holds: Object.fromEntries(Object.entries(p.holds).map(([id, h]) => [id, { ...h, ...(h.detail ? { detail: sorted(h.detail.map(map)) } : {}), ...(h.moved ? { moved: map(h.moved) } : {}), ...(h.there ? { there: sorted(h.there.map(map)) } : {}) }])),
    deletes: Object.fromEntries(Object.entries(p.deletes).map(([m, d]) => [m, { count: d.count, items: d.items.map((i) => ({ ...i, path: map(i.path) })).sort((x, y) => (x.path < y.path ? -1 : x.path > y.path ? 1 : 0)) }])),
    leftAt: Object.fromEntries(Object.entries(p.leftAt).map(([id, at]) => [id, map(at)])),
    followed: Object.fromEntries(Object.entries(p.followed).map(([id, at]) => [id, map(at)])),
    metAt: Object.fromEntries(Object.entries(p.metAt).map(([id, at]) => [id, map(at)])),
    ...(p.alone ? { alone: p.alone } : {}),
    claims: sorted(p.claims.map(map)),
    ...(p.waiting ? { waiting: sorted(p.waiting) } : {}),
    ...(p.rehome ? { rehome: p.rehome } : {}),
    ...(p.parked ? { parked: Object.fromEntries(Object.entries(p.parked).map(([id, e]) => [id, { ...e, place: map(e.place), from: map(e.from) }])) } : {}),
    ...(p.departing ? { departing: p.departing } : {}),
    ...(p.adopted ? { adopted: Object.fromEntries(Object.entries(p.adopted).map(([id, at]) => [id, map(at)])) } : {}),
  };
}

/** A small seeded generator, so a failure names its case and comes back the same. */
function prng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}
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

test("the plan is the same however paths are spelled or ordered", () => {
  assert.ok(cases.length >= 25, `every table above is a case: ${cases.length}`);
  cases.forEach((row, n) => {
    const p = planInbound(row);
    assert.deepEqual(substance(planInbound(respelled(row))), substance(p, respell), `respelled case ${n}`);
    const reordered = {
      mappings: shuffled(row.mappings, n + 1),
      docs: reorder(row.docs, n + 2),
      records: reorder(row.records, n + 3),
      github: new Map(shuffled([...row.github], n + 4)),
      renames: Object.fromEntries(shuffled(Object.entries(row.renames), n + 5).map(([m, list]) => [m, list && shuffled(list, n + 6)])),
      folders: reorder(row.folders, n + 7),
      ...(row.ignored ? { ignored: row.ignored } : {}),
      ...(row.resting ? { resting: shuffled(row.resting, n + 8) } : {}),
      ...(row.parked ? { parked: reorder(row.parked, n + 9) } : {}),
      ...(row.forgotten ? { forgotten: shuffled(row.forgotten, n + 10) } : {}),
    };
    assert.deepEqual(planInbound(reordered), p, `reordered case ${n}`);
  });
});

// ── A loose page and what it shows (lib/github/shown.ts) ─────────────────────────────────────

/** A page that came from GitHub loose: its record writes `writes` besides its page, holds `copies`, and its version holds each at `rels`. */
const LOOSE = { "docs/a.md": A, "docs/img/w.png": B, "docs/img/c.png": C };
const looseRec = (extra = {}) => rec("docs/a.md", { "docs/a.md": A, "docs/img/w.png": B }, { shown: { base: "docs", copies: { "docs/img/c.png": C } }, ...extra });
const looseDoc = (extra = {}) => doc({ fileName: "a.md", rels: { "docs/img/w.png": "img/w.png", "docs/img/c.png": "img/c.png" }, ...extra });

test("a loose page's footprint holds the files it writes and its copies: GitHub's change to any of them revises it, each at its path in the version", () => {
  check(
    "GitHub changed a file it writes and a copy it holds",
    input({ docs: { d1: looseDoc() }, records: { d1: looseRec() }, github: { ...LOOSE, "docs/img/w.png": D, "docs/img/c.png": E } }),
    plan({ actions: [revise("d1", [["docs/img/c.png", "img/c.png", E], ["docs/img/w.png", "img/w.png", D]])] }),
  );
  check("nothing changed is nothing to do", input({ docs: { d1: looseDoc() }, records: { d1: looseRec() }, github: LOOSE }), plan());
  check(
    "a version not read, as one GitHub agrees with is never read, is keyed by its paths alone",
    input({ docs: { d1: looseDoc({ rels: undefined, page: "" }) }, records: { d1: looseRec() }, github: LOOSE }),
    plan(),
  );
});

test("a loose page's shown file GitHub deleted leaves its version; its page deleted, it goes to the Trash, whatever it showed", () => {
  check(
    "a file it writes, deleted on GitHub",
    input({ docs: { d1: looseDoc() }, records: { d1: looseRec() }, github: { "docs/a.md": A, "docs/img/c.png": C } }),
    plan({ actions: [revise("d1", [], ["img/w.png"])] }),
  );
  check(
    "its page deleted, what it showed still there",
    input({ docs: { d1: looseDoc() }, records: { d1: looseRec() }, github: { "docs/img/w.png": B, "docs/img/c.png": C } }),
    plan({ actions: [{ kind: "trash", docId: "d1" }], deletes: { R: { count: 1, items: [{ docId: "d1", path: "docs/a.md" }] } } }),
  );
});

test("a copy Bikeshed changed waits for the send, and one its version no longer holds is no change to bring home", () => {
  check(
    "Bikeshed changed the copy GitHub changed too",
    input({ docs: { d1: looseDoc({ differs: ["docs/img/c.png"] }) }, records: { d1: looseRec() }, github: { ...LOOSE, "docs/img/c.png": E } }),
    plan(),
  );
  check(
    "a copy dropped from its version in Bikeshed",
    input({ docs: { d1: looseDoc({ rels: { "docs/img/w.png": "img/w.png" } }) }, records: { d1: looseRec() }, github: { ...LOOSE, "docs/img/c.png": E } }),
    plan(),
  );
});

test("a loose page renamed on GitHub follows its page alone: what it shows stays where it is", () => {
  check(
    "a.md renamed b.md, its picture where it was",
    input({ docs: { d1: looseDoc() }, records: { d1: looseRec() }, github: { "docs/b.md": A, "docs/img/w.png": B, "docs/img/c.png": C }, renames: { R: [["docs/a.md", "docs/b.md"]] } }),
    plan({ actions: [{ kind: "rename", docId: "d1", fileName: "b.md" }] }),
  );
});

test("a loose page claims what it writes and its copies, so none of them is ever new", () => {
  const row = input({ docs: { d1: looseDoc() }, records: { d1: looseRec() }, github: LOOSE });
  assert.deepEqual(planInbound(row).claims, ["docs/a.md", "docs/img/c.png", "docs/img/w.png"]);
});

test("a loose page is found renamed only where its page is: what it shows beside a place is no rename to it", () => {
  check(
    "GitHub's recorded place for it holds only what it shows",
    input({ docs: { d1: looseDoc() }, records: { d1: looseRec({ moved: "docs/b.md" }) }, github: { "docs/img/w.png": B, "docs/img/c.png": C } }),
    plan({ actions: [{ kind: "trash", docId: "d1" }], deletes: { R: { count: 1, items: [{ docId: "d1", path: "docs/a.md" }] } } }),
  );
});

test("a copy Bikeshed changed holds back only GitHub's change to that file: GitHub's edit to the page comes in without it, and one to the copy too waits whole (ruling 4b-R33)", () => {
  check(
    "GitHub edited the page alone",
    input({ docs: { d1: looseDoc({ differs: ["docs/img/c.png"] }) }, records: { d1: looseRec() }, github: { ...LOOSE, "docs/a.md": D } }),
    plan({ actions: [revise("d1", [["docs/a.md", "index.md", D]])] }),
  );
  check(
    "GitHub edited the page and a file the page writes, and deleted nothing of the copy",
    input({ docs: { d1: looseDoc({ differs: ["docs/img/c.png"] }) }, records: { d1: looseRec() }, github: { ...LOOSE, "docs/a.md": D, "docs/img/w.png": E } }),
    plan({ actions: [revise("d1", [["docs/a.md", "index.md", D], ["docs/img/w.png", "img/w.png", E]])] }),
  );
  check(
    "GitHub edited the page and the copy too",
    input({ docs: { d1: looseDoc({ differs: ["docs/img/c.png"] }) }, records: { d1: looseRec() }, github: { ...LOOSE, "docs/a.md": D, "docs/img/c.png": E } }),
    plan(),
  );
  check(
    "GitHub deleted the copy",
    input({ docs: { d1: looseDoc({ differs: ["docs/img/c.png"] }) }, records: { d1: looseRec() }, github: { "docs/a.md": D, "docs/img/w.png": B } }),
    plan(),
  );
});

test("a newer version that differs from its record only in files never sent is no change of Bikeshed's against GitHub's to the rest: GitHub's edit is revised onto it, and GitHub's change to such a file still waits (ruling 4b-R35)", () => {
  const newer = (extra = {}) => looseDoc({ currentVersion: "v2", ...extra });
  check(
    "a copy changed in the newer version, GitHub editing the page",
    input({ docs: { d1: newer({ unsent: ["docs/img/c.png"] }) }, records: { d1: looseRec() }, github: { ...LOOSE, "docs/a.md": D } }),
    plan({ actions: [revise("d1", [["docs/a.md", "index.md", D]], [], "v2")] }),
  );
  check(
    "nothing sent differs at all",
    input({ docs: { d1: newer({ unsent: [] }) }, records: { d1: looseRec() }, github: { ...LOOSE, "docs/a.md": D } }),
    plan({ actions: [revise("d1", [["docs/a.md", "index.md", D]], [], "v2")] }),
  );
  check(
    "GitHub changed that copy too",
    input({ docs: { d1: newer({ unsent: ["docs/img/c.png"] }) }, records: { d1: looseRec() }, github: { ...LOOSE, "docs/a.md": D, "docs/img/c.png": E } }),
    plan(),
  );
  check("a newer version that changes a file it sends", input({ docs: { d1: newer() }, records: { d1: looseRec() }, github: { ...LOOSE, "docs/a.md": D } }), plan());
  check("a draft beside it", input({ docs: { d1: newer({ unsent: [], draft: true }) }, records: { d1: looseRec() }, github: { ...LOOSE, "docs/a.md": D } }), plan());
});

test("a newer version that differs from its record only in files never sent lets GitHub's edit in, never its removal: gone, it is left to the send, as any newer version is (ruling 4b-R35)", () => {
  // The Trash's own transaction counts any newer version as Bikeshed's change and refuses: planned anyway, it would be refused in
  // every pass, and its mapping's new files, which wait for what it has to do, would never come in.
  const newer = (extra = {}) => looseDoc({ currentVersion: "v2", unsent: [], ...extra });
  check(
    "Dana's own page and a listing of Lee's, each removed on GitHub with a newer version only in what is never sent",
    input({
      docs: { d1: newer(), d2: newer({ fileName: "b.md", ownerUid: LEE, placedBy: DANA }) },
      records: { d1: looseRec(), d2: rec("docs/b.md", { "docs/b.md": A }, { shown: { base: "docs", copies: {} } }) },
      github: { "docs/img/w.png": B, "docs/img/c.png": C },
    }),
    plan(),
  );
});

test("only a file the document's tooLarge lists counts as one over GitHub's limit that Bikeshed never sent: another path differs names outside its record is no change of Bikeshed's", () => {
  const github = { ...PLAN_DIR, "docs/plan/index.md": D, "docs/plan/film.mp4": E };
  const records = { d1: rec("docs/plan", PLAN_DIR) };
  check(
    "the film, which its version holds over the limit, under GitHub's file at its place: Bikeshed's, so the document waits",
    input({ docs: { d1: dirDoc("plan.md", { tooLarge: ["film.mp4"], differs: ["docs/plan/film.mp4"] }) }, records, github }),
    plan({ holds: { d1: { reason: "changed-on-github", detail: ["docs/plan/film.mp4", "docs/plan/index.md"], pullable: true } } }),
  );
  check(
    "the same path in differs with nothing in tooLarge to say it is such a film: GitHub's change comes in",
    input({ docs: { d1: dirDoc("plan.md", { differs: ["docs/plan/film.mp4"] }) }, records, github }),
    plan({ actions: [revise("d1", [["docs/plan/film.mp4", "film.mp4", E], ["docs/plan/index.md", "index.md", D]])] }),
  );
});

test("a move hold onto an unsent file's place names GitHub's file at the new path", () => {
  // Bikeshed's film over 100 MB never went, its version newer only by it; GitHub moved the directory, and has a film of its own at
  // the film's place there. Following would replace Bikeshed's film, so the move waits: naming GitHub's file in the way, never the
  // record's old files, and GitHub's new place as where GitHub has it.
  const to = { "docs/guide/index.md": A, "docs/guide/a.png": B, "docs/guide/b.png": C };
  check(
    "a directory renamed onto a place where GitHub has a film at the unsent film's path",
    input({
      docs: { d1: dirDoc("plan.md", { currentVersion: "v2", unsent: [], tooLarge: ["film.mp4"] }) },
      records: { d1: rec("docs/plan", PLAN_DIR) },
      github: { ...to, "docs/guide/film.mp4": E },
      renames: { R: [["docs/plan/index.md", "docs/guide/index.md"], ["docs/plan/a.png", "docs/guide/a.png"], ["docs/plan/b.png", "docs/guide/b.png"]] },
    }),
    plan({ holds: { d1: { reason: "changed-on-github", detail: ["docs/guide/film.mp4"], moved: "docs/guide", there: ["docs/guide"], pullable: true } } }),
  );
});

// ── What a pull request let go of as stale leaves on GitHub (call 6) ─────────────────────────────────────

/** A pull request merged or closed and waiting to settle, as ingest gives it: what it last carried, of `kind`, merged or not. */
const settlingOf = (paths, { kind = "changed", merged = true, version = "v1", draft, stale = false } = {}) => ({ version, paths, kind, ...(draft ? { draft } : {}), ...(merged ? { merged: true } : {}), ...(stale ? { stale: true } : {}) });

test("a merged pull request let go of as stale leaves its record naming what it left where it carried the document, agreeing nothing", () => {
  // Never sent, its taken pull request merged at docs/plan.md, then renamed in Bikeshed: the merged copy is its record's, and a claim
  // its record kept of GitHub's own file elsewhere goes with the pull request.
  const taken = planInbound(
    input({
      docs: { d1: doc({ fileName: "roadmap.md" }) },
      records: { d1: rec("docs/plan.md", {}, { version: null, moved: "docs/x.md", settling: settlingOf({ "docs/plan.md": B }, { kind: "taken" }), carries: ["docs/plan.md"] }) },
      github: { "docs/plan.md": B, "docs/x.md": C },
    }),
  );
  assert.deepEqual([taken.letGo, taken.left], [["d1"], { d1: { path: "docs/plan.md", paths: { "docs/plan.md": UNAGREED } } }]);
  assert.ok(taken.claims.includes("docs/plan.md") && !taken.claims.includes("docs/x.md"), "it claims the merged copy, and GitHub's own file no more");
  // Sent, its pull request carried Bikeshed's move into Guides and was merged, then a version: its record keeps its files and the
  // place the merge put it as GitHub's, and the document, moved there in Bikeshed too, waits as changed on both sides.
  const moved = planInbound(
    input({
      docs: { d1: doc({ folder: "G", currentVersion: "v3" }) },
      records: { d1: rec("docs/plan.md", { "docs/plan.md": A }, { settling: settlingOf({ "docs/G/plan.md": B }, { version: "v2" }), carries: ["docs/G/plan.md"] }) },
      github: { "docs/G/plan.md": B },
      folders: { G: folder("R", "G", "docs/G") },
    }),
  );
  assert.deepEqual(moved.left, { d1: { path: "docs/plan.md", paths: { "docs/plan.md": A }, moved: "docs/G/plan.md" } });
  assert.deepEqual([moved.holds.d1.reason, moved.holds.d1.moved, moved.holds.d1.pullable], ["changed-on-github", "docs/G/plan.md", true]);
  // A person's close of a changed one leaves GitHub's copy at the place its record already names, so it reads as changed since what
  // that record agrees: its record stays as it is.
  const closed = planInbound(
    input({
      docs: { d1: doc({ currentVersion: "v3" }) },
      records: { d1: rec("docs/plan.md", { "docs/plan.md": A }, { settling: settlingOf({ "docs/plan.md": B }, { version: "v2", merged: false }), carries: ["docs/plan.md"] }) },
      github: { "docs/plan.md": C },
    }),
  );
  assert.deepEqual([closed.letGo, closed.left], [["d1"], undefined]);
});

test("a place another record has is never what a let-go pull request left: its record stays as it is", () => {
  // The merged copy's place is another document's now: never taken as this one's.
  const row = planInbound(
    input({
      docs: { d1: doc({ fileName: "roadmap.md" }), d2: doc({ fileName: "plan.md" }) },
      records: {
        d1: rec("docs/plan.md", {}, { version: null, settling: settlingOf({ "docs/plan.md": B }, { kind: "taken" }), carries: ["docs/plan.md"] }),
        d2: rec("docs/plan.md", { "docs/plan.md": B }),
      },
      github: { "docs/plan.md": B },
    }),
  );
  assert.deepEqual([row.letGo, row.left], [["d1"], undefined]);
});

test("a pull request carried past its close is let go of as stale whatever Bikeshed holds, what its merge left kept as its record's GitHub side", () => {
  // Its pull request carried Bikeshed's rename to roadmap.md, then v3 after GitHub merged it: Bikeshed is at the version it carried
  // last, but that was never in what GitHub merged. Let go of as stale, the merge's place is its record's GitHub place, and the
  // document waits as changed on both sides, for a new pull request.
  const row = (stale) =>
    planInbound(
      input({
        docs: { d1: doc({ fileName: "roadmap.md", currentVersion: "v3" }) },
        records: { d1: rec("docs/plan.md", { "docs/plan.md": A }, { settling: settlingOf({ "docs/roadmap.md": C }, { version: "v3", stale }), carries: ["docs/roadmap.md"] }) },
        github: { "docs/roadmap.md": B },
      }),
    );
  const past = row(true);
  assert.deepEqual([past.letGo, past.left, past.actions], [["d1"], { d1: { path: "docs/plan.md", paths: { "docs/plan.md": A }, moved: "docs/roadmap.md" } }, []]);
  assert.deepEqual([past.holds.d1.reason, past.holds.d1.moved, past.holds.d1.pullable], ["changed-on-github", "docs/roadmap.md", true]);
  assert.ok(past.claims.includes("docs/roadmap.md"), "the merged copy is its record's");
  // Without it, the same record settles: GitHub's copy is the next version.
  const settles = row(false);
  assert.deepEqual([settles.letGo, settles.actions.map((a) => a.kind)], [undefined, ["revise"]]);
});

test("a never-sent document's claim of what a let-go pull request left: GitHub's removal waits, and its rename travels under the rename rules", () => {
  // Its record names the merged copy at docs/plan.md, agreeing nothing, and Bikeshed has a draft of it.
  const claimed = (extra = {}) => rec("docs/plan.md", { "docs/plan.md": UNAGREED }, { version: null, ...extra });
  const row = ({ docs = { d1: doc({ draft: true }) }, extra = {}, ...rest }) => planInbound(input({ docs, records: { d1: claimed(extra) }, ...rest }));
  const claimOf = (p) => ({ d1: { path: p, paths: { [p]: UNAGREED } } });
  // Removed whole, renamed nowhere: no change of this plan's, so the send holds it as changed on both sides by a removal (ruling 6a-R11).
  const removed = row({ github: {} });
  assert.deepEqual([removed.reclaimed, removed.holds, removed.actions], [undefined, {}, []], "removed");
  // Still where it was, edited or not: nothing changes, and the send weighs it as changed on both sides.
  const kept = row({ github: { "docs/plan.md": C } });
  assert.deepEqual([kept.reclaimed, kept.holds, kept.actions], [undefined, {}, []], "still there");
  // Renamed in place: its file name follows, and its record names GitHub's place once the rename is made (ruling 6a-R12).
  const inPlace = { github: { "docs/plan-gh.md": B }, renames: { R: [["docs/plan.md", "docs/plan-gh.md"]] } };
  const renamed = row(inPlace);
  assert.deepEqual([renamed.actions, renamed.reclaimed, renamed.holds], [[{ kind: "rename", docId: "d1", fileName: "plan-gh.md" }], claimOf("docs/plan-gh.md"), {}], "renamed in place");
  assert.ok(renamed.claims.includes("docs/plan-gh.md"), "GitHub's renamed copy is its record's");
  // Moved to another directory: the owner's own document at home follows; anybody else's waits for them.
  const into = { github: { "docs/G/plan.md": B }, renames: { R: [["docs/plan.md", "docs/G/plan.md"]] }, folders: { G: folder("R", "G", "docs/G") } };
  const own = row(into);
  assert.deepEqual([own.actions, own.reclaimed], [[{ kind: "move", docId: "d1", toDir: "docs/G", fileName: "plan.md" }], claimOf("docs/G/plan.md")], "the owner's own, moved");
  const lees = row({ ...into, docs: { d1: doc({ draft: true, ownerUid: LEE }) } });
  assert.deepEqual([lees.actions, lees.reclaimed, lees.holds.d1], [[], undefined, { reason: "moved-on-github", detail: ["docs/G/plan.md"], moved: "docs/G/plan.md", there: ["docs/G/plan.md"] }], "somebody else's, moved");
  assert.ok(lees.claims.includes("docs/G/plan.md"), "the copy is still its record's while it waits");
  // Where Bikeshed has it already: its record names GitHub's place now, nothing moved.
  const met = row({ ...inPlace, docs: { d1: doc({ draft: true, fileName: "plan-gh.md" }) } });
  assert.deepEqual([met.actions, met.reclaimed, met.holds], [[], claimOf("docs/plan-gh.md"), {}], "where Bikeshed has it");
  // While its pull request is open, or in the Trash: it waits, keeping GitHub's place, for the settle or Restore to follow it.
  const waits = { reason: "changed-on-github", detail: ["docs/plan.md"], moved: "docs/plan-gh.md", there: ["docs/plan-gh.md"] };
  for (const [label, args] of [
    ["its pull request open", { ...inPlace, extra: { pr: true, carries: ["docs/plan.md"] } }],
    ["in the Trash", { ...inPlace, docs: { d1: doc({ draft: true, live: false }) } }],
  ]) {
    const held = row(args);
    assert.deepEqual([held.actions, held.reclaimed, held.holds.d1], [[], undefined, waits], label);
    assert.ok(held.claims.includes("docs/plan-gh.md"), label);
  }
  // Into another mapping of the same owner: it waits, its record keeping GitHub's place.
  const across = row({
    github: { "notes/plan.md": B },
    renames: { R: [["docs/plan.md", "notes/plan.md"]], S: [] },
    mappings: [mapping(), mapping({ folderId: "S", path: "notes" })],
    folders: { S: { parentId: null, name: "notes", dir: "notes", ownerUid: DANA } },
  });
  assert.deepEqual([across.reclaimed, across.actions, across.holds.d1], [undefined, [], { reason: "changed-on-github", detail: ["docs/plan.md"], moved: "notes/plan.md", there: ["notes/plan.md"] }], "into another mapping");
});
