// SPDX-License-Identifier: Apache-2.0
// A synced document's file name, seeded once, and folder names that work on every computer inside a synced tree (SPEC §27).

const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { Timestamp } = require("firebase-admin/firestore");
const { fakeFirestore, withFakeAdmin, invoke } = require("./fakes.js");
const { countOps } = require("./opcount.js");
const { emptyGrants } = require("../lib/lib/access.js");
const { computeMembership } = require("../lib/lib/folders.js");
const presence = require("../lib/lib/presence.js");
const notify = require("../lib/email/notify.js");
const { toolByName } = require("../lib/mcp/tools.js");
const { organize, createFolder } = require("../lib/index.js");
const { moveDocument, organizeFolder, renameFile } = require("../lib/lib/management.js");
const { githubActor } = require("../lib/lib/actor.js");
const { seedFileName, isPortableName, portabilityProblem, directoryForm, extensionProblem, folderNameProblems, renameFirst } = require("../lib/lib/github/names.js");

const saved = { presence: presence.syncPresenceAccess, mail: notify.sendInvitations };
beforeEach(() => {
  presence.syncPresenceAccess = async () => {};
  notify.sendInvitations = async () => {};
});
afterEach(() => {
  presence.syncPresenceAccess = saved.presence;
  notify.sendInvitations = saved.mail;
});

// --- Seeding (N3) -----------------------------------------------------------

const none = () => new Set();

test("a document's file name is seeded from its title, as the table says", () => {
  const rows = [
    ["Q3 Roadmap", "q3-roadmap.md"],
    ["Отчёт за год", "отчёт-за-год.md"],
    ["README", "README.md"],
    ["readme.md", "README.md"],
    ["?!", "untitled.md"],
    // A reserved stem takes a suffix with nothing in its way.
    ["CON", "con-2.md"],
    ["COM0", "com0-2.md"],
    ["COM\u00b9", "com\u00b9-2.md"],
  ];
  for (const [title, seeded] of rows) assert.equal(seedFileName(title, "document", "markdown", none()), seeded, title);
});

test("seeding keeps letters and numbers of every script, lower-cased, and turns every other run into one hyphen", () => {
  const rows = [
    ["  --Hello, World!--  ", "hello-world.md"],
    ["Q3: Plan / Budget (draft)", "q3-plan-budget-draft.md"],
    ["🚀 Launch", "launch.md"],
    ["東京 2026", "東京-2026.md"],
    ["Ünïcödé Straße", "ünïcödé-straße.md"],
    // A mark is part of its letter: Devanagari vowel signs and a decomposed accent stay.
    ["हिन्दी", "हिन्दी.md"],
    ["Cafe\u0301", "caf\u00e9.md"],
    ["ภาษาไทย", "ภาษาไทย.md"],
    ["", "untitled.md"],
    ["...", "untitled.md"],
  ];
  for (const [title, seeded] of rows) assert.equal(seedFileName(title, "document", "markdown", none()), seeded, JSON.stringify(title));
});

test("seeding leaves out what nobody can see or type: variation selectors, joiners, fillers, enclosing marks and marks on nothing", () => {
  const rows = [
    ["\u26a0\ufe0f Incident report", "incident-report.md"],
    ["\u2764\ufe0f", "untitled.md"],
    ["1\ufe0f\u20e3 First", "1-first.md"],
    ["\u0301\u0302", "untitled.md"],
    ["Notes \u0301draft", "notes-draft.md"],
    ["\u3164", "untitled.md"],
    // A zero-width non-joiner draws nothing: the word is joined, not hyphenated.
    ["\u0645\u06cc\u200c\u062e\u0648\u0627\u0647\u0645", "\u0645\u06cc\u062e\u0648\u0627\u0647\u0645.md"],
    ["zero\u200bwidth", "zerowidth.md"],
  ];
  for (const [title, seeded] of rows) assert.equal(seedFileName(title, "document", "markdown", none()), seeded, JSON.stringify(title));
});

test("the extension follows the format, and templates and designs have none", () => {
  assert.equal(seedFileName("Q3 Roadmap", "document", "html", none()), "q3-roadmap.html");
  assert.equal(seedFileName("Q3 Roadmap", "template", "markdown", none()), "q3-roadmap");
  assert.equal(seedFileName("Q3 Roadmap", "template", "html", none()), "q3-roadmap");
  assert.equal(seedFileName("Brand Kit", "design", "markdown", none()), "brand-kit");
  // README.md is a Markdown document's alone: an HTML page or a template called README is named like any other.
  assert.equal(seedFileName("README", "document", "html", none()), "readme.html");
  assert.equal(seedFileName("README", "template", "markdown", none()), "readme");
  assert.equal(seedFileName("readme.md", "design", "markdown", none()), "readme-md");
  assert.equal(seedFileName("CON", "template", "markdown", none()), "con-2");
});

test("a collision takes -2, -3 and so on, ignoring case, against names, directory forms and subfolders", () => {
  // A subfolder named notes: notes.md could become the directory notes/ beside it, so it yields.
  assert.equal(seedFileName("Notes", "document", "markdown", new Set(["notes"])), "notes-2.md");
  assert.equal(seedFileName("Notes", "document", "markdown", new Set(["notes", "notes-2.md"])), "notes-3.md");
  assert.equal(seedFileName("Notes", "document", "markdown", new Set(["notes.md"])), "notes-2.md");
  // Another format's page has the same directory form.
  assert.equal(seedFileName("Notes", "document", "markdown", new Set(["notes.html"])), "notes-2.md");
  assert.equal(seedFileName("Notes", "template", "markdown", new Set(["notes.md"])), "notes-2");
  // The caller lower-cases what it holds; seeding compares in one case all the same.
  assert.equal(seedFileName("Notes", "document", "markdown", new Set(["NOTES"])), "notes-2.md");
  assert.equal(seedFileName("README", "document", "markdown", new Set(["readme.md"])), "README-2.md");
  assert.equal(seedFileName("CON", "document", "markdown", new Set(["con-2.md"])), "con-3.md");
  // Nothing in the way: no suffix.
  assert.equal(seedFileName("Notes", "document", "markdown", new Set(["notes-2.md", "other"])), "notes.md");
});

test("a long title is cut to a 100-character stem, and to 200 bytes, so the name always fits", () => {
  assert.equal(seedFileName("a".repeat(300), "document", "markdown", none()), `${"a".repeat(100)}.md`);
  const words = seedFileName("word ".repeat(60), "document", "markdown", none());
  assert.equal(words, `${"word-".repeat(19)}word.md`, "cut at 100, with no hyphen left at the end");
  assert.equal(seedFileName("a".repeat(300), "document", "markdown", new Set([`${"a".repeat(100)}.md`])), `${"a".repeat(100)}-2.md`);
  // Three bytes a character: 66 of them is 198 bytes, a 67th would pass 200.
  assert.equal(seedFileName("漢".repeat(150), "document", "html", none()), `${"漢".repeat(66)}.html`);
  // Four bytes a character, and never half of one.
  const astral = seedFileName("𝐀".repeat(150), "template", "markdown", none());
  assert.equal(astral, "𝐀".repeat(50));
});

test("the cut counts what a reader takes for one character, and never parts a letter from its marks", () => {
  // \u0939\u093f is a letter and its vowel sign: the hundredth character, whole.
  const hi = "\u0939\u093f";
  assert.equal(seedFileName(`${"a".repeat(99)}${hi}x`, "document", "markdown", none()), `${"a".repeat(99)}${hi}.md`);
  // \u0915\u093f\u0902 is three code points in nine bytes: 4 + 21 × 9 = 193, and a 22nd would pass 200.
  const ki = "\u0915\u093f\u0902";
  assert.equal(seedFileName(`жж${ki.repeat(30)}`, "document", "html", none()), `жж${ki.repeat(21)}.html`);
});

test("every seeded name is portable", () => {
  const titles = ["Q3 Roadmap", "Отчёт за год", "README", "readme.md", "?!", "CON", "nul.txt", "com1", "LPT9 notes", ". hidden", "trailing.", "a\u0000b", "漢".repeat(150), "𝐀".repeat(150), "x".repeat(300), "<a>|\"b\"*c:d?\\e/f"];
  for (const title of titles) {
    for (const [kind, format] of [["document", "markdown"], ["document", "html"], ["template", "markdown"], ["design", "markdown"]]) {
      const name = seedFileName(title, kind, format, new Set(["con-2.md", "con-2"]));
      assert.equal(portabilityProblem(name), null, `${JSON.stringify(title)} as ${kind}: ${name}`);
    }
  }
});

test("a file name's directory form is it without a page extension", () => {
  const rows = [
    ["notes.md", "notes"], ["Notes.MD", "Notes"], ["page.html", "page"], ["page.HTM", "page"], ["long.markdown", "long"],
    ["README.md", "README"], ["a.tar.md", "a.tar"], ["q3-roadmap", "q3-roadmap"], ["my.template", "my.template"], [".md", ".md"],
  ];
  for (const [name, dir] of rows) assert.equal(directoryForm(name), dir, name);
});

// --- Portability (N6) -------------------------------------------------------

test("each character Windows or a path forbids makes a name not portable, and says which", () => {
  for (const c of ["/", "\\", ":", "*", "?", '"', "<", ">", "|"]) {
    assert.equal(portabilityProblem(`Q1${c}Q2`), `A name can't contain “${c}”.`, c);
    assert.equal(isPortableName(`Q1${c}Q2`), false, c);
  }
});

test("control characters, a leading dot, a trailing dot or space, an empty name and the reserved stems are not portable", () => {
  const CONTROL = "A name can't contain control characters, such as a tab or a line break.";
  const rows = [
    ["a\u0000b", CONTROL], ["a\tb", CONTROL], ["a\nb", CONTROL], ["\u001f", CONTROL], ["a\u007f", CONTROL],
    [".github", "A name can't start with “.”."], [".", "A name can't start with “.”."], ["..", "A name can't start with “.”."],
    ["notes.", "A name can't end with “.”."], ["notes ", "A name can't end with a space."],
    ["", "A name can't be empty."],
  ];
  for (const stem of ["CON", "con", "Prn", "AUX", "nul", "COM1", "com9", "LPT1", "lpt9", "COM0", "lpt0", "COM¹", "com²", "COM³", "LPT¹", "lpt²", "LPT³", "CONIN$", "conin$", "CONOUT$", "Conout$"]) {
    rows.push([stem, `A name can't be “${stem}”, with or without an extension, because Windows keeps it for itself.`]);
  }
  rows.push(["Con.md", "A name can't be “Con”, with or without an extension, because Windows keeps it for itself."]);
  rows.push(["nul.tar.gz", "A name can't be “nul”, with or without an extension, because Windows keeps it for itself."]);
  rows.push(["COM¹.txt", "A name can't be “COM¹”, with or without an extension, because Windows keeps it for itself."]);
  rows.push(["conin$.md", "A name can't be “conin$”, with or without an extension, because Windows keeps it for itself."]);
  rows.push(["LPT0.html", "A name can't be “LPT0”, with or without an extension, because Windows keeps it for itself."]);
  // Windows drops spaces before the extension, so `con .md` is CON too.
  rows.push(["con .md", "A name can't be “con”, with or without an extension, because Windows keeps it for itself."]);
  for (const [name, problem] of rows) {
    assert.equal(portabilityProblem(name), problem, JSON.stringify(name));
    assert.equal(isPortableName(name), false, JSON.stringify(name));
  }
});

test("a name over 255 bytes of UTF-8 is not portable, whatever its length in characters", () => {
  const LONG = "A name can't be longer than 255 bytes, which some scripts reach in under 100 characters.";
  assert.equal(portabilityProblem("a".repeat(255)), null);
  assert.equal(portabilityProblem("a".repeat(256)), LONG);
  assert.equal(portabilityProblem("ж".repeat(127)), null, "254 bytes");
  assert.equal(portabilityProblem("ж".repeat(128)), LONG, "256 bytes");
  assert.equal(portabilityProblem("漢".repeat(86)), LONG, "258 bytes in 86 characters");
});

test("ordinary names are portable, near misses of the reserved stems included", () => {
  for (const name of ["Q3 Roadmap", "Отчёт за год", "notes.md", "README.md", "my.folder", "-x", "a b", "COM10", "COM⁴", "LPT⁴", "LPT", "CONIN", "CONOUT$X", "console", "CONS.md", "com1x", "nul-2.md", "Con-2"]) {
    assert.equal(portabilityProblem(name), null, name);
    assert.equal(isPortableName(name), true, name);
  }
});

test("folders that share a name are refused as a set, every one named, and each said on its own beside its rename box", () => {
  const { error, folders } = renameFirst(folderNameProblems({ id: "r", name: "Handbook" }, ["plan", "Plan", "PLAN"].map((name) => ({ id: `id-${name}`, name, parentId: "r" }))));
  assert.equal(error, "Some folder names won't work on every computer that clones the repository. Rename these first: Handbook/PLAN, Handbook/Plan and Handbook/plan — have the same name, ignoring capital letters.");
  assert.deepEqual(folders, ["PLAN", "Plan", "plan"].map((name) => ({ id: `id-${name}`, name, why: "has the same name as a folder beside it, ignoring capital letters" })));
});

test("a refusal's words show each control character and say what is wrong with each name, while the names it lists stay raw", () => {
  const problems = folderNameProblems({ id: "r", name: "Handbook" }, [
    { id: "t", name: "Tab\there", parentId: "r" },
    { id: "s", name: "Notes ", parentId: "r" },
    { id: "d", name: "Draft.", parentId: "r" },
    { id: "a", name: "Plan", parentId: "r" },
    { id: "b", name: "PLAN", parentId: "r" },
  ]);
  assert.deepEqual(renameFirst(problems), {
    error: "Some folder names won't work on every computer that clones the repository. Rename these first: " +
      "Handbook/Draft. — can't end with “.”; Handbook/Notes  — can't end with a space; Handbook/PLAN and Handbook/Plan — have the same name, ignoring capital letters; " +
      "Handbook/Tab\\u{9}here — can't contain control characters, such as a tab or a line break.",
    names: ["Handbook/Draft.", "Handbook/Notes ", "Handbook/PLAN and Handbook/Plan", "Handbook/Tab\there"],
    folders: [
      { id: "d", name: "Draft.", why: "can't end with “.”" },
      { id: "s", name: "Notes ", why: "can't end with a space" },
      { id: "b", name: "PLAN", why: "has the same name as a folder beside it, ignoring capital letters" },
      { id: "a", name: "Plan", why: "has the same name as a folder beside it, ignoring capital letters" },
      { id: "t", name: "Tab\there", why: "can't contain control characters, such as a tab or a line break" },
    ],
  });
});

test("the names refusal carries each folder's id, at most ten, and none for a problem that names no folder", () => {
  const beneath = Array.from({ length: 12 }, (_, i) => ({ id: `f${i}`, name: `Bad${String(i).padStart(2, "0")}:`, parentId: "r" }));
  const out = renameFirst(folderNameProblems({ id: "r", name: "Handbook" }, beneath));
  assert.equal(out.names.length, 10);
  assert.equal(out.folders.length, 10);
  assert.deepEqual(out.folders[0], { id: "f0", name: "Bad00:", why: out.folders[0].why });
  assert.deepEqual(renameFirst([{ entry: "X", why: "w" }]).folders, []);
});

// --- Folder names inside a synced tree (N5, N6) -----------------------------

const owner = { uid: "u-owner", email: "owner@example.com", email_verified: true };
const at = Timestamp.fromMillis(1);
const own = (extra = {}) => ({ ownerUid: owner.uid, ownerEmail: owner.email, ...emptyGrants(), ...computeMembership(owner.email, emptyGrants(), null, new Map()), ...extra });
const folder = (id, name, parentId = null, ancestors = [], extra = {}) => own({ folderId: id, name, slug: id, parentId, ancestors, depth: ancestors.length, reach: {}, ...extra });
const inHb = { sync: { root: "hb", conn: "c1" } };
const doc = (id, folderId, extra = {}) => own({ docId: id, title: id, slug: id, currentVersion: "v1", folderId, visibility: "private", ...extra });
const binned = { trashed: { at, by: owner.uid } };

/**
 * Handbook is synced: Notes, Reports (holding A:B, which came from GitHub
 * and is kept as it came) and, in the Trash, Old. Notes holds reports. Plain,
 * Loose (holding Q1:Q2) and Clean (holding Sub) are in no tree.
 */
const SEED = {
  "folders/hb": folder("hb", "Handbook", null, [], { sync: { root: "hb", conn: "c1", isRoot: true, state: "connected" } }),
  "folders/notes": folder("notes", "Notes", "hb", ["hb"], inHb),
  "folders/notes-reports": folder("notes-reports", "reports", "notes", ["hb", "notes"], inHb),
  "folders/reports": folder("reports", "Reports", "hb", ["hb"], inHb),
  "folders/kept": folder("kept", "A:B", "reports", ["hb", "reports"], inHb),
  "folders/binned": folder("binned", "Old", "hb", ["hb"], { ...inHb, trashed: { at, by: owner.uid } }),
  "folders/plain": folder("plain", "Plain"),
  "folders/plain-notes": folder("plain-notes", "Notes", "plain", ["plain"]),
  "folders/loose": folder("loose", "Loose"),
  "folders/loose-bad": folder("loose-bad", "Q1:Q2", "loose", ["loose"]),
  "folders/clean": folder("clean", "Clean"),
  "folders/clean-sub": folder("clean-sub", "Sub", "clean", ["clean"]),
  // From GitHub, a tab and all, kept as they came.
  "folders/kept-tab": folder("kept-tab", "Tab\there", "hb", ["hb"], inHb),
  "folders/notes-tab": folder("notes-tab", "tab\there", "notes", ["hb", "notes"], inHb),
  "folders/dup": folder("dup", "notes"),
  "folders/dup-bad": folder("dup-bad", "x*y", "dup", ["dup"]),
  "folders/guide-out": folder("guide-out", "Guide"),
  // Handbook's documents: two sent, so named; one not yet; one sent and in the Trash.
  "docs/hb-guide": doc("hb-guide", "hb", { fileName: "guide.md", ...inHb }),
  "docs/hb-guide/versions/v1": { entry: "index.md" },
  "docs/hb-kit": doc("hb-kit", "hb", { fileName: "kit", ...inHb }),
  "docs/hb-draft": doc("hb-draft", "hb", inHb),
  "docs/hb-gone": doc("hb-gone", "hb", { fileName: "archive.md", ...inHb, ...binned }),
  // Documents outside any tree, three of them named while they were in one.
  "docs/loose-guide": doc("loose-guide", null, { fileName: "Guide.html" }),
  "docs/loose-guide/versions/v1": { entry: "index.html" },
  "docs/loose-notes": doc("loose-notes", null, { fileName: "notes.md" }),
  "docs/loose-notes/versions/v1": { entry: "index.md" },
  "docs/loose-fresh": doc("loose-fresh", null, { fileName: "fresh.md" }),
  "docs/loose-fresh/versions/v1": { entry: "index.md" },
  "docs/loose-draft": doc("loose-draft", null, { title: "Guide" }),
  "docs/loose-draft/versions/v1": { entry: "index.md" },
  "docs/plain-doc": doc("plain-doc", "plain", { fileName: "notes.md" }),
};

const UNPORTABLE = (problem) => `${problem} Names inside a folder synced with GitHub have to work on every computer.`;
const CLASH = (other) => `There's already a folder named “${other}” there. Names inside a folder synced with GitHub must differ by more than capital letters.`;
const FOLDER_BY_DOC = (other) => `There's already a document named “${other}” there. Inside a folder synced with GitHub, a folder can't take a document's name, with or without its extension, in any letter case.`;
const DOC_BY_FOLDER = (other) => `There's already a folder named “${other}” there. Inside a folder synced with GitHub, a document can't take a folder's name, with or without its extension, in any letter case.`;
const DOC_BY_DOC = (other) => `There's already a document named “${other}” there. Inside a folder synced with GitHub, two documents can't share a name, with or without their extensions, in any letter case.`;
const RENAME_FIRST = (list) => `Some folder names won't work on every computer that clones the repository. Rename these first: ${list}.`;

function world(seed = SEED) {
  const { db, store } = fakeFirestore(seed);
  const ops = countOps(db);
  const run = (fn) => withFakeAdmin({ db: ops.db, sessions: { s: owner } }, fn);
  const post = (handler, body) => run(() => invoke(handler, { headers: { cookie: "__session=s" }, body }));
  const ctx = { db: ops.db, caller: { uid: owner.uid, emailLower: owner.email }, actor: { uid: owner.uid, email: owner.email, channel: "mcp" } };
  const tool = async (name, args) => {
    try { return { ok: await run(() => toolByName(name).run(ctx, args)) }; } catch (e) { return { error: e.message, status: e.status }; }
  };
  const snapshot = () => JSON.stringify([...store.entries()].sort(([a], [b]) => (a < b ? -1 : 1)));
  return { store, ops, post, tool, snapshot, names: () => [...store.values()].map((d) => d.name).filter(Boolean).sort() };
}
const answer = (r) => ({ status: r.status, body: r.body });

test("creating a folder inside a synced tree with a name that won't work everywhere is refused with 409 and the words, and nothing is written", async () => {
  const rows = [
    ["Q1:Q2", "A name can't contain “:”."],
    ["notes.", "A name can't end with “.”."],
    [".drafts", "A name can't start with “.”."],
    ["CON", "A name can't be “CON”, with or without an extension, because Windows keeps it for itself."],
    ["a\tb", "A name can't contain control characters, such as a tab or a line break."],
    ["漢".repeat(86), "A name can't be longer than 255 bytes, which some scripts reach in under 100 characters."],
  ];
  for (const parentId of ["hb", "notes"]) {
    for (const [name, problem] of rows) {
      const w = world();
      const before = w.snapshot();
      assert.deepEqual(answer(await w.post(createFolder, { name, parentId })), { status: 409, body: { error: UNPORTABLE(problem) } }, `${parentId}: ${name}`);
      assert.equal(w.snapshot(), before, `${parentId}: ${name}: nothing written`);
    }
  }
});

test("creating a folder beside one of the same name, in any case, is refused inside a synced tree; one in the Trash is not in the way", async () => {
  for (const [name, parentId, other] of [["notes", "hb", "Notes"], ["NOTES", "hb", "Notes"], ["Notes", "hb", "Notes"], ["Reports", "notes", "reports"]]) {
    const w = world();
    const before = w.snapshot();
    assert.deepEqual(answer(await w.post(createFolder, { name, parentId })), { status: 409, body: { error: CLASH(other) } }, name);
    assert.equal(w.snapshot(), before);
  }
  const w = world();
  const old = await w.post(createFolder, { name: "old", parentId: "hb" });
  assert.equal(old.status, 200, JSON.stringify(old.body));
  const fine = await w.post(createFolder, { name: "Guides", parentId: "hb" });
  assert.equal(fine.status, 200, JSON.stringify(fine.body));
  assert.deepEqual(w.store.get(`folders/${fine.body.folderId}`).sync, { root: "hb", conn: "c1" }, "it is part of the tree");
});

test("an agent creating a folder inside a synced tree is refused in the same words", async () => {
  const w = world();
  assert.deepEqual(await w.tool("create_folder", { name: "Q1:Q2", parent: "hb" }), { error: UNPORTABLE("A name can't contain “:”."), status: 409 });
  assert.deepEqual(await w.tool("create_folder", { name: "notes", parent: "hb" }), { error: CLASH("Notes"), status: 409 });
  assert.ok((await w.tool("create_folder", { name: "Q1:Q2", parent: "plain" })).ok, "outside a tree it is made");
});

test("renaming a folder inside a synced tree to a name that won't work, or one a folder beside it has, is refused; a change of case alone is not", async () => {
  const rows = [
    ["reports", "Q1:Q2", UNPORTABLE("A name can't contain “:”.")],
    ["reports", "notes", CLASH("Notes")],
    ["notes", "REPORTS", CLASH("Reports")],
    ["notes-reports", "COM1.md", UNPORTABLE("A name can't be “COM1”, with or without an extension, because Windows keeps it for itself.")],
  ];
  for (const [id, name, error] of rows) {
    const w = world();
    const before = w.snapshot();
    assert.deepEqual(answer(await w.post(organize, { kind: "folder", id, op: "rename", name })), { status: 409, body: { error } }, `${id} → ${name}`);
    assert.equal(w.snapshot(), before, `${id} → ${name}: nothing written`);
  }
  const trimmed = world();
  assert.deepEqual(answer(await trimmed.post(organize, { kind: "folder", id: "reports", op: "rename", name: "notes " })), { status: 409, body: { error: CLASH("Notes") } });

  const w = world();
  assert.equal((await w.post(organize, { kind: "folder", id: "reports", op: "rename", name: "REPORTS" })).status, 200, "its own name in another case");
  assert.equal(w.store.get("folders/reports").name, "REPORTS");
  assert.equal((await w.post(organize, { kind: "folder", id: "reports", op: "rename", name: "Old" })).status, 200, "a folder in the Trash is not in the way");
  // The mapped folder's own name is not a name in the repository: its path is the mapping's.
  assert.equal((await w.post(organize, { kind: "folder", id: "hb", op: "rename", name: "Hand:book" })).status, 200);
  assert.equal(w.store.get("folders/hb").name, "Hand:book");
  // Nor when it sits in a folder no tree holds, beside a folder of the name it takes.
  const nested = world({
    ...SEED,
    "folders/team": folder("team", "Team"),
    "folders/team-notes": folder("team-notes", "Notes", "team", ["team"]),
    "folders/hb": folder("hb", "Handbook", "team", ["team"], { sync: { root: "hb", conn: "c1", isRoot: true, state: "connected" } }),
  });
  assert.equal((await nested.post(organize, { kind: "folder", id: "hb", op: "rename", name: "Hand:book" })).status, 200);
  assert.equal((await nested.post(organize, { kind: "folder", id: "hb", op: "rename", name: "notes" })).status, 200);
  assert.equal(nested.store.get("folders/hb").name, "notes");
});

test("an agent renaming a folder inside a synced tree is refused in the same words", async () => {
  const w = world();
  assert.deepEqual(await w.tool("rename_folder", { id: "reports", name: "Q1:Q2" }), { error: UNPORTABLE("A name can't contain “:”."), status: 409 });
  assert.deepEqual(await w.tool("rename_folder", { id: "reports", name: "notes" }), { error: CLASH("Notes"), status: 409 });
});

test("moving a folder into a synced tree is refused once, listing its own name, a name beside it and every name inside it", async () => {
  const rows = [
    ["loose-bad", "hb", { error: RENAME_FIRST("Q1:Q2 — can't contain “:”"), names: ["Q1:Q2"], folders: [{ id: "loose-bad", name: "Q1:Q2", why: "can't contain “:”" }] }],
    ["plain-notes", "hb", { error: RENAME_FIRST("Notes — there's already a folder named “Notes” there"), names: ["Notes"], folders: [{ id: "plain-notes", name: "Notes", why: "there's already a folder named “Notes” there" }] }],
    ["guide-out", "hb", { error: RENAME_FIRST("Guide — there's already a document named “guide.md” there"), names: ["Guide"], folders: [{ id: "guide-out", name: "Guide", why: "there's already a document named “guide.md” there" }] }],
    ["loose", "hb", { error: RENAME_FIRST("Loose/Q1:Q2 — can't contain “:”"), names: ["Loose/Q1:Q2"], folders: [{ id: "loose-bad", name: "Q1:Q2", why: "can't contain “:”" }] }],
    ["dup", "hb", { error: RENAME_FIRST("notes — there's already a folder named “Notes” there; notes/x*y — can't contain “*”"), names: ["notes", "notes/x*y"], folders: [{ id: "dup", name: "notes", why: "there's already a folder named “Notes” there" }, { id: "dup-bad", name: "x*y", why: "can't contain “*”" }] }],
    // Within its own tree, the folder beside it still counts, in words that show its tab.
    ["reports", "notes", { error: CLASH("reports") }],
    ["notes-tab", "hb", { error: CLASH("Tab\\u{9}here") }],
  ];
  for (const [id, target, body] of rows) {
    const w = world();
    const before = w.snapshot();
    assert.deepEqual(answer(await w.post(organize, { kind: "folder", id, op: "move", targetFolderId: target })), { status: 409, body }, `${id} → ${target}`);
    assert.equal(w.snapshot(), before, `${id} → ${target}: nothing written`);
  }
  const w = world();
  assert.deepEqual(await w.tool("move_folder", { id: "loose-bad", parent: "hb" }), { error: RENAME_FIRST("Q1:Q2 — can't contain “:”"), status: 409 });
  const clean = await w.post(organize, { kind: "folder", id: "clean", op: "move", targetFolderId: "hb" });
  assert.equal(clean.status, 200, JSON.stringify(clean.body));
  assert.equal(w.store.get("folders/clean").parentId, "hb");
});

test("a folder already in the tree moves within it, names that came from GitHub and all", async () => {
  // A:B came from GitHub and is kept as it came (N6): moving it, or the folder holding it, types no name.
  const w = world();
  const kept = await w.post(organize, { kind: "folder", id: "kept", op: "move", targetFolderId: "hb" });
  assert.equal(kept.status, 200, JSON.stringify(kept.body));
  assert.equal(w.store.get("folders/kept").parentId, "hb");
  const v = world();
  const holder = await v.post(organize, { kind: "folder", id: "reports", op: "move", targetFolderId: "plain" });
  assert.equal(holder.status, 200, "out of the tree, nothing is asked");
  const back = await v.post(organize, { kind: "folder", id: "reports", op: "move", targetFolderId: "hb" });
  assert.equal(back.status, 409, "coming back in from outside, A:B is a name it brings");
  const u = world();
  const within = await u.post(organize, { kind: "folder", id: "notes-reports", op: "move", targetFolderId: "kept" });
  assert.equal(within.status, 200, JSON.stringify(within.body));
  // Reports still holds A:B, and moves within its tree all the same.
  const t = world();
  assert.equal((await t.post(organize, { kind: "folder", id: "notes-reports", op: "rename", name: "Archive" })).status, 200);
  const holding = await t.post(organize, { kind: "folder", id: "reports", op: "move", targetFolderId: "notes" });
  assert.equal(holding.status, 200, JSON.stringify(holding.body));
  assert.equal(t.store.get("folders/reports").parentId, "notes");
});

test("inside a synced tree a folder can't take a document's name, with or without its extension, in any case; a document not sent yet, or in the Trash, is not in the way", async () => {
  const rows = [
    [createFolder, { name: "guide", parentId: "hb" }, FOLDER_BY_DOC("guide.md")],
    [createFolder, { name: "GUIDE.MD", parentId: "hb" }, FOLDER_BY_DOC("guide.md")],
    [createFolder, { name: "Kit", parentId: "hb" }, FOLDER_BY_DOC("kit")],
    [organize, { kind: "folder", id: "notes", op: "rename", name: "Guide" }, FOLDER_BY_DOC("guide.md")],
  ];
  for (const [handler, body, error] of rows) {
    const w = world();
    const before = w.snapshot();
    assert.deepEqual(answer(await w.post(handler, body)), { status: 409, body: { error } }, JSON.stringify(body));
    assert.equal(w.snapshot(), before, `${JSON.stringify(body)}: nothing written`);
  }
  const w = world();
  assert.deepEqual(await w.tool("create_folder", { name: "guide", parent: "hb" }), { error: FOLDER_BY_DOC("guide.md"), status: 409 });
  assert.equal((await w.post(createFolder, { name: "hb-draft", parentId: "hb" })).status, 200, "a document with no file name has none to take");
  assert.equal((await w.post(createFolder, { name: "archive", parentId: "hb" })).status, 200, "a document in the Trash is not in the way");
  assert.equal((await w.post(createFolder, { name: "notes.md", parentId: "plain" })).status, 200, "outside a tree, nothing is asked");
});

test("a document with a file name moving into a synced folder is refused when a document or folder there has its name, with or without extensions, in any case", async () => {
  const rows = [
    ["loose-guide", "hb", DOC_BY_DOC("guide.md")],
    ["loose-notes", "hb", DOC_BY_FOLDER("Notes")],
  ];
  for (const [id, target, error] of rows) {
    const w = world();
    const before = w.snapshot();
    assert.deepEqual(answer(await w.post(organize, { kind: "doc", id, op: "move", targetFolderId: target })), { status: 409, body: { error } }, id);
    assert.equal(w.snapshot(), before, `${id}: nothing written`);
    const v = world();
    assert.deepEqual(await v.tool("move_document", { id, folder: target }), { error, status: 409 }, `${id} by an agent`);
  }
  const w = world();
  for (const id of ["loose-draft", "loose-fresh", "hb-guide"]) {
    const r = await w.post(organize, { kind: "doc", id, op: "move", targetFolderId: "hb" });
    assert.equal(r.status, 200, `${id}: ${JSON.stringify(r.body)}`);
    assert.equal(w.store.get(`docs/${id}`).folderId, "hb", id);
  }
  // Outside every tree, a namesake is no matter.
  assert.equal((await w.post(organize, { kind: "doc", id: "loose-notes", op: "move", targetFolderId: "plain" })).status, 200);
});

// --- A rename made on GitHub (N1, N2, N5, N7) --------------------------------

const PUSHED = "GitHub, pushed by @dana-k (1a2b3c4)";
/** GitHub acting as Handbook's owner, as a pass that takes changes in will (SPEC §27). */
const asGithub = (w, who = owner) => ({
  db: w.ops.db,
  caller: { uid: who.uid, emailLower: who.email, channel: "github", tokenId: "github:hb" },
  actor: githubActor({ ownerUid: who.uid, ownerEmail: who.email }, "hb", PUSHED),
});
const refusal = (e) => ({ status: e.status, error: e.message });

test("renameFile writes fileName and logs file.renamed, mints no version, and keeps trust", async () => {
  const w = world({
    ...SEED,
    "docs/hb-guide": { ...SEED["docs/hb-guide"], trusted: true },
    "docs/hb-guide/trust/u-reader": { at, by: "u-reader" },
  });
  const before = w.store.get("docs/hb-guide");
  await w.ops.reset();
  await renameFile(asGithub(w), "hb-guide", "Field Guide.md", { typed: false });
  const after = w.store.get("docs/hb-guide");
  assert.equal(after.fileName, "Field Guide.md");
  assert.deepEqual({ ...after, fileName: before.fileName }, before, "nothing else on the record changes: not its version, its trust or when it was updated");
  assert.equal(w.store.has("docs/hb-guide/versions/v2"), false, "no version");
  assert.ok(w.store.has("docs/hb-guide/trust/u-reader"), "a reader's own trust stays");
  const events = [...w.store.entries()].filter(([p]) => p.startsWith("docs/hb-guide/events/")).map(([, e]) => e);
  assert.equal(events.length, 1);
  assert.deepEqual({ ...events[0], at: undefined }, {
    at: undefined, type: "file.renamed", audience: "editors",
    actor: { uid: owner.uid, channel: "github", tokenId: "github:hb", via: PUSHED },
    data: { from: "guide.md", to: "Field Guide.md" },
  });
  const counts = w.ops.counts();
  assert.deepEqual([counts.batches, counts.transactions, counts.writes], [1, 0, 2], "the name and its event, in one batch");

  // The name it already has changes nothing and logs nothing.
  await renameFile(asGithub(w), "hb-guide", "Field Guide.md", { typed: false });
  assert.equal([...w.store.keys()].filter((p) => p.startsWith("docs/hb-guide/events/")).length, 1);
  // A change of case alone is a rename, and nothing else is in the way of it.
  await renameFile(asGithub(w), "hb-guide", "field guide.md", { typed: false });
  assert.equal(w.store.get("docs/hb-guide").fileName, "field guide.md");
});

test("renameFile refuses a clash, naming the other", async () => {
  const rows = [
    ["hb-kit", "GUIDE.md", DOC_BY_DOC("guide.md")],
    ["hb-kit", "guide", DOC_BY_DOC("guide.md")],
    ["hb-kit", "notes.md", DOC_BY_FOLDER("Notes")],
    ["hb-guide", "Reports", DOC_BY_FOLDER("Reports")],
  ];
  for (const [id, name, error] of rows) {
    const w = world();
    const before = w.snapshot();
    await assert.rejects(renameFile(asGithub(w), id, name, { typed: false }), (e) => (assert.deepEqual(refusal(e), { status: 409, error }, `${id} → ${name}`), true));
    assert.equal(w.snapshot(), before, `${id} → ${name}: nothing written`);
  }
  // A document in the Trash, or one never sent, is not in the way.
  const w = world();
  await renameFile(asGithub(w), "hb-kit", "archive.md", { typed: false });
  await renameFile(asGithub(w), "hb-guide", "hb-draft.md", { typed: false });
  assert.deepEqual([w.store.get("docs/hb-kit").fileName, w.store.get("docs/hb-guide").fileName], ["archive.md", "hb-draft.md"]);
});

test("renameFile keeps a name from GitHub as it came, refuses one typed that won't work everywhere, and is an editor's", async () => {
  const w = world();
  await renameFile(asGithub(w), "hb-guide", "What?.md", { typed: false });
  assert.equal(w.store.get("docs/hb-guide").fileName, "What?.md", "kept exactly");
  const v = world();
  const before = v.snapshot();
  await assert.rejects(renameFile(asGithub(v), "hb-guide", "What?.md", { typed: true }), (e) => (assert.deepEqual(refusal(e), { status: 409, error: UNPORTABLE("A name can't contain “?”.") }), true));
  await assert.rejects(renameFile(asGithub(v), "hb-guide", "a/b.md", { typed: false }), { status: 400 });
  await assert.rejects(renameFile(asGithub(v), "hb-guide", "", { typed: false }), { status: 400 });
  assert.equal(v.snapshot(), before, "nothing written");

  // An editor may; a reader may not; anybody else finds nothing there.
  const editor = { uid: "u-ed", email: "ed@example.com" };
  const reader = { uid: "u-re", email: "re@example.com" };
  const shared = { editors: [editor.email], editorMembers: [owner.email, editor.email], viewers: [reader.email], members: [owner.email, editor.email, reader.email] };
  const u = world({ ...SEED, "docs/hb-guide": { ...SEED["docs/hb-guide"], ...shared } });
  await renameFile(asGithub(u, editor), "hb-guide", "by-an-editor.md", { typed: false });
  assert.equal(u.store.get("docs/hb-guide").fileName, "by-an-editor.md");
  await assert.rejects(renameFile(asGithub(u, reader), "hb-guide", "by-a-reader.md", { typed: false }), { status: 403 });
  await assert.rejects(renameFile(asGithub(u, { uid: "u-x", email: "x@example.com" }), "hb-guide", "by-nobody.md", { typed: false }), { status: 404 });
  // In the Trash, it is frozen as for every write.
  await assert.rejects(renameFile(asGithub(world()), "hb-gone", "back.md", { typed: false }), { status: 409, detail: { trashed: true } });
  // Expired, it is renamed all the same: a name is metadata, and nothing holds it up (N7).
  const lapsed = world({ ...SEED, "docs/hb-guide": { ...SEED["docs/hb-guide"], expiresAt: Timestamp.fromMillis(Date.now() - 60_000) } });
  await renameFile(asGithub(lapsed), "hb-guide", "after-its-date.md", { typed: false });
  assert.equal(lapsed.store.get("docs/hb-guide").fileName, "after-its-date.md");
  const logged = [...lapsed.store.entries()].filter(([p]) => p.startsWith("docs/hb-guide/events/")).map(([, e]) => [e.type, e.data]);
  assert.deepEqual(logged, [["file.renamed", { from: "guide.md", to: "after-its-date.md" }]]);
  assert.equal(lapsed.store.has("docs/hb-guide/versions/v2"), false, "no version");
});

// --- A file name typed in Bikeshed (N1, N5, N6) ------------------------------

test("a document's typed file name ends in its format's extension, in any case, and the words say which", () => {
  const MD = "A Markdown document's file name ends in .md or .markdown.";
  const HTML = "An HTML document's file name ends in .html or .htm.";
  for (const name of ["notes.md", "Notes.MD", "long.markdown", "README.Markdown", "a.tar.md"]) assert.equal(extensionProblem(name, "markdown"), null, name);
  for (const name of ["page.html", "PAGE.HTM", "page.htm"]) assert.equal(extensionProblem(name, "html"), null, name);
  for (const name of ["notes", "notes.txt", "notes.html", "notes.md.txt", "notesmd", "notes.mdx"]) assert.equal(extensionProblem(name, "markdown"), MD, name);
  for (const name of ["page", "page.md", "page.markdown", "page.html5", "pagehtml"]) assert.equal(extensionProblem(name, "html"), HTML, name);
});

/** Handbook with a Markdown guide, an HTML page, a travel page beside it, and a template, each named and marked; Plain's documents carry no marker. */
const TYPED = {
  ...SEED,
  "docs/hb-guide/versions/v1": { entry: "index.md", format: "markdown" },
  "docs/hb-page": doc("hb-page", "hb", { fileName: "page.html", address: "the-page", ...inHb }),
  "docs/hb-page/versions/v1": { entry: "index.html", format: "html" },
  // Reached by its address, as the browser may name it.
  "addresses/the-page": { docId: "hb-page" },
  "docs/hb-travel": doc("hb-travel", "hb", { fileName: "travel.md", ...inHb }),
  "docs/hb-travel/versions/v1": { entry: "index.md", format: "markdown" },
  "docs/hb-tpl": doc("hb-tpl", "hb", { kind: "template", fileName: "kit-template", ...inHb }),
  "docs/hb-tpl/versions/v1": { entry: "index.md", format: "markdown" },
  // A marker with no connection is no tree.
  "docs/hb-half": doc("hb-half", "hb", { fileName: "half.md", sync: { root: "hb" } }),
  "docs/hb-half/versions/v1": { entry: "index.md", format: "markdown" },
};
const NOT_SYNCED = "Only a document in a folder synced with GitHub has a file name.";
const EDITORS_ONLY = "Only the document's editors can change its file name.";
const versionReads = (w) => w.ops.log().filter((l) => /^read docs\/[^/]+\/versions\//.test(l));

test("the fileName op renames a synced document's file and logs file.renamed", async () => {
  const w = world(TYPED);
  const before = w.store.get("docs/hb-guide");
  assert.deepEqual(answer(await w.post(organize, { kind: "doc", id: "hb-guide", op: "fileName", name: "  Field guide.md " })), { status: 200, body: { fileName: "Field guide.md" } });
  const after = w.store.get("docs/hb-guide");
  assert.deepEqual({ ...after, fileName: before.fileName }, before, "only its file name changes: not its title, its address or its version");
  assert.equal(after.fileName, "Field guide.md");
  assert.equal(w.store.has("docs/hb-guide/versions/v2"), false, "no version");
  const events = [...w.store.entries()].filter(([p]) => p.startsWith("docs/hb-guide/events/")).map(([, e]) => e);
  assert.deepEqual(events.map((e) => [e.type, e.audience, e.actor.uid, e.data]), [["file.renamed", "editors", owner.uid, { from: "guide.md", to: "Field guide.md" }]]);

  // An HTML page takes .htm; the extension's case is the person's; a document not yet sent gets its first name.
  assert.deepEqual(answer(await w.post(organize, { kind: "doc", id: "the-page", op: "fileName", name: "Page.HTM" })), { status: 200, body: { fileName: "Page.HTM" } });
  assert.equal(w.store.get("docs/hb-page").fileName, "Page.HTM");
  assert.deepEqual(answer(await w.post(organize, { kind: "doc", id: "hb-travel", op: "fileName", name: "trips.markdown" })), { status: 200, body: { fileName: "trips.markdown" } });
});

test("the fileName op refuses outside a connected tree", async () => {
  for (const id of ["loose-notes", "plain-doc", "hb-half"]) {
    const w = world(TYPED);
    const before = w.snapshot();
    assert.deepEqual(answer(await w.post(organize, { kind: "doc", id, op: "fileName", name: "renamed.md" })), { status: 409, body: { error: NOT_SYNCED } }, id);
    assert.equal(w.snapshot(), before, `${id}: nothing written`);
  }
  // A folder has a name, which rename changes.
  const w = world(TYPED);
  assert.equal((await w.post(organize, { kind: "folder", id: "notes", op: "fileName", name: "x.md" })).status, 400);
});

test("the fileName op refuses a wrong extension, a reserved stem, a path and a namesake in any case, keeping title and address", async () => {
  const rows = [
    ["hb-guide", "guide.html", 409, "A Markdown document's file name ends in .md or .markdown."],
    ["hb-guide", "guide", 409, "A Markdown document's file name ends in .md or .markdown."],
    ["the-page", "page.md", 409, "An HTML document's file name ends in .html or .htm."],
    ["hb-guide", "CON.md", 409, UNPORTABLE("A name can't be “CON”, with or without an extension, because Windows keeps it for itself.")],
    ["hb-guide", "a/b.md", 400, "A file name can't be empty or hold a “/”."],
    ["hb-guide", "   ", 400, "A file name can't be empty or hold a “/”."],
    ["hb-guide", "Travel.md", 409, DOC_BY_DOC("travel.md")],
    ["hb-guide", "TRAVEL.markdown", 409, DOC_BY_DOC("travel.md")],
    ["hb-guide", "reports.md", 409, DOC_BY_FOLDER("Reports")],
  ];
  for (const [id, name, status, error] of rows) {
    const w = world(TYPED);
    const before = w.snapshot();
    const docId = id === "the-page" ? "hb-page" : id;
    const { title, address } = w.store.get(`docs/${docId}`);
    assert.deepEqual(answer(await w.post(organize, { kind: "doc", id, op: "fileName", name })), { status, body: { error } }, `${id} → ${name}`);
    assert.equal(w.snapshot(), before, `${id} → ${name}: nothing written`);
    assert.deepEqual([w.store.get(`docs/${docId}`).title, w.store.get(`docs/${docId}`).address], [title, address], `${id} → ${name}: title and address as they were`);
  }
  // Somebody who may only read it is told who may, and somebody it isn't shared with finds nothing.
  const reader = { uid: "u-re", email: "re@example.com", email_verified: true };
  const shared = world({ ...TYPED, "docs/hb-guide": { ...TYPED["docs/hb-guide"], viewers: [reader.email], members: [owner.email, reader.email] } });
  const asReader = (w, body) => withFakeAdmin({ db: w.ops.db, sessions: { r: reader } }, () => invoke(organize, { headers: { cookie: "__session=r" }, body }));
  const readerBefore = shared.snapshot();
  assert.deepEqual(answer(await asReader(shared, { kind: "doc", id: "hb-guide", op: "fileName", name: "mine.md" })), { status: 403, body: { error: EDITORS_ONLY } });
  assert.equal(shared.snapshot(), readerBefore, "a reader writes nothing");
  assert.equal((await asReader(world(TYPED), { kind: "doc", id: "hb-guide", op: "fileName", name: "mine.md" })).status, 404);
  // Open editing lets anybody signed in change its words and title, never its file name: renameFile takes only its editors.
  const open = world({ ...TYPED, "docs/hb-guide": { ...TYPED["docs/hb-guide"], visibility: "public", publicEdit: true } });
  assert.equal((await asReader(open, { kind: "doc", id: "hb-guide", op: "rename", name: "Retitled by a passer-by" })).status, 200, "open editing renames its title");
  assert.deepEqual(answer(await asReader(open, { kind: "doc", id: "hb-guide", op: "fileName", name: "mine.md" })), { status: 403, body: { error: EDITORS_ONLY } });
  assert.equal(open.store.get("docs/hb-guide").fileName, "guide.md", "its file name as it was");
  await assert.rejects(renameFile({ db: open.ops.db, caller: { uid: reader.uid, emailLower: reader.email }, actor: { uid: reader.uid, email: reader.email, channel: "web" } }, "hb-guide", "mine.md", { typed: true }), (e) => (assert.deepEqual(refusal(e), { status: 403, error: EDITORS_ONLY }), true));
  // In the Trash, it is frozen as for every write.
  assert.equal((await world(TYPED).post(organize, { kind: "doc", id: "hb-gone", op: "fileName", name: "back.md" })).status, 409);
});

test("a name refused as taken names what holds it only to somebody who can open that, whether a file or a folder is renamed", async () => {
  // An editor of one document and one folder in Handbook, and of nothing beside them.
  const ed = { uid: "u-ed", email: "ed@example.com", email_verified: true };
  const given = { ...emptyGrants(), editors: [ed.email] };
  const shared = { ...given, ...computeMembership(owner.email, given, null, new Map()) };
  const seed = { ...TYPED, "docs/hb-guide": { ...TYPED["docs/hb-guide"], ...shared }, "folders/notes": { ...TYPED["folders/notes"], ...shared } };
  const asEditor = (w, body) => withFakeAdmin({ db: w.ops.db, sessions: { r: ed } }, () => invoke(organize, { headers: { cookie: "__session=r" }, body }));
  const HIDDEN = "Something you can't open already has that name there. Names inside a folder synced with GitHub can't match, with or without an extension, in any letter case.";
  for (const body of [
    { kind: "doc", id: "hb-guide", op: "fileName", name: "Travel.md" },
    { kind: "doc", id: "hb-guide", op: "fileName", name: "reports.md" },
    { kind: "folder", id: "notes", op: "rename", name: "REPORTS" },
    { kind: "folder", id: "notes", op: "rename", name: "travel" },
  ]) {
    const w = world(seed);
    const before = w.snapshot();
    assert.deepEqual(answer(await asEditor(w, body)), { status: 409, body: { error: HIDDEN } }, JSON.stringify(body));
    assert.equal(w.snapshot(), before, "nothing written");
  }
  // One they can open is named, as it is to its owner, and a free name is taken.
  const open = world({ ...seed, "docs/hb-travel": { ...TYPED["docs/hb-travel"], ...shared } });
  assert.deepEqual(answer(await asEditor(open, { kind: "doc", id: "hb-guide", op: "fileName", name: "Travel.md" })), { status: 409, body: { error: DOC_BY_DOC("travel.md") } });
  assert.deepEqual(answer(await asEditor(open, { kind: "doc", id: "hb-guide", op: "fileName", name: "trips.md" })), { status: 200, body: { fileName: "trips.md" } });
});

test("the fileName op answers somebody open editing lets in the same of a synced document and an unsynced one, frozen or not, and an editor what is wrong", async () => {
  const passer = { uid: "u-pa", email: "pa@example.com", email_verified: true };
  const ask = async (id, more = {}, session = passer) => {
    const w = world({ ...TYPED, [`docs/${id}`]: { ...TYPED[`docs/${id}`], visibility: "public", publicEdit: true, ...more } });
    const before = w.snapshot();
    await w.ops.reset();
    const got = answer(await withFakeAdmin({ db: w.ops.db, sessions: { r: session } }, () => invoke(organize, { headers: { cookie: "__session=r" }, body: { kind: "doc", id, op: "fileName", name: "mine.txt" } })));
    const reads = w.ops.counts().reads;
    assert.equal(w.snapshot(), before, `${id}: nothing written`);
    return { ...got, reads };
  };
  assert.ok(TYPED["docs/hb-guide"].sync && !TYPED["docs/plain-doc"].sync, "one synced, one not");
  const synced = await ask("hb-guide");
  assert.deepEqual([synced.status, synced.body], [403, { error: EDITORS_ONLY }]);
  assert.deepEqual(await ask("plain-doc"), synced, "the same answer for the same reads");
  // Past its date, the same of both too.
  const expired = { expiresAt: Timestamp.fromMillis(Date.now() - 60_000) };
  assert.deepEqual(await ask("plain-doc", expired), await ask("hb-guide", expired));
  // Its owner keeps each refusal, and a frozen one says the same of both.
  const own = async (id, more) => (({ status, body }) => ({ status, body }))(await ask(id, more, { uid: owner.uid, email: owner.email, email_verified: true }));
  assert.deepEqual(await own("hb-guide"), { status: 409, body: { error: "A Markdown document's file name ends in .md or .markdown." } });
  assert.deepEqual(await own("plain-doc"), { status: 409, body: { error: NOT_SYNCED } });
  const frozen = await own("hb-guide", expired);
  assert.equal(frozen.status, 409);
  assert.match(JSON.stringify(frozen.body), /expired/);
  assert.deepEqual(await own("plain-doc", expired), frozen);
});

test("a template's file name takes no extension rule, and only a typed document's rename reads its version", async () => {
  const w = world(TYPED);
  await w.ops.reset();
  assert.deepEqual(answer(await w.post(organize, { kind: "doc", id: "hb-tpl", op: "fileName", name: "Field kit" })), { status: 200, body: { fileName: "Field kit" } });
  assert.equal(w.store.get("docs/hb-tpl").fileName, "Field kit");
  assert.deepEqual(versionReads(w), [], "a template is a directory: no version is read");
  // Still a name that works on every computer.
  assert.deepEqual(answer(await w.post(organize, { kind: "doc", id: "hb-tpl", op: "fileName", name: "Kit:2" })), { status: 409, body: { error: UNPORTABLE("A name can't contain “:”.") } });

  await w.ops.reset();
  assert.equal((await w.post(organize, { kind: "doc", id: "hb-guide", op: "fileName", name: "field-guide.md" })).status, 200);
  assert.deepEqual(versionReads(w), ["read docs/hb-guide/versions/v1"], "a document's typed name is judged by its current version's format");

  // A name from GitHub is kept as it came, its extension too, and reads no version.
  await w.ops.reset();
  await renameFile(asGithub(w), "hb-travel", "travel.txt", { typed: false });
  assert.equal(w.store.get("docs/hb-travel").fileName, "travel.txt");
  assert.deepEqual(versionReads(w), []);
  // renameFile typed for a document refuses the wrong extension itself, whoever calls it.
  await assert.rejects(renameFile(asGithub(w), "hb-travel", "travel.html", { typed: true }), (e) => (assert.deepEqual(refusal(e), { status: 409, error: "A Markdown document's file name ends in .md or .markdown." }), true));
  assert.equal(await renameFile(asGithub(w), "hb-travel", " trips.md ", { typed: true }), "trips.md", "it answers the name it wrote");
});

test("organizeFolder with typed false keeps a folder's name from GitHub as it came, and still refuses a namesake", async () => {
  const ctx = (w) => asGithub(w);
  for (const name of ["Q1:Q2", "Notes ", "x".repeat(150)]) {
    const w = world();
    await organizeFolder(ctx(w), "reports", "rename", { name }, { typed: false });
    assert.equal(w.store.get("folders/reports").name, name, JSON.stringify(name));
  }
  const typed = world();
  await assert.rejects(organizeFolder(ctx(typed), "reports", "rename", { name: "Q1:Q2" }), (e) => (assert.deepEqual(refusal(e), { status: 409, error: UNPORTABLE("A name can't contain “:”.") }), true));
  await assert.rejects(organizeFolder(ctx(typed), "reports", "rename", { name: "x".repeat(150) }), { status: 400 });
  await organizeFolder(ctx(typed), "reports", "rename", { name: " Trimmed " });
  assert.equal(typed.store.get("folders/reports").name, "Trimmed", "a typed name is trimmed, as ever");
  const clash = world();
  await assert.rejects(organizeFolder(ctx(clash), "reports", "rename", { name: "notes" }, { typed: false }), (e) => (assert.deepEqual(refusal(e), { status: 409, error: CLASH("Notes") }), true));
  await assert.rejects(organizeFolder(ctx(clash), "reports", "rename", { name: "a/b" }, { typed: false }), { status: 400 });
});

test("moveDocument with a name from GitHub moves and renames in one write, judging the new name where it goes, and logs both (ruling R88)", async () => {
  const w = world();
  await w.ops.reset();
  await moveDocument(asGithub(w), "hb-guide", "reports", { fileName: "Field Guide.md" });
  const d = w.store.get("docs/hb-guide");
  assert.deepEqual([d.folderId, d.fileName], ["reports", "Field Guide.md"]);
  const events = [...w.store.entries()].filter(([p]) => p.startsWith("docs/hb-guide/events/")).map(([, e]) => [e.type, e.data, e.actor.channel]);
  assert.deepEqual(events, [["doc.moved", { from: "hb", to: "reports" }, "github"], ["file.renamed", { from: "guide.md", to: "Field Guide.md" }, "github"]]);
  const alone = world();
  await alone.ops.reset();
  await moveDocument(asGithub(alone), "hb-guide", "reports");
  const [both, moved] = [w.ops.counts(), alone.ops.counts()];
  assert.deepEqual([both.transactions, both.batches], [moved.transactions, moved.batches], "the name and its event ride in the move's own transaction: no write of their own");
  // The name it takes is the one judged there: kit's directory form clashes in Handbook, never its old one.
  const v = world();
  const before = v.snapshot();
  await assert.rejects(moveDocument(asGithub(v), "loose-fresh", "hb", { fileName: "Kit.md" }), (e) => (assert.deepEqual(refusal(e), { status: 409, error: DOC_BY_DOC("kit") }), true));
  await assert.rejects(moveDocument(asGithub(v), "hb-guide", "reports", { fileName: "a/b.md" }), { status: 400 });
  assert.equal(v.snapshot(), before, "nothing written");
  // Its old name, free where it goes, is no matter, and the name it already has is no rename.
  const u = world();
  await moveDocument(asGithub(u), "loose-guide", "reports", { fileName: "Guide.html" });
  assert.deepEqual([...u.store.entries()].filter(([p]) => p.startsWith("docs/loose-guide/events/")).map(([, e]) => e.type), ["doc.moved"]);
});

test("moveDocument refuses a frozen document, with a name from GitHub as without, and writes nothing", async () => {
  const lapsed = { ...SEED, "docs/hb-guide": { ...SEED["docs/hb-guide"], expiresAt: Timestamp.fromMillis(Date.now() - 60_000) } };
  for (const [label, seed, id, detail] of [["in the Trash", SEED, "hb-gone", { trashed: true }], ["past its date", lapsed, "hb-guide", { expired: true }]]) {
    for (const opts of [{}, { fileName: "moved.md" }]) {
      const w = world(seed);
      const before = w.snapshot();
      await assert.rejects(moveDocument(asGithub(w), id, "reports", opts), (e) => (assert.deepEqual([e.status, e.detail], [409, detail], label), true));
      assert.equal(w.snapshot(), before, `${label} ${JSON.stringify(opts)}: nothing written`);
    }
  }
});

test("moveDocument answers 404 for a document or folder that is gone, and writes nothing", async () => {
  const w = world();
  const before = w.snapshot();
  await assert.rejects(moveDocument(asGithub(w), "hb-never", "reports", { fileName: "x.md" }), { status: 404 });
  await assert.rejects(moveDocument(asGithub(w), "hb-guide", "gone-folder", { fileName: "x.md" }), { status: 404, message: "destination folder not found" });
  assert.equal(w.snapshot(), before, "nothing written");
});

test("moveDocument stamps the actor's fields on everything it logs", async () => {
  const w = world();
  await moveDocument(asGithub(w), "hb-guide", "reports", { fileName: "Field Guide.md" });
  const logged = [...w.store.entries()].filter(([p]) => p.startsWith("docs/hb-guide/events/")).map(([, e]) => [e.type, e.actor]);
  const actor = { uid: owner.uid, channel: "github", tokenId: "github:hb", via: PUSHED };
  assert.deepEqual(logged, [["doc.moved", actor], ["file.renamed", actor]]);
});

test("organizeFolder moving a folder with GitHub's name gives it both in one write, judging the name where it goes (ruling R88)", async () => {
  const w = world();
  await organizeFolder(asGithub(w), "notes-reports", "move", { parent: "hb" }, { typed: false, name: "Archive" });
  const f = w.store.get("folders/notes-reports");
  assert.deepEqual([f.parentId, f.name], ["hb", "Archive"]);
  const v = world();
  const before = v.snapshot();
  // Reports is beside it in Handbook, in another case: refused, nothing written, neither the move nor the name.
  await assert.rejects(organizeFolder(asGithub(v), "notes-reports", "move", { parent: "hb" }, { typed: false, name: "REPORTS" }), (e) => (assert.deepEqual(refusal(e), { status: 409, error: CLASH("Reports") }), true));
  assert.equal(v.snapshot(), before, "nothing written");
  // A move whose arguments name a name, as an agent's may, renames nothing: only the option does.
  const u = world();
  await organizeFolder(asGithub(u), "notes-reports", "move", { parent: "reports", name: "Ignored" }, { typed: false });
  assert.equal(u.store.get("folders/notes-reports").name, "reports");
});

test("a sync pass's moves and renames refuse, writing nothing, when what the transaction reads is not what the pass read (ruling R87)", async () => {
  const moved = () => "it moved or was renamed in Bikeshed since this pass read it";
  const rows = [
    ["moveDocument", (w) => moveDocument(asGithub(w), "hb-guide", "reports", { unless: moved })],
    ["moveDocument with a name", (w) => moveDocument(asGithub(w), "hb-guide", "reports", { fileName: "x.md", unless: moved })],
    ["renameFile", (w) => renameFile(asGithub(w), "hb-guide", "x.md", { typed: false, unless: moved })],
    ["organizeFolder move", (w) => organizeFolder(asGithub(w), "notes-reports", "move", { parent: "reports" }, { typed: false, unless: moved })],
    ["organizeFolder rename", (w) => organizeFolder(asGithub(w), "reports", "rename", { name: "Records" }, { typed: false, unless: moved })],
  ];
  for (const [label, act] of rows) {
    const w = world();
    const before = w.snapshot();
    await assert.rejects(act(w), (e) => (assert.deepEqual([e.status, e.message, e.detail], [409, moved(), { changed: true }], label), true));
    assert.equal(w.snapshot(), before, `${label}: nothing written`);
  }
  // What the transaction reads is what the judgement sees: the record as it stands, never the pass's copy.
  const w = world();
  const seen = [];
  await renameFile(asGithub(w), "hb-guide", "x.md", { typed: false, unless: (cur) => (seen.push(cur.fileName), null) });
  await organizeFolder(asGithub(w), "reports", "rename", { name: "Records" }, { typed: false, unless: (cur) => (seen.push(cur.name), null) });
  assert.deepEqual(seen, ["guide.md", "Reports"]);
  assert.deepEqual([w.store.get("docs/hb-guide").fileName, w.store.get("folders/reports").name], ["x.md", "Records"]);
});

/**
 * A document moving costs what it did at 8909692f, before the document checks,
 * unless it has a file name and goes into a synced folder (O3). The world is
 * the one measured: b, holding the folder notes and a document notes.md;
 * Handbook, synced; m, never sent; f, named notes.md while it was in a tree.
 */
test("a document moving outside every tree, or never sent, costs exactly what it did", async () => {
  const measured = {
    "folders/b": folder("b", "b"),
    "folders/b-notes": folder("b-notes", "notes", "b", ["b"]),
    "docs/b-doc": doc("b-doc", "b", { fileName: "notes.md" }),
    "folders/hb": folder("hb", "Handbook", null, [], { sync: { root: "hb", conn: "c1", isRoot: true, state: "connected" } }),
    "docs/m": doc("m", null), "docs/m/versions/v1": { entry: "index.html" },
    "docs/f": doc("f", null, { fileName: "notes.md" }), "docs/f/versions/v1": { entry: "index.html" },
  };
  const HTTP = { reads: 8, writes: 5, transactions: 2, batches: 0 };
  const MCP = { reads: 11, writes: 5, transactions: 2, batches: 0 };
  // Marked by the move, its answer's access.github reads its mapping's root and connection: the two reads a marked item costs.
  const MCP_SYNCED = { ...MCP, reads: MCP.reads + 2 };
  const rows = [
    ["a document never sent, into an unsynced folder", (w) => w.post(organize, { kind: "doc", id: "m", op: "move", targetFolderId: "b" }), HTTP],
    ["a named document, into an unsynced folder holding its namesakes", (w) => w.post(organize, { kind: "doc", id: "f", op: "move", targetFolderId: "b" }), HTTP],
    ["a document never sent, into a synced folder", (w) => w.post(organize, { kind: "doc", id: "m", op: "move", targetFolderId: "hb" }), HTTP],
    ["an agent moves a document never sent, into an unsynced folder", (w) => w.tool("move_document", { id: "m", folder: "b" }), MCP],
    ["an agent moves a named document, into an unsynced folder holding its namesakes", (w) => w.tool("move_document", { id: "f", folder: "b" }), MCP],
    ["an agent moves a document never sent, into a synced folder", (w) => w.tool("move_document", { id: "m", folder: "hb" }), MCP_SYNCED],
  ];
  for (const [label, act, cost] of rows) {
    const w = world(measured);
    const r = await act(w);
    assert.ok(r.status === 200 || r.ok, `${label}: ${JSON.stringify(r.body ?? r.error)}`);
    assert.deepEqual(w.ops.counts(), cost, label);
  }
});

/**
 * Outside every synced tree, names that would be refused inside one are taken,
 * and each path costs what it cost at 75c5fc9d, before these checks (O2, O3).
 * A folder's move costs four reads more since 0.50.0, which asks which
 * documents filed there by other people give its people access (ADR 0055).
 * The world is the O3 test's shape: a, holding a1 and a2, and b.
 */
test("outside every synced tree the same names are taken, at exactly the cost they had before", async () => {
  const plain = {
    "folders/a": folder("a", "a"), "folders/a1": folder("a1", "a1", "a", ["a"]), "folders/a2": folder("a2", "a2", "a", ["a"]), "folders/b": folder("b", "b"),
  };
  const rows = [
    ["rename a folder at the root to Q1:Q2", (w) => w.post(organize, { kind: "folder", id: "a", op: "rename", name: "Q1:Q2" }), { reads: 3, writes: 1, transactions: 0, batches: 0 }],
    ["rename a1 to A2, beside a2", (w) => w.post(organize, { kind: "folder", id: "a1", op: "rename", name: "A2" }), { reads: 5, writes: 1, transactions: 0, batches: 0 }],
    ["create A1 beside a1", (w) => w.post(createFolder, { name: "A1", parentId: "a" }), { reads: 1, writes: 1, transactions: 0, batches: 0 }],
    ["create CON in a", (w) => w.post(createFolder, { name: "CON", parentId: "a" }), { reads: 1, writes: 1, transactions: 0, batches: 0 }],
    ["create Q1:Q2 at the root", (w) => w.post(createFolder, { name: "Q1:Q2" }), { reads: 0, writes: 1, transactions: 0, batches: 0 }],
    ["move a1 into b", (w) => w.post(organize, { kind: "folder", id: "a1", op: "move", targetFolderId: "b" }), { reads: 15, writes: 2, transactions: 1, batches: 0 }],
    ["an agent creates A1 beside a1", (w) => w.tool("create_folder", { name: "A1", parent: "a" }), { reads: 1, writes: 1, transactions: 0, batches: 0 }],
    ["an agent renames a1 to A2", (w) => w.tool("rename_folder", { id: "a1", name: "A2" }), { reads: 5, writes: 1, transactions: 0, batches: 0 }],
  ];
  for (const [label, act, cost] of rows) {
    const w = world(plain);
    const r = await act(w);
    assert.ok(r.status === 200 || r.ok, `${label}: ${JSON.stringify(r.body ?? r.error)}`);
    assert.deepEqual(w.ops.counts(), cost, label);
  }
  // A folder already holding a name that won't work moves between unsynced folders too.
  const w = world();
  assert.equal((await w.post(organize, { kind: "folder", id: "loose", op: "move", targetFolderId: "clean" })).status, 200);
  assert.equal((await w.post(createFolder, { name: "notes", parentId: "plain" })).status, 200);
  assert.equal((await w.post(organize, { kind: "folder", id: "clean-sub", op: "rename", name: "Q1:Q2" })).status, 200);
});
