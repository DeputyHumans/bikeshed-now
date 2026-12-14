// SPDX-License-Identifier: Apache-2.0
// What a pass sends to GitHub, decided without ever overwriting a file there, and how each synced item stands (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { planOutbound, commitGroups, ATTENTION_CAP } = require("../lib/lib/github/outbound.js");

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
/** An expected write: `owners` are the items it serves, d1 unless a row says otherwise. */
const add = (repoPath, gitSha, from, owners = ["d1"]) => (from ? { repoPath, gitSha, from, owners } : { repoPath, gitSha, owners });
const del = (repoPath, owners = ["d1"]) => ({ repoPath, gitSha: null, owners });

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

/**
 * The repository after the plan's writes, and the records after its items:
 * what the next pass starts from. Given `only`, just that group's writes and
 * records land, as one commit of several would leave them.
 */
function applied(input, plan, only) {
  const lands = (ids) => !only || ids.every((id) => only.has(id));
  const github = { ...input.github };
  for (const w of plan.writes) {
    if (!lands(w.owners)) continue;
    if (w.gitSha === null) delete github[w.repoPath];
    else github[w.repoPath] = w.gitSha;
  }
  const records = { ...input.records };
  for (const [docId, item] of Object.entries(plan.items)) {
    if (!lands([docId])) continue;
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
    name: "GitHub changed the file and Bikeshed has a new version: a conflict, nothing written, and its pull request carries the new version",
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": B })], records: { d1: rec({ "docs/plan.md": A }) }, github: { "docs/plan.md": C } },
    writes: [],
    items: {
      d1: { state: "conflict", reason: "changed-on-github", detail: ["docs/plan.md"], paths: { "docs/plan.md": A }, version: "v1", pull: { kind: "changed", files: { "docs/plan.md": B }, drop: [] } },
    },
  },
  {
    name: "GitHub changed the file and Bikeshed did not, so it is held for importing",
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": A }, { version: "v1" })], records: { d1: rec({ "docs/plan.md": A }) }, github: { "docs/plan.md": C } },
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
    name: "a directory document is a conflict whole when GitHub changed one of its files, its pull request carrying all of it",
    input: {
      items: [live("d1", "docs/plan", { "docs/plan/index.md": D, "docs/plan/a.png": B })],
      records: { d1: rec({ "docs/plan/index.md": A, "docs/plan/a.png": B }) },
      github: { "docs/plan/index.md": A, "docs/plan/a.png": C },
    },
    writes: [],
    items: {
      d1: {
        state: "conflict",
        reason: "changed-on-github",
        detail: ["docs/plan/a.png"],
        paths: { "docs/plan/index.md": A, "docs/plan/a.png": B },
        pull: { kind: "changed", files: { "docs/plan/a.png": B, "docs/plan/index.md": D }, drop: [] },
      },
    },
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
    // Nothing can restore it to settle GitHub's change: its record lets go of everything it names, which stays whole (ruling 5a-R11).
    name: "deleted for good with GitHub changed: synced with nothing recorded, and nothing is deleted, the file GitHub left as agreed included",
    input: {
      items: [gone("d1", { forgotten: true })],
      records: { d1: rec({ "docs/plan/index.md": A, "docs/plan/a.png": B }) },
      github: { "docs/plan/index.md": A, "docs/plan/a.png": C },
    },
    writes: [],
    items: { d1: { state: "synced", path: "docs/plan", paths: {}, version: null } },
  },
  {
    name: "deleted for good with GitHub as agreed: its recorded paths are deleted, as for any gone item",
    input: { items: [gone("d1", { forgotten: true })], records: { d1: rec({ "docs/plan.md": A }) }, github: { "docs/plan.md": A } },
    writes: [del("docs/plan.md")],
    items: { d1: { state: "synced", path: "docs/plan.md", paths: {}, version: null } },
  },
  {
    name: "gone from both sides is synced, with nothing left to record",
    input: { items: [gone("d1")], records: { d1: rec({ "docs/plan.md": A }) }, github: {} },
    writes: [],
    items: { d1: { state: "synced", path: "docs/plan.md", paths: {}, version: null } },
  },
  {
    name: "a file Bikeshed doesn't own with other content at exactly the path of a document never sent: a conflict, taken-on-github",
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": A })], records: {}, github: { "docs/plan.md": C } },
    writes: [],
    items: { d1: { state: "conflict", reason: "taken-on-github", detail: ["docs/plan.md"], paths: {}, version: null, pull: { kind: "taken", files: { "docs/plan.md": A }, drop: [] } } },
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
  {
    name: "GitHub made the change Bikeshed made to one file, so that file is agreed and the rest goes",
    input: {
      items: [live("d1", "docs/plan", { "docs/plan/index.md": C, "docs/plan/a.png": D })],
      records: { d1: rec({ "docs/plan/index.md": A, "docs/plan/a.png": B }) },
      github: { "docs/plan/index.md": C, "docs/plan/a.png": B },
    },
    writes: [add("docs/plan/a.png", D)],
    items: { d1: { state: "synced", paths: { "docs/plan/index.md": C, "docs/plan/a.png": D } } },
  },
  {
    name: "a conflict's detail names only the files GitHub holds otherwise than Bikeshed",
    input: {
      items: [live("d1", "docs/plan", { "docs/plan/index.md": C, "docs/plan/a.png": D })],
      records: { d1: rec({ "docs/plan/index.md": A, "docs/plan/a.png": B }) },
      github: { "docs/plan/index.md": C, "docs/plan/a.png": X },
    },
    writes: [],
    items: { d1: { state: "conflict", reason: "changed-on-github", detail: ["docs/plan/a.png"] } },
  },
  {
    name: "gone from Bikeshed, and GitHub already deleted part of it: the rest is deleted",
    input: { items: [gone("d1")], records: { d1: rec({ "docs/plan/index.md": A, "docs/plan/a.png": B }) }, github: { "docs/plan/index.md": A } },
    writes: [del("docs/plan/index.md")],
    items: { d1: { state: "synced", paths: {}, version: null } },
  },
  {
    name: "a conflict whose directory moved reports where its record is, not where it would go, and its pull request deletes what it left",
    input: {
      items: [live("d1", "docs/b/deck", { "docs/b/deck/index.html": B })],
      records: { d1: rec({ "docs/a/deck/index.html": A }) },
      github: { "docs/a/deck/index.html": C },
    },
    writes: [],
    items: {
      d1: { state: "conflict", reason: "changed-on-github", path: "docs/a/deck", paths: { "docs/a/deck/index.html": A }, pull: { kind: "changed", files: { "docs/b/deck/index.html": B }, drop: ["docs/a/deck/index.html"] } },
    },
  },
  {
    name: "a path handed over beside a file Bikeshed doesn't own in another case holds the taker, as it will once the giver has gone",
    input: {
      items: [gone("d2"), live("d1", "docs/A", { "docs/A/x.md": B })],
      records: { d2: rec({ "docs/A/x.md": A }) },
      github: { "docs/A/x.md": A, "docs/a": C },
    },
    writes: [del("docs/A/x.md", ["d2"])],
    items: { d1: { state: "held", reason: "taken-on-github", detail: ["docs/a"] }, d2: { state: "synced", paths: {} } },
  },
  {
    name: "the same with identical bytes: the taker is held, not adopting a path its giver is about to delete",
    input: {
      items: [gone("d2"), live("d1", "docs/b.md", { "docs/b.md": A })],
      records: { d2: rec({ "docs/b.md": A }) },
      github: { "docs/b.md": A, "docs/B.md": C },
    },
    writes: [del("docs/b.md", ["d2"])],
    items: { d1: { state: "held", reason: "taken-on-github", detail: ["docs/B.md"] }, d2: { state: "synced", paths: {} } },
  },
  {
    name: "a path two stale records name is never deleted while one of them stays",
    input: {
      items: [gone("d1"), live("d2", "docs/p.md", { "docs/p.md": X }, { refuse: { reason: "credential" } })],
      records: { d1: rec({ "docs/p.md": A }), d2: rec({ "docs/p.md": A }) },
      github: { "docs/p.md": A },
    },
    writes: [],
    items: { d1: { state: "synced", paths: {}, version: null }, d2: { state: "refused", reason: "credential", paths: { "docs/p.md": A } } },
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
    items: { d1: { state: "refused", reason: "folder-name", detail: ["docs/a:b"], path: "docs/plan.md", paths: { "docs/plan.md": A } } },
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
    writes: [add("docs/old.md", A, undefined, ["d2"]), add("docs/plan.md", B, undefined, ["d1", "d2"])],
    items: { d1: { state: "synced", paths: { "docs/plan.md": B } }, d2: { state: "synced", paths: { "docs/old.md": A } } },
  },
  {
    name: "a path handed over with the same content is neither deleted nor written",
    input: {
      items: [live("d2", "docs/old.md", { "docs/old.md": A }), live("d1", "docs/plan.md", { "docs/plan.md": A })],
      records: { d2: rec({ "docs/plan.md": A }) },
      github: { "docs/plan.md": A },
    },
    writes: [add("docs/old.md", A, undefined, ["d2"])],
    items: { d1: { state: "synced", paths: { "docs/plan.md": A } }, d2: { state: "synced", paths: { "docs/old.md": A } } },
  },
  {
    name: "two records already clashing in case, one refused for a credential: the other is not refused for the clash",
    input: {
      items: [live("d1", "docs/Plan.md", { "docs/Plan.md": A }), live("d2", "docs/plan.md", { "docs/plan.md": X }, { refuse: { reason: "credential" } })],
      records: { d1: rec({ "docs/Plan.md": A }), d2: rec({ "docs/plan.md": B }) },
      github: { "docs/Plan.md": A, "docs/plan.md": B },
    },
    writes: [],
    items: { d2: { state: "refused", reason: "credential" }, d1: { state: "synced", paths: { "docs/Plan.md": A } } },
  },
  {
    name: "a record whose document wasn't gathered keeps its paths: nothing deletes or overwrites them",
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": B })], records: { d7: rec({ "docs/plan.md": A }) }, github: { "docs/plan.md": A } },
    writes: [],
    items: { d1: { state: "refused", reason: "name-clash", detail: ["d7"] } },
  },
  {
    name: "a live item with no file it can send, sent before, is refused name and keeps everything on GitHub",
    input: {
      items: [live("d1", "docs/p", {})],
      records: { d1: rec({ "docs/p/index.md": A, "docs/p/a.png": B }) },
      github: { "docs/p/index.md": A, "docs/p/a.png": B },
    },
    writes: [],
    items: { d1: { state: "refused", reason: "name", path: "docs/p", paths: { "docs/p/index.md": A, "docs/p/a.png": B }, version: "v1" } },
  },
  {
    name: "a partial item with no file it can send is refused name too, naming what it left out",
    input: {
      items: [live("d1", "docs/p", {}, { partial: { reason: "name", files: ["docs/p/a:b.md"] } })],
      records: { d1: rec({ "docs/p/index.md": A }) },
      github: { "docs/p/index.md": A },
    },
    writes: [],
    items: { d1: { state: "refused", reason: "name", detail: ["docs/p/a:b.md"], paths: { "docs/p/index.md": A } } },
  },
  {
    name: "two live documents whose records already clash in case are both left as they are",
    input: {
      items: [live("d1", "docs/Plan.md", { "docs/Plan.md": A }), live("d2", "docs/plan.md", { "docs/plan.md": B })],
      records: { d1: rec({ "docs/Plan.md": A }), d2: rec({ "docs/plan.md": B }) },
      github: { "docs/Plan.md": A, "docs/plan.md": B },
    },
    writes: [],
    items: { d1: { state: "synced" }, d2: { state: "synced" } },
  },
  {
    name: "a newcomer that clashes with a record and with another newcomer is refused by the record, and the other goes (O1); the refusal names the lowest holder",
    input: {
      items: [live("d1", "docs/d1", { "docs/d1/p.md": A, "docs/d1/q.md": A }), live("d2", "docs/d1/P.md", { "docs/d1/P.md": B })],
      records: { d3: rec({ "docs/d1/Q.md": C }) },
      github: { "docs/d1/Q.md": C },
    },
    writes: [add("docs/d1/P.md", B, undefined, ["d2"])],
    items: { d1: { state: "refused", reason: "name-clash", detail: ["d2"] }, d2: { state: "synced" } },
  },
  {
    name: "the same, spelled so the record's clash sorts first (O2)",
    input: {
      items: [live("d1", "docs/d1", { "docs/d1/a.md": A, "docs/d1/z.md": A }), live("d2", "docs/d1/Z.md", { "docs/d1/Z.md": B })],
      records: { d3: rec({ "docs/d1/A.md": C }) },
      github: { "docs/d1/A.md": C },
    },
    writes: [add("docs/d1/Z.md", B, undefined, ["d2"])],
    items: { d1: { state: "refused", reason: "name-clash", detail: ["d2"] }, d2: { state: "synced" } },
  },
  {
    name: "a winner in a conflict, taken-on-github, keeps its claim as a held one does, so the newcomer it beat stays refused (O3)",
    input: { items: [live("d1", "docs", { "docs/p.md": A, "docs/q.md": A }), live("d2", "docs/P.md", { "docs/P.md": B })], records: {}, github: { "docs/q.md": C } },
    writes: [],
    items: { d1: { state: "conflict", reason: "taken-on-github", detail: ["docs/q.md"] }, d2: { state: "refused", reason: "name-clash", detail: ["d1"] } },
  },
  {
    name: "a newcomer that wants the place a document is leaving, and beats it to where it goes, is the one refused",
    input: {
      items: [live("d2", "docs/y.md", { "docs/y.md": B }), live("d1", "docs", { "docs/X.md": A, "docs/Y.md": A })],
      records: { d2: rec({ "docs/x.md": B }) },
      github: { "docs/x.md": B },
    },
    writes: [del("docs/x.md", ["d2"]), add("docs/y.md", B, "docs/x.md", ["d2"])],
    items: { d1: { state: "refused", reason: "name-clash", detail: ["d2"] }, d2: { state: "synced", paths: { "docs/y.md": B } } },
  },
  {
    name: "a document respelling its own path onto another's exact path is refused, and never overwrites it",
    input: {
      items: [live("d1", "docs/a.md", { "docs/a.md": C }), live("d2", "docs/a.md", { "docs/a.md": B })],
      records: { d1: rec({ "docs/A.md": A }), d2: rec({ "docs/a.md": B }) },
      github: { "docs/A.md": A, "docs/a.md": B },
    },
    writes: [],
    items: { d1: { state: "refused", reason: "name-clash", detail: ["d2"], path: "docs/A.md", paths: { "docs/A.md": A } }, d2: { state: "synced" } },
  },
  {
    name: "claims waiting on each other's losers are settled by the lowest id, and each refusal names a holder",
    input: {
      items: [
        live("d1", "docs", { "docs/X.md": A, "docs/V.md": A }),
        live("d2", "docs", { "docs/Y.md": B, "docs/U.md": B }),
        live("d3", "docs/y.md", { "docs/y.md": C }),
        live("d4", "docs/v.md", { "docs/v.md": D }),
      ],
      records: { d3: rec({ "docs/x.md": C }), d4: rec({ "docs/u.md": D }) },
      github: { "docs/x.md": C, "docs/u.md": D },
    },
    writes: [add("docs/V.md", A), add("docs/X.md", A), del("docs/x.md", ["d3"]), add("docs/y.md", C, "docs/x.md", ["d3"])],
    items: {
      d1: { state: "synced" },
      d2: { state: "refused", reason: "name-clash", detail: ["d3"] },
      d3: { state: "synced" },
      d4: { state: "refused", reason: "name-clash", detail: ["d1"] },
    },
  },
  {
    name: "a refusal whose winner ends refused itself names another holder, or is lifted",
    input: {
      items: [
        live("d1", "", { "S.md": A, "r.md": A }),
        live("d2", "", { "t.md": B, "R.md": A }),
        live("d3", "t.md", { "t.md": B }),
        live("d4", "T.md", { "T.md": B }),
        live("d8", "R.md", { "R.md": A }),
      ],
      records: { d1: rec({ "p.md": A }), d4: rec({ "s.md": A }) },
      github: { "p.md": A, "s.md": A },
    },
    writes: [add("R.md", A, undefined, ["d8"]), add("t.md", B, undefined, ["d3"])],
    items: {
      d1: { state: "refused", reason: "name-clash", detail: ["d4"] },
      d2: { state: "refused", reason: "name-clash", detail: ["d3"] },
      d3: { state: "synced" },
      d4: { state: "refused", reason: "name-clash", detail: ["d3"] },
      d8: { state: "synced" },
    },
  },
  {
    name: "respelling one's own file where a held record needs a directory is refused, so the tree never holds both",
    input: {
      items: [live("d2", "docs/a", { "docs/a/x.md": A }, { version: "v1" }), live("d3", "docs/a", { "docs/a": B })],
      records: { d2: rec({ "docs/a/x.md": A }), d3: rec({ "docs/A": B }) },
      github: { "docs/a/x.md": C, "docs/A": B },
    },
    writes: [],
    items: { d2: { state: "held", reason: "changed-on-github" }, d3: { state: "refused", reason: "name-clash", detail: ["d2"], path: "docs/A" } },
  },
  {
    name: "wanting the place a document leaves and beating it to where it goes is refused, naming the lowest document that ends holding a clashing path",
    input: {
      items: [live("d1", "r", { r: B }), live("d2", "", { s: B, p: A }), live("d3", "", { T: B, s: B }), live("d4", "T", { T: A })],
      records: { d4: rec({ s: A }) },
      github: { s: A },
    },
    writes: [add("T", A, undefined, ["d4"]), add("p", A, undefined, ["d2"]), add("r", B), add("s", B, undefined, ["d2", "d4"])],
    items: { d1: { state: "synced" }, d2: { state: "synced" }, d3: { state: "refused", reason: "name-clash", detail: ["d2"] }, d4: { state: "synced" } },
  },
  {
    name: "a chain of documents each moving into the place the next leaves refuses only the newcomer, the same way every pass",
    input: {
      items: [live("d1", "R", { R: B }), live("d2", "r", { r: A }), live("d3", "T", { T: B })],
      records: { d2: rec({ t: A }), d3: rec({ r: A }) },
      github: { t: A, r: A },
    },
    writes: [add("T", B, undefined, ["d3"]), del("t", ["d2"])],
    items: { d1: { state: "refused", reason: "name-clash", detail: ["d2"] }, d2: { state: "synced", paths: { r: A } }, d3: { state: "synced", paths: { T: B } } },
  },
  {
    name: "the same chain with a fourth document beside it settles the same way every pass",
    input: {
      items: [live("d1", "", { R: B, P: A }), live("d2", "r", { r: A }), live("d3", "T", { T: B }), live("d4", "", { s: A, p: B, Q: B })],
      records: { d2: rec({ t: A }), d3: rec({ r: A }) },
      github: { t: A, r: A },
    },
    writes: [add("Q", B, undefined, ["d4"]), add("T", B, undefined, ["d3"]), add("p", B, undefined, ["d4"]), add("s", A, undefined, ["d4"]), del("t", ["d2"])],
    items: { d1: { state: "refused", reason: "name-clash", detail: ["d2"] }, d2: { state: "synced" }, d3: { state: "synced" }, d4: { state: "synced" } },
  },
  {
    name: "a clash settled through another's record puts all three in one commit group (g1)",
    input: {
      items: [live("d1", "", { "A/x": B, "D/e/f": A }), live("d2", "b/z", { "b/z": B }), live("d3", "", { "b/y": B, "d/e/f": B })],
      records: { d2: rec({ "A/x": A }), d3: rec({ "b/z": B }) },
      github: { "A/x": A, "b/z": B },
    },
    writes: [del("A/x", ["d2"]), add("b/y", B, undefined, ["d3"]), add("d/e/f", B, undefined, ["d3"])],
    items: { d1: { state: "refused", reason: "name-clash", detail: ["d3"] }, d2: { state: "synced", paths: { "b/z": B } }, d3: { state: "synced" } },
  },
  {
    name: "a document whose id is empty, wanting the place another is leaving, is settled like any other",
    input: {
      items: [live("d2", "docs/y.md", { "docs/y.md": B }), live("", "docs/X.md", { "docs/X.md": A })],
      records: { d2: rec({ "docs/x.md": B }) },
      github: { "docs/x.md": B },
    },
    writes: [add("docs/X.md", A, undefined, [""]), del("docs/x.md", ["d2"]), add("docs/y.md", B, "docs/x.md", ["d2"])],
    items: { "": { state: "synced", paths: { "docs/X.md": A } }, d2: { state: "synced", paths: { "docs/y.md": B } } },
  },
  {
    name: "a document whose id is empty is settled like any other, chains of given-up records included",
    input: {
      items: [live("", "docs/y.md", { "docs/y.md": B }), live("d1", "docs/X.md", { "docs/X.md": A })],
      records: { "": rec({ "docs/x.md": B }) },
      github: { "docs/x.md": B },
    },
    writes: [add("docs/X.md", A), del("docs/x.md", [""]), add("docs/y.md", B, "docs/x.md", [""])],
    items: { "": { state: "synced", paths: { "docs/y.md": B } }, d1: { state: "synced", paths: { "docs/X.md": A } } },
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
      add("docs/new/deck/app.css", C, "docs/old/deck/app.css", ["d2"]),
      add("docs/new/deck/index.html", B, "docs/old/deck/index.html", ["d2"]),
      add("docs/new/plan.md", A, "docs/old/plan.md"),
      del("docs/old/deck/app.css", ["d2"]),
      del("docs/old/deck/index.html", ["d2"]),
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
    name: "a file renamed inside a directory document is a move",
    input: {
      items: [live("d1", "docs/deck", { "docs/deck/index.html": A, "docs/deck/brand.png": X })],
      records: { d1: rec({ "docs/deck/index.html": A, "docs/deck/logo.png": X }) },
      github: { "docs/deck/index.html": A, "docs/deck/logo.png": X },
    },
    writes: [add("docs/deck/brand.png", X, "docs/deck/logo.png"), del("docs/deck/logo.png")],
    items: { d1: { state: "synced" } },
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
    items: { d1: { state: "held", reason: "taken-on-github", detail: ["docs/b/plan.md"], path: "docs/a/plan.md", paths: { "docs/a/plan.md": A } } },
  },
  {
    name: "a partial item that moves deletes its old paths, the left-out file's included",
    input: {
      items: [live("d1", "new/talk", { "new/talk/index.md": A }, { partial: { reason: "too-large", files: ["new/talk/film.mp4"] } })],
      records: { d1: rec({ "old/talk/index.md": A, "old/talk/film.mp4": B }) },
      github: { "old/talk/index.md": A, "old/talk/film.mp4": B },
    },
    writes: [add("new/talk/index.md", A, "old/talk/index.md"), del("old/talk/film.mp4"), del("old/talk/index.md")],
    items: { d1: { state: "partial", reason: "too-large", paths: { "new/talk/index.md": A } } },
  },
  {
    name: "a left-out file the new layout clashes with in case is deleted, so the clone holds one name",
    input: {
      items: [live("d1", "docs/talk", { "docs/talk/index.md": A, "docs/talk/img/A.png": C }, { partial: { reason: "name", files: ["docs/talk/img/a.png"] } })],
      records: { d1: rec({ "docs/talk/index.md": A, "docs/talk/img/a.png": B }) },
      github: { "docs/talk/index.md": A, "docs/talk/img/a.png": B },
    },
    writes: [add("docs/talk/img/A.png", C), del("docs/talk/img/a.png")],
    items: { d1: { state: "partial", reason: "name", paths: { "docs/talk/index.md": A, "docs/talk/img/A.png": C } } },
  },
  {
    name: "a left-out file where the new layout needs a directory is deleted",
    input: {
      items: [live("d1", "docs/b", { "docs/b/z.md": A }, { partial: { reason: "too-large", files: ["docs/b"] } })],
      records: { d1: rec({ "docs/b": B }) },
      github: { "docs/b": B },
    },
    writes: [del("docs/b"), add("docs/b/z.md", A, "docs/b")],
    items: { d1: { state: "partial", reason: "too-large", paths: { "docs/b/z.md": A } } },
  },
];

// ── Several documents in one pass (Review Focus 2 and 4) ────────────────

const passes = [
  {
    name: "Review Focus 2: a file changed on GitHub during the pass is a conflict, never overwritten, and the others still go",
    input: {
      items: [
        live("d1", "docs/plan.md", { "docs/plan.md": B }),
        live("d2", "docs/notes.md", { "docs/notes.md": D }),
        live("d3", "docs/new.md", { "docs/new.md": X }),
      ],
      records: { d1: rec({ "docs/plan.md": A }), d2: rec({ "docs/notes.md": C }) },
      github: { "docs/plan.md": X, "docs/notes.md": C },
    },
    writes: [add("docs/new.md", X, undefined, ["d3"]), add("docs/notes.md", D, undefined, ["d2"])],
    items: {
      d1: { state: "conflict", reason: "changed-on-github", paths: { "docs/plan.md": A } },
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
    writes: [add("docs/plan.md", D, undefined, ["d3"]), add("docs/talk/index.md", C, undefined, ["d2"])],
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
          { state: second.items[docId].state, reason: second.items[docId].reason, detail: second.items[docId].detail, paths: second.items[docId].paths },
          { state: item.state, reason: item.reason, detail: item.detail, paths: item.paths },
          `${docId} stands as it did, naming the same`,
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
  assert.deepEqual(one[0], { root: "R1", docId: "h0", state: "conflict", reason: "changed-on-github", path: "docs/p00.md" });
  assert.equal(one[49].path, "docs/p49.md");
  assert.deepEqual(
    plan.attention.filter((a) => a.root === "R2"),
    [
      { root: "R2", docId: "p1", state: "partial", reason: "too-large", path: "two/a" },
      { root: "R2", docId: "r1", state: "refused", reason: "credential", path: "two/x.md" },
    ],
  );
  assert.equal(plan.items.h59.state, "conflict", "an item past the cap still has its state");
});

// ── A hold ingest gives ─────────────────────────────────────────────────

test("a hold names GitHub's place whatever its reason when its record keeps one, and a hold whose record keeps none says nothing of where GitHub has it", () => {
  // An editing hold, GitHub's copy where the record has it: nothing says where GitHub has it, so the status says nothing.
  const editing = planOutbound({ items: [live("d1", "docs/plan.md", { "docs/plan.md": B }, { hold: { reason: "editing", detail: ["docs/plan.md"] } })], records: { d1: rec({ "docs/plan.md": A }) }, github: { "docs/plan.md": A } });
  assert.deepEqual([editing.items.d1.state, editing.items.d1.reason], ["held", "editing"]);
  assert.equal(Object.hasOwn(editing.items.d1, "there"), false, "no there for a hold whose record keeps no place of GitHub's");
  // The same hold, its record keeping the place GitHub moved it to: that place, and its file there, whatever held it.
  for (const reason of ["editing", "expired", "no-access", "folder-paused", "move-refused-on-github"]) {
    const plan = planOutbound({
      items: [live("d1", "docs/plan.md", { "docs/plan.md": B }, { hold: { reason, detail: ["docs/x/plan.md"] }, moved: "docs/x/plan.md", movedTo: ["docs/x/plan.md"] })],
      records: { d1: rec({ "docs/plan.md": A }) },
      github: { "docs/x/plan.md": A },
    });
    assert.deepEqual([plan.items.d1.state, plan.items.d1.reason, plan.items.d1.there], ["held", reason, ["docs/x/plan.md"]], reason);
    assert.deepEqual(plan.writes, [], `${reason}: a hold writes nothing`);
  }
  // A directory document: the directory GitHub moved it to and its files there, so the app can find the directory.
  const dir = planOutbound({
    items: [live("d1", "docs/deck", { "docs/deck/index.md": B, "docs/deck/a.png": C }, { hold: { reason: "expired", detail: ["docs/x/deck"] }, moved: "docs/x/deck", movedTo: ["docs/x/deck/a.png", "docs/x/deck/index.md"] })],
    records: { d1: rec({ "docs/deck/index.md": A, "docs/deck/a.png": C }) },
    github: { "docs/x/deck/index.md": A, "docs/x/deck/a.png": C },
  });
  assert.deepEqual(dir.items.d1.there, ["docs/x/deck", "docs/x/deck/a.png", "docs/x/deck/index.md"]);
});

test("outbound keeps a hold it is given", () => {
  const hold = { reason: "editing", detail: ["docs/plan.md"] };
  // GitHub changed the file, which on its own holds it changed-on-github; the hold it is given says why ingest couldn't take it.
  check({
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": A }, { hold })], records: { d1: rec({ "docs/plan.md": A }) }, github: { "docs/plan.md": B } },
    writes: [],
    items: { d1: { state: "held", reason: "editing", detail: ["docs/plan.md"], path: "docs/plan.md", paths: { "docs/plan.md": A }, version: "v1" } },
  });
  // Even with nothing to wait for on GitHub's side, a held item writes nothing and keeps its record.
  const plan = check({
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": C }, { hold: { reason: "moved-on-github", detail: ["docs/x/plan.md"] } })], records: { d1: rec({ "docs/plan.md": A }) }, github: { "docs/plan.md": A } },
    writes: [],
    items: { d1: { state: "held", reason: "moved-on-github", detail: ["docs/x/plan.md"], paths: { "docs/plan.md": A }, version: "v1" } },
  });
  assert.deepEqual(plan.attention, [{ root: "R", docId: "d1", state: "held", reason: "moved-on-github", path: "docs/plan.md" }]);
  // A refusal for the document's own reasons comes first.
  check({
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": C }, { hold, refuse: { reason: "credential", detail: "docs/plan.md" } })], records: { d1: rec({ "docs/plan.md": A }) }, github: { "docs/plan.md": A } },
    writes: [],
    items: { d1: { state: "refused", reason: "credential", detail: ["docs/plan.md"] } },
  });
  // A name clash comes after: d2, held, would lose docs/b.md to d1's record in another case, but stays held, and d1 is untouched.
  check({
    input: {
      items: [live("d1", "docs/B.md", { "docs/B.md": A }), live("d2", "docs/b.md", { "docs/b.md": C }, { hold: { reason: "page-gone-on-github", detail: ["docs/old/index.md"] } })],
      records: { d1: rec({ "docs/B.md": A }) },
      github: { "docs/B.md": A },
    },
    writes: [],
    items: { d1: { state: "synced" }, d2: { state: "held", reason: "page-gone-on-github", detail: ["docs/old/index.md"], paths: {}, version: null } },
  });
});

// ── Conflicts: which holds a pull request carries instead (call 2) ────────

test("changed on both sides, live and allowed, plans conflict, not held: nothing written, its record kept, and what its pull request carries", () => {
  const plan = check({
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": B })], records: { d1: rec({ "docs/plan.md": A }) }, github: { "docs/plan.md": C } },
    writes: [],
    items: { d1: { state: "conflict", reason: "changed-on-github", detail: ["docs/plan.md"], path: "docs/plan.md", paths: { "docs/plan.md": A }, version: "v1", pull: { kind: "changed", files: { "docs/plan.md": B }, drop: [] } } },
  });
  assert.deepEqual(plan.attention, [{ root: "R", docId: "d1", state: "conflict", reason: "changed-on-github", path: "docs/plan.md" }], "it needs attention as a hold does");
  // Bikeshed's new version is a change against GitHub's addition or rename too, when ingest says so (`pullable`).
  check({
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": B }, { hold: { reason: "changed-on-github", detail: ["docs/x.md"], pullable: true } })], records: { d1: rec({ "docs/plan.md": A }) }, github: { "docs/plan.md": A } },
    writes: [],
    items: { d1: { state: "conflict", reason: "changed-on-github", detail: ["docs/x.md"] } },
  });
});

test("a draft against GitHub's edit plans conflict, and so does one against GitHub's addition that ingest marks pullable", () => {
  check({
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": A }, { version: "v1", draft: true })], records: { d1: rec({ "docs/plan.md": A }) }, github: { "docs/plan.md": C } },
    writes: [],
    items: { d1: { state: "conflict", reason: "changed-on-github", detail: ["docs/plan.md"], pull: { kind: "changed", files: { "docs/plan.md": A }, drop: [] } } },
  });
  check({
    input: {
      items: [live("d1", "docs/plan", { "docs/plan/index.md": A }, { version: "v1", draft: true, hold: { reason: "changed-on-github", detail: ["docs/plan/new.md"], pullable: true } })],
      records: { d1: rec({ "docs/plan/index.md": A }) },
      github: { "docs/plan/index.md": A, "docs/plan/new.md": C },
    },
    writes: [],
    items: { d1: { state: "conflict", reason: "changed-on-github", detail: ["docs/plan/new.md"] } },
  });
});

test("a document GitHub removed whole, none of its files or its page left there, stays held changed-on-github whatever Bikeshed changed (ruling 5a-R19)", () => {
  const held = (input) => check({ input, writes: [], items: { d1: { state: "held", reason: "changed-on-github" } } });
  // A new version, and a draft, against GitHub removing a one-file document.
  held({ items: [live("d1", "docs/plan.md", { "docs/plan.md": B })], records: { d1: rec({ "docs/plan.md": A }) }, github: {} });
  held({ items: [live("d1", "docs/plan.md", { "docs/plan.md": A }, { version: "v1", draft: true })], records: { d1: rec({ "docs/plan.md": A }) }, github: {} });
  // A directory none of whose files are left, whatever else GitHub put in its place.
  held({
    items: [live("d1", "docs/plan", { "docs/plan/index.md": B, "docs/plan/a.png": C })],
    records: { d1: rec({ "docs/plan/index.md": A, "docs/plan/a.png": C }) },
    github: { "docs/plan/notes.txt": X },
  });
  // A loose page whose page is gone, though a file it writes is still there.
  held({
    items: [live("d1", "docs/beta.md", { "docs/beta.md": B, "docs/img/map.png": C }, { keeps: ["docs/img/map.png"] })],
    records: { d1: { paths: { "docs/beta.md": A, "docs/img/map.png": C }, version: "v1", page: "docs/beta.md" } },
    github: { "docs/img/map.png": C },
  });
});

test("a directory document that lost some of its files but keeps its place is a conflict, its pull request putting them back (ruling 5a-R19)", () => {
  check({
    input: {
      items: [live("d1", "docs/plan", { "docs/plan/index.md": B, "docs/plan/a.png": C })],
      records: { d1: rec({ "docs/plan/index.md": A, "docs/plan/a.png": C }) },
      github: { "docs/plan/index.md": A },
    },
    writes: [],
    items: { d1: { state: "conflict", reason: "changed-on-github", detail: ["docs/plan/a.png"], pull: { kind: "changed", files: { "docs/plan/a.png": C, "docs/plan/index.md": B }, drop: [] } } },
  });
});

test("GitHub's file at exactly the path a never-sent document takes plans conflict taken, its pull request at that path", () => {
  check({
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": A })], records: {}, github: { "docs/plan.md": C } },
    writes: [],
    items: { d1: { state: "conflict", reason: "taken-on-github", detail: ["docs/plan.md"], paths: {}, version: null, pull: { kind: "taken", files: { "docs/plan.md": A }, drop: [] } } },
  });
  // A page and the picture it shows, never sent, GitHub holding both: the same, its page among them.
  check({
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": A, "docs/img/x.png": B })], records: {}, github: { "docs/plan.md": C, "docs/img/x.png": C } },
    writes: [],
    items: { d1: { state: "conflict", reason: "taken-on-github", detail: ["docs/img/x.png", "docs/plan.md"] } },
  });
  // A directory document never sent, GitHub holding one of exactly its files: the same.
  check({
    input: { items: [live("d1", "docs/plan", { "docs/plan/index.md": A, "docs/plan/a.png": B })], records: {}, github: { "docs/plan/index.md": C } },
    writes: [],
    items: { d1: { state: "conflict", reason: "taken-on-github", detail: ["docs/plan/index.md"] } },
  });
});

test("in the Trash, over 100 MB, a shared copy, a letter-case clash, a move on both sides, or a remembered refusal stays held changed-on-github or taken-on-github", () => {
  const changed = { records: { d1: rec({ "docs/plan.md": A }) }, github: { "docs/plan.md": C } };
  const held = (item, input = changed, reason = "changed-on-github") =>
    check({ input: { items: [item], ...input }, writes: [], items: { d1: { state: "held", reason } } });
  held(gone("d1"));
  held(live("d1", "docs/plan", { "docs/plan/index.md": B }, { partial: { reason: "too-large", files: ["docs/plan/film.mp4"] } }), {
    records: { d1: rec({ "docs/plan/index.md": A }) },
    github: { "docs/plan/index.md": C },
  });
  // A loose page's copy GitHub changed holds it without `pullable`: one writer, the page that writes it (4b call 7).
  held(live("d1", "docs/plan.md", { "docs/plan.md": B }, { hold: { reason: "changed-on-github", detail: ["docs/img/map.png"] } }), { records: { d1: rec({ "docs/plan.md": A }) }, github: { "docs/plan.md": A } });
  held(live("d1", "docs/plan.md", { "docs/plan.md": A }), { records: {}, github: { "docs/Plan.md": C } }, "taken-on-github");
  held(live("d1", "docs/plan.md", { "docs/plan.md": A }), { records: {}, github: { "docs/plan.md/x.png": C } }, "taken-on-github");
  held(live("d1", "docs/plan.md", { "docs/plan.md": A }, { noPull: true }), { records: {}, github: { "docs/plan.md": C } }, "taken-on-github");
  // A page never sent whose own path is free, GitHub holding only a picture it would write: a close couldn't make GitHub's copy the
  // document's, GitHub having no page of it, so a pull request would be let go of and opened again at every close. It waits.
  held(live("d1", "docs/plan.md", { "docs/plan.md": A, "docs/img/x.png": B }), { records: {}, github: { "docs/img/x.png": C } }, "taken-on-github");
  held(live("d1", "docs/plan.md", { "docs/plan.md": B }, { noPull: true }));
  // Moved on both sides: Bikeshed's place against GitHub's (ruling R87).
  held(live("d1", "docs/b/plan.md", { "docs/b/plan.md": B }, { movedTo: ["docs/c/plan.md"] }), { records: { d1: rec({ "docs/a/plan.md": A }) }, github: { "docs/c/plan.md": A } });
  // Sent before, now taking a path GitHub filled: held, as only a document never sent opens one.
  held(live("d1", "docs/b/plan.md", { "docs/b/plan.md": A }), { records: { d1: rec({ "docs/a/plan.md": A }) }, github: { "docs/a/plan.md": A, "docs/b/plan.md": C } }, "taken-on-github");
  // Ingest's own hold that a pull request may carry, for a document Bikeshed hasn't changed, waits.
  held(live("d1", "docs/plan.md", { "docs/plan.md": A }, { version: "v1", hold: { reason: "changed-on-github", pullable: true } }), changed);
  // And one moved on both sides, Bikeshed's place against the one GitHub moved it to: a move is no change a pull request carries, and
  // carried at Bikeshed's place, merging it would leave the document on GitHub twice (ruling R87).
  held(live("d1", "docs/b/plan.md", { "docs/b/plan.md": B }, { hold: { reason: "changed-on-github", pullable: true }, movedTo: ["docs/c/plan.md"] }), { records: { d1: rec({ "docs/a/plan.md": A }) }, github: { "docs/c/plan.md": C } });
});

test("one a pull request carries already stands conflict whatever else, never sent, until a refusal, a withholding or leaving comes first", () => {
  // GitHub agrees with its record, and Bikeshed's version would go: it stays in its pull request.
  check({
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": B }, { pr: "changed" })], records: { d1: rec({ "docs/plan.md": A }) }, github: { "docs/plan.md": A } },
    writes: [],
    items: { d1: { state: "conflict", reason: "changed-on-github", paths: { "docs/plan.md": A } } },
  });
  check({
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": B }, { pr: "taken", hold: { reason: "editing" } })], records: { d1: rec({}) }, github: { "docs/plan.md": C } },
    writes: [],
    items: { d1: { state: "conflict", reason: "taken-on-github" } },
  });
  check({
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": B }, { pr: "changed", refuse: { reason: "credential", detail: "docs/plan.md" } })], records: { d1: rec({ "docs/plan.md": A }) }, github: { "docs/plan.md": A } },
    writes: [],
    items: { d1: { state: "refused", reason: "credential" } },
  });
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
  assert.deepEqual(plan.writes, [add("__proto__", A), add("constructor", A, undefined, ["d2"])]);
  assert.deepEqual(Object.entries(plan.items.d1.paths), [["__proto__", A]]);
});

// ── Commits that carry whole groups ─────────────────────────────────────

/** Lands each group alone, planning again after each: what is left is the other groups' writes, and nobody's state moved. */
function checkGroups(input) {
  const plan = planOutbound(input);
  const groups = commitGroups(plan);
  const ids = groups.flat();
  assert.deepEqual([...ids].sort(), [...new Set([...Object.keys(plan.items), ...plan.writes.flatMap((w) => w.owners)])].sort(), "every item in one group");
  const standing = (p) => Object.fromEntries(Object.entries(p.items).map(([id, it]) => [id, [it.state, it.reason, it.detail]]));
  for (const group of groups) {
    const only = new Set(group);
    const next = planOutbound(applied(input, plan, only));
    assert.deepEqual(next.writes, plan.writes.filter((w) => !w.owners.every((o) => only.has(o))), `only the other groups' writes remain after ${group}`);
    assert.deepEqual(standing(next), standing(plan), `no state moved after ${group}`);
  }
  let state = input;
  let current = plan;
  for (const group of groups) {
    state = applied(state, current, new Set(group));
    current = planOutbound(state);
  }
  assert.deepEqual(current.writes, [], "every group landed, one commit each, writes nothing more");
}

for (const [group, table] of Object.entries(groups)) {
  for (const row of table) test(`groups: ${group}: ${row.name}`, () => checkGroups(row.input));
}

test("commitGroups keeps a giver and a taker together, and a file going where a directory was with the one leaving it", () => {
  const handOver = planOutbound(reasons.find((r) => r.name.startsWith("a path one document gives up")).input);
  assert.deepEqual(commitGroups(handOver), [["d1", "d2"]]);
  const fileToDirectory = planOutbound({
    items: [live("d2", "docs/plan.md", { "docs/plan.md": A }), live("d1", "docs/plan", { "docs/plan/index.md": B, "docs/plan/x.png": C })],
    records: { d2: rec({ "docs/plan": A }) },
    github: { "docs/plan": A },
  });
  assert.equal(fileToDirectory.writes.length, 4);
  assert.deepEqual(commitGroups(fileToDirectory), [["d1", "d2"]]);
  const caseMove = planOutbound({
    items: [live("d2", "docs/b.md", { "docs/b.md": A }), live("d1", "docs/A.md", { "docs/A.md": B })],
    records: { d2: rec({ "docs/a.md": A }) },
    github: { "docs/a.md": A },
  });
  assert.deepEqual(caseMove.writes.map((w) => [w.repoPath, w.gitSha === null]), [["docs/A.md", false], ["docs/a.md", true], ["docs/b.md", false]]);
  assert.deepEqual(commitGroups(caseMove), [["d1", "d2"]]);
  const oldFiles = {};
  const newFiles = {};
  for (let f = 0; f < 4; f++) [oldFiles[`docs/deck/f${f}.png`], newFiles[`docs/deck/f${f}.png`]] = [A, B];
  const fourFiles = planOutbound({ items: [live("d1", "docs/deck", newFiles)], records: { d1: rec(oldFiles) }, github: { ...oldFiles } });
  assert.equal(fourFiles.writes.length, 4);
  assert.deepEqual(commitGroups(fourFiles), [["d1"]], "one item's writes are never split");
  const throughRecord = planOutbound(reasons.find((r) => r.name.endsWith("(g1)")).input);
  assert.deepEqual(commitGroups(throughRecord), [["d1", "d2", "d3"]], "joined by what they touch, though only two of them write one path");
  const independent = planOutbound(passes[0].input);
  assert.deepEqual(commitGroups(independent), [["d1"], ["d2"], ["d3"]], "a held item writing nothing is a group of its own");
});

// ── Properties over generated plans ─────────────────────────────────────

/** A 32-bit generator (mulberry32): integer arithmetic throughout, so every seed has its own long sequence. */
function prng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A seeded generator of small, tangled inputs: case pairs, files where directories are, orphans, refusals, partials, empty layouts. */
function generated(seed, count) {
  const rnd = prng(seed);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const UNIVERSE = ["a", "A", "a/x", "a/X", "A/x", "a/x/y", "b", "b/y", "B/y", "b/z", "c", "c/q", "d/e/f", "D/e/f", "d/e"];
  const SHAS = [A, B, C];
  const key = (p) => p.split("/").map((x) => x.toLowerCase()).join("/");
  const validTree = (paths) => paths.every((p) => !paths.some((q) => q !== p && q.startsWith(p + "/")));
  const validLayout = (paths) => {
    const keys = paths.map(key);
    return new Set(keys).size === keys.length && keys.every((k) => !keys.some((j) => j !== k && j.startsWith(k + "/")));
  };
  const someTree = (n, valid) => {
    for (let t = 0; t < 50; t++) {
      const set = [...new Set(Array.from({ length: n }, () => pick(UNIVERSE)))];
      if (valid(set)) return set;
    }
    return [];
  };
  const cases = [];
  while (cases.length < count) {
    const docs = ["d1", "d2", "d3", "d4"].slice(0, 2 + Math.floor(rnd() * 3));
    const records = {};
    const github = {};
    for (const p of someTree(1 + Math.floor(rnd() * 6), validTree)) {
      const owner = pick([...docs, "none", "none"]);
      const sha = pick(SHAS);
      if (owner !== "none") (records[owner] ??= { paths: {}, version: "v1" }).paths[p] = sha;
      const m = rnd();
      if (m >= 0.15) github[p] = m < 0.3 ? pick(SHAS) : sha;
    }
    if (rnd() < 0.3) {
      const next = { ...github, [pick(UNIVERSE)]: pick(SHAS) };
      if (validTree(Object.keys(next))) Object.assign(github, next);
    }
    const items = [];
    for (const docId of docs) {
      if ((rnd() < 0.15 && records[docId]) || (!records[docId] && rnd() < 0.3)) continue;
      const state = rnd() < 0.2 ? "gone" : "live";
      const item = { docId, root: pick(["R1", "R2"]), state, version: "v2" };
      if (state === "live") {
        const own = records[docId] ? Object.keys(records[docId].paths) : [];
        let paths = rnd() < 0.4 && own.length ? own.filter(() => rnd() < 0.8) : someTree(1 + Math.floor(rnd() * 3), validLayout);
        if (!validLayout(paths)) paths = [];
        if (rnd() < 0.05) paths = [];
        item.layout = { paths: paths.map((p) => ({ repoPath: p, gitSha: rnd() < 0.5 && records[docId]?.paths[p] ? records[docId].paths[p] : pick(SHAS) })) };
        if (rnd() < 0.1) item.refuse = { reason: "credential" };
        else if (rnd() < 0.15 && paths.length > 1) {
          const big = pick(paths);
          item.layout.paths = item.layout.paths.filter((f) => f.repoPath !== big);
          item.partial = { reason: "too-large", files: [big] };
        } else if (rnd() < 0.15 && own.some((p) => !paths.includes(p))) {
          item.partial = { reason: "too-large", files: [pick(own.filter((p) => !paths.includes(p)))] };
        }
      } else if (rnd() < 0.1) item.refuse = { reason: "credential" };
      items.push(item);
    }
    cases.push({ items, records, github });
  }
  return cases;
}

/** Denser still: up to eight documents fighting over ten names in two cases, which reaches the last resorts of settling. */
function dense(seed, count) {
  const rnd = prng(seed);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const NAMES = ["p", "P", "q", "Q", "r", "R", "s", "S", "t", "T"];
  const cases = [];
  while (cases.length < count) {
    const docs = Array.from({ length: 4 + Math.floor(rnd() * 5) }, (_, i) => `d${i + 1}`);
    const records = {};
    const github = {};
    const items = [];
    for (const docId of docs) {
      const p = pick(NAMES);
      if (rnd() < 0.5 && !Object.keys(github).some((g) => g.toLowerCase() === p.toLowerCase())) {
        records[docId] = { paths: { [p]: A }, version: "v1" };
        github[p] = A;
      }
      const want = [...new Set(Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => pick(NAMES)))].filter((n, i, all) => all.findIndex((m) => m.toLowerCase() === n.toLowerCase()) === i);
      items.push({ docId, root: "R", state: rnd() < 0.1 ? "gone" : "live", version: "v2", layout: { paths: want.map((n) => ({ repoPath: n, gitSha: pick([A, B]) })) } });
    }
    cases.push({ items: items.map((it) => (it.state === "gone" ? { docId: it.docId, root: it.root, state: "gone" } : it)), records, github });
  }
  return cases;
}

const GENERATED = generated(20261202, 1500);
const DENSE = dense(20261203, 1500);
const CASES = [...GENERATED, ...DENSE];

test("the generators make distinct inputs, at least 95 in 100, so a property never runs over a few cases many times", () => {
  for (const [name, cases] of [["generated", GENERATED], ["dense", DENSE]]) {
    const distinct = new Set(cases.map((c) => JSON.stringify(c))).size;
    assert.ok(distinct >= 0.95 * cases.length, `${name}: ${distinct} distinct of ${cases.length}`);
  }
});
const keyOf = (p) => p.split("/").map((x) => x.normalize("NFC").toLowerCase()).join("/");
const clash = (a, b) => keyOf(a) === keyOf(b) || keyOf(a).startsWith(keyOf(b) + "/") || keyOf(b).startsWith(keyOf(a) + "/");

/** Where an item goes, as the plan reads its input: what it sends and the recorded files it leaves out. */
function targetOf(input, docId) {
  const item = input.items.find((it) => it.docId === docId);
  const recorded = input.records[docId]?.paths ?? {};
  const sends = item?.state === "live" ? item.layout.paths.map((f) => f.repoPath) : [];
  return [...sends, ...(item?.partial?.files ?? []).filter((p) => p in recorded && !sends.some((q) => clash(p, q)))];
}

/** Every name-clash refusal names an item that holds, at the end, a path clashing with where the refused one would go. */
function checkNamed(input, plan) {
  const holds = (docId, p) => Object.prototype.hasOwnProperty.call(input.records[docId]?.paths ?? {}, p);
  for (const [docId, it] of Object.entries(plan.items)) {
    if (it.reason !== "name-clash") continue;
    const winner = it.detail[0];
    const final = plan.items[winner];
    const holding = final ? Object.keys(final.paths) : Object.keys(input.records[winner].paths);
    // A held item, or one in a conflict, keeps its claim on where it goes as well as its record.
    if (final?.state === "held" || final?.state === "conflict") holding.push(...targetOf(input, winner));
    const found = targetOf(input, docId).some((t) => holding.some((h) => clash(t, h) && !(t !== h && holds(docId, t) && holds(winner, h))));
    assert.ok(found, `${docId} names ${winner}, which holds nothing it clashes with`);
  }
}

/** A plan's substance, with every path renamed by `map`; the pairing of moves between files nobody can tell apart follows path order, so it is left out. */
function substance(plan, map = (p) => p) {
  const byPath = (a, b) => (a.repoPath < b.repoPath ? -1 : a.repoPath > b.repoPath ? 1 : 0);
  // A clash names a document, and a refusal from the input carries its own words: neither is a path.
  const names = (it) => (["name-clash", "credential", "folder-name"].includes(it.reason) ? it.detail : it.detail?.map(map).sort());
  return {
    writes: plan.writes.map((w) => ({ repoPath: map(w.repoPath), gitSha: w.gitSha, owners: w.owners })).sort(byPath),
    items: Object.fromEntries(
      Object.entries(plan.items)
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([id, it]) => [id, { state: it.state, reason: it.reason, detail: names(it), path: map(it.path), paths: Object.entries(it.paths).map(([p, sha]) => [map(p), sha]).sort(), version: it.version }]),
    ),
    attention: plan.attention.map((a) => ({ ...a, path: map(a.path) })).sort((a, b) => (a.docId < b.docId ? -1 : 1)),
    orphans: plan.orphans,
  };
}

/** Respells every path: each letter becomes another, case kept, so names that clash still clash and every sort order changes. */
const respell = (p) => p.replace(/[a-z]/gi, (c) => {
  const swapped = String.fromCharCode(219 - c.toLowerCase().charCodeAt(0));
  return c === c.toLowerCase() ? swapped : swapped.toUpperCase();
});
function respelled(input) {
  const paths = (o) => Object.fromEntries(Object.entries(o).map(([p, sha]) => [respell(p), sha]));
  return {
    items: input.items.map((it) => ({
      ...it,
      ...(it.path !== undefined ? { path: respell(it.path) } : {}),
      ...(it.layout ? { layout: { paths: it.layout.paths.map((f) => ({ ...f, repoPath: respell(f.repoPath) })) } } : {}),
      ...(it.partial ? { partial: { ...it.partial, files: it.partial.files.map(respell) } } : {}),
    })),
    records: Object.fromEntries(Object.entries(input.records).map(([id, r]) => [id, { ...r, paths: paths(r.paths) }])),
    github: paths(input.github),
  };
}

const shuffled = (list, seed) => {
  const out = [...list];
  const rnd = prng(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};
const allInputs = () => [...Object.values(groups).flatMap((table) => table.map((row) => row.input)), ...CASES];

test("(a) the plan is the same however its paths are spelled, and whatever order its input lists them in", () => {
  allInputs().forEach((input, n) => {
    const plan = planOutbound(input);
    assert.deepEqual(substance(planOutbound(respelled(input))), substance(plan, respell), `respelled case ${n}`);
    const reordered = {
      items: shuffled(input.items, n + 1),
      records: Object.fromEntries(shuffled(Object.entries(input.records), n + 2)),
      github: Object.fromEntries(shuffled(Object.entries(input.github), n + 3)),
    };
    assert.deepEqual(substance(planOutbound(reordered)), substance(plan), `reordered case ${n}`);
  });
});

test("(b) every name-clash refusal names an item holding a clashing path in the final plan", () => {
  for (const input of allInputs()) checkNamed(input, planOutbound(input));
});

test("generated plans converge, also landed one group at a time", () => {
  for (const input of CASES) {
    const plan = planOutbound(input);
    const second = planOutbound(applied(input, plan));
    assert.deepEqual(second.writes, [], "the second plan writes nothing");
    for (const [docId, it] of Object.entries(plan.items)) {
      const again = second.items[docId];
      assert.deepEqual([again.state, again.reason, again.detail, again.paths], [it.state, it.reason, it.detail, it.paths], `${docId} stands as it did, naming the same`);
    }
    checkGroups(input);
  }
});

test("generated plans never overwrite or delete what no agreeing record names, and never add a name that clashes", () => {
  for (const input of CASES) {
    const plan = planOutbound(input);
    const after = applied(input, plan).github;
    const agreeing = (p, sha) => Object.values(input.records).some((r) => Object.prototype.hasOwnProperty.call(r.paths, p) && r.paths[p] === sha);
    for (const w of plan.writes) {
      const there = input.github[w.repoPath];
      if (there !== undefined) assert.ok(agreeing(w.repoPath, there), `${w.repoPath} replaced without a record that agrees with GitHub`);
      if (w.gitSha === null) assert.ok(there !== undefined, `${w.repoPath} deleted though absent`);
      if (w.gitSha !== null && there === undefined) {
        const respelling = w.owners.some((o) => Object.keys(input.records[o]?.paths ?? {}).some((r) => keyOf(r) === keyOf(w.repoPath)));
        for (const q of Object.keys(after)) {
          if (q === w.repoPath || !clash(q, w.repoPath)) continue;
          assert.ok(respelling && q in input.github, `${w.repoPath} added beside ${q}`);
        }
      }
    }
    const paths = Object.keys(after);
    for (const p of paths) assert.ok(!paths.some((q) => q !== p && q.startsWith(p + "/")), `${p} is a file and a directory`);
  }
});

test("orphans lists the records no item names, which the plan leaves alone", () => {
  const plan = planOutbound(reasons.find((r) => r.name.startsWith("a record whose document wasn't gathered")).input);
  assert.deepEqual(plan.orphans, ["d7"]);
  assert.equal(plan.items.d7, undefined);
  assert.deepEqual(planOutbound(rules[0].input).orphans, []);
});

// ── Settling that runs out of rounds ────────────────────────────────────

test("settling cut short refuses every item still in a clash, writes nothing that clashes, and says it did not settle", () => {
  const cycle = reasons.find((r) => r.name.startsWith("claims waiting on each other's losers")).input;
  const cut = planOutbound(cycle, { maxRounds: 1 });
  assert.equal(cut.unsettled, true);
  assert.deepEqual(cut.writes, []);
  assert.deepEqual(
    Object.fromEntries(Object.entries(cut.items).map(([id, it]) => [id, [it.state, it.reason, it.detail]])),
    { d1: ["refused", "name-clash", ["d3"]], d2: ["refused", "name-clash", ["d4"]], d3: ["refused", "name-clash", ["d2"]], d4: ["refused", "name-clash", ["d1"]] },
  );
  assert.equal(planOutbound(cycle).unsettled, false, "with its rounds it settles");
  for (const input of allInputs()) {
    const plan = planOutbound(input, { maxRounds: 1 });
    const fixed = new Set([...Object.entries(plan.items).filter(([, it]) => it.state === "held" || it.state === "refused").map(([id]) => id), ...plan.orphans]);
    for (const w of plan.writes) {
      const there = input.github[w.repoPath];
      if (there !== undefined) assert.ok(w.owners.some((o) => input.records[o]?.paths[w.repoPath] === there), `${w.repoPath} replaced without an owner's agreeing record`);
      for (const [id, r] of Object.entries(input.records)) if (fixed.has(id)) assert.ok(!Object.prototype.hasOwnProperty.call(r.paths, w.repoPath), `${w.repoPath} touches ${id}, which stays`);
    }
    const after = applied(input, plan).github;
    const paths = Object.keys(after);
    for (const p of paths) assert.ok(!paths.some((q) => q !== p && q.startsWith(p + "/")), `${p} is a file and a directory`);
    const writing = Object.entries(plan.items).filter(([, it]) => it.state === "synced" || it.state === "partial");
    for (const [a, ia] of writing) {
      for (const [b, ib] of writing) {
        if (a >= b) continue;
        for (const p of Object.keys(ia.paths)) for (const q of Object.keys(ib.paths)) assert.ok(!clash(p, q) || (p in (input.records[a]?.paths ?? {}) && q in (input.records[b]?.paths ?? {}) && p !== q), `${a} and ${b} both write where ${p} and ${q} clash`);
      }
    }
    commitGroups(plan);
  }
});

// ── Time: a dense clash set settles in time a pass has ──────────────────

test("a dense clash set of 400 items settles in well under 10 s, so a pass is never retried for ever", () => {
  const sha = (k) => String(k).padStart(40, "0");
  const id = (i) => "d" + String(i).padStart(5, "0");
  const n = 400;
  const shapes = {
    // every item records a/<i> and wants the file a: each wants a place all the others leave
    fileOverDirectory() {
      const items = [];
      const records = {};
      const github = {};
      for (let i = 0; i < n; i++) {
        records[id(i)] = rec({ [`a/${i}`]: sha(i) });
        github[`a/${i}`] = sha(i);
        items.push(live(id(i), "a", { a: sha(1e6 + i) }));
      }
      return { items, records, github };
    },
    // every item leaves x/<i> and wants one of five shared names, and every third the file x as well
    denseMix() {
      const items = [];
      const records = {};
      const github = {};
      for (let i = 0; i < n; i++) {
        records[id(i)] = rec({ [`x/${i}`]: sha(i) });
        github[`x/${i}`] = sha(i);
        const wants = { [`n${i % 5}`]: sha(i) };
        if (i % 3 === 0) wants.x = sha(i);
        items.push(live(id(i), "", wants));
      }
      return { items, records, github };
    },
  };
  for (const [name, make] of Object.entries(shapes)) {
    const input = make();
    const started = process.hrtime.bigint();
    const plan = planOutbound(input);
    const ms = Number(process.hrtime.bigint() - started) / 1e6;
    assert.ok(ms < 10000, `${name}: ${Math.round(ms)} ms`);
    assert.equal(plan.unsettled, false, `${name} settles`);
    assert.equal(commitGroups(plan).length, 1, `${name} is one clash set`);
  }
});

test("a withheld item goes whatever else holds it: an ingest hold or GitHub's change never keeps it in the repository (ruling R56)", () => {
  const recorded = { "docs/t.md": "a".repeat(40) };
  const withheld = (extra = {}) => ({ docId: "t", root: "hb", folder: "g", state: "gone", path: "docs/t.md", version: null, withheld: { reason: "public-repo" }, ...extra });
  for (const [label, item, github] of [
    ["GitHub changed it", withheld(), { "docs/t.md": "b".repeat(40) }],
    ["ingest holds it", withheld({ hold: { reason: "no-access", detail: ["docs/t.md"] } }), { "docs/t.md": "b".repeat(40) }],
    ["ingest holds it, unchanged there", withheld({ hold: { reason: "editing" } }), recorded],
  ]) {
    const plan = planOutbound({ items: [item], records: { t: { paths: recorded, version: "v1" } }, github });
    assert.deepEqual(plan.writes, [{ repoPath: "docs/t.md", gitSha: null, owners: ["t"] }], `${label}: its file goes`);
    assert.deepEqual(plan.items.t, { root: "hb", folder: "g", path: "docs/t.md", state: "held", reason: "public-repo", paths: {}, version: null }, `${label}: and it says why`);
  }
});

test("a live item with files where GitHub moved it, outside where it goes now, was moved on both sides: held changed-on-github, writing nothing beside GitHub's copy (ruling R87)", () => {
  // Bikeshed moved it while a pass followed GitHub's move of it or of its folder: its record keeps GitHub's place as `moved`.
  check({
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": A }, { movedTo: ["docs/x/plan.md"] })], records: { d1: rec({ "docs/old/plan.md": A }) }, github: { "docs/x/plan.md": A } },
    writes: [],
    items: { d1: { state: "held", reason: "changed-on-github", detail: ["docs/x/plan.md"], paths: { "docs/old/plan.md": A }, version: "v1" } },
  });
  check({
    input: {
      items: [live("d1", "docs/deck", { "docs/deck/index.md": A, "docs/deck/a.png": B }, { movedTo: ["docs/x/deck/index.md", "docs/x/deck/a.png"] })],
      records: { d1: rec({ "docs/old/deck/index.md": A, "docs/old/deck/a.png": B }) },
      github: { "docs/x/deck/index.md": A, "docs/x/deck/a.png": B },
    },
    writes: [],
    items: { d1: { state: "held", reason: "changed-on-github", detail: ["docs/x/deck/a.png", "docs/x/deck/index.md"] } },
  });
  // Where GitHub has it is where it goes: GitHub's copy is adopted as it stands.
  check({
    input: { items: [live("d1", "docs/x/plan.md", { "docs/x/plan.md": A }, { movedTo: ["docs/x/plan.md"] })], records: { d1: rec({ "docs/old/plan.md": A }) }, github: { "docs/x/plan.md": A } },
    writes: [],
    items: { d1: { state: "synced", paths: { "docs/x/plan.md": A } } },
  });
  // Nothing of it left where GitHub moved it: no move of GitHub's to weigh, and it goes as any item does.
  check({
    input: { items: [live("d1", "docs/plan.md", { "docs/plan.md": A }, { movedTo: ["docs/x/plan.md"] })], records: { d1: rec({ "docs/old/plan.md": A }) }, github: {} },
    writes: [add("docs/plan.md", A)],
    items: { d1: { state: "synced", paths: { "docs/plan.md": A } } },
  });
});

// ── A loose page's other files: written, never deleted (lib/github/shown.ts) ─────────────────

test("a loose page gone removes only its page: what it keeps is never deleted, only let go of by its record, whatever GitHub did to it", () => {
  const records = { d1: rec({ "docs/a.md": A, "docs/img/map.png": B, "docs/img/added.png": C }) };
  for (const [label, item, github] of [
    ["in the Trash", gone("d1", { path: "docs/a.md", keeps: ["docs/img/map.png", "docs/img/added.png"] }), { "docs/a.md": A, "docs/img/map.png": B, "docs/img/added.png": C }],
    ["GitHub changed what it keeps", gone("d1", { path: "docs/a.md", keeps: ["docs/img/map.png", "docs/img/added.png"] }), { "docs/a.md": A, "docs/img/map.png": X, "docs/img/added.png": C }],
    ["left the tree", gone("d1", { path: "docs/a.md", leaves: true, keeps: ["docs/img/map.png", "docs/img/added.png"] }), { "docs/a.md": A, "docs/img/map.png": B, "docs/img/added.png": C }],
  ]) {
    const plan = planOutbound({ items: [item], records, github });
    assert.deepEqual(plan.writes, [del("docs/a.md")], label);
    assert.deepEqual([plan.items.d1.state, plan.items.d1.paths, plan.items.d1.version], ["synced", {}, null], label);
  }
});

test("a file a loose page keeps that leaves its layout is dropped from its record, and nothing is written for it", () => {
  check({
    input: {
      items: [live("d1", "docs/a.md", { "docs/a.md": A }, { keeps: ["docs/img/map.png"] })],
      records: { d1: rec({ "docs/a.md": A, "docs/img/map.png": B }) },
      github: { "docs/a.md": A, "docs/img/map.png": X },
    },
    writes: [],
    items: { d1: { state: "synced", paths: { "docs/a.md": A } } },
  });
  // Without `keeps` it is any file an item gave up: deleted where GitHub has it as agreed.
  check({
    input: { items: [live("d1", "docs/a.md", { "docs/a.md": A })], records: { d1: rec({ "docs/a.md": A, "docs/img/map.png": B }) }, github: { "docs/a.md": A, "docs/img/map.png": B } },
    writes: [del("docs/img/map.png")],
    items: { d1: { state: "synced", paths: { "docs/a.md": A } } },
  });
});

test("a file a loose page keeps and still sends is written and recorded as any of its files is, and GitHub's change to it still holds it", () => {
  check({
    input: {
      items: [live("d1", "docs/a.md", { "docs/a.md": A, "docs/img/new.png": C }, { keeps: ["docs/img/new.png"] })],
      records: { d1: rec({ "docs/a.md": A }) },
      github: { "docs/a.md": A },
    },
    writes: [add("docs/img/new.png", C)],
    items: { d1: { state: "synced", paths: { "docs/a.md": A, "docs/img/new.png": C } } },
  });
  check({
    input: {
      items: [live("d1", "docs/a.md", { "docs/a.md": A, "docs/img/map.png": C }, { keeps: ["docs/img/map.png"] })],
      records: { d1: rec({ "docs/a.md": A, "docs/img/map.png": B }) },
      github: { "docs/a.md": A, "docs/img/map.png": X },
    },
    writes: [],
    items: { d1: { state: "conflict", reason: "changed-on-github", detail: ["docs/img/map.png"] } },
  });
});

test("a copy changed in Bikeshed leaves its page partial shared-file, naming it, and the rest goes", () => {
  check({
    input: {
      items: [live("d1", "docs/a.md", { "docs/a.md": B }, { partial: { reason: "shared-file", files: ["docs/img/map.png"] } })],
      records: { d1: rec({ "docs/a.md": A }) },
      github: { "docs/a.md": A, "docs/img/map.png": C },
    },
    writes: [add("docs/a.md", B)],
    items: { d1: { state: "partial", reason: "shared-file", detail: ["docs/img/map.png"], paths: { "docs/a.md": B }, version: "v2" } },
  });
});

test("a held item says where GitHub has it: what of its record GitHub still has, where GitHub moved it, and nothing when GitHub removed it whole (ruling 5a-R57)", () => {
  const there = (input, state, want, reason = "changed-on-github") => check({ input, writes: [], items: { d1: { state, reason, there: want } } });
  // Removed whole: a one-file document, a directory, and a loose page whose page is gone, though a file it writes is still there.
  there({ items: [live("d1", "docs/plan.md", { "docs/plan.md": B })], records: { d1: rec({ "docs/plan.md": A }) }, github: {} }, "held", []);
  there({ items: [live("d1", "docs/plan", { "docs/plan/index.md": B, "docs/plan/a.png": C })], records: { d1: rec({ "docs/plan/index.md": A, "docs/plan/a.png": C }) }, github: { "docs/plan/notes.txt": X } }, "held", []);
  there(
    {
      items: [live("d1", "docs/beta.md", { "docs/beta.md": B, "docs/img/map.png": C }, { keeps: ["docs/img/map.png"] })],
      records: { d1: { paths: { "docs/beta.md": A, "docs/img/map.png": C }, version: "v1", page: "docs/beta.md" } },
      github: { "docs/img/map.png": C },
    },
    "held",
    [],
  );
  // Changed in place: its file, and a directory's files GitHub kept, but a loose page is its page alone, never a file it only keeps.
  there({ items: [live("d1", "docs/plan.md", { "docs/plan.md": B })], records: { d1: rec({ "docs/plan.md": A }) }, github: { "docs/plan.md": C } }, "conflict", ["docs/plan.md"]);
  there({ items: [live("d1", "docs/plan", { "docs/plan/index.md": B, "docs/plan/a.png": C })], records: { d1: rec({ "docs/plan/index.md": A, "docs/plan/a.png": C }) }, github: { "docs/plan/index.md": A } }, "conflict", ["docs/plan/index.md"]);
  there(
    {
      items: [live("d1", "docs/beta.md", { "docs/beta.md": B, "docs/img/map.png": C }, { keeps: ["docs/img/map.png"] })],
      records: { d1: { paths: { "docs/beta.md": A, "docs/img/map.png": C }, version: "v1", page: "docs/beta.md" } },
      github: { "docs/beta.md": D, "docs/img/map.png": C },
    },
    "conflict",
    ["docs/beta.md"],
  );
  // Moved on both sides: where GitHub moved it (ruling R87).
  there({ items: [live("d1", "docs/plan.md", { "docs/plan.md": A }, { movedTo: ["docs/x/plan.md"] })], records: { d1: rec({ "docs/old/plan.md": A }) }, github: { "docs/x/plan.md": A } }, "held", ["docs/x/plan.md"]);
  // Ingest's hold says where GitHub moved it, beside what of its record GitHub still has; one that says nothing has the latter alone.
  there(
    { items: [live("d1", "docs/plan.md", { "docs/plan.md": B }, { hold: { reason: "changed-on-github", detail: ["docs/plan.md"], there: ["docs/roadmap.md"], pullable: true } })], records: { d1: rec({ "docs/plan.md": A }) }, github: { "docs/roadmap.md": A } },
    "conflict",
    ["docs/roadmap.md"],
  );
  there(
    { items: [live("d1", "docs/plan.md", { "docs/plan.md": A }, { hold: { reason: "moved-on-github", detail: ["docs/x/plan.md"], there: ["docs/x/plan.md"] } })], records: { d1: rec({ "docs/plan.md": A }) }, github: { "docs/x/plan.md": A } },
    "held",
    ["docs/x/plan.md"],
    "moved-on-github",
  );
  there(
    {
      items: [live("d1", "docs/plan", { "docs/plan/index.md": A }, { version: "v1", draft: true, hold: { reason: "changed-on-github", detail: ["docs/plan/new.md"], pullable: true } })],
      records: { d1: rec({ "docs/plan/index.md": A }) },
      github: { "docs/plan/index.md": A, "docs/plan/new.md": C },
    },
    "conflict",
    ["docs/plan/index.md"],
  );
  // A pull request carries it, nothing else holding it: GitHub's copy is what of its record GitHub has.
  there({ items: [live("d1", "docs/plan.md", { "docs/plan.md": B }, { pr: "changed" })], records: { d1: rec({ "docs/plan.md": A }) }, github: { "docs/plan.md": A } }, "conflict", ["docs/plan.md"]);
  // A reason that says nothing of where GitHub has it says nothing: taken, and a hold of Bikeshed's own.
  there({ items: [live("d1", "docs/plan.md", { "docs/plan.md": A })], records: {}, github: { "docs/plan.md": C } }, "conflict", undefined, "taken-on-github");
  there({ items: [live("d1", "docs/plan.md", { "docs/plan.md": A }, { hold: { reason: "editing", detail: ["docs/plan.md"] } })], records: { d1: rec({ "docs/plan.md": A }) }, github: { "docs/plan.md": C } }, "held", undefined, "editing");
});
