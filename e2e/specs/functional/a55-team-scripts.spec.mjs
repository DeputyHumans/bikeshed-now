// SPDX-License-Identifier: Apache-2.0
// A55 A document's scripts for a team: its owner turns them on, each member agrees once, and a new version turns them off (SPEC §6c, §18, ADR 0066).

/**
 * One owner, a team of theirs with two other members, and a page whose script
 * marks the page when it runs, shared with the team:
 *
 *   A55.1  who may turn it on, and who it then runs for. Refused: a token
 *          (403), a version that is not the current one (409, naming the one
 *          that is), a team the document is not shared with (409), an owner
 *          who is only in the team (403). Turned on in the dialog, it runs
 *          for the owner; a member stays sandboxed until they press Agree in
 *          theirs, and then loads it once, unsandboxed; the other member,
 *          who never agreed, is locked out at the run address itself
 *   A55.2  a new version runs for nobody until the owner's one press in the
 *          banner, after which the member who agreed is not asked again;
 *          taking the agreement back on the team's page stops it; and
 *          leaving the team ends an agreement, so joining again asks again
 *
 * LOCAL: POST /team is refused on production, and adding somebody to a team
 * sends email. The headers of the run address are proven by unit tests and by
 * hand on a real deployment (docs/development/verification.md §5).
 *
 * Negative controls: e2e/patches/controls-a55-no-agreement (A55.1),
 * controls-a55-moved-head (A55.1) and controls-a55-version-keeps (A55.2).
 */

import assert from "node:assert/strict";
import { after } from "node:test";
import { answered, currentTarget, precondition, scenario, untilLanded } from "../../lib/test.mjs";
import { cast, rand4, runTag } from "../../lib/accounts.mjs";
import { bearerHttp, mintToken, openSession } from "../../lib/session.mjs";
import { createTeam, publish, updateUpload } from "../../lib/seed.mjs";
import { share, teamMembers } from "../../lib/grant.mjs";
import { closeAdmin, readDoc } from "../../lib/admin.mjs";
import { eventually } from "../../lib/assert.mjs";

const target = currentTarget();
after(() => (target ? closeAdmin(target) : undefined));

const SECOND = 1000;
const CASE_MS = 600 * SECOND;
export const E2E_FILE_TIMEOUT_MS = 3 * CASE_MS;
const UI_MS = 90 * SECOND;
const FN_MS = 150 * SECOND;
const LOCAL = {
  tiers: ["local"],
  effects: ["email:POST /team-members", "email:POST /access"],
  needs: ["email", "mailpit"],
  timeoutMs: CASE_MS,
  inconclusiveOnCaseTimeout: true,
  inconclusiveOnRequestStall: true,
};
const PATIENCE = Object.freeze({ stopAt: "budget" });

/** The only sandbox an untrusted reading frame gets (frameMode.ts READING_SANDBOX, SPEC §6c). */
const SANDBOXED = "allow-same-origin allow-popups allow-popups-to-escape-sandbox";
/** functions/src/lib/scriptlock.ts SCRIPT_LOCK and RUN_ANCESTORS. */
const LOCK = "sandbox allow-same-origin allow-popups allow-popups-to-escape-sandbox";
const ANCESTORS = "frame-ancestors 'self'";

const tag = () => `${runTag(target.runId)}-${rand4()}`;
const PAGE = (n) => `<!doctype html><title>Chart</title><h1>Draft ${n}</h1><p id="chart">Not drawn.</p><script>document.getElementById("chart").textContent = "Drawn ${n}";</script>`;

async function sessionFor(ctx, acct) {
  const { out } = await untilLanded(ctx, `POST /session (${acct.role})`, () => openSession(target, acct, { timeoutMs: FN_MS }), null, PATIENCE);
  return out;
}

async function signedIn(ctx, acct, name) {
  const u = await ctx.users.user({ name });
  const { out } = await untilLanded(ctx, `${name}'s sign-in`, () => u.signInUi(acct.email, acct.password, { timeout: UI_MS }), null, PATIENCE);
  precondition(out.status === "ok", `${name} signed in through /signup`);
  return u;
}

/** The team, its members, and the scripted page shared with it. */
async function world(ctx) {
  const [ownerAcct, agreesAcct, waitsAcct] = await cast(target, ["owner", "agrees", "waits"]);
  const [owner, agrees, waits] = await Promise.all([ownerAcct, agreesAcct, waitsAcct].map((a) => sessionFor(ctx, a)));
  const team = await createTeam(owner.http, { name: `A55 team ${tag()}`, ownerEmail: ownerAcct.email, timeoutMs: FN_MS });
  await teamMembers(owner.http, team, { add: [agreesAcct, waitsAcct], timeoutMs: FN_MS });
  const doc = await publish(owner.http, { body: PAGE(1), filename: "index.html", title: `A55 chart ${tag()}`, name: "a55-chart", timeoutMs: FN_MS, patient: { ctx, ...PATIENCE } });
  return { ownerAcct, agreesAcct, waitsAcct, owner, agrees, waits, team, doc };
}

const shareWithTeam = (ctx, w) => share(target, { owner: w.owner, doc: w.doc.docId, team: w.team.teamId, role: "viewer", timeoutMs: FN_MS, patient: { ctx, ...PATIENCE } });
const trust = async (http, body, what) => answered(await http.postJson("/trust", body), what);

async function openDoc(u, docId) {
  const path = `/d/${encodeURIComponent(docId)}`;
  await u.goto(path, { timeout: UI_MS });
  await u.waitShown(".viewer-body", { what: `the viewer of ${docId}`, path, timeout: UI_MS });
  await u.waitForFrame({ timeout: UI_MS });
}

/** The frame's sandbox and what its script wrote, held for three samples: blocked and running each have to be both. */
async function expectChart(u, want, message) {
  return eventually(async () => {
    const sandbox = await u.page.evaluate(() => document.querySelector("iframe.doc-frame")?.getAttribute("sandbox") ?? null);
    const f = await u.frame();
    assert.deepEqual({ sandbox, chart: await f.evaluate(() => document.getElementById("chart")?.textContent ?? null) }, want, message);
    return true;
  }, { stableSamples: 3, interval: 250, timeout: UI_MS, message });
}
const BLOCKED = { sandbox: SANDBOXED, chart: "Not drawn." };
const drawn = (n) => ({ sandbox: null, chart: `Drawn ${n}` });

/** Open the scripts dialog from the toolbar, press one button in it and wait for it to close. */
async function decide(u, press) {
  await u.page.locator('.viewer-toolbar button[aria-label="Scripts blocked"]').first().click();
  const dlg = u.page.getByRole("dialog", { name: "This document wants to run its own code" });
  await dlg.getByRole("button", { name: press, exact: true }).click({ timeout: UI_MS });
  await dlg.waitFor({ state: "detached", timeout: UI_MS });
}

/** What the run address answers this reader: the lock on it or not. */
async function runAddress(http, docId, versionId, who) {
  const r = answered(await http.get(`/content/!run/${encodeURIComponent(docId)}/${versionId}/index.html`), `${who}'s GET of the run address`);
  assert.equal(r.status, 200, `${who}: the run address`);
  assert.equal(r.headers.get("cache-control"), "private, no-store", `${who}: never cached`);
  return r.headers.get("content-security-policy");
}

scenario("A55.1 a document's owner turns its scripts on for a team they run, on the version they looked at, and they run for the owner and the member who agreed, and nobody else", LOCAL, async (ctx) => {
  ctx.step("cast an owner and two members; make the team and the page, not shared with it yet");
  const w = await world(ctx);
  const { docId } = w.doc;
  const on = { docId, team: w.team.teamId, versionId: "v1", trusted: true };

  ctx.step("refused: a team it is not shared with, a version that is not current, a token, and an owner who is only in the team");
  assert.equal((await trust(w.owner.http, on, "turning on for a team it is not shared with")).status, 409, "a team the document is not shared with is refused");
  await shareWithTeam(ctx, w);
  const moved = await trust(w.owner.http, { ...on, versionId: "v0" }, "turning on a version that is not current");
  assert.deepEqual([moved.status, moved.json?.currentVersion], [409, "v1"], "a version its owner has not seen is refused");
  const { token } = await mintToken(w.owner, { name: `a55-${tag()}`, channel: "cli" });
  assert.equal((await trust(bearerHttp(target, token), on, "a token turning it on")).status, 403, "a token may not turn it on");
  const theirs = await publish(w.agrees.http, { body: PAGE(1), filename: "index.html", title: `A55 a member's ${tag()}`, name: "a55-theirs", timeoutMs: FN_MS, patient: { ctx, ...PATIENCE } });
  await share(target, { owner: w.agrees, doc: theirs.docId, team: w.team.teamId, role: "viewer", timeoutMs: FN_MS, patient: { ctx, ...PATIENCE } });
  assert.equal((await trust(w.agrees.http, { ...on, docId: theirs.docId }, "a plain member turning on their own document")).status, 403, "an owner who is only in the team is refused");
  assert.equal((await readDoc(target, `docs/${docId}`)).trustedTeams, undefined, "no refusal turned anything on");

  ctx.step("the owner turns it on in the dialog, and it runs for them; a member who has not agreed stays sandboxed");
  const [o, a] = await Promise.all([signedIn(ctx, w.ownerAcct, "owner"), signedIn(ctx, w.agreesAcct, "agrees")]);
  await Promise.all([openDoc(o, docId), openDoc(a, docId)]);
  await expectChart(o, BLOCKED, "the owner's page before turning it on");
  await decide(o, `Run it for ${w.team.name}`);
  await expectChart(o, drawn(1), "the owner's page once it is on");
  await expectChart(a, BLOCKED, "a member's page before they agree");

  ctx.step("the member agrees in their dialog: it runs, and a reload loads it once, unsandboxed");
  await decide(a, `Agree for ${w.team.name}`);
  await expectChart(a, drawn(1), "a member's page once they agree");
  assert.deepEqual((await readDoc(target, `teams/${w.team.teamId}`)).scripts, [w.agreesAcct.email.toLowerCase()], "exactly their own agreement");
  const loads = a.watchFrameLoads(docId);
  await openDoc(a, docId);
  await expectChart(a, drawn(1), "the member's reloaded page");
  await loads.stop();
  assert.deepEqual(loads.summary().map((l) => l.sandbox), [null], "exactly one load, without a sandbox");

  ctx.step("the run address: unlocked for the owner and the member who agreed, locked for the one who did not");
  assert.equal(await runAddress(w.owner.http, docId, "v1", "owner"), ANCESTORS, "the owner, whose choice it was");
  assert.equal(await runAddress(w.agrees.http, docId, "v1", "agrees"), ANCESTORS, "the member who agreed");
  assert.equal(await runAddress(w.waits.http, docId, "v1", "waits"), `${LOCK}; ${ANCESTORS}`, "a member who has not agreed is locked out");
});

scenario("A55.2 a new version stops a team's scripts until its owner's one press, and an agreement ends when it is taken back or its member leaves", LOCAL, async (ctx) => {
  ctx.step("the page is on for the team, and one member has agreed");
  const w = await world(ctx);
  const { docId } = w.doc;
  await shareWithTeam(ctx, w);
  const agree = async (value) => answered(await w.agrees.http.postJson("/team", { op: "scripts", teamId: w.team.teamId, agree: value }), "POST /team scripts");
  assert.equal((await trust(w.owner.http, { docId, team: w.team.teamId, versionId: "v1", trusted: true }, "turning it on")).status, 200);
  assert.equal((await agree(true)).status, 200);
  precondition((await runAddress(w.agrees.http, docId, "v1", "agrees")) === ANCESTORS, "it runs for the member who agreed");

  ctx.step("the owner's own upload of v2 runs for nobody, and the team is only remembered");
  const up = await updateUpload(w.owner.http, docId, { body: PAGE(2), baseVersion: "v1", expect: 200, timeoutMs: FN_MS });
  precondition(up.json?.versionId === "v2", `v2 was published (got ${up.json?.versionId})`);
  const rec = await readDoc(target, `docs/${docId}`);
  assert.deepEqual([rec.trustedTeams, rec.trustedTeamsBefore], [undefined, [w.team.teamId]], "the new version runs for no team");
  assert.equal(await runAddress(w.agrees.http, docId, "v2", "agrees"), `${LOCK}; ${ANCESTORS}`, "the member who agreed, on the new version");

  ctx.step("one press in the owner's banner runs it again, and the member is not asked again");
  const [o, a] = await Promise.all([signedIn(ctx, w.ownerAcct, "owner"), signedIn(ctx, w.agreesAcct, "agrees")]);
  await Promise.all([openDoc(o, docId), openDoc(a, docId)]);
  await Promise.all([expectChart(o, BLOCKED, "the owner's page at v2"), expectChart(a, BLOCKED, "the member's page at v2")]);
  await o.page.getByRole("button", { name: `Run them for ${w.team.name}`, exact: true }).click({ timeout: UI_MS });
  await Promise.all([expectChart(o, drawn(2), "the owner's page after one press"), expectChart(a, drawn(2), "the member's page, unasked")]);

  ctx.step("the member takes it back on the team's page, and the document is blocked for them again");
  await a.goto(`/teams/${w.team.teamId}`, { timeout: UI_MS });
  await a.page.getByRole("button", { name: "Stop running them" }).click({ timeout: UI_MS });
  await eventually(async () => {
    assert.deepEqual((await readDoc(target, `teams/${w.team.teamId}`)).scripts, [], "nobody's agreement is left");
    return true;
  }, { timeout: UI_MS, message: "the agreement is taken back" });
  await openDoc(a, docId);
  await expectChart(a, BLOCKED, "the member's page after taking it back");

  ctx.step("agreeing again, leaving and being added again: the agreement went with the membership");
  assert.equal((await agree(true)).status, 200);
  assert.equal(answered(await w.agrees.http.postJson("/team-members", { teamId: w.team.teamId, leave: true }), "leaving").status, 200);
  await teamMembers(w.owner.http, w.team, { add: [w.agreesAcct], timeoutMs: FN_MS });
  assert.deepEqual((await readDoc(target, `teams/${w.team.teamId}`)).scripts, [], "added again, they are asked again");
  assert.equal(await runAddress(w.agrees.http, docId, "v2", "agrees"), `${LOCK}; ${ANCESTORS}`, "the member who came back");
});
