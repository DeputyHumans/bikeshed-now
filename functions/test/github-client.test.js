// SPDX-License-Identifier: Apache-2.0
// The GitHub client: its tokens, its errors, its pagination and the limits on every request (SPEC §27).

const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { fakeGithub } = require("./github-fake.js");
const gh = require("../lib/lib/github/client.js");

const KEYS = crypto.generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { type: "pkcs1", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});

const ENV = ["GITHUB_APP_PRIVATE_KEY", "GITHUB_CLIENT_SECRET", "BIKESHED_GITHUB_APP_ID", "BIKESHED_GITHUB_CLIENT_ID", "BIKESHED_GITHUB_API_BASE", "BIKESHED_GITHUB_WEB_BASE", "FUNCTIONS_EMULATOR"];
let saved;
beforeEach(() => {
  saved = Object.fromEntries(ENV.map((k) => [k, process.env[k]]));
  process.env.GITHUB_APP_PRIVATE_KEY = KEYS.privateKey;
  process.env.GITHUB_CLIENT_SECRET = "client-secret-value";
  process.env.BIKESHED_GITHUB_APP_ID = "12345";
  process.env.BIKESHED_GITHUB_CLIENT_ID = "Iv1.client";
  delete process.env.BIKESHED_GITHUB_API_BASE;
  delete process.env.BIKESHED_GITHUB_WEB_BASE;
  delete process.env.FUNCTIONS_EMULATOR;
  gh.setTransport(null);
});
afterEach(() => {
  for (const k of ENV) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
  gh.setTransport(null);
});

function app(extra) {
  const fake = fakeGithub({
    installations: [{ id: 7, account: { login: "acme" } }],
    repos: { 7: [{ id: 99, full_name: "acme/docs", private: true, default_branch: "main", permissions: { push: true } }] },
    ...extra,
  });
  gh.setTransport(fake.transport);
  return fake;
}

const decode = (part) => JSON.parse(Buffer.from(part, "base64url").toString());

test("the App's JWT verifies with the public key, and its claims and timing are exact", () => {
  const jwt = gh.appJwt("12345", KEYS.privateKey, 1_000_000);
  const [h, c, s] = jwt.split(".");
  assert.deepEqual(decode(h), { alg: "RS256", typ: "JWT" });
  assert.deepEqual(decode(c), { iat: 1_000_000 - 60, exp: 1_000_000 + 540, iss: "12345" });
  assert.equal(crypto.verify("RSA-SHA256", Buffer.from(`${h}.${c}`), KEYS.publicKey, Buffer.from(s, "base64url")), true);
  assert.equal(crypto.verify("RSA-SHA256", Buffer.from(`${h}.${c}x`), KEYS.publicKey, Buffer.from(s, "base64url")), false);
  assert.doesNotMatch(jwt, /[+/=]/);
});

test("an installation token names exactly one repository and the four permissions, signed by the App", async () => {
  const fake = app();
  const token = await gh.installationToken(7, 99);
  assert.match(token, /^ghs_fake_7_/);
  const [req] = fake.requests;
  assert.equal(req.method, "POST");
  assert.equal(req.url, "https://api.github.com/app/installations/7/access_tokens");
  assert.deepEqual(req.json, {
    repository_ids: [99],
    permissions: { contents: "write", pull_requests: "write", statuses: "write", metadata: "read" },
  });
  const jwt = req.headers.Authorization.replace("Bearer ", "");
  const [h, c, s] = jwt.split(".");
  assert.equal(decode(c).iss, "12345");
  assert.equal(crypto.verify("RSA-SHA256", Buffer.from(`${h}.${c}`), KEYS.publicKey, Buffer.from(s, "base64url")), true);
});

test("the second call is served from the cache, and one near expiry is fetched again", async () => {
  const fake = app();
  const a = await gh.installationToken(7, 99);
  const b = await gh.installationToken(7, 99);
  assert.equal(a, b);
  assert.equal(fake.requests.length, 1);
  // Four minutes left is inside the five-minute margin.
  fake.state.tokenLife = 6 * 60 * 1000;
  gh.setTransport(fake.transport);
  const six = await gh.installationToken(7, 99);
  assert.equal(await gh.installationToken(7, 99), six, "six minutes left is outside the margin, so it is reused");
  assert.equal(fake.requests.length, 2);
  fake.state.tokenLife = 4 * 60 * 1000;
  gh.setTransport(fake.transport);
  const c = await gh.installationToken(7, 99);
  const d = await gh.installationToken(7, 99);
  assert.notEqual(c, d);
  fake.state.tokenLife = 60 * 60 * 1000;
  const e = await gh.installationToken(7, 99);
  assert.notEqual(d, e);
  assert.equal(await gh.installationToken(7, 99), e);
});

test("setTransport empties the cache, and another repository has its own token", async () => {
  const fake = app();
  fake.state.repos[7].push({ id: 100, full_name: "acme/other", permissions: { push: true } });
  const a = await gh.installationToken(7, 99);
  const b = await gh.installationToken(7, 100);
  assert.notEqual(a, b);
  gh.setTransport(fake.transport);
  assert.notEqual(await gh.installationToken(7, 99), a);
});

test("a request as the App itself carries a fresh JWT of its own, never an installation's token, and only a /-path", async () => {
  const fake = app();
  assert.deepEqual(await gh.appApi().get("/repos/acme/docs/installation"), { id: 7, account: { login: "acme" }, app_id: 1, target_type: "Organization" });
  const [req] = fake.requests;
  assert.equal(req.url, "https://api.github.com/repos/acme/docs/installation");
  const jwt = req.headers.Authorization.replace("Bearer ", "");
  const [h, c, s] = jwt.split(".");
  assert.equal(decode(c).iss, "12345");
  assert.equal(crypto.verify("RSA-SHA256", Buffer.from(`${h}.${c}`), KEYS.publicKey, Buffer.from(s, "base64url")), true);
  assert.equal(req.headers["User-Agent"], "bikeshed");
  await assert.rejects(gh.appApi().get("/repos/acme/gone/installation"), (e) => e instanceof gh.GithubError && e.status === 404 && e.permanent);
  await assert.rejects(gh.appApi().get("@elsewhere.example/x"), (e) => e instanceof gh.GithubError && e.permanent);
  assert.equal(fake.requests.length, 2, "a path that is not one is never sent");
  process.env.GITHUB_APP_PRIVATE_KEY = "  ";
  await assert.rejects(gh.appApi().get("/repos/acme/docs/installation"), (e) => e instanceof gh.GithubError && e.permanent === true);
  assert.equal(fake.requests.length, 2, "no key, no request");
});

test("an installation token with no private key configured fails permanently without calling GitHub", async () => {
  const fake = app();
  process.env.GITHUB_APP_PRIVATE_KEY = "  ";
  await assert.rejects(gh.installationToken(7, 99), (e) => e instanceof gh.GithubError && e.permanent === true);
  assert.equal(fake.requests.length, 0);
});

test("exchangeCode posts the form without a redirect_uri and returns the person's token", async () => {
  const fake = app({ codes: { abc: "ghu_person" } });
  assert.equal(await gh.exchangeCode("abc"), "ghu_person");
  const [req] = fake.requests;
  assert.equal(req.method, "POST");
  assert.equal(req.url, "https://github.com/login/oauth/access_token");
  assert.equal(req.headers.Accept, "application/json");
  assert.equal(req.headers["Content-Type"], "application/x-www-form-urlencoded");
  const form = new URLSearchParams(req.body);
  assert.deepEqual([...form.keys()].sort(), ["client_id", "client_secret", "code"]);
  assert.equal(form.get("client_id"), "Iv1.client");
  assert.equal(form.get("client_secret"), "client-secret-value");
  assert.equal(form.get("code"), "abc");
});

test("a 200 that carries an error is a permanent GithubError, and says nothing secret", async () => {
  app({ codes: {} });
  await assert.rejects(gh.exchangeCode("stale-code-123"), (e) => {
    assert.ok(e instanceof gh.GithubError);
    assert.equal(e.permanent, true);
    assert.match(e.message, /bad_verification_code/);
    assert.doesNotMatch(e.message, /stale-code-123|client-secret-value/);
    return true;
  });
});

test("a refused code keeps only GitHub's error word, a fixed word that never holds the code, and anything else as unknown", async () => {
  const cases = [
    ["bad_verification_code", "bad_verification_code"],
    ["incorrect_client_credentials", "incorrect_client_credentials"],
    ["The code abc123 is wrong", "unknown"],
    ["Bad_Code", "unknown"],
    [42, "unknown"],
  ];
  for (const [error, word] of cases) {
    gh.setTransport(async () => ({ status: 200, headers: {}, body: JSON.stringify({ error, error_description: "The code abc123 passed is incorrect or expired." }) }));
    await assert.rejects(gh.exchangeCode("abc123"), (e) => {
      assert.ok(e instanceof gh.GithubError, String(error));
      assert.equal(e.refused, word, String(error));
      assert.equal(e.message, `GitHub refused the code: ${word}`, String(error));
      return true;
    });
  }
});

test("paged follows Link and joins each page, by key or as arrays", async () => {
  const fake = app({ perPage: 1 });
  fake.state.installations.push({ id: 8, account: { login: "two" } }, { id: 9, account: { login: "three" } });
  fake.state.users.tok = { id: 1, login: "me" };
  const api = gh.userApi("tok");
  const list = await api.paged("/user/installations?per_page=1", "installations");
  assert.deepEqual(list.items.map((i) => i.id), [7, 8, 9]);
  assert.equal(list.incomplete, false);
  assert.equal(fake.requests.length, 3);
  assert.equal(fake.requests[0].headers.Authorization, "Bearer tok");
  const plain = await api.paged("/user/installations/7/repositories?x=1", "repositories");
  assert.equal(plain.items.length, 1);
});

test("paged without a key joins array bodies", async () => {
  const pages = { 1: [1, 2], 2: [3], };
  gh.setTransport(async (req) => {
    const page = Number(new URL(req.url).searchParams.get("page") || 1);
    return { status: 200, headers: page < 2 ? { Link: `<https://api.github.com/x?page=${page + 1}>; rel="next", <https://api.github.com/x?page=9>; rel="last"` } : {}, body: JSON.stringify(pages[page]) };
  });
  assert.deepEqual(await gh.userApi("t").paged("/x"), { items: [1, 2, 3], incomplete: false });
});

test("paged stops at ten pages however many GitHub offers, and says the list is incomplete", async () => {
  let calls = 0;
  gh.setTransport(async (req) => {
    calls += 1;
    const page = Number(new URL(req.url).searchParams.get("page") || 1);
    return { status: 200, headers: { link: `<https://api.github.com/x?page=${page + 1}>; rel="next"` }, body: "[0]" };
  });
  const out = await gh.userApi("t").paged("/x");
  assert.equal(calls, 10);
  assert.equal(out.items.length, 10);
  assert.equal(out.incomplete, true);
});

test("paged whose tenth page is the last is complete", async () => {
  gh.setTransport(async (req) => {
    const page = Number(new URL(req.url).searchParams.get("page") || 1);
    return { status: 200, headers: page < 10 ? { link: `<https://api.github.com/x?page=${page + 1}>; rel="next"` } : {}, body: "[0]" };
  });
  assert.deepEqual(await gh.userApi("t").paged("/x"), { items: Array(10).fill(0), incomplete: false });
});

test("a path that does not start with / is refused before anything is sent, so no token can reach another host", async () => {
  let calls = 0;
  gh.setTransport(async () => {
    calls += 1;
    return { status: 200, headers: {}, body: "{}" };
  });
  for (const path of ["@evil.example/x", "evil.example/x", "", "repositories/1"]) {
    await assert.rejects(gh.userApi("t").get(path), (e) => e instanceof gh.GithubError && e.permanent, JSON.stringify(path));
    await assert.rejects(gh.installationApi(7, 99).paged(path), (e) => e instanceof gh.GithubError && e.permanent, JSON.stringify(path));
  }
  assert.equal(calls, 0);
});

test("forgetInstallationToken drops one cached token, so the next request asks for a new one", async () => {
  const fake = app();
  await gh.installationApi(7, 99).get("/repositories/99");
  await gh.installationApi(7, 99).get("/repositories/99");
  const minted = () => fake.requests.filter((r) => r.method === "POST").length;
  assert.equal(minted(), 1);
  gh.forgetInstallationToken(7, 99);
  await gh.installationApi(7, 99).get("/repositories/99");
  assert.equal(minted(), 2);
});

test("paged will not send the person's token to a next page on another host", async () => {
  let calls = 0;
  gh.setTransport(async () => {
    calls += 1;
    return { status: 200, headers: { link: '<https://evil.example/x?page=2>; rel="next"' }, body: "[1]" };
  });
  await assert.rejects(gh.userApi("t").paged("/x"), (e) => e instanceof gh.GithubError && e.permanent);
  assert.equal(calls, 1);
});

test("an installationApi gets its token on demand and sends it", async () => {
  const fake = app();
  const api = gh.installationApi(7, 99);
  const repo = await api.get("/repositories/99");
  assert.equal(repo.full_name, "acme/docs");
  assert.equal(fake.requests.length, 2);
  assert.match(fake.requests[1].headers.Authorization, /^Bearer ghs_fake_7_/);
  await api.get("/repositories/99");
  assert.equal(fake.requests.filter((r) => r.method === "POST").length, 1);
});

async function failing(status, headers = {}, body = JSON.stringify({ message: "nope" })) {
  gh.setTransport(async () => ({ status, headers, body }));
  try { await gh.userApi("t").get("/user"); } catch (e) { return e; }
  throw new Error("expected a failure");
}

test("401, 404 and 422, and a 403 with no rate-limit headers, are permanent", async () => {
  for (const status of [401, 404, 422, 403, 400]) {
    const e = await failing(status);
    assert.ok(e instanceof gh.GithubError, String(status));
    assert.equal(e.status, status);
    assert.equal(e.permanent, true, `${status} is permanent`);
    assert.equal(e.retryAfter, undefined);
  }
});

test("429, 5xx, and a 403 that is a rate limit are transient, with the wait GitHub names", async () => {
  for (const status of [429, 500, 502, 503]) {
    const e = await failing(status);
    assert.equal(e.permanent, false, `${status} is transient`);
  }
  const a = await failing(403, { "retry-after": "30" });
  assert.deepEqual([a.permanent, a.retryAfter], [false, 30]);
  const reset = Math.floor(Date.now() / 1000) + 120;
  const b = await failing(403, { "x-ratelimit-remaining": "0", "x-ratelimit-reset": String(reset) });
  assert.equal(b.permanent, false);
  assert.ok(b.retryAfter >= 118 && b.retryAfter <= 121, String(b.retryAfter));
  const c = await failing(429, { "Retry-After": "5" });
  assert.equal(c.retryAfter, 5);
  const d = await failing(403, { "x-ratelimit-remaining": "42" });
  assert.equal(d.permanent, true);
});

test("a network failure or timeout is transient with status 0, and says nothing of the request", async () => {
  gh.setTransport(async () => { throw new Error("connect ECONNRESET with secret ghu_abc"); });
  await assert.rejects(gh.userApi("ghu_abc").get("/user"), (e) => {
    assert.ok(e instanceof gh.GithubError);
    assert.deepEqual([e.status, e.permanent], [0, false]);
    assert.doesNotMatch(e.message, /ghu_abc/);
    return true;
  });
});

test("failure injection by path comes back as the classified error", async () => {
  const fake = app();
  fake.state.fail["/repositories/99"] = 500;
  const e = await gh.installationApi(7, 99).get("/repositories/99").catch((x) => x);
  assert.equal(e.permanent, false);
});

test("the overrides are honoured under the emulator and ignored everywhere else", () => {
  process.env.BIKESHED_GITHUB_API_BASE = "http://127.0.0.1:9/api/";
  process.env.BIKESHED_GITHUB_WEB_BASE = "http://127.0.0.1:9/web";
  assert.equal(gh.apiBase(), "https://api.github.com");
  assert.equal(gh.webBase(), "https://github.com");
  process.env.FUNCTIONS_EMULATOR = "false";
  assert.equal(gh.apiBase(), "https://api.github.com");
  process.env.FUNCTIONS_EMULATOR = "true";
  assert.equal(gh.apiBase(), "http://127.0.0.1:9/api");
  assert.equal(gh.webBase(), "http://127.0.0.1:9/web");
  delete process.env.BIKESHED_GITHUB_API_BASE;
  assert.equal(gh.apiBase(), "https://api.github.com");
});

async function withFetch(stub, run) {
  const nativeFetch = globalThis.fetch;
  const nativeTimeout = AbortSignal.timeout;
  const seen = { calls: [], timeouts: [] };
  AbortSignal.timeout = (ms) => { seen.timeouts.push(ms); return nativeTimeout.call(AbortSignal, ms); };
  globalThis.fetch = async (url, init) => { seen.calls.push({ url, init }); return stub(url, init); };
  try { return await run(seen); } finally { globalThis.fetch = nativeFetch; AbortSignal.timeout = nativeTimeout; }
}

test("the real transport times out after 10 s, refuses redirects, and sends the three GitHub headers", async () => {
  await withFetch(() => new Response("{}", { status: 200 }), async (seen) => {
    await gh.userApi("tok").get("/user");
    const { url, init } = seen.calls[0];
    assert.equal(url, "https://api.github.com/user");
    assert.equal(init.redirect, "error");
    assert.ok(init.signal instanceof AbortSignal);
    assert.deepEqual(seen.timeouts, [10_000]);
    assert.equal(init.headers["User-Agent"], "bikeshed");
    assert.equal(init.headers.Accept, "application/vnd.github+json");
    assert.equal(init.headers["X-GitHub-Api-Version"], "2022-11-28");
    assert.equal(init.headers.Authorization, "Bearer tok");
  });
});

test("the code exchange has the same limits, and asks for JSON", async () => {
  await withFetch(() => new Response('{"access_token":"ghu_x"}', { status: 200 }), async (seen) => {
    assert.equal(await gh.exchangeCode("c"), "ghu_x");
    const { init } = seen.calls[0];
    assert.equal(init.redirect, "error");
    assert.deepEqual(seen.timeouts, [10_000]);
    assert.equal(init.headers["User-Agent"], "bikeshed");
    assert.equal(init.headers.Accept, "application/json");
  });
});

test("the real transport refuses a response over 5 MB, by its length or by the bytes it reads", async () => {
  const big = "x".repeat(5 * 1024 * 1024 + 1);
  await withFetch(() => new Response("[]", { status: 200, headers: { "content-length": String(big.length) } }), async () => {
    await assert.rejects(gh.userApi("t").get("/x"), (e) => e instanceof gh.GithubError && /too large/.test(e.message) && e.permanent && e.tooLarge === true);
  });
  // No length declared: the bytes themselves are counted.
  await withFetch(() => new Response(new ReadableStream({ start(c) { c.enqueue(Buffer.from(big)); c.close(); } }), { status: 200 }), async () => {
    await assert.rejects(gh.userApi("t").get("/x"), (e) => e instanceof gh.GithubError && /too large/.test(e.message) && e.permanent && e.tooLarge === true);
  });
  await withFetch(() => new Response(JSON.stringify({ ok: true }), { status: 200 }), async () => {
    assert.deepEqual(await gh.userApi("t").get("/x"), { ok: true });
  });
});

test("a fetch that throws (a timeout, a reset or a refused connection) is a transient GithubError", async () => {
  await withFetch(() => { throw new TypeError("fetch failed"); }, async () => {
    await assert.rejects(gh.userApi("t").get("/x"), (e) => e instanceof gh.GithubError && e.status === 0 && !e.permanent);
  });
  // Each as Node 24's fetch rejects with it.
  const thrown = [
    new TypeError("fetch failed", { cause: Object.assign(new Error("other side closed"), { name: "SocketError", code: "UND_ERR_SOCKET" }) }),
    new TypeError("fetch failed", { cause: new Error("bad port") }),
    new DOMException("The operation was aborted due to timeout", "TimeoutError"),
  ];
  for (const error of thrown) {
    await withFetch(() => { throw error; }, async () => {
      await assert.rejects(gh.userApi("t").get("/x"), (e) => e instanceof gh.GithubError && e.status === 0 && !e.permanent, String(error.cause?.message ?? error.name));
    });
  }
});

test("a redirect the transport refuses is a lasting GithubError, since asking again gets the same one", async () => {
  // Node 24's fetch, with redirect: "error", rejects so for a 3xx.
  await withFetch(() => { throw new TypeError("fetch failed", { cause: new Error("unexpected redirect") }); }, async () => {
    await assert.rejects(gh.appApi().get("/repos/acme/old-name/installation"), (e) => e instanceof gh.GithubError && e.status === 0 && e.permanent && /redirect/.test(e.message));
    await assert.rejects(gh.userApi("t").get("/x"), (e) => e instanceof gh.GithubError && e.permanent);
  });
});

test("the fake serves branches and trees where GitHub does, and a tree is nested only when asked", async () => {
  const fake = app({
    branches: { 99: { main: "sha1", next: { sha: "c2", tree: "t2" } } },
    trees: { "99:sha1": { truncated: true, tree: [{ path: "a", type: "tree" }, { path: "a/b", type: "tree" }, { path: "a/b/notes.md", type: "blob" }, { path: "top.md", type: "blob" }] } },
  });
  const api = gh.installationApi(7, 99);
  assert.equal((await api.get("/repos/acme/docs/branches/main")).commit.sha, "sha1");
  assert.equal((await api.get("/repositories/99/branches/main")).commit.sha, "sha1");
  // A branch names its commit, and the commit its tree, as GitHub's answer does.
  assert.equal((await api.get("/repos/acme/docs/branches/main")).commit.commit.tree.sha, "sha1");
  const next = await api.get("/repos/acme/docs/branches/next");
  assert.deepEqual([next.commit.sha, next.commit.commit.tree.sha], ["c2", "t2"]);
  await assert.rejects(api.get("/repos/acme/docs/branches/nope"), (e) => e.status === 404);
  const deep = await api.get("/repos/acme/docs/git/trees/sha1?recursive=1");
  assert.deepEqual(deep.tree.map((e) => e.path), ["a", "a/b", "a/b/notes.md", "top.md"]);
  assert.equal(deep.truncated, true);
  const flat = await api.get("/repos/acme/docs/git/trees/sha1");
  assert.deepEqual(flat.tree.map((e) => e.path), ["a", "top.md"]);
  assert.equal(flat.truncated, false);
});

test("post and patch send a JSON body under the same limits as get", async () => {
  await withFetch(() => new Response('{"sha":"abc"}', { status: 201 }), async (seen) => {
    const api = gh.userApi("tok");
    assert.deepEqual(await api.post("/repos/acme/docs/git/blobs", { content: "hi", encoding: "utf-8" }), { sha: "abc" });
    assert.deepEqual(await api.patch("/repos/acme/docs/git/refs/heads/main", { sha: "d", force: false }), { sha: "abc" });
    const [a, b] = seen.calls;
    assert.equal(a.init.method, "POST");
    assert.equal(b.init.method, "PATCH");
    assert.equal(a.url, "https://api.github.com/repos/acme/docs/git/blobs");
    assert.deepEqual(JSON.parse(a.init.body), { content: "hi", encoding: "utf-8" });
    assert.deepEqual(JSON.parse(b.init.body), { sha: "d", force: false });
    for (const c of [a, b]) {
      assert.equal(c.init.headers["Content-Type"], "application/json");
      assert.equal(c.init.headers["User-Agent"], "bikeshed");
      assert.equal(c.init.headers.Authorization, "Bearer tok");
      assert.equal(c.init.redirect, "error");
    }
    assert.deepEqual(seen.timeouts, [10_000, 10_000]);
  });
  // A GET carries no body and no content type.
  await withFetch(() => new Response("{}", { status: 200 }), async (seen) => {
    await gh.userApi("tok").get("/user");
    assert.equal(seen.calls[0].init.body, undefined);
    assert.equal(seen.calls[0].init.headers["Content-Type"], undefined);
  });
});

test("a write may name a longer timeout, which the real transport uses; a read, or a timeout that is no number of milliseconds, keeps 10 s", async () => {
  await withFetch(() => new Response('{"sha":"abc"}', { status: 201 }), async (seen) => {
    const api = gh.userApi("tok");
    await api.post("/repos/acme/docs/git/blobs", { content: "x", encoding: "utf-8" }, { timeoutMs: 143_000 });
    await api.patch("/repos/acme/docs/git/refs/heads/main", { sha: "d", force: false }, { timeoutMs: 11_000 });
    await api.post("/repos/acme/docs/git/trees", { tree: [] }, { timeoutMs: 0 });
    await api.post("/repos/acme/docs/git/trees", { tree: [] }, { timeoutMs: Number.NaN });
    await api.post("/repos/acme/docs/git/trees", { tree: [] });
    await api.get("/user");
    assert.deepEqual(seen.timeouts, [143_000, 11_000, 10_000, 10_000, 10_000, 10_000]);
  });
});

test("a raw read may name a longer timeout, which the real transport uses, so a large file has the time its size needs", async () => {
  await withFetch(() => new Response(Buffer.from("x"), { status: 200 }), async (seen) => {
    const api = gh.userApi("tok");
    await api.raw("/repositories/99/git/blobs/abc", { maxBytes: 5, timeoutMs: 110_000 });
    await api.raw("/repositories/99/git/blobs/abc", { maxBytes: 5 });
    await api.raw("/repositories/99/git/blobs/abc", { maxBytes: 5, timeoutMs: Number.NaN });
    assert.deepEqual(seen.timeouts, [110_000, 10_000, 10_000]);
  });
});

test("post and patch refuse a path that does not start with a slash, and send nothing", async () => {
  const fake = app();
  const api = gh.installationApi(7, 99);
  for (const method of ["post", "patch"]) {
    await assert.rejects(api[method]("@elsewhere.example/x", {}), (e) => e instanceof gh.GithubError && e.permanent);
    await assert.rejects(api[method]("https://elsewhere.example/x", {}), (e) => e instanceof gh.GithubError && e.permanent);
  }
  assert.equal(fake.requests.length, 0);
});

test("post and patch answer 422 and 409 as lasting, 5xx and a rate limit as transient, with the wait named", async () => {
  const api = gh.userApi("t");
  for (const method of ["post", "patch"]) {
    for (const status of [422, 409, 404]) {
      gh.setTransport(async () => ({ status, headers: {}, body: JSON.stringify({ message: "Update is not a fast forward" }) }));
      const e = await api[method]("/x", {}).catch((x) => x);
      assert.ok(e instanceof gh.GithubError);
      assert.deepEqual([e.status, e.permanent, e.retryAfter], [status, true, undefined], `${method} ${status}`);
    }
    gh.setTransport(async () => ({ status: 502, headers: {}, body: "" }));
    assert.equal((await api[method]("/x", {}).catch((x) => x)).permanent, false);
    gh.setTransport(async () => ({ status: 403, headers: { "retry-after": "60" }, body: "{}" }));
    const a = await api[method]("/x", {}).catch((x) => x);
    assert.deepEqual([a.permanent, a.retryAfter], [false, 60]);
    const reset = Math.floor(Date.now() / 1000) + 90;
    gh.setTransport(async () => ({ status: 429, headers: { "x-ratelimit-remaining": "0", "x-ratelimit-reset": String(reset) }, body: "{}" }));
    const b = await api[method]("/x", {}).catch((x) => x);
    assert.equal(b.permanent, false);
    assert.ok(b.retryAfter >= 88 && b.retryAfter <= 91, String(b.retryAfter));
  }
});

test("an error from a write never carries the body that was sent or the token", async () => {
  gh.setTransport(async () => { throw new Error("reset while sending SECRET-FILE-CONTENT with ghs_tok"); });
  const e = await gh.userApi("ghs_tok").post("/x", { content: "SECRET-FILE-CONTENT" }).catch((x) => x);
  assert.ok(e instanceof gh.GithubError);
  assert.doesNotMatch(e.message, /SECRET|ghs_tok/);
  gh.setTransport(async () => ({ status: 422, headers: {}, body: JSON.stringify({ message: "Validation Failed" }) }));
  const f = await gh.userApi("ghs_tok").post("/x", { content: "SECRET-FILE-CONTENT" }).catch((x) => x);
  assert.doesNotMatch(f.message, /SECRET|ghs_tok/);
});

test("raw blob answers bytes, and refuses one over its cap", async () => {
  const bytes = Buffer.from([0xff, 0x00, 0xfe, 0x80, 0x0a]);
  const fake = app({ blobs: { "99:abc": bytes.toString("base64") } });
  const api = gh.userApi("t");
  const got = await api.raw("/repositories/99/git/blobs/abc", { maxBytes: 5 });
  assert.ok(Buffer.isBuffer(got));
  assert.deepEqual(got, bytes, "the bytes come back exactly, not as text");
  assert.equal(fake.requests[0].headers.Accept, "application/vnd.github.raw+json");
  await assert.rejects(api.raw("/repositories/99/git/blobs/abc", { maxBytes: 4 }), (e) => e instanceof gh.GithubError && e.permanent === true && e.tooLarge === true);
  await assert.rejects(api.raw("/repositories/99/git/blobs/none", { maxBytes: 5 }), (e) => e instanceof gh.GithubError && e.status === 404 && e.permanent === true);
  await assert.rejects(api.raw("repositories/99/git/blobs/abc", { maxBytes: 5 }), (e) => e instanceof gh.GithubError && /start with/.test(e.message));
});

test("the real transport reads a raw answer's bytes up to the cap named, not the 5 MB of a JSON answer", async () => {
  const six = Buffer.alloc(6 * 1024 * 1024, 0xab);
  await withFetch(() => new Response(six, { status: 200 }), async (seen) => {
    const got = await gh.userApi("t").raw("/x", { maxBytes: 7 * 1024 * 1024 });
    assert.equal(got.length, six.length);
    assert.equal(seen.calls[0].init.headers.Accept, "application/vnd.github.raw+json");
  });
  await withFetch(() => new Response(new ReadableStream({ start(c) { c.enqueue(six); c.close(); } }), { status: 200 }), async () => {
    await assert.rejects(gh.userApi("t").raw("/x", { maxBytes: 1024 }), (e) => e instanceof gh.GithubError && e.tooLarge === true && e.permanent);
  });
  await withFetch(() => new Response(six, { status: 200, headers: { "content-length": String(six.length) } }), async () => {
    await assert.rejects(gh.userApi("t").raw("/x", { maxBytes: 1024 }), (e) => e.tooLarge === true);
  });
});

test("a 403 saying \"secondary rate limit\" with no headers is transient and waits 60 s, and any other 403 or a 429 with its own header is untouched", async () => {
  const say = (message) => JSON.stringify({ message });
  const secondary = await failing(403, {}, say("You have exceeded a secondary rate limit. Please wait a few minutes before you try again."));
  assert.deepEqual([secondary.permanent, secondary.retryAfter], [false, 60]);
  const shouted = await failing(429, {}, say("SECONDARY RATE LIMIT"));
  assert.deepEqual([shouted.permanent, shouted.retryAfter], [false, 60]);
  const named = await failing(403, { "retry-after": "5" }, say("secondary rate limit"));
  assert.equal(named.retryAfter, 5, "a wait GitHub names is the one kept");
  const plain = await failing(403, {}, say("Resource not accessible by integration"));
  assert.deepEqual([plain.permanent, plain.retryAfter], [true, undefined]);
});

test("del sends a DELETE with no body under the same limits, and a 204 with nothing in it is success", async () => {
  await withFetch(() => new Response(null, { status: 204 }), async (seen) => {
    assert.equal(await gh.userApi("tok").del("/repos/acme/docs/git/refs/heads/bikeshed/x"), null);
    const { url, init } = seen.calls[0];
    assert.equal(init.method, "DELETE");
    assert.equal(url, "https://api.github.com/repos/acme/docs/git/refs/heads/bikeshed/x");
    assert.equal(init.body, undefined);
    assert.equal(init.redirect, "error");
    assert.equal(init.headers.Authorization, "Bearer tok");
    assert.deepEqual(seen.timeouts, [10_000]);
  });
  await withFetch(() => new Response('{"message":"Reference does not exist"}', { status: 422 }), async () => {
    await assert.rejects(gh.userApi("t").del("/x"), (e) => e instanceof gh.GithubError && e.status === 422 && e.permanent);
  });
  await withFetch(() => new Response("", { status: 502 }), async () => {
    await assert.rejects(gh.userApi("t").del("/x"), (e) => e instanceof gh.GithubError && !e.permanent);
  });
  await withFetch(() => { throw new TypeError("fetch failed", { cause: new Error("unexpected redirect") }); }, async () => {
    await assert.rejects(gh.userApi("t").del("/x"), (e) => e instanceof gh.GithubError && e.status === 0 && e.permanent && /redirect/.test(e.message));
  });
  await assert.rejects(gh.userApi("t").del("@elsewhere.example/x"), (e) => e instanceof gh.GithubError && e.permanent);
});
