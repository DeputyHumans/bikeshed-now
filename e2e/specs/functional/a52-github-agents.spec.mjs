// SPDX-License-Identifier: Apache-2.0
// A52 What agents, the command line and the sync-paused email do with a folder synced with GitHub, end to end against the stack's fake GitHub: where a document and a folder stand over MCP, a file renamed over MCP and the CLI, the one email a pause sends, the consent page's GitHub item, and a token refused at POST /github (SPEC §14, §19, §23, §27).

/**
 * Six cases. All but A52.4b need `github-fake` (build the stack with
 * --github-fake); A52.4b needs an account sync is not on for, so it runs on a
 * plain stack, and on a --github-fake stack whose flag is the default
 * (superadmins), and is skipped with --github-sync everyone. The stack's
 * superadmin connects a folder through the real pages (lib/github-case.mjs
 * connectFolder); everything an agent does goes over the wire, through /mcp
 * with a personal access token (lib/mcp.mjs) or the `bikeshed` CLI
 * (lib/cli.mjs runCli), and the email is read where a person reads it, in
 * Mailpit (lib/mail/reader.mjs). A change on GitHub is made through the fake's
 * control port and its push delivered to the webhook signed as GitHub signs
 * one (lib/github-case.mjs deliverPush). Every step that reads a record first
 * waits until the connection holds still (lib/github-case.mjs settled).
 *
 *   A52.1  where a synced document and folder stand, over MCP
 *     The superadmin's folder is connected; a second account is shared one
 *     document in it, not the folder. The superadmin's get_document has the
 *     file name, and github with the state, the repository, the branch, the
 *     path and the link to the file on GitHub. The second account's has the
 *     state, and no repository, branch, path or GitHub link anywhere in the
 *     text. get_folder on the root has the repository, the branch, its path,
 *     its state and how many documents need attention, 0. A document outside
 *     every synced tree has neither key.
 *   A52.2  a file renamed over MCP and the CLI
 *     rename_document with a file name beside a title is refused, in its own
 *     words, and changes nothing. With the file name on its own it renames
 *     the file, and after a pass GitHub has the file at the new path and not
 *     the old, with no new version. `bikeshed rename <id> --file` does the
 *     same, and --file with --title is refused before anything is sent.
 *   A52.3  the sync-paused email
 *     The superadmin pauses the folder by hand and resumes it: no email. A
 *     push removing two of its three documents trips the breaker: Mailpit
 *     holds one message to the superadmin, "Syncing <folder> with GitHub is
 *     paused", naming the repository and branch, saying why, linking the
 *     folder, and naming no path and no document. Put them back on GitHub,
 *     then a second push removing them again trips it again, inside the day:
 *     still exactly one message.
 *   A52.4  the consent page on a stack where sync is on for the account:
 *     "It won't be able to" lists connecting a folder to GitHub, or pausing
 *     or disconnecting its sync.
 *   A52.4b the consent page for an account sync is not on for: the list says
 *     nothing of GitHub, once the page has had GET /github's answer.
 *   A52.5  POST /github's pause with a personal access token, the folder's
 *     owner's or another account's: 403 as a program sends it, 401 with the
 *     same-origin headers forged, and the folder's sync is unchanged.
 *
 * The order in A52.3 differs from the plan's: the pause by hand comes first,
 * before any email, so "a pause by hand mails nothing" holds of a folder
 * whose day is not yet spent, rather than of one the window would silence
 * anyway. The breaker is tripped by two of three documents, which it counts
 * as it counts six of seven (lib/github/inbound.ts trips), at less cost.
 * A52.5 sends the folder owner's token as well as the second account's, since
 * the owner is the one who could pause it from the page.
 *
 * Negative controls (e2e/patches/controls-a52-*, each on a --github-fake
 * stack): `repo-leak` names the repository to any reader of a synced
 * document, without the read check on its root, so A52.1 fails on "no
 * repository anywhere in the text"; `file-with-title` drops rename_document's
 * refusal of a file name beside a title, so A52.2 fails on "a file name
 * beside a title is refused"; `mail-twice` drops the day's window, so A52.3's
 * second trip mails again and it fails on "a second pause inside the day
 * mails nothing"; `consent-always` lists the GitHub item whatever GET /github
 * says, so A52.4b fails on "says nothing of GitHub". Four in all.
 *
 * When the stack does not answer: each case declares inconclusiveOnCaseTimeout
 * and inconclusiveOnRequestStall, so Hosting's cut-off ends it INCONCLUSIVE.
 * Assertions are never excused.
 */

import assert from "node:assert/strict";
import { after } from "node:test";
import { answered, currentTarget, precondition, scenario } from "../../lib/test.mjs";
import { cast, castSuperadmin, rand4, runTag } from "../../lib/accounts.mjs";
import { createFolder, publish } from "../../lib/seed.mjs";
import { share } from "../../lib/grant.mjs";
import { mintToken, openSession } from "../../lib/session.mjs";
import { closeAdmin, readDoc } from "../../lib/admin.mjs";
import { eventually } from "../../lib/assert.mjs";
import { cliHome, runCli } from "../../lib/cli.mjs";
import { mailbox } from "../../lib/mail/reader.mjs";
import { authorizeParams, pkce, register } from "../../lib/oauth.mjs";
import { connectionIdOf, githubFake, githubScenario, historyFile, scenarioRepo } from "../../lib/github-fake.mjs";
import { connectFolder, deliverPush, dialogOf, folderMenu, MANAGE_ITEM, manageTitle, openFolder, person, RECONCILE_MS, seeded, settled as settledOn, UI_MS } from "../../lib/github-case.mjs";

const target = currentTarget();
after(() => (target ? closeAdmin(target) : undefined));

const SECOND = 1000;
/** A52.1: two accounts, seeding, the round trip, a pass and four tool calls. */
const READ_MS = 900 * SECOND;
/** A52.2: a sign-in, seeding, the round trip, two renames and their passes, and the CLI. */
const RENAME_MS = 1200 * SECOND;
/** A52.3: a sign-in, seeding, the round trip, a pause and a resume, two trips, Put back and the mail's settles. */
const MAIL_MS = 1800 * SECOND;
/** A52.4 and A52.4b: a sign-in and the consent page. */
const CONSENT_MS = 300 * SECOND;
/** A52.5: two accounts, seeding, the round trip and four requests. */
const MANAGE_MS = 900 * SECOND;
/** Their sum: the scan reads a product, never a sum (lib/budget.mjs). */
export const E2E_FILE_TIMEOUT_MS = 5400 * SECOND;
const SEED_MS = 150 * SECOND;
/** How long one CLI process may run: a command is up to three requests, each up to Hosting's minute. */
const CLI_MS = 200 * SECOND;
/** How long a trigger's email may take to reach Mailpit. */
const MAIL_WAIT_MS = 120 * SECOND;

// --- what the product says, quoted from its source ------------------------------

/** functions/src/mcp/tools/folders.ts rename_document, and cli/src/index.mjs rename. */
const FILE_ON_ITS_OWN = "rename the file on its own, without a title or an address";
/** functions/src/email/templates/SyncPaused.tsx. */
const pausedSubject = (folder) => `Syncing ${folder} with GitHub is paused`;
const pausedOpening = (folder, repo, branch) => `Bikeshed paused syncing ${folder} with ${repo} on ${branch}. GitHub removed many of its documents at once, so nothing was removed here yet. Choose "Put them in the Trash" to remove them here too, or "Put them back on GitHub". To see the pause and what you can choose, open ${folder} and choose "GitHub…" from its menu.`;
/** app/src/pages/Connect.tsx Ready, "It won't be able to". */
const WONT = ["Delete anything permanently, or manage teams", "Trust document scripts or act with permissions you do not have"];
const WONT_GITHUB = "Connect a folder to GitHub, or pause, resume or disconnect its sync";
/** functions/src/lib/decider.ts. */
const NOT_OUR_PAGE = "This request has to come from Bikeshed's own page.";
const SIGN_IN = "Sign in to continue.";
/** The manage view's buttons (app/src/components/GitHubManage.tsx). */
const PAUSE = "Pause";
const RESUME = "Resume";
const PUT_BACK = "Put them back on GitHub";

// --- helpers --------------------------------------------------------------------

const caseTag = () => `${runTag(target.runId)}-${rand4()}`;
const md = (title, words) => Buffer.from(`# ${title}\n\n${words}\n`, "utf8");
const LOOPBACK_CB = "http://127.0.0.1/callback";

/** Until the connection holds still (lib/github-case.mjs settled), on this stack. */
const settled = (ctx, fake, sid, repoId, conn, docIds, what) => settledOn(ctx, target, fake, sid, repoId, conn, docIds, what);

/** An MCP client on a fresh personal access token of the session's account, initialized. */
async function agentOf(ctx, session, label) {
  const { token } = await mintToken(session, { name: `e2e a52 ${label} ${rand4()}`, channel: "mcp" });
  const mcp = ctx.mcp({ token, actor: `${label}-mcp`, cutoffError: true, timeoutMs: 150 * SECOND });
  await mcp.initialize();
  return mcp;
}

/** A tool call that must answer; its JSON. */
async function called(mcp, tool, args, what) {
  const out = await mcp.call(tool, args);
  precondition(!out.isError && out.json && typeof out.json === "object", `${what}: ${out.text.slice(0, 300)}`);
  return out;
}

/**
 * One case's world: a GitHub scenario with one private repository, the
 * superadmin signed in, and a folder of theirs holding `titles`' documents,
 * connected at `path`, once the first pass has sent them all.
 */
async function connectedFolder(ctx, { word, repoName, path, titles }) {
  const fake = githubFake(target);
  const tag = caseTag();
  const name = `${word} ${tag}`;
  const REPO = `acme/${repoName}`;
  const def = githubScenario({ login: `octo-${tag}`, repos: [{ fullName: REPO, visibility: "private", files: ["README.md"] }] });
  const repo = scenarioRepo(def, REPO);
  const conn = connectionIdOf(repo.id, "main");
  const root = def.installations[0].repositories[0].branches.main;
  const { sid } = await fake.scenario(def);
  const SA = await castSuperadmin(target, { notifications: false });
  const { u, s } = await person(ctx, SA, "superadmin");
  const F = await createFolder(s.http, { name, ownerEmail: SA.email, timeoutMs: SEED_MS });
  precondition(F.status === 200 && F.folderId, `create the folder: ${F.status}`);
  const docs = [];
  for (const t of titles) {
    const title = `${t} ${tag}`;
    const body = md(title, `What ${t.toLowerCase()} says.`);
    const made = await publish(s.http, { body, filename: "notes.md", title, folderId: F.folderId, name: `a52-${t.toLowerCase()}`, ownerEmail: SA.email, timeoutMs: SEED_MS });
    precondition(made.versionId === "v1", `publish ${title}: ${made.status} ${JSON.stringify(made.json)}`);
    docs.push({ title, body, docId: made.docId, path: `${path}/${seeded(title, ".md")}` });
  }
  await connectFolder(u, fake, sid, { folderId: F.folderId, name, repoId: repo.id, repo: REPO, path });
  await eventually(async () => (await fake.history(sid, repo.id)).head !== root.sha, { timeout: RECONCILE_MS, interval: 1000, message: "the first commit lands on main" });
  const now = await settled(ctx, fake, sid, repo.id, conn, docs.map((d) => d.docId), "the first pass");
  precondition(docs.every((d, i) => now.docs[i]?.sync?.state === "synced" && historyFile(now.hist, d.path)?.equals(d.body)), `the first pass sent them: ${JSON.stringify(now.docs.map((d) => d?.sync ?? null))}`);
  return { fake, sid, tag, name, REPO, repo, conn, SA, u, s, F, docs };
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

/** Press a button in the folder's row of its GitHub… dialog, and the page's POST /github with `op`: its status. */
async function pressInRow(u, folderId, name, label, op) {
  const dialog = await manageDialog(u, folderId, name);
  const row = dialog.locator(".member-row").filter({ hasText: `⇄ ${name}` }).first();
  const button = row.getByRole("button", { name: label, exact: true });
  await button.waitFor({ timeout: UI_MS });
  const posts = u.capture({ paths: ["/github"] });
  try {
    await button.click();
    const r = await posts.waitFor({ path: "/github", op }, { timeout: UI_MS });
    precondition(r.status === 200, `${label}: ${r.status} ${JSON.stringify(r.json)}`);
  } finally {
    posts.stop();
  }
}

/** The root folder's sync, as the reconciler writes it on the root: [state, reason]. */
async function rootState(folderId) {
  const f = await readDoc(target, `folders/${folderId}`);
  return [f?.sync?.state ?? null, f?.sync?.reason ?? null];
}

/** The consent card for a fresh client, opened by the signed-in `u`; answers the card and the mark taken before it loaded. */
async function consentCard(ctx, u, label) {
  const reg = await register(ctx.http({ actor: "oauth-app", cutoffError: true }), { redirectUris: [LOOPBACK_CB], clientName: `E2E A52 ${label} ${rand4()}` });
  precondition(reg.status === 201 && reg.clientId, `register the app: ${reg.status} ${JSON.stringify(reg.json)}`);
  const params = authorizeParams({ clientId: reg.clientId, redirectUri: LOOPBACK_CB, challenge: pkce().challenge });
  const mark = u.responseMark();
  await u.goto(`/connect?${new URLSearchParams(params)}`, { timeout: UI_MS });
  const card = u.page.locator(".connect-card");
  await card.getByRole("button", { name: "Approve", exact: true }).waitFor({ state: "visible", timeout: UI_MS });
  return { card, mark };
}

/** The "It won't be able to" list, once the page has had GET /github's answer and the list has held still. */
async function wontList(u, card, mark) {
  const asked = await u.waitForResponse({ method: "GET", path: "/github" }, { since: mark, timeout: UI_MS });
  precondition(asked.status > 0, `the consent page asked GET /github: ${asked.status}`);
  const read = () => card.locator(".connect-list-not li").allTextContents();
  let last = null;
  let same = 0;
  await eventually(async () => {
    const now = JSON.stringify(await read());
    same = now === last ? same + 1 : 0;
    last = now;
    return same >= 5;
  }, { timeout: 10 * SECOND, interval: 200, message: "the consent's forbidden list holds still" });
  return JSON.parse(last);
}

// --- A52.1 ----------------------------------------------------------------------

scenario("A52.1 over MCP, a synced document says its file name and where it stands, naming the repository, its path and its link on GitHub only to a reader of the synced folder, the folder says its repository, path and attention, and a document outside sync has neither", { tiers: ["local"], needs: ["github-fake"], timeoutMs: READ_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  ctx.step("the superadmin's folder holds a document and is connected; a second account is shared that document alone");
  const w = await connectedFolder(ctx, { word: "Handbook", repoName: "handbook", path: "handbook", titles: ["Onboarding"] });
  try {
    const [D] = w.docs;
    const [R] = await cast(target, ["reader"], { notifications: false });
    const lent = await share(target, { owner: w.s, doc: D.docId, account: R, role: "viewer", timeoutMs: SEED_MS });
    precondition(lent.status === 200, `share the document with the second account: ${lent.status}`);
    const plain = await publish(w.s.http, { body: md(`Loose ${w.tag}`, "Nowhere near GitHub."), filename: "notes.md", title: `Loose ${w.tag}`, name: "a52-loose", ownerEmail: w.SA.email, timeoutMs: SEED_MS });
    precondition(plain.versionId === "v1", `publish a document outside the folder: ${plain.status}`);
    const owner = await agentOf(ctx, w.s, "superadmin");
    const reader = await agentOf(ctx, await openSession(target, R), "reader");

    ctx.step("the superadmin's get_document: its file name, and github with the repository, branch, path and link");
    const mine = await called(owner, "get_document", { id: D.docId }, "the superadmin's get_document");
    assert.deepEqual(
      { fileName: mine.json.fileName ?? null, github: mine.json.github ?? null },
      { fileName: seeded(D.title, ".md"), github: { state: "synced", repo: w.REPO, branch: "main", path: D.path, url: `${w.fake.origin}/${w.REPO}/blob/main/${D.path}` } },
      "a reader of the synced folder is told the file name, that it is synced, and where: the repository, the branch, its path and its page on GitHub",
    );

    ctx.step("the second account's get_document: how it stands, and nothing of where");
    const theirs = await called(reader, "get_document", { id: D.docId }, "the second account's get_document");
    const named = [w.REPO, "acme/", D.path, `${w.fake.origin}`].filter((s) => theirs.text.includes(s));
    assert.deepEqual(
      { github: theirs.json.github ?? null, named },
      { github: { state: "synced" }, named: [] },
      "a reader of the document alone learns it is synced, and no repository anywhere in the text: no repository, path or GitHub link",
    );

    ctx.step("get_folder on the root: the repository, branch, path, state and attention");
    const folder = await called(owner, "get_folder", { id: w.F.folderId }, "get_folder on the root");
    assert.deepEqual(folder.json.github ?? null, { repo: w.REPO, branch: "main", path: "handbook", state: "connected", attention: 0 }, "the synced folder says its repository, branch and path, that it is connected, and that nothing needs attention");

    ctx.step("a document outside every synced tree: neither key");
    const loose = await called(owner, "get_document", { id: plain.docId }, "get_document outside sync");
    assert.deepEqual(["fileName", "github"].filter((k) => Object.hasOwn(loose.json, k)), [], "a document outside sync answers no fileName and no github");
  } finally {
    await w.fake.forget(w.sid).catch(() => undefined);
  }
});

// --- A52.2 ----------------------------------------------------------------------

scenario("A52.2 a synced document's file renamed over MCP and with bikeshed rename --file moves on GitHub at the next pass with no new version, and a file name beside a title is refused on both, changing nothing", { tiers: ["local"], needs: ["github-fake"], timeoutMs: RENAME_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  ctx.step("the superadmin's folder holds a document and is connected");
  const w = await connectedFolder(ctx, { word: "Plans", repoName: "plans", path: "plans", titles: ["Roadmap"] });
  try {
    const [D] = w.docs;
    const before = await readDoc(target, `docs/${D.docId}`);
    const agent = await agentOf(ctx, w.s, "superadmin");

    ctx.step("rename_document with a file name beside a title: refused, and nothing changes");
    const both = await agent.call("rename_document", { id: D.docId, fileName: "both.md", title: `Both ${w.tag}` });
    const unchanged = await readDoc(target, `docs/${D.docId}`);
    assert.deepEqual(
      { isError: both.isError, text: both.text, fileName: unchanged?.fileName, title: unchanged?.title },
      { isError: true, text: FILE_ON_ITS_OWN, fileName: before.fileName, title: before.title },
      "a file name beside a title is refused, in the tool's own words, and neither the file name nor the title changes",
    );

    /** Until GitHub has the file at `to` and not at `from`, the document at v1 still. */
    const movedOnGitHub = async (from, to, what) => {
      await eventually(async () => {
        const h = await w.fake.history(w.sid, w.repo.id);
        return historyFile(h, to) !== null && historyFile(h, from) === null;
      }, { timeout: RECONCILE_MS, interval: 1000, message: what }).catch(() => undefined);
      const now = await settled(ctx, w.fake, w.sid, w.repo.id, w.conn, [D.docId], what);
      return { files: [historyFile(now.hist, to)?.equals(D.body) ?? null, historyFile(now.hist, from)], version: now.docs[0]?.currentVersion, status: [now.docs[0]?.sync?.state, now.docs[0]?.sync?.path] };
    };

    ctx.step("rename_document with the file name on its own: the file is renamed, and GitHub follows at the next pass");
    const A = "roadmap-2027.md";
    const renamed = await called(agent, "rename_document", { id: D.docId, fileName: A }, "rename_document fileName");
    assert.deepEqual({ id: renamed.json.id, fileName: renamed.json.fileName }, { id: D.docId, fileName: A }, "rename_document answers the document and its new file name");
    const viaMcp = await movedOnGitHub(D.path, `plans/${A}`, "GitHub has the MCP rename");
    assert.deepEqual(viaMcp, { files: [true, null], version: "v1", status: ["synced", `plans/${A}`] }, "after a pass GitHub has the file at its new name and not the old, the same bytes, and no new version is made");

    ctx.step("bikeshed rename --file: the same, through the command line");
    const { token } = await mintToken(w.s, { name: `e2e a52 cli ${rand4()}`, channel: "cli" });
    const home = cliHome(target);
    const B = "roadmap-final.md";
    const r = answered(await runCli(target, ["rename", D.docId, "--file", B, "--json"], { token, home, timeoutMs: CLI_MS }), "bikeshed rename --file");
    assert.equal(r.code, 0, `bikeshed rename --file: exit ${r.code}, stderr ${JSON.stringify(r.stderr.slice(0, 300))}`);
    assert.deepEqual({ id: r.json?.id, fileName: r.json?.fileName }, { id: D.docId, fileName: B }, "bikeshed rename --file --json prints the document and its new file name");
    const viaCli = await movedOnGitHub(`plans/${A}`, `plans/${B}`, "GitHub has the CLI rename");
    assert.deepEqual(viaCli, { files: [true, null], version: "v1", status: ["synced", `plans/${B}`] }, "after a pass GitHub has the file at the name the CLI gave it, and no new version is made");

    ctx.step("bikeshed rename --file with --title: refused before anything is sent");
    const refusedCli = answered(await runCli(target, ["rename", D.docId, "--file", "other.md", "--title", `Other ${w.tag}`], { token, home, timeoutMs: CLI_MS }), "bikeshed rename --file --title");
    const still = await readDoc(target, `docs/${D.docId}`);
    assert.deepEqual(
      { code: refusedCli.code, stderr: refusedCli.stderr.trim(), stdout: refusedCli.stdout, fileName: still?.fileName, title: still?.title },
      { code: 1, stderr: `error: ${FILE_ON_ITS_OWN}`, stdout: "", fileName: B, title: before.title },
      "bikeshed rename --file with --title is refused in the tool's words, and nothing changes",
    );
  } finally {
    await w.fake.forget(w.sid).catch(() => undefined);
  }
});

// --- A52.3 ----------------------------------------------------------------------

scenario("A52.3 when Bikeshed pauses a synced folder its owner gets one email naming the folder, the repository and why, linking the folder and no file, and nothing for a pause by hand or a second pause inside the day", { tiers: ["local"], needs: ["github-fake", "email", "mailpit"], timeoutMs: MAIL_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  ctx.step("the superadmin's folder holds three documents and is connected");
  const w = await connectedFolder(ctx, { word: "Kitchen", repoName: "kitchen", path: "kitchen", titles: ["Knives", "Stock", "Bread"] });
  const box = mailbox(target, { http: ctx.http({ actor: "mailpit" }) });
  const to = w.SA.email;
  const subject = pausedSubject(w.name);
  const docIds = w.docs.map((d) => d.docId);
  const mappingOf = () => readDoc(target, `githubConnections/${w.conn}/mappings/${w.F.folderId}`);
  try {
    ctx.step("the superadmin pauses it by hand, and resumes it: no email");
    await pressInRow(w.u, w.F.folderId, w.name, PAUSE, "pause");
    await eventually(async () => JSON.stringify(await rootState(w.F.folderId)) === JSON.stringify(["paused", "by-owner"]), { timeout: RECONCILE_MS, interval: 1000, message: "the folder says it is paused by its owner" });
    await box.expectMail({ to, subject, count: 0 }).catch((e) => assert.fail(`a pause by hand mails nothing: ${e.message}`));
    await pressInRow(w.u, w.F.folderId, w.name, RESUME, "resume");
    await eventually(async () => (await rootState(w.F.folderId))[0] !== "paused", { timeout: RECONCILE_MS, interval: 1000, message: "the folder is no longer paused" });
    await settled(ctx, w.fake, w.sid, w.repo.id, w.conn, docIds, "the resume");

    /** A push removing two of the three, as `login`'s; until the breaker has paused the folder. */
    const trip = async (message) => {
      const removed = w.docs.slice(0, 2);
      const head = (await w.fake.history(w.sid, w.repo.id)).head;
      const made = await w.fake.push(w.sid, w.repo.id, { files: Object.fromEntries(removed.map((d) => [d.path, null])), message });
      await deliverPush(ctx, w.fake, { repoId: w.repo.id, installationId: w.repo.installationId, fullName: w.REPO, before: head, after: made.commit, login: `octo-${w.tag}` });
      await eventually(async () => (await mappingOf())?.state === "paused", { timeout: RECONCILE_MS, interval: 1000, message: "a pass has judged the removals" });
      await settled(ctx, w.fake, w.sid, w.repo.id, w.conn, docIds, "the removals");
      const m = await mappingOf();
      precondition(m?.state === "paused" && m?.reason === "deletes", `the breaker pauses the folder, deletes: ${JSON.stringify([m?.state, m?.reason])}`);
      precondition(JSON.stringify(await rootState(w.F.folderId)) === JSON.stringify(["paused", "deletes"]), `the folder says it is paused, deletes: ${JSON.stringify(await rootState(w.F.folderId))}`);
    };

    ctx.step("a push removes two of its three documents: the breaker trips, and the owner gets one email");
    await trip("Clear out the kitchen");
    const arrived = await box.waitFor({ to, subject, timeout: MAIL_WAIT_MS });
    const text = String(arrived.Text ?? "").replace(/\r\n/g, "\n");
    const lines = text.split("\n").map((l) => l.trimEnd());
    const html = String(arrived.HTML ?? "");
    const link = `${target.origin}/folder/${w.F.folderId}`;
    const leaks = [...w.docs.flatMap((d) => [d.path, d.title, seeded(d.title, ".md")]), "kitchen/"].filter((s) => text.includes(s) || html.includes(s));
    assert.deepEqual(
      { subject: arrived.Subject, opening: lines[0], link: lines.includes(`Open ${w.name}: ${link}`), button: html.includes(`href="${link}"`), leaks },
      { subject, opening: pausedOpening(w.name, w.REPO, "main"), link: true, button: true, leaks: [] },
      "the email names the folder, the repository and the branch, says why and what to do, links the folder, and names no path and no document",
    );

    ctx.step("Put them back on GitHub: the folder syncs again, and its files are back");
    await pressInRow(w.u, w.F.folderId, w.name, PUT_BACK, "putBack");
    await eventually(async () => {
      const h = await w.fake.history(w.sid, w.repo.id);
      return (await mappingOf())?.state === "connected" && w.docs.every((d) => historyFile(h, d.path) !== null);
    }, { timeout: RECONCILE_MS, interval: 1000, message: "Put back restores the files on GitHub" }).catch(() => undefined);
    const back = await settled(ctx, w.fake, w.sid, w.repo.id, w.conn, docIds, "Put back");
    precondition(w.docs.every((d) => historyFile(back.hist, d.path)?.equals(d.body)) && (await mappingOf())?.state === "connected", "Put back restored the folder's files on GitHub, and it syncs again");

    ctx.step("a second push removes them again, inside the day: the breaker trips again, and no second email");
    await trip("Clear out the kitchen again");
    await box.expectMail({ to, subject, count: 1, timeout: MAIL_WAIT_MS }).catch((e) => assert.fail(`a second pause inside the day mails nothing: still exactly one email about the folder: ${e.message}`));
  } finally {
    await w.fake.forget(w.sid).catch(() => undefined);
  }
});

// --- A52.4 ----------------------------------------------------------------------

scenario("A52.4 the consent page of an account sync is on for says an app won't be able to connect a folder to GitHub, or pause, resume or disconnect its sync", { tiers: ["local"], needs: ["github-fake"], timeoutMs: CONSENT_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  ctx.step("the superadmin, whom sync is on for, opens an app's consent page");
  const SA = await castSuperadmin(target, { notifications: false });
  const { u } = await person(ctx, SA, "superadmin");
  const { card, mark } = await consentCard(ctx, u, "on");
  assert.deepEqual(await wontList(u, card, mark), [...WONT, WONT_GITHUB], "It won't be able to: connect a folder to GitHub, or pause, resume or disconnect its sync");
});

scenario("A52.4b the consent page of an account sync is not on for says nothing of GitHub", { tiers: ["local"], needs: ["!github-everyone"], timeoutMs: CONSENT_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  ctx.step("an account that is no superadmin, on a stack whose sync is off or the superadmins', opens an app's consent page");
  const [A] = await cast(target, ["writer"], { notifications: false });
  const { u } = await person(ctx, A, "writer");
  const { card, mark } = await consentCard(ctx, u, "off");
  assert.deepEqual(await wontList(u, card, mark), WONT, "an account sync is off for: It won't be able to says nothing of GitHub");
});

// --- A52.5 ----------------------------------------------------------------------

scenario("A52.5 POST /github's pause with a personal access token, the folder owner's or anyone's, is refused 403 as a program sends it and 401 with the page's headers forged, and the folder's sync is unchanged", { tiers: ["local"], needs: ["github-fake"], timeoutMs: MANAGE_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  ctx.step("the superadmin's folder holds a document and is connected");
  const w = await connectedFolder(ctx, { word: "Ledger", repoName: "ledger", path: "ledger", titles: ["Budget"] });
  try {
    const [B] = await cast(target, ["writer"], { notifications: false });
    const tokens = {
      owner: (await mintToken(w.s, { name: `e2e a52 owner ${rand4()}`, channel: "mcp" })).token,
      another: (await mintToken(await openSession(target, B), { name: `e2e a52 another ${rand4()}`, channel: "cli" })).token,
    };
    const read = async () => {
      const [m, f, c] = await Promise.all([readDoc(target, `githubConnections/${w.conn}/mappings/${w.F.folderId}`), readDoc(target, `folders/${w.F.folderId}`), readDoc(target, `githubConnections/${w.conn}`)]);
      return { mapping: [m?.state ?? null, m?.reason ?? null], root: f?.sync ?? null, conn: [c?.state ?? null, c?.reason ?? null] };
    };
    const before = await read();
    precondition(before.mapping[0] === "connected" && before.conn[0] === "active", `the folder syncs: ${JSON.stringify(before)}`);

    ctx.step("pause with each token, as a program sends it and with the page's headers forged");
    const forged = { origin: target.origin, "sec-fetch-site": "same-origin" };
    const got = [];
    for (const [who, token] of Object.entries(tokens)) {
      for (const [how, headers] of [["as a program", {}], ["forged", forged]]) {
        const http = ctx.http({ actor: `${who}-token`, cutoffError: true, timeoutMs: 90 * SECOND, headers: { authorization: `Bearer ${token}`, ...headers } });
        const r = answered(await http.postJson("/github", { op: "pause", folderId: w.F.folderId }), `POST /github pause, ${who}'s token, ${how}`);
        got.push({ who, how, status: r.status, error: r.json?.error ?? null });
      }
    }
    assert.deepEqual(got, [
      { who: "owner", how: "as a program", status: 403, error: NOT_OUR_PAGE },
      { who: "owner", how: "forged", status: 401, error: SIGN_IN },
      { who: "another", how: "as a program", status: 403, error: NOT_OUR_PAGE },
      { who: "another", how: "forged", status: 401, error: SIGN_IN },
    ], "a personal access token can't pause a sync: 403 from a program, 401 with the page's headers forged, whoever's it is");

    await settled(ctx, w.fake, w.sid, w.repo.id, w.conn, w.docs.map((d) => d.docId), "after the refusals");
    assert.deepEqual(await read(), before, "and the folder's sync is unchanged: its mapping, its root and the connection");
  } finally {
    await w.fake.forget(w.sid).catch(() => undefined);
  }
});
