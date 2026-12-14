// SPDX-License-Identifier: Apache-2.0
// A picture an agent reads by path comes back as an image it can look at, and nothing else does (SPEC §19, ADR 0058).
const test = require("node:test");
const assert = require("node:assert/strict");
process.env.GCLOUD_PROJECT = "demo-bikeshed";
process.env.BIKESHED_PUBLIC_ORIGIN = "https://bikeshed.example";
process.env.BIKESHED_BUCKET = "test-bucket";
delete process.env.FUNCTIONS_EMULATOR;
const admin = require("firebase-admin");
const { mcp } = require("../lib/index.js");
const { AGENT_PICTURE_BYTES, pictureType } = require("../lib/lib/files.js");
const { fakeFirestore, fakeToken, withFakeAdmin, invoke } = require("./fakes.js");

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from("IHDR-and-the-rest")]);
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from("JFIF")]);
const GIF = Buffer.from("GIF89a-a-picture");
const WEBP = Buffer.concat([Buffer.from("RIFF"), Buffer.from([0, 0, 0, 0]), Buffer.from("WEBPVP8 ")]);

test("a picture's type is what its bytes say, never its name", () => {
  assert.equal(pictureType(PNG), "image/png");
  assert.equal(pictureType(JPEG), "image/jpeg");
  assert.equal(pictureType(GIF), "image/gif");
  assert.equal(pictureType(Buffer.from("GIF87a")), "image/gif");
  assert.equal(pictureType(WEBP), "image/webp");
  // Negative controls: text, a truncated signature, a RIFF that is not WebP.
  assert.equal(pictureType(Buffer.from("png")), null);
  assert.equal(pictureType(PNG.subarray(0, 7)), null);
  assert.equal(pictureType(Buffer.concat([Buffer.from("RIFF"), Buffer.from([0, 0, 0, 0]), Buffer.from("WAVE")])), null);
  assert.equal(pictureType(Buffer.alloc(0)), null);
});

/** One document, owned by the caller, whose version 1 holds `files`, served from a stubbed bucket. */
function world(files) {
  const token = fakeToken({ uid: "u-owner", email: "owner@example.com", channel: "mcp" });
  const objects = Object.fromEntries(Object.entries(files).map(([rel, data]) => [`docs/brand/v1/${rel}`, Buffer.from(data)]));
  const { db } = fakeFirestore({
    [token.path]: token.record,
    "docs/brand": { ownerUid: "u-owner", members: ["owner@example.com"], currentVersion: "v1", title: "Brand", visibility: "private" },
    "docs/brand/versions/v1": { entry: "index.html", format: "html", files: Object.keys(files) },
  });
  const env = { db, users: { "u-owner": { uid: "u-owner", email: "owner@example.com", emailVerified: true, disabled: false, tokensValidAfterTime: new Date(0).toUTCString() } } };
  const reads = [];
  const call = async (body, headers = {}) => {
    const saved = Object.getOwnPropertyDescriptor(admin, "storage");
    Object.defineProperty(admin, "storage", {
      configurable: true,
      value: () => ({
        bucket: () => ({
          file: (key) => ({
            download: async () => {
              reads.push(key);
              if (!(key in objects)) throw new Error(`no ${key}`);
              return [objects[key]];
            },
          }),
        }),
      }),
    });
    try {
      return await withFakeAdmin(env, () => invoke(mcp, { path: "/mcp", body, headers: { authorization: `Bearer ${token.bearer}`, ...headers } }));
    } finally {
      if (saved) Object.defineProperty(admin, "storage", saved);
      else delete admin.storage;
    }
  };
  return { call, reads };
}

const legacy = (args) => [{ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "get_document", arguments: { id: "brand", ...args } } }];
const MODERN = "2026-07-28";
const modern = (args) => [
  {
    jsonrpc: "2.0",
    id: 7,
    method: "tools/call",
    params: {
      name: "get_document",
      arguments: { id: "brand", ...args },
      _meta: { "io.modelcontextprotocol/protocolVersion": MODERN, "io.modelcontextprotocol/clientInfo": { name: "test", version: "1" }, "io.modelcontextprotocol/clientCapabilities": {} },
    },
  },
  { "mcp-protocol-version": MODERN, "mcp-method": "tools/call", "mcp-name": "get_document" },
];

const PAGE = "<!doctype html><title>Brand</title><img src=references/mood.png alt=''>";

for (const [era, request] of [["2025-06-18", legacy], [MODERN, modern]]) {
  test(`${era}: a picture read by path comes after its JSON as an image, and its base64 nowhere else`, async () => {
    const w = world({ "index.html": PAGE, "references/mood.png": PNG });
    const r = await w.call(...request({ path: "references/mood.png" }));
    assert.equal(r.status, 200);
    const result = r.body.result;
    assert.equal(result.isError, false, JSON.stringify(result));
    assert.equal(result.content.length, 2);
    assert.equal(result.content[0].type, "text");
    assert.deepEqual(result.content[1], { type: "image", data: PNG.toString("base64"), mimeType: "image/png" });
    assert.equal(result.structuredContent.image, "image/png");
    assert.equal(result.structuredContent.size, PNG.length);
    assert.equal(result.structuredContent.binary, true);
    const b64 = PNG.toString("base64");
    assert.ok(!JSON.stringify(result.structuredContent).includes(b64), "structuredContent holds the picture");
    assert.ok(!result.content[0].text.includes(b64), "the JSON text holds the picture");
  });
}

test("a picture's name does not decide its type: GIF bytes named .png are sent as a GIF", async () => {
  const w = world({ "index.html": PAGE, "logo.png": GIF });
  const result = (await w.call(...legacy({ path: "logo.png" }))).body.result;
  assert.equal(result.content[1].mimeType, "image/gif");
});

test("what is not a picture a model reads is named by its size, with why", async () => {
  const cases = {
    "fonts/brand.woff2": [Buffer.from("wOF2-font"), /Only a PNG, JPEG, GIF or WebP comes back as an image/],
    "brief.pdf": [Buffer.from("%PDF-1.7"), /Only a PNG, JPEG, GIF or WebP/],
    "fake.png": [Buffer.from("not a picture"), /is not a PNG, JPEG, GIF or WebP by its bytes/],
    "huge.jpg": [Buffer.concat([JPEG, Buffer.alloc(AGENT_PICTURE_BYTES)]), /Larger than 3\.75 MB/],
  };
  const w = world({ "index.html": PAGE, ...Object.fromEntries(Object.entries(cases).map(([k, [data]]) => [k, data])) });
  for (const [path, [, note]] of Object.entries(cases)) {
    const result = (await w.call(...legacy({ path }))).body.result;
    assert.equal(result.isError, false, path);
    assert.equal(result.content.length, 1, `${path} came back as an image`);
    assert.equal(result.structuredContent.binary, true, path);
    assert.match(result.structuredContent.note, note, path);
  }
  assert.ok(!w.reads.includes("docs/brand/v1/fonts/brand.woff2"), "a font is not read just to be named");
});

test("a text file and the page are answered as before, with no image", async () => {
  const w = world({ "index.html": PAGE, "references/README.md": "Mood board: the light we want." });
  const text = (await w.call(...legacy({ path: "references/README.md" }))).body.result;
  assert.equal(text.content.length, 1);
  assert.equal(text.structuredContent.file, "Mood board: the light we want.");
});
