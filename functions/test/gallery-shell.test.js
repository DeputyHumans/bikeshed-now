// SPDX-License-Identifier: Apache-2.0
// /templates and /designs: the gallery's shell, with what Built in holds as words a crawler can read, cached as the catalogue is (SPEC §2, §26).

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { Timestamp } = require("firebase-admin/firestore");

const { fakeFirestore, withFakeAdmin, invoke } = require("./fakes.js");
const { docShell } = require("../lib/index.js");
const { resetShellCacheForTests } = require("../lib/lib/shell.js");

// The built shell, as Hosting serves it: `loadShell` adopts only a page with the root marker and a hashed module asset.
const TEMPLATE = readFileSync(join(__dirname, "..", "..", "app", "index.html"), "utf8").replace(
  "</head>",
  '<script type="module" src="/assets/index-test.js"></script></head>',
);
const OP = { uid: "u-op", emailLower: "op@example.com" };
const grants = { viewers: [], suggesters: [], editors: [], approvers: [] };
const at = Timestamp.fromMillis(1);
const ROOT = [{ folderId: "builtin-t", visibility: "public", expiresAt: null }];
const sets = (m) => ({ members: m, suggesterMembers: m, editorMembers: m, approverMembers: m });
const folder = (id, extra) => ({ folderId: id, ownerUid: OP.uid, ownerEmail: OP.emailLower, ...grants, ...sets([OP.emailLower]), parentId: null, ancestors: [], depth: 0, reach: ROOT, kind: "template", createdAt: at, updatedAt: at, ...extra });
const item = (id, folderId, extra) => ({
  docId: id, title: id, slug: id, ownerUid: OP.uid, ownerEmail: OP.emailLower, folderId, kind: "template", currentVersion: "v1",
  visibility: "public", publicEdit: false, ...grants, ...sets([OP.emailLower]), createdAt: at, updatedAt: at, ...extra,
});

function world() {
  return fakeFirestore({
    "folders/builtin-t": folder("builtin-t", { name: "Built in", platform: true, visibility: "public" }),
    "folders/pitch": folder("pitch", { name: "Pitch and present", parentId: "builtin-t", ancestors: ["builtin-t"], depth: 1 }),
    "docs/template-seed": item("template-seed", "pitch", { title: "Seed pitch", latest: { description: "For investors deciding whether to take a meeting." } }),
    // A copy of a template nobody has published yet: never listed, wherever it is filed.
    "docs/template-draft": item("template-draft", "pitch", { title: "Private draft", visibility: "private", unpublished: { at, template: "template-seed" } }),
  });
}

async function get(path) {
  const { db } = world();
  const saved = globalThis.fetch;
  const origin = process.env.BIKESHED_PUBLIC_ORIGIN;
  process.env.BIKESHED_PUBLIC_ORIGIN = "https://bikeshed.example";
  resetShellCacheForTests();
  globalThis.fetch = async () => new Response(TEMPLATE, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
  try {
    return await withFakeAdmin({ db }, () => invoke(docShell, { method: "GET", path }));
  } finally {
    globalThis.fetch = saved;
    if (origin === undefined) delete process.env.BIKESHED_PUBLIC_ORIGIN;
    else process.env.BIKESHED_PUBLIC_ORIGIN = origin;
    resetShellCacheForTests();
  }
}

test("/templates is the shell with what Built in holds, one line an item, cached as the catalogue's own answer is", async () => {
  const res = await get("/templates");
  assert.equal(res.status, 200);
  assert.equal(res.headers["cache-control"], "public, max-age=300");
  const html = String(res.body);
  assert.match(html, /<title>Templates/);
  assert.match(html, /Seed pitch \(Pitch and present\): For investors deciding whether to take a meeting\. https:\/\/bikeshed\.example\/d\/template-seed/);
  assert.doesNotMatch(html, /Private draft/, "a copy nobody has published is never listed");
  assert.doesNotMatch(html, /op@example\.com/);
});

test("/designs answers its own page, and a gallery with nothing in it is the shell with no words", async () => {
  const res = await get("/designs");
  assert.equal(res.status, 200);
  assert.equal(res.headers["cache-control"], "public, max-age=300");
  assert.match(String(res.body), /<title>Design systems/);
  assert.doesNotMatch(String(res.body), /Seed pitch/);
});
