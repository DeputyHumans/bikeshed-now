#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Publish the built-in catalogue: every design system, then every template, through publish.mjs (SPEC §9, §26).

/**
 * Designs go first, because a template wears its default design and its
 * binding names that design's current version. Each item is one run of
 * publish.mjs --from, so everything that script promises holds here: a
 * dry run needs no credentials, and an unchanged item is a no-op. A built-in
 * is listed for every account only once it is public, and that is its owner's
 * act, as the published guides' is (docs/operations/overview.md): the commands
 * to run are printed at the end.
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { spawnSync } from "node:child_process";
import { REPO_ROOT } from "./lib/firebase.mjs";

const USAGE = `publish-catalogue.mjs — publish every built-in design system and template

  node scripts/publish-catalogue.mjs --account <email> [--project <id>] [--bucket <name>] [--owner <email>] [--dry-run]

Every option is passed to scripts/publish.mjs for each item under
content/designs/ and then content/templates/.`;

const args = process.argv.slice(2);
if (args.includes("--help")) {
  console.log(USAGE);
  process.exit(0);
}

const folders = (root, depth) => {
  if (!existsSync(root)) return [];
  const out = [];
  for (const name of readdirSync(root).sort()) {
    const path = join(root, name);
    if (!statSync(path).isDirectory()) continue;
    if (depth > 1) out.push(...folders(path, depth - 1));
    else if (existsSync(join(path, "manifest.json"))) out.push(path);
  }
  return out;
};

const items = [...folders(join(REPO_ROOT, "content", "designs"), 1), ...folders(join(REPO_ROOT, "content", "templates"), 2)];
const failed = [];
for (const dir of items) {
  const run = spawnSync(process.execPath, [join(REPO_ROOT, "scripts", "publish.mjs"), "--from", dir, ...args], { stdio: "inherit" });
  if (run.status !== 0) failed.push(relative(REPO_ROOT, dir));
}
if (failed.length) {
  console.error(`\npublish-catalogue: ${failed.length} failed: ${failed.join(", ")}`);
  process.exit(1);
}

console.log("\nThen, as their owner, make each one public, so every account lists it under Built in:");
for (const dir of items) {
  const slug = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8")).slug;
  console.log(`  bikeshed visibility ${slug} public`);
}
