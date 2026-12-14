// SPDX-License-Identifier: Apache-2.0
// A49 A document changed on both sides, end to end in a real browser against the stack's fake GitHub: its pull request opened, carried further, merged and closed, by a person or a bot, and a folder with documents connected to a path with pages (SPEC §27).

/**
 * Three cases (each needs `github-fake`: build the stack with --github-fake).
 * The stack's superadmin works through the real pages. A change on GitHub is
 * made through the fake's control port, as a person's push makes one, and a
 * pull request is merged or closed there as a person or a bot would; each
 * event is delivered to the webhook signed as GitHub signs one
 * (lib/github-case.mjs deliverPush, deliverPullRequest). Every step that
 * reads a record first waits until the connection holds still
 * (lib/github-case.mjs settled). The words asserted are the product's, as
 * app/src/workspace/sync.ts and functions/src/lib/github/conflicts.ts say
 * them.
 *
 *   A49.1  merged
 *     1. A folder holding a Markdown document is connected to a private
 *        repository.
 *     2. GitHub edits its file, and Bikeshed publishes a new version before
 *        any pass reads the push: GitHub's change is never overwritten, and
 *        a pull request opens from `bikeshed/<stem>` into main, labelled
 *        `bikeshed`, its title and body in GitHub's words, the connector's
 *        review asked; its branch starts at the commit both sides last
 *        agreed and holds Bikeshed's version. The commit status on GitHub's
 *        head counts it in pull requests.
 *     3. The owner opens it: ⑂ and the number, and the banner whose first
 *        button opens the pull request, its second GitHub's copy; the
 *        manage view lists it with the same link.
 *     4. A new version while it is open is one more commit on its branch,
 *        and the pull request stays the same.
 *     5. Someone presses Update branch on GitHub, resolving the file there
 *        as a person does, then merges it, and GitHub's event comes: the
 *        merged file is Bikeshed's next version, made on the version the
 *        pull request carried; the branch, whose head is GitHub's merge of
 *        main and no longer Bikeshed's commit, is deleted at the head GitHub
 *        merged, the status on the merge turns success, and the chip goes
 *        quiet.
 *   A49.2  closed
 *     1. A folder holding a Markdown document is connected.
 *     2. The owner edits it, and the editor saves a draft; then GitHub edits
 *        its file: a pull request opens carrying the version and the draft,
 *        its body saying that closing drops the draft.
 *     3. A bot closes it: nothing changes in Bikeshed, the version and the
 *        draft stay, and the document, still changed on both sides, is in a
 *        new pull request carrying the same.
 *     4. A person closes that one: GitHub's copy is the document's next
 *        version, made on the version it carried, and the draft is gone.
 *   A49.3  connecting with content
 *     1. The repository's docs/ holds README.md and guide.md; a folder holds
 *        a README with other words and a roadmap. Connecting it to docs
 *        through the dialog is refused, naming README.md, and Connect waits.
 *     2. The folder's README gets GitHub's words: the preview counts one
 *        document the same on both sides and one sent, and connecting brings
 *        guide.md in and sends the roadmap in one commit, adopting the README
 *        with no commit and no version, so there is no twin.
 *
 * Negative controls (e2e/patches/controls-a49-*, each on a --github-fake
 * stack): `overwrite` sends a change on both sides over GitHub's copy instead
 * of carrying it in a pull request, so A49.1 step 2 fails on "GitHub's change
 * is never overwritten"; `close-keeps-bikeshed` lets go of every pull request
 * closed unmerged as a bot's close is, so a person's close keeps Bikeshed's
 * copy and A49.2 step 4 fails on "a person's close makes GitHub's copy the
 * latest version"; `draft-kept` mints the settled version without dropping
 * the draft it carried, so A49.2 step 4 fails on "the draft it carried is
 * gone"; `bot-settles` takes a bot's close for a person's, so A49.2 step 3
 * fails on "a bot's close changes nothing in Bikeshed"; `differs-connects`
 * takes a page that differs for the same, so A49.3 step 1 fails on "refused
 * by name in the dialog". Five in all.
 *
 * When the stack does not answer: each case declares inconclusiveOnCaseTimeout
 * and inconclusiveOnRequestStall, so Hosting's cut-off ends it INCONCLUSIVE.
 * Assertions are never excused.
 */

import assert from "node:assert/strict";
import { after } from "node:test";
import { currentTarget, precondition, scenario } from "../../lib/test.mjs";
import { castSuperadmin, rand4, runTag } from "../../lib/accounts.mjs";
import { createFolder, publish, updateUpload } from "../../lib/seed.mjs";
import { closeAdmin, queryCollection, readDoc, readObject, readVersionObject, rtdbGet } from "../../lib/admin.mjs";
import { sessionsFor } from "../../lib/presence.mjs";
import { eventually } from "../../lib/assert.mjs";
import { commitsSince, connectionIdOf, gitBlobSha, githubFake, githubScenario, historyFile, scenarioRepo } from "../../lib/github-fake.mjs";
import { CONNECT_ITEM, connectedLine, connectFolder, connectTitle, deliverPullRequest, deliverPush, dialogOf, folderMenu, itemOn, MANAGE_ITEM, manageTitle, openFolder, person, RECONCILE_MS, seeded, settled as settledOn, UI_MS } from "../../lib/github-case.mjs";

const target = currentTarget();
after(() => (target ? closeAdmin(target) : undefined));

const SECOND = 1000;
/** A49.1: a sign-in, seeding, the round trip, four passes on a loaded stack, the viewer and the manage view. */
const MERGED_MS = 1500 * SECOND;
/** A49.2: a sign-in, seeding, the round trip, a draft saved in the editor, and four passes. */
const CLOSED_MS = 1500 * SECOND;
/** A49.3: a sign-in, the seed, two trips through the dialog, and an import with a send. */
const CONNECT_MS = 1200 * SECOND;
/** Their sum: the scan reads a product, never a sum (lib/budget.mjs). */
export const E2E_FILE_TIMEOUT_MS = 4200 * SECOND;
const SEED_MS = 150 * SECOND;

// --- what the product says, quoted from its source ------------------------------

/** app/src/workspace/sync.ts conflictWords, the chip's accessible name and pullButton. */
const conflictFact = (n) => `It changed in Bikeshed and on GitHub. Pull request #${n} on GitHub has Bikeshed's copy.`;
const CONFLICT_FIX = "Merge it to keep Bikeshed's changes, or close it to keep GitHub's.";
const conflictName = (n) => `Changed on both sides, in pull request #${n}`;
const openPull = (n) => `Open pull request #${n}`;
/** A conflict's second button, to GitHub's copy (ruling 5a-R44). */
const OPEN_ON_GITHUB = "Open on GitHub ↗";
const onGitHubIn = (repo) => `On GitHub in ${repo}.`;
/** functions/src/lib/github/conflicts.ts: the label, the title and the body of a `changed` pull request, each name in the body a code span. */
const PULL_LABEL = "bikeshed";
const pullTitle = (fileName) => `Bikeshed's copy of ${fileName}`;
const changedBody = (fileName, branch, draft) =>
  [
    `\`${fileName}\` changed in Bikeshed and on \`${branch}\` since the two last agreed, so Bikeshed put its copy here instead of over yours.`,
    "",
    "- **Merge** to keep Bikeshed's changes. Resolve any conflicts here first: what you merge becomes the next version in Bikeshed.",
    `- **Close** to keep the copy on \`${branch}\`. It becomes the next version in Bikeshed${draft ? ", and the edits it carries that weren't yet published in Bikeshed are dropped" : ""}.`,
    "",
    "Both copies stay in the history either way. New versions made in Bikeshed while this is open are added here.",
  ].join("\n");
/** functions/src/lib/github/status.ts: the context and the words of the commit status. */
const STATUS_CONTEXT = "bikeshed/sync";
const inPulls = (n) => `Bikeshed: ${n} in pull requests`;
const SYNCED = "Synced with Bikeshed";
/** functions/src/lib/github/compare.ts: connecting refused, one page differing. */
const differsWords = (path, folder, branch) => `${path} is in ${folder} and on ${branch}, and they differ. Make them the same, rename one, or connect an empty folder.`;
/** app/src/components/GitHubDialog.tsx: what Ready to connect says while the preview is asked. */
const CHECKING = "Checking what each folder brings in…";

// --- helpers --------------------------------------------------------------------

const caseTag = () => `${runTag(target.runId)}-${rand4()}`;
const md = (title, words) => Buffer.from(`# ${title}\n\n${words}\n`, "utf8");
const squash = (text) => text.replace(/\s+/g, " ").trim();

/** Until the connection holds still (lib/github-case.mjs settled), on this stack. */
const settled = (ctx, fake, sid, repoId, conn, docIds, what) => settledOn(ctx, target, fake, sid, repoId, conn, docIds, what);

/** What a document's status says: {state, reason, path, detail, pr}, each null when absent. */
const statusOf = (data) => (data?.sync ? { state: data.sync.state ?? null, reason: data.sync.reason ?? null, path: data.sync.path ?? null, detail: data.sync.detail ?? null, pr: data.sync.pr ?? null } : null);

/** A version's page, as a version stores it: its Markdown source. */
async function pageBytes(docId, versionId) {
  const v = await readDoc(target, `docs/${docId}/versions/${versionId}`);
  precondition(v, `docs/${docId}/versions/${versionId} exists`);
  return readVersionObject(target, docId, versionId, v, v.sourceEntry ?? "index.md");
}

/** Each pull request the fake holds, as a case judges one. */
const pullsOf = async (fake, sid, repoId) =>
  (await fake.pulls(sid, repoId)).pulls.map((p) => ({ number: p.number, state: p.state, merged: p.merged, head: p.head, base: p.base, labels: p.labels, reviewers: p.reviewers, title: p.title, body: p.body, closedAt: p.closedAt }));

/** Whether the branch is there on the fake: its history answers, or the fake says there is no such branch. */
const branchThere = (fake, sid, repoId, branch) =>
  fake.history(sid, repoId, { branch }).then(
    () => true,
    (e) => {
      if (e?.code === "E2E_GITHUB_FAKE") return false;
      throw e;
    },
  );

/** The last commit status `bikeshed/sync` the fake took on `sha`, once it is `want`, or whatever it last took there (null for none). */
async function statusOn(fake, sid, repoId, sha, want, what) {
  const last = async () => ((await fake.statuses(sid, repoId)).statuses?.[sha] ?? []).filter((s) => s.context === STATUS_CONTEXT).at(-1) ?? null;
  return eventually(async () => {
    const s = await last();
    return s && s.state === want.state && s.description === want.description ? s : false;
  }, { timeout: RECONCILE_MS, interval: 1000, message: what }).catch(last);
}

/** Every sync chip inside `scope`, in order: {kind, label, name, explanation}, from `data-sync`, the label drawn, the accessible name and the sentence a tap shows. */
const chipsOf = (scope) =>
  scope.locator(".sync-chip").evaluateAll((els) => els.map((e) => ({ kind: e.getAttribute("data-sync"), label: e.querySelector(".chip-label")?.textContent ?? null, name: e.getAttribute("aria-label"), explanation: e.getAttribute("title") })));

/** A document's viewer, loaded afresh, its chip there. */
async function openDoc(u, docId) {
  await u.page.goto("about:blank", { timeout: UI_MS });
  await u.goto(`/d/${encodeURIComponent(docId)}`, { timeout: UI_MS });
  await u.page.locator(".viewer-toolbar .sync-chip").waitFor({ state: "visible", timeout: UI_MS });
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

/**
 * Until nobody is in the editor of `docId` as a pass reads it (functions/src/lib/presence.ts `liveEditing`): none of `account`'s
 * sessions in the Realtime Database in edit mode, so GitHub's change meets the draft, not the editor.
 */
async function editorGone(docId, account, what) {
  await eventually(async () => !sessionsFor(await rtdbGet(target, `status/${docId}/peers`), account.uid).some((p) => p.mode === "edit"), { timeout: UI_MS, interval: 250, message: what });
}

/**
 * The connect dialog from the folder's own menu, as a person goes through
 * it: GitHub's account signed in in this browser, the fake's round trip, the
 * repository and the path, Who can read it, and Ready to connect once the
 * preview's answer is drawn. `then(dialog, posts, view)` acts on it, `view`
 * being what Ready to connect shows: {previewed (the server's answer),
 * refusals (each error banner's words), lines (the row's preview lines),
 * connectable (whether Connect can be pressed)}.
 */
async function readyToConnect(u, fake, sid, { folderId, name, repoId, path }, then) {
  await fake.signIn(u, sid);
  await openFolder(u, folderId);
  const { menu, labels } = await folderMenu(u, name, CONNECT_ITEM);
  precondition(labels.includes(CONNECT_ITEM), `the owner's menu offers ${CONNECT_ITEM}: ${JSON.stringify(labels)}`);
  await menu.getByRole("menuitem", { name: CONNECT_ITEM, exact: true }).click();
  const dialog = dialogOf(u, connectTitle(name));
  const posts = u.capture({ paths: ["/github"] });
  try {
    await dialog.getByRole("button", { name: "Continue on GitHub", exact: true }).click();
    const finished = await posts.waitFor({ path: "/github", op: "finish" }, { timeout: UI_MS });
    precondition(finished.status === 200, `finish: ${finished.status}`);
    await dialog.getByRole("heading", { name: "Where it syncs", exact: true }).waitFor({ timeout: UI_MS });
    await dialog.getByLabel("Repository", { exact: true }).selectOption(String(repoId));
    await dialog.getByRole("textbox", { name: `Path for ${name}`, exact: true }).fill(path);
    await dialog.getByRole("button", { name: "Next", exact: true }).click();
    await dialog.getByRole("heading", { name: "Who can read it", exact: true }).waitFor({ timeout: UI_MS });
    await dialog.getByRole("button", { name: "Next", exact: true }).click();
    await dialog.getByRole("heading", { name: "Ready to connect", exact: true }).waitFor({ timeout: UI_MS });
    const asked = await posts.waitFor({ path: "/github", op: "preview" }, { timeout: UI_MS });
    precondition(asked.status === 200, `preview: ${asked.status} ${JSON.stringify(asked.json)}`);
    // Connect waits for the preview's answer, so once Checking… is gone the row and any refusal are drawn from it.
    await dialog.getByText(CHECKING, { exact: true }).waitFor({ state: "detached", timeout: UI_MS });
    const row = dialog.locator(".member-row").first();
    const view = {
      previewed: asked.json,
      refusals: (await dialog.locator(".banner-error").allInnerTexts()).map(squash),
      lines: (await row.locator(".share-sub").allInnerTexts()).map(squash),
      connectable: await dialog.getByRole("button", { name: "Connect", exact: true }).isEnabled(),
    };
    return await then(dialog, posts, view);
  } finally {
    posts.stop();
  }
}

/** A folder's live documents, each {docId, fileName, version, state, path}, by file name. */
async function docsIn(folderId) {
  const docs = (await queryCollection(target, "docs", [["folderId", "==", folderId]])).filter((d) => !d.data.trashed && !d.data.purged);
  return docs
    .map((d) => ({ docId: d.id, fileName: d.data.fileName ?? null, version: d.data.currentVersion ?? null, state: d.data.sync?.state ?? null, path: d.data.sync?.path ?? null }))
    .sort((a, b) => (String(a.fileName) < String(b.fileName) ? -1 : 1));
}

// --- A49.1 ----------------------------------------------------------------------

scenario("A49.1 a document changed on both sides goes in a pull request of Bikeshed's, labelled and asking the connector's review, which the viewer, the manage view and the commit status name; a new version is one more commit on it, and once it is merged the merged file is Bikeshed's next version, its branch is deleted, the status turns success and the chip goes quiet", { tiers: ["local"], needs: ["github-fake"], timeoutMs: MERGED_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  const fake = githubFake(target);
  const tag = caseTag();
  const name = `Plans ${tag}`;
  const REPO = "acme/plans";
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
    const title = `Launch plan ${tag}`;
    const V = [md(title, "The first plan."), md(title, "The plan, as Bikeshed has it now."), md(title, "The plan, with a date from Bikeshed.")];
    const PUSHED = md(title, "The plan, as GitHub has it now.");
    const RESOLVED = md(title, "The plan, with GitHub's words and Bikeshed's date.");
    const A = await publish(s.http, { body: V[0], filename: "notes.md", title, folderId: F.folderId, name: "a49-plan", ownerEmail: SA.email, timeoutMs: SEED_MS });
    precondition(A.versionId === "v1", `publish the document: ${A.status} ${JSON.stringify(A.json)}`);
    await connectFolder(u, fake, sid, { folderId: F.folderId, name, repoId: repo.id, repo: REPO, path: "plans" });
    await eventually(async () => (await history()).head !== root.sha, { timeout: RECONCILE_MS, interval: 1000, message: "the first commit lands on main" });
    let now = await settled(ctx, fake, sid, repo.id, conn, [A.docId], "the first pass");
    const fileName = seeded(title, ".md");
    const PATH = `plans/${fileName}`;
    const BRANCH = `bikeshed/${seeded(title, "")}`;
    const agreed = now.hist.head;
    precondition(now.docs[0]?.sync?.state === "synced" && historyFile(now.hist, PATH)?.equals(V[0]), `the first pass sent it: ${JSON.stringify(statusOf(now.docs[0]))}`);

    // --- 2 ---
    ctx.step("GitHub edits its file, and Bikeshed publishes a new version before any pass reads the push: a pull request opens with Bikeshed's copy");
    const pushed = await fake.push(sid, repo.id, { files: { [PATH]: PUSHED }, message: "Move the launch a week" });
    const v2 = await updateUpload(s.http, A.docId, { body: V[1], filename: "notes.md", baseVersion: "v1", expect: 200, timeoutMs: SEED_MS });
    precondition(v2.json?.versionId === "v2", `the new version from Bikeshed: ${v2.status} ${JSON.stringify(v2.json)}`);
    await eventually(async () => {
      const [d, h] = await Promise.all([readDoc(target, `docs/${A.docId}`), history()]);
      return (d?.sync?.state === "conflict" && d.sync.pr !== undefined) || d?.sync?.state === "held" || h.head !== pushed.commit;
    }, { timeout: RECONCILE_MS, interval: 1000, message: "a pass has judged the document, changed on both sides" });
    now = await settled(ctx, fake, sid, repo.id, conn, [A.docId], "the conflict's pass");
    assert.deepEqual([now.hist.head, historyFile(now.hist, PATH)], [pushed.commit, PUSHED], `GitHub's change is never overwritten: no commit follows it on main, and its file keeps the pushed bytes: ${JSON.stringify(commitsSince(now.hist, pushed.commit).map((c) => c.message))}`);
    const n = now.docs[0]?.sync?.pr;
    assert.deepEqual(statusOf(now.docs[0]), { state: "conflict", reason: "changed-on-github", path: PATH, detail: [PATH], pr: n ?? "a pull request's number" }, "the document is a conflict, changed-on-github, its marker naming its pull request");
    assert.deepEqual(await pullsOf(fake, sid, repo.id), [
      { number: n, state: "open", merged: false, head: BRANCH, base: "main", labels: [PULL_LABEL], reviewers: [login], title: pullTitle(fileName), body: changedBody(fileName, "main", false), closedAt: null },
    ], "one pull request, from bikeshed/<stem> into main, labelled bikeshed, asking the connector's review, in GitHub's words");
    const item = await readDoc(target, `githubConnections/${conn}/items/${A.docId}`);
    assert.deepEqual(item?.pr?.carried, { version: "v2" }, "it carries the version Bikeshed has now, and no draft");
    const onBranch = await history(BRANCH);
    const opened = commitsSince(onBranch, agreed);
    assert.deepEqual({ file: historyFile(onBranch, PATH), commits: opened.length, from: opened[0]?.parents ?? null }, { file: V[1], commits: 1, from: [agreed] }, "its branch starts at the commit both sides last agreed, and holds one commit, with Bikeshed's new version");
    const counted = await statusOn(fake, sid, repo.id, pushed.commit, { state: "failure", description: inPulls(1) }, "the status on GitHub's head counts the pull request");
    assert.deepEqual(counted && { state: counted.state, description: counted.description, context: counted.context }, { state: "failure", description: inPulls(1), context: STATUS_CONTEXT }, "the commit status on GitHub's head counts the document in pull requests");

    // --- 3 ---
    ctx.step("the owner opens it: ⑂ and the number, and the banner whose first button opens the pull request, its second GitHub's copy");
    await openDoc(u, A.docId);
    await u.page.locator('.viewer-toolbar .sync-chip[data-sync="conflict"]').waitFor({ state: "visible", timeout: UI_MS });
    assert.deepEqual(await chipsOf(u.page.locator(".viewer-toolbar")), [{ kind: "conflict", label: `#${n}`, name: conflictName(n), explanation: conflictFact(n) }], "the viewer's chip: ⑂ and #n, named for its pull request, with the conflict's fact");
    const banner = u.page.locator(".banner").filter({ hasText: conflictFact(n) });
    const link = banner.getByRole("link", { name: openPull(n), exact: true });
    await link.waitFor({ state: "visible", timeout: UI_MS });
    const pullPath = `/${[...REPO.split("/"), "pull", String(n)].join("/")}`;
    const href = new URL(await link.getAttribute("href"));
    const copyPath = `/${[...REPO.split("/"), "tree", "main", ...PATH.split("/")].join("/")}`;
    const links = await banner.getByRole("link").evaluateAll((els) => els.map((a) => [a.textContent, new URL(a.href).origin, new URL(a.href).pathname]));
    assert.deepEqual(
      { words: squash(await banner.innerText()), links, at: [href.origin, href.pathname] },
      { words: `${conflictFact(n)} ${CONFLICT_FIX} ${openPull(n)} ${OPEN_ON_GITHUB}`, links: [[openPull(n), fake.origin, pullPath], [OPEN_ON_GITHUB, fake.origin, copyPath]], at: [fake.origin, pullPath] },
      "the owner's banner: the fact, the fix, Open pull request #n, then Open on GitHub ↗ to GitHub's copy, both on the fake GitHub's address",
    );

    ctx.step("the manage view lists it with its pull request");
    const manage = await manageDialog(u, F.folderId, name);
    const entry = manage.locator(".sync-attention li").first();
    await entry.getByRole("link", { name: openPull(n), exact: true }).waitFor({ state: "visible", timeout: UI_MS });
    const listed = await entry.evaluate((li) => {
      const path = li.querySelector(".sync-attention-path")?.textContent ?? "";
      const fix = li.querySelector(".sync-attention-fix")?.textContent ?? "";
      const all = li.textContent ?? "";
      const a = li.querySelector("a");
      return { path, fact: all.slice(path.length, all.length - fix.length), link: a?.textContent ?? null, href: a?.getAttribute("href") ?? null };
    });
    assert.deepEqual({ ...listed, href: listed.href && new URL(listed.href).pathname }, { path: `${PATH}: `, fact: conflictFact(n), link: openPull(n), href: pullPath }, "the manage view lists the conflict: its path, its fact, and a link to its pull request");
    await manage.getByRole("button", { name: "Done", exact: true }).click();

    // --- 4 ---
    ctx.step("a new version while it is open: one more commit on its branch, and the same pull request");
    const branchHead = onBranch.head;
    const v3 = await updateUpload(s.http, A.docId, { body: V[2], filename: "notes.md", baseVersion: "v2", expect: 200, timeoutMs: SEED_MS });
    precondition(v3.json?.versionId === "v3", `the version made while it is open: ${v3.status} ${JSON.stringify(v3.json)}`);
    await eventually(async () => (await history(BRANCH)).head !== branchHead || (await history()).head !== pushed.commit, { timeout: RECONCILE_MS, interval: 1000, message: "the new version reaches GitHub" });
    now = await settled(ctx, fake, sid, repo.id, conn, [A.docId], "the new version's pass");
    const more = commitsSince(await history(BRANCH), branchHead);
    assert.deepEqual(more.map((c) => ({ changed: c.changed, parents: c.parents })), [{ changed: { [PATH]: gitBlobSha(V[2]) }, parents: [branchHead] }], "the new version is one commit on the branch's head, holding its bytes");
    assert.deepEqual({ pulls: (await pullsOf(fake, sid, repo.id)).map((p) => [p.number, p.state]), main: now.hist.head, pr: now.docs[0]?.sync?.pr ?? null }, { pulls: [[n, "open"]], main: pushed.commit, pr: n }, "the same pull request, still open, main untouched, and the document still in it");

    // --- 5 ---
    ctx.step("someone presses Update branch on GitHub, resolving the file on the pull request's branch, then merges it, and GitHub's event comes: the merged file is Bikeshed's next version");
    // As a person does on GitHub: the branch's conflict with main is resolved on the branch, in Update branch's merge of main into it,
    // and the pull request is then merged with nothing left to resolve.
    const branchBefore = (await history(BRANCH)).head;
    const updated = await fake.updateBranch(sid, repo.id, n, { files: { [PATH]: RESOLVED } });
    const onUpdated = await history(BRANCH);
    precondition(onUpdated.head === updated.commit && onUpdated.commits[0]?.parents?.join() === [branchBefore, pushed.commit].join() && historyFile(onUpdated, PATH)?.equals(RESOLVED), `Update branch merged main into the branch, resolving the file: ${JSON.stringify(onUpdated.commits[0] ?? null)}`);
    const merged = await fake.mergePull(sid, repo.id, n, { method: "merge" });
    const closedAt = (await pullsOf(fake, sid, repo.id)).find((p) => p.number === n)?.closedAt;
    await deliverPullRequest(ctx, fake, { repoId: repo.id, installationId: repo.installationId, fullName: REPO, number: n, merged: true, head: BRANCH, login, closedAt });
    await eventually(async () => {
      const d = await readDoc(target, `docs/${A.docId}`);
      return d?.currentVersion !== "v3" || d?.sync?.state !== "conflict";
    }, { timeout: RECONCILE_MS, interval: 1000, message: "a pass has settled the merge" });
    now = await settled(ctx, fake, sid, repo.id, conn, [A.docId], "the merge's pass");
    const v4 = await readDoc(target, `docs/${A.docId}/versions/v4`);
    assert.deepEqual({ current: now.docs[0]?.currentVersion, bytes: v4 ? await pageBytes(A.docId, "v4") : null, parent: v4?.parentVersion ?? null, commit: v4?.github?.commit ?? null }, { current: "v4", bytes: RESOLVED, parent: "v3", commit: merged.commit }, "a merge makes the merged file Bikeshed's next version, made on the version the pull request carried, from the merge's commit");
    assert.deepEqual([statusOf(now.docs[0]), now.docs[0]?.sync?.version], [{ state: "synced", reason: null, path: PATH, detail: null, pr: null }, "v4"], "and the document is synced at it, in no pull request");
    assert.equal(now.hist.head, merged.commit, `nothing is written back to GitHub for its own merge: ${JSON.stringify(commitsSince(now.hist, merged.commit).map((c) => c.message))}`);
    const deleted = await eventually(async () => !(await branchThere(fake, sid, repo.id, BRANCH)), { timeout: RECONCILE_MS, interval: 1000, message: "its branch is deleted" }).catch(() => false);
    assert.deepEqual({ deleted, pulls: (await fake.pulls(sid, repo.id)).pulls.map((p) => [p.number, p.state, p.merged, p.sha]) }, { deleted: true, pulls: [[n, "closed", true, updated.commit]] }, "its branch is deleted at the head GitHub merged, Update branch's, and its pull request stays merged");
    assert.equal((await readDoc(target, `githubConnections/${conn}/items/${A.docId}`))?.pr ?? null, null, "and the record lets the pull request go");
    const done = await statusOn(fake, sid, repo.id, merged.commit, { state: "success", description: SYNCED }, "the status on the merge");
    assert.deepEqual(done && { state: done.state, description: done.description, context: done.context }, { state: "success", description: SYNCED, context: STATUS_CONTEXT }, "the commit status on the merge is success, Synced with Bikeshed");

    ctx.step("the chip goes quiet: in the folder its card wears none, and the viewer says GitHub, with no banner");
    await openFolder(u, F.folderId);
    const card = itemOn(u, { docId: A.docId });
    await card.waitFor({ state: "visible", timeout: UI_MS });
    assert.deepEqual(await chipsOf(card), [], "inside its folder, the settled document's card wears no chip");
    await openDoc(u, A.docId);
    // The chip is drawn from the document's record, and says only "On GitHub." until the folders load and their root names the repository.
    await u.page.locator(`.viewer-toolbar .sync-chip[data-sync="github"][title="${onGitHubIn(REPO)}"]`).waitFor({ state: "visible", timeout: UI_MS });
    // The chip and the banner are drawn from one record in one render (app/src/viewer/useSyncNotice.ts): with the chip drawn, a banner would be too.
    assert.deepEqual({ chips: await chipsOf(u.page.locator(".viewer-toolbar")), banners: await u.page.locator(".banner").filter({ hasText: "GitHub" }).count() }, { chips: [{ kind: "github", label: "GitHub", name: "GitHub", explanation: onGitHubIn(REPO) }], banners: 0 }, "the viewer's chip says GitHub, and no banner is left");
  } finally {
    await fake.forget(sid).catch(() => undefined);
  }
});

// --- A49.2 ----------------------------------------------------------------------

scenario("A49.2 a saved draft and GitHub's edit open a pull request carrying the draft; a bot's close changes nothing and the document gets a new one, and a person's close makes GitHub's copy the next version and drops the draft", { tiers: ["local"], needs: ["github-fake"], timeoutMs: CLOSED_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  const fake = githubFake(target);
  const tag = caseTag();
  const name = `Briefs ${tag}`;
  const REPO = "acme/briefs";
  const login = `octo-${tag}`;
  const BOT = "stale[bot]";
  const def = githubScenario({ login, repos: [{ fullName: REPO, visibility: "private", files: ["README.md"] }] });
  const repo = scenarioRepo(def, REPO);
  const conn = connectionIdOf(repo.id, "main");
  const root = def.installations[0].repositories[0].branches.main;
  const { sid } = await fake.scenario(def);
  const history = (branch) => fake.history(sid, repo.id, branch ? { branch } : {});
  /** A pull request closed on GitHub, and its event delivered, by `by`, a bot when `bot` is set: its branch. */
  const closeOnGitHub = async (n, by, bot) => {
    await fake.closePull(sid, repo.id, n);
    const p = (await pullsOf(fake, sid, repo.id)).find((x) => x.number === n);
    await deliverPullRequest(ctx, fake, { repoId: repo.id, installationId: repo.installationId, fullName: REPO, number: n, merged: false, head: p.head, login: by, bot, closedAt: p.closedAt });
    return p.head;
  };
  try {
    // --- 1 ---
    ctx.step("the superadmin's folder holds a Markdown document, connected to a private repository");
    const SA = await castSuperadmin(target, { notifications: false });
    const { u, s } = await person(ctx, SA, "superadmin");
    const F = await createFolder(s.http, { name, ownerEmail: SA.email, timeoutMs: SEED_MS });
    precondition(F.status === 200 && F.folderId, `create the folder: ${F.status}`);
    const title = `Brief ${tag}`;
    const V1 = md(title, "What the client asked for.");
    const PUSHED = md(title, "What the client asked for, and when, from GitHub.");
    const E = await publish(s.http, { body: V1, filename: "notes.md", title, folderId: F.folderId, name: "a49-brief", ownerEmail: SA.email, timeoutMs: SEED_MS });
    precondition(E.versionId === "v1", `publish the document: ${E.status} ${JSON.stringify(E.json)}`);
    await connectFolder(u, fake, sid, { folderId: F.folderId, name, repoId: repo.id, repo: REPO, path: "briefs" });
    await eventually(async () => (await history()).head !== root.sha, { timeout: RECONCILE_MS, interval: 1000, message: "the first commit lands on main" });
    let now = await settled(ctx, fake, sid, repo.id, conn, [E.docId], "the first pass");
    const fileName = seeded(title, ".md");
    const PATH = `briefs/${fileName}`;
    const sent = now.hist.head;
    precondition(now.docs[0]?.sync?.state === "synced" && historyFile(now.hist, PATH)?.equals(V1), `the first pass sent it: ${JSON.stringify(statusOf(now.docs[0]))}`);

    // --- 2 ---
    ctx.step("the owner edits it, and the editor saves a draft; the editor is closed");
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
    precondition(now.docs[0]?.sync?.state === "synced" && now.docs[0]?.currentVersion === "v1" && now.hist.head === sent, `a draft alone changes nothing on GitHub: ${JSON.stringify([statusOf(now.docs[0]), commitsSince(now.hist, sent).map((c) => c.message)])}`);

    ctx.step("GitHub edits its file: a pull request opens carrying the version and the draft");
    const pushed = await fake.push(sid, repo.id, { files: { [PATH]: PUSHED }, message: "Add the deadline" });
    await deliverPush(ctx, fake, { repoId: repo.id, installationId: repo.installationId, fullName: REPO, before: sent, after: pushed.commit, login });
    await eventually(async () => {
      const d = await readDoc(target, `docs/${E.docId}`);
      return (d?.sync?.state === "conflict" && d.sync.pr !== undefined) || d?.sync?.state === "held" || d?.currentVersion !== "v1";
    }, { timeout: RECONCILE_MS, interval: 1000, message: "a pass has judged the draft and GitHub's edit" });
    now = await settled(ctx, fake, sid, repo.id, conn, [E.docId], "the conflict's pass");
    const n1 = now.docs[0]?.sync?.pr;
    assert.deepEqual({ version: now.docs[0]?.currentVersion, draft: now.docs[0]?.draft?.storagePrefix ?? null, status: statusOf(now.docs[0]), main: [now.hist.head, historyFile(now.hist, PATH)] }, { version: "v1", draft: prefix, status: { state: "conflict", reason: "changed-on-github", path: PATH, detail: [PATH], pr: n1 ?? "a pull request's number" }, main: [pushed.commit, PUSHED] }, "a saved draft and GitHub's edit are a change on both sides: a conflict, the version and the draft kept, GitHub's file as pushed");
    const first = await pullsOf(fake, sid, repo.id);
    assert.deepEqual(first.map((p) => ({ number: p.number, state: p.state, labels: p.labels, body: p.body })), [{ number: n1, state: "open", labels: [PULL_LABEL], body: changedBody(fileName, "main", true) }], "one pull request, labelled, whose body says that closing drops the draft it carries");
    assert.deepEqual([(await readDoc(target, `githubConnections/${conn}/items/${E.docId}`))?.pr?.carried, historyFile(await history(first[0].head), PATH)], [{ version: "v1", draft: prefix }, DRAFT], "it carries the version and the draft, its branch holding the draft's page");

    // --- 3 ---
    ctx.step("a bot closes it: nothing changes in Bikeshed, and the document, still changed on both sides, gets a new pull request");
    await closeOnGitHub(n1, BOT, true);
    await eventually(async () => {
      const d = await readDoc(target, `docs/${E.docId}`);
      return (d?.sync?.pr !== undefined && d.sync.pr !== n1) || d?.currentVersion !== "v1" || d?.draft?.storagePrefix !== prefix;
    }, { timeout: RECONCILE_MS, interval: 1000, message: "a pass has judged the bot's close" });
    now = await settled(ctx, fake, sid, repo.id, conn, [E.docId], "the bot's close");
    const n2 = now.docs[0]?.sync?.pr;
    assert.deepEqual({ version: now.docs[0]?.currentVersion, draft: now.docs[0]?.draft?.storagePrefix ?? null, state: now.docs[0]?.sync?.state, newPull: typeof n2 === "number" && n2 !== n1, main: now.hist.head }, { version: "v1", draft: prefix, state: "conflict", newPull: true, main: pushed.commit }, "a bot's close changes nothing in Bikeshed: the version and the draft stay, main is as GitHub left it, and the document is in a new pull request");
    const second = await pullsOf(fake, sid, repo.id);
    assert.deepEqual(second.map((p) => ({ number: p.number, state: p.state, merged: p.merged, labels: p.labels, body: p.body })), [
      { number: n1, state: "closed", merged: false, labels: [PULL_LABEL], body: changedBody(fileName, "main", true) },
      { number: n2, state: "open", merged: false, labels: [PULL_LABEL], body: changedBody(fileName, "main", true) },
    ], "the bot's pull request stays closed, and the new one carries the draft too");
    assert.deepEqual(historyFile(await history(second[1].head), PATH), DRAFT, "its branch holds the draft's page");

    // --- 4 ---
    ctx.step("a person closes the new one: GitHub's copy is the next version, and the draft is gone");
    const branch2 = await closeOnGitHub(n2, login, false);
    await eventually(async () => {
      const d = await readDoc(target, `docs/${E.docId}`);
      return d?.currentVersion !== "v1" || d?.sync?.pr !== n2;
    }, { timeout: RECONCILE_MS, interval: 1000, message: "a pass has judged the person's close" });
    now = await settled(ctx, fake, sid, repo.id, conn, [E.docId], "the person's close");
    const v2 = await readDoc(target, `docs/${E.docId}/versions/v2`);
    assert.deepEqual({ current: now.docs[0]?.currentVersion, bytes: v2 ? await pageBytes(E.docId, "v2") : null, parent: v2?.parentVersion ?? null, commit: v2?.github?.commit ?? null }, { current: "v2", bytes: PUSHED, parent: "v1", commit: pushed.commit }, "a person's close makes GitHub's copy the latest version, made on the version the pull request carried");
    assert.deepEqual({ draft: now.docs[0]?.draft ?? null, prefix: (await readObject(target, `${prefix}/index.md`)) === null }, { draft: null, prefix: true }, "and the draft it carried is gone, its page with it");
    assert.deepEqual([statusOf(now.docs[0]), now.docs[0]?.sync?.version, now.hist.head], [{ state: "synced", reason: null, path: PATH, detail: null, pr: null }, "v2", pushed.commit], "the document is synced at GitHub's copy, in no pull request, and nothing went back to GitHub");
    const deleted = await eventually(async () => !(await branchThere(fake, sid, repo.id, branch2)), { timeout: RECONCILE_MS, interval: 1000, message: "the closed pull request's branch is deleted" }).catch(() => false);
    assert.equal(deleted, true, "the closed pull request's branch is deleted");
  } finally {
    await fake.forget(sid).catch(() => undefined);
  }
});

// --- A49.3 ----------------------------------------------------------------------

scenario("A49.3 connecting a folder with documents to a path with pages: a README that differs on the two sides is refused by name in the dialog; once it is the same, the preview counts what matches and what is sent, and connecting brings GitHub's pages in and sends the rest, with no twin", { tiers: ["local"], needs: ["github-fake"], timeoutMs: CONNECT_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  const fake = githubFake(target);
  const tag = caseTag();
  const name = `Manual ${tag}`;
  const REPO = "acme/manual";
  const login = `octo-${tag}`;
  const def = githubScenario({ login, repos: [{ fullName: REPO, visibility: "private", files: [] }] });
  const repo = scenarioRepo(def, REPO);
  const conn = connectionIdOf(repo.id, "main");
  const { sid } = await fake.scenario(def);
  const history = () => fake.history(sid, repo.id);
  try {
    // --- 1 ---
    ctx.step("the repository's docs/ holds README.md and guide.md; the superadmin's folder holds a README with other words, and a roadmap");
    const GH_README = md("README", `The manual ${tag}, as GitHub has it.`);
    const GUIDE = md(`Guide ${tag}`, "How to start.");
    const start = (await history()).head;
    const seed = await fake.seed(sid, repo.id, { files: { "docs/README.md": GH_README, "docs/guide.md": GUIDE } });
    await deliverPush(ctx, fake, { repoId: repo.id, installationId: repo.installationId, fullName: REPO, before: start, after: seed.commit, login });
    const SA = await castSuperadmin(target, { notifications: false });
    const { u, s } = await person(ctx, SA, "superadmin");
    const F = await createFolder(s.http, { name, ownerEmail: SA.email, timeoutMs: SEED_MS });
    precondition(F.status === 200 && F.folderId, `create the folder: ${F.status}`);
    const readme = await publish(s.http, { body: md("README", `The manual ${tag}, as Bikeshed has it.`), filename: "notes.md", title: "README", folderId: F.folderId, name: "a49-readme", ownerEmail: SA.email, timeoutMs: SEED_MS });
    precondition(readme.versionId === "v1", `publish the README: ${readme.status} ${JSON.stringify(readme.json)}`);
    const roadmapTitle = `Roadmap ${tag}`;
    const ROADMAP = md(roadmapTitle, "What comes next.");
    const roadmap = await publish(s.http, { body: ROADMAP, filename: "notes.md", title: roadmapTitle, folderId: F.folderId, name: "a49-roadmap", ownerEmail: SA.email, timeoutMs: SEED_MS });
    precondition(roadmap.versionId === "v1", `publish the roadmap: ${roadmap.status} ${JSON.stringify(roadmap.json)}`);
    const ROADMAP_PATH = `docs/${seeded(roadmapTitle, ".md")}`;

    ctx.step("Connect to GitHub… to docs: the dialog refuses, naming README.md, and Connect waits");
    const refused = await readyToConnect(u, fake, sid, { folderId: F.folderId, name, repoId: repo.id, path: "docs" }, async (dialog, _posts, view) => {
      await dialog.getByRole("button", { name: "Close", exact: true }).click();
      await dialog.waitFor({ state: "detached", timeout: UI_MS });
      return view;
    });
    const words = differsWords("docs/README.md", name, "main");
    assert.deepEqual({ refusals: refused.refusals, served: refused.previewed?.rows?.[0]?.refusal ?? null, connectable: refused.connectable, lines: refused.lines }, { refusals: [words], served: words, connectable: false, lines: [] }, "a README that differs on the two sides is refused by name in the dialog: its refusal alone, no counts, and Connect waits");
    precondition((await readDoc(target, `folders/${F.folderId}`))?.sync === undefined, "nothing was connected");

    // --- 2 ---
    ctx.step("the folder's README gets GitHub's words: the preview counts one the same on both sides and one sent, and Connect");
    const same = await updateUpload(s.http, readme.docId, { body: GH_README, filename: "notes.md", baseVersion: "v1", expect: 200, timeoutMs: SEED_MS });
    precondition(same.json?.versionId === "v2", `the README's new version: ${same.status} ${JSON.stringify(same.json)}`);
    const ready = await readyToConnect(u, fake, sid, { folderId: F.folderId, name, repoId: repo.id, path: "docs" }, async (dialog, posts, view) => {
      if (view.connectable) {
        await dialog.getByRole("button", { name: "Connect", exact: true }).click();
        const connected = await posts.waitFor({ path: "/github", op: "connect" }, { timeout: UI_MS });
        precondition(connected.status === 200, `connect: ${connected.status} ${JSON.stringify(connected.json)}`);
        await dialog.getByRole("status").filter({ hasText: connectedLine(name, REPO, "main") }).waitFor({ timeout: RECONCILE_MS });
        await dialog.getByRole("button", { name: "Done", exact: true }).click();
      }
      return view;
    });
    const counts = ready.previewed?.rows?.[0]?.counts ?? {};
    assert.deepEqual(
      { refusals: ready.refusals, lines: ready.lines, counts: { markdown: counts.markdown, matched: counts.matched, sent: counts.sent }, connectable: ready.connectable },
      { refusals: [], lines: ["Brings in 1 Markdown document from docs.", "1 document is the same on both sides.", "Sends 1 document to docs."], counts: { markdown: 1, matched: 1, sent: 1 }, connectable: true },
      "once the README is the same, the preview counts it the same on both sides, the roadmap sent and guide.md brought in, and Connect can be pressed",
    );

    ctx.step("connected: guide.md comes in, the roadmap goes out in one commit, and the README is adopted as it is, with no twin");
    const arrived = await eventually(async () => {
      const [docs, mapping] = await Promise.all([docsIn(F.folderId), readDoc(target, `githubConnections/${conn}/mappings/${F.folderId}`)]);
      return docs.length >= 3 && docs.every((d) => d.state === "synced") && mapping?.state === "connected" && !mapping?.arriving ? docs : false;
    }, { timeout: 2 * RECONCILE_MS, interval: 1000, message: "guide.md comes in, and everything is synced" });
    const now = await settled(ctx, fake, sid, repo.id, conn, arrived.map((d) => d.docId), "connecting with content");
    const docs = await docsIn(F.folderId);
    const guide = docs.find((d) => d.fileName === "guide.md");
    assert.deepEqual(
      docs.map(({ docId, ...rest }) => ({ ...rest, doc: docId === readme.docId ? "readme" : docId === roadmap.docId ? "roadmap" : docId === guide?.docId ? "guide" : docId })),
      [
        { fileName: "README.md", version: "v2", state: "synced", path: "docs/README.md", doc: "readme" },
        { fileName: "guide.md", version: "v1", state: "synced", path: "docs/guide.md", doc: "guide" },
        { fileName: seeded(roadmapTitle, ".md"), version: "v1", state: "synced", path: ROADMAP_PATH, doc: "roadmap" },
      ],
      "connecting brings GitHub's guide.md in, sends the roadmap, and adopts the README as it is, with no twin: one README, at its version, and no version made",
    );
    assert.deepEqual(guide ? await pageBytes(guide.docId, "v1") : null, GUIDE, "guide.md came in with GitHub's bytes");
    assert.deepEqual(commitsSince(now.hist, seed.commit).map((c) => c.changed), [{ [ROADMAP_PATH]: gitBlobSha(ROADMAP) }], "one commit, sending the roadmap alone: nothing of the README goes back");
  } finally {
    await fake.forget(sid).catch(() => undefined);
  }
});
