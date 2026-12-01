// SPDX-License-Identifier: Apache-2.0
// A31 Templates and designs, server side: a document from a template in one call, the unpublished copy, a restyle, what an agent with no connection reads, the three spaces, and a template's two tagged parts (SPEC §2, §19, §25, §26).

/**
 * Through MCP (a personal access token per account) and HTTP, each case with
 * its own accounts, designs, templates and documents:
 *
 *   A31.1  one call: publish_document with `template`, its own content and a
 *          chosen design is v1, names the design ({id, version, title,
 *          reason: "chosen"}) and the instructions it was made with
 *          ({path: "AGENTS.md", version: "v1"}); its AGENTS.md is the
 *          template's "Working on a document made from it" part, raised a
 *          level, and none of "Making a document from this template";
 *          get_document puts `agents` before everything but the id; the page
 *          is the one sent, linking _design/design.css, and the version lists
 *          the design's own compiled stylesheet there; get_lineage tells the
 *          owner what it was made from and an editor the design, and a reader
 *          neither
 *   A31.2  the unpublished copy: `template` and no content, filed in a folder
 *          shared with a member, is v0 and `unpublished: true`; the member's
 *          list_documents leaves it out (while it lists a sibling filed
 *          beside it), get_document and /content answer as for an absent id;
 *          update_document (and POST /publish?update=), add_comment and
 *          set_document_visibility (and POST /visibility) are refused, naming
 *          "not published yet", and change nothing; the owner's commit_draft
 *          makes v1, after which the member lists and reads it, list_versions
 *          has v1 alone and v0 is gone
 *   A31.3  a restyle: update_document with `design` alone is a new version
 *          noted "Design: <title> <version>" whose stylesheet is the new
 *          design's and whose page is untouched; the same design again is
 *          `deduped`; an open thread on the current version holds a restyle,
 *          by MCP and by POST /design, with the review's counts, and nothing
 *          is minted
 *   A31.4  what an agent with no connection reads: a public template's
 *          /d/<id>.md with no cookie carries a `brief:` line in its front
 *          matter, with the template's making part; GET /template signed out
 *          is the built-ins alone, `public, max-age=300`, and signed in is
 *          the caller's own, `private, no-store`; GET /templates.md is
 *          `public, max-age=300`; POST /design is `private, no-store` signed
 *          in and signed out
 *   A31.5  spaces: a template is refused a folder of documents, and a
 *          document a Templates folder (move_document), each with the reason
 *          naming both spaces and nothing filed; each goes into its own space
 *   A31.6  a template whose AGENTS.md has its two parts in their tags
 *          (ADR 0049) is made with no `warnings`, and a document made from it
 *          starts with what its working tag holds and none of its making
 *          part; one whose parts are headings alone is made all the same, v1,
 *          with a warning for each missing tag
 *
 * When the stack does not answer: on a loaded shared stack a function call can
 * go unanswered (Hosting's cut-off 504 at 60 s, or the client's own deadline),
 * so nothing was measured. Every case is inconclusiveOnStackTimeout, and every
 * client is made with `cutoffError`, so a cut-off 504 throws E2E_STACK_CUTOFF
 * instead of reaching an assertion as an answer. Only POST /session, which is
 * idempotent, is sent again (untilLanded); a publish, a copy, a restyle or a
 * first publish whose answer was lost ends the case INCONCLUSIVE.
 *
 * publishMcp and createFolderMcp take none of `kind`, `template`, `design`,
 * `files`, `note` or `space`, so publish_document and create_folder are called
 * here directly, and what they make is ledgered at once (ledgerDoc,
 * ledgerFolder), before anything else names it.
 */

import assert from "node:assert/strict";
import { after } from "node:test";
import { currentTarget, precondition, scenario, untilLanded } from "../../lib/test.mjs";
import { cast, rand4, runTag } from "../../lib/accounts.mjs";
import { mintToken, openSession } from "../../lib/session.mjs";
import { createFolder, docIdFor, ledgerDoc, ledgerFolder, updateUpload } from "../../lib/seed.mjs";
import { setVisibility, share, shareFolder, trackWindow, withVisibility } from "../../lib/grant.mjs";
import { closeAdmin, readCollection, readDoc } from "../../lib/admin.mjs";

const target = currentTarget();
after(() => (target ? closeAdmin(target) : undefined));

const SECOND = 1000;
/** Each case's own bound: a dozen tool calls, each well under a second on a quiet stack and up to a minute on a loaded one. */
const CASE_TIMEOUT_MS = 300 * SECOND;
/** The file's budget: every case at its bound, one after another. */
export const E2E_FILE_TIMEOUT_MS = 6 * CASE_TIMEOUT_MS;

const LOCAL = { tiers: ["local"], timeoutMs: CASE_TIMEOUT_MS, inconclusiveOnStackTimeout: true };

/** SPEC §26: the two parts a template's AGENTS.md is written in (lib/templates.ts, lib/brief.ts). */
const MAKING = "## Making a document from this template";
const WORKING = "## Working on a document made from it";
const DESIGN_CSS = "_design/design.css";

// --- helpers ------------------------------------------------------------------

/** A unique tag for this case's titles and markers. */
const caseTag = () => `${runTag(target.runId)}-${rand4()}`;

/**
 * One session per role, by role. POST /session is idempotent, so one the stack
 * did not answer is sent again (untilLanded).
 */
async function sessions(ctx, roles) {
  const accounts = await cast(target, roles, { notifications: false });
  const out = {};
  for (const a of accounts) {
    out[a.role] = (await untilLanded(ctx, `POST /session (${a.role})`, () => openSession(target, a, { cutoffError: true }), null)).out;
  }
  return out;
}

/** An initialized MCP client on a fresh personal token of `s`'s account. */
async function agentOf(ctx, s, actor) {
  const { token } = await mintToken(s, { name: `e2e a31 ${actor}`, channel: "mcp" });
  const mcp = ctx.mcp({ token, actor: `${actor}-mcp`, cutoffError: true });
  await mcp.initialize();
  return mcp;
}

/** publish_document as given; whatever it made is ledgered the moment the answer names it. */
async function publishTool(mcp, s, args) {
  const out = await mcp.call("publish_document", args);
  if (!out.isError && typeof out.json?.docId === "string" && out.json.docId) {
    ledgerDoc(target, { docId: out.json.docId, via: "mcp", ownerEmail: s.account.email, actor: mcp.http.actor ?? null, versionId: out.json.versionId ?? null });
  }
  return out;
}

/** publish_document that must succeed; its answer. */
async function mustPublish(mcp, s, args, what) {
  const out = await publishTool(mcp, s, args);
  precondition(!out.isError && out.json?.docId, `${what}: ${out.text}`);
  return out.json;
}

/** create_folder as given (with `space`, which createFolderMcp does not take); ledgered as soon as it is made. */
async function folderTool(mcp, s, args, what) {
  const out = await mcp.call("create_folder", args);
  if (!out.isError && typeof out.json?.folderId === "string" && out.json.folderId) {
    ledgerFolder(target, { folderId: out.json.folderId, via: "mcp", ownerEmail: s.account.email, actor: mcp.http.actor ?? null, parentId: args.parent ?? null, name: out.json.name ?? args.name });
  }
  precondition(!out.isError && out.json?.folderId, `${what}: ${out.text}`);
  return out.json;
}

/**
 * A small DESIGN.md with tokens in its front matter (SPEC §25). `primary`
 * differs between designs, so their compiled stylesheets differ: the name is
 * not in the stylesheet ("It names nothing about the design").
 */
function designMd(name, primary) {
  return `---
version: alpha
name: ${name}
description: A small, plain design for an end-to-end case.
colors:
  primary: "${primary}"
  on-primary: "#FFFFFF"
  surface: "#FFFFFF"
  on-surface: "#17202B"
typography:
  body-md:
    fontFamily: Georgia, serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
rounded:
  sm: 4px
spacing:
  md: 16px
---

## Overview

Plain and steady, for invoices sent to example.com clients.
`;
}

/** A design system as `s`; v1 with no errors, or the case fails here. Its name is its title. */
async function publishDesign(mcp, s, name, primary) {
  const d = await mustPublish(mcp, s, { title: name, format: "design", content: designMd(name, primary) }, `publish design ${name}`);
  precondition(d.versionId === "v1" && d.checks?.errors === 0, `the design ${name} is v1 with no errors: ${d.versionId} ${JSON.stringify(d.checks)}`);
  return { ...d, name };
}

/** A template's AGENTS.md in the two parts SPEC §26 names, each with a marker of its own. */
function templateAgents(tag) {
  return [
    "# Instructions for agents",
    "",
    MAKING,
    "",
    `Ask your person for the client's name and the lines to bill, and invent none of it. Making-${tag}.`,
    "",
    WORKING,
    "",
    "### Rules",
    "",
    `Recheck the total after any edit to a line. Working-${tag}.`,
    "",
  ].join("\n");
}

/** The same two parts in the tags SPEC §26 names now (ADR 0049): the working part's headings as the document will show them. */
function taggedAgents(tag) {
  return [
    "# Instructions for agents",
    "",
    "<making-a-document>",
    "",
    `Ask your person for the client's name and the lines to bill, and invent none of it. Making-${tag}.`,
    "",
    "</making-a-document>",
    "",
    "<working-on-the-document>",
    "",
    "## Rules",
    "",
    `Recheck the total after any edit to a line. Working-${tag}.`,
    "",
    "</working-on-the-document>",
    "",
  ].join("\n");
}

/** What a document made from either starts with: the working part under a title of its own, a heading form's subheadings raised a level (lib/instructions.ts workingPart). */
function workingCopy(tag) {
  return `# Instructions for agents\n\n## Rules\n\nRecheck the total after any edit to a line. Working-${tag}.\n`;
}

/** A template's page: realistic made-up content, styled through the design, loading nothing from another site. */
function templatePage(title, tag) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title}</title>
<meta name="description" content="An invoice for one client: who is billed, the lines and the total.">
<link rel="stylesheet" href="${DESIGN_CSS}">
</head>
<body>
<h1>Invoice 0042</h1>
<p id="billed">Billed to Example Client Ltd, billing@example.com.</p>
<p id="total">Total due: $1,200.00, reference ${tag}.</p>
</body>
</html>
`;
}

/** A document's own page, written to the design's vocabulary. */
function documentPage(title, tag) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title}</title>
<link rel="stylesheet" href="${DESIGN_CSS}">
</head>
<body>
<h1>Invoice 0107</h1>
<p id="billed">Billed to Northwind Example, accounts@example.com.</p>
<p id="total">Total due: $640.00, reference ${tag}.</p>
</body>
</html>
`;
}

/** A template as `s`: HTML linking the design's stylesheet, with an AGENTS.md in two parts; v1 or the case fails here. */
async function publishTemplate(mcp, s, title, tag, extra = {}) {
  const t = await mustPublish(
    mcp,
    s,
    { title, kind: "template", format: "html", content: templatePage(title, tag), files: [{ path: "AGENTS.md", content: templateAgents(tag) }], ...extra },
    `publish template ${title}`,
  );
  precondition(t.versionId === "v1", `the template ${title} is v1: ${t.versionId}`);
  return { ...t, title };
}

/** The sha256 a stored version record lists for `rel`, or null (functions/src/lib/storage.ts storedFiles: files, hashes, sizes). */
function listedSha(record, rel) {
  const i = Array.isArray(record?.files) ? record.files.indexOf(rel) : -1;
  return i >= 0 && Array.isArray(record.hashes) ? record.hashes[i] ?? null : null;
}

/** A version record through the Admin SDK; it must exist. */
async function versionRecord(docId, versionId) {
  const v = await readDoc(target, `docs/${docId}/versions/${versionId}`);
  precondition(v, `docs/${docId}/versions/${versionId} exists`);
  return v;
}

/** The YAML front matter's lines, between the opening `---` and the next. */
function frontMatterLines(text) {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(text);
  return m ? m[1].split("\n") : null;
}

const cacheOf = (r) => r.headers.get("cache-control");

// --- A31.1 --------------------------------------------------------------------

scenario("A31.1 one call makes a document from a template with its own page and a chosen design: v1, the design and instructions named, the template's working part as its AGENTS.md and not its making part, agents read first, the design's stylesheet listed, and get_lineage tells the owner the template and an editor the design, a reader neither", {
  ...LOCAL,
  effects: ["email:POST /access"],
}, async (ctx) => {
  const { owner: O, editor: E, reader: R } = await sessions(ctx, ["owner", "editor", "reader"]);
  const tag = caseTag();
  const om = await agentOf(ctx, O, "owner");

  ctx.step("the owner publishes a design system and a template whose AGENTS.md has both parts");
  const D = await publishDesign(om, O, `A31.1 Harbour ${tag}`, "#1A4D8F");
  const T = await publishTemplate(om, O, `A31.1 Invoice template ${tag}`, tag);

  ctx.step("one call: publish_document with the template, a page of its own and the design");
  const title = `A31.1 Invoice for Northwind ${tag}`;
  const made = await mustPublish(om, O, { title, template: T.docId, content: documentPage(title, tag), design: D.docId }, "publish_document with template");
  assert.deepEqual(
    { version: made.versionId, unpublished: made.unpublished, template: made.template, design: made.design, instructions: made.instructions },
    {
      version: "v1",
      unpublished: false,
      template: { id: T.docId, version: "v1", title: T.title },
      design: { id: D.docId, version: "v1", title: D.name, reason: "chosen" },
      instructions: { path: "AGENTS.md", version: "v1" },
    },
    `the answer: ${JSON.stringify({ versionId: made.versionId, design: made.design, instructions: made.instructions })}`,
  );

  ctx.step("its AGENTS.md is the template's working part, raised a level, and none of its making part");
  const file = await om.ok("get_document", { id: made.docId, path: "AGENTS.md" });
  assert.ok(typeof file.file === "string", `get_document path AGENTS.md answers the file: ${JSON.stringify(Object.keys(file))}`);
  assert.ok(!file.file.includes(`Making-${tag}`) && !file.file.includes(MAKING), `the template's making part was copied into the new document's AGENTS.md: ${JSON.stringify(file.file)}`);
  assert.equal(file.file, workingCopy(tag), "the new document's AGENTS.md is the working part under a title of its own");
  assert.equal(file.agents, undefined, "reading AGENTS.md by path does not repeat it under agents");

  ctx.step("get_document puts agents first, then the rest; the page is the one sent, linking the design's stylesheet");
  const doc = await om.ok("get_document", { id: made.docId });
  const keys = Object.keys(doc);
  assert.deepEqual(keys.slice(0, 2), ["id", "agents"], `agents comes before everything but the id: ${keys.join(", ")}`);
  assert.deepEqual(
    { path: doc.agents.path, version: doc.agents.version, instructions: doc.agents.instructions, rule: typeof doc.agents.rule === "string" && doc.agents.rule.length > 0 },
    { path: "AGENTS.md", version: "v1", instructions: workingCopy(tag), rule: true },
    "agents: the working part, its version and the rule",
  );
  const source = (await om.ok("get_document", { id: made.docId, as: "source" })).source;
  assert.deepEqual(
    { links: /<link\b[^>]*href="_design\/design\.css"/.test(source), own: source.includes("Northwind Example"), template: source.includes("Example Client Ltd") },
    { links: true, own: true, template: false },
    "the page is the one sent, in place of the template's, and links _design/design.css",
  );

  ctx.step("the version lists the design's compiled stylesheet at _design/design.css, and serves it");
  const [v1, dv1] = await Promise.all([versionRecord(made.docId, "v1"), versionRecord(D.docId, "v1")]);
  const css = await O.http.get(`/content/${made.docId}/v1/${DESIGN_CSS}`);
  assert.deepEqual(
    { listed: listedSha(v1, DESIGN_CSS) !== null, same: listedSha(v1, DESIGN_CSS) === listedSha(dv1, DESIGN_CSS), status: css.status, vocabulary: css.text.includes("--color-primary") },
    { listed: true, same: true, status: 200, vocabulary: true },
    `the version lists ${DESIGN_CSS} as the design's (${listedSha(v1, DESIGN_CSS)} vs ${listedSha(dv1, DESIGN_CSS)}): ${JSON.stringify(v1.files)}`,
  );

  ctx.step("an editor and a reader of the new document; get_lineage as each");
  await share(target, { owner: O, doc: made.docId, account: E.account, role: "editor" });
  await share(target, { owner: O, doc: made.docId, account: R.account, role: "viewer" });
  const [em, rm] = [await agentOf(ctx, E, "editor"), await agentOf(ctx, R, "reader")];
  const [lo, le, lr] = await Promise.all([om, em, rm].map((m) => m.ok("get_lineage", { id: made.docId })));
  const told = (l) => ({ madeFrom: l.madeFrom ?? null, design: l.design ?? null });
  const binding = { id: D.docId, version: "v1", title: D.name, reason: "chosen" };
  assert.deepEqual(
    { owner: told(lo), editor: told(le), reader: told(lr) },
    {
      owner: { madeFrom: { id: T.docId, version: "v1", title: T.title }, design: binding },
      editor: { madeFrom: null, design: binding },
      reader: { madeFrom: null, design: null },
    },
    "get_lineage: the template to its owner alone, the design to its editors",
  );
});

// --- A31.2 --------------------------------------------------------------------

scenario("A31.2 a copy of a template with no content is v0 and its owner's alone in a shared folder: a member neither lists nor reads it, updates, comments and visibility are refused as not published yet, and its first publish is v1 that the member reads, with v0 gone", {
  ...LOCAL,
  effects: ["email:POST /folder-access"],
}, async (ctx) => {
  const { owner: O, member: M } = await sessions(ctx, ["owner", "member"]);
  const tag = caseTag();
  const [om, mm] = [await agentOf(ctx, O, "owner"), await agentOf(ctx, M, "member")];

  ctx.step("the owner publishes a template, and a folder of documents shared with the member, with a sibling filed in it");
  const T = await publishTemplate(om, O, `A31.2 Invoice template ${tag}`, tag);
  const F = await createFolder(O.http, { name: `A31.2 shared ${tag}`, ownerEmail: O.account.email, expect: null });
  precondition(F.status === 200 && F.folderId, `POST /folder: ${F.status}`);
  await shareFolder(target, { owner: O, folder: F, account: M.account, role: "viewer" });
  const sibling = await mustPublish(om, O, { title: `A31.2 Sibling ${tag}`, format: "markdown", content: `# A31.2 Sibling ${tag}\n\nFiled beside the copy.\n`, folder: F.folderId }, "publish the sibling");

  ctx.step("the owner makes a copy of the template, with no content, filed in the shared folder");
  const copy = await mustPublish(om, O, { title: `A31.2 Invoice for Contoso ${tag}`, template: T.docId, folder: F.folderId }, "publish_document with template and no content");
  const id = copy.docId;
  assert.deepEqual({ unpublished: copy.unpublished, version: copy.versionId }, { unpublished: true, version: "v0" }, "the copy is unpublished, at v0");

  ctx.step("the member: list_documents leaves it out, get_document and /content answer as for an absent id");
  const listed = (await mm.ok("list_documents", { limit: 50 })).documents.map((d) => d.id);
  precondition(listed.includes(sibling.docId), `the member lists what is filed in the shared folder: ${listed.join(", ")}`);
  assert.ok(!listed.includes(id), `the copy is its owner's alone, yet the member's list_documents lists it: ${listed.join(", ")}`);
  const [memberRead, memberContent, ownerContent] = await Promise.all([
    mm.call("get_document", { id }),
    M.http.get(`/content/${id}/v0/index.html`),
    O.http.get(`/content/${id}/v0/index.html`),
  ]);
  assert.deepEqual(
    { tool: [memberRead.isError, memberRead.text], content: memberContent.status, owner: ownerContent.status },
    { tool: [true, `no document with id "${id}"`], content: 404, owner: 200 },
    "the member is answered as for an absent id; its owner reads v0",
  );

  ctx.step("the owner's update, comment and visibility, by MCP and HTTP, are refused until it is published");
  const before = await readDoc(target, `docs/${id}`);
  const update = await om.call("update_document", { id, content: documentPage(`A31.2 Invoice for Contoso ${tag}`, tag), baseVersion: "v0" });
  const upload = await updateUpload(O.http, id, { body: documentPage(`A31.2 Invoice for Contoso ${tag}`, tag), filename: "index.html", baseVersion: "v0" });
  const comment = await om.call("add_comment", { id, exact: "Example Client Ltd", body: "Is this the right client?" });
  const visibility = await om.call("set_document_visibility", { id, visibility: "unlisted" });
  if (!visibility.isError) trackWindow(target, { owner: O, doc: id, visibility: "unlisted" });
  // Either answer is judged below; a 200 stays registered as a window, which the case's end closes.
  const visibilityHttp = await setVisibility(target, { owner: O, doc: id, visibility: "unlisted", expect: [200, 409] });
  const says = (text) => /not published yet/.test(String(text ?? ""));
  const refusals = {
    update: [update.isError, says(update.text)],
    upload: [upload.status, says(upload.json?.error)],
    comment: [comment.isError, says(comment.text)],
    visibility: [visibility.isError, says(visibility.text)],
    visibilityHttp: [visibilityHttp.status, says(visibilityHttp.json?.error)],
  };
  assert.deepEqual(
    refusals,
    { update: [true, true], upload: [409, true], comment: [true, true], visibility: [true, true], visibilityHttp: [409, true] },
    `each write waits for its first publish: ${JSON.stringify({ update: update.text, upload: [upload.status, upload.json], comment: comment.text, visibility: visibility.text, visibilityHttp: [visibilityHttp.status, visibilityHttp.json] })}`,
  );
  const unchanged = await readDoc(target, `docs/${id}`);
  const threads = await readCollection(target, `docs/${id}/versions/v0/annotations`);
  assert.deepEqual(
    { version: unchanged.currentVersion, visibility: unchanged.visibility, members: unchanged.members, threads: threads.length },
    { version: before.currentVersion, visibility: "private", members: [O.account.email.toLowerCase()], threads: 0 },
    "nothing changed",
  );

  ctx.step("the owner's first publish makes v1; the member then lists and reads it, v1 alone, and v0 is gone");
  const first = await om.ok("commit_draft", { id, baseVersion: "v0" });
  assert.equal(first.versionId, "v1", `commit_draft: ${JSON.stringify(first)}`);
  const [listedAfter, readAfter, versions, contentAfter, v0Record, v0Content, v0Tool, record] = await Promise.all([
    mm.ok("list_documents", { limit: 50 }),
    mm.call("get_document", { id }),
    mm.ok("list_versions", { id }),
    M.http.get(`/content/${id}/v1/index.html`),
    readDoc(target, `docs/${id}/versions/v0`),
    O.http.get(`/content/${id}/v0/index.html`),
    om.call("get_document", { id, version: "v0" }),
    readDoc(target, `docs/${id}`),
  ]);
  assert.deepEqual(
    {
      listed: listedAfter.documents.some((d) => d.id === id),
      read: [readAfter.isError, readAfter.json?.version ?? readAfter.text],
      versions: versions.versions.map((v) => v.version),
      content: contentAfter.status,
      v0: { record: v0Record, content: v0Content.status, tool: v0Tool.isError },
      unpublished: record.unpublished ?? null,
    },
    { listed: true, read: [false, "v1"], versions: ["v1"], content: 200, v0: { record: null, content: 404, tool: true }, unpublished: null },
    "published: the folder's member reads v1, its only version",
  );
});

// --- A31.3 --------------------------------------------------------------------

scenario("A31.3 a restyle is a new version with only the design changed, noted Design: <title> <version>; the same design again is deduped; an open thread holds it with the review's counts", LOCAL, async (ctx) => {
  const { owner: O } = await sessions(ctx, ["owner"]);
  const tag = caseTag();
  const om = await agentOf(ctx, O, "owner");

  ctx.step("two design systems, and a document wearing the first");
  const D1 = await publishDesign(om, O, `A31.3 Harbour ${tag}`, "#1A4D8F");
  const D2 = await publishDesign(om, O, `A31.3 Meadow ${tag}`, "#2F6B3A");
  const title = `A31.3 Invoice for Northwind ${tag}`;
  const doc = await mustPublish(om, O, { title, format: "html", content: documentPage(title, tag), design: D1.docId }, "publish the document in the first design");
  precondition(doc.versionId === "v1" && doc.design?.id === D1.docId, `the document wears the first design at v1: ${doc.versionId} ${JSON.stringify(doc.design)}`);
  const id = doc.docId;

  ctx.step("update_document with design alone: a new version, noted, with only its stylesheet changed");
  const restyled = await om.ok("update_document", { id, design: D2.docId, baseVersion: "v1" });
  const listed = await om.ok("list_versions", { id });
  assert.deepEqual(
    { version: restyled.versionId, deduped: restyled.deduped, design: restyled.design, notes: listed.versions.map((v) => [v.version, v.note ?? null]) },
    { version: "v2", deduped: false, design: { id: D2.docId, version: "v1", title: D2.name, reason: "chosen" }, notes: [["v2", `Design: ${D2.name} v1`], ["v1", null]] },
    "the restyle is v2, noted with the design's title and version",
  );
  const [v1, v2, d2] = await Promise.all([versionRecord(id, "v1"), versionRecord(id, "v2"), versionRecord(D2.docId, "v1")]);
  assert.deepEqual(
    { stylesheet: listedSha(v2, DESIGN_CSS) === listedSha(d2, DESIGN_CSS), changed: listedSha(v2, DESIGN_CSS) !== listedSha(v1, DESIGN_CSS), page: listedSha(v2, "index.html") === listedSha(v1, "index.html") },
    { stylesheet: true, changed: true, page: true },
    "v2's stylesheet is the second design's, and its page is v1's",
  );

  ctx.step("the same design again mints nothing");
  const again = await om.ok("update_document", { id, design: D2.docId, baseVersion: "v2" });
  const listedAgain = await om.ok("list_versions", { id });
  assert.deepEqual(
    { deduped: again.deduped, version: again.versionId, versions: listedAgain.versions.map((v) => v.version) },
    { deduped: true, version: "v2", versions: ["v2", "v1"] },
    `the same design again is deduped: ${JSON.stringify(again)}`,
  );

  ctx.step("an open thread on the current version holds a restyle, by MCP and by POST /design");
  const thread = await om.call("add_comment", { id, exact: "Northwind Example", body: "Is this the right billing address?" });
  precondition(!thread.isError, `add_comment: ${thread.text}`);
  const heldMcp = await om.call("update_document", { id, design: D1.docId, baseVersion: "v2" });
  const held = await O.http.postJson("/design", { op: "restyle", docId: id, baseVersion: "v2", design: D1.docId });
  const now = await readDoc(target, `docs/${id}`);
  assert.deepEqual(
    {
      mcp: [heldMcp.isError, /waits for the review/.test(heldMcp.text)],
      http: { status: held.status, unresolvedCount: held.json?.unresolvedCount, pendingSuggestions: held.json?.pendingSuggestions, says: /waits for the review/.test(held.json?.error ?? "") },
      current: now.currentVersion,
    },
    { mcp: [true, true], http: { status: 409, unresolvedCount: 1, pendingSuggestions: 0, says: true }, current: "v2" },
    `the review holds the restyle: ${JSON.stringify({ mcp: heldMcp.text, http: [held.status, held.json] })}`,
  );
});

// --- A31.4 --------------------------------------------------------------------

scenario("A31.4 an agent with no connection reads a public template's .md with a brief in its front matter, the catalogue signed out is the built-ins, public for five minutes, signed in private and uncached, and POST /design is never cached", LOCAL, async (ctx) => {
  const { owner: O } = await sessions(ctx, ["owner"]);
  const tag = caseTag();
  const om = await agentOf(ctx, O, "owner");
  const anon = ctx.http({ actor: "anon", cutoffError: true });
  const T = await publishTemplate(om, O, `A31.4 Invoice template ${tag}`, tag);

  ctx.step("public, its .md address with no cookie: front matter with a brief, the making part in it");
  const md = await withVisibility(target, { owner: O, doc: T.docId, visibility: "public" }, () => anon.get(`/d/${encodeURIComponent(T.docId)}.md`));
  const lines = frontMatterLines(md.text) ?? [];
  const line = lines.find((l) => l.startsWith("brief: "));
  const brief = line ? JSON.parse(line.slice("brief: ".length)) : null;
  assert.deepEqual(
    {
      status: md.status,
      type: (md.headers.get("content-type") ?? "").split(";")[0],
      frontMatter: lines.length > 0,
      brief: typeof brief === "string",
      names: brief ? brief.startsWith(`This is a template, "${T.title}"`) && brief.includes(`publish_document with template "${T.docId}"`) : false,
      making: brief ? brief.includes(`Making-${tag}`) : false,
      working: brief ? brief.includes(`Working-${tag}`) : null,
    },
    { status: 200, type: "text/markdown", frontMatter: true, brief: true, names: true, making: true, working: false },
    `the .md address: ${md.status} ${JSON.stringify(lines.slice(0, 12))}`,
  );

  ctx.step("GET /template signed out, and signed in; GET /templates.md; POST /design both ways");
  const [out, inside, catalogueMd, designOut, designIn] = await Promise.all([
    anon.get("/template", { query: { space: "templates" } }),
    O.http.get("/template", { query: { space: "templates" } }),
    anon.get("/templates.md"),
    anon.postJson("/design", { op: "binding", docId: T.docId }),
    O.http.postJson("/design", { op: "binding", docId: T.docId }),
  ]);
  assert.deepEqual(
    {
      signedOut: { status: out.status, cache: cacheOf(out), keys: Object.keys(out.json ?? {}) },
      signedIn: { status: inside.status, cache: cacheOf(inside), keys: Object.keys(inside.json ?? {}), yours: (inside.json?.yours ?? []).some((i) => i.id === T.docId) },
      catalogueMd: { status: catalogueMd.status, cache: cacheOf(catalogueMd) },
      designSignedOut: { status: designOut.status, cache: cacheOf(designOut) },
      designSignedIn: { status: designIn.status, cache: cacheOf(designIn) },
    },
    {
      signedOut: { status: 200, cache: "public, max-age=300", keys: ["builtIn", "folders", "maintains"] },
      signedIn: { status: 200, cache: "private, no-store", keys: ["yours", "shared", "usedBefore", "recent", "builtIn", "folders", "maintains", "sources"], yours: true },
      catalogueMd: { status: 200, cache: "public, max-age=300" },
      designSignedOut: { status: 401, cache: "private, no-store" },
      designSignedIn: { status: 200, cache: "private, no-store" },
    },
    "the catalogue's and POST /design's caching",
  );
});

// --- A31.5 --------------------------------------------------------------------

scenario("A31.5 each item is filed only in its own space: a template is refused a folder of documents and a document a Templates folder, each with the reason, and each goes into its own", LOCAL, async (ctx) => {
  const { owner: O } = await sessions(ctx, ["owner"]);
  const tag = caseTag();
  const om = await agentOf(ctx, O, "owner");

  ctx.step("a folder of documents and a folder of templates");
  const docsFolder = await folderTool(om, O, { name: `A31.5 Documents ${tag}` }, "create a folder of documents");
  const tplFolder = await folderTool(om, O, { name: `A31.5 Templates ${tag}`, space: "templates" }, "create a folder of templates");
  assert.deepEqual({ documents: docsFolder.space, templates: tplFolder.space }, { documents: "Documents", templates: "Templates" }, "each folder says its space");

  ctx.step("a template into the folder of documents is refused, and files nothing; into the Templates folder it is filed");
  const misfiledId = docIdFor(target, "a31-5-misfiled");
  const misfiled = await publishTool(om, O, { title: `A31.5 Misfiled template ${tag}`, kind: "template", format: "html", content: templatePage(`A31.5 Misfiled template ${tag}`, tag), folder: docsFolder.folderId, id: misfiledId });
  const filed = await publishTool(om, O, { title: `A31.5 Template ${tag}`, kind: "template", format: "html", content: templatePage(`A31.5 Template ${tag}`, tag), folder: tplFolder.folderId });
  assert.deepEqual(
    { refused: [misfiled.isError, misfiled.text], made: await readDoc(target, `docs/${misfiledId}`), filed: [filed.isError, filed.isError ? filed.text : (await readDoc(target, `docs/${filed.json.docId}`))?.folderId] },
    { refused: [true, "that folder is in Documents, and a template is filed in Templates: choose a folder there, or its root"], made: null, filed: [false, tplFolder.folderId] },
    "a template goes only into its own space",
  );

  ctx.step("a document moved into the Templates folder is refused, and stays; into the folder of documents it moves");
  const doc = await mustPublish(om, O, { title: `A31.5 Notes ${tag}`, format: "markdown", content: `# A31.5 Notes ${tag}\n\nA document at the root.\n` }, "publish a document at the root");
  const refused = await om.call("move_document", { id: doc.docId, folder: tplFolder.folderId });
  const stayed = (await readDoc(target, `docs/${doc.docId}`))?.folderId ?? null;
  const moved = await om.call("move_document", { id: doc.docId, folder: docsFolder.folderId });
  assert.deepEqual(
    { refused: [refused.isError, refused.text], stayed, moved: [moved.isError, moved.isError ? moved.text : (await readDoc(target, `docs/${doc.docId}`))?.folderId] },
    { refused: [true, "that folder is in Templates, and a document is filed in Documents: choose a folder there, or its root"], stayed: null, moved: [false, docsFolder.folderId] },
    "a document goes only into its own space",
  );
});

// --- A31.6 --------------------------------------------------------------------

scenario("A31.6 a template whose AGENTS.md has its two parts in their tags is made with no warning, and a document made from it starts with what its working tag holds; one in headings alone is made all the same, and told what is missing", {
  ...LOCAL,
}, async (ctx) => {
  const { owner: O } = await sessions(ctx, ["owner"]);
  const tag = caseTag();
  const om = await agentOf(ctx, O, "owner");

  ctx.step("a template whose AGENTS.md has both parts in their tags is made, with no warning");
  const T = await publishTemplate(om, O, `A31.6 Tagged invoice ${tag}`, tag, { files: [{ path: "AGENTS.md", content: taggedAgents(tag) }] });
  assert.equal(T.warnings, undefined, `a tagged template is told nothing: ${JSON.stringify(T.warnings)}`);

  ctx.step("a document made from it starts with what its working tag holds, and none of its making part");
  const title = `A31.6 Invoice for Northwind ${tag}`;
  const made = await mustPublish(om, O, { title, template: T.docId, content: documentPage(title, tag) }, "publish_document with the tagged template");
  const file = await om.ok("get_document", { id: made.docId, path: "AGENTS.md" });
  assert.equal(file.file, workingCopy(tag), "the new document's AGENTS.md is what the working tag holds, under a title of its own");
  assert.ok(!file.file.includes(`Making-${tag}`) && !file.file.includes("<making-a-document>"), `the making part was copied: ${JSON.stringify(file.file)}`);

  ctx.step("a template whose parts are headings alone is made all the same, with a warning for each missing tag");
  const H = await publishTemplate(om, O, `A31.6 Headed invoice ${tag}`, tag);
  assert.deepEqual(
    (H.warnings ?? []).map((w) => (/<(making-a-document|working-on-the-document)>/.exec(w) ?? [])[1]),
    ["making-a-document", "working-on-the-document"],
    `a warning for each missing tag: ${JSON.stringify(H.warnings)}`,
  );
});
