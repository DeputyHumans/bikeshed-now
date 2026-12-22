// SPDX-License-Identifier: Apache-2.0
// `engagement`: how each part of a document was read, as its owner reads it at a terminal (SPEC §19, ADR 0062).

import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { engagementLines, percent, readingTime } from "../src/engagement.mjs";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const TOKEN = "bsk_0123456789abcdef0123456789abcdef.the-secret-half-of-it";

const rpc = (res, body) => {
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify({ jsonrpc: "2.0", id: 1, ...body }));
};
const answer = (result) => (res) => rpc(res, { result: { structuredContent: result } });
const toolRefused = (text) => (res) => rpc(res, { result: { isError: true, content: [{ type: "text", text }] } });

/** A deployment whose /mcp answers each tool as `tools` says. */
async function deployment(tools, body) {
  const seen = [];
  const server = createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      const { name, arguments: args } = JSON.parse(raw).params;
      seen.push({ name, args });
      tools[name](res, args);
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

/** Run the CLI signed in to `origin`, with nothing of this shell's own in its way. */
async function cli(args, origin) {
  const home = mkdtempSync(join(tmpdir(), "bikeshed-engagement-"));
  const config = join(home, "bikeshed", "config.json");
  mkdirSync(dirname(config), { recursive: true });
  writeFileSync(config, JSON.stringify({ via: "browser", token: TOKEN, origin }));
  const env = { ...process.env, XDG_CONFIG_HOME: home };
  for (const name of ["CI", "BIKESHED_TOKEN", "BIKESHED_ORIGIN"]) delete env[name];
  const child = spawn(process.execPath, [join(SRC, "index.mjs"), ...args], { env, stdio: ["ignore", "pipe", "pipe"] });
  let stdout = "";
  let stderr = "";
  child.stdout.setEncoding("utf8").on("data", (d) => (stdout += d));
  child.stderr.setEncoding("utf8").on("data", (d) => (stderr += d));
  const code = await new Promise((resolve) => child.on("close", resolve));
  rmSync(home, { recursive: true, force: true });
  return { code, stdout, stderr };
}

const section = (index, label, over = {}) => ({
  index, kind: "heading", label, words: 230, place: null, ms: 0, reached: 0, reach: 0, msPerReader: 0, readRatio: null, pace: null,
  entries: 0, exits: 0, returns: 0, selections: 0, folds: 0, clicks: 0, rage: 0, dead: 0, copies: 0, restedMost: null, ...over,
});

const REPORT = {
  id: "plan", address: "plan", url: "https://b.example/d/plan", version: "v2", current: "v2", versions: ["v2", "v1"], measured: true, layout: "headings",
  sessions: 4, ms: 80_000, msPerSession: 20_000, coverage: { sessions: 4, pointer: 3, copy: 3 },
  depth: [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 3], reachedEnd: 3, devices: { desktop: 3, phone: 1, tablet: 0 }, inputs: { mouse: 3, touch: 1 },
  interruptions: 2, idles: 0, prints: 1, downloads: 0,
  sections: [
    section(0, "Opening", { words: 10, ms: 20_000, reached: 4, msPerReader: 5_000 }),
    section(1, "Pricing", { ms: 60_000, reached: 2, msPerReader: 30_000, pace: "read", selections: 3, clicks: 5, rage: 1, dead: 2, restedMost: "top left" }),
  ],
  targets: [{ d: "img#chart", section: 1, clicks: 4, rage: 1, dead: 2, hoverMs: 900 }],
  links: [{ href: "https://example.com/terms", section: 1, n: 2, out: true }],
  media: [],
};

test("times are said to the second, and a share is never 0% for something that happened", () => {
  assert.equal(readingTime(0), "0 s");
  assert.equal(readingTime(30_000), "30 s");
  assert.equal(readingTime(90_400), "1 min 30 s");
  assert.equal(readingTime(3_600_000 + 120_000), "1 h 2 min");
  assert.equal(percent(1, 1000), "<1%");
  assert.equal(percent(2, 0), "0%");
});

test("engagement prints each section's share, pace and reach, the drop-off, what was clicked and where Safari is silent", async () => {
  await deployment({ get_engagement: answer(REPORT) }, async (origin, seen) => {
    const r = await cli(["engagement", "plan"], origin);
    assert.equal(r.code, 0, r.stderr);
    assert.equal(r.stdout, `How plan was read: v2, the current version
https://b.example/d/plan

  4 sessions · 20 s each · 75% reached the end · 3 on computers, 1 on a phone
  3 rage and dead clicks, in the 3 sessions that could report clicks
  printed 1 time · readers left and came back 2 times
  1 session could not report clicks or the mouse: Safari and iPhones report none from a document whose scripts are off.

  Section  Time  Per reader  Pace  Reached  Selected  Clicks  Rage·dead  Mouse
  Opening   25%         5 s  —        100%
  Pricing   75%        30 s  read      50%         3       5        1·2  top left

  How far down: past 10% 100% · past 30% 100% · past 50% 75% · past 70% 75% · past 90% 75% · past 100% 75%

What was clicked
  img#chart  in “Pricing”  4 clicks · 1 rage · 2 dead

Links followed
  https://example.com/terms  2 times, leaving it
`);
    assert.deepEqual(seen, [{ name: "get_engagement", args: { id: "plan" } }], "no sessions unless asked for");
  });
});

test("engagement --sessions lists each session, named only where its reader was, and says how to see the ones before", async () => {
  const sessions = {
    items: [
      { id: "s2", reader: "ana@example.com", signedIn: true, embedded: true, device: "phone", input: "touch", startedAt: "2026-12-18T10:05:00.000Z", lastBeatAt: null, ms: 95_000, depth: 10, entry: 0, exit: 1, clicks: 0, rage: 2, dead: 0, selections: 0, observed: { pointer: true, copy: true }, sections: [5_000, 90_000] },
      { id: "s1", reader: null, signedIn: true, embedded: false, device: "desktop", input: "mouse", startedAt: "2026-12-18T09:00:00.000Z", lastBeatAt: null, ms: 4_000, depth: -1, entry: 0, exit: -1, clicks: 0, rage: 0, dead: 0, selections: 0, observed: { pointer: true, copy: true }, sections: [4_000, 0] },
      { id: "s0", reader: null, signedIn: false, embedded: false, device: "tablet", input: "touch", startedAt: "2026-12-18T08:00:00.000Z", lastBeatAt: null, ms: 1_000, depth: 3, entry: 0, exit: 0, clicks: 0, rage: 0, dead: 0, selections: 0, observed: { pointer: false, copy: false }, sections: [1_000, 0] },
    ],
    next: "c1",
  };
  await deployment({ get_engagement: answer({ ...REPORT, version: "v1", sessionList: sessions }) }, async (origin, seen) => {
    const r = await cli(["engagement", "https://b.example/d/plan/v1?k=key", "--sessions"], origin);
    assert.equal(r.code, 0, r.stderr);
    assert.match(r.stdout, /^How plan was read: v1\n/);
    assert.ok(r.stdout.endsWith(`Sessions, newest first
  2026-12-18 10:05  ana@example.com  1 min 35 s · 100% down · left at “Pricing” · 2 rage clicks · in an embed · on a phone
  2026-12-18 09:00  a former account  4 s · on a computer
  2026-12-18 08:00  anonymous  1 s · 30% down · left at “Opening” · on a tablet
  Earlier: bikeshed engagement plan --version v1 --sessions --cursor c1
`), r.stdout);
    assert.deepEqual(seen, [{ name: "get_engagement", args: { id: "plan", version: "v1", sessions: true } }], "the link's version, and no key: only the owner may ask");
  });
});

test("engagement passes a cursor on, and only engagement takes --sessions", async () => {
  await deployment({ get_engagement: answer({ ...REPORT, sessionList: { items: [], next: null } }) }, async (origin, seen) => {
    const r = await cli(["engagement", "plan", "--sessions", "--cursor", "c1"], origin);
    assert.equal(r.code, 0, r.stderr);
    assert.match(r.stdout, /Sessions, newest first\n  None listed\.\n$/);
    assert.deepEqual(seen[0].args, { id: "plan", sessions: true, cursor: "c1" });
    const other = await cli(["comments", "plan", "--sessions"], origin);
    assert.equal(other.code, 1);
    assert.match(other.stderr, /--sessions is not supported by comments/);
  });
});

test("engagement says what the deployment refused, and a version nobody read says so", async () => {
  await deployment({ get_engagement: toolRefused("only the document's owner can see how it was read") }, async (origin) => {
    const r = await cli(["engagement", "plan"], origin);
    assert.equal(r.code, 1);
    assert.match(r.stderr, /only the document's owner can see how it was read/);
  });
  const unread = { ...REPORT, version: "v1", measured: false, sessions: 0, sections: [] };
  assert.deepEqual(engagementLines(unread).slice(2), ["", "Nobody else's reading of v1 has been measured yet. Your own visits are left out on purpose, so what you see here is only your readers.", "Measured: v2, v1."]);
});

test("engagement --json is the deployment's answer as it came", async () => {
  await deployment({ get_engagement: answer(REPORT) }, async (origin) => {
    const r = await cli(["engagement", "plan", "--json"], origin);
    assert.equal(r.code, 0, r.stderr);
    assert.deepEqual(JSON.parse(r.stdout), REPORT);
  });
});
