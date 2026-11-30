// SPDX-License-Identifier: Apache-2.0
// A33 Review stacks: the logins table, the fixed accounts signing in with the known password, and a fresh sign-up through the stack's Mailpit (SPEC §1, §14, §12).

/**
 * What a person handed a review stack does first, on a stack started with
 * `stack up --review` (lib/review.mjs, specs/review/seed.spec.mjs):
 *
 *   A33.1  `stack logins <runId>` prints the table the seed left: the origin,
 *          the sign-in page, Mailpit, the Auth emulator's reset mail, and
 *          every fixed account with the one review password. Each address
 *          it names answers, and the password it prints is reviewPassword()
 *   A33.2  each fixed account in the table signs in at /signup, in a
 *          browser of its own, with exactly the email and password printed,
 *          and lands signed in (POST /session ok, __session stored)
 *   A33.3  a person new to the stack signs up at /signup with the form's own
 *          Create account, presses Send me a code, reads the code from the
 *          Mailpit the table names (one message, held 10 s), types it, and
 *          lands on / signed in: /verify/complete verified, the next POST
 *          /session ok, __session stored, the account verified
 *
 * A stack that was not seeded for review has no table: every case is then
 * a SKIP with that reason, never a failure.
 *
 * Negative controls, each a copy of this spec with a bug planted, run
 * attached with --spec-file and seen red: A33.1 with E2E_REVIEW_PASSWORD
 * set to another password than the seed's; A33.2 signing in with a password
 * the table did not print; A33.3 typing a code that is not the one Mailpit
 * holds.
 */

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { after } from "node:test";
import { answered, currentTarget, precondition, scenario } from "../../lib/test.mjs";
import { localEmail, passwordFor, reviewPassword } from "../../lib/accounts.mjs";
import { appendLedger } from "../../lib/ledger.mjs";
import { adminFor, closeAdmin, readDoc } from "../../lib/admin.mjs";
import { eventually } from "../../lib/assert.mjs";
import { mailbox } from "../../lib/mail/reader.mjs";
import { readReview } from "../../lib/review.mjs";
import { E2E_DIR } from "../../lib/paths.mjs";

const target = currentTarget();
after(() => (target ? closeAdmin(target) : undefined));

const SECOND = 1000;
/** A wait on the server's answer: past Hosting's 60 s cut-off, so a stalled function ends in its own 504. */
const ANSWER_MS = 120 * SECOND;
const CASE_MS = 360 * SECOND;
export const E2E_FILE_TIMEOUT_MS = 3 * CASE_MS;

const LOCAL = {
  tiers: ["local"],
  needs: ["mailpit"],
  timeoutMs: CASE_MS,
  inconclusiveOnCaseTimeout: true,
  inconclusiveOnRequestStall: true,
};

/** notify.ts's subject for a verification code. */
const CODE_SUBJECT = /^(\d{6}) is your Bikeshed verification code$/;

/** The review record the seed left beside the stack's record, or null (not a review stack). */
function review() {
  const dir = target?.stack?.stackDir;
  return dir ? readReview(dir) : null;
}

/** SKIP the case when the stack was never seeded for review; true when it was skipped. */
function notReview(ctx) {
  if (review()) return false;
  ctx.t.skip("not a review stack: no review.json beside its record (start one with stack up --review)");
  return true;
}

/** `node e2e/run.mjs stack logins <runId>`, as a person runs it: {code, stdout, stderr}. */
function logins(runId) {
  const r = spawnSync(process.execPath, [join(E2E_DIR, "run.mjs"), "stack", "logins", runId], { encoding: "utf8", timeout: 60 * SECOND });
  return { code: r.status, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
}

/**
 * The table as printed, read back: its labelled addresses and its account
 * rows (`  <Label> <email> <password>`), each exactly as a person copies it.
 */
function parseTable(text) {
  const field = (label) => new RegExp(`^ {2}${label} +(\\S+)`, "m").exec(text)?.[1] ?? null;
  const accounts = [...text.matchAll(/^ {2}(\S+) +(\S+@example\.com) +(\S+)$/gm)].map((m) => ({ label: m[1], email: m[2], password: m[3] }));
  return { open: field("Open"), signIn: field("Sign in"), mail: field("Mail"), resetMail: field("Reset mail"), accounts };
}

function noPageErrors(users) {
  for (const u of users) assert.deepEqual(u.log.errors.map((e) => e.message), [], `${u.name}: uncaught page errors`);
}

// --- A33.1 ----------------------------------------------------------------------

scenario("A33.1 stack logins prints the review table: origin, sign-in page, Mailpit, reset mail and every fixed account with the review password, and each address answers", LOCAL, async (ctx) => {
  if (notReview(ctx)) return;
  const seeded = review();

  ctx.step(`node e2e/run.mjs stack logins ${target.runId}`);
  const out = logins(target.runId);
  ctx.ev.text("stack-logins", `${out.stdout}\n--- stderr ---\n${out.stderr}`);
  assert.equal(out.code, 0, `stack logins exited ${out.code}: ${out.stderr.slice(-400)}`);
  const table = parseTable(out.stdout);
  assert.ok(out.stdout.startsWith(`Review stack ${target.runId}\n`), `the table names its stack first: ${JSON.stringify(out.stdout.slice(0, 80))}`);

  ctx.step("its addresses are the stack's own");
  assert.deepEqual(
    { open: table.open, signIn: table.signIn, mail: table.mail, resetMail: table.resetMail },
    {
      open: target.origin,
      signIn: `${target.origin}/signup`,
      mail: target.mail.mailpitUrl,
      resetMail: `http://127.0.0.1:${target.stack.ports.auth}/emulator/v1/projects/${target.projectId}/oobCodes`,
    },
    "the table's Open, Sign in, Mail and Reset mail lines",
  );

  ctx.step("it lists the three fixed accounts, each with the review password");
  const password = reviewPassword();
  assert.deepEqual(
    table.accounts.map((a) => ({ email: a.email, password: a.password })),
    [
      { email: "superadmin@example.com", password },
      { email: "pat@example.com", password },
      { email: "sam@example.com", password },
    ],
    "the table's account rows",
  );
  assert.deepEqual(table.accounts.map((a) => a.email), seeded.accounts.map((a) => a.email), "the table is the seed's record");

  ctx.step("every address it prints answers");
  const http = ctx.http({ actor: "reviewer", timeoutMs: ANSWER_MS, cutoffError: true });
  const page = answered(await http.get(table.signIn), "GET /signup");
  assert.equal(page.status, 200, `the sign-in page: ${page.status}`);
  const mail = await http.get(`${table.mail}/api/v1/info`);
  assert.equal(mail.status, 200, `Mailpit's API at the printed address: ${mail.status}`);
  const reset = await http.get(table.resetMail);
  assert.equal(reset.status, 200, `the reset-mail address: ${reset.status}`);
  assert.ok(Array.isArray(reset.json?.oobCodes), `the reset-mail address lists the Auth emulator's codes: ${reset.text.slice(0, 200)}`);
  for (const link of seeded.links ?? []) {
    const r = answered(await http.get(link.url), `GET ${link.url}`);
    assert.equal(r.status, 200, `${link.label}: ${link.url} answered ${r.status}`);
  }
});

// --- A33.2 ----------------------------------------------------------------------

scenario("A33.2 each fixed account in the table signs in at /signup with exactly the printed email and password, and lands signed in", LOCAL, async (ctx) => {
  if (notReview(ctx)) return;
  const out = logins(target.runId);
  precondition(out.code === 0, `stack logins exited ${out.code}`);
  const { accounts } = parseTable(out.stdout);
  precondition(accounts.length === 3, `the table lists three accounts: ${JSON.stringify(accounts.map((a) => a.email))}`);

  const users = [];
  for (const a of accounts) {
    ctx.step(`${a.label} signs in as ${a.email} with the printed password`);
    const u = await ctx.users.user({ name: a.label.toLowerCase() });
    users.push(u);
    const r = await u.signInUi(a.email, a.password, { timeout: ANSWER_MS });
    assert.deepEqual({ status: r.status, httpStatus: r.httpStatus }, { status: "ok", httpStatus: r.already ? null : 200 }, `${a.email}: POST /session`);
    const cookie = await u.sessionCookie();
    assert.ok(cookie, `${a.email}: __session stored`);
    assert.notEqual(new URL(u.page.url()).pathname, "/signup", `${a.email}: the app left the sign-in page`);
    await u.page.locator(".app-header").getByRole("button", { name: "Sign out", exact: true }).waitFor({ state: "visible", timeout: 30 * SECOND });
  }
  noPageErrors(users);
});

// --- A33.3 ----------------------------------------------------------------------

scenario("A33.3 a fresh sign-up at /signup: Create account, Send me a code, the code from the stack's Mailpit, Confirm, and the person lands on / signed in and verified", {
  ...LOCAL,
  needs: ["mailpit", "email", "admin-emulator"],
  effects: ["email:POST /verify/start"],
}, async (ctx) => {
  if (notReview(ctx)) return;
  const out = logins(target.runId);
  precondition(out.code === 0, `stack logins exited ${out.code}`);
  const table = parseTable(out.stdout);
  precondition(table.mail === target.mail.mailpitUrl, `the table's Mail is the stack's Mailpit: ${table.mail}`);
  const email = localEmail(target, "newcomer");
  const password = passwordFor(email);
  const box = mailbox(target, { http: ctx.http({ actor: "mailpit" }) });
  assert.deepEqual(await box.find({ to: email }), [], "nothing for the new address before sign-up");

  ctx.step(`${email} opens the printed sign-in page and chooses Create an account`);
  const u = await ctx.users.user({ name: "newcomer" });
  await u.page.goto(table.signIn, { waitUntil: "load", timeout: ANSWER_MS });
  await u.page.getByRole("button", { name: "Create an account", exact: true }).click();
  const create = u.page.getByRole("button", { name: "Create account", exact: true });
  await create.waitFor({ state: "visible", timeout: 15 * SECOND });
  await u.page.fill("#auth-email", email);
  await u.page.fill("#auth-password", password);
  await eventually(async () => create.isEnabled(), { timeout: 30 * SECOND, interval: 250, message: "Create account enabled for a password the policy accepts" });

  ctx.step("Create account: the account exists, unverified, and the page asks to verify the address");
  const mark = u.responseMark();
  await create.click();
  const signUp = await u.waitForResponse((e) => e.method === "POST" && /\/accounts:signUp$/.test(e.path), { since: mark, timeout: ANSWER_MS });
  const created = await signUp.response.json().catch(() => null);
  precondition(signUp.status === 200 && typeof created?.localId === "string", `accounts:signUp answered ${signUp.status}`);
  appendLedger(target, { kind: "account", role: "newcomer", email, uid: created.localId, tier: "local", verified: false, via: "browser-signup" });
  const first = answered(await u.waitForResponse((e) => e.method === "POST" && e.path === "/session", { since: mark, timeout: ANSWER_MS }), "the first POST /session");
  assert.deepEqual(await first.response.json().catch(() => null), { status: "unverified" }, "a new account is unverified until its code");
  await u.page.locator(".auth-step[aria-current=step]", { hasText: "3. Verify" }).waitFor({ state: "visible", timeout: 30 * SECOND });
  assert.equal(await u.sessionCookie(), null, "no __session before the code");

  ctx.step("Send me a code: one message reaches the stack's Mailpit, held 10 s");
  const sendMark = u.responseMark();
  await u.page.getByRole("button", { name: "Send me a code", exact: true }).click();
  const start = answered(await u.waitForResponse((e) => e.method === "POST" && e.path === "/verify/start", { since: sendMark, timeout: ANSWER_MS }), "POST /verify/start");
  assert.equal(start.status, 200, `POST /verify/start: ${start.status}`);
  const { messages } = await box.expectMail({ to: email, count: 1, timeout: 60 * SECOND });
  const code = CODE_SUBJECT.exec(messages[0].Subject)?.[1];
  precondition(code, `the message is a code: ${JSON.stringify(messages[0].Subject)}`);

  ctx.step("type the code and Confirm: verified, and the next POST /session is ok");
  await u.page.fill("#verify-code", code);
  const confirmMark = u.responseMark();
  await u.page.getByRole("button", { name: "Confirm", exact: true }).click();
  const done = answered(await u.waitForResponse((e) => e.method === "POST" && e.path === "/verify/complete", { since: confirmMark, timeout: ANSWER_MS }), "POST /verify/complete");
  assert.deepEqual({ status: done.status, body: await done.response.json().catch(() => null) }, { status: 200, body: { verified: true, email } }, "POST /verify/complete");
  const session = answered(await u.waitForResponse((e) => e.method === "POST" && e.path === "/session", { since: done.seq, timeout: ANSWER_MS }), "POST /session after the code");
  assert.deepEqual(await session.response.json().catch(() => null), { status: "ok" }, "the next POST /session");

  ctx.step("the person lands on / signed in, holding __session, and the account is verified");
  await u.poll(() => new URL(u.page.url()).pathname === "/", { timeout: ANSWER_MS, what: "landing on / after the code" });
  assert.ok(await u.sessionCookie(), "__session stored");
  // app/src/components/Header.tsx: Account and Sign out show only once the session is ready.
  await u.page.locator(".app-header").getByRole("button", { name: "Sign out", exact: true }).waitFor({ state: "visible", timeout: 30 * SECOND });
  assert.equal((await adminFor(target).auth.getUser(created.localId)).emailVerified, true, "the account is verified");
  const record = await readDoc(target, `users/${created.localId}`);
  assert.equal(record?.email, email, "users/{uid} names the address");
  assert.equal((await box.find({ to: email })).length, 1, "still exactly one message");
  noPageErrors([u]);
});
