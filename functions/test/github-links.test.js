// SPDX-License-Identifier: Apache-2.0
// A link between synced pages opens the other page in Bikeshed, for a reader who can open it, and goes to GitHub otherwise (SPEC §27).

const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { Timestamp } = require("firebase-admin/firestore");
const { fakeFirestore, withFakeAdmin, invoke } = require("./fakes.js");
const http = require("../lib/index.js");
const { resolveHrefs, linkTargets, LINKS_PER_REQUEST, HREF_MAX } = require("../lib/lib/github/links.js");

const ENV = {
  BIKESHED_GITHUB_SYNC: "everyone",
  BIKESHED_GITHUB_APP_ID: "1",
  BIKESHED_GITHUB_CLIENT_ID: "Iv1.client",
  BIKESHED_GITHUB_APP_SLUG: "bikeshed-test",
  GITHUB_WEBHOOK_SECRET: "hook",
  GITHUB_APP_PRIVATE_KEY: "key",
  GITHUB_CLIENT_SECRET: "client-secret",
};
const KEYS = [...Object.keys(ENV), "FUNCTIONS_EMULATOR", "BIKESHED_GITHUB_WEB_BASE", "BIKESHED_SUPERADMINS"];
const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
beforeEach(() => {
  Object.assign(process.env, ENV);
  delete process.env.FUNCTIONS_EMULATOR;
  delete process.env.BIKESHED_GITHUB_WEB_BASE;
  delete process.env.BIKESHED_SUPERADMINS;
});
afterEach(() => {
  for (const [k, v] of Object.entries(saved)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
});

const ANA = { uid: "u-ana", email: "ana@example.com", email_verified: true };
const BEN = { uid: "u-ben", email: "ben@example.com", email_verified: true };
const idTokens = { "ana-id": ANA, "ben-id": BEN };

const at = Timestamp.fromMillis(1);
const grants = { viewers: [], suggesters: [], editors: [], approvers: [] };
const owned = (who, also = []) => {
  const all = [`${who}@example.com`, ...also];
  return { ownerUid: `u-${who}`, ownerEmail: `${who}@example.com`, ...grants, members: all, suggesterMembers: [`${who}@example.com`], editorMembers: [`${who}@example.com`], approverMembers: [`${who}@example.com`] };
};

const CONN = "c".repeat(64);
const OTHER = "o".repeat(64);
const MARK = { root: "handbook", conn: CONN };
const doc = (id, extra = {}, who = "ana") => ({ ...owned(who), docId: id, title: `Title of ${id}`, folderId: "handbook", visibility: "private", currentVersion: "v1", sync: MARK, ...extra });
const item = (path, paths) => ({ root: "handbook", path, paths: Object.fromEntries(paths.map((p) => [p, p.split("/").pop()])), version: "v1" });

/**
 * One connection on acme/handbook's main branch, mapped at `docs`:
 *   docs/handbook/README.md   readme, Ana's, at "team-readme"
 *   docs/policies/travel.md   travel, Ana's, at "travel-policy"
 *   docs/policies/secret.md   secret, Ben's alone
 *   docs/policies/old.md      binned, Ana's, in the Trash
 *   docs/policies/moved.md    strayed, Ana's, now another connection's
 *   docs/guide/               guide, a directory document, at its id
 */
function seed(extra = {}) {
  return {
    [`githubConnections/${CONN}`]: { repoId: 201, repoFullName: "acme/handbook", branch: "main", installationId: 8, state: "active", createdAt: at, claimsVersion: 1 },
    "folders/handbook": { folderId: "handbook", name: "Handbook", ...owned("ana"), parentId: null, ancestors: [], depth: 0, reach: [], createdAt: at, updatedAt: at, sync: { ...MARK, isRoot: true, repo: "acme/handbook", branch: "main", path: "docs" } },
    "docs/readme": doc("readme", { address: "team-readme" }),
    "docs/travel": doc("travel", { address: "travel-policy" }),
    "docs/secret": doc("secret", { address: "secret-plans", title: "Secret plans" }, "ben"),
    "docs/binned": doc("binned", { address: "old-policy", trashed: { at, by: "u-ana" } }),
    "docs/strayed": doc("strayed", { address: "strayed-policy", sync: { root: "elsewhere", conn: OTHER } }),
    "docs/guide": doc("guide"),
    "docs/plain": doc("plain", { sync: undefined }),
    [`githubConnections/${CONN}/items/readme`]: item("docs/handbook/README.md", ["docs/handbook/README.md"]),
    [`githubConnections/${CONN}/items/travel`]: item("docs/policies/travel.md", ["docs/policies/travel.md"]),
    [`githubConnections/${CONN}/items/secret`]: item("docs/policies/secret.md", ["docs/policies/secret.md"]),
    [`githubConnections/${CONN}/items/binned`]: item("docs/policies/old.md", ["docs/policies/old.md"]),
    [`githubConnections/${CONN}/items/strayed`]: item("docs/policies/moved.md", ["docs/policies/moved.md"]),
    [`githubConnections/${CONN}/items/guide`]: item("docs/guide", ["docs/guide/index.md", "docs/guide/sub/page.md", "docs/guide/AGENTS.md"]),
    ...extra,
  };
}

function world(extra = {}) {
  const { db, store } = fakeFirestore(seed(extra));
  const op = (body, { as = "ana-id" } = {}) =>
    withFakeAdmin({ db, idTokens }, () =>
      invoke(http.github, {
        method: "POST",
        path: "/github",
        body,
        headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", authorization: `Bearer ${as}` },
      }),
    );
  return { db, store, op, links: (docId, hrefs, { entry = "index.html", as } = {}) => op({ op: "links", docId, entry, hrefs }, { as }) };
}

const BLOB = "https://github.com/acme/handbook/blob/main";

// --- What a relative link names, worked out without a read ------------------------------------------------------------------------

test("resolveHrefs: a one-file page's links are relative to its file's directory, and each part is decoded as a browser would", () => {
  const page = { path: "docs/handbook/README.md", directory: false, entry: "index.html" };
  const got = resolveHrefs(page, ["../policies/travel.md#costs", "./travel.md", "travel.md", "sub/../x.md", "my%20file.md", "%2e%2e/up.md", "../policies/", "README.md#top"]);
  assert.deepEqual(Object.fromEntries(got), {
    "../policies/travel.md#costs": { repoPath: "docs/policies/travel.md", fragment: "#costs" },
    "./travel.md": { repoPath: "docs/handbook/travel.md", fragment: "" },
    "travel.md": { repoPath: "docs/handbook/travel.md", fragment: "" },
    "sub/../x.md": { repoPath: "docs/handbook/x.md", fragment: "" },
    "my%20file.md": { repoPath: "docs/handbook/my file.md", fragment: "" },
    "%2e%2e/up.md": { repoPath: "docs/up.md", fragment: "" },
    "../policies/": { repoPath: "docs/policies", fragment: "" },
    "README.md#top": { repoPath: "docs/handbook/README.md", fragment: "#top" },
  });
});

test("resolveHrefs: a directory document's page resolves from its own place inside it, and its own files are its own", () => {
  const page = { path: "docs/guide", directory: true, entry: "sub/page.html" };
  const got = resolveHrefs(page, ["../../policies/travel.md", "../index.md", "./other.md", "../../guide", "../../guide/x.md", "../../guidebook.md"]);
  assert.deepEqual(Object.fromEntries(got), {
    "../../policies/travel.md": { repoPath: "docs/policies/travel.md", fragment: "" },
    "../../guidebook.md": { repoPath: "docs/guidebook.md", fragment: "" },
  });
});

test("resolveHrefs: absolute links, fragments alone, queries, links that leave the repository and malformed paths are left out", () => {
  const page = { path: "docs/handbook/README.md", directory: false, entry: "index.html" };
  const hrefs = [
    "#costs", "", "   ", "https://example.com/x.md", "HTTP://example.com", "//example.com/x.md", "/docs/x.md", "\\\\example.com\\x", "a\\b.md",
    "mailto:ana@example.com", "javascript:alert(1)", " java\nscript:alert(1)", "\tjavascript:alert(1)", "data:text/html,x",
    "../../../x.md", "../../../../etc/passwd", "x.md?plain=1", "?q", "a//b.md", "%zz.md", "a%2Fb.md", "a%00.md", "../..", "../../..",
  ];
  assert.deepEqual(Object.fromEntries(resolveHrefs(page, hrefs)), {});
});

test("resolveHrefs: a fragment keeps its words, and what a URL can't hold raw is escaped", () => {
  const page = { path: "docs/a.md", directory: false, entry: "index.html" };
  const got = resolveHrefs(page, ["b.md#Café crème", "b.md#a\"<b>`", "b.md#"]);
  assert.deepEqual(Object.fromEntries(got), {
    "b.md#Café crème": { repoPath: "docs/b.md", fragment: "#Café%20crème" },
    'b.md#a"<b>`': { repoPath: "docs/b.md", fragment: "#a%22%3Cb%3E%60" },
    "b.md#": { repoPath: "docs/b.md", fragment: "" },
  });
});

test("resolveHrefs: a one-file document's page links from its file's directory wherever its version keeps the page", () => {
  // A page that came from GitHub loose keeps its page at its path from the directory it shares with the map it shows.
  const got = resolveHrefs({ path: "docs/policies/travel.md", directory: false, entry: "policies/travel.html" }, ["../img/map.png", "README.md", "../handbook/README.md#top"]);
  assert.deepEqual(Object.fromEntries(got), {
    "../img/map.png": { repoPath: "docs/img/map.png", fragment: "" },
    "README.md": { repoPath: "docs/policies/README.md", fragment: "" },
    "../handbook/README.md#top": { repoPath: "docs/handbook/README.md", fragment: "#top" },
  });
});

test("resolveHrefs: the files a one-file document's record holds beside its page are its own, and its page is not", () => {
  // A page that came from GitHub loose writes the map it shows, and holds a copy of a picture another page writes: both are in its
  // own version, so a link to either stays as the author wrote it. A link to its own page, with a fragment, still resolves.
  const page = { path: "docs/policies/travel.md", directory: false, entry: "policies/travel.html", own: ["docs/img/map.png", "docs/img/shared.png"] };
  const got = resolveHrefs(page, ["../img/map.png", "./../img/shared.png", "../img/other.png", "travel.md#top"]);
  assert.deepEqual(Object.fromEntries(got), {
    "../img/other.png": { repoPath: "docs/img/other.png", fragment: "" },
    "travel.md#top": { repoPath: "docs/policies/travel.md", fragment: "#top" },
  });
});

// --- The op -------------------------------------------------------------------------------------------------------------------------

test("a loose page's links to the files its own version holds stay as written, so a reader gets Bikeshed's copy, never GitHub's", async () => {
  // Its record writes its page and the map it shows, and keeps a copy of a picture another page writes (lib/github/shown.ts).
  const loose = { ...item("docs/policies/travel.md", ["docs/policies/travel.md", "docs/img/map.png"]), shown: { base: "docs", copies: { "docs/img/shared.png": "a".repeat(40) } } };
  const w = world({ [`githubConnections/${CONN}/items/travel`]: loose });
  const r = await w.links("travel", ["../img/map.png", "../img/shared.png", "../img/other.png", "travel.md#costs", "../handbook/README.md"], { entry: "policies/travel.html" });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.links, {
    "../img/other.png": `${BLOB}/docs/img/other.png`,
    "travel.md#costs": "/d/travel-policy#costs",
    "../handbook/README.md": "/d/team-readme",
  });
});

/** A version stored once per document, as a publish writes it, holding `files` beside its page `entry` and its Markdown `source`. */
const storedVersion = (entry, source, files) => ({
  entry, sourceEntry: source, format: "markdown", layout: "blobs",
  files, hashes: files.map((f) => createHash("sha256").update(f).digest("hex")), sizes: files.map(() => 1),
});

test("a link to a picture the current version holds but its record doesn't yet is left alone", async () => {
  // A loose page whose current version shows a picture no pass has sent yet, and a film too large for GitHub, which never goes.
  const loose = { ...item("docs/policies/travel.md", ["docs/policies/travel.md", "docs/img/map.png"]), shown: { base: "docs", copies: {} } };
  const w = world({
    [`githubConnections/${CONN}/items/travel`]: loose,
    "docs/travel/versions/v1": storedVersion("policies/travel.html", "policies/travel.md", ["policies/travel.md", "policies/travel.html", "img/map.png", "img/new.png", "img/film.mp4"]),
  });
  const r = await w.links("travel", ["../img/new.png", "../img/film.mp4#t=3", "../img/map.png", "../img/other.png", "travel.md#costs", "../handbook/README.md"], { entry: "policies/travel.html" });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.links, {
    "../img/other.png": `${BLOB}/docs/img/other.png`,
    "travel.md#costs": "/d/travel-policy#costs",
    "../handbook/README.md": "/d/team-readme",
  });
  // A one-file page made here, whose current version adds a picture beside it before a pass lays it out as a directory: the picture
  // is its own too, read from the page's own directory, while a link by the page's own name, or to a sibling, still resolves.
  const one = world({
    "docs/readme/versions/v1": storedVersion("index.html", "index.md", ["index.md", "index.html", "img/x.png"]),
    [`githubConnections/${CONN}/items/sibling`]: item("docs/handbook/index.md", ["docs/handbook/index.md"]),
    "docs/sibling": doc("sibling", { address: "handbook-index" }),
  });
  const got = await one.links("readme", ["img/x.png", "./img/y.png", "README.md#top", "index.md"]);
  assert.deepEqual(got.body.links, {
    "./img/y.png": `${BLOB}/docs/handbook/img/y.png`,
    "README.md#top": "/d/team-readme#top",
    "index.md": "/d/handbook-index",
  });
});

/** The op as the endpoint calls it, for Ana, with `bucket` standing in for Storage. */
const anasLinks = (w, docId, hrefs, { entry = "index.html", bucket }) =>
  withFakeAdmin({ db: w.db, idTokens }, () =>
    linkTargets({ db: w.db, caller: { uid: ANA.uid, emailLower: ANA.email, channel: "web" }, actor: { uid: ANA.uid, email: ANA.email, channel: "web" } }, docId, entry, hrefs, () => bucket));

test("a version stored before its files were stored once is listed through the bucket it is given, and a link to one of its files is left alone", async () => {
  // A loose page whose current version keeps its files under a prefix of its own, one of them a picture no record names yet.
  const loose = { ...item("docs/policies/travel.md", ["docs/policies/travel.md"]), shown: { base: "docs", copies: {} } };
  const w = world({
    [`githubConnections/${CONN}/items/travel`]: loose,
    "docs/travel/versions/v1": { entry: "policies/travel.html", sourceEntry: "policies/travel.md", format: "markdown" },
  });
  const asked = [];
  const bucket = {
    getFiles: async (q) => {
      asked.push(q.prefix);
      return [["policies/travel.md", "policies/travel.html", "img/new.png"].map((rel) => ({ name: `${q.prefix}${rel}`, metadata: { size: 1 } }))];
    },
  };
  const got = await anasLinks(w, "travel", ["../img/new.png", "../img/other.png", "travel.md#costs"], { entry: "policies/travel.html", bucket });
  assert.deepEqual(asked, ["docs/travel/v1/"], "the version's own prefix, listed once");
  assert.deepEqual(got, { "../img/other.png": `${BLOB}/docs/img/other.png`, "travel.md#costs": "/d/travel-policy#costs" });
});

test("a listing Storage refuses leaves out the version's files and still answers, the record's files left alone as ever", async () => {
  const loose = { ...item("docs/policies/travel.md", ["docs/policies/travel.md", "docs/img/map.png"]), shown: { base: "docs", copies: {} } };
  const w = world({
    [`githubConnections/${CONN}/items/travel`]: loose,
    "docs/travel/versions/v1": { entry: "policies/travel.html", sourceEntry: "policies/travel.md", format: "markdown" },
  });
  const bucket = { getFiles: async () => { throw Object.assign(new Error("Storage is down"), { code: 503 }); } };
  const warned = [];
  const warn = console.warn;
  console.warn = (line) => warned.push(String(line));
  let got;
  try {
    got = await anasLinks(w, "travel", ["../img/map.png", "../img/new.png", "travel.md#costs"], { entry: "policies/travel.html", bucket });
  } finally {
    console.warn = warn;
  }
  // The picture the record names stays Bikeshed's; the one only the version holds can't be known, so it goes to GitHub as before.
  assert.deepEqual(got, { "../img/new.png": `${BLOB}/docs/img/new.png`, "travel.md#costs": "/d/travel-policy#costs" });
  assert.deepEqual(warned, ["[github] links: the current version's files can't be listed, travel"]);
});

test("a relative link to a synced document the caller can read gives /d/<address>#costs", async () => {
  const w = world();
  const r = await w.links("readme", ["../policies/travel.md#costs", "../policies/travel.md", "README.md#top"]);
  assert.equal(r.status, 200);
  assert.equal(r.headers["cache-control"], "private, no-store");
  assert.deepEqual(r.body, {
    links: {
      "../policies/travel.md#costs": "/d/travel-policy#costs",
      "../policies/travel.md": "/d/travel-policy",
      "README.md#top": "/d/team-readme#top",
    },
  });
  // A reader by a share, not the owner: the same.
  const shared = world({ "docs/travel": doc("travel", { address: "travel-policy", ...owned("ana", ["ben@example.com"]) }), "docs/readme": doc("readme", { address: "team-readme", ...owned("ana", ["ben@example.com"]) }) });
  assert.deepEqual((await shared.links("readme", ["../policies/travel.md#costs"], { as: "ben-id" })).body.links, { "../policies/travel.md#costs": "/d/travel-policy#costs" });
});

test("one the caller can't read gives the GitHub blob link and nothing of the document", async () => {
  const w = world();
  const r = await w.links("readme", ["../policies/secret.md#plans", "../policies/old.md", "../policies/moved.md", "../policies/none.md#plans", "../elsewhere/x.md"]);
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.links, {
    "../policies/secret.md#plans": `${BLOB}/docs/policies/secret.md#plans`,
    // In the Trash: its owner could open it, but it is no page to follow.
    "../policies/old.md": `${BLOB}/docs/policies/old.md`,
    // Another connection's now, whatever its old record says.
    "../policies/moved.md": `${BLOB}/docs/policies/moved.md`,
    // Nothing at all there: the same answer, so an unreadable document reads as none.
    "../policies/none.md#plans": `${BLOB}/docs/policies/none.md#plans`,
    "../elsewhere/x.md": `${BLOB}/docs/elsewhere/x.md`,
  });
  const said = JSON.stringify(r.body);
  for (const word of ["secret-plans", "Secret plans", "old-policy", "strayed-policy", "Title of", "/d/"]) assert.ok(!said.includes(word), word);

  // Every segment encoded, the branch's slashes kept.
  const branched = world({ [`githubConnections/${CONN}`]: { repoFullName: "acme/handbook", branch: "release/1.0", state: "active" } });
  assert.deepEqual((await branched.links("readme", ["../my%20notes/a%23b.md#x"])).body.links, {
    "../my%20notes/a%23b.md#x": "https://github.com/acme/handbook/blob/release/1.0/docs/my%20notes/a%23b.md#x",
  });
});

test("a reader who can't see the mapping's folder, which names the repository, gets their documents and no GitHub link", async () => {
  const w = world({
    "docs/readme": doc("readme", { address: "team-readme", ...owned("ana", ["ben@example.com"]) }),
    "docs/travel": doc("travel", { address: "travel-policy", ...owned("ana", ["ben@example.com"]) }),
  });
  const r = await w.links("readme", ["../policies/travel.md", "../policies/secret.md", "../policies/old.md", "../elsewhere/x.md"], { as: "ben-id" });
  // Shared with him, and his own; Ana's binned one and a path with nothing there are left as written.
  assert.deepEqual(r.body.links, { "../policies/travel.md": "/d/travel-policy", "../policies/secret.md": "/d/secret-plans" });
  assert.ok(!JSON.stringify(r.body).includes("acme"));
});

test("a link to a public or unlisted document follows the caller's own access to it", async () => {
  const w = world({
    "docs/readme": doc("readme", { address: "team-readme", ...owned("ana", ["ben@example.com"]) }),
    "folders/handbook": { folderId: "handbook", name: "Handbook", ...owned("ana", ["ben@example.com"]), parentId: null, ancestors: [], depth: 0, reach: [], createdAt: at, updatedAt: at, sync: { ...MARK, isRoot: true } },
    "docs/travel": doc("travel", { address: "travel-policy", visibility: "public" }),
    "docs/secret": doc("secret", { visibility: "unlisted", linkToken: "k".repeat(22) }),
    "docs/binned": doc("binned", { visibility: "unlisted", linkToken: "g".repeat(22) }),
    "docs/binned/linkGrants/u-ben": { uid: "u-ben", token: "g".repeat(22) },
  });
  const r = await w.links("readme", ["../policies/travel.md", "../policies/secret.md", "../policies/old.md"], { as: "ben-id" });
  assert.deepEqual(r.body.links, {
    "../policies/travel.md": "/d/travel-policy",
    "../policies/secret.md": `${BLOB}/docs/policies/secret.md`,
    // Ben once opened it with its key, and his grant still names its token.
    "../policies/old.md": "/d/binned",
  });
});

test("a link inside the document's own directory, an absolute link, one leaving the repository and a pure #fragment are left out", async () => {
  const w = world();
  const hrefs = ["./sub/page.md", "AGENTS.md", "#intro", "https://example.com/x.md", "/docs/policies/travel.md", "javascript:alert(1)", "../../../x.md", "../policies/travel.md"];
  const r = await w.links("guide", hrefs);
  assert.deepEqual(r.body.links, { "../policies/travel.md": "/d/travel-policy" });
  const deeper = await w.links("guide", ["../index.md", "../../policies/travel.md#costs"], { entry: "sub/page.html" });
  assert.deepEqual(deeper.body.links, { "../../policies/travel.md#costs": "/d/travel-policy#costs" });
});

test("a link into a directory document goes to that document", async () => {
  const w = world();
  const r = await w.links("readme", ["../guide/sub/page.md#intro", "../guide", "../guide/", "../guide/missing.md"]);
  assert.deepEqual(r.body.links, {
    "../guide/sub/page.md#intro": "/d/guide#intro",
    "../guide": "/d/guide",
    "../guide/": "/d/guide",
    "../guide/missing.md": "/d/guide",
  });
  // A file's record is never a directory the link goes into.
  const r2 = await w.links("readme", ["../policies/travel.md/x.md"]);
  assert.deepEqual(r2.body.links, { "../policies/travel.md/x.md": `${BLOB}/docs/policies/travel.md/x.md` });
});

test("a record the caller can't open inside a readable directory document changes nothing: the link still goes to that document", async () => {
  const hrefs = ["../guide/x.md#a", "../guide/y.md", "../guide/z.md"];
  const without = world();
  const w = world({
    // Ben's private document, and Ana's binned one, each with a record inside guide's directory.
    "docs/hidden": doc("hidden", { address: "hidden-notes", title: "Hidden notes" }, "ben"),
    [`githubConnections/${CONN}/items/hidden`]: item("docs/guide/x.md", ["docs/guide/x.md"]),
    [`githubConnections/${CONN}/items/binned`]: item("docs/guide/y.md", ["docs/guide/y.md"]),
  });
  const r = await w.links("readme", hrefs);
  assert.deepEqual(r.body.links, { "../guide/x.md#a": "/d/guide#a", "../guide/y.md": "/d/guide", "../guide/z.md": "/d/guide" });
  // The same answer as where no such record is: nothing says one is there.
  assert.deepEqual(r.body, (await without.links("readme", hrefs)).body);
  assert.ok(!JSON.stringify(r.body).includes("hidden"));
});

test("an expired target goes to GitHub, even shared with the caller", async () => {
  const w = world({
    "docs/lapsed": doc("lapsed", { address: "lapsed-policy", expiresAt: Timestamp.fromMillis(1000), ...owned("ben", ["ana@example.com"]) }, "ben"),
    [`githubConnections/${CONN}/items/lapsed`]: item("docs/policies/lapsed.md", ["docs/policies/lapsed.md"]),
  });
  const r = await w.links("readme", ["../policies/lapsed.md"]);
  assert.deepEqual(r.body.links, { "../policies/lapsed.md": `${BLOB}/docs/policies/lapsed.md` });
});

test("a purged target goes to GitHub, whatever else its record still says", async () => {
  const w = world({
    // Marked purged while it still names its owner and its marker, as one part way through being deleted forever might.
    "docs/gone": doc("gone", { address: "gone-policy", purgedAt: at }),
    [`githubConnections/${CONN}/items/gone`]: item("docs/policies/gone.md", ["docs/policies/gone.md"]),
  });
  const r = await w.links("readme", ["../policies/gone.md"]);
  assert.deepEqual(r.body.links, { "../policies/gone.md": `${BLOB}/docs/policies/gone.md` });
});

test("an unpublished copy of a template goes to GitHub, even for its owner", async () => {
  const w = world({
    "docs/copy": doc("copy", { address: "copy-policy", unpublished: { at } }),
    [`githubConnections/${CONN}/items/copy`]: item("docs/policies/copy.md", ["docs/policies/copy.md"]),
  });
  const r = await w.links("readme", ["../policies/copy.md"]);
  assert.deepEqual(r.body.links, { "../policies/copy.md": `${BLOB}/docs/policies/copy.md` });
});

test("a path over 1,500 bytes is looked up nowhere, as Firestore can't index it, and the page's other links still resolve", async () => {
  const w = world();
  // 510 three-byte characters: 1,530 bytes as UTF-8, within the 2,048 characters an href may have.
  const long = "€".repeat(510);
  const hrefs = ["../policies/travel.md#costs", `../elsewhere/${long}.md`, `../guide/${long}.md`];
  const r = await w.links("readme", hrefs);
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.links, {
    "../policies/travel.md#costs": "/d/travel-policy#costs",
    // As an unsynced path: GitHub's file, for a reader of the mapping's folder.
    [`../elsewhere/${long}.md`]: `${BLOB}/docs/elsewhere/${encodeURIComponent(long)}.md`,
    // Its directory, short enough, is still looked up.
    [`../guide/${long}.md`]: "/d/guide",
  });
});

test("hrefs that hold the names of an object's own properties are answered as any other", async () => {
  const w = world();
  const r = await w.links("readme", ["__proto__", "constructor", "toString"]);
  assert.deepEqual(Object.entries(r.body.links), [
    ["__proto__", `${BLOB}/docs/handbook/__proto__`],
    ["constructor", `${BLOB}/docs/handbook/constructor`],
    ["toString", `${BLOB}/docs/handbook/toString`],
  ]);
});

test("over 200 hrefs is refused", async () => {
  assert.equal(LINKS_PER_REQUEST, 200);
  assert.equal(HREF_MAX, 2048);
  const w = world();
  const many = Array.from({ length: 200 }, (_, i) => `../p/${i}.md`.padEnd(2048, "x"));
  const ok = await w.links("readme", many);
  assert.equal(ok.status, 200);
  assert.equal(Object.keys(ok.body.links).length, 200);
  for (const [hrefs, why] of [
    [[...many, "../p/x.md"], "201 hrefs"],
    [["x".repeat(2049)], "an href of 2,049 characters"],
    ["../p/x.md", "a string, not a list"],
    [[7], "a number in the list"],
    [undefined, "no list"],
  ]) {
    const r = await w.links("readme", hrefs);
    assert.equal(r.status, 400, why);
  }
  for (const entry of ["", "/index.html", "../index.html", "a//b.html", "a\\b.html", 7]) {
    const r = await w.links("readme", ["x.md"], { entry });
    assert.equal(r.status, 400, String(entry));
  }
});

test("an unreadable or unsynced document is 404", async () => {
  const w = world({
    "docs/lapsed": doc("lapsed", { expiresAt: Timestamp.fromMillis(1000), ...owned("ana", ["ben@example.com"]) }),
    [`githubConnections/${CONN}/items/lapsed`]: item("docs/handbook/lapsed.md", ["docs/handbook/lapsed.md"]),
  });
  const cases = [
    ["readme", "ben-id", "Ana's private document, to Ben"],
    ["plain", "ana-id", "no marker"],
    ["missing", "ana-id", "no such document"],
    ["lapsed", "ben-id", "expired, to a reader"],
    ["", "ana-id", "no id"],
    ["a/b", "ana-id", "not an id"],
  ];
  for (const [docId, as, why] of cases) {
    const r = await w.links(docId, ["../policies/travel.md"], { as });
    assert.deepEqual([r.status, r.body], [404, undefined], why);
  }
  // A synced document with no record yet resolves nothing, and says nothing of why.
  const fresh = world({ "docs/fresh": doc("fresh") });
  assert.deepEqual((await fresh.links("fresh", ["../policies/travel.md"])).body, { links: {} });
});

test("the op is any reader's while sync is configured, and nobody's while it is off", async () => {
  process.env.BIKESHED_GITHUB_SYNC = "superadmins";
  const w = world();
  assert.equal((await w.links("readme", ["../policies/travel.md"])).status, 200, "reading is not connecting");
  process.env.BIKESHED_GITHUB_SYNC = "off";
  const off = await w.links("readme", ["../policies/travel.md"]);
  assert.deepEqual([off.status, off.body], [404, undefined]);
});

test("a GitHub link is only ever the server's http or https address", async () => {
  process.env.FUNCTIONS_EMULATOR = "true";
  process.env.BIKESHED_GITHUB_WEB_BASE = "http://127.0.0.1:9999/";
  const w = world();
  assert.deepEqual((await w.links("readme", ["../x.md"])).body.links, { "../x.md": "http://127.0.0.1:9999/acme/handbook/blob/main/docs/x.md" });
  for (const base of ["javascript:alert(1)", "data:text/html,x", "ftp://example.com"]) {
    process.env.BIKESHED_GITHUB_WEB_BASE = base;
    assert.deepEqual((await w.links("readme", ["../x.md", "../policies/travel.md"])).body.links, { "../policies/travel.md": "/d/travel-policy" }, base);
  }
});

test("a request writes nothing", async () => {
  const w = world();
  const before = JSON.stringify([...w.store.entries()]);
  await w.links("readme", ["../policies/travel.md", "../policies/secret.md"]);
  assert.equal(JSON.stringify([...w.store.entries()]), before);
});
