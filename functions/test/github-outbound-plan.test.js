// SPDX-License-Identifier: Apache-2.0
// What a pass sends to GitHub, decided without ever overwriting a file there, and how each synced item stands (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { planOutbound, ATTENTION_CAP } = require("../lib/lib/github/outbound.js");

// Git SHAs, one letter each, so a row reads as which content is where.
const A = "a".repeat(40);
const B = "b".repeat(40);
const C = "c".repeat(40);
const D = "d".repeat(40);
const X = "e".repeat(40);

const layout = (paths) => ({ paths: Object.entries(paths).map(([repoPath, gitSha]) => ({ repoPath, gitSha, size: 1, text: true })) });
const live = (docId, path, paths, extra = {}) => ({ docId, root: "R", state: "live", path, version: "v2", layout: layout(paths), ...extra });
const gone = (docId, extra = {}) => ({ docId, root: "R", state: "gone", ...extra });
const rec = (paths, version = "v1") => ({ paths, version });
const add = (repoPath, gitSha, from) => (from ? { repoPath, gitSha, from } : { repoPath, gitSha });
const del = (repoPath) => ({ repoPath, gitSha: null });

/** Checks a row's writes exactly, and each named item's fields that the row states. */
function check(row) {
  const plan = planOutbound(row.input);
  assert.deepEqual(plan.writes, row.writes, "writes");
  for (const [docId, want] of Object.entries(row.items)) {
    const got = plan.items[docId];
    assert.ok(got, `an item for ${docId}`);
    for (const [field, value] of Object.entries(want)) assert.deepEqual(got[field], value, `${docId}.${field}`);
    if (!("reason" in want)) assert.equal(got.reason, undefined, `${docId} has no reason`);
  }
  return plan;
}

/** The repository after the plan's writes, and the records after its items: what the next pass starts from. */
function applied(input, plan) {
  const github = { ...input.github };
  for (const w of plan.writes) {
    if (w.gitSha === null) delete github[w.repoPath];
    else github[w.repoPath] = w.gitSha;
  }
  const records = { ...input.records };
  for (const [docId, item] of Object.entries(plan.items)) {
    if (Object.keys(item.paths).length === 0 && item.version === null) delete records[docId];
    else records[docId] = { paths: item.paths, version: item.version };
  }
  return { items: input.items, records, github };
}

// ── Each rule on one item ───────────────────────────────────────────────

const rules = [
  {
    name: "a new document is added",
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": A })], records: {}, github: {} },
    writes: [add("docs/plan.md", A)],
    items: { d1: { state: "synced", path: "docs/plan.md", paths: { "docs/plan.md": A }, version: "v2" } },
  },
  {
    name: "a document changed in Bikeshed is updated while GitHub is as agreed",
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": B })], records: { d1: rec({ "docs/plan.md": A }) }, github: { "docs/plan.md": A } },
    writes: [add("docs/plan.md", B)],
    items: { d1: { state: "synced", paths: { "docs/plan.md": B }, version: "v2" } },
  },
  {
    name: "a document nobody changed writes nothing",
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": A })], records: { d1: rec({ "docs/plan.md": A }) }, github: { "docs/plan.md": A } },
    writes: [],
    items: { d1: { state: "synced", paths: { "docs/plan.md": A } } },
  },
  {
    name: "GitHub changed the file, so it is held and nothing is written",
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": B })], records: { d1: rec({ "docs/plan.md": A }) }, github: { "docs/plan.md": C } },
    writes: [],
    items: { d1: { state: "held", reason: "changed-on-github", detail: ["docs/plan.md"], paths: { "docs/plan.md": A }, version: "v1" } },
  },
  {
    name: "GitHub changed the file and Bikeshed did not, so it is held for importing",
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": A })], records: { d1: rec({ "docs/plan.md": A }) }, github: { "docs/plan.md": C } },
    writes: [],
    items: { d1: { state: "held", reason: "changed-on-github", paths: { "docs/plan.md": A } } },
  },
  {
    name: "GitHub deleted a recorded file, so it is held and not put back",
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": A })], records: { d1: rec({ "docs/plan.md": A }) }, github: {} },
    writes: [],
    items: { d1: { state: "held", reason: "changed-on-github", detail: ["docs/plan.md"] } },
  },
  {
    name: "the same content on both sides is synced with no write, and recorded",
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": B })], records: { d1: rec({ "docs/plan.md": A }) }, github: { "docs/plan.md": B } },
    writes: [],
    items: { d1: { state: "synced", paths: { "docs/plan.md": B }, version: "v2" } },
  },
  {
    name: "a directory document is held whole when GitHub changed one of its files",
    input: {
      items: [live("d1", "docs/plan", { "docs/plan/index.md": D, "docs/plan/a.png": B })],
      records: { d1: rec({ "docs/plan/index.md": A, "docs/plan/a.png": B }) },
      github: { "docs/plan/index.md": A, "docs/plan/a.png": C },
    },
    writes: [],
    items: { d1: { state: "held", reason: "changed-on-github", detail: ["docs/plan/a.png"], paths: { "docs/plan/index.md": A, "docs/plan/a.png": B } } },
  },
  {
    name: "a file taken out of a directory document is deleted",
    input: {
      items: [live("d1", "docs/plan", { "docs/plan/index.md": A, "docs/plan/a.png": B })],
      records: { d1: rec({ "docs/plan/index.md": A, "docs/plan/a.png": B, "docs/plan/b.png": C }) },
      github: { "docs/plan/index.md": A, "docs/plan/a.png": B, "docs/plan/b.png": C },
    },
    writes: [del("docs/plan/b.png")],
    items: { d1: { state: "synced", paths: { "docs/plan/index.md": A, "docs/plan/a.png": B } } },
  },
  {
    name: "gone from Bikeshed with GitHub as agreed: only the recorded paths are deleted, never a loose asset",
    input: {
      items: [gone("d1")],
      records: { d1: rec({ "docs/plan/index.md": A, "docs/plan/a.png": B }) },
      github: { "docs/plan/index.md": A, "docs/plan/a.png": B, "docs/plan/notes.txt": C, "docs/plan/logo.png": D },
    },
    writes: [del("docs/plan/a.png"), del("docs/plan/index.md")],
    items: { d1: { state: "synced", path: "docs/plan", paths: {}, version: null } },
  },
  {
    name: "gone from Bikeshed with GitHub changed: held, and nothing is deleted",
    input: {
      items: [gone("d1")],
      records: { d1: rec({ "docs/plan/index.md": A, "docs/plan/a.png": B }) },
      github: { "docs/plan/index.md": A, "docs/plan/a.png": C },
    },
    writes: [],
    items: { d1: { state: "held", reason: "changed-on-github", detail: ["docs/plan/a.png"], paths: { "docs/plan/index.md": A, "docs/plan/a.png": B }, version: "v1" } },
  },
  {
    name: "gone from both sides is synced, with nothing left to record",
    input: { items: [gone("d1")], records: { d1: rec({ "docs/plan.md": A }) }, github: {} },
    writes: [],
    items: { d1: { state: "synced", path: "docs/plan.md", paths: {}, version: null } },
  },
  {
    name: "a file Bikeshed doesn't own with other content: held taken-on-github",
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": A })], records: {}, github: { "docs/plan.md": C } },
    writes: [],
    items: { d1: { state: "held", reason: "taken-on-github", detail: ["docs/plan.md"], paths: {}, version: null } },
  },
  {
    name: "a file Bikeshed doesn't own with the same content is adopted",
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": A })], records: {}, github: { "docs/plan.md": A } },
    writes: [],
    items: { d1: { state: "synced", paths: { "docs/plan.md": A }, version: "v2" } },
  },
  {
    name: "a file Bikeshed doesn't own that differs only in case is taken, whatever it holds",
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": A })], records: {}, github: { "docs/Plan.md": A } },
    writes: [],
    items: { d1: { state: "held", reason: "taken-on-github", detail: ["docs/Plan.md"] } },
  },
  {
    name: "a file Bikeshed doesn't own where a directory is needed is taken",
    input: { items: [live("d1", "docs/plan", { "docs/plan/index.md": A, "docs/plan/a.png": B })], records: {}, github: { "docs/plan": C } },
    writes: [],
    items: { d1: { state: "held", reason: "taken-on-github", detail: ["docs/plan"] } },
  },
  {
    name: "a directory Bikeshed doesn't own where the file goes is taken",
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": A })], records: {}, github: { "docs/plan.md/x.png": C } },
    writes: [],
    items: { d1: { state: "held", reason: "taken-on-github", detail: ["docs/plan.md/x.png"] } },
  },
  {
    name: "a file Bikeshed doesn't own beside a new directory document is left alone",
    input: { items: [live("d1", "docs/plan", { "docs/plan/index.md": A, "docs/plan/a.png": B })], records: {}, github: { "docs/plan/notes.txt": C } },
    writes: [add("docs/plan/a.png", B), add("docs/plan/index.md", A)],
    items: { d1: { state: "synced", paths: { "docs/plan/index.md": A, "docs/plan/a.png": B } } },
  },
  {
    name: "one file adopted and the rest written",
    input: { items: [live("d1", "docs/plan", { "docs/plan/index.md": A, "docs/plan/a.png": B })], records: {}, github: { "docs/plan/a.png": B } },
    writes: [add("docs/plan/index.md", A)],
    items: { d1: { state: "synced", paths: { "docs/plan/index.md": A, "docs/plan/a.png": B } } },
  },
];

// ── Refused, partial and clashing names ─────────────────────────────────

const reasons = [
  {
    name: "an AGENTS.md holding a credential is refused, and nothing is sent",
    input: {
      items: [live("d1", "docs/plan", { "docs/plan/index.md": A, "docs/plan/AGENTS.md": B }, { refuse: { reason: "credential", detail: "a GitHub token" } })],
      records: {},
      github: {},
    },
    writes: [],
    items: { d1: { state: "refused", reason: "credential", detail: ["a GitHub token"], path: "docs/plan", paths: {}, version: null } },
  },
  {
    name: "a credential refused after the document was synced leaves its files on GitHub untouched",
    input: {
      items: [live("d1", "docs/plan", { "docs/plan/index.md": C, "docs/plan/AGENTS.md": X }, { refuse: { reason: "credential" } })],
      records: { d1: rec({ "docs/plan/index.md": A, "docs/plan/AGENTS.md": B }) },
      github: { "docs/plan/index.md": A, "docs/plan/AGENTS.md": B },
    },
    writes: [],
    items: { d1: { state: "refused", reason: "credential", paths: { "docs/plan/index.md": A, "docs/plan/AGENTS.md": B }, version: "v1" } },
  },
  {
    name: "a document under a folder whose name isn't portable is refused, and its old path is not deleted",
    input: {
      items: [live("d1", "docs/a:b/plan.md", { "docs/a:b/plan.md": A }, { refuse: { reason: "folder-name", detail: "docs/a:b" } })],
      records: { d1: rec({ "docs/plan.md": A }) },
      github: { "docs/plan.md": A },
    },
    writes: [],
    items: { d1: { state: "refused", reason: "folder-name", detail: ["docs/a:b"], paths: { "docs/plan.md": A } } },
  },
  {
    name: "a file over 100 MB is left out and the rest is written: partial too-large",
    input: {
      items: [live("d1", "docs/talk", { "docs/talk/index.md": A, "docs/talk/slides.css": B }, { partial: { reason: "too-large", files: ["docs/talk/film.mp4"] } })],
      records: {},
      github: {},
    },
    writes: [add("docs/talk/index.md", A), add("docs/talk/slides.css", B)],
    items: { d1: { state: "partial", reason: "too-large", detail: ["docs/talk/film.mp4"], paths: { "docs/talk/index.md": A, "docs/talk/slides.css": B } } },
  },
  {
    name: "a file whose name would break a clone is left out and the rest is written: partial name",
    input: {
      items: [live("d1", "docs/talk", { "docs/talk/index.md": A, "docs/talk/b.png": B }, { partial: { reason: "name", files: ["docs/talk/a:b.png"] } })],
      records: {},
      github: {},
    },
    writes: [add("docs/talk/b.png", B), add("docs/talk/index.md", A)],
    items: { d1: { state: "partial", reason: "name", detail: ["docs/talk/a:b.png"] } },
  },
  {
    name: "a synced file that grew too large stays on GitHub as it was, neither updated nor deleted",
    input: {
      items: [live("d1", "docs/talk", { "docs/talk/index.md": C }, { partial: { reason: "too-large", files: ["docs/talk/film.mp4"] } })],
      records: { d1: rec({ "docs/talk/index.md": A, "docs/talk/film.mp4": B }) },
      github: { "docs/talk/index.md": A, "docs/talk/film.mp4": B },
    },
    writes: [add("docs/talk/index.md", C)],
    items: { d1: { state: "partial", reason: "too-large", paths: { "docs/talk/index.md": C, "docs/talk/film.mp4": B } } },
  },
  {
    name: "a partial document whose file changed on GitHub is held, and writes nothing",
    input: {
      items: [live("d1", "docs/talk", { "docs/talk/index.md": C }, { partial: { reason: "too-large", files: ["docs/talk/film.mp4"] } })],
      records: { d1: rec({ "docs/talk/index.md": A }) },
      github: { "docs/talk/index.md": X },
    },
    writes: [],
    items: { d1: { state: "held", reason: "changed-on-github" } },
  },
  {
    name: "a name clash: the document recorded at the path keeps it, though its id is higher",
    input: {
      items: [live("d9", "docs/plan.md", { "docs/plan.md": A }), live("d1", "docs/Plan.md", { "docs/Plan.md": B })],
      records: { d9: rec({ "docs/plan.md": A }) },
      github: { "docs/plan.md": A },
    },
    writes: [],
    items: { d9: { state: "synced" }, d1: { state: "refused", reason: "name-clash", detail: ["d9"], paths: {}, version: null } },
  },
  {
    name: "a name clash with no record at the path: the lower id keeps it",
    input: { items: [live("d2", "docs/plan.md", { "docs/plan.md": B }), live("d1", "docs/PLAN.md", { "docs/PLAN.md": A })], records: {}, github: {} },
    writes: [add("docs/PLAN.md", A)],
    items: { d1: { state: "synced" }, d2: { state: "refused", reason: "name-clash", detail: ["d1"] } },
  },
  {
    name: "a name clash between a file and a directory another document needs",
    input: {
      items: [live("d1", "docs/plan.md/x.md", { "docs/plan.md/x.md": A }), live("d2", "docs/plan.md", { "docs/plan.md": B })],
      records: { d2: rec({ "docs/plan.md": B }) },
      github: { "docs/plan.md": B },
    },
    writes: [],
    items: { d2: { state: "synced" }, d1: { state: "refused", reason: "name-clash", detail: ["d2"] } },
  },
  {
    name: "a refused document's recorded path is still its own, so a newcomer clashing with it is refused",
    input: {
      items: [live("d2", "docs/plan.md", { "docs/plan.md": X }, { refuse: { reason: "credential" } }), live("d1", "docs/plan.md", { "docs/plan.md": B })],
      records: { d2: rec({ "docs/plan.md": A }) },
      github: { "docs/plan.md": A },
    },
    writes: [],
    items: { d2: { state: "refused", reason: "credential" }, d1: { state: "refused", reason: "name-clash", detail: ["d2"] } },
  },
  {
    name: "a held document's recorded path is still its own, so a newcomer clashing with it is refused",
    input: { items: [gone("d2"), live("d1", "docs/plan.md", { "docs/plan.md": B })], records: { d2: rec({ "docs/plan.md": A }) }, github: { "docs/plan.md": C } },
    writes: [],
    items: { d2: { state: "held", reason: "changed-on-github" }, d1: { state: "refused", reason: "name-clash", detail: ["d2"] } },
  },
  {
    name: "a path one document gives up is taken by another, with no delete in between",
    input: {
      items: [live("d2", "docs/old.md", { "docs/old.md": A }), live("d1", "docs/plan.md", { "docs/plan.md": B })],
      records: { d2: rec({ "docs/plan.md": A }) },
      github: { "docs/plan.md": A },
    },
    writes: [add("docs/old.md", A), add("docs/plan.md", B)],
    items: { d1: { state: "synced", paths: { "docs/plan.md": B } }, d2: { state: "synced", paths: { "docs/old.md": A } } },
  },
  {
    name: "a path handed over with the same content is neither deleted nor written",
    input: {
      items: [live("d2", "docs/old.md", { "docs/old.md": A }), live("d1", "docs/plan.md", { "docs/plan.md": A })],
      records: { d2: rec({ "docs/plan.md": A }) },
      github: { "docs/plan.md": A },
    },
    writes: [add("docs/old.md", A)],
    items: { d1: { state: "synced", paths: { "docs/plan.md": A } }, d2: { state: "synced", paths: { "docs/old.md": A } } },
  },
  {
    name: "two records already clashing in case: the one that keeps its record holds, and the plan ends",
    input: {
      items: [live("d1", "docs/Plan.md", { "docs/Plan.md": A }), live("d2", "docs/plan.md", { "docs/plan.md": X }, { refuse: { reason: "credential" } })],
      records: { d1: rec({ "docs/Plan.md": A }), d2: rec({ "docs/plan.md": B }) },
      github: { "docs/Plan.md": A, "docs/plan.md": B },
    },
    writes: [],
    items: { d2: { state: "refused", reason: "credential" }, d1: { state: "refused", reason: "name-clash", detail: ["d2"], paths: { "docs/Plan.md": A } } },
  },
  {
    name: "a record whose document wasn't gathered keeps its paths: nothing deletes or overwrites them",
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": B })], records: { d7: rec({ "docs/plan.md": A }) }, github: { "docs/plan.md": A } },
    writes: [],
    items: { d1: { state: "refused", reason: "name-clash", detail: ["d7"] } },
  },
];

// ── Names and places (Review Focus 3) ───────────────────────────────────

const moves = [
  {
    name: "a title or address change writes nothing",
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": A }, { version: "v1" })], records: { d1: rec({ "docs/plan.md": A }) }, github: { "docs/plan.md": A } },
    writes: [],
    items: { d1: { state: "synced", path: "docs/plan.md", version: "v1" } },
  },
  {
    name: "a new version with the same files writes nothing, and is recorded",
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": A })], records: { d1: rec({ "docs/plan.md": A }) }, github: { "docs/plan.md": A } },
    writes: [],
    items: { d1: { state: "synced", version: "v2" } },
  },
  {
    name: "a document moving between two folders is one move",
    input: { items: [live("d1", "docs/b/plan.md", { "docs/b/plan.md": A })], records: { d1: rec({ "docs/a/plan.md": A }) }, github: { "docs/a/plan.md": A } },
    writes: [del("docs/a/plan.md"), add("docs/b/plan.md", A, "docs/a/plan.md")],
    items: { d1: { state: "synced", path: "docs/b/plan.md", paths: { "docs/b/plan.md": A } } },
  },
  {
    name: "a renamed file is a move",
    input: { items: [live("d1", "docs/roadmap.md", { "docs/roadmap.md": A })], records: { d1: rec({ "docs/plan.md": A }) }, github: { "docs/plan.md": A } },
    writes: [del("docs/plan.md"), add("docs/roadmap.md", A, "docs/plan.md")],
    items: { d1: { state: "synced" } },
  },
  {
    name: "a folder rename moves every path under it",
    input: {
      items: [
        live("d1", "docs/new/plan.md", { "docs/new/plan.md": A }),
        live("d2", "docs/new/deck", { "docs/new/deck/index.html": B, "docs/new/deck/app.css": C }),
      ],
      records: { d1: rec({ "docs/old/plan.md": A }), d2: rec({ "docs/old/deck/index.html": B, "docs/old/deck/app.css": C }) },
      github: { "docs/old/plan.md": A, "docs/old/deck/index.html": B, "docs/old/deck/app.css": C, "docs/old/notes.txt": D },
    },
    writes: [
      add("docs/new/deck/app.css", C, "docs/old/deck/app.css"),
      add("docs/new/deck/index.html", B, "docs/old/deck/index.html"),
      add("docs/new/plan.md", A, "docs/old/plan.md"),
      del("docs/old/deck/app.css"),
      del("docs/old/deck/index.html"),
      del("docs/old/plan.md"),
    ],
    items: { d1: { state: "synced", path: "docs/new/plan.md" }, d2: { state: "synced", path: "docs/new/deck" } },
  },
  {
    name: "a directory document moving pairs files of the same content by their place",
    input: {
      items: [live("d1", "docs/b/deck", { "docs/b/deck/index.html": A, "docs/b/deck/q.png": X })],
      records: { d1: rec({ "docs/a/deck/index.html": A, "docs/a/deck/p.png": X, "docs/a/deck/q.png": X }) },
      github: { "docs/a/deck/index.html": A, "docs/a/deck/p.png": X, "docs/a/deck/q.png": X },
    },
    writes: [
      del("docs/a/deck/index.html"),
      del("docs/a/deck/p.png"),
      del("docs/a/deck/q.png"),
      add("docs/b/deck/index.html", A, "docs/a/deck/index.html"),
      add("docs/b/deck/q.png", X, "docs/a/deck/q.png"),
    ],
    items: { d1: { state: "synced", path: "docs/b/deck" } },
  },
  {
    name: "a page moved and edited in one pass is still one move",
    input: { items: [live("d1", "docs/b/plan.md", { "docs/b/plan.md": B })], records: { d1: rec({ "docs/a/plan.md": A }) }, github: { "docs/a/plan.md": A } },
    writes: [del("docs/a/plan.md"), add("docs/b/plan.md", B, "docs/a/plan.md")],
    items: { d1: { state: "synced" } },
  },
  {
    name: "a file added beside one removed in a directory document is not a move",
    input: {
      items: [live("d1", "docs/deck", { "docs/deck/index.html": A, "docs/deck/new.png": C })],
      records: { d1: rec({ "docs/deck/index.html": A, "docs/deck/old.png": B }) },
      github: { "docs/deck/index.html": A, "docs/deck/old.png": B },
    },
    writes: [add("docs/deck/new.png", C), del("docs/deck/old.png")],
    items: { d1: { state: "synced" } },
  },
  {
    name: "a move whose new place GitHub filled meanwhile is held, and the old path is kept",
    input: { items: [live("d1", "docs/b/plan.md", { "docs/b/plan.md": A })], records: { d1: rec({ "docs/a/plan.md": A }) }, github: { "docs/a/plan.md": A, "docs/b/plan.md": C } },
    writes: [],
    items: { d1: { state: "held", reason: "taken-on-github", detail: ["docs/b/plan.md"], paths: { "docs/a/plan.md": A } } },
  },
];

// ── Several documents in one pass (Review Focus 2 and 4) ────────────────

const passes = [
  {
    name: "Review Focus 2: a file changed on GitHub during the pass is held, never overwritten, and the others still go",
    input: {
      items: [
        live("d1", "docs/plan.md", { "docs/plan.md": B }),
        live("d2", "docs/notes.md", { "docs/notes.md": D }),
        live("d3", "docs/new.md", { "docs/new.md": X }),
      ],
      records: { d1: rec({ "docs/plan.md": A }), d2: rec({ "docs/notes.md": C }) },
      github: { "docs/plan.md": X, "docs/notes.md": C },
    },
    writes: [add("docs/new.md", X), add("docs/notes.md", D)],
    items: {
      d1: { state: "held", reason: "changed-on-github", paths: { "docs/plan.md": A } },
      d2: { state: "synced", paths: { "docs/notes.md": D } },
      d3: { state: "synced" },
    },
  },
  {
    name: "Review Focus 4: a credential and a 150 MB file are never sent, and the rest of the commit goes",
    input: {
      items: [
        live("d1", "docs/agent", { "docs/agent/index.md": A, "docs/agent/AGENTS.md": B }, { refuse: { reason: "credential", detail: "an AWS key" } }),
        live("d2", "docs/talk", { "docs/talk/index.md": C }, { partial: { reason: "too-large", files: ["docs/talk/film.mp4"] } }),
        live("d3", "docs/plan.md", { "docs/plan.md": D }),
      ],
      records: {},
      github: {},
    },
    writes: [add("docs/plan.md", D), add("docs/talk/index.md", C)],
    items: {
      d1: { state: "refused", reason: "credential", detail: ["an AWS key"], paths: {} },
      d2: { state: "partial", reason: "too-large", detail: ["docs/talk/film.mp4"], paths: { "docs/talk/index.md": C } },
      d3: { state: "synced" },
    },
  },
];

const groups = { rules, reasons, moves, passes };

for (const [group, table] of Object.entries(groups)) {
  for (const row of table) test(`${group}: ${row.name}`, () => check(row));
}

// ── Convergence: a second plan over the first one's result writes nothing ──

for (const [group, table] of Object.entries(groups)) {
  for (const row of table) {
    test(`converges: ${group}: ${row.name}`, () => {
      const first = planOutbound(row.input);
      const second = planOutbound(applied(row.input, first));
      assert.deepEqual(second.writes, [], "the second plan writes nothing");
      for (const [docId, item] of Object.entries(first.items)) {
        assert.deepEqual(
          { state: second.items[docId].state, reason: second.items[docId].reason, paths: second.items[docId].paths },
          { state: item.state, reason: item.reason, paths: item.paths },
          `${docId} stands as it did`,
        );
      }
    });
  }
}

// ── attention[]: the items that aren't synced, at most 50 per mapping ────

test("attention lists only items that aren't synced, at most 50 per mapping, in path order", () => {
  const items = [];
  const github = {};
  const records = {};
  for (let n = 0; n < 60; n++) {
    const p = `docs/p${String(n).padStart(2, "0")}.md`;
    items.push({ ...live(`h${n}`, p, { [p]: B }), root: "R1" });
    records[`h${n}`] = rec({ [p]: A });
    github[p] = C;
  }
  items.push({ ...live("r1", "two/x.md", { "two/x.md": A }, { refuse: { reason: "credential" } }), root: "R2" });
  items.push({ ...live("p1", "two/a", { "two/a/index.md": A }, { partial: { reason: "too-large", files: ["two/a/big.bin"] } }), root: "R2" });
  items.push({ ...live("s1", "two/ok.md", { "two/ok.md": A }), root: "R2" });
  const plan = planOutbound({ items, records, github });
  assert.equal(ATTENTION_CAP, 50);
  const one = plan.attention.filter((a) => a.root === "R1");
  assert.equal(one.length, 50);
  assert.deepEqual(one[0], { root: "R1", docId: "h0", state: "held", reason: "changed-on-github", path: "docs/p00.md" });
  assert.equal(one[49].path, "docs/p49.md");
  assert.deepEqual(
    plan.attention.filter((a) => a.root === "R2"),
    [
      { root: "R2", docId: "p1", state: "partial", reason: "too-large", path: "two/a" },
      { root: "R2", docId: "r1", state: "refused", reason: "credential", path: "two/x.md" },
    ],
  );
  assert.equal(plan.items.h59.state, "held", "an item past the cap still has its state");
});

// ── The plan never reads anything but its input ──────────────────────────

test("a live item with no layout is a caller's mistake, and plans nothing rather than deleting", () => {
  assert.throws(() => planOutbound({ items: [{ docId: "d1", root: "R", state: "live", version: "v2" }], records: { d1: rec({ "docs/plan.md": A }) }, github: { "docs/plan.md": A } }), /layout/);
});

test("a repository path that is also the name of an object's own property is just a path", () => {
  const file = (repoPath) => ({ repoPath, gitSha: A, size: 1, text: true });
  const input = {
    items: [
      { docId: "d1", root: "R", state: "live", path: "__proto__", version: "v2", layout: { paths: [file("__proto__")] } },
      { docId: "d2", root: "R", state: "live", path: "constructor", version: "v2", layout: { paths: [file("constructor")] } },
    ],
    records: {},
    github: JSON.parse("{}"),
  };
  const plan = planOutbound(input);
  assert.deepEqual(plan.writes, [add("__proto__", A), add("constructor", A)]);
  assert.deepEqual(Object.entries(plan.items.d1.paths), [["__proto__", A]]);
});
