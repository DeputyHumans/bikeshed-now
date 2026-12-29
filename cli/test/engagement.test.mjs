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

import { asToldApart, engagementLines, percent, readingTime } from "../src/engagement.mjs";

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

const MOUSE = { clicks: 0, rageClicks: 0, deadClicks: 0, restedMost: null, clickedMost: null };
const TOUCH = { taps: 0, rageTaps: 0, deadTaps: 0, swipes: 0, sideSwipes: 0, pinches: 0, longPresses: 0, tappedMost: null, movedMost: null };
const UNSPLIT = { clicksOrTaps: 0, rageClicksOrTaps: 0, deadClicksOrTaps: 0 };

/** A section as `get_engagement` gives it for `input`: only that input's kinds. */
const section = (index, label, over = {}, input = "all") => ({
  index, kind: "heading", label, words: 230, place: null, ms: 0, reached: 0, reach: 0, msPerReader: 0, readRatio: null, pace: null,
  entries: 0, exits: 0, returns: 0, selections: 0, folds: 0, copies: 0,
  ...(input !== "touch" ? MOUSE : {}), ...(input !== "mouse" ? TOUCH : {}), ...(input === "all" ? UNSPLIT : {}),
  ...over,
});

const COVERAGE = { sessions: 4, pointer: 3, copy: 3, byInput: 4, mouse: { sessions: 3, pointer: 2, copy: 2 }, touch: { sessions: 1, pointer: 1, copy: 1 } };

const REPORT = {
  id: "plan", address: "plan", url: "https://b.example/d/plan", version: "v2", current: "v2", versions: ["v2", "v1"], input: "all", measured: true, layout: "headings",
  sessions: 4, ms: 80_000, msPerSession: 20_000, coverage: COVERAGE,
  depth: [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 3], reachedEnd: 3, devices: { desktop: 3, phone: 1, tablet: 0 }, inputs: { mouse: 3, touch: 1 },
  interruptions: 2, idles: 0, prints: 1, downloads: 0,
  sections: [
    section(0, "Opening", { words: 10, ms: 20_000, reached: 4, msPerReader: 5_000 }),
    section(1, "Pricing", {
      ms: 60_000, reached: 2, msPerReader: 30_000, pace: "read", selections: 3,
      clicks: 5, rageClicks: 1, deadClicks: 2, restedMost: "top left", taps: 3, rageTaps: 1, swipes: 2, sideSwipes: 1, movedMost: "bottom right",
    }),
  ],
  targets: [
    { d: "img#chart", section: 1, hoverMs: 900, clicks: 4, rageClicks: 1, deadClicks: 2, taps: 0, rageTaps: 0, deadTaps: 0, ...UNSPLIT },
    { d: "button#buy", section: 1, hoverMs: 0, clicks: 0, rageClicks: 0, deadClicks: 0, taps: 3, rageTaps: 1, deadTaps: 0, ...UNSPLIT },
  ],
  links: [{ href: "https://example.com/terms", section: 1, n: 2, out: true }],
  media: [],
};

const TOUCH_REPORT = {
  ...REPORT, input: "touch", sessions: 1, ms: 20_000, msPerSession: 20_000, reachedEnd: 0, depth: [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
  devices: { desktop: 0, phone: 1, tablet: 0 }, interruptions: 0, prints: 0,
  coverage: { ...COVERAGE, sessions: 1, pointer: 1, copy: 1 },
  sections: [
    section(0, "Opening", { words: 10, ms: 5_000, reached: 1, msPerReader: 5_000 }, "touch"),
    section(1, "Pricing", { ms: 15_000, reached: 1, msPerReader: 15_000, pace: "skimmed", taps: 3, rageTaps: 1, swipes: 2, sideSwipes: 1, pinches: 1, longPresses: 1, movedMost: "bottom right" }, "touch"),
  ],
  targets: [{ d: "button#buy", section: 1, taps: 3, rageTaps: 1, deadTaps: 0 }],
};

test("times are said to the second, and a share is never 0% for something that happened", () => {
  assert.equal(readingTime(0), "0 s");
  assert.equal(readingTime(30_000), "30 s");
  assert.equal(readingTime(90_400), "1 min 30 s");
  assert.equal(readingTime(3_600_000 + 120_000), "1 h 2 min");
  assert.equal(percent(1, 1000), "<1%");
  assert.equal(percent(2, 0), "0%");
});

test("engagement prints each section's share, pace and reach, the drop-off, clicks and taps apart, and where Safari is silent", async () => {
  await deployment({ get_engagement: answer(REPORT) }, async (origin, seen) => {
    const r = await cli(["engagement", "plan"], origin);
    assert.equal(r.code, 0, r.stderr);
    assert.equal(r.stdout, `How plan was read: v2, the current version
https://b.example/d/plan

  4 sessions · 20 s each · 75% reached the end · 3 on computers, 1 on a phone
  3 rage and dead clicks · 1 rage or dead tap, in the 3 sessions that could report clicks or taps
  printed 1 time · readers left and came back 2 times
  1 session could not report clicks, taps or the mouse: Safari and iPhones report none from a document whose scripts are off.

  Section  Time  Per reader  Pace  Reached  Selected  Clicks  Taps  Rage click·tap  Dead click·tap
  Opening   25%         5 s  —        100%
  Pricing   75%        30 s  read      50%         3       5     3             1·1             2·0

  How far down: past 10% 100% · past 30% 100% · past 50% 75% · past 70% 75% · past 90% 75% · past 100% 75%

What was clicked or tapped
  img#chart  in “Pricing”  4 clicks, 1 rage, 2 dead
  button#buy  in “Pricing”  3 taps, 1 rage

Links followed
  https://example.com/terms  2 times, leaving it
`);
    assert.deepEqual(seen, [{ name: "get_engagement", args: { id: "plan" } }], "no sessions unless asked for");
  });
});

const ROW = { clicks: 0, rageClicks: 0, deadClicks: 0, taps: 0, rageTaps: 0, deadTaps: 0, clicksOrTaps: 0, rageClicksOrTaps: 0, deadClicksOrTaps: 0 };

test("engagement --sessions lists each session, named only where its reader was, and says how to see the ones before", async () => {
  const sessions = {
    items: [
      { id: "s2", reader: "ana@example.com", signedIn: true, embedded: true, device: "phone", input: "touch", startedAt: "2026-12-18T10:05:00.000Z", lastBeatAt: null, ms: 95_000, depth: 10, entry: 0, exit: 1, ...ROW, rageTaps: 2, selections: 0, observed: { pointer: true, copy: true }, sections: [5_000, 90_000] },
      { id: "s1", reader: null, signedIn: true, embedded: false, device: "desktop", input: "mouse", startedAt: "2026-12-18T09:00:00.000Z", lastBeatAt: null, ms: 4_000, depth: -1, entry: 0, exit: -1, ...ROW, rageClicks: 1, rageClicksOrTaps: 3, selections: 0, observed: { pointer: true, copy: true }, sections: [4_000, 0] },
      { id: "s0", reader: null, signedIn: false, embedded: false, device: "tablet", input: "touch", startedAt: "2026-12-18T08:00:00.000Z", lastBeatAt: null, ms: 1_000, depth: 3, entry: 0, exit: 0, ...ROW, selections: 0, observed: { pointer: false, copy: false }, sections: [1_000, 0] },
    ],
    next: "c1",
  };
  await deployment({ get_engagement: answer({ ...REPORT, version: "v1", sessionList: sessions }) }, async (origin, seen) => {
    const r = await cli(["engagement", "https://b.example/d/plan/v1?k=key", "--sessions"], origin);
    assert.equal(r.code, 0, r.stderr);
    assert.match(r.stdout, /^How plan was read: v1\n/);
    assert.ok(r.stdout.endsWith(`Sessions, newest first
  2026-12-18 10:05  ana@example.com  1 min 35 s · 100% down · left at “Pricing” · 2 rage taps · in an embed · on a phone
  2026-12-18 09:00  a former account  4 s · 1 rage click · 3 rage clicks or taps · on a computer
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

test("engagement --input touch asks for touch readers and prints only a finger's kinds", async () => {
  await deployment({ get_engagement: answer(TOUCH_REPORT) }, async (origin, seen) => {
    const r = await cli(["engagement", "plan", "--input", "touch"], origin);
    assert.equal(r.code, 0, r.stderr);
    assert.deepEqual(seen[0].args, { id: "plan", input: "touch" });
    const lines = r.stdout.split("\n");
    assert.equal(lines[2], "Touch readers only: 1 session of the 4 told apart by how they read");
    assert.match(r.stdout, /\n  1 rage or dead tap, in the 1 session that could report taps\n/);
    const head = lines.find((l) => l.startsWith("  Section"));
    assert.equal(head, "  Section  Time  Per reader  Pace     Reached  Selected  Taps  Rage  Dead  Swipes (sideways)  Pinches  Long presses  Finger moves");
    assert.equal(lines[lines.indexOf(head) + 2], "  Pricing   75%        15 s  skimmed     100%               3     1                    2 (1)        1             1  bottom right");
    assert.match(r.stdout, /\nWhat was tapped\n  button#buy  in “Pricing”  3 taps, 1 rage\n/);
    assert.doesNotMatch(r.stdout, /Clicks|click/);
  });
});

test("engagement --input mouse prints a mouse's kinds and where it rested, and nothing of a finger's", () => {
  const mouse = {
    ...REPORT, input: "mouse", sessions: 3, coverage: { ...COVERAGE, sessions: 3, pointer: 2, copy: 2 },
    sections: [section(1, "Pricing", { ms: 60_000, reached: 2, msPerReader: 30_000, pace: "read", clicks: 5, rageClicks: 1, deadClicks: 2, restedMost: "top left" }, "mouse")],
    targets: [{ d: "img#chart", section: 0, hoverMs: 900, clicks: 4, rageClicks: 1, deadClicks: 2 }],
  };
  const lines = engagementLines(mouse);
  assert.equal(lines[2], "Mouse and pen readers only: 3 sessions of the 4 told apart by how they read");
  const head = lines.find((l) => l.startsWith("  Section"));
  assert.equal(head, "  Section  Time  Per reader  Pace  Reached  Selected  Clicks  Rage  Dead  Mouse over");
  assert.equal(lines[lines.indexOf(head) + 1], "  Pricing   75%        30 s  read      67%                 5     1     2  top left");
  assert.ok(lines.includes("What was clicked"));
  assert.equal(lines.some((l) => /tap/i.test(l)), false);
});

test("engagement --input takes all, mouse or touch, and only with engagement", async () => {
  await deployment({ get_engagement: answer(REPORT) }, async (origin) => {
    const pen = await cli(["engagement", "plan", "--input", "pen"], origin);
    assert.equal(pen.code, 1);
    assert.match(pen.stderr, /--input is all, mouse or touch/);
    const other = await cli(["comments", "plan", "--input", "touch"], origin);
    assert.equal(other.code, 1);
    assert.match(other.stderr, /--input is not supported by comments/);
  });
});

test("a deployment that cannot yet tell clicks from taps is read as it is, and never answers for one input", async () => {
  const { input: _i, ...old } = REPORT;
  const before = {
    ...old,
    coverage: { sessions: 4, pointer: 3, copy: 3 },
    sections: [{ ...section(1, "Pricing", { ms: 60_000, reached: 2, msPerReader: 30_000, pace: "read" }), clicks: 5, rage: 1, dead: 2 }],
    targets: [{ d: "img#chart", section: 0, clicks: 4, rage: 1, dead: 2, hoverMs: 900 }],
  };
  await deployment({ get_engagement: answer(before) }, async (origin) => {
    const touch = await cli(["engagement", "plan", "--input", "touch"], origin);
    assert.equal(touch.code, 1, "printing everyone's reading as touch readers' would be a lie");
    assert.match(touch.stderr, /cannot yet tell readers apart by what they read with/);
    const all = await cli(["engagement", "plan"], origin);
    assert.equal(all.code, 0, all.stderr);
    assert.match(all.stdout, /\n  5 clicks or taps \(1 rage, 2 dead\) came from pages that could not yet tell the two apart\n/);
    assert.match(all.stdout, /\n  img#chart  in “Pricing”  4 clicks or taps, 1 rage, 2 dead\n/);
    assert.match(all.stdout, /\n  0 rage and dead clicks · 0 rage and dead taps,/, "none of them is called a click");
  });
  assert.equal(asToldApart(REPORT), REPORT, "a report that says its input is read as it came");
});

test("engagement --json is the deployment's answer as it came", async () => {
  await deployment({ get_engagement: answer(REPORT) }, async (origin) => {
    const r = await cli(["engagement", "plan", "--json"], origin);
    assert.equal(r.code, 0, r.stderr);
    assert.deepEqual(JSON.parse(r.stdout), REPORT);
  });
});
