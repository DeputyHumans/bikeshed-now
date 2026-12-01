// SPDX-License-Identifier: Apache-2.0
// MCP 2026-07-28 on the same endpoint as 2025-06-18: discovery, headers, result shapes, refusals and the rollback (SPEC §19, ADR 0051).
const test = require("node:test");
const assert = require("node:assert/strict");
process.env.GCLOUD_PROJECT = "demo-bikeshed";
process.env.BIKESHED_PUBLIC_ORIGIN = "https://bikeshed.example";
delete process.env.FUNCTIONS_EMULATOR;
const { mcp } = require("../lib/index.js");
const { INSTRUCTIONS, SUPPORTED_VERSIONS, eraOf } = require("../lib/mcp/server.js");
const { fakeFirestore, fakeToken, withFakeAdmin, invoke } = require("./fakes.js");
const { version } = require("../package.json");

const MODERN = "2026-07-28";
const META = { "io.modelcontextprotocol/protocolVersion": MODERN, "io.modelcontextprotocol/clientInfo": { name: "test", version: "1" }, "io.modelcontextprotocol/clientCapabilities": {} };
const SKILL = "skill://bs-publish/SKILL.md";

function world() {
  const token = fakeToken({ uid: "mcp-reader", email: "reader@example.com", channel: "mcp" });
  const { db } = fakeFirestore({ [token.path]: token.record });
  const env = { db, users: { "mcp-reader": { uid: "mcp-reader", email: "reader@example.com", emailVerified: true, disabled: false, tokensValidAfterTime: new Date(0).toUTCString() } } };
  const call = (body, headers = {}) => withFakeAdmin(env, () => invoke(mcp, { path: "/mcp", body, headers: { authorization: `Bearer ${token.bearer}`, ...headers } }));
  return { call };
}

/** A 2026-07-28 request with every header the revision requires, unless `headers` says otherwise. */
function modern(method, params = {}, headers = {}) {
  const body = { jsonrpc: "2.0", id: 7, method, params: { ...params, _meta: META } };
  const name = method === "tools/call" ? params.name : method === "resources/read" ? params.uri : undefined;
  const standard = { "mcp-protocol-version": MODERN, "mcp-method": method, ...(name !== undefined ? { "mcp-name": String(name) } : {}) };
  const merged = { ...standard, ...headers };
  for (const [k, v] of Object.entries(merged)) if (v === undefined) delete merged[k];
  return [body, merged];
}
const legacy = (method, params = {}) => ({ jsonrpc: "2.0", id: 1, method, params });

const SERVER_INFO_META = { "io.modelcontextprotocol/serverInfo": { name: "bikeshed", version } };

test("server/discover names both revisions, the Skills extension, the instructions, and a public five-minute cache", async () => {
  const r = await world().call(...modern("server/discover"));
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.result, {
    resultType: "complete",
    supportedVersions: ["2026-07-28", "2025-06-18"],
    capabilities: { tools: { listChanged: false }, resources: { listChanged: false }, extensions: { "io.modelcontextprotocol/skills": {} } },
    instructions: INSTRUCTIONS,
    ttlMs: 300000,
    cacheScope: "public",
    _meta: SERVER_INFO_META,
  });
  assert.deepEqual([...SUPPORTED_VERSIONS], ["2026-07-28", "2025-06-18"]);
});

test("every 2026-07-28 result is complete and says who answered; the cacheable seven say for how long", async () => {
  const w = world();
  const cases = [
    ["server/discover", {}, true],
    ["tools/list", {}, true],
    ["tools/call", { name: "get_document", arguments: {} }, false],
    ["resources/list", {}, true],
    ["resources/templates/list", {}, true],
    ["resources/read", { uri: SKILL }, true],
    ["skills/list", {}, true],
    ["skills/get", { uri: SKILL }, true],
  ];
  for (const [method, params, cacheable] of cases) {
    const r = await w.call(...modern(method, params));
    assert.equal(r.status, 200, `${method} status`);
    const result = r.body.result;
    assert.ok(result, `${method} answered ${JSON.stringify(r.body.error)}`);
    assert.equal(result.resultType, "complete", `${method} resultType`);
    assert.deepEqual(result._meta, SERVER_INFO_META, `${method} serverInfo`);
    if (cacheable) assert.deepEqual([result.ttlMs, result.cacheScope], [300000, "public"], `${method} cache fields`);
    else assert.equal("ttlMs" in result || "cacheScope" in result, false, `${method} is not cacheable`);
  }
  assert.equal((await w.call(...modern("tools/list"))).body.result.tools.length, 38, "the same tools as 2025-06-18");
});

test("a modern request whose standard headers are missing or disagree is refused with 400 and -32020, never cached", async () => {
  const w = world();
  const cases = [
    ["no MCP-Protocol-Version", modern("tools/list", {}, { "mcp-protocol-version": undefined }), "the MCP-Protocol-Version header is missing"],
    ["MCP-Protocol-Version disagrees", modern("tools/list", {}, { "mcp-protocol-version": "2025-06-18" }), "MCP-Protocol-Version is 2025-06-18, but params._meta names 2026-07-28"],
    ["no Mcp-Method", modern("tools/list", {}, { "mcp-method": undefined }), "the Mcp-Method header is missing"],
    ["Mcp-Method disagrees", modern("tools/list", {}, { "mcp-method": "skills/list" }), "Mcp-Method is skills/list, but the body's method is tools/list"],
    ["no Mcp-Name on tools/call", modern("tools/call", { name: "list_documents", arguments: {} }, { "mcp-name": undefined }), "the Mcp-Name header is missing for tools/call"],
    ["Mcp-Name disagrees on tools/call", modern("tools/call", { name: "list_documents", arguments: {} }, { "mcp-name": "trash_document" }), "Mcp-Name is trash_document, but the body names list_documents"],
    ["no Mcp-Name on resources/read", modern("resources/read", { uri: SKILL }, { "mcp-name": undefined }), "the Mcp-Name header is missing for resources/read"],
    ["Mcp-Name disagrees on resources/read", modern("resources/read", { uri: SKILL }, { "mcp-name": "skill://bs-share/SKILL.md" }), `Mcp-Name is skill://bs-share/SKILL.md, but the body names ${SKILL}`],
    ["a modern header on a request with no _meta", [legacy("tools/list"), { "mcp-protocol-version": MODERN }], "MCP-Protocol-Version is 2026-07-28, but params._meta names no protocol version"],
  ];
  for (const [label, [body, headers], message] of cases) {
    const r = await w.call(body, headers);
    assert.deepEqual({ status: r.status, error: r.body.error }, { status: 400, error: { code: -32020, message } }, label);
    assert.equal(r.headers["cache-control"], "private, no-store", `${label}: a refusal is never cached`);
  }
});

test("a revision this server does not answer is refused with 400, -32022 and the ones it does", async () => {
  const [body, headers] = modern("tools/list");
  body.params._meta = { ...META, "io.modelcontextprotocol/protocolVersion": "1900-01-01" };
  const r = await world().call(body, { ...headers, "mcp-protocol-version": "1900-01-01" });
  assert.deepEqual({ status: r.status, error: r.body.error }, {
    status: 400,
    error: { code: -32022, message: "Unsupported protocol version", data: { supported: ["2026-07-28", "2025-06-18"], requested: "1900-01-01" } },
  });
});

test("taking 2026-07-28 out of the supported list sends every modern request back to 2025-06-18", () => {
  // The rollback is one line. This is what it does: a client that follows the
  // specification reads `supported` and retries on the legacy revision.
  const [body, headers] = modern("tools/list");
  assert.deepEqual(eraOf(body, headers), { era: "modern" });
  assert.deepEqual(eraOf(body, headers, ["2025-06-18"]), {
    refusal: { status: 400, code: -32022, message: "Unsupported protocol version", data: { supported: ["2025-06-18"], requested: "2026-07-28" } },
  });
  assert.deepEqual(eraOf(legacy("tools/list"), {}, ["2025-06-18"]), { era: "legacy" }, "a legacy request is untouched by the rollback");
});

test("a method 2026-07-28 does not have is 404 with -32601, so a client never mistakes it for a legacy server", async () => {
  const w = world();
  for (const method of ["absent/method", "ping", "initialize/whatever", "logging/setLevel"]) {
    const r = await w.call(...modern(method));
    assert.deepEqual({ status: r.status, error: r.body.error }, { status: 404, error: { code: -32601, message: `unknown method "${method}"` } }, method);
    assert.equal(r.headers["cache-control"], "private, no-store", `${method}: a 404 is never cached`);
  }
  const legacyMiss = await w.call(legacy("absent/method"));
  assert.equal(legacyMiss.status, 200, "2025-06-18 keeps answering an unknown method inside a 200");
});

test("initialize is the legacy era whatever its _meta says", async () => {
  const [body, headers] = modern("initialize");
  const r = await world().call(body, headers);
  assert.equal(r.body.result.protocolVersion, "2025-06-18");
  assert.equal("resultType" in r.body.result, false);
});

test("a 2026-07-28 notification is accepted with 202 and no body", async () => {
  const r = await world().call({ jsonrpc: "2.0", method: "notifications/cancelled", params: { _meta: META } }, { "mcp-protocol-version": MODERN });
  assert.deepEqual({ status: r.status, body: r.body }, { status: 202, body: undefined });
});

test("a 2026-07-28 message inside a batch is refused on its own, and the rest of the batch is answered", async () => {
  const [modernBody] = modern("tools/list");
  const r = await world().call([{ ...legacy("ping"), id: 1 }, { ...modernBody, id: 2 }, { ...legacy("tools/list"), id: 3 }]);
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.map((m) => [m.id, m.error?.code ?? "ok"]), [[1, "ok"], [2, -32600], [3, "ok"]]);
});

test("an unknown tool is -32602 in 2026-07-28 and -32601 in 2025-06-18", async () => {
  const w = world();
  const m = await w.call(...modern("tools/call", { name: "absent_tool" }));
  assert.deepEqual(m.body.error, { code: -32602, message: 'no tool named "absent_tool"' });
  const l = await w.call(legacy("tools/call", { name: "absent_tool" }));
  assert.deepEqual(l.body.error, { code: -32601, message: 'no tool named "absent_tool"' });
});

test("a resource that is not here is -32602 in 2026-07-28 and -32002 in 2025-06-18", async () => {
  const w = world();
  const uri = "skill://bs-nothing/SKILL.md";
  const m = await w.call(...modern("resources/read", { uri }));
  assert.deepEqual({ status: m.status, error: m.body.error }, { status: 200, error: { code: -32602, message: `no resource with uri "${uri}"` } });
  const l = await w.call(legacy("resources/read", { uri }));
  assert.deepEqual(l.body.error, { code: -32002, message: `no resource with uri "${uri}"` });
});

test("a browser preflight may ask for the three standard headers", async () => {
  const asked = "authorization,content-type,mcp-protocol-version,mcp-method,mcp-name";
  const r = await invoke(mcp, { method: "OPTIONS", path: "/mcp", headers: { origin: "https://client.example", "access-control-request-method": "POST", "access-control-request-headers": asked } });
  assert.equal(r.status, 204);
  assert.equal(r.headers["access-control-allow-headers"], asked);
});
