// SPDX-License-Identifier: Apache-2.0
// A44 Sending a connected folder to GitHub, end to end in a real browser against the stack's fake GitHub: one commit with no author, names that a title or an address never move, a version, a move, a file GitHub changed never overwritten, and a refused push that pauses until Sync now (SPEC §27).

/**
 * One case (needs `github-fake`: build the stack with --github-fake), the
 * stack's superadmin as a person would, through the real pages: connecting,
 * renaming, moving and Sync now. New versions go up over the same session,
 * as the app's own upload sends them, and a change on GitHub through the
 * fake's control port, as a person's push makes one. Each step waits until
 * the connection holds still (no pass holding it or asked to loop, no
 * write-ahead record, the branch and every document unchanged for 8 s)
 * before it reads what GitHub holds.
 *
 *   1. A folder holding a Markdown document, an HTML page with an image, an
 *      empty subfolder, a document whose AGENTS.md holds a token-shaped
 *      string made at run time (planted through the Admin SDK beside its
 *      published version, its content hash worked out again, as a version
 *      made before publishing refused one would hold it), and a Markdown
 *      document titled exactly "Agents" whose page holds another, which
 *      publishing takes, since its page is stored as `index.md`, is
 *      connected to `handbook` on main.
 *   2. Connected: the branch has exactly one new commit, sent no author and
 *      no committer, changing exactly the Markdown file and the page's two
 *      files, with their bytes, under names seeded from the titles; neither
 *      token reached GitHub, and both documents read refused, `credential`:
 *      the one titled "Agents" would land as `agents.md`, which a clone on
 *      macOS or Windows reads as `AGENTS.md`.
 *   3. The Markdown document's title and address change in the Rename
 *      dialog, and Sync now runs a pass: nothing on GitHub moves.
 *   4. A new version of it: one commit, that file only, the new bytes.
 *   5. Moved into the subfolder: one commit, the file moved.
 *   6. GitHub changes the page, then Bikeshed publishes a new version of
 *      it: the document is held, `changed-on-github`, no commit is made,
 *      and GitHub's file keeps the pushed bytes.
 *   7. The branch refuses updates, and a new version goes up: the
 *      connection pauses `protected`, the head stays, and the folder's
 *      GitHub… dialog says so. The branch takes updates again, Sync now:
 *      the pause clears and the commit lands.
 *
 * Negative controls (e2e/patches/controls-a44-*, each on a --github-fake
 * stack): `overwrite` has the plan ignore what GitHub holds at a recorded
 * path, so step 6 writes over GitHub's change and fails on "never
 * overwritten"; `title-renames` has the layout name a document by its
 * address, so step 3's Sync now moves the file and fails on "a title and
 * address change move nothing on GitHub"; `credential-sent` sends an
 * AGENTS.md without reading it for a credential, so step 2 fails on "the
 * credential never reached GitHub"; `agents-page` judges a file by its
 * name in the version rather than where it lands, so the page titled
 * "Agents" goes out and step 2 fails on "lands as agents.md".
 *
 * When the stack does not answer: the case declares inconclusiveOnCaseTimeout
 * and inconclusiveOnRequestStall, so Hosting's cut-off ends it INCONCLUSIVE.
 * Assertions are never excused.
 */

import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { after } from "node:test";
import { currentTarget, precondition, scenario } from "../../lib/test.mjs";
import { castSuperadmin, rand4, runTag } from "../../lib/accounts.mjs";
import { browserSession } from "../../lib/session.mjs";
import { createFolder, publish, publishZip, updateUpload } from "../../lib/seed.mjs";
import { adminFor, closeAdmin, queryCollection, readDoc } from "../../lib/admin.mjs";
import { eventually, settleStill } from "../../lib/assert.mjs";
import { hashModule } from "../../lib/bytes.mjs";
import { egressMark, readEgress } from "../../lib/egress.mjs";
import { commitsSince, connectionIdOf, gitBlobSha, githubFake, githubScenario, historyFile, scenarioRepo } from "../../lib/github-fake.mjs";

const target = currentTarget();
after(() => (target ? closeAdmin(target) : undefined));

const SECOND = 1000;
/** A wait on what a page shows: past Hosting's 60 s cut-off, so a stalled function ends in its 504, never in a shorter wait. */
const UI_MS = 90 * SECOND;
/** A reconciler pass to start and settle: a trigger on the kick, GitHub asked as the App, the tree walked, a commit made. */
const RECONCILE_MS = 240 * SECOND;
/** How long the connection, the branch and the documents must hold still before a step reads them. */
const QUIET_MS = 8 * SECOND;
/** The case: sign-in, seeding, the round trip and seven steps, each with a pass on a loaded stack. */
const CASE_MS = 1500 * SECOND;
export const E2E_FILE_TIMEOUT_MS = 1500 * SECOND;

// --- what the product says, quoted from its source ------------------------------

/** app/src/pages/DocList.tsx folderMenu and docMenu. */
const CONNECT_ITEM = "Connect to GitHub…";
const MANAGE_ITEM = "GitHub…";
/** app/src/components/GitHubDialog.tsx. */
const connectTitle = (name) => `Connect “${name}” to GitHub`;
const manageTitle = (name) => `“${name}” on GitHub`;
const connectedLine = (name, repo, branch) => `${name} is connected to ${repo} on ${branch}.`;
/** GitHubDialog.tsx pausedWords("protected", …): what a folder paused by a refused push says beside Sync now. */
const protectedWords = (branch) => `Paused. GitHub refused Bikeshed's push to ${branch}. Let Bikeshed's App bypass the branch's rules, or connect another branch.`;
/** functions/src/lib/github/message.ts commitSubject, for several changes in one mapping. */
const severalSubject = (n, where) => `Update ${n} files in ${where}`;

// --- helpers --------------------------------------------------------------------

const caseTag = () => `${runTag(target.runId)}-${rand4()}`;
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

/** A title as functions/src/lib/github/names.ts seeds a file name from it, for titles of ASCII letters, digits and spaces. */
const seeded = (title, extension) => `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")}${extension}`;

function page(title, words) {
  return `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>${title}</title>\n</head>\n<body>\n<h1>${title}</h1>\n<p>${words}</p>\n<img src="img/logo.png" alt="">\n</body>\n</html>\n`;
}

/** Sign a cast account in through the UI, and give the case its session for Node calls. */
async function person(ctx, account, name) {
  const u = await ctx.users.user({ name });
  await u.signInUi(account.email, account.password, { timeout: UI_MS });
  const s = await browserSession(u, { account, cutoffError: true, timeoutMs: 150 * SECOND });
  return { u, s };
}

const folderActions = (u) => u.page.getByRole("button", { name: "Folder actions", exact: true });

/** The folder's page, loaded afresh, with its actions there. */
async function openFolder(u, folderId) {
  await u.page.goto("about:blank", { timeout: UI_MS });
  await u.goto(`/folder/${encodeURIComponent(folderId)}`, { timeout: UI_MS });
  await folderActions(u).waitFor({ state: "visible", timeout: UI_MS });
}

/** The open folder's own menu: {menu, labels}. */
async function folderMenu(u, name) {
  await folderActions(u).click();
  const menu = u.page.getByRole("menu", { name: `Actions for ${name}` });
  await menu.waitFor({ state: "visible", timeout: UI_MS });
  return { menu, labels: (await menu.getByRole("menuitem").allTextContents()).map((s) => s.trim()) };
}

/** A document's own Actions menu on the folder's page, as a card or a row. */
async function docActions(u, docId, title) {
  const item = u.page.locator(".doc-card, .doc-row").filter({ has: u.page.locator(`a[href="/d/${docId}"]`) });
  await item.first().waitFor({ state: "visible", timeout: UI_MS });
  await item.first().getByRole("button", { name: "Actions", exact: true }).click();
  const menu = u.page.getByRole("menu", { name: `Actions for ${title}` });
  await menu.waitFor({ state: "visible", timeout: UI_MS });
  return menu;
}

const dialogOf = (u, title) => u.page.getByRole("dialog", { name: title, exact: true });

/** The folder's GitHub… dialog, opened from its menu on a fresh page. */
async function manageDialog(u, folderId, name) {
  await openFolder(u, folderId);
  const { menu, labels } = await folderMenu(u, name);
  assert.ok(labels.includes(MANAGE_ITEM), `a synced folder's menu offers ${MANAGE_ITEM}: ${JSON.stringify(labels)}`);
  await menu.getByRole("menuitem", { name: MANAGE_ITEM, exact: true }).click();
  const dialog = dialogOf(u, manageTitle(name));
  await dialog.getByRole("button", { name: "Disconnect…", exact: true }).waitFor({ timeout: UI_MS });
  return dialog;
}

/** Press Sync now on the mapping's row, and answer when the page's POST /github {op: "syncNow"} came back 200. */
async function syncNow(u, dialog) {
  const posts = u.capture({ paths: ["/github"] });
  try {
    await dialog.getByRole("button", { name: "Sync now", exact: true }).click();
    const r = await posts.waitFor({ path: "/github", op: "syncNow" }, { timeout: UI_MS });
    assert.equal(r.status, 200, `Sync now: ${r.status} ${JSON.stringify(r.json)}`);
  } finally {
    posts.stop();
  }
}

/** What a sync status says, without when: {state, reason, path}. */
const statusOf = (data) => (data?.sync ? { state: data.sync.state ?? null, reason: data.sync.reason ?? null, path: data.sync.path ?? null } : null);
const millisOf = (v) => (typeof v?.toMillis === "function" ? v.toMillis() : null);

/**
 * Until the connection holds still: no pass holding its lease or asked to
 * loop, no write-ahead record waiting, and the branch's head, the
 * connection's state and every document's status unchanged for QUIET_MS.
 * Answers {conn, hist, docs} as they last read.
 */
async function settled(ctx, fake, sid, repoId, conn, docIds, what) {
  return settleStill(async () => {
    const [c, hist, ...docs] = await Promise.all([readDoc(target, `githubConnections/${conn}`), fake.history(sid, repoId), ...docIds.map((id) => readDoc(target, `docs/${id}`))]);
    const busy = Boolean(c?.lease) || c?.dirty === true || c?.pending !== undefined;
    return { busy, conn: c, hist, docs };
  }, {
    quietMs: QUIET_MS,
    deadlineMs: RECONCILE_MS,
    what,
    // Busy never holds still, so a pass under way is always waited out.
    key: (v) => (v.busy ? `busy ${randomBytes(4).toString("hex")}` : JSON.stringify([v.hist.head, v.conn?.state ?? null, v.conn?.reason ?? null, v.docs.map((d) => d?.sync ?? null)])),
    step: (line) => ctx.step(line),
  });
}

/** Each commit's changes, as {path: gitSha | null}, newest first. */
const changesOf = (commits) => commits.map((c) => c.changed);

// --- A44.1 ----------------------------------------------------------------------

scenario("A44.1 a connected folder goes to GitHub as one commit with no author, under names a title or an address never moves; a version and a move are one commit each, a file GitHub changed is held and never overwritten, and a refused push pauses the connection until Sync now", { tiers: ["local"], needs: ["github-fake"], timeoutMs: CASE_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  const fake = githubFake(target);
  const tag = caseTag();
  const name = `Manual ${tag}`;
  const sub = `Archive ${tag}`;
  const egress = egressMark(target);
  const def = githubScenario({ login: `octo-${tag}`, repos: [{ fullName: "acme/field-manual", visibility: "private", files: ["README.md", "LICENSE"] }] });
  const repo = scenarioRepo(def, "acme/field-manual");
  const conn = connectionIdOf(repo.id, "main");
  const root = def.installations[0].repositories[0].branches.main;
  const { sid } = await fake.scenario(def);
  const history = () => fake.history(sid, repo.id);
  try {
    // --- 1 ---
    ctx.step("the superadmin's folder holds a Markdown document, an HTML page with an image, an empty subfolder, a document whose AGENTS.md holds a credential, and a Markdown document titled Agents whose page holds one");
    const SA = await castSuperadmin(target, { notifications: false });
    const { u, s } = await person(ctx, SA, "superadmin");
    const F = await createFolder(s.http, { name, ownerEmail: SA.email, timeoutMs: 150 * SECOND });
    precondition(F.status === 200 && F.folderId, `create the folder: ${F.status}`);
    const S = await createFolder(s.http, { name: sub, parentId: F.folderId, ownerEmail: SA.email, timeoutMs: 150 * SECOND });
    precondition(S.status === 200 && S.folderId, `create the subfolder: ${S.status}`);

    const mdTitle = `Release notes ${tag}`;
    const MD = [`# ${mdTitle}\n\nThe first notes.\n`, `# ${mdTitle}\n\nThe first notes.\n\nAnd a second line.\n`, `# ${mdTitle}\n\nThe third version.\n`].map((t) => Buffer.from(t, "utf8"));
    const md = await publish(s.http, { body: MD[0], filename: "notes.md", title: mdTitle, folderId: F.folderId, name: "a44-notes", ownerEmail: SA.email, timeoutMs: 150 * SECOND });
    precondition(md.versionId === "v1", `publish the Markdown document: ${md.status} ${JSON.stringify(md.json)}`);

    const htmlTitle = `Field guide ${tag}`;
    const HTML = [page(htmlTitle, "The first edition."), page(htmlTitle, "The second edition, from Bikeshed.")].map((t) => Buffer.from(t, "utf8"));
    const PUSHED = Buffer.from(page(htmlTitle, "Edited on GitHub."), "utf8");
    // A NUL and a byte UTF-8 never has: no text, so it goes as a blob.
    const LOGO = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0xff]), randomBytes(64)]);
    const html = await publishZip(s.http, { "index.html": HTML[0], "img/logo.png": LOGO }, { title: htmlTitle, folderId: F.folderId, name: "a44-guide", ownerEmail: SA.email, timeoutMs: 150 * SECOND });
    precondition(html.versionId === "v1", `publish the HTML page: ${html.status} ${JSON.stringify(html.json)}`);

    const keysTitle = `Deploy keys ${tag}`;
    const keys = await publishZip(s.http, { "index.md": `# ${keysTitle}\n\nHow we ship.\n`, "AGENTS.md": "Read the runbook first.\n" }, { title: keysTitle, folderId: F.folderId, name: "a44-keys", ownerEmail: SA.email, timeoutMs: 150 * SECOND });
    precondition(keys.versionId === "v1", `publish the document with an AGENTS.md: ${keys.status} ${JSON.stringify(keys.json)}`);
    // Shaped like a GitHub token, made here and now, so nothing token-shaped is ever committed. Publishing refuses one (SPEC §26), so it
    // goes in beside the version, as one made before that refusal holds it: its own stored file, named by its digest in the record, and
    // the record's content hash, size and count worked out again over the new file list with the tree's own hash (SPEC §9.1).
    const token = ["gh", "p_", randomBytes(18).toString("hex")].join("");
    const secret = Buffer.from(`Deploy with ${token}\n`, "utf8");
    {
      const { db, bucket } = adminFor(target);
      const ref = db.doc(`docs/${keys.docId}/versions/v1`);
      const v = (await ref.get()).data();
      const at = Array.isArray(v?.files) ? v.files.indexOf("AGENTS.md") : -1;
      precondition(v?.layout === "blobs" && v?.hashVersion === 2 && at >= 0, `the version stores its files once per document, hashes its file list, and lists AGENTS.md: ${JSON.stringify([v?.layout, v?.hashVersion, v?.files])}`);
      await bucket.file(`docs/${keys.docId}/blobs/${sha256(secret)}`).save(secret, { resumable: false });
      const hashes = [...v.hashes];
      const sizes = [...v.sizes];
      hashes[at] = sha256(secret);
      sizes[at] = secret.length;
      const { hashBundleListing } = await hashModule(target);
      const { contentHash, fileCount, bytes } = hashBundleListing(v.files.map((rel, i) => ({ rel, size: sizes[i], sha256: hashes[i] })));
      await ref.update({ hashes, sizes, contentHash, fileCount, bytes });
    }
    // Titled exactly "Agents", so its file name is seeded as agents.md; its page is stored as index.md, so publishing takes the token.
    const pageToken = ["gh", "p_", randomBytes(18).toString("hex")].join("");
    const agents = await publish(s.http, { body: Buffer.from(`# Agents\n\nDeploy with ${pageToken}\n`, "utf8"), filename: "notes.md", title: "Agents", folderId: F.folderId, name: "a44-agents", ownerEmail: SA.email, timeoutMs: 150 * SECOND });
    precondition(agents.versionId === "v1", `publish the Markdown document titled Agents: ${agents.status} ${JSON.stringify(agents.json)}`);

    ctx.step("connect it to acme/field-manual, handbook, on main, through the fake GitHub's round trip");
    await fake.signIn(u, sid);
    await openFolder(u, F.folderId);
    const { menu, labels } = await folderMenu(u, name);
    precondition(labels.includes(CONNECT_ITEM), `the owner's menu offers ${CONNECT_ITEM}: ${JSON.stringify(labels)}`);
    await menu.getByRole("menuitem", { name: CONNECT_ITEM, exact: true }).click();
    const dialog = dialogOf(u, connectTitle(name));
    const posts = u.capture({ paths: ["/github"] });
    await dialog.getByRole("button", { name: "Continue on GitHub", exact: true }).click();
    const finished = await posts.waitFor({ path: "/github", op: "finish" }, { timeout: UI_MS });
    precondition(finished.status === 200, `finish: ${finished.status}`);
    await dialog.getByRole("heading", { name: "Where it syncs", exact: true }).waitFor({ timeout: UI_MS });
    await dialog.getByLabel("Repository", { exact: true }).selectOption(String(repo.id));
    await dialog.getByRole("textbox", { name: `Path for ${name}`, exact: true }).fill("handbook");
    await dialog.getByRole("button", { name: "Next", exact: true }).click();
    await dialog.getByRole("heading", { name: "Who can read it", exact: true }).waitFor({ timeout: UI_MS });
    await dialog.getByRole("button", { name: "Next", exact: true }).click();
    await dialog.getByRole("heading", { name: "Ready to connect", exact: true }).waitFor({ timeout: UI_MS });
    const ruled = await posts.waitFor({ path: "/github", op: "branch" }, { timeout: UI_MS });
    assert.deepEqual([ruled.status, ruled.json], [200, { rules: false }], "the Confirm step asked GitHub about main's rules, and the fake has none");
    await dialog.getByRole("button", { name: "Connect", exact: true }).click();
    const connected = await posts.waitFor({ path: "/github", op: "connect" }, { timeout: UI_MS });
    precondition(connected.status === 200, `connect: ${connected.status} ${JSON.stringify(connected.json)}`);
    posts.stop();
    await dialog.getByRole("status").filter({ hasText: connectedLine(name, "acme/field-manual", "main") }).waitFor({ timeout: RECONCILE_MS });
    await dialog.getByRole("button", { name: "Done", exact: true }).click();

    // --- 2 ---
    ctx.step("connected: one commit, with no author, holding exactly the Markdown file and the page's two files; neither credential left");
    await eventually(async () => (await history()).head !== root.sha, { timeout: RECONCILE_MS, interval: 1000, message: "the first commit lands on main" });
    const docIds = [md.docId, html.docId, keys.docId, agents.docId];
    let now = await settled(ctx, fake, sid, repo.id, conn, docIds, "the first pass");
    let hist = now.hist;
    ctx.ev.json("history-2", { ...hist, blobs: Object.keys(hist.blobs) });

    const mdFile = seeded(mdTitle, ".md");
    const MD_PATH = `handbook/${mdFile}`;
    const GUIDE = `handbook/${seeded(htmlTitle, "")}`;
    const KEYS = `handbook/${seeded(keysTitle, "")}`;
    const leaked = Object.values(hist.blobs).filter((b64) => Buffer.from(b64, "base64").includes(token));
    const keyPaths = hist.commits.flatMap((c) => Object.keys(c.files)).filter((p) => p === KEYS || p.startsWith(`${KEYS}/`));
    assert.deepEqual([leaked.length, [...new Set(keyPaths)]], [0, []], "the credential never reached GitHub: no blob holds it, and no commit holds anything of its document");
    const AGENTS = "handbook/agents.md";
    const pageLeaked = Object.values(hist.blobs).filter((b64) => Buffer.from(b64, "base64").includes(pageToken));
    const agentsPaths = hist.commits.flatMap((c) => Object.keys(c.files)).filter((p) => p.toLowerCase() === AGENTS);
    assert.deepEqual([pageLeaked.length, [...new Set(agentsPaths)]], [0, []], "a Markdown page titled Agents lands as agents.md, so it is read for a credential too: its token never reached GitHub, and no commit holds it");
    const first = commitsSince(hist, root.sha);
    assert.equal(first.length, 1, `exactly one commit on main since connecting: ${JSON.stringify(first.map((c) => c.message))}`);
    const [c1] = first;
    assert.deepEqual([c1.authorSent, c1.committerSent], [false, false], "the commit was sent no author and no committer, so GitHub signs it as the App");
    assert.deepEqual(c1.changed, { [MD_PATH]: gitBlobSha(MD[0]), [`${GUIDE}/img/logo.png`]: gitBlobSha(LOGO), [`${GUIDE}/index.html`]: gitBlobSha(HTML[0]) }, "it changes exactly the Markdown file and the page's two files, named from their titles");
    assert.deepEqual([historyFile(hist, MD_PATH), historyFile(hist, `${GUIDE}/index.html`), historyFile(hist, `${GUIDE}/img/logo.png`)], [MD[0], HTML[0], LOGO], "each with the bytes Bikeshed holds");
    assert.deepEqual(Object.keys(c1.files).sort(), ["LICENSE", "README.md", MD_PATH, `${GUIDE}/img/logo.png`, `${GUIDE}/index.html`].sort(), "the branch's own files are left as they were");
    assert.equal(c1.message.split("\n")[0], severalSubject(3, "handbook"));
    assert.ok(!c1.message.includes("@"), `no address in the commit's words: ${c1.message}`);
    const [mdRec, htmlRec, keysRec, agentsRec] = now.docs;
    assert.deepEqual([mdRec?.fileName, htmlRec?.fileName, keysRec?.fileName, agentsRec?.fileName], [mdFile, seeded(htmlTitle, ".html"), seeded(keysTitle, ".md"), "agents.md"], "each document's file name was seeded from its title");
    assert.deepEqual(docIds.map((_, i) => statusOf(now.docs[i])), [
      { state: "synced", reason: null, path: MD_PATH },
      { state: "synced", reason: null, path: GUIDE },
      { state: "refused", reason: "credential", path: KEYS },
      { state: "refused", reason: "credential", path: AGENTS },
    ], "the two sent read synced; the two with a credential read refused, credential");

    // --- 3 ---
    ctx.step("the Markdown document's title and address change in the Rename dialog, then Sync now: nothing on GitHub moves");
    const newTitle = `Changelog ${tag}`;
    const newAddress = seeded(newTitle, "");
    await openFolder(u, F.folderId);
    let actions = await docActions(u, md.docId, mdTitle);
    const organize = u.capture({ paths: ["/organize"] });
    await actions.getByRole("menuitem", { name: "Rename…", exact: true }).click();
    const rename = dialogOf(u, "Rename");
    await rename.waitFor({ state: "visible", timeout: UI_MS });
    await rename.getByRole("textbox", { name: "Title", exact: true }).fill(newTitle);
    await rename.getByRole("button", { name: `Use ${newAddress}`, exact: true }).click();
    const save = rename.getByRole("button", { name: "Save", exact: true });
    await eventually(async () => !(await save.isDisabled()), { timeout: UI_MS, interval: 250, message: "Save is ready once the new address is checked" });
    await save.click();
    const moved = await organize.waitFor({ path: "/organize", op: "address" }, { timeout: UI_MS });
    const retitled = await organize.waitFor({ path: "/organize", op: "rename" }, { timeout: UI_MS });
    organize.stop();
    precondition(moved.status === 200 && retitled.status === 200, `the address and the title: ${moved.status} ${retitled.status}`);
    await rename.waitFor({ state: "detached", timeout: UI_MS });
    const renamed = await readDoc(target, `docs/${md.docId}`);
    precondition(renamed?.title === newTitle && renamed?.address === newAddress, `the record has the new title and address: ${JSON.stringify([renamed?.title, renamed?.address])}`);
    let manage = await manageDialog(u, F.folderId, name);
    await syncNow(u, manage);
    // Sync now's kick, and a pass that checked the connection after it was made: a kick from the person always asks GitHub again.
    const kickedAt = Math.max(...(await queryCollection(target, "githubKicks", [["conn", "==", conn], ["source", "==", "op"]])).map((k) => millisOf(k.data.at) ?? 0));
    precondition(kickedAt > 0, "Sync now made a kick");
    await eventually(async () => (millisOf((await readDoc(target, `githubConnections/${conn}`))?.checkedAt) ?? 0) >= kickedAt, { timeout: RECONCILE_MS, interval: 1000, message: "Sync now's pass checked the connection" });
    now = await settled(ctx, fake, sid, repo.id, conn, docIds, "Sync now's pass");
    hist = now.hist;
    const afterRename = commitsSince(hist, c1.sha);
    assert.deepEqual(changesOf(afterRename).filter((ch) => ch && Object.keys(ch).length > 0), [], `a title and address change move nothing on GitHub: ${JSON.stringify(afterRename.map((c) => c.changed))}`);
    assert.deepEqual([now.docs[0]?.fileName, statusOf(now.docs[0])], [mdFile, { state: "synced", reason: null, path: MD_PATH }], "its file name and its path are as they were");
    await manage.getByRole("button", { name: "Done", exact: true }).click();

    // --- 4 ---
    ctx.step("a new version of it: one commit, that file only");
    const head3 = hist.head;
    const v2 = await updateUpload(s.http, md.docId, { body: MD[1], filename: "notes.md", baseVersion: "v1", expect: 200, timeoutMs: 150 * SECOND });
    precondition(v2.json?.versionId === "v2", `the new version: ${v2.status} ${JSON.stringify(v2.json)}`);
    await eventually(async () => (await history()).head !== head3, { timeout: RECONCILE_MS, interval: 1000, message: "the version's commit lands" });
    now = await settled(ctx, fake, sid, repo.id, conn, docIds, "the version's pass");
    hist = now.hist;
    const versioned = commitsSince(hist, head3);
    assert.equal(versioned.length, 1, `one commit for the version: ${JSON.stringify(versioned.map((c) => c.message))}`);
    assert.deepEqual([versioned[0].changed, historyFile(hist, MD_PATH), versioned[0].authorSent, versioned[0].committerSent], [{ [MD_PATH]: gitBlobSha(MD[1]) }, MD[1], false, false], "it updates that file only, with the new bytes, and no author");
    assert.equal(versioned[0].message.split("\n")[0], `Update ${MD_PATH}`);

    // --- 5 ---
    ctx.step("moved into the subfolder from its menu: one commit moves the file");
    const head4 = hist.head;
    const MOVED_PATH = `handbook/${sub}/${mdFile}`;
    await openFolder(u, F.folderId);
    actions = await docActions(u, md.docId, newTitle);
    const moving = u.capture({ paths: ["/organize"] });
    await actions.getByRole("menuitem", { name: "Move…", exact: true }).click();
    const moveDialog = dialogOf(u, `Move “${newTitle}”`);
    await moveDialog.getByRole("option", { name: sub, exact: true }).click();
    await moveDialog.getByRole("button", { name: "Move", exact: true }).click();
    const sent = await moving.waitFor({ path: "/organize", op: "move" }, { timeout: UI_MS });
    moving.stop();
    precondition(sent.status === 200, `the move: ${sent.status} ${JSON.stringify(sent.json)}`);
    await eventually(async () => (await history()).head !== head4, { timeout: RECONCILE_MS, interval: 1000, message: "the move's commit lands" });
    now = await settled(ctx, fake, sid, repo.id, conn, docIds, "the move's pass");
    hist = now.hist;
    const movedCommits = commitsSince(hist, head4);
    assert.equal(movedCommits.length, 1, `one commit for the move: ${JSON.stringify(movedCommits.map((c) => c.message))}`);
    assert.deepEqual(movedCommits[0].changed, { [MD_PATH]: null, [MOVED_PATH]: gitBlobSha(MD[1]) }, "it moves the file, bytes unchanged");
    assert.ok(movedCommits[0].message.startsWith(`Move ${MD_PATH} to `), `a move's subject: ${movedCommits[0].message.split("\n")[0]}`);
    assert.deepEqual(statusOf(now.docs[0]), { state: "synced", reason: null, path: MOVED_PATH });

    // --- 6 ---
    ctx.step("GitHub changes the page, then Bikeshed publishes a new version of it: held, changed-on-github, and GitHub's file keeps the pushed bytes");
    const pushed = await fake.push(sid, repo.id, { files: { [`${GUIDE}/index.html`]: PUSHED }, message: "Fix a typo in the field guide" });
    const v2html = await updateUpload(s.http, html.docId, { body: HTML[1], filename: "index.html", baseVersion: "v1", expect: 200, timeoutMs: 150 * SECOND });
    precondition(v2html.json?.versionId === "v2", `the page's new version: ${v2html.status} ${JSON.stringify(v2html.json)}`);
    await eventually(async () => {
      const [d, h] = await Promise.all([readDoc(target, `docs/${html.docId}`), history()]);
      return d?.sync?.state === "held" || h.head !== pushed.commit;
    }, { timeout: RECONCILE_MS, interval: 1000, message: "a pass has judged the page's new version" });
    now = await settled(ctx, fake, sid, repo.id, conn, docIds, "the held page's pass");
    hist = now.hist;
    assert.deepEqual(historyFile(hist, `${GUIDE}/index.html`), PUSHED, "GitHub's change to the page is never overwritten: its file keeps the pushed bytes");
    assert.equal(hist.head, pushed.commit, `no commit after GitHub's change: ${JSON.stringify(commitsSince(hist, pushed.commit).map((c) => c.message))}`);
    assert.deepEqual(statusOf(now.docs[1]), { state: "held", reason: "changed-on-github", path: GUIDE }, "the page is held, changed-on-github");
    assert.deepEqual(historyFile(hist, `${GUIDE}/img/logo.png`), LOGO, "nothing of a held document is written, its other files included");

    // --- 7 ---
    ctx.step("main refuses updates, and a new version goes up: the connection pauses, protected, and the head stays");
    await fake.protect(sid, repo.id, { refuse: true });
    const v3 = await updateUpload(s.http, md.docId, { body: MD[2], filename: "notes.md", baseVersion: "v2", expect: 200, timeoutMs: 150 * SECOND });
    precondition(v3.json?.versionId === "v3", `the third version: ${v3.status} ${JSON.stringify(v3.json)}`);
    await eventually(async () => {
      const c = await readDoc(target, `githubConnections/${conn}`);
      return c?.state === "paused" || (await history()).head !== pushed.commit;
    }, { timeout: RECONCILE_MS, interval: 1000, message: "a pass has tried to push the third version" });
    now = await settled(ctx, fake, sid, repo.id, conn, docIds, "the refused push's pass");
    hist = now.hist;
    assert.equal(hist.head, pushed.commit, "the head stays where GitHub put it");
    assert.deepEqual([now.conn?.state, now.conn?.reason, now.conn?.pending ?? null], ["paused", "protected", null], "the connection pauses, protected, with nothing left waiting");
    const rootFolder = await readDoc(target, `folders/${F.folderId}`);
    assert.deepEqual([rootFolder?.sync?.state, rootFolder?.sync?.reason], ["paused", "protected"], "the folder shows the pause");
    const refusedRefs = (await fake.stats(sid)).requests.filter((r) => r.method === "PATCH" && r.status === 422);
    assert.ok(refusedRefs.length >= 1, "GitHub was asked to move main, and refused");
    manage = await manageDialog(u, F.folderId, name);
    await manage.getByText(protectedWords("main"), { exact: true }).waitFor({ timeout: UI_MS });

    ctx.step("main takes updates again, and Sync now: the pause clears and the commit lands");
    await fake.protect(sid, repo.id, { refuse: false });
    await syncNow(u, manage);
    await eventually(async () => {
      const c = await readDoc(target, `githubConnections/${conn}`);
      return c?.state === "active" && (await history()).head !== pushed.commit;
    }, { timeout: RECONCILE_MS, interval: 1000, message: "Sync now's pass pushes, and the pause clears" });
    now = await settled(ctx, fake, sid, repo.id, conn, docIds, "Sync now's push");
    hist = now.hist;
    const landed = commitsSince(hist, pushed.commit);
    assert.equal(landed.length, 1, `one commit once main takes updates: ${JSON.stringify(landed.map((c) => c.message))}`);
    assert.deepEqual([landed[0].changed, historyFile(hist, MOVED_PATH)], [{ [MOVED_PATH]: gitBlobSha(MD[2]) }, MD[2]], "the third version's file, and nothing of the held page");
    assert.deepEqual([now.conn?.state, now.conn?.reason ?? null], ["active", null], "the pause is gone");
    await manage.getByText("Connected", { exact: true }).waitFor({ timeout: UI_MS });
    const mapping = await readDoc(target, `githubConnections/${conn}/mappings/${F.folderId}`);
    assert.deepEqual(mapping?.attention, [
      { docId: agents.docId, state: "refused", reason: "credential", path: AGENTS },
      { docId: keys.docId, state: "refused", reason: "credential", path: KEYS },
      { docId: html.docId, state: "held", reason: "changed-on-github", path: GUIDE },
    ], "the folder's attention list names, in path order, the three documents that aren't synced");

    ctx.step("nothing tried to reach the real GitHub, and every request the functions made says User-Agent: bikeshed");
    const stats = await fake.stats(sid);
    ctx.ev.json("github-fake", stats);
    const api = stats.requests.filter((r) => r.as === "installation" || r.as === "app");
    assert.deepEqual([...new Set(api.map((r) => r.ua))], ["bikeshed"]);
    const reached = readEgress(target, { since: egress }).filter((r) => /github/i.test(String(r.host ?? "")));
    assert.deepEqual(reached, [], "nothing tried to reach a real GitHub host");
  } finally {
    await fake.forget(sid).catch(() => undefined);
  }
});
