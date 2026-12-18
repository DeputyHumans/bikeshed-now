// SPDX-License-Identifier: Apache-2.0
// A54 The GitHub welcome, in a real browser against the stack's fake GitHub: someone who installs the App from GitHub's own page lands on a page that says what happened, uses no code it did not ask for, and takes them to a connected folder (SPEC §27).

/**
 * Cases (all need `github-fake`: build the stack with --github-fake, and,
 * but for A54.4, --github-sync everyone, capability `github-everyone`)
 *   A54.1  signed out of Bikeshed, from GitHub's own page for the App, once
 *          for each return its install page can make: the whole return (a
 *          code, the installation, `setup_action=install`), a request to the
 *          organisation's owners (`setup_action=request` alone) and the code
 *          alone, all GitHub documents of it. Each time the callback sends
 *          the browser to the welcome with one word and nothing GitHub gave
 *          it, the page reads what happened, the address keeps nothing, no
 *          code is ever exchanged and none is on the page. The page cannot be
 *          framed, sends no referrer and is never cached, and `GET /github`
 *          names the App to a caller who is signed out
 *   A54.2  an account that isn't a superadmin, signed in, from GitHub's own
 *          page to a connected folder: Choose a repository starts a flow of
 *          the page's own, with no folder; GitHub sends it back to the
 *          welcome, which exchanges that flow's code once and offers what to
 *          sync, all filled in: the only repository, its docs folder, a new
 *          folder of the repository's name. Nothing is made before Continue;
 *          then the folder, and the connect window carries on at Who can
 *          read it, connects, and offers to share the folder only its owner
 *          can read. Two codes were handed out and one exchanged
 *   A54.3  nothing that comes in the address is shown or kept, signed in: a
 *          made-up fragment with a code, an installation and an account
 *          reads as installed and asks GitHub nothing; a callback forged with
 *          a well-formed state that names no flow reads as run out; neither
 *          sends a finish, and nothing of either stays in the address or
 *          shows on the page
 *   A54.4  while sync is open only to its testers (a stack built without
 *          --github-sync everyone): signed out, the welcome says so and
 *          offers a tester the way to sign in; signed in as an account that
 *          isn't a superadmin, it says so and offers nothing
 *
 * Negative controls (e2e/patches/controls-a54-*, each on a --github-fake
 * --github-sync everyone stack): `stateless-code` has the callback hand a
 * code that came with no state of ours on to the page, and A54.1 fails on
 * "GitHub's code goes no further than the callback"; `address-kept` has the
 * welcome take only the flow's own words out of the address, and A54.3
 * fails on "nothing that came in the address stays in it".
 *
 * When the stack does not answer: each case declares inconclusiveOnCaseTimeout
 * and inconclusiveOnRequestStall, so Hosting's cut-off ends it INCONCLUSIVE.
 * Assertions are never excused.
 */

import assert from "node:assert/strict";
import { after } from "node:test";
import { currentTarget, scenario } from "../../lib/test.mjs";
import { cast, rand4, runTag } from "../../lib/accounts.mjs";
import { closeAdmin, queryCollection } from "../../lib/admin.mjs";
import { githubFake, githubScenario, scenarioRepo } from "../../lib/github-fake.mjs";
import { RECONCILE_MS, connectTitle, connectedLine, dialogOf, person, UI_MS } from "../../lib/github-case.mjs";

const target = currentTarget();
after(() => (target ? closeAdmin(target) : undefined));

const SECOND = 1000;
/** Each case's bound: sign-ins and page round trips, each up to a minute on a loaded stack, and A54.2's reconciler pass. */
const RETURNS_MS = 360 * SECOND;
const CONNECT_MS = 600 * SECOND;
const ADDRESS_MS = 240 * SECOND;
const CLOSED_MS = 240 * SECOND;
/** Their sum. */
export const E2E_FILE_TIMEOUT_MS = 1440 * SECOND;

// --- what the product says, quoted from its source ------------------------------

/** app/src/pages/GitHubWelcome.tsx. */
const INSTALLED = "Bikeshed is installed. Nothing syncs yet.";
const REQUESTED = "Your request is with the organisation's owners";
const CHOOSE = "Choose what to sync";
const EXPIRED = "That took longer than 30 minutes";
const CLOSED = "GitHub sync isn't open to everyone yet";
const PRIVATE_SAY = "Only you can read the new folder until you share it. Who can read it on GitHub stays the same.";
/** app/src/components/GitHubDialog.tsx, once a folder only its owner can read is connected. */
const SHARE_NEXT = (name) => `Only you can read ${name} here. Share it with the people who should read and comment.`;
/** app/src/components/SharePanel.tsx. */
const shareTitle = (name) => `Share “${name}”`;
/** functions/src/lib/github/connect.ts WELCOME. */
const WELCOME = "/welcome/github";
/** firebase.json, for /welcome/**: as the consent page's. */
const WELCOME_HEADERS = { "x-frame-options": "DENY", "content-security-policy": "frame-ancestors 'none'", "referrer-policy": "no-referrer", "cache-control": "no-store" };

// --- helpers --------------------------------------------------------------------

const caseTag = () => `${runTag(target.runId)}-${rand4()}`;

/**
 * Every answer the browser had from the callback: where it sent the browser,
 * and what GitHub gave it. Kept in this process only, never as evidence: a
 * row holds GitHub's code.
 */
function watchCallback(u) {
  const seen = [];
  const on = (r) => {
    const at = new URL(r.url());
    if (at.origin !== target.origin || at.pathname !== "/github/callback") return;
    seen.push({ status: r.status(), location: r.headers().location ?? null, params: Object.fromEntries(at.searchParams) });
  };
  u.page.on("response", on);
  return { seen, stop: () => u.page.off("response", on) };
}

/** Where the browser is, as [origin, path, query, fragment]. */
const at = (u) => {
  const url = new URL(u.page.url());
  return [url.origin, url.pathname, url.search, url.hash];
};

const heading = (u, name) => u.page.getByRole("heading", { level: 1, name, exact: true }).waitFor({ timeout: UI_MS });

/** The App's slug, as the welcome reads it: from GET /github, which names it to anyone once the App is configured. */
async function appSlug(ctx) {
  const told = (await ctx.http({ actor: "visitor", cutoffError: true, timeoutMs: 150 * SECOND }).get("/github", { expect: 200 })).json;
  assert.equal(typeof told.app, "string", `GET /github names the App to a caller who is signed out: ${JSON.stringify(told)}`);
  assert.equal(told.available, false, "and tells them sync isn't available to them");
  return told.app;
}

// --- A54.1 ----------------------------------------------------------------------

scenario("A54.1 signed out, from GitHub's own page: each return its install page can make lands on a welcome that says what happened, with no code handed on or exchanged, nothing kept in the address, and the page's own headers", { tiers: ["local"], needs: ["github-fake", "github-everyone"], timeoutMs: RETURNS_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  const fake = githubFake(target);
  const tag = caseTag();
  const slug = await appSlug(ctx);
  const returns = [
    { installReturn: undefined, given: ["code", "installation_id", "setup_action"], word: "installed", reads: INSTALLED, codes: 1 },
    { installReturn: "request", given: ["setup_action"], word: "requested", reads: REQUESTED, codes: 0 },
    { installReturn: "code", given: ["code"], word: "installed", reads: INSTALLED, codes: 1 },
  ];
  const sids = [];
  try {
    const u = await ctx.users.user({ name: "visitor" });
    for (const r of returns) {
      ctx.step(`GitHub's own page, its install returning ${r.installReturn ?? "in full"}: the welcome reads "${r.reads}"`);
      const { sid } = await fake.scenario(githubScenario({ login: `octo-${r.installReturn ?? "full"}-${tag}`, repos: [{ fullName: "acme/handbook" }], installReturn: r.installReturn }));
      sids.push(sid);
      await fake.signIn(u, sid);
      const hops = watchCallback(u);
      try {
        await u.page.goto(`${fake.origin}/apps/${encodeURIComponent(slug)}/installations/new`, { waitUntil: "load", timeout: UI_MS });
        await heading(u, r.reads);
      } finally {
        hops.stop();
      }
      assert.equal(hops.seen.length, 1, `one trip through the callback: ${hops.seen.length}`);
      const [hop] = hops.seen;
      assert.deepEqual(Object.keys(hop.params).sort(), r.given, "GitHub gave the callback what this return carries, and no state");
      assert.equal(hop.status, 302);
      const went = new URL(hop.location, target.origin);
      assert.deepEqual([went.pathname, went.search, went.hash], [WELCOME, "", `#github=${r.word}`], "GitHub's code goes no further than the callback: the welcome is sent one word, and nothing GitHub gave");
      assert.deepEqual(at(u), [target.origin, WELCOME, "", ""], "and the page takes even that word out of the address");
      const text = await u.page.locator("body").innerText();
      if (hop.params.code) assert.ok(!text.includes(hop.params.code), "the code is nowhere on the page");
      if (r.word === "installed") {
        await u.page.getByRole("button", { name: "Continue with GitHub", exact: true }).waitFor({ timeout: UI_MS });
        const away = u.page.getByRole("link", { name: "Uninstall it on GitHub ↗", exact: true });
        await away.waitFor({ timeout: UI_MS });
        assert.equal(await away.getAttribute("href"), `${fake.origin}/apps/${slug}`, "the way out is the App's page on GitHub");
      } else {
        await u.page.getByRole("button", { name: "Copy a note for the owner", exact: true }).waitFor({ timeout: UI_MS });
      }
      const stats = await fake.stats(sid);
      assert.deepEqual([stats.counts.authorized, stats.counts.exchanged, stats.counts.refusedExchanges], [r.codes, 0, 0], `a code handed out ${r.codes ? "once" : "never"}, and never exchanged: ${JSON.stringify(stats.counts)}`);
    }

    ctx.step("the welcome cannot be framed, sends no referrer and is never cached");
    const page = await ctx.http({ actor: "visitor", cutoffError: true, timeoutMs: 150 * SECOND }).get(WELCOME, { expect: 200 });
    const headers = Object.fromEntries(Object.keys(WELCOME_HEADERS).map((k) => [k, page.headers.get(k)]));
    assert.deepEqual(headers, WELCOME_HEADERS);
  } finally {
    for (const sid of sids) await fake.forget(sid).catch(() => {});
  }
});

// --- A54.2 ----------------------------------------------------------------------

scenario("A54.2 signed in, from GitHub's own page to a connected folder: a flow of the welcome's own, everything filled in, nothing made before Continue, and the connect window carries on at Who can read it and offers to share", { tiers: ["local"], needs: ["github-fake", "github-everyone"], timeoutMs: CONNECT_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  const fake = githubFake(target);
  const tag = caseTag();
  const login = `octo-${tag}`;
  const def = githubScenario({ login, repos: [{ fullName: "acme/handbook", visibility: "private", files: ["README.md", "docs/logo.png"] }] });
  const handbook = scenarioRepo(def, "acme/handbook");
  const slug = await appSlug(ctx);
  const { sid } = await fake.scenario(def);
  try {
    ctx.step("an account that isn't a superadmin signs in; GitHub's account is signed in in this browser");
    const [owner] = await cast(target, ["owner"], { notifications: false });
    const { u } = await person(ctx, owner, "owner");
    await fake.signIn(u, sid);

    ctx.step("GitHub's own page: the welcome says it is installed, and who is signed in");
    await u.page.goto(`${fake.origin}/apps/${encodeURIComponent(slug)}/installations/new`, { waitUntil: "load", timeout: UI_MS });
    await heading(u, INSTALLED);
    await u.page.getByText(`Signed in as ${owner.email}.`, { exact: false }).waitFor({ timeout: UI_MS });
    assert.deepEqual(at(u), [target.origin, WELCOME, "", ""]);

    ctx.step("Choose a repository: a flow with no folder, GitHub and back, its code exchanged once");
    const posts = u.capture({ paths: ["/github", "/folder"] });
    await u.page.getByRole("button", { name: "Choose a repository", exact: true }).click();
    const started = await posts.waitFor({ path: "/github", op: "start" }, { timeout: UI_MS });
    assert.equal(started.status, 200, `start: ${started.status}`);
    assert.deepEqual(started.postJson, { op: "start" }, "the welcome's flow names no folder");
    await heading(u, CHOOSE);
    const finished = await posts.waitFor({ path: "/github", op: "finish" }, { timeout: UI_MS });
    assert.equal(finished.status, 200, `finish: ${finished.status}`);
    assert.deepEqual(at(u), [target.origin, WELCOME, "", ""], "back on the welcome, the state and the code taken out of the address");
    await u.page.getByText(`Signed in to GitHub as @${login}.`, { exact: true }).waitFor({ timeout: UI_MS });

    ctx.step("everything filled in: the only repository, its docs folder, a new folder of its name");
    assert.equal(await u.page.getByLabel("Repository", { exact: true }).inputValue(), String(handbook.id));
    await u.page.getByRole("button", { name: "Folder on GitHub: docs", exact: true }).waitFor({ timeout: UI_MS });
    assert.equal(await u.page.getByLabel("New folder's name", { exact: true }).inputValue(), "handbook");
    await u.page.getByText(PRIVATE_SAY, { exact: true }).waitFor({ timeout: UI_MS });
    assert.deepEqual(posts.filter((r) => r.path === "/folder").length, 0, "nothing has been made before Continue");

    ctx.step("Continue makes the folder, and the connect window carries on at Who can read it");
    await u.page.getByRole("button", { name: "Continue", exact: true }).click();
    const made = await posts.waitFor({ path: "/folder" }, { timeout: UI_MS });
    assert.equal(made.status, 200, `the folder: ${made.status}`);
    assert.deepEqual(made.postJson, { name: "handbook", parentId: null, space: "documents" });
    const folderId = made.json?.folderId;
    assert.equal(typeof folderId, "string");
    const dialog = dialogOf(u, connectTitle("handbook"));
    await dialog.getByRole("heading", { name: "Who can read it", exact: true }).waitFor({ timeout: UI_MS });
    assert.deepEqual(at(u), [target.origin, `/folder/${folderId}`, "", ""]);
    await dialog.getByRole("button", { name: "Next", exact: true }).click();
    await dialog.getByRole("heading", { name: "Ready to connect", exact: true }).waitFor({ timeout: UI_MS });
    await dialog.getByText("acme/handbook · main · docs ⇄ handbook", { exact: true }).waitFor({ timeout: UI_MS });
    await dialog.getByRole("button", { name: "Connect", exact: true }).click();
    const connected = await posts.waitFor({ path: "/github", op: "connect" }, { timeout: UI_MS });
    assert.equal(connected.status, 200, `connect: ${connected.status} ${JSON.stringify(connected.json)}`);
    assert.deepEqual(posts.filter((r) => r.path === "/github" && r.op === "start").length, 1, "one flow, the welcome's: the window carried it on and started none");
    posts.stop();

    ctx.step("connected, and the window offers to share the folder only its owner can read");
    await dialog.getByRole("status").filter({ hasText: connectedLine("handbook", "acme/handbook", "main") }).waitFor({ timeout: RECONCILE_MS });
    const next = dialog.locator(".github-next p");
    await next.waitFor({ timeout: UI_MS });
    assert.equal((await next.innerText()).trim(), SHARE_NEXT("handbook"));
    await dialog.getByRole("button", { name: "Share handbook", exact: true }).click();
    await dialogOf(u, shareTitle("handbook")).waitFor({ timeout: UI_MS });

    ctx.step("GitHub handed out two codes, and only the flow's own was exchanged");
    const stats = await fake.stats(sid);
    assert.deepEqual([stats.counts.authorized, stats.counts.exchanged, stats.counts.refusedExchanges, stats.counts.redirectUris], [2, 1, 0, 0], `the install's code and the flow's, the flow's exchanged once: ${JSON.stringify(stats.counts)}`);
    assert.deepEqual(await queryCollection(target, "githubLinks", [["uid", "==", owner.uid]]), [], "the flow's link is spent");
  } finally {
    await fake.forget(sid).catch(() => {});
  }
});

// --- A54.3 ----------------------------------------------------------------------

scenario("A54.3 nothing that comes in the address is shown or kept: a made-up fragment reads as installed, a forged callback as run out, and neither asks GitHub anything", { tiers: ["local"], needs: ["github-fake", "github-everyone"], timeoutMs: ADDRESS_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  const [owner] = await cast(target, ["owner"], { notifications: false });
  const { u } = await person(ctx, owner, "owner");
  const made = ["EVIL-1", "666", "acme-evil", "EVIL-2", "777"];
  const ops = u.capture({ paths: ["/github"] });
  try {
    ctx.step("a made-up fragment with a code, an installation and an account: installed, and nothing of it kept or shown");
    await u.goto(`${WELCOME}#github=installed&code=EVIL-1&installation_id=666&account=acme-evil`, { timeout: UI_MS });
    await heading(u, INSTALLED);
    assert.deepEqual(at(u), [target.origin, WELCOME, "", ""], "nothing that came in the address stays in it");
    let text = await u.page.locator("body").innerText();
    for (const bit of made) assert.ok(!text.includes(bit), `the page shows nothing from the address: ${bit}`);

    ctx.step("a callback forged with a well-formed state that names no flow: run out, and nothing of it kept or shown");
    await u.goto(`/github/callback?state=${"S".repeat(43)}&code=EVIL-2&installation_id=777&setup_action=install`, { timeout: UI_MS });
    await heading(u, EXPIRED);
    assert.deepEqual(at(u), [target.origin, WELCOME, "", ""], "nothing that came in the address stays in it");
    text = await u.page.locator("body").innerText();
    for (const bit of made) assert.ok(!text.includes(bit), `the page shows nothing from the address: ${bit}`);
    assert.deepEqual(ops.filter((r) => r.op === "finish" || r.op === "start"), [], "neither asked to finish a flow, or started one");
  } finally {
    ops.stop();
  }
});

// --- A54.4 ----------------------------------------------------------------------

scenario("A54.4 while sync is open only to its testers, the welcome says so: signed out it offers a tester the way to sign in, somebody who only asked is told where the request is and offered no uninstall, and an account it isn't open to is offered nothing", { tiers: ["local"], needs: ["github-fake", "!github-everyone"], timeoutMs: CLOSED_MS, inconclusiveOnCaseTimeout: true, inconclusiveOnRequestStall: true }, async (ctx) => {
  ctx.step("signed out: not open yet, and the way in for a tester");
  const visitor = await ctx.users.user({ name: "visitor" });
  await visitor.goto(`${WELCOME}#github=installed`, { timeout: UI_MS });
  await heading(visitor, CLOSED);
  const signIn = visitor.page.getByRole("link", { name: "Trying it already? Sign in", exact: true });
  await signIn.waitFor({ timeout: UI_MS });
  assert.equal(await signIn.getAttribute("href"), `/signup?next=${encodeURIComponent(`${WELCOME}#github=installed`)}`);
  assert.equal(await visitor.page.getByRole("button", { name: "Continue with GitHub", exact: true }).count(), 0);
  assert.equal(await visitor.page.getByRole("link", { name: "uninstall it on GitHub ↗", exact: true }).count(), 1, "an install can be undone");

  ctx.step("signed out after asking an organisation's owners: not open yet, where the request is, and nothing to uninstall");
  const requester = await ctx.users.user({ name: "requester" });
  await requester.goto(`${WELCOME}#github=requested`, { timeout: UI_MS });
  await heading(requester, CLOSED);
  await requester.page.getByText("Your request is with your organisation's owners.", { exact: false }).waitFor({ timeout: UI_MS });
  assert.equal(await requester.page.getByRole("link", { name: /uninstall/i }).count(), 0, "nothing is installed to uninstall");

  ctx.step("signed in as an account that isn't a superadmin: not open yet, and nothing to press");
  const [owner] = await cast(target, ["owner"], { notifications: false });
  const { u } = await person(ctx, owner, "owner");
  const ops = u.capture({ paths: ["/github"] });
  try {
    await u.goto(`${WELCOME}#github=installed`, { timeout: UI_MS });
    await heading(u, CLOSED);
    assert.equal(await u.page.getByRole("link", { name: /Sign in/ }).count(), 0, "no way in to offer");
    assert.deepEqual(ops.filter((r) => r.method === "POST"), [], "and nothing sent to GitHub's ops");
  } finally {
    ops.stop();
  }
});
