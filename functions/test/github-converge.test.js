// SPDX-License-Identifier: Apache-2.0
// Both sides converge, and nothing is overwritten, whatever order edits, pushes, kicks, crashes and the breaker's answers come in: 200 seeded interleavings over the fake GitHub (SPEC §27).

/**
 * Each seed builds the same world: one connection holding two mappings, Ana's
 * Handbook at `docs` and Ben's notes at `ben`, so a commit for one moves the
 * head under the other. Ana's folder also holds a document of Ben's that she
 * edits, so a removal or a rename GitHub makes of it waits for its owner. Sam
 * keeps three documents outside every tree, shared with both, and Ben can
 * edit Ana's Guides, so Ana and Ben each list them in folders of their own or
 * in Guides, giving those folders' people a role or nobody anything
 * (ADR 0055). It then runs 20 steps drawn from a seeded generator, each
 * chosen among what the world allows at that moment: an edit, a new
 * document, a draft, the Trash, a restore, a move, a listing added, moved or
 * taken out, or the editor in Bikeshed; an edit, a rename, a move or a
 * removal on GitHub, of a document, a directory or a mapping's whole folder,
 * and a move of a listing the mapping's owner made of somebody else's;
 * either answer to the breaker; and a pass, a kick, a duplicated or dropped
 * kick, or a pass that dies after a chosen write. Each standing pause is then
 * answered, a `deletes` one by a seeded choice and a `path-gone` one by Put
 * back, and passes run until one changes nothing.
 *
 * Every file either side writes names its document on its first line, so
 * where GitHub has each document is read from the branch itself, never from
 * Bikeshed's records, and every file's text is new, so a version's page tells
 * whether GitHub ever had it.
 *
 * After each step: no version GitHub's change made replaced one GitHub never
 * had, or a draft, or a document in the Trash; nothing went to the Trash, or
 * out of the folder somebody listed it in, that GitHub still had; a document
 * in the Trash that GitHub changed, or moved away from where its record
 * places it, keeps that copy and its record, a conflict and never a
 * departure (rulings R69, R72); a pass never moved the home of a document
 * somebody listed here, and moved a listing only as the owner of the mapping
 * it landed in (P2); no two documents claim one path; Bikeshed moved a document's files on GitHub only
 * where Bikeshed had moved it, and wrote none of a document with nowhere to
 * sync from; a pass that leaves a mapping paused changed nothing of it; and
 * many deletions, listings taken out among them, went only on Put them in the
 * Trash, about the folder as GitHub had it. At the end: every live document
 * is synced, with the same files on both sides, a listed one at its listing's
 * path, or held for a reason that still holds; one with nowhere to sync from
 * is not on GitHub at all, whatever GitHub did to it (ruling R64); no
 * document is on GitHub twice; and one more pass writes nothing to either
 * side.
 *
 * Where a document syncs from is worked out here from its records alone, as
 * ruling R45 says it: its home folder when that is in a live tree, otherwise
 * the oldest listing in one whose folder its grants name. A copy of a
 * directory document is a place holding its page: its other files somewhere
 * without it are files no page shows, never a second copy (ruling R68). A
 * hold that names a place reads the place its record keeps for GitHub's
 * rename, `moved`, when there is one, and that is where GitHub has it. Where
 * Bikeshed has a document differs from its record by Bikeshed's change only
 * when Bikeshed moved or filed it since its record last changed: a place a
 * pass reached following GitHub, its folder's or its own, is GitHub's
 * (ruling R93).
 */

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { useWorldEnv, world, gitSha, C, CONN, MIN, at, IN, folder, account } = require("./github-world.js");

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
};

const SEEDS = 200;
const STEPS = 20;
const FIRST_SEED = 20261204;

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

/** The two mappings: each root folder, its path on the branch, and whose it is. */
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

/** Where GitHub has each document now, read from the branch's files alone. */
function scanGithub(w, M) {
  const out = new Map();
  const arrived = arrivedAt(w, M);
  for (const [p, t] of Object.entries(w.files())) {
    // A copy GitHub moved into the other mapping's folder is a file new there, no copy of its document's (ruling R85), and once
    // it has come in, it is that new document's.
    if (strayAt(M, p) || arrived.some((x) => p === x || p.startsWith(`${x}/`))) continue;
    const page = /^# (\S+)\n/.exec(t);
    const aux = /^aux (\S+) /.exec(t);
    const id = page?.[1] ?? aux?.[1];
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
    e.dir = M.dirDocs.has(e.id);
    e.loc = e.dir ? dirOf(e.page ?? e.aux[0]) : e.page ?? e.aux[0];
    e.root = rootOfPath(e.loc);
    // Every place GitHub holds a copy of it, its page: more than one is a document written twice. A directory document's other
    // files without its page are no copy of it (ruling R68).
    e.places = new Set(e.dir ? e.pages.map(dirOf) : e.all);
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
  const layout = typeof d.fileName === "string" && d.fileName !== "" ? `${f.dir}/${M.dirDocs.has(id) ? lib.names().directoryForm(d.fileName) : d.fileName}` : undefined;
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
      trashed: !!d.trashed,
      owner: d.ownerUid,
      sync: d.sync ? JSON.stringify([d.sync.state ?? null, d.sync.reason ?? null]) : "none",
      place: placeOf(w, M, id),
      home: d.folderId,
      listers: (d.placements ?? []).map((x) => x.byUid),
      listings: (d.placements ?? []).map((x) => `${x.byUid} ${x.folderId}`),
    });
  }
  const folders = new Map();
  for (const [k, v] of w.store) {
    if (!/^folders\/[^/]+$/.test(k)) continue;
    const id = k.slice("folders/".length);
    folders.set(id, { trashed: !!v.trashed, place: folderPlace(w, id) });
  }
  const records = new Map(w.items().map((k) => [k.slice(`${CONN}/items/`.length), w.store.get(k)]));
  const mappings = {};
  const trees = {};
  for (const r of Object.keys(ROOTS)) {
    const m = w.mapping(r) ?? {};
    mappings[r] = { state: m.state, reason: m.reason, deletes: m.deletes };
    trees[r] = treeOf(w, ROOTS[r].path);
  }
  return { gh, docs, folders, records, mappings, trees, head: w.head().sha, paths: Object.keys(w.files()) };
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
  if (e.page) return true;
  const rec = L.records.get(id);
  return !!rec && e.all.some((p) => p.startsWith(`${rec.path}/`));
}

/** Each mapping's live documents with a record, as the breaker counts them. */
function liveWithRecord(L, root) {
  let n = 0;
  for (const [id, d] of L.docs) if (!d.trashed && d.place?.root === root && L.records.get(id)?.root === root) n++;
  return n;
}

// --- The world -------------------------------------------------------------------------

/** A document published into `folderId` by `who`, a file or a directory, as a publish stores it. */
function publishDoc(w, M, id, folderId, who, dir, tok) {
  const files = { "index.md": pageText(id, tok), "index.html": `<p>${id} ${tok}</p>` };
  if (dir) files["notes.txt"] = auxText(id, `${tok}n`);
  w.publish(id, folderId, { title: id, files, format: "markdown", entry: "index.html", sourceEntry: "index.md", by: who });
  M.ids.add(id);
  if (dir) M.dirDocs.add(id);
}

async function startWorld() {
  const w = world({ maps: ["hb", "ben"] });
  const M = {
    ids: new Set(),
    dirDocs: new Set(),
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
    step: 0,
  };
  w.store.set("folders/arch", folder("arch", "Archive", "ben-notes", ["ben-notes"], "ben", { sync: IN("ben-notes") }));
  publishDoc(w, M, "a", "hb", "ana", false, "s0");
  publishDoc(w, M, "b", "hb", "ana", false, "s0");
  publishDoc(w, M, "c", "hb", "ana", true, "s0");
  publishDoc(w, M, "g", "guides", "ana", false, "s0");
  publishDoc(w, M, "bd", "hb", "ben", false, "s0");
  // Ben's document in Ana's folder, which Ana edits: a content edit from GitHub comes in, a removal or a rename waits for Ben.
  const bd = w.doc("bd");
  Object.assign(bd, {
    editors: ["ana@example.com"],
    members: [...bd.members, "ana@example.com"],
    suggesterMembers: [...bd.suggesterMembers, "ana@example.com"],
    editorMembers: [...bd.editorMembers, "ana@example.com"],
  });
  publishDoc(w, M, "bn", "ben-notes", "ben", false, "s0");
  publishDoc(w, M, "bm", "ben-notes", "ben", true, "s0");
  publishDoc(w, M, "ba", "arch", "ben", false, "s0");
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
  await w.pass();
  w.clock += MIN;
  remember(w, M);
  return { w, M };
}

/** Each document's place on GitHub now, kept with every place it has had. */
function remember(w, M, s) {
  M.step += 1;
  if (s && (s.k === "bs-move" || s.k === "bs-place" || s.k === "bs-unplace" || s.k === "race-move") && (s.outcome === "done" || s.outcome === "raced")) M.movedAt.set(s.id, M.step);
  for (const id of M.ids) {
    // Where its record places it: a record written again in place, a status's time or a SHA it learned, places it nowhere new.
    const r = w.item(id);
    const rec = JSON.stringify(r ? [r.root, r.path ?? null, Object.keys(r.paths ?? {}).sort()] : null);
    if (M.recSeen.get(id) !== rec) {
      M.recSeen.set(id, rec);
      M.recAt.set(id, M.step);
    }
  }
  for (const e of scanGithub(w, M).values()) (M.hist.get(e.id) ?? M.hist.set(e.id, new Set()).get(e.id)).add(e.loc);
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

/** Bikeshed's own update: a new version of the page (and of a directory document's notes, sometimes), as its owner makes it. */
async function revise(w, M, id, tok, notes) {
  const d = w.doc(id);
  const overlay = [{ rel: "index.md", data: Buffer.from(pageText(id, tok)) }];
  if (notes && M.dirDocs.has(id)) overlay.push({ rel: "notes.txt", data: Buffer.from(auxText(id, `${tok}n`)) });
  const who = whoOf(d.ownerUid);
  return w.run(() =>
    lib.publish().reviseDocument({
      db: w.db,
      docRef: w.db.collection("docs").doc(id),
      baseVersion: String(d.currentVersion),
      title: String(d.title ?? id),
      overlay: { files: overlay },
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

/** Choose the next step among what the world allows now, by weight. */
function generate(w, M, rnd) {
  const L = look(w, M);
  const gh = [...L.gh.values()];
  const live = [...L.docs].filter(([, d]) => !d.trashed && d.place).map(([id]) => id);
  const trashed = [...L.docs].filter(([, d]) => d.trashed).map(([id]) => id);
  const drafted = live.filter((id) => L.docs.get(id).draft);
  const movable = live.filter((id) => {
    const d = L.docs.get(id);
    return d.owner === PEOPLE[ROOTS[d.place.root].who].uid && [...L.folders.values()].filter((f) => !f.trashed && f.place?.root === d.place.root).length > 1;
  });
  const dirs = gh.filter((e) => e.dir);
  const withAux = dirs.filter((e) => e.page && e.aux.length > 0);
  const byRoot = new Map(Object.keys(ROOTS).map((r) => [r, gh.filter((e) => e.root === r)]));
  const ghDirs = githubDirs(L.gh);
  const ownersListings = gh.filter((e) => {
    const p = L.docs.get(e.id)?.place;
    return e.root && p?.placed && p.root === e.root && p.by === PEOPLE[ROOTS[p.root].who].uid && L.docs.get(e.id).owner !== p.by;
  });
  const subDirs = [...ghDirs].flatMap(([r, set]) => [...set].filter((d) => d !== ROOTS[r].path));
  const paused = Object.keys(ROOTS).filter((r) => L.mappings[r].state === "paused");
  const pending = [...w.store.keys()].filter((k) => k.startsWith("githubKicks/") && !(w.handled ?? new Set()).has(k));
  // Unique within the seed's own world, and naming nothing of the seed, so two seeds that draw the same steps hold the same list.
  const tok = () => `t${++M.n}`;
  const hook = () => rnd() < 0.5;
  const dt = pick(rnd, [5, 30, 70, 180]) * 1000;

  const kinds = [
    // GitHub's side.
    [8, gh.some((e) => e.page), () => ({ k: "gh-edit", id: pick(rnd, gh.filter((e) => e.page)).id, tok: tok(), hook: hook() })],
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
    [5, gh.length > 0, () => ({ k: "gh-delete", ids: [pick(rnd, gh).id], hook: hook() })],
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
    [3, live.some((id) => !L.docs.get(id).draft), () => ({ k: "bs-draft", id: pick(rnd, live.filter((id) => !L.docs.get(id).draft)) })],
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
    // The breaker's two answers.
    [6, paused.some((r) => L.mappings[r].reason === "deletes"), () => ({ k: "op", op: "applyDeletes", root: pick(rnd, paused.filter((r) => L.mappings[r].reason === "deletes")) })],
    [6, paused.length > 0, () => ({ k: "op", op: "putBack", root: pick(rnd, paused) })],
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
    if (r < 0) return make();
  }
  return open.at(-1)[2]();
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

/** Run one step. Anything the world doesn't allow now (a replayed step's target gone, say) does nothing. */
async function exec(w, M, s) {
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
      M.strays.add(to);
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
      publishDoc(w, M, s.id, s.folder, ROOTS[folderPlace(w, s.folder).root].who, s.dir, s.tok);
      return "done";
    }
    case "bs-draft": {
      const d = w.doc(s.id);
      if (!d || d.trashed || d.draft != null) return "skip";
      d.draft = { baseVersion: d.currentVersion, entry: "index.html", storagePrefix: `docs/${s.id}/drafts/d${M.n}` };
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
      if (m?.state !== "paused") return "skip";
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

const PASSES = new Set(["pass", "kick", "dup", "crash", "crash-on", "race-move", "drain"]);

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
    case "editing":
      return M.open.has(id) ? null : "nobody is in the editor";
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
      return e.loc === rec.moved ? null : `its record says GitHub moved it to ${rec.moved}, but GitHub has it at ${e.loc}`;
    }
    case "move-refused-on-github":
      // Bikeshed refused to move it where GitHub did: a name taken there, or a folder its owner can't put it in.
      if (!rec?.moved) return "its record keeps no place GitHub moved it to";
      return files[rec.moved] !== undefined || Object.keys(files).some((p) => p.startsWith(`${rec.moved}/`)) ? null : "GitHub has nothing where it says it went";
    case "changed-on-github": {
      // Changed on both sides, each judged against what its record agreed, and the two not since come to agree.
      if (!rec) return "it has no record";
      const e = L.gh.get(id);
      const theirPaths = e ? Object.fromEntries(e.all.map((p) => [p, gitSha(files[p])])) : {};
      const githubChanged = !e || e.loc !== rec.path || JSON.stringify(Object.entries(theirPaths).sort()) !== JSON.stringify(Object.entries(rec.paths).sort());
      // A version GitHub's change made is no change of Bikeshed's: only one somebody made in Bikeshed counts.
      let ownVersion = false;
      for (let n = numberOf(rec.version) + 1; n <= numberOf(d.currentVersion); n++) if (versionAt(w, id, n)?.publishedBy?.channel !== "github") ownVersion = true;
      // Where Bikeshed has it differs from its record by Bikeshed's own move only: one Bikeshed made, a move or a listing, since
      // its record last changed. Any other difference is a pass following GitHub before the record caught up, its move of the
      // document or of a folder it is in, renamed, moved or both, at once or one after another, all of it or part of the way
      // (rulings R88, R93): that is GitHub's place, never a change on both sides.
      const movedHere = (M.movedAt.get(id) ?? 0) >= (M.recAt.get(id) ?? 0);
      const l = place.layout;
      const bikeshedChanged = ownVersion || d.draft != null || (l !== undefined && l !== rec.path && movedHere);
      if (!githubChanged) return "GitHub hasn't changed it since its record";
      if (!bikeshedChanged) return "Bikeshed hasn't changed it since its record";
      const ours = sentFiles(w, id, w.store.get(`docs/${id}/versions/${d.currentVersion}`));
      const theirs = e ? Object.fromEntries(e.all.map((p) => [e.dir ? p.slice(e.loc.length + 1) : "index.md", files[p]])) : null;
      const same = theirs !== null && JSON.stringify(Object.entries(ours).sort()) === JSON.stringify(Object.entries(theirs).sort());
      if (same && e.loc === place.layout && d.draft == null) return "the two sides already agree";
      return null;
    }
    case "page-gone-on-github": {
      if (!M.dirDocs.has(id) || !rec) return "it is no directory document with a record";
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
      return clash ? null : "nothing but its own files stands where it goes";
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
      if (base?.publishedBy?.channel !== "github" && !(page && blobs.has(gitSha(page)))) out.push(`${id} v${n} from GitHub replaced v${n - 1}, which GitHub never had`);
      if (b.draft && a.draft) out.push(`${id} v${n} from GitHub came in over a draft`);
      if (b.trashed) out.push(`${id} v${n} from GitHub came in while it was in the Trash`);
    }
    // Nothing went to the Trash in a pass that GitHub still had, nor out of the folder somebody listed it in.
    if (pass && !b.trashed && a.trashed && stillOnGithub(before, id)) out.push(`${id} went to the Trash while GitHub still had ${before.gh.get(id).all.join(", ")}`);
    if (pass && b.place?.placed && !a.listers.includes(b.place.by) && stillOnGithub(before, id)) out.push(`${id} was taken out of ${b.place.folderId} while GitHub still had ${before.gh.get(id).all.join(", ")}`);
    // In the Trash, a file GitHub changed since its record, one it records holding other bytes, is a conflict and never a
    // departure: that file and the record stay (ruling R69). A file GitHub added beside them is no change of what was agreed.
    const rb = before.records.get(id);
    const gbt = before.gh.get(id);
    const changedFiles = rb && gbt ? Object.entries(rb.paths).filter(([p, sha]) => gbt.shas[p] !== undefined && gbt.shas[p] !== sha).map(([p]) => p) : [];
    if (pass && b.trashed && a.trashed && changedFiles.length > 0) {
      const kept = after.gh.get(id);
      if (!changedFiles.every((p) => kept?.shas[p] === gbt.shas[p])) out.push(`${id} is in the Trash and GitHub had changed ${changedFiles.join(", ")}, yet that went`);
      if (!after.records.get(id)) out.push(`${id} is in the Trash and GitHub had changed ${changedFiles.join(", ")}, yet its record went`);
    }
    // And a copy GitHub moved from where its record places it, elsewhere now and nowhere there, is a change as surely (ruling R72).
    if (pass && b.trashed && a.trashed && rb && gbt && gbt.places.size > 0 && !gbt.places.has(rb.path)) {
      if (!after.records.get(id)) out.push(`${id} is in the Trash and GitHub had moved it to ${[...gbt.places].join(", ")}, yet its record went`);
      if (!(after.gh.get(id)?.places.size > 0)) out.push(`${id} is in the Trash and GitHub had moved it to ${[...gbt.places].join(", ")}, yet that went`);
    }
    // Bikeshed moves a document's files on GitHub only where Bikeshed had moved it.
    const gb = before.gh.get(id);
    const ga = after.gh.get(id);
    // A move its owner made while the step's pass ran is Bikeshed's: the pass may send it where Bikeshed has it now.
    const ownMove = s.k === "race-move" && s.id === id && s.outcome === "raced" && a.place?.layout === ga?.loc;
    if (pass && gb && ga && gb.loc !== ga.loc && b.place?.layout === gb.loc && !ownMove) out.push(`${id} moved on GitHub from ${gb.loc} to ${ga.loc}, though Bikeshed had it at ${gb.loc}`);
    // Nor does it write a document to GitHub where GitHub already has it somewhere else.
    if (pass && ga && ga.places.size > 1 && (gb?.places.size ?? 0) < ga.places.size) out.push(`${id} is on GitHub twice now, at ${[...ga.places].join(" and ")}`);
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
  // A move its owner made while the pass ran stands: nothing GitHub did moves it back or elsewhere in that pass (ruling R87).
  if (s.k === "race-move" && s.outcome === "raced" && w.doc(s.id)?.folderId !== s.folder) out.push(`${s.id} was moved to ${s.folder} during the pass, yet the pass left it in ${w.doc(s.id)?.folderId}`);
  if (pass) {
    for (const [id, a] of after.folders) {
      const b = before.folders.get(id);
      if (!b || b.trashed || !a.trashed || !b.place) continue;
      if (before.paths.some((p) => p.startsWith(`${b.place.dir}/`))) out.push(`folder ${id} went to the Trash while GitHub still had ${b.place.dir}`);
    }
  }
  // No two documents claim one path, on their records or as synced.
  const claims = new Map();
  for (const [id, rec] of after.records) {
    for (const p of new Set([rec.path, ...Object.keys(rec.paths ?? {})].filter((x) => typeof x === "string" && x !== ""))) {
      for (const [q, other] of claims) {
        if (other === id) continue;
        if (keyOf(p) === keyOf(q) || keyOf(p).startsWith(`${keyOf(q)}/`) || keyOf(q).startsWith(`${keyOf(p)}/`)) out.push(`${id} and ${other} both claim ${p} and ${q}`);
      }
      claims.set(p, id);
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
        for (const [id, a] of after.docs) {
          const b = before.docs.get(id);
          const elsewhere = before.records.get(id)?.root;
          const theirs = elsewhere !== undefined && elsewhere !== r && after.mappings[elsewhere]?.state === "connected";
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
          return b && !b.trashed && b.place?.root === r && (a.trashed || a.place?.root !== r) && !(s.k === "race-move" && s.id === id && !a.trashed);
        })
        .map(([id]) => id);
      const live = Math.max(liveWithRecord(before, r), liveWithRecord(after, r) + gone.length);
      if (gone.length >= 2 && lib.inbound().trips(gone.length, live)) {
        const answer = M.answers.get(r);
        if (!answer || answer.tree !== before.trees[r] || gone.length > answer.count) out.push(`${gone.join(", ")} went to the Trash at once with no answer about ${r} as GitHub had it`);
      }
      if (after.mappings[r].state === "paused" && after.mappings[r].reason === "deletes" && !(before.mappings[r].state === "paused" && before.mappings[r].reason === "deletes")) M.tripTree.set(r, before.trees[r]);
    }
  }
  return out;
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
    if (state === "synced") {
      const v = w.store.get(`docs/${id}/versions/${doc.currentVersion}`);
      const want = sentFiles(w, id, v);
      const p = String(doc.sync.path);
      // A listed document syncs at its listing's path, through that listing.
      if (d.place.placed && (p !== d.place.layout || doc.sync.via !== d.place.folderId)) out.push(`${id} is synced at ${p} through ${doc.sync.via}, but its listing is at ${d.place.layout} in ${d.place.folderId}`);
      const have = files[p] !== undefined ? { [v.sourceEntry ?? "index.md"]: files[p] } : Object.fromEntries(Object.entries(files).filter(([f]) => f.startsWith(`${p}/`)).map(([f, t]) => [f.slice(p.length + 1), t]));
      if (JSON.stringify(Object.entries(want).sort()) !== JSON.stringify(Object.entries(have).sort())) out.push(`${id} is synced at ${p} but the two sides differ: Bikeshed ${JSON.stringify(want)}, GitHub ${JSON.stringify(have)}`);
    } else if (state === "held") {
      const why = holdStands(w, M, L, id, doc.sync.reason);
      if (why) out.push(`${id} is held ${doc.sync.reason}, but ${why}`);
    } else {
      out.push(`${id} ends ${state ?? "with no status"} ${doc.sync?.reason ?? ""}`);
    }
  }
  for (const [id, d] of L.docs) {
    // No document is on GitHub twice.
    const e = L.gh.get(id);
    if (e && e.places.size > 1) out.push(`${id} is on GitHub twice, at ${[...e.places].join(" and ")}`);
    // One with nowhere to sync from is not on GitHub, whatever GitHub did to it, its history keeping any edit (ruling R64).
    if (!d.trashed && !d.place && e && e.places.size > 0) out.push(`${id} has nowhere to sync from, yet GitHub has it at ${e.all.join(", ")}${L.records.get(id) ? "" : ", with no record"}`);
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
  const { w, M } = await startWorld();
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
    remember(w, M, s);
    const broken = checkStep(w, M, s, before, look(w, M));
    if (broken.length > 0) return fail(`after step ${i + 1} (${s.k}): ${broken.join("; ")}`);
  }
  // Each standing pause answered, a deletes one as a seeded choice, then passes until one changes nothing.
  const choose = prng(seed ^ 0x5bd1e995);
  let answered = 0;
  for (let round = 0; ; round++) {
    for (const r of Object.keys(ROOTS)) {
      const m = w.mapping(r);
      if (m?.state !== "paused") continue;
      if (round >= 3) return fail(`${r} is still paused ${m.reason} after ${round} rounds of answers`);
      const op = m.reason === "deletes" && choose() < 0.5 ? "applyDeletes" : "putBack";
      const s = { k: "op", op, root: r, final: true };
      steps.push(s);
      const before = look(w, M);
      s.outcome = await exec(w, M, s);
      answered++;
      const broken = checkStep(w, M, s, before, look(w, M));
      if (broken.length > 0) return fail(`answering ${r}: ${broken.join("; ")}`);
    }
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
      const broken = checkStep(w, M, s, before, look(w, M));
      if (broken.length > 0) return fail(`in a final pass: ${broken.join("; ")}`);
      quiet = snapshot(w) === was && w.head().sha === head && gitWrites(w) === writes;
    }
    if (!quiet) return fail("ten passes in a row each changed something");
    if (Object.keys(ROOTS).every((r) => w.mapping(r)?.state !== "paused")) break;
  }
  const end = checkEnd(w, M);
  if (end.length > 0) return fail(`at the end: ${end.join("; ")}`);
  // A final pass, as any kick would run it once a check is due, writes nothing to either side.
  const was = snapshot(w);
  const head = w.head().sha;
  w.gh.requests.length = 0;
  w.clock += 2 * MIN;
  try {
    await w.pass({ kick: { source: "webhook", ref: "101", type: "push" } });
  } catch (error) {
    return fail(`the last pass threw: ${error?.stack ?? error}`);
  }
  if (gitWrites(w) > 0 || w.head().sha !== head) return fail("a final pass wrote to GitHub");
  if (snapshot(w) !== was) return fail("a final pass wrote to Bikeshed");
  return { seed, steps, answered };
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

test("200 seeded interleavings converge, and nothing is overwritten", async () => {
  const failures = [];
  for (let i = 0; i < SEEDS; i++) {
    const r = await runQuietly(FIRST_SEED + i);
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

test("the seeds draw distinct step lists, at least 190 of 200, so the fuzz never runs a few lists many times", async () => {
  // Run on its own, it draws every seed's list itself.
  let lists = results;
  if (lists.length !== SEEDS) {
    lists = [];
    for (let i = 0; i < SEEDS; i++) lists.push(await runQuietly(FIRST_SEED + i));
  }
  // What each seed drew, and nothing of how it went: a step's outcome, and the answers given after the steps, are left out.
  const distinct = new Set(lists.map((r) => JSON.stringify(r.steps.filter((s) => !s.final).map(({ outcome, ...s }) => s)))).size;
  assert.ok(distinct >= 190, `${distinct} distinct step lists of ${SEEDS}`);
});

/** The steps added for a review's findings, each of which must actually run, done, in enough seeds to mean something. */
const FINAL_REVIEW_STEPS = ["gh-cross", "gh-move-rename", "gh-dir-rename moved", "race-move raced", "gh-move-listing"];
/** A pass dying right after a write to one item must actually die in enough seeds for the steps above to meet it. */
const CRASH_ON = "crash-on";

test("each step a review added runs in at least 10 seeds", async (t) => {
  let lists = results;
  if (lists.length !== SEEDS) {
    lists = [];
    for (let i = 0; i < SEEDS; i++) lists.push(await runQuietly(FIRST_SEED + i));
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
