// SPDX-License-Identifier: Apache-2.0
// A41 A document's address can change and its id cannot: every address reaches it, the bar and every link sent out name the current one, private and retired addresses answer as an absent id, and only its owner moves it (SPEC §2, §4, §13, §17, §19, §21; ADR 0048).

/**
 * Each case with its own accounts and documents. "Moved D to X1, then X2"
 * leaves X2 the current address and X1 an old one the registry keeps, which
 * is what every case reaches the document by; the docId never changes.
 *
 *   A41.1  the owner moves a shared document twice through POST /organize; a
 *          member opening the old address, and the docId, in the browser reads
 *          the document, and the bar is replaced by the current address with
 *          the version and the `#comment=` fragment kept
 *   A41.2  a reader the owner removes: before, the old address opens the
 *          document and the bar moves; after, the old address, the current one
 *          and the docId are each "Not here", and `/d/<old>`'s shell and
 *          `/unlock`'s 404 are byte for byte an absent id's
 *   A41.3  an unlisted document at an old address: `/unlock` with `k` answers
 *          the projection naming the docId and the current address, without
 *          it (or with a wrong one) the absent id's 404; the keyed shell keeps
 *          the address it was asked at; in the browser it opens with `k` (the
 *          bar moving to the current address with `k` kept) and is "Not here"
 *          without
 *   A41.4  a retired address of a public document answers exactly like an
 *          absent id: the shell's bytes, `/unlock`, `.md`, the embed and MCP
 *          `get_document`; before it was retired each of them reached the
 *          document (the positive control)
 *   A41.5  a public document reached by an old address: the shell's og:url,
 *          canonical and `bikeshed:doc-id`; the `.md` Link canonical; the
 *          embed's Open link: each names the current address (the frame keeps
 *          the docId); the sitemap lists the current address and neither the
 *          old one nor the docId
 *   A41.6  MCP get_document and rename_document by an old address reach the
 *          document and say its current address; `bikeshed get <old>`, `get
 *          <pasted link>` and `bikeshed rename <doc> --address <new>` work
 *   A41.7  a behavioural table: every document-taking entry of
 *          scripts/lib/endpoints.mjs that resolves addresses (all but
 *          /content, /thumb and /download, ADR 0048) called by an old address
 *          answers as by the docId; /content, /thumb (POST and GET) and
 *          /download by an address are the absent id's 404; /unlock is the
 *          one documented difference (a member of a private document named
 *          by an address is told which document it is). POST /media is asked
 *          about a file the document already stores, which opens no upload
 *          session: a session's create-only precondition is one the Storage
 *          shim refuses to judge (501), so a new session cannot be measured
 *          on a shim stack
 *   A41.8a POST /address: anonymous 401; available, taken (another document's
 *          id, another's alias, its own alias without `id`), yours (its id,
 *          its alias, a retired one), reserved, invalid, each with a
 *          suggestion where one cannot be had; `{id}` alone lists the
 *          addresses; a reader is 403 and a stranger and an absent id the one
 *          empty 404; each check counts one against the day
 *   A41.8b POST /organize op address: kind optional; 409 taken (another's id,
 *          another's alias); 400 invalid, reserved, retiring the current
 *          address, the eleventh address; 403 a reader, 404 a stranger; 409 a
 *          built-in, in its own words, and a document in the Trash; idempotent
 *          by state (no second doc.addressed); back to the docId removes
 *          `address`; back to a retired address revives it
 *   A41.8c the day's budget, seeded through the admin helper: past 300 checks
 *          POST /address is 429, a move is refused 429 with nothing moved, a
 *          fork at a named address is 429 with nothing made; `{id}` alone is
 *          still answered
 *   A41.9  in the browser, the Rename dialog from the viewer's title: the live
 *          status says Taken for a taken address and Available for a free one,
 *          Save moves the bar, and an old address is retired from the list
 *   A41.10 POST /fork with `address`: the fork is born at that id; the same
 *          address again, another document's alias, an invalid and a reserved
 *          one are refused (409, 409, 400, 400) and nothing is made
 *
 * Every case runs on a local stack only (`tiers: ["local"]`): A41.8 writes
 * the account's day and A41.8b files a document in a platform folder through
 * the Admin SDK, and the browser cases read what a stack's own pages did.
 * A fork made with `address` goes through a bare POST /fork, because
 * lib/seed.mjs fork() sends no address; its answer is ledgered at once.
 *
 * When the stack does not answer: every case declares inconclusiveOnCaseTimeout
 * and inconclusiveOnRequestStall, and every client is made with `cutoffError`,
 * so Hosting's cut-off 504, or a wait that ran out while a page or a request of
 * the case saw the stack stall, ends the case INCONCLUSIVE. Assertions never do.
 *
 * Negative controls: each browser assertion is a comparison with a value the
 * product could get wrong (the old address left in the bar, the fragment
 * dropped, the document opened for a removed reader); each HTTP oracle names
 * the current address or the absent id's bytes, which a stack without
 * addresses (55ea1b96) cannot produce. The report of the round says which
 * were run red.
 */

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { after } from "node:test";
import { answered, currentTarget, precondition, scenario, untilLanded } from "../../lib/test.mjs";
import { cast, rand4, runTag } from "../../lib/accounts.mjs";
import { mintToken, openSession } from "../../lib/session.mjs";
import { absentDocId, docIdFor, ledgerDoc, publish } from "../../lib/seed.mjs";
import { setVisibility, share, unshare } from "../../lib/grant.mjs";
import { adminFor, closeAdmin, queryCollection, readCollection, readDoc, writeUser } from "../../lib/admin.mjs";
import { eventually, sameBytes, sameHeadersExceptDate } from "../../lib/assert.mjs";
import { cliHome, runCli } from "../../lib/cli.mjs";
import { anchorIn } from "../../lib/web.mjs";
import { postThumb } from "../../lib/thumbs.mjs";

const target = currentTarget();
after(() => (target ? closeAdmin(target) : undefined));

const SECOND = 1000;
/** Each case's bound: a dozen seeding calls and a few page round trips, each up to a minute on a loaded stack. */
const CASE_TIMEOUT_MS = 480 * SECOND;
/** The file's budget: every case at its bound, one after another. */
export const E2E_FILE_TIMEOUT_MS = 12 * CASE_TIMEOUT_MS;
/** A wait on what a page shows: past Hosting's 60 s cut-off. */
const UI_MS = 90 * SECOND;
/** A request of the case's own, past Hosting's cut-off so a stalled one ends in its 504. */
const HTTP_MS = 150 * SECOND;

const LOCAL = {
  tiers: ["local"],
  timeoutMs: CASE_TIMEOUT_MS,
  inconclusiveOnCaseTimeout: true,
  inconclusiveOnRequestStall: true,
};

// --- what the product says, quoted from its source ------------------------------

/** app/src/components/NotHere.tsx: an absent document and one you may not read look the same (SPEC §1.4b). */
const NOT_HERE = "Not here";
/** functions/src/lib/address.ts TAKEN, the same whoever holds the name. */
const TAKEN = "taken";
/** functions/src/lib/address.ts BAD_ADDRESS. */
const BAD_ADDRESS = "an address may use lowercase letters, digits and hyphens between them, up to 60 characters";
/** functions/src/lib/address.ts RESERVED_ADDRESS. */
const RESERVED_ADDRESS = "that address is reserved for the deployment's own pages";
/** functions/src/lib/address.ts OWNER_ONLY. */
const OWNER_ONLY = "only its owner can change a document's address";
/** functions/src/lib/address.ts BUILT_IN_ADDRESS. */
const BUILT_IN_ADDRESS = "a built-in keeps its catalogue address";
/** functions/src/lib/address.ts MAX_ADDRESSES and TOO_MANY_ADDRESSES. */
const MAX_ADDRESSES = 10;
const TOO_MANY_ADDRESSES = `a document may have ${MAX_ADDRESSES} addresses besides its id; move it back to one it has had`;
/** functions/src/lib/address.ts ADDRESS_CHECKS_PER_DAY and ADDRESS_BUDGET_SPENT. */
const CHECKS_PER_DAY = 300;
const BUDGET_SPENT = `you have checked ${CHECKS_PER_DAY} addresses today; try again tomorrow`;
/** functions/src/reserved-addresses.json shortcuts: the /docs redirect's target. */
const RESERVED = "docs";
/** The Rename dialog's words: app/src/address.ts addressWords. */
const WORD_AVAILABLE = "Available";
const WORD_TAKEN = "Taken";
/** app/src/components/RenameDialog.tsx, the old addresses' heading and a retired one's mark. */
const OLD_ADDRESSES = "Old addresses keep reaching it";
const RETIRED = "Retired";
/** SPEC §17 "Caching". */
const PUBLIC_300 = "public, max-age=300";
const NO_STORE = "private, no-store";

// --- helpers --------------------------------------------------------------------

const caseTag = () => `${runTag(target.runId)}-${rand4()}`;
/** A fresh address: shaped as an id is, unique to this run, and held by nothing yet. */
const fresh = (name) => docIdFor(target, name);
const today = () => new Date().toISOString().slice(0, 10);

/** One session per role, by role, with comment mail off. POST /session is idempotent, so one the stack did not answer is sent again. */
async function sessions(ctx, roles) {
  const accounts = await cast(target, roles, { notifications: false });
  const out = {};
  for (const a of accounts) {
    out[a.role] = (await untilLanded(ctx, `POST /session (${a.role})`, () => openSession(target, a, { timeoutMs: HTTP_MS, cutoffError: true }), null)).out;
  }
  return out;
}

function htmlDoc(title, marker) {
  return `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<title>${title}</title>\n</head>\n<body>\n<h1>${title}</h1>\n<p id="a41-p">A shed for bicycles, painted ${marker}, and the quick brown fox beside it.</p>\n<p id="a41-q">Every address it has had still reaches it.</p>\n</body>\n</html>\n`;
}

/** Publish one innocuous HTML page as `owner` → {docId, title, html, marker}. */
async function publishPage(owner, name) {
  const tag = caseTag();
  const title = `A41 ${name} ${tag}`;
  const marker = `marker-${rand4()}`;
  const html = htmlDoc(title, marker);
  const up = await publish(owner.http, { body: html, filename: "index.html", title, name: `a41-${name}`, ownerEmail: owner.account.email, timeoutMs: HTTP_MS });
  precondition(up.status === 200 && up.versionId === "v1" && up.docId, `publish ${name}: ${up.status} ${JSON.stringify(up.json)}`);
  return { docId: up.docId, title, html, marker };
}

/** POST /organize {op: "address"} as `s`, any answer. */
const moveRaw = (s, id, address, { kind = "doc" } = {}) => s.http.postJson("/organize", { ...(kind ? { kind } : {}), op: "address", id, address }, { timeoutMs: HTTP_MS });
const retireRaw = (s, id, retire) => s.http.postJson("/organize", { kind: "doc", op: "address", id, retire }, { timeoutMs: HTTP_MS });

/** A move that must succeed → its {address, aliases}. */
async function move(s, id, address, what = `move ${id} to ${address}`) {
  const r = answered(await moveRaw(s, id, address), what);
  precondition(r.status === 200 && r.json?.address === address, `${what}: ${r.status} ${JSON.stringify(r.json)}`);
  return r.json;
}

/** Moved D to `first`, then to `now`: `first` is an old address, `now` the current one. */
async function movedTwice(owner, docId, first, now) {
  await move(owner, docId, first);
  const state = await move(owner, docId, now);
  precondition(state.aliases.some((a) => a.address === first && a.retired === false), `after two moves ${first} is an old address of ${docId}: ${JSON.stringify(state)}`);
  return state;
}

/** A signed-in browser user, landing on `next`. */
async function browserUser(ctx, name, s, next = "/") {
  const u = await ctx.users.user({ name });
  await u.signInUi(s.account.email, s.account.password, { next, timeout: UI_MS });
  return u;
}

/** The page's main heading and whether a document frame is drawn, once one of the two answers. */
async function notHereOrFrame(u, what) {
  return eventually(async () => {
    const h1 = (await u.page.locator("main h1").first().innerText({ timeout: 2_000 }).catch(() => "")).trim();
    const frame = await u.page.locator("iframe.doc-frame").count();
    if (h1 !== NOT_HERE && frame === 0) return false;
    return { h1, frame };
  }, { timeout: UI_MS, message: what });
}

/** The document frame's text, once it holds `marker`. */
async function frameShows(u, marker, what) {
  return eventually(async () => {
    const f = await u.frame().catch(() => null);
    const text = f ? await f.evaluate(() => document.body?.textContent ?? "").catch(() => "") : "";
    return text.includes(marker) ? text : false;
  }, { timeout: UI_MS, message: what });
}

/** `<meta property|name="…" content="…">` from a shell page, or null. */
function meta(html, attr, name) {
  const re = new RegExp(`<meta\\s+${attr}="${name.replace(/[.:]/g, "\\$&")}"\\s+content="([^"]*)"`, "i");
  const m = re.exec(html);
  return m ? m[1].replace(/&amp;/g, "&") : null;
}

function canonicalOf(html) {
  const m = /<link\s+rel="canonical"\s+href="([^"]*)"/i.exec(html);
  return m ? m[1].replace(/&amp;/g, "&") : null;
}

/** The `rel="canonical"` target of a Link header, or null. */
function linkCanonical(header) {
  const m = /<([^>]+)>;\s*rel="canonical"/.exec(String(header ?? ""));
  return m ? m[1] : null;
}

/** `r` is the absent id's answer: same status, same headers but Date, same bytes. */
function assertSameAsAbsent(r, absent, label) {
  assert.equal(r.status, absent.status, `${label}: status ${r.status}, the absent id's ${absent.status}`);
  const h = sameHeadersExceptDate(r, absent);
  assert.ok(h.equal, `${label}: headers differ from an absent id's: ${JSON.stringify(h.diff)}`);
  const b = sameBytes(r.buffer, absent.buffer);
  assert.ok(b.equal, `${label}: bytes differ from an absent id's: ${JSON.stringify(b)}`);
}

/** An initialized MCP client on a fresh personal token of `s`'s account. */
async function agentOf(ctx, s, actor) {
  const { token } = await mintToken(s, { name: `e2e a41 ${actor}`, channel: "mcp" });
  const mcp = ctx.mcp({ token, actor: `${actor}-mcp`, cutoffError: true });
  await mcp.initialize();
  return mcp;
}

/** The registry's record of `address`, through the Admin SDK. */
const entryOf = (address) => readDoc(target, `addresses/${address}`);
/** The account's day of address checks. */
const checksOf = async (uid) => (await readDoc(target, `users/${uid}`))?.addressChecks ?? null;
/** The document's doc.addressed events, oldest first. */
async function addressedEvents(docId) {
  const all = await readCollection(target, `docs/${docId}/events`);
  return all.map((e) => e.data).filter((e) => e.type === "doc.addressed").sort((a, b) => (a.at?.toMillis?.() ?? 0) - (b.at?.toMillis?.() ?? 0));
}

const noPageErrors = (users) => {
  for (const u of users) assert.deepEqual(u.log.errors.map((e) => e.message), [], `${u.name}: uncaught page errors`);
};

// --- A41.1 ----------------------------------------------------------------------

scenario("A41.1 the owner moves a shared document twice; a member at the old address and at the docId reads it, the bar replaced by the current address with the version and the #comment= fragment kept", {
  ...LOCAL,
  effects: ["email:POST /access"],
}, async (ctx) => {
  const { owner: O, member: M } = await sessions(ctx, ["owner", "member"]);
  const D = await publishPage(O, "member");
  await share(target, { owner: O, doc: D.docId, account: M.account, role: "viewer", timeoutMs: HTTP_MS });
  const X1 = fresh("a41-1-was");
  const X2 = fresh("a41-1-now");

  ctx.step("the owner moves it to X1, then to X2, through POST /organize");
  const first = await move(O, D.docId, X1);
  assert.deepEqual(first, { address: X1, aliases: [] }, "after the first move: X1 is current, and it has no other address yet");
  const second = await move(O, D.docId, X2);
  assert.deepEqual(second, { address: X2, aliases: [{ address: X1, retired: false }] }, "after the second: X2 is current, X1 kept and not retired");
  assert.deepEqual(
    { address: (await readDoc(target, `docs/${D.docId}`))?.address, x1: (await entryOf(X1))?.docId, x2: (await entryOf(X2))?.docId },
    { address: X2, x1: D.docId, x2: D.docId },
    "docs/{D}.address is X2, and the registry holds X1 and X2 for D (the current one included)",
  );

  ctx.step("a thread on v1, to link to");
  const om = await agentOf(ctx, O, "owner");
  const thread = await om.call("add_comment", { id: D.docId, exact: "quick brown fox", body: "Which fox is this?" });
  precondition(!thread.isError && typeof thread.json?.threadId === "string", `add_comment: ${thread.text}`);
  const T = thread.json.threadId;
  assert.ok(String(thread.json.threadUrl ?? "").endsWith(`/d/${X2}/v1#comment=${T}`), `add_comment's threadUrl names the current address: ${thread.json.threadUrl}`);

  const m = await browserUser(ctx, "member", M, "/");
  for (const [label, from] of [["the old address", X1], ["the docId", D.docId]]) {
    ctx.step(`the member opens ${label}, /d/${from}/v1#comment=<thread>`);
    await m.goto(`/d/${from}/v1#comment=${T}`);
    await m.page.waitForURL((u) => u.pathname === `/d/${X2}/v1`, { timeout: UI_MS });
    await frameShows(m, D.marker, `the document, opened at ${label}`);
    const at = new URL(m.page.url());
    assert.deepEqual({ path: at.pathname, hash: at.hash }, { path: `/d/${X2}/v1`, hash: `#comment=${T}` }, `opened at ${label}, the bar names the current address, the version and the thread`);
  }

  ctx.step("the current address itself stays as it is");
  await m.goto(`/d/${X2}#comment=${T}`);
  await frameShows(m, D.marker, "the document, opened at its current address");
  const now = new URL(m.page.url());
  assert.deepEqual({ path: now.pathname, hash: now.hash }, { path: `/d/${X2}`, hash: `#comment=${T}` }, "at its current address the bar is unchanged");
  noPageErrors([m]);
});

// --- A41.2 ----------------------------------------------------------------------

scenario("A41.2 a reader the owner removes: before, the old address opens the document and the bar moves; after, the old address, the current one and the docId are Not here, and /d/<old>'s shell and /unlock's 404 are byte for byte an absent id's", {
  ...LOCAL,
  effects: ["email:POST /access"],
}, async (ctx) => {
  const { owner: O, reader: R } = await sessions(ctx, ["owner", "reader"]);
  const anon = ctx.http({ actor: "anon", cutoffError: true });
  const D = await publishPage(O, "removed");
  const absent = absentDocId(target, "a41-2-absent");
  await share(target, { owner: O, doc: D.docId, account: R.account, role: "viewer", timeoutMs: HTTP_MS });
  const X1 = fresh("a41-2-was");
  const X2 = fresh("a41-2-now");
  await movedTwice(O, D.docId, X1, X2);

  ctx.step("before the removal, the reader at the old address reads it and the bar moves (the positive control)");
  const r = await browserUser(ctx, "reader", R, "/");
  await r.goto(`/d/${X1}`);
  await r.page.waitForURL((u) => u.pathname === `/d/${X2}`, { timeout: UI_MS });
  await frameShows(r, D.marker, "the shared reader reads it at the old address");
  const asMember = answered(await R.http.postJson("/unlock", { docId: X1 }, { timeoutMs: HTTP_MS }), "POST /unlock by X1 as a member");
  assert.deepEqual({ status: asMember.status, json: asMember.json }, { status: 200, json: { docId: D.docId, address: X2 } }, "a member of a private document named by an address is told which document it is, and nothing else");

  ctx.step("the owner removes the reader");
  await unshare(target, { owner: O, doc: D.docId, account: R.account, timeoutMs: HTTP_MS });

  for (const [label, at] of [["the old address", X1], ["the current address", X2], ["the docId", D.docId]]) {
    ctx.step(`the removed reader opens ${label}`);
    await r.goto(`/d/${at}`);
    const seen = await notHereOrFrame(r, `${label} answers the removed reader`);
    assert.deepEqual(seen, { h1: NOT_HERE, frame: 0 }, `${label}: the removed reader still opened the document`);
  }

  ctx.step("/d/<old> and /unlock by the old address are an absent id's, anonymously and to the removed reader");
  const shellAbsent = await anon.get(`/d/${absent}`);
  assertSameAsAbsent(await anon.get(`/d/${X1}`), shellAbsent, "/d/<old>, anonymous");
  assertSameAsAbsent(await R.http.get(`/d/${X1}`), shellAbsent, "/d/<old>, the removed reader's cookie");
  assert.equal(shellAbsent.headers.get("cache-control"), NO_STORE, "the generic shell is uncacheable");
  const unlockAbsent = await R.http.postJson("/unlock", { docId: absent }, { timeoutMs: HTTP_MS });
  assert.equal(unlockAbsent.status, 404);
  assertSameAsAbsent(await R.http.postJson("/unlock", { docId: X1 }, { timeoutMs: HTTP_MS }), unlockAbsent, "POST /unlock by X1, the removed reader");
  assertSameAsAbsent(await anon.postJson("/unlock", { docId: X1 }, { timeoutMs: HTTP_MS }), unlockAbsent, "POST /unlock by X1, anonymous");
  noPageErrors([r]);
});

// --- A41.3 ----------------------------------------------------------------------

scenario("A41.3 an unlisted document at an old address opens with k and is the absent id's 404 without it, through /unlock and in the browser; the keyed shell keeps the address it was asked at", LOCAL, async (ctx) => {
  const { owner: O } = await sessions(ctx, ["owner"]);
  const anon = ctx.http({ actor: "anon", cutoffError: true });
  const D = await publishPage(O, "unlisted");
  const absent = absentDocId(target, "a41-3-absent");
  const X1 = fresh("a41-3-was");
  const X2 = fresh("a41-3-now");
  await movedTwice(O, D.docId, X1, X2);
  const vis = await setVisibility(target, { owner: O, doc: D.docId, visibility: "unlisted", timeoutMs: HTTP_MS });
  const k = vis.linkToken;
  precondition(typeof k === "string" && k.length >= 22, `unlisted: ${JSON.stringify(vis.json)}`);

  ctx.step("POST /unlock: with k by the old address, the projection; without it or with a wrong one, the absent id's 404");
  const ok = answered(await anon.postJson("/unlock", { docId: X1, k }, { timeoutMs: HTTP_MS }), "POST /unlock by X1 with k");
  assert.equal(ok.status, 200, "unlock by the old address with its key");
  assert.deepEqual({ docId: ok.json?.docId, address: ok.json?.address, visibility: ok.json?.visibility }, { docId: D.docId, address: X2, visibility: "unlisted" }, "the projection names the docId and the current address");
  const unlockAbsent = await anon.postJson("/unlock", { docId: absent }, { timeoutMs: HTTP_MS });
  assert.equal(unlockAbsent.status, 404);
  assertSameAsAbsent(await anon.postJson("/unlock", { docId: X1 }, { timeoutMs: HTTP_MS }), unlockAbsent, "unlock by X1 without k");
  assertSameAsAbsent(await anon.postJson("/unlock", { docId: X1, k: `${k.slice(0, -2)}xx` }, { timeoutMs: HTTP_MS }), unlockAbsent, "unlock by X1 with a wrong k");

  ctx.step("the shell: without k the absent id's bytes; with k the document's head, naming the address it was asked at");
  const shellAbsent = await anon.get(`/d/${absent}`);
  assertSameAsAbsent(await anon.get(`/d/${X1}`), shellAbsent, "/d/<old> without k");
  const keyed = await anon.get(`/d/${X1}`, { query: { k } });
  assert.equal(keyed.status, 200);
  assert.equal(keyed.headers.get("x-robots-tag"), "noindex", "a keyed page is noindex");
  const ogUrl = meta(keyed.text, "property", "og:url");
  assert.ok(ogUrl && ogUrl.endsWith(`/d/${X1}?k=${encodeURIComponent(k)}`), `a keyed page keeps the address it was asked at: og:url ${ogUrl}`);
  assert.equal(canonicalOf(keyed.text), null, "a noindex page names no canonical");
  assert.equal(meta(keyed.text, "name", "bikeshed:doc-id"), D.docId, "the page gives the app the docId");

  ctx.step("in the browser, signed out: with k it opens, the bar at the current address with k kept; without k it is Not here");
  const v = await ctx.users.user({ name: "visitor" });
  await v.goto(`/d/${X1}?k=${encodeURIComponent(k)}`);
  await v.page.waitForURL((u) => u.pathname === `/d/${X2}`, { timeout: UI_MS });
  await frameShows(v, D.marker, "the unlisted document, opened with its key at the old address");
  assert.equal(new URL(v.page.url()).searchParams.get("k"), k, "the key stays in the bar");
  await v.goto(`/d/${X1}`);
  const seen = await notHereOrFrame(v, "the old address without its key");
  assert.deepEqual(seen, { h1: NOT_HERE, frame: 0 }, "without its key, the unlisted document opened at the old address");
  noPageErrors([v]);
});

// --- A41.4 ----------------------------------------------------------------------

scenario("A41.4 a retired address of a public document answers exactly like an absent id: the shell's bytes, /unlock, .md, the embed and MCP get_document; before it was retired each reached the document", LOCAL, async (ctx) => {
  const { owner: O } = await sessions(ctx, ["owner"]);
  const anon = ctx.http({ actor: "anon", cutoffError: true });
  const om = await agentOf(ctx, O, "owner");
  const D = await publishPage(O, "retired");
  const absent = absentDocId(target, "a41-4-absent");
  const X1 = fresh("a41-4-was");
  const X2 = fresh("a41-4-now");
  await movedTwice(O, D.docId, X1, X2);
  await setVisibility(target, { owner: O, doc: D.docId, visibility: "public", timeoutMs: HTTP_MS });

  /** What each surface answers for `id`. */
  const surfaces = async (id) => ({
    shell: await anon.get(`/d/${id}`),
    unlock: await anon.postJson("/unlock", { docId: id }, { timeoutMs: HTTP_MS }),
    unlockOwner: await O.http.postJson("/unlock", { docId: id }, { timeoutMs: HTTP_MS }),
    md: await anon.get(`/d/${id}.md`),
    embed: await anon.get(`/embed/${id}`),
    mcp: await om.call("get_document", { id }),
  });

  ctx.step("before it is retired, the old address reaches the public document on every surface (the positive control)");
  const before = await surfaces(X1);
  assert.equal(before.shell.headers.get("cache-control"), PUBLIC_300, "the shell by the old address is the document's");
  assert.equal(before.unlock.status, 200, "/unlock by the old address");
  assert.equal(before.md.status, 200, ".md by the old address");
  assert.equal(before.embed.status, 200, "the embed by the old address");
  assert.ok(!before.mcp.isError && before.mcp.json?.address === X2, `get_document by the old address: ${before.mcp.text.slice(0, 200)}`);

  ctx.step("the owner retires X1");
  const retired = answered(await retireRaw(O, D.docId, X1), "retire X1");
  assert.deepEqual({ status: retired.status, json: retired.json }, { status: 200, json: { address: X2, aliases: [{ address: X1, retired: true }] } }, "retiring answers the addresses, X1 retired");
  const entry = await entryOf(X1);
  assert.ok(entry?.docId === D.docId && entry.retired, `the registry keeps X1 for D, retired: ${JSON.stringify(entry)}`);

  ctx.step("now every surface answers X1 as it answers an absent id");
  const was = await surfaces(X1);
  const none = await surfaces(absent);
  assertSameAsAbsent(was.shell, none.shell, "the shell of a retired address");
  assertSameAsAbsent(was.unlock, none.unlock, "/unlock by a retired address, anonymous");
  assertSameAsAbsent(was.unlockOwner, none.unlockOwner, "/unlock by a retired address, its owner");
  assertSameAsAbsent(was.md, none.md, ".md of a retired address");
  // The embed's refusal names what was asked, for a document and for nothing alike (discovery.ts serveEmbed).
  assert.deepEqual([was.embed.status, none.embed.status], [404, 404], "the embed of a retired address is refused as an absent id's");
  assert.equal(was.embed.text.split(X1).join("<asked>"), none.embed.text.split(absent).join("<asked>"), "the embed's refusal reads the same for a retired address and an absent id");
  assert.ok(was.mcp.isError && none.mcp.isError, "get_document refuses both");
  assert.equal(was.mcp.text.split(X1).join("<id>"), none.mcp.text.split(absent).join("<id>"), "get_document says the same of a retired address and an absent id");

  ctx.step("the current address and the docId still reach it");
  assert.equal((await anon.get(`/d/${X2}`)).headers.get("cache-control"), PUBLIC_300);
  assert.equal((await anon.postJson("/unlock", { docId: D.docId }, { timeoutMs: HTTP_MS })).status, 200);
});

// --- A41.5 ----------------------------------------------------------------------

scenario("A41.5 a public document reached by an old address names its current address: the shell's og:url, canonical and bikeshed:doc-id, the .md Link canonical, the embed's Open link; the sitemap lists only the current address", LOCAL, async (ctx) => {
  const { owner: O } = await sessions(ctx, ["owner"]);
  const anon = ctx.http({ actor: "anon", cutoffError: true });
  const D = await publishPage(O, "public");
  const X1 = fresh("a41-5-was");
  const X2 = fresh("a41-5-now");
  await movedTwice(O, D.docId, X1, X2);
  await setVisibility(target, { owner: O, doc: D.docId, visibility: "public", timeoutMs: HTTP_MS });

  // The origin the shell names is the function's configured public origin: read it from the current address's own page.
  const own = await anon.get(`/d/${X2}`);
  const ogOwn = meta(own.text, "property", "og:url");
  precondition(ogOwn && ogOwn.endsWith(`/d/${X2}`), `og:url of /d/<current>: ${ogOwn}`);
  const origin = ogOwn.slice(0, -`/d/${X2}`.length);
  const current = `${origin}/d/${X2}`;

  for (const [label, at] of [["the old address", X1], ["the docId", D.docId], ["the current address", X2]]) {
    ctx.step(`the shell at ${label}`);
    const r = await anon.get(`/d/${at}`);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("cache-control"), PUBLIC_300, `${label}: the document's shell`);
    assert.deepEqual(
      { ogUrl: meta(r.text, "property", "og:url"), canonical: canonicalOf(r.text), docId: meta(r.text, "name", "bikeshed:doc-id") },
      { ogUrl: current, canonical: current, docId: D.docId },
      `${label}: og:url and canonical name the current address, the doc-id meta the docId`,
    );
  }

  ctx.step("the .md by the old address: its Link canonical is the current address");
  const md = await anon.get(`/d/${X1}.md`);
  assert.equal(md.status, 200);
  assert.equal(linkCanonical(md.headers.get("link")), current, `the Markdown reading's canonical: ${md.headers.get("link")}`);

  ctx.step("the embed by the old address: Open names the current address, the frame keeps the docId");
  const em = await anon.get(`/embed/${X1}`);
  assert.equal(em.status, 200);
  const open = /<a id="embed-open" href="([^"]*)"/.exec(em.text)?.[1] ?? null;
  assert.equal(open, `/d/${X2}`, "the embed's Open link");
  const frameSrc = /<iframe[^>]*\ssrc="([^"]*)"/.exec(em.text)?.[1] ?? "";
  assert.ok(frameSrc.includes(`/content/${D.docId}/`), `the embed's frame keeps the docId: ${frameSrc}`);

  ctx.step("the sitemap lists the current address and neither the old one nor the docId");
  const map = await anon.get("/sitemap.xml");
  assert.equal(map.status, 200);
  const locs = [...map.text.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual(
    { current: locs.includes(current), old: locs.includes(`${origin}/d/${X1}`), id: locs.includes(`${origin}/d/${D.docId}`) },
    { current: true, old: false, id: false },
    "the sitemap names the document once, at its current address",
  );
});

// --- A41.6 ----------------------------------------------------------------------

scenario("A41.6 MCP get_document and rename_document by an old address reach the document and say its current address; bikeshed get <old>, get <pasted link> and bikeshed rename <doc> --address <new> work", LOCAL, async (ctx) => {
  const { owner: O } = await sessions(ctx, ["owner"]);
  const om = await agentOf(ctx, O, "owner");
  const D = await publishPage(O, "agents");
  const X1 = fresh("a41-6-was");
  const X2 = fresh("a41-6-now");
  const X3 = fresh("a41-6-mcp");
  const X4 = fresh("a41-6-cli");
  await movedTwice(O, D.docId, X1, X2);

  ctx.step("get_document by the old address");
  const got = await om.call("get_document", { id: X1 });
  assert.ok(!got.isError, `get_document by X1: ${got.text.slice(0, 200)}`);
  assert.deepEqual({ id: got.json?.id, address: got.json?.address, url: String(got.json?.url ?? "").endsWith(`/d/${X2}`) }, { id: D.docId, address: X2, url: true }, "get_document keeps the id and gives the current address");
  assert.ok(String(got.json?.markdown ?? got.json?.source ?? "").includes(D.marker), "get_document read the document");

  ctx.step("rename_document by the old address: a title, then an address");
  const title = `A41.6 Renamed ${caseTag()}`;
  const t = await om.call("rename_document", { id: X1, title });
  assert.ok(!t.isError, `rename_document title by X1: ${t.text}`);
  assert.deepEqual({ id: t.json?.id, title: t.json?.title, address: t.json?.address }, { id: D.docId, title, address: X2 }, "renamed by the old address, the title changed and the address did not");
  const a = await om.call("rename_document", { id: X1, address: X3 });
  assert.ok(!a.isError, `rename_document address by X1: ${a.text}`);
  assert.deepEqual(
    { id: a.json?.id, address: a.json?.address, aliases: (a.json?.aliases ?? []).map((x) => x.address).sort(), url: String(a.json?.url ?? "").endsWith(`/d/${X3}`) },
    { id: D.docId, address: X3, aliases: [X1, X2].sort(), url: true },
    "moved by the old address, the result names the new address and both old ones",
  );
  assert.equal((await readDoc(target, `docs/${D.docId}`))?.title, title, "the record holds the new title");

  ctx.step("the command line: get by the old address and by a pasted link, rename --address");
  const { token } = await mintToken(O, { name: "e2e a41 cli", channel: "cli" });
  const home = cliHome(target);
  const g = answered(await runCli(target, ["get", X1, "--json"], { token, home }), "bikeshed get <old>");
  assert.equal(g.code, 0, g.stderr);
  assert.deepEqual({ id: g.json?.id, address: g.json?.address }, { id: D.docId, address: X3 }, "bikeshed get by an old address");
  const pasted = `${String(a.json?.url ?? "").slice(0, -`/d/${X3}`.length)}/d/${X2}`;
  const gl = answered(await runCli(target, ["get", pasted, "--json"], { token, home }), "bikeshed get <link>");
  assert.equal(gl.code, 0, gl.stderr);
  assert.equal(gl.json?.id, D.docId, "bikeshed get by a pasted link of an old address");
  const rn = answered(await runCli(target, ["rename", X2, "--address", X4, "--json"], { token, home }), "bikeshed rename --address");
  assert.equal(rn.code, 0, rn.stderr);
  assert.deepEqual({ id: rn.json?.id, address: rn.json?.address }, { id: D.docId, address: X4 }, "bikeshed rename --address by an old address");
  assert.equal((await readDoc(target, `docs/${D.docId}`))?.address, X4, "docs/{D}.address is the CLI's");
});

// --- A41.7 ----------------------------------------------------------------------

scenario("A41.7 every document-taking endpoint that resolves addresses answers an old address as it answers the docId; /content, /thumb and /download by an address are the absent id's 404", { ...LOCAL, timeoutMs: 600 * SECOND }, async (ctx) => {
  const { owner: O } = await sessions(ctx, ["owner"]);
  const anon = ctx.http({ actor: "anon", cutoffError: true });
  const om = await agentOf(ctx, O, "owner");
  const D = await publishPage(O, "table");
  const P = await publishPage(O, "table-public");
  const absent = absentDocId(target, "a41-7-absent");
  const X1 = fresh("a41-7-was");
  const X2 = fresh("a41-7-now");
  const P1 = fresh("a41-7-pub-was");
  const P2 = fresh("a41-7-pub-now");
  await movedTwice(O, D.docId, X1, X2);
  await movedTwice(O, P.docId, P1, P2);
  await setVisibility(target, { owner: O, doc: P.docId, visibility: "public", timeoutMs: HTTP_MS });
  const rows = [];
  const pick = (r, keys) => ({ status: r.status, ...(keys ? Object.fromEntries(keys.map((key) => [key, r.json?.[key] ?? null])) : { json: r.json ?? null }) });

  /** One row: `call(id)` by the docId and by the old address, each answered, reduced by `view`, and compared. */
  async function row(entry, call, view = (r) => pick(r)) {
    const byId = view(answered(await call(D.docId), `${entry} by the docId`), D.docId);
    const byAlias = view(answered(await call(X1), `${entry} by the old address`), X1);
    rows.push({ entry, byId, byAlias });
    assert.ok(!(typeof byId.status === "number" && (byId.status >= 500 || byId.status === 404)), `${entry}: by the docId it is answered, not failed or refused as absent: ${JSON.stringify(byId)}`);
    assert.deepEqual(byAlias, byId, `${entry}: by an old address it answers as by the docId`);
    return byId;
  }

  ctx.step("the reads and the idempotent writes, by the docId and then by the old address");
  await row("GET /access", (id) => O.http.get("/access", { query: { docId: id }, timeoutMs: HTTP_MS }));
  await row("POST /access (remove a non-member)", (id) => O.http.postJson("/access", { docId: id, remove: [`nobody-${rand4()}@example.com`] }, { timeoutMs: HTTP_MS }), (r) => pick(r, ["viewers", "editors", "members"]));
  const pub = await row("POST /publish ?update= (identical bytes)", (id) => O.http.request("POST", "/publish", { query: { filename: "index.html", update: id }, headers: { "content-type": "application/octet-stream" }, body: Buffer.from(D.html), timeoutMs: HTTP_MS }), (r) => pick(r, ["docId", "versionId", "deduped"]));
  assert.deepEqual({ docId: pub.docId, versionId: pub.versionId }, { docId: D.docId, versionId: "v1" }, "identical bytes mint nothing, by either name");
  // A file the document already stores (its page, stored once under its sha256, ADR 0036) is answered {have: true}
  // and opens no upload session: a session's create-only precondition is one the Storage shim does not judge (501).
  const pageSha = createHash("sha256").update(D.html, "utf8").digest("hex");
  const have = await row("POST /media (a file it stores)", (id) => O.http.postJson("/media", { docId: id, path: "pic.png", size: Buffer.byteLength(D.html), sha256: pageSha }, { timeoutMs: HTTP_MS }));
  assert.deepEqual(have, { status: 200, json: { have: true } }, "the document's own store, found by either name");
  await row("POST /design op binding", (id) => O.http.postJson("/design", { op: "binding", docId: id }, { timeoutMs: HTTP_MS }));
  const tpl = await row("POST /template op use (not a template)", (id) => O.http.postJson("/template", { op: "use", templateId: id }, { timeoutMs: HTTP_MS }));
  assert.equal(tpl.status, 409, `a page that is not a template is refused 409, by either name: ${JSON.stringify(tpl)}`);
  await row("POST /organize op rename (the same title)", (id) => O.http.postJson("/organize", { kind: "doc", op: "rename", id, name: D.title }, { timeoutMs: HTTP_MS }));
  await row("POST /organize op address (its current one)", (id) => O.http.postJson("/organize", { kind: "doc", op: "address", id, address: X2 }, { timeoutMs: HTTP_MS }));
  await row("POST /fork op lineage", (id) => O.http.postJson("/fork", { op: "lineage", docId: id }, { timeoutMs: HTTP_MS }));
  await row("GET /trust", (id) => O.http.get("/trust", { query: { docId: id }, timeoutMs: HTTP_MS }));
  await row("POST /marking (none)", (id) => O.http.postJson("/marking", { docId: id, marking: { mode: "none" } }, { timeoutMs: HTTP_MS }), (r) => ({ status: r.status }));
  await row("POST /visibility (private)", (id) => O.http.postJson("/visibility", { docId: id, visibility: "private" }, { timeoutMs: HTTP_MS }), (r) => pick(r, ["visibility"]));
  await row("POST /view", (id) => O.http.postJson("/view", { docId: id, versionId: "v1", sessionId: `a41s${rand4()}${rand4()}`, ms: 1000 }, { timeoutMs: HTTP_MS }), (r) => ({ status: r.status }));
  await row("GET /activity", (id) => O.http.get("/activity", { query: { docId: id }, timeoutMs: HTTP_MS }), (r) => ({ status: r.status, isList: Array.isArray(r.json?.items) }));
  await row("POST /address {id}", (id) => O.http.postJson("/address", { id }, { timeoutMs: HTTP_MS }));
  await row("GET /d/<x>.md (a member's read)", (id) => O.http.get(`/d/${id}.md`), (r, asked) => ({ status: r.status, marker: r.text.includes(D.marker), canonicalAsked: (linkCanonical(r.headers.get("link")) ?? "").endsWith(`/d/${asked}`) }));
  await row("MCP get_document", (id) => om.call("get_document", { id }).then((out) => ({ status: out.isError ? "error" : 200, json: { id: out.json?.id, address: out.json?.address } })));

  ctx.step("a draft and its commit, by each name in turn (identical bytes, so nothing is minted)");
  for (const [label, id] of [["the docId", D.docId], ["the old address", X1]]) {
    const saved = answered(await O.http.postJson("/draft", { docId: id, baseVersion: "v1", html: D.html }, { timeoutMs: HTTP_MS }), `POST /draft by ${label}`);
    assert.equal(saved.status, 200, `POST /draft by ${label}: ${saved.status} ${JSON.stringify(saved.json)}`);
    const read = answered(await O.http.get(`/draft/${id}/index.html`, { timeoutMs: HTTP_MS }), `GET /draft by ${label}`);
    assert.deepEqual({ status: read.status, marker: read.text.includes(D.marker) }, { status: 200, marker: true }, `GET /draft/<${label}>/index.html`);
    const commit = answered(await O.http.postJson("/commit", { docId: id, baseVersion: "v1" }, { timeoutMs: HTTP_MS }), `POST /commit by ${label}`);
    assert.deepEqual({ status: commit.status, deduped: commit.json?.deduped ?? null }, { status: 200, deduped: true }, `POST /commit by ${label}: ${JSON.stringify(commit.json)}`);
    rows.push({ entry: `POST /draft, GET /draft/**, POST /commit by ${label}`, byId: { status: 200 }, byAlias: { status: 200 } });
  }

  ctx.step("a suggestion created by each name lands on the document's own version");
  const text = "A shed for bicycles, painted";
  const para = (await O.http.get(`/content/${D.docId}/v1/index.html`)).text.match(/<p id="a41-p">([^<]*)<\/p>/)?.[1] ?? "";
  precondition(para.startsWith(text), `the paragraph to suggest on: ${para}`);
  const made = [];
  for (const [label, id, replacement] of [["the docId", D.docId, "A hut for bicycles, painted"], ["the old address", X1, "A barn for bicycles, painted"]]) {
    const s = answered(await O.http.postJson("/suggestion", { op: "create", docId: id, versionId: "v1", anchor: anchorIn(para, "a41-p", text), replacement }, { timeoutMs: HTTP_MS }), `POST /suggestion by ${label}`);
    assert.deepEqual({ status: s.status, versionId: s.json?.versionId }, { status: 200, versionId: "v1" }, `POST /suggestion create by ${label}: ${JSON.stringify(s.json)}`);
    made.push(s.json.annId);
  }
  const anns = (await readCollection(target, `docs/${D.docId}/versions/v1/annotations`)).map((a) => a.id);
  assert.ok(made.every((id) => anns.includes(id)), `both suggestions are under docs/{D}/versions/v1: ${JSON.stringify({ made, anns })}`);
  for (const annId of made) await O.http.postJson("/suggestion", { op: "withdraw", docId: X1, versionId: "v1", annId }, { timeoutMs: HTTP_MS });

  ctx.step("the public shell and embed of P, by the docId and by the old address");
  const shellOf = async (id) => {
    const r = await anon.get(`/d/${id}`);
    return { status: r.status, cache: r.headers.get("cache-control"), ogUrl: meta(r.text, "property", "og:url"), canonical: canonicalOf(r.text), docId: meta(r.text, "name", "bikeshed:doc-id") };
  };
  const shells = [await shellOf(P.docId), await shellOf(P1)];
  rows.push({ entry: "GET /d/** (public)", byId: shells[0], byAlias: shells[1] });
  assert.deepEqual(shells[1], shells[0], "the public shell by an old address is the docId's");
  assert.ok(String(shells[0].ogUrl).endsWith(`/d/${P2}`), `…and names the current address: ${shells[0].ogUrl}`);
  const embedOf = async (id) => {
    const r = await anon.get(`/embed/${id}`);
    return { status: r.status, open: /<a id="embed-open" href="([^"]*)"/.exec(r.text)?.[1] ?? null, frame: /<iframe[^>]*\ssrc="([^"]*)"/.exec(r.text)?.[1] ?? null };
  };
  const embeds = [await embedOf(P.docId), await embedOf(P1)];
  rows.push({ entry: "GET /embed/** (public)", byId: embeds[0], byAlias: embeds[1] });
  assert.deepEqual(embeds[1], embeds[0], "the embed by an old address is the docId's");

  ctx.step("/unlock: a member of a private document named by an address is told which document it is; named by its id, the 404 (SPEC §2 /unlock)");
  const uId = await O.http.postJson("/unlock", { docId: D.docId }, { timeoutMs: HTTP_MS });
  const uAlias = await O.http.postJson("/unlock", { docId: X1 }, { timeoutMs: HTTP_MS });
  rows.push({ entry: "POST /unlock (member, private)", byId: { status: uId.status }, byAlias: { status: uAlias.status, json: uAlias.json } });
  assert.deepEqual({ id: uId.status, alias: uAlias.status, json: uAlias.json }, { id: 404, alias: 200, json: { docId: D.docId, address: X2 } }, "the documented difference");

  ctx.step("/content, /thumb and /download are never resolved: by an address they are the absent id's 404");
  const thumbById = answered(await postThumb(O.http, { docId: D.docId, versionId: "v1", timeoutMs: HTTP_MS }), "POST /thumb by the docId");
  assert.equal(thumbById.status, 200, `POST /thumb by the docId: ${thumbById.status}`);
  const key = (await readDoc(target, `docs/${D.docId}`))?.thumb?.cover;
  precondition(typeof key === "string", "the cover's key");
  const unresolved = [
    ["GET /content", (id) => O.http.get(`/content/${id}/v1/index.html`)],
    ["GET /thumb", (id) => O.http.get(`/thumb/${id}/v1/${key}/cover.jpg`)],
    ["GET /download", (id) => O.http.get(`/download/${id}/v1`)],
    ["POST /thumb", (id) => postThumb(O.http, { docId: id, versionId: "v1", timeoutMs: HTTP_MS })],
  ];
  for (const [entry, call] of unresolved) {
    const byId = answered(await call(D.docId), `${entry} by the docId`);
    const byAlias = answered(await call(X1), `${entry} by the old address`);
    const byAbsent = answered(await call(absent), `${entry} by an absent id`);
    rows.push({ entry, byId: { status: byId.status }, byAlias: { status: byAlias.status }, byAbsent: { status: byAbsent.status } });
    assert.equal(byId.status, 200, `${entry} by the docId`);
    assert.equal(byAlias.status, 404, `${entry} by an address: never resolved`);
    assertSameAsAbsent(byAlias, byAbsent, `${entry} by an address`);
  }
  ctx.ev.json("a41-7-table", rows);
});

// --- A41.8a ---------------------------------------------------------------------

scenario("A41.8a POST /address: 401 anonymous; available, taken, yours, reserved and invalid, with a suggestion where it cannot be had; {id} alone lists the addresses; a reader 403, a stranger and an absent id the one empty 404; each check counts one", LOCAL, async (ctx) => {
  const { owner: O, reader: R, stranger: S } = await sessions(ctx, ["owner", "reader", "stranger"]);
  const anon = ctx.http({ actor: "anon", cutoffError: true });
  const D = await publishPage(O, "check");
  const E = await publishPage(S, "check-other");
  const absent = absentDocId(target, "a41-8a-absent");
  const X1 = fresh("a41-8a-was");
  const X2 = fresh("a41-8a-now");
  const E1 = fresh("a41-8a-other-was");
  await movedTwice(O, D.docId, X1, X2);
  await movedTwice(S, E.docId, E1, fresh("a41-8a-other-now"));
  await share(target, { owner: O, doc: D.docId, account: R.account, role: "viewer", timeoutMs: HTTP_MS });
  const check = async (body, s = O) => answered(await s.http.postJson("/address", body, { timeoutMs: HTTP_MS }), `POST /address ${JSON.stringify(body)}`);

  ctx.step("anonymous: 401, and private, no-store");
  const a = await anon.postJson("/address", { candidate: fresh("anon") }, { timeoutMs: HTTP_MS });
  assert.deepEqual({ status: a.status, cache: a.headers.get("cache-control") }, { status: 401, cache: NO_STORE });

  ctx.step("each status, and the day's count rising by one each");
  const n0 = (await checksOf(O.uid))?.n ?? 0;
  const free = fresh("a41-8a-free");
  const statuses = {
    available: await check({ candidate: free }),
    "taken (another's id)": await check({ candidate: E.docId }),
    "taken (another's alias)": await check({ candidate: E1 }),
    "taken (its own alias, asked without id)": await check({ candidate: X1 }),
    "yours (its id)": await check({ candidate: D.docId, id: D.docId }),
    "yours (its alias)": await check({ candidate: X1, id: D.docId }),
    "yours (its current address)": await check({ candidate: X2, id: X1 }),
    reserved: await check({ candidate: RESERVED }),
    invalid: await check({ candidate: "Not_An Address" }),
  };
  for (const [label, r] of Object.entries(statuses)) {
    assert.equal(r.status, 200, `${label}: ${r.status} ${JSON.stringify(r.json)}`);
    assert.equal(r.headers.get("cache-control"), NO_STORE, `${label}: private, no-store`);
  }
  const want = {
    available: "available",
    "taken (another's id)": "taken",
    "taken (another's alias)": "taken",
    "taken (its own alias, asked without id)": "taken",
    "yours (its id)": "yours",
    "yours (its alias)": "yours",
    "yours (its current address)": "yours",
    reserved: "reserved",
    invalid: "invalid",
  };
  assert.deepEqual(Object.fromEntries(Object.entries(statuses).map(([k, r]) => [k, r.json?.status])), want, "each candidate's status");
  assert.deepEqual(statuses.available.json, { status: "available" }, "a free address is just available");
  assert.deepEqual(statuses["yours (its alias)"].json, { status: "yours", retired: false }, "its own alias, not retired");
  for (const label of ["taken (another's id)", "taken (another's alias)", "reserved", "invalid"]) {
    const s = statuses[label].json?.suggestion;
    assert.ok(typeof s === "string" && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s) && s.length <= 60, `${label}: a free suggestion close by: ${JSON.stringify(statuses[label].json)}`);
  }
  const n1 = (await checksOf(O.uid))?.n ?? 0;
  assert.equal(n1 - n0, Object.keys(statuses).length, `each check counted one against the day (${n0} → ${n1})`);
  assert.equal((await checksOf(O.uid))?.day, today(), "the count is today's");

  ctx.step("a retired one is still its own, said so");
  await retireRaw(O, D.docId, X1);
  assert.deepEqual((await check({ candidate: X1, id: D.docId })).json, { status: "yours", retired: true }, "its retired alias");

  ctx.step("{id} alone: the addresses, uncounted");
  const n2 = (await checksOf(O.uid))?.n ?? 0;
  const book = await check({ id: X2 });
  assert.deepEqual({ status: book.status, json: book.json }, { status: 200, json: { address: X2, aliases: [{ address: X1, retired: true }] } }, "the owner's list: current, then the old one retired, never the docId");
  assert.equal((await checksOf(O.uid))?.n ?? 0, n2, "listing is not counted");

  ctx.step("a reader is 403; a stranger and an absent id are the one empty 404");
  const reader = await check({ candidate: fresh("r"), id: D.docId }, R);
  assert.deepEqual({ status: reader.status, error: reader.json?.error }, { status: 403, error: OWNER_ONLY }, "a reader who is not its owner");
  const stranger = await check({ candidate: fresh("s"), id: X2 }, S);
  const nobody = await check({ candidate: fresh("s"), id: absent }, S);
  assert.equal(nobody.status, 404);
  assertSameAsAbsent(stranger, nobody, "a stranger asking about the document by its address");
  assertSameAsAbsent(await check({ id: D.docId }, S), nobody, "a stranger listing its addresses");
});

// --- A41.8b ---------------------------------------------------------------------

scenario("A41.8b POST /organize op address: kind optional; 409 taken; 400 invalid, reserved, retiring the current one, the eleventh address; 403 a reader, 404 a stranger; 409 a built-in in its own words and a trashed document; idempotent by state; back to the docId and back to a retired address", {
  ...LOCAL,
  effects: ["email:POST /access"],
}, async (ctx) => {
  const { owner: O, reader: R, stranger: S } = await sessions(ctx, ["owner", "reader", "stranger"]);
  const D = await publishPage(O, "move");
  const E = await publishPage(S, "move-other");
  const E1 = fresh("a41-8b-other-was");
  await movedTwice(S, E.docId, E1, fresh("a41-8b-other-now"));
  await share(target, { owner: O, doc: D.docId, account: R.account, role: "editor", timeoutMs: HTTP_MS });
  const X1 = fresh("a41-8b-a");
  const X2 = fresh("a41-8b-b");

  ctx.step("kind may be left out; the move logs one doc.addressed for the people who see sharing change");
  const m1 = answered(await moveRaw(O, D.docId, X1, { kind: null }), "move without kind");
  assert.deepEqual({ status: m1.status, json: m1.json }, { status: 200, json: { address: X1, aliases: [] } });
  const ev1 = await addressedEvents(D.docId);
  assert.deepEqual(ev1.map((e) => ({ audience: e.audience, from: e.data?.from, to: e.data?.to })), [{ audience: "editors", from: D.docId, to: X1 }], "one doc.addressed, from the docId to X1, for editors");

  ctx.step("asked for the address it has: 200 and nothing written");
  const same = answered(await moveRaw(O, X1, X1), "move to the current address");
  assert.deepEqual({ status: same.status, json: same.json }, { status: 200, json: { address: X1, aliases: [] } });
  assert.equal((await addressedEvents(D.docId)).length, 1, "no second doc.addressed for a move to where it is");

  ctx.step("refusals, each changing nothing");
  const refusals = [
    ["another's id", () => moveRaw(O, D.docId, E.docId), 409, TAKEN],
    ["another's alias", () => moveRaw(O, D.docId, E1), 409, TAKEN],
    ["invalid", () => moveRaw(O, D.docId, "Bad Address"), 400, BAD_ADDRESS],
    ["reserved", () => moveRaw(O, D.docId, RESERVED), 400, RESERVED_ADDRESS],
    ["retiring the current address", () => retireRaw(O, D.docId, X1), 400, null],
    ["an editor who is not the owner", () => moveRaw(R, D.docId, X2), 403, OWNER_ONLY],
  ];
  for (const [label, send, status, error] of refusals) {
    const r = answered(await send(), label);
    assert.equal(r.status, status, `${label}: ${r.status} ${JSON.stringify(r.json)}`);
    if (error !== null) assert.equal(r.json?.error, error, `${label}: in the product's words`);
  }
  const stranger = answered(await moveRaw(S, X1, X2), "a stranger's move");
  const strangerAbsent = answered(await moveRaw(S, absentDocId(target, "a41-8b-absent"), X2), "a stranger's move of an absent id");
  assert.equal(strangerAbsent.status, 404);
  assertSameAsAbsent(stranger, strangerAbsent, "a stranger moving the document by its address");
  assert.deepEqual({ address: (await readDoc(target, `docs/${D.docId}`))?.address, x2: await entryOf(X2), events: (await addressedEvents(D.docId)).length }, { address: X1, x2: null, events: 1 }, "no refusal moved it, claimed X2 in the registry or logged a move");

  ctx.step("back to its docId: address removed, X1 kept; then back to X1, a move like any");
  const home = answered(await moveRaw(O, X1, D.docId), "back to the docId");
  assert.deepEqual({ status: home.status, json: home.json }, { status: 200, json: { address: D.docId, aliases: [{ address: X1, retired: false }] } });
  assert.ok(!("address" in ((await readDoc(target, `docs/${D.docId}`)) ?? {})), "docs/{D} has no address field once it is back at its id");

  ctx.step("a retired address revives when the document moves back to it");
  await move(O, D.docId, X2);
  const ret = answered(await retireRaw(O, D.docId, X1), "retire X1");
  assert.equal(ret.status, 200);
  assert.ok((await entryOf(X1))?.retired, "X1 retired");
  const back = answered(await moveRaw(O, D.docId, X1), "back to the retired X1");
  assert.deepEqual({ status: back.status, json: back.json }, { status: 200, json: { address: X1, aliases: [{ address: X2, retired: false }] } }, "moved back to a retired address, it is current again");
  assert.ok(!(await entryOf(X1))?.retired, `X1 is no longer retired: ${JSON.stringify(await entryOf(X1))}`);

  ctx.step("the eleventh address is refused: the registry seeded to ten for D");
  const db = adminFor(target).db;
  const held = (await queryCollection(target, "addresses", [["docId", "==", D.docId]])).length;
  for (let i = held; i < MAX_ADDRESSES; i += 1) await db.collection("addresses").doc(fresh(`a41-8b-cap${i}`)).set({ docId: D.docId, at: new Date(), by: O.uid });
  const cap = answered(await moveRaw(O, D.docId, fresh("a41-8b-eleventh")), "the eleventh address");
  assert.deepEqual({ status: cap.status, error: cap.json?.error }, { status: 400, error: TOO_MANY_ADDRESSES }, "the cap");
  const among = answered(await moveRaw(O, D.docId, X2), "back among its own");
  assert.equal(among.status, 200, `moving back among its own is free of the cap: ${JSON.stringify(among.json)}`);

  ctx.step("a built-in keeps its catalogue address; a document in the Trash is frozen");
  const B = await publishPage(O, "builtin");
  const root = db.collection("folders").doc();
  const sets = { members: [O.account.email], suggesterMembers: [O.account.email], editorMembers: [O.account.email], approverMembers: [O.account.email] };
  await root.set({ folderId: root.id, name: `A41 Built in ${caseTag()}`, slug: "built-in", kind: "template", parentId: null, platform: true, ownerUid: null, ownerEmail: O.account.email, viewers: [], suggesters: [], editors: [], approvers: [], ...sets, ancestors: [], depth: 0, visibility: "private", reach: [] });
  await db.collection("docs").doc(B.docId).update({ folderId: root.id });
  const builtIn = answered(await moveRaw(O, B.docId, fresh("a41-8b-builtin")), "a built-in's move");
  assert.deepEqual({ status: builtIn.status, error: builtIn.json?.error }, { status: 409, error: BUILT_IN_ADDRESS }, "a built-in, in its own words");
  const T = await publishPage(O, "trashed");
  const trashed = answered(await O.http.postJson("/organize", { kind: "doc", op: "trash", id: T.docId }, { timeoutMs: HTTP_MS }), "trash T");
  precondition(trashed.status === 200, `trash: ${trashed.status}`);
  const frozen = answered(await moveRaw(O, T.docId, fresh("a41-8b-trashed")), "a trashed document's move");
  assert.equal(frozen.status, 409, `a document in the Trash: ${JSON.stringify(frozen.json)}`);
  assert.equal(frozen.json?.trashed, true, "refused as the Trash refuses every write");
});

// --- A41.8c ---------------------------------------------------------------------

scenario("A41.8c the day's budget, seeded through the admin helper: past 300 POST /address is 429, a move is 429 with nothing moved, a fork at a named address is 429 with nothing made; {id} alone is still answered", LOCAL, async (ctx) => {
  const { owner: O } = await sessions(ctx, ["owner"]);
  const D = await publishPage(O, "budget");
  const X1 = fresh("a41-8c-now");
  await move(O, D.docId, X1);
  const forksBefore = (await readDoc(target, `docs/${D.docId}`))?.stats?.forks ?? 0;
  const mineBefore = (await queryCollection(target, "docs", [["ownerEmail", "==", O.account.email.toLowerCase()]])).length;

  ctx.step(`the account's day seeded at ${CHECKS_PER_DAY} checks`);
  await writeUser(target, O.uid, { addressChecks: { day: today(), n: CHECKS_PER_DAY } });

  const check = answered(await O.http.postJson("/address", { candidate: fresh("a41-8c-over") }, { timeoutMs: HTTP_MS }), "a check past the budget");
  assert.deepEqual({ status: check.status, error: check.json?.error, cache: check.headers.get("cache-control") }, { status: 429, error: BUDGET_SPENT, cache: NO_STORE }, "POST /address past the day's budget");
  const wanted = fresh("a41-8c-move");
  const mv = answered(await moveRaw(O, D.docId, wanted), "a move past the budget");
  assert.deepEqual({ status: mv.status, error: mv.json?.error }, { status: 429, error: BUDGET_SPENT }, "a move past the budget");
  const fk = answered(await O.http.postJson("/fork", { op: "create", docId: D.docId, address: fresh("a41-8c-fork") }, { timeoutMs: HTTP_MS }), "a fork at a named address past the budget");
  if (fk.status === 200 && fk.json?.docId) ledgerDoc(target, { docId: fk.json.docId, via: "fork", ownerEmail: O.account.email, actor: "owner", versionId: fk.json.versionId ?? null, forkOf: D.docId });
  assert.deepEqual({ status: fk.status, error: fk.json?.error }, { status: 429, error: BUDGET_SPENT }, "a fork at a named address past the budget");

  ctx.step("nothing moved, nothing claimed, nothing made; the count stayed at the limit");
  assert.deepEqual(
    { address: (await readDoc(target, `docs/${D.docId}`))?.address, entry: await entryOf(wanted), forks: (await readDoc(target, `docs/${D.docId}`))?.stats?.forks ?? 0, mine: (await queryCollection(target, "docs", [["ownerEmail", "==", O.account.email.toLowerCase()]])).length, n: (await checksOf(O.uid))?.n },
    { address: X1, entry: null, forks: forksBefore, mine: mineBefore, n: CHECKS_PER_DAY },
    "a refusal for the budget changes nothing",
  );

  ctx.step("{id} alone is not a check, and is still answered");
  const book = answered(await O.http.postJson("/address", { id: D.docId }, { timeoutMs: HTTP_MS }), "listing past the budget");
  assert.deepEqual({ status: book.status, json: book.json }, { status: 200, json: { address: X1, aliases: [] } });

  ctx.step("yesterday's count does not hold today: the day is part of the record");
  await writeUser(target, O.uid, { addressChecks: { day: "2000-01-01", n: CHECKS_PER_DAY } });
  const again = answered(await O.http.postJson("/address", { candidate: fresh("a41-8c-again") }, { timeoutMs: HTTP_MS }), "a check on a new day");
  assert.deepEqual({ status: again.status, json: again.json, checks: await checksOf(O.uid) }, { status: 200, json: { status: "available" }, checks: { day: today(), n: 1 } }, "a new day starts at one");
});

// --- A41.9 ----------------------------------------------------------------------

scenario("A41.9 in the browser, the Rename dialog from the viewer's title: the live status says Taken and Available, Save moves the bar, and an old address is retired from the list", LOCAL, async (ctx) => {
  const { owner: O, other: S } = await sessions(ctx, ["owner", "other"]);
  const D = await publishPage(O, "dialog");
  const E = await publishPage(S, "dialog-other");
  const X1 = fresh("a41-9-first");
  const X2 = fresh("a41-9-second");

  const o = await browserUser(ctx, "owner", O, `/d/${D.docId}`);
  await frameShows(o, D.marker, "the document");

  /** The Rename dialog, opened from the title in the breadcrumb. */
  const openRename = async () => {
    await o.page.getByRole("button", { name: `Rename “${D.title}”`, exact: true }).first().click();
    const d = o.page.getByRole("dialog", { name: "Rename", exact: true });
    await d.waitFor({ state: "visible", timeout: UI_MS });
    return d;
  };
  const statusOf = (d) => d.locator(".address-status").innerText().then((t) => t.trim());

  ctx.step("the title opens Rename; a taken address says Taken and Save waits");
  let d = await openRename();
  const field = d.getByRole("textbox", { name: "Address", exact: true });
  assert.equal(await field.inputValue(), D.docId, "the field starts at its address now, the docId");
  await field.fill(E.docId);
  const taken = await eventually(async () => {
    const s = await statusOf(d);
    return s.startsWith(WORD_TAKEN) ? s : false;
  }, { timeout: UI_MS, message: "the live status for a taken address" });
  assert.ok(taken.startsWith(WORD_TAKEN), `the live status: ${taken}`);
  assert.equal(await d.getByRole("button", { name: "Save", exact: true }).isDisabled(), true, "Save waits while the address is taken");

  ctx.step("a free address says Available; Save moves the bar there");
  await field.fill(X1);
  await eventually(async () => (await statusOf(d)) === WORD_AVAILABLE, { timeout: UI_MS, message: "the live status for a free address" });
  const mark = o.responseMark();
  await d.getByRole("button", { name: "Save", exact: true }).click();
  const moved = await o.waitForResponse((e) => e.method === "POST" && e.path === "/organize" && e.postJson?.op === "address", { since: mark, timeout: UI_MS });
  answered(moved, "the dialog's POST /organize");
  assert.equal(moved.status, 200, "the move");
  await o.page.waitForURL((u) => u.pathname === `/d/${X1}`, { timeout: UI_MS });
  await d.waitFor({ state: "detached", timeout: UI_MS });
  assert.equal((await readDoc(target, `docs/${D.docId}`))?.address, X1, "the record moved");

  ctx.step("again, to X2: the bar moves, and X1 is listed with Retire");
  d = await openRename();
  await d.getByRole("textbox", { name: "Address", exact: true }).fill(X2);
  await eventually(async () => (await statusOf(d)) === WORD_AVAILABLE, { timeout: UI_MS, message: "the second address is free" });
  await d.getByRole("button", { name: "Save", exact: true }).click();
  await o.page.waitForURL((u) => u.pathname === `/d/${X2}`, { timeout: UI_MS });
  await d.waitFor({ state: "detached", timeout: UI_MS });
  d = await openRename();
  const list = d.getByRole("region", { name: OLD_ADDRESSES });
  await list.waitFor({ state: "visible", timeout: UI_MS });
  const item = list.locator("li", { hasText: X1 });
  await item.getByRole("button", { name: `Retire ${X1}`, exact: true }).click();
  await eventually(async () => (await item.innerText()).includes(RETIRED), { timeout: UI_MS, message: "X1 marked retired in the list" });
  assert.ok((await entryOf(X1))?.retired, "the registry has X1 retired");
  await d.getByRole("button", { name: "Cancel", exact: true }).click();

  ctx.step("the retired address now answers as an absent id's: Not here");
  await o.goto(`/d/${X1}`);
  const seen = await notHereOrFrame(o, "the retired address");
  assert.deepEqual(seen, { h1: NOT_HERE, frame: 0 }, "a retired address still opened the document");
  noPageErrors([o]);
});

// --- A41.10 ---------------------------------------------------------------------

scenario("A41.10 POST /fork with an address: the fork is born at that id; the same address again, another document's alias, an invalid and a reserved one are refused and nothing is made", LOCAL, async (ctx) => {
  const { owner: O, other: S } = await sessions(ctx, ["owner", "other"]);
  const D = await publishPage(O, "fork-source");
  const E = await publishPage(S, "fork-other");
  const E1 = fresh("a41-10-other-was");
  await movedTwice(S, E.docId, E1, fresh("a41-10-other-now"));
  const X = fresh("a41-10-born");
  const forks = async () => (await readDoc(target, `docs/${D.docId}`))?.stats?.forks ?? 0;
  const mine = async () => (await queryCollection(target, "docs", [["ownerEmail", "==", O.account.email.toLowerCase()]])).length;
  const forkAt = async (address, label) => {
    const r = answered(await O.http.postJson("/fork", { op: "create", docId: D.docId, title: `A41.10 Fork ${caseTag()}`, address }, { timeoutMs: HTTP_MS }), label);
    if (r.status === 200 && typeof r.json?.docId === "string") ledgerDoc(target, { docId: r.json.docId, via: "fork", ownerEmail: O.account.email, actor: "owner", versionId: r.json.versionId ?? null, forkOf: D.docId });
    return r;
  };

  ctx.step("a fork born at a named address");
  const f0 = await forks();
  const born = await forkAt(X, "fork at X");
  assert.deepEqual({ status: born.status, docId: born.json?.docId }, { status: 200, docId: X }, `the fork is born at the address asked for: ${JSON.stringify(born.json)}`);
  const rec = await readDoc(target, `docs/${X}`);
  assert.deepEqual({ owner: String(rec?.ownerEmail).toLowerCase(), forked: rec?.forked, address: rec?.address ?? null }, { owner: O.account.email.toLowerCase(), forked: true, address: null }, "docs/{X} is the owner's fork, reached at its own id");
  assert.equal(await forks(), f0 + 1, "the source's fork count rose by one");

  ctx.step("refusals: the same address, another's alias, invalid, reserved; nothing made");
  const n0 = await mine();
  const f1 = await forks();
  for (const [label, address, status, error] of [["the same address", X, 409, TAKEN], ["another's alias", E1, 409, TAKEN], ["invalid", "Not Valid", 400, BAD_ADDRESS], ["reserved", RESERVED, 400, RESERVED_ADDRESS]]) {
    const r = await forkAt(address, `fork at ${label}`);
    assert.deepEqual({ status: r.status, error: r.json?.error }, { status, error }, `a fork at ${label}`);
  }
  assert.deepEqual({ mine: await mine(), forks: await forks() }, { mine: n0, forks: f1 }, "no refused fork made a document or counted");
});
