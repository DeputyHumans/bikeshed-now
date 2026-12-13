// SPDX-License-Identifier: Apache-2.0
// A48 A repository's new files coming home through the pages, end to end in a real browser against the stack's fake GitHub: a new folder made and previewed in the connect dialog, what comes in and what doesn't, the commit status, a push and a rename that follow, a Templates folder, and a loose page's picture sent back alone (SPEC §27).

/**
 * One case (needs `github-fake`: build the stack with --github-fake). The
 * stack's superadmin works through the real pages. The repository's tree is
 * the fake's first push (`seed`, its push delivered as GitHub signs one),
 * so every file has its bytes; each later change on GitHub is made through
 * the fake's control port, as a person's push makes one, and delivered the
 * same way. Every step that reads a record first waits until the
 * connection holds still (lib/github-case.mjs settled). The words asserted
 * are the product's, as app/src/workspace/sync.ts says them.
 *
 *   A48.1
 *     1. The repository's docs/ holds README.md; guide/index.md with
 *        guide/shot.png; site/index.html with about.html and style.css;
 *        notes/a.md and notes/b.md; policies/travel.md showing
 *        ../img/map.png; drafts/x.md, which the root's .bikeshedignore
 *        leaves out (`docs/drafts/`); report.pdf; and Plan.md beside
 *        plan.md. From a folder of the superadmin's, the connect dialog
 *        makes a new empty folder for docs (New folder in Documents),
 *        previews what it brings in, in its counts and words, and connects.
 *     2. What comes in: README.md and Plan.md; the bundle guide, showing
 *        its picture; the bundle site; the folder notes with two
 *        documents; travel.md, showing the map it brought; no drafts, and
 *        no report.pdf. plan.md waits, `taken-in-bikeshed`, naming Plan.md
 *        (ruling 4b-R26), and the manage view says so, in its words.
 *     3. Recent says "New from GitHub" on what came in, for its owner.
 *     4. The fake's status on the head is `failure`, "Bikeshed: 1 not
 *        synced", linking to the folder, and no commit followed the seed:
 *        the import wrote nothing back.
 *     5. GitHub pushes notes/c.md: it comes in, and the status on the new
 *        head stays `failure` while plan.md waits.
 *     6. GitHub renames plan.md to plan-old.md: it comes in, and the status
 *        turns `success`, "Synced with Bikeshed".
 *     7. A new Templates folder, made in the dialog, is connected to
 *        brand/templates/, which holds invoice/index.html with its
 *        AGENTS.md and a loose README.md: the template comes in, and the
 *        README is not synced, `not-a-template`, in its words.
 *     8. The owner replaces img/map.png in travel.md through MCP
 *        update_document: the fake gains one commit, which writes
 *        docs/img/map.png and nothing else.
 *
 * Negative controls (e2e/patches/controls-a48-*, each on a --github-fake
 * stack): `ignore-dropped` has a pass read no .bikeshedignore, so drafts/x.md
 * comes in and step 2 fails on "no drafts"; `bundle-as-folder` reads a
 * Markdown bundle's directory as a folder, so the preview counts guide as a
 * folder and its page as a document, and step 1 fails on "the preview
 * counts what the folder brings in"; `images-left` has a page that arrives
 * loose bring none of what it shows, so step 2 fails on "brought the map it
 * shows"; `twin-imported` never weighs a new unit against the names
 * Bikeshed holds, so once Plan.md is in, plan.md comes in beside it and step
 * 2 fails on "its twin plan.md never does"; `status-skipped` never tells
 * GitHub how a pass took the branch, so step 4 fails on "the commit status
 * on the seeded head". Five in all.
 *
 * When the stack does not answer: the case declares inconclusiveOnCaseTimeout
 * and inconclusiveOnRequestStall, so Hosting's cut-off ends it INCONCLUSIVE.
 * Assertions are never excused.
 */

import assert from "node:assert/strict";
import { after } from "node:test";
import { currentTarget, precondition, scenario } from "../../lib/test.mjs";
import { castSuperadmin, rand4, runTag } from "../../lib/accounts.mjs";
import { createFolder } from "../../lib/seed.mjs";
import { mintToken, revokeToken } from "../../lib/session.mjs";
import { closeAdmin, queryCollection, readDoc, readVersionObject } from "../../lib/admin.mjs";
import { eventually } from "../../lib/assert.mjs";
import { tinyPng } from "../../lib/thumbs.mjs";
import { commitsSince, connectionIdOf, gitBlobSha, githubFake, githubScenario, scenarioRepo } from "../../lib/github-fake.mjs";
import { CONNECT_ITEM, connectedLine, connectTitle, deliverPush, dialogOf, folderMenu, itemOn, MANAGE_ITEM, manageTitle, openFolder, person, RECONCILE_MS, settled as settledOn, UI_MS } from "../../lib/github-case.mjs";

const target = currentTarget();
after(() => (target ? closeAdmin(target) : undefined));

const SECOND = 1000;
/** A48.1: a sign-in, the seed, two round trips through the dialog, an import of seven documents, and five more passes on a loaded stack. */
const CASE_MS = 1800 * SECOND;
export const E2E_FILE_TIMEOUT_MS = 1800 * SECOND;
/** An import of seven units: a pass to mark the folder, then loops that bring them in, each a few GitHub reads and a publish. */
const IMPORT_MS = 2 * RECONCILE_MS;

// --- what the product says, quoted from its source ------------------------------

/** app/src/workspace/sync.ts previewLines and previewPageLine, for the counts below. */
const PREVIEW_LINES = [
  "Brings in 5 Markdown documents, 1 Markdown bundle, 1 HTML bundle and 2 folders from docs.",
  "1 page won't sync.",
  "2 other files come in only with a page that shows them.",
  "1 other file is left alone.",
  "docs/plan.md: A file on GitHub has the same name in another letter case or with another extension, and a folder in Bikeshed can't hold both.",
];
/** sync.ts pageWords: a twin once the other came in (ruling 4b-R26), and a page in a Templates folder. */
const takenFact = (other) => `${other} in Bikeshed already has this name, so this doesn't come in.`;
const TAKEN_FIX = "Rename it on GitHub.";
const NOT_A_TEMPLATE_FACT = "A Templates folder holds only templates, so this doesn't sync.";
const NOT_A_TEMPLATE_FIX = "Map its folder to a Documents folder, or add it to .bikeshedignore.";
/** app/src/components/WorkspaceList.tsx: Recent's mark on a document that arrived and was never read. */
const NEW_FROM_GITHUB = "New from GitHub";
/** functions/src/lib/github/status.ts: the context and the words of the commit status. */
const STATUS_CONTEXT = "bikeshed/sync";
const NOT_SYNCED_1 = "Bikeshed: 1 not synced";
const SYNCED = "Synced with Bikeshed";

// --- the repository ---------------------------------------------------------------

const md = (text) => Buffer.from(text, "utf8");
const html = (title, body, head = "") => Buffer.from(`<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>${title}</title>\n${head}</head>\n<body>\n${body}\n</body>\n</html>\n`, "utf8");
/** Two pictures, each a real PNG a page can draw. */
const SHOT = tinyPng({ width: 4, height: 3, rgb: [30, 120, 200] });
const MAP = tinyPng({ width: 3, height: 2, rgb: [40, 160, 90] });
const MAP_V2 = tinyPng({ width: 3, height: 2, rgb: [200, 90, 40] });
/** A file that is no page: it never comes in on its own. */
const PDF = Buffer.from("%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n", "latin1");

/** The tree the repository starts with, as its first push: every path, and its bytes. */
function seedTree(tag) {
  return {
    ".bikeshedignore": md("docs/drafts/\n"),
    "docs/README.md": md(`# Handbook ${tag}\n\nWhere everything starts.\n`),
    "docs/guide/index.md": md(`# Guide ${tag}\n\nWhat the settings look like:\n\n![The settings screen](shot.png)\n`),
    "docs/guide/shot.png": SHOT,
    "docs/site/index.html": html(`Site ${tag}`, `<h1>Site ${tag}</h1>\n<p>Read <a href="about.html">about us</a>.</p>`, '<link rel="stylesheet" href="style.css">\n'),
    "docs/site/about.html": html(`About ${tag}`, `<h1>About ${tag}</h1>\n<p>Who we are.</p>`, '<link rel="stylesheet" href="style.css">\n'),
    "docs/site/style.css": md("body { font-family: sans-serif; }\n"),
    "docs/notes/a.md": md(`# Note A ${tag}\n\nThe first note.\n`),
    "docs/notes/b.md": md(`# Note B ${tag}\n\nThe second note.\n`),
    "docs/policies/travel.md": md(`# Travel ${tag}\n\nBook the train where you can.\n\n![The office map](../img/map.png)\n`),
    "docs/img/map.png": MAP,
    "docs/drafts/x.md": md(`# Draft ${tag}\n\nNot ready.\n`),
    "docs/report.pdf": PDF,
    "docs/Plan.md": md(`# Plan ${tag}\n\nWhat we do next.\n`),
    "docs/plan.md": md(`# Old plan ${tag}\n\nWhat we did before.\n`),
    "brand/templates/invoice/index.html": html(`Invoice ${tag}`, "<h1>Invoice</h1>\n<p>For [client], [amount] due by [date].</p>"),
    "brand/templates/invoice/AGENTS.md": md("# Invoice\n\nA template for an invoice. Fill in each [placeholder]; change nothing else.\n"),
    "brand/templates/README.md": md("# Templates\n\nThe templates we use.\n"),
  };
}

// --- helpers --------------------------------------------------------------------

const caseTag = () => `${runTag(target.runId)}-${rand4()}`;
const squash = (text) => text.replace(/\s+/g, " ").trim();

/** Until the connection holds still (lib/github-case.mjs settled), on this stack. */
const settled = (ctx, fake, sid, repoId, conn, docIds, what) => settledOn(ctx, target, fake, sid, repoId, conn, docIds, what);

/**
 * A mapping's folder as Bikeshed holds it: its live subfolders' names, and
 * every live document in it or one of them, each {docId, at (the subfolder's
 * name, "" for the folder itself), fileName, kind, state, path}.
 */
async function treeOf(rootId) {
  const subs = (await queryCollection(target, "folders", [["parentId", "==", rootId]])).filter((f) => !f.data.trashed);
  const at = [{ id: rootId, name: "" }, ...subs.map((f) => ({ id: f.id, name: f.data.name }))];
  const docs = [];
  for (const f of at) {
    for (const d of await queryCollection(target, "docs", [["folderId", "==", f.id]])) {
      if (d.data.trashed || d.data.purged) continue;
      docs.push({ docId: d.id, at: f.name, fileName: d.data.fileName ?? null, kind: d.data.kind ?? null, state: d.data.sync?.state ?? null, path: d.data.sync?.path ?? null });
    }
  }
  docs.sort((x, y) => (`${x.at}/${x.fileName}` < `${y.at}/${y.fileName}` ? -1 : 1));
  return { folders: subs.map((f) => f.data.name).sort(), docs };
}

/** The document of `tree` at a subfolder and file name, or a throw naming what the tree holds. */
function docAt(tree, at, fileName) {
  const d = tree.docs.find((x) => x.at === at && x.fileName === fileName);
  precondition(d, `${at || "the folder"} holds ${fileName}: ${JSON.stringify(tree.docs.map((x) => `${x.at}/${x.fileName}`))}`);
  return d;
}

/** Until each of `want` ([at, fileName]) is a synced document in the tree and the mapping has nothing still to bring in. */
async function arrived(rootId, conn, want, what) {
  return eventually(async () => {
    const [tree, mapping] = await Promise.all([treeOf(rootId), readDoc(target, `githubConnections/${conn}/mappings/${rootId}`)]);
    const all = want.every(([at, fileName]) => tree.docs.some((d) => d.at === at && d.fileName === fileName && d.state === "synced"));
    return all && mapping?.state === "connected" && !mapping?.arriving ? tree : false;
  }, { timeout: IMPORT_MS, interval: 1000, message: what });
}

/** A version's file at `rel`, as it stores it: its bytes, or null. */
async function versionFile(docId, rel) {
  const d = await readDoc(target, `docs/${docId}`);
  const v = await readDoc(target, `docs/${docId}/versions/${d?.currentVersion}`);
  precondition(v, `docs/${docId} has its current version`);
  return (v.files ?? []).includes(rel) ? readVersionObject(target, docId, d.currentVersion, v, rel) : null;
}

/** The page entries of a mapping's attention list, those with no document: {path, state, reason, detail, folder}. */
async function pageEntries(conn, rootId) {
  const m = await readDoc(target, `githubConnections/${conn}/mappings/${rootId}`);
  return (m?.attention ?? []).filter((a) => a.docId === undefined).map((a) => ({ path: a.path ?? null, state: a.state ?? null, reason: a.reason ?? null, detail: a.detail ?? null, folder: a.folder ?? null }));
}

/** The last commit status `bikeshed/sync` the fake took on `sha`, once it is `want`, or whatever it last took there (null for none). */
async function statusOn(fake, sid, repoId, sha, want, what) {
  const last = async () => ((await fake.statuses(sid, repoId)).statuses?.[sha] ?? []).filter((s) => s.context === STATUS_CONTEXT).at(-1) ?? null;
  return eventually(async () => {
    const s = await last();
    return s && s.state === want.state && s.description === want.description ? s : false;
  }, { timeout: RECONCILE_MS, interval: 1000, message: what }).catch(last);
}

/** A document's viewer, loaded afresh, its frame loaded. */
async function openDoc(u, docId) {
  await u.page.goto("about:blank", { timeout: UI_MS });
  await u.goto(`/d/${encodeURIComponent(docId)}`, { timeout: UI_MS });
  await u.waitForFrame({ timeout: UI_MS });
}

/** Whether the document's frame draws the picture whose src is `src`: it loaded, with a size. */
async function picture(u, src) {
  return eventually(async () => {
    const frame = await u.frame();
    const got = await frame.evaluate((want) => {
      const img = [...document.images].find((i) => i.getAttribute("src") === want);
      return img ? { src: want, drawn: img.complete && img.naturalWidth > 0 } : null;
    }, src);
    return got?.drawn ? got : false;
  }, { timeout: UI_MS, interval: 500, message: `the page draws ${src}` }).catch(() => ({ src, drawn: false }));
}

/** A document's row or card on a list that draws in batches: the last one drawn is brought into view until the next batch holds it. */
async function listed(u, docId) {
  const item = itemOn(u, { docId });
  await eventually(async () => {
    if ((await item.count()) > 0) return true;
    const last = u.page.locator(".doc-card, .doc-row").last();
    if ((await last.count()) > 0) await last.scrollIntoViewIfNeeded({ timeout: 5 * SECOND }).catch(() => undefined);
    return false;
  }, { timeout: UI_MS, interval: 500, message: `${docId} is listed` });
  return item;
}

/** A folder's GitHub… dialog, opened from its menu on a fresh page. */
async function manageDialog(u, folderId, name) {
  await openFolder(u, folderId);
  const { menu, labels } = await folderMenu(u, name, MANAGE_ITEM);
  precondition(labels.includes(MANAGE_ITEM), `a synced folder's menu offers ${MANAGE_ITEM}: ${JSON.stringify(labels)}`);
  await menu.getByRole("menuitem", { name: MANAGE_ITEM, exact: true }).click();
  const dialog = dialogOf(u, manageTitle(name));
  await dialog.getByRole("button", { name: "Disconnect…", exact: true }).waitFor({ timeout: UI_MS });
  return dialog;
}

/** What a manage view's row lists that didn't come in: each entry's path (with its colon), its fact and its fix, as the row draws them. */
const attentionOf = (row) => row.locator(".sync-attention li").evaluateAll((lis) => lis.map((li) => {
  const path = li.querySelector(".sync-attention-path")?.textContent ?? "";
  const fix = li.querySelector(".sync-attention-fix")?.textContent ?? "";
  const all = li.textContent ?? "";
  return { path, fact: all.slice(path.length, all.length - fix.length), fix };
}));

/**
 * Connect a new folder to `path`, as a person does from a folder they have:
 * GitHub's account signed in in this browser, the folder's Connect to
 * GitHub…, the fake's round trip, the repository and the path, then New
 * folder in `space` for the row, which makes an empty folder named after the
 * path's last segment and chooses it; Who can read it; Ready to connect,
 * where the preview's lines are read once its answer is in; Connect, and
 * Done once the dialog says the folder is connected. Answers {folderId,
 * name, previewed (the preview's answer), mapping (the row's line), lines
 * (its preview lines)}.
 */
async function connectNewFolder(u, fake, sid, { fromId, fromName, repoId, repo, path, space }) {
  await fake.signIn(u, sid);
  await openFolder(u, fromId);
  const { menu, labels } = await folderMenu(u, fromName, CONNECT_ITEM);
  precondition(labels.includes(CONNECT_ITEM), `the owner's menu offers ${CONNECT_ITEM}: ${JSON.stringify(labels)}`);
  await menu.getByRole("menuitem", { name: CONNECT_ITEM, exact: true }).click();
  const dialog = dialogOf(u, connectTitle(fromName));
  const name = path.split("/").at(-1);
  const posts = u.capture({ paths: ["/github"] });
  let folderId;
  let previewed;
  let mapping;
  let lines;
  try {
    await dialog.getByRole("button", { name: "Continue on GitHub", exact: true }).click();
    const finished = await posts.waitFor({ path: "/github", op: "finish" }, { timeout: UI_MS });
    precondition(finished.status === 200, `finish: ${finished.status}`);
    await dialog.getByRole("heading", { name: "Where it syncs", exact: true }).waitFor({ timeout: UI_MS });
    await dialog.getByLabel("Repository", { exact: true }).selectOption(String(repoId));
    await dialog.getByRole("textbox", { name: `Path for ${fromName}`, exact: true }).fill(path);
    const folder = dialog.getByLabel("Folder 1", { exact: true });
    await folder.selectOption({ label: `New folder in ${space}` });
    folderId = await eventually(async () => {
      const v = await folder.inputValue();
      return v !== "" && v !== fromId && !v.startsWith("new:") ? v : false;
    }, { timeout: UI_MS, interval: 250, message: `New folder in ${space} makes a folder and chooses it` });
    await dialog.getByRole("textbox", { name: `Path for ${name}`, exact: true }).waitFor({ timeout: UI_MS });
    await dialog.getByRole("button", { name: "Next", exact: true }).click();
    await dialog.getByRole("heading", { name: "Who can read it", exact: true }).waitFor({ timeout: UI_MS });
    await dialog.getByRole("button", { name: "Next", exact: true }).click();
    await dialog.getByRole("heading", { name: "Ready to connect", exact: true }).waitFor({ timeout: UI_MS });
    const asked = await posts.waitFor({ path: "/github", op: "preview" }, { timeout: UI_MS });
    precondition(asked.status === 200, `preview: ${asked.status} ${JSON.stringify(asked.json)}`);
    previewed = asked.json;
    const row = dialog.locator(".member-row").first();
    lines = await eventually(async () => {
      const got = (await row.locator(".share-sub").allInnerTexts()).map(squash);
      return got.length > 0 ? got : false;
    }, { timeout: UI_MS, interval: 250, message: "the row's preview lines are drawn" });
    mapping = squash(await row.locator(".share-name").innerText());
    await dialog.getByRole("button", { name: "Connect", exact: true }).click();
    const connected = await posts.waitFor({ path: "/github", op: "connect" }, { timeout: UI_MS });
    precondition(connected.status === 200 && connected.json?.mappings?.[0]?.folderId === folderId, `connect: ${connected.status} ${JSON.stringify(connected.json)}`);
  } finally {
    posts.stop();
  }
  await dialog.getByRole("status").filter({ hasText: connectedLine(name, repo, "main") }).waitFor({ timeout: RECONCILE_MS });
  await dialog.getByRole("button", { name: "Done", exact: true }).click();
  return { folderId, name, previewed, mapping, lines };
}

// --- A48.1 ----------------------------------------------------------------------

scenario("A48.1 a repository's new files come home through the pages: a new folder made and previewed in the connect dialog brings in its pages, bundles and folders, with what a loose page shows, and leaves out what .bikeshedignore matches, a file no page shows and a twin, which the manage view names; Recent says they are new, the commit status counts what didn't sync until a rename lets it in, a Templates folder takes only templates, and a picture changed in Bikeshed goes back alone", { tiers: ["local"], needs: ["github-fake"], timeoutMs: CASE_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  const fake = githubFake(target);
  const tag = caseTag();
  const REPO = "acme/handbook";
  const login = `octo-${tag}`;
  const def = githubScenario({ login, repos: [{ fullName: REPO, visibility: "private", files: [] }] });
  const repo = scenarioRepo(def, REPO);
  const conn = connectionIdOf(repo.id, "main");
  const { sid } = await fake.scenario(def);
  const history = () => fake.history(sid, repo.id);
  /** A change made on GitHub through the fake, and its push delivered to the webhook: {commit, tree, before}. */
  const onGitHub = async (change) => {
    const before = (await history()).head;
    const made = await fake.push(sid, repo.id, change);
    await deliverPush(ctx, fake, { repoId: repo.id, installationId: repo.installationId, fullName: REPO, before, after: made.commit, login });
    return { ...made, before };
  };
  let owner = null;
  let token = null;
  try {
    // --- 1 ---
    ctx.step("the repository's first push seeds its tree; the superadmin has a folder of its own to start from");
    const root = (await history()).head;
    const seed = await fake.seed(sid, repo.id, { files: seedTree(tag) });
    await deliverPush(ctx, fake, { repoId: repo.id, installationId: repo.installationId, fullName: REPO, before: root, after: seed.commit, login });
    const SA = await castSuperadmin(target, { notifications: false });
    const { u, s } = await person(ctx, SA, "superadmin");
    owner = s;
    const startName = `Start ${tag}`;
    const start = await createFolder(s.http, { name: startName, ownerEmail: SA.email, timeoutMs: 150 * SECOND });
    precondition(start.status === 200 && start.folderId, `create the folder: ${start.status}`);

    ctx.step("Connect to GitHub… from it: New folder in Documents for docs, its preview's counts, and Connect");
    const docs = await connectNewFolder(u, fake, sid, { fromId: start.folderId, fromName: startName, repoId: repo.id, repo: REPO, path: "docs", space: "Documents" });
    const F = docs.folderId;
    const made = await readDoc(target, `folders/${F}`);
    precondition(made?.name === "docs" && made?.parentId === null && made?.ownerEmail === SA.email.toLowerCase(), `New folder made docs at the root of the superadmin's Documents: ${JSON.stringify([made?.name, made?.parentId, made?.ownerEmail])}`);
    assert.deepEqual(
      { mapping: docs.mapping, lines: docs.lines, counts: docs.previewed?.rows?.[0]?.counts, notSynced: docs.previewed?.rows?.[0]?.notSynced },
      {
        mapping: `${REPO} · main · docs ⇄ docs`,
        lines: PREVIEW_LINES,
        counts: { markdown: 5, markdownBundles: 1, html: 0, htmlBundles: 1, folders: 2, templates: 0, designs: 0, notSynced: 1, ifShown: 2, leftAlone: 1, matched: 0, sent: 0 },
        notSynced: [{ path: "docs/plan.md", reason: "name-clash-on-github" }],
      },
      "the preview counts what the folder brings in, before Connect: five Markdown documents, a Markdown and an HTML bundle, two folders, a twin that won't sync, two files only a page can bring, and one left alone; a new folder has nothing to match or send",
    );

    // --- 2 ---
    ctx.step("what comes in: the pages, the bundles and the folders, each synced; then the connection holds still");
    const want = [["", "Plan.md"], ["", "README.md"], ["", "guide.md"], ["", "site.html"], ["notes", "a.md"], ["notes", "b.md"], ["policies", "travel.md"]];
    let tree = await arrived(F, conn, want, "everything the preview counted comes in, synced");
    let now = await settled(ctx, fake, sid, repo.id, conn, tree.docs.map((d) => d.docId), "the import");
    tree = await treeOf(F);
    assert.deepEqual({ folders: tree.folders.filter((n) => n === "drafts"), docs: tree.docs.filter((d) => d.fileName === "x.md").map((d) => `${d.at}/${d.fileName}`) }, { folders: [], docs: [] }, "nothing .bikeshedignore leaves out comes in: no drafts");
    assert.deepEqual(tree.docs.filter((d) => /\.pdf$/i.test(d.fileName ?? "")).map((d) => d.fileName), [], "a file no page shows stays on GitHub alone: no report.pdf");
    assert.deepEqual(
      { docs: tree.docs.filter((d) => d.at === "" && /^plan\.md$/i.test(d.fileName ?? "")).map((d) => d.fileName), entries: await pageEntries(conn, F) },
      { docs: ["Plan.md"], entries: [{ path: "docs/plan.md", state: "refused", reason: "taken-in-bikeshed", detail: ["Plan.md"], folder: F }] },
      "Plan.md comes in, and its twin plan.md never does: it waits, taken-in-bikeshed, naming Plan.md",
    );
    assert.deepEqual(
      { folders: tree.folders, docs: tree.docs.map(({ docId: _d, ...rest }) => rest) },
      {
        folders: ["notes", "policies"],
        docs: [
          { at: "", fileName: "Plan.md", kind: null, state: "synced", path: "docs/Plan.md" },
          { at: "", fileName: "README.md", kind: null, state: "synced", path: "docs/README.md" },
          { at: "", fileName: "guide.md", kind: null, state: "synced", path: "docs/guide" },
          { at: "", fileName: "site.html", kind: null, state: "synced", path: "docs/site" },
          { at: "notes", fileName: "a.md", kind: null, state: "synced", path: "docs/notes/a.md" },
          { at: "notes", fileName: "b.md", kind: null, state: "synced", path: "docs/notes/b.md" },
          { at: "policies", fileName: "travel.md", kind: null, state: "synced", path: "docs/policies/travel.md" },
        ],
      },
      "what comes in: README.md and Plan.md, the bundles guide and site, the folders notes and policies, and travel.md, each synced at its path on GitHub",
    );
    const guide = docAt(tree, "", "guide.md");
    const site = docAt(tree, "", "site.html");
    const travel = docAt(tree, "policies", "travel.md");
    const readme = docAt(tree, "", "README.md");
    assert.deepEqual([await versionFile(travel.docId, "img/map.png")], [MAP], "travel.md came in loose and brought the map it shows, at its path from the folder they share");
    assert.deepEqual(
      { shot: await versionFile(guide.docId, "shot.png"), about: (await versionFile(site.docId, "about.html")) !== null, style: (await versionFile(site.docId, "style.css")) !== null },
      { shot: SHOT, about: true, style: true },
      "each bundle holds its files: guide its picture, site its other page and its stylesheet",
    );
    assert.equal(now.hist.head, seed.commit, "the import wrote nothing to GitHub");

    ctx.step("in the viewer, guide draws its picture and travel.md the map it brought");
    await openDoc(u, guide.docId);
    assert.deepEqual(await picture(u, "shot.png"), { src: "shot.png", drawn: true }, "the bundle guide shows its picture");
    await openDoc(u, travel.docId);
    assert.deepEqual(await picture(u, "../img/map.png"), { src: "../img/map.png", drawn: true }, "travel.md shows the map it brought");

    ctx.step("the manage view lists plan.md as not synced, in its words");
    const manage = await manageDialog(u, F, "docs");
    const line = manage.locator(".member-row").filter({ hasText: `${REPO} · main · docs ⇄ docs` }).first();
    await line.locator(".sync-attention li").first().waitFor({ state: "visible", timeout: UI_MS });
    assert.deepEqual(await attentionOf(line), [{ path: "docs/plan.md: ", fact: takenFact("Plan.md"), fix: TAKEN_FIX }], "the manage view lists plan.md as not synced: its path, the fact and the fix, in its words");
    await manage.getByRole("button", { name: "Done", exact: true }).click();

    // --- 3 ---
    ctx.step("Recent says what came in is new from GitHub, to its owner");
    await u.page.goto("about:blank", { timeout: UI_MS });
    await u.goto("/", { timeout: UI_MS });
    await u.page.getByRole("heading", { level: 1, name: "Recent" }).waitFor({ timeout: UI_MS });
    const recentRow = await listed(u, readme.docId);
    const mark = await eventually(async () => {
      const texts = (await recentRow.locator('[data-col="why"] .recent-new').allInnerTexts()).map(squash);
      return texts.length > 0 ? texts : false;
    }, { timeout: 15 * SECOND, interval: 500, message: "Recent marks README.md" }).catch(() => []);
    assert.deepEqual(mark, [NEW_FROM_GITHUB], "Recent marks a document that arrived and was never read New from GitHub, for its owner");

    // --- 4 ---
    ctx.step("the commit status on the seeded head counts plan.md, and nothing followed the seed");
    const folderUrl = `${target.origin}/folder/${encodeURIComponent(F)}`;
    const first = await statusOn(fake, sid, repo.id, seed.commit, { state: "failure", description: NOT_SYNCED_1 }, "the status on the seeded head");
    assert.deepEqual(first, { state: "failure", description: NOT_SYNCED_1, context: STATUS_CONTEXT, target_url: folderUrl }, "the commit status on the seeded head: failure, Bikeshed: 1 not synced, linking to the folder");
    now = await settled(ctx, fake, sid, repo.id, conn, tree.docs.map((d) => d.docId), "after the import's status");
    assert.deepEqual([now.hist.head, commitsSince(now.hist, seed.commit).map((c) => c.message)], [seed.commit, []], "no Bikeshed commit after the import: the head is still the seed");

    // --- 5 ---
    ctx.step("GitHub pushes notes/c.md: it comes in, and the status stays failure while plan.md waits");
    const cPush = await onGitHub({ files: { "docs/notes/c.md": md(`# Note C ${tag}\n\nThe third note.\n`) }, message: "Add a third note" });
    tree = await arrived(F, conn, [...want, ["notes", "c.md"]], "notes/c.md comes in");
    now = await settled(ctx, fake, sid, repo.id, conn, tree.docs.map((d) => d.docId), "notes/c.md's import");
    assert.deepEqual([docAt(tree, "notes", "c.md").path, now.hist.head], ["docs/notes/c.md", cPush.commit], "notes/c.md came in, synced at its path, and nothing went back");
    const second = await statusOn(fake, sid, repo.id, cPush.commit, { state: "failure", description: NOT_SYNCED_1 }, "the status on c.md's head");
    assert.deepEqual(second, { state: "failure", description: NOT_SYNCED_1, context: STATUS_CONTEXT, target_url: folderUrl }, "the commit status on the push's head stays failure, Bikeshed: 1 not synced, while plan.md waits");

    // --- 6 ---
    ctx.step("GitHub renames plan.md to plan-old.md: it comes in, and the status turns success");
    const renamed = await onGitHub({ renames: { "docs/plan.md": "docs/plan-old.md" }, message: "Keep the old plan apart" });
    tree = await arrived(F, conn, [...want, ["notes", "c.md"], ["", "plan-old.md"]], "plan-old.md comes in");
    now = await settled(ctx, fake, sid, repo.id, conn, tree.docs.map((d) => d.docId), "plan-old.md's import");
    assert.deepEqual([docAt(tree, "", "plan-old.md").path, await pageEntries(conn, F), now.hist.head], ["docs/plan-old.md", [], renamed.commit], "plan-old.md came in, synced at its path, and nothing waits");
    const third = await statusOn(fake, sid, repo.id, renamed.commit, { state: "success", description: SYNCED }, "the status on the rename's head");
    assert.deepEqual(third, { state: "success", description: SYNCED, context: STATUS_CONTEXT, target_url: folderUrl }, "the commit status on the rename's head turns success, Synced with Bikeshed");

    // --- 7 ---
    ctx.step("a new Templates folder is connected to brand/templates: the template comes in, and the README is not synced, in its words");
    const templates = await connectNewFolder(u, fake, sid, { fromId: start.folderId, fromName: startName, repoId: repo.id, repo: REPO, path: "brand/templates", space: "Templates" });
    const T = templates.folderId;
    const tFolder = await readDoc(target, `folders/${T}`);
    precondition(tFolder?.name === "templates" && tFolder?.kind === "template", `New folder made templates in the superadmin's Templates: ${JSON.stringify([tFolder?.name, tFolder?.kind])}`);
    const tTree = await arrived(T, conn, [["", "invoice"]], "the template comes in");
    now = await settled(ctx, fake, sid, repo.id, conn, [...tree.docs, ...tTree.docs].map((d) => d.docId), "the template's import");
    assert.deepEqual(
      { docs: tTree.docs.map(({ docId: _d, ...rest }) => rest), entries: await pageEntries(conn, T) },
      { docs: [{ at: "", fileName: "invoice", kind: "template", state: "synced", path: "brand/templates/invoice" }], entries: [{ path: "brand/templates/README.md", state: "refused", reason: "not-a-template", detail: null, folder: T }] },
      "the template invoice comes in, and the Templates folder's README is not synced, not-a-template",
    );
    const tManage = await manageDialog(u, T, "templates");
    const tLine = tManage.locator(".member-row").filter({ hasText: `${REPO} · main · brand/templates ⇄ templates` }).first();
    await tLine.locator(".sync-attention li").first().waitFor({ state: "visible", timeout: UI_MS });
    assert.deepEqual(await attentionOf(tLine), [{ path: "brand/templates/README.md: ", fact: NOT_A_TEMPLATE_FACT, fix: NOT_A_TEMPLATE_FIX }], "the manage view lists the README as not synced: its path, the fact and the fix, in its words");
    await tManage.getByRole("button", { name: "Done", exact: true }).click();

    // --- 8 ---
    ctx.step("the owner replaces img/map.png in travel.md through MCP: GitHub gains one commit, writing docs/img/map.png alone");
    const before = now.hist.head;
    token = await mintToken(s, { name: `a48 ${tag}`, channel: "mcp" });
    const mcp = ctx.mcp({ http: ctx.http({ actor: "superadmin-mcp", headers: { authorization: `Bearer ${token.token}` } }) });
    await mcp.initialize();
    const travelNow = await readDoc(target, `docs/${travel.docId}`);
    const updated = await mcp.call("update_document", { id: travel.docId, baseVersion: travelNow?.currentVersion, files: [{ path: "img/map.png", content: MAP_V2.toString("base64"), encoding: "base64" }], note: "A newer map of the office" });
    precondition(!updated.isError && typeof updated.json?.versionId === "string", `update_document: ${updated.text}`);
    await eventually(async () => (await history()).head !== before, { timeout: RECONCILE_MS, interval: 1000, message: "the new map reaches GitHub" });
    now = await settled(ctx, fake, sid, repo.id, conn, [...tree.docs, ...tTree.docs].map((d) => d.docId), "the map's commit");
    assert.deepEqual(commitsSince(now.hist, before).map((c) => c.changed), [{ "docs/img/map.png": gitBlobSha(MAP_V2) }], "one commit, writing docs/img/map.png and nothing else");
  } finally {
    if (token && owner) await revokeToken(owner, token.tokenId).catch(() => undefined);
    await fake.forget(sid).catch(() => undefined);
  }
});
