// SPDX-License-Identifier: Apache-2.0
// A50 A synced folder read as its repository reads, end to end in a real browser against the stack's fake GitHub: its README below its list, its header and rows, links between its pages and to GitHub for each reader, a file name changed in Bikeshed, a removal on GitHub the banner points past, and a folder renamed in place while connecting (SPEC §27).

/**
 * Two cases (both need `github-fake`: build the stack with --github-fake).
 * The stack's superadmin works through the real pages, and a second account
 * reads. The repository's tree is the fake's first push (`seed`, its push
 * delivered as GitHub signs one), so every file has its bytes; a later
 * change on GitHub is made through the fake's control port. Every step that
 * reads a record first waits until the connection holds still
 * (lib/github-case.mjs settled). The words asserted are the product's, as
 * app/src/workspace/sync.ts, app/src/pages/DocList.tsx and the dialogs say
 * them. A50.1's five steps build on one another, each on what the one before
 * left, as a person reading the folder would meet them.
 *
 *   A50.1  reading a synced folder
 *     1. The repository's docs/handbook holds README.md, linking
 *        ./travel.md#costs and ../elsewhere/x.md, travel.md, whose Costs
 *        section is far down the page, and visas.md; docs/elsewhere/x.md is
 *        beside it. A new folder is connected to docs/handbook: its three
 *        pages come in; the folder shows the README below its list, in a
 *        frame that runs no script; its header's Open on GitHub ↗ is the
 *        tree link to docs/handbook, named for that path; its rows show each
 *        page's file name.
 *     2. The owner opens the README: the travel link goes to travel.md's
 *        page here, which opens in this tab with the Costs section in view;
 *        the other link, to a path with no page here, is GitHub's blob link,
 *        which opens beside the viewer. A second folder is then connected to
 *        docs/elsewhere, bringing x.md in: for the owner, the same link now
 *        opens x.md's page here. A second account, who reads the handbook
 *        folder but not the other one, opens the README: travel.md opens
 *        here for them too, and x.md, which they can't read, goes to its
 *        file on GitHub, never to its page here.
 *     3. The owner renames travel.md to trips.md in the Rename dialog's File
 *        name: the name changes in Bikeshed with no new version and the
 *        address it had; the next pass moves the file on GitHub in one
 *        commit, and its row says trips.md.
 *     4. GitHub removes visas.md, and Bikeshed publishes a new version of it
 *        before any pass reads the push: it waits, changed-on-github, its
 *        status naming the path GitHub removed (`detail`) with nothing of it
 *        left on GitHub (`there` is []), and nothing is put back there; its
 *        banner says it was removed, and its Open on GitHub ↗ is the tree
 *        link to the mapping's folder, never the path GitHub removed; its
 *        owner is offered Put it back on GitHub and Move to Trash.
 *     5. The owner presses Put it back on GitHub: the banner says Bikeshed
 *        puts it back on its next sync, and the next pass sends visas.md
 *        again as its new version, synced at its path.
 *   A50.2  renaming a folder in place while connecting
 *        A folder holds a subfolder named "Notes: old", whose colon won't
 *        work on every computer. Connecting the folder, the preview refuses
 *        it by name and offers a box to rename it where it stands; renamed
 *        "Notes old" there, the preview is asked again and gives way to what
 *        the folder sends; it connects, and its document reaches GitHub
 *        under the new name.
 *
 * Negative controls (e2e/patches/controls-a50-*, each on a --github-fake
 * stack): `unreadable-target` drops the read check on a link's target in the
 * links op, so the second account is sent to x.md's page here and step 2
 * fails on "an unreadable target goes to GitHub"; `readme-pointer` never
 * writes a folder's README pointer, so step 1 fails on "the folder shows its
 * README below its list"; `file-name` has the fileName op rename the file to
 * the name it already has, whatever was typed, so step 3 fails on "the file
 * name is the one typed"; `there` has the banner link the hold's `detail`
 * instead of `there`, so step 4 fails on "never the path GitHub removed";
 * `rename-in-place` never asks the preview again after a folder is renamed
 * in the dialog, so A50.2 fails on "the preview is asked again"; `put-back`
 * never lets the asked document's record go of its files, so step 5 fails on
 * "puts visas.md back on GitHub". Six in all.
 *
 * When the stack does not answer: each case declares inconclusiveOnCaseTimeout
 * and inconclusiveOnRequestStall, so Hosting's cut-off ends it INCONCLUSIVE.
 * Assertions are never excused.
 */

import assert from "node:assert/strict";
import { after } from "node:test";
import { currentTarget, precondition, scenario } from "../../lib/test.mjs";
import { cast, castSuperadmin, rand4, runTag } from "../../lib/accounts.mjs";
import { createFolder, publish, updateUpload } from "../../lib/seed.mjs";
import { shareFolder } from "../../lib/grant.mjs";
import { closeAdmin, queryCollection, readDoc } from "../../lib/admin.mjs";
import { eventually } from "../../lib/assert.mjs";
import { commitsSince, connectionIdOf, gitBlobSha, githubFake, githubScenario, historyFile, scenarioRepo } from "../../lib/github-fake.mjs";
import { chooseAction, choosePath, CONNECT_ITEM, connectedLine, connectFolder, connectTitle, deliverPush, dialogOf, folderMenu, itemOn, openFolder, person, RECONCILE_MS, seeded, settled as settledOn, UI_MS } from "../../lib/github-case.mjs";

const target = currentTarget();
after(() => (target ? closeAdmin(target) : undefined));

const SECOND = 1000;
/** A50.1: two sign-ins, the seed, two round trips through the dialog, two imports, and two more passes on a loaded stack. */
const READERS_MS = 2100 * SECOND;
/** A50.2: a sign-in, a round trip through the dialog with a rename inside it, and the first pass. */
const IN_PLACE_MS = 900 * SECOND;
/** Their sum. */
export const E2E_FILE_TIMEOUT_MS = 3000 * SECOND;
const SEED_MS = 150 * SECOND;
/** An import of a few pages: a pass to mark the folder, then loops that bring them in. */
const IMPORT_MS = 2 * RECONCILE_MS;

// --- what the product says, quoted from its source ------------------------------

/** app/src/viewer/frameMode.ts READING_SANDBOX: a README is framed as the viewer frames a page to read, with no script. */
const READING_SANDBOX = "allow-same-origin allow-popups allow-popups-to-escape-sandbox";
/** app/src/pages/DocList.tsx: the folder header's link, its words and its accessible name. */
const OPEN_ON_GITHUB = "Open on GitHub ↗";
const headerName = (path) => `Open on GitHub: ${path}`;
/** app/src/workspace/sync.ts itemWords, `changed-on-github` with nothing left on GitHub (`there` is []). */
const removedFact = (path) => `${path} was removed on GitHub after Bikeshed last sent it, and this document has changed here since. Bikeshed doesn't put back on its own what was removed there, so its newer versions stay here for now.`;
const REMOVED_FIX = "To keep it, put it back on GitHub. To let it go, move this document to the Trash.";
/** sync.ts PUT_BACK_BUTTON, MOVE_TO_TRASH_BUTTON and PUT_BACK_ASKED: the held banner's two ways out, and what Put back says once asked. */
const PUT_BACK_BUTTON = "Put it back on GitHub";
const MOVE_TO_TRASH_BUTTON = "Move to Trash";
const PUT_BACK_ASKED = "Bikeshed puts it back on GitHub on its next sync.";
/** functions/src/lib/github/names.ts renameFirst, for one folder whose name holds a colon. */
const renameFirstWords = (path) => `Some folder names won't work on every computer that clones the repository. Rename these first: ${path} — can't contain “:”.`;
const COLON = "can't contain “:”";

// --- the repository ---------------------------------------------------------------

const md = (text) => Buffer.from(text, "utf8");
const HANDBOOK = "docs/handbook";
const ELSEWHERE = "docs/elsewhere";
const TO_TRAVEL = "./travel.md#costs";
const TO_ELSEWHERE = "../elsewhere/x.md";

/** The tree the repository starts with, as its first push: every path, and its bytes. Costs is far enough down travel.md to need a scroll, with enough after it to reach the top. */
function seedTree(tag) {
  const filler = Array.from({ length: 60 }, (_, i) => `Paragraph ${i + 1} of the travel policy, which says nothing about costs.`).join("\n\n");
  const after = Array.from({ length: 40 }, (_, i) => `Note ${i + 1} after the costs, so the page can scroll them to its top.`).join("\n\n");
  return {
    [`${HANDBOOK}/README.md`]: md(`# Handbook ${tag}\n\nWhere a new person starts.\n\n- [Travel costs](${TO_TRAVEL})\n- [Somewhere else](${TO_ELSEWHERE})\n`),
    [`${HANDBOOK}/travel.md`]: md(`# Travel ${tag}\n\n${filler}\n\n## Costs\n\nKeep the receipt.\n\n${after}\n`),
    [`${HANDBOOK}/visas.md`]: md(`# Visas ${tag}\n\nApply early.\n`),
    [`${ELSEWHERE}/x.md`]: md(`# Elsewhere ${tag}\n\nOutside the handbook.\n`),
  };
}

// --- helpers --------------------------------------------------------------------

const caseTag = () => `${runTag(target.runId)}-${rand4()}`;
const squash = (text) => text.replace(/\s+/g, " ").trim();

/** Until the connection holds still (lib/github-case.mjs settled), on this stack. */
const settled = (ctx, fake, sid, repoId, conn, docIds, what) => settledOn(ctx, target, fake, sid, repoId, conn, docIds, what);

/** The live documents at home in a folder, each {docId, fileName, title, state, path, address, version}, by file name. */
async function docsIn(folderId) {
  const docs = (await queryCollection(target, "docs", [["folderId", "==", folderId]])).filter((d) => !d.data.trashed && !d.data.purged);
  return docs
    .map((d) => ({ docId: d.id, fileName: d.data.fileName ?? null, title: d.data.title ?? null, state: d.data.sync?.state ?? null, path: d.data.sync?.path ?? null, address: d.data.address ?? null, version: d.data.currentVersion ?? null }))
    .sort((a, b) => (`${a.fileName}` < `${b.fileName}` ? -1 : 1));
}

/** Until each of `names` is a synced document at home in the folder and its mapping has nothing still to bring in: the folder's documents. */
async function arrived(folderId, conn, names, what) {
  return eventually(async () => {
    const [docs, mapping] = await Promise.all([docsIn(folderId), readDoc(target, `githubConnections/${conn}/mappings/${folderId}`)]);
    const all = names.every((n) => docs.some((d) => d.fileName === n && d.state === "synced"));
    return all && mapping?.state === "connected" && !mapping?.arriving ? docs : false;
  }, { timeout: IMPORT_MS, interval: 1000, message: what });
}

/** The document of `docs` with a file name, or a throw naming what the folder holds. */
function named(docs, fileName) {
  const d = docs.find((x) => x.fileName === fileName);
  precondition(d, `the folder holds ${fileName}: ${JSON.stringify(docs.map((x) => x.fileName))}`);
  return d;
}

/** A document's page in the app, as the server writes a link to one: `/d/` and its encoded address. */
const pageOf = (d) => `/d/${encodeURIComponent(d.address ?? d.docId)}`;

/** `{web}/{repo}/{form}/main/{path}`, as the app's githubUrl builds it for paths of plain segments. */
const onGitHub = (fake, repo, form, path) => `${fake.origin}/${repo}/${form}/main/${path}`;

/** An href as the app reads one to ask about (app/src/viewer/useSyncedLinks.ts hrefsToAsk): relative, so no fragment alone, no path from the root and no scheme. */
const RELATIVE_HREF = /^(?!#|\/|\\|[A-Za-z][A-Za-z0-9+.-]*:)\S/;

/**
 * Watch, for `openAsking`, the page take in the links answer and re-attach the frame's link listener with it. In the page's own
 * realm, two records: once the app's own parse of a /github response holding `links` has resolved (`delivered`; api.ts
 * postWithIdToken reads it with `res.json()`, and the viewer sets its answer only after that), and each click listener the
 * document frame's window takes off and puts on in the capture phase, as outboundLinks.ts attachOutboundLinks does. The
 * viewer's links effect re-runs when the answer changes its resolver (useAnnotationLayer.ts), taking one listener off and
 * putting another on: such a re-attach once the answer was delivered is the answer applied. Counting only those leaves out a
 * re-attach for any other reason before it, such as the version's format arriving after the frame. Nothing is clicked.
 * `unwatchLinks` puts every method back.
 */
const watchLinks = (u) =>
  u.page.evaluate(() => {
    const win = document.querySelector("iframe.doc-frame")?.contentWindow;
    if (!win) return false;
    const seen = { delivered: false, off: [], applied: false };
    const add = win.addEventListener;
    const remove = win.removeEventListener;
    const json = Response.prototype.json;
    const capturing = (o) => o === true || (typeof o === "object" && o !== null && o.capture === true);
    Response.prototype.json = function () {
      const parsed = json.call(this);
      if (new URL(this.url).pathname === "/github") {
        parsed.then(
          (v) => {
            if (v !== null && typeof v === "object" && Object.hasOwn(v, "links")) seen.delivered = true;
          },
          () => undefined,
        );
      }
      return parsed;
    };
    win.removeEventListener = function (type, fn, o) {
      if (type === "click" && capturing(o)) seen.off.push(fn);
      return remove.call(this, type, fn, o);
    };
    win.addEventListener = function (type, fn, o) {
      if (type === "click" && capturing(o) && seen.delivered && seen.off.length > 0 && !seen.off.includes(fn)) seen.applied = true;
      return add.call(this, type, fn, o);
    };
    window.__a50Links = { win, json, seen };
    return true;
  });
const linksApplied = (u) => u.page.evaluate(() => window.__a50Links?.seen.applied === true);
const unwatchLinks = (u) =>
  u.page
    .evaluate(() => {
      const w = window.__a50Links;
      if (!w) return;
      Response.prototype.json = w.json;
      delete w.win.addEventListener;
      delete w.win.removeEventListener;
      delete window.__a50Links;
    })
    .catch(() => undefined);

/**
 * A document's viewer, loaded afresh, its frame loaded, and the page's POST /github op links for it, with its answer applied:
 * {asked, status, links}. The app asks once the frame has loaded, about the relative links it holds, and the frame's link
 * listener, attached at the load, follows an answer only once the viewer has re-attached it with that answer, a render after
 * the response; a click before that follows the raw relative href inside the frame. So the request is held at the route until
 * the page is watched (`watchLinks`), then let go; this waits, bounded, for its response, and then, for an answer naming any
 * link, until the viewer has applied it. An empty answer changes nothing in the page, and is not waited on. A page with no
 * relative link asks nothing: that is said (`asked: false`), and nothing is waited for.
 */
async function openAsking(u, docId) {
  const posts = u.capture({ paths: ["/github"] });
  const held = await u.delayRequests("/github", { match: ({ postJson }) => postJson?.op === "links" && postJson?.docId === docId, rules: [() => watchLinks(u)] });
  try {
    await u.page.goto("about:blank", { timeout: UI_MS });
    await u.goto(`/d/${encodeURIComponent(docId)}`, { timeout: UI_MS });
    await u.waitForFrame({ timeout: UI_MS, match: new RegExp(`/content/${docId}/`) });
    const relative = await (await u.frame()).evaluate((source) => {
      const re = new RegExp(source);
      return [...document.querySelectorAll("a[href], area[href]")].some((a) => re.test(a.getAttribute("href").trim()));
    }, RELATIVE_HREF.source);
    if (!relative) return { asked: false, status: null, links: null };
    const asked = await posts.waitFor((r) => r.path === "/github" && r.op === "links" && r.postJson?.docId === docId, { timeout: UI_MS });
    const links = asked.json?.links ?? null;
    if (links && Object.keys(links).length > 0) {
      await eventually(() => linksApplied(u), { timeout: 15 * SECOND, interval: 50, message: "the viewer re-attaches the frame's link listener once it has the server's answer" });
    }
    return { asked: true, status: asked.status, links };
  } finally {
    posts.stop();
    await held.restore();
    await unwatchLinks(u);
  }
}

/** Click a link in the document's frame that opens beside the viewer: the new page's address, once it has one; the page closed. */
async function opensBeside(u, selector) {
  const opened = u.context.waitForEvent("page", { timeout: 30 * SECOND });
  await u.clickInFrame(selector);
  const page = await opened;
  try {
    return await eventually(async () => (page.url() !== "about:blank" && page.url() !== "" ? page.url() : false), { timeout: 30 * SECOND, interval: 200, message: "the new page has an address" });
  } finally {
    await page.close().catch(() => undefined);
  }
}

/** Where a heading of the document's frame sits, and how far the frame has scrolled; null while it has none such. */
const headingIn = (frame, level, text) =>
  frame.evaluate(({ level, text }) => {
    const h = [...document.querySelectorAll(level)].find((x) => x.textContent.trim() === text);
    return h ? { top: Math.round(h.getBoundingClientRect().top), y: Math.round(window.scrollY), viewport: window.innerHeight } : null;
  }, { level, text });

/**
 * The folder's README area once its frame has loaded its page: the frame's
 * title, sandbox and address, the name above it, its page's first heading and
 * how many scripts it holds, and whether it sits below the list; null when no
 * frame shows within `timeout`.
 */
async function readmeShown(u, timeout) {
  const el = u.page.locator("iframe.folder-readme-frame");
  try {
    await el.waitFor({ state: "visible", timeout });
  } catch {
    return null;
  }
  const frame = await (await el.elementHandle()).contentFrame();
  const page = await eventually(async () => {
    const p = await frame.evaluate(() => ({ h1: document.querySelector("h1")?.textContent?.trim() ?? null, scripts: document.scripts.length })).catch(() => null);
    return p?.h1 ? p : false;
  }, { timeout: UI_MS, interval: 250, message: "the README's page has loaded in its frame" });
  const attrs = await el.evaluate((f) => ({ title: f.getAttribute("title"), sandbox: f.getAttribute("sandbox"), src: f.getAttribute("src") }));
  const name = squash(await u.page.locator(".folder-readme .folder-readme-name").innerText());
  const below = await u.page.evaluate(() => {
    const frame = document.querySelector("iframe.folder-readme-frame").getBoundingClientRect().top;
    const rows = [...document.querySelectorAll(".doc-card, .doc-row")].map((x) => x.getBoundingClientRect().bottom);
    return rows.length > 0 && frame >= Math.max(...rows) - 0.5;
  });
  return { ...attrs, name, ...page, below };
}

/** The file name a document's card or row shows, or null for none. */
async function fileNameShown(u, docId) {
  const item = itemOn(u, { docId });
  await item.waitFor({ state: "visible", timeout: UI_MS });
  const shown = item.locator(".doc-file-name");
  return (await shown.count()) > 0 ? squash(await shown.first().innerText()) : null;
}

/** Run `act` and the page's POST `path` with `op` it made: {status, json, postJson}. */
async function posting(u, path, op, act) {
  const posts = u.capture({ paths: [path] });
  try {
    await act();
    const r = await posts.waitFor({ path, op }, { timeout: UI_MS });
    return { status: r.status, json: r.json, postJson: r.postJson };
  } finally {
    posts.stop();
  }
}

// --- A50.1 ----------------------------------------------------------------------

scenario("A50.1 a synced folder reads as its repository does: its README below its list, its header and rows on GitHub's terms, a link to a page beside it opening here at its heading and one to a path with no page or a page its reader can't read going to GitHub, a file name changed in Bikeshed moving the file there, and a removal there whose banner goes to the folder", { tiers: ["local"], needs: ["github-fake"], timeoutMs: READERS_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  const fake = githubFake(target);
  const tag = caseTag();
  const REPO = "acme/handbook";
  const login = `octo-${tag}`;
  const def = githubScenario({ login, repos: [{ fullName: REPO, visibility: "private", files: [] }] });
  const repo = scenarioRepo(def, REPO);
  const conn = connectionIdOf(repo.id, "main");
  const { sid } = await fake.scenario(def);
  const history = () => fake.history(sid, repo.id);
  const tree = seedTree(tag);
  try {
    // --- 1 ---
    ctx.step("the repository's first push seeds docs/handbook and docs/elsewhere; a new folder of the superadmin's is connected to docs/handbook");
    const root = (await history()).head;
    const seed = await fake.seed(sid, repo.id, { files: tree });
    await deliverPush(ctx, fake, { repoId: repo.id, installationId: repo.installationId, fullName: REPO, before: root, after: seed.commit, login });
    const SA = await castSuperadmin(target, { notifications: false });
    const [R] = await cast(target, ["reader"], { notifications: false });
    const { u, s } = await person(ctx, SA, "superadmin");
    const name = `Handbook ${tag}`;
    const H = await createFolder(s.http, { name, ownerEmail: SA.email, timeoutMs: SEED_MS });
    precondition(H.status === 200 && H.folderId, `create the folder: ${H.status}`);
    await connectFolder(u, fake, sid, { folderId: H.folderId, name, repoId: repo.id, repo: REPO, path: HANDBOOK });
    let docs = await arrived(H.folderId, conn, ["README.md", "travel.md", "visas.md"], "the handbook's three pages come in, synced");
    let now = await settled(ctx, fake, sid, repo.id, conn, docs.map((d) => d.docId), "the import");
    docs = await docsIn(H.folderId);
    const readme = named(docs, "README.md");
    const travel = named(docs, "travel.md");
    const visas = named(docs, "visas.md");
    precondition(
      [readme, travel, visas].every((d) => d.state === "synced" && d.version === "v1") && [readme.path, travel.path, visas.path].join() === [`${HANDBOOK}/README.md`, `${HANDBOOK}/travel.md`, `${HANDBOOK}/visas.md`].join() && now.hist.head === seed.commit,
      `the three came in as v1, each synced at its path, and nothing went back: ${JSON.stringify([docs, now.hist.head])}`,
    );

    ctx.step("the folder shows its README below its list, framed with no script; its header links its directory on GitHub; its rows show the file names");
    // The pointer is written by the pass that settles the import; once the connection holds still it is there, or it never will be.
    const pointer = await eventually(async () => (await readDoc(target, `folders/${H.folderId}`))?.readme ?? false, { timeout: 30 * SECOND, interval: 500, message: "the folder's README pointer" }).catch(() => null);
    await openFolder(u, H.folderId);
    await itemOn(u, { docId: travel.docId }).waitFor({ state: "visible", timeout: UI_MS });
    const shown = await readmeShown(u, 30 * SECOND);
    assert.deepEqual(
      { pointer, shown },
      { pointer: readme.docId, shown: { title: "README.md", sandbox: READING_SANDBOX, src: `/content/${readme.docId}/v1/index.html`, name: "README.md", h1: `Handbook ${tag}`, scripts: 0, below: true } },
      "the folder shows its README below its list, named by its file name, in a frame with the reading sandbox that runs no script",
    );
    const header = u.page.getByRole("link", { name: headerName(HANDBOOK), exact: true });
    // Drawn once the page knows GitHub's address, which it asks the server for.
    const headerLink = await eventually(async () => ((await header.count()) === 1 ? { words: squash(await header.innerText()), href: await header.getAttribute("href"), target: await header.getAttribute("target"), rel: await header.getAttribute("rel") } : false), { timeout: UI_MS, interval: 250, message: "the folder header's link to GitHub" }).catch(() => null);
    assert.deepEqual(headerLink, { words: OPEN_ON_GITHUB, href: onGitHub(fake, REPO, "tree", HANDBOOK), target: "_blank", rel: "noopener noreferrer" }, "the folder's header says Open on GitHub ↗, is named for its path, and is the tree link to its directory, opening beside");
    const rows = {};
    for (const d of [readme, travel, visas]) rows[d.docId] = await fileNameShown(u, d.docId);
    assert.deepEqual(rows, { [readme.docId]: "README.md", [travel.docId]: "travel.md", [visas.docId]: "visas.md" }, "each row shows its page's file name, as GitHub lists the directory");

    // --- 2 ---
    ctx.step("the owner opens the README: the travel link goes to travel.md's page here, and the other, to a path with no page here, to GitHub's blob link");
    let asked = await openAsking(u, readme.docId);
    const blobElsewhere = onGitHub(fake, REPO, "blob", `${ELSEWHERE}/x.md`);
    assert.deepEqual(asked, { asked: true, status: 200, links: { [TO_TRAVEL]: `${pageOf(travel)}#costs`, [TO_ELSEWHERE]: blobElsewhere } }, "the server answers for both links: travel.md's page here at #costs, and GitHub's blob link for a path with no page here");
    const readmeAt = u.page.url();
    const beside = await opensBeside(u, `a[href="${TO_ELSEWHERE}"]`);
    assert.deepEqual([beside, u.page.url()], [blobElsewhere, readmeAt], "the link to a path with no page here opens GitHub's blob link beside the viewer, which stays where it was");
    const pages = u.context.pages().length;
    await u.clickInFrame(`a[href="${TO_TRAVEL}"]`);
    await eventually(async () => {
      const at = new URL(u.page.url());
      return at.pathname === pageOf(travel) && at.hash === "#costs";
    }, { timeout: UI_MS, interval: 200, message: "the app is at travel.md's page, at #costs" });
    await u.waitForFrame({ timeout: UI_MS, match: new RegExp(`/content/${travel.docId}/`) });
    const costs = await eventually(async () => {
      const p = await headingIn(await u.frame(), "h2", "Costs");
      return p && p.y > 0 && p.top >= -5 && p.top <= 60 ? p : false;
    }, { timeout: UI_MS, interval: 200, message: "the Costs heading comes to the top of the frame" }).catch(async () => headingIn(await u.frame(), "h2", "Costs"));
    assert.deepEqual({ pages: u.context.pages().length, scrolled: costs !== null && costs.y > 0, atTop: costs !== null && costs.top >= -5 && costs.top <= 60 }, { pages, scrolled: true, atTop: true }, `the travel link opens travel.md's page in this tab, scrolled to its Costs section: ${JSON.stringify(costs)}`);

    ctx.step("a second folder is connected to docs/elsewhere, and x.md comes in: for the owner, the README's other link now opens x.md's page here");
    const elsewhereName = `Elsewhere ${tag}`;
    const E = await createFolder(s.http, { name: elsewhereName, ownerEmail: SA.email, timeoutMs: SEED_MS });
    precondition(E.status === 200 && E.folderId, `create the second folder: ${E.status}`);
    await connectFolder(u, fake, sid, { folderId: E.folderId, name: elsewhereName, repoId: repo.id, repo: REPO, path: ELSEWHERE });
    const there = await arrived(E.folderId, conn, ["x.md"], "x.md comes in, synced");
    const x = named(there, "x.md");
    now = await settled(ctx, fake, sid, repo.id, conn, [readme.docId, travel.docId, visas.docId, x.docId], "x.md's import");
    asked = await openAsking(u, readme.docId);
    assert.deepEqual(asked, { asked: true, status: 200, links: { [TO_TRAVEL]: `${pageOf(travel)}#costs`, [TO_ELSEWHERE]: pageOf(x) } }, "for the owner, who reads both folders, the link to x.md now opens its page here");

    ctx.step("a second account, who reads the handbook folder but not the other one, opens the README: travel.md opens here, and x.md goes to its file on GitHub");
    const lent = await shareFolder(target, { owner: s, folder: H, account: R, role: "viewer", timeoutMs: SEED_MS });
    precondition(lent.status === 200, `share the handbook folder with the second account: ${lent.status}`);
    await eventually(async () => {
      const [r, t, xd] = await Promise.all([readDoc(target, `docs/${readme.docId}`), readDoc(target, `docs/${travel.docId}`), readDoc(target, `docs/${x.docId}`)]);
      const reads = (d) => (d?.members ?? []).includes(R.email.toLowerCase());
      return reads(r) && reads(t) && !reads(xd);
    }, { timeout: UI_MS, interval: 500, message: "the second account reads the README and travel.md, and not x.md" });
    const { u: reader } = await person(ctx, R, "reader");
    const theirs = await openAsking(reader, readme.docId);
    assert.deepEqual(theirs, { asked: true, status: 200, links: { [TO_TRAVEL]: `${pageOf(travel)}#costs`, [TO_ELSEWHERE]: blobElsewhere } }, "for a reader of the folder who can't read x.md, an unreadable target goes to GitHub: its file there, never its page here, while travel.md, which they can read, opens here");
    const theirsBeside = await opensBeside(reader, `a[href="${TO_ELSEWHERE}"]`);
    assert.equal(theirsBeside, blobElsewhere, "and following it opens GitHub's blob link beside the viewer");

    // --- 3 ---
    ctx.step("the owner renames travel.md to trips.md in the Rename dialog: the name changes here, with no new version and the same address");
    now = await settled(ctx, fake, sid, repo.id, conn, [readme.docId, travel.docId, visas.docId, x.docId], "the readers' openings");
    const before = now.hist.head;
    const travelBefore = await readDoc(target, `docs/${travel.docId}`);
    await openFolder(u, H.folderId);
    await chooseAction(u, { docId: travel.docId }, travel.title, "Rename…");
    const rename = dialogOf(u, "Rename");
    await rename.waitFor({ state: "visible", timeout: UI_MS });
    const field = rename.getByLabel("File name", { exact: true });
    await field.fill("trips.md");
    const saved = await posting(u, "/organize", "fileName", () => rename.getByRole("button", { name: "Save", exact: true }).click());
    await rename.waitFor({ state: "detached", timeout: UI_MS });
    const travelAfter = await readDoc(target, `docs/${travel.docId}`);
    assert.deepEqual(
      { answer: [saved.status, saved.json?.fileName], fileName: travelAfter?.fileName, version: travelAfter?.currentVersion, address: travelAfter?.address ?? null, title: travelAfter?.title },
      { answer: [200, "trips.md"], fileName: "trips.md", version: travelBefore?.currentVersion, address: travelBefore?.address ?? null, title: travelBefore?.title },
      "the file name is the one typed: renamed in Bikeshed with no new version, its address and title as they were",
    );

    ctx.step("the next pass moves the file on GitHub in one commit, and the row says trips.md");
    await eventually(async () => (await history()).head !== before, { timeout: RECONCILE_MS, interval: 1000, message: "the rename reaches GitHub" });
    now = await settled(ctx, fake, sid, repo.id, conn, [readme.docId, travel.docId, visas.docId, x.docId], "the rename's pass");
    const sent = commitsSince(now.hist, before);
    assert.deepEqual(
      sent.map((c) => ({ subject: c.message.split("\n")[0], changed: c.changed })),
      [{ subject: `Move ${HANDBOOK}/travel.md to ${HANDBOOK}/trips.md`, changed: { [`${HANDBOOK}/travel.md`]: null, [`${HANDBOOK}/trips.md`]: gitBlobSha(tree[`${HANDBOOK}/travel.md`]) } }],
      "one commit moves travel.md to trips.md on GitHub, its bytes unchanged",
    );
    const moved = await readDoc(target, `docs/${travel.docId}`);
    assert.deepEqual({ state: moved?.sync?.state, path: moved?.sync?.path, version: moved?.currentVersion, address: moved?.address ?? null }, { state: "synced", path: `${HANDBOOK}/trips.md`, version: travelBefore?.currentVersion, address: travelBefore?.address ?? null }, "synced at its new path, at the version and the address it had");
    await openFolder(u, H.folderId);
    assert.equal(await fileNameShown(u, travel.docId), "trips.md", "its row says trips.md");

    // --- 4 ---
    ctx.step("GitHub removes visas.md, and Bikeshed publishes a new version of it before any pass reads the push: it waits, with nothing of it left on GitHub");
    // The push is not delivered: the new version's own pass reads the branch, as a pass that follows a push would, and no pass
    // reads the removal before Bikeshed's change is there.
    const gone = await fake.push(sid, repo.id, { files: { [`${HANDBOOK}/visas.md`]: null }, message: "Remove the visa page" });
    const V2 = md(`# Visas ${tag}\n\nApply early, and keep a copy.\n`);
    const v2 = await updateUpload(s.http, visas.docId, { body: V2, filename: "visas.md", baseVersion: "v1", expect: 200, timeoutMs: SEED_MS });
    precondition(v2.json?.versionId === "v2", `visas.md's new version from Bikeshed: ${v2.status} ${JSON.stringify(v2.json)}`);
    await eventually(async () => {
      const d = await readDoc(target, `docs/${visas.docId}`);
      return d?.sync?.state === "held" || d?.sync?.state === "conflict" || Boolean(d?.trashed) || (await history()).head !== gone.commit;
    }, { timeout: RECONCILE_MS, interval: 1000, message: "a pass has judged visas.md, removed on GitHub and changed here" });
    now = await settled(ctx, fake, sid, repo.id, conn, [readme.docId, travel.docId, visas.docId, x.docId], "visas.md's removal");
    const held = await readDoc(target, `docs/${visas.docId}`);
    assert.deepEqual(
      { state: held?.sync?.state, reason: held?.sync?.reason, path: held?.sync?.path, detail: held?.sync?.detail ?? null, there: held?.sync?.there ?? null, trashed: Boolean(held?.trashed), version: held?.currentVersion, head: now.hist.head },
      { state: "held", reason: "changed-on-github", path: `${HANDBOOK}/visas.md`, detail: [`${HANDBOOK}/visas.md`], there: [], trashed: false, version: "v2", head: gone.commit },
      "visas.md waits, changed-on-github, its detail naming the path GitHub removed and GitHub holding none of it: never trashed, its new version kept, and nothing put back on GitHub",
    );

    ctx.step("its banner says it was removed, and Open on GitHub ↗ goes to the mapping's folder on GitHub");
    await u.page.goto("about:blank", { timeout: UI_MS });
    await u.goto(`/d/${encodeURIComponent(visas.docId)}`, { timeout: UI_MS });
    await u.page.locator(".viewer-toolbar").first().waitFor({ state: "visible", timeout: UI_MS });
    const banner = u.page.locator(".banner").filter({ hasText: removedFact(`${HANDBOOK}/visas.md`) });
    await banner.waitFor({ state: "visible", timeout: UI_MS });
    // The link is drawn from the record and GitHub's web address, which the page asks for once the banner wants a link.
    const links = await eventually(async () => {
      const all = await banner.getByRole("link").evaluateAll((as) => as.map((a) => ({ name: a.textContent.trim(), href: a.getAttribute("href") })));
      return all.length > 0 ? all : false;
    }, { timeout: 15 * SECOND, interval: 250, message: "the banner's link to GitHub" }).catch(() => []);
    assert.deepEqual(
      { words: squash(await banner.innerText()), links },
      { words: `${removedFact(`${HANDBOOK}/visas.md`)} ${REMOVED_FIX} ${OPEN_ON_GITHUB} ${PUT_BACK_BUTTON} ${MOVE_TO_TRASH_BUTTON}`, links: [{ name: OPEN_ON_GITHUB, href: onGitHub(fake, REPO, "tree", HANDBOOK) }] },
      "its banner says GitHub removed it after Bikeshed last sent it, Open on GitHub ↗ is the tree link to the mapping's folder, never the path GitHub removed, and its owner may put it back or move it to the Trash",
    );

    // --- 5 ---
    ctx.step("Put it back on GitHub: the banner says what comes next, and the next pass puts visas.md back on GitHub as its new version, synced there");
    const posts = u.capture({ paths: ["/github"] });
    let putBackAsked;
    try {
      await banner.getByRole("button", { name: PUT_BACK_BUTTON, exact: true }).click();
      putBackAsked = await posts.waitFor({ path: "/github", op: "putBackDoc" }, { timeout: UI_MS });
    } finally {
      posts.stop();
    }
    assert.equal(putBackAsked.status, 200, `Put it back on GitHub: ${putBackAsked.status} ${JSON.stringify(putBackAsked.json)}`);
    await banner.getByText(PUT_BACK_ASKED, { exact: true }).waitFor({ state: "visible", timeout: UI_MS });
    await eventually(async () => historyFile(await history(), `${HANDBOOK}/visas.md`) !== null, { timeout: RECONCILE_MS, interval: 1000, message: "visas.md is back on GitHub" }).catch(() => undefined);
    now = await settled(ctx, fake, sid, repo.id, conn, [readme.docId, travel.docId, visas.docId, x.docId], "the put back's pass");
    const back = await readDoc(target, `docs/${visas.docId}`);
    assert.deepEqual(
      { file: historyFile(now.hist, `${HANDBOOK}/visas.md`), state: back?.sync?.state, reason: back?.sync?.reason ?? null, path: back?.sync?.path, version: back?.currentVersion, trashed: Boolean(back?.trashed) },
      { file: V2, state: "synced", reason: null, path: `${HANDBOOK}/visas.md`, version: "v2", trashed: false },
      "the next pass puts visas.md back on GitHub with its new version's bytes, and it is synced there, at the version it had",
    );
  } finally {
    await fake.forget(sid).catch(() => undefined);
  }
});

// --- A50.2 ----------------------------------------------------------------------

scenario("A50.2 connecting a folder whose subfolder's name won't work on every computer: the preview refuses it by name with a box to rename it where it stands, asks again once it is renamed there, and the folder connects under the new name", { tiers: ["local"], needs: ["github-fake"], timeoutMs: IN_PLACE_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  const fake = githubFake(target);
  const tag = caseTag();
  const REPO = "acme/policies";
  const login = `octo-${tag}`;
  const def = githubScenario({ login, repos: [{ fullName: REPO, visibility: "private", files: ["README.md"] }] });
  const repo = scenarioRepo(def, REPO);
  const conn = connectionIdOf(repo.id, "main");
  const root = def.installations[0].repositories[0].branches.main;
  const { sid } = await fake.scenario(def);
  const history = () => fake.history(sid, repo.id);
  const BAD = "Notes: old";
  const GOOD = "Notes old";
  try {
    ctx.step(`the superadmin's folder holds a subfolder "${BAD}" with a document in it`);
    const SA = await castSuperadmin(target, { notifications: false });
    const { u, s } = await person(ctx, SA, "superadmin");
    const name = `Policies ${tag}`;
    const F = await createFolder(s.http, { name, ownerEmail: SA.email, timeoutMs: SEED_MS });
    precondition(F.status === 200 && F.folderId, `create the folder: ${F.status}`);
    const N = await createFolder(s.http, { name: BAD, parentId: F.folderId, ownerEmail: SA.email, timeoutMs: SEED_MS });
    precondition(N.status === 200 && N.folderId, `create the subfolder: ${N.status} ${JSON.stringify(N.json)}`);
    const title = `Leave ${tag}`;
    const BYTES = md(`# ${title}\n\nAsk a week ahead.\n`);
    const D = await publish(s.http, { body: BYTES, filename: "notes.md", title, folderId: N.folderId, name: "a50-leave", ownerEmail: SA.email, timeoutMs: SEED_MS });
    precondition(D.versionId === "v1", `publish the document: ${D.status}`);

    ctx.step("Connect to GitHub…: at Ready to connect, the preview refuses the subfolder by name, with a box to rename it");
    await fake.signIn(u, sid);
    await openFolder(u, F.folderId);
    const { menu, labels } = await folderMenu(u, name, CONNECT_ITEM);
    precondition(labels.includes(CONNECT_ITEM), `the owner's menu offers ${CONNECT_ITEM}: ${JSON.stringify(labels)}`);
    await menu.getByRole("menuitem", { name: CONNECT_ITEM, exact: true }).click();
    const dialog = dialogOf(u, connectTitle(name));
    const posts = u.capture({ paths: ["/github", "/organize"] });
    try {
      await dialog.getByRole("button", { name: "Continue on GitHub", exact: true }).click();
      const finished = await posts.waitFor({ path: "/github", op: "finish" }, { timeout: UI_MS });
      precondition(finished.status === 200, `finish: ${finished.status}`);
      await dialog.getByRole("heading", { name: "Where it syncs", exact: true }).waitFor({ timeout: UI_MS });
      await dialog.getByLabel("Repository", { exact: true }).selectOption(String(repo.id));
      await choosePath(dialog, name, "policies");
      await dialog.getByRole("button", { name: "Next", exact: true }).click();
      await dialog.getByRole("heading", { name: "Who can read it", exact: true }).waitFor({ timeout: UI_MS });
      await dialog.getByRole("button", { name: "Next", exact: true }).click();
      await dialog.getByRole("heading", { name: "Ready to connect", exact: true }).waitFor({ timeout: UI_MS });
      const refused = await posts.waitFor({ path: "/github", op: "preview" }, { timeout: UI_MS });
      const box = dialog.getByRole("textbox", { name: `New name for ${BAD}`, exact: true });
      await box.waitFor({ state: "visible", timeout: UI_MS }).catch(() => undefined);
      const notice = dialog.locator(".dialog-notices .banner").filter({ has: u.page.locator(".rename-folders") });
      assert.deepEqual(
        { status: refused.status, folders: refused.json?.folders ?? null, words: (await notice.count()) > 0 ? squash(await notice.locator("p").first().innerText()) : null, why: (await notice.count()) > 0 ? squash(await notice.locator(".rename-folders li .share-sub").first().innerText()) : null, boxes: await box.count() },
        { status: 409, folders: [{ id: N.folderId, name: BAD, why: COLON }], words: renameFirstWords(`${name}/${BAD}`), why: COLON, boxes: 1 },
        "the preview refuses the subfolder's name, saying why, and offers a box to rename it where it stands",
      );

      ctx.step(`renamed "${GOOD}" in its box: the preview is asked again, and gives way to what the folder sends`);
      const mark = posts.mark();
      await box.fill(GOOD);
      await notice.getByRole("button", { name: "Rename", exact: true }).click();
      const renamed = await posts.waitFor({ path: "/organize", op: "rename" }, { since: mark, timeout: UI_MS });
      const again = await posts.waitFor({ path: "/github", op: "preview" }, { since: mark, timeout: 30 * SECOND }).catch(() => null);
      await dialog.getByRole("button", { name: "Connect", exact: true }).waitFor({ state: "visible", timeout: UI_MS });
      await eventually(async () => (await box.count()) === 0, { timeout: 15 * SECOND, interval: 250, message: "the box goes with the refusal" }).catch(() => undefined);
      assert.deepEqual(
        { renamed: [renamed.status, renamed.postJson?.kind, renamed.postJson?.id, renamed.postJson?.name], asked: again?.status ?? null, rows: (again?.json?.rows ?? []).map((r) => [r.folderId, r.refusal ?? null]), boxes: await box.count() },
        { renamed: [200, "folder", N.folderId, GOOD], asked: 200, rows: [[F.folderId, null]], boxes: 0 },
        "the folder is renamed where it stands, then the preview is asked again and the refusal gives way to what the folder sends",
      );

      ctx.step("Connect: the folder connects, and its document reaches GitHub under the subfolder's new name");
      await dialog.getByRole("button", { name: "Connect", exact: true }).click();
      const connected = await posts.waitFor({ path: "/github", op: "connect" }, { since: mark, timeout: UI_MS });
      precondition(connected.status === 200, `connect: ${connected.status} ${JSON.stringify(connected.json)}`);
    } finally {
      posts.stop();
    }
    await dialog.getByRole("status").filter({ hasText: connectedLine(name, REPO, "main") }).waitFor({ timeout: RECONCILE_MS });
    await dialog.getByRole("button", { name: "Done", exact: true }).click();
    const at = `policies/${GOOD}/${seeded(title, ".md")}`;
    await eventually(async () => (await history()).head !== root.sha, { timeout: RECONCILE_MS, interval: 1000, message: "the first commit lands on main" });
    const now = await settled(ctx, fake, sid, repo.id, conn, [D.docId], "the first pass");
    const sub = await readDoc(target, `folders/${N.folderId}`);
    assert.deepEqual(
      { folder: sub?.name, file: historyFile(now.hist, at), state: now.docs[0]?.sync?.state ?? null, path: now.docs[0]?.sync?.path ?? null },
      { folder: GOOD, file: BYTES, state: "synced", path: at },
      "the subfolder keeps its new name, and its document is on GitHub under it",
    );
  } finally {
    await fake.forget(sid).catch(() => undefined);
  }
});
