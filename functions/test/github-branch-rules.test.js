// SPDX-License-Identifier: Apache-2.0
// The branch op: whether GitHub holds pushes to a branch to rules, asked before connecting (SPEC §27).

const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { generateKeyPairSync } = require("node:crypto");
const { Timestamp } = require("firebase-admin/firestore");
const { fakeFirestore, withFakeAdmin, invoke } = require("./fakes.js");
const { fakeGithub } = require("./github-fake.js");
const { setTransport } = require("../lib/lib/github/client.js");
const http = require("../lib/index.js");

const ENV = {
  BIKESHED_GITHUB_SYNC: "everyone",
  BIKESHED_GITHUB_APP_ID: "1",
  BIKESHED_GITHUB_CLIENT_ID: "Iv1.client",
  BIKESHED_GITHUB_APP_SLUG: "bikeshed-test",
  GITHUB_WEBHOOK_SECRET: "hook",
  GITHUB_APP_PRIVATE_KEY: generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs1", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } }).privateKey,
  GITHUB_CLIENT_SECRET: "client-secret",
};
const KEYS = [...Object.keys(ENV), "FUNCTIONS_EMULATOR", "BIKESHED_SUPERADMINS"];
const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
beforeEach(() => {
  Object.assign(process.env, ENV);
  delete process.env.FUNCTIONS_EMULATOR;
  delete process.env.BIKESHED_SUPERADMINS;
});
afterEach(() => {
  setTransport(null);
  for (const [k, v] of Object.entries(saved)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
});

const ANA = { uid: "u-ana", email: "ana@example.com", email_verified: true };
const BEN = { uid: "u-ben", email: "ben@example.com", email_verified: true };
const idTokens = { "ana-id": ANA, "ben-id": BEN };
const at = Timestamp.fromMillis(1);
const VERIFIED = "v".repeat(43);
const REPO = { id: 101, fullName: "ana-gh/notes", private: true, visibility: "private", defaultBranch: "main", installationId: 7 };
const LINK = {
  [`githubLinks/${VERIFIED}`]: {
    uid: "u-ana", folderId: "handbook", createdAt: Timestamp.fromMillis(Date.now()), expireAt: Timestamp.fromMillis(Date.now() + 30 * 60 * 1000),
    claimedAt: at, verified: { githubUserId: 4242, login: "ana-gh", repos: [REPO] },
  },
};
const GITHUB = (extra = {}) => ({
  installations: [{ id: 7, account: { login: "ana-gh" } }],
  repos: { 7: [{ id: 101, full_name: "ana-gh/notes", private: true, visibility: "private", default_branch: "main", permissions: { push: true, pull: true } }] },
  branches: { 101: { main: "s1", open: "s2", "release/1.0": "s3", shielded: "s4", ruled: "s5" } },
  ...extra,
});

function world(github = GITHUB()) {
  const { db, store } = fakeFirestore({ ...LINK });
  const gh = fakeGithub(github);
  setTransport(gh.transport);
  const post = (body, { as = "ana-id", headers = {} } = {}) =>
    withFakeAdmin({ db, idTokens, sessions: {}, users: {} }, () =>
      invoke(http.github, {
        method: "POST", path: "/github", body,
        headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", ...(as ? { authorization: `Bearer ${as}` } : {}), ...headers },
      }));
  return { store, gh, post };
}
const ask = (extra = {}) => ({ op: "branch", state: VERIFIED, repoId: 101, branch: "main", ...extra });
const reads = (w) => w.gh.requests.filter((r) => r.method === "GET" && /\/repos\/ana-gh\/notes\/(rules\/)?branches\//.test(r.path)).map((r) => r.path);

test("branch: a branch with no rules and no protection is false", async () => {
  const w = world();
  const r = await w.post(ask({ branch: "open" }));
  assert.deepEqual({ status: r.status, body: r.body }, { status: 200, body: { rules: false } });
  assert.deepEqual(reads(w), ["/repos/ana-gh/notes/rules/branches/open", "/repos/ana-gh/notes/branches/open"]);
});

test("branch: rules that apply to the branch say true, and the second read is not needed", async () => {
  const w = world(GITHUB({ ruled: { 101: { ruled: [{ type: "pull_request" }] } } }));
  const r = await w.post(ask({ branch: "ruled" }));
  assert.deepEqual(r.body, { rules: true });
  assert.deepEqual(reads(w), ["/repos/ana-gh/notes/rules/branches/ruled"]);
});

test("branch: rules that can't refuse a fast-forward push of a Verified commit say false, even with the protected flag a ruleset sets; any other type, or one GitHub adds later, says true", async () => {
  const harmless = ["non_fast_forward", "deletion", "creation", "required_linear_history", "required_signatures"];
  for (const type of harmless) {
    const w = world(GITHUB({ ruled: { 101: { ruled: [{ type }] } }, guarded: { 101: { ruled: true } } }));
    assert.deepEqual((await w.post(ask({ branch: "ruled" }))).body, { rules: false }, type);
  }
  const all = world(GITHUB({ ruled: { 101: { ruled: harmless.map((type) => ({ type, ruleset_id: 9 })) } }, guarded: { 101: { ruled: true } } }));
  assert.deepEqual((await all.post(ask({ branch: "ruled" }))).body, { rules: false }, "the five together");
  assert.deepEqual(reads(all), ["/repos/ana-gh/notes/rules/branches/ruled"], "with rules there, the protected flag is not read");
  for (const type of ["update", "pull_request", "required_status_checks", "merge_queue", "commit_message_pattern", "max_file_size", "something_new", undefined]) {
    const w = world(GITHUB({ ruled: { 101: { ruled: [{ type: "deletion" }, { type }] } } }));
    assert.deepEqual((await w.post(ask({ branch: "ruled" }))).body, { rules: true }, String(type));
  }
});

test("branch: a protected flag alone says true", async () => {
  const w = world(GITHUB({ guarded: { 101: { shielded: true } } }));
  assert.deepEqual((await w.post(ask({ branch: "shielded" }))).body, { rules: true });
});

test("branch: a name with a slash keeps it, each segment encoded", async () => {
  const w = world(GITHUB({ ruled: { 101: { "release/1.0": [{ type: "pull_request" }] } } }));
  assert.deepEqual((await w.post(ask({ branch: "release/1.0" }))).body, { rules: true });
  assert.deepEqual(reads(w), ["/repos/ana-gh/notes/rules/branches/release/1.0"]);
  const odd = world(GITHUB({ branches: { 101: { "a b/c#d": "s9" } }, guarded: { 101: { "a b/c#d": true } } }));
  assert.deepEqual((await odd.post(ask({ branch: "a b/c#d" }))).body, { rules: true });
  assert.ok(reads(odd).includes("/repos/ana-gh/notes/branches/a%20b/c%23d"), reads(odd).join());
});

test("branch: a branch GitHub does not have is false, and connecting is what says so", async () => {
  const w = world();
  assert.deepEqual((await w.post(ask({ branch: "nope" }))).body, { rules: false });
});

test("branch: GitHub failing is a 502 in our words, not a false", async () => {
  const w = world(GITHUB({ fail: { "/repos/ana-gh/notes/rules/": 500 } }));
  const r = await w.post(ask());
  assert.deepEqual({ status: r.status, body: r.body }, { status: 502, body: { error: "GitHub didn't answer. Try again in a moment." } });
});

test("branch: refusals, each before GitHub is asked", async () => {
  const w = world();
  const answer = async (body, opts) => { const r = await w.post(body, opts); return [r.status, r.body]; };
  assert.deepEqual(await answer(ask(), { as: null }), [401, { error: "Sign in to continue." }]);
  assert.deepEqual(await answer(ask(), { as: "forged" }), [401, { error: "Sign in to continue." }]);
  assert.equal((await answer(ask(), { headers: { "sec-fetch-site": "cross-site" } }))[0], 403);
  assert.equal((await answer(ask(), { as: "ben-id" }))[0], 404, "another account's link");
  assert.equal((await answer(ask({ state: "x".repeat(43) })))[0], 404, "no such link");
  assert.equal((await answer(ask({ repoId: 999 })))[0], 409, "a repository the link did not verify");
  assert.equal((await answer(ask({ repoId: "101" })))[0], 400);
  assert.equal((await answer(ask({ branch: "" })))[0], 400);
  assert.equal((await answer(ask({ branch: "a\nb" })))[0], 400);
  assert.deepEqual(reads(w), []);
  process.env.BIKESHED_GITHUB_SYNC = "superadmins";
  assert.deepEqual(await answer(ask()), [404, undefined], "the flag's bare 404");
  assert.deepEqual(reads(w), []);
});

test("branch: GitHub's 403 where the plan has no rulesets reads as none, and the branch's own flag decides; a 403 that asks for a wait is still a 502", async () => {
  const forbidden = { status: 403, body: JSON.stringify({ message: "Upgrade to GitHub Pro or make this repository public to enable this feature." }) };
  const w = world(GITHUB({ fail: { "/repos/ana-gh/notes/rules/": forbidden } }));
  assert.deepEqual(await w.post(ask({ branch: "open" })).then((r) => [r.status, r.body]), [200, { rules: false }]);
  const flagged = world(GITHUB({ fail: { "/repos/ana-gh/notes/rules/": forbidden }, guarded: { 101: { shielded: true } } }));
  assert.deepEqual((await flagged.post(ask({ branch: "shielded" }))).body, { rules: true });
  const limited = world(GITHUB({ fail: { "/repos/ana-gh/notes/rules/": { status: 403, headers: { "retry-after": "60" } } } }));
  assert.equal((await limited.post(ask({ branch: "open" }))).status, 502);
});

test("branch: a rule on making branches counts for one connecting is to make, and not for one that is there", async () => {
  const github = GITHUB({ ruled: { 101: { drafts: [{ type: "creation" }] } } });
  assert.deepEqual((await world(github).post(ask({ branch: "drafts", newBranch: true }))).body, { rules: true });
  assert.deepEqual((await world(github).post(ask({ branch: "drafts" }))).body, { rules: false });
});
