// SPDX-License-Identifier: Apache-2.0
// The skills /mcp serves: complete file lists, digests of the bytes read, frontmatter a YAML parser agrees with, the hosted copy (SPEC §19, ADR 0051).
const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
process.env.GCLOUD_PROJECT = "demo-bikeshed";
process.env.BIKESHED_PUBLIC_ORIGIN = "https://bikeshed.example";
delete process.env.FUNCTIONS_EMULATOR;
const YAML = require("yaml");
const { mcp } = require("../lib/index.js");
const skills = require("../lib/mcp/skills.js");
const { fakeFirestore, fakeToken, withFakeAdmin, invoke } = require("./fakes.js");

const ROOT = join(__dirname, "..", "..");
const ORIGIN = "https://bikeshed.example";

function world() {
  const token = fakeToken({ uid: "mcp-reader", email: "reader@example.com", channel: "mcp" });
  const { db } = fakeFirestore({ [token.path]: token.record });
  const env = { db, users: { "mcp-reader": { uid: "mcp-reader", email: "reader@example.com", emailVerified: true, disabled: false, tokensValidAfterTime: new Date(0).toUTCString() } } };
  return async (method, params = {}) => {
    const r = await withFakeAdmin(env, () => invoke(mcp, { path: "/mcp", body: { jsonrpc: "2.0", id: 1, method, params }, headers: { authorization: `Bearer ${token.bearer}` } }));
    return r.body;
  };
}

const sha256 = (text) => `sha256:${createHash("sha256").update(Buffer.from(text, "utf8")).digest("hex")}`;
const frontmatterOf = (text) => YAML.parse(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text)[1]);

test("skills/list has every skill in the tree, each with a complete list of its files", async () => {
  const { readSkills } = await import("../../tools/build-agents.mjs");
  const tree = readSkills();
  const call = world();
  const { result } = await call("skills/list");
  assert.deepEqual(result.skills.map((s) => s.frontmatter.name), tree.map((s) => s.name), "one entry per skill, in the tree's order");
  for (const skill of tree) {
    const entry = result.skills.find((s) => s.frontmatter.name === skill.name);
    assert.equal(entry.uri, `skill://${skill.name}/SKILL.md`);
    assert.equal(entry.uri.split("/").slice(-2, -1)[0], entry.frontmatter.name, `${skill.name}: the skill path ends in its name`);
    assert.deepEqual(
      entry.resources.map((r) => r.uri),
      [`skill://${skill.name}/SKILL.md`, ...skill.references.map((r) => `skill://${skill.name}/${r.rel}`)],
      `${skill.name}: SKILL.md and every reference, each once`,
    );
    for (const file of entry.resources) assert.match(file.digest, /^sha256:[0-9a-f]{64}$/, `${file.uri} digest`);
    assert.deepEqual((await call("skills/get", { uri: entry.uri })).result.skill, entry, `${skill.name}: skills/get gives the listed entry`);
  }
  // The procedures the guide, a hand-off and a refusal send an agent to by address (ADR 0056).
  const uris = (name) => result.skills.find((s) => s.frontmatter.name === name).resources.map((r) => r.uri).sort();
  assert.deepEqual(
    uris("bs-design"),
    ["skill://bs-design/SKILL.md", "skill://bs-design/references/components.md", "skill://bs-design/references/design-aware.md", "skill://bs-design/references/design-rules.md", "skill://bs-design/references/design-system.md", "skill://bs-design/references/templates.md"],
    "bs-design carries its references",
  );
  assert.deepEqual(
    uris("bs-publish"),
    ["skill://bs-publish/SKILL.md", "skill://bs-publish/references/decks.md", "skill://bs-publish/references/files.md", "skill://bs-publish/references/markdown.md"],
    "bs-publish carries its references",
  );
  assert.equal("nextCursor" in result, false);
});

test("every digest and size is of the exact bytes resources/read returns", async () => {
  const call = world();
  for (const entry of (await call("skills/list")).result.skills) {
    for (const file of entry.resources) {
      const { contents } = (await call("resources/read", { uri: file.uri })).result;
      assert.equal(contents.length, 1);
      assert.equal(contents[0].uri, file.uri);
      assert.equal(contents[0].mimeType, "text/markdown");
      assert.equal(sha256(contents[0].text), file.digest, `${file.uri}: a host verifying this digest would refuse the file`);
      assert.equal(Buffer.byteLength(contents[0].text, "utf8"), file.size, `${file.uri}: size is in bytes`);
    }
  }
});

test("an entry's frontmatter is what a YAML parser reads from its SKILL.md", async () => {
  // A host parses the file it reads and compares field by field; the entry is
  // written at build time by a line regex, so a real parser is the referee.
  const call = world();
  for (const entry of (await call("skills/list")).result.skills) {
    const text = (await call("resources/read", { uri: entry.uri })).result.contents[0].text;
    assert.deepEqual(entry.frontmatter, frontmatterOf(text), `${entry.uri}: frontmatter`);
    assert.ok(entry.frontmatter.name && entry.frontmatter.description, `${entry.uri}: name and description`);
  }
});

test("every file is the copy /skills/ serves, stamped with this deployment's origin", async () => {
  const { stamp } = await import("../../tools/stamp-deployment.mjs");
  const call = world();
  let named = 0;
  for (const entry of (await call("skills/list")).result.skills) {
    for (const file of entry.resources) {
      const rel = file.uri.slice("skill://".length);
      const hosted = readFileSync(join(ROOT, "app", "public", "skills", rel), "utf8");
      const text = (await call("resources/read", { uri: file.uri })).result.contents[0].text;
      assert.equal(text, stamp(hosted, ORIGIN), `${file.uri}: not the hosted copy`);
      assert.equal(text.includes("<deployment>"), false, `${file.uri}: a placeholder survived`);
      named += text.split(ORIGIN).length - 1;
    }
  }
  assert.ok(named > 0, "no skill names the deployment, so the stamp was never exercised");
});

test("a skill stays inside the specification's limits and Claude Code's", async () => {
  const { result } = await world()("skills/list");
  for (const entry of result.skills) {
    const total = entry.resources.reduce((sum, f) => sum + f.size, 0);
    assert.ok(entry.resources.length <= 512, `${entry.uri}: more than 512 files`);
    assert.ok(total <= 16 * 1024 * 1024, `${entry.uri}: over 16 MiB`);
    assert.ok(total <= 400 * 1024, `${entry.uri}: over Claude Code's 400 KB a skill`);
    for (const f of entry.resources) assert.ok(f.size <= 100 * 1024, `${f.uri}: over Claude Code's 100 KB a file`);
  }
});

test("resources/list is every skill file, and resources/templates/list is empty", async () => {
  const call = world();
  const listed = (await call("skills/list")).result.skills;
  const { resources } = (await call("resources/list")).result;
  assert.deepEqual(resources.map((r) => r.uri), listed.flatMap((s) => s.resources.map((f) => f.uri)));
  for (const r of resources) {
    const entry = listed.find((s) => r.uri.startsWith(`skill://${s.frontmatter.name}/`));
    assert.equal(r.mimeType, "text/markdown");
    assert.equal(r.size, entry.resources.find((f) => f.uri === r.uri).size);
    if (r.uri === entry.uri) assert.deepEqual([r.name, r.description], [entry.frontmatter.name, entry.frontmatter.description]);
    else assert.equal(r.name, r.uri.slice(r.uri.lastIndexOf("/") + 1));
  }
  assert.deepEqual((await call("resources/templates/list")).result, { resourceTemplates: [] });
});

test("a skill or resource that is not here, a missing uri, and a cursor are refused as invalid parameters", async () => {
  const call = world();
  assert.deepEqual((await call("skills/get", { uri: "skill://bs-nothing/SKILL.md" })).error, { code: -32602, message: 'no skill with uri "skill://bs-nothing/SKILL.md"' });
  assert.deepEqual((await call("skills/get", { uri: "skill://bs-design/references/design-rules.md" })).error.code, -32602, "a reference is not a skill");
  assert.deepEqual((await call("skills/get")).error, { code: -32602, message: 'skills/get: missing required argument "uri"' });
  assert.deepEqual((await call("resources/read")).error, { code: -32602, message: 'resources/read: missing required argument "uri"' });
  assert.equal((await call("skills/list", { cursor: "next" })).error.code, -32602);
  assert.equal((await call("resources/list", { cursor: "next" })).error.code, -32602);
});

test("the stamp substitutes literally, and leaves the placeholder when no origin is configured", () => {
  assert.equal(skills.stampSkill("go to https://<deployment>/mcp", ""), "go to https://<deployment>/mcp");
  assert.equal(skills.stampSkill("go to https://<deployment>/mcp", "https://a$&b.example"), "go to https://a$&b.example/mcp");
});

test("a changed origin restamps every file and moves every digest", () => {
  const before = skills.listSkills().map((s) => s.resources.map((f) => f.digest));
  try {
    process.env.BIKESHED_PUBLIC_ORIGIN = "https://elsewhere.example";
    const after = skills.listSkills();
    assert.ok(skills.readSkillResource("skill://bs-publish/SKILL.md").text.includes("https://elsewhere.example"));
    assert.notDeepEqual(after.map((s) => s.resources.map((f) => f.digest)), before);
  } finally {
    process.env.BIKESHED_PUBLIC_ORIGIN = ORIGIN;
  }
  assert.deepEqual(skills.listSkills().map((s) => s.resources.map((f) => f.digest)), before);
});
