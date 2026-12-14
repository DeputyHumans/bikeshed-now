// SPDX-License-Identifier: Apache-2.0
// A51 What GitHub sync's hardening changes, end to end in a real browser against the stack's fake GitHub: somebody else's document renamed where it is and moved, a dropped draft in Activity, the breaker's list and Put back under a paused connection, and a login with an underscore (SPEC §27).

/**
 * Four cases (each needs `github-fake`: build the stack with --github-fake).
 * The stack's superadmin works through the real pages; a second account owns
 * a document in A51.1. A change on GitHub is made through the fake's control
 * port, as a person's push makes one, and its push delivered to the webhook
 * signed as GitHub signs one; a pull request is merged there as a person
 * merges one, and its event delivered the same way (lib/github-case.mjs
 * deliverPush, deliverPullRequest). Every step that reads a record first
 * waits until the connection holds still (lib/github-case.mjs settled). The
 * words asserted are the product's, as app/src/workspace/sync.ts,
 * app/src/activity.ts and the manage view say them.
 *
 *   A51.1  somebody else's document renamed on GitHub
 *     1. The superadmin's folder, which a second account can edit, holds a
 *        document the second account published there, and is connected.
 *     2. A push renames its file where it is: the superadmin, who connected
 *        the folder and can edit the document, takes the new name, with no
 *        new version; its title, address, home and owner stay, and its row
 *        shows the new file name.
 *     3. A second push moves it to another directory: it waits,
 *        moved-on-github, since only its owner moves its home, and its View
 *        on GitHub ↗ goes to GitHub's place, never the one it left.
 *   A51.2  a dropped draft in Activity
 *     1. A folder holding a Markdown document is connected.
 *     2. The owner saves a draft in the editor; GitHub edits the file: a pull
 *        request opens carrying the version and the draft.
 *     3. A person merges it on GitHub: the merged file is the next version,
 *        the draft is gone, and the document's Activity says the draft was
 *        dropped when the pull request was merged by who merged it, with
 *        "#n" linking to the pull request on the fake GitHub.
 *   A51.3  the breaker's list, and Put back under a paused connection
 *     1. Three folders of the superadmin's are connected to three paths of
 *        one repository: Guides with seven documents, Recipes with one,
 *        Notes with one.
 *     2. A push removes six of the Guides: the breaker trips, Guides pauses
 *        `deletes`, and nothing goes to the Trash.
 *     3. A push removes Recipes' only file, its folder gone with it: Recipes
 *        pauses `path-gone`.
 *     4. Main refuses updates, and Notes gets a new version: the connection
 *        pauses, `protected`, over all three.
 *     5. The manage view, every row in the connection's words: Guides lists
 *        the six paths GitHub removed under how many, and keeps both its
 *        answers; Recipes keeps Put them back on GitHub; Notes has Sync now.
 *     6. Put them back on GitHub on Recipes, while the connection is
 *        paused: nothing is written yet. Main takes updates again, and Sync
 *        now: the connection resumes, Recipes' file is back on GitHub, and
 *        Notes' new version is sent.
 *   A51.4  a login with an underscore
 *        A folder with a document is connected, and a push whose sender is
 *        `mona-cat_octo` edits it: History's GitHub badge names who pushed
 *        it, by that login.
 *
 * Negative controls (e2e/patches/controls-a51-*, each on a --github-fake
 * stack): `rename-held` puts back the rule that only the folder's owner's own
 * document follows a rename, so A51.1 step 2 waits moved-on-github and fails
 * on "GitHub's rename where it is renames its file"; `no-entry` never writes
 * the `draft.dropped` event, so A51.2 step 3 fails on "Activity says the
 * merge dropped the draft"; `breaker-items` never sends the paths the breaker
 * stored, so A51.3 step 5 fails on "lists the six paths GitHub removed";
 * `login` puts back the login pattern without `_`, so the webhook keeps no
 * login and A51.4 fails on "History names who pushed it". Four in all.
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
import { openSession } from "../../lib/session.mjs";
import { closeAdmin, readDoc, readObject, readVersionObject, rtdbGet } from "../../lib/admin.mjs";
import { sessionsFor } from "../../lib/presence.mjs";
import { eventually } from "../../lib/assert.mjs";
import { commitsSince, connectionIdOf, githubFake, githubScenario, historyFile, scenarioRepo } from "../../lib/github-fake.mjs";
import { connectFolder, deliverPullRequest, deliverPush, dialogOf, folderMenu, itemOn, MANAGE_ITEM, manageTitle, openFolder, person, RECONCILE_MS, seeded, settled as settledOn, UI_MS } from "../../lib/github-case.mjs";

const target = currentTarget();
after(() => (target ? closeAdmin(target) : undefined));

const SECOND = 1000;
/** A51.1: two accounts, seeding, the round trip, two passes and the viewer. */
const RENAME_MS = 1200 * SECOND;
/** A51.2: a sign-in, seeding, the round trip, a draft saved in the editor, two passes and Activity. */
const DROPPED_MS = 1200 * SECOND;
/** A51.3: a sign-in, seeding nine documents, three round trips, five passes and the manage view. */
const BREAKER_MS = 2400 * SECOND;
/** A51.4: a sign-in, seeding, the round trip, a pass and History. */
const LOGIN_MS = 900 * SECOND;
/** Their sum: the scan reads a product, never a sum (lib/budget.mjs). */
export const E2E_FILE_TIMEOUT_MS = 5700 * SECOND;
const SEED_MS = 150 * SECOND;

// --- what the product says, quoted from its source ------------------------------

/** app/src/workspace/sync.ts pausedWords("protected", …), as the manage view's rows say it. */
const protectedWords = (branch) => `Paused. GitHub refused Bikeshed's push to ${branch}. Let Bikeshed's App bypass the branch's rules, or connect another branch.`;
/** sync.ts removedLine. */
const removedLine = (n, path, head) => `GitHub removed ${n} documents from ${path} in ${head.slice(0, 7)}.`;
/** The manage view's answers (app/src/components/GitHubManage.tsx). */
const TRASH_THEM = "Put them in the Trash";
const PUT_BACK = "Put them back on GitHub";
const SYNC_NOW = "Sync now";
const REMOVE = "Remove…";
/** app/src/activity.ts droppedWords, merged, with a login. */
const droppedMerged = (n, login) => `dropped the draft when pull request #${n} was merged by @${login}`;
/** functions/src/lib/actor.ts githubVia: who pushed the head a pass read, when the webhook said so. */
const pushedBy = (login, sha) => `GitHub, pushed by @${login} (${sha.slice(0, 7)})`;
/** app/src/viewer/githubEntries.ts. */
const OPEN_ON_GITHUB = "Open on GitHub ↗";

// --- helpers --------------------------------------------------------------------

const caseTag = () => `${runTag(target.runId)}-${rand4()}`;
const md = (title, words) => Buffer.from(`# ${title}\n\n${words}\n`, "utf8");
const squash = (text) => text.replace(/\s+/g, " ").trim();
const baseName = (path) => path.slice(path.lastIndexOf("/") + 1);

/** Until the connection holds still (lib/github-case.mjs settled), on this stack. */
const settled = (ctx, fake, sid, repoId, conn, docIds, what) => settledOn(ctx, target, fake, sid, repoId, conn, docIds, what);

/** What a document's status says: {state, reason, path, there}, each null when absent. */
const statusOf = (data) => (data?.sync ? { state: data.sync.state ?? null, reason: data.sync.reason ?? null, path: data.sync.path ?? null, there: data.sync.there ?? null } : null);

/** A version's page, as a version stores it: its Markdown source. */
async function pageBytes(docId, versionId) {
  const v = await readDoc(target, `docs/${docId}/versions/${versionId}`);
  precondition(v, `docs/${docId}/versions/${versionId} exists`);
  return readVersionObject(target, docId, versionId, v, v.sourceEntry ?? "index.md");
}

/** A document's viewer, loaded afresh, its toolbar there. */
async function openDoc(u, docId) {
  await u.page.goto("about:blank", { timeout: UI_MS });
  await u.goto(`/d/${encodeURIComponent(docId)}`, { timeout: UI_MS });
  await u.page.locator(".viewer-toolbar").first().waitFor({ state: "visible", timeout: UI_MS });
}

/** The file name a document's card or row shows, or null for none. */
async function fileNameShown(u, docId) {
  const item = itemOn(u, { docId });
  await item.waitFor({ state: "visible", timeout: UI_MS });
  const shown = item.locator(".doc-file-name");
  return (await shown.count()) > 0 ? squash(await shown.first().innerText()) : null;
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

/** Press `button` and the page's POST /github with `op` it made: {status, json}. */
async function pressing(u, button, op) {
  const posts = u.capture({ paths: ["/github"] });
  try {
    await button.click();
    const r = await posts.waitFor({ path: "/github", op }, { timeout: UI_MS });
    return { status: r.status, json: r.json };
  } finally {
    posts.stop();
  }
}

/** Until nobody is in the editor of `docId` as a pass reads it (functions/src/lib/presence.ts `liveEditing`). */
async function editorGone(docId, account, what) {
  await eventually(async () => !sessionsFor(await rtdbGet(target, `status/${docId}/peers`), account.uid).some((p) => p.mode === "edit"), { timeout: UI_MS, interval: 250, message: what });
}

/** A change made on GitHub through the fake, and its push delivered to the webhook as `login`'s: {commit, tree, before}. */
async function pushOn(ctx, fake, sid, repo, fullName, login, change) {
  const before = (await fake.history(sid, repo.id)).head;
  const made = await fake.push(sid, repo.id, change);
  await deliverPush(ctx, fake, { repoId: repo.id, installationId: repo.installationId, fullName, before, after: made.commit, login });
  return { ...made, before };
}

// --- A51.1 ----------------------------------------------------------------------

scenario("A51.1 GitHub renaming somebody else's document where it is renames its file for the folder's owner who can edit it, keeping its title, address and home, and a move to another directory waits for its owner, its Open on GitHub ↗ going to GitHub's place", { tiers: ["local"], needs: ["github-fake"], timeoutMs: RENAME_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  const fake = githubFake(target);
  const tag = caseTag();
  const name = `Library ${tag}`;
  const REPO = "acme/library";
  const login = `octo-${tag}`;
  const def = githubScenario({ login, repos: [{ fullName: REPO, visibility: "private", files: ["README.md"] }] });
  const repo = scenarioRepo(def, REPO);
  const conn = connectionIdOf(repo.id, "main");
  const root = def.installations[0].repositories[0].branches.main;
  const { sid } = await fake.scenario(def);
  const history = () => fake.history(sid, repo.id);
  try {
    // --- 1 ---
    ctx.step("the superadmin's folder, which a second account can edit, holds the second account's document, and is connected");
    const SA = await castSuperadmin(target, { notifications: false });
    const [W] = await cast(target, ["writer"], { notifications: false });
    const { u, s } = await person(ctx, SA, "superadmin");
    const writer = await openSession(target, W);
    const F = await createFolder(s.http, { name, ownerEmail: SA.email, timeoutMs: SEED_MS });
    precondition(F.status === 200 && F.folderId, `create the folder: ${F.status}`);
    const lent = await shareFolder(target, { owner: s, folder: F, account: W, role: "editor", timeoutMs: SEED_MS });
    precondition(lent.status === 200, `share the folder with the second account: ${lent.status}`);
    const title = `Reading list ${tag}`;
    const V1 = md(title, "Books worth the time.");
    const Z = await publish(writer.http, { body: V1, filename: "notes.md", title, folderId: F.folderId, name: "a51-reading", ownerEmail: W.email, timeoutMs: SEED_MS });
    precondition(Z.versionId === "v1", `the second account publishes in the folder: ${Z.status} ${JSON.stringify(Z.json)}`);
    await connectFolder(u, fake, sid, { folderId: F.folderId, name, repoId: repo.id, repo: REPO, path: "lib" });
    await eventually(async () => (await history()).head !== root.sha, { timeout: RECONCILE_MS, interval: 1000, message: "the first commit lands on main" });
    let now = await settled(ctx, fake, sid, repo.id, conn, [Z.docId], "the first pass");
    const AT = `lib/${seeded(title, ".md")}`;
    precondition(now.docs[0]?.sync?.state === "synced" && now.docs[0]?.sync?.path === AT, `the first pass sent it: ${JSON.stringify(statusOf(now.docs[0]))}`);
    const before = now.docs[0];

    // --- 2 ---
    ctx.step("a push renames its file where it is: the folder's owner, who can edit it, takes the new name, with no new version");
    const RENAMED = `lib/${seeded(`Books ${tag}`, ".md")}`;
    const renamed = await pushOn(ctx, fake, sid, repo, REPO, login, { renames: { [AT]: RENAMED }, message: "Rename the reading list" });
    await eventually(async () => {
      const d = await readDoc(target, `docs/${Z.docId}`);
      return d?.fileName !== before.fileName || d?.sync?.state === "held" || Boolean(d?.trashed);
    }, { timeout: RECONCILE_MS, interval: 1000, message: "a pass has judged GitHub's rename" });
    now = await settled(ctx, fake, sid, repo.id, conn, [Z.docId], "the rename's pass");
    const after1 = now.docs[0];
    assert.deepEqual(
      { status: statusOf(after1), fileName: after1?.fileName ?? null },
      { status: { state: "synced", reason: null, path: RENAMED, there: null }, fileName: baseName(RENAMED) },
      "GitHub's rename where it is renames its file: synced at GitHub's new path, under its new file name",
    );
    assert.deepEqual(
      { title: after1?.title, address: after1?.address ?? null, folder: after1?.folderId, owner: after1?.ownerUid ?? null, version: after1?.currentVersion, trashed: Boolean(after1?.trashed) },
      { title: before.title, address: before.address ?? null, folder: F.folderId, owner: before.ownerUid ?? null, version: "v1", trashed: false },
      "its title, address, home and owner stay, and no version is made",
    );
    assert.equal(now.hist.head, renamed.commit, `nothing is written back to GitHub for its own rename: ${JSON.stringify(commitsSince(now.hist, renamed.commit).map((c) => c.message))}`);
    await openFolder(u, F.folderId);
    assert.equal(await fileNameShown(u, Z.docId), baseName(RENAMED), "its row shows the new file name");

    // --- 3 ---
    ctx.step("a second push moves it to another directory: it waits for its owner, moved-on-github");
    const MOVED = `lib/archive/${baseName(RENAMED)}`;
    const moved = await pushOn(ctx, fake, sid, repo, REPO, login, { renames: { [RENAMED]: MOVED }, message: "Archive the reading list" });
    await eventually(async () => {
      const d = await readDoc(target, `docs/${Z.docId}`);
      return d?.sync?.state === "held" || d?.sync?.path !== RENAMED || Boolean(d?.trashed);
    }, { timeout: RECONCILE_MS, interval: 1000, message: "a pass has judged GitHub's move" });
    now = await settled(ctx, fake, sid, repo.id, conn, [Z.docId], "the move's pass");
    const after2 = now.docs[0];
    assert.deepEqual(
      { status: statusOf(after2), fileName: after2?.fileName ?? null, folder: after2?.folderId, trashed: Boolean(after2?.trashed) },
      { status: { state: "held", reason: "moved-on-github", path: RENAMED, there: [MOVED] }, fileName: baseName(RENAMED), folder: F.folderId, trashed: false },
      "a move to another directory waits, moved-on-github, naming GitHub's place: the document stays where it is here",
    );
    assert.equal(now.hist.head, moved.commit, "and nothing moves it back on GitHub");

    ctx.step("the superadmin opens it: Open on GitHub ↗ goes to GitHub's place");
    await openDoc(u, Z.docId);
    await u.page.locator('.viewer-toolbar .sync-chip[data-sync="waiting"]').waitFor({ state: "visible", timeout: UI_MS });
    // The entry is drawn once GitHub's web address is known, which the page asks for once the record says GitHub holds the document.
    let opened = null;
    await eventually(async () => {
      const waiting = u.context.waitForEvent("page", { timeout: 30 * SECOND }).catch(() => null);
      try {
        await u.chooseMenu(OPEN_ON_GITHUB, { timeout: 10 * SECOND });
      } catch {
        return false;
      }
      opened = waiting;
      return true;
    }, { timeout: UI_MS, interval: 1000, message: `the More menu offers ${OPEN_ON_GITHUB}` });
    const page = await opened;
    precondition(page, `${OPEN_ON_GITHUB} opened a page beside the viewer`);
    let at;
    try {
      at = await eventually(async () => (page.url() !== "about:blank" && page.url() !== "" ? page.url() : false), { timeout: 30 * SECOND, interval: 200, message: "the new page has an address" });
    } finally {
      await page.close().catch(() => undefined);
    }
    assert.equal(at, `${fake.origin}/${REPO}/blob/main/${MOVED}`, "Open on GitHub ↗ goes to the file where GitHub has it now, never the place it left");
  } finally {
    await fake.forget(sid).catch(() => undefined);
  }
});

// --- A51.2 ----------------------------------------------------------------------

scenario("A51.2 a merged pull request that carried a draft drops it, and the document's Activity says so, naming the pull request and who merged it, its number a link to the pull request", { tiers: ["local"], needs: ["github-fake"], timeoutMs: DROPPED_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  const fake = githubFake(target);
  const tag = caseTag();
  const name = `Memos ${tag}`;
  const REPO = "acme/memos";
  const login = `octo-${tag}`;
  const def = githubScenario({ login, repos: [{ fullName: REPO, visibility: "private", files: ["README.md"] }] });
  const repo = scenarioRepo(def, REPO);
  const conn = connectionIdOf(repo.id, "main");
  const root = def.installations[0].repositories[0].branches.main;
  const { sid } = await fake.scenario(def);
  const history = (branch) => fake.history(sid, repo.id, branch ? { branch } : {});
  try {
    // --- 1 ---
    ctx.step("the superadmin's folder holds a Markdown document, connected to a private repository");
    const SA = await castSuperadmin(target, { notifications: false });
    const { u, s } = await person(ctx, SA, "superadmin");
    const F = await createFolder(s.http, { name, ownerEmail: SA.email, timeoutMs: SEED_MS });
    precondition(F.status === 200 && F.folderId, `create the folder: ${F.status}`);
    const title = `Offsite ${tag}`;
    const V1 = md(title, "Where we meet, and when.");
    const PUSHED = md(title, "Where we meet, and when, from GitHub.");
    const RESOLVED = md(title, "Where we meet, when, and who drives, from GitHub's merge.");
    const E = await publish(s.http, { body: V1, filename: "notes.md", title, folderId: F.folderId, name: "a51-offsite", ownerEmail: SA.email, timeoutMs: SEED_MS });
    precondition(E.versionId === "v1", `publish the document: ${E.status} ${JSON.stringify(E.json)}`);
    await connectFolder(u, fake, sid, { folderId: F.folderId, name, repoId: repo.id, repo: REPO, path: "memos" });
    await eventually(async () => (await history()).head !== root.sha, { timeout: RECONCILE_MS, interval: 1000, message: "the first commit lands on main" });
    let now = await settled(ctx, fake, sid, repo.id, conn, [E.docId], "the first pass");
    const PATH = `memos/${seeded(title, ".md")}`;
    const sent = now.hist.head;
    precondition(now.docs[0]?.sync?.state === "synced" && historyFile(now.hist, PATH)?.equals(V1), `the first pass sent it: ${JSON.stringify(statusOf(now.docs[0]))}`);

    // --- 2 ---
    ctx.step("the owner saves a draft in the editor, and GitHub edits the file: a pull request opens carrying the version and the draft");
    await openDoc(u, E.docId);
    await u.enterEdit({ timeout: UI_MS });
    const typed = ` Drafted ${rand4()}.`;
    await u.typeAndAutosave("p", typed, { timeout: UI_MS });
    await u.done({ timeout: UI_MS });
    const drafted = await readDoc(target, `docs/${E.docId}`);
    const prefix = drafted?.draft?.storagePrefix;
    precondition(drafted?.draft?.baseVersion === "v1" && typeof prefix === "string", `the editor saved a draft of v1: ${JSON.stringify(drafted?.draft ?? null)}`);
    const DRAFT = await readObject(target, `${prefix}/index.md`);
    precondition(DRAFT?.toString("utf8").includes(typed.trim()), `the draft's page holds what was typed: ${JSON.stringify(DRAFT?.toString("utf8") ?? null)}`);
    await editorGone(E.docId, SA, "nobody is in the editor, as a pass reads it");
    now = await settled(ctx, fake, sid, repo.id, conn, [E.docId], "after the draft");
    const pushed = await pushOn(ctx, fake, sid, repo, REPO, login, { files: { [PATH]: PUSHED }, message: "Add the date" });
    precondition(pushed.before === sent, `GitHub's edit is the first change since the first pass: ${JSON.stringify([pushed.before, sent])}`);
    await eventually(async () => {
      const d = await readDoc(target, `docs/${E.docId}`);
      return (d?.sync?.state === "conflict" && d.sync.pr !== undefined) || d?.sync?.state === "held" || d?.currentVersion !== "v1";
    }, { timeout: RECONCILE_MS, interval: 1000, message: "a pass has judged the draft and GitHub's edit" });
    now = await settled(ctx, fake, sid, repo.id, conn, [E.docId], "the conflict's pass");
    const n = now.docs[0]?.sync?.pr;
    precondition(now.docs[0]?.sync?.state === "conflict" && typeof n === "number", `a conflict in a pull request: ${JSON.stringify(now.docs[0]?.sync ?? null)}`);
    const pull = (await fake.pulls(sid, repo.id)).pulls.find((p) => p.number === n);
    const carried = (await readDoc(target, `githubConnections/${conn}/items/${E.docId}`))?.pr?.carried;
    precondition(pull?.state === "open" && carried?.draft === prefix && historyFile(await history(pull.head), PATH)?.equals(DRAFT), `the pull request carries the version and the draft: ${JSON.stringify([pull?.state, carried])}`);

    // --- 3 ---
    ctx.step("a person merges it on GitHub: the merged file is the next version, and the draft is gone");
    await fake.mergePull(sid, repo.id, n, { method: "merge", files: { [PATH]: RESOLVED } });
    const closedAt = (await fake.pulls(sid, repo.id)).pulls.find((p) => p.number === n)?.closedAt;
    await deliverPullRequest(ctx, fake, { repoId: repo.id, installationId: repo.installationId, fullName: REPO, number: n, merged: true, head: pull.head, login, closedAt });
    await eventually(async () => {
      const d = await readDoc(target, `docs/${E.docId}`);
      return d?.currentVersion !== "v1" || d?.sync?.state !== "conflict";
    }, { timeout: RECONCILE_MS, interval: 1000, message: "a pass has settled the merge" });
    now = await settled(ctx, fake, sid, repo.id, conn, [E.docId], "the merge's pass");
    assert.deepEqual(
      { version: now.docs[0]?.currentVersion, bytes: await pageBytes(E.docId, "v2"), draft: now.docs[0]?.draft ?? null, state: now.docs[0]?.sync?.state },
      { version: "v2", bytes: RESOLVED, draft: null, state: "synced" },
      "the merge makes the merged file the next version, and the draft it carried is gone",
    );

    ctx.step("the document's Activity says the merge dropped the draft, who merged it, and links #n to the pull request");
    await openDoc(u, E.docId);
    await u.chooseMenu("Activity…", { timeout: UI_MS });
    const dialog = u.page.getByRole("dialog", { name: /^Activity on / });
    await dialog.waitFor({ state: "visible", timeout: UI_MS });
    // The row is drawn once the activity is fetched, and its link once GitHub's web address is known, which the panel asks for then.
    const row = await eventually(async () => {
      const rows = await dialog.locator("li.activity-row").evaluateAll((lis) =>
        lis.flatMap((li) => {
          const words = [...li.querySelectorAll(":scope > span")].map((x) => x.textContent.trim()).find((t) => t.startsWith("dropped the draft"));
          if (!words) return [];
          const a = li.querySelector(":scope > span a");
          return [{ words, link: a ? { text: a.textContent.trim(), href: a.getAttribute("href") } : null }];
        }),
      );
      return rows.length > 0 && rows.every((r) => r.link) ? rows : false;
    }, { timeout: 30 * SECOND, interval: 500, message: "Activity's dropped-draft row, with its link" }).catch(async () => null);
    assert.deepEqual(row, [{ words: droppedMerged(n, login), link: { text: `#${n}`, href: `${fake.origin}/${REPO}/pull/${n}` } }], "Activity says the merge dropped the draft, by whom, with #n linking to the pull request on the fake GitHub");
  } finally {
    await fake.forget(sid).catch(() => undefined);
  }
});

// --- A51.3 ----------------------------------------------------------------------

scenario("A51.3 a connection paused over a tripped breaker and a folder gone from GitHub keeps both their answers, the breaker listing the paths GitHub removed, and Put back pressed while it is paused restores the folder once the connection resumes", { tiers: ["local"], needs: ["github-fake"], timeoutMs: BREAKER_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  const fake = githubFake(target);
  const tag = caseTag();
  const REPO = "acme/kitchen";
  const login = `octo-${tag}`;
  const def = githubScenario({ login, repos: [{ fullName: REPO, visibility: "private", files: ["README.md"] }] });
  const repo = scenarioRepo(def, REPO);
  const conn = connectionIdOf(repo.id, "main");
  const root = def.installations[0].repositories[0].branches.main;
  const { sid } = await fake.scenario(def);
  const history = () => fake.history(sid, repo.id);
  const mappingOf = (folderId) => readDoc(target, `githubConnections/${conn}/mappings/${folderId}`);
  try {
    // --- 1 ---
    ctx.step("three folders of the superadmin's, Guides with seven documents, Recipes with one and Notes with one, are connected to three paths of one repository");
    const SA = await castSuperadmin(target, { notifications: false });
    const { u, s } = await person(ctx, SA, "superadmin");
    const folders = { G: { name: `Guides ${tag}`, path: "guides" }, R: { name: `Recipes ${tag}`, path: "recipes" }, N: { name: `Notes ${tag}`, path: "notes" } };
    for (const f of Object.values(folders)) {
      const made = await createFolder(s.http, { name: f.name, ownerEmail: SA.email, timeoutMs: SEED_MS });
      precondition(made.status === 200 && made.folderId, `create ${f.name}: ${made.status}`);
      f.folderId = made.folderId;
    }
    const guideTitles = ["Knives", "Stock", "Bread", "Rice", "Eggs", "Sauces", "Pickles"].map((t) => `${t} ${tag}`);
    const docs = [];
    const add = async (key, title, words) => {
      const body = md(title, words);
      const made = await publish(s.http, { body, filename: "notes.md", title, folderId: folders[key].folderId, name: `a51-${key.toLowerCase()}-${docs.length}`, ownerEmail: SA.email, timeoutMs: SEED_MS });
      precondition(made.versionId === "v1", `publish ${title}: ${made.status} ${JSON.stringify(made.json)}`);
      const doc = { key, title, body, docId: made.docId, path: `${folders[key].path}/${seeded(title, ".md")}` };
      docs.push(doc);
      return doc;
    };
    for (const t of guideTitles) await add("G", t, `How we handle ${t.toLowerCase()}.`);
    const recipe = await add("R", `Soup ${tag}`, "Onions first, then the rest.");
    const note = await add("N", `Shopping ${tag}`, "Salt, flour, lemons.");
    const docIds = docs.map((d) => d.docId);
    for (const f of Object.values(folders)) {
      await connectFolder(u, fake, sid, { folderId: f.folderId, name: f.name, repoId: repo.id, repo: REPO, path: f.path });
    }
    await eventually(async () => (await history()).head !== root.sha, { timeout: RECONCILE_MS, interval: 1000, message: "the first commit lands on main" });
    let now = await settled(ctx, fake, sid, repo.id, conn, docIds, "the first passes");
    precondition(docs.every((d, i) => now.docs[i]?.sync?.state === "synced" && historyFile(now.hist, d.path)?.equals(d.body)), `the three folders' documents are on GitHub: ${JSON.stringify(now.docs.map(statusOf))}`);

    // --- 2 ---
    ctx.step("a push removes six of the Guides: the breaker trips, and nothing goes to the Trash");
    const six = docs.filter((d) => d.key === "G").slice(0, 6);
    const many = await pushOn(ctx, fake, sid, repo, REPO, login, { files: Object.fromEntries(six.map((d) => [d.path, null])), message: "Clear out the guides" });
    await eventually(async () => (await mappingOf(folders.G.folderId))?.state === "paused" || (await Promise.all(six.map((d) => readDoc(target, `docs/${d.docId}`)))).some((d) => d?.trashed), { timeout: RECONCILE_MS, interval: 1000, message: "a pass has judged the six removals" });
    now = await settled(ctx, fake, sid, repo.id, conn, docIds, "the six removals");
    const tripped = await mappingOf(folders.G.folderId);
    const sixPaths = six.map((d) => d.path).sort();
    precondition(tripped?.state === "paused" && tripped?.reason === "deletes" && tripped?.deletes?.count === 6, `Guides pauses, deletes, on six: ${JSON.stringify([tripped?.state, tripped?.reason, tripped?.deletes?.count])}`);
    precondition(six.every((d) => !now.docs[docIds.indexOf(d.docId)]?.trashed), "nothing of a push the breaker stopped went to the Trash");

    // --- 3 ---
    ctx.step("a push removes Recipes' only file, its folder gone with it: Recipes pauses, path-gone");
    await pushOn(ctx, fake, sid, repo, REPO, login, { files: { [recipe.path]: null }, message: "Drop the recipes" });
    await eventually(async () => (await mappingOf(folders.R.folderId))?.state === "paused" || Boolean((await readDoc(target, `docs/${recipe.docId}`))?.trashed), { timeout: RECONCILE_MS, interval: 1000, message: "a pass has found Recipes gone" });
    now = await settled(ctx, fake, sid, repo.id, conn, docIds, "Recipes gone");
    const goneMapping = await mappingOf(folders.R.folderId);
    precondition(goneMapping?.state === "paused" && goneMapping?.reason === "path-gone" && !now.docs[docIds.indexOf(recipe.docId)]?.trashed, `Recipes pauses, path-gone, and its document stays: ${JSON.stringify([goneMapping?.state, goneMapping?.reason])}`);

    // --- 4 ---
    ctx.step("main refuses updates, and Notes gets a new version: the connection pauses, protected, over all three");
    await fake.protect(sid, repo.id, { refuse: true });
    const NOTE_V2 = md(note.title, "Salt, flour, lemons, and butter.");
    const v2 = await updateUpload(s.http, note.docId, { body: NOTE_V2, filename: "notes.md", baseVersion: "v1", expect: 200, timeoutMs: SEED_MS });
    precondition(v2.json?.versionId === "v2", `Notes' new version: ${v2.status} ${JSON.stringify(v2.json)}`);
    await eventually(async () => (await readDoc(target, `githubConnections/${conn}`))?.state === "paused", { timeout: RECONCILE_MS, interval: 1000, message: "a pass has tried to send Notes' new version" });
    now = await settled(ctx, fake, sid, repo.id, conn, docIds, "the refused push");
    const pausedAt = now.hist.head;
    precondition(now.conn?.state === "paused" && now.conn?.reason === "protected", `the connection pauses, protected: ${JSON.stringify([now.conn?.state, now.conn?.reason])}`);

    // --- 5 ---
    ctx.step("the manage view: every row in the connection's words; Guides lists the six paths and keeps both answers, Recipes keeps Put back, Notes has Sync now");
    const manage = await manageDialog(u, folders.G.folderId, folders.G.name);
    const rowOf = (key) => manage.locator(".member-row").filter({ hasText: `⇄ ${folders[key].name}` }).first();
    await rowOf("G").getByRole("button", { name: PUT_BACK, exact: true }).waitFor({ timeout: UI_MS });
    const seen = {};
    for (const key of ["G", "R", "N"]) {
      const row = rowOf(key);
      await row.waitFor({ state: "visible", timeout: UI_MS });
      seen[key] = {
        words: squash(await row.locator(":scope .share-principal > .share-sub").first().innerText()),
        removed: (await row.locator(".sync-removed li").allInnerTexts()).map(squash),
        buttons: (await row.locator(".member-actions button").allInnerTexts()).map(squash),
      };
    }
    const guidesSaid = squash(await rowOf("G").locator(":scope .share-principal > .share-sub").nth(1).innerText());
    assert.equal(guidesSaid, removedLine(6, "guides", many.commit), "Guides says how many GitHub removed, from where and in which commit");
    assert.deepEqual(seen.G.removed, sixPaths, "and lists the six paths GitHub removed, under how many");
    assert.deepEqual(seen, {
      G: { words: protectedWords("main"), removed: sixPaths, buttons: [TRASH_THEM, PUT_BACK, SYNC_NOW, REMOVE] },
      R: { words: protectedWords("main"), removed: [], buttons: [PUT_BACK, SYNC_NOW, REMOVE] },
      N: { words: protectedWords("main"), removed: [], buttons: [SYNC_NOW, REMOVE] },
    }, "under the connection's pause, every row says it, the breaker's row keeps both its answers, and the folder gone from GitHub keeps Put them back on GitHub");

    // --- 6 ---
    ctx.step("Put them back on GitHub on Recipes, while the connection is paused: nothing is written yet");
    const asked = await pressing(u, rowOf("R").getByRole("button", { name: PUT_BACK, exact: true }), "putBack");
    assert.equal(asked.status, 200, `Put them back on GitHub: ${asked.status} ${JSON.stringify(asked.json)}`);
    now = await settled(ctx, fake, sid, repo.id, conn, docIds, "Put back under the pause");
    const waiting = await mappingOf(folders.R.folderId);
    // The answer ends the folder's own pause at once, and a pass may let its records go of their files meanwhile (lib/github/breaker.ts):
    // what it puts back on GitHub is a send, which waits for the connection.
    assert.deepEqual({ head: now.hist.head, file: historyFile(now.hist, recipe.path), conn: [now.conn?.state, now.conn?.reason], mapping: [waiting?.state, waiting?.reason ?? null] }, { head: pausedAt, file: null, conn: ["paused", "protected"], mapping: ["connected", null] }, "Put back ends Recipes' own pause, and nothing is written to GitHub while the connection is paused");

    ctx.step("main takes updates again, and Sync now: the connection resumes, and Recipes' file is back on GitHub beside Notes' new version");
    await fake.protect(sid, repo.id, { refuse: false });
    const synced = await pressing(u, rowOf("N").getByRole("button", { name: SYNC_NOW, exact: true }), "syncNow");
    assert.equal(synced.status, 200, `Sync now: ${synced.status} ${JSON.stringify(synced.json)}`);
    await eventually(async () => {
      const [c, h] = await Promise.all([readDoc(target, `githubConnections/${conn}`), history()]);
      return c?.state === "active" && historyFile(h, recipe.path) !== null && historyFile(h, note.path)?.equals(NOTE_V2);
    }, { timeout: RECONCILE_MS, interval: 1000, message: "the connection resumes, and Put back and Notes' version land" }).catch(() => undefined);
    now = await settled(ctx, fake, sid, repo.id, conn, docIds, "the resume");
    const back = await mappingOf(folders.R.folderId);
    assert.deepEqual(
      { conn: [now.conn?.state, now.conn?.reason ?? null], recipe: historyFile(now.hist, recipe.path), note: historyFile(now.hist, note.path), mapping: [back?.state, back?.reason ?? null, back?.putBack ?? null], status: statusOf(now.docs[docIds.indexOf(recipe.docId)]) },
      { conn: ["active", null], recipe: recipe.body, note: NOTE_V2, mapping: ["connected", null, null], status: { state: "synced", reason: null, path: recipe.path, there: null } },
      "once the connection resumes, Put back restores Recipes' file on GitHub as Bikeshed has it, and Notes' new version is sent",
    );
    const guides = await mappingOf(folders.G.folderId);
    assert.deepEqual([guides?.state, guides?.reason, guides?.deletes?.count], ["paused", "deletes", 6], "and the breaker's question on Guides still waits for its answer");
  } finally {
    await fake.forget(sid).catch(() => undefined);
  }
});

// --- A51.4 ----------------------------------------------------------------------

scenario("A51.4 a push whose sender's login holds an underscore names them in History's GitHub badge", { tiers: ["local"], needs: ["github-fake"], timeoutMs: LOGIN_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  const fake = githubFake(target);
  const tag = caseTag();
  const name = `Field notes ${tag}`;
  const REPO = "acme/field";
  const login = `octo-${tag}`;
  const PUSHER = "mona-cat_octo";
  const def = githubScenario({ login, repos: [{ fullName: REPO, visibility: "private", files: ["README.md"] }] });
  const repo = scenarioRepo(def, REPO);
  const conn = connectionIdOf(repo.id, "main");
  const root = def.installations[0].repositories[0].branches.main;
  const { sid } = await fake.scenario(def);
  const history = () => fake.history(sid, repo.id);
  try {
    ctx.step("a folder with a document is connected");
    const SA = await castSuperadmin(target, { notifications: false });
    const { u, s } = await person(ctx, SA, "superadmin");
    const F = await createFolder(s.http, { name, ownerEmail: SA.email, timeoutMs: SEED_MS });
    precondition(F.status === 200 && F.folderId, `create the folder: ${F.status}`);
    const title = `Birds ${tag}`;
    const D = await publish(s.http, { body: md(title, "What we saw."), filename: "notes.md", title, folderId: F.folderId, name: "a51-birds", ownerEmail: SA.email, timeoutMs: SEED_MS });
    precondition(D.versionId === "v1", `publish the document: ${D.status} ${JSON.stringify(D.json)}`);
    await connectFolder(u, fake, sid, { folderId: F.folderId, name, repoId: repo.id, repo: REPO, path: "field" });
    await eventually(async () => (await history()).head !== root.sha, { timeout: RECONCILE_MS, interval: 1000, message: "the first commit lands on main" });
    let now = await settled(ctx, fake, sid, repo.id, conn, [D.docId], "the first pass");
    const PATH = `field/${seeded(title, ".md")}`;
    precondition(now.docs[0]?.sync?.state === "synced" && now.docs[0]?.sync?.path === PATH, `the first pass sent it: ${JSON.stringify(statusOf(now.docs[0]))}`);

    ctx.step(`a push by ${PUSHER} edits it: its next version comes in`);
    const PUSHED = md(title, "What we saw, and where.");
    const edit = await pushOn(ctx, fake, sid, repo, REPO, PUSHER, { files: { [PATH]: PUSHED }, message: "Say where" });
    await eventually(async () => (await readDoc(target, `docs/${D.docId}`))?.currentVersion === "v2", { timeout: RECONCILE_MS, interval: 1000, message: "the change from GitHub comes in" });
    now = await settled(ctx, fake, sid, repo.id, conn, [D.docId], "the import");
    precondition((await pageBytes(D.docId, "v2")).equals(PUSHED), "the next version has GitHub's bytes");

    ctx.step("History's GitHub badge names who pushed it");
    await openDoc(u, D.docId);
    await u.chooseMenu("Details and versions…", { timeout: UI_MS });
    const details = dialogOf(u, `Details of “${title}”`);
    await details.waitFor({ state: "visible", timeout: UI_MS });
    const row = details.locator(".details-versions li.activity-row").filter({ hasText: /^\s*v2\b/ }).first();
    await row.waitFor({ state: "visible", timeout: UI_MS });
    const badge = await row.evaluate((li) => {
      const b = li.querySelector(".badge-automated");
      return b ? { words: b.textContent.trim(), title: b.getAttribute("title") } : null;
    });
    const v2 = await readDoc(target, `docs/${D.docId}/versions/v2`);
    assert.deepEqual({ badge, via: v2?.publishedBy?.via ?? null }, { badge: { words: "GitHub", title: pushedBy(PUSHER, edit.commit) }, via: pushedBy(PUSHER, edit.commit) }, "History names who pushed it: the GitHub badge, titled GitHub, pushed by @mona-cat_octo, as the version records");
  } finally {
    await fake.forget(sid).catch(() => undefined);
  }
});
