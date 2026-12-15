// SPDX-License-Identifier: Apache-2.0
// Agents can't connect, pause or disconnect a sync: POST /github takes only an ID token from Bikeshed's own page (SPEC §27).

const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { existsSync, readFileSync, readdirSync, statSync } = require("node:fs");
const { dirname, join, relative, resolve } = require("node:path");
const { createHash, randomBytes } = require("node:crypto");
const { Timestamp } = require("firebase-admin/firestore");
const { fakeFirestore, withFakeAdmin, fakeToken, invoke } = require("./fakes.js");
const { countOps } = require("./opcount.js");
const http = require("../lib/index.js");
const { verifyToken } = require("../lib/lib/tokens.js");
const { verifyAccessToken } = require("../lib/oauth/grants.js");
const { NOT_OUR_PAGE, SIGN_IN } = require("../lib/lib/decider.js");

const ENV = {
  BIKESHED_GITHUB_SYNC: "everyone",
  BIKESHED_GITHUB_APP_ID: "1",
  BIKESHED_GITHUB_CLIENT_ID: "Iv1.client",
  BIKESHED_GITHUB_APP_SLUG: "bikeshed-test",
  GITHUB_APP_PRIVATE_KEY: "key",
  GITHUB_WEBHOOK_SECRET: "hook",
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
  for (const [k, v] of Object.entries(saved)) if (v === undefined) delete process.env[k];
  else process.env[k] = v;
});

const SRC = resolve(__dirname, "..", "src");
const ENDPOINT = join(SRC, "endpoints", "github.ts");
const CLI_SRC = resolve(__dirname, "..", "..", "cli", "src");
const RESOURCE = "https://bikeshed.example/mcp";
const ANA = { uid: "u-ana", email: "ana@example.com", email_verified: true };

/** Every op `POST /github` dispatches on, read from the endpoint itself, so an op added there is an op tested here. */
function opsInEndpoint() {
  const source = readFileSync(ENDPOINT, "utf8");
  return [...new Set([...source.matchAll(/body\.op === "([A-Za-z]+)"/g)].map((m) => m[1]))].sort();
}

/** A body each op would act on, from an account that may: a folder of its own, a link's state, a document. */
const BODIES = {
  start: { op: "start", folderId: "handbook" },
  finish: { op: "finish", state: "s".repeat(43), code: "code" },
  verified: { op: "verified", state: "s".repeat(43) },
  connect: { op: "connect", state: "s".repeat(43), repoId: 101, branch: "main", mappings: [{ folderId: "handbook", path: "docs" }] },
  preview: { op: "preview", state: "s".repeat(43), repoId: 101, branch: "main", mappings: [{ folderId: "handbook", path: "docs" }] },
  branch: { op: "branch", state: "s".repeat(43), repoId: 101, branch: "main" },
  branches: { op: "branches", state: "s".repeat(43), repoId: 101, branch: "main" },
  folders: { op: "folders", state: "s".repeat(43), repoId: 101, branch: "main" },
  status: { op: "status", folderId: "handbook" },
  pause: { op: "pause", folderId: "handbook" },
  resume: { op: "resume", folderId: "handbook" },
  remove: { op: "remove", folderId: "handbook" },
  syncNow: { op: "syncNow", folderId: "handbook" },
  applyDeletes: { op: "applyDeletes", folderId: "handbook" },
  putBack: { op: "putBack", folderId: "handbook" },
  putBackDoc: { op: "putBackDoc", docId: "plan" },
  nudge: { op: "nudge", docId: "plan" },
  links: { op: "links", docId: "plan", entry: "index.md", hrefs: ["other.md"] },
  disconnect: { op: "disconnect", folderId: "handbook" },
};

/** A connected app's grant, as `createGrant` writes it: the token an agent's host holds for /mcp. */
function appGrant() {
  const tokenId = randomBytes(16).toString("hex");
  const secret = randomBytes(32).toString("base64url");
  const hash = (v) => createHash("sha256").update(v, "utf8").digest("hex");
  return {
    bearer: `bsa_${tokenId}.${secret}`,
    path: `tokens/${tokenId}`,
    record: {
      tokenId, kind: "oauth", uid: ANA.uid, email: ANA.email, name: "An agent", channel: "mcp",
      client: { id: "client", host: "agent.example", verified: true, registration: "cimd" }, resource: RESOURCE,
      accessHash: hash(secret), accessExpiresAt: Timestamp.fromMillis(Date.now() + 60 * 60 * 1000),
      refreshHash: hash("refresh"), refreshExpiresAt: Timestamp.fromMillis(Date.now() + 24 * 60 * 60 * 1000),
      prevRefreshHash: null, nonce: "n", generation: 0, rotatedAt: null, createdAtMs: Date.now(), revokedAt: null,
    },
  };
}

function world() {
  const at = Timestamp.fromMillis(1);
  const pat = fakeToken({ uid: ANA.uid, email: ANA.email, channel: "cli" });
  const app = appGrant();
  const { db, store } = fakeFirestore({
    // Ana owns a synced folder and a document in it: every op has something real to act on.
    "folders/handbook": {
      folderId: "handbook", name: "Handbook", ownerUid: ANA.uid, ownerEmail: ANA.email, viewers: [], suggesters: [], editors: [], approvers: [],
      members: [ANA.email], suggesterMembers: [ANA.email], editorMembers: [ANA.email], approverMembers: [ANA.email],
      parentId: null, ancestors: [], depth: 0, reach: [], createdAt: at, updatedAt: at, sync: { root: "handbook", conn: "c1", isRoot: true, state: "connected" },
    },
    "docs/plan": { ownerUid: ANA.uid, ownerEmail: ANA.email, folderId: "handbook", members: [ANA.email], sync: { root: "handbook", conn: "c1" } },
    [pat.path]: pat.record,
    [app.path]: app.record,
  });
  const ops = countOps(db);
  const users = { [ANA.uid]: { uid: ANA.uid, email: ANA.email, emailVerified: true, disabled: false } };
  const run = (fn) => withFakeAdmin({ db: ops.db, idTokens: { "ana-id": ANA }, users }, fn);
  const post = (body, bearer, sameSite) =>
    run(() => invoke(http.github, {
      method: "POST",
      path: "/github",
      body,
      headers: { "content-type": "application/json", authorization: `Bearer ${bearer}`, ...(sameSite ? { "sec-fetch-site": "same-origin" } : {}) },
    }));
  return { store, ops, run, post, pat, app };
}

test("the ops tested here are every op the endpoint takes", () => {
  assert.deepEqual(opsInEndpoint(), Object.keys(BODIES).sort());
});

test("the two tokens are live: each is taken where it belongs, so a refusal below is the endpoint's own", async () => {
  const w = world();
  const person = await w.run(() => verifyToken(w.ops.db, w.pat.bearer));
  assert.equal(person?.uid, ANA.uid, "the personal access token is good where a personal token is taken");
  const app = await w.run(() => verifyAccessToken(w.ops.db, w.app.bearer, [RESOURCE]));
  assert.deepEqual([app?.uid, app?.channel], [ANA.uid, "app"], "the app's token is good at /mcp");
  // And the counter sees reads, so the zero below is a count, not a blind spot.
  assert.ok(w.ops.counts().reads >= 2);
});

// Two refusals, in order. Another page, or a program that says nothing of where it is (an agent's host, the CLI, a script),
// is 403: `sameOrigin` asks first, before any credential is looked at. A program can forge the browser's same-origin header,
// so that is defence in depth; what refuses it then is `deciding`, which takes an ID token alone and never a personal or an
// app's token, and is 401. Neither reads Firestore: the ID token is checked by Auth.
for (const op of Object.keys(BODIES)) {
  for (const [who, bearer] of [["a personal access token", (w) => w.pat.bearer], ["a connected app's token", (w) => w.app.bearer]]) {
    test(`${op}: ${who} is refused before anything is read, from a program (403) and with the page's header forged (401)`, async () => {
      const w = world();
      const before = JSON.stringify([...w.store.entries()]);
      assert.deepEqual(pick(await w.post(BODIES[op], bearer(w), false)), { status: 403, body: { error: NOT_OUR_PAGE } });
      assert.deepEqual(pick(await w.post(BODIES[op], bearer(w), true)), { status: 401, body: { error: SIGN_IN } });
      assert.deepEqual(w.ops.counts(), { reads: 0, writes: 0, transactions: 0, batches: 0 }, w.ops.log().join("\n"));
      assert.equal(JSON.stringify([...w.store.entries()]), before);
    });
  }

  test(`${op}: the account's own ID token from its own page gets past both, so the refusals above are the credential's`, async () => {
    const w = world();
    const r = await w.post(BODIES[op], "ana-id", true);
    assert.ok(![NOT_OUR_PAGE, SIGN_IN].includes(r.body?.error), `${op} answered ${r.status} ${JSON.stringify(r.body)}`);
    // Let in, the op itself runs and reads what it acts on, whatever it then answers; the zero reads above are the refusal's.
    assert.ok(w.ops.counts().reads > 0, `${op} read nothing`);
  });
}

const pick = (r) => ({ status: r.status, body: r.body });

/** Every specifier a value import, re-export, dynamic import or require names, with the names it takes. Type-only imports are erased and skipped. */
function imports(source) {
  const found = [];
  const patterns = [
    /^\s*import\s+(?!type\b)([^"';]*?)\s+from\s+["']([^"']+)["']/gm,
    /^\s*import\s+["']([^"']+)["']/gm,
    /^\s*export\s+(?!type\b)([^"';]*?)\s+from\s+["']([^"']+)["']/gm,
    /\bimport\(\s*["']([^"']+)["']\s*\)/g,
    /\brequire\(\s*["']([^"']+)["']\s*\)/g,
  ];
  for (const [i, pattern] of patterns.entries()) {
    for (const m of source.matchAll(pattern)) {
      const withNames = i === 0 || i === 2;
      const clause = withNames ? m[1] : null;
      const braces = clause && /^\{([^}]*)\}$/.exec(clause.trim());
      // Only `{ a, b as c }` names what it takes; a default, a namespace or `*` takes the lot, and so does a bare or dynamic import.
      const names = braces ? braces[1].split(",").map((s) => s.trim()).filter((s) => s && !s.startsWith("type ")).map((s) => s.split(/\s+as\s+/)[0]) : null;
      found.push({ spec: withNames ? m[2] : m[1], names });
    }
  }
  return found;
}

function resolveLocal(from, spec) {
  const base = resolve(dirname(from), spec);
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts")]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  throw new Error(`cannot resolve ${spec} from ${relative(SRC, from)}`);
}

/** Every module /mcp's server loads, static and dynamic, through functions' source, and what each takes from each. */
function graph(entry) {
  const files = new Set();
  const edges = [];
  const pending = [entry];
  while (pending.length > 0) {
    const file = pending.pop();
    if (files.has(file)) continue;
    files.add(file);
    for (const { spec, names } of imports(readFileSync(file, "utf8"))) {
      if (!spec.startsWith(".") || spec.endsWith(".json")) continue;
      const to = resolveLocal(file, spec);
      edges.push({ from: relative(SRC, file), to: relative(SRC, to), names });
      pending.push(to);
    }
  }
  return { files: [...files].map((f) => relative(SRC, f)).sort(), edges };
}

/** Whole modules that are the managing ops, or the endpoint that serves them. */
const FORBIDDEN_MODULES = ["endpoints/github.ts", "lib/github/mappings.ts"];

/**
 * What the endpoint takes from connecting's module to serve its ops, read from the endpoint itself: those are the ops.
 * `lib/github/connect.ts` also holds helpers the send runs by (whether a repository would withhold a document, a branch's
 * path), which the filing path and the send take, so /mcp's server reaches the module; it may take none of the ops from it.
 */
function opsFromConnect() {
  const taken = imports(readFileSync(ENDPOINT, "utf8")).find((i) => i.spec === "../lib/github/connect");
  return taken.names;
}

test("/mcp's server reaches no module that connects, pauses or disconnects, and none of connecting's ops", () => {
  const { files, edges } = graph(join(SRC, "mcp", "server.ts"));
  assert.deepEqual(files.filter((f) => FORBIDDEN_MODULES.includes(f) || f.startsWith("endpoints/")), []);
  assert.deepEqual(edges.filter((e) => e.from.startsWith("mcp/") && /^lib\/github\/(connect|mappings)\.ts$/.test(e.to)), [], "no tool imports either at all");
  const ops = opsFromConnect();
  for (const op of ["startConnect", "finishCallback", "verifiedFor", "connectFolders", "previewMappings", "branchRules"]) assert.ok(ops.includes(op), `the endpoint takes ${op}`);
  const fromConnect = edges.filter((e) => e.to === "lib/github/connect.ts");
  // A namespace, a default or a dynamic import takes the lot, ops included.
  assert.deepEqual(fromConnect.filter((e) => e.names === null || e.names.some((n) => ops.includes(n))), [], "none of connecting's ops, by name or by the lot");
  // A walk that resolved nothing would pass every check above.
  for (const f of ["mcp/server.ts", "mcp/tools.ts", "mcp/tools/documents.ts", "mcp/tools/folders.ts", "lib/management.ts", "lib/placements.ts", "lib/github/agents.ts", "lib/github/connect.ts"]) {
    assert.ok(files.includes(f), `the walk reaches ${f}`);
  }
});

/** Every file of the CLI's source. */
function cliFiles(dir = CLI_SRC) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? cliFiles(path) : /\.m?js$/.test(name) ? [path] : [];
  });
}

test("the CLI sends no request to /github", () => {
  const sources = cliFiles().map((path) => ({ path: relative(CLI_SRC, path), source: readFileSync(path, "utf8") }));
  // Every address the CLI builds on the deployment is `${origin}/…` or `${base}/…`; its first segment is where it goes.
  const sent = sources.flatMap(({ path, source }) => [...source.matchAll(/\$\{(?:origin|base)\}\/([^`/?$"'\s]*)/g)].map((m) => `${path}: /${m[1]}`));
  assert.deepEqual(sent.filter((s) => /: \/github$/i.test(s)), []);
  // Nor any path starting /github spelled another way: in a string, after a template's `}`, or joined.
  const spelled = sources.flatMap(({ path, source }) => [...source.matchAll(/["'`}]\/github\b/gi)].map((m) => `${path}: ${m[0]}`));
  assert.deepEqual(spelled, []);
  // A scan that found no address would pass both; the CLI's own requests are among what it sees.
  for (const where of ["client.mjs: /mcp", "client.mjs: /publish", "client.mjs: /tokens", "client.mjs: /media"]) {
    assert.ok(sent.includes(where), `the scan sees ${where}`);
  }
});
