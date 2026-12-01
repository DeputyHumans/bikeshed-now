// SPDX-License-Identifier: Apache-2.0
// Templates: made, listed, used with content or as a copy its owner fills, and that copy's first publish (SPEC §26).

const test = require("node:test");
const assert = require("node:assert/strict");
const admin = require("firebase-admin");
const { Timestamp } = require("firebase-admin/firestore");

const { fakeFirestore } = require("./fakes.js");
const { TOOLS } = require("../lib/mcp/tools.js");
const { retitlePage } = require("../lib/lib/templates.js");
const { workingPart, makingPart, taggedPart, templateAgentsWarnings } = require("../lib/lib/instructions.js");
const { versionEvents } = require("../lib/lib/events.js");

const tool = (name) => TOOLS.find((t) => t.name === name);
const OWNER = { uid: "u-owner", emailLower: "owner@example.com" };
const ANA = { uid: "u-ana", emailLower: "ana@example.com" };
const grants = { viewers: [], suggesters: [], editors: [], approvers: [] };

const AGENTS = `## Making a document from this template

- **Ask first:** the client and the work.
- **Never invent:** a tax rate.

## Working on a document made from it

### What this is
An invoice.

### Rules
- Recheck every total after any edit.
`;
const PAGE = `<!doctype html><html><head><title>Invoice INV-2026-014</title>
<meta name="description" content="An invoice for Dana Kim at Example Co.">
<meta property="og:title" content="Dana Kim's invoice">
<link rel="stylesheet" href="_design/design.css"></head>
<body><section id="items"><h1>Invoice INV-2026-014</h1><p>Total 1,200.00</p></section></body></html>`;

function world() {
  const { db, store } = fakeFirestore({
    "folders/clients": { name: "Clients", ownerUid: OWNER.uid, ownerEmail: OWNER.emailLower, parentId: null, ancestors: [], ...grants, viewers: [ANA.emailLower], members: [ANA.emailLower, OWNER.emailLower], editorMembers: [OWNER.emailLower], createdAt: Timestamp.fromMillis(1) },
    "folders/sales": { name: "Sales", kind: "template", ownerUid: OWNER.uid, ownerEmail: OWNER.emailLower, parentId: null, ancestors: [], ...grants, members: [OWNER.emailLower], editorMembers: [OWNER.emailLower], createdAt: Timestamp.fromMillis(1) },
  });
  const objects = new Map();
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
    copy: async (to, opts) => {
      if (opts?.preconditionOpts?.ifGenerationMatch === 0 && objects.has(to)) throw Object.assign(new Error("exists"), { code: 412 });
      objects.set(to, objects.get(name));
    },
    exists: async () => [objects.has(name)],
  });
  const bucket = { file: object, getFiles: async ({ prefix }) => [[...objects.keys()].filter((k) => k.startsWith(prefix)).map(object)] };
  const as = (who) => ({ db, caller: { ...who, channel: "mcp", tokenId: "t1" }, actor: { uid: who.uid, email: who.emailLower, channel: "mcp", tokenId: "t1" } });
  const call = (name, args, who = OWNER) => withStorage(bucket, () => tool(name).run(as(who), args));
  const text = (docId, rel, version) => {
    const v = store.get(`docs/${docId}/versions/${version ?? store.get(`docs/${docId}`).currentVersion}`);
    const i = v.files.indexOf(rel);
    return i < 0 ? null : objects.get(`docs/${docId}/blobs/${v.hashes[i]}`).toString();
  };
  return { db, store, objects, call, text, bucket };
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

async function withTemplate() {
  const w = world();
  const made = await w.call("publish_document", {
    title: "Invoice",
    kind: "template",
    format: "html",
    folder: "sales",
    content: PAGE,
    id: "invoice",
    files: [{ path: "AGENTS.md", content: AGENTS }],
  });
  assert.equal(w.store.get("docs/invoice").kind, "template");
  assert.equal(made.docId, "invoice");
  return w;
}

test("the part of a template's AGENTS.md a new document keeps is its second, raised a level", () => {
  assert.equal(workingPart(AGENTS), "# Instructions for agents\n\n## What this is\nAn invoice.\n\n## Rules\n- Recheck every total after any edit.\n");
  assert.equal(workingPart("## Making a document from this template\n\nOnly this."), null);
});

/** The same instructions in the two tags SPEC §26 names now (ADR 0049). */
const TAGGED = `# Instructions for agents

<making-a-document>

- **Ask first:** the client and the work.
- **Never invent:** a tax rate.

</making-a-document>

<working-on-the-document>

## What this is
An invoice.

## Rules
- Recheck every total after any edit.

</working-on-the-document>
`;

test("a template's two parts are what their tags hold, and a tag is read before a heading", () => {
  assert.equal(makingPart(TAGGED), "- **Ask first:** the client and the work.\n- **Never invent:** a tax rate.");
  assert.equal(makingPart(TAGGED), makingPart(AGENTS), "the brief says what it said before the tags");
  assert.equal(workingPart(TAGGED), workingPart(AGENTS), "and a document made from it starts with what it started with before them");
  // Inside a tag, a heading spelled any way is the part's own: the tag is what is found.
  assert.match(workingPart(TAGGED.replace("## What this is", "## What it is")), /^# Instructions for agents\n\n## What it is\nAn invoice\./);
  const both = `${AGENTS}\n<working-on-the-document>\n\n## Rules\n- Tagged.\n\n</working-on-the-document>\n`;
  assert.equal(workingPart(both), "# Instructions for agents\n\n## Rules\n- Tagged.\n", "a file with both forms is read by its tag");
  assert.equal(
    workingPart("<working-on-the-document>\n# Rules for invoices\n\n- Recheck.\n</working-on-the-document>"),
    "# Rules for invoices\n\n- Recheck.\n",
    "a part that opens with its own title keeps it",
  );
});

test("a tag never closed, one with nothing in it, or one inside a sentence is no part: the heading is read instead", () => {
  const unclosed = `<working-on-the-document>\n\n${AGENTS}`;
  assert.equal(taggedPart(unclosed, "working-on-the-document"), null);
  assert.equal(workingPart(unclosed), workingPart(AGENTS));
  assert.equal(taggedPart("<making-a-document>\n\n</making-a-document>", "making-a-document"), null);
  assert.equal(makingPart(`<making-a-document>\n</making-a-document>\n\n${AGENTS}`), makingPart(AGENTS));
  assert.equal(taggedPart("Write it in <making-a-document> tags.\n\nx\n\n</making-a-document>", "making-a-document"), null);
});

test("a template made with its parts in tags is told nothing; one without them is made, and told what is missing", async () => {
  const w = world();
  const files = (content) => [{ path: "AGENTS.md", content }];
  const tagged = await w.call("publish_document", { title: "Tagged", kind: "template", content: "# T", folder: "sales", files: files(TAGGED) });
  assert.equal(tagged.warnings, undefined);
  assert.equal(w.store.get(`docs/${tagged.docId}`).agentsTagged, true, "a template made now is held to the tags");
  const headed = await w.call("publish_document", { title: "Headed", kind: "template", content: "# H", folder: "sales", files: files(AGENTS) });
  assert.equal(headed.versionId, "v1", "made all the same");
  assert.equal(headed.warnings.length, 2);
  assert.match(headed.warnings[0], /no <making-a-document> part\. .*found by its heading/);
  assert.match(headed.warnings[1], /no <working-on-the-document> part\. .*found by its heading/);
  const bare = await w.call("publish_document", { title: "Bare", kind: "template", content: "# B", folder: "sales", files: files("# Instructions for agents\n\n## Rules\n- Be kind.\n") });
  assert.match(bare.warnings[0], /an agent making a document from this template is told nothing about how/);
  assert.match(bare.warnings[1], /documents made from this template start with no instructions for agents/);
  const none = await w.call("publish_document", { title: "None", kind: "template", content: "# N", folder: "sales" });
  assert.equal(none.warnings, undefined, "a template with no AGENTS.md is told nothing, as before");
  const doc = await w.call("publish_document", { title: "Doc", content: "# D", files: files(AGENTS) });
  assert.equal(doc.warnings, undefined, "a document is not a template");
  assert.equal(w.store.get(`docs/${doc.docId}`).agentsTagged, undefined);
  // A document made from the tagged one starts with what its working tag holds.
  const used = await w.call("publish_document", { title: "INV-1", template: tagged.docId, content: "# INV-1" });
  assert.equal(w.text(used.docId, "AGENTS.md"), "# Instructions for agents\n\n## What this is\nAn invoice.\n\n## Rules\n- Recheck every total after any edit.\n");
});

test("an update is told about the AGENTS.md it brings, and only a template made since the tags is", async () => {
  const w = world();
  const files = (content) => [{ path: "AGENTS.md", content }];
  const made = await w.call("publish_document", { title: "Tagged", kind: "template", content: "# T", folder: "sales", files: files(TAGGED) });
  const untagged = await w.call("update_document", { id: made.docId, files: files(AGENTS) });
  assert.equal(untagged.versionId, "v2");
  assert.equal(untagged.warnings.length, 2);
  const page = await w.call("update_document", { id: made.docId, content: "# T, again" });
  assert.equal(page.warnings, undefined, "an AGENTS.md carried from the version before was told about then");
  const old = await w.call("publish_document", { title: "Old", kind: "template", content: "# O", folder: "sales", files: files(TAGGED) });
  const { agentsTagged: _made, ...before } = w.store.get(`docs/${old.docId}`);
  w.store.set(`docs/${old.docId}`, before);
  const headed = await w.call("update_document", { id: old.docId, files: files(AGENTS) });
  assert.equal(headed.versionId, "v2");
  assert.equal(headed.warnings, undefined, "a template made before the tags keeps its headings, untold");
});

test("a template's page takes the chosen title and loses everything that would name its example", () => {
  const html = retitlePage("html", PAGE, "INV-2026-015 for Northwind");
  assert.match(html, /<title>INV-2026-015 for Northwind<\/title>/);
  assert.doesNotMatch(html, /Dana Kim|og:title|name="description"/);
  assert.match(html, /<link rel="stylesheet" href="_design\/design\.css">/);
  assert.equal(retitlePage("markdown", "# Weekly update\n\nBody", "Week 48"), "# Week 48\n\nBody");
});

test("a template is filed in Templates, and one that loads from another site is refused", async () => {
  const w = world();
  await assert.rejects(w.call("publish_document", { title: "T", kind: "template", content: "# T", folder: "clients" }), /a template is filed in Templates/);
  await assert.rejects(
    w.call("publish_document", { title: "T", kind: "template", format: "html", content: '<html><body><img src="https://evil.example/x.png"></body></html>' }),
    /loads from another site/,
  );
});

test("list_templates lists a person's own with its description, and never a stranger's", async () => {
  const w = await withTemplate();
  const mine = await w.call("list_templates", {});
  assert.deepEqual(mine.yours.map((i) => [i.id, i.kind]), [["invoice", "template"]]);
  const strangers = await w.call("list_templates", {}, ANA);
  assert.deepEqual([...strangers.yours, ...strangers.shared, ...strangers.usedBefore], []);
  assert.deepEqual((await w.call("list_templates", { query: "weekly" })).yours, []);
  assert.equal(mine.yours[0].thumb, undefined, "no cover until one is stored");
  w.store.set("docs/invoice", { ...w.store.get("docs/invoice"), thumb: { versionId: "v1", rev: 4, cover: "c0ffee" } });
  const covered = await w.call("list_templates", {});
  assert.deepEqual(covered.yours[0].thumb, { versionId: "v1", rev: 4, cover: "c0ffee" }, "its stored cover, for the gallery's card");
  assert.equal(covered.yours[0].version, w.store.get("docs/invoice").currentVersion, "the version a reader is shown, so a stale cover is read off the listing");
  assert.match(covered.yours[0].version, /^v\d+$/);
});

test("the catalogue names nobody: an item says whether it is the caller's, never whose it is", async () => {
  const w = await withTemplate();
  const mine = await w.call("list_templates", {});
  assert.equal(mine.yours[0].mine, true);
  // A stranger's public template they have used: listed under Used before, its owner unnamed.
  w.store.set("docs/invoice", { ...w.store.get("docs/invoice"), visibility: "public" });
  w.store.set(`users/${ANA.uid}`, { templatesUsed: ["invoice"] });
  const theirs = await w.call("list_templates", {}, ANA);
  assert.deepEqual(theirs.usedBefore.map((i) => [i.id, i.mine]), [["invoice", false]]);
  for (const answer of [mine, theirs]) assert.doesNotMatch(JSON.stringify(answer), /@/, "an address in the catalogue");
});

test("a template used with content makes a document of its files, its page in place, and its instructions", async () => {
  const w = await withTemplate();
  const page = PAGE.replace("Invoice INV-2026-014", "Invoice INV-2026-015").replace("1,200.00", "2,400.00");
  const made = await w.call("publish_document", { title: "INV-2026-015", template: "invoice", content: page, folder: "clients" });
  assert.equal(made.unpublished, false);
  assert.equal(made.versionId, "v1");
  assert.deepEqual(made.template, { id: "invoice", version: "v1", title: "Invoice" });
  assert.match(w.text(made.docId, "index.html"), /2,400\.00/);
  assert.equal(w.text(made.docId, "AGENTS.md"), workingPart(AGENTS));
  assert.equal(w.store.get(`docs/${made.docId}`).kind, undefined, "a document made from a template is a document");
  assert.equal(w.store.get(`bindings/${made.docId}`).template.id, "invoice");
  assert.equal(w.store.get("docs/invoice").stats.uses, 1, "its owner sees a count of uses");
  assert.deepEqual(w.store.get(`users/${OWNER.uid}`).templatesUsed, ["invoice"]);
});

test("a template's METHOD.md stays with the template: an agent reads it there, and the document made gets no copy", async () => {
  const w = world();
  const method = "# Method\n\nRead the transcript twice. Quote only what was said, with its timestamp.\n";
  await w.call("publish_document", { title: "Deep notes", kind: "template", format: "html", folder: "sales", content: PAGE, id: "deep-notes", files: [{ path: "AGENTS.md", content: AGENTS }, { path: "METHOD.md", content: method }, { path: "notes.css", content: "p { margin: 0; }" }] });
  assert.equal(w.text("deep-notes", "METHOD.md"), method, "the template keeps its method");
  const made = await w.call("publish_document", { title: "Notes, March 3", template: "deep-notes", content: PAGE, folder: "clients" });
  assert.equal(w.text(made.docId, "METHOD.md"), null, "the document made carries no method");
  assert.equal(w.text(made.docId, "notes.css"), "p { margin: 0; }", "other files are carried as before");
});

test("a template used without content is a copy only its owner can open, which takes no comments and no sharing", async () => {
  const w = await withTemplate();
  const made = await w.call("publish_document", { title: "INV-2026-016", template: "invoice", folder: "clients" });
  assert.equal(made.unpublished, true);
  assert.equal(made.versionId, "v0");
  const doc = w.store.get(`docs/${made.docId}`);
  assert.deepEqual(doc.members, [OWNER.emailLower], "its folder's members cannot read it yet");
  assert.ok(doc.unpublished);
  assert.match(w.text(made.docId, "index.html"), /<title>INV-2026-016<\/title>/);
  assert.doesNotMatch(w.text(made.docId, "index.html"), /Dana Kim/);
  await assert.rejects(w.call("set_document_visibility", { id: made.docId, visibility: "unlisted" }), /not published yet/);
  await assert.rejects(w.call("add_comment", { id: made.docId, exact: "Total", body: "x" }), /not published yet/);
  await assert.rejects(w.call("fork_document", { id: made.docId }), /not published yet/);
  // Its version 0 is not one of the document's versions: the change log leaves it out.
  assert.deepEqual(versionEvents("v0", undefined, w.store.get(`docs/${made.docId}/versions/v0`)), []);
});

test("a document made from a template through POST /publish says where it was filed and who can read it there", async () => {
  // The CLI said "at the root" for a document filed in a folder, because this answer named no folder.
  const { createDoc } = require("../lib/index.js");
  const { withFakeAdmin, invoke } = require("./fakes.js");
  const w = await withTemplate();
  const sessions = { o: { uid: OWNER.uid, email: OWNER.emailLower, email_verified: true } };
  const page = Buffer.from(PAGE.replace("Invoice INV-2026-014", "Invoice INV-2026-020"));
  const res = await withStorage(w.bucket, () => withFakeAdmin({ db: w.db, sessions }, () =>
    invoke(createDoc, { headers: { cookie: "__session=o", "content-type": "application/octet-stream" }, query: { filename: "index.html", template: "invoice", folderId: "clients", title: "INV-2026-020" }, rawBody: page, body: page })));
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.filedIn?.path, "Clients", JSON.stringify(res.body));
  assert.equal(res.body.access?.readers, 2, "the folder's two members");
});

test("a template uploaded through POST /publish is told, as publish_document's is, what its AGENTS.md lacks", async () => {
  const AdmZip = require("adm-zip");
  const { createDoc } = require("../lib/index.js");
  const { withFakeAdmin, invoke } = require("./fakes.js");
  const w = world();
  const sessions = { o: { uid: OWNER.uid, email: OWNER.emailLower, email_verified: true } };
  const upload = (agents, title) => {
    const zip = new AdmZip();
    zip.addFile("index.md", Buffer.from(`# ${title}\n`));
    zip.addFile("AGENTS.md", Buffer.from(agents));
    const bytes = zip.toBuffer();
    return withStorage(w.bucket, () => withFakeAdmin({ db: w.db, sessions }, () =>
      invoke(createDoc, { headers: { cookie: "__session=o", "content-type": "application/octet-stream" }, query: { filename: "t.zip", space: "templates", folderId: "sales", title }, rawBody: bytes, body: bytes })));
  };
  const headed = await upload(AGENTS, "Headed");
  assert.equal(headed.status, 200, JSON.stringify(headed.body));
  assert.equal(headed.body.warnings?.length, 2, JSON.stringify(headed.body));
  assert.equal(w.store.get(`docs/${headed.body.docId}`).agentsTagged, true);
  const tagged = await upload(TAGGED, "Tagged");
  assert.equal(tagged.status, 200, JSON.stringify(tagged.body));
  assert.equal(tagged.body.warnings, undefined);
});

test("a copy not published yet takes no update and no restyle from any door: its first publish is its owner's", async () => {
  // Otherwise version 1 would be the template's example content, and the copy left half published (SPEC §26).
  const { createDoc } = require("../lib/index.js");
  const { withFakeAdmin, invoke } = require("./fakes.js");
  const w = await withTemplate();
  const made = await w.call("publish_document", { title: "INV-2026-016", template: "invoice", folder: "clients" });
  await assert.rejects(w.call("update_document", { id: made.docId, content: "<p>Mine</p>" }), /not published yet: its owner publishes it first/);
  await assert.rejects(w.call("update_document", { id: made.docId, design: "none" }), /not published yet/);
  const sessions = { o: { uid: OWNER.uid, email: OWNER.emailLower, email_verified: true } };
  const http = (input) => withStorage(w.bucket, () => withFakeAdmin({ db: w.db, sessions }, () => invoke(createDoc, input)));
  const page = Buffer.from("<!doctype html><title>x</title><p>x</p>");
  const upload = await http({ headers: { cookie: "__session=o", "content-type": "application/octet-stream" }, query: { filename: "index.html", update: made.docId, baseVersion: "v0" }, rawBody: page, body: page });
  assert.equal(upload.status, 409);
  assert.match(upload.body.error, /not published yet/);
  const restyle = await http({ path: "/design", headers: { cookie: "__session=o" }, body: { op: "restyle", docId: made.docId, baseVersion: "v0", design: null } });
  assert.equal(restyle.status, 409);
  assert.match(restyle.body.error, /not published yet/);
  const doc = w.store.get(`docs/${made.docId}`);
  assert.equal(doc.currentVersion, "v0", "nothing was minted");
  assert.ok(doc.unpublished, "and it is still its owner's alone");
});

test("a document copied as a template is a template, filed in Templates; a design system is not copied as one", async () => {
  const { forkDocument } = require("../lib/lib/fork.js");
  const w = await withTemplate();
  const memo = await w.call("publish_document", { title: "Our proposal", content: "# Our proposal\n\nFor Northwind." });
  const fork = (input) =>
    withStorage(w.bucket, () => forkDocument({ db: w.db, bucket: w.bucket, caller: OWNER, actor: { uid: OWNER.uid, email: OWNER.emailLower, channel: "web" }, ...input }));
  const intoDocuments = await fork({ sourceId: memo.docId, asTemplate: true, folderId: "clients" });
  assert.equal(intoDocuments.ok, false);
  assert.match(intoDocuments.error, /a template is filed in Templates/);
  const copied = await fork({ sourceId: memo.docId, asTemplate: true, folderId: "sales" });
  assert.equal(copied.ok, true);
  assert.equal(w.store.get(`docs/${copied.docId}`).kind, "template");
  assert.equal(w.store.get(`docs/${copied.docId}`).agentsTagged, true, "a copy into Templates is a template made now");
  w.store.set("docs/brand", { ...w.store.get(`docs/${memo.docId}`), kind: "design" });
  const design = await fork({ sourceId: "brand", asTemplate: true });
  assert.match(design.error, /copied as a design system/);
});

test("its first publish makes version 1, opens it to its folder, and takes version 0 away", async () => {
  const w = await withTemplate();
  const made = await w.call("publish_document", { title: "INV-2026-016", template: "invoice", folder: "clients" });
  const first = await w.call("commit_draft", { id: made.docId, note: "Sent to Northwind" });
  assert.equal(first.versionId, "v1");
  const doc = w.store.get(`docs/${made.docId}`);
  assert.equal(doc.currentVersion, "v1");
  assert.equal(doc.unpublished, null);
  assert.deepEqual([...doc.members].sort(), [ANA.emailLower, OWNER.emailLower], "its folder's members read it now");
  assert.equal(w.store.get(`docs/${made.docId}/versions/v0`), undefined, "no version of it is the template's copy");
  assert.equal(w.store.get(`docs/${made.docId}/versions/v1`).note, "Sent to Northwind");
  assert.equal(w.store.get(`docs/${made.docId}/versions/v1`).unpublished, undefined);
  await assert.rejects(w.call("commit_draft", { id: made.docId }), /draft/i, "the second publish is an ordinary commit");
});
