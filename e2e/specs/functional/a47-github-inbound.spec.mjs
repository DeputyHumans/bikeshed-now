// SPDX-License-Identifier: Apache-2.0
// A47 GitHub's changes coming home, end to end in a real browser against the stack's fake GitHub: an edit, one held while the editor is open and taken on opening, a rename with an edit, a conflict, a removal, a mass removal the breaker stops, a branch gone, and a document someone filed in a synced folder (SPEC §27).

/**
 * Two cases (both need `github-fake`: build the stack with --github-fake).
 * The stack's superadmin works through the real pages; a second account owns
 * a document in each. A change on GitHub is made through the fake's control
 * port, as a person's push makes one, and its push delivered to the webhook
 * signed as GitHub signs one (lib/github-case.mjs deliverPush), which kicks a
 * pass and says who pushed. Every step that reads a record first waits until
 * the connection holds still (lib/github-case.mjs settled). The words
 * asserted are the product's, as app/src/workspace/sync.ts and the viewer
 * say them.
 *
 *   A47.1  A folder, kept in a folder of its own, holds seven Markdown
 *          documents of the superadmin's and one the second account
 *          published there, and is connected to a private repository.
 *     1. Connected: all eight are synced.
 *     2. GitHub edits A, which has an open comment, after the owner read
 *        it: A's next version has GitHub's bytes; Recent says it is new
 *        since the owner read it; Details lists it with the GitHub badge,
 *        titled with who pushed it, and a link to the commit on the fake;
 *        the comments banner says "1 open comment stays on v1".
 *     3. The owner opens B in the editor, and in another window, and
 *        GitHub edits B: B waits, `editing`, and nothing of it is taken;
 *        the other window shows its chip, Waiting, and the banner's
 *        `editing` fact and fix. The editor is closed, which brings nothing
 *        in, and B opened again, whose nudge brings GitHub's version.
 *     4. GitHub renames C with an edit into notes/: C is in a folder
 *        `notes` it made, under its new file name, with GitHub's bytes as a
 *        new version, never trashed, its comment still open on v1.
 *     5. GitHub edits D, and Bikeshed publishes a new version of it before
 *        any pass reads the push: neither side's change is written over the
 *        other's, and D is a conflict, `changed-on-github`, Bikeshed's copy
 *        in a pull request of its own, its card wearing ⑂ and the number.
 *     6. GitHub removes A: A is in the Trash.
 *     7. GitHub removes five more, the second account's among them: the
 *        breaker trips on the owner's four, nothing goes to the Trash, the
 *        mapping is paused `deletes`, and its manage view says how many,
 *        from where and in which commit, with the two answers, which on
 *        a phone 390 wide lie wholly on the screen beside Remove…, the sheet
 *        never scrolling sideways. Put them back on GitHub returns the four
 *        on the fake and clears the pause;
 *        the second account's waits, `removed-on-github`, for its owner,
 *        and the superadmin, who edits it through the folder, is told why
 *        in its banner, whose Open on GitHub ↗ goes to the folder on the
 *        fake GitHub that it left.
 *     8. The branch is deleted: the folder is paused, `branch-gone`, in the
 *        words of its card and its manage view, and nothing is removed.
 *   A47.2  The second account's document, at home in a folder of its own
 *          outside every synced tree, is shared with a third account, the
 *          filer, who can edit the superadmin's synced folder too and adds
 *          it there with Add to my folder…, giving that folder's people Can
 *          edit: the preview says it also goes to the repository; it lands
 *          at the folder's path in a commit naming the filer as the person
 *          who added it, and its chip says it is on GitHub through that
 *          folder. The superadmin, who connected the folder, edits it only
 *          through the folder's grant: GitHub's edit comes in as a new
 *          version of the second account's document, badged GitHub. In
 *          Share, the folder's people drop to Can view: GitHub's next edit
 *          waits, `no-access`, and Share still says it is on GitHub through
 *          the folder. GitHub deletes the file: the document is taken out
 *          of the folder, never trashed, and stays in its home with its
 *          version. The two accounts a commit names are cast for the case
 *          and given names of their own, so the superadmin every spec on
 *          the stack shares keeps its own.
 *
 * Negative controls (e2e/patches/controls-a47-*, each on a --github-fake
 * stack): `overwrite` has ingest ignore what Bikeshed changed and revise from
 * the current version, so step 5 writes GitHub's change over Bikeshed's and
 * fails on "never written over by GitHub's"; `editing-ignored` lets a change
 * from GitHub through whoever is in the editor, so step 3 imports it and
 * fails on "waits while someone has it open in the editor"; `rename-as-delete`
 * has compare say nothing, so step 4 reads C's rename as a removal, trashes
 * it, and fails on "and was never trashed"; `no-breaker` never trips the
 * breaker, so step 7 trashes the four and fails on "the breaker trips: the
 * mapping pauses"; `breaker-phone` puts back the manage view's row of
 * answers that never wraps, so on the phone Remove… runs off the sheet and
 * step 7 fails on "lie wholly on the screen"; `held-link` gives a held
 * document's banner no link, so step 7 fails on "Open on GitHub ↗ goes to
 * the folder it left";
 * `recent-own` has Recent count a version GitHub brought in as the owner's
 * own, so step 2 fails on "is nobody's own in the browser". And for A47.2:
 * `placed-author` has a commit name whoever published a filed document's
 * version, its owner, so the commit fails on "the commit names the filer
 * as the person who added it"; `placed-unlisted` never reads
 * GitHub's deletion of a filed document as a listing to take out, so it
 * waits for its owner and fails on "GitHub's deletion takes it out of the
 * folder, and never puts it in the Trash". Nine in all.
 *
 * When the stack does not answer: each case declares inconclusiveOnCaseTimeout
 * and inconclusiveOnRequestStall, so Hosting's cut-off ends it INCONCLUSIVE.
 * Assertions are never excused.
 */

import assert from "node:assert/strict";
import { after } from "node:test";
import { answered, currentTarget, precondition, scenario } from "../../lib/test.mjs";
import { cast, castSuperadmin, rand4, runTag } from "../../lib/accounts.mjs";
import { createFolder, publish, updateUpload } from "../../lib/seed.mjs";
import { share, shareFolder } from "../../lib/grant.mjs";
import { mintToken, openSession, revokeToken } from "../../lib/session.mjs";
import { adminFor, closeAdmin, emailKey, queryCollection, readDoc, readVersionObject, rtdbGet } from "../../lib/admin.mjs";
import { sessionsFor } from "../../lib/presence.mjs";
import { eventually } from "../../lib/assert.mjs";
import { commitsSince, connectionIdOf, gitBlobSha, githubFake, githubScenario, historyFile, scenarioRepo } from "../../lib/github-fake.mjs";
import { chooseAction, connectFolder, deliverPush, dialogOf, folderMenu, itemOn, MANAGE_ITEM, manageTitle, NO_COMMIT, openFolder, person, RECONCILE_MS, seeded, settled as settledOn, UI_MS } from "../../lib/github-case.mjs";

const target = currentTarget();
after(() => (target ? closeAdmin(target) : undefined));

const SECOND = 1000;
/** A47.1: three sign-ins, seeding nine documents, the round trip and eight steps, most with a pass on a loaded stack, and up to a minute for a fresh nudge. */
const INBOUND_MS = 2400 * SECOND;
/** A47.2: the superadmin's and the filer's sign-ins, seeding, the round trip, a filing and four passes. */
const PLACED_MS = 1500 * SECOND;
/** Their sum. */
export const E2E_FILE_TIMEOUT_MS = 3900 * SECOND;
const SEED_MS = 150 * SECOND;
/** One nudge a minute per connection: its kick is named by the minute (functions/src/lib/github/mappings.ts nudge). */
const NUDGE_MINUTE_MS = 60 * SECOND;

// --- what the product says, quoted from its source ------------------------------

/** app/src/workspace/sync.ts itemWords. */
const editingFact = (file) => `Someone is editing it in Bikeshed, so GitHub's change to ${file} waits until they've finished.`;
const EDITING_FIX = "Once the editor is closed and no draft is left, the change comes in soon after the document is next opened, or at the next push to GitHub. If a draft is left, Bikeshed opens a pull request on GitHub with its copy instead.";
/** A conflict's fact, its pull request's number known, and the chip's accessible name (app/src/workspace/sync.ts). */
const conflictFact = (n) => `It changed in Bikeshed and on GitHub. Pull request #${n} on GitHub has Bikeshed's copy.`;
const conflictName = (n) => `Changed on both sides, in pull request #${n}`;
const REMOVED_FACT = "It was removed from GitHub, and only its owner can put it in the Trash here.";
const REMOVED_FIX = "Its owner can put it in the Trash, or move it out of this synced folder to keep it.";
/** app/src/components/ViewerBanners.tsx: a held document's way to GitHub, where its hold names a change made there. */
const OPEN_ON_GITHUB = "Open on GitHub ↗";
const noAccessFact = (file) => `The person who connected this folder can't edit it, so GitHub's change to ${file} waits.`;
/** sync.ts pausedWords, and removedLine for the manage view's `deletes` line. */
const DELETES_WORDS = "Paused. GitHub removed many of its documents, so the latest weren't removed here. Choose Put them in the Trash to remove them here too, or Put them back on GitHub.";
/** sync.ts removedLine: how many one commit removed, and how many removed in the day before went here too. */
const removedLine = (n, path, head, earlier = 0) => `GitHub removed ${n} documents from ${path} in ${head.slice(0, 7)}.${earlier > 0 ? ` ${earlier} more, removed in the day before, ${earlier === 1 ? "was" : "were"} removed here too.` : ""}`;
const branchGoneWords = (branch, repo) => `Paused. ${branch} is gone from ${repo}. Nothing was removed here. Put the branch back, or connect another branch.`;
/** sync.ts audienceSentence, the filing preview's line; docChip's for a document synced through somebody's folder. */
const alsoGoes = (repo) => `It also goes to ${repo} on GitHub.`;
const onGitHubThrough = (folder) => `On GitHub through ${folder}`;
const PRIVATE = "Private: only the people with access to it on GitHub can read it.";
/** app/src/workspace/sync.ts leftBehindWords, for one comment. */
const leftBehind = (base) => `This version came from GitHub. 1 open comment stays on ${base}, where it was made.`;
/** app/src/components/WorkspaceList.tsx: Recent's mark on a version published after your read. */
const NEW_SINCE_READ = "New since you read it";
/** functions/src/lib/actor.ts githubVia: who pushed the head a pass read, when the webhook said so. */
const pushedBy = (login, sha) => `GitHub, pushed by @${login} (${sha.slice(0, 7)})`;
/** The manage view's two answers to the breaker (app/src/components/GitHubManage.tsx). */
const TRASH_THEM = "Put them in the Trash";
const PUT_BACK = "Put them back on GitHub";

// --- helpers --------------------------------------------------------------------

const caseTag = () => `${runTag(target.runId)}-${rand4()}`;
const md = (title, words) => Buffer.from(`# ${title}\n\n${words}\n`, "utf8");
const squash = (text) => text.replace(/\s+/g, " ").trim();
const millisOf = (v) => (typeof v?.toMillis === "function" ? v.toMillis() : null);
const baseName = (path) => path.slice(path.lastIndexOf("/") + 1);
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Until the connection holds still (lib/github-case.mjs settled), on this stack. */
const settled = (ctx, fake, sid, repoId, conn, docIds, what) => settledOn(ctx, target, fake, sid, repoId, conn, docIds, what);

/** What a document's status says: {state, reason, path, detail}, each null when absent. */
const statusOf = (data) => (data?.sync ? { state: data.sync.state ?? null, reason: data.sync.reason ?? null, path: data.sync.path ?? null, detail: data.sync.detail ?? null } : null);

/** A version's page, as a version stores it: its Markdown source, or its entry. */
async function pageBytes(docId, versionId) {
  const v = await readDoc(target, `docs/${docId}/versions/${versionId}`);
  precondition(v, `docs/${docId}/versions/${versionId} exists`);
  const rel = v.sourceEntry ?? (v.format === "markdown" ? "index.md" : v.entry);
  return readVersionObject(target, docId, versionId, v, rel);
}

/** Every sync chip inside `scope`, in order: {kind, label, explanation}, from `data-sync`, the accessible name and the sentence a tap shows. */
const chipsOf = (scope) => scope.locator(".sync-chip").evaluateAll((els) => els.map((e) => ({ kind: e.getAttribute("data-sync"), label: e.getAttribute("aria-label"), explanation: e.getAttribute("title") })));

/** A document's viewer, loaded afresh, its toolbar there. */
async function openDoc(u, docId) {
  await u.page.goto("about:blank", { timeout: UI_MS });
  await u.goto(`/d/${encodeURIComponent(docId)}`, { timeout: UI_MS });
  await u.page.locator(".viewer-toolbar").first().waitFor({ state: "visible", timeout: UI_MS });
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

/** The folder's GitHub… dialog, opened from its menu on a fresh page. */
async function manageDialog(u, folderId, name) {
  await openFolder(u, folderId);
  const { menu, labels } = await folderMenu(u, name, MANAGE_ITEM);
  precondition(labels.includes(MANAGE_ITEM), `a synced folder's menu offers ${MANAGE_ITEM}: ${JSON.stringify(labels)}`);
  await menu.getByRole("menuitem", { name: MANAGE_ITEM, exact: true }).click();
  const dialog = dialogOf(u, manageTitle(name));
  await dialog.getByRole("button", { name: "Disconnect…", exact: true }).waitFor({ timeout: UI_MS });
  return dialog;
}

/** Run `act` and the page's POST `path` it made: {status, json}. */
async function posting(u, path, act) {
  const mark = u.responseMark();
  await act();
  const r = answered(await u.waitForResponse({ method: "POST", path }, { since: mark, timeout: UI_MS }), `the page's POST ${path}`);
  let json = null;
  try {
    json = await r.response.json();
  } catch {}
  return { status: r.status, json };
}

/** Details and versions… from the viewer's More menu: the dialog, and the row of `versionId` in its list of versions. */
async function versionRow(u, title, versionId) {
  await u.chooseMenu("Details and versions…", { timeout: UI_MS });
  const dialog = dialogOf(u, `Details of “${title}”`);
  await dialog.waitFor({ state: "visible", timeout: UI_MS });
  const row = dialog.locator(".details-versions li.activity-row").filter({ hasText: new RegExp(`^\\s*${versionId}\\b`) }).first();
  await row.waitFor({ state: "visible", timeout: UI_MS });
  return { dialog, row };
}

/** A version row's GitHub badge and commit link: {badge, title, commit, href}. */
const provenanceOf = (row) => row.evaluate((li) => {
  const badge = li.querySelector(".badge-automated");
  const link = li.querySelector(".details-how a");
  return { badge: badge ? badge.textContent.trim() : null, title: badge ? badge.getAttribute("title") : null, commit: link ? link.textContent.trim() : null, href: link ? link.getAttribute("href") : null };
});

/**
 * Wait until a reader opening a synced document makes a kick of its own: one
 * nudge a minute per connection, named by the minute its kick was made in
 * (`nudge:<minute>`), so a document opened in the same minute as the last one
 * asks for nothing new. The wait is for that minute to pass on the clock the
 * kick was stamped with, which is this machine's.
 */
async function freshNudgeMinute(ctx, conn) {
  const kicks = await queryCollection(target, "githubKicks", [["conn", "==", conn], ["source", "==", "open"]]);
  const used = Math.floor(Math.max(0, ...kicks.map((k) => millisOf(k.data.at) ?? 0)) / NUDGE_MINUTE_MS);
  const minute = () => Math.floor(Date.now() / NUDGE_MINUTE_MS);
  if (minute() > used) return;
  ctx.step(`waiting for the minute after the last nudge's, ${new Date(used * NUDGE_MINUTE_MS).toISOString()}, to pass`);
  await eventually(() => minute() > used, { timeout: NUDGE_MINUTE_MS + 30 * SECOND, interval: 250, message: "a minute no nudge of this connection has used" });
}

/**
 * Until the product counts `account` as in the editor of `docId`, as a pass
 * reads it before taking a change in (functions/src/lib/presence.ts
 * `liveEditing`): one of their sessions in the Realtime Database in edit
 * mode, under the document's live epoch, with editing mirrored for them.
 */
async function editorPresent(docId, account, what) {
  await eventually(async () => {
    const [peers, access] = await Promise.all([rtdbGet(target, `status/${docId}/peers`), rtdbGet(target, `editAccess/${docId}`)]);
    const epoch = typeof access?.__liveEpoch === "string" ? access.__liveEpoch : "initial";
    const may = access?.[emailKey(account.email)] === true || access?.["*"] === true;
    return may && sessionsFor(peers, account.uid).some((p) => p.mode === "edit" && (p.liveEpoch ?? "initial") === epoch);
  }, { timeout: UI_MS, interval: 250, message: what });
}

/** A phone as wide as most: the manage view is a sheet across it. */
const PHONE = Object.freeze({ width: 390, height: 844, touch: true });

/**
 * What a phone shows of a manage view's row of answers: each button's words,
 * whether it lies wholly on the screen, draws its words whole, keeps the
 * touch height and sits below the row's words, and how far the sheet scrolls
 * sideways to reach one.
 */
const answersOnScreen = (line) => line.evaluate((li) => {
  const words = li.querySelector(".share-principal").getBoundingClientRect().bottom;
  const sheet = li.closest(".modal-body") ?? document.scrollingElement;
  const buttons = [...li.querySelectorAll(".member-actions button")].map((b) => {
    const r = b.getBoundingClientRect();
    return { label: b.textContent.trim(), onScreen: r.left >= 0 && r.right <= window.innerWidth + 0.5, whole: b.scrollWidth <= b.clientWidth + 1, tall: r.height >= 44, belowWords: r.top >= words - 0.5 };
  });
  return { width: window.innerWidth, buttons, sideways: Math.max(0, sheet.scrollWidth - sheet.clientWidth, document.documentElement.scrollWidth - document.documentElement.clientWidth) };
});

/** Open a comment on a passage of a document, as an agent's add_comment does: {threadId}. */
async function comment(mcp, docId, exact) {
  const r = await mcp.call("add_comment", { id: docId, exact, body: `About this: ${rand4()}` });
  precondition(!r.isError, `add_comment on ${docId}: ${r.text}`);
  return r.json;
}

/** The open threads on a version. */
const openThreads = (docId, versionId) => queryCollection(target, `docs/${docId}/versions/${versionId}/annotations`, [["resolved", "==", false]]);

// --- A47.1 ----------------------------------------------------------------------

scenario("A47.1 GitHub's changes come home through the pages: an edit is a new version Recent, Details and the comments banner say came from GitHub, one made while the editor is open waits until it is closed and the document opened again, a rename with an edit moves the document, a change on both sides overwrites neither, a removal trashes, a mass removal stops at the breaker until Put them back on GitHub, and a deleted branch pauses the folder", { tiers: ["local"], needs: ["github-fake"], timeoutMs: INBOUND_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  const fake = githubFake(target);
  const tag = caseTag();
  const shelf = `Shelf ${tag}`;
  const name = `Handbook ${tag}`;
  const REPO = "acme/handbook";
  const login = `octo-${tag}`;
  const def = githubScenario({ login, repos: [{ fullName: REPO, visibility: "private", files: ["README.md"] }] });
  const repo = scenarioRepo(def, REPO);
  const conn = connectionIdOf(repo.id, "main");
  const root = def.installations[0].repositories[0].branches.main;
  const { sid } = await fake.scenario(def);
  const history = () => fake.history(sid, repo.id);
  /** A change made on GitHub through the fake, and, unless told otherwise, its push delivered to the webhook: {commit, tree, before}. */
  const onGitHub = async (change, { deliver = true } = {}) => {
    const before = (await history()).head;
    const made = await fake.push(sid, repo.id, change);
    if (deliver) await deliverPush(ctx, fake, { repoId: repo.id, installationId: repo.installationId, fullName: REPO, before, after: made.commit, login });
    return { ...made, before };
  };
  let owner = null;
  let token = null;
  try {
    // --- 1 ---
    ctx.step("the superadmin's folder, inside a folder of its own, holds seven documents and one the second account published there; it is connected to a private repository");
    const SA = await castSuperadmin(target, { notifications: false });
    const [W] = await cast(target, ["writer"], { notifications: false });
    const { u, s } = await person(ctx, SA, "superadmin");
    owner = s;
    const writer = await openSession(target, W);
    const P = await createFolder(s.http, { name: shelf, ownerEmail: SA.email, timeoutMs: SEED_MS });
    precondition(P.status === 200 && P.folderId, `create the parent folder: ${P.status}`);
    const F = await createFolder(s.http, { name, parentId: P.folderId, ownerEmail: SA.email, timeoutMs: SEED_MS });
    precondition(F.status === 200 && F.folderId, `create the folder: ${F.status}`);
    const lent = await shareFolder(target, { owner: s, folder: F, account: W, role: "editor", timeoutMs: SEED_MS });
    precondition(lent.status === 200, `share the folder with the second account: ${lent.status}`);

    const titles = { A: `Welcome ${tag}`, B: `Onboarding ${tag}`, C: `Glossary ${tag}`, D: `Release notes ${tag}`, E: `Holidays ${tag}`, G: `Expenses ${tag}`, H: `Security ${tag}`, Z: `Travel ${tag}` };
    const words = { A: "What a new person reads first.", B: "Your first week, day by day.", C: "The words we use, and what they mean.", D: "What changed in the last release.", E: "The days the office is closed.", G: "How to claim back what you spent.", H: "Keep your laptop locked.", Z: "How to book a trip." };
    const V1 = Object.fromEntries(Object.keys(titles).map((k) => [k, md(titles[k], words[k])]));
    const docs = {};
    for (const k of Object.keys(titles)) {
      const by = k === "Z" ? { http: writer.http, email: W.email } : { http: s.http, email: SA.email };
      const made = await publish(by.http, { body: V1[k], filename: "notes.md", title: titles[k], folderId: F.folderId, name: `a47-${k.toLowerCase()}`, ownerEmail: by.email, timeoutMs: SEED_MS });
      precondition(made.versionId === "v1", `publish ${k}: ${made.status} ${JSON.stringify(made.json)}`);
      docs[k] = made.docId;
    }
    const docIds = Object.values(docs);
    // An open comment on A and on C, as an agent of the superadmin's leaves one.
    token = await mintToken(s, { name: `a47 ${tag}`, channel: "mcp" });
    const mcp = ctx.mcp({ http: ctx.http({ actor: "superadmin-mcp", headers: { authorization: `Bearer ${token.token}` } }) });
    await mcp.initialize();
    await comment(mcp, docs.A, words.A);
    await comment(mcp, docs.C, words.C);

    await connectFolder(u, fake, sid, { folderId: F.folderId, name, repoId: repo.id, repo: REPO, path: "wiki" });
    await eventually(async () => (await history()).head !== root.sha, { timeout: RECONCILE_MS, interval: 1000, message: "the first commit lands on main" });
    let now = await settled(ctx, fake, sid, repo.id, conn, docIds, "the first pass");
    const at = Object.fromEntries(Object.keys(titles).map((k) => [k, `wiki/${seeded(titles[k], ".md")}`]));
    const listedStatus = () => Object.fromEntries(Object.keys(docs).map((k, i) => [k, statusOf(now.docs[i])]));
    precondition(Object.keys(docs).every((k, i) => now.docs[i]?.sync?.state === "synced" && now.docs[i]?.sync?.path === at[k]), `the first pass sent all eight, at the names their titles seeded: ${JSON.stringify(listedStatus())}`);
    const byKey = (k) => now.docs[Object.keys(docs).indexOf(k)];

    // --- 2 ---
    ctx.step("the owner reads A; then GitHub edits it: its next version has GitHub's bytes");
    const read = await s.http.postJson("/view", { docId: docs.A, versionId: "v1", sessionId: `a47-${rand4()}-${Date.now()}`, ms: 0 });
    precondition(read.status === 200, `the owner's read of A: ${read.status}`);
    // Recent calls a version new when it was made after the read (app/src/workspace/recent.ts): GitHub's edit is made only once the
    // read is kept, so the version it brings is later by the clock both are stamped with, which the summary below is held to.
    const readAt = await eventually(async () => millisOf((await readDoc(target, `docs/${docs.A}/viewers/${SA.uid}`))?.lastViewedAt) ?? false, { timeout: UI_MS, interval: 500, message: "the owner's read of A is kept" });
    const A_PUSHED = md(titles.A, "What a new person reads first, now with a map of the office.");
    const aEdit = await onGitHub({ files: { [at.A]: A_PUSHED }, message: "Add a map to the welcome page" });
    await eventually(async () => (await readDoc(target, `docs/${docs.A}`))?.currentVersion === "v2", { timeout: RECONCILE_MS, interval: 1000, message: "A's change from GitHub comes in" });
    now = await settled(ctx, fake, sid, repo.id, conn, docIds, "A's import");
    assert.deepEqual(await pageBytes(docs.A, "v2"), A_PUSHED, "A's next version has GitHub's bytes");
    const aV2 = await readDoc(target, `docs/${docs.A}/versions/v2`);
    assert.deepEqual([aV2?.github?.commit, aV2?.threadsLeftBehind, aV2?.publishedBy?.channel, aV2?.publishedBy?.via], [aEdit.commit, 1, "github", pushedBy(login, aEdit.commit)], "the version names GitHub's commit and the open comment it left on v1, and came through GitHub, pushed by the webhook's sender");
    assert.deepEqual([statusOf(byKey("A")), byKey("A")?.sync?.version], [{ state: "synced", reason: null, path: at.A, detail: null }, "v2"], "and GitHub holds it: synced at the new version");
    assert.equal(now.hist.head, aEdit.commit, `nothing is written back to GitHub for its own change: ${JSON.stringify(commitsSince(now.hist, aEdit.commit).map((c) => c.message))}`);

    ctx.step("in Recent, A is new since the owner read it");
    // What Recent reads of who published the current version: the summary the version's trigger writes, which carries the owner's address.
    const summary = await eventually(async () => {
      const l = (await readDoc(target, `docs/${docs.A}`))?.latest;
      return l?.version === "v2" ? l : false;
    }, { timeout: UI_MS, interval: 500, message: "A's summary names its new version" });
    precondition(summary.channel === "github" && summary.byEmail === SA.email.toLowerCase(), `the summary says GitHub brought it, as the owner: ${JSON.stringify([summary.channel, summary.byEmail])}`);
    precondition((millisOf(summary.at) ?? 0) > readAt, `A's new version was made after the owner's read: ${JSON.stringify([millisOf(summary.at), readAt])}`);
    await u.page.goto("about:blank", { timeout: UI_MS });
    await u.goto("/", { timeout: UI_MS });
    await u.page.getByRole("heading", { level: 1, name: "Recent" }).waitFor({ timeout: UI_MS });
    const recentRow = await listed(u, docs.A);
    const newMark = await eventually(async () => {
      // The row's why column: a phone's one line under the title holds the same, hidden on a wide window.
      const texts = (await recentRow.locator('[data-col="why"] .recent-new').allInnerTexts()).map(squash);
      return texts.length > 0 ? texts : false;
    }, { timeout: 15 * SECOND, interval: 500, message: "Recent marks A new since the read" }).catch(() => []);
    assert.deepEqual(newMark, [NEW_SINCE_READ], "Recent marks A new for its owner: a version GitHub brought in is nobody's own in the browser, though it carries the owner's address");

    ctx.step("Details lists A's new version with the GitHub badge, titled with who pushed it, and a link to the commit; the banner says its comment stays on v1");
    await openDoc(u, docs.A);
    const banner = u.page.locator(".banner").filter({ hasText: leftBehind("v1") });
    await banner.waitFor({ state: "visible", timeout: UI_MS });
    assert.deepEqual([squash(await banner.innerText()), await banner.getByRole("button", { name: "Open v1", exact: true }).count()], [`${leftBehind("v1")} Open v1`, 1], "the comments banner: 1 open comment stays on v1, and a button to open it");
    const { dialog: details, row: aRow } = await versionRow(u, titles.A, "v2");
    const commitHref = `${fake.origin}/${REPO}/commit/${aEdit.commit}`;
    const shown = await eventually(async () => {
      const p = await provenanceOf(aRow);
      return p.href ? p : false;
    }, { timeout: UI_MS, interval: 500, message: "the commit's link, once GitHub's address is known" });
    assert.deepEqual(shown, { badge: "GitHub", title: pushedBy(login, aEdit.commit), commit: aEdit.commit.slice(0, 7), href: commitHref }, "History: v2 wears the GitHub badge, titled with who pushed it, and links to its commit on the fake GitHub");
    await details.getByRole("button", { name: "Close", exact: true }).click();
    await details.waitFor({ state: "detached", timeout: UI_MS });

    // --- 3 ---
    ctx.step("the owner opens B in the editor, and in another window too, and GitHub edits B: it waits, editing, and nothing of it is taken");
    await openDoc(u, docs.B);
    await u.enterEdit({ timeout: UI_MS });
    // The other window is opened first, and its opening's pass let finish: an opening asks for a pass (its nudge), and one that ran after
    // the editor closed would bring the change in before B is opened again.
    const other = await ctx.users.user({ name: "superadmin-2" });
    await other.signInUi(SA.email, SA.password, { timeout: UI_MS });
    await openDoc(other, docs.B);
    await other.page.locator('.viewer-toolbar .sync-chip[data-sync="github"]').waitFor({ state: "visible", timeout: UI_MS });
    await settled(ctx, fake, sid, repo.id, conn, docIds, "B open in the editor and in another window");
    // A pass asks the Realtime Database who is in the editor: GitHub's edit waits until the owner's editing session is there, or a pass
    // could run before it and take the change in.
    await editorPresent(docs.B, SA, "the owner's editing session on B is in the Realtime Database, as a pass reads it");
    const B_PUSHED = md(titles.B, "Your first week, day by day, with lunch on Friday.");
    const bEdit = await onGitHub({ files: { [at.B]: B_PUSHED }, message: "Add lunch to the first week" });
    await eventually(async () => {
      const d = await readDoc(target, `docs/${docs.B}`);
      return d?.sync?.state === "held" || d?.currentVersion !== "v1";
    }, { timeout: RECONCILE_MS, interval: 1000, message: "a pass has judged B's change from GitHub" });
    now = await settled(ctx, fake, sid, repo.id, conn, docIds, "B's change, with the editor open");
    assert.deepEqual([statusOf(byKey("B")), byKey("B")?.currentVersion], [{ state: "held", reason: "editing", path: at.B, detail: [at.B] }, "v1"], "B waits while someone has it open in the editor: held, editing, naming its file, and nothing of GitHub's change taken");

    ctx.step("in the other window, as it stands, B's chip says Waiting, and its banner gives the editing words");
    await other.page.locator('.viewer-toolbar .sync-chip[data-sync="waiting"]').waitFor({ state: "visible", timeout: UI_MS });
    assert.deepEqual(await chipsOf(other.page.locator(".viewer-toolbar")), [{ kind: "waiting", label: "Waiting", explanation: editingFact(at.B) }], "B's chip: Waiting, with the editing fact");
    const bBanner = other.page.locator(".banner").filter({ hasText: editingFact(at.B) });
    await bBanner.waitFor({ state: "visible", timeout: UI_MS });
    assert.equal(squash(await bBanner.innerText()), `${editingFact(at.B)} ${EDITING_FIX}`, "the owner's banner: the editing fact, then its fix");

    ctx.step("the editor is closed: B still waits until it is opened again, whose nudge brings GitHub's version");
    await u.done({ timeout: UI_MS });
    const closedAt = Date.now();
    now = await settled(ctx, fake, sid, repo.id, conn, docIds, "after the editor closed");
    precondition(byKey("B")?.sync?.reason === "editing" && byKey("B")?.currentVersion === "v1", `closing the editor kicks no pass, so only opening it again can bring the change in: ${JSON.stringify([statusOf(byKey("B")), byKey("B")?.currentVersion])}`);
    await freshNudgeMinute(ctx, conn);
    const nudges = u.capture({ paths: ["/github"] });
    let nudged;
    try {
      await openDoc(u, docs.B);
      nudged = await nudges.waitFor({ path: "/github", op: "nudge" }, { timeout: UI_MS });
    } finally {
      nudges.stop();
    }
    assert.equal(nudged.status, 204, `opening B asks for a pass over its connection: ${nudged.status}`);
    await eventually(async () => (await readDoc(target, `docs/${docs.B}`))?.currentVersion === "v2", { timeout: RECONCILE_MS, interval: 1000, message: "B's change from GitHub comes in once B is opened again" });
    now = await settled(ctx, fake, sid, repo.id, conn, docIds, "B's import");
    const opened = (await queryCollection(target, "githubKicks", [["conn", "==", conn], ["source", "==", "open"], ["ref", "==", docs.B]])).filter((k) => (millisOf(k.data.at) ?? 0) >= closedAt);
    assert.equal(opened.length, 1, `opening B again made the one kick that brought the change in: ${JSON.stringify(opened.map((k) => k.id))}`);
    assert.deepEqual([await pageBytes(docs.B, "v2"), statusOf(byKey("B")), byKey("B")?.sync?.version], [B_PUSHED, { state: "synced", reason: null, path: at.B, detail: null }, "v2"], "B gets GitHub's version, and is synced at it");
    assert.equal(now.hist.head, bEdit.commit, "nothing is written back to GitHub for its own change");

    // --- 4 ---
    ctx.step("GitHub renames C with an edit into notes/: C moves into a folder notes, under its new file name, with a new version, its comment kept");
    const C_NEW = `wiki/notes/${seeded(`Terms ${tag}`, ".md")}`;
    const C_PUSHED = md(titles.C, "The words we use, and what they mean, in one place.");
    const cMove = await onGitHub({ renames: { [at.C]: C_NEW }, files: { [C_NEW]: C_PUSHED }, message: "Move the glossary into notes" });
    await eventually(async () => {
      const d = await readDoc(target, `docs/${docs.C}`);
      return d?.currentVersion !== "v1" || Boolean(d?.trashed) || d?.sync?.state === "held";
    }, { timeout: RECONCILE_MS, interval: 1000, message: "a pass has judged C's rename" });
    now = await settled(ctx, fake, sid, repo.id, conn, docIds, "C's rename");
    const notes = await queryCollection(target, "folders", [["parentId", "==", F.folderId], ["name", "==", "notes"]]);
    const cRec = byKey("C");
    assert.deepEqual({ trashed: Boolean(cRec?.trashed), folder: cRec?.folderId ?? null, fileName: cRec?.fileName ?? null }, { trashed: false, folder: notes[0]?.id ?? "a folder named notes in the synced folder", fileName: baseName(C_NEW) }, "C moved with GitHub's rename into a folder notes, under its new file name, and was never trashed");
    assert.deepEqual([cRec?.currentVersion, await pageBytes(docs.C, "v2"), statusOf(cRec)], ["v2", C_PUSHED, { state: "synced", reason: null, path: C_NEW, detail: null }], "with GitHub's edit as its new version, synced at its new place");
    const cThreads = await openThreads(docs.C, "v1");
    const cV2 = await readDoc(target, `docs/${docs.C}/versions/v2`);
    assert.deepEqual([cThreads.length, cV2?.threadsLeftBehind], [1, 1], "its comment is still there, open on v1, and the new version says so");
    assert.equal(now.hist.head, cMove.commit, "nothing is written back to GitHub for its own rename");

    // --- 5 ---
    ctx.step("GitHub edits D, and Bikeshed publishes a new version of it before any pass reads the push: neither change is written over the other, and a pull request carries Bikeshed's");
    const D_PUSHED = md(titles.D, "What changed in the last release, from GitHub.");
    const D_V2 = md(titles.D, "What changed in the last release, from Bikeshed.");
    const dEdit = await onGitHub({ files: { [at.D]: D_PUSHED }, message: "Fix the release notes" }, { deliver: false });
    const dV2 = await updateUpload(s.http, docs.D, { body: D_V2, filename: "notes.md", baseVersion: "v1", expect: 200, timeoutMs: SEED_MS });
    precondition(dV2.json?.versionId === "v2", `D's new version from Bikeshed: ${dV2.status} ${JSON.stringify(dV2.json)}`);
    await eventually(async () => {
      const [d, h] = await Promise.all([readDoc(target, `docs/${docs.D}`), history()]);
      return (d?.sync?.state === "conflict" && d.sync.pr !== undefined) || d?.sync?.state === "held" || d?.currentVersion !== "v2" || h.head !== dEdit.commit;
    }, { timeout: RECONCILE_MS, interval: 1000, message: "a pass has judged D, changed on both sides" });
    now = await settled(ctx, fake, sid, repo.id, conn, docIds, "D's two changes");
    assert.deepEqual([byKey("D")?.currentVersion, await pageBytes(docs.D, byKey("D")?.currentVersion ?? "v2")], ["v2", D_V2], "Bikeshed's change to D is never written over by GitHub's: its current version is still the one published here");
    assert.deepEqual([now.hist.head, historyFile(now.hist, at.D)], [dEdit.commit, D_PUSHED], "and GitHub's is never written over by Bikeshed's: no commit after it, and its file keeps the pushed bytes");
    assert.deepEqual(statusOf(byKey("D")), { state: "conflict", reason: "changed-on-github", path: at.D, detail: [at.D] }, "D is a conflict, changed-on-github");
    const dPr = byKey("D")?.sync?.pr;
    const open = (await fake.pulls(sid, repo.id)).pulls.filter((p) => p.state === "open");
    assert.deepEqual(open.map((p) => [p.number, p.base, p.labels]), [[dPr, "main", ["bikeshed"]]], "one pull request, into main, which D's marker names");
    assert.deepEqual(historyFile(await fake.history(sid, repo.id, { branch: open[0].head }), at.D), D_V2, "its branch holds Bikeshed's version");
    await openFolder(u, F.folderId);
    const dCard = itemOn(u, { docId: docs.D });
    await dCard.locator('.sync-chip[data-sync="conflict"]').waitFor({ state: "visible", timeout: UI_MS });
    assert.deepEqual(await chipsOf(dCard), [{ kind: "conflict", label: conflictName(dPr), explanation: conflictFact(dPr) }], "D's card: ⑂ and its pull request's number, with the conflict's fact");

    // --- 6 ---
    ctx.step("GitHub removes A: A is in the Trash");
    const aGone = await onGitHub({ files: { [at.A]: null }, message: "Remove the welcome page" });
    await eventually(async () => Boolean((await readDoc(target, `docs/${docs.A}`))?.trashed), { timeout: RECONCILE_MS, interval: 1000, message: "A goes to the Trash" });
    now = await settled(ctx, fake, sid, repo.id, conn, docIds, "A's removal");
    assert.ok(byKey("A")?.trashed, "A is in the Trash");
    assert.equal(now.hist.head, aGone.commit, "and nothing puts it back on GitHub");
    await u.page.goto("about:blank", { timeout: UI_MS });
    await u.goto("/trash", { timeout: UI_MS });
    await u.page.locator("li.trash-row").filter({ has: u.page.locator(`a[href="/d/${docs.A}"]`) }).first().waitFor({ state: "visible", timeout: UI_MS });

    // --- 7 ---
    ctx.step("GitHub removes five more, the second account's among them: the breaker trips on the owner's four, and nothing goes to the Trash");
    const many = await onGitHub({ files: { [at.B]: null, [at.E]: null, [at.G]: null, [at.H]: null, [at.Z]: null }, message: "Clear out the old pages" });
    const mappingPath = `githubConnections/${conn}/mappings/${F.folderId}`;
    await eventually(async () => {
      const [m, ...four] = await Promise.all([readDoc(target, mappingPath), ...["B", "E", "G", "H"].map((k) => readDoc(target, `docs/${docs[k]}`))]);
      return m?.state === "paused" || four.some((d) => d?.trashed);
    }, { timeout: RECONCILE_MS, interval: 1000, message: "a pass has judged the five removals" });
    now = await settled(ctx, fake, sid, repo.id, conn, docIds, "the five removals");
    const four = ["B", "E", "G", "H"];
    const removedItems = four.map((k) => ({ docId: docs[k], path: at[k] })).sort((x, y) => (x.path < y.path ? -1 : 1));
    const tripped = await readDoc(target, mappingPath);
    assert.deepEqual({ state: tripped?.state, reason: tripped?.reason ?? null, count: tripped?.deletes?.count ?? null, head: tripped?.deletes?.head ?? null, items: tripped?.deletes?.items ?? null }, { state: "paused", reason: "deletes", count: 4, head: many.commit, items: removedItems }, "the breaker trips: the mapping pauses, deletes, on the owner's four, in path order, and never counts the second account's");
    assert.deepEqual([...four, "Z"].filter((k) => byKey(k)?.trashed), [], "nothing of a push the breaker stopped went to the Trash");
    const pausedRoot = (await readDoc(target, `folders/${F.folderId}`))?.sync;
    assert.deepEqual([pausedRoot?.state, pausedRoot?.reason], ["paused", "deletes"], "the folder shows the pause");

    ctx.step("the manage view says how many GitHub removed, from where and in which commit, with the two answers in Sync now's place");
    let manage = await manageDialog(u, F.folderId, name);
    const line = manage.locator(".member-row").first();
    await line.getByRole("button", { name: PUT_BACK, exact: true }).waitFor({ timeout: UI_MS });
    const subs = (await line.locator(".share-sub").allInnerTexts()).map(squash);
    assert.deepEqual(subs.slice(0, 2), [DELETES_WORDS, removedLine(4, "wiki", many.commit, 1)], "the pause's words, then how many, from where, in which commit, and A, which GitHub removed earlier that day and went to the Trash here");
    assert.deepEqual((await line.locator(".member-actions button").allInnerTexts()).map(squash), [TRASH_THEM, PUT_BACK, "Remove…"], "both answers, and no Sync now");

    ctx.step("on a phone 390 wide, the same view: both answers and Remove… lie wholly on the screen, and the sheet doesn't scroll sideways");
    const phone = await ctx.users.user({ name: "superadmin-phone", device: PHONE });
    await phone.signInUi(SA.email, SA.password, { timeout: UI_MS });
    const onPhone = await manageDialog(phone, F.folderId, name);
    const phoneLine = onPhone.locator(".member-row").first();
    await phoneLine.getByRole("button", { name: PUT_BACK, exact: true }).waitFor({ timeout: UI_MS });
    assert.deepEqual(await answersOnScreen(phoneLine), { width: PHONE.width, buttons: [TRASH_THEM, PUT_BACK, "Remove…"].map((label) => ({ label, onScreen: true, whole: true, tall: true, belowWords: true })), sideways: 0 }, "on a phone, both answers and Remove… lie wholly on the screen, each whole, at the touch height and below the words, and the sheet never scrolls sideways");
    await onPhone.getByRole("button", { name: "Done", exact: true }).click();

    ctx.step("Put them back on GitHub: the four return on the fake, and the pause clears; the second account's waits for its owner");
    const answer = await posting(u, "/github", () => line.getByRole("button", { name: PUT_BACK, exact: true }).click());
    assert.equal(answer.status, 200, `Put them back on GitHub: ${answer.status} ${JSON.stringify(answer.json)}`);
    await eventually(async () => {
      const [m, h] = await Promise.all([readDoc(target, mappingPath), history()]);
      return m?.state === "connected" && m?.putBack === undefined && four.every((k) => h.commits[0]?.files?.[at[k]] !== undefined);
    }, { timeout: RECONCILE_MS, interval: 1000, message: "the four are back on GitHub and the answer spent" });
    now = await settled(ctx, fake, sid, repo.id, conn, docIds, "Put them back on GitHub");
    assert.deepEqual(four.map((k) => historyFile(now.hist, at[k])), [B_PUSHED, V1.E, V1.G, V1.H], "Put them back on GitHub returns the four on the fake, each as Bikeshed has it");
    const resumed = await readDoc(target, mappingPath);
    assert.deepEqual([resumed?.state, resumed?.reason ?? null, resumed?.deletes ?? null, resumed?.putBack ?? null], ["connected", null, null, null], "and the pause clears");
    assert.deepEqual([statusOf(byKey("Z")), Boolean(byKey("Z")?.trashed), historyFile(now.hist, at.Z)], [{ state: "held", reason: "removed-on-github", path: at.Z, detail: null }, false, null], "the second account's document waits, removed-on-github, for its owner: not trashed, and not put back");
    await manage.getByRole("button", { name: "Done", exact: true }).click();
    await openFolder(u, F.folderId);
    const zCard = itemOn(u, { docId: docs.Z });
    await zCard.locator('.sync-chip[data-sync="waiting"]').waitFor({ state: "visible", timeout: UI_MS });
    assert.deepEqual(await chipsOf(zCard), [{ kind: "waiting", label: "Waiting", explanation: REMOVED_FACT }], "its card: Waiting, with the removed-on-github fact");

    ctx.step("the superadmin, who edits the second account's document through the folder, opens it: its banner says why it waits, and Open on GitHub ↗ goes to the folder it left");
    await openDoc(u, docs.Z);
    const zBanner = u.page.locator(".banner").filter({ hasText: REMOVED_FACT });
    await zBanner.waitFor({ state: "visible", timeout: UI_MS });
    // The banner and its link are drawn from the record and GitHub's web address, which the page asks for once the banner wants a link.
    const zLinks = await eventually(async () => {
      const links = await zBanner.getByRole("link").evaluateAll((as) => as.map((a) => ({ name: a.textContent.trim(), href: a.getAttribute("href") })));
      return links.length > 0 ? links : false;
    }, { timeout: 15 * SECOND, interval: 250, message: "the banner's link to GitHub" }).catch(() => []);
    const wikiOnGitHub = `${fake.origin}/${REPO}/tree/main/wiki`;
    assert.deepEqual({ words: squash(await zBanner.innerText()), links: zLinks }, { words: `${REMOVED_FACT} ${REMOVED_FIX} ${OPEN_ON_GITHUB}`, links: [{ name: OPEN_ON_GITHUB, href: wikiOnGitHub }] }, "its banner: the fact, the fix, and Open on GitHub ↗ goes to the folder it left, on the fake GitHub's address the server gave, since the file is gone there");

    // --- 8 ---
    ctx.step("the branch is deleted: the folder is paused, branch-gone, and nothing is removed");
    const lastHead = (await history()).head;
    await fake.deleteBranch(sid, repo.id, { branch: "main" });
    await deliverPush(ctx, fake, { repoId: repo.id, installationId: repo.installationId, fullName: REPO, before: lastHead, after: NO_COMMIT, login, deleted: true });
    const gone = await eventually(async () => {
      const [c, f] = await Promise.all([readDoc(target, `githubConnections/${conn}`), readDoc(target, `folders/${F.folderId}`)]);
      return c?.state === "paused" && !c?.lease && f?.sync?.state === "paused" ? { conn: [c.state, c.reason ?? null], root: [f.sync.state, f.sync.reason ?? null] } : false;
    }, { timeout: RECONCILE_MS, interval: 1000, message: "a pass has found the branch gone" });
    assert.deepEqual(gone, { conn: ["paused", "branch-gone"], root: ["paused", "branch-gone"] }, "the connection pauses, branch-gone, and the folder shows it");
    const kept = await Promise.all(["B", "C", "D", "E", "G", "H", "Z"].map(async (k) => [k, Boolean((await readDoc(target, `docs/${docs[k]}`))?.trashed)]));
    assert.deepEqual(kept.filter(([, t]) => t).map(([k]) => k), [], "nothing was removed here");
    await openFolder(u, P.folderId);
    const rootCard = itemOn(u, { folderId: F.folderId });
    await rootCard.locator('.sync-chip[data-sync="paused"]').waitFor({ state: "visible", timeout: UI_MS });
    assert.deepEqual((await chipsOf(rootCard)).filter((c) => c.kind === "paused"), [{ kind: "paused", label: "Paused", explanation: branchGoneWords("main", REPO) }], "the folder's card says Paused, in the branch-gone words");
    manage = await manageDialog(u, F.folderId, name);
    await manage.getByText(branchGoneWords("main", REPO), { exact: true }).waitFor({ timeout: UI_MS });
  } finally {
    if (token && owner) await revokeToken(owner, token.tokenId).catch(() => undefined);
    await fake.forget(sid).catch(() => undefined);
  }
});

// --- A47.2 ----------------------------------------------------------------------

scenario("A47.2 a document someone filed in a synced folder syncs as far as its grant shares it: the filing says it also goes to GitHub, it lands in a commit naming who added it, GitHub's edit comes in as its owner's document's new version while the folder's people can edit it and waits once they can only view it, and GitHub's deletion takes it out of the folder without trashing it", { tiers: ["local"], needs: ["github-fake"], timeoutMs: PLACED_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  const fake = githubFake(target);
  const tag = caseTag();
  const name = `Policies ${tag}`;
  const homeName = `Travel desk ${tag}`;
  const REPO = "acme/policies";
  const login = `octo-${tag}`;
  const def = githubScenario({ login, repos: [{ fullName: REPO, visibility: "private", files: ["README.md"] }] });
  const repo = scenarioRepo(def, REPO);
  const conn = connectionIdOf(repo.id, "main");
  const root = def.installations[0].repositories[0].branches.main;
  const { sid } = await fake.scenario(def);
  const history = () => fake.history(sid, repo.id);
  const onGitHub = async (change) => {
    const before = (await history()).head;
    const made = await fake.push(sid, repo.id, change);
    await deliverPush(ctx, fake, { repoId: repo.id, installationId: repo.installationId, fullName: REPO, before, after: made.commit, login });
    return { ...made, before };
  };
  try {
    ctx.step("the second account keeps a document in a folder of its own, outside every synced tree, and shares it with a filer, who can edit it and the superadmin's synced folder; that folder holds one document and is connected");
    const SA = await castSuperadmin(target, { notifications: false });
    const [O, X] = await cast(target, ["owner", "filer"], { notifications: false });
    // A commit names a person by the name they chose in Bikeshed (functions/src/lib/github/message.ts displayName). The owner and the filer
    // are this case's own, each given a name as Account would keep it; the superadmin every spec on the stack shares keeps its own.
    const profiles = adminFor(target).db.collection("profiles");
    const filerName = `Dana ${rand4()}`;
    const ownerName = `Sam ${rand4()}`;
    await profiles.doc(X.uid).set({ name: filerName, chosen: true, updatedAt: new Date() });
    await profiles.doc(O.uid).set({ name: ownerName, chosen: true, updatedAt: new Date() });
    const { u, s } = await person(ctx, SA, "superadmin");
    const owner = await openSession(target, O);
    const F = await createFolder(s.http, { name, ownerEmail: SA.email, timeoutMs: SEED_MS });
    precondition(F.status === 200 && F.folderId, `create the synced folder: ${F.status}`);
    const wTitle = `Code of conduct ${tag}`;
    const W = await publish(s.http, { body: md(wTitle, "Be kind."), filename: "notes.md", title: wTitle, folderId: F.folderId, name: "a47-conduct", ownerEmail: SA.email, timeoutMs: SEED_MS });
    precondition(W.versionId === "v1", `publish the folder's own document: ${W.status}`);
    const opened = await shareFolder(target, { owner: s, folder: F, account: X, role: "editor", timeoutMs: SEED_MS });
    precondition(opened.status === 200, `share the synced folder with the filer as an editor: ${opened.status}`);
    const H = await createFolder(owner.http, { name: homeName, ownerEmail: O.email, timeoutMs: SEED_MS });
    precondition(H.status === 200 && H.folderId, `create the owner's folder: ${H.status}`);
    const pTitle = `Travel policy ${tag}`;
    const P_MD = [md(pTitle, "Book the train where you can."), md(pTitle, "Book the train where you can, and keep the receipt."), md(pTitle, "Book the train where you can; fly only over 500 km.")];
    const Pd = await publish(owner.http, { body: P_MD[0], filename: "notes.md", title: pTitle, folderId: H.folderId, name: "a47-travel", ownerEmail: O.email, timeoutMs: SEED_MS });
    precondition(Pd.versionId === "v1", `publish the owner's document: ${Pd.status}`);
    const lent = await share(target, { owner, doc: Pd.docId, account: X, role: "editor", timeoutMs: SEED_MS });
    precondition(lent.status === 200, `share it with the filer as an editor: ${lent.status}`);
    await connectFolder(u, fake, sid, { folderId: F.folderId, name, repoId: repo.id, repo: REPO, path: "policies" });
    await eventually(async () => (await history()).head !== root.sha, { timeout: RECONCILE_MS, interval: 1000, message: "the first commit lands on main" });
    const docIds = [W.docId, Pd.docId];
    let now = await settled(ctx, fake, sid, repo.id, conn, docIds, "the first pass");
    precondition(now.docs[0]?.sync?.state === "synced" && now.docs[1]?.sync === undefined, `the folder's own document is sent, and the owner's, in no synced tree, carries no marker: ${JSON.stringify(now.docs.map((d) => d?.sync ?? null))}`);
    const firstHead = now.hist.head;
    const P_PATH = `policies/${seeded(pTitle, ".md")}`;

    ctx.step("the filer adds it to the synced folder with Add to my folder…, giving the folder's people Can edit: the preview says it also goes to GitHub");
    const { u: x } = await person(ctx, X, "filer");
    await x.page.goto("about:blank", { timeout: UI_MS });
    await x.goto("/shared", { timeout: UI_MS });
    await listed(x, Pd.docId);
    await chooseAction(x, { docId: Pd.docId }, pTitle, "Add to my folder…");
    const filing = dialogOf(x, `Add “${pTitle}” to a folder`);
    await filing.waitFor({ state: "visible", timeout: UI_MS });
    const firstPreview = await posting(x, "/organize", () => filing.getByRole("option", { name: new RegExp(escapeRe(name)) }).first().click());
    precondition(firstPreview.status === 200 && firstPreview.json?.dryRun === true, `the filing's dry run: ${JSON.stringify(firstPreview)}`);
    const editPreview = await posting(x, "/organize", () => filing.getByLabel("That folder’s people").selectOption("editor"));
    precondition(editPreview.json?.role === "editor" && editPreview.json?.dryRun === true, `previewed with Can edit: ${JSON.stringify(editPreview.json)}`);
    const hint = filing.locator("[data-github-move]");
    await hint.first().waitFor({ state: "visible", timeout: UI_MS });
    assert.deepEqual((await hint.allInnerTexts()).map(squash), [alsoGoes(REPO)], "the filing preview says it also goes to the repository");
    const add = filing.getByRole("button", { name: "Add", exact: true });
    await eventually(async () => !(await add.isDisabled()), { timeout: UI_MS, interval: 200, message: "Add, once the preview is in" });
    const filed = await posting(x, "/organize", () => add.click());
    assert.deepEqual([filed.status, filed.json?.kind, filed.json?.role, filed.json?.dryRun], [200, "placed", "editor", false], `filed, giving the folder's people Can edit: ${JSON.stringify(filed.json)}`);

    ctx.step("it lands at the folder's path in one commit naming the filer as the person who added it, and its chip says it is on GitHub through the folder; its home is the owner's folder still");
    await eventually(async () => historyFile(await history(), P_PATH) !== null, { timeout: RECONCILE_MS, interval: 1000, message: "the filed document reaches GitHub" });
    now = await settled(ctx, fake, sid, repo.id, conn, docIds, "the filing's pass");
    const sent = commitsSince(now.hist, firstHead);
    assert.deepEqual(sent.map((c) => c.changed), [{ [P_PATH]: gitBlobSha(P_MD[0]) }], "one commit, adding the document at the folder's path, named by its title");
    assert.ok(sent[0].message.includes(`- ${P_PATH}: added (added to ${name} by ${filerName})`), `the commit names the filer as the person who added it to the folder: ${sent[0].message}`);
    assert.ok(!sent[0].message.includes(ownerName), `and never its owner: ${sent[0].message}`);
    const placed = now.docs[1];
    assert.deepEqual({ folderId: placed?.folderId, placedIn: placed?.placedIn, marker: [placed?.sync?.root, placed?.sync?.conn, placed?.sync?.via], status: statusOf(placed) }, { folderId: H.folderId, placedIn: [F.folderId], marker: [F.folderId, conn, F.folderId], status: { state: "synced", reason: null, path: P_PATH, detail: null } }, "its home is the owner's folder still; it syncs through the folder it was filed in");
    await openDoc(u, Pd.docId);
    await u.page.locator('.viewer-toolbar .sync-chip[data-sync="github"]').waitFor({ state: "visible", timeout: UI_MS });
    assert.deepEqual(await chipsOf(u.page.locator(".viewer-toolbar")), [{ kind: "github", label: "GitHub", explanation: onGitHubThrough(name) }], "its chip: on GitHub through the folder");

    ctx.step("the superadmin, who connected the folder, edits it only through the folder's grant; GitHub's edit comes in as a new version of the owner's document, badged GitHub");
    const through = await readDoc(target, `docs/${Pd.docId}`);
    precondition(!(through?.editors ?? []).includes(SA.email.toLowerCase()) && (through?.editors ?? []).includes(`folder:${F.folderId}`) && (through?.editorMembers ?? []).includes(SA.email.toLowerCase()), `the superadmin edits it through the folder's grant alone: ${JSON.stringify([through?.editors, through?.editorMembers])}`);
    // Opening it asked for a pass over the connection (its nudge), and so did the filing: GitHub's edit waits until the connection holds
    // still, or a pass already under way could read the new head before the push's delivery says who pushed it.
    now = await settled(ctx, fake, sid, repo.id, conn, docIds, "the opening's pass");
    const edit1 = await onGitHub({ files: { [P_PATH]: P_MD[1] }, message: "Keep the receipt" });
    await eventually(async () => {
      const d = await readDoc(target, `docs/${Pd.docId}`);
      return d?.currentVersion !== "v1" || d?.sync?.state === "held";
    }, { timeout: RECONCILE_MS, interval: 1000, message: "a pass has judged GitHub's edit to the filed document" });
    now = await settled(ctx, fake, sid, repo.id, conn, docIds, "GitHub's edit to the filed document");
    const v2 = await readDoc(target, `docs/${Pd.docId}/versions/v2`);
    assert.deepEqual({ version: now.docs[1]?.currentVersion, bytes: await pageBytes(Pd.docId, "v2").catch(() => null), owner: now.docs[1]?.ownerEmail, home: now.docs[1]?.folderId, channel: v2?.publishedBy?.channel ?? null, via: v2?.publishedBy?.via ?? null }, { version: "v2", bytes: P_MD[1], owner: O.email.toLowerCase(), home: H.folderId, channel: "github", via: pushedBy(login, edit1.commit) }, "GitHub's edit comes in as a new version of the owner's document, through GitHub, with the folder's people able to edit it");
    await openDoc(u, Pd.docId);
    const { dialog: details, row } = await versionRow(u, pTitle, "v2");
    const badge = await provenanceOf(row);
    assert.deepEqual([badge.badge, badge.title], ["GitHub", pushedBy(login, edit1.commit)], "Details: the new version is badged GitHub");
    await details.getByRole("button", { name: "Close", exact: true }).click();
    await details.waitFor({ state: "detached", timeout: UI_MS });

    ctx.step("in Share, the folder's people drop to Can view: GitHub's next edit waits, no-access, and Share still says it is on GitHub through the folder");
    await openDoc(u, Pd.docId);
    const mark = u.responseMark();
    await u.page.locator('.viewer-toolbar [aria-label="Share"]').first().click();
    let sharing = dialogOf(u, `Share “${pTitle}”`);
    await sharing.waitFor({ state: "visible", timeout: UI_MS });
    answered(await u.waitForResponse({ method: "GET", path: "/access" }, { since: mark, timeout: UI_MS }), "the dialog's GET /access");
    const roleSelect = sharing.locator(`[id="role-folder-${F.folderId}"]`);
    await roleSelect.waitFor({ state: "visible", timeout: UI_MS });
    const lowered = await posting(u, "/access", () => roleSelect.selectOption("viewer"));
    assert.equal(lowered.status, 200, `the folder's people, Can view: ${JSON.stringify(lowered.json)}`);
    const viewOnly = await readDoc(target, `docs/${Pd.docId}`);
    precondition((viewOnly?.viewers ?? []).includes(`folder:${F.folderId}`) && !(viewOnly?.editorMembers ?? []).includes(SA.email.toLowerCase()), `the placement's grant is below Editor, and the superadmin can only view it: ${JSON.stringify([viewOnly?.viewers, viewOnly?.editors, viewOnly?.editorMembers])}`);
    await u.page.keyboard.press("Escape").catch(() => undefined);
    const edit2 = await onGitHub({ files: { [P_PATH]: P_MD[2] }, message: "Fly only over 500 km" });
    await eventually(async () => {
      const d = await readDoc(target, `docs/${Pd.docId}`);
      return d?.currentVersion !== "v2" || d?.sync?.state === "held";
    }, { timeout: RECONCILE_MS, interval: 1000, message: "a pass has judged GitHub's next edit" });
    now = await settled(ctx, fake, sid, repo.id, conn, docIds, "GitHub's edit, the folder's people able only to view it");
    assert.deepEqual([statusOf(now.docs[1]), now.docs[1]?.currentVersion], [{ state: "held", reason: "no-access", path: P_PATH, detail: [P_PATH] }, "v2"], "GitHub's next edit waits, no-access, and the document keeps its version");
    assert.equal(now.hist.head, edit2.commit, "and nothing is written over GitHub's change");
    await openFolder(u, F.folderId);
    const card = itemOn(u, { docId: Pd.docId });
    await card.locator('.sync-chip[data-sync="waiting"]').waitFor({ state: "visible", timeout: UI_MS });
    assert.deepEqual(await chipsOf(card), [{ kind: "waiting", label: "Waiting", explanation: noAccessFact(P_PATH) }], "its card in the folder: Waiting, with the no-access fact");
    await openDoc(u, Pd.docId);
    const again = u.responseMark();
    await u.page.locator('.viewer-toolbar [aria-label="Share"]').first().click();
    sharing = dialogOf(u, `Share “${pTitle}”`);
    await sharing.waitFor({ state: "visible", timeout: UI_MS });
    answered(await u.waitForResponse({ method: "GET", path: "/access" }, { since: again, timeout: UI_MS }), "the dialog's GET /access");
    const githubRow = sharing.locator("[data-github]");
    await githubRow.waitFor({ state: "visible", timeout: UI_MS });
    const placementRow = sharing.locator(`[data-placement="${F.folderId}"]`);
    await placementRow.waitFor({ state: "visible", timeout: UI_MS });
    assert.deepEqual({ line: squash(await githubRow.locator(".share-name").innerText()), who: squash(await githubRow.locator(".share-sub").innerText()), through: (await placementRow.locator(".share-sub").allInnerTexts()).map(squash).some((t) => t.endsWith(`· on GitHub: ${REPO}`)) }, { line: `${REPO} on GitHub`, who: PRIVATE, through: true }, "Share's GitHub line still names the repository, and the folder's row that it sends it there");
    await u.page.keyboard.press("Escape").catch(() => undefined);

    ctx.step("GitHub deletes the file: the document is taken out of the folder, not put in the Trash, and its home and version are as its owner left them");
    const deleted = await onGitHub({ files: { [P_PATH]: null }, message: "Remove the travel policy" });
    await eventually(async () => {
      const d = await readDoc(target, `docs/${Pd.docId}`);
      return !(d?.placedIn ?? []).includes(F.folderId) || Boolean(d?.trashed) || d?.sync?.reason === "removed-on-github";
    }, { timeout: RECONCILE_MS, interval: 1000, message: "a pass has judged GitHub's deletion of the filed document" });
    now = await settled(ctx, fake, sid, repo.id, conn, docIds, "GitHub's deletion");
    const left = now.docs[1];
    assert.deepEqual({ placedIn: left?.placedIn ?? [], placements: (left?.placements ?? []).map((p) => p.folderId), trashed: Boolean(left?.trashed) }, { placedIn: [], placements: [], trashed: false }, "GitHub's deletion takes it out of the folder, and never puts it in the Trash");
    assert.deepEqual({ home: left?.folderId, owner: left?.ownerEmail, version: left?.currentVersion, marker: left?.sync?.conn ?? null }, { home: H.folderId, owner: O.email.toLowerCase(), version: "v2", marker: null }, "the owner's document is untouched in its home: its folder, owner and version as they were, and no marker left");
    assert.equal(now.hist.head, deleted.commit, "and nothing puts it back on GitHub");
    await openFolder(u, F.folderId);
    await itemOn(u, { docId: W.docId }).waitFor({ state: "visible", timeout: UI_MS });
    assert.equal(await itemOn(u, { docId: Pd.docId }).count(), 0, "the folder no longer lists it");
  } finally {
    await fake.forget(sid).catch(() => undefined);
  }
});
