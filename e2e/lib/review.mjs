// SPDX-License-Identifier: Apache-2.0
// A review stack: the seed `stack up --review` runs, and the logins table it leaves (SPEC §12).

/*
 * A review stack is a kept local stack seeded for a person to look around in:
 * fixed accounts at example.com addresses with one known password
 * (accounts.mjs reviewPassword), the built-in catalogue, and sample
 * documents. The seed is e2e/specs/review/seed.spec.mjs, a spec no suite
 * runs: `stack up --review` copies it under the stack's own directory (the
 * place a scratch spec may live, lib/specfile.mjs) and runs it attached.
 * It writes review.json beside stack.json; `stack logins <runId>` prints it.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { E2E_DIR } from "./paths.mjs";
import { absoluteLibImports } from "./specfile.mjs";

/** The committed seed, and the name of what it leaves in the stack's directory. */
export const REVIEW_SEED = join(E2E_DIR, "specs", "review", "seed.spec.mjs");
export const REVIEW_FILE = "review.json";

/** Copy the seed under the stack's directory with its lib imports made absolute; the copy's path. */
export function stageReviewSeed(stackDir) {
  const dir = join(stackDir, "review");
  mkdirSync(dir, { recursive: true });
  const copy = join(dir, "seed.spec.mjs");
  writeFileSync(copy, absoluteLibImports(readFileSync(REVIEW_SEED, "utf8")));
  return copy;
}

/** The review record a seed leaves, or null when the stack was never seeded. */
export function readReview(stackDir) {
  const file = join(stackDir, REVIEW_FILE);
  if (!existsSync(file)) return null;
  return JSON.parse(readFileSync(file, "utf8"));
}

/** Where password-reset and other Auth emulator mail waits: the emulator never sends it. */
export function authOobUrl(authPort, projectId) {
  return `http://127.0.0.1:${authPort}/emulator/v1/projects/${projectId}/oobCodes`;
}

/**
 * The logins table, for a person: where to go, who to be, where mail lands.
 * `review` is what the seed wrote; `lease` the stack's lease, if known.
 */
export function reviewTable(review, { expiresAt = null } = {}) {
  const lines = [];
  lines.push(`Review stack ${review.runId}`);
  lines.push(`  Open        ${review.origin}`);
  lines.push(`  Sign in     ${review.origin}/signup  (email and password)`);
  lines.push(`  Mail        ${review.mailpitUrl}  (sign-up codes, shares and every other message)`);
  lines.push(`  Reset mail  ${review.authOobUrl}  (the Auth emulator keeps these; it sends nothing)`);
  if (expiresAt) lines.push(`  Expires     ${expiresAt}`);
  lines.push("");
  const w = Math.max(...review.accounts.map((a) => a.email.length));
  for (const a of review.accounts) lines.push(`  ${a.label.padEnd(11)} ${a.email.padEnd(w)}  ${a.password}`);
  if (review.links?.length) {
    lines.push("");
    for (const l of review.links) lines.push(`  ${l.label}: ${l.url}`);
  }
  return lines.join("\n") + "\n";
}
