// SPDX-License-Identifier: Apache-2.0
// Review stacks: fixed logins with a known password, the landing story served by the stack, and the seed's staging (SPEC §12).

import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { REVIEW_PASSWORD_DEFAULT, castFixed, reviewPassword } from "../lib/accounts.mjs";
import { APP_ENV_ALLOWLIST, E2E_LANDING_MEDIA_PATH, LANDING_MEDIA_FILES, capabilitiesFor, normalizeStackOptions, parseAppEnvArgs } from "../lib/options.mjs";
import { OUT_DIR } from "../lib/paths.mjs";
import { REVIEW_SEED, authOobUrl, reviewTable, stageReviewSeed } from "../lib/review.mjs";
import { specFilePlan } from "../lib/specfile.mjs";
import { landingMediaFiles } from "../lib/stack.mjs";

const KEY = "VITE_LANDING_MEDIA_BASE_URL";

test("the review password: E2E_REVIEW_PASSWORD when set, the committed default otherwise, never short or spaced", () => {
  assert.equal(reviewPassword({}), REVIEW_PASSWORD_DEFAULT);
  assert.equal(reviewPassword({ E2E_REVIEW_PASSWORD: "Another-one-9" }), "Another-one-9");
  assert.throws(() => reviewPassword({ E2E_REVIEW_PASSWORD: "short" }), /at least 8/);
  assert.throws(() => reviewPassword({ E2E_REVIEW_PASSWORD: "has a space" }), /no spaces/);
  assert.ok(REVIEW_PASSWORD_DEFAULT.length >= 8);
});

test("castFixed refuses, before any request, a real deployment, an address outside example.com and a short password", async () => {
  const http = { postJson: () => assert.fail("no request may be made") };
  const local = { kind: "local", webApiKey: "k", authRestBase: "http://127.0.0.1:1" };
  await assert.rejects(castFixed({ ...local, kind: "prod" }, { role: "pat", email: "pat@example.com", password: REVIEW_PASSWORD_DEFAULT }, { http }), /local-only/);
  await assert.rejects(castFixed(local, { role: "pat", email: "pat@example.org", password: REVIEW_PASSWORD_DEFAULT }, { http }), /not an @example\.com address/);
  await assert.rejects(castFixed(local, { role: "pat", email: "pat@example.com", password: "short" }, { http }), /at least 8/);
  await assert.rejects(castFixed(local, { role: "pat", email: "pat@example.com", password: REVIEW_PASSWORD_DEFAULT }, { http, notifications: "no" }), /true or false/);
});

test("the landing story's build variable is only the stack's own path, and gives the landing-media capability", () => {
  assert.ok(APP_ENV_ALLOWLIST[KEY]);
  assert.deepEqual(parseAppEnvArgs([KEY]), { [KEY]: "" });
  assert.equal(normalizeStackOptions({ appEnv: { [KEY]: "" } }).appEnv[KEY], E2E_LANDING_MEDIA_PATH);
  assert.equal(normalizeStackOptions({ appEnv: { [KEY]: E2E_LANDING_MEDIA_PATH } }).appEnv[KEY], E2E_LANDING_MEDIA_PATH);
  for (const real of ["https://storage.googleapis.com/some-bucket/landing/1", "/elsewhere", "http://127.0.0.1:1/e2e-media"]) {
    assert.throws(() => normalizeStackOptions({ appEnv: { [KEY]: real } }), /only \/e2e-media/, real);
  }
  assert.ok(capabilitiesFor({ options: { appEnv: { [KEY]: E2E_LANDING_MEDIA_PATH } } }).has("landing-media"));
});

test("--landing-media: all three files the player loads, each non-empty, and the variable with them or neither", () => {
  const dir = mkdtempSync(join(tmpdir(), "landing-media-"));
  try {
    const env = { [KEY]: E2E_LANDING_MEDIA_PATH };
    assert.equal(landingMediaFiles(null, {}), null);
    assert.throws(() => landingMediaFiles(null, env), /needs --landing-media/);
    assert.throws(() => landingMediaFiles(dir, {}), /needs VITE_LANDING_MEDIA_BASE_URL/);
    assert.throws(() => landingMediaFiles(dir, env), /bikeshed-explainer\.mp4 is missing/);
    for (const f of LANDING_MEDIA_FILES) writeFileSync(join(dir, f), "x");
    writeFileSync(join(dir, "poster.webp"), "");
    assert.throws(() => landingMediaFiles(dir, env), /poster\.webp is not a non-empty file/);
    writeFileSync(join(dir, "poster.webp"), "RIFF");
    const media = landingMediaFiles(dir, env);
    assert.deepEqual(media.files.map((f) => f.name), LANDING_MEDIA_FILES);
    assert.ok(media.files.every((f) => f.bytes > 0 && /^[0-9a-f]{64}$/.test(f.sha256)));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the review seed is staged under the stack's directory with absolute lib imports, where --spec-file accepts it", () => {
  const stackDir = join(OUT_DIR, `selftest-review-${process.pid}`);
  mkdirSync(stackDir, { recursive: true });
  try {
    const copy = stageReviewSeed(stackDir);
    const text = readFileSync(copy, "utf8");
    assert.doesNotMatch(text, /from "\.\.\/\.\.\/lib\//);
    assert.match(text, /from "file:\/\/[^"]+\/e2e\/lib\/test\.mjs"/);
    assert.equal(readFileSync(REVIEW_SEED, "utf8").length > 0, true);
    assert.deepEqual(specFilePlan({ specFiles: [copy], attach: "2611291026-wi2p" }).files.length, 1);
  } finally {
    rmSync(stackDir, { recursive: true, force: true });
  }
});

test("the logins table names where to go, each account and password, where mail lands, and the links", () => {
  const review = {
    runId: "2611291026-wi2p",
    origin: "http://127.0.0.1:31855",
    mailpitUrl: "http://127.0.0.1:31860",
    authOobUrl: authOobUrl(31850, "demo-bikeshed"),
    accounts: [
      { role: "superadmin", label: "Superadmin", email: "superadmin@example.com", password: "Review-stack-1!" },
      { role: "pat", label: "Pat", email: "pat@example.com", password: "Review-stack-1!" },
    ],
    links: [{ label: "Pat's invoice", url: "http://127.0.0.1:31855/d/x" }],
  };
  const table = reviewTable(review, { expiresAt: "2026-11-30T02:26:37Z" });
  for (const want of ["http://127.0.0.1:31855/signup", "http://127.0.0.1:31860", "http://127.0.0.1:31850/emulator/v1/projects/demo-bikeshed/oobCodes", "superadmin@example.com", "pat@example.com", "Review-stack-1!", "Pat's invoice: http://127.0.0.1:31855/d/x", "2026-11-30T02:26:37Z"]) {
    assert.ok(table.includes(want), `the table lacks ${want}:\n${table}`);
  }
});
