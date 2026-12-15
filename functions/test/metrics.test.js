// SPDX-License-Identifier: Apache-2.0
// What the functions count in Sentry: every name from lib/metrics.ts, every attribute a word from a closed list, nothing that names a document (SPEC §15, ADR 0059).

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync, readdirSync, statSync } = require("node:fs");
const { join, relative, sep } = require("node:path");
const admin = require("firebase-admin");

process.env.GCLOUD_PROJECT = "demo-bikeshed";
process.env.BIKESHED_PUBLIC_ORIGIN = "https://bikeshed.example";
delete process.env.FUNCTIONS_EMULATOR;
delete process.env.SENTRY_DSN;

/**
 * Sentry keeps its metrics API as a plain object so that it can be watched:
 * every call any module makes lands here, whatever client there is or isn't.
 */
const Sentry = require("@sentry/node");
const recorded = [];
const real = { ...Sentry.metrics };
for (const kind of ["count", "gauge", "distribution"]) {
  Sentry.metrics[kind] = (name, value, options = {}) => {
    recorded.push({ kind, name, value, unit: options.unit, attributes: options.attributes });
  };
}
const take = () => recorded.splice(0);

const { METRIC, recordPublish } = require("../lib/lib/metrics.js");
const { commitNewVersion, publishNewDocument, PublishRefusal } = require("../lib/lib/publish.js");
const { LADDER, budgetedReading } = require("../lib/lib/markdown/budget.js");
const { TOOL_NAMES } = require("../lib/mcp/tools.js");
const { mcp } = require("../lib/index.js");
const { applyExpiries, purgeExpiredTrash } = require("../lib/endpoints/triggers.js");
const { fakeFirestore, fakeToken, withFakeAdmin, invoke } = require("./fakes.js");

/** Every attribute a metric may carry, and every value it may have. */
const ALLOWED = {
  outcome: ["new-document", "new-version", "identical", "refused", "ok", "error", "missing-arguments", "unknown-tool"],
  channel: ["web", "cli", "mcp", "api", "app", "operator", "system", "github"],
  reason: ["too-large", "credential", "editing", "pending", "accepted", "drafted", "withdrawing", "authority", "stale", "other", "header-mismatch", "unsupported-version"],
  tool: [...TOOL_NAMES, "unknown"],
  revision: ["2025-06-18", "2026-07-28"],
  result: ["whole", "shortened", "unreadable", "done", "unfinished"],
  why: ["time", "memory", "error"],
  job: ["apply-expiries", "purge-expired-trash"],
  kind: ["documents", "folders", "trashed", "skipped", "finished"],
};

function assertClosed(records) {
  const names = new Set(Object.values(METRIC));
  for (const r of records) {
    assert.ok(names.has(r.name), `${r.name} is not a name lib/metrics.ts defines`);
    for (const [key, value] of Object.entries(r.attributes ?? {})) {
      assert.ok(key in ALLOWED, `${r.name} carries an attribute nobody listed: ${key}`);
      assert.ok(ALLOWED[key].includes(value), `${r.name}'s ${key} is ${JSON.stringify(value)}, which is not on its list`);
    }
  }
}

const quiet = async (fn) => {
  const warn = console.warn;
  console.warn = () => {};
  try {
    return await fn();
  } finally {
    console.warn = warn;
  }
};

test("only lib/metrics.ts calls Sentry's metrics API", () => {
  const src = join(__dirname, "..", "src");
  const offenders = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (path.endsWith(".ts") && relative(src, path) !== join("lib", "metrics.ts")) {
        const text = readFileSync(path, "utf8");
        if (/\bmetrics\s*\.\s*(?:count|gauge|distribution)\b|\{[^}]*\bmetrics\b[^}]*\}\s*from\s*["']@sentry\/node["']/.test(text)) offenders.push(relative(src, path).split(sep).join("/"));
      }
    }
  };
  walk(src);
  assert.deepEqual(offenders, []);
});

// ---------------------------------------------------------------------------
// Publishing
// ---------------------------------------------------------------------------

const actor = { uid: "owner", email: "owner@example.com", channel: "mcp" };

async function withStorage(fn) {
  const saved = ["storage", "database"].map((key) => [key, Object.getOwnPropertyDescriptor(admin, key)]);
  const before = process.env.BIKESHED_BUCKET;
  process.env.BIKESHED_BUCKET = "test-bucket";
  Object.defineProperty(admin, "database", { configurable: true, value: () => { throw new Error("not configured"); } });
  Object.defineProperty(admin, "storage", { configurable: true, value: () => ({ bucket: () => ({
    file: () => ({ save: async () => {} }),
    deleteFiles: async () => {},
  }) }) });
  try {
    return await fn();
  } finally {
    for (const [key, descriptor] of saved) { if (descriptor) Object.defineProperty(admin, key, descriptor); else delete admin[key]; }
    if (before === undefined) delete process.env.BIKESHED_BUCKET;
    else process.env.BIKESHED_BUCKET = before;
  }
}

test("a new version, an identical one and a stale one are each counted, with the version's size and no document named", async () => {
  const { db } = fakeFirestore({
    "docs/q3-memo": { currentVersion: "v1", ownerEmail: actor.email, visibility: "private" },
    "docs/q3-memo/versions/v1": { entry: "index.html", contentHash: "old" },
  });
  await withStorage(() => withFakeAdmin({ db }, async () => {
    const update = (text, baseVersion) => commitNewVersion({
      db, docRef: db.doc("docs/q3-memo"), actor, authorEmail: actor.email, baseVersion,
      compiled: { entry: "index.html", format: "html", files: [{ rel: "index.html", data: Buffer.from(text) }] },
    });
    take();

    const minted = await update("<p>the second version</p>", "v1");
    assert.equal(minted.versionId, "v2");
    const first = take();
    assert.deepEqual(first, [
      { kind: "count", name: "bikeshed.publish", value: 1, unit: undefined, attributes: { outcome: "new-version", channel: "mcp" } },
      { kind: "distribution", name: "bikeshed.publish.bytes", value: minted.bytes, unit: "byte", attributes: { outcome: "new-version", channel: "mcp" } },
    ]);

    const same = await update("<p>the second version</p>", "v2");
    assert.equal(same.deduped, true);
    assert.deepEqual(take().map((r) => r.attributes), [{ outcome: "identical", channel: "mcp" }]);

    const stale = await update("<p>written over an old version</p>", "v1");
    assert.equal(stale.status, 409);
    const refused = take();
    assert.deepEqual(refused.map((r) => r.attributes), [{ outcome: "refused", channel: "mcp", reason: "stale" }]);
    assertClosed([...first, ...refused]);
  }));
});

test("a new document refused before anything is stored is counted, by the refusal's code", async () => {
  const { db } = fakeFirestore({});
  take();
  await assert.rejects(
    publishNewDocument({
      db, actor: { ...actor, channel: "cli" }, ownerEmail: actor.email, ownerUid: actor.uid, title: "Q3 memo", folderId: null, parentMembership: null, parentMarker: null,
      compiled: { entry: "index.html", format: "html", files: [{ rel: "index.html", data: Buffer.from("<p>page</p>") }] },
      // A staged file at the page's own path is refused before anything is written.
      staged: { bucket: {}, files: [{ rel: "index.html", sha256: "0".repeat(64), size: 1 }] },
    }),
    PublishRefusal,
  );
  const records = take();
  assert.deepEqual(records, [{ kind: "count", name: "bikeshed.publish", value: 1, unit: undefined, attributes: { outcome: "refused", channel: "cli", reason: "other" } }]);
});

// ---------------------------------------------------------------------------
// MCP
// ---------------------------------------------------------------------------

const MODERN = "2026-07-28";
const META = { "io.modelcontextprotocol/protocolVersion": MODERN, "io.modelcontextprotocol/clientInfo": { name: "test", version: "1" }, "io.modelcontextprotocol/clientCapabilities": {} };

function world() {
  const token = fakeToken({ uid: "mcp-reader", email: "reader@example.com", channel: "mcp" });
  const { db } = fakeFirestore({ [token.path]: token.record });
  const env = { db, users: { "mcp-reader": { uid: "mcp-reader", email: "reader@example.com", emailVerified: true, disabled: false, tokensValidAfterTime: new Date(0).toUTCString() } } };
  return (body, headers = {}) => withFakeAdmin(env, () => invoke(mcp, { path: "/mcp", body, headers: { authorization: `Bearer ${token.bearer}`, ...headers } }));
}
const legacy = (name, args) => ({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, ...(args ? { arguments: args } : {}) } });
function modern(name, args, headers = {}, version = MODERN) {
  const body = { jsonrpc: "2.0", id: 7, method: "tools/call", params: { name, arguments: args, _meta: { ...META, "io.modelcontextprotocol/protocolVersion": version } } };
  return [body, { "mcp-protocol-version": version, "mcp-method": "tools/call", "mcp-name": name, ...headers }];
}

test("each tool call is counted by tool, revision and outcome, and timed when it ran", async () => {
  const call = world();
  take();

  await call(legacy("list_documents", {}));
  const ok = take();
  assert.deepEqual(ok.map(({ kind, name, unit, attributes }) => ({ kind, name, unit, attributes })), [
    { kind: "count", name: "bikeshed.mcp.tool_call", unit: undefined, attributes: { tool: "list_documents", revision: "2025-06-18", outcome: "ok" } },
    { kind: "distribution", name: "bikeshed.mcp.tool_call.duration", unit: "millisecond", attributes: { tool: "list_documents", revision: "2025-06-18", outcome: "ok" } },
  ]);
  assert.equal(typeof ok[1].value, "number");

  await call(...modern("get_document", { id: "q3-memo" }));
  assert.deepEqual(take().map((r) => r.attributes), [
    { tool: "get_document", revision: "2026-07-28", outcome: "error" },
    { tool: "get_document", revision: "2026-07-28", outcome: "error" },
  ]);

  await call(legacy("get_document", {}));
  assert.deepEqual(take().map((r) => r.attributes), [{ tool: "get_document", revision: "2025-06-18", outcome: "missing-arguments" }]);

  await call(...modern("q3-acquisition-memo", {}));
  const unknown = take();
  assert.deepEqual(unknown.map((r) => r.attributes), [{ tool: "unknown", revision: "2026-07-28", outcome: "unknown-tool" }]);
  assert.ok(!JSON.stringify(unknown).includes("q3-acquisition-memo"), "a name nobody defined is never echoed");
  assertClosed([...ok, ...unknown]);
});

test("a request refused for its headers or its revision is counted by why", async () => {
  const call = world();
  take();
  await quiet(() => call(...modern("list_documents", {}, { "mcp-name": "trash_document" })));
  await quiet(() => call(...modern("list_documents", {}, {}, "2030-01-01")));
  const records = take();
  assert.deepEqual(records.map((r) => [r.name, r.attributes]), [
    ["bikeshed.mcp.refused", { reason: "header-mismatch" }],
    ["bikeshed.mcp.refused", { reason: "unsupported-version" }],
  ]);
  assertClosed(records);
});

// ---------------------------------------------------------------------------
// Markdown reading
// ---------------------------------------------------------------------------

const PLACE = { origin: "https://bikeshed.example", docId: "plan", versionId: "v1", entry: "index.html", k: null };

test("a reading is counted by what came of it, timed, and measured in characters", async () => {
  take();
  const html = "<p>hello</p>";
  await budgetedReading(html, PLACE);
  const whole = take();
  assert.deepEqual(whole.map(({ kind, name, unit, attributes }) => ({ kind, name, unit, attributes })), [
    { kind: "count", name: "bikeshed.reading", unit: undefined, attributes: { result: "whole" } },
    { kind: "distribution", name: "bikeshed.reading.duration", unit: "millisecond", attributes: { result: "whole" } },
    { kind: "distribution", name: "bikeshed.reading.chars", unit: undefined, attributes: { result: "whole" } },
  ]);
  assert.equal(whole[2].value, html.length);

  const long = `<p>${"word ".repeat(1000)}</p><p>THE END</p>`;
  await quiet(() => budgetedReading(long, PLACE, [
    { chars: 1_000_000, ms: 1, heapMb: 512 },
    { chars: 100, ms: 30_000, heapMb: 512 },
  ]));
  const shortened = take();
  assert.deepEqual(shortened.map((r) => [r.name, r.attributes]).slice(0, 2), [
    ["bikeshed.reading.over_budget", { why: "time" }],
    ["bikeshed.reading", { result: "shortened" }],
  ]);

  await quiet(() => budgetedReading("<p>words</p>", PLACE, LADDER, join(__dirname, "no-such-worker.js")));
  const unreadable = take();
  assert.ok(unreadable.some((r) => r.name === "bikeshed.reading.over_budget" && r.attributes.why === "error"));
  assert.deepEqual(unreadable.find((r) => r.name === "bikeshed.reading").attributes, { result: "unreadable" });
  assertClosed([...whole, ...shortened, ...unreadable]);
});

// ---------------------------------------------------------------------------
// The scheduled jobs
// ---------------------------------------------------------------------------

test("each scheduled run is counted, with every count its report has, by job and kind", async () => {
  const { db } = fakeFirestore({});
  take();
  await withFakeAdmin({ db }, () => applyExpiries.run({}));
  const expiries = take();
  assert.deepEqual(expiries.map((r) => [r.name, r.value, r.attributes]), [
    ["bikeshed.job.run", 1, { job: "apply-expiries", result: "done" }],
    ["bikeshed.job.items", 0, { job: "apply-expiries", kind: "documents" }],
    ["bikeshed.job.items", 0, { job: "apply-expiries", kind: "folders" }],
    ["bikeshed.job.items", 0, { job: "apply-expiries", kind: "trashed" }],
    ["bikeshed.job.items", 0, { job: "apply-expiries", kind: "skipped" }],
  ]);

  await withFakeAdmin({ db }, () => purgeExpiredTrash.run({}));
  const purge = take();
  assert.deepEqual(purge.map((r) => [r.name, r.value, r.attributes]), [
    ["bikeshed.job.run", 1, { job: "purge-expired-trash", result: "done" }],
    ["bikeshed.job.items", 0, { job: "purge-expired-trash", kind: "documents" }],
    ["bikeshed.job.items", 0, { job: "purge-expired-trash", kind: "folders" }],
    ["bikeshed.job.items", 0, { job: "purge-expired-trash", kind: "finished" }],
  ]);
  assertClosed([...expiries, ...purge]);
});

// ---------------------------------------------------------------------------
// Never in the way
// ---------------------------------------------------------------------------

test("a metric that cannot be recorded changes no answer and no reading", async () => {
  const saved = { ...Sentry.metrics };
  for (const kind of ["count", "gauge", "distribution"]) Sentry.metrics[kind] = () => { throw new Error("metrics are down"); };
  try {
    assert.doesNotThrow(() => recordPublish("new-document", "mcp", { bytes: 10 }));
    const reading = await budgetedReading("<p>still read</p>", PLACE);
    assert.ok(reading.body.includes("still read"));
  } finally {
    Object.assign(Sentry.metrics, saved);
  }
});

test("the watch above replaced Sentry's own methods, so nothing here reached a client", () => {
  assert.equal(typeof real.count, "function");
  assert.notEqual(Sentry.metrics.count, real.count);
});
