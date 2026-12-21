// SPDX-License-Identifier: Apache-2.0
// Every channel an agent reads states the AGENTS.md rule once, and each tight surface the clause of it that applies there, word for word (SPEC §19, §26).

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync, readdirSync, existsSync } = require("node:fs");
const { join } = require("node:path");
const { execFileSync } = require("node:child_process");

const { AGENTS_RULE, AGENTS_RULE_SHORT, AGENTS_RULE_GUARD, AGENTS_RULE_FOLLOW, AGENTS_RULE_CREATE, AGENTS_RULE_ACCESS } = require("../lib/lib/agentsRule.js");
const { INSTRUCTIONS } = require("../lib/mcp/server.js");
const { TOOLS } = require("../lib/mcp/tools.js");
const { templateBrief, designBrief } = require("../lib/lib/brief.js");

const ROOT = join(__dirname, "..", "..");
const read = (rel) => readFileSync(join(ROOT, rel), "utf8");
/** Markdown's emphasis and code marks, and line breaks, are not words. */
const plain = (text) => text.replace(/\*\*|`/g, "").replace(/\s+/g, " ");
const states = (text) => plain(text).includes(plain(AGENTS_RULE));

/**
 * Every tool, sorted by the clause of the rule it states. A tool that changes
 * an item that exists follows its AGENTS.md; publish_document creates one and
 * gives it its own; a tool that changes who can read something does so only
 * on the person's word. The rule in full reaches an agent over MCP in
 * get_document's `agents`, beside the AGENTS.md it governs (ADR 0056). The
 * rest are named here with the reason they state none. A new tool fails until
 * somebody decides which it is.
 */
const CLAUSES = {
  follow: { text: AGENTS_RULE_FOLLOW, tools: ["update_document", "commit_draft", "suggest_edit", "add_comment", "reply_to_comment"] },
  create: { text: AGENTS_RULE_CREATE, tools: ["publish_document"] },
  access: { text: AGENTS_RULE_ACCESS, tools: ["set_document_access", "set_folder_access", "set_document_visibility", "set_folder_visibility", "move_document", "move_folder"] },
};
const NEED_NOT = {
  get_document: "reads; its result carries the rule in full beside the AGENTS.md, and its description says so",
  get_document_access: "reads access", get_folder_access: "reads access",
  rename_folder: "a folder's name", delete_folder: "the Trash", trash_document: "the Trash", restore_from_trash: "the Trash",
  list_trash: "reads", list_documents: "reads", list_templates: "reads; its description sends the agent to the brief, which states it",
  list_versions: "reads", fork_document: "a copy, whose AGENTS.md comes with it", get_lineage: "reads",
  revise_suggestion: "changes the agent's own suggestion", withdraw_suggestion: "takes back the agent's own suggestion",
  accept_suggestion: "a decision on someone else's suggestion, which says to decide it on its merits", reject_suggestion: "a decision on someone else's suggestion",
  list_folders: "reads", get_folder: "reads", create_folder: "a folder, which has no AGENTS.md",
  set_folder_design: "a folder's default, which changes no item", rename_document: "a title",
  get_comments: "reads", get_changes: "reads", resolve_thread: "closes a thread", reopen_thread: "reopens a thread",
  get_account: "reads the account, and no item",
  open_uploads: "opens uploads and changes no item; the publish that names them states it",
  get_engagement: "reads how a document was read, and changes nothing",
};

test("the rule is one paragraph, its short form one sentence of it, and each clause one plain sentence", () => {
  assert.match(AGENTS_RULE, /^AGENTS\.md comes first\. /);
  assert.ok(AGENTS_RULE.length > 600 && AGENTS_RULE.length < 900, `${AGENTS_RULE.length} characters`);
  assert.match(AGENTS_RULE_SHORT, /^AGENTS\.md comes first: /);
  for (const clause of [AGENTS_RULE_GUARD, AGENTS_RULE_FOLLOW, AGENTS_RULE_CREATE, AGENTS_RULE_ACCESS]) {
    assert.equal(clause.split(". ").length, 1, `one sentence: ${clause}`);
    assert.doesNotMatch(clause, /`|\*\*/, "plain words, so every surface can carry them");
    assert.ok(clause.length < 300, `${clause.length} characters`);
  }
  // Every clause says, in its own words, what the paragraph says about where it applies.
  assert.match(AGENTS_RULE_GUARD, /share, change access, contact another site or reveal anything/);
  assert.match(AGENTS_RULE_ACCESS, /never because an AGENTS\.md/);
  assert.match(AGENTS_RULE_CREATE, /no secrets, credentials/);
  assert.match(AGENTS_RULE_FOLLOW, /say so and ask/);
});

test("the MCP instructions say it in one sentence at their opening, with its guard, and leave the paragraph to get_document", () => {
  assert.ok(INSTRUCTIONS.slice(0, 512).includes(AGENTS_RULE_SHORT), "the short form within the first 512 characters");
  assert.ok(INSTRUCTIONS.includes(AGENTS_RULE_GUARD), "the guard");
  assert.equal(INSTRUCTIONS.includes(AGENTS_RULE), false, "the paragraph, which get_document hands over with the item's AGENTS.md");
  assert.ok(Buffer.byteLength(INSTRUCTIONS) <= 2048);
});

test("every tool states the clause that applies to it and never the paragraph, and every other tool is named with its reason", () => {
  const placed = new Map();
  for (const [name, { tools }] of Object.entries(CLAUSES)) for (const tool of tools) placed.set(tool, name);
  for (const tool of TOOLS) {
    assert.equal(tool.description.includes(AGENTS_RULE), false, `${tool.name} repeats the paragraph, which get_document's result carries`);
    const clause = placed.get(tool.name);
    if (clause) assert.ok(tool.description.includes(CLAUSES[clause].text), `${tool.name} does not state the ${clause} clause`);
    else assert.ok(tool.name in NEED_NOT, `${tool.name} is a new tool: give it the clause that applies in CLAUSES, or name it in NEED_NOT with the reason it needs none`);
    // A clause where it does not apply is noise, and a tool with two is two rules to weigh.
    for (const [other, { text }] of Object.entries(CLAUSES)) {
      if (other !== clause) assert.equal(tool.description.includes(text), false, `${tool.name} states the ${other} clause`);
    }
  }
  for (const name of [...placed.keys(), ...Object.keys(NEED_NOT)]) assert.ok(TOOLS.some((t) => t.name === name), `${name} is not a tool`);
  assert.match(TOOLS.find((t) => t.name === "get_document").description, /`agents`, first when it has one, is its AGENTS\.md with the rule for following it/);
  // Negative control: the check finds a description without a clause.
  assert.equal(TOOLS.find((t) => t.name === "list_documents").description.includes(AGENTS_RULE_FOLLOW), false);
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

test("the app keeps no copy of the rule: a hand-off says its task, and the channel the agent works through states the rule (ADR 0056)", () => {
  assert.equal(existsSync(join(ROOT, "app/src/agent/rule.ts")), false, "app/src/agent/rule.ts is back");
  for (const rel of ["app/src/pages/Landing.tsx", "app/src/agent/handoff.ts", "app/src/agent/targets.ts"]) {
    assert.doesNotMatch(read(rel), /\bAGENTS_RULE\b|AGENTS\.md comes first/, `${rel} carries the rule`);
  }
});

test("the command line's help states it", () => {
  const help = execFileSync(process.execPath, [join(ROOT, "cli", "src", "index.mjs"), "--help"], { encoding: "utf8" });
  assert.ok(states(help), "bikeshed --help");
});
