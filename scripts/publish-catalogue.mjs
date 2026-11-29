#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Publish the built-in catalogue into its platform folders: every design system, then every template, through publish.mjs (SPEC §9, §26).

/**
 * The catalogue lives in platform folders (ADR 0046): a "Built in" root at the
 * top of Templates and of Design systems, with a folder for each category,
 * named by content/<space>/<category>/folder.json. This finds or makes them,
 * private, then publishes each item into its category with publish.mjs, so
 * everything that script promises holds: a dry run needs no credentials and
 * writes nothing, and an unchanged item is a no-op.
 *
 * Designs go first, because a template wears its default design and its
 * binding names that design's current version.
 *
 * What the folders and items open to is their owner's act, or a superadmin's,
 * as any folder's is: the commands to run are printed at the end. Until then
 * nobody but the owner and the superadmins named with --superadmins sees them.
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { spawnSync } from "node:child_process";
import { REPO_ROOT, FieldValue, getDb, getProjectId, closeAdmin } from "./lib/firebase.mjs";
import { parse, splitList, fail } from "./lib/args.mjs";
import { ensurePlatformTree } from "./lib/platform-tree.mjs";

const USAGE = `publish-catalogue.mjs — publish the built-in design systems and templates into their platform folders

  node scripts/publish-catalogue.mjs --account <email> --owner <email> [--superadmins <list>] [--project <id>] [--bucket <name>] [--dry-run]

  --owner <email>        who owns the platform folders and the items made in them
  --superadmins <list>   comma-separated addresses made approvers of each Built
                         in root when it is made (BIKESHED_SUPERADMINS; pass it
                         here, never commit it). Later changes are made in the
                         Share dialog, as for any folder.

Every other option is passed to scripts/publish.mjs for each item under
content/designs/<category>/ and then content/templates/<category>/.`;

const { values } = parse({
  account: { type: "string" },
  owner: { type: "string" },
  superadmins: { type: "string" },
  project: { type: "string" },
  bucket: { type: "string" },
  "dry-run": { type: "boolean", default: false },
}, { usage: USAGE, allowPositionals: false });
const dry = values["dry-run"];
if (!values.owner) fail("--owner <email> is required: the platform folders are made in someone's name");
const passed = [
  ...(values.account ? ["--account", values.account] : []),
  ...(values.project ? ["--project", values.project] : []),
  ...(values.bucket ? ["--bucket", values.bucket] : []),
  "--owner", values.owner,
  ...(dry ? ["--dry-run"] : []),
];

/** content/<space>/<category>/ folders, each with folder.json and its items. */
function categoriesOf(space) {
  const root = join(REPO_ROOT, "content", space);
  if (!existsSync(root)) return [];
  return readdirSync(root).sort()
    .map((c) => join(root, c))
    .filter((dir) => statSync(dir).isDirectory() && existsSync(join(dir, "folder.json")))
    .map((dir) => ({
      name: JSON.parse(readFileSync(join(dir, "folder.json"), "utf8")).name,
      items: readdirSync(dir).sort().map((n) => join(dir, n)).filter((d) => existsSync(join(d, "manifest.json"))),
    }));
}

const spaces = [
  { space: "designs", kind: "design", noun: "Design systems" },
  { space: "templates", kind: "template", noun: "Templates" },
];
getProjectId(values.project);
const db = dry ? null : getDb(values.project);
const superadmins = values.superadmins ? splitList(values.superadmins) : [];
const failed = [];
const made = [];
for (const { space, kind, noun } of spaces) {
  const categories = categoriesOf(space);
  if (!categories.length) continue;
  const tree = dry
    ? { root: { id: "(Built in)", made: true }, folders: new Map(categories.map((c) => [c.name, { id: `(${c.name})`, made: true }])) }
    : await ensurePlatformTree(db, { kind, owner: values.owner, superadmins, categories: categories.map((c) => c.name), timestamp: FieldValue.serverTimestamp() });
  console.log(`\n${noun} ▸ Built in: ${tree.root.made ? (dry ? "would be made" : "made") : "found"} (${tree.root.id})`);
  made.push({ noun, id: tree.root.id });
  for (const category of categories) {
    const folder = tree.folders.get(category.name);
    console.log(`  ${category.name}: ${folder.made ? (dry ? "would be made" : "made") : "found"} (${folder.id})`);
    for (const dir of category.items) {
      const run = spawnSync(process.execPath, [join(REPO_ROOT, "scripts", "publish.mjs"), "--from", dir, "--folder", folder.id, ...passed], { stdio: "inherit" });
      if (run.status !== 0) failed.push(relative(REPO_ROOT, dir));
    }
  }
}
if (!dry) await closeAdmin();
if (failed.length) {
  console.error(`\npublish-catalogue: ${failed.length} failed: ${failed.join(", ")}`);
  process.exit(1);
}

console.log("\nThen, as their owner or a superadmin, open them to every account (SPEC §26):");
for (const { noun, id } of made) console.log(`  bikeshed visibility folder ${id} public      # ${noun} ▸ Built in`);
console.log("and make each item public on its own, so anyone signed in can comment on it:");
for (const { space } of spaces) {
  for (const category of categoriesOf(space)) {
    for (const dir of category.items) console.log(`  bikeshed visibility ${JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8")).slug} public`);
  }
}
