// SPDX-License-Identifier: Apache-2.0
// Which design a document wears, why, and a restyle that changes only that and waits for the review (SPEC §25).

const test = require("node:test");
const assert = require("node:assert/strict");
const admin = require("firebase-admin");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { Timestamp } = require("firebase-admin/firestore");

const { fakeFirestore } = require("./fakes.js");
const { TOOLS } = require("../lib/mcp/tools.js");

const tool = (name) => TOOLS.find((t) => t.name === name);
const OWNER = { uid: "u-owner", emailLower: "owner@example.com" };
const STRANGER = { uid: "u-x", emailLower: "x@example.com" };
const grants = { viewers: [], suggesters: [], editors: [], approvers: [] };
const folder = (name, extra = {}) => ({ name, ownerUid: OWNER.uid, ownerEmail: OWNER.emailLower, parentId: null, ancestors: [], ...grants, members: [OWNER.emailLower], editorMembers: [OWNER.emailLower], createdAt: Timestamp.fromMillis(1), ...extra });
const ACME = readFileSync(join(__dirname, "fixtures", "design", "acme", "DESIGN.md"), "utf8");
const MEMO = "# Q3 plan\n\nShip the invoice template.\n";

function world() {
  const { db, store } = fakeFirestore({
    "folders/clients": folder("Clients"),
    "folders/acme-co": folder("Acme Co", { parentId: "clients", ancestors: ["clients"] }),
    "folders/brands": folder("Brands", { kind: "design" }),
  });
  const objects = new Map();
  const writes = [];
  const object = (name) => ({
    name,
    download: async () => {
      if (!objects.has(name)) throw Object.assign(new Error(`no object ${name}`), { code: 404 });
      return [objects.get(name)];
    },
    save: async (data, opts) => {
      if (opts?.preconditionOpts?.ifGenerationMatch === 0 && objects.has(name)) throw Object.assign(new Error("exists"), { code: 412 });
      writes.push(name);
      objects.set(name, Buffer.from(data));
    },
    copy: async (to, opts) => {
      if (opts?.preconditionOpts?.ifGenerationMatch === 0 && objects.has(to)) throw Object.assign(new Error("exists"), { code: 412 });
      writes.push(to);
      objects.set(to, objects.get(name));
    },
    exists: async () => [objects.has(name)],
  });
  const bucket = { file: object, getFiles: async ({ prefix }) => [[...objects.keys()].filter((k) => k.startsWith(prefix)).map(object)] };
  const as = (who) => ({ db, caller: { ...who, channel: "mcp", tokenId: "t1" }, actor: { uid: who.uid, email: who.emailLower, channel: "mcp", tokenId: "t1" } });
  const call = (name, args, who = OWNER) => withStorage(bucket, () => tool(name).run(as(who), args));
  return { db, store, objects, writes, call, bucket };
}

async function withStorage(bucket, fn) {
  const saved = ["storage", "database"].map((k) => [k, Object.getOwnPropertyDescriptor(admin, k)]);
  const before = process.env.BIKESHED_BUCKET;
  process.env.BIKESHED_BUCKET = "test-bucket";
  Object.defineProperty(admin, "storage", { configurable: true, value: () => ({ bucket: () => bucket }) });
  Object.defineProperty(admin, "database", { configurable: true, value: () => { throw new Error("no Realtime Database configured"); } });
  try {
    return await fn();
  } finally {
    for (const [k, d] of saved) if (d) Object.defineProperty(admin, k, d);
    if (before === undefined) delete process.env.BIKESHED_BUCKET;
    else process.env.BIKESHED_BUCKET = before;
  }
}

const page = (w, docId) => {
  const v = w.store.get(`docs/${docId}/versions/${w.store.get(`docs/${docId}`).currentVersion}`);
  const i = v.files.indexOf(v.entry);
  return w.objects.get(`docs/${docId}/blobs/${v.hashes[i]}`).toString();
};
const filesOf = (w, docId) => {
  const v = w.store.get(`docs/${docId}/versions/${w.store.get(`docs/${docId}`).currentVersion}`);
  return v.files;
};

async function withAcme() {
  const w = world();
  const made = await w.call("publish_document", { title: "Acme", content: ACME, format: "design", folder: "brands", id: "acme" });
  assert.equal(made.checks.errors, 0, JSON.stringify(made.checks));
  return w;
}

test("a Markdown document asked to wear a design carries its compiled files and links them", async () => {
  const w = await withAcme();
  const made = await w.call("publish_document", { title: "Q3 plan", content: MEMO, design: "acme" });
  assert.deepEqual(made.design, { id: "acme", version: "v1", title: "Acme", reason: "chosen" });
  assert.ok(filesOf(w, made.docId).includes("_design/design.css"));
  assert.match(page(w, made.docId), /<link rel="stylesheet" href="_design\/design\.css">/);
  assert.deepEqual(w.store.get(`bindings/${made.docId}`).design, made.design, "the binding is kept where no reader can read it");
  assert.equal(w.store.get(`docs/${made.docId}`).design, undefined, "and not on the document its readers read");
});

test("a folder's design dresses what is published into it and its subfolders; a chosen one wins; none is a choice", async () => {
  const w = await withAcme();
  await w.call("set_folder_design", { folder: "clients", design: "acme" });
  const inSub = await w.call("publish_document", { title: "Brief", content: MEMO, folder: "acme-co" });
  assert.equal(inSub.design.reason, "folder");
  const none = await w.call("publish_document", { title: "Plain", content: MEMO, folder: "acme-co", design: "none" });
  assert.equal(none.design, undefined);
  assert.doesNotMatch(page(w, none.docId), /_design/);
  const atRoot = await w.call("publish_document", { title: "Elsewhere", content: MEMO });
  assert.equal(atRoot.design, undefined, "a document filed nowhere with a design gets none");
});

test("a page that sets its own styles refuses a design it was asked for, and passes over its folder's, pointing whoever asked to the guide", async () => {
  const previous = process.env.BIKESHED_PUBLIC_ORIGIN;
  process.env.BIKESHED_PUBLIC_ORIGIN = "https://example.test";
  try {
    const guide = /sets its own styles, so no design can dress it until it is design-aware: .+ as https:\/\/example\.test\/skills\/bs-design\/references\/design-aware\.md says$/;
    const w = await withAcme();
    await w.call("set_folder_design", { folder: "clients", design: "acme" });
    const html = "<!doctype html><html><head><title>Own</title><style>body{color:red}</style></head><body><h1>Own</h1></body></html>";
    await assert.rejects(w.call("publish_document", { title: "Own", content: html, format: "html", design: "acme" }), guide);
    const passed = await w.call("publish_document", { title: "Own", content: html, format: "html", folder: "clients" });
    assert.equal(passed.design, undefined);
    assert.match(passed.designPassedOver, guide);
    // A restyle of it is refused the same way.
    await assert.rejects(w.call("update_document", { id: passed.docId, design: "acme" }), guide);
  } finally {
    if (previous === undefined) delete process.env.BIKESHED_PUBLIC_ORIGIN;
    else process.env.BIKESHED_PUBLIC_ORIGIN = previous;
  }
});

test("a refusal to dress a page says why in a reason a client can act on, not only in words", () => {
  const { wearRefusal } = require("../lib/lib/design/apply.js");
  const page = (html) => ({ format: "html", entry: "index.html", files: [{ rel: "index.html", data: Buffer.from(html) }] });
  assert.equal(wearRefusal("document", page("<style>body{color:red}</style><h1>Own</h1>")).reason, "self-styled");
  assert.equal(wearRefusal("design", page("<h1>A design</h1>")).reason, "design-system");
  assert.equal(wearRefusal("document", page('<link rel="stylesheet" href="_design/design.css"><h1>Aware</h1>')), null);
  assert.equal(wearRefusal("document", { format: "markdown", entry: "index.html", files: [] }), null);
});

test("a design the caller cannot read is refused as if it did not exist", async () => {
  const w = await withAcme();
  await assert.rejects(w.call("publish_document", { title: "Q3", content: MEMO, design: "acme" }, STRANGER), /no design system with id "acme"/);
  await assert.rejects(w.call("publish_document", { title: "Q3", content: MEMO, design: "nope" }), /no design system with id "nope"/);
});

test("only a folder of documents carries a design, set by its owners and editors", async () => {
  const w = await withAcme();
  await assert.rejects(w.call("set_folder_design", { folder: "brands", design: "acme" }), /only a folder of documents/);
  await assert.rejects(w.call("set_folder_design", { folder: "clients", design: "acme" }, STRANGER), /no such folder|only an owner or editor/);
  const cleared = await w.call("set_folder_design", { folder: "clients", design: "none" });
  assert.equal(cleared.design, null);
});

test("a restyle changes only the design, writes only what changed, and writes nothing the second time", async () => {
  const w = await withAcme();
  const made = await w.call("publish_document", { title: "Q3 plan", content: MEMO });
  const before = filesOf(w, made.docId);
  w.writes.length = 0;
  const restyled = await w.call("update_document", { id: made.docId, design: "acme" });
  assert.equal(restyled.versionId, "v2");
  assert.equal(restyled.design.id, "acme");
  assert.equal(w.store.get(`docs/${made.docId}/versions/v2`).note, "Design: Acme v1");
  assert.deepEqual(filesOf(w, made.docId).filter((f) => !f.startsWith("_design/")).sort(), before.sort(), "nothing but the design changed");
  // The page, rendered again, and the design's stylesheet: nothing else is written.
  const written = w.writes.map((k) => k.split("/").slice(0, 2).join("/"));
  assert.deepEqual([...new Set(written)], [`docs/${made.docId}`]);
  assert.equal(w.writes.length, 2, `wrote ${w.writes.join(", ")}`);
  w.writes.length = 0;
  const again = await w.call("update_document", { id: made.docId, design: "acme" });
  assert.equal(again.deduped, true);
  assert.deepEqual(w.writes, [], "the same design twice writes nothing");
});

test("updating to a design's new version that changes nothing a page wears makes no version, and records that it wears it", async () => {
  // A design republished with only its own page or prose changed: the offer to update must not stay forever.
  const w = await withAcme();
  const made = await w.call("publish_document", { title: "Q3 plan", content: MEMO, design: "acme" });
  assert.equal(w.store.get(`bindings/${made.docId}`).design.version, "v1");
  const next = await w.call("update_document", { id: "acme", content: `${ACME}\nOne more sentence about the design, which styles nothing.\n`, baseVersion: "v1" });
  assert.equal(next.versionId, "v2");
  const css = (v) => {
    const r = w.store.get(`docs/acme/versions/${v}`);
    return r.hashes[r.files.indexOf("_design/design.css")];
  };
  assert.equal(css("v2"), css("v1"), "the premise: the new version compiles to the same stylesheet");

  const updated = await w.call("update_document", { id: made.docId, design: "acme" });
  assert.equal(updated.deduped, true, "nothing the page wears changed, so no version is made");
  assert.equal(w.store.get(`docs/${made.docId}`).currentVersion, "v1");
  assert.deepEqual(updated.design, { id: "acme", version: "v2", title: "Acme", reason: "chosen" });
  assert.deepEqual(w.store.get(`bindings/${made.docId}`).design, updated.design, "it wears the design's latest version now");
});

test("an agent reading a design system gets its DESIGN.md as written, not a reading of it", async () => {
  // The source of a design system is Markdown already; read as a page, it collapsed into one paragraph.
  const w = await withAcme();
  const read = await w.call("get_document", { id: "acme" });
  assert.equal(read.as, "source");
  assert.equal(read.source, ACME, "the DESIGN.md, byte for byte");
  assert.equal(read.markdown, undefined, "and no reading of it");
});

test("an agent reading a design system is told its own files, never what Bikeshed writes, and a document's reader is not", async () => {
  const w = await withAcme();
  const read = await w.call("get_document", { id: "acme" });
  const paths = read.files.map((f) => f.path);
  assert.ok(paths.includes("DESIGN.md"), paths.join(", "));
  assert.equal(read.files.find((f) => f.path === "DESIGN.md").size, Buffer.byteLength(ACME));
  assert.ok(paths.every((p) => p !== "index.html" && !p.startsWith("_design/") && !p.startsWith("exports/")), paths.join(", "));
  // The premise: the version does hold what is left out.
  assert.ok(w.store.get("docs/acme/versions/v1").files.includes("_design/design.css"));
  assert.equal(read.filesTotal, undefined, "nothing was cut");
  assert.equal((await w.call("get_document", { id: "acme", path: "DESIGN.md" })).files, undefined, "one file by path lists none");
  const made = await w.call("publish_document", { title: "Memo", content: MEMO });
  assert.equal((await w.call("get_document", { id: made.docId })).files, undefined);
});

test("a restyle keeps a Markdown page's title, taken from its first heading as when it was published", async () => {
  // A restyle changes only the design: the page's <title> is its first heading, as publishing made it.
  const w = await withAcme();
  const made = await w.call("publish_document", { title: "Plan for the third quarter", content: MEMO });
  const titleOf = () => /<title>([^<]*)<\/title>/.exec(page(w, made.docId))[1];
  assert.equal(titleOf(), "Q3 plan", "published: its first heading");
  await w.call("update_document", { id: made.docId, design: "acme" });
  assert.equal(titleOf(), "Q3 plan", "restyled: the same");
  const dressed = await w.call("publish_document", { title: "Plan for the third quarter", content: MEMO, design: "acme" });
  assert.equal(/<title>([^<]*)<\/title>/.exec(page(w, dressed.docId))[1], "Q3 plan", "and dressed at its first publish, as without a design");
});

test("a restyle waits for the review", async () => {
  const w = await withAcme();
  const made = await w.call("publish_document", { title: "Q3 plan", content: MEMO });
  w.store.set(`docs/${made.docId}/versions/v1/annotations/t1`, { resolved: false, createdAt: Timestamp.fromMillis(5), anchor: { exact: "Ship" }, authorEmail: OWNER.emailLower });
  await assert.rejects(w.call("update_document", { id: made.docId, design: "acme" }), /restyling waits for the review/);
});

test("a template's AGENTS.md opens in its two tagged parts, and a save keeps them", async () => {
  const { createDoc } = require("../lib/index.js");
  const { withFakeAdmin, invoke } = require("./fakes.js");
  const { makingPart, workingPart } = require("../lib/lib/instructions.js");
  const w = await withAcme();
  const made = await w.call("publish_document", { title: "Invoice", kind: "template", content: "# Invoice" });
  const sessions = { o: { uid: OWNER.uid, email: OWNER.emailLower, email_verified: true } };
  const design = (body) =>
    withStorage(w.bucket, () => withFakeAdmin({ db: w.db, sessions }, () => invoke(createDoc, { path: "/design", headers: { cookie: "__session=o" }, body: { docId: made.docId, ...body } })));
  const fresh = await design({ op: "file", path: "AGENTS.md" });
  assert.equal(fresh.body.exists, false);
  assert.match(fresh.body.markdown, /^<making-a-document>$[\s\S]*^<\/making-a-document>$[\s\S]*^<working-on-the-document>$\n\n## What this is[\s\S]*^<\/working-on-the-document>$/m, "a template's starts in its two parts");
  const html = fresh.body.html
    .replace("<strong>Ask first:</strong>", "<strong>Ask first:</strong> the client and the work.")
    .replace("<h2>Rules</h2>", "<h2>Rules</h2>\n<ul><li>Recheck every total after any edit.</li></ul>");
  const saved = await design({ op: "file-save", path: "AGENTS.md", baseVersion: "v1", html });
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  assert.equal(saved.body.warnings, undefined, "the starter is in its tags, so nothing is missing");
  const head = w.store.get(`docs/${made.docId}`).currentVersion;
  const v = w.store.get(`docs/${made.docId}/versions/${head}`);
  const agents = w.objects.get(`docs/${made.docId}/blobs/${v.hashes[v.files.indexOf("AGENTS.md")]}`).toString();
  assert.match(makingPart(agents), /Ask first:\*\* the client and the work\./);
  assert.match(workingPart(agents), /^# Instructions for agents\n\n## What this is[\s\S]*## Rules\n\n- Recheck every total after any edit\.\n/);
});

test("instructions for agents are read by readers, written by editors, and an untouched save mints nothing", async () => {
  const { createDoc } = require("../lib/index.js");
  const { withFakeAdmin, invoke } = require("./fakes.js");
  const w = await withAcme();
  const made = await w.call("publish_document", { title: "Q3 plan", content: MEMO });
  const own = await w.call("publish_document", { title: "Own", format: "html", content: "<!doctype html><html><head><title>Own</title><style>body{color:red}</style></head><body><h1>Own</h1></body></html>" });
  const sessions = { o: { uid: OWNER.uid, email: OWNER.emailLower, email_verified: true }, x: { uid: STRANGER.uid, email: STRANGER.emailLower, email_verified: true } };
  const design = (who, body) =>
    withStorage(w.bucket, () => withFakeAdmin({ db: w.db, sessions }, () => invoke(createDoc, { path: "/design", headers: { cookie: `__session=${who}` }, body: { docId: made.docId, ...body } })));
  const fresh = await design("o", { op: "file", path: "AGENTS.md" });
  assert.equal(fresh.status, 200);
  assert.equal(fresh.body.exists, false);
  assert.match(fresh.body.markdown, /^# Instructions for agents\n\n## What this is/, "a new one starts as the lean shape");
  assert.equal((await design("x", { op: "file", path: "AGENTS.md" })).status, 404, "a stranger reads nothing, not even that it is there");
  assert.equal((await design("x", { op: "file", path: "DESIGN.md" })).status, 404, "nor learns what kind it is");
  assert.equal((await design("x", { op: "file-save", path: "AGENTS.md", baseVersion: "v1", html: "<p>x</p>" })).status, 404, "nor writes it");
  const html = fresh.body.html.replace("<h2>Rules</h2>", "<h2>Rules</h2>\n<ul><li>Keep the rollback section current.</li></ul>");
  const saved = await design("o", { op: "file-save", path: "AGENTS.md", baseVersion: "v1", html, note: "Instructions for agents" });
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  assert.equal(saved.body.versionId, "v2");
  assert.equal(w.store.get(`docs/${made.docId}/versions/v2`).note, "Instructions for agents");
  const reread = await design("o", { op: "file", path: "AGENTS.md" });
  assert.match(reread.body.markdown, /- Keep the rollback section current\./);
  const untouched = await design("o", { op: "file-save", path: "AGENTS.md", baseVersion: "v2", html: reread.body.html });
  assert.equal(untouched.body.deduped, true, "saving it unchanged mints no version");
  const stale = await design("o", { op: "file-save", path: "AGENTS.md", baseVersion: "v1", html });
  assert.equal(stale.status, 409);
  assert.match(stale.body.error, /your edit is kept/);
  assert.equal((await design("o", { op: "file", path: "DESIGN.md" })).status, 400, "a document has no DESIGN.md to edit");
  // An open thread holds the save, as it holds a restyle, and nothing is written.
  w.store.set(`docs/${made.docId}/versions/v2/annotations/t1`, { resolved: false, createdAt: Timestamp.fromMillis(5), anchor: { exact: "Ship" }, authorEmail: OWNER.emailLower });
  const held = await design("o", { op: "file-save", path: "AGENTS.md", baseVersion: "v2", html: html.replace("rollback", "release") });
  assert.equal(held.status, 409);
  assert.match(held.body.error, /saving AGENTS\.md waits for the review/);
  assert.equal(w.store.get(`docs/${made.docId}`).currentVersion, "v2");
});

test("a preview shows a document in a design, or a design with an unsaved edit, and stores nothing", async () => {
  const { createDoc } = require("../lib/index.js");
  const { withFakeAdmin, invoke } = require("./fakes.js");
  const w = await withAcme();
  const made = await w.call("publish_document", { title: "Q3 plan", content: MEMO });
  const own = await w.call("publish_document", { title: "Own", format: "html", content: "<!doctype html><html><head><title>Own</title><style>body{color:red}</style></head><body><h1>Own</h1></body></html>" });
  const sessions = { o: { uid: OWNER.uid, email: OWNER.emailLower, email_verified: true }, x: { uid: STRANGER.uid, email: STRANGER.emailLower, email_verified: true } };
  const design = (who, body) =>
    withStorage(w.bucket, () => withFakeAdmin({ db: w.db, sessions }, () => invoke(createDoc, { path: "/design", headers: { cookie: `__session=${who}` }, body })));
  w.writes.length = 0;

  const dressed = await design("o", { op: "preview", docId: made.docId, design: "acme" });
  assert.equal(dressed.status, 200, JSON.stringify(dressed.body));
  assert.deepEqual(dressed.body.design, { id: "acme", version: "v1", title: "Acme" });
  assert.match(dressed.body.html, new RegExp(`<head[^>]*><base href="/content/${made.docId}/v1/">`), "its own files resolve from its own address");
  assert.match(dressed.body.html, /<link rel="stylesheet" href="\/content\/acme\/v1\/_design\/design\.css">/, "and the design's stylesheet from the design's");
  const plain = await design("o", { op: "preview", docId: made.docId, design: null });
  assert.doesNotMatch(plain.body.html, /_design/, "no design is a choice for Markdown");
  assert.equal((await design("x", { op: "preview", docId: made.docId, design: null })).status, 404, "a stranger is shown nothing of the document");
  assert.equal((await design("o", { op: "preview", docId: made.docId, design: "nope" })).status, 404, "a design the caller cannot read is as absent");
  // A page that sets its own styles is refused with a reason the app acts on: it offers the agent that makes it design-aware.
  const refused = await design("o", { op: "preview", docId: own.docId, design: "acme" });
  assert.equal(refused.status, 409);
  assert.equal(refused.body.reason, "self-styled");
  assert.match(refused.body.error, /sets its own styles/);

  const source = await design("o", { op: "file", docId: "acme", path: "DESIGN.md" });
  const edited = source.body.html.replace("#1A4D8F", "#0F3D78");
  const unsaved = await design("o", { op: "file-preview", docId: "acme", path: "DESIGN.md", html: edited });
  assert.equal(unsaved.status, 200, JSON.stringify(unsaved.body));
  assert.equal(unsaved.body.checks.errors, 0);
  // Up to its own </style>: the stylesheet registers its addresses as "<url> | none", so it holds a '<' that closes nothing.
  assert.match(unsaved.body.html, /<style>(?:(?!<\/style>)[\s\S])*--color-primary:\s*#0f3d78/i, "the unsaved stylesheet is in the page");
  assert.doesNotMatch(unsaved.body.html, /href="_design\/design\.css"/, "not the stored one");
  assert.equal((await design("x", { op: "file-preview", docId: "acme", path: "DESIGN.md", html: edited })).status, 404);

  assert.deepEqual(w.writes, [], "a preview writes nothing");
  assert.equal(w.store.get(`docs/${made.docId}`).currentVersion, "v1");
  assert.equal(w.store.get("docs/acme").currentVersion, "v1");
});

test("a document keeps its design through every update, its page alone or a whole bundle", async () => {
  // A design is changed by a restyle and nothing else (§25), so an update
  // that does not mention one keeps it, rendered and carried.
  const w = await withAcme();
  const made = await w.call("publish_document", { title: "Q3 plan", content: MEMO, design: "acme" });
  const css = () => filesOf(w, made.docId).includes("_design/design.css");
  const linked = () => /<link rel="stylesheet" href="_design\/design\.css">/.test(page(w, made.docId));

  await w.call("update_document", { id: made.docId, content: "# Q3 plan\n\nShip the invoice and quote templates.\n" });
  assert.ok(css() && linked(), "a page sent alone keeps the design");

  const { createDoc } = require("../lib/index.js");
  const { withFakeAdmin, invoke } = require("./fakes.js");
  const AdmZip = require("adm-zip");
  const z = new AdmZip();
  z.addFile("index.md", Buffer.from("# Q3 plan\n\nA whole new bundle.\n"));
  const zip = z.toBuffer();
  const sessions = { o: { uid: OWNER.uid, email: OWNER.emailLower, email_verified: true } };
  const current = w.store.get(`docs/${made.docId}`).currentVersion;
  const res = await withStorage(w.bucket, () => withFakeAdmin({ db: w.db, sessions }, () =>
    invoke(createDoc, { headers: { cookie: "__session=o", "content-type": "application/octet-stream" }, query: { filename: "plan.zip", update: made.docId, baseVersion: current }, rawBody: zip, body: zip })));
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.match(page(w, made.docId), /A whole new bundle/);
  assert.ok(css() && linked(), "a whole bundle without _design/ keeps the design too");
});

test("a page that links the design's stylesheet with no design behind it is published with a warning", async () => {
  const w = await withAcme();
  const aware = '<!doctype html><html><head><title>Memo</title><link rel="stylesheet" href="_design/design.css"></head><body><h1>Memo</h1></body></html>';
  const bare = await w.call("publish_document", { title: "Memo", content: aware, format: "html" });
  assert.match(bare.designMissing, /links _design\/design\.css, but no design is behind it/);
  const dressed = await w.call("publish_document", { title: "Memo", content: aware, format: "html", design: "acme" });
  assert.equal(dressed.designMissing, undefined, "a design behind it says nothing");
  const own = await w.call("publish_document", { title: "Own", content: "<!doctype html><html><head><title>Own</title></head><body><p>x</p></body></html>", format: "html" });
  assert.equal(own.designMissing, undefined, "nor does a page that never asked for one");
});

test("get_lineage tells an editor the design a document wears, and a reader nothing of it", async () => {
  const w = await withAcme();
  const made = await w.call("publish_document", { title: "Q3 plan", content: MEMO, design: "acme" });
  const mine = await w.call("get_lineage", { id: made.docId });
  assert.deepEqual(mine.design, { id: "acme", version: "v1", title: "Acme", reason: "chosen" });
  assert.equal(mine.madeFrom, undefined, "made from no template");
  w.store.set(`docs/${made.docId}`, { ...w.store.get(`docs/${made.docId}`), visibility: "public" });
  const theirs = await w.call("get_lineage", { id: made.docId }, STRANGER);
  assert.equal(theirs.id, made.docId, "a reader may ask");
  assert.equal(theirs.design, undefined, "and is not told the design");
});

test("every write names the instructions for agents it was made with", async () => {
  const w = await withAcme();
  const made = await w.call("publish_document", { title: "Q3 plan", content: MEMO, files: [{ path: "AGENTS.md", content: "# Instructions for agents\n\n## Rules\n\n- Keep the rollback section current.\n" }] });
  assert.deepEqual(made.instructions, { path: "AGENTS.md", version: "v1" });
  const updated = await w.call("update_document", { id: made.docId, content: "# Q3 plan\n\nShip it.\n" });
  assert.deepEqual(updated.instructions, { path: "AGENTS.md", version: "v2" });
  const plain = await w.call("publish_document", { title: "Plain", content: MEMO });
  assert.equal(plain.instructions, undefined, "a document with none names none");
});

test("a design system uploaded as a new document says how its checks came out, as publish_document does", async () => {
  // The CLI publishes through POST /publish; without its checks a first design's warnings reached nobody.
  const { createDoc } = require("../lib/index.js");
  const { withFakeAdmin, invoke } = require("./fakes.js");
  const w = world();
  const sessions = { o: { uid: OWNER.uid, email: OWNER.emailLower, email_verified: true } };
  const body = Buffer.from(ACME);
  const res = await withStorage(w.bucket, () => withFakeAdmin({ db: w.db, sessions }, () =>
    invoke(createDoc, { headers: { cookie: "__session=o", "content-type": "application/octet-stream" }, query: { filename: "DESIGN.md", title: "Acme" }, rawBody: body, body })));
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.checks?.errors, 0, JSON.stringify(res.body));
  assert.equal(typeof res.body.checks?.warnings, "number");
  assert.ok(Array.isArray(res.body.checks?.findings));
});

const LOGO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8"/></svg>';
const GLOSSY = ACME.replace("name: Acme", "name: Glossy");

test("a design's graphics reach a document with its stylesheet, are written to it once, and go when its design does", async () => {
  const w = await withAcme();
  const glossy = await w.call("publish_document", {
    title: "Glossy",
    content: GLOSSY,
    format: "design",
    folder: "brands",
    id: "glossy",
    files: [{ path: "logo/glossy.svg", content: LOGO }, { path: "effects.css", content: ":root { --shadow-2: 0 8px 24px #00000033; }" }],
  });
  assert.equal(glossy.checks.errors, 0, JSON.stringify(glossy.checks));
  const made = await w.call("publish_document", { title: "Q3 plan", content: MEMO, design: "glossy" });
  assert.ok(filesOf(w, made.docId).includes("_design/graphics/logo/glossy.svg"), filesOf(w, made.docId).join(", "));
  const { createHash } = require("node:crypto");
  const logoKey = `docs/${made.docId}/blobs/${createHash("sha256").update(LOGO).digest("hex")}`;
  assert.equal(w.objects.get(logoKey)?.toString(), LOGO, "the graphic is in the document's own store");
  assert.equal(w.writes.filter((k) => k === logoKey).length, 1, "written once");

  await w.call("update_document", { id: made.docId, design: "acme" });
  assert.deepEqual(filesOf(w, made.docId).filter((f) => f.startsWith("_design/graphics/")), [], "restyled away, its graphics go with it");
  w.writes.length = 0;
  await w.call("update_document", { id: made.docId, design: "glossy" });
  assert.ok(filesOf(w, made.docId).includes("_design/graphics/logo/glossy.svg"), "and come back with it");
  assert.ok(!w.writes.includes(logoKey), "without writing the graphic's bytes a second time");

  // An unsaved edit's preview puts the stylesheet in the page, so its graphics are addressed from the page.
  const { createDoc } = require("../lib/index.js");
  const { withFakeAdmin, invoke } = require("./fakes.js");
  const sessions = { o: { uid: OWNER.uid, email: OWNER.emailLower, email_verified: true } };
  const design = (body) => withStorage(w.bucket, () => withFakeAdmin({ db: w.db, sessions }, () => invoke(createDoc, { path: "/design", headers: { cookie: "__session=o" }, body })));
  const source = await design({ op: "file", docId: "glossy", path: "DESIGN.md" });
  const unsaved = await design({ op: "file-preview", docId: "glossy", path: "DESIGN.md", html: source.body.html.replace("#1A4D8F", "#0F3D78") });
  assert.equal(unsaved.status, 200, JSON.stringify(unsaved.body));
  const sheet = /<style>((?:(?!<\/style>)[\s\S])*--logo:(?:(?!<\/style>)[\s\S])*)<\/style>/.exec(unsaved.body.html)?.[1] ?? "";
  assert.match(sheet, /--logo: url\("_design\/graphics\/logo\/glossy\.svg"\)/);
  assert.doesNotMatch(sheet, /url\("graphics\//, "no address is left relative to a stylesheet that is no longer where it was");
});

test("a design whose effects or graphics fail their checks cannot be applied, as one that loads from another site cannot", async () => {
  const w = await withAcme();
  const effects = await w.call("publish_document", {
    title: "Leaky",
    content: GLOSSY.replace("name: Glossy", "name: Leaky"),
    format: "design",
    folder: "brands",
    id: "leaky",
    files: [{ path: "effects.css", content: ':root { --pattern: url("https://evil.example/p.svg"); }' }],
  });
  assert.ok(effects.checks.findings.some((f) => f.rule === "bikeshed/effects" && f.severity === "error"), JSON.stringify(effects.checks));
  await assert.rejects(w.call("publish_document", { title: "Q3", content: MEMO, design: "leaky" }), /must be fixed before it can be applied\. Its page, \/d\/leaky, lists them under Checks/);
  const graphics = await w.call("publish_document", {
    title: "Scripted",
    content: GLOSSY.replace("name: Glossy", "name: Scripted"),
    format: "design",
    folder: "brands",
    id: "scripted",
    files: [{ path: "logo.svg", content: '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>' }],
  });
  assert.ok(graphics.checks.findings.some((f) => f.rule === "bikeshed/graphics" && f.path === "logo.svg"), JSON.stringify(graphics.checks));
  await assert.rejects(w.call("publish_document", { title: "Q3", content: MEMO, design: "scripted" }), /must be fixed before it can be applied/);
  // Negative control: the same design without the bad file applies.
  const fine = await w.call("publish_document", { title: "Q3", content: MEMO, design: "acme" });
  assert.equal(fine.design.id, "acme");
});

test("a page's copy of a design's component travels from a template into its document, and a restyle away leaves it as it was", async () => {
  // ADR 0064: the folder is the page's own, so nothing that lays or takes _design/ may touch it.
  const w = await withAcme();
  await w.call("publish_document", { title: "Bureau", content: ACME.replace(/^name: .*$/m, "name: Bureau").replace(/#[0-9a-fA-F]{6}/, "#123456"), format: "design", folder: "brands", id: "bureau" });
  const parts = { "acme/components/menu/menu.css": ".menu { background: var(--color-crust, var(--color-band)); }", "acme/components/menu/menu.js": "// menu", "acme/assets/loaf.svg": '<svg xmlns="http://www.w3.org/2000/svg"/>' };
  const html = '<!doctype html><html><head><title>Memo</title><link rel="stylesheet" href="_design/design.css"><link rel="stylesheet" href="acme/components/menu/menu.css"><script src="acme/components/menu/menu.js" defer></script></head><body><h1>Memo</h1></body></html>';
  const kept = (docId) => filesOf(w, docId).filter((f) => f.startsWith("acme/")).sort();
  const bytes = (docId, rel) => {
    const v = w.store.get(`docs/${docId}/versions/${w.store.get(`docs/${docId}`).currentVersion}`);
    return w.objects.get(`docs/${docId}/blobs/${v.hashes[v.files.indexOf(rel)]}`).toString();
  };
  const template = await w.call("publish_document", { kind: "template", format: "html", title: "Memo", content: html, files: Object.entries(parts).map(([path, content]) => ({ path, content })), design: "acme" });
  const made = await w.call("publish_document", { title: "June", template: template.docId, content: html.replace("<h1>Memo", "<h1>June") });
  assert.deepEqual(kept(made.docId), Object.keys(parts).sort(), "it came with the template");
  await w.call("update_document", { id: made.docId, design: "bureau" });
  assert.equal(w.store.get(`docs/${made.docId}`).currentVersion, "v2", "the premise: the restyle made a version");
  for (const [rel, text] of Object.entries(parts)) assert.equal(bytes(made.docId, rel), text, rel);
  assert.match(bytes(made.docId, "index.html"), /acme\/components\/menu\/menu\.js/, "still linked");
});

test("a design system wears no design, and a restyle is sent alone", async () => {
  const w = await withAcme();
  await assert.rejects(w.call("update_document", { id: "acme", design: "acme" }), /always shown in itself/);
  const made = await w.call("publish_document", { title: "Q3 plan", content: MEMO });
  await assert.rejects(w.call("update_document", { id: made.docId, design: "acme", content: "# x" }), /send design alone/);
});

test("a design applied is Recent, newest first and once: chosen, restyled or set on a folder; never inherited or previewed", async () => {
  const { createDoc } = require("../lib/index.js");
  const { withFakeAdmin, invoke } = require("./fakes.js");
  const { rememberDesign, RECENT_DESIGNS } = require("../lib/lib/recent-designs.js");
  const w = await withAcme();
  const recent = () => w.store.get(`users/${OWNER.uid}`)?.recentDesigns;
  const second = await w.call("publish_document", { title: "Bureau", content: ACME.replace(/^name: .*$/m, "name: Bureau"), format: "design", folder: "brands", id: "bureau" });
  assert.equal(second.checks.errors, 0);
  assert.equal(recent(), undefined, "publishing a design system applies none");

  const chosen = await w.call("publish_document", { title: "Q3 plan", content: MEMO, design: "acme" });
  assert.deepEqual(recent(), ["acme"]);
  await w.call("set_folder_design", { folder: "clients", design: "bureau" });
  assert.deepEqual(recent(), ["bureau", "acme"]);
  const inherited = await w.call("publish_document", { title: "Brief", content: MEMO, folder: "acme-co" });
  assert.equal(inherited.design.reason, "folder");
  assert.deepEqual(recent(), ["bureau", "acme"], "a folder's design is the folder's choice, not this publish's");
  await w.call("update_document", { id: chosen.docId, design: "acme" });
  assert.deepEqual(recent(), ["acme", "bureau"], "applied again, it comes first, listed once");

  const sessions = { o: { uid: OWNER.uid, email: OWNER.emailLower, email_verified: true } };
  const viaDesign = (body) => withStorage(w.bucket, () => withFakeAdmin({ db: w.db, sessions }, () => invoke(createDoc, { path: "/design", headers: { cookie: "__session=o" }, body })));
  assert.equal((await viaDesign({ op: "preview", docId: chosen.docId, design: "bureau" })).status, 200);
  assert.deepEqual(recent(), ["acme", "bureau"], "a preview is not a use");

  for (let i = 0; i < RECENT_DESIGNS + 3; i++) await rememberDesign(w.db, OWNER.uid, `d${i}`);
  assert.equal(recent().length, RECENT_DESIGNS);
  assert.equal(recent()[0], `d${RECENT_DESIGNS + 2}`);
});

test("a design's own poster and its files stay in the design: a document wearing it carries only _design/", async () => {
  const w = world();
  const poster = '<!doctype html><html><head><link rel="stylesheet" href="_design/design.css"></head><body><h1>Acme</h1><script src="components/menu.js"></script></body></html>';
  const files = [{ path: "poster.html", content: poster }, { path: "components/menu.js", content: "// menu" }];
  const design = await w.call("publish_document", { title: "Acme", content: ACME, format: "design", folder: "brands", id: "acme", files });
  assert.equal(design.checks.errors, 0, JSON.stringify(design.checks));
  assert.ok(filesOf(w, "acme").includes("poster.html") && filesOf(w, "acme").includes("components/menu.js"), filesOf(w, "acme").join(", "));
  assert.match(page(w, "acme"), /<iframe src="poster\.html"/);
  const made = await w.call("publish_document", { title: "Q3 plan", content: MEMO, design: "acme" });
  assert.deepEqual(filesOf(w, made.docId).filter((f) => !f.startsWith("_design/")).sort(), ["index.html", "index.md"]);
  assert.deepEqual(filesOf(w, made.docId).filter((f) => /poster|menu/.test(f)), []);
});
