// SPDX-License-Identifier: Apache-2.0
// A43 Connecting a folder to GitHub, end to end in a real browser against the stack's fake GitHub: the round trip, the reconciler's markers, a signed push, removal, who is offered it, and a flow another account cannot finish (SPEC §27).

/**
 * Cases (all need `github-fake`: build the stack with --github-fake)
 *   A43.1  the stack's superadmin, as a person would: opens a folder holding a
 *          document, finds Connect to GitHub… in its menu, goes to the fake
 *          GitHub and back, the folder's page asked for with no query (the
 *          state and code come in the fragment, which no server is sent),
 *          is refused a public repository for a folder that
 *          isn't public (the banner, Next disabled), connects a private one,
 *          and sees "<folder> is connected to acme/handbook on main." once the
 *          reconciler has marked the tree; the document then carries the
 *          marker {root, conn}, and once the pass has sent it, its status,
 *          synced at the file name its title seeded, and the folder the
 *          root's status. A push
 *          signed over its exact bytes makes exactly one kick, a redelivery
 *          none, a tampered body 401 and none, a push to another branch none.
 *          Disconnect clears every marker and the records. GitHub was asked
 *          as the product says: one sign-in, its code exchanged once, no
 *          redirect_uri, an installation token for that one repository with
 *          the four permissions, every request as `bikeshed`; and nothing
 *          tried to reach the real GitHub
 *   A43.2  an account that isn't a superadmin, on a folder it owns: on a
 *          stack whose flag is superadmins (the default), it is told sync is
 *          off and is offered no Connect to GitHub…; on one built with
 *          --github-sync everyone (capability `github-everyone`), it is told
 *          sync is on and is offered Connect to GitHub…. Each half needs its
 *          stack, and the other is skipped
 *   A43.3  account A starts a flow and stops at GitHub's sign-in; account B,
 *          a superadmin too, in another browser, signs in to GitHub with A's
 *          link and lands on A's folder (shared with B): B's finish is
 *          refused 404, its page shows the refusal and no repository, B's
 *          code is never exchanged, and A's flow is left unclaimed
 *   A43.4  the App may use none of the person's repositories: the window says
 *          so and offers the way, GitHub's page opens in a tab of its own,
 *          and once a repository is given Check again lists it. A new branch
 *          is then started from its default and the folder put in one the
 *          repository has: nothing is made on GitHub before Connect, and
 *          then the branch, at the default's commit, which takes the
 *          document while the default stays as it was
 *   A43.5  a repository made for the folder: the window suggests its name and
 *          opens GitHub's page filled in, says when it can't see it yet, and
 *          once it can, chooses it, whole; it is empty, so connecting makes
 *          its first commit, and the document lands at its root
 *   A43.6  a SHA-256 repository, as GitHub makes one when asked: an empty
 *          one, chosen whole, connects; its connection is kept as SHA-256,
 *          the document is sent under its SHA-256 name, an edit pushed on
 *          GitHub comes in as the next version, synced and not held
 *          unreadable, and nothing goes back
 *
 * The order differs from the plan's list in one place: the push comes before
 * the removal, because removing the last mapping deletes the connection, and
 * a push to a branch with no connection makes no kick by design.
 *
 * Negative controls (e2e/patches/controls-a43-*, each on a --github-fake
 * stack): `finish-any-account` makes `finish` take any account's ID token for
 * a live, unclaimed flow, and A43.3 fails on its first oracle, B's finish
 * answered 200; `kick-redelivered` keys each webhook kick by its delivery and
 * a random suffix, and A43.1 fails on "still exactly one webhook kick";
 * `flag-leak` lets every signed-in account through githubAllowed while the
 * flag is not off, and A43.2 fails on being told sync is on;
 * `code-in-query` has the callback put the state and code in the query as
 * well as the fragment, so the flow still works and the folder's page
 * request carries the code, and A43.1 fails on "the folder's page was asked
 * for with no query"; `still-connected` takes away the window's end state,
 * and A43.1 fails waiting for "is disconnected"; `branch-at-preview` has the
 * preview make the new branch, and A43.4 fails on "nothing has been made on
 * GitHub before Connect"; `readme-first` starts an empty repository with a
 * README.md, and A43.5 fails on the first thing made; `sha1-only` has ingest
 * check GitHub's bytes against their name with SHA-1 alone, and A43.6 fails
 * on "GitHub's edit comes in".
 *
 * When the stack does not answer: each case declares inconclusiveOnCaseTimeout
 * and inconclusiveOnRequestStall, so Hosting's cut-off ends it INCONCLUSIVE.
 * Assertions are never excused.
 */

import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { join } from "node:path";
import { after } from "node:test";
import { currentTarget, precondition, scenario } from "../../lib/test.mjs";
import { cast, castSecondSuperadmin, castSuperadmin, rand4, runTag } from "../../lib/accounts.mjs";
import { createFolder, publish } from "../../lib/seed.mjs";
import { shareFolder } from "../../lib/grant.mjs";
import { closeAdmin, queryCollection, readDoc } from "../../lib/admin.mjs";
import { eventually } from "../../lib/assert.mjs";
import { egressMark, readEgress } from "../../lib/egress.mjs";
import { connectionIdOf, fakeRepository, GITHUB_FAKE_CONFIG_IN_TREE, gitBlobSha, githubFake, githubScenario, readGithubFakeConfig, scenarioRepo } from "../../lib/github-fake.mjs";
import { choosePath, CONNECT_ITEM, connectedLine, connectTitle, deliverPush, dialogOf, folderActions, folderMenu, listButton, MANAGE_ITEM, manageTitle, openList, person, UI_MS } from "../../lib/github-case.mjs";

const target = currentTarget();
after(() => (target ? closeAdmin(target) : undefined));

const SECOND = 1000;
/** The reconciler's pass: a trigger on the kick, GitHub asked as the App, the tree walked. */
const RECONCILE_MS = 180 * SECOND;
/** Each case's bound: sign-ins, seeding and page round trips, each up to a minute on a loaded stack, and A43.1's two reconciler passes. */
const CONNECT_MS = 600 * SECOND;
const OFFERED_MS = 240 * SECOND;
const CROSS_MS = 360 * SECOND;
const START_MS = 480 * SECOND;
/** A43.6: A43.5's sign-ins and seeding, and two passes, one of them on a delivered push. */
const SHA256_MS = 480 * SECOND;
/** Their sum. */
export const E2E_FILE_TIMEOUT_MS = 2640 * SECOND;

// --- what the product says, quoted from its source ------------------------------

/** app/src/components/GitHubDialog.tsx. */
const publicRefusal = (repo, name) => `${repo} is public on GitHub, and ${name} isn't public here. Make ${name} public first, or choose a private repository.`;
/** app/src/github.ts GONE: what a 404 from finish says. */
const GONE = "That connection to GitHub has run out, or was already used. Start again from the folder.";
/** functions/src/lib/github/client.ts installationToken: what every installation token asks for. */
const PERMISSIONS = { contents: "write", pull_requests: "write", statuses: "write", metadata: "read" };

// --- helpers --------------------------------------------------------------------

const caseTag = () => `${runTag(target.runId)}-${rand4()}`;

function page(title) {
  return `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>${title}</title>\n</head>\n<body>\n<h1>${title}</h1>\n<p>What a new person reads first.</p>\n</body>\n</html>\n`;
}

/**
 * Open the folder's page, and wait for the page's GET /github to have been
 * answered: the menu is final only then. The page before is left for
 * about:blank first, and the capture starts only once that navigation has
 * settled, so the GET /github it reads is the folder page's own: never one
 * the old page sent as it went, which the navigation could cut off. Answers
 * what GET /github tells the account, asked again over its session; the
 * page's own answer, read as it arrived, must be the same whenever the
 * browser kept its body.
 */
/** The slug of the App this stack made, read from its tree: GET /github names it to anyone once sync is configured (SPEC §27), and it must be this App's, not merely a string. */
function stackAppSlug(target) {
  return readGithubFakeConfig(join(target.stack.treeDir, GITHUB_FAKE_CONFIG_IN_TREE)).slug;
}

async function openFolder(u, s, folderId) {
  await u.page.goto("about:blank", { timeout: UI_MS });
  const gets = u.capture({ paths: ["/github"], method: "GET" });
  try {
    await u.goto(`/folder/${encodeURIComponent(folderId)}`, { timeout: UI_MS });
    await folderActions(u).waitFor({ state: "visible", timeout: UI_MS });
    const asked = await gets.waitFor({ method: "GET", path: "/github" }, { timeout: UI_MS });
    assert.equal(asked.status, 200, `the page's GET /github: ${asked.status}`);
    const told = (await s.http.get("/github", { expect: 200 })).json;
    if (asked.json !== null) assert.deepEqual(asked.json, told, "the page was told what the account is told");
    return told;
  } finally {
    gets.stop();
  }
}

/** A delivery as GitHub sends it: HMAC-SHA256 over the exact bytes, in X-Hub-Signature-256. */
function delivery(secret, raw, { event = "push", id = randomUUID(), signature = null } = {}) {
  return {
    "content-type": "application/json",
    "x-github-event": event,
    "x-github-delivery": id,
    "x-hub-signature-256": signature ?? `sha256=${createHmac("sha256", secret).update(raw).digest("hex")}`,
  };
}

/** Every kick a webhook made for this connection. */
const webhookKicks = (conn) => queryCollection(target, "githubKicks", [["conn", "==", conn], ["source", "==", "webhook"]]);

// --- A43.1 ----------------------------------------------------------------------

scenario("A43.1 a folder's owner connects it to GitHub through the fake round trip, is refused a public repository for a folder that isn't public, sees it connected once the reconciler marks the tree, a signed push makes one kick, and Disconnect clears every marker", { tiers: ["local"], needs: ["github-fake"], timeoutMs: CONNECT_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  const fake = githubFake(target);
  const tag = caseTag();
  const name = `Handbook ${tag}`;
  const login = `octo-${tag}`;
  const egress = egressMark(target);

  const def = githubScenario({
    login,
    repos: [
      // A page at the root and an image under the path: neither blocks docs/handbook.
      { fullName: "acme/handbook", visibility: "private", files: ["README.md", "LICENSE", "docs/handbook/logo.png"] },
      { fullName: "acme/site", visibility: "public" },
    ],
  });
  const handbook = scenarioRepo(def, "acme/handbook");
  const site = scenarioRepo(def, "acme/site");
  /** How often the functions read acme/handbook's whole tree, recursively, by the fake's log so far. */
  const treeReads = (stats) => stats.requests.filter((r) => r.as === "installation" && r.path === `/repos/acme/handbook/git/trees/${def.installations[0].repositories[0].branches.main.tree}?recursive=1`).length;
  const conn = connectionIdOf(handbook.id, "main");
  const { sid } = await fake.scenario(def);
  try {
    ctx.step("the superadmin signs in, and has a folder holding one document");
    const SA = await castSuperadmin(target, { notifications: false });
    const { u, s } = await person(ctx, SA, "superadmin");
    const F = await createFolder(s.http, { name, ownerEmail: SA.email, timeoutMs: 150 * SECOND });
    precondition(F.status === 200 && F.folderId, `create the folder: ${F.status}`);
    const doc = await publish(s.http, { body: page(`Welcome ${tag}`), filename: "index.html", title: `Welcome ${tag}`, folderId: F.folderId, name: "a43-welcome", ownerEmail: SA.email, timeoutMs: 150 * SECOND });
    precondition(doc.versionId === "v1", `publish: ${doc.status} ${JSON.stringify(doc.json)}`);

    ctx.step("GitHub's account is signed in in this browser; the folder's menu offers Connect to GitHub…");
    await fake.signIn(u, sid);
    assert.deepEqual(await openFolder(u, s, F.folderId), { available: true, web: fake.origin, app: stackAppSlug(target) }, "sync is on for the superadmin, and GitHub's address is the fake's");
    const { menu, labels } = await folderMenu(u, name, CONNECT_ITEM);
    assert.ok(labels.includes(CONNECT_ITEM), `the owner's menu offers ${CONNECT_ITEM}: ${JSON.stringify(labels)}`);
    await menu.getByRole("menuitem", { name: CONNECT_ITEM, exact: true }).click();

    ctx.step("Continue on GitHub: to the fake's sign-in, back through /github/callback, and finish exchanges the code once");
    const posts = u.capture({ paths: ["/github"] });
    // The page leaves as soon as start answers, so the browser's own trip is the evidence of where it went, not start's body.
    const trip = u.capture({ paths: ["/login/oauth/authorize"], method: "GET", responseJson: false });
    // The folder's page as the browser asks the server for it on the way back: the code rides in the fragment, which it never sends.
    const landing = u.capture({ paths: [`/folder/${F.folderId}`], method: "GET", responseJson: false });
    const dialog = dialogOf(u, connectTitle(name));
    await dialog.getByRole("button", { name: "Continue on GitHub", exact: true }).click();
    const started = await posts.waitFor({ path: "/github", op: "start" }, { timeout: UI_MS });
    assert.equal(started.status, 200, `start: ${started.status}`);
    const went = new URL((await trip.waitFor({ path: "/login/oauth/authorize" }, { timeout: UI_MS, settled: false })).url);
    trip.stop();
    assert.equal(went.origin, fake.origin, "start sends the browser to GitHub's sign-in, at the fake");
    assert.deepEqual([went.searchParams.has("client_id"), went.searchParams.has("state"), went.searchParams.has("redirect_uri")], [true, true, false], "with the App's client id and the flow's state, and no redirect_uri");
    const finished = await posts.waitFor({ path: "/github", op: "finish" }, { timeout: UI_MS });
    assert.equal(finished.status, 200, `finish: ${finished.status}`);
    landing.stop();
    const pages = landing.filter((r) => r.type === "document");
    assert.ok(pages.length >= 1, `the way back loaded the folder's page: ${JSON.stringify(landing.map((r) => [r.type, r.path]))}`);
    assert.deepEqual(pages.map((r) => new URL(r.url).search), pages.map(() => ""), "the folder's page was asked for with no query: the state and the code stayed in the fragment, which no server is sent");
    const back = new URL(u.page.url());
    assert.deepEqual([back.origin, back.pathname, back.search, back.hash], [target.origin, `/folder/${F.folderId}`, "", ""], "back on the folder's page, the code and state taken out of the address");
    await dialog.getByRole("heading", { name: "Where it syncs", exact: true }).waitFor({ timeout: UI_MS });
    await dialog.getByText(`Signed in to GitHub as @${login}.`, { exact: true }).waitFor({ timeout: UI_MS });

    ctx.step("a public repository with a folder that isn't public: the banner says so, and Next is disabled");
    const repoSelect = dialog.getByLabel("Repository", { exact: true });
    await repoSelect.selectOption(String(site.id));
    await dialog.getByRole("button", { name: "Branch: main", exact: true }).waitFor({ timeout: UI_MS });
    await choosePath(dialog, name, "docs/handbook");
    await dialog.getByRole("button", { name: "Next", exact: true }).click();
    await dialog.getByRole("heading", { name: "Who can read it", exact: true }).waitFor({ timeout: UI_MS });
    const banner = dialog.locator(".banner-error");
    await banner.waitFor({ state: "visible", timeout: UI_MS });
    assert.ok((await banner.innerText()).includes(publicRefusal("acme/site", name)), `the refusal names both: ${await banner.innerText()}`);
    assert.equal(await dialog.getByRole("button", { name: "Next", exact: true }).isDisabled(), true, "Next is disabled while a folder isn't public");

    ctx.step("back, the private repository: who can read it, then Connect");
    await dialog.getByRole("button", { name: "Back", exact: true }).click();
    await repoSelect.selectOption(String(handbook.id));
    // The branch's folders, for the list, are one read of its tree; a path's hint says they are in.
    await listButton(dialog, `Path for ${name}`).waitFor({ timeout: UI_MS });
    const readByList = await eventually(async () => treeReads(await fake.stats(sid)) || false, { timeout: UI_MS, interval: 250, message: "the window lists the branch's folders" });
    await dialog.getByRole("button", { name: "Next", exact: true }).click();
    await dialog.getByRole("heading", { name: "Who can read it", exact: true }).waitFor({ timeout: UI_MS });
    assert.equal(await dialog.locator(".banner-error").count(), 0, "no refusal for a private repository");
    await dialog.getByRole("button", { name: "Next", exact: true }).click();
    await dialog.getByRole("heading", { name: "Ready to connect", exact: true }).waitFor({ timeout: UI_MS });
    await dialog.getByText(`acme/handbook · main · docs/handbook ⇄ ${name}`, { exact: true }).waitFor({ timeout: UI_MS });
    // Confirm asks what the folder brings in, and Connect waits for that answer: the tree reads GitHub has served by now are the preview's.
    const previewed = await posts.waitFor({ path: "/github", op: "preview" }, { timeout: UI_MS });
    assert.equal(previewed.status, 200, `preview: ${previewed.status} ${JSON.stringify(previewed.json)}`);
    const readByPreview = treeReads(await fake.stats(sid));
    await dialog.getByRole("button", { name: "Connect", exact: true }).click();
    const connected = await posts.waitFor({ path: "/github", op: "connect" }, { timeout: UI_MS });
    assert.equal(connected.status, 200, `connect: ${connected.status} ${JSON.stringify(connected.json)}`);
    posts.stop();

    ctx.step("connected, once the reconciler has marked the tree");
    await dialog.getByRole("status").filter({ hasText: connectedLine(name, "acme/handbook", "main") }).waitFor({ timeout: RECONCILE_MS });
    const docRec = await readDoc(target, `docs/${doc.docId}`);
    assert.deepEqual([docRec?.sync?.root, docRec?.sync?.conn, docRec?.sync?.isRoot ?? null], [F.folderId, conn, null], "the document inside carries the marker, {root, conn}, and is no root");
    // The same pass then sends it, as one file named from its title (a44 follows sending further), and says so on the document.
    const sent = await eventually(async () => {
      const d = (await readDoc(target, `docs/${doc.docId}`))?.sync;
      return typeof d?.state === "string" ? { state: d.state, reason: d.reason ?? null, path: d.path ?? null } : false;
    }, { timeout: RECONCILE_MS, interval: 1000, message: "the document's status once the pass has sent it" });
    assert.deepEqual(sent, { state: "synced", reason: null, path: `docs/handbook/welcome-${tag}.html` }, "sent, at the file name its title seeded");
    assert.deepEqual(Object.keys((await readDoc(target, `docs/${doc.docId}`))?.sync ?? {}).sort(), ["at", "conn", "path", "root", "sent", "shape", "state", "version"], "an inside item's sync holds its marker, that it was sent, and its status with the version GitHub holds and its record's shape, and nothing of the root's (no repo, branch or isRoot)");
    const root = await readDoc(target, `folders/${F.folderId}`);
    // `arriving` is the pass's own count of files still to come in, and says nothing of what this step asserts: left out of the comparison.
    const { arriving: _arriving, ...rootSync } = root?.sync ?? {};
    assert.deepEqual(rootSync, { root: F.folderId, conn, isRoot: true, state: "connected", repo: "acme/handbook", branch: "main", path: "docs/handbook", visibility: "private" }, "the folder carries the root's status, and who reads the repository; nothing needs attention, so no count");
    const record = await readDoc(target, `githubConnections/${conn}`);
    assert.deepEqual([record?.repoId, record?.repoFullName, record?.branch, record?.state], [handbook.id, "acme/handbook", "main", "active"]);
    assert.deepEqual(await queryCollection(target, "githubLinks", [["folderId", "==", F.folderId]]), [], "the flow's link is spent");
    await dialog.getByRole("button", { name: "Done", exact: true }).click();

    ctx.step("a push signed over its exact bytes makes exactly one kick; a redelivery none; a tampered body 401; another branch none");
    const secret = fake.webhookSecret();
    const hook = ctx.http({ actor: "github", cutoffError: true, timeoutMs: 150 * SECOND });
    const push = (ref) => Buffer.from(JSON.stringify({ ref, before: "0".repeat(40), after: "1".repeat(40), repository: { id: handbook.id, full_name: "acme/handbook" }, installation: { id: handbook.installationId } }));
    const raw = push("refs/heads/main");
    const id = randomUUID();
    const first = await hook.post("/github/webhook", { body: raw, headers: delivery(secret, raw, { id }) });
    assert.equal(first.status, 202, `push: ${first.status}`);
    let kicks = await webhookKicks(conn);
    assert.deepEqual(kicks.map((k) => [k.data.type, k.data.ref]), [["push", String(handbook.id)]], "exactly one kick, for the push to the connected branch");
    const again = await hook.post("/github/webhook", { body: raw, headers: delivery(secret, raw, { id }) });
    assert.equal(again.status, 202, `redelivery: ${again.status}`);
    const tampered = Buffer.from(raw.toString("utf8").replace("refs/heads/main", "refs/heads/mainx"));
    // The signature is the original bytes', the body one byte longer.
    const forged = await hook.post("/github/webhook", { body: tampered, headers: delivery(secret, raw) });
    assert.equal(forged.status, 401, `a body that isn't the signed bytes: ${forged.status}`);
    const other = push("refs/heads/other");
    const elsewhere = await hook.post("/github/webhook", { body: other, headers: delivery(secret, other) });
    assert.equal(elsewhere.status, 202, `push to another branch: ${elsewhere.status}`);
    kicks = await webhookKicks(conn);
    assert.equal(kicks.length, 1, `still exactly one webhook kick: ${JSON.stringify(kicks.map((k) => k.data.type))}`);

    ctx.step("Disconnect, from the same menu: every marker and record goes");
    await openFolder(u, s, F.folderId);
    const manage = await folderMenu(u, name, MANAGE_ITEM);
    assert.ok(manage.labels.includes(MANAGE_ITEM) && !manage.labels.includes(CONNECT_ITEM), `a synced folder's menu reads ${MANAGE_ITEM}: ${JSON.stringify(manage.labels)}`);
    await manage.menu.getByRole("menuitem", { name: MANAGE_ITEM, exact: true }).click();
    const md = dialogOf(u, manageTitle(name));
    await md.getByRole("heading", { name: "acme/handbook · main", exact: true }).waitFor({ timeout: UI_MS });
    const ops = u.capture({ paths: ["/github"] });
    await md.getByRole("button", { name: "Disconnect…", exact: true }).click();
    await md.getByRole("group", { name: "Disconnect from acme/handbook?" }).getByRole("button", { name: "Disconnect", exact: true }).click();
    const gone = await ops.waitFor({ path: "/github", op: "disconnect" }, { timeout: UI_MS });
    assert.equal(gone.status, 200, `disconnect: ${gone.status}`);
    ops.stop();
    const cleared = await eventually(async () => {
      const [d, f, c, claims] = await Promise.all([readDoc(target, `docs/${doc.docId}`), readDoc(target, `folders/${F.folderId}`), readDoc(target, `githubConnections/${conn}`), queryCollection(target, "githubPaths", [["conn", "==", conn]])]);
      // Both still there: Disconnect deletes nothing on either side, it only takes the markers away.
      return d !== null && f !== null && d.sync === undefined && f.sync === undefined && c === null && claims.length === 0 ? { doc: d.sync ?? null, folder: f.sync ?? null } : false;
    }, { timeout: RECONCILE_MS, interval: 1000, message: "the reconciler clears both markers, the claim and the connection" });
    assert.deepEqual(cleared, { doc: null, folder: null });
    // The window, left open, says it is over, with nothing that still reads as connected.
    await md.getByRole("heading", { name: `${name} is disconnected`, exact: true }).waitFor({ timeout: UI_MS });
    await md.getByText("It no longer syncs with acme/handbook. Nothing was deleted: your documents are still here, and the files are still on GitHub.", { exact: true }).waitFor({ timeout: UI_MS });
    assert.deepEqual([await md.getByText("⇄").count(), await md.getByRole("link").count(), await md.getByRole("button", { name: /Disconnect|Add a folder/ }).count()], [0, 0, 0], "no pair, no link to GitHub and nothing left to disconnect");

    ctx.step("GitHub was asked as the product says, and nothing reached for the real one");
    const stats = await fake.stats(sid);
    ctx.ev.json("github-fake", stats);
    assert.deepEqual([stats.counts.authorized, stats.counts.exchanged, stats.counts.refusedExchanges, stats.counts.redirectUris, stats.counts.badJwts], [1, 1, 0, 0, 0], `one sign-in, its code exchanged once, no redirect_uri, every JWT good: ${JSON.stringify(stats.counts)}`);
    const tokens = stats.requests.filter((r) => r.as === "app" && r.status === 201);
    assert.ok(tokens.length >= 1, "the App asked for an installation token");
    for (const r of tokens) assert.deepEqual([r.repositoryIds.length, r.permissions], [1, PERMISSIONS], "one repository, the four permissions");
    // The public one was chosen for a moment, so its branches and folders were listed, and nothing else of it was ever asked.
    assert.deepEqual([...new Set(tokens.flatMap((r) => r.repositoryIds))].sort(), [handbook.id, site.id].sort(), "a token for each repository chosen, and no other");
    const ofSite = stats.requests.filter((r) => r.as === "installation" && (r.path.startsWith("/repos/acme/site") || r.path.startsWith(`/repositories/${site.id}`)));
    assert.deepEqual(ofSite.filter((r) => r.method !== "GET" || !/\/(branches|git\/trees)\b/.test(r.path)), [], "the repository not connected was only listed from");
    // Every request the functions made: the API as the person and as the App, and the code exchange (the browser's own sign-in is Chrome's).
    const api = stats.requests.filter((r) => r.as === "user" || r.as === "installation" || r.as === "app" || (r.as === "web" && r.method === "POST"));
    assert.ok(api.some((r) => r.as === "web" && r.path === "/login/oauth/access_token"), "the code exchange is among them");
    assert.deepEqual([...new Set(api.map((r) => r.ua))], ["bikeshed"], "every request the functions sent GitHub says User-Agent: bikeshed");
    // Once per operation, never per row or per mapping: the preview's read, then connect's.
    assert.deepEqual([readByList, readByPreview - readByList, treeReads(stats) - readByPreview], [1, 1, 1], "the list read the branch's whole tree once, recursively, the preview once more, and the one connect once more");
    const reached = readEgress(target, { since: egress }).filter((r) => /github/i.test(String(r.host ?? "")));
    assert.deepEqual(reached, [], "nothing tried to reach a real GitHub host");
  } finally {
    await fake.forget(sid).catch(() => undefined);
  }
});

// --- A43.2 ----------------------------------------------------------------------

scenario("A43.2 an account that isn't a superadmin is told sync is off and is offered no Connect to GitHub… on a folder it owns", { tiers: ["local"], needs: ["github-fake", "!github-everyone"], timeoutMs: OFFERED_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  const tag = caseTag();
  const name = `Notes ${tag}`;
  const [owner] = await cast(target, ["owner"], { notifications: false });
  const { u, s } = await person(ctx, owner, "owner");
  const F = await createFolder(s.http, { name, ownerEmail: owner.email, timeoutMs: 150 * SECOND });
  precondition(F.status === 200 && F.folderId, `create the folder: ${F.status}`);
  ctx.step("GET /github answers no for this account, and the folder's menu has no GitHub item");
  assert.deepEqual(await openFolder(u, s, F.folderId), { available: false, web: githubFake(target).origin, app: stackAppSlug(target) }, "sync is off for an account the flag does not let in, and GitHub's address is still the fake's");
  const { labels } = await folderMenu(u, name);
  assert.ok(labels.includes("Rename…"), `the menu is the owner's: ${JSON.stringify(labels)}`);
  assert.deepEqual(labels.filter((l) => /GitHub/.test(l)), [], `no GitHub item: ${JSON.stringify(labels)}`);
});

scenario("A43.2 with sync open to every folder owner, an account that isn't a superadmin is told sync is on and is offered Connect to GitHub… on a folder it owns", { tiers: ["local"], needs: ["github-fake", "github-everyone"], timeoutMs: OFFERED_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  const tag = caseTag();
  const name = `Notes ${tag}`;
  const [owner] = await cast(target, ["owner"], { notifications: false });
  const { u, s } = await person(ctx, owner, "owner");
  const F = await createFolder(s.http, { name, ownerEmail: owner.email, timeoutMs: 150 * SECOND });
  precondition(F.status === 200 && F.folderId, `create the folder: ${F.status}`);
  ctx.step("GET /github answers yes for this account, and the folder's menu offers Connect to GitHub…");
  assert.deepEqual(await openFolder(u, s, F.folderId), { available: true, web: githubFake(target).origin, app: stackAppSlug(target) }, "sync is on for every signed-in account when the flag is everyone, and GitHub's address is the fake's");
  const { labels } = await folderMenu(u, name);
  assert.ok(labels.includes("Rename…"), `the menu is the owner's: ${JSON.stringify(labels)}`);
  assert.deepEqual(labels.filter((l) => /GitHub/.test(l)), [CONNECT_ITEM], `the one GitHub item is Connect: ${JSON.stringify(labels)}`);
});

// --- A43.3 ----------------------------------------------------------------------

scenario("A43.3 a flow one account started is never finished by another: B, a superadmin too, completes GitHub's sign-in with A's link and lands on A's folder, and B's finish is refused, its code never exchanged, A's flow left as it was", { tiers: ["local"], needs: ["github-fake"], timeoutMs: CROSS_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  const fake = githubFake(target);
  const tag = caseTag();
  const name = `Shared ${tag}`;
  const def = githubScenario({ login: `other-${tag}`, repos: [{ fullName: "mallory/notes", visibility: "private" }] });
  const { sid } = await fake.scenario(def);
  try {
    ctx.step("A, the superadmin, shares a folder with B, the second superadmin");
    const A = await castSuperadmin(target, { notifications: false });
    const a = await person(ctx, A, "a");
    const B = await castSecondSuperadmin(target, { notifications: false });
    const F = await createFolder(a.s.http, { name, ownerEmail: A.email, timeoutMs: 150 * SECOND });
    precondition(F.status === 200 && F.folderId, `create the folder: ${F.status}`);
    const shared = await shareFolder(target, { owner: a.s, folder: F, account: B, role: "viewer", timeoutMs: 150 * SECOND });
    precondition(shared.status === 200, `share the folder with B: ${shared.status}`);

    ctx.step("A starts a flow, and stops at GitHub's sign-in: no GitHub account is signed in in A's browser");
    assert.deepEqual(await openFolder(a.u, a.s, F.folderId), { available: true, web: fake.origin, app: stackAppSlug(target) });
    const { menu } = await folderMenu(a.u, name);
    await menu.getByRole("menuitem", { name: CONNECT_ITEM, exact: true }).click();
    await dialogOf(a.u, connectTitle(name)).getByRole("button", { name: "Continue on GitHub", exact: true }).click();
    await a.u.page.waitForURL((url) => url.origin === fake.origin, { timeout: UI_MS });
    await a.u.page.getByRole("heading", { name: "Sign in to GitHub", exact: true }).waitFor({ timeout: UI_MS });
    const link = new URL(a.u.page.url());
    const state = link.searchParams.get("state");
    precondition(link.pathname === "/login/oauth/authorize" && state, "A's browser is at GitHub's sign-in with its flow's state");
    const before = await readDoc(target, `githubLinks/${state}`);
    precondition(before?.uid === A.uid && before?.folderId === F.folderId, "A's flow is recorded as A's");

    ctx.step("B, in another browser with a GitHub account signed in, completes GitHub's sign-in with A's link and lands on A's folder");
    const b = await person(ctx, B, "b");
    await fake.signIn(b.u, sid);
    const posts = b.u.capture({ paths: ["/github"] });
    await b.u.page.goto(link.toString(), { timeout: UI_MS });
    await b.u.page.waitForURL((url) => url.origin === target.origin && url.pathname === `/folder/${F.folderId}`, { timeout: UI_MS });
    const finish = await posts.waitFor({ path: "/github", op: "finish" }, { timeout: UI_MS });
    posts.stop();
    assert.equal(finish.status, 404, `another account's finish of this flow is refused 404, exchanging nothing: got ${finish.status}`);

    ctx.step("B's page says so, and shows no repository");
    const dialog = dialogOf(b.u, connectTitle(name));
    const banner = dialog.locator(".banner-error");
    await banner.waitFor({ state: "visible", timeout: UI_MS });
    assert.equal((await banner.innerText()).trim(), GONE);
    assert.equal(await dialog.getByLabel("Repository", { exact: true }).count(), 0, "no repository to choose");
    assert.equal(await dialog.getByText("Where it syncs", { exact: true }).count(), 0);

    ctx.step("B's code was never exchanged, and A's flow is as it was: A's, unclaimed, with nothing verified");
    const stats = await fake.stats(sid);
    ctx.ev.json("github-fake", stats);
    assert.deepEqual([stats.counts.authorized, stats.counts.exchanged, stats.counts.refusedExchanges], [1, 0, 0], `B signed in once at GitHub, and its code never reached the token endpoint: ${JSON.stringify(stats.counts)}`);
    const after = await readDoc(target, `githubLinks/${state}`);
    assert.deepEqual([after?.uid, after?.folderId, after?.claimedAt ?? null, after?.verified ?? null], [A.uid, F.folderId, null, null], "A's flow: A's, unclaimed, nothing verified");
  } finally {
    await fake.forget(sid).catch(() => undefined);
  }
});

// --- A43.4, A43.5 -----------------------------------------------------------------

/** A superadmin's folder holding one document, and the window back from GitHub's sign-in, at Where it syncs. */
async function atChoose(ctx, fake, sid, name, title) {
  const SA = await castSuperadmin(target, { notifications: false });
  const { u, s } = await person(ctx, SA, "superadmin");
  const F = await createFolder(s.http, { name, ownerEmail: SA.email, timeoutMs: 150 * SECOND });
  precondition(F.status === 200 && F.folderId, `create the folder: ${F.status}`);
  const doc = await publish(s.http, { body: page(title), filename: "index.html", title, folderId: F.folderId, name: "a43-start", ownerEmail: SA.email, timeoutMs: 150 * SECOND });
  precondition(doc.versionId === "v1", `publish: ${doc.status} ${JSON.stringify(doc.json)}`);
  await fake.signIn(u, sid);
  await openFolder(u, s, F.folderId);
  const { menu } = await folderMenu(u, name, CONNECT_ITEM);
  await menu.getByRole("menuitem", { name: CONNECT_ITEM, exact: true }).click();
  const dialog = dialogOf(u, connectTitle(name));
  await dialog.getByRole("button", { name: "Continue on GitHub", exact: true }).click();
  await dialog.getByRole("heading", { name: "Where it syncs", exact: true }).waitFor({ timeout: UI_MS });
  return { u, F, doc, dialog };
}

/** Next, Next and Connect, with the connected line at the end; `before` runs at Ready to connect, once its preview has answered. */
async function throughToConnected(dialog, name, repo, branch, before) {
  await dialog.getByRole("button", { name: "Next", exact: true }).click();
  await dialog.getByRole("heading", { name: "Who can read it", exact: true }).waitFor({ timeout: UI_MS });
  await dialog.getByRole("button", { name: "Next", exact: true }).click();
  await dialog.getByRole("heading", { name: "Ready to connect", exact: true }).waitFor({ timeout: UI_MS });
  // The step shows before its preview has answered, and Connect waits for the answer. So does `before`, or it would count what GitHub was sent while the preview is still asking.
  await dialog.getByRole("button", { name: "Connect", exact: true, disabled: false }).waitFor({ timeout: UI_MS });
  await before();
  await dialog.getByRole("button", { name: "Connect", exact: true }).click();
  await dialog.getByRole("status").filter({ hasText: connectedLine(name, repo, branch) }).waitFor({ timeout: RECONCILE_MS });
}

/** Every write the App sent GitHub in this scenario, in order, as "METHOD what". */
const writesOf = (stats) => stats.requests.filter((r) => r.as === "installation" && r.method !== "GET").map((r) => `${r.method} ${r.path.replace(/^\/repos(itories)?\/([^/]+\/[^/]+|\d+)\//, "")}`);

scenario("A43.4 with no repository to choose the window says how to give one, Check again finds it, and Connect starts a new branch and puts the folder in one the repository has, with nothing made on GitHub before", { tiers: ["local"], needs: ["github-fake"], timeoutMs: START_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  const fake = githubFake(target);
  const tag = caseTag();
  const name = `Guides ${tag}`;
  const def = githubScenario({ login: `octo-${tag}`, owner: "acme" });
  const { sid } = await fake.scenario(def);
  try {
    ctx.step("back from GitHub with nothing to choose from: a panel says so, with the way to give access");
    const { u, doc, dialog } = await atChoose(ctx, fake, sid, name, `Start ${tag}`);
    const panel = dialog.getByRole("group", { name: "Bikeshed can't see any of your repositories yet", exact: true });
    await panel.waitFor({ timeout: UI_MS });
    assert.equal(await dialog.getByLabel("Repository", { exact: true }).count(), 0, "no empty list");
    assert.equal(await dialog.getByRole("button", { name: "Next", exact: true }).isDisabled(), true);

    ctx.step("GitHub's page opens in a tab of its own, and this window stays and waits");
    const opening = u.page.context().waitForEvent("page", { timeout: UI_MS });
    await panel.getByRole("button", { name: "Choose repositories on GitHub", exact: true }).click();
    const tab = await opening;
    const installs = async () => (await fake.stats(sid)).requests.some((r) => /^\/apps\/[^/]+\/installations\/new$/.test(r.path));
    await eventually(installs, { timeout: UI_MS, interval: 250, message: "the tab is at the App's install page" });
    await tab.close();
    await dialog.getByText(/come back and press Check again/).waitFor({ timeout: UI_MS });

    ctx.step("the person gives one repository there; Check again lists it, and it is chosen, being the only one");
    const repo = fakeRepository({ fullName: "acme/manual", files: ["README.md", "docs/guides/logo.png", "src/app.js"] });
    await fake.grant(sid, def.installations[0].id, repo);
    await panel.getByRole("button", { name: "Check again", exact: true }).click();
    await listButton(dialog, "Branch").waitFor({ timeout: UI_MS });
    assert.equal(await dialog.getByLabel("Repository", { exact: true }).inputValue(), String(repo.id), "the only repository is chosen");

    ctx.step("a new branch, started from the default");
    await (await openList(dialog, "Branch")).filter({ hasText: "New branch…" }).click();
    const branch = `bikes-${tag}`;
    await dialog.getByLabel("New branch", { exact: true }).getByRole("textbox").fill(branch);
    await dialog.getByRole("button", { name: "Starts from: main", exact: true }).waitFor({ timeout: UI_MS });
    const rows = await (await openList(dialog, `Path for ${name}`)).allInnerTexts();
    assert.deepEqual(rows.map((r) => r.trim()), ["Whole repository", "docs", "docs/guides", "src", "New folder…"], "the whole repository, the folders its branch has, and a new one");
    await u.page.keyboard.press("Escape");
    await dialog.waitFor({ timeout: UI_MS });
    await choosePath(dialog, name, "docs/guides");
    await throughToConnected(dialog, name, "acme/manual", branch, async () => {
      await dialog.getByText(`Connect creates the branch ${branch} from main.`, { exact: true }).waitFor({ timeout: UI_MS });
      assert.deepEqual(writesOf(await fake.stats(sid)), [], "nothing has been made on GitHub before Connect");
    });

    ctx.step("the branch starts at the default's commit and takes the document; the default is as it was");
    const start = repo.branches.main.sha;
    const onBranch = await eventually(async () => {
      const h = await fake.history(sid, repo.id, { branch });
      return h.commits.length >= 2 ? h : false;
    }, { timeout: RECONCILE_MS, interval: 1000, message: "the pass commits the document to the new branch" });
    ctx.ev.json("history", onBranch);
    assert.equal(onBranch.commits.at(-1).sha, start, "the new branch starts at main's commit");
    assert.deepEqual((await fake.history(sid, repo.id, { branch: "main" })).commits.map((c) => c.sha), [start], "main has the commit it had, and no other");
    const synced = await eventually(async () => {
      const d = (await readDoc(target, `docs/${doc.docId}`))?.sync;
      return d?.state === "synced" ? d.path : false;
    }, { timeout: RECONCILE_MS, interval: 1000, message: "the document is synced" });
    assert.equal(synced, `docs/guides/start-${tag}.html`, "in the folder the repository had");
  } finally {
    await fake.forget(sid).catch(() => undefined);
  }
});

scenario("A43.5 a repository made for the folder: GitHub's page filled in, said when it can't be seen yet, then chosen whole, and an empty one gets its first commit on Connect", { tiers: ["local"], needs: ["github-fake"], timeoutMs: START_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  const fake = githubFake(target);
  const tag = caseTag();
  const name = `Fresh ${tag}`;
  const made = `fresh-${tag}`;
  const def = githubScenario({ login: `octo-${tag}`, repos: [{ fullName: "acme/site", visibility: "private" }], all: true });
  const { sid } = await fake.scenario(def);
  try {
    const { u, doc, dialog } = await atChoose(ctx, fake, sid, name, `First ${tag}`);
    ctx.step("Create a new one: the folder's name, and GitHub's own page filled in with it");
    await dialog.getByRole("radio", { name: "Create a new one", exact: true }).check();
    assert.equal(await dialog.getByRole("textbox", { name: "Name", exact: true }).inputValue(), made, "the name comes from the folder's");
    assert.equal(await dialog.getByRole("button", { name: "Give Bikeshed access", exact: true }).count(), 0, "the App is on all of this account's, so there is no access to give");
    const opening = u.page.context().waitForEvent("page", { timeout: UI_MS });
    await dialog.getByRole("link", { name: "Create it on GitHub", exact: true }).click();
    const tab = await opening;
    await tab.getByText(`owner: acme, name: ${made}, visibility: private`).waitFor({ timeout: UI_MS });
    await tab.close();

    ctx.step("looked for before it is there: the window says so, with its name kept");
    await dialog.getByRole("button", { name: "I've done this", exact: true }).click();
    await dialog.getByText(`Bikeshed can't see acme/${made} yet.`).waitFor({ timeout: UI_MS });

    ctx.step("there now: chosen, the whole of it, and said to be empty");
    const repo = fakeRepository({ fullName: `acme/${made}`, empty: true });
    await fake.grant(sid, def.installations[0].id, repo);
    await dialog.getByRole("button", { name: "I've done this", exact: true }).click();
    await dialog.getByText(`acme/${made} is empty, so main starts with Bikeshed's first commit when you press Connect.`, { exact: true }).waitFor({ timeout: UI_MS });
    await dialog.getByRole("button", { name: `Path for ${name}: Whole repository`, exact: true }).waitFor({ timeout: UI_MS });
    await dialog.getByText(`Everything in the repository syncs with ${name}, not just one folder of it.`, { exact: true }).waitFor({ timeout: UI_MS });
    await throughToConnected(dialog, name, `acme/${made}`, "main", async () => {
      assert.deepEqual(writesOf(await fake.stats(sid)), [], "nothing has been made on GitHub before Connect");
    });

    ctx.step("its first commit, then the document at its root; nothing comes back into the folder");
    const synced = await eventually(async () => {
      const d = (await readDoc(target, `docs/${doc.docId}`))?.sync;
      return d?.state === "synced" ? d.path : false;
    }, { timeout: RECONCILE_MS, interval: 1000, message: "the document is synced" });
    assert.equal(synced, `first-${tag}.html`, "at the repository's root");
    const stats = await fake.stats(sid);
    ctx.ev.json("github-fake", stats);
    assert.equal(writesOf(stats)[0], "PUT contents/.gitkeep", "the first thing made is the repository's first commit");
    const history = await fake.history(sid, repo.id, { branch: "main" });
    assert.equal(history.commits.at(-1).message, "Start the repository");
    const inside = await queryCollection(target, "docs", [["folderId", "==", doc.folderId ?? (await readDoc(target, `docs/${doc.docId}`)).folderId]]);
    assert.deepEqual(inside.map((d) => d.id), [doc.docId], "the folder holds its own document and no other");
  } finally {
    await fake.forget(sid).catch(() => undefined);
  }
});

scenario("A43.6 a SHA-256 repository connects, keeps its format, takes the document under its SHA-256 name, and an edit pushed on GitHub comes in as the next version and goes nowhere back", { tiers: ["local"], needs: ["github-fake"], timeoutMs: SHA256_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  const fake = githubFake(target);
  const tag = caseTag();
  const name = `Hashes ${tag}`;
  const login = `octo-${tag}`;
  const def = githubScenario({ login, repos: [{ fullName: "acme/hashes", visibility: "private", empty: true, objectFormat: "sha256" }], all: true });
  const repo = scenarioRepo(def, "acme/hashes");
  const { sid } = await fake.scenario(def);
  try {
    const { doc, dialog } = await atChoose(ctx, fake, sid, name, `Hashed ${tag}`);
    ctx.step("the only repository, empty and SHA-256, chosen whole, and connected");
    await dialog.getByText("acme/hashes is empty, so main starts with Bikeshed's first commit when you press Connect.", { exact: true }).waitFor({ timeout: UI_MS });
    await throughToConnected(dialog, name, "acme/hashes", "main", async () => {});

    ctx.step("its connection is kept as SHA-256, and the document goes under its SHA-256 name");
    const path = `hashed-${tag}.html`;
    const synced = await eventually(async () => {
      const d = (await readDoc(target, `docs/${doc.docId}`))?.sync;
      return d?.state === "synced" ? d.path : false;
    }, { timeout: RECONCILE_MS, interval: 1000, message: "the document is synced" });
    assert.equal(synced, path);
    const conn = await readDoc(target, `githubConnections/${connectionIdOf(repo.id, "main")}`);
    assert.equal(conn?.objectFormat, "sha256", "the connection says how the repository names its objects");
    const sent = await fake.history(sid, repo.id, { branch: "main" });
    ctx.ev.json("history", sent);
    assert.equal(sent.head.length, 64, "a SHA-256 commit");
    const item = await readDoc(target, `githubConnections/${connectionIdOf(repo.id, "main")}/items/${doc.docId}`);
    assert.deepEqual(item?.paths, { [path]: gitBlobSha(Buffer.from(page(`Hashed ${tag}`)), "sha256") }, "the record agrees the page by its SHA-256 name");

    ctx.step("an edit pushed on GitHub comes in as v2, synced, and nothing is sent back");
    const edited = page(`Hashed ${tag}, edited on GitHub`);
    const made = await fake.push(sid, repo.id, { files: { [path]: edited }, message: "Edit on GitHub" });
    await deliverPush(ctx, fake, { repoId: repo.id, installationId: repo.installationId, fullName: "acme/hashes", before: sent.head, after: made.commit, login });
    await eventually(async () => (await readDoc(target, `docs/${doc.docId}`))?.currentVersion === "v2", { timeout: RECONCILE_MS, interval: 1000, message: "GitHub's edit comes in" });
    const after = (await readDoc(target, `docs/${doc.docId}`)).sync;
    assert.equal(after?.state, "synced", `synced, not held: ${JSON.stringify(after)}`);
    const final = await fake.history(sid, repo.id, { branch: "main" });
    assert.equal(final.head, made.commit, "no commit of Bikeshed's after GitHub's: nothing echoed");
  } finally {
    await fake.forget(sid).catch(() => undefined);
  }
});
