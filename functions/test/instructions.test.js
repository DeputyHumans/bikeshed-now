// SPDX-License-Identifier: Apache-2.0
// A document's AGENTS.md: read first, read by path, and never holding a credential (SPEC §19, §26).

const test = require("node:test");
const assert = require("node:assert/strict");
const admin = require("firebase-admin");

const { TOOLS } = require("../lib/mcp/tools.js");
const { credentialIn, credentialRefusal } = require("../lib/lib/credentials.js");
const { compileOverlay } = require("../lib/lib/publish.js");
const { AGENTS_RULE } = require("../lib/lib/agentsRule.js");

/**
 * Each credential is assembled when the test runs, never written whole: the
 * secret scanner reads this file too, and matches by shape.
 */
const fakes = {
  "a Bikeshed access token": () => ["bsk", "_", "0".repeat(32), ".", "A".repeat(43)].join(""),
  "a private key": () => ["-----BEGIN", " RSA PRIVATE", " KEY-----\nMIIE...\n"].join(""),
  "an AWS access key": () => ["AK", "IA", "Q".repeat(16)].join(""),
  "a Google API key": () => ["AI", "za", "S".repeat(35)].join(""),
  "an AI provider's API key": () => [" sk", "-ant-", "api03-", "x".repeat(40)].join(""),
  "a GitHub token": () => ["gh", "p_", "a".repeat(36)].join(""),
  "a Slack token": () => ["xo", "xb-", "1".repeat(12), "-abc"].join(""),
  "a Stripe secret key": () => ["sk", "_live_", "Z".repeat(24)].join(""),
};

test("each credential shape is found and named, never quoted", () => {
  for (const [kind, make] of Object.entries(fakes)) {
    const text = `## Rules\n\nUse this to deploy: ${make()}\n`;
    assert.equal(credentialIn(text), kind, kind);
    const refusal = credentialRefusal([{ rel: "AGENTS.md", data: Buffer.from(text) }]);
    assert.match(refusal, new RegExp(`AGENTS\\.md holds what looks like ${kind.replace(/[()']/g, ".")}`));
    assert.ok(!refusal.includes(make().trim()), "the refusal repeats the secret");
  }
});

test("lookalikes that are not credentials pass", () => {
  // Negative controls: words about credentials, short or malformed tokens.
  for (const text of [
    "Never paste a private key or an API key here.",
    "Use the sk-sizing guide.",
    `${["AK", "IA"].join("")}SHORT`,
    "bsk_ is the prefix of a Bikeshed token.",
    "ghp_ tokens belong in a secret store.",
    "Ask for the client's tax id; never invent one.",
  ]) {
    assert.equal(credentialIn(text), null, text);
  }
});

test("only an AGENTS.md is held to it, at any depth and in any case", () => {
  const key = fakes["a GitHub token"]();
  assert.equal(credentialRefusal([{ rel: "notes/secret.md", data: Buffer.from(key) }]), null);
  assert.match(credentialRefusal([{ rel: "sub/agents.md", data: Buffer.from(key) }]), /sub\/agents\.md holds/);
});

test("a new version whose AGENTS.md holds a credential is refused before anything is stored", () => {
  const base = { entry: "index.html", format: "html", files: [{ rel: "index.html", data: Buffer.from("<h1>Invoice</h1>") }] };
  const bad = compileOverlay(base, [{ rel: "AGENTS.md", data: Buffer.from(`Deploy with ${fakes["an AWS access key"]()}`) }], "Invoice", 1e9);
  assert.match(bad.error, /AGENTS\.md holds what looks like an AWS access key/);
  const good = compileOverlay(base, [{ rel: "AGENTS.md", data: Buffer.from("## Rules\n\n- Recheck the totals after any edit.\n") }], "Invoice", 1e9);
  assert.equal(good.error, undefined);
});

// --- get_document ------------------------------------------------------------

async function getDocument(args, objects) {
  const tool = TOOLS.find((t) => t.name === "get_document");
  const saved = Object.getOwnPropertyDescriptor(admin, "storage");
  const before = [process.env.BIKESHED_BUCKET, process.env.BIKESHED_PUBLIC_ORIGIN];
  Object.defineProperty(admin, "storage", {
    configurable: true,
    value: () => ({
      bucket: () => ({
        file: (key) => ({
          download: async () => {
            if (!(key in objects)) throw new Error(`no ${key}`);
            return [Buffer.from(objects[key])];
          },
        }),
      }),
    }),
  });
  process.env.BIKESHED_BUCKET = "test-bucket";
  process.env.BIKESHED_PUBLIC_ORIGIN = "https://bikeshed.example";
  try {
    const caller = { uid: "u1", emailLower: "owner@example.com" };
    const data = { ownerUid: "u1", members: [caller.emailLower], currentVersion: "v1", title: "Invoice" };
    const files = Object.keys(objects).map((k) => k.replace("docs/inv/v1/", ""));
    const version = { exists: true, data: () => ({ entry: "index.html", format: "html", files }) };
    const none = { orderBy: () => none, limit: () => none, where: () => none, get: async () => ({ docs: [], empty: true }) };
    const ref = {
      id: "inv",
      get: async () => ({ exists: true, data: () => data }),
      collection: (name) => ({ ...none, doc: () => (name === "versions" ? { get: async () => version } : { get: async () => ({ exists: false }), set: async () => {} }) }),
    };
    const db = { collection: () => ({ doc: () => ref }), getAll: (...refs) => Promise.all(refs.map((r) => r.get())) };
    return await tool.run({ db, caller, actor: { tokenId: "t1" } }, { id: "inv", ...args });
  } finally {
    if (saved) Object.defineProperty(admin, "storage", saved);
    else delete admin.storage;
    [process.env.BIKESHED_BUCKET, process.env.BIKESHED_PUBLIC_ORIGIN] = before;
    if (before[0] === undefined) delete process.env.BIKESHED_BUCKET;
    if (before[1] === undefined) delete process.env.BIKESHED_PUBLIC_ORIGIN;
  }
}

const PAGE = "<!doctype html><html><head><title>Invoice</title></head><body><h1>Invoice INV-2026-014</h1></body></html>";
const RULES = "# Working on this invoice\n\n- Recheck every total after any edit.\n";

test("get_document hands out the AGENTS.md first, with the rule, before anything else", async () => {
  const r = await getDocument({ as: "source" }, { "docs/inv/v1/index.html": PAGE, "docs/inv/v1/AGENTS.md": RULES });
  assert.deepEqual(r.agents, { path: "AGENTS.md", version: "v1", rule: AGENTS_RULE, instructions: RULES });
  const keys = Object.keys(r);
  assert.equal(keys[1], "agents", `the rules come right after the id: ${keys.join(",")}`);
  assert.ok(keys.indexOf("agents") < keys.indexOf("source"));
});

test("a document without one says nothing about it", async () => {
  const r = await getDocument({ as: "source" }, { "docs/inv/v1/index.html": PAGE });
  assert.equal(r.agents, undefined);
});

test("path reads one file of the version: text as text, anything else by size", async () => {
  const text = await getDocument({ path: "notes/terms.md" }, { "docs/inv/v1/index.html": PAGE, "docs/inv/v1/notes/terms.md": "Net 30.", "docs/inv/v1/AGENTS.md": RULES });
  assert.equal(text.file, "Net 30.");
  assert.equal(text.path, "notes/terms.md");
  assert.equal(text.agents.instructions, RULES, "reading a file still hands out the rules first");
  const own = await getDocument({ path: "AGENTS.md" }, { "docs/inv/v1/index.html": PAGE, "docs/inv/v1/AGENTS.md": RULES });
  assert.equal(own.file, RULES);
  assert.equal(own.agents, undefined, "the AGENTS.md itself is not handed out twice");
  const picture = await getDocument({ path: "logo.png" }, { "docs/inv/v1/index.html": PAGE, "docs/inv/v1/logo.png": "png" });
  assert.equal(picture.binary, true);
  assert.equal(picture.file, undefined);
  await assert.rejects(getDocument({ path: "../other/index.html" }, { "docs/inv/v1/index.html": PAGE }), /invalid path/);
  await assert.rejects(getDocument({ path: "x.md", as: "source" }, { "docs/inv/v1/index.html": PAGE }), /not both/);
});
