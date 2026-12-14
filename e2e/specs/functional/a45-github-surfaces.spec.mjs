// SPDX-License-Identifier: Apache-2.0
// A45 What people see of a synced folder, end to end in a real browser against the stack's fake GitHub: chips and rollups wherever it is listed, the fix told only to those who can act, Syncing until GitHub has a version, Share's and Move's GitHub words, and no status left on a document trashed with its subfolder (SPEC §27).

/**
 * One case (needs `github-fake`: build the stack with --github-fake). The
 * stack's superadmin owns everything and works through the real pages; a
 * second account reads the synced folder. New versions go up over the
 * owner's session, as the app's own upload sends them, and a change on
 * GitHub through the fake's control port, as a person's push makes one.
 * Every step that reads a record first waits until the connection holds
 * still (lib/github-case.mjs settled). The words asserted are the stage's
 * copy, as app/src/workspace/sync.ts says them.
 *
 *   1. A folder, inside a folder of its own, holds three Markdown documents
 *      and a subfolder holding a fourth. One of the three also has an
 *      AGENTS.md holding a token-shaped string made at run time (planted
 *      through the Admin SDK beside its published version, as one made
 *      before publishing refused it would hold it), so it is refused,
 *      `credential`, from the first pass. The folder is shared with the
 *      reader, and connected to a private repository on the fake.
 *   2. GitHub changes one document's file, then Bikeshed publishes a new
 *      version of it, so it is a conflict, `changed-on-github`, its copy in
 *      a pull request. In the folder's parent, the root's card says GitHub
 *      and "2 need attention"; inside the folder, where everything that is
 *      fine is left unmarked, the synced card and the subfolder wear no
 *      chip, the conflict ⑂ and its pull request's number and the refused
 *      one "Refused", each with its fact, the credential's naming no file;
 *      in Recent, which never goes quiet, the synced document says "GitHub".
 *   3. The owner opens the conflict: its banner says the fact, then the
 *      fix, and Open pull request #n goes to the pull request on the fake,
 *      with Open on GitHub ↗ beside it to GitHub's copy. On a phone, 390
 *      wide, each of the banner's two buttons keeps its words whole, inside
 *      it and the banner, clear of the sentence and of the other.
 *   4. The reader opens it: the chip and its fact, and no banner.
 *   5. A new version of the synced document, with the reader on it: the
 *      chip reads "Syncing", then "GitHub" again, drawn only after the
 *      fake had the commit holding that version. Its owner's ⋮, at 1280 ×
 *      800, is eleven rows in five groups, with Download › and Settings ›
 *      a step in, no version and nothing the toolbar shows, all of it on
 *      screen with no scrolling, and its one Open on GitHub ↗ goes to the
 *      document's file on the branch (ADR 0057).
 *   6. Share on the synced document has the GitHub row: the repository,
 *      and who reads it there, in the private words.
 *   7. Move, with a folder outside the tree chosen: the out-of hint. Cancel.
 *   8. The subfolder goes to the Trash from its card. Its document leaves
 *      GitHub, and its `sync` holds only its marker, `root` and `conn`
 *      (M-7); the Trash says, on the subfolder's row and on its
 *      document's, that it left GitHub with it.
 *
 * Negative controls (e2e/patches/controls-a45-*, each on a --github-fake
 * stack): `loud-inside` has the chips ignore `quiet`, so the synced card
 * and the subfolder inside the folder say GitHub and step 2 fails on "the
 * synced card and the subfolder none"; `banner-to-readers` gives the
 * banner to every reader, and step 4 fails on "and its fact, and no
 * banner"; `syncing-honest` has the chip say GitHub for a synced record
 * whatever version GitHub holds, so the viewer never reads Syncing and step
 * 5 fails on "reads Syncing, then GitHub"; and `stale-status` reverts the
 * server's clearing of a gone document the walk didn't list, and step 8
 * fails on "keeps its marker and that it was sent, and no status (M-7)";
 * and `banner-squeeze` lets a banner's button shrink with its sentence
 * again, so on a phone the touch floor squeezes it and its label spills out
 * over the sentence, and step 3 fails on "keeps its words whole, inside it
 * and the banner, clear of the sentence". Five in all.
 *
 * When the stack does not answer: the case declares inconclusiveOnCaseTimeout
 * and inconclusiveOnRequestStall, so Hosting's cut-off ends it INCONCLUSIVE.
 * Assertions are never excused.
 */

import assert from "node:assert/strict";
import { after } from "node:test";
import { isDeepStrictEqual } from "node:util";
import { currentTarget, precondition, scenario } from "../../lib/test.mjs";
import { cast, castSuperadmin, rand4, runTag } from "../../lib/accounts.mjs";
import { createFolder, publish, publishZip, updateUpload } from "../../lib/seed.mjs";
import { shareFolder } from "../../lib/grant.mjs";
import { closeAdmin, readDoc } from "../../lib/admin.mjs";
import { eventually } from "../../lib/assert.mjs";
import { commitsSince, connectionIdOf, gitBlobSha, githubFake, githubScenario, historyFile, scenarioRepo } from "../../lib/github-fake.mjs";
import { chooseAction, connectFolder, dialogOf, itemOn, openFolder, person, plantFile, RECONCILE_MS, seeded, settled as settledOn, tokenShaped, UI_MS } from "../../lib/github-case.mjs";

const target = currentTarget();
after(() => (target ? closeAdmin(target) : undefined));

const SECOND = 1000;
/** The case: three sign-ins, seeding, the round trip and eight steps, three of them with a pass on a loaded stack. */
const CASE_MS = 1500 * SECOND;
export const E2E_FILE_TIMEOUT_MS = 1500 * SECOND;

// --- what the product says: the stage's copy, as app/src/workspace/sync.ts says it ---

const onGitHubIn = (repo) => `On GitHub in ${repo}.`;
const needAttention = (n) => (n === 1 ? "1 needs attention" : `${n} need attention`);
const rollupWhy = (n, name) => (n === 1 ? `1 item in ${name} needs attention: a document that isn't on GitHub as it is here, or a page on GitHub that didn't come in.` : `${n} items in ${name} need attention: documents that aren't on GitHub as they are here, or pages on GitHub that didn't come in.`);
/** A conflict's fact, its pull request's number known, its fix, and its chip's accessible name (app/src/workspace/sync.ts). */
const conflictFact = (n) => `It changed in Bikeshed and on GitHub. Pull request #${n} on GitHub has Bikeshed's copy.`;
const CONFLICT_FIX = "Merge it to keep Bikeshed's changes, or close it to keep GitHub's.";
const conflictName = (n) => `Changed on both sides, in pull request #${n}`;
/** A credential's chip names no file: every member sees it, and the file holds a secret. */
const CREDENTIAL_CHIP = "A file looks like it holds a key or token, so none of this document goes to GitHub.";
const SYNCING = "This version is on its way to GitHub.";
const PRIVATE = "Private: only the people with access to it on GitHub can read it.";
const outOf = (name, repo) => `Moving it out of ${name} removes it from ${repo} on GitHub. GitHub's history keeps it.`;
const TRASH_LINE = "Removed from GitHub with it. Restore sends it back.";
/** A conflict's first button, before Open on GitHub ↗ to GitHub's copy (app/src/workspace/sync.ts pullButton). */
const openPull = (n) => `Open pull request #${n}`;
const OPEN_ON_GITHUB = "Open on GitHub ↗";
/** A phone: on a touch screen base.css gives every target a 44 px floor, which is what squeezed a banner's button. */
const PHONE = { width: 390, height: 844, touch: true };

// --- helpers --------------------------------------------------------------------

const caseTag = () => `${runTag(target.runId)}-${rand4()}`;
const md = (title, words) => Buffer.from(`# ${title}\n\n${words}\n`, "utf8");
const squash = (text) => text.replace(/\s+/g, " ").trim();

/** Until the connection holds still (lib/github-case.mjs settled), on this stack. */
const settled = (ctx, fake, sid, repoId, conn, docIds, what) => settledOn(ctx, target, fake, sid, repoId, conn, docIds, what);

/** What a document's status says: {state, reason, path, detail, version}, each null when absent. */
const statusOf = (data) => (data?.sync ? { state: data.sync.state ?? null, reason: data.sync.reason ?? null, path: data.sync.path ?? null, detail: data.sync.detail ?? null, version: data.sync.version ?? null } : null);

/** Every sync chip inside `scope`, in order: {kind, label, explanation}, from `data-sync`, the accessible name and the sentence a tap shows. */
const chipsOf = (scope) => scope.locator(".sync-chip").evaluateAll((els) => els.map((e) => ({ kind: e.getAttribute("data-sync"), label: e.getAttribute("aria-label"), explanation: e.getAttribute("title") })));

/** The viewer's own chip, in its toolbar. */
const toolbarChip = (u) => u.page.locator(".viewer-toolbar .sync-chip");

/** A document's viewer, loaded afresh, its chip there. */
async function openDoc(u, docId) {
  await u.page.goto("about:blank", { timeout: UI_MS });
  await u.goto(`/d/${encodeURIComponent(docId)}`, { timeout: UI_MS });
  await toolbarChip(u).waitFor({ state: "visible", timeout: UI_MS });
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

/**
 * In the page, for a banner: for each of its buttons, in order, whether its
 * label is whole (nothing scrolls inside the button), the button lies inside
 * the banner, and the label's ink is clear of the sentence; and which
 * buttons overlap another, by their labels; with the boxes that decided it.
 */
function buttonFit(banner) {
  const sentence = banner.querySelector(":scope > span");
  const box = banner.getBoundingClientRect();
  const s = sentence.getBoundingClientRect();
  const r = (v) => Math.round(v);
  const apart = (a, b) => a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom;
  const buttons = [...banner.querySelectorAll(":scope > .btn")].map((button) => {
    const range = document.createRange();
    range.selectNodeContents(button);
    const ink = range.getBoundingClientRect();
    const b = button.getBoundingClientRect();
    return {
      label: button.textContent,
      whole: button.scrollWidth <= button.clientWidth,
      insideBanner: b.left >= box.left && b.right <= box.right && b.top >= box.top && b.bottom <= box.bottom,
      clearOfSentence: apart(ink, s),
      rect: b,
      button: { left: r(b.left), right: r(b.right), top: r(b.top), bottom: r(b.bottom), scrollWidth: button.scrollWidth, clientWidth: button.clientWidth },
      ink: { left: r(ink.left), right: r(ink.right) },
    };
  });
  const overlapping = [];
  for (let i = 0; i < buttons.length; i++) for (let j = i + 1; j < buttons.length; j++) if (!apart(buttons[i].rect, buttons[j].rect)) overlapping.push([buttons[i].label, buttons[j].label]);
  return {
    width: window.innerWidth,
    buttons: buttons.map(({ rect: _rect, ...b }) => b),
    overlapping,
    sentence: { left: r(s.left), right: r(s.right), top: r(s.top), bottom: r(s.bottom) },
    banner: { left: r(box.left), right: r(box.right) },
  };
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Watch every banner a user's page shows that says any of `words`, from the
 * next document's first script (User.watchFor): a page that must show none
 * is judged on every render, never on a poll between two.
 */
const watchBanners = (u, words) => u.watchFor(".banner", new RegExp(words.map(escapeRe).join("|")));

/**
 * From now on, every state the viewer's chip takes, kept in the page:
 * [{t, kind, label, explanation}], a new entry only when it changes, `kind`
 * null while there is none. Answers a reader of the list so far, which is
 * null should the page have been loaded again since.
 */
async function recordChip(page) {
  await page.evaluate(() => {
    const read = () => {
      const c = document.querySelector(".viewer-toolbar .sync-chip");
      return c ? { kind: c.getAttribute("data-sync"), label: c.getAttribute("aria-label"), explanation: c.getAttribute("title") } : { kind: null };
    };
    const seen = [];
    let last = null;
    const note = () => {
      const v = read();
      const key = JSON.stringify(v);
      if (key === last) return;
      last = key;
      seen.push({ t: Date.now(), ...v });
    };
    note();
    new MutationObserver(note).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-sync", "aria-label", "title"] });
    window.__e2eSyncChip = seen;
  });
  return () => page.evaluate(() => window.__e2eSyncChip ?? null);
}

/** The kinds a chip log went through, nulls left out and each run of one kind said once. */
const kindsOf = (log) => log.map((e) => e.kind).filter((k) => k !== null).filter((k, i, all) => i === 0 || all[i - 1] !== k);

// --- A45.1 ----------------------------------------------------------------------

scenario("A45.1 a synced folder's state shows wherever it is listed: the root's card counts what needs attention, inside it only what isn't on GitHub wears a chip, Recent says GitHub, the owner is told the fact then the fix and a reader the fact alone, a new version reads Syncing until GitHub has it, Share and Move say what GitHub means, and a document trashed with its subfolder keeps no status", { tiers: ["local"], needs: ["github-fake"], timeoutMs: CASE_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  const fake = githubFake(target);
  const tag = caseTag();
  const shelf = `Shelf ${tag}`;
  const name = `Wiki ${tag}`;
  const sub = `Archive ${tag}`;
  const REPO = "acme/team-wiki";
  const def = githubScenario({ login: `octo-${tag}`, repos: [{ fullName: REPO, visibility: "private", files: ["README.md"] }] });
  const repo = scenarioRepo(def, REPO);
  const conn = connectionIdOf(repo.id, "main");
  const root = def.installations[0].repositories[0].branches.main;
  const { sid } = await fake.scenario(def);
  const history = () => fake.history(sid, repo.id);
  try {
    // --- 1 ---
    ctx.step("the superadmin's folder, inside a folder of its own, holds three documents, one with a credential in its AGENTS.md, and a subfolder holding a fourth; a second account reads it");
    const SA = await castSuperadmin(target, { notifications: false });
    const [R] = await cast(target, ["reader"], { notifications: false });
    const { u, s } = await person(ctx, SA, "superadmin");
    const seedMs = 150 * SECOND;
    const P = await createFolder(s.http, { name: shelf, ownerEmail: SA.email, timeoutMs: seedMs });
    precondition(P.status === 200 && P.folderId, `create the parent folder: ${P.status}`);
    const F = await createFolder(s.http, { name, parentId: P.folderId, ownerEmail: SA.email, timeoutMs: seedMs });
    precondition(F.status === 200 && F.folderId, `create the folder: ${F.status}`);
    const S = await createFolder(s.http, { name: sub, parentId: F.folderId, ownerEmail: SA.email, timeoutMs: seedMs });
    precondition(S.status === 200 && S.folderId, `create the subfolder: ${S.status}`);

    const aTitle = `Welcome ${tag}`;
    const A_MD = [md(aTitle, "What a new person reads first."), md(aTitle, "What a new person reads first, now with a map.")];
    const A = await publish(s.http, { body: A_MD[0], filename: "notes.md", title: aTitle, folderId: F.folderId, name: "a45-welcome", ownerEmail: SA.email, timeoutMs: seedMs });
    precondition(A.versionId === "v1", `publish the document that stays synced: ${A.status} ${JSON.stringify(A.json)}`);
    const bTitle = `Field guide ${tag}`;
    const B_MD = [md(bTitle, "The first edition."), md(bTitle, "The second edition, from Bikeshed.")];
    const PUSHED = md(bTitle, "Edited on GitHub.");
    const B = await publish(s.http, { body: B_MD[0], filename: "notes.md", title: bTitle, folderId: F.folderId, name: "a45-guide", ownerEmail: SA.email, timeoutMs: seedMs });
    precondition(B.versionId === "v1", `publish the document GitHub will change: ${B.status} ${JSON.stringify(B.json)}`);
    const cTitle = `Deploy keys ${tag}`;
    const C = await publishZip(s.http, { "index.md": `# ${cTitle}\n\nHow we ship.\n`, "AGENTS.md": "Read the runbook first.\n" }, { title: cTitle, folderId: F.folderId, name: "a45-keys", ownerEmail: SA.email, timeoutMs: seedMs });
    precondition(C.versionId === "v1", `publish the document with an AGENTS.md: ${C.status} ${JSON.stringify(C.json)}`);
    // Publishing refuses a credential (SPEC §26), so it goes in beside the version; made here and now, so nothing token-shaped is ever committed.
    await plantFile(target, C.docId, "AGENTS.md", Buffer.from(`Deploy with ${tokenShaped()}\n`, "utf8"));
    const dTitle = `Old notes ${tag}`;
    const D = await publish(s.http, { body: md(dTitle, "Kept for the record."), filename: "notes.md", title: dTitle, folderId: S.folderId, name: "a45-old", ownerEmail: SA.email, timeoutMs: seedMs });
    precondition(D.versionId === "v1", `publish the subfolder's document: ${D.status} ${JSON.stringify(D.json)}`);
    const shared = await shareFolder(target, { owner: s, folder: F, account: R, role: "viewer", timeoutMs: seedMs });
    precondition(shared.status === 200, `share the folder with the reader: ${shared.status}`);

    ctx.step(`connect it to ${REPO}, wiki, on main, through the fake GitHub's round trip`);
    await connectFolder(u, fake, sid, { folderId: F.folderId, name, repoId: repo.id, repo: REPO, path: "wiki" });
    await eventually(async () => (await history()).head !== root.sha, { timeout: RECONCILE_MS, interval: 1000, message: "the first commit lands on main" });
    const docIds = [A.docId, B.docId, C.docId, D.docId];
    const A_PATH = `wiki/${seeded(aTitle, ".md")}`;
    const B_PATH = `wiki/${seeded(bTitle, ".md")}`;
    const C_DIR = `wiki/${seeded(cTitle, "")}`;
    const D_PATH = `wiki/${sub}/${seeded(dTitle, ".md")}`;
    let now = await settled(ctx, fake, sid, repo.id, conn, docIds, "the first pass");
    precondition(now.docs.map((d) => d?.sync?.state ?? null).join() === "synced,synced,refused,synced", `the first pass sent three and refused the credential: ${JSON.stringify(now.docs.map(statusOf))}`);

    // --- 2 ---
    ctx.step("GitHub changes one document's file, then Bikeshed publishes a new version of it: a conflict, its copy in a pull request");
    const pushed = await fake.push(sid, repo.id, { files: { [B_PATH]: PUSHED }, message: "Fix a typo in the field guide" });
    const bV2 = await updateUpload(s.http, B.docId, { body: B_MD[1], filename: "notes.md", baseVersion: "v1", expect: 200, timeoutMs: seedMs });
    precondition(bV2.json?.versionId === "v2", `the changed document's new version: ${bV2.status} ${JSON.stringify(bV2.json)}`);
    await eventually(async () => (await readDoc(target, `docs/${B.docId}`))?.sync?.pr !== undefined, { timeout: RECONCILE_MS, interval: 1000, message: "a pass has opened the conflict's pull request" });
    now = await settled(ctx, fake, sid, repo.id, conn, docIds, "the conflict's pass");
    const bPr = now.docs[1]?.sync?.pr;
    assert.equal(now.hist.head, pushed.commit, "nothing is written over GitHub's change");
    assert.deepEqual(now.docs.map(statusOf), [
      { state: "synced", reason: null, path: A_PATH, detail: null, version: "v1" },
      { state: "conflict", reason: "changed-on-github", path: B_PATH, detail: [B_PATH], version: "v1" },
      { state: "refused", reason: "credential", path: C_DIR, detail: [`${C_DIR}/AGENTS.md`], version: null },
      { state: "synced", reason: null, path: D_PATH, detail: null, version: "v1" },
    ], "the records the screens read: two synced at their current version, one a conflict and one refused, each naming its file");
    assert.deepEqual(now.docs[1]?.sync?.there, [B_PATH], "the conflict's status says where GitHub has it: its file, where it was");
    assert.deepEqual((await fake.pulls(sid, repo.id)).pulls.map((p) => [p.number, p.state, p.base]), [[bPr, "open", "main"]], "the conflict's pull request is open into main");
    const rootSync = (await readDoc(target, `folders/${F.folderId}`))?.sync;
    assert.deepEqual([rootSync?.visibility, rootSync?.attention?.count], ["private", 2], "the root says who reads the repository, and that two of its documents need attention");

    ctx.step("in the folder's parent, the root's card says GitHub and 2 need attention");
    await openFolder(u, P.folderId);
    const rootCard = itemOn(u, { folderId: F.folderId });
    await rootCard.locator('.sync-chip[data-sync="attention"]').waitFor({ state: "visible", timeout: UI_MS });
    assert.deepEqual(await chipsOf(rootCard), [
      { kind: "github", label: "GitHub", explanation: onGitHubIn(REPO) },
      { kind: "attention", label: needAttention(2), explanation: rollupWhy(2, name) },
    ], "the root's card in its parent: GitHub, then 2 need attention");

    ctx.step("inside the folder, the synced card and the subfolder wear no chip, the conflict ⑂ and its number, and the refused one Refused");
    await openFolder(u, F.folderId);
    await itemOn(u, { docId: B.docId }).locator('.sync-chip[data-sync="conflict"]').waitFor({ state: "visible", timeout: UI_MS });
    await itemOn(u, { docId: C.docId }).locator('.sync-chip[data-sync="refused"]').waitFor({ state: "visible", timeout: UI_MS });
    // All four come from the one listing the page holds, so with the two chips drawn, the other two are as they will stay.
    const inside = {
      synced: await chipsOf(itemOn(u, { docId: A.docId })),
      conflict: await chipsOf(itemOn(u, { docId: B.docId })),
      refused: await chipsOf(itemOn(u, { docId: C.docId })),
      subfolder: await chipsOf(itemOn(u, { folderId: S.folderId })),
    };
    assert.deepEqual(inside, {
      synced: [],
      conflict: [{ kind: "conflict", label: conflictName(bPr), explanation: conflictFact(bPr) }],
      refused: [{ kind: "refused", label: "Refused", explanation: CREDENTIAL_CHIP }],
      subfolder: [],
    }, "inside a connected folder only what isn't on GitHub wears a chip: the synced card and the subfolder none, the conflict its pull request's number and the refused one Refused, each with its fact, the credential's naming no file");

    ctx.step("in Recent, the synced document says GitHub");
    await u.page.goto("about:blank", { timeout: UI_MS });
    await u.goto("/", { timeout: UI_MS });
    await u.page.getByRole("heading", { level: 1, name: "Recent" }).waitFor({ timeout: UI_MS });
    const recentRow = await listed(u, A.docId);
    await recentRow.locator(".sync-chip").first().waitFor({ state: "visible", timeout: UI_MS });
    assert.deepEqual(await chipsOf(recentRow), [{ kind: "github", label: "GitHub", explanation: onGitHubIn(REPO) }], "Recent never goes quiet: the synced document says GitHub");

    // --- 3 ---
    ctx.step("the owner opens the conflict: the banner says the fact, then the fix, and opens its pull request, and GitHub's copy beside it, on the fake GitHub");
    await openDoc(u, B.docId);
    assert.deepEqual(await chipsOf(u.page.locator(".viewer-toolbar")), [{ kind: "conflict", label: conflictName(bPr), explanation: conflictFact(bPr) }], "the owner's chip: ⑂ and its number, with its fact");
    const banner = u.page.locator(".banner").filter({ hasText: conflictFact(bPr) });
    await banner.waitFor({ state: "visible", timeout: UI_MS });
    const link = banner.getByRole("link", { name: openPull(bPr), exact: true });
    await link.waitFor({ state: "visible", timeout: UI_MS });
    const copy = banner.getByRole("link", { name: OPEN_ON_GITHUB, exact: true });
    await copy.waitFor({ state: "visible", timeout: UI_MS });
    assert.equal(squash(await banner.innerText()), `${conflictFact(bPr)} ${CONFLICT_FIX} ${openPull(bPr)} ${OPEN_ON_GITHUB}`, "the owner's banner: the fact, then the fix, then its pull request, then GitHub's copy");
    const href = new URL(await link.getAttribute("href"));
    const there = `/${[...REPO.split("/"), "pull", String(bPr)].map(encodeURIComponent).join("/")}`;
    assert.deepEqual([href.origin, href.pathname], [fake.origin, there], "Open pull request goes to the pull request, on the fake GitHub's address the server gave");
    const copyHref = new URL(await copy.getAttribute("href"));
    const copyAt = `/${[...REPO.split("/"), "tree", "main", ...B_PATH.split("/")].map(encodeURIComponent).join("/")}`;
    assert.deepEqual([copyHref.origin, copyHref.pathname], [fake.origin, copyAt], "Open on GitHub ↗ goes to GitHub's copy, its file on main (ruling 5a-R44)");

    ctx.step("the owner opens it on a phone, 390 wide, where the touch floor applies: the banner's two buttons and their labels");
    const phone = await ctx.users.user({ name: "superadmin-phone", device: PHONE });
    await phone.signInUi(SA.email, SA.password, { timeout: UI_MS });
    await openDoc(phone, B.docId);
    const phoneBanner = phone.page.locator(".banner").filter({ hasText: conflictFact(bPr) });
    await phoneBanner.getByRole("link", { name: openPull(bPr), exact: true }).waitFor({ state: "visible", timeout: UI_MS });
    await phoneBanner.getByRole("link", { name: OPEN_ON_GITHUB, exact: true }).waitFor({ state: "visible", timeout: UI_MS });
    const fit = await phoneBanner.evaluate(buttonFit);
    // Both buttons, the pull request and GitHub's copy, each whole, inside the banner and clear of the sentence, and of each other.
    assert.deepEqual(
      { buttons: fit.buttons.map((b) => ({ label: b.label, whole: b.whole, insideBanner: b.insideBanner, clearOfSentence: b.clearOfSentence })), overlapping: fit.overlapping },
      { buttons: [openPull(bPr), OPEN_ON_GITHUB].map((label) => ({ label, whole: true, insideBanner: true, clearOfSentence: true })), overlapping: [] },
      `on a phone each of the banner's buttons keeps its words whole, inside it and the banner, clear of the sentence and of the other: ${JSON.stringify(fit)}`,
    );

    // --- 4 ---
    ctx.step("the reader opens it: the chip and its fact, and no banner");
    const reader = await person(ctx, R, "reader");
    const banners = await watchBanners(reader.u, [conflictFact(bPr), CONFLICT_FIX]);
    await openDoc(reader.u, B.docId);
    // The chip and the banner are drawn from one record in one render (app/src/viewer/useSyncNotice.ts): once the chip says its fact,
    // a banner the reader was given would have been drawn with it.
    await reader.u.page.locator(`.viewer-toolbar .sync-chip[data-sync="conflict"][title="${conflictFact(bPr)}"]`).waitFor({ state: "visible", timeout: UI_MS });
    assert.deepEqual(await chipsOf(reader.u.page.locator(".viewer-toolbar")), [{ kind: "conflict", label: conflictName(bPr), explanation: conflictFact(bPr) }], "the reader's chip: ⑂ and its number, with its fact");
    assert.deepEqual((await banners.stop()).map((b) => squash(b.text)), [], "a reader sees the chip and its fact, and no banner: only an owner or an editor is told how to fix it");

    // --- 5 ---
    ctx.step("a new version of the synced document, with the reader on it: Syncing, then GitHub once the fake has the commit");
    await openDoc(reader.u, A.docId);
    await reader.u.page.locator('.viewer-toolbar .sync-chip[data-sync="github"]').waitFor({ state: "visible", timeout: UI_MS });
    const chipLog = await recordChip(reader.u.page);
    const headBefore = (await history()).head;
    const aV2 = await updateUpload(s.http, A.docId, { body: A_MD[1], filename: "notes.md", baseVersion: "v1", expect: 200, timeoutMs: seedMs });
    precondition(aV2.json?.versionId === "v2", `the synced document's new version: ${aV2.status} ${JSON.stringify(aV2.json)}`);
    const log = await eventually(async () => {
      const seen = await chipLog();
      if (!Array.isArray(seen)) return false;
      const kinds = kindsOf(seen);
      const at = kinds.indexOf("syncing");
      return at >= 0 && kinds.slice(at + 1).includes("github") ? seen : false;
    }, { timeout: RECONCILE_MS, interval: 500, message: "the reader's chip reads Syncing, then GitHub, on a page not loaded again meanwhile" });
    ctx.ev.json("reader-chip", log);
    const sent = commitsSince(await history(), headBefore).find((c) => c.changed?.[A_PATH] === gitBlobSha(A_MD[1]));
    assert.ok(sent, "the fake has the commit holding the new version");
    assert.deepEqual(kindsOf(log), ["github", "syncing", "github"], "the reader's chip: GitHub, Syncing while the version is on its way, then GitHub");
    const syncing = log.find((e) => e.kind === "syncing");
    assert.deepEqual([syncing.label, syncing.explanation], ["Syncing", SYNCING]);
    const back = log.filter((e) => e.kind === "github").at(-1);
    assert.deepEqual([back.label, back.explanation], ["GitHub", onGitHubIn(REPO)]);
    assert.ok(Date.parse(sent.at) <= back.t, `GitHub again only once the fake had the commit: committed ${sent.at}, drawn ${new Date(back.t).toISOString()}`);
    assert.deepEqual(historyFile(await history(), A_PATH), A_MD[1], "and GitHub's file holds the new version");

    ctx.step("the owner's ⋮ on the synced Markdown document, at 1280 × 800: eleven rows in five groups, Download › and Settings › a step in, no version and nothing the toolbar shows, all on screen with no scrolling");
    await openDoc(u, A.docId);
    await u.page.locator('.viewer-toolbar .sync-chip[data-sync="github"]').waitFor({ state: "visible", timeout: UI_MS });
    precondition(isDeepStrictEqual(u.page.viewportSize(), { width: 1280, height: 800 }), `the owner's page is 1280 × 800: ${JSON.stringify(u.page.viewportSize())}`);
    // The record, then GitHub's web address, arrive after the frame: Activity… waits on one and Open on GitHub ↗ on the other.
    const more = await eventually(async () => {
      const m = await u.moreMenu({ timeout: UI_MS });
      return m.labels.includes("Activity…") && m.labels.includes(OPEN_ON_GITHUB) ? m : false;
    }, { timeout: UI_MS, interval: 1000, message: `the owner's ⋮ offers Activity… and ${OPEN_ON_GITHUB}` });
    ctx.ev.json("owner-more-menu", more.groups);
    assert.deepEqual(more.groups.filter((g) => !g.submenu).map((g) => g.items.map((i) => i.label)), [
      ["Download", "Hide comments and cursors"],
      ["Rename…", "Upload a new version…", "Settings"],
      ["Fork…", "Make a template from this…"],
      ["Details and versions…", "Activity…", OPEN_ON_GITHUB],
      ["Move to Trash"],
    ], "the owner's ⋮: eleven rows in five groups, no version, and no Share… beside the Share button");
    assert.deepEqual(
      Object.fromEntries(more.groups.filter((g) => g.submenu).map((g) => [g.heading, g.items.map((i) => i.label)])),
      { Download: ["Rendered HTML", "Markdown source", "All files (.zip)", "Image…"], Settings: ["Design…", "Instructions for agents…", "Marking on exports…"] },
      "Download › and Settings ›, a step in",
    );
    await u.page.locator('.viewer-toolbar [aria-label="More actions"]').first().click();
    const panel = u.page.locator('[role="menu"][aria-label="More actions"]');
    await panel.waitFor({ state: "visible", timeout: UI_MS });
    const box = await panel.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { height: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), scrolls: el.scrollHeight > el.clientHeight + 1, viewport: innerHeight };
    });
    await u.page.keyboard.press("Escape");
    await panel.waitFor({ state: "detached", timeout: UI_MS });
    ctx.ev.json("owner-more-menu-box", box);
    assert.ok(box.height <= 400 && !box.scrolls && box.top >= 0 && box.bottom <= box.viewport, `the whole menu is on screen, at most 400 px tall and not scrolling: ${JSON.stringify(box)}`);

    ctx.step("its one Open on GitHub ↗ goes to the document's file on main, where GitHub's own Edit and History are");
    const opening = u.context.waitForEvent("page", { timeout: 30 * SECOND });
    await u.chooseMenu(OPEN_ON_GITHUB, { timeout: UI_MS });
    const beside = await opening;
    let landed;
    try {
      landed = await eventually(async () => (beside.url() !== "about:blank" && beside.url() !== "" ? beside.url() : false), { timeout: 30 * SECOND, interval: 200, message: "the page beside has an address" });
    } finally {
      await beside.close().catch(() => undefined);
    }
    assert.equal(landed, `${fake.origin}/${REPO}/blob/main/${A_PATH}`, "Open on GitHub ↗ goes to the document's file");

    // --- 6 ---
    ctx.step("Share on the synced document has the GitHub row, in the private words");
    await openFolder(u, F.folderId);
    await chooseAction(u, { docId: A.docId }, aTitle, "Share…");
    const share = dialogOf(u, `Share “${aTitle}”`);
    const row = share.locator("[data-github]");
    await row.waitFor({ state: "visible", timeout: UI_MS });
    assert.deepEqual([squash(await row.locator(".share-name").innerText()), squash(await row.locator(".share-sub").innerText())], [`${REPO} on GitHub`, PRIVATE], "Share names the repository, and who reads it there");
    await share.getByRole("button", { name: "Close", exact: true }).click();
    await share.waitFor({ state: "detached", timeout: UI_MS });

    // --- 7 ---
    ctx.step("Move, with a folder outside the tree chosen: the out-of hint; Cancel");
    await chooseAction(u, { docId: A.docId }, aTitle, "Move…");
    const move = dialogOf(u, `Move “${aTitle}”`);
    await move.getByRole("option", { name: shelf, exact: true }).click();
    const hint = move.locator("[data-github-move]");
    await hint.first().waitFor({ state: "visible", timeout: UI_MS });
    assert.deepEqual((await hint.allInnerTexts()).map(squash), [outOf(name, REPO)], "choosing a folder outside the tree says the document leaves GitHub, and its history stays");
    await move.getByRole("button", { name: "Cancel", exact: true }).click();
    await move.waitFor({ state: "detached", timeout: UI_MS });
    precondition((await readDoc(target, `docs/${A.docId}`))?.folderId === F.folderId, "Cancel moved nothing");

    // --- 8 ---
    ctx.step("the subfolder goes to the Trash from its card: its document leaves GitHub, keeping its marker and no status");
    await openFolder(u, F.folderId);
    const asked = await u.answerDialog(() => chooseAction(u, { folderId: S.folderId }, sub, "Move to Trash"), { timeout: UI_MS });
    precondition(asked.type === "confirm", `Move to Trash asks first: ${JSON.stringify(asked)}`);
    await eventually(async () => (await history()).commits[0]?.files?.[D_PATH] === undefined, { timeout: RECONCILE_MS, interval: 1000, message: "the subfolder's document leaves GitHub" });
    now = await settled(ctx, fake, sid, repo.id, conn, docIds, "the trashed subfolder's pass");
    const left = now.docs[3];
    precondition(left?.trashed, "the subfolder's document went to the Trash with it");
    assert.deepEqual(Object.keys(left?.sync ?? {}).sort(), ["conn", "root", "sent"], `a document trashed with its subfolder keeps its marker and that it was sent, and no status (M-7), so nothing says what its state on GitHub is: ${JSON.stringify(left?.sync)}`);
    assert.deepEqual([left.sync.root, left.sync.conn], [F.folderId, conn], "its marker is the tree's");

    ctx.step("the Trash says so on the subfolder's row and on its document's");
    await u.page.goto("about:blank", { timeout: UI_MS });
    await u.goto("/trash", { timeout: UI_MS });
    const rows = u.page.locator("li.trash-row");
    const subRow = rows.filter({ has: u.page.locator("strong", { hasText: sub }) });
    const docRow = rows.filter({ has: u.page.locator(`a[href="/d/${D.docId}"]`) });
    await subRow.first().waitFor({ state: "visible", timeout: UI_MS });
    await docRow.first().waitFor({ state: "visible", timeout: UI_MS });
    const lines = async (r) => (await r.first().locator(".caption").allInnerTexts()).map(squash).filter((t) => t.includes("GitHub"));
    assert.deepEqual({ subfolder: await lines(subRow), document: await lines(docRow) }, { subfolder: [TRASH_LINE], document: [TRASH_LINE] }, "each row in the Trash that carried a marker says it left GitHub with it");
  } finally {
    await fake.forget(sid).catch(() => undefined);
  }
});
