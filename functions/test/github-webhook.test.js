// SPDX-License-Identifier: Apache-2.0
// GitHub's signed deliveries: verified over the raw bytes, then turned into kicks and nothing else (SPEC §27).

const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { createHmac } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { fakeFirestore, withFakeAdmin, invoke } = require("./fakes.js");
const { connectionId, kickId } = require("../lib/lib/github/ids.js");
const { verifySignature } = require("../lib/lib/github/webhook.js");
const http = require("../lib/index.js");

const SECRET = "whsec-test";
const ENV = {
  BIKESHED_GITHUB_SYNC: "everyone",
  BIKESHED_GITHUB_APP_ID: "1",
  BIKESHED_GITHUB_CLIENT_ID: "Iv1.x",
  BIKESHED_GITHUB_APP_SLUG: "app",
  GITHUB_WEBHOOK_SECRET: SECRET,
  GITHUB_APP_PRIVATE_KEY: "key",
  GITHUB_CLIENT_SECRET: "client",
};
const saved = Object.fromEntries(Object.keys(ENV).map((k) => [k, process.env[k]]));
beforeEach(() => Object.assign(process.env, ENV));
afterEach(() => { for (const [k, v] of Object.entries(saved)) if (v === undefined) delete process.env[k]; else process.env[k] = v; });

const sign = (raw, secret = SECRET) => "sha256=" + createHmac("sha256", secret).update(raw).digest("hex");
const CONN = connectionId(101, "main");
const seed = () => ({
  [`githubConnections/${CONN}`]: { repoId: 101, branch: "main", installationId: 7, state: "active" },
  [`githubConnections/${connectionId(101, "dev")}`]: { repoId: 101, branch: "dev", installationId: 7, state: "active" },
  [`githubConnections/${connectionId(202, "main")}`]: { repoId: 202, branch: "main", installationId: 8, state: "active" },
});
function world() {
  const { db, store } = fakeFirestore(seed());
  const kicks = () => [...store.entries()].filter(([p]) => p.startsWith("githubKicks/"));
  const send = (event, payload, { delivery = "d-1", headers = {}, raw, method = "POST", path = "/github/webhook" } = {}) => {
    const rawBody = raw ?? Buffer.from(JSON.stringify(payload));
    return withFakeAdmin({ db }, () => invoke(http.github, {
      method, path, body: payload, rawBody,
      headers: { "x-hub-signature-256": sign(rawBody), "x-github-event": event, "x-github-delivery": delivery, ...headers },
    }));
  };
  return { store, kicks, send };
}
const push = (repo, ref) => ({ ref, repository: { id: repo } });

test("a good push to a connected branch writes exactly one kick, and a redelivery still leaves one", async () => {
  const w = world();
  const r = await w.send("push", push(101, "refs/heads/main"));
  assert.equal(r.status, 202);
  assert.equal(r.headers["cache-control"], "private, no-store");
  assert.equal(w.kicks().length, 1);
  const [path, k] = w.kicks()[0];
  assert.equal(path, `githubKicks/${kickId("d-1", CONN)}`);
  assert.equal(k.conn, CONN);
  assert.equal(k.source, "webhook");
  assert.equal(k.ref, "101");
  assert.equal(k.type, "push");
  await w.send("push", push(101, "refs/heads/main"));
  assert.equal(w.kicks().length, 1);
  await w.send("push", push(101, "refs/heads/main"), { delivery: "d-2" });
  assert.equal(w.kicks().length, 2);
});

test("a push webhook keeps its sender and head as lastPush, and no other event does", async () => {
  // Who pushed which head, for the words on what a pass brings in from it
  // (SPEC §27): the authenticated sender, never a commit's email.
  const head = "1a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d";
  const w = world();
  const pushed = (extra) => ({ ...push(101, "refs/heads/main"), ...extra });
  await w.send("push", pushed({ after: head, sender: { login: "dana-k", email: "dana@example.com" }, head_commit: { author: { email: "x@example.com" } } }));
  const conn = () => w.store.get(`githubConnections/${CONN}`);
  assert.deepEqual(Object.keys(conn().lastPush).sort(), ["after", "at", "login"]);
  assert.deepEqual([conn().lastPush.login, conn().lastPush.after], ["dana-k", head]);
  assert.equal(typeof conn().lastPush.at.toMillis(), "number");
  assert.equal(conn().state, "active", "the rest of the connection is left as it was");

  // A later push replaces it; one with no sender keeps the head and names nobody.
  const next = "2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e";
  await w.send("push", pushed({ after: next }), { delivery: "d-2" });
  assert.deepEqual([conn().lastPush.login, conn().lastPush.after], [null, next]);
  // A login that is not one GitHub gives names nobody, and a head that is not a SHA is kept from nothing.
  await w.send("push", pushed({ after: head, sender: { login: "bad login\n" } }), { delivery: "d-3" });
  assert.deepEqual([conn().lastPush.login, conn().lastPush.after], [null, head]);
  await w.send("push", pushed({ after: "not-a-sha", sender: { login: "dana-k" } }), { delivery: "d-4" });
  assert.deepEqual([conn().lastPush.login, conn().lastPush.after], [null, head], "no lastPush without a head");
  await w.send("push", pushed({ after: next, sender: { login: "github-actions[bot]" } }), { delivery: "d-5" });
  assert.equal(conn().lastPush.login, "github-actions[bot]", "a bot pushes as itself");

  // Nothing else writes one: another branch, an installation, a repository change.
  const v = world();
  await v.send("push", { ...push(101, "refs/heads/other"), after: head, sender: { login: "dana-k" } });
  await v.send("installation", { action: "created", installation: { id: 7 }, sender: { login: "dana-k" }, after: head });
  await v.send("repository", { action: "renamed", repository: { id: 101 }, sender: { login: "dana-k" }, after: head }, { delivery: "d-6" });
  await v.send("pull_request", { action: "opened", repository: { id: 101 }, sender: { login: "dana-k" }, after: head }, { delivery: "d-7" });
  for (const [path, value] of v.store.entries()) if (path.startsWith("githubConnections/")) assert.equal(value.lastPush, undefined, path);
  assert.ok(v.kicks().length >= 2, "the installation and repository events still kick");
});

test("a push to an unconnected branch, a tag, or an unknown repository writes nothing", async () => {
  const w = world();
  for (const p of [push(101, "refs/heads/other"), push(101, "refs/tags/v1"), push(999, "refs/heads/main"), push(101, "refs/heads/")]) {
    assert.equal((await w.send("push", p)).status, 202);
  }
  assert.equal(w.kicks().length, 0);
});

test("installation, installation_repositories and repository events kick every matching connection", async () => {
  const w = world();
  assert.equal((await w.send("installation", { action: "deleted", installation: { id: 7 } }, { delivery: "i1" })).status, 202);
  assert.deepEqual(w.kicks().map(([, k]) => k.conn).sort(), [CONN, connectionId(101, "dev")].sort());
  assert.ok(w.kicks().every(([, k]) => k.type === "installation" && k.source === "webhook" && k.ref === "101"));
  await w.send("installation_repositories", { action: "removed", installation: { id: 8 } }, { delivery: "i2" });
  assert.equal(w.kicks().length, 3);
  assert.equal(w.kicks().filter(([, k]) => k.type === "installation_repositories" && k.ref === "202").length, 1);
  await w.send("repository", { action: "renamed", repository: { id: 101 } }, { delivery: "r1" });
  assert.equal(w.kicks().length, 5);
  assert.equal(w.kicks().filter(([, k]) => k.type === "repository" && k.ref === "101").length, 2);
});

test("an installation created, or given repositories, kicks each connection on a repository it brings, whatever installation the connection knew", async () => {
  const w = world();
  // Installed again: a new installation, 9, that holds 101, while its connections still name 7.
  assert.equal((await w.send("installation", { action: "created", installation: { id: 9 }, repositories: [{ id: 101, full_name: "acme/notes" }] }, { delivery: "n1" })).status, 202);
  assert.deepEqual(w.kicks().map(([, k]) => k.conn).sort(), [CONN, connectionId(101, "dev")].sort());
  assert.ok(w.kicks().every(([, k]) => k.type === "installation" && k.ref === "101"));
  // Only what it adds: what it removes is found by the installation's own id.
  await w.send("installation_repositories", { action: "added", installation: { id: 9 }, repositories_added: [{ id: 202 }], repositories_removed: [{ id: 101 }] }, { delivery: "n2" });
  assert.deepEqual(w.kicks().filter(([, k]) => k.type === "installation_repositories").map(([, k]) => k.conn), [connectionId(202, "main")]);
  // A list longer than one query is read in parts, and what isn't a repository id is passed over.
  const many = [...Array.from({ length: 64 }, (_, i) => ({ id: 5000 + i })), { id: 202 }, { id: "101" }, null, { id: -1 }];
  await w.send("installation", { action: "created", installation: { id: 10 }, repositories: many }, { delivery: "n3" });
  assert.deepEqual(w.kicks().filter(([p]) => p.endsWith(kickId("n3", connectionId(202, "main")))).length, 1);
  assert.equal(w.kicks().length, 4);
});

test("an installation deleted, suspended, unsuspended or given new permissions kicks by its own id alone, whatever repositories it lists", async () => {
  for (const action of ["deleted", "suspend", "unsuspend", "new_permissions_accepted"]) {
    const w = world();
    // Installation 8 holds 202; its list names 101 too, which installation 7's connections hold.
    await w.send("installation", { action, installation: { id: 8 }, repositories: [{ id: 101 }, { id: 202 }] }, { delivery: `x-${action}` });
    assert.deepEqual(w.kicks().map(([, k]) => k.conn), [connectionId(202, "main")], action);
  }
});

test("a connection matched by its installation and by a repository at once is kicked once", async () => {
  const kicks = require("../lib/lib/github/kicks.js");
  const real = kicks.kick;
  const asked = [];
  kicks.kick = (db, eventId, k) => {
    asked.push(k.conn);
    return real(db, eventId, k);
  };
  try {
    const w = world();
    // Installation 7 holds 101's two connections, and the event names 101 as well.
    await w.send("installation", { action: "created", installation: { id: 7 }, repositories: [{ id: 101 }] }, { delivery: "both" });
    assert.deepEqual(asked.sort(), [CONN, connectionId(101, "dev")].sort(), "each connection is asked for once");
    assert.equal(w.kicks().length, 2);
  } finally {
    kicks.kick = real;
  }
});

test("ping is 200, and pull_request and everything else is 202 with no kick", async () => {
  const w = world();
  assert.equal((await w.send("ping", { zen: "x" })).status, 200);
  assert.equal((await w.send("pull_request", { action: "opened", repository: { id: 101 } })).status, 202);
  assert.equal((await w.send("star", {})).status, 202);
  assert.equal(w.kicks().length, 0);
});

test("a bad or missing signature is 401 and writes no kick", async () => {
  const w = world();
  const good = Buffer.from(JSON.stringify(push(101, "refs/heads/main")));
  const other = Buffer.from(JSON.stringify(push(101, "refs/heads/dev")));
  const cases = {
    "valid signature over different bytes": { raw: good, headers: { "x-hub-signature-256": sign(other) } },
    "the old secret": { raw: good, headers: { "x-hub-signature-256": sign(good, "old-secret") } },
    "a missing header": { raw: good, headers: { "x-hub-signature-256": undefined } },
    "no sha256= prefix": { raw: good, headers: { "x-hub-signature-256": sign(good).slice(7) } },
    "a short signature": { raw: good, headers: { "x-hub-signature-256": "sha256=abcd" } },
  };
  for (const [label, c] of Object.entries(cases)) {
    const r = await w.send("push", push(101, "refs/heads/main"), { raw: c.raw, headers: c.headers });
    assert.equal(r.status, 401, label);
  }
  // Signed over a re-serialisation of the parsed body, not the bytes GitHub sent.
  const spaced = Buffer.from(JSON.stringify(push(101, "refs/heads/main"), null, 2));
  const r = await w.send("push", push(101, "refs/heads/main"), { raw: spaced, headers: { "x-hub-signature-256": sign(Buffer.from(JSON.stringify(push(101, "refs/heads/main")))) } });
  assert.equal(r.status, 401, "re-serialised JSON");
  assert.equal(w.kicks().length, 0);
});

test("a body over 2 MB is refused before it is hashed", async () => {
  const w = world();
  const raw = Buffer.alloc(2 * 1024 * 1024 + 1, 0x20);
  assert.equal((await w.send("push", {}, { raw, headers: { "x-hub-signature-256": "sha256=00" } })).status, 413);
  assert.equal(w.kicks().length, 0);
});

test("unconfigured is 404 before the signature is looked at", async () => {
  const w = world();
  const bad = { headers: { "x-hub-signature-256": "sha256=00" } };
  process.env.BIKESHED_GITHUB_SYNC = "off";
  assert.equal((await w.send("push", push(101, "refs/heads/main"), bad)).status, 404);
  process.env.BIKESHED_GITHUB_SYNC = "everyone";
  process.env.GITHUB_WEBHOOK_SECRET = " ";
  assert.equal((await w.send("push", push(101, "refs/heads/main"))).status, 404);
  assert.equal(w.kicks().length, 0);
});

test("methods other than POST are refused, and /github/callback is not the webhook", async () => {
  const w = world();
  assert.equal((await w.send("push", {}, { method: "GET" })).status, 405);
  const back = await w.send("push", push(101, "refs/heads/main"), { path: "/github/callback", method: "GET" });
  assert.equal(back.status, 302);
  assert.equal(w.kicks().length, 0);
});

test("verifySignature compares in constant time, over bytes", () => {
  const raw = Buffer.from("{\"a\":1}");
  assert.equal(verifySignature(raw, sign(raw), SECRET), true);
  assert.equal(verifySignature(raw, sign(raw), "other"), false);
  assert.equal(verifySignature(raw, undefined, SECRET), false);
  assert.equal(verifySignature(raw, "sha256=zz", SECRET), false);
  const src = readFileSync(join(__dirname, "..", "src", "lib", "github", "webhook.ts"), "utf8");
  assert.match(src, /timingSafeEqual\(/);
  assert.doesNotMatch(src, /\b(?:given|expected)(?:\.toString\([^)]*\))?\s*[!=]==?\s*(?:given|expected)\b/);
});

// A pull request Bikeshed opened, closed or reopened on GitHub (SPEC §27 "The webhook").
const OWN = { id: 101 };
const pull = (action, over = {}) => ({
  action, number: 7,
  pull_request: { number: 7, merged: false, head: { ref: "bikeshed/handbook", sha: "a".repeat(40), repo: OWN }, base: { ref: "main" } },
  repository: { id: 101, full_name: "acme/notes" }, installation: { id: 7 }, sender: { login: "dana-k", type: "User" },
  ...over,
});
const conn = (w) => w.store.get(`githubConnections/${CONN}`);

test("a closed pull request on a bikeshed/ branch kicks its connection and records its closer", async () => {
  const w = world();
  const r = await w.send("pull_request", pull("closed"));
  assert.equal(r.status, 202);
  assert.deepEqual(w.kicks().map(([, k]) => [k.conn, k.type, k.source, k.ref]), [[CONN, "pull_request", "webhook", "101"]]);
  const closer = conn(w).closers["7"];
  assert.deepEqual([closer.login, closer.bot, typeof closer.at], ["dana-k", false, "number"]);
  assert.equal(conn(w).state, "active", "the rest of the connection is left as it was");
  // A reopening kicks too, and records nobody.
  const v = world();
  await v.send("pull_request", pull("reopened"));
  assert.equal(v.kicks().length, 1);
  assert.equal(conn(v).closers, undefined);
  // A redelivery adds no second kick.
  await w.send("pull_request", pull("closed"));
  assert.equal(w.kicks().length, 1);
});

test("a bot's close is recorded as a bot's", async () => {
  const w = world();
  await w.send("pull_request", pull("closed", { sender: { login: "stale[bot]", type: "Bot" } }));
  assert.deepEqual([conn(w).closers["7"].login, conn(w).closers["7"].bot], ["stale[bot]", true]);
  const v = world();
  await v.send("pull_request", pull("closed", { sender: { login: "bad login\n", type: "User" } }));
  assert.deepEqual([v.store.get(`githubConnections/${CONN}`).closers["7"].login, v.store.get(`githubConnections/${CONN}`).closers["7"].bot], ["", false], "a login that is not one names nobody");
});

test("a login is kept as GitHub gives one, an Enterprise Managed User's underscore and 39 characters included, by a push and by a close alike", async () => {
  // GitHub's Enterprise Managed User logins are `handle_shortcode`; a login starts with a letter or digit and has at most 39 characters.
  const head = "1a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d";
  const kept = ["dana-k", "mona-cat_octo", "github-actions[bot]", `a${"b".repeat(37)}c`];
  const refused = ["_x", "-x", `a${"b".repeat(38)}c`, "bad login\n"];
  assert.deepEqual([kept[3].length, refused[2].length], [39, 40]);
  for (const [login, want] of [...kept.map((l) => [l, l]), ...refused.map((l) => [l, null])]) {
    const w = world();
    await w.send("push", { ...push(101, "refs/heads/main"), after: head, sender: { login } });
    assert.equal(conn(w).lastPush.login, want, `a push by ${JSON.stringify(login)}`);
    await w.send("pull_request", pull("closed", { sender: { login, type: "User" } }), { delivery: "d-close" });
    assert.equal(conn(w).closers["7"].login, want ?? "", `a close by ${JSON.stringify(login)}`);
  }
});

test("a pull request on another branch, or not Bikeshed's, makes no kick", async () => {
  const w = world();
  const into = (base) => pull("closed", { pull_request: { number: 7, merged: false, head: { ref: "bikeshed/handbook", sha: "a".repeat(40), repo: OWN }, base: { ref: base } } });
  const from = (head) => pull("closed", { pull_request: { number: 7, merged: false, head: { ref: head, repo: OWN }, base: { ref: "main" } } });
  for (const [event, p] of [
    ["pull_request", pull("opened")], ["pull_request", pull("edited")], ["pull_request", pull("synchronize")], ["pull_request", pull("labeled")],
    ["pull_request", from("feature/x")], ["pull_request", from("not-bikeshed/x")], ["pull_request", from("Bikeshed/x")],
    ["pull_request", into("unconnected")], ["pull_request", pull("closed", { repository: { id: 999 } })],
    ["pull_request", pull("closed", { pull_request: undefined })],
  ]) {
    assert.equal((await w.send(event, p)).status, 202);
  }
  assert.equal(w.kicks().length, 0);
  assert.equal(conn(w).closers, undefined);
  // A connected branch other than main is found by the pull request's base.
  await w.send("pull_request", into("dev"), { delivery: "d-9" });
  assert.deepEqual(w.kicks().map(([, k]) => k.conn), [connectionId(101, "dev")]);
});

test("closers keeps the newest 200", async () => {
  const w = world();
  const old = Object.fromEntries(Array.from({ length: 200 }, (_, i) => [String(1000 + i), { login: "x", bot: false, at: 1000 + i }]));
  w.store.set(`githubConnections/${CONN}`, { ...conn(w), closers: old });
  await w.send("pull_request", pull("closed", { number: 5, pull_request: { number: 5, head: { ref: "bikeshed/a", repo: OWN }, base: { ref: "main" } } }));
  const kept = Object.keys(conn(w).closers);
  assert.equal(kept.length, 200);
  assert.ok(kept.includes("5") && !kept.includes("1000"), "the oldest goes, the new one stays");
  assert.ok(kept.includes("1199"));
  // A pull request closed again is one entry, the later close.
  await w.send("pull_request", pull("closed", { sender: { login: "ben-s", type: "User" } }), { delivery: "d-2" });
  await w.send("pull_request", pull("closed", { sender: { login: "ana-k", type: "User" } }), { delivery: "d-3" });
  assert.equal(conn(w).closers["7"].login, "ana-k");
  assert.equal(Object.keys(conn(w).closers).length, 200);
});

test("a pull request from a fork's branch is never Bikeshed's, whatever its branch is called", async () => {
  // A fork's head is in another repository: closing it must neither kick nor take a place among the closers.
  const w = world();
  const fork = (repo) => pull("closed", { pull_request: { number: 9, merged: false, head: { ref: "bikeshed/handbook", sha: "a".repeat(40), repo }, base: { ref: "main" } } });
  for (const [i, repo] of [{ id: 999 }, null, undefined, { id: "101" }].entries()) assert.equal((await w.send("pull_request", fork(repo), { delivery: `f-${i}` })).status, 202);
  assert.equal(w.kicks().length, 0);
  assert.equal(conn(w).closers, undefined);
  await w.send("pull_request", fork(OWN), { delivery: "f-own" });
  assert.equal(w.kicks().length, 1);
  assert.deepEqual(Object.keys(conn(w).closers), ["9"]);
});

test("a closer is kept by when GitHub says the pull request closed, so an earlier close delivered late never replaces a later one", async () => {
  const w = world();
  const closed = (at, login, type = "User") => pull("closed", { pull_request: { number: 7, merged: false, closed_at: at, head: { ref: "bikeshed/handbook", sha: "a".repeat(40), repo: OWN }, base: { ref: "main" } }, sender: { login, type } });
  await w.send("pull_request", closed("2026-12-07T10:05:00Z", "dana-k"), { delivery: "c-2" });
  assert.deepEqual(conn(w).closers["7"], { login: "dana-k", bot: false, at: Date.parse("2026-12-07T10:05:00Z") });
  // The bot's close came first, and its delivery arrives after the person's: the person's stays.
  await w.send("pull_request", closed("2026-12-07T10:00:00Z", "stale[bot]", "Bot"), { delivery: "c-1" });
  assert.deepEqual(conn(w).closers["7"], { login: "dana-k", bot: false, at: Date.parse("2026-12-07T10:05:00Z") });
  // Reopened and closed again later: the later close replaces it.
  await w.send("pull_request", closed("2026-12-07T11:00:00Z", "stale[bot]", "Bot"), { delivery: "c-3" });
  assert.deepEqual(conn(w).closers["7"], { login: "stale[bot]", bot: true, at: Date.parse("2026-12-07T11:00:00Z") });
  assert.equal(w.kicks().length, 3, "each delivery kicks");
});

test("keeping the closer failing still kicks the connection", async () => {
  // The kick is what starts the pass that settles the pull request: losing it to a failed write would leave the close unseen.
  const { db, store } = fakeFirestore(seed());
  const failing = Object.create(db);
  failing.runTransaction = async () => { throw new Error("aborted"); };
  const raw = Buffer.from(JSON.stringify(pull("closed")));
  const warned = [];
  const was = console.warn;
  console.warn = (...a) => void warned.push(a.join(" "));
  try {
    const r = await withFakeAdmin({ db: failing }, () => invoke(http.github, {
      method: "POST", path: "/github/webhook", body: pull("closed"), rawBody: raw,
      headers: { "x-hub-signature-256": sign(raw), "x-github-event": "pull_request", "x-github-delivery": "d-x" },
    }));
    assert.equal(r.status, 202);
  } finally {
    console.warn = was;
  }
  assert.equal([...store.keys()].filter((p) => p.startsWith("githubKicks/")).length, 1);
  assert.equal(store.get(`githubConnections/${CONN}`).closers, undefined);
  assert.ok(warned.some((l) => l.includes("closer wasn't kept")));
});
