// SPDX-License-Identifier: Apache-2.0
// Documents, templates and design systems each live in their own space of folders (SPEC §26).

const test = require("node:test");
const assert = require("node:assert/strict");
const admin = require("firebase-admin");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { Timestamp } = require("firebase-admin/firestore");

const { fakeFirestore } = require("./fakes.js");
const { TOOLS } = require("../lib/mcp/tools.js");
const { resolveFolderTarget, kindOf } = require("../lib/lib/folders.js");

const tool = (name) => TOOLS.find((t) => t.name === name);
const OWNER = { uid: "u-owner", emailLower: "owner@example.com" };
const grants = { viewers: [], suggesters: [], editors: [], approvers: [] };
const folder = (name, extra = {}) => ({
  name,
  ownerUid: OWNER.uid,
  ownerEmail: OWNER.emailLower,
  parentId: null,
  ancestors: [],
  ...grants,
  members: [OWNER.emailLower],
  editorMembers: [OWNER.emailLower],
  createdAt: Timestamp.fromMillis(1),
  ...extra,
});
const doc = (title, extra = {}) => ({
  title,
  ownerUid: OWNER.uid,
  ownerEmail: OWNER.emailLower,
  currentVersion: "v1",
  folderId: null,
  ...grants,
  members: [OWNER.emailLower],
  editorMembers: [OWNER.emailLower],
  visibility: "private",
  ...extra,
});

function world() {
  const { db, store } = fakeFirestore({
    "folders/invoices": folder("Invoices"),
    "folders/sales": folder("Sales templates", { kind: "template" }),
    "folders/brands": folder("Brands", { kind: "design" }),
    "docs/memo": doc("Memo"),
    "docs/tpl": doc("Invoice template", { kind: "template" }),
  });
  const ctx = { db, caller: { ...OWNER, channel: "mcp", tokenId: "t1" }, actor: { uid: OWNER.uid, email: OWNER.emailLower, channel: "mcp", tokenId: "t1" } };
  const call = (name, args) => withStorage(() => tool(name).run(ctx, args));
  return { db, store, call };
}

async function withStorage(fn) {
  const objects = new Map();
  const saved = ["storage", "database"].map((k) => [k, Object.getOwnPropertyDescriptor(admin, k)]);
  const before = process.env.BIKESHED_BUCKET;
  process.env.BIKESHED_BUCKET = "test-bucket";
  const object = (name) => ({
    name,
    download: async () => {
      if (!objects.has(name)) throw Object.assign(new Error(`no object ${name}`), { code: 404 });
      return [objects.get(name)];
    },
    save: async (data, opts) => {
      if (opts?.preconditionOpts?.ifGenerationMatch === 0 && objects.has(name)) throw Object.assign(new Error("exists"), { code: 412 });
      objects.set(name, Buffer.from(data));
    },
    exists: async () => [objects.has(name)],
  });
  Object.defineProperty(admin, "storage", {
    configurable: true,
    value: () => ({ bucket: () => ({ file: object, getFiles: async ({ prefix }) => [[...objects.keys()].filter((k) => k.startsWith(prefix)).map(object)] }) }),
  });
  Object.defineProperty(admin, "database", {
    configurable: true,
    value: () => {
      throw new Error("no Realtime Database configured");
    },
  });
  try {
    return await fn();
  } finally {
    for (const [k, d] of saved) if (d) Object.defineProperty(admin, k, d);
    if (before === undefined) delete process.env.BIKESHED_BUCKET;
    else process.env.BIKESHED_BUCKET = before;
  }
}

test("a record with no kind is a document, so nothing made before spaces moves", () => {
  assert.equal(kindOf({}), "document");
  assert.equal(kindOf({ kind: "template" }), "template");
  assert.equal(kindOf({ kind: "design" }), "design");
  assert.equal(kindOf({ kind: "anything else" }), "document");
});

test("a folder refuses what belongs to another space, and says where it goes", async () => {
  const { db } = world();
  const into = (folderId, kind) => resolveFolderTarget(db, folderId, OWNER, kind);
  assert.equal((await into("invoices", "document")).ok, true);
  assert.equal((await into("sales", "template")).ok, true);
  const wrong = await into("sales", "document");
  assert.equal(wrong.ok, false);
  assert.equal(wrong.status, 409);
  assert.match(wrong.error, /that folder is in Templates, and a document is filed in Documents/);
  assert.match((await into("invoices", "design")).error, /a design system is filed in Design systems/);
  // Every space has a root.
  assert.equal((await into(null, "template")).ok, true);
  // Asked without a kind, it only reports the folder's.
  assert.equal((await into("brands")).kind, "design");
});

test("a folder made at a space's root is of that space, and one made inside takes its parent's", async () => {
  const { call, store } = world();
  const root = await call("create_folder", { name: "Proposals", space: "templates" });
  assert.equal(root.space, "Templates");
  assert.equal(store.get(`folders/${root.folderId}`).kind, "template");
  const inside = await call("create_folder", { name: "2026", parent: "sales" });
  assert.equal(store.get(`folders/${inside.folderId}`).kind, "template");
  const plain = await call("create_folder", { name: "Notes" });
  assert.equal(store.get(`folders/${plain.folderId}`).kind, undefined, "a documents folder's record is as it always was");
  await assert.rejects(call("create_folder", { name: "Mixed", parent: "sales", space: "documents" }), /that folder is in Templates/);
  await assert.rejects(call("create_folder", { name: "Bad", space: "drafts" }), /space must be/);
});

test("moving an item into another space's folder is refused, within its own it is not", async () => {
  const { call, store } = world();
  await assert.rejects(call("move_document", { id: "memo", folder: "sales" }), /Templates/);
  assert.equal(store.get("docs/memo").folderId, null, "the refused move changed nothing");
  await assert.rejects(call("move_document", { id: "tpl", folder: "invoices" }), /a template is filed in Templates/);
  await call("move_document", { id: "tpl", folder: "sales" });
  assert.equal(store.get("docs/tpl").folderId, "sales");
});

test("the listings say which space each item and folder is in", async () => {
  const { call } = world();
  const { folders } = await call("list_folders", {});
  assert.deepEqual(Object.fromEntries(folders.map((f) => [f.id, f.space])), { invoices: "Documents", sales: "Templates", brands: "Design systems" });
});

test("a design system is published into a design systems folder, not a documents one", async () => {
  const { call } = world();
  const source = readFileSync(join(__dirname, "fixtures", "design", "acme", "DESIGN.md"), "utf8");
  await assert.rejects(call("publish_document", { title: "Acme", content: source, format: "design", folder: "invoices" }), /a design system is filed in Design systems/);
  const made = await call("publish_document", { title: "Acme", content: source, format: "design", folder: "brands" });
  assert.equal(made.design.name, "Acme");
  assert.equal(made.design.errors, 0);
});
