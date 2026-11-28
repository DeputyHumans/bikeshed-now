// SPDX-License-Identifier: Apache-2.0
// Every surface an agent reads states the AGENTS.md rule, word for word (SPEC §19, §26).

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync, readdirSync, existsSync } = require("node:fs");
const { join } = require("node:path");
const { execFileSync } = require("node:child_process");

const { AGENTS_RULE, AGENTS_RULE_SHORT } = require("../lib/lib/agentsRule.js");
const { INSTRUCTIONS } = require("../lib/mcp/server.js");
const { TOOLS } = require("../lib/mcp/tools.js");
const { templateBrief, designBrief } = require("../lib/lib/brief.js");

const ROOT = join(__dirname, "..", "..");
const read = (rel) => readFileSync(join(ROOT, rel), "utf8");
/** Markdown's emphasis and code marks, and line breaks, are not words. */
const plain = (text) => text.replace(/\*\*|`/g, "").replace(/\s+/g, " ");
const states = (text) => plain(text).includes(plain(AGENTS_RULE));

/**
 * Every tool, sorted by whether it must say the rule. A tool that creates or
 * changes a document, template or design system, or reads one an agent will
 * then act on, says it in full; the rest are named here with the reason.
 * A new tool fails until somebody decides which it is.
 */
const SAYS_IT = ["get_document", "publish_document", "update_document", "commit_draft", "suggest_edit", "add_comment", "reply_to_comment", "set_folder_design"];
const NEED_NOT = {
  get_document_access: "reads access", set_document_access: "access, which the MCP instructions' rule already forbids an AGENTS.md to ask for",
  get_folder_access: "reads access", set_folder_access: "access, as above", set_document_visibility: "access, as above", set_folder_visibility: "access, as above",
  rename_folder: "a folder's name", move_folder: "a folder's place", delete_folder: "the Trash", trash_document: "the Trash", restore_from_trash: "the Trash",
  list_trash: "reads", list_documents: "reads", list_templates: "reads; its description sends the agent to the brief, which states it",
  list_versions: "reads", fork_document: "a copy, whose AGENTS.md comes with it", get_lineage: "reads",
  revise_suggestion: "changes the agent's own suggestion", withdraw_suggestion: "takes back the agent's own suggestion",
  accept_suggestion: "a decision on someone else's suggestion", reject_suggestion: "a decision on someone else's suggestion",
  list_folders: "reads", get_folder: "reads", create_folder: "a folder", move_document: "filing", rename_document: "a title",
  get_comments: "reads", get_changes: "reads", resolve_thread: "closes a thread", reopen_thread: "reopens a thread",
};

test("the rule is one paragraph, and its short form is one sentence of it", () => {
  assert.match(AGENTS_RULE, /^AGENTS\.md comes first\. /);
  assert.ok(AGENTS_RULE.length > 600 && AGENTS_RULE.length < 900, `${AGENTS_RULE.length} characters`);
  assert.match(AGENTS_RULE_SHORT, /^AGENTS\.md comes first: /);
});

test("the MCP instructions say it in one sentence at their opening, and in full within their 2 KB", () => {
  assert.ok(INSTRUCTIONS.slice(0, 512).includes(AGENTS_RULE_SHORT), "the short form within the first 512 characters");
  assert.ok(INSTRUCTIONS.includes(AGENTS_RULE), "the full rule");
  assert.ok(Buffer.byteLength(INSTRUCTIONS) <= 2048);
});

test("every tool that creates or changes something says it in full, and every other tool is named with its reason", () => {
  for (const tool of TOOLS) {
    if (SAYS_IT.includes(tool.name)) assert.ok(tool.description.includes(AGENTS_RULE), `${tool.name} does not state the rule`);
    else assert.ok(tool.name in NEED_NOT, `${tool.name} is a new tool: say the rule in its description and list it in SAYS_IT, or name it in NEED_NOT with the reason it need not`);
  }
  // Negative control: the check finds a description without it.
  assert.equal(TOOLS.find((t) => t.name === "list_documents").description.includes(AGENTS_RULE), false);
});

test("the agent guide and what a deployment serves of it state it", () => {
  assert.ok(states(read("docs/agents/agent-guide.md")), "docs/agents/agent-guide.md");
  assert.ok(states(read("app/public/llms.txt")), "app/public/llms.txt");
});

test("every skill states it, as written and as served", () => {
  const skills = readdirSync(join(ROOT, "claude-plugin", "skills"));
  assert.ok(skills.length >= 5, `${skills.length} skills`);
  for (const name of skills) {
    assert.ok(states(read(`claude-plugin/skills/${name}/SKILL.md`)), `claude-plugin/skills/${name}/SKILL.md`);
    assert.ok(states(read(`app/public/skills/${name}/SKILL.md`)), `app/public/skills/${name}/SKILL.md`);
  }
});

test("a template's and a design's brief state it", () => {
  const what = { origin: "https://bikeshed.example", id: "invoice", title: "Invoice", description: null };
  assert.ok(states(templateBrief({ ...what, agents: null })));
  assert.ok(states(designBrief(what)));
  // And the .md address uses them for both kinds.
  const discovery = read("functions/src/endpoints/discovery.ts");
  assert.match(discovery, /templateBrief\(/);
  assert.match(discovery, /designBrief\(/);
});

test("the app's copy of the rule is the same words, and every text it hands an agent carries it", () => {
  const source = read("app/src/agent/rule.ts");
  const literal = source.slice(source.indexOf("export const AGENTS_RULE ="), source.indexOf(";", source.indexOf("export const AGENTS_RULE =")));
  const joined = [...literal.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => JSON.parse(`"${m[1]}"`)).join("");
  assert.equal(joined, AGENTS_RULE);
  for (const rel of ["app/src/pages/Landing.tsx", "app/src/agent/handoff.ts"]) {
    assert.ok(existsSync(join(ROOT, rel)), `${rel} is missing`);
    assert.match(read(rel), /\bAGENTS_RULE\b/, `${rel} does not use AGENTS_RULE`);
  }
});

test("the command line's help states it", () => {
  const help = execFileSync(process.execPath, [join(ROOT, "cli", "src", "index.mjs"), "--help"], { encoding: "utf8" });
  assert.ok(states(help), "bikeshed --help");
});
