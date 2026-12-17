// SPDX-License-Identifier: Apache-2.0
// `whoami` and `stats`: whose token this is, where it came from, and what the account holds (SPEC §19).

import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { duration, statsLines } from "../src/account.mjs";
import { megabytes } from "../src/folder.mjs";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const TOKEN = "bsk_0123456789abcdef0123456789abcdef.the-secret-half-of-it";
const ME = { email: "ana@example.com", credential: { channel: "cli", via: "CLI on mbp", createdAt: "2026-12-03T09:10:11.000Z" } };
const GB = 1024 ** 3;
const MB = 1024 ** 2;

const USAGE = {
  owned: { documents: 148, templates: 3, designs: 5, folders: 22, versions: 1612 },
  sizes: { stored: 1.4 * GB, current: 380 * MB, complete: true, measured: 162, of: 162 },
  readableBy: { onlyYou: 61, people: 70, unlisted: 9, public: 16, withEndDate: 2 },
  reading: { views: 1204, ms: (18 * 60 + 20) * 60_000, agentReads: 3410 },
  largest: [
    { id: "launch-film", title: "Launch film", space: "Documents", bytes: 210 * MB, versions: 14, address: "launch-film" },
    { id: "d2", title: "Q3 report", space: "Documents", bytes: 3 * MB, versions: 1, address: "q3" },
  ],
  trash: { items: 6, folders: 1, bytes: 88 * MB },
  sharedWithYou: { documents: 37, folders: 4 },
};

const rpc = (res, body) => {
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify({ jsonrpc: "2.0", id: 1, ...body }));
};
const answer = (result) => (res) => rpc(res, { result: { structuredContent: result } });
const noSuchTool = (res, name) => rpc(res, { error: { code: -32601, message: `no tool named "${name}"` } });
const refused = (res) => {
  res.statusCode = 401;
  res.end("{}");
};

/** A deployment whose /mcp answers each tool as `tools` says, and any other as one that never had it. */
async function deployment(tools, body) {
  const seen = [];
  const server = createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      const { name, arguments: args } = JSON.parse(raw).params;
      seen.push({ name, args, authorization: req.headers.authorization });
      (tools[name] ?? noSuchTool)(res, name);
    });
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  try {
    await body(origin, seen);
  } finally {
    server.close();
    server.closeAllConnections();
  }
}

/** Run the CLI signed in as `saved`, if at all, with nothing of this shell's own in its way. */
async function cli(args, { saved, env = {} } = {}) {
  const home = mkdtempSync(join(tmpdir(), "bikeshed-account-"));
  const config = join(home, "bikeshed", "config.json");
  if (saved) {
    mkdirSync(dirname(config), { recursive: true });
    writeFileSync(config, JSON.stringify({ via: "browser", token: TOKEN, ...saved }));
  }
  const childEnv = { ...process.env, XDG_CONFIG_HOME: home };
  for (const name of ["CI", "BIKESHED_TOKEN", "BIKESHED_ORIGIN"]) delete childEnv[name];
  const child = spawn(process.execPath, [join(SRC, "index.mjs"), ...args], { env: { ...childEnv, ...env }, stdio: ["ignore", "pipe", "pipe"] });
  let stdout = "";
  let stderr = "";
  child.stdout.setEncoding("utf8").on("data", (d) => (stdout += d));
  child.stderr.setEncoding("utf8").on("data", (d) => (stderr += d));
  const code = await new Promise((resolve) => child.on("close", resolve));
  rmSync(home, { recursive: true, force: true });
  assert.ok(!(stdout + stderr).includes(TOKEN), "a token was printed");
  return { code, stdout, stderr, config };
}

// --- whoami -------------------------------------------------------------------

test("whoami names the account, the deployment, the credential and where the token came from", async () => {
  await deployment({ get_account: answer(ME) }, async (origin, seen) => {
    const r = await cli(["whoami"], { saved: { origin } });
    assert.equal(r.code, 0, r.stderr);
    assert.equal(r.stdout, `ana@example.com on ${origin}\n  Signed in with  CLI on mbp, made 2026-12-03\n  Token from      the saved sign-in (${r.config})\n`);
    assert.deepEqual(seen, [{ name: "get_account", args: {}, authorization: `Bearer ${TOKEN}` }], "one call, and nothing measured");
  });
});

test("a token from the shell or a flag is named, since each silently outranks the saved one", async () => {
  await deployment({ get_account: answer(ME) }, async (origin, seen) => {
    const env = { BIKESHED_TOKEN: "bsk_env" };
    const both = await cli(["whoami"], { saved: { origin }, env });
    assert.match(both.stdout, /Token from {6}BIKESHED_TOKEN, which comes before the saved sign-in\n/);
    const alone = await cli(["whoami", "--origin", origin], { env });
    assert.match(alone.stdout, /Token from {6}BIKESHED_TOKEN\n/);
    const flag = await cli(["whoami", "--token", "bsk_flag"], { saved: { origin }, env });
    assert.match(flag.stdout, /Token from {6}--token, which comes before the saved sign-in\n/);
    assert.deepEqual(seen.map((s) => s.authorization), ["Bearer bsk_env", "Bearer bsk_env", "Bearer bsk_flag"]);
  });
});

test("whoami --json is the account, the credential and the token's source", async () => {
  await deployment({ get_account: answer(ME) }, async (origin) => {
    const saved = await cli(["whoami", "--json"], { saved: { origin } });
    assert.deepEqual(JSON.parse(saved.stdout), { origin, ...ME, tokenFrom: "saved" });
    const env = await cli(["whoami", "--json", "--origin", origin], { env: { BIKESHED_TOKEN: "x" } });
    assert.equal(JSON.parse(env.stdout).tokenFrom, "environment");
    const flag = await cli(["whoami", "--json", "--origin", origin, "--token", "x"]);
    assert.equal(JSON.parse(flag.stdout).tokenFrom, "flag");
  });
});

test("a refused token exits 1 and says which one it was and what to do about it", async () => {
  await deployment({ get_account: refused }, async (origin) => {
    const saved = await cli(["whoami"], { saved: { origin } });
    assert.equal(saved.code, 1);
    assert.equal(saved.stderr, `error: ${origin} did not accept the saved sign-in. It was revoked, or belongs to another deployment. Run \`bikeshed login\`.\n`);
    const env = await cli(["whoami"], { saved: { origin }, env: { BIKESHED_TOKEN: "old" } });
    assert.equal(env.code, 1);
    assert.match(env.stderr, /did not accept the token in BIKESHED_TOKEN\. .* Unset it to use the saved sign-in\.\n$/);
    const flag = await cli(["whoami", "--origin", origin, "--token", "old"]);
    assert.match(flag.stderr, /did not accept the token in --token\. .* Run `bikeshed login`\.\n$/);
    for (const r of [saved, env, flag]) assert.equal(r.stdout, "");
  });
});

test("a saved sign-in sent to a deployment it was not made for says whose it is", async () => {
  await deployment({ get_account: refused }, async (origin) => {
    const r = await cli(["whoami", "--origin", origin], { saved: { origin: "https://elsewhere.example" } });
    assert.equal(r.code, 1);
    assert.match(r.stderr, /The saved sign-in is for https:\/\/elsewhere\.example\./);
  });
});

test("a deployment that cannot be reached is not a sign-in that failed", async () => {
  let gone;
  await deployment({}, async (origin) => { gone = origin; });
  for (const command of ["whoami", "stats"]) {
    const r = await cli([command], { saved: { origin: gone } });
    assert.equal(r.code, 1);
    assert.equal(r.stderr, `error: could not reach ${gone} (ECONNREFUSED). Your sign-in may be fine: try again, or check the address.\n`, command);
  }
});

test("an address that is not a Bikeshed is told apart from one that refuses the token", async () => {
  await deployment({ get_account: (res) => res.end("<!doctype html><title>Hotel Wi-Fi</title>") }, async (origin) => {
    const r = await cli(["whoami"], { saved: { origin } });
    assert.equal(r.code, 1);
    assert.equal(r.stderr, `error: ${origin} answered, but not as a Bikeshed does. Check the address.\n`);
  });
});

test("a deployment from before get_account still says the token works, and not whose it is", async () => {
  await deployment({ list_documents: answer({ documents: [] }) }, async (origin, seen) => {
    const r = await cli(["whoami"], { saved: { origin } });
    assert.equal(r.code, 0, r.stderr);
    assert.match(r.stdout, new RegExp(`^Signed in to ${origin}, which is too old to say as whom\\n {2}Token from`));
    assert.deepEqual(seen.map((s) => s.name), ["get_account", "list_documents"]);
    const json = await cli(["whoami", "--json"], { saved: { origin } });
    assert.deepEqual(JSON.parse(json.stdout), { origin, email: null, credential: null, tokenFrom: "saved" });
  });
  await deployment({ list_documents: refused }, async (origin) => {
    assert.equal((await cli(["whoami"], { saved: { origin } })).code, 1, "an old deployment still refuses a dead token");
  });
});

test("whoami with no token exits 1 without asking anybody", async () => {
  await deployment({ get_account: answer(ME) }, async (origin, seen) => {
    const r = await cli(["whoami", "--origin", origin]);
    assert.equal(r.code, 1);
    assert.match(r.stderr, /no token\. Run `bikeshed login`/);
    assert.equal(seen.length, 0);
  });
});

// --- stats --------------------------------------------------------------------

test("stats prints what is owned, its size, who can read it, the largest and the Trash", async () => {
  await deployment({ get_account: answer({ ...ME, usage: USAGE }) }, async (origin, seen) => {
    const r = await cli(["stats"], { saved: { origin } });
    assert.equal(r.code, 0, r.stderr);
    assert.equal(r.stdout, `ana@example.com on ${origin}
  Documents        148, plus 3 templates and 5 design systems
  Folders          22
  Versions         1,612
  Size             1.4 GB stored, 380 MB in current versions
  Shared with you  37 documents and 4 folders

Who can read them
  Only you 61 · People you share with 70 · Anyone with the link 9 · Public 16
  2 have an end date

Reading
  1,204 views · 18 h 20 min · 3,410 reads by agents

Largest
  210 MB  14 versions  launch-film  Launch film
    3 MB  1 version    q3           Q3 report

In the Trash
  6 items and 1 folder, 88 MB
`);
    assert.deepEqual(seen.map((s) => [s.name, s.args]), [["get_account", { usage: true }]]);
  });
});

test("stats --json is the deployment, the account and every number as it came", async () => {
  await deployment({ get_account: answer({ ...ME, usage: USAGE }) }, async (origin) => {
    const r = await cli(["stats", "--json"], { saved: { origin } });
    assert.deepEqual(JSON.parse(r.stdout), { origin, email: ME.email, ...USAGE });
  });
});

test("a partial measure never reads as the whole", () => {
  const sizes = { stored: 200 * MB, current: 50 * MB, complete: false, measured: 400, of: 900 };
  const text = statsLines({ origin: "https://b.example", email: ME.email, ...USAGE, sizes }).join("\n");
  assert.match(text, /Versions {9}at least 1,612\n/);
  assert.match(text, /Size {13}at least 200 MB stored, 50 MB in current versions\n/);
  assert.match(text, /Only 400 of 900 were measured before time ran out: the real versions, sizes and largest may be more\./);
  assert.match(text, /6 items and 1 folder, at least 88 MB/);
  const whole = statsLines({ origin: "https://b.example", email: ME.email, ...USAGE }).join("\n");
  assert.doesNotMatch(whole, /at least|measured/);
});

test("an account with nothing in it is told how to start, and what is shared with it", () => {
  const none = {
    owned: { documents: 0, templates: 0, designs: 0, folders: 0, versions: 0 },
    sizes: { stored: 0, current: 0, complete: true, measured: 0, of: 0 },
    readableBy: { onlyYou: 0, people: 0, unlisted: 0, public: 0, withEndDate: 0 },
    reading: { views: 0, ms: 0, agentReads: 0 },
    largest: [],
    trash: { items: 0, folders: 0, bytes: 0 },
    sharedWithYou: { documents: 1, folders: 0 },
  };
  assert.deepEqual(statsLines({ origin: "https://b.example", email: ME.email, ...none }), [
    "ana@example.com on https://b.example",
    "  Documents        none yet. `bikeshed publish <file>` to start.",
    "  Folders          0",
    "  Shared with you  1 document and 0 folders",
  ]);
});

test("a title cannot rewrite the terminal", () => {
  const largest = [{ ...USAGE.largest[0], title: "Plan\u001b[2J\u202egpj.exe", address: "x\u0007y" }];
  const text = statsLines({ origin: "https://b.example", email: ME.email, ...USAGE, largest }).join("\n");
  assert.doesNotMatch(text, /[\u0007\u001b\u202e]/);
});

test("stats on a deployment from before it says so and exits 1", async () => {
  await deployment({ list_documents: answer({ documents: [] }) }, async (origin) => {
    const r = await cli(["stats"], { saved: { origin } });
    assert.equal(r.code, 1);
    assert.equal(r.stderr, `error: ${origin} is too old to count what you have there.\n`);
  });
});

test("stats passes on why the count failed rather than print a part of it", async () => {
  const failed = (res) => rpc(res, { result: { isError: true, content: [{ type: "text", text: "what you store could not be measured just now: try again in a minute" }] } });
  await deployment({ get_account: failed }, async (origin) => {
    const r = await cli(["stats"], { saved: { origin } });
    assert.deepEqual([r.code, r.stdout, r.stderr], [1, "", "error: what you store could not be measured just now: try again in a minute\n"]);
  });
});

test("sizes and times read as a person says them", () => {
  assert.deepEqual([0, 1, 1536 * 1024, 1023 * MB, 1.4 * GB, 2 * GB].map(megabytes), ["0 KB", "1 KB", "1.5 MB", "1023 MB", "1.4 GB", "2 GB"]);
  assert.deepEqual([0, 20_000, 60_000, 59.6 * 60_000, 18 * 3_600_000 + 20 * 60_000, 120 * 3_600_000].map(duration), ["0 min", "under a minute", "1 min", "1 h", "18 h 20 min", "120 h"]);
});
