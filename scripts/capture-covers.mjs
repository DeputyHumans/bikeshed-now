#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Capture every built-in's missing or stale cover in a headless browser and upload it through /thumb (SPEC §6d, §26).

/**
 * A cover used to exist only once an editor's browser had opened the item's
 * folder, 24 a visit. This makes them all at once, after the catalogue is
 * published: it reads the catalogue (GET /template), and for each built-in
 * whose cover is missing or was made by an older capture it renders the
 * published page with the app's own capture code (app/src/capture/entry.ts)
 * and uploads the JPEG through POST /thumb, the request an editor's browser
 * sends. The server stays the only writer and checks what it always checks.
 *
 * It needs a maintainer's personal access token: a superadmin of the
 * deployment, who is an approver of every built-in. BIKESHED_TOKEN, or
 * --token-file. A dry run lists what would be captured and needs none, for
 * what the catalogue shows anybody. Running it again captures nothing.
 */

import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse, splitList, fail } from "./lib/args.mjs";
import { CAPTURE_PREFIX, browserChoices, checkOrigin, contentBaseOf, owedCovers, startCaptureOrigin, thumbRequest } from "./lib/covers.mjs";

const REPO_ROOT = fileURLToPath(new URL("..", import.meta.url));
const CAPTURE_DIR = join(REPO_ROOT, "app", "dist-capture");

const USAGE = `capture-covers.mjs — capture the built-ins' missing or stale covers and upload them

  node scripts/capture-covers.mjs --origin <url> [--token-file <path>] [--only <ids>] [--concurrency <n>] [--no-build] [--dry-run]

  --origin <url>        the deployment, https (or http on loopback, a local stack)
  --token-file <path>   a file holding a maintainer's personal access token;
                        otherwise BIKESHED_TOKEN. A dry run needs neither
  --only <ids>          comma-separated item ids, instead of every built-in
  --concurrency <n>     pages capturing at once (1 to 8, default 4)
  --no-build            use app/dist-capture as it is, without building it first
  --dry-run             list what would be captured; upload nothing

Chrome: BIKESHED_CHROME (an executable), else the Playwright browser cache,
else the system Chrome.`;

const { values } = parse({
  origin: { type: "string" },
  "token-file": { type: "string" },
  only: { type: "string" },
  concurrency: { type: "string", default: "4" },
  "no-build": { type: "boolean", default: false },
  "dry-run": { type: "boolean", default: false },
}, { usage: USAGE, allowPositionals: false });

if (!values.origin) fail("--origin <url> is required: the deployment whose built-ins need covers");
let origin;
try {
  origin = checkOrigin(values.origin);
} catch (err) {
  fail(err.message);
}
const concurrency = Number(values.concurrency);
if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 8) fail(`--concurrency is 1 to 8, not ${values.concurrency}`);
const dry = values["dry-run"];
const token = values["token-file"] ? readFileSync(values["token-file"], "utf8").trim() : (process.env.BIKESHED_TOKEN ?? "").trim() || null;
if (!dry && !token) fail("a maintainer's token is required to upload: BIKESHED_TOKEN, or --token-file <path>");
const only = values.only ? splitList(values.only) : null;
const auth = token ? { authorization: `Bearer ${token}` } : {};
const log = (m) => process.stderr.write(`capture-covers: ${m}\n`);

if (!values["no-build"]) {
  log("building the capture page (npm --prefix app run build:capture)");
  const b = spawnSync("npm", ["--prefix", join(REPO_ROOT, "app"), "run", "build:capture"], { stdio: ["ignore", "ignore", "inherit"] });
  if (b.status !== 0) fail(`the capture page did not build (exit ${b.status})`);
}

const listing = await fetch(`${origin}/template`, { headers: auth });
if (!listing.ok) fail(`GET ${origin}/template answered ${listing.status}${listing.status === 401 ? ": the token was not accepted" : ""}`);
const catalogue = await listing.json();
if (token && !catalogue.maintains) fail("the token's account keeps no platform folders: covers are uploaded by a superadmin, an approver of every built-in");

const { chromium } = await import("playwright-core");
const choices = browserChoices({ cached: chromium.executablePath() });
let browser = null;
for (const c of choices) {
  try {
    browser = await chromium.launch({ headless: true, ...(c.executablePath ? { executablePath: c.executablePath } : { channel: c.channel }) });
    log(`browser: ${c.via}`);
    break;
  } catch {
    /* try the next */
  }
}
if (!browser) fail("no browser could be started: set BIKESHED_CHROME to a Chrome or Chromium executable");

const server = await startCaptureOrigin({ origin, token, captureDir: CAPTURE_DIR });
const result = { origin, owed: 0, captured: 0, stored: 0, unchanged: 0, skipped: [], failed: [] };
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, colorScheme: "light" });
  const probe = await context.newPage();
  await probe.goto(`${server.url}${CAPTURE_PREFIX}capture.html`);
  await probe.waitForFunction(() => typeof window.bshdCapture === "function");
  const revision = await probe.evaluate(() => window.bshdThumbRevision);
  await probe.close();

  const owed = owedCovers(catalogue, revision, { only });
  result.owed = owed.length;
  log(`${owed.length} of ${catalogue.builtIn?.length ?? 0} built-ins owe a cover (capture revision ${revision})`);
  if (dry) {
    for (const i of owed) process.stdout.write(`would capture ${i.id} ${i.version}${i.thumb ? ` (stored: ${i.thumb.versionId} rev ${i.thumb.rev ?? 1})` : ""}\n`);
  } else {
    const queue = [...owed];
    const worker = async () => {
      const page = await context.newPage();
      await page.goto(`${server.url}${CAPTURE_PREFIX}capture.html`);
      await page.waitForFunction(() => typeof window.bshdCapture === "function");
      for (let item = queue.shift(); item; item = queue.shift()) {
        try {
          const base = contentBaseOf(item);
          const entry = await fetch(`${origin}${base}`, { headers: auth });
          if (!entry.ok) throw new Error(`GET ${base} answered ${entry.status}`);
          const html = await entry.text();
          // Trusted: a built-in runs its scripts for every reader, so one with scripts is left to an editor's browser.
          const shot = await page.evaluate(([h, b]) => window.bshdCapture(h, b, true), [html, base]);
          if (!shot.jpeg) {
            result.skipped.push({ id: item.id, reason: "nothing to capture: blank, or a trusted page with scripts" });
            continue;
          }
          result.captured += 1;
          const up = await fetch(thumbRequest(origin, item, shot.bytes, revision), { method: "POST", headers: { ...auth, "content-type": "application/octet-stream" }, body: Buffer.from(shot.jpeg, "base64") });
          const answer = await up.json().catch(() => ({}));
          if (!up.ok) throw new Error(`POST /thumb answered ${up.status}${answer.error ? `: ${answer.error}` : ""}`);
          if (answer.stored) result.stored += 1;
          else result.unchanged += 1;
          log(`${answer.stored ? "stored" : "already current"}: ${item.id} ${item.version}`);
        } catch (err) {
          result.failed.push({ id: item.id, error: String(err?.message ?? err) });
          log(`FAILED ${item.id}: ${err?.message ?? err}`);
        }
      }
      await page.close();
    };
    await Promise.all(Array.from({ length: Math.min(concurrency, owed.length) }, worker));
  }
} finally {
  await server.close();
  await browser.close();
}
process.stdout.write(JSON.stringify(result, null, 2) + "\n");
process.exit(result.failed.length ? 1 : 0);
