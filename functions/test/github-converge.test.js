// SPDX-License-Identifier: Apache-2.0
// Both sides converge, and nothing is overwritten, whatever order edits, pushes, new files, kicks, crashes, the breaker's answers and pull requests come in: 200 seeded interleavings over the fake GitHub, and every seed a fresh search found failing (SPEC §27).

/**
 * Each seed builds the same world: one connection holding two mappings, Ana's
 * Handbook at `docs` and Ben's notes at `ben`, so a commit for one moves the
 * head under the other. Ana's folder also holds a document of Ben's that she
 * edits, so GitHub's rename of it where it is comes in, and a removal or a
 * move waits for its owner. Sam
 * keeps three documents outside every tree, shared with both, and Ben can
 * edit Ana's Guides, so Ana and Ben each list them in folders of their own or
 * in Guides, giving those folders' people a role or nobody anything
 * (ADR 0055). GitHub also has three pages that come in loose (SPEC §27,
 * lib/github/shown.ts): two of Ana's that show one picture, the first by
 * path writing it and the other holding a copy, and one of Ben's showing its
 * own. It then runs 20 steps drawn from a seeded generator, each chosen
 * among what the world allows at that moment: an edit, a new document, a
 * draft, the Trash, a restore, a move, a rename, a listing added, moved or
 * taken out, or the editor in Bikeshed; a picture a loose page shows
 * changed there, on the page that writes it or one holding a copy, or taken
 * out of its version; a document of the name a page new on GitHub has,
 * named then or by the send (ruling 4b-R30); an edit, a rename, a move or a
 * removal on GitHub, of a document, a directory or a mapping's whole folder,
 * and a move of a listing the mapping's owner made of somebody else's; new
 * files on GitHub, a loose page, showing a picture half the time, a bundle,
 * a directory of pages, a page in another letter case beside one, or one new
 * page renamed before it came in; a picture changed or removed on GitHub; a
 * line of .bikeshedignore added or taken out; ruling 4b-R35's orderings, a
 * never-sent file changed in Bikeshed while GitHub edits the page, then a
 * pass, one that hands over before its send or one the breaker pauses, then
 * GitHub changing that file; either answer to the breaker; and a pass, a
 * kick, a duplicated or dropped kick, or a pass that dies after a chosen
 * write, after a new page's reservation or its document's batch, or once
 * its commit is in, the window between a send's copy refresh and its
 * records. Each standing pause is then answered, a `deletes` one by a
 * seeded choice and a `path-gone` one by Put back, and passes run until one
 * changes nothing.
 *
 * Every file either side writes names its document on its first line, so
 * where GitHub has each document is read from the branch itself, never from
 * Bikeshed's records, and every file's text is new, so a version's page tells
 * whether GitHub ever had it. A page new on GitHub names the document it
 * becomes by the word it came with; a picture names none, so where a loose
 * page has one is read from its record.
 *
 * After each step: no version GitHub's change made replaced one GitHub never
 * had, or a draft, or a document in the Trash; nothing went to the Trash, or
 * out of the folder somebody listed it in, that GitHub still had, but one
 * GitHub renamed while .bikeshedignore left it alone (SPEC §27 "As it
 * stands"); a document
 * in the Trash that GitHub changed, or moved away from where its record
 * places it, keeps that copy and its record, a conflict and never a
 * departure (rulings R69, R72); a pass never moved the home of a document
 * somebody listed here, and moved a listing only as the owner of the mapping
 * it landed in (P2); no two documents claim one path; Bikeshed moved a document's files on GitHub only
 * where Bikeshed had moved it, and wrote none of a document with nowhere to
 * sync from; a pass that leaves a mapping paused changed nothing of it; and
 * many deletions, listings taken out among them, went only on Put them in the
 * Trash, about the folder as GitHub had it. And for new files: no version
 * GitHub's change made replaced or dropped any file whose bytes GitHub never
 * had, a copy changed in Bikeshed or a file .bikeshedignore leaves out
 * (ruling 4b-R35); a pass never touched what GitHub alone has, a page not
 * yet in, a copy moved across mappings, a picture no record holds; Bikeshed
 * never deleted a file a loose page keeps, nor committed a copy: what goes
 * to a path several pages show is its writer's. At the end: every live document
 * is synced, with the same files on both sides, a listed one at its listing's
 * path, sent in part for what .bikeshedignore leaves out or a copy changed in
 * Bikeshed, refused for a line or a name that still stands, or held for a
 * reason that still holds; one with nowhere to sync from
 * is not on GitHub at all, whatever GitHub did to it (ruling R64); no
 * document is on GitHub twice; every page under a mapping is a document,
 * inside one, not synced and saying so, or left out; nothing is still
 * arriving and no reservation outlives the passes; every document that came
 * in is synced, a copy moved across mappings as a new one in the folder
 * GitHub put it in (ruling R85), unless its own document lays itself out
 * there through its own listing, identical (ruling 4b-R57); and one more pass
 * writes nothing to either side.
 *
 * Stage 5b's README pointer (decision 5): some steps take a README's name
 * instead, on either side, a second beside a first among them
 * (`readmeVariant`); at the end every folder of a live tree points at the
 * README its documents name, and no folder outside every tree at any
 * (`checkReadmes`), and the last pass writes no folder at all.
 *
 * Stage 5a's conflicts (calls 2 to 10): a seed draws its world first, Ben's
 * notes Ana's in one of four, so GitHub's move between the two mappings is
 * followed (ruling R85), and in one of four the Handbook connected through
 * connecting itself while GitHub has the same copies of three documents,
 * one side then changing one before the first pass. Steps change a document
 * on both sides at once, mostly followed by a pass and what a person does
 * with the pull request that opens: merge it as GitHub's three methods,
 * resolving what conflicts, or not; close it, as a person or a bot whose
 * webhook comes, never comes or comes late; push to its branch or press
 * Update branch; delete its branch; reopen it; or Bikeshed's copy changes
 * again, or goes to the Trash. A mapping is paused by hand and resumed, once
 * as ruling 5a-R10's path: a page sent, its mapping paused, the other's send
 * moving the head on, GitHub renaming the page, the mapping resumed. After
 * each step besides: no Bikeshed copy is dropped, a draft or a version
 * GitHub never had, but by a merge or a person's close of the pull request
 * that carried it, a close with no closer kept for it counting as a
 * person's only once its two minutes' grace is over, and a settle drops the
 * draft it carried in the pass it settles, judged by that pass alone; no
 * document a pull request carries, or a pass found changed on both sides,
 * is sent to the connected branch; no document has two pull requests open;
 * and a branch of Bikeshed's a person's commit heads is never deleted. At the end, every pull request open is merged or closed
 * by a person, again until none opens: none is left open, no record names
 * one but one whose settling waits on a hold that stands, no branch of
 * Bikeshed's is left but one a person's commit heads; a document held
 * `editing` holds nothing a pull request could carry. A second copy a
 * person's own resolution of a merge kept, at a path the pull request
 * deleted, is theirs, never Bikeshed's writing a document twice.
 *
 * Where a document syncs from is worked out here from its records alone, as
 * ruling R45 says it: its home folder when that is in a live tree, otherwise
 * the oldest listing in one whose folder its grants name. A copy of a
 * directory document is a place holding its page: its other files somewhere
 * without it are files no page shows, never a second copy (ruling R68). A
 * hold that names a place reads the place its record keeps for GitHub's
 * rename, `moved`, when there is one, and that is where GitHub has it. Where
 * Bikeshed has a document differs from its record by Bikeshed's change only
 * when Bikeshed moved or filed it since its record last placed it: a place a
 * pass reached following GitHub, its folder's or its own, is GitHub's
 * (ruling R93).
 */

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { readdirSync, readFileSync } = require("node:fs");
const { join } = require("node:path");
const { Timestamp } = require("firebase-admin/firestore");
const { useWorldEnv, world, gitSha, C, CONN, MIN, at, IN, folder, account, owned } = require("./github-world.js");

useWorldEnv();

const lib = {
  publish: () => require("../lib/lib/publish.js"),
  trash: () => require("../lib/lib/trash.js"),
  management: () => require("../lib/lib/management.js"),
  mappings: () => require("../lib/lib/github/mappings.js"),
  reconcile: () => require("../lib/lib/github/reconcile.js"),
  client: () => require("../lib/lib/github/client.js"),
  lease: () => require("../lib/lib/github/lease.js"),
  inbound: () => require("../lib/lib/github/inbound.js"),
  names: () => require("../lib/lib/github/names.js"),
  placements: () => require("../lib/lib/placements.js"),
  folders: () => require("../lib/lib/folders.js"),
  ids: () => require("../lib/lib/github/ids.js"),
  conflicts: () => require("../lib/lib/github/conflicts.js"),
};

const RANGE = 200;
const STEPS = 28;
const FIRST_SEED = 20261204;
/**
 * Seeds fresh searches found failing, kept since: what each found is fixed, in the product or in what these checks know (the stage's
 * final review: rulings 4b-R54 to 4b-R59, and the checks' own precision for a page back from the Trash, a dead pass's commit, a
 * listing's name, a rename made while ignored, a dead pass's write-ahead, and a document's own listing where GitHub moved its copy),
 * and stage 5a's: a document in the Trash whose folder .bikeshedignore leaves alone keeps its conflict with GitHub's move, a folder
 * no pass read follows GitHub's rename of what Bikeshed last sent it (ruling 5a-R10), a listing that moves no document's place, and
 * pull requests answered at the end; and the 93000000 search's, each class it found fixed in the product or in these checks'
 * precision; the 94000000 search's move raced by a pass that sent it; the 95000000 search's merged branch made again for the next
 * pull request, and a pull request Bikeshed let go of that a person reopened and merged; and stage 6a's listing GitHub moves back,
 * before its record catches up, to a place a pass followed it to, or from there to its record's own place, and what a pull request
 * merged or closed and let go of as stale leaves on GitHub, its record's from then on: never written beside, holding its own document
 * taken-on-github, or new beside one in the Trash; a close in its grace holding the send; a settle that finds the page where GitHub
 * moved it; GitHub's move of a file a taken pull request is open for, its claim moving with it; a pull request whose record
 * .bikeshedignore leaves alone, finished as when its document leaves sync, never left for a settle that can't come; GitHub's
 * move into a place the line leaves alone, read as a removal as it stands; a pull request reopened and merged after a pass marked it
 * closed, weighed as the merge it is; and these checks' own precision for a settle judged by a later send of the same bytes, a
 * name refused beside a record kept in the Trash or refused, a second copy a person's merge resolution kept, GitHub's move back
 * from where a pass followed it, a copy left where .bikeshedignore matched when Bikeshed moved its document away, and a document
 * leaving for another tree whose status a crash left saying conflict after its pull request was let go of (ruling R64). Most were found
 * on an earlier generator, so their seed now draws another list: where the list that found a class was kept, it is a fixture
 * (`FIXTURES`), and its seed is no longer here; the unit tests named for each class hold its cause either way.
 */
const FOUND_SEEDS = [
  40000034, 40002244, 40000062, 40000865, 40001439, 40001872, 40004071, 40000583, 40002037, 40003649, 40002490, 50002015,
  50002298, 50002342, 50002499, 60000247, 60001324, 60001618, 80000667, 70001489, 91000064, 91000115, 91000263, 91000292,
  91000561, 91000945, 93000058, 93000066, 93000082, 93000495, 93000559, 93000656, 93000842, 93000938, 93001249, 93001344,
  93001345, 93001475, 93001535, 93001744, 93001862, 93001900, 93001943, 93002014, 93002071, 93002227, 93002260, 93002383,
  93002566, 93002598, 94000721, 95000193, 95000206, 94002684, 96001258, 95000210, 96000249, 96000324, 96000131, 96000635, 96000678,
  97000169, 97001185, 97001836, 96001132, 95000016, 97001417, 96000141, 95000053, 95000391, 96000801, 97001235, 97001497, 97000625,
  97000310, 98000286, 98000315, 98001201, 98001343, 99000491, 99300024,
];
/**
 * Step lists searches found failing, kept as they were drawn, each with its seed (fixtures/converge): each is replayed through
 * `runSeed(seed, steps)`, the seed still drawing its world and the answers at the end, so a change to what a seed draws never loses
 * what a list found. Each list's class is fixed, in the product or in these checks, and its `$comment` says which and where. A list
 * whose class is still open is not kept here. A few are written by hand to reach a check no drawn seed meets, and say so.
 */
const FIXTURE_DIR = join(__dirname, "fixtures", "converge");
const FIXTURES = readdirSync(FIXTURE_DIR)
  .filter((f) => f.endsWith(".json"))
  .sort()
  .map((f) => JSON.parse(readFileSync(join(FIXTURE_DIR, f), "utf8")));
/** `ONE_SEED=<seed>` runs that seed alone, to trace one failure; the coverage tests below are skipped then, since one seed meets few steps. */
const ONE_SEED = process.env.ONE_SEED ? Number(process.env.ONE_SEED) : undefined;
/** The seeds run, every one of the range from the first and every one found: none is ever left out. */
const SEED_LIST = ONE_SEED !== undefined ? [ONE_SEED] : [...Array.from({ length: RANGE }, (_, i) => FIRST_SEED + i), ...FOUND_SEEDS];
const SEEDS = SEED_LIST.length;

/** A 32-bit generator (mulberry32), as the outbound plan's properties use: every seed has its own long sequence. */
function prng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The two mappings: each root folder, its path on the branch, and whose it is. Ben's notes are Ana's in a seed that draws one owner
 * for both (`startWorld`), so GitHub's move from one into the other is followed (ruling R85).
 */
const ROOTS = { hb: { path: "docs", who: "ana" }, "ben-notes": { path: "ben", who: "ben" } };
const PEOPLE = { ana: { uid: "u-ana", email: "ana@example.com" }, ben: { uid: "u-ben", email: "ben@example.com" }, sam: { uid: "u-sam", email: "sam@example.com" } };
const whoOf = (uid) => Object.keys(PEOPLE).find((k) => PEOPLE[k].uid === uid) ?? "ana";
/** Sam's documents, each shared with Ana and Ben, and Ben's in Ana's folder, which Ana may list: who may list each. */
const LISTERS = { s1: ["ana", "ben"], s2: ["ana", "ben"], s3: ["ana", "ben"], bd: ["ana"] };
const ROLES = ["editor", "suggester", "viewer", "none"];

const dirOf = (p) => p.slice(0, Math.max(p.lastIndexOf("/"), 0));
const baseOf = (p) => p.slice(p.lastIndexOf("/") + 1);
const keyOf = (p) => p.normalize("NFC").toLowerCase();
const sha1 = (s) => createHash("sha1").update(s).digest("hex");
const rootOfPath = (p) => Object.keys(ROOTS).find((r) => p === ROOTS[r].path || p.startsWith(`${ROOTS[r].path}/`));

/** A page names its document on its first line, and any other file of a directory document on its first word after `aux`. */
const pageText = (id, tok) => `# ${id}\n\n${tok}\n`;
const auxText = (id, tok) => `aux ${id} ${tok}\n`;
/** Front matter, which a page new on GitHub carries for its title, so its title can change and the word naming it not. */
const FRONT = /^---\n[\s\S]*?\n---\n/;
/** A page new on GitHub, titled `title` by its front matter, its word in its heading. */
const newPage = (word, tok, tail = "", title = word.toUpperCase()) => `---\ntitle: ${title}\n---\n${pageText(word, tok)}${tail}`;
/** The word a page or a directory document's other file names its document by. */
const wordOf = (text) => /^# (\S+)\n/.exec(text.replace(FRONT, ""))?.[1] ?? /^aux (\S+) /.exec(text)?.[1];
/** A page's lines after its words: what it shows, which every edit of it, on either side, keeps. */
const tailOf = (text) => text.replace(FRONT, "").split("\n").slice(3).join("\n");
/** A picture a page from GitHub shows: a PNG's signature, then words of its own, so every picture written is new and names no document. */
const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const imageBytes = (tag) => Buffer.concat([PNG_SIG, Buffer.from(` img ${tag}\n`)]);
const isPagePath = (p) => /\.(md|markdown|html?)$/i.test(p);
const IGNORE = ".bikeshedignore";
/**
 * Whether a line of .bikeshedignore of the two kinds written here matches a path, read here and not by the code under test: an
 * anchored directory, with its trailing slash, matches everything beneath it; an anchored file matches itself and anything beneath.
 */
const ignoredBy = (lines, p) => lines.some((l) => (l.endsWith("/") ? p.startsWith(l.slice(1)) : p === l.slice(1) || p.startsWith(`${l.slice(1)}/`)));
/** The branch's files now, each path to its git SHA, and a blob's bytes, never read as text. */
const shasOf = (w) => Object.fromEntries(w.gh.state.trees[`101:${w.head().tree}`].tree.filter((e) => e.type !== "tree").map((e) => [e.path, e.sha]));
const rawOf = (w, sha) => Buffer.from(w.gh.state.blobs[`101:${sha}`], "base64");

// --- Reading both sides ----------------------------------------------------------------

/** Whether a path is, or is beneath, a place a cross-mapping rename put a copy: a file new in that mapping, which waits for an import. */
const strayAt = (M, p) => [...M.strays].some((x) => p === x || p.startsWith(`${x}/`));

/**
 * Where each document that came in from GitHub has its files, by its record: a stray, a file new in its mapping, becomes one
 * (lib/github/arrive.ts), whose files are its own, never a copy of the document whose words it carries.
 */
function arrivedAt(w, M) {
  const out = [];
  for (const k of w.items()) {
    const r = w.store.get(k);
    if (M.ids.has(k.slice(`${CONN}/items/`.length)) || !r) continue;
    out.push(...Object.keys(r.paths ?? {}));
    if (typeof r.path === "string" && r.path !== "") out.push(r.path);
  }
  return out;
}

/**
 * Whether a document is a directory one: as its record has it, once it has one with files, and as it was made otherwise. A page
 * that came loose keeps its one file only while its record does: back from the Trash, with its record gone, a version that holds
 * more than its page is laid out as a directory, as any is.
 */
function isDir(w, M, id) {
  const r = w.item(id);
  return r?.paths !== undefined && Object.keys(r.paths).length > 0 && typeof r.path === "string" ? !Object.hasOwn(r.paths, r.path) : M.dirDocs.has(id);
}

/** Where GitHub has each document now, read from the branch's files alone. */
function scanGithub(w, M) {
  const out = new Map();
  const arrived = arrivedAt(w, M);
  for (const [p, t] of Object.entries(w.files())) {
    // A copy GitHub moved into the other mapping's folder is a file new there, no copy of its document's (ruling R85), and once
    // it has come in, it is that new document's.
    if (p === IGNORE || strayAt(M, p) || arrived.some((x) => p === x || p.startsWith(`${x}/`))) continue;
    const page = /^# (\S+)\n/.exec(t.replace(FRONT, ""));
    const aux = /^aux (\S+) /.exec(t);
    // A page GitHub brought names the document it became by the word it came with, whatever id that document was given.
    const word = page?.[1] ?? aux?.[1];
    const id = M.alias.get(word) ?? word;
    if (!id || !M.ids.has(id)) continue;
    const e = out.get(id) ?? { id, page: undefined, pages: [], aux: [], all: [], shas: {} };
    if (page) {
      e.page = p;
      e.pages.push(p);
    } else e.aux.push(p);
    e.all.push(p);
    e.shas[p] = gitSha(t);
    out.set(id, e);
  }
  for (const e of out.values()) {
    e.dir = isDir(w, M, e.id);
    e.loc = e.dir ? dirOf(e.page ?? e.aux[0]) : e.page ?? e.aux[0];
    e.root = rootOfPath(e.loc);
    // Every place GitHub holds a copy of it, its page: more than one is a document written twice. A directory document's other
    // files without its page are no copy of it (ruling R68). What .bikeshedignore leaves alone is out of Bikeshed's view: a copy
    // there is no place of it, and a document moved there is gone from it (rulings 4b-R13, 4b-R14).
    const inView = (x) => !ignoredBy(M.ignore, x);
    e.seen = e.all.filter(inView);
    e.seenPage = e.page !== undefined && inView(e.page) ? e.page : undefined;
    e.places = new Set(e.dir ? e.pages.filter(inView).map(dirOf) : e.seen);
  }
  return out;
}

/** A folder's directory on the branch as Bikeshed lays it out, and its mapping; undefined outside a live mapped tree. */
function folderPlace(w, id, seen = new Set()) {
  const f = w.store.get(`folders/${id}`);
  if (!f || f.trashed || seen.has(id)) return undefined;
  seen.add(id);
  if (ROOTS[id]) return { root: id, dir: ROOTS[id].path };
  if (typeof f.parentId !== "string") return undefined;
  const up = folderPlace(w, f.parentId, seen);
  return up && { root: up.root, dir: `${up.dir}/${f.name}` };
}

const msOf = (t) => (typeof t?.toMillis === "function" ? t.toMillis() : 0);

/**
 * Where Bikeshed has a document, the place it syncs from: its mapping, folder
 * and main path; a directory document stays one, as decided at its making.
 * Its home folder, when that is in a live tree; otherwise the oldest listing
 * in one whose folder its grants give a role, the lower folder id first when
 * two are as old, and `by` who made it (ruling R45). Undefined when neither.
 */
function placeOf(w, M, id) {
  const d = w.doc(id);
  if (!d || d.trashed || typeof d.folderId !== "string") return undefined;
  let folderId = d.folderId;
  let f = folderPlace(w, folderId);
  let by;
  if (!f) {
    const granted = new Set(["viewers", "suggesters", "editors", "approvers"].flatMap((k) => d[k] ?? []).filter((x) => x.startsWith("folder:")).map((x) => x.slice("folder:".length)));
    const [oldest] = (d.placements ?? [])
      .filter((x) => granted.has(x.folderId) && folderPlace(w, x.folderId))
      .sort((x, y) => msOf(x.at) - msOf(y.at) || (x.folderId < y.folderId ? -1 : x.folderId > y.folderId ? 1 : 0));
    if (!oldest) return undefined;
    [folderId, f, by] = [oldest.folderId, folderPlace(w, oldest.folderId), oldest.byUid];
  }
  const layout = typeof d.fileName === "string" && d.fileName !== "" ? `${f.dir}/${isDir(w, M, id) ? lib.names().directoryForm(d.fileName) : d.fileName}` : undefined;
  return { root: f.root, folderId, dir: f.dir, layout, ...(by ? { placed: true, by } : {}) };
}

/** The SHA the fake GitHub names a top-level directory by, as ingest reads it: what is under it. */
function treeOf(w, dir) {
  const under = w.gh.state.trees[`101:${w.head().tree}`].tree.filter((e) => e.type !== "tree" && e.path.startsWith(`${dir}/`)).map((e) => `${e.path.slice(dir.length + 1)} ${e.sha}`);
  return under.length === 0 ? undefined : sha1(`dir\n${under.join("\n")}`);
}

/** A version's stored file, as bytes. */
function fileOf(w, id, v, rel) {
  const i = v.files.indexOf(rel);
  return i === -1 ? undefined : w.bucket.objects.get(`docs/${id}/blobs/${v.hashes[i]}`);
}

/** A version's files as GitHub holds a document's: its rendering, which Bikeshed makes from its Markdown, left out. */
function sentFiles(w, id, v) {
  const out = {};
  for (const rel of v.files) {
    if (v.format === "markdown" && rel === v.entry && rel !== (v.sourceEntry ?? "index.md")) continue;
    out[rel] = fileOf(w, id, v, rel).toString("utf8");
  }
  return out;
}

/**
 * A document's files on each side: Bikeshed's, by path in its version, its rendering left out, as GitHub would hold them; where
 * each sits on GitHub, `p` its main path there; and what GitHub has of it that no file of its version is at. A file document is its
 * page at `p`, and a directory document everything beneath `p`. A loose page's other files name no document, so its record says
 * where each is: what it writes and what it holds as a copy, each found by the path in the version it ends with.
 */
function sidesOf(w, L, id, v, p) {
  const rec = L.records.get(id);
  const page = v.sourceEntry ?? (v.format === "markdown" ? "index.md" : v.entry);
  const ours = new Map();
  for (const rel of v.files) if (!(v.format === "markdown" && rel === v.entry && rel !== page)) ours.set(rel, fileOf(w, id, v, rel));
  const at = new Map();
  const extra = [];
  if (rec?.shown && rec.paths !== undefined) {
    at.set(page, p);
    const free = new Set([...Object.keys(rec.paths), ...Object.keys(rec.shown.copies)].filter((x) => x !== rec.path));
    // One its record doesn't name goes at its path from the version's root, which goes with the page when the page is at it.
    const root = page.includes("/") ? rec.shown.base : dirOf(p);
    for (const rel of [...ours.keys()].filter((r) => r !== page).sort((a, b) => b.length - a.length)) {
      const x = [...free].find((q) => q === rel || q.endsWith(`/${rel}`));
      if (x === undefined) {
        at.set(rel, root === "" ? rel : `${root}/${rel}`);
        continue;
      }
      at.set(rel, x);
      free.delete(x);
    }
    extra.push(...free);
  } else if (L.shas[p] !== undefined) at.set(page, p);
  else {
    for (const rel of ours.keys()) at.set(rel, `${p}/${rel}`);
    const placed = new Set(at.values());
    for (const q of L.paths) if (q.startsWith(`${p}/`) && !placed.has(q)) extra.push(q);
  }
  return { ours, at, extra, page };
}

/**
 * Where the two sides of a document differ, each a phrase, but at `excused`, repository paths a status says stay as they are. A
 * path its record keeps that .bikeshedignore leaves out is no difference, its version holding it or not: the record keeps what
 * both sides last agreed there (ruling 4b-R15).
 */
function differences(L, sides, excused = [], ignore = []) {
  const out = [];
  for (const [rel, bytes] of sides.ours) {
    const q = sides.at.get(rel);
    if (q === undefined) out.push(`${rel} is nowhere on GitHub`);
    else if (excused.includes(q)) continue;
    else if (L.shas[q] === undefined) out.push(`GitHub has no ${q}`);
    else if (L.shas[q] !== gitSha(bytes)) out.push(`${q} differs`);
  }
  for (const q of sides.extra) if (!excused.includes(q) && !ignoredBy(ignore, q)) out.push(`GitHub's ${q} is no file of Bikeshed's`);
  return out;
}

const versionAt = (w, id, n) => w.store.get(`docs/${id}/versions/v${n}`);
const numberOf = (v) => (typeof v === "string" ? Number(v.slice(1)) : 0);

/** Every blob the branch has ever held, from its first commit to its head: what GitHub has had. */
function everOnBranch(w, M) {
  for (let sha = w.head().sha; sha && !M.walked.has(sha); ) {
    M.walked.add(sha);
    const c = w.gh.state.commits[`101:${sha}`];
    for (const e of w.gh.state.trees[`101:${c.tree}`]?.tree ?? []) if (e.type !== "tree") M.everBlobs.add(e.sha);
    sha = c.parents[0];
  }
  return M.everBlobs;
}

/**
 * What every record holds on the branch: what it writes (its paths, and beneath a directory document's main path or the place its
 * record keeps for GitHub's rename), and what a loose page holds as a copy. A reservation holds nothing.
 */
function holdings(w) {
  const writers = new Map();
  const copies = new Map();
  const dirs = [];
  for (const k of w.items()) {
    const id = k.slice(`${CONN}/items/`.length);
    const r = w.store.get(k);
    if (!r || r.paths === undefined) continue;
    for (const p of Object.keys(r.paths)) (writers.get(p) ?? writers.set(p, []).get(p)).push(id);
    for (const p of Object.keys(r.shown?.copies ?? {})) (copies.get(p) ?? copies.set(p, []).get(p)).push(id);
    const dir = typeof r.path === "string" && r.path !== "" && !Object.hasOwn(r.paths, r.path);
    if (dir) dirs.push(r.path);
    if (typeof r.moved === "string" && r.moved !== "") dirs.push(r.moved);
  }
  const holds = (p) => writers.has(p) || copies.has(p) || dirs.some((d) => p === d || p.startsWith(`${d}/`));
  return { writers, copies, holds };
}

// --- Pull requests ---------------------------------------------------------------------

/** Every pull request of Bikeshed's into the connected branch, as GitHub keeps them. */
const pullsOf = (w) => (w.gh.state.pulls[101] ?? []).filter((p) => p.head.startsWith("bikeshed/") && p.base === "main");
const openPulls = (w) => pullsOf(w).filter((p) => p.state === "open");
/** Each branch of Bikeshed's name, to its head. */
const ownBranches = (w) => Object.fromEntries(Object.entries(w.gh.state.branches[101]).filter(([b]) => b.startsWith("bikeshed/")).map(([b, h]) => [b, typeof h === "string" ? h : h.sha]));
const branchHead = (w, b) => ownBranches(w)[b];
/**
 * Whether GitHub merged a pull request from branch `b` at exactly head `sha`, which its own Delete branch then deletes (ruling 5a-R56):
 * any such pull request, or with `own`, only one Bikeshed's records named when it was merged, which Bikeshed deletes.
 */
const mergedAt = (w, b, sha, own) => (w.gh.state.pulls[101] ?? []).some((p) => p.merged && p.head === b && p.sha === sha && (!own || own.has(p.number)));

/** Every commit `sha` reaches, itself first, over all its parents. */
function lineageOf(w, sha) {
  const order = [];
  const seen = new Set();
  for (let todo = [sha]; todo.length > 0; ) {
    const next = [];
    for (const c of todo) {
      if (!c || seen.has(c)) continue;
      seen.add(c);
      order.push(c);
      next.push(...(w.gh.state.commits[`101:${c}`]?.parents ?? []));
    }
    todo = next;
  }
  return order;
}
const treeAt = (w, sha) => w.gh.state.commits[`101:${sha}`]?.tree;

/**
 * The documents a pull request carries, read from GitHub alone: each file its head changed since it left the connected branch names
 * one, as every file either side writes does.
 */
function pullDocs(w, M, p) {
  const head = p.state === "open" ? branchHead(w, p.head) ?? p.sha : p.sha;
  const inMain = new Set(lineageOf(w, w.head().sha));
  const start = lineageOf(w, head).find((c) => inMain.has(c));
  const was = start ? filesIn(w, treeAt(w, start)) : new Map();
  const now = filesIn(w, treeAt(w, head));
  const ids = new Set();
  for (const q of new Set([...was.keys(), ...now.keys()])) {
    if (was.get(q) === now.get(q)) continue;
    const word = wordOf(rawOf(w, now.get(q) ?? was.get(q)).toString("utf8"));
    if (word !== undefined) ids.add(M.alias.get(word) ?? word);
  }
  return ids;
}

/** How a pull request ended, as a pass may weigh it (`answerOf`): only a merge or a person's close drops anything of Bikeshed's. */
const DROPS = new Set(["merged", "person"]);

/**
 * How pull request `n` ended, as a pass at `at` weighs it, `L` the look before that pass: merged; or, closed unmerged, by whoever the
 * webhook kept for this close, a bot or a person, and with none kept, a person's only once `CLOSE_GRACE_MS` has passed since GitHub
 * closed it, its webhook missed, and `unsure` before, when a bot's may still be on its way (ruling 5a-R30). So a bot's close whose
 * webhook is missed or late counts as a person's only past its grace, and only while no closer is kept for it. Undefined while no step
 * ended it, and `bikeshed` for Bikeshed's own close.
 */
function answerOf(M, L, n, at) {
  const end = M.prEnd.get(n);
  if (end === undefined || end === "merged" || end === "bikeshed") return end;
  const closedAt = L.pulls.get(n)?.closedAt;
  const kept = L.closers?.[String(n)];
  if (kept && closedAt !== undefined && typeof kept.at === "number" && kept.at >= closedAt) return kept.bot ? "bot" : "person";
  return closedAt !== undefined && at - closedAt >= lib.conflicts().CLOSE_GRACE_MS ? "person" : "unsure";
}

/**
 * The pull request that carried `id`'s copy, `version` and `draft` as given (each when said), that a pass at `at` may weigh as only a
 * person's merge or close ends one: the one way a copy Bikeshed had may give way to GitHub's (call 6). Undefined for none.
 */
const carriedAndClosed = (M, L, at, id, { version, draft } = {}) =>
  [...M.carried].find(([n, c]) => c.docId === id && (version === undefined || c.version === version) && (draft === undefined || c.draft === draft) && DROPS.has(answerOf(M, L, n, at)))?.[0];

/**
 * The pull request that carried `id`'s copy, as `carriedAndClosed` asks, closed with no closer kept for it and inside its grace at `at`:
 * nothing may drop for it yet (ruling 5a-R30). Undefined for none.
 */
const closedInGrace = (M, L, at, id, { version, draft } = {}) =>
  [...M.carried].find(([n, c]) => c.docId === id && (version === undefined || c.version === version) && (draft === undefined || c.draft === draft) && answerOf(M, L, n, at) === "unsure")?.[0];

/** How long after its close pull request `n` was, at `at`, in whole seconds, for a failure to say. */
const sinceClose = (L, n, at) => Math.round((at - (L.pulls.get(n)?.closedAt ?? at)) / 1000);

/** What the checks compare across a step. */
function look(w, M) {
  const gh = scanGithub(w, M);
  const docs = new Map();
  for (const id of M.ids) {
    const d = w.doc(id);
    if (!d) continue;
    docs.set(id, {
      version: d.currentVersion,
      draft: d.draft != null,
      draftPrefix: typeof d.draft?.storagePrefix === "string" ? d.draft.storagePrefix : undefined,
      trashed: !!d.trashed,
      owner: d.ownerUid,
      sync: d.sync ? JSON.stringify([d.sync.state ?? null, d.sync.reason ?? null]) : "none",
      place: placeOf(w, M, id),
      home: d.folderId,
      listers: (d.placements ?? []).map((x) => x.byUid),
      listings: (d.placements ?? []).map((x) => `${x.byUid} ${x.folderId}`),
      name: d.fileName,
      // Whether Bikeshed moved, renamed or filed it since its record last placed it (`remember`).
      movedSinceRecord: (M.movedAt.get(id) ?? 0) >= (M.recAt.get(id) ?? 0),
    });
  }
  const folders = new Map();
  for (const [k, v] of w.store) {
    if (!/^folders\/[^/]+$/.test(k)) continue;
    const id = k.slice("folders/".length);
    folders.set(id, { trashed: !!v.trashed, place: folderPlace(w, id) });
  }
  const records = new Map(w.items().map((k) => [k.slice(`${CONN}/items/`.length), w.store.get(k)]));
  /** The records a write-ahead a dead pass left will settle, each as it agrees its commit, once that commit is on the branch. */
  const ahead = w.store.get(CONN)?.pending;
  const pending = new Map(ahead && M.landedAt.has(ahead.commit) ? (ahead.items ?? []).map((i) => [i.docId, i]) : []);
  const mappings = {};
  const trees = {};
  for (const r of Object.keys(ROOTS)) {
    const m = w.mapping(r) ?? {};
    mappings[r] = { state: m.state, reason: m.reason, deletes: m.deletes };
    trees[r] = treeOf(w, ROOTS[r].path);
  }
  const shas = shasOf(w);
  const held = holdings(w);
  // What Bikeshed must leave as GitHub has it: a file no record holds that is a page new on GitHub, no document yet, a copy GitHub
  // moved into the other mapping's folder (ruling R85), or any file that is no page and names no document, a picture say.
  const protect = new Map();
  for (const [p, sha] of Object.entries(shas)) {
    // A file the write-ahead of a dead pass names, its commit on the branch, is Bikeshed's as a record's is: that pass wrote it.
    if (held.holds(p) || [...pending.values()].some((i) => Object.hasOwn(i.paths ?? {}, p))) continue;
    const word = wordOf(rawOf(w, sha).toString("utf8"));
    const tracked = word !== undefined && M.ids.has(M.alias.get(word) ?? word);
    if (strayAt(M, p) || (isPagePath(p) ? word !== undefined && M.fresh.has(word) && !tracked : !tracked)) protect.set(p, sha);
  }
  // Each mapping's live documents with a record, every one, as the breaker counts them: those that came from GitHub too.
  const allLive = Object.fromEntries(Object.keys(ROOTS).map((r) => [r, 0]));
  for (const [k, d] of w.store) {
    if (!/^docs\/[^/]+$/.test(k) || d.trashed || typeof d.folderId !== "string") continue;
    const id = k.slice("docs/".length);
    const root = M.ids.has(id) ? docs.get(id)?.place?.root : folderPlace(w, d.folderId)?.root;
    if (root && records.get(id)?.root === root) allLive[root] += 1;
  }
  const pulls = new Map(pullsOf(w).map((p) => [p.number, { state: p.state, merged: p.merged, head: p.head, sha: p.state === "open" ? branchHead(w, p.head) : p.sha, ...(p.closedAt ? { closedAt: Date.parse(p.closedAt) } : {}) }]));
  // Who the webhook kept as each pull request's closer (`closers`), as the next pass reads it.
  const closers = structuredClone(w.conn()?.closers ?? {});
  return { gh, docs, folders, records, pending, mappings, trees, head: w.head().sha, paths: Object.keys(shas), shas, held, protect, allLive, pulls, closers, branches: ownBranches(w) };
}

/**
 * Whether GitHub still has a document: a file document while its page is
 * anywhere; a directory document while its page is anywhere, or any of its
 * files is at the place its record names. Its other files somewhere else
 * without it are no rename: a directory document is renamed only with its
 * page among its renamed files.
 */
function stillOnGithub(L, id) {
  const e = L.gh.get(id);
  if (!e) return false;
  if (e.seenPage) return true;
  const rec = L.records.get(id);
  return !!rec && e.seen.some((p) => p.startsWith(`${rec.path}/`));
}

/**
 * Where GitHub holds a copy of a document, but a place a person's own resolution of a merge made: a page they kept, GitHub's or in words
 * of their own, at a path the pull request merged had deleted, still as that resolution left it, is a second copy by their hand, never
 * Bikeshed's writing it twice (ruling 6a-R10).
 */
function placesOf(M, L, e) {
  if (!e) return new Set();
  const byHand = (page) => page !== undefined && M.keptByHand.has(page) && M.keptByHand.get(page) === L.shas[page];
  return new Set([...e.places].filter((x) => !byHand(e.dir ? e.pages.find((p) => dirOf(p) === x) : x)));
}

/** Each mapping's live documents with a record, as the breaker counts them: every one, those that came from GitHub included. */
const liveWithRecord = (L, root) => L.allLive[root];

// --- The world -------------------------------------------------------------------------

/** A document published into `folderId` by `who`, a file or a directory, as a publish stores it, titled `title`, its id unless given. */
function publishDoc(w, M, id, folderId, who, dir, tok, title = id) {
  const files = { "index.md": pageText(id, tok), "index.html": `<p>${id} ${tok}</p>` };
  if (dir) files["notes.txt"] = auxText(id, `${tok}n`);
  w.publish(id, folderId, { title, files, format: "markdown", entry: "index.html", sourceEntry: "index.md", by: who });
  M.ids.add(id);
  if (dir) M.dirDocs.add(id);
}

/** Ana's proof of who she is on GitHub, as connecting's link holds it, for ana-gh/notes. */
const LINK = "q".repeat(43);
const linkFor = () => ({
  uid: "u-ana", folderId: "hb", createdAt: Timestamp.fromMillis(Date.now()), expireAt: Timestamp.fromMillis(Date.now() + 30 * 60 * 1000), claimedAt: at,
  verified: { githubUserId: 4242, login: "ana-gh", repos: [{ id: 101, fullName: "ana-gh/notes", private: true, visibility: "private", defaultBranch: "main", installationId: 7 }] },
});

/**
 * The world every seed starts from, as its configuration draws it: Ben's notes his or Ana's, and the Handbook connected before it holds
 * anything or connected holding documents GitHub has the same copies of, a change racing the connect sometimes (call 10).
 */
async function startWorld(seed = 0) {
  const draw = prng((seed ^ 0x2545f491) >>> 0);
  const sameOwner = draw() < 0.25;
  const content = draw() < 0.25;
  const race = content && draw() < 0.6 ? (draw() < 0.5 ? "github" : "bikeshed") : undefined;
  ROOTS["ben-notes"].who = sameOwner ? "ana" : "ben";
  const notesOwner = ROOTS["ben-notes"].who;
  const w = world({ maps: ["hb", "ben"] });
  const M = {
    /** What the seed drew for its world (`startWorld`). */
    cfg: { sameOwner, content, ...(race ? { race } : {}) },
    /** Each pull request's number to what it carried last, its document, version and draft, and how a step ended it. */
    carried: new Map(),
    prEnd: new Map(),
    /** Each commit a record wrote ahead (`next`) to the working copy it carries, its document, version and draft, as the step found them. */
    nexts: new Map(),
    /** Pull requests merged while a record named them: Bikeshed deletes each one's branch at the head GitHub merged (ruling 5a-R56). */
    mergedOwn: new Set(),
    /** Pull requests a person reopened, and what Bikeshed did with pull requests over the seed. */
    reopened: new Set(),
    events: { opened: 0, updated: 0, closed: 0, settled: 0, heldAlone: 0 },
    ids: new Set(),
    dirDocs: new Set(),
    /**
     * Where a step takes a README's name (N4): a generator of its own, so the steps every seed drew before README names came in are
     * the ones it draws now, only some of their names changed.
     */
    readmeRnd: prng(seed ^ 0x2f6b9d1),
    /** Every place each document has had on GitHub, so a rename is declared from each, as GitHub's similarity finds it. */
    hist: new Map(),
    n: 0,
    walked: new Set(),
    everBlobs: new Set(),
    /** Per mapping, the folder's tree on GitHub when the breaker last tripped, and the Apply answer given to it. */
    tripTree: new Map(),
    answers: new Map(),
    open: new Set(),
    /** Places a cross-mapping rename put a copy, while GitHub still has something there. */
    strays: new Set(),
    /** What GitHub's last steps changed, as the records a pass would write first for each: a target for a pass that dies right after it. */
    touched: [],
    /** Each document's record as last seen, the step it last changed at, and the step Bikeshed last moved or filed it at: only such a move is Bikeshed's change of where it is. */
    recSeen: new Map(),
    recAt: new Map(),
    movedAt: new Map(),
    /** The step each of Bikeshed's commits was first seen on the branch at. */
    landedAt: new Map(),
    step: 0,
    /** Each word a page new on GitHub came with, the document it became once it came in, and that document's id where the two differ. */
    fresh: new Set(),
    arrived: new Map(),
    alias: new Map(),
    /** Documents that came from GitHub that the steps don't act on: a copy GitHub moved across mappings, come in (ruling R85). */
    untracked: new Set(),
    /** The lines of .bikeshedignore as GitHub has it. */
    ignore: [],
    /** Every path a loose page's record has ever kept, written but never deleted or held as a copy, and every one held as a copy. */
    keptEver: new Set(),
    copiesEver: new Set(),
    /** The commits the steps pushed, and the head last looked at: every other commit on the branch is Bikeshed's. */
    pushed: new Set(),
    lastHead: null,
    /** What Bikeshed's commits since the last look changed: each path, from and to a git SHA, null where there was none. */
    commits: [],
    /** Steps a scenario put next, each made when its turn comes, or none when the world no longer allows it. */
    queue: [],
    /** Each page a reservation stands for, the documents that came in since the last look, and what was found wrong meanwhile. */
    reservedFor: new Map(),
    arrivedNow: [],
    violations: [],
    /** Documents a pass found GitHub had renamed or moved while .bikeshedignore left their record's place alone. */
    renamedAlone: new Set(),
    /** Documents a pass found GitHub had moved into a place .bikeshedignore left alone, each with every such place. */
    movedAlone: new Map(),
    /** Drafts saved, each under a prefix of its own. */
    drafts: 0,
    /** Copies a taken pull request let go of left on GitHub, which its own document may still take as any identical file (`observe`). */
    released: new Set(),
    /** Of those, each copy a document left where .bikeshedignore matched when Bikeshed moved it away, by its place (ruling 4b-R14). */
    leftAlone: new Map(),
    /** Each path a merge's resolution kept a file at, its own words or GitHub's, where the pull request merged had deleted it, to its bytes. */
    keptByHand: new Map(),
    /** When the step's pass ran, as the clock it read: what a close's grace is measured against. */
    passAt: 0,
    /** The pass before a bot's late webhook, drawn apart so no other step a seed draws changes (`pullAction`). */
    lateRnd: prng(seed ^ 0x6b43a9b5),
  };
  w.M = M;
  if (sameOwner) {
    Object.assign(w.store.get("folders/ben-notes"), owned("ana"));
    Object.assign(w.mapping("ben-notes"), { ownerUid: "u-ana", ownerEmail: "ana@example.com", githubLogin: "ana-gh" });
  }
  if (content) {
    // The Handbook isn't connected yet: it is connected below, holding what it holds, as connecting a folder with content is.
    w.store.delete(`${CONN}/mappings/hb`);
    w.store.delete(`githubPaths/${lib.ids().pathId(101, "main", "docs")}`);
    delete w.store.get("folders/hb").sync;
    delete w.store.get("folders/guides").sync;
  }
  w.store.set("folders/arch", folder("arch", "Archive", "ben-notes", ["ben-notes"], notesOwner, { sync: IN("ben-notes") }));
  publishDoc(w, M, "a", "hb", "ana", false, "s0");
  publishDoc(w, M, "b", "hb", "ana", false, "s0");
  publishDoc(w, M, "c", "hb", "ana", true, "s0");
  publishDoc(w, M, "g", "guides", "ana", false, "s0");
  publishDoc(w, M, "bd", "hb", "ben", false, "s0");
  // Ben's document in Ana's folder, which Ana edits: a content edit or a rename where it is from GitHub comes in, a removal or a move
  // to another directory waits for Ben.
  const bd = w.doc("bd");
  Object.assign(bd, {
    editors: ["ana@example.com"],
    members: [...bd.members, "ana@example.com"],
    suggesterMembers: [...bd.suggesterMembers, "ana@example.com"],
    editorMembers: [...bd.editorMembers, "ana@example.com"],
  });
  publishDoc(w, M, "bn", "ben-notes", notesOwner, false, "s0");
  publishDoc(w, M, "bm", "ben-notes", notesOwner, true, "s0");
  publishDoc(w, M, "ba", "arch", notesOwner, false, "s0");
  // Ben can edit Ana's Guides, so a listing there may be his and not hers.
  const guides = w.store.get("folders/guides");
  for (const key of ["members", "suggesterMembers", "editorMembers"]) guides[key] = [...guides[key], "ben@example.com"].sort();
  guides.editors = ["ben@example.com"];
  // Sam's three documents, outside every tree: Ana edits s1 and s3 and only reads s2, and Ben edits all three. Ana lists s1 in
  // Guides with Editor, and Ben lists s2 there with Viewer, so GitHub's edit of s2 waits for edit rights.
  w.users["u-sam"] = account("sam");
  w.store.set("folders/sams", folder("sams", "Sam's", null, [], "sam"));
  const shares = { s1: { editors: ["ana@example.com", "ben@example.com"] }, s2: { editors: ["ben@example.com"], viewers: ["ana@example.com"] }, s3: { editors: ["ana@example.com", "ben@example.com"] } };
  for (const [id, share] of Object.entries(shares)) {
    publishDoc(w, M, id, "sams", "sam", id === "s3", "s0");
    Object.assign(w.doc(id), share);
    await w.run(() => lib.folders().persistDocMembership(w.db, w.db.collection("docs").doc(id)));
  }
  await w.run(() => fileAs(w, "ana", "s1", { folder: "guides", role: "editor" }));
  await w.run(() => fileAs(w, "ben", "s2", { folder: "guides", role: "viewer" }));
  // Pages GitHub has, which come in loose: two of Ana's that show one picture, the first by path writing it and the other holding a
  // copy, and one of Ben's that shows its own.
  push(w, {
    "docs/l1.md": `${pageText("l1", "s0")}\n![l1](img/s1.png)\n`,
    "docs/l2.md": `${pageText("l2", "s0")}\n![l2](img/s1.png)\n`,
    "docs/img/s1.png": imageBytes("s1"),
    "ben/l3.md": `${pageText("l3", "s0")}\n![l3](img/s2.png)\n`,
    "ben/img/s2.png": imageBytes("s2"),
    // Connecting with content: GitHub has the Handbook's own copies of three documents already, where the send lays each out.
    ...(content ? { "docs/a.md": pageText("a", "s0"), "docs/c/index.md": pageText("c", "s0"), "docs/c/notes.txt": auxText("c", "s0n"), "docs/Guides/g.md": pageText("g", "s0") } : {}),
  }, {}, false);
  for (const word of ["l1", "l2", "l3"]) M.fresh.add(word);
  if (content) {
    // Ana connects the Handbook: the same on both sides, so connecting judges nothing differs. Then, before the first pass, one side
    // changes a document GitHub has a copy of: an ordinary conflict, never a refusal.
    w.store.set(`githubLinks/${LINK}`, linkFor());
    const r = await w.op({ op: "connect", state: LINK, repoId: 101, branch: "main", mappings: [{ folderId: "hb", path: "docs" }] });
    if (r.status !== 200) throw new Error(`connecting with content was refused: ${r.status} ${JSON.stringify(r.body)}`);
    if (race === "github") push(w, { "docs/a.md": pageText("a", "s0g") }, {}, true);
    if (race === "bikeshed") await revise(w, M, "a", "s0b", false);
    w.handled = new Set([...w.store.keys()].filter((k) => k.startsWith("githubKicks/")));
  }
  await w.pass();
  w.clock += MIN;
  remember(w, M);
  return { w, M };
}

/** A tree's files, each path to its git SHA. */
const filesIn = (w, tree) => new Map((w.gh.state.trees[`101:${tree}`]?.tree ?? []).filter((e) => e.type !== "tree").map((e) => [e.path, e.sha]));

/**
 * What changed since the last look: each of Bikeshed's commits, read from the branch as GitHub has it, file by file; each page
 * new on GitHub that came in, taken among the documents the steps act on; and what every loose page's record keeps.
 */
function observe(w, M) {
  M.commits = [];
  const walked = [];
  for (let sha = w.head().sha; sha && sha !== M.lastHead; ) {
    const c = w.gh.state.commits[`101:${sha}`];
    if (!M.pushed.has(sha) && c.parents[0]) {
      walked.push([c.parents[0], c.tree]);
      // Bikeshed's commit, seen first in the step being remembered: a record a later pass settles from its write-ahead agrees it.
      if (!M.landedAt.has(sha)) M.landedAt.set(sha, M.step + 1);
    }
    sha = c.parents[0];
  }
  M.lastHead = w.head().sha;
  for (const [parent, tree] of walked.reverse()) {
    const was = filesIn(w, w.gh.state.commits[`101:${parent}`].tree);
    const now = filesIn(w, tree);
    // A file this commit removed and added elsewhere under the same name, its bytes the same or Bikeshed's edit, may be a move, which
    // a loose page makes of what it writes when it leaves its folder in Bikeshed: the end says whether its record took it there.
    const nameOf = (p) => p.slice(p.lastIndexOf("/") + 1);
    const added = [...now.keys()].filter((p) => !was.has(p));
    for (const p of new Set([...was.keys(), ...now.keys()])) {
      if (was.get(p) === now.get(p)) continue;
      const movedTo = now.has(p) ? undefined : added.filter((q) => nameOf(q) === nameOf(p)).sort((x, y) => (now.get(y) === was.get(p)) - (now.get(x) === was.get(p)))[0];
      M.commits.push({ path: p, from: was.get(p) ?? null, to: now.get(p) ?? null, ...(movedTo ? { movedTo } : {}) });
    }
  }
  M.arrivedNow = [];
  for (const k of w.items()) {
    const id = k.slice(`${CONN}/items/`.length);
    const r = w.store.get(k);
    if (!r || r.paths === undefined) continue;
    if (!M.ids.has(id) && !M.untracked.has(id) && w.doc(id)) {
      // Come in: under the id its page reserved before a pass died, or a suffixed one when the Storage claim of a pass that died
      // after reserving holds that id (ruling 4b-R22).
      M.arrivedNow.push(id);
      const x = M.reservedFor.get(r.path);
      if (x !== undefined && x !== id && !(w.bucket.objects.has(`docs/${x}/claim`) && !w.doc(x))) M.violations.push(`${id} came in for ${r.path}, which ${x} was reserved for`);
    }
    if (r.shown) {
      for (const p of Object.keys(r.paths)) if (p !== r.path) M.keptEver.add(p);
      for (const p of Object.keys(r.shown.copies ?? {})) {
        M.keptEver.add(p);
        M.copiesEver.add(p);
      }
    }
    if (M.ids.has(id) || M.untracked.has(id) || !w.doc(id)) continue;
    // A page new on GitHub that came in is a document the steps act on from now, named by the word it came with; a copy GitHub
    // moved across mappings, or a word that came in already, is a document of its own the end checks.
    const v = w.store.get(`docs/${id}/versions/${w.doc(id).currentVersion}`);
    const word = wordOf(fileOf(w, id, v, v.sourceEntry ?? "index.md")?.toString("utf8") ?? "");
    if (word !== undefined && M.fresh.has(word) && !M.arrived.has(word) && !strayAt(M, r.path)) {
      M.ids.add(id);
      M.arrived.set(word, id);
      if (id !== word) M.alias.set(word, id);
      if (!Object.hasOwn(r.paths, r.path)) M.dirDocs.add(id);
    } else M.untracked.add(id);
  }
  // A taken pull request let go of instead of settled, its document never sent: what GitHub has of that document anywhere but where it
  // goes now is GitHub's own from then on, a copy new to it, as one moved across mappings is (the limit Task 11's report ledgers): its
  // merged copy left where a rename in Bikeshed took the document from, or moved on GitHub before the settle.
  for (const [id, was] of M.prevRecs ?? []) {
    const now = w.item(id);
    if (was?.pr?.kind !== "taken" || now?.pr?.branch === was.pr.branch) continue;
    const goes = placeOf(w, M, id)?.layout;
    for (const [p, t] of Object.entries(w.files())) {
      const word = wordOf(t);
      if (word === undefined || (M.alias.get(word) ?? word) !== id || Object.hasOwn(now?.paths ?? {}, p) || p === goes || (goes !== undefined && p.startsWith(`${goes}/`))) continue;
      M.strays.add(p);
      M.released.add(p);
    }
  }
  // A document Bikeshed moved away from a place .bikeshedignore matches: the copy it leaves stays on GitHub, no longer its own, its
  // record dropping it and never deleting it (ruling 4b-R14). GitHub's own from then on, as a copy moved across mappings is, which its
  // own document may take back as any identical file once it lays itself out there again, and is its own again then.
  for (const [id, was] of M.prevRecs ?? []) {
    const now = w.item(id);
    if (!M.ids.has(id) || typeof was?.path !== "string" || was.path === "" || typeof now?.path !== "string" || now.path === was.path || !ignoredBy(M.ignore, was.path)) continue;
    const left = Object.entries(w.files()).some(([p, t]) => (p === was.path || p.startsWith(`${was.path}/`)) && (M.alias.get(wordOf(t)) ?? wordOf(t)) === id);
    if (!left) continue;
    M.strays.add(was.path);
    M.released.add(was.path);
    M.leftAlone.set(was.path, id);
  }
  for (const [x, id] of [...M.leftAlone]) {
    const r = w.item(id);
    if (r?.path !== x && !Object.hasOwn(r?.paths ?? {}, x)) continue;
    M.leftAlone.delete(x);
    M.strays.delete(x);
    M.released.delete(x);
  }
  M.prevRecs = new Map(w.items().map((k) => [k.slice(`${CONN}/items/`.length), w.store.get(k)]));
  // The reservations standing now, each page to its id.
  M.reservedFor = new Map();
  for (const k of w.items()) {
    const r = w.store.get(k);
    if (r?.reserved !== undefined && r.paths === undefined && typeof r.path === "string") M.reservedFor.set(r.path, k.slice(`${CONN}/items/`.length));
  }
}

/** Each document's place on GitHub now, kept with every place it has had. */
function remember(w, M, s, before) {
  observe(w, M);
  M.step += 1;
  // A listing added or taken out moves a document only when it changes where it syncs from: one listed beside an older listing that
  // still decides its place, say, stays where it was (ruling R45).
  const listing = s && (s.k === "bs-place" || s.k === "bs-unplace");
  const placeMoved = !listing || !before || JSON.stringify(before.docs.get(s.id)?.place ?? null) !== JSON.stringify(placeOf(w, M, s.id) ?? null);
  if (s && (s.k === "bs-move" || listing || s.k === "race-move" || s.k === "bs-rename") && (s.outcome === "done" || s.outcome === "raced") && placeMoved) M.movedAt.set(s.id, M.step);
  for (const id of M.ids) {
    // Where its record places it: a record written again in place, a status's time or a SHA it learned, places it nowhere new; nor,
    // for a loose page, placed by its page alone, does a file handed over to it (ruling 4b-R49); nor, for a record placed by its path,
    // does GitHub's edit adding or removing a file beneath it, which leaves a move of Bikeshed's since unsent. A record that comes to
    // name files, or to name none, does.
    const r = w.item(id);
    const files = Object.keys(r?.paths ?? {}).sort();
    const rec = JSON.stringify(r ? (r.shown ? [r.root, r.path ?? null] : typeof r.path === "string" && r.path !== "" ? [r.root, r.path, files.length > 0] : [r.root, null, files]) : null);
    if (M.recSeen.get(id) !== rec) {
      M.recSeen.set(id, rec);
      // A record a pass settled from the write-ahead an earlier one left agrees that pass's commit, and dates from the step it landed
      // (ruling 4b-R49).
      M.recAt.set(id, Math.min(M.step, (r && M.landedAt.get(r.commit)) ?? M.step));
    }
  }
  // A move its owner made while the step's pass ran, which that pass sent, its record now placing it where Bikeshed has it: the record
  // dates from after the move, so a place a later pass reaches following GitHub is GitHub's (ruling R93).
  if (s?.k === "race-move" && s.outcome === "raced" && M.movedAt.get(s.id) === M.step && M.recAt.get(s.id) === M.step) {
    const r = w.item(s.id);
    if (r && typeof r.path === "string" && r.path === placeOf(w, M, s.id)?.layout) M.movedAt.delete(s.id);
  }
  const seenNow = scanGithub(w, M);
  for (const e of seenNow.values()) (M.hist.get(e.id) ?? M.hist.set(e.id, new Set()).get(e.id)).add(e.loc);
  // A pass that ran while the line left a record's place alone, GitHub having it somewhere else: a rename it never follows.
  if (s && PASSES.has(s.k)) {
    for (const id of M.ids) {
      const r = w.item(id);
      const e = seenNow.get(id);
      if (r?.paths !== undefined && typeof r.path === "string" && ignoredBy(M.ignore, r.path) && e && e.loc !== r.path) M.renamedAlone.add(id);
      // GitHub having it, away from its record's place, where the line leaves it alone, while that pass read its record's own place: a
      // move the pass reads as a removal. One whose own place the line leaves alone keeps its record (rulings 4b-R13, R72).
      const alone = e && (ignoredBy(M.ignore, e.loc) || (e.page !== undefined && ignoredBy(M.ignore, e.page)));
      if (r?.paths !== undefined && typeof r.path === "string" && !ignoredBy(M.ignore, r.path) && alone && e.loc !== r.path) (M.movedAlone.get(id) ?? M.movedAlone.set(id, new Set()).get(id)).add(e.loc);
    }
  }
  const paths = Object.keys(w.files());
  for (const x of [...M.strays]) if (!paths.some((p) => p === x || p.startsWith(`${x}/`))) M.strays.delete(x);
}

const ctxOf = (w, who) => ({
  db: w.db,
  caller: { uid: PEOPLE[who].uid, emailLower: PEOPLE[who].email, channel: "web" },
  actor: { uid: PEOPLE[who].uid, email: PEOPLE[who].email, channel: "web" },
});

/** File `id` as `who` does from the Move dialog. */
const fileAs = (w, who, id, request) => lib.placements().fileDocument(ctxOf(w, who), { id, ref: w.db.collection("docs").doc(id), data: w.doc(id) }, request);

/** Whether `folderId` is `top` or beneath it, by its parents. */
function within(w, folderId, top, seen = new Set()) {
  if (folderId === top) return true;
  const f = w.store.get(`folders/${folderId}`);
  if (!f || typeof f.parentId !== "string" || seen.has(folderId)) return false;
  seen.add(folderId);
  return within(w, f.parentId, top, seen);
}

/** A refusal Bikeshed gives a person is no failure here: the step did nothing. */
async function asPerson(w, fn) {
  try {
    return await w.run(fn);
  } catch (error) {
    if (error instanceof lib.management().ManagementError) return { refused: error.status };
    throw error;
  }
}

/**
 * Bikeshed's own update, as its owner makes it: a new version of the page, keeping what it shows (and of a directory document's
 * notes, sometimes); or, with `files`, other files laid over the version and the page as it is, and `remove`, files taken out.
 */
async function revise(w, M, id, tok, notes, { files = [], remove } = {}) {
  const d = w.doc(id);
  const v = w.store.get(`docs/${id}/versions/${d.currentVersion}`);
  const pageRel = v.sourceEntry ?? "index.md";
  const was = fileOf(w, id, v, pageRel)?.toString("utf8") ?? "";
  const overlay = [{ rel: pageRel, data: Buffer.from(tok ? pageText(id, tok) + tailOf(was) : was) }, ...files];
  if (notes && M.dirDocs.has(id)) overlay.push({ rel: "notes.txt", data: Buffer.from(auxText(id, `${tok}n`)) });
  const who = whoOf(d.ownerUid);
  return w.run(() =>
    lib.publish().reviseDocument({
      db: w.db,
      docRef: w.db.collection("docs").doc(id),
      baseVersion: String(d.currentVersion),
      title: String(d.title ?? id),
      overlay: { files: overlay },
      ...(remove ? { remove } : {}),
      actor: ctxOf(w, who).actor,
      authorEmail: PEOPLE[who].email,
      editorsOnly: true,
    }),
  );
}

// --- GitHub's side ---------------------------------------------------------------------

/**
 * A rename as GitHub's compare finds it: from every place the document has
 * had on the branch, so a push that renames twice, or renames a file Bikeshed
 * moved, still reads as one rename from wherever a compare starts.
 */
function declare(M, e, to, renames) {
  const places = new Set([e.loc, ...(M.hist.get(e.id) ?? [])]);
  for (const from of places) {
    if (from === to) continue;
    if (!e.dir) renames[from] = to;
    else for (const f of e.all) renames[`${from}/${f.slice(e.loc.length + 1)}`] = `${to}/${f.slice(e.loc.length + 1)}`;
  }
}

function push(w, changes, renames, hook) {
  w.push(changes, Object.keys(renames).length > 0 ? { renames } : {});
  // The steps' own commit: every other one on the branch is Bikeshed's.
  w.M.pushed.add(w.head().sha);
  // The webhook arrived: the connection names who pushed, and the head they pushed. Undelivered, it keeps an older push's.
  if (hook) w.conn().lastPush = { login: "dana-gh", after: w.head().sha, at };
}

/** Move a document's files on GitHub to `to`, its new main path, with its page's text replaced when `tok` is given. */
function relocate(w, M, e, to, tok) {
  const files = w.files();
  const changes = {};
  const renames = {};
  for (const f of e.all) changes[f] = null;
  for (const f of e.all) changes[e.dir ? `${to}/${f.slice(e.loc.length + 1)}` : to] = f === e.page && tok ? pageText(e.id, tok) : files[f];
  declare(M, e, to, renames);
  return { changes, renames };
}

/** Is anything on the branch at, inside or around a path, in any case. */
function occupied(w, p) {
  const k = keyOf(p);
  return Object.keys(w.files()).some((f) => keyOf(f) === k || keyOf(f).startsWith(`${k}/`) || k.startsWith(`${keyOf(f)}/`));
}

/** The directories on GitHub that hold a document, a mapping's own path included, by mapping. */
function githubDirs(gh) {
  const out = new Map(Object.keys(ROOTS).map((r) => [r, new Set([ROOTS[r].path])]));
  // Only a directory inside the mapping: a document made as a directory one that GitHub now holds as one file at the mapping's top,
  // sent again with no record after the Trash, names none.
  for (const e of gh.values()) if (e.root && rootOfPath(dirOf(e.loc)) === e.root) out.get(e.root).add(dirOf(e.loc));
  return out;
}

// --- Steps -----------------------------------------------------------------------------

const pick = (rnd, list) => list[Math.floor(rnd() * list.length)];

/** The live folder at a directory of a mapping, as Bikeshed lays it out, if there is one. */
function folderAtDir(w, dir) {
  for (const [k] of w.store) {
    if (!/^folders\/[^/]+$/.test(k)) continue;
    const id = k.slice("folders/".length);
    if (folderPlace(w, id)?.dir === dir) return id;
  }
  return undefined;
}

/**
 * Ruling 4b-R35's orderings, as steps one after another: Bikeshed changes `x`, a file of a loose page it never sends, a copy, or
 * one it writes that .bikeshedignore is first made to leave out, while GitHub edits the page; then a pass, one that hands over
 * once ingest is done, or one the breaker pauses for other documents GitHub removed at once; then GitHub changes that file too;
 * then the line goes. Answers the first step and queues the rest.
 */
function scenario(M, rnd, x, ignored, variant, tok) {
  const race = { k: "race-r35", id: x.id, rel: x.rel, tag: tok(), tok: tok(), hook: rnd() < 0.5 };
  const dt = 30_000;
  const then = [];
  if (ignored) then.push(() => ({ k: "pass", dt }), () => race);
  if (variant === "pass") then.push(() => ({ k: "pass", dt }));
  if (variant === "handover") then.push(() => ({ k: "handover", dt }));
  if (variant === "pause") {
    then.push((L) => {
      const root = L.records.get(x.id)?.root;
      const others = [...L.gh.values()].filter((e) => e.root === root && e.id !== x.id && !L.held.writers.get(x.at)?.includes(e.id)).map((e) => e.id);
      return others.length >= 2 ? { k: "gh-delete", ids: others.slice(0, 3), hook: false } : null;
    }, () => ({ k: "pass", dt }));
  }
  then.push(() => ({ k: "gh-edit-shown", path: x.at, tag: tok(), hook: false }));
  if (ignored) then.push(() => ({ k: "gh-ignore", remove: `/${x.at}`, hook: false }));
  M.queue.push(...then);
  return ignored ? { k: "gh-ignore", add: `/${x.at}`, hook: false } : race;
}

/** A name in another letter case: its first letter's case turned, or nothing when it has none. */
function twinOf(name) {
  const c = name[0];
  const t = c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase();
  return t === c ? undefined : `${t}${name.slice(1)}`;
}

/**
 * What a person does with pull request `n` on GitHub (calls 4 to 6): merge it, as any of GitHub's three methods, resolving what
 * conflicts with Bikeshed's side, GitHub's, words of their own or nothing, or not at all; close it, as a person or as a bot whose
 * webhook comes, never comes, or comes after a pass; push to its branch, or press Update branch; delete its branch. Null with no number.
 */
function pullAction(M, rnd, n, tok) {
  if (n === undefined) return null;
  const hook = rnd() < 0.5;
  const r = rnd();
  if (r < 0.36) return { k: "gh-merge-pr", n, method: pick(rnd, ["merge", "squash", "rebase"]), resolve: rnd() < 0.75, take: pick(rnd, ["ours", "theirs", "new", "new", "gone"]), tok: tok(), hook };
  if (r < 0.5) {
    // Sometimes reopened before any pass sees it closed.
    if (rnd() < 0.4) M.queue.push(() => ({ k: "gh-reopen-pr", n }));
    return { k: "gh-close-pr", n, hook };
  }
  if (r < 0.72) {
    const how = pick(rnd, ["now", "now", "missed", "late"]);
    // Late, its webhook comes after a pass 5 or 30 s on, inside the close's grace, or, half the time, 150 s on, past it, when the pass
    // has read the close as a person's already (ruling 5a-R30). The half is drawn apart, so no other step a seed draws changes.
    if (how === "late") {
      M.queue.push(() => {
        const dt = pick(rnd, [5, 30]);
        return { k: "pass", dt: (M.lateRnd() < 0.5 ? 150 : dt) * 1000 };
      }, () => ({ k: "gh-closer", n, bot: true }));
    }
    return { k: "gh-bot-close-pr", n, how };
  }
  // A commit of a person's on its branch, then, often, a pass and the pull request merged or closed.
  if (r < 0.89) M.queue.push(() => (rnd() < 0.5 ? { k: "pass", dt: 30_000 } : null), () => (rnd() < 0.7 ? pullAction(M, rnd, n, tok) : null));
  if (r < 0.82) return { k: "gh-push-pr-branch", n, tok: tok(), aux: rnd() < 0.3 };
  if (r < 0.89) return { k: "gh-update-branch", n, take: pick(rnd, ["ours", "theirs", "new"]), tok: tok() };
  return { k: "gh-delete-pr-branch", n, hook };
}

/** Choose the next step among what the world allows now, by weight; a scenario's next step first. */
function generate(w, M, rnd) {
  const L = look(w, M);
  while (M.queue.length > 0) {
    const next = M.queue.shift()(L);
    if (next) return next;
  }
  const visible = (p) => !ignoredBy(M.ignore, p);
  // Only what .bikeshedignore leaves in view moves on GitHub here: a rename into or out of what it leaves alone is a removal and a
  // new file, a duplicate by ruling 4b-R23, which the fuzz doesn't model; edits and removals there are left to it.
  const everyGh = [...L.gh.values()];
  const gh = everyGh.filter((e) => e.all.every(visible));
  const live = [...L.docs].filter(([, d]) => !d.trashed && d.place).map(([id]) => id);
  const trashed = [...L.docs].filter(([, d]) => d.trashed).map(([id]) => id);
  const drafted = live.filter((id) => L.docs.get(id).draft);
  const movable = live.filter((id) => {
    const d = L.docs.get(id);
    return d.owner === PEOPLE[ROOTS[d.place.root].who].uid && [...L.folders.values()].filter((f) => !f.trashed && f.place?.root === d.place.root).length > 1;
  });
  const dirs = everyGh.filter((e) => e.dir);
  const withAux = dirs.filter((e) => e.page && e.aux.length > 0);
  const byRoot = new Map(Object.keys(ROOTS).map((r) => [r, everyGh.filter((e) => e.root === r)]));
  const ghDirs = new Map([...githubDirs(L.gh)].map(([r, set]) => [r, new Set([...set].filter((d) => visible(`${d}/x`)))]));
  const ownersListings = gh.filter((e) => {
    const p = L.docs.get(e.id)?.place;
    return e.root && p?.placed && p.root === e.root && p.by === PEOPLE[ROOTS[p.root].who].uid && L.docs.get(e.id).owner !== p.by;
  });
  const subDirs = [...ghDirs].flatMap(([r, set]) => [...set].filter((d) => d !== ROOTS[r].path && L.paths.every((p) => !p.startsWith(`${d}/`) || visible(p))));
  // What is new on GitHub and not yet a document: each page by the word it came with, and the pictures under each mapping.
  const pagesNew = L.paths.filter((p) => rootOfPath(p) && isPagePath(p) && !L.held.holds(p) && !strayAt(M, p)).filter((p) => {
    const word = wordOf(rawOf(w, L.shas[p]).toString("utf8"));
    return word !== undefined && M.fresh.has(word) && !M.arrived.has(word);
  });
  // A bundle's page is its directory's; only a page that is a document alone is renamed or given a twin.
  const loosePagesNew = pagesNew.filter((p) => baseOf(p) !== "index.md");
  const images = L.paths.filter((p) => rootOfPath(p) && p.endsWith(".png"));
  // Each file a live loose page's version holds but its page, by its path there, and where on GitHub its record has it, as a file
  // it writes or a copy.
  const shown = [];
  for (const id of live) {
    const rec = L.records.get(id);
    if (!rec?.shown || rec.paths === undefined) continue;
    const v = versionAt(w, id, numberOf(w.doc(id).currentVersion));
    for (const rel of v.files) {
      if (!rel.endsWith(".png")) continue;
      const at = [...Object.keys(rec.paths), ...Object.keys(rec.shown.copies)].find((p) => p.endsWith(`/${rel}`));
      shown.push({ id, rel, at, copy: at !== undefined && Object.hasOwn(rec.shown.copies, at) });
    }
  }
  const shared = shown.filter((x) => x.copy && L.held.writers.get(x.at)?.some((wr) => live.includes(wr)));
  /** Where a new file goes: a directory of a mapping GitHub holds documents in, or a new one. */
  const newDir = (r) => {
    const there = [...(ghDirs.get(r) ?? [])];
    return there.length > 0 && rnd() < 0.6 ? pick(rnd, there) : `${ROOTS[r].path}/New${++M.n}`;
  };
  const named = live.filter((id) => typeof w.doc(id).fileName === "string" && visible(L.docs.get(id).place?.layout ?? ""));
  const takenOnGithub = named.filter((id) => w.doc(id).sync?.reason === "taken-on-github");
  const paused = Object.keys(ROOTS).filter((r) => L.mappings[r].state === "paused");
  const connected = Object.keys(ROOTS).filter((r) => L.mappings[r].state === "connected");
  const byOwner = paused.filter((r) => L.mappings[r].reason === "by-owner");
  // Documents GitHub has a copy of that their records agree, to change on both sides; pull requests open, and closed ones whose branch
  // is still there; and the live documents a pull request carries now.
  const both = live.filter((id) => L.gh.get(id)?.page && visible(L.gh.get(id).page) && Object.keys(L.records.get(id)?.paths ?? {}).length > 0 && L.records.get(id)?.pr === undefined);
  const prs = openPulls(w);
  const reopenable = pullsOf(w).filter((p) => p.state === "closed" && !p.merged && branchHead(w, p.head) !== undefined);
  const inPull = live.filter((id) => L.records.get(id)?.pr?.number !== undefined && L.records.get(id).pr.closed === undefined);
  const pending = [...w.store.keys()].filter((k) => k.startsWith("githubKicks/") && !(w.handled ?? new Set()).has(k));
  // Unique within the seed's own world, and naming nothing of the seed, so two seeds that draw the same steps hold the same list.
  const tok = () => `t${++M.n}`;
  const hook = () => rnd() < 0.5;
  const dt = pick(rnd, [5, 30, 70, 180]) * 1000;

  const kinds = [
    // GitHub's side.
    [8, everyGh.some((e) => e.page), () => ({ k: "gh-edit", id: pick(rnd, everyGh.filter((e) => e.page)).id, tok: tok(), hook: hook() })],
    [4, gh.length > 0, () => {
      const e = pick(rnd, gh);
      const n = ++M.n;
      return { k: "gh-rename", id: e.id, name: e.dir ? `${baseOf(e.loc)}-r${n}` : `${baseOf(e.loc).replace(/\.md$/, "")}-r${n}.md`, hook: hook() };
    }],
    [4, gh.length > 0, () => {
      const e = pick(rnd, gh);
      const n = ++M.n;
      return { k: "gh-rename", id: e.id, name: e.dir ? `${baseOf(e.loc)}-r${n}` : `${baseOf(e.loc).replace(/\.md$/, "")}-r${n}.md`, tok: tok(), hook: hook() };
    }],
    [4, gh.some((e) => e.root), () => {
      const e = pick(rnd, gh.filter((x) => x.root));
      const other = [...ghDirs.get(e.root)].filter((d) => d !== dirOf(e.loc));
      const dir = other.length > 0 && rnd() < 0.6 ? pick(rnd, other) : `${ROOTS[e.root].path}/Moved${++M.n}`;
      return { k: "gh-move", id: e.id, dir, ...(rnd() < 0.3 ? { tok: tok() } : {}), hook: hook() };
    }],
    // A listing the mapping's owner made of somebody else's document, moved on GitHub to another directory of its mapping: only the
    // listing moves, its home where it is (P2).
    [4, ownersListings.length > 0, () => {
      const e = pick(rnd, ownersListings);
      const other = [...ghDirs.get(e.root)].filter((d) => d !== dirOf(e.loc));
      const dir = other.length > 0 && rnd() < 0.6 ? pick(rnd, other) : `${ROOTS[e.root].path}/Moved${++M.n}`;
      return { k: "gh-move-listing", id: e.id, dir, ...(rnd() < 0.3 ? { tok: tok() } : {}), hook: hook() };
    }],
    // A rename into the other mapping's folder: a removal from its own, never a move across (ruling R85).
    [3, gh.some((e) => e.root), () => {
      const e = pick(rnd, gh.filter((x) => x.root));
      const other = Object.keys(ROOTS).find((r) => r !== e.root);
      const there = [...ghDirs.get(other)];
      return { k: "gh-cross", id: e.id, dir: rnd() < 0.6 ? pick(rnd, there) : `${ROOTS[other].path}/Cross${++M.n}`, ...(rnd() < 0.3 ? { tok: tok() } : {}), hook: hook() };
    }],
    // A move to another directory with a new name, which ingest follows in one write (ruling R88).
    [3, gh.some((e) => e.root), () => {
      const e = pick(rnd, gh.filter((x) => x.root));
      const other = [...ghDirs.get(e.root)].filter((d) => d !== dirOf(e.loc));
      const dir = other.length > 0 && rnd() < 0.6 ? pick(rnd, other) : `${ROOTS[e.root].path}/Moved${++M.n}`;
      const n = ++M.n;
      return { k: "gh-move-rename", id: e.id, dir, name: e.dir ? `${baseOf(e.loc)}-m${n}` : `${baseOf(e.loc).replace(/\.md$/, "")}-m${n}.md`, ...(rnd() < 0.3 ? { tok: tok() } : {}), hook: hook() };
    }],
    [5, everyGh.length > 0, () => ({ k: "gh-delete", ids: [pick(rnd, everyGh).id], hook: hook() })],
    [4, [...byRoot.values()].some((l) => l.length >= 2), () => {
      const list = pick(rnd, [...byRoot.values()].filter((l) => l.length >= 2));
      const n = Math.min(list.length, 2 + Math.floor(rnd() * 2));
      const ids = [];
      while (ids.length < n) {
        const e = pick(rnd, list);
        if (!ids.includes(e.id)) ids.push(e.id);
      }
      return { k: "gh-delete", ids, hook: hook() };
    }],
    [2, withAux.length > 0, () => ({ k: "gh-page-gone", id: pick(rnd, withAux).id, hook: hook() })],
    [3, withAux.length > 0, () => ({ k: "gh-shrink", id: pick(rnd, withAux).id, ...(rnd() < 0.5 ? { tok: tok() } : {}), hook: hook() })],
    [3, dirs.length > 0, () => {
      const e = pick(rnd, dirs);
      return e.aux.length > 0 && rnd() < 0.5 ? { k: "gh-aux", id: e.id, edit: pick(rnd, e.aux), tok: tok(), hook: hook() } : { k: "gh-aux", id: e.id, add: `x${++M.n}.txt`, tok: tok(), hook: hook() };
    }],
    [2, subDirs.length > 0, () => {
      const d = pick(rnd, subDirs);
      return { k: "gh-dir-rename", dir: d, to: `${dirOf(d)}/${baseOf(d)}R${++M.n}`, hook: hook() };
    }],
    // A folder moved under another parent with a new name, which ingest follows in one write (ruling R88).
    [2, subDirs.length > 0, () => {
      const d = pick(rnd, subDirs);
      const r = rootOfPath(d);
      const parents = [...ghDirs.get(r)].filter((p) => p !== dirOf(d) && p !== d && !p.startsWith(`${d}/`));
      return { k: "gh-dir-rename", dir: d, to: `${parents.length > 0 ? pick(rnd, parents) : ROOTS[r].path}/${baseOf(d)}M${++M.n}`, moved: true, hook: hook() };
    }],
    [2, subDirs.length > 0, () => ({ k: "gh-dir-delete", dir: pick(rnd, subDirs), hook: hook() })],
    [1, gh.length > 0, () => ({ k: "gh-dir-delete", dir: ROOTS[pick(rnd, gh.filter((e) => e.root)).root].path, hook: hook() })],
    // Bikeshed's side.
    [7, live.length > 0, () => ({ k: "bs-edit", id: pick(rnd, live), tok: tok(), notes: rnd() < 0.3 })],
    [4, true, () => {
      const root = pick(rnd, Object.keys(ROOTS));
      const into = [...L.folders].filter(([, f]) => !f.trashed && f.place?.root === root).map(([id]) => id);
      return { k: "bs-publish", id: `p${++M.n}`, folder: pick(rnd, into), dir: rnd() < 0.3, tok: tok() };
    }],
    [3, live.some((id) => !L.docs.get(id).draft), () => ({ k: "bs-draft", id: pick(rnd, live.filter((id) => !L.docs.get(id).draft)), ...(rnd() < 0.6 ? { tok: tok() } : {}) })],
    [2, drafted.length > 0, () => ({ k: "bs-draft-publish", id: pick(rnd, drafted), tok: tok() })],
    [2, drafted.length > 0, () => ({ k: "bs-draft-discard", id: pick(rnd, drafted) })],
    [3, live.length > 0, () => ({ k: "bs-trash", id: pick(rnd, live) })],
    [3, trashed.length > 0, () => ({ k: "bs-restore", id: pick(rnd, trashed) })],
    [4, movable.length > 0, () => {
      const id = pick(rnd, movable);
      const d = L.docs.get(id);
      const into = [...L.folders].filter(([fid, f]) => !f.trashed && f.place?.root === d.place.root && fid !== d.place.folderId).map(([fid]) => fid);
      return { k: "bs-move", id, folder: pick(rnd, into) };
    }],
    // Its owner moves it while a pass is under way, after the pass listed it, out of every tree sometimes: GitHub's move never
    // overwrites it (ruling R87).
    [3, movable.length > 0, () => {
      const id = pick(rnd, movable);
      const d = L.docs.get(id);
      const into = [...L.folders].filter(([fid, f]) => !f.trashed && f.place?.root === d.place.root && fid !== d.place.folderId).map(([fid]) => fid);
      return { k: "race-move", id, folder: d.place.root === "hb" && rnd() < 0.3 ? "plain" : pick(rnd, into), dt };
    }],
    // A listing: added, or moved, in a live folder of the lister's own or in Guides, giving that folder's people a role or nothing; or taken out.
    [3, Object.keys(LISTERS).some((id) => L.docs.get(id) && !L.docs.get(id).trashed), () => {
      const id = pick(rnd, Object.keys(LISTERS).filter((x) => L.docs.get(x) && !L.docs.get(x).trashed));
      const who = pick(rnd, LISTERS[id]);
      const into = [...L.folders].filter(([fid, f]) => !f.trashed && f.place && (f.place.root === (who === "ana" ? "hb" : "ben-notes") || within(w, fid, "guides"))).map(([fid]) => fid);
      return { k: "bs-place", id, who, folder: pick(rnd, into), role: pick(rnd, ROLES) };
    }],
    [2, Object.keys(LISTERS).some((id) => L.docs.get(id)?.listers.length > 0), () => {
      const id = pick(rnd, Object.keys(LISTERS).filter((x) => L.docs.get(x)?.listers.length > 0));
      return { k: "bs-unplace", id, folder: pick(rnd, w.doc(id).placements.map((x) => x.folderId)) };
    }],
    [2, live.some((id) => !M.open.has(id)), () => ({ k: "bs-editor-open", id: pick(rnd, live.filter((id) => !M.open.has(id))) })],
    [3, M.open.size > 0, () => ({ k: "bs-editor-close", id: pick(rnd, [...M.open]) })],
    // New files on GitHub (lib/github/arrive.ts): a loose page, showing a picture half the time, one new or one a page beside it
    // shows already; a bundle; a directory of pages; a page in another letter case beside one GitHub has, or two new at once.
    [6, true, () => {
      const dir = newDir(pick(rnd, Object.keys(ROOTS)));
      const name = `n${++M.n}`;
      let img;
      if (rnd() < 0.5) {
        const here = images.filter((p) => dirOf(p) === `${dir}/img`);
        img = here.length > 0 && rnd() < 0.6 ? { path: pick(rnd, here) } : { path: `${dir}/img/i${++M.n}.png`, tag: tok() };
      }
      // Sometimes, while it hasn't come in yet: Bikeshed makes a document of its name, or a pass dies once its reservation, or the
      // batch that makes its document, lands.
      const next = rnd();
      if (next < 0.2) M.queue.push(() => (folderAtDir(w, dir) ? { k: "bs-same-name", path: `${dir}/${name}.md`, id: `p${++M.n}`, tok: tok(), named: rnd() < 0.4 } : null));
      else if (next < 0.4) {
        // Its title changed on GitHub before the pass after it: it still comes in under the id it reserved.
        const reservation = rnd() < 0.5;
        M.queue.push(() => ({ k: "crash-on", key: reservation ? `${CONN}/items/${name}` : `docs/${name}`, dt }));
        if (reservation && rnd() < 0.6) M.queue.push(() => ({ k: "gh-retitle-new", path: `${dir}/${name}.md`, title: `${name.toUpperCase()} R${++M.n}`, hook: false }));
      }
      return { k: "gh-add", dir, name, tok: tok(), ...(img ? { img } : {}), hook: hook() };
    }],
    [2, true, () => ({ k: "gh-add-bundle", dir: newDir(pick(rnd, Object.keys(ROOTS))), name: `n${++M.n}`, tok: tok(), hook: hook() })],
    [2, true, () => {
      const names = [`n${++M.n}`, `n${++M.n}`];
      return { k: "gh-add-dir", dir: newDir(pick(rnd, Object.keys(ROOTS))), sub: `D${++M.n}`, names, ...(rnd() < 0.4 ? { deep: `n${++M.n}` } : {}), tok: tok(), hook: hook() };
    }],
    [3, true, () => {
      const pages = [...gh.filter((e) => e.root && e.page && !e.dir).map((e) => e.page), ...loosePagesNew];
      if (pages.length > 0 && rnd() < 0.6) {
        const of = pick(rnd, pages);
        return { k: "gh-twin", of, to: `${dirOf(of)}/${twinOf(baseOf(of)) ?? baseOf(of)}`, name: `n${++M.n}`, tok: tok(), hook: hook() };
      }
      const name = `n${++M.n}`;
      return { k: "gh-twin", to: `${newDir(pick(rnd, Object.keys(ROOTS)))}/${name}.md`, pair: `N${name.slice(1)}.md`, name, twin: `n${++M.n}`, tok: tok(), hook: hook() };
    }],
    // A line of .bikeshedignore: one more, leaving a document, a picture, a directory or a page not yet in alone, or one taken out.
    [3, true, () => {
      if (M.ignore.length > 0 && (M.ignore.length >= 3 || rnd() < 0.4)) return { k: "gh-ignore", remove: pick(rnd, M.ignore), hook: hook() };
      const targets = [...everyGh.filter((e) => e.root).map((e) => `/${e.loc}`), ...images.map((p) => `/${p}`), ...subDirs.map((d) => `/${d}/`), ...pagesNew.map((p) => `/${baseOf(p) === "index.md" ? dirOf(p) : p}`)];
      const line = targets.length > 0 ? pick(rnd, targets) : undefined;
      return line && !M.ignore.includes(line) ? { k: "gh-ignore", add: line, hook: hook() } : { k: "pass", dt };
    }],
    // A page new on GitHub retitled there before it came in.
    [1, loosePagesNew.length > 0, () => ({ k: "gh-retitle-new", path: pick(rnd, loosePagesNew), title: `T${++M.n}`, hook: hook() })],
    // A page new on GitHub renamed there before it came in: what lets it through once a name in Bikeshed is in its way.
    [3, loosePagesNew.length > 0, () => {
      const from = pick(rnd, loosePagesNew);
      return { k: "gh-rename-new", from, to: `${dirOf(from)}/${baseOf(from).replace(/\.md$/, "")}-x${++M.n}.md`, hook: hook() };
    }],
    // Bikeshed makes a document whose name a page GitHub has, not in yet, holds: unnamed, so the send seeds its name after the page
    // came in (ruling 4b-R30), or named so by somebody, so both wait until either is renamed (Review Focus 2).
    [4, pagesNew.some((p) => folderAtDir(w, dirOf(p))), () => {
      const path = pick(rnd, pagesNew.filter((p) => folderAtDir(w, dirOf(p))));
      return { k: "bs-same-name", path, id: `p${++M.n}`, tok: tok(), named: rnd() < 0.4 };
    }],
    [2, named.length > 0, () => {
      const id = takenOnGithub.length > 0 && rnd() < 0.7 ? pick(rnd, takenOnGithub) : pick(rnd, named);
      const name = w.doc(id).fileName;
      const dot = name.lastIndexOf(".");
      return { k: "bs-rename", id, name: `${dot > 0 ? name.slice(0, dot) : name}-b${++M.n}${dot > 0 ? name.slice(dot) : ""}` };
    }],
    // A picture a loose page shows, changed in Bikeshed, on the page that writes it or one holding a copy, or taken out of its
    // version; or changed or removed on GitHub.
    [5, shown.length > 0, () => {
      const x = shared.length > 0 && rnd() < 0.5 ? pick(rnd, shared) : pick(rnd, shown);
      return { k: "bs-edit-shown", id: x.id, rel: x.rel, tag: tok() };
    }],
    [1, shown.length > 0, () => {
      const x = pick(rnd, shown);
      return { k: "bs-unshow", id: x.id, rel: x.rel };
    }],
    [4, images.some((p) => L.held.holds(p)), () => ({ k: "gh-edit-shown", path: pick(rnd, images.filter((p) => L.held.holds(p))), tag: tok(), ...(rnd() < 0.15 ? { del: true } : {}), hook: hook() })],
    // Ruling 4b-R35: in one interval Bikeshed changes only a file it never sends, a copy or one .bikeshedignore leaves out, while
    // GitHub edits the page; then a pass, one that hands over before its send, or one the breaker pauses; then GitHub changes that
    // file too, which holds the page changed-on-github, Bikeshed's bytes kept.
    [4, shown.some((x) => x.copy && L.gh.get(x.id)?.page) || shown.some((x) => !x.copy && x.at && L.gh.get(x.id)?.page), () => {
      const copies = shown.filter((x) => x.copy && L.gh.get(x.id)?.page);
      const writes = shown.filter((x) => !x.copy && x.at && L.gh.get(x.id)?.page);
      const ignored = writes.length > 0 && (copies.length === 0 || rnd() < 0.4);
      const x = pick(rnd, ignored ? writes : copies);
      const variant = pick(rnd, ["pass", "handover", "pause"]);
      return scenario(M, rnd, x, ignored, variant, tok);
    }],
    // Two loose pages that show one picture, both changed in Bikeshed in one interval, the page holding a copy among them so its
    // record is the commit's: the picture on the page that writes it, or the copy taken out of the other's version; then a pass that
    // dies once its commit is in, before any record is written: the window between the send's copy drop or refresh and its record
    // write.
    [3, shared.length > 0, () => {
      const x = pick(rnd, shared);
      const writer = L.held.writers.get(x.at).find((wr) => live.includes(wr));
      const rel = shown.find((y) => y.id === writer && y.at === x.at)?.rel;
      if (!rel) return { k: "pass", dt };
      M.queue.push(() => ({ k: "crash-ref", dt }));
      if (rnd() < 0.5) return { k: "bs-edit-shown", id: writer, rel, tag: tok(), also: [{ id: x.id, tok: tok() }] };
      return { k: "bs-unshow", id: x.id, rel: x.rel, also: [{ id: x.id, tok: tok() }, { id: writer, rel, tag: tok() }] };
    }],
    // A loose page to the Trash, a pass that takes it off GitHub, and back: it goes back to its old path, loose, what it shows where
    // it was (ruling 4b-R47).
    [2, shown.length > 0, () => {
      const id = pick(rnd, [...new Set(shown.map((x) => x.id))]);
      M.queue.push(() => ({ k: "pass", dt }), () => ({ k: "bs-restore", id }));
      return { k: "bs-trash", id };
    }],
    // A pass that dies once the reservation of a page new on GitHub lands, or once the batch that makes its document does.
    [3, pagesNew.length > 0, () => {
      const word = wordOf(rawOf(w, L.shas[pick(rnd, pagesNew)]).toString("utf8"));
      return { k: "crash-on", key: rnd() < 0.5 ? `${CONN}/items/${word}` : `docs/${word}`, dt };
    }],
    [2, true, () => ({ k: "crash-ref", dt })],
    // The breaker's two answers, and its owner pausing a mapping by hand and resuming it: another's send moves the head on meanwhile
    // (ruling 5a-R10).
    [6, paused.some((r) => L.mappings[r].reason === "deletes"), () => ({ k: "op", op: "applyDeletes", root: pick(rnd, paused.filter((r) => L.mappings[r].reason === "deletes")) })],
    [6, paused.some((r) => L.mappings[r].reason !== "by-owner"), () => ({ k: "op", op: "putBack", root: pick(rnd, paused.filter((r) => L.mappings[r].reason !== "by-owner")) })],
    [2, connected.length > 0, () => ({ k: "op", op: "pause", root: pick(rnd, connected) })],
    // Ruling 5a-R10's path with nothing dying: a page new in one mapping sent, that mapping paused by hand, the other's send moving
    // the head on, GitHub renaming the new page, then the first resumed and a pass.
    [2, connected.length === 2, () => {
      const root = pick(rnd, connected);
      const other = connected.find((r) => r !== root);
      const into = [...L.folders].filter(([, f]) => !f.trashed && f.place?.root === root).map(([fid]) => fid);
      const id = `p${++M.n}`;
      const name = `${id}-r${++M.n}.md`;
      const edit = live.filter((x) => L.docs.get(x).place?.root === other);
      M.queue.push(
        () => ({ k: "pass", dt }),
        () => ({ k: "op", op: "pause", root }),
        () => (edit.length > 0 ? { k: "bs-edit", id: pick(rnd, edit), tok: tok(), notes: false } : null),
        () => ({ k: "pass", dt }),
        () => ({ k: "gh-rename", id, name, hook: true }),
        () => ({ k: "op", op: "resume", root }),
        () => ({ k: "pass", dt }),
      );
      return { k: "bs-publish", id, folder: pick(rnd, into), dir: false, tok: tok() };
    }],
    [6, byOwner.length > 0, () => ({ k: "op", op: "resume", root: pick(rnd, byOwner) })],
    // Changed on both sides in one interval, a document GitHub has a copy of: a new version or a draft in Bikeshed, and GitHub's edit of
    // its page; the next pass carries Bikeshed's copy in a pull request (call 2).
    [8, both.length > 0, () => {
      // Then, often, a pass that opens its pull request, and what a person does with it.
      // Or Bikeshed's copy changes again, carried on its branch, or its document goes to the Trash, which closes it (calls 5, 7).
      const id = pick(rnd, both);
      const then = rnd();
      const number = (L2) => L2.records.get(id)?.pr?.number;
      M.queue.push(() => ({ k: "pass", dt }));
      if (then < 0.6) M.queue.push((L2) => pullAction(M, rnd, number(L2), tok));
      else if (then < 0.8) M.queue.push((L2) => (number(L2) === undefined ? null : rnd() < 0.5 ? { k: "bs-edit", id, tok: tok(), notes: false } : { k: "bs-draft", id, tok: tok() }), () => ({ k: "pass", dt }));
      else if (then < 0.95) M.queue.push((L2) => (number(L2) === undefined ? null : { k: "bs-trash", id }), () => ({ k: "pass", dt }));
      // Bikeshed's side: a new version; a draft with words of its own; or a new version and a draft saved as it is, which a pull
      // request carries with the version and its settle lets go of with no version when GitHub's copy is the same (call 6).
      const side = rnd();
      return { k: "both-edit", id, tok: tok(), draft: side < 0.35 ? true : side < 0.55 ? "same" : false, hook: hook() };
    }],
    // What people do with a pull request of Bikeshed's on GitHub (calls 4 to 6): merge it, as any of GitHub's three methods, resolving
    // what conflicts with Bikeshed's side, GitHub's, words of their own or nothing, or not at all; close it, as a person or as a bot
    // whose webhook comes, never comes, or comes later; push to its branch, or press Update branch; delete its branch; reopen it.
    [6, prs.length > 0, () => pullAction(M, rnd, pick(rnd, prs).number, tok)],
    [4, reopenable.length > 0, () => ({ k: "gh-reopen-pr", n: pick(rnd, reopenable).number })],
    // Bikeshed's side of one: its copy changed again, carried on the branch; or its document to the Trash, which closes it (calls 5, 7).
    [4, inPull.length > 0, () => (rnd() < 0.5 ? { k: "bs-edit", id: pick(rnd, inPull), tok: tok(), notes: rnd() < 0.3 } : { k: "bs-draft", id: pick(rnd, inPull), tok: tok() })],
    [2, inPull.length > 0, () => ({ k: "bs-trash", id: pick(rnd, inPull) })],
    // Passes and kicks.
    [8, true, () => ({ k: "pass", dt })],
    [6, true, () => ({ k: "kick", source: pick(rnd, ["webhook", "doc", "op", "open"]), ref: pick(rnd, [...M.ids]), dt })],
    [4, true, () => ({ k: "dup", source: pick(rnd, ["webhook", "doc", "op"]), ref: pick(rnd, [...M.ids]), together: rnd() < 0.5, dt })],
    [6, true, () => ({ k: "crash", after: 1 + Math.floor(rnd() * rnd() * 40), dt })],
    // A pass that dies right after a write to one document or folder lands: between a move and its rename, were they two (ruling R88).
    [4, M.touched.length > 0, () => ({ k: "crash-on", key: pick(rnd, M.touched), dt })],
    [2, pending.length > 0, () => ({ k: "drain", dt })],
    [1, pending.length > 0, () => ({ k: "drop" })],
  ];
  const open = kinds.filter(([wt, ok]) => ok && wt > 0);
  let r = rnd() * open.reduce((n, [wt]) => n + wt, 0);
  for (const [wt, , make] of open) {
    r -= wt;
    if (r < 0) return readmeVariant(w, M, L, make());
  }
  return readmeVariant(w, M, L, open.at(-1)[2]());
}

/** A README's file names, in any case, `.markdown` too (N4). */
const README_NAMES = ["README.md", "readme.markdown", "README.MD"];
const README = /^readme\.(md|markdown)$/i;

/** The live documents at home in a folder whose file name is a README's, by id, as records have them. */
function readmesAt(w, folderId) {
  const out = [];
  for (const [k, d] of w.store) {
    if (!/^docs\/[^/]+$/.test(k) || d.folderId !== folderId || d.trashed || d.purgedAt != null || d.unpublished || (d.kind ?? "document") !== "document") continue;
    if (typeof d.fileName === "string" && README.test(d.fileName)) out.push(k.slice("docs/".length));
  }
  return out.sort();
}

/**
 * Some of the steps a seed draws, a README's name instead (decision 5): a page new on GitHub named one, a page GitHub renames to
 * one, a document renamed to one in Bikeshed, or published titled README, which seeds it `README.md`; and, where its folder has a
 * README already, a second one named as a race past the name checks would name it, so a folder holds two and the tie-break decides.
 * Their Trash, moves, renames away and removals are the steps every document meets. Drawn from the seed's own README generator, so
 * no other step changes.
 */
function readmeVariant(w, M, L, s) {
  const rr = M.readmeRnd;
  if (s.k === "gh-add" && M.queue.length === 0 && rr() < 0.2) return { ...s, file: pick(rr, README_NAMES) };
  if (s.k === "gh-rename" && L.gh.get(s.id) && !L.gh.get(s.id).dir && rr() < 0.2) return { ...s, name: pick(rr, README_NAMES) };
  if (s.k === "bs-rename" && !M.dirDocs.has(s.id) && /\.(md|markdown)$/i.test(w.doc(s.id)?.fileName ?? "")) {
    const others = readmesAt(w, w.doc(s.id).folderId).filter((d) => d !== s.id);
    if (others.length > 0 && rr() < 0.8) return { ...s, name: pick(rr, README_NAMES), raced: true };
    if (rr() < 0.3) return { ...s, name: pick(rr, README_NAMES) };
  }
  if (s.k === "bs-publish" && !s.dir) {
    const holding = [...L.folders].filter(([fid, f]) => f.place && readmesAt(w, fid).length > 0).map(([fid]) => fid).sort();
    if (holding.length > 0 && rr() < 0.9) return { ...s, folder: pick(rr, holding), raced: pick(rr, README_NAMES) };
    if (rr() < 0.3) return { ...s, title: "README" };
  }
  return s;
}

/** A pass that dies after the `after`-th write, to Firestore or to GitHub: nothing written after it, the lease left as it was. */
async function crashingPass(w, after) {
  const { store } = w;
  const own = { set: store.set, delete: store.delete, clear: store.clear };
  let writes = 0;
  let dead = false;
  let restoring = false;
  const died = () => {
    throw Object.assign(new Error("the pass died"), { code: 14 });
  };
  const counted = (fn) =>
    function (...args) {
      if (dead && !restoring) died();
      const out = fn.apply(store, args);
      if (!restoring && ++writes >= after) dead = true;
      return out;
    };
  store.set = counted(own.set);
  store.delete = counted(own.delete);
  // A transaction refused part way puts the store back as it was: that is the fake's own bookkeeping, not a write.
  store.clear = function () {
    restoring = true;
    queueMicrotask(() => {
      restoring = false;
    });
    return own.clear.call(store);
  };
  const lost = () => new TypeError("fetch failed", { cause: Object.assign(new Error("other side closed"), { code: "UND_ERR_SOCKET" }) });
  w.tap({
    before: () => {
      if (dead) throw lost();
    },
    after: (req) => {
      if (req.method === "GET") return undefined;
      if (++writes >= after) {
        dead = true;
        // Written on GitHub; the answer never arrived.
        throw lost();
      }
      return undefined;
    },
  });
  try {
    await w.pass();
  } catch (error) {
    if (!dead) throw error;
  } finally {
    Object.assign(store, own);
    lib.client().setTransport(w.gh.transport);
  }
  // A pass that died held the lease: the next one takes it once it has run out.
  if (dead) w.clock += lib.lease().LEASE_MS + MIN;
  return dead;
}

/** Remember what a step changed on GitHub, the last few only. */
function touch(M, key) {
  M.touched = [...M.touched.filter((k) => k !== key), key].slice(-4);
}

/** A pass that dies once the first write to `key` has landed, its whole transaction in, and nothing after it: the lease left as it was. */
async function passDyingOn(w, key) {
  const { store } = w;
  const own = { set: store.set, delete: store.delete, clear: store.clear };
  let dead = false;
  let landed = false;
  let restoring = false;
  const died = () => {
    throw Object.assign(new Error("the pass died"), { code: 14 });
  };
  store.set = function (k, v) {
    if (dead && !restoring) died();
    const out = own.set.call(store, k, v);
    if (k === key && !restoring && !landed) {
      landed = true;
      queueMicrotask(() => {
        dead = true;
      });
    }
    return out;
  };
  store.delete = function (k) {
    if (dead && !restoring) died();
    return own.delete.call(store, k);
  };
  store.clear = function () {
    restoring = true;
    queueMicrotask(() => {
      restoring = false;
    });
    return own.clear.call(store);
  };
  w.tap({
    before: () => {
      if (dead) throw new TypeError("fetch failed", { cause: Object.assign(new Error("other side closed"), { code: "UND_ERR_SOCKET" }) });
    },
  });
  try {
    await w.pass();
  } catch (error) {
    if (!dead) throw error;
  } finally {
    Object.assign(store, own);
    lib.client().setTransport(w.gh.transport);
  }
  if (dead) w.clock += lib.lease().LEASE_MS + MIN;
  return dead;
}

/**
 * A pass that dies once GitHub has moved the branch to its commit, the answer lost: its commit is in, and no record of it is
 * written, nor anything after it. The lease left as it was.
 */
async function passDyingAtRef(w) {
  const { store } = w;
  const own = { set: store.set, delete: store.delete, clear: store.clear };
  let dead = false;
  let restoring = false;
  const died = () => {
    throw Object.assign(new Error("the pass died"), { code: 14 });
  };
  store.set = function (k, v) {
    if (dead && !restoring) died();
    return own.set.call(store, k, v);
  };
  store.delete = function (k) {
    if (dead && !restoring) died();
    return own.delete.call(store, k);
  };
  store.clear = function () {
    restoring = true;
    queueMicrotask(() => {
      restoring = false;
    });
    return own.clear.call(store);
  };
  const lost = () => new TypeError("fetch failed", { cause: Object.assign(new Error("other side closed"), { code: "UND_ERR_SOCKET" }) });
  w.tap({
    before: () => {
      if (dead) throw lost();
    },
    after: (req, path, res) => {
      if (req.method !== "PATCH" || !path.includes("/git/refs/") || res.status >= 300) return undefined;
      dead = true;
      throw lost();
    },
  });
  try {
    await w.pass();
  } catch (error) {
    if (!dead) throw error;
  } finally {
    Object.assign(store, own);
    lib.client().setTransport(w.gh.transport);
  }
  if (dead) w.clock += lib.lease().LEASE_MS + MIN;
  return dead;
}

/**
 * A draft of `id`'s current version, as the editor saves one, under a prefix of its own: with `tok`, its page saved with those words and
 * what it shows kept; without, its page saved as the version has it, which a pull request has nothing of to carry (call 3).
 */
function saveDraft(w, M, id, tok) {
  const d = w.doc(id);
  const storagePrefix = `docs/${id}/drafts/d${++M.drafts}`;
  const v = versionAt(w, id, numberOf(d.currentVersion));
  const page = v.sourceEntry ?? "index.md";
  const was = fileOf(w, id, v, page) ?? Buffer.from("");
  w.bucket.objects.set(`${storagePrefix}/${page}`, tok === undefined ? was : Buffer.from(pageText(id, tok) + tailOf(was.toString("utf8"))));
  w.bucket.objects.set(`${storagePrefix}/index.html`, Buffer.from(`<p>${id} ${tok ?? "as it is"}</p>`));
  return { baseVersion: d.currentVersion, entry: "index.html", storagePrefix };
}

/**
 * What a person resolves a path both sides changed to, in a merge or an Update branch: the pull request's side, `ours`; the connected
 * branch's, `theirs`; words of their own, `new`, which a picture takes from the pull request's side; or nothing there, `gone`.
 */
function resolution(w, q, take, tok, prHead) {
  const ours = filesIn(w, treeAt(w, prHead)).get(q);
  const theirs = shasOf(w)[q];
  if (take === "gone") return null;
  const side = take === "theirs" ? theirs : ours;
  if (take !== "new") return side === undefined ? null : rawOf(w, side);
  const text = rawOf(w, ours ?? theirs).toString("utf8");
  const word = wordOf(text);
  if (word === undefined) return rawOf(w, ours ?? theirs);
  return isPagePath(q) ? pageText(word, tok) + tailOf(text) : auxText(word, tok);
}

/** Run one step. Anything the world doesn't allow now (a replayed step's target gone, say) does nothing. */
async function exec(w, M, s) {
  // Every pass runs once the clock has moved on by its step's interval: what a close's grace is measured against.
  if (PASSES.has(s.k)) M.passAt = w.clock + (s.dt ?? 0);
  const gh = scanGithub(w, M);
  const e = s.id ? gh.get(s.id) : undefined;
  switch (s.k) {
    case "gh-edit": {
      if (!e?.page) return "skip";
      push(w, { [e.page]: pageText(e.id, s.tok) }, {}, s.hook);
      return "done";
    }
    case "gh-rename":
    case "gh-move":
    case "gh-move-listing":
    case "gh-move-rename": {
      if (!e || !e.root) return "skip";
      const to = s.k === "gh-rename" ? `${dirOf(e.loc)}/${s.name}` : s.k === "gh-move-rename" ? `${s.dir}/${s.name}` : `${s.dir}/${baseOf(e.loc)}`;
      if (rootOfPath(to) !== e.root || to === e.loc || occupied(w, to)) return "skip";
      const { changes, renames } = relocate(w, M, e, to, s.tok);
      push(w, changes, renames, s.hook);
      touch(M, `docs/${e.id}`);
      return "done";
    }
    case "gh-cross": {
      if (!e || !e.root) return "skip";
      const to = `${s.dir}/${baseOf(e.loc)}`;
      if (!rootOfPath(to) || rootOfPath(to) === e.root || occupied(w, to)) return "skip";
      const { changes, renames } = relocate(w, M, e, to, s.tok);
      push(w, changes, renames, s.hook);
      // Between two mappings of one owner it is a move, which Bikeshed follows (ruling R85); otherwise a copy new in the other.
      if (M.cfg.sameOwner) touch(M, `docs/${e.id}`);
      else M.strays.add(to);
      return "done";
    }
    case "gh-delete": {
      const changes = {};
      for (const id of s.ids) for (const f of gh.get(id)?.all ?? []) changes[f] = null;
      if (Object.keys(changes).length === 0) return "skip";
      push(w, changes, {}, s.hook);
      return "done";
    }
    case "gh-page-gone": {
      if (!e?.dir || !e.page || e.aux.length === 0) return "skip";
      push(w, { [e.page]: null }, {}, s.hook);
      return "done";
    }
    case "gh-shrink": {
      if (!e?.dir || !e.page || e.aux.length === 0) return "skip";
      const changes = Object.fromEntries(e.aux.map((f) => [f, null]));
      if (s.tok) changes[e.page] = pageText(e.id, s.tok);
      push(w, changes, {}, s.hook);
      return "done";
    }
    case "gh-aux": {
      if (!e?.dir) return "skip";
      const p = s.add ? `${e.loc}/${s.add}` : s.edit;
      if (s.edit && !e.aux.includes(s.edit)) return "skip";
      push(w, { [p]: auxText(e.id, s.tok) }, {}, s.hook);
      return "done";
    }
    case "gh-dir-rename":
    case "gh-dir-delete": {
      const files = w.files();
      const under = Object.keys(files).filter((f) => f.startsWith(`${s.dir}/`));
      if (under.length === 0 || (s.to && occupied(w, s.to))) return "skip";
      const changes = Object.fromEntries(under.map((f) => [f, null]));
      const renames = {};
      if (s.to) {
        for (const f of under) changes[`${s.to}${f.slice(s.dir.length)}`] = files[f];
        for (const x of gh.values()) if (x.loc.startsWith(`${s.dir}/`)) declare(M, x, `${s.to}${x.loc.slice(s.dir.length)}`, renames);
      }
      push(w, changes, renames, s.hook);
      const moving = [...w.store.entries()].find(([k]) => /^folders\/[^/]+$/.test(k) && folderPlace(w, k.slice("folders/".length))?.dir === s.dir);
      if (s.to && moving) touch(M, moving[0]);
      // A copy new in a mapping goes wherever its directory goes, and is still no copy of its document's.
      if (s.to) for (const x of [...M.strays]) if (x.startsWith(`${s.dir}/`)) M.strays.delete(x) && M.strays.add(`${s.to}${x.slice(s.dir.length)}`);
      return "done";
    }
    case "gh-add": {
      const page = `${s.dir}/${s.file ?? `${s.name}.md`}`;
      if (!rootOfPath(page) || occupied(w, page)) return "skip";
      const changes = {};
      if (s.img?.tag) {
        if (occupied(w, s.img.path)) return "skip";
        changes[s.img.path] = imageBytes(s.img.tag);
      }
      changes[page] = newPage(s.name, s.tok, s.img ? `\n![${s.name}](${s.img.path.slice(s.dir.length + 1)})\n` : "");
      push(w, changes, {}, s.hook);
      M.fresh.add(s.name);
      return "done";
    }
    case "gh-add-bundle": {
      const at = `${s.dir}/${s.name}`;
      if (!rootOfPath(at) || occupied(w, at)) return "skip";
      push(w, { [`${at}/index.md`]: newPage(s.name, s.tok), [`${at}/notes.txt`]: auxText(s.name, `${s.tok}n`) }, {}, s.hook);
      M.fresh.add(s.name);
      return "done";
    }
    case "gh-add-dir": {
      const at = `${s.dir}/${s.sub}`;
      if (!rootOfPath(at) || occupied(w, at)) return "skip";
      const changes = Object.fromEntries(s.names.map((n) => [`${at}/${n}.md`, newPage(n, s.tok)]));
      if (s.deep) changes[`${at}/S${s.deep.slice(1)}/${s.deep}.md`] = newPage(s.deep, s.tok);
      push(w, changes, {}, s.hook);
      for (const n of [...s.names, ...(s.deep ? [s.deep] : [])]) M.fresh.add(n);
      return "done";
    }
    case "gh-twin": {
      // Its twin, by name, is on GitHub already; or both are new, pushed at once.
      const files = w.files();
      if (!rootOfPath(s.to) || files[s.to] !== undefined) return "skip";
      if (s.of !== undefined && files[s.of] === undefined) return "skip";
      const changes = { [s.to]: newPage(s.name, s.tok) };
      if (s.pair) {
        const other = `${dirOf(s.to)}/${s.pair}`;
        if (occupied(w, s.to) || files[other] !== undefined) return "skip";
        changes[other] = newPage(s.twin, s.tok);
        M.fresh.add(s.twin);
      }
      push(w, changes, {}, s.hook);
      M.fresh.add(s.name);
      return "done";
    }
    case "gh-ignore": {
      const lines = s.add ? [...M.ignore, s.add] : M.ignore.filter((l) => l !== s.remove);
      if (lines.length === M.ignore.length) return "skip";
      push(w, { [IGNORE]: lines.length > 0 ? `${lines.join("\n")}\n` : null }, {}, s.hook);
      M.ignore = lines;
      return "done";
    }
    case "gh-retitle-new": {
      const t = w.files()[s.path];
      const word = t === undefined ? undefined : wordOf(t);
      if (word === undefined || !M.fresh.has(word) || M.arrived.has(word)) return "skip";
      push(w, { [s.path]: `---\ntitle: ${s.title}\n---\n${t.replace(FRONT, "")}` }, {}, s.hook);
      return "done";
    }
    case "gh-rename-new": {
      const files = w.files();
      if (files[s.from] === undefined || occupied(w, s.to) || !rootOfPath(s.to)) return "skip";
      push(w, { [s.from]: null, [s.to]: files[s.from] }, {}, s.hook);
      return "done";
    }
    case "gh-edit-shown": {
      if (!(s.path in shasOf(w))) return "skip";
      push(w, { [s.path]: s.del ? null : imageBytes(s.tag) }, {}, s.hook);
      return "done";
    }
    case "bs-same-name": {
      const word = wordOf(w.files()[s.path] ?? "");
      const into = folderAtDir(w, dirOf(s.path));
      if (word === undefined || M.arrived.has(word) || M.ids.has(s.id) || !into) return "skip";
      const who = ROOTS[folderPlace(w, into).root].who;
      publishDoc(w, M, s.id, into, who, false, s.tok, baseOf(s.path).replace(/\.md$/, ""));
      // Named so in Bikeshed by its owner, as the Rename dialog names it: refused when a name there is in the way (N5).
      if (s.named) await asPerson(w, () => lib.management().renameFile(ctxOf(w, who), s.id, baseOf(s.path), { typed: true }));
      return "done";
    }
    case "bs-rename": {
      const d = w.doc(s.id);
      if (!d || d.trashed) return "skip";
      // A second README beside the folder's, named past the name checks as a race between two renames would leave it.
      if (s.raced) {
        d.fileName = s.name;
        return "done";
      }
      const r = await asPerson(w, () => lib.management().renameFile(ctxOf(w, whoOf(d.ownerUid)), s.id, s.name, { typed: true }));
      return r?.refused ? "refused" : "done";
    }
    case "bs-edit-shown":
    case "bs-unshow":
    case "race-r35": {
      const d = w.doc(s.id);
      if (!d || d.trashed || !versionAt(w, s.id, numberOf(d.currentVersion)).files.includes(s.rel)) return "skip";
      if (s.k === "race-r35" && !e?.page) return "skip";
      const files = s.k === "bs-unshow" ? [] : [{ rel: s.rel, data: imageBytes(s.tag) }];
      const r = await revise(w, M, s.id, null, false, { files, ...(s.k === "bs-unshow" ? { remove: [s.rel] } : {}) });
      if (!("versionId" in r)) return "refused";
      // In the same interval, a page edited, or the picture changed on the page that writes it.
      for (const a of s.also ?? []) {
        const o = w.doc(a.id);
        if (!o || o.trashed) continue;
        const files = a.rel && versionAt(w, a.id, numberOf(o.currentVersion)).files.includes(a.rel) ? [{ rel: a.rel, data: imageBytes(a.tag) }] : [];
        if (a.tok || files.length > 0) await revise(w, M, a.id, a.tok ?? null, false, { files });
      }
      if (s.k === "race-r35") push(w, { [e.page]: pageText(e.id, s.tok) + tailOf(w.files()[e.page]) }, {}, s.hook);
      return "done";
    }
    case "bs-edit":
    case "bs-draft-publish": {
      const d = w.doc(s.id);
      if (!d || d.trashed || (s.k === "bs-draft-publish" && d.draft == null)) return "skip";
      const r = await revise(w, M, s.id, s.tok, s.notes);
      if (!("versionId" in r)) return "refused";
      // Publishing the draft is what made the version: it is gone.
      if (s.k === "bs-draft-publish") delete w.doc(s.id).draft;
      return "done";
    }
    case "bs-publish": {
      if (M.ids.has(s.id) || !folderPlace(w, s.folder)) return "skip";
      publishDoc(w, M, s.id, s.folder, ROOTS[folderPlace(w, s.folder).root].who, s.dir, s.tok, s.title);
      // A second README beside the folder's, named past the name checks as a race between two renames would leave it.
      if (s.raced) w.doc(s.id).fileName = s.raced;
      return "done";
    }
    case "bs-draft": {
      // A draft of the version: with words, its page changed, over one saved before; without, its page as the version has it.
      const d = w.doc(s.id);
      if (!d || d.trashed || (d.draft != null && s.tok === undefined)) return "skip";
      d.draft = saveDraft(w, M, s.id, s.tok);
      return "done";
    }
    case "both-edit": {
      if (!e?.page) return "skip";
      const d = w.doc(s.id);
      if (!d || d.trashed) return "skip";
      if (s.draft === true) d.draft = saveDraft(w, M, s.id, s.tok);
      else if (!("versionId" in (await revise(w, M, s.id, s.tok, false)))) return "refused";
      else if (s.draft === "same") w.doc(s.id).draft = saveDraft(w, M, s.id);
      push(w, { [e.page]: pageText(e.id, `${s.tok}g`) + tailOf(w.files()[e.page]) }, {}, s.hook);
      return "done";
    }
    case "gh-merge-pr":
    case "gh-update-branch": {
      const p = openPulls(w).find((x) => x.number === s.n);
      const from = p && branchHead(w, p.head);
      if (!from) return "skip";
      // Each path both sides changed is resolved as the step says, one at a time, as GitHub's editor shows them; or not at all.
      const files = {};
      for (let i = 0; ; i++) {
        try {
          if (s.k === "gh-merge-pr") w.mergePull(s.n, { method: s.method, ...(i > 0 ? { files } : {}), delivered: s.hook });
          else w.updateBranch(s.n, i > 0 ? { files } : {});
          break;
        } catch (error) {
          if (error?.conflict === undefined || i >= 50) throw error;
          if (s.k === "gh-merge-pr" && !s.resolve) return "refused";
          files[error.conflict] = resolution(w, error.conflict, s.take, s.tok, from);
          s.resolved = true;
        }
      }
      if (s.k === "gh-merge-pr") {
        M.pushed.add(w.head().sha);
        M.prEnd.set(s.n, "merged");
        // A path the pull request deleted that the person's resolution kept, GitHub's file or words of their own: theirs, by their hand.
        const ours = filesIn(w, treeAt(w, from));
        const now = shasOf(w);
        for (const [q, bytes] of Object.entries(files)) if (bytes !== null && !ours.has(q) && now[q] !== undefined) M.keptByHand.set(q, now[q]);
        // Bikeshed's own when a record names it: one it let go of and a person reopened is theirs, and so is its branch.
        if (w.items().some((k) => w.store.get(k)?.pr?.number === s.n)) M.mergedOwn.add(s.n);
      } else M.pushed.add(branchHead(w, p.head));
      return "done";
    }
    case "gh-close-pr":
    case "gh-bot-close-pr": {
      if (!openPulls(w).some((x) => x.number === s.n)) return "skip";
      const bot = s.k === "gh-bot-close-pr";
      w.closePull(s.n, bot ? { login: "stale[bot]", bot: true, delivered: s.how === "now" } : { delivered: s.hook });
      M.prEnd.set(s.n, bot ? (s.how === "now" ? "bot" : `bot-${s.how}`) : "person");
      return "done";
    }
    case "gh-closer": {
      // A bot's close, its webhook come at last.
      const p = pullsOf(w).find((x) => x.number === s.n);
      if (p?.state !== "closed" || p.merged || M.prEnd.get(s.n) !== "bot-late") return "skip";
      w.closedBy(s.n, { login: "stale[bot]", bot: true });
      return "done";
    }
    case "gh-delete-pr-branch": {
      const p = openPulls(w).find((x) => x.number === s.n);
      if (!p || branchHead(w, p.head) === undefined) return "skip";
      for (const n of w.deleteBranch(p.head, { delivered: s.hook })) M.prEnd.set(n, "person");
      return "done";
    }
    case "gh-reopen-pr": {
      const p = pullsOf(w).find((x) => x.number === s.n);
      if (p?.state !== "closed" || p.merged || branchHead(w, p.head) === undefined || openPulls(w).some((x) => x.head === p.head)) return "skip";
      w.gh.reopenPull(101, s.n);
      M.reopened.add(s.n);
      M.prEnd.delete(s.n);
      return "done";
    }
    case "gh-push-pr-branch": {
      // A person's commit on the branch: the page of the document it carries, in words of their own, or a file more in its directory.
      const p = openPulls(w).find((x) => x.number === s.n);
      const head = p && branchHead(w, p.head);
      if (!head) return "skip";
      const ids = pullDocs(w, M, p);
      const there = filesIn(w, treeAt(w, head));
      const page = [...there].map(([q, sha]) => [q, rawOf(w, sha).toString("utf8")]).find(([q, text]) => isPagePath(q) && ids.has(M.alias.get(wordOf(text)) ?? wordOf(text)));
      if (!page) return "skip";
      const [q, text] = page;
      const word = wordOf(text);
      const changes = s.aux && baseOf(q) === "index.md" ? { [`${dirOf(q)}/x${s.tok}.txt`]: auxText(word, s.tok) } : { [q]: pageText(word, s.tok) + tailOf(text) };
      w.push(changes, { branch: p.head, message: "Edit on the pull request's branch" });
      M.pushed.add(branchHead(w, p.head));
      return "done";
    }
    case "bs-draft-discard": {
      const d = w.doc(s.id);
      if (!d || d.draft == null) return "skip";
      delete d.draft;
      return "done";
    }
    case "bs-trash":
    case "bs-restore": {
      const d = w.doc(s.id);
      if (!d) return "skip";
      const who = whoOf(d.ownerUid);
      const r = await asPerson(w, () => (s.k === "bs-trash" ? lib.trash().trashDocument(ctxOf(w, who), s.id) : lib.trash().restoreDocument(ctxOf(w, who), s.id)));
      return r?.refused ? "refused" : "done";
    }
    case "bs-move": {
      const d = w.doc(s.id);
      if (!d || d.trashed || !folderPlace(w, s.folder)) return "skip";
      const r = await asPerson(w, () => lib.management().moveDocument(ctxOf(w, whoOf(d.ownerUid)), s.id, s.folder));
      return r?.refused ? "refused" : "done";
    }
    case "bs-place": {
      const d = w.doc(s.id);
      if (!d || d.trashed || !folderPlace(w, s.folder)) return "skip";
      const r = await asPerson(w, () => fileAs(w, s.who, s.id, { folder: s.folder, role: s.role }));
      return r?.refused ? "refused" : "done";
    }
    case "bs-unplace": {
      const d = w.doc(s.id);
      const listing = (d?.placements ?? []).find((x) => x.folderId === s.folder);
      if (!listing) return "skip";
      const r = await asPerson(w, () => fileAs(w, whoOf(listing.byUid), s.id, { removeFrom: s.folder }));
      return r?.refused ? "refused" : "done";
    }
    case "bs-editor-open": {
      const d = w.doc(s.id);
      if (!d) return "skip";
      const email = PEOPLE[whoOf(d.ownerUid)].email;
      w.rtdb ??= { status: {}, editAccess: {} };
      w.rtdb.status[s.id] = { peers: { s1: { uid: d.ownerUid, email, mode: "edit" } } };
      w.rtdb.editAccess[s.id] = { [email.replace(/\./g, ",")]: true };
      M.open.add(s.id);
      return "done";
    }
    case "bs-editor-close": {
      if (!M.open.has(s.id)) return "skip";
      delete w.rtdb.status[s.id];
      delete w.rtdb.editAccess[s.id];
      M.open.delete(s.id);
      return "done";
    }
    case "op": {
      const m = w.mapping(s.root);
      if (s.op === "pause" ? m?.state !== "connected" : m?.state !== "paused") return "skip";
      // What the person was asked about: the folder as GitHub had it when the breaker tripped.
      if (s.op === "applyDeletes" && m.reason === "deletes") M.answers.set(s.root, { tree: M.tripTree.get(s.root), count: m.deletes?.count });
      if (s.op === "putBack") M.answers.delete(s.root);
      const r = await asPerson(w, () => lib.mappings().manageMapping(ctxOf(w, ROOTS[s.root].who), s.op, s.root));
      return r?.refused ? "refused" : "done";
    }
    case "pass":
      w.clock += s.dt;
      await w.pass();
      return "done";
    case "kick":
      w.clock += s.dt;
      await w.pass({ kick: { source: s.source, ref: s.ref, type: s.source } });
      return "done";
    case "dup": {
      w.clock += s.dt;
      const kick = { source: s.source, ref: s.ref, type: s.source };
      if (!s.together) {
        await w.pass({ kick });
        await w.pass({ kick });
        return "done";
      }
      // Delivered twice at once: one takes the lease, the other finds it held and asks the holder for one more loop.
      const opts = () => ({ bucket: w.bucket, now: () => w.clock, sleep: async (ms) => { w.slept.push(ms); }, kick });
      await w.run(() => Promise.all([lib.reconcile().runPass(w.db, C, opts()), lib.reconcile().runPass(w.db, C, opts())]));
      return "done";
    }
    case "crash":
      w.clock += s.dt;
      return (await crashingPass(w, s.after)) ? "crashed" : "done";
    case "crash-on":
      w.clock += s.dt;
      return (await passDyingOn(w, s.key)) ? "crashed" : "done";
    case "crash-ref":
      w.clock += s.dt;
      return (await passDyingAtRef(w)) ? "crashed" : "done";
    case "handover":
      // A pass that hands over once ingest is done, before its send.
      w.clock += s.dt;
      await w.pass({ deadlineMs: 0 });
      return "done";
    case "race-move": {
      const d = w.doc(s.id);
      if (!d || d.trashed) return "skip";
      const move = async () => {
        try {
          await lib.management().moveDocument(ctxOf(w, whoOf(d.ownerUid)), s.id, s.folder);
          return true;
        } catch (error) {
          if (error instanceof lib.management().ManagementError) return false;
          throw error;
        }
      };
      // As the pass first asks GitHub's compare, once it has listed both sides; a pass that asks none meets the move after it.
      let raced = null;
      w.tap({
        before: async (req, path) => {
          if (raced === null && req.method === "GET" && path.includes("/compare/")) raced = await move();
          return undefined;
        },
      });
      w.clock += s.dt;
      try {
        await w.pass();
      } finally {
        lib.client().setTransport(w.gh.transport);
      }
      if (raced === null) return (await w.run(move)) ? "done" : "refused";
      return raced ? "raced" : "refused";
    }
    case "drain":
      w.clock += s.dt;
      await w.drain();
      return "done";
    case "drop": {
      const handled = w.handled ?? (w.handled = new Set());
      const next = [...w.store.keys()].find((k) => k.startsWith("githubKicks/") && !handled.has(k));
      if (!next) return "skip";
      handled.add(next);
      return "done";
    }
    default:
      throw new Error(`no such step: ${s.k}`);
  }
}

const PASSES = new Set(["pass", "kick", "dup", "crash", "crash-on", "crash-ref", "handover", "race-move", "drain"]);

// --- What must hold ----------------------------------------------------------------------

/** Why a document's hold no longer stands, or null while it does. */
function holdStands(w, M, L, id, reason) {
  const d = w.doc(id);
  const rec = L.records.get(id);
  const files = w.files();
  const place = placeOf(w, M, id);
  const mappingOwner = PEOPLE[ROOTS[place.root].who].uid;
  const someoneElses = d.ownerUid !== mappingOwner;
  switch (reason) {
    case "editing": {
      // Someone in the editor, whom ingest's revise waits for.
      if (M.open.has(id)) return null;
      // Or a draft of the version whose working copy holds nothing a pull request could carry: the version with the draft's page laid
      // over it, its page never saved or saved as the version has it, the same, file for file, as the commit its record agrees holds
      // where its record has it (call 3).
      if (d.draft?.baseVersion !== d.currentVersion) return "nobody is in the editor, and it has no draft of its version";
      if (!rec?.commit) return "it has no record a branch would start from";
      if (place.layout !== rec.path) return `it moved in Bikeshed since its record, to ${place.layout}, which a pull request would carry`;
      const v = w.store.get(`docs/${id}/versions/${d.currentVersion}`);
      const sides = sidesOf(w, L, id, v, rec.path);
      // A document of one file is its page at its path, and a directory one everything beneath it, as its record has it.
      const at = rec.shown ? sides.at : new Map([...sides.ours.keys()].map((rel) => [rel, isDir(w, M, id) ? `${rec.path}/${rel}` : rel === sides.page ? rec.path : undefined]));
      const saved = w.bucket.objects.get(`${d.draft.storagePrefix}/${sides.page}`);
      const start = filesIn(w, treeAt(w, rec.commit));
      for (const [rel, bytes] of sides.ours) {
        const q = at.get(rel);
        // A loose page's copy of a file another page writes is never sent, so no pull request carries it either.
        if (q !== undefined && Object.hasOwn(rec.shown?.copies ?? {}, q)) continue;
        if (q === undefined || start.get(q) !== gitSha(rel === sides.page && saved ? saved : bytes)) return `its working copy differs at ${q ?? rel} from what its record agreed, which a pull request would carry`;
      }
      return null;
    }
    case "folder-paused":
      // It waits for the paused folder its record is in, syncing from another now (rulings R65, R70).
      if (!rec || rec.root === place.root) return "its record is in the folder it syncs from";
      return w.mapping(rec.root)?.state === "paused" ? null : `${rec.root} is not paused`;
    case "removed-on-github":
      if (place.placed) return "a listing GitHub removed is taken out of its folder, never held so";
      if (!someoneElses) return "it is the mapping owner's own document";
      if (!rec) return "it has no record";
      return Object.keys(rec.paths).some((p) => files[p] !== undefined) ? "GitHub still has its files" : null;
    case "moved-on-github": {
      // Somebody else's document, or a listing somebody else made, waits so for them. A listing the mapping's owner made of
      // somebody else's document moves with GitHub's move, its home where it is (P2).
      if (!someoneElses && !place.placed) return "it is the mapping owner's own document";
      if (place.placed && place.by === mappingOwner && someoneElses) return "its listing is the mapping owner's, which moves with GitHub's move";
      if (!rec?.moved) return "its record keeps no place GitHub moved it to";
      // Where it says GitHub moved it is where GitHub has it now, read from the branch's files, not merely a place with files.
      const e = L.gh.get(id);
      if (!e) return `GitHub has nothing of it, yet its record says it went to ${rec.moved}`;
      if (e.loc !== rec.moved) return `its record says GitHub moved it to ${rec.moved}, but GitHub has it at ${e.loc}`;
      // Somebody else's document at home, renamed on GitHub in the directory Bikeshed has it in, never waits for its owner: it is renamed
      // while the mapping's owner can edit it, held no-access while they can't, and refused the move while they can't read it (rulings
      // 6a-R3, 6a-R4). Only a move to another directory, a new name or not, waits for its owner.
      const renamedThere = !place.placed && place.layout !== undefined && dirOf(rec.moved) === dirOf(place.layout);
      if (renamedThere) return `GitHub renamed it where it is, to ${rec.moved}, which never waits for its owner`;
      return null;
    }
    case "move-refused-on-github":
      // Bikeshed refused to move it where GitHub did: a name taken there, or a folder its owner can't put it in.
      if (!rec?.moved) return "its record keeps no place GitHub moved it to";
      return files[rec.moved] !== undefined || Object.keys(files).some((p) => p.startsWith(`${rec.moved}/`)) ? null : "GitHub has nothing where it says it went";
    case "changed-on-github": {
      // Changed on both sides, each judged against what its record agreed, and the two not since come to agree.
      if (!rec) return "it has no record";
      const e = L.gh.get(id);
      const v = w.store.get(`docs/${id}/versions/${d.currentVersion}`);
      // A loose page's other files name no document: what GitHub has of it is its page, and each file its record writes or holds as
      // a copy, where its record has it.
      const loose = rec.shown !== undefined;
      const agreed = loose ? { ...rec.paths, ...rec.shown.copies } : rec.paths;
      const theirPaths = e ? Object.fromEntries(e.all.map((p) => [p, gitSha(files[p])])) : {};
      // Where Bikeshed has it differs from its record by Bikeshed's own move only (below): any other difference is a pass following
      // GitHub before the record caught up, GitHub's place (ruling R93), so GitHub having it anywhere else since, back at its record's
      // own place with the bytes it agreed included, is GitHub's move from there (seed 98000286).
      const followedTo = place.layout !== undefined && place.layout !== rec.path && (M.movedAt.get(id) ?? 0) < (M.recAt.get(id) ?? 0) ? place.layout : undefined;
      const movedFromFollowed = followedTo !== undefined && !!e && e.loc !== followedTo;
      const githubChanged = movedFromFollowed || (loose
        ? !e || e.loc !== rec.path || Object.entries(agreed).some(([q, sha]) => L.shas[q] !== sha)
        : !e || e.loc !== rec.path || JSON.stringify(Object.entries(theirPaths).sort()) !== JSON.stringify(Object.entries(rec.paths).sort()));
      // A version GitHub's change made is no change of Bikeshed's: only one somebody made in Bikeshed counts.
      let ownVersion = false;
      for (let n = numberOf(rec.version) + 1; n <= numberOf(d.currentVersion); n++) if (versionAt(w, id, n)?.publishedBy?.channel !== "github") ownVersion = true;
      // And a loose page's version holding bytes its record didn't agree, or without a file it keeps, is Bikeshed's change too: a copy
      // changed in Bikeshed, or a file .bikeshedignore leaves out, kept by the version GitHub's change made onto it (ruling 4b-R35).
      if (loose) {
        const sides = sidesOf(w, L, id, v, rec.path);
        if (sides.extra.length > 0 || [...sides.ours].some(([rel, bytes]) => agreed[sides.at.get(rel)] !== gitSha(bytes))) ownVersion = true;
      }
      // Where Bikeshed has it differs from its record by Bikeshed's own move only: one Bikeshed made, a move or a listing, since
      // its record last changed. Any other difference is a pass following GitHub before the record caught up, its move of the
      // document or of a folder it is in, renamed, moved or both, at once or one after another, all of it or part of the way
      // (rulings R88, R93): that is GitHub's place, never a change on both sides.
      const movedHere = (M.movedAt.get(id) ?? 0) >= (M.recAt.get(id) ?? 0);
      const l = place.layout;
      const bikeshedChanged = ownVersion || d.draft != null || (l !== undefined && l !== rec.path && movedHere);
      if (!githubChanged) return "GitHub hasn't changed it since its record";
      if (!bikeshedChanged) return "Bikeshed hasn't changed it since its record";
      if (loose) return e && e.loc === place.layout && d.draft == null && differences(L, sidesOf(w, L, id, v, e.loc)).length === 0 ? "the two sides already agree" : null;
      const ours = sentFiles(w, id, v);
      const theirs = e ? Object.fromEntries(e.all.map((p) => [e.dir ? p.slice(e.loc.length + 1) : "index.md", files[p]])) : null;
      const same = theirs !== null && JSON.stringify(Object.entries(ours).sort()) === JSON.stringify(Object.entries(theirs).sort());
      if (same && e.loc === place.layout && d.draft == null) return "the two sides already agree";
      return null;
    }
    case "page-gone-on-github": {
      if (!isDir(w, M, id) || !rec) return "it is no directory document with a record";
      // Where GitHub has it: the place its record keeps for GitHub's rename, when there is one (ruling R68).
      const at = rec.moved ?? rec.path;
      if (files[`${at}/index.md`] !== undefined) return "its page is on GitHub";
      return Object.keys(files).some((p) => p.startsWith(`${at}/`)) ? null : "nothing of it is left on GitHub";
    }
    case "taken-on-github": {
      // Something else stands where it goes: a file no record names, and none of its own, which is GitHub's copy of it.
      const owned = new Set([...L.records.values()].flatMap((r) => Object.keys(r.paths ?? {})));
      const mine = new Set(L.gh.get(id)?.all ?? []);
      const want = place.layout;
      const clash = Object.keys(files).some((p) => !owned.has(p) && !mine.has(p) && want && (keyOf(p) === keyOf(want) || keyOf(p).startsWith(`${keyOf(want)}/`) || keyOf(want).startsWith(`${keyOf(p)}/`)));
      // A loose page goes where its other files go too: one its version would write, which GitHub has and no record names, a
      // picture GitHub changed once Put them back let its record go of it, say (lib/github/breaker.ts `letGo`).
      const v = w.store.get(`docs/${id}/versions/${d.currentVersion}`);
      const theirs = (d.sync.detail ?? []).some((p) => files[p] !== undefined && !owned.has(p) && v.files.some((rel) => p.endsWith(`/${rel}`)));
      return clash || ((rec?.shown || typeof d.sync?.base === "string") && theirs) ? null : "nothing but its own files stands where it goes";
    }
    case "no-access":
      return !d.editorMembers?.includes(PEOPLE[ROOTS[place.root].who].email) ? null : "the mapping's owner can edit it";
    default:
      return `no reason in this world holds a document ${reason}`;
  }
}

/** The checks made across each step; each failure is a sentence. */
function checkStep(w, M, s, before, after) {
  const out = [];
  const pass = PASSES.has(s.k);
  const blobs = everOnBranch(w, M);
  for (const [id, a] of after.docs) {
    const b = before.docs.get(id);
    if (!b) continue;
    // No version GitHub's change made replaced one GitHub never had, a draft, or a document in the Trash.
    for (let n = numberOf(b.version) + 1; n <= numberOf(a.version); n++) {
      const v = versionAt(w, id, n);
      if (v?.publishedBy?.channel !== "github") continue;
      const base = versionAt(w, id, n - 1);
      const page = base && fileOf(w, id, base, base.sourceEntry ?? "index.md");
      // Unless it is a pull request's settling: merged, or closed by a person, the copy it carried gives way to GitHub's (call 6). A close
      // with no closer kept for it, a bot's whose webhook is missed or late say, is a person's only once its grace is over (ruling 5a-R30).
      const settled = carriedAndClosed(M, before, M.passAt, id, { version: `v${n - 1}` }) !== undefined;
      if (base?.publishedBy?.channel !== "github" && !(page && blobs.has(gitSha(page))) && !settled) {
        const early = closedInGrace(M, before, M.passAt, id, { version: `v${n - 1}` });
        out.push(`${id} v${n} from GitHub replaced v${n - 1}, which GitHub never had${early === undefined ? "" : `, at pull request #${early}'s close ${sinceClose(before, early, M.passAt)} s after it, inside its grace with no closer kept for it`}`);
      }
      if (b.draft && a.draft) out.push(`${id} v${n} from GitHub came in over a draft`);
      if (b.trashed) out.push(`${id} v${n} from GitHub came in while it was in the Trash`);
      // Nor any other file whose bytes GitHub never had: a copy changed in Bikeshed, or a file .bikeshedignore leaves out, that a
      // version GitHub's change made onto it kept (ruling 4b-R35), is replaced by no later one, nor dropped, whatever made it.
      if (!base) continue;
      for (const rel of base.files) {
        if (rel === (base.sourceEntry ?? "index.md") || (base.format === "markdown" && rel === base.entry)) continue;
        const was = fileOf(w, id, base, rel);
        const now = fileOf(w, id, v, rel);
        if (was && !(now && now.equals(was)) && !blobs.has(gitSha(was)) && !settled) out.push(`${id} v${n} from GitHub ${now ? "replaced" : "dropped"} ${rel}, whose bytes in v${n - 1} GitHub never had`);
      }
    }
    // Nothing went to the Trash in a pass that GitHub still had, nor out of the folder somebody listed it in. One GitHub renamed while
    // .bikeshedignore left its place alone reads as removed once the line goes, its file coming in as a new document: the limit SPEC
    // §27 "As it stands" states (rulings 4b-R13, 4b-R23).
    if (pass && !b.trashed && a.trashed && stillOnGithub(before, id) && !M.renamedAlone.has(id)) out.push(`${id} went to the Trash while GitHub still had ${before.gh.get(id).all.join(", ")}`);
    // No dropped copy: a pass lets go of a draft only as it settles a pull request that carried that draft, merged or closed by a person
    // (call 6), and a close with no closer kept for it only once its grace is over: within it, a bot's webhook may still be on its way
    // (ruling 5a-R30).
    if (pass && b.draftPrefix !== undefined && a.draftPrefix !== b.draftPrefix && carriedAndClosed(M, before, M.passAt, id, { draft: b.draftPrefix }) === undefined) {
      const early = closedInGrace(M, before, M.passAt, id, { draft: b.draftPrefix });
      out.push(early === undefined ? `${id}'s draft was dropped, though no pull request that carried it was merged or closed by a person` : `${id}'s draft was dropped at pull request #${early}'s close ${sinceClose(before, early, M.passAt)} s after it, inside its grace with no closer kept for it`);
    }
    if (pass && b.place?.placed && !a.listers.includes(b.place.by) && stillOnGithub(before, id)) out.push(`${id} was taken out of ${b.place.folderId} while GitHub still had ${before.gh.get(id).all.join(", ")}`);
    // In the Trash, a file GitHub changed since its record, one it records holding other bytes, is a conflict and never a
    // departure: that file and the record stay (ruling R69). A file GitHub added beside them is no change of what was agreed.
    const rb = before.records.get(id);
    const gbt = before.gh.get(id);
    // GitHub's change, not Bikeshed's own commit that a pass dead before its records left its record behind: bytes that are what
    // Bikeshed holds now are no change of GitHub's.
    const vNow = w.store.get(`docs/${id}/versions/${w.doc(id)?.currentVersion}`);
    const sidesNow = rb?.paths !== undefined && vNow ? sidesOf(w, before, id, vNow, rb.path) : null;
    const bikeshedHas = (p, sha) => !!sidesNow && [...sidesNow.at].some(([rel, q]) => q === p && gitSha(sidesNow.ours.get(rel)) === sha);
    const changedFiles = rb && gbt ? Object.entries(rb.paths).filter(([p, sha]) => gbt.shas[p] !== undefined && gbt.shas[p] !== sha && !bikeshedHas(p, gbt.shas[p])).map(([p]) => p) : [];
    // Kept on the branch, whatever holds it there now: a page GitHub renamed out of what .bikeshedignore leaves alone comes in as a
    // document of its own (ruling 4b-R23).
    if (pass && b.trashed && a.trashed && changedFiles.length > 0) {
      if (!changedFiles.every((p) => after.shas[p] === gbt.shas[p])) out.push(`${id} is in the Trash and GitHub had changed ${changedFiles.join(", ")}, yet that went`);
      if (!after.records.get(id)) out.push(`${id} is in the Trash and GitHub had changed ${changedFiles.join(", ")}, yet its record went`);
    }
    // And a copy GitHub moved from where its record places it, elsewhere now and nowhere there, is a change as surely (ruling R72).
    // Where its record places it is where the write-ahead a dead pass left settles it, once that pass's commit is on the branch: that
    // commit's move is Bikeshed's own, never GitHub's.
    const placedAt = before.pending.get(id)?.path ?? rb?.path;
    // A record of a pull request's alone agrees nothing of GitHub's: what GitHub has of its document's words is GitHub's own (call 2).
    const agreesFiles = rb && Object.keys(rb.paths ?? {}).length > 0;
    if (pass && b.trashed && a.trashed && agreesFiles && gbt && gbt.places.size > 0 && !gbt.places.has(placedAt)) {
      // But a move a pass met where .bikeshedignore left the place alone, read as a removal: once the line goes, the record of one in
      // the Trash goes, and its file there comes in as a new document, the limit SPEC §27 "As it stands" states (decision 9).
      const readAsRemoved = [...gbt.places].every((x) => M.movedAlone.get(id)?.has(x));
      if (!after.records.get(id) && !readAsRemoved) out.push(`${id} is in the Trash and GitHub had moved it to ${[...gbt.places].join(", ")}, yet its record went`);
      if (![...gbt.places].some((x) => after.shas[x] !== undefined || after.paths.some((q) => q.startsWith(`${x}/`)))) out.push(`${id} is in the Trash and GitHub had moved it to ${[...gbt.places].join(", ")}, yet that went`);
    }
    // Bikeshed moves a document's files on GitHub only where Bikeshed had moved it.
    const gb = before.gh.get(id);
    const ga = after.gh.get(id);
    // A move its owner made while the step's pass ran is Bikeshed's: the pass may send it where Bikeshed has it now.
    const ownMove = s.k === "race-move" && s.id === id && s.outcome === "raced" && a.place?.layout === ga?.loc;
    if (pass && gb && ga && gb.loc !== ga.loc && b.place?.layout === gb.loc && !ownMove) out.push(`${id} moved on GitHub from ${gb.loc} to ${ga.loc}, though Bikeshed had it at ${gb.loc}`);
    // Nor does a pass take GitHub's name or folder for a document over a place Bikeshed gave it and hasn't sent, since its record or
    // the newer write-ahead the pass settles: GitHub's move then waits as a change on both sides (ruling R87). A move its owner made
    // while the step's pass ran is that move, whatever the pass made of it.
    const agreedAt = before.pending.get(id)?.path ?? rb?.path;
    const unsent = b.movedSinceRecord && agreedAt !== undefined && agreedAt !== "" && b.place?.layout !== undefined && b.place.layout !== agreedAt;
    const raced = s.k === "race-move" && s.id === id;
    if (pass && !b.trashed && b.name && unsent && !raced && (a.name !== b.name || a.home !== b.home)) {
      out.push(`${id} was moved by a pass from ${b.home}/${b.name} to ${a.home}/${a.name}, over the place Bikeshed gave it since its record`);
    }
    // Nor does it write a document to GitHub where GitHub already has it somewhere else, but a copy a person's resolution kept.
    const placesNow = placesOf(M, after, ga);
    if (pass && ga && placesNow.size > 1 && placesOf(M, before, gb).size < placesNow.size) out.push(`${id} is on GitHub twice now, at ${[...placesNow].join(" and ")}`);
    // A document listed here keeps its home: a pass moves only a listing, and only one the owner of the mapping it lands in made
    // (P2). Taken out of a folder, a listing is anybody's.
    if (pass && b.place?.placed && a.home !== b.home) out.push(`${id} is listed by ${b.place.by}, yet a pass moved its home from ${b.home} to ${a.home}`);
    if (pass) {
      const was = new Set(b.listings);
      for (const x of a.listings) {
        if (was.has(x)) continue;
        const [by, folderId] = x.split(" ");
        const owner = folderPlace(w, folderId)?.root;
        if (!owner || PEOPLE[ROOTS[owner].who].uid !== by) out.push(`${id}'s listing by ${by} was moved by a pass into ${folderId}, a folder of a mapping that isn't theirs`);
      }
    }
    // Nor any of a document with nowhere to sync from: no home in a tree, and no listing that gives anybody a role there. One its
    // owner moved out while the step's pass ran was listed in its tree by that pass, which may still send what it listed; one moved
    // out once the pass had finished (`done`: the pass asked for no compare) was sent where it then was, rightly. Either way the next
    // pass takes it back off, which the end checks (ruling R64).
    const movedOut = s.k === "race-move" && s.id === id && (s.outcome === "raced" || s.outcome === "done");
    if (pass && !a.place && !movedOut && ga && ga.all.some((p) => gb?.shas[p] !== ga.shas[p])) out.push(`${id} has nowhere to sync from, yet GitHub was given ${ga.all.filter((p) => gb?.shas[p] !== ga.shas[p]).join(", ")}`);
  }
  out.push(...M.violations.splice(0));
  // A pull request settled in this pass, judged from the settle itself and never from a later send of the same bytes (call 6): merged or
  // closed by a person as the pass weighs it, its record let go of it in this pass and agrees exactly what it carried, which GitHub held
  // there before the pass, a merge having put it there, never Bikeshed's own commit of it in the pass. Settled, the draft it carried goes
  // with it, in the same pass.
  if (pass) {
    for (const [id, rb] of before.records) {
      const n = rb?.pr?.number;
      if (n === undefined || before.pulls.get(n)?.state !== "closed" || after.records.get(id)?.pr?.number === n || !DROPS.has(answerOf(M, before, n, M.passAt))) continue;
      const c = M.carried.get(n);
      const ra = after.records.get(id);
      const carried = Object.entries(c?.paths ?? {});
      if (c?.docId !== id || carried.length === 0 || ra?.paths === undefined || Object.keys(ra.paths).length !== carried.length) continue;
      if (!carried.every(([q, sha]) => ra.paths[q] === sha && before.shas[q] === sha)) continue;
      if (c.draft !== undefined && after.docs.get(id)?.draftPrefix === c.draft) out.push(`${id} keeps the draft pull request #${n} carried, which was ${M.prEnd.get(n)} and settled`);
    }
  }
  // A name the send seeds never meets one another live document of that folder holds, a page that came in first among them: the
  // later one is seeded another (ruling 4b-R30).
  const folderOf = (x) => x.sync?.via ?? x.folderId;
  const meetsIn = (id, name) => {
    const d = w.doc(id);
    const keys = lib.names().fileKeys(name);
    return [...w.store].filter(([k, x]) => /^docs\/[^/]+$/.test(k) && k !== `docs/${id}` && !x.trashed && folderOf(x) === folderOf(d) && typeof x.fileName === "string" && [...lib.names().fileKeys(x.fileName)].some((y) => keys.has(y))).map(([k, x]) => `${k.slice("docs/".length)}'s ${x.fileName}`);
  };
  if (pass) for (const [id, a] of after.docs) if (before.docs.get(id)?.name === undefined && typeof a.name === "string" && !a.trashed) for (const o of meetsIn(id, a.name)) out.push(`${id} was named ${a.name} beside ${o}`);
  // What comes in from GitHub never lands beside a live document whose name meets its own, in any case, in that folder (N5, ruling
  // 4b-R17): it waits for the name instead.
  for (const id of M.arrivedNow) {
    const d = w.doc(id);
    if (!d || d.trashed || typeof d.fileName !== "string") continue;
    for (const o of meetsIn(id, d.fileName)) out.push(`${id} came into ${folderOf(d)} as ${d.fileName}, beside ${o}`);
  }
  // One writer per file several pages show: a loose page's version holds a file another record writes only as a copy its own record
  // keeps (lib/github/shown.ts). A record a dead pass's write-ahead stands for, its commit on the branch, is read as the next pass
  // settles it, its place and files the write-ahead's (ruling 4b-R49).
  for (const [id, kept] of after.records) {
    const d = w.doc(id);
    const rec = after.pending.get(id) ?? kept;
    if (!rec?.shown || rec.paths === undefined || !d || d.trashed) continue;
    const v = w.store.get(`docs/${id}/versions/${d.currentVersion}`);
    const sides = sidesOf(w, { ...after, records: new Map([...after.records, [id, rec]]) }, id, v, rec.path);
    for (const [rel, q] of sides.at) {
      if (rel === sides.page || Object.hasOwn(rec.shown.copies, q) || Object.hasOwn(rec.paths, q)) continue;
      const others = (after.held.writers.get(q) ?? []).filter((x) => x !== id);
      if (others.length > 0) out.push(`${id}'s version holds ${q}, which ${others.join(", ")} writes, and its record holds no copy of it`);
    }
  }
  if (pass) {
    // What GitHub alone has, a page not yet in, a copy moved across mappings, a picture no record holds, a pass never touches.
    for (const [p, sha] of before.protect) if (after.shas[p] !== sha) out.push(`${p} was GitHub's alone, yet a pass ${after.shas[p] === undefined ? "removed" : "changed"} it`);
    for (const c of M.commits) {
      // A loose page's other files are never deleted by Bikeshed: another page, or a person's own link, may use one. The one
      // exception is a file a page writes, moved with it when its folder moved in Bikeshed: added in the same commit where the page
      // now is, which its record then writes, and which no other page shows.
      const moved = c.movedTo !== undefined && [...after.records].some(([, r]) => r?.shown && Object.hasOwn(r.paths ?? {}, c.movedTo) && !Object.hasOwn(r.paths ?? {}, c.path));
      const shownElsewhere = [...after.records].some(([, r]) => Object.hasOwn(r?.shown?.copies ?? {}, c.path));
      if (c.to === null && M.keptEver.has(c.path) && (!moved || shownElsewhere)) out.push(`a pass removed ${c.path}, which a loose page keeps`);
      // A file several pages show is written by one, and a copy's bytes never reach GitHub: what is committed there is the bytes of a
      // page that holds it as no copy, its writer, or one Put back let go of its files and that sends them again (a pass dead before
      // its records were written leaves no record naming it yet).
      if (c.to !== null && M.copiesEver.has(c.path)) {
        const writers = [...after.records].filter(([, r]) => r?.shown && r.paths !== undefined && !Object.hasOwn(r.shown.copies, c.path) && (Object.hasOwn(r.paths, c.path) || Object.keys(r.paths).length === 0)).map(([wr]) => wr);
        // A page back from the Trash is laid out loose from its marker's base before its record says so again (ruling 4b-R47): with no
        // record yet, or one a pass settled without `shown`, it writes what its version shows as any writer does.
        for (const [k, d] of w.store) {
          if (!/^docs\/[^/]+$/.test(k) || d.trashed || typeof d.sync?.base !== "string") continue;
          const wr = k.slice("docs/".length);
          if (!writers.includes(wr) && !after.records.get(wr)?.shown) writers.push(wr);
        }
        const theirs = writers.map((wr) => {
          const d = w.doc(wr);
          const v = d && w.store.get(`docs/${wr}/versions/${d.currentVersion}`);
          const rel = v?.files.filter((r) => c.path === r || c.path.endsWith(`/${r}`)).sort((x, y) => y.length - x.length)[0];
          return rel === undefined ? undefined : gitSha(fileOf(w, wr, v, rel));
        });
        if (!theirs.includes(c.to)) out.push(`a pass committed ${c.path} as ${c.to}, which no page writing it holds (writers ${writers.join(", ") || "none"})`);
      }
    }
  }
  // A move its owner made while the pass ran stands: nothing GitHub did moves it back or elsewhere in that pass (ruling R87), on
  // anything the pass read before it. A move back to where its record has it is what a fresh read finds unchanged, and a later
  // loop of the pass that lists it again follows GitHub's rename of it from there, as the next pass would (rulings R87, R94).
  const backHome = s.k === "race-move" && folderPlace(w, s.folder)?.dir === dirOf(before.records.get(s.id)?.path ?? "") && after.docs.get(s.id)?.place?.layout === after.gh.get(s.id)?.loc;
  if (s.k === "race-move" && s.outcome === "raced" && w.doc(s.id)?.folderId !== s.folder && !backHome) out.push(`${s.id} was moved to ${s.folder} during the pass, yet the pass left it in ${w.doc(s.id)?.folderId}`);
  if (pass) {
    for (const [id, a] of after.folders) {
      const b = before.folders.get(id);
      if (!b || b.trashed || !a.trashed || !b.place) continue;
      // A file there that is no page and no record holds, a picture, keeps no folder: a directory with no page is no folder. Nor does a
      // document that has left the folder, nowhere to sync from or syncing elsewhere, whose files the pass takes off GitHub (ruling R64).
      const leaving = (p) =>
        [...before.records].some(([rid, r]) => {
          const a = after.docs.get(rid);
          return Object.hasOwn(r?.paths ?? {}, p) && !!a && !a.trashed && !(a.place?.dir === b.place.dir || a.place?.dir?.startsWith(`${b.place.dir}/`));
        });
      if (before.paths.some((p) => p.startsWith(`${b.place.dir}/`) && (isPagePath(p) || before.held.holds(p)) && !leaving(p))) out.push(`folder ${id} went to the Trash while GitHub still had ${b.place.dir}`);
    }
  }
  // No two documents claim one path, on their records or as synced. A path is claimed while GitHub has it, or anything beneath it:
  // a record that names one GitHub no longer has, its pass dead before it settled, holds nothing another may come to hold. Nor
  // does one .bikeshedignore leaves alone, which takes no name beside a page that syncs (ruling 4b-R21).
  const claims = new Map();
  const has = (p) => !ignoredBy(M.ignore, p) && (after.shas[p] !== undefined || after.paths.some((q) => q.startsWith(`${p}/`)));
  for (const [id, rec] of after.records) {
    // A record a pull request has alone, of a document never sent, agrees nothing on the branch: its copy is on a branch of its own
    // (lib/github/pulls.ts).
    if (rec.pr !== undefined && Object.keys(rec.paths ?? {}).length === 0 && (rec.version ?? null) === null) continue;
    for (const p of new Set([rec.path, ...Object.keys(rec.paths ?? {})].filter((x) => typeof x === "string" && x !== "" && has(x)))) {
      for (const [q, other] of claims) {
        if (other === id) continue;
        if (keyOf(p) === keyOf(q) || keyOf(p).startsWith(`${keyOf(q)}/`) || keyOf(q).startsWith(`${keyOf(p)}/`)) out.push(`${id} and ${other} both claim ${p} and ${q}`);
      }
      claims.set(p, id);
    }
  }
  // One pull request per document: none has two open, but one a person reopened after Bikeshed let it go, which is theirs.
  const byDoc = new Map();
  const named = new Set([...after.records.values()].map((r) => r?.pr?.number).filter((n) => n !== undefined));
  for (const p of openPulls(w)) {
    if (M.reopened.has(p.number) && !named.has(p.number)) continue;
    for (const id of pullDocs(w, M, p)) (byDoc.get(id) ?? byDoc.set(id, []).get(id)).push(p.number);
  }
  for (const [id, ns] of byDoc) if (ns.length > 1) out.push(`${id} has ${ns.length} pull requests open, ${ns.map((n) => `#${n}`).join(" and ")}`);
  if (pass) {
    // No direct overwrite: a document a pull request carries, or that a pass found changed on both sides, is never sent to the
    // connected branch (call 5). Still in one after the pass, nothing of it is written there but bytes the branch had, moved; one a
    // pull request carried before the pass, settled or let go of in it, replaces or deletes nothing of GitHub's, though one never sent
    // goes as new where GitHub has nothing (call 6).
    // In the Trash, or with nowhere to sync from, one stands as it would with none: its pull request is Bikeshed's to close (call 7).
    const stands = (id) => !!after.docs.get(id) && !after.docs.get(id).trashed && !!after.docs.get(id).place;
    /** Held by its record: a pull request open on it after the pass. */
    const held = new Set([...after.records].filter(([id, r]) => r?.pr !== undefined && r.pr.closed === undefined && stands(id)).map(([id]) => id));
    const now = new Set(held);
    // Its status says conflict until a pass writes it again: one dead after its pull request was let go of says it a while longer.
    for (const [id, a] of after.docs) if (a.sync.startsWith('["conflict"') && stands(id) && after.records.get(id)?.pr?.closed === undefined) now.add(id);
    const was = new Set([...before.records].filter(([, r]) => r?.pr !== undefined).map(([id]) => id));
    for (const [id, b] of before.docs) if (b.sync.startsWith('["conflict"')) was.add(id);
    const had = new Set(Object.values(before.shas));
    const has = new Set(Object.values(after.shas));
    for (const c of M.commits) {
      const word = wordOf(rawOf(w, c.to ?? c.from).toString("utf8"));
      const id = word === undefined ? undefined : M.alias.get(word) ?? word;
      // One with nowhere to sync from now, or syncing from another tree, is taken off GitHub where its record had it, whatever GitHub did
      // to it (ruling R64), and one in the Trash as any is, what GitHub changed of it kept (ruling R69, checked above): its pull request
      // is closed or let go of, and stands for nothing.
      // Where it syncs from is its place, never its status: one whose record holds no pull request open now, its status still saying
      // conflict because the pass died before writing it again, is as free to leave as any (seed 99300024).
      const a = after.docs.get(id);
      // A pass that died between its push and the record it writes after it leaves the record as it was, its pull request with it, though
      // it has let go of that: what it sent is what one that lives sends, and is weighed the same there (seed 99300024, a write later).
      const unwritten = s.outcome === "crashed" && JSON.stringify(after.records.get(id)) === JSON.stringify(before.records.get(id));
      const away = (!held.has(id) || unwritten) && !!a && (a.trashed || !a.place || a.place.root !== before.records.get(id)?.root);
      const left = c.to === null && away;
      if (id === undefined || !(now.has(id) || was.has(id)) || left) continue;
      // Settled or let go of in the pass, it may be sent as any is, over nothing of GitHub's: bytes its record agreed, or none. So may
      // one that left for another tree, at its new place.
      const agreed = before.records.get(id)?.paths?.[c.path];
      if ((!now.has(id) || away) && (c.from === null || c.from === agreed)) continue;
      if (c.to !== null ? !had.has(c.to) : !has.has(c.from)) out.push(`${id} was sent to the connected branch at ${c.path} while changed on both sides`);
    }
    // A branch of Bikeshed's a person's commit heads is never deleted, nor moved anywhere but on from there (call 4), but at the head
    // GitHub merged, as GitHub's own Delete branch deletes it, and then it may be made again for the next pull request (ruling 5a-R56).
    // One Bikeshed's own commit heads it may delete once its pull request is settled, and make again for the next.
    for (const [b, sha] of Object.entries(before.branches)) {
      const now = after.branches[b];
      if (mergedAt(w, b, sha)) continue;
      if (M.pushed.has(sha) && (now === undefined || !lineageOf(w, now).includes(sha))) out.push(`a pass ${now === undefined ? "deleted" : "replaced"} ${b}, which a person's commit heads`);
    }
  }
  const synced = new Map();
  for (const id of after.docs.keys()) {
    const d = w.doc(id);
    if (d.trashed || d.sync?.state !== "synced") continue;
    const k = keyOf(String(d.sync.path));
    if (synced.has(k)) out.push(`${id} and ${synced.get(k)} are both synced at ${d.sync.path}`);
    synced.set(k, id);
  }
  if (pass) {
    for (const r of Object.keys(ROOTS)) {
      // A pass that leaves a mapping paused changed nothing of it: no status, and nothing under its folder on GitHub. A document
      // that came to sync from it while its record was another connected mapping's is that mapping's to take off GitHub, its
      // status with it (ruling R64).
      if (after.mappings[r].state === "paused") {
        // A pass that settled a pull request a person closed weighs the removal it brings in a loop after the rest of GitHub's change:
        // the breaker may pause the mapping only there, after an earlier loop of the pass applied what it allowed (call 6).
        const settling = before.mappings[r].state !== "paused" && [...before.records].some(([, rec]) => rec?.root === r && rec.pr?.number !== undefined && before.pulls.get(rec.pr.number)?.state === "closed");
        for (const [id, a] of after.docs) {
          const b = before.docs.get(id);
          const elsewhere = before.records.get(id)?.root;
          // Or one a pass took into another mapping of the same owner, following GitHub, is that mapping's now (ruling R85).
          const now = after.records.get(id)?.root;
          const theirs = (elsewhere !== undefined && elsewhere !== r && after.mappings[elsewhere]?.state === "connected") || (now !== undefined && now !== r && a.place?.root === now && after.mappings[now]?.state === "connected") || settling;
          // Its owner's own move in the step, which writes its marker, is no pass's doing.
          const moved = s.k === "race-move" && s.id === id && s.outcome !== "refused";
          if (b?.place?.root === r && !theirs && !moved && b.sync !== a.sync) out.push(`${id}'s status went from ${b.sync} to ${a.sync} while ${r} was left paused ${after.mappings[r].reason}`);
        }
        if (before.trees[r] !== after.trees[r] && before.mappings[r].state === "paused") out.push(`${r}'s folder on GitHub changed while it was paused`);
      }
      // Many deletions go to the Trash, or listings out of their folders, only on Put them in the Trash, given about the folder as GitHub
      // had it, and no more than it counted.
      const gone = [...after.docs]
        .filter(([id, a]) => {
          const b = before.docs.get(id);
          // One its owner moved out in the step is Bikeshed's move, never a deletion the breaker weighs.
          // Between two mappings of one owner, one GitHub moved into the other is followed there, never a deletion (ruling R85).
          const across = M.cfg.sameOwner && !a.trashed && a.place?.root !== undefined && a.place.root !== r;
          // Nor is one this pass settles onto GitHub's removal: its record named a pull request already merged or closed by a person
          // when the step began, their answer (call 6).
          const n = before.records.get(id)?.pr?.number;
          const settles = n !== undefined && before.pulls.get(n)?.state === "closed" && DROPS.has(answerOf(M, before, n, M.passAt));
          return b && !b.trashed && b.place?.root === r && (a.trashed || a.place?.root !== r) && !across && !settles && !(s.k === "race-move" && s.id === id && !a.trashed);
        })
        .map(([id]) => id);
      // One whose record named a pull request when the step began, and that the pass let go of, was that pull request's to decide:
      // Bikeshed's side reads as changed while one is carried (call 5), so no trip counted its removal and no answer was about it. Once
      // the pass lets that pull request go, a later loop weighs the removal afresh, the answer spent by then, as the breaker weighs any
      // (lib/github/breaker.ts): those are judged apart, alone, but only beside an answer that covered the rest; with none, the whole set
      // is weighed as one (seed 99000491).
      const held = gone.filter((id) => before.records.get(id)?.pr !== undefined && after.records.get(id)?.pr === undefined);
      const asked = gone.filter((id) => !held.includes(id));
      const live = Math.max(liveWithRecord(before, r), liveWithRecord(after, r) + gone.length);
      const answer = M.answers.get(r);
      const answered = answer !== undefined && answer.tree === before.trees[r];
      const judged = answered ? asked : gone;
      if (judged.length >= 2 && lib.inbound().trips(judged.length, live)) {
        if (!answered || judged.length > answer.count) out.push(`${judged.join(", ")} went to the Trash at once with no answer about ${r} as GitHub had it`);
      }
      // Counted, so a coverage test can say a pass met what the check below is for: beside an answer about the folder as GitHub has it,
      // two or more removals whose pull requests the pass let go of, trashed or, as they should be when they trip, paused again.
      const letGo = [...before.records].filter(([id, rec]) => rec?.root === r && rec.pr !== undefined && after.records.get(id)?.pr === undefined && !after.gh.has(id));
      if (answered && letGo.length >= 2) M.events.heldAlone += 1;
      if (answered && held.length >= 2 && lib.inbound().trips(held.length, liveWithRecord(after, r) + held.length)) {
        out.push(`${held.join(", ")} went to the Trash at once, their pull requests let go of, with no answer about ${r}`);
      }
      // The folder as GitHub had it when the breaker tripped is the folder after the pass: a pass sends nothing of a mapping once it has
      // paused it, so what its send changed there came first. A pass that puts documents back on GitHub and then trips again, on removals
      // it could weigh only once their pull requests were let go of, asks about the folder with them back (fixture 99100002).
      if (after.mappings[r].state === "paused" && after.mappings[r].reason === "deletes" && !(before.mappings[r].state === "paused" && before.mappings[r].reason === "deletes")) M.tripTree.set(r, after.trees[r]);
    }
  }
  return out;
}

/**
 * What Bikeshed did with pull requests in a step, by what GitHub shows: each it opened, carried further on its branch, or closed itself,
 * and each record whose closed one a pass let go of; and what each record's pull request carries now, by its number.
 */
function track(w, M, s, before, after) {
  const pass = PASSES.has(s.k);
  for (const [n, a] of after.pulls) {
    const b = before.pulls.get(n);
    if (!b) {
      if (pass) M.events.opened += 1;
      continue;
    }
    if (!pass || b.state !== "open") continue;
    if (a.state === "open" && a.sha !== b.sha) M.events.updated += 1;
    if (a.state === "closed" && !a.merged) {
      M.events.closed += 1;
      M.prEnd.set(n, "bikeshed");
    }
  }
  for (const [id, r] of before.records) {
    const n = r?.pr?.number;
    if (pass && n !== undefined && before.pulls.get(n)?.state === "closed" && after.records.get(id)?.pr === undefined) M.events.settled += 1;
  }
  for (const [id, r] of after.records) {
    const pr = r?.pr;
    if (!pr?.carried) continue;
    const n = pr.number ?? openPulls(w).find((p) => p.head === pr.branch)?.number;
    if (n !== undefined) M.carried.set(n, { docId: id, version: pr.carried.version, draft: pr.carried.draft, paths: pr.paths ?? {} });
  }
  // A commit written ahead (`next`) carries the working copy as the pass that wrote it found it, which a crash leaves its record behind
  // on. While a record holds it and its pull request's head holds what it changed, the pull request carried that copy, as the pulls
  // step reads it from the head GitHub closed it at (decision 7).
  for (const [id, r] of after.records) {
    const pr = r?.pr;
    const n = pr?.number;
    if (pr?.next === undefined || n === undefined) continue;
    const d = w.doc(id);
    if (pass && before.records.get(id)?.pr?.next !== pr.next && d) {
      const draft = d.draft?.baseVersion === d.currentVersion && typeof d.draft?.storagePrefix === "string" ? d.draft.storagePrefix : undefined;
      M.nexts.set(pr.next, { docId: id, version: d.currentVersion, draft });
    }
    const made = M.nexts.get(pr.next);
    const p = pullsOf(w).find((x) => x.number === n);
    const head = p && (p.state === "open" ? branchHead(w, p.head) ?? p.sha : p.sha);
    const changes = changesOf(w, pr.next);
    if (!made || !head || !changes) continue;
    const there = filesIn(w, treeAt(w, head));
    if (!lineageOf(w, head).includes(pr.next) && ![...changes].every(([path, sha]) => there.get(path) === sha)) continue;
    const paths = { ...(pr.paths ?? {}) };
    for (const [path, sha] of changes) {
      if (sha === undefined) delete paths[path];
      else paths[path] = sha;
    }
    M.carried.set(n, { ...made, paths });
  }
}

/** What commit `sha` changed from its first parent, each path to what it holds there now, undefined for one it deleted; none for no commit. */
function changesOf(w, sha) {
  const c = w.gh.state.commits[`101:${sha}`];
  if (!c) return undefined;
  const made = filesIn(w, c.tree);
  const before = filesIn(w, treeAt(w, c.parents[0]));
  return new Map([...new Set([...made.keys(), ...before.keys()])].filter((p) => made.get(p) !== before.get(p)).map((p) => [p, made.get(p)]));
}

/** The end: every live document synced with the same files on both sides, or held for a reason that still holds. */
function checkEnd(w, M) {
  const out = [];
  const L = look(w, M);
  const files = w.files();
  for (const r of Object.keys(ROOTS)) if (w.mapping(r)?.state !== "connected") out.push(`${r} ends ${w.mapping(r)?.state} ${w.mapping(r)?.reason ?? ""}`);
  if (w.conn().state !== "active") out.push(`the connection ends ${w.conn().state} ${w.conn().reason ?? ""}`);
  for (const [id, d] of L.docs) {
    if (d.trashed || !d.place) continue;
    const doc = w.doc(id);
    const state = doc.sync?.state;
    const v = w.store.get(`docs/${id}/versions/${doc.currentVersion}`);
    const p = String(doc.sync?.path);
    const rec = L.records.get(id);
    if (state === "synced" || state === "partial") {
      // A listed document syncs at its listing's path, through that listing.
      if (d.place.placed && (p !== d.place.layout || doc.sync.via !== d.place.folderId)) out.push(`${id} is synced at ${p} through ${doc.sync.via}, but its listing is at ${d.place.layout} in ${d.place.folderId}`);
      // Sent in part: what .bikeshedignore leaves out stays as it is on each side (ruling 4b-R15), and so does a copy changed in
      // Bikeshed while GitHub keeps what was agreed, which another page writes (rulings 4b-R33, 4b-R40); the rest agrees.
      const excused = state === "partial" ? [...(doc.sync.detail ?? [])] : [];
      if (state === "partial") {
        const sides = sidesOf(w, L, id, v, p);
        const relAt = new Map([...sides.at].map(([rel, q]) => [q, rel]));
        for (const q of excused) {
          if (doc.sync.reason === "ignored" && !ignoredBy(M.ignore, q)) out.push(`${id} is partial ignored for ${q}, which no line of .bikeshedignore leaves out`);
          else if (doc.sync.reason === "shared-file") {
            const agreed = rec?.shown?.copies?.[q];
            const ours = sides.ours.get(relAt.get(q));
            if (agreed === undefined) out.push(`${id} is partial shared-file for ${q}, which it holds no copy of`);
            else if (L.shas[q] !== agreed) out.push(`${id} is partial shared-file for ${q}, but GitHub changed it since`);
            else if (!ours || gitSha(ours) === agreed) out.push(`${id} is partial shared-file for ${q}, but Bikeshed hasn't changed it`);
          } else if (doc.sync.reason !== "ignored") out.push(`${id} ends partial ${doc.sync.reason}`);
        }
      }
      const diff = differences(L, sidesOf(w, L, id, v, p), excused, M.ignore);
      if (diff.length > 0) out.push(`${id} is ${state} at ${p} but the two sides differ: ${diff.join(", ")}`);
    } else if (state === "held") {
      const why = holdStands(w, M, L, id, doc.sync.reason);
      if (why) out.push(`${id} is held ${doc.sync.reason}, but ${why}`);
    } else if (state === "refused" && doc.sync.reason === "name-clash") {
      // Two live documents of one folder whose names meet in any case, one restored from the Trash beside a page that came in
      // meanwhile, say; or another held at the place this one goes, its record keeping it; or another whose record is kept where it was,
      // holding a file GitHub has at, inside or around where this one goes: one in the Trash, a conflict that keeps its record (rulings
      // R69, R72), or one refused itself, its own new place clashing elsewhere, whose file the send never writes over (outbound.ts
      // `settle`). The send refuses one until somebody renames either, or the hold ends (N5).
      const keys = lib.names().fileKeys(String(doc.fileName));
      const folderOf = (x) => x.sync?.via ?? x.folderId;
      const want = keyOf(String(d.place.layout));
      const meets = (q) => typeof q === "string" && q !== "" && (keyOf(q) === want || keyOf(q).startsWith(`${want}/`) || want.startsWith(`${keyOf(q)}/`));
      const onGithub = (q) => L.shas[q] !== undefined || L.paths.some((p) => p.startsWith(`${q}/`));
      const other = [...w.store].some(([k, x]) => {
        if (!/^docs\/[^/]+$/.test(k) || k === `docs/${id}`) return false;
        const kept = L.records.get(k.slice("docs/".length));
        if (x.trashed || x.sync?.state === "refused") {
          if ([kept?.path, ...Object.keys(kept?.paths ?? {})].some((q) => meets(q) && onGithub(q))) return true;
          if (x.trashed) return false;
        }
        if (folderOf(x) === folderOf(doc) && typeof x.fileName === "string" && [...lib.names().fileKeys(x.fileName)].some((y) => keys.has(y))) return true;
        return x.sync?.state === "held" && [x.sync.path, kept?.path].some((q) => typeof q === "string" && keyOf(q) === want);
      });
      if (!other) out.push(`${id} is refused name-clash, but no other document in its folder has a name that meets ${doc.fileName}, none held stands where it goes, and no record kept in the Trash or refused holds a file GitHub has there`);
    } else if (state === "refused" && doc.sync.reason === "ignored") {
      // Its own place, or its page, is what .bikeshedignore leaves out, and it keeps its record (rulings 4b-R15, 4b-R16).
      const e = L.gh.get(id);
      const places = [d.place.layout, rec?.path, rec?.moved, e?.page, e?.loc].filter((x) => typeof x === "string").flatMap((x) => [x, `${x}/index.md`]);
      if (!places.some((x) => ignoredBy(M.ignore, x))) out.push(`${id} is refused ignored, but nothing of it is what .bikeshedignore leaves out: ${places.join(", ")}`);
    } else {
      out.push(`${id} ends ${state ?? "with no status"} ${doc.sync?.reason ?? ""}`);
    }
  }
  for (const [id, d] of L.docs) {
    // No document is on GitHub twice, but by a person's own resolution of a merge (ruling 6a-R10).
    const e = L.gh.get(id);
    const places = placesOf(M, L, e);
    if (places.size > 1) out.push(`${id} is on GitHub twice, at ${[...places].join(" and ")}`);
    // One with nowhere to sync from is not on GitHub, whatever GitHub did to it, its history keeping any edit (ruling R64).
    if (!d.trashed && !d.place && e && e.places.size > 0) out.push(`${id} has nowhere to sync from, yet GitHub has it at ${e.all.join(", ")}${L.records.get(id) ? "" : ", with no record"}`);
  }
  out.push(...checkArrivals(w, M, L));
  // Every pull request answered and settled: none open, no record naming one, and no branch of Bikeshed's left but one a person's commit
  // heads (call 4) that GitHub didn't merge there (ruling 5a-R56). That no draft a merged or closed one carried outlives its settling is
  // judged at the settle itself (`checkStep`).
  // One merged or closed whose settling waits, its document held for a reason that stands (no edit rights, someone else's move), keeps
  // its record's pull request and its branch until it can.
  const awaiting = new Map([...L.records].filter(([id, r]) => r?.pr?.closed !== undefined && w.doc(id)?.sync?.state === "held").map(([id, r]) => [id, r.pr]));
  for (const p of openPulls(w)) out.push(`pull request #${p.number} is still open, from ${p.head}`);
  for (const [id, rec] of L.records) if (rec?.pr !== undefined && !awaiting.has(id)) out.push(`${id}'s record still names pull request ${rec.pr.number ?? rec.pr.branch}`);
  for (const [b, sha] of Object.entries(ownBranches(w))) {
    if ([...awaiting.values()].some((pr) => pr.branch === b)) continue;
    if (!M.pushed.has(sha)) out.push(`${b} is left on GitHub, at a commit of Bikeshed's`);
    else if (mergedAt(w, b, sha, M.mergedOwn)) out.push(`${b} is left on GitHub, at the head GitHub merged`);
  }
  // A page that came in loose stays loose while its marker stays, back from the Trash included: its record keeps the base its
  // marker does, and lays it out as one file at its path (ruling 4b-R47).
  for (const [k, d] of w.store) {
    if (!/^docs\/[^/]+$/.test(k) || d.trashed || typeof d.sync?.base !== "string" || d.sync.state === "refused") continue;
    const id = k.slice("docs/".length);
    const rec = L.records.get(id);
    // A record naming no file, a reservation or one Put back let go of that waits, says nothing of its shape.
    if (!rec || rec.paths === undefined || Object.keys(rec.paths).length === 0) continue;
    if (!rec.shown || rec.shown.base !== d.sync.base || !Object.hasOwn(rec.paths, rec.path)) out.push(`${id}'s marker keeps base ${d.sync.base}, but its record ${rec.shown ? `keeps ${rec.shown.base}` : "is no loose page's"}${Object.hasOwn(rec.paths, rec.path) ? "" : ", a directory's"}`);
  }
  return out;
}

/**
 * Whether a name a page waits for is still in its way: a live document's file name or a live subfolder's name in `folderId`, or a
 * path a record holds in `dir`, by the keys a name meets another by (lib/github/arrivals.ts `inTheWay`).
 */
/**
 * Each folder's README pointer as decision 5 says it, worked out from the records alone (lib/github/send.ts `readmesOf` is the
 * product's): in a folder of a live mapped tree, the live document at home there, a document and not a template or a design, whose
 * file name is a README's, `README.md` in any case before `README.markdown`, then the lower id; none otherwise. A folder outside
 * every tree, its record carrying no marker, has no `readme` at all. One in the Trash, or beneath one, no pass lists: its pointer
 * is left as it was. Answers what is wrong, and the folders with a README and with two to choose between.
 */
function checkReadmes(w) {
  const out = [];
  let pointed = 0;
  let tied = 0;
  for (const [k, f] of w.store) {
    if (!/^folders\/[^/]+$/.test(k)) continue;
    const id = k.slice("folders/".length);
    const has = Object.hasOwn(f, "readme") ? f.readme : undefined;
    if (!folderPlace(w, id)) {
      if (!f.sync && has !== undefined) out.push(`${id}, outside every tree, points at a README, ${has}`);
      continue;
    }
    const candidates = readmesAt(w, id);
    const md = candidates.filter((d) => /\.md$/i.test(w.doc(d).fileName));
    const want = (md.length > 0 ? md : candidates)[0];
    if (candidates.length > 1) tied++;
    if (want !== undefined) pointed++;
    if (has !== want) out.push(`${id}'s README is ${has ?? "none"}, but by its documents ${want ?? "none"} (${candidates.map((d) => `${d} ${w.doc(d).fileName}`).join(", ") || "none named so"})`);
  }
  return { out, pointed, tied };
}

function inTheWayStill(w, L, folderId, dir, name) {
  const { fileKeys, nameKey } = lib.names();
  const keys = fileKeys(name);
  const meets = (n) => [...fileKeys(n)].some((k) => keys.has(k)) || nameKey(n) === nameKey(name);
  for (const [k, x] of w.store) {
    if (x?.trashed) continue;
    // A document listed in the folder holds its name there as one at home does (ADR 0055): the folder it syncs through.
    if (/^docs\/[^/]+$/.test(k) && (x.sync?.via ?? x.folderId) === folderId && typeof x.fileName === "string" && meets(x.fileName)) return true;
    if (/^folders\/[^/]+$/.test(k) && x.parentId === folderId && typeof x.name === "string" && meets(x.name)) return true;
  }
  for (const r of L.records.values()) {
    for (const q of [r?.path, r?.moved, r?.followed, ...Object.keys(r?.paths ?? {})]) {
      if (typeof q === "string" && q !== "" && dirOf(q) === dir && meets(q.slice(dir === "" ? 0 : dir.length + 1))) return true;
    }
  }
  return false;
}

/**
 * The end, for what came from GitHub: every page under a mapping is a document, inside one, not synced and saying so in its
 * mapping's attention list (or counted past its cap), or what .bikeshedignore leaves out (as Task 8's accounting has it); each
 * that waits for a name in its way, or as a twin, still meets that name or that twin; one record at most writes any path; nothing
 * is still arriving, and no reservation outlives the passes; every document that came in that the steps don't act on is synced
 * where its record says, with its record, a copy GitHub moved across mappings as a new document in the folder GitHub put it in
 * (ruling R85), never its own document's, but where that document lays itself out through its own listing there (ruling 4b-R57).
 */
function checkArrivals(w, M, L) {
  const out = [];
  for (const k of w.items()) {
    const r = w.store.get(k);
    if (r?.reserved !== undefined && r.paths === undefined) out.push(`${k.slice(`${CONN}/items/`.length)} is still reserved, for ${r.path}`);
  }
  for (const root of Object.keys(ROOTS)) {
    const m = w.mapping(root) ?? {};
    if (m.arriving !== undefined) out.push(`${root} still has ${m.arriving} arriving`);
    const pages = (m.attention ?? []).filter((a) => a.docId === undefined);
    const unaccounted = L.paths.filter((p) => rootOfPath(p) === root && isPagePath(p) && !ignoredBy(M.ignore, p) && !L.held.holds(p) && !pages.some((n) => p === n.path || p.startsWith(`${n.path}/`)));
    // Past the list's cap, the pages its rollup counts and it doesn't list.
    const unlisted = (m.attention ?? []).length >= 50 ? (m.rollup?.notSynced?.count ?? 0) - pages.length : 0;
    if (unaccounted.length > unlisted) out.push(`${root}'s ${unaccounted.join(", ")} ${unaccounted.length === 1 ? "is" : "are"} no document, in none, and not said not to sync`);
    // A page that waits is weighed again: one in a name's way still meets that name, a live document's or subfolder's in the folder
    // it would go in, or a path a record holds beside it; a twin's other spelling is still on GitHub. Renaming either one lets the
    // page through (Review Focus 2).
    for (const a of pages) {
      const name = a.detail?.[0];
      if (a.reason === "taken-in-bikeshed") {
        if (typeof name !== "string" || !inTheWayStill(w, L, a.folder, dirOf(a.path), name)) out.push(`${a.path} waits taken-in-bikeshed for ${name}, which nothing in its way holds now`);
      } else if (a.reason === "name-clash-on-github") {
        if (typeof name !== "string" || !(L.shas[name] !== undefined || L.paths.some((p) => p.startsWith(`${name}/`)))) out.push(`${a.path} waits as a twin of ${name}, which GitHub no longer has`);
      }
    }
  }
  // One record writes each path, whatever .bikeshedignore leaves in view and whether GitHub has it.
  for (const [p, ids] of holdings(w).writers) if (ids.length > 1) out.push(`${p} is written by ${ids.join(" and ")}`);
  for (const [k, d] of w.store) {
    if (!/^docs\/[^/]+$/.test(k) || d.trashed) continue;
    const id = k.slice("docs/".length);
    const f = typeof d.folderId === "string" ? folderPlace(w, d.folderId) : undefined;
    if (M.ids.has(id) || !f) continue;
    const rec = L.records.get(id);
    if (!rec || rec.paths === undefined) {
      out.push(`${id} came into ${d.folderId} with no record`);
      continue;
    }
    // Refused, when .bikeshedignore leaves its place out since it came in (ruling 4b-R16).
    if (d.sync?.state === "refused" && d.sync.reason === "ignored" && [rec.path, `${rec.path}/index.md`].some((x) => ignoredBy(M.ignore, x))) continue;
    if (d.sync?.state !== "synced") {
      out.push(`${id}, come in from GitHub, ends ${d.sync?.state} ${d.sync?.reason ?? ""}`);
      continue;
    }
    const v = w.store.get(`docs/${id}/versions/${d.currentVersion}`);
    const diff = differences(L, sidesOf(w, L, id, v, String(d.sync.path)), [], M.ignore);
    if (diff.length > 0) out.push(`${id}, come in from GitHub, is synced at ${d.sync.path} but the two sides differ: ${diff.join(", ")}`);
  }
  // Each copy GitHub moved across mappings that GitHub still has, or a document left where .bikeshedignore matched (ruling 4b-R14): a
  // document of its own, synced in the folder at its directory.
  for (const x of M.strays) {
    const how = M.leftAlone.has(x) ? `${M.leftAlone.get(x)} left ${x} where .bikeshedignore matched` : `GitHub moved ${x} across mappings`;
    const page = L.shas[x] !== undefined ? x : `${x}/index.md`;
    if (L.shas[page] === undefined || ignoredBy(M.ignore, page)) continue;
    const owners = [...L.records].filter(([, r]) => r.paths !== undefined && (r.path === x || Object.hasOwn(r.paths, page))).map(([id]) => id);
    const listed = (w.mapping(rootOfPath(x))?.attention ?? []).some((n) => n.docId === undefined && (page === n.path || page.startsWith(`${n.path}/`)));
    if (owners.length === 0) {
      if (!listed) out.push(`${how}, and nothing came of it`);
      continue;
    }
    for (const id of owners) {
      const d = w.doc(id);
      // Its own document takes it only where it lays itself out there: synced at exactly that path through its own listing in the
      // folder at that directory, its home in no live tree, the identical copy adopted as any identical file nobody owns is (ruling
      // 4b-R57). One at home there, or anywhere else, took a move across mappings, which is never followed (ruling R85).
      const place = M.ids.has(id) && !M.untracked.has(id) ? placeOf(w, M, id) : undefined;
      const laidOutThere = !!place?.placed && place.layout === x && d.sync?.via === place.folderId && d.sync?.state === "synced" && d.sync.path === x;
      if (M.ids.has(id) && !M.untracked.has(id)) {
        // A copy a taken pull request let go of is its document's own copy, which it may come back to, from the Trash say, and adopt.
        if (!laidOutThere && !M.released.has(x)) out.push(`${how}, and ${id}, its own document, took it`);
      } else if (!d || d.trashed || folderPlace(w, d.folderId)?.dir !== dirOf(x) || d.sync?.state !== "synced" || d.sync.path !== x) out.push(`${how}, and ${id} ends ${JSON.stringify([d?.folderId, d?.trashed ?? false, d?.sync?.state, d?.sync?.path])}`);
    }
  }
  return out;
}

/**
 * Everything Bikeshed holds but the kicks, and of the connection everything
 * but what every pass writes on it: its lease, and when it last checked
 * GitHub.
 */
const snapshot = (w) =>
  JSON.stringify(
    [...w.store.entries()]
      .filter(([p]) => !p.startsWith("githubKicks/"))
      .map(([p, v]) => {
        if (p !== CONN) return [p, v];
        const { lease, checkedAt, ...rest } = v;
        return [p, rest];
      })
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  );
const gitWrites = (w) => w.gh.requests.filter((r) => r.method !== "GET").length;

/**
 * One seed: its steps, each checked, then every standing pause answered and
 * passes until one changes nothing, and the end checked. `given` replays a
 * step list instead of drawing one.
 */
async function runSeed(seed, given) {
  const steps = [];
  const fail = (what) => ({ seed, steps, failure: what });
  try {
    return await runSteps(seed, given, steps, fail);
  } catch (error) {
    // Thrown anywhere outside a step's own catch, the world's start and an answer included: the seed and its steps so far say where.
    return fail(`threw after ${steps.length} steps: ${error?.stack ?? error}`);
  }
}

/** The seed's own run, its steps recorded in `steps` as they are drawn, so a throw anywhere still names them. */
async function runSteps(seed, given, steps, fail) {
  const { w, M } = await startWorld(seed);
  const rnd = prng(seed);
  for (let i = 0; i < (given ? given.length : STEPS); i++) {
    const s = given ? given[i] : generate(w, M, rnd);
    steps.push(s);
    const before = look(w, M);
    let outcome;
    try {
      outcome = await exec(w, M, s);
    } catch (error) {
      return fail(`step ${i + 1} (${s.k}) threw: ${error?.stack ?? error}`);
    }
    s.outcome = outcome;
    remember(w, M, s, before);
    const after = look(w, M);
    const broken = checkStep(w, M, s, before, after);
    if (broken.length > 0) return fail(`after step ${i + 1} (${s.k}): ${broken.join("; ")}`);
    track(w, M, s, before, after);
  }
  // Each standing pause answered, a deletes one as a seeded choice and one by hand resumed, and each pull request of Bikeshed's open
  // merged or closed by a person, as a seeded choice, its webhooks delivered; then, past any close's grace, passes until one changes
  // nothing; and again, until nothing is paused and none is open.
  const choose = prng(seed ^ 0x5bd1e995);
  let answered = 0;
  /** One answer, checked as a step is. */
  const answer = async (s, what) => {
    steps.push(s);
    const before = look(w, M);
    s.outcome = await exec(w, M, s);
    answered++;
    observe(w, M);
    const after = look(w, M);
    const broken = checkStep(w, M, s, before, after);
    track(w, M, s, before, after);
    return broken.length > 0 ? `${what}: ${broken.join("; ")}` : null;
  };
  for (let round = 0; ; round++) {
    const paused = Object.keys(ROOTS).filter((r) => w.mapping(r)?.state === "paused");
    const open = openPulls(w);
    if (round > 0 && paused.length === 0 && open.length === 0) break;
    if (round >= 4) return fail(`after ${round} rounds of answers, ${[...paused.map((r) => `${r} is paused ${w.mapping(r).reason}`), ...open.map((p) => `#${p.number} is open`)].join(", ")}`);
    for (const r of paused) {
      const m = w.mapping(r);
      const op = m.reason === "by-owner" ? "resume" : m.reason === "deletes" && choose() < 0.5 ? "applyDeletes" : "putBack";
      const why = await answer({ k: "op", op, root: r, final: true }, `answering ${r}`);
      if (why) return fail(why);
    }
    for (const p of open) {
      const s =
        choose() < 0.5
          ? { k: "gh-merge-pr", n: p.number, method: ["merge", "squash", "rebase"][Math.floor(choose() * 3)], resolve: true, take: ["ours", "theirs", "new"][Math.floor(choose() * 3)], tok: `e${round}${p.number}`, hook: true, final: true }
          : { k: "gh-close-pr", n: p.number, hook: true, final: true };
      const why = await answer(s, `answering #${p.number}`);
      if (why) return fail(why);
    }
    w.clock += 3 * MIN;
    let quiet = false;
    for (let i = 0; i < 10 && !quiet; i++) {
      const s = { k: "pass", dt: MIN, final: true };
      const before = look(w, M);
      const was = snapshot(w);
      const head = w.head().sha;
      const writes = gitWrites(w);
      try {
        await exec(w, M, s);
      } catch (error) {
        return fail(`a final pass threw: ${error?.stack ?? error}`);
      }
      observe(w, M);
      const after = look(w, M);
      const broken = checkStep(w, M, s, before, after);
      if (broken.length > 0) return fail(`in a final pass: ${broken.join("; ")}`);
      track(w, M, s, before, after);
      quiet = snapshot(w) === was && w.head().sha === head && gitWrites(w) === writes;
    }
    if (!quiet) return fail("ten passes in a row each changed something");
  }
  const end = checkEnd(w, M);
  if (end.length > 0) return fail(`at the end: ${end.join("; ")}`);
  const readmes = checkReadmes(w);
  if (readmes.out.length > 0) return fail(`at the end: ${readmes.out.join("; ")}`);
  // A final pass, as any kick would run it once a check is due, writes nothing to either side, and not even the same value again to
  // a folder: a README pointer is written only where it changed (lib/github/send.ts `writeReadmes`).
  const was = snapshot(w);
  const head = w.head().sha;
  w.gh.requests.length = 0;
  w.clock += 2 * MIN;
  const folderWrites = [];
  const own = { set: w.store.set, delete: w.store.delete, clear: w.store.clear };
  let restoring = false;
  const watched = (fn) =>
    function (key, ...rest) {
      if (!restoring && typeof key === "string" && /^folders\/[^/]+$/.test(key)) folderWrites.push(key);
      return fn.call(w.store, key, ...rest);
    };
  w.store.set = watched(own.set);
  w.store.delete = watched(own.delete);
  // A transaction refused part way puts the store back as it was: that is the fake's own bookkeeping, not a write.
  w.store.clear = function () {
    restoring = true;
    queueMicrotask(() => {
      restoring = false;
    });
    return own.clear.call(w.store);
  };
  try {
    await w.pass({ kick: { source: "webhook", ref: "101", type: "push" } });
  } catch (error) {
    return fail(`the last pass threw: ${error?.stack ?? error}`);
  } finally {
    Object.assign(w.store, own);
  }
  if (gitWrites(w) > 0 || w.head().sha !== head) return fail("a final pass wrote to GitHub");
  if (snapshot(w) !== was) return fail("a final pass wrote to Bikeshed");
  if (folderWrites.length > 0) return fail(`a final pass wrote folders: ${[...new Set(folderWrites)].join(", ")}`);
  return { seed, steps, answered, cfg: M.cfg, events: M.events, readmes: { pointed: readmes.pointed, tied: readmes.tied } };
}

/** Run a seed with the product's console words kept, for a failure to show, and not printed. */
async function quietly(fn) {
  const kept = [];
  const saved = { warn: console.warn, log: console.log, info: console.info, error: console.error };
  for (const k of Object.keys(saved)) console[k] = (...args) => kept.push(args.map(String).join(" "));
  try {
    const r = await fn();
    return { ...r, logs: kept.slice(-20) };
  } finally {
    Object.assign(console, saved);
  }
}

/** Every seed's result, as the first test ran it: the second takes them rather than running every seed again. */
const results = [];

/** Run one seed quietly. Whatever it meets, it comes back named, with the steps it ran. */
const runQuietly = (seed) => quietly(() => runSeed(seed)).catch((error) => ({ seed, steps: [], logs: [], failure: `threw: ${error?.stack ?? error}` }));

const TITLE = ONE_SEED !== undefined ? `seed ${ONE_SEED}` : `${RANGE} seeded interleavings, and ${FOUND_SEEDS.length} a search found,`;
test(`${TITLE} converge, and nothing is overwritten`, async () => {
  const failures = [];
  for (const seed of SEED_LIST) {
    const r = await runQuietly(seed);
    results.push(r);
    if (r.failure) failures.push(r);
  }
  if (failures.length > 0) {
    const f = failures[0];
    assert.fail(
      `${failures.length} of ${SEEDS} seeds failed (${failures.map((x) => x.seed).join(", ")}). First, seed ${f.seed}: ${f.failure}\n` +
        `steps: ${JSON.stringify(f.steps)}\n` +
        `logs: ${(f.logs ?? []).join("\n")}`,
    );
  }
});

/** `ONE_SEED=<seed>` replays that seed's fixture alone, if it has one. */
const REPLAYED = ONE_SEED !== undefined ? FIXTURES.filter((f) => f.seed === ONE_SEED) : FIXTURES;
/** Each kept list's result, as the replay ran it: the coverage tests count what the lists written to reach a check met. */
const replayed = [];
test(`${REPLAYED.length} step lists searches found replay, converge, and overwrite nothing`, async () => {
  const failures = [];
  for (const f of REPLAYED) {
    const r = await quietly(() => runSeed(f.seed, f.steps)).catch((error) => ({ seed: f.seed, steps: [], logs: [], failure: `threw: ${error?.stack ?? error}` }));
    replayed.push(r);
    if (r.failure) failures.push({ ...r, found: f.found });
  }
  if (failures.length > 0) {
    const f = failures[0];
    assert.fail(
      `${failures.length} of ${REPLAYED.length} lists failed (${failures.map((x) => x.seed).join(", ")}). First, seed ${f.seed}'s, which found "${f.found}": ${f.failure}\n` +
        `steps: ${JSON.stringify(f.steps)}\n` +
        `logs: ${(f.logs ?? []).join("\n")}`,
    );
  }
});

test("the seeds draw distinct step lists, all but at most 10, so the fuzz never runs a few lists many times", { skip: ONE_SEED !== undefined }, async () => {
  // Run on its own, it draws every seed's list itself.
  let lists = results;
  if (lists.length !== SEEDS) {
    lists = [];
    for (const seed of SEED_LIST) lists.push(await runQuietly(seed));
  }
  // What each seed drew, and nothing of how it went: a step's outcome, and the answers given after the steps, are left out.
  const distinct = new Set(lists.map((r) => JSON.stringify(r.steps.filter((s) => !s.final).map(({ outcome, ...s }) => s)))).size;
  assert.ok(distinct >= SEEDS - 10, `${distinct} distinct step lists of ${SEEDS}`);
});

/** The steps added for a review's findings, each of which must actually run, done, in enough seeds to mean something. */
const FINAL_REVIEW_STEPS = ["gh-cross", "gh-move-rename", "gh-dir-rename moved", "race-move raced", "gh-move-listing"];
/** A pass dying right after a write to one item must actually die in enough seeds for the steps above to meet it. */
const CRASH_ON = "crash-on";

test("each step a review added runs in at least 10 seeds", { skip: ONE_SEED !== undefined }, async (t) => {
  let lists = results;
  if (lists.length !== SEEDS) {
    lists = [];
    for (const seed of SEED_LIST) lists.push(await runQuietly(seed));
  }
  for (const k of FINAL_REVIEW_STEPS) {
    // A word after the kind is a flag the step carries, or, for a race, the outcome that says it met the pass.
    const [kind, flag] = k.split(" ");
    const met = (s) => (flag === "raced" ? s.outcome === "raced" : s.outcome === "done" && (!flag || s[flag]));
    const seeds = lists.filter((r) => r.steps.some((s) => s.k === kind && met(s))).length;
    t.diagnostic(`${k}: ${seeds} of ${SEEDS} seeds`);
    assert.ok(seeds >= 10, `${k} ran in ${seeds} seeds`);
  }
  const died = lists.filter((r) => r.steps.some((s) => s.k === CRASH_ON && s.outcome === "crashed")).length;
  t.diagnostic(`${CRASH_ON} died: ${died} of ${SEEDS} seeds`);
  assert.ok(died >= 10, `${CRASH_ON} died in ${died} seeds`);
});

/**
 * The steps new files brought, each of which must run as it means to in enough seeds to mean something: done, carrying the flag
 * named, or, for a pass that dies, dead where it was aimed.
 */
const NEW_FILE_STEPS = {
  "gh-add showing a picture": (s) => s.k === "gh-add" && s.outcome === "done" && s.img !== undefined,
  "gh-add-bundle": (s) => s.k === "gh-add-bundle" && s.outcome === "done",
  "gh-add-dir": (s) => s.k === "gh-add-dir" && s.outcome === "done",
  "gh-twin beside a page": (s) => s.k === "gh-twin" && s.outcome === "done" && s.of !== undefined,
  "gh-twin, both new": (s) => s.k === "gh-twin" && s.outcome === "done" && s.pair !== undefined,
  "gh-ignore adding a line": (s) => s.k === "gh-ignore" && s.outcome === "done" && s.add !== undefined,
  "gh-ignore taking one out": (s) => s.k === "gh-ignore" && s.outcome === "done" && s.remove !== undefined,
  "gh-rename-new": (s) => s.k === "gh-rename-new" && s.outcome === "done",
  "gh-edit-shown": (s) => s.k === "gh-edit-shown" && s.outcome === "done",
  "bs-same-name, unnamed": (s) => s.k === "bs-same-name" && s.outcome === "done" && !s.named,
  "bs-same-name, named": (s) => s.k === "bs-same-name" && s.outcome === "done" && s.named,
  "bs-rename": (s) => s.k === "bs-rename" && s.outcome === "done",
  "bs-edit-shown": (s) => s.k === "bs-edit-shown" && s.outcome === "done",
  "bs-unshow": (s) => s.k === "bs-unshow" && s.outcome === "done",
  "race-r35": (s) => s.k === "race-r35" && s.outcome === "done",
  "handover": (s) => s.k === "handover" && s.outcome === "done",
  "crash-on a reservation": (s) => s.k === "crash-on" && s.outcome === "crashed" && /\/items\/n\d+$/.test(s.key),
  "crash-on a new document's batch": (s) => s.k === "crash-on" && s.outcome === "crashed" && /^docs\/n\d+$/.test(s.key),
  "crash-ref": (s) => s.k === "crash-ref" && s.outcome === "crashed",
};

test("each step new files brought runs in at least 10 seeds", { skip: ONE_SEED !== undefined }, async (t) => {
  let lists = results;
  if (lists.length !== SEEDS) {
    lists = [];
    for (const seed of SEED_LIST) lists.push(await runQuietly(seed));
  }
  const short = [];
  for (const [k, met] of Object.entries(NEW_FILE_STEPS)) {
    const seeds = lists.filter((r) => r.steps.some((s) => !s.final && met(s))).length;
    t.diagnostic(`${k}: ${seeds} of ${SEEDS} seeds`);
    if (seeds < 10) short.push(`${k} ran in ${seeds} seeds`);
  }
  assert.deepEqual(short, []);
});

/**
 * The configurations and steps conflicts brought, and what Bikeshed does with its pull requests, each of which must happen in enough
 * seeds to mean something: a step done as it means to, a configuration drawn, an event counted over the seed, answers included.
 */
const PULL_STEPS = {
  "one owner for both mappings": (r) => r.cfg?.sameOwner === true,
  "connecting with content": (r) => r.cfg?.content === true,
  "a change racing the connect": (r) => r.cfg?.race !== undefined,
  "both-edit": (r) => done(r, (s) => s.k === "both-edit"),
  "gh-merge-pr merge": (r) => done(r, (s) => s.k === "gh-merge-pr" && s.method === "merge"),
  "gh-merge-pr squash": (r) => done(r, (s) => s.k === "gh-merge-pr" && s.method === "squash"),
  "gh-merge-pr rebase": (r) => done(r, (s) => s.k === "gh-merge-pr" && s.method === "rebase"),
  "gh-merge-pr with a resolution": (r) => done(r, (s) => s.k === "gh-merge-pr" && s.resolved === true),
  "gh-merge-pr refused unresolved": (r) => r.steps.some((s) => !s.final && s.k === "gh-merge-pr" && s.outcome === "refused"),
  "gh-close-pr": (r) => done(r, (s) => s.k === "gh-close-pr"),
  "gh-bot-close-pr, its webhook kept": (r) => done(r, (s) => s.k === "gh-bot-close-pr" && s.how === "now"),
  "gh-bot-close-pr, its webhook missed or late": (r) => done(r, (s) => s.k === "gh-bot-close-pr" && s.how !== "now"),
  "gh-closer, a bot's webhook come late": (r) => done(r, (s) => s.k === "gh-closer"),
  "gh-push-pr-branch": (r) => done(r, (s) => s.k === "gh-push-pr-branch"),
  "gh-update-branch": (r) => done(r, (s) => s.k === "gh-update-branch"),
  "gh-delete-pr-branch": (r) => done(r, (s) => s.k === "gh-delete-pr-branch"),
  "gh-reopen-pr": (r) => done(r, (s) => s.k === "gh-reopen-pr"),
  "a pause by hand": (r) => done(r, (s) => s.k === "op" && s.op === "pause"),
  "a resume by hand": (r) => done(r, (s) => s.k === "op" && s.op === "resume"),
  "a pull request opened": (r) => r.events?.opened > 0,
  "a pull request carried further": (r) => r.events?.updated > 0,
  "a pull request Bikeshed closed": (r) => r.events?.closed > 0,
  "a pull request settled or let go of": (r) => r.events?.settled > 0,
};
/** Whether a seed's own steps, its answers left out, did one `met` asks for. */
const done = (r, met) => r.steps.some((s) => !s.final && s.outcome === "done" && met(s));

test("each configuration and pull request step runs in at least 10 seeds, and Bikeshed opens, carries, closes and settles pull requests in at least 10", { skip: ONE_SEED !== undefined }, async (t) => {
  let lists = results;
  if (lists.length !== SEEDS) {
    lists = [];
    for (const seed of SEED_LIST) lists.push(await runQuietly(seed));
  }
  const short = [];
  for (const [k, met] of Object.entries(PULL_STEPS)) {
    const seeds = lists.filter((r) => met(r)).length;
    t.diagnostic(`${k}: ${seeds} of ${SEEDS} seeds`);
    if (seeds < 10) short.push(`${k} ran in ${seeds} seeds`);
  }
  assert.deepEqual(short, []);
});

/** Each way a step takes a README's name (`readmeVariant`), by what it did. */
const README_STEPS = {
  "gh-add README": (s) => s.k === "gh-add" && s.file !== undefined,
  "gh-rename to README": (s) => s.k === "gh-rename" && README_NAMES.includes(s.name),
  "bs-rename to README": (s) => s.k === "bs-rename" && README_NAMES.includes(s.name),
  "bs-publish README": (s) => s.k === "bs-publish" && s.title === "README",
  "a second README raced": (s) => (s.k === "bs-publish" && s.raced !== undefined) || (s.k === "bs-rename" && s.raced === true),
};

test("README names come in every way in at least 10 seeds, a folder ends pointed at one in at least 10, and with two to choose between in at least 5", { skip: ONE_SEED !== undefined }, async (t) => {
  let lists = results;
  if (lists.length !== SEEDS) {
    lists = [];
    for (const seed of SEED_LIST) lists.push(await runQuietly(seed));
  }
  const counts = Object.fromEntries(Object.entries(README_STEPS).map(([name, met]) => [name, lists.filter((r) => done(r, met)).length]));
  const pointed = lists.filter((r) => r.readmes?.pointed > 0).length;
  const tied = lists.filter((r) => r.readmes?.tied > 0).length;
  t.diagnostic(JSON.stringify({ ...counts, pointed, tied }));
  for (const [name, n] of Object.entries(counts)) assert.ok(n >= 10, `${name} ran, done, in ${n} seeds`);
  assert.ok(pointed >= 10, `a folder ends with a README in ${pointed} seeds`);
  assert.ok(tied >= 5, `a folder ends with two READMEs to choose between in ${tied} seeds`);
});

/** Stage 6a's rename symmetry: GitHub renames Ben's document in Ana's folder where it is, which she can edit, so it comes in. */
const RENAMED_THERE = (s) => s.k === "gh-rename" && s.id === "bd";

test("GitHub renames Ben's document in Ana's folder where it is in at least 10 seeds", { skip: ONE_SEED !== undefined }, async (t) => {
  let lists = results;
  if (lists.length !== SEEDS) {
    lists = [];
    for (const seed of SEED_LIST) lists.push(await runQuietly(seed));
  }
  const seeds = lists.filter((r) => done(r, RENAMED_THERE)).length;
  t.diagnostic(`GitHub renamed bd where it is: ${seeds} of ${SEEDS} seeds`);
  assert.ok(seeds >= 10, `GitHub renamed bd where it is, done, in ${seeds} seeds`);
});

test("a pass weighs removals whose pull requests it let go of beside an answer, in at least one seed or kept list", { skip: ONE_SEED !== undefined }, async (t) => {
  // The check of removals weighed alone (checkStep, seed 99000491) is met by no drawn seed: it takes two pull requests a bot closed on
  // documents GitHub then removed, beside other removals that trip the breaker and an answer about them. Fixture 99100001 is written
  // to meet it, so the check is known to be reached, and lib/github/breaker.ts's own tests hold the verdict it judges.
  let lists = results;
  if (lists.length !== SEEDS) {
    lists = [];
    for (const seed of SEED_LIST) lists.push(await runQuietly(seed));
  }
  let kept = replayed;
  if (kept.length !== REPLAYED.length) {
    kept = [];
    for (const f of REPLAYED) kept.push(await quietly(() => runSeed(f.seed, f.steps)));
  }
  const seeds = lists.filter((r) => r.events?.heldAlone > 0).length;
  const fixtures = kept.filter((r) => r.events?.heldAlone > 0).map((r) => r.seed);
  t.diagnostic(`removals weighed alone beside an answer: ${seeds} of ${SEEDS} seeds, and kept lists ${fixtures.join(", ") || "none"}`);
  assert.ok(seeds + fixtures.length >= 1, "no seed or kept list met the check of removals weighed alone");
});
