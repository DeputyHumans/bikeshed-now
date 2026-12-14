// SPDX-License-Identifier: Apache-2.0
// check-secrets.sh keeps this machine's paths out of files and commit messages (SPEC §12).

import { strict as assert } from "node:assert";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), "..", "scripts", "check-secrets.sh");

// Every forbidden shape is assembled here at run time: written out whole, it
// would be in this tracked file, and the real tree's check would fail on it.
const slash = (...parts) => parts.join("/");
const HOME_PATH = slash("", "Users", "someone", "notes.md");
const PRIVATE_TMP = slash("", "private", "tmp", "scratch", "x.log");
const VAR_FOLDERS = slash("", "var", "folders", "ab", "cd1234", "T", "x");
const CLAUDE_TMP = slash("", "tmp", "claude-501", "x");
const WINDOWS_HOME = ["C:", "Users", "Someone", "x"].join("\\");

const git = (cwd, ...args) => execFileSync("git", args, { cwd, stdio: "pipe", env: { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@example.com", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@example.com" } });

/** A fresh repository holding the script and `files`, committed with `message`; the script's output. */
function run(files, { message = "chore: fixture", sibling = null } = {}) {
  const base = mkdtempSync(join(tmpdir(), "check-secrets-"));
  const repo = join(base, "repo");
  try {
    mkdirSync(join(repo, "scripts"), { recursive: true });
    copyFileSync(SCRIPT, join(repo, "scripts", "check-secrets.sh"));
    for (const [name, text] of Object.entries(files)) writeFileSync(join(repo, name), text);
    git(repo, "init", "-q", "-b", "main");
    git(repo, "add", "-A");
    git(repo, "commit", "-q", "-m", message);
    if (sibling) git(repo, "worktree", "add", "-q", join(base, sibling), "-b", sibling);
    const r = spawnSync("bash", [join(repo, "scripts", "check-secrets.sh")], { cwd: repo, encoding: "utf8" });
    return r.stdout + r.stderr;
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
}

for (const [label, path] of [["a home folder", HOME_PATH], ["a private temp folder", PRIVATE_TMP], ["a macOS per-user temp folder", VAR_FOLDERS], ["an agent session's temp folder", CLAUDE_TMP], ["a Windows home folder", WINDOWS_HOME]]) {
  test(`a tracked file naming ${label} fails`, () => {
    assert.match(run({ "notes.md": `see ${path}\n` }), /an absolute local path(?! is in a commit)/);
  });
  test(`a commit message naming ${label} fails`, () => {
    assert.match(run({ "notes.md": "clean\n" }, { message: `fix: the thing\n\nlogged at ${path}` }), /an absolute local path is in a commit message/);
  });
}

test("a tracked file naming a sibling checkout's folder fails", () => {
  const out = run({ "notes.md": "the plan lives in `../neighbour-wt/plan.md`\n" }, { sibling: "neighbour-wt" });
  assert.match(out, /a sibling checkout's folder/);
});

test("paths that are instructions, not places on one machine, pass", () => {
  const out = run({
    "notes.md": [
      "write the snapshot to /tmp/bikeshed-ops/before.json",
      "install skills to ~/.claude/skills/",
      "a terminal's TMPDIR is /var/folders/…/T",
      "",
    ].join("\n"),
  });
  assert.doesNotMatch(out, /absolute local path|sibling checkout/);
});

// Assembled at run time for the same reason as the paths above.
const SENTRY_DSN = ["https://", "0123456789abcdef".repeat(2), "@o", "4512345678", ".ingest.us.sentry.io/", "4512345679"].join("");
const SENTRY_TOKEN = ["sntry", "s_", "eyJpYXQiOjE3MzAwMDAwMDB9", "abcdefABCDEF0123456789"].join("");

test("a tracked file naming a Sentry DSN fails", () => {
  assert.match(run({ "app.env": `VITE_SENTRY_DSN=${SENTRY_DSN}\n` }), /a Sentry DSN/);
});

test("a tracked file naming a Sentry token fails", () => {
  assert.match(run({ "ci.txt": `SENTRY_AUTH_TOKEN=${SENTRY_TOKEN}\n` }), /a Sentry token/);
});

test("a DSN written as a placeholder passes", () => {
  assert.doesNotMatch(run({ "notes.md": "VITE_SENTRY_DSN=https://<key>@o<org>.ingest.sentry.io/<project>\n" }), /a Sentry DSN/);
});
