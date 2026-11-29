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

import { readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { spawnSync } from "node:child_process";
import { REPO_ROOT, FieldValue, getDb, getProjectId, closeAdmin } from "./lib/firebase.mjs";
import { parse, splitList, fail } from "./lib/args.mjs";
import { ensurePlatformTree } from "./lib/platform-tree.mjs";
import { catalogueCategories } from "./lib/catalogue-tree.mjs";

const USAGE = `publish-catalogue.mjs — publish the built-in design systems and templates into their platform folders

  node scripts/publish-catalogue.mjs --account <email> --owner <email> [--superadmins <list>] [--project <id>] [--bucket <name>] [--public --origin <url> [--token-file <path>]] [--dry-run]

  --owner <email>        who owns the platform folders and the items made in them
  --public               then make the Built in folders and every item in them
                         public, through the deployment as a superadmin would
  --origin <url>         with --public: the deployment
  --token-file <path>    with --public: a maintainer's personal access token
                         (or BIKESHED_TOKEN); a dry run needs neither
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
  public: { type: "boolean", default: false },
  origin: { type: "string" },
  "token-file": { type: "string" },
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

/** content/<space>/ categories at any depth, each with its folder.json and items (lib/catalogue-tree.mjs). */
function categoriesOf(space) {
  return catalogueCategories(join(REPO_ROOT, "content"), space);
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
    ? { root: { id: "(Built in)", made: true }, folders: new Map(categories.map((c) => [c.key, { id: `(${c.key})`, made: true }])) }
    : await ensurePlatformTree(db, { kind, owner: values.owner, superadmins, categories: categories.map((c) => c.path), timestamp: FieldValue.serverTimestamp() });
  console.log(`\n${noun} ▸ Built in: ${tree.root.made ? (dry ? "would be made" : "made") : "found"} (${tree.root.id})`);
  made.push({ noun, id: tree.root.id });
  for (const category of categories) {
    const folder = tree.folders.get(category.key);
    console.log(`  ${category.key}: ${folder.made ? (dry ? "would be made" : "made") : "found"} (${folder.id})`);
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

// Every item's id, as publish.mjs files it: its manifest's slug.
const itemIds = spaces.flatMap(({ space }) => categoriesOf(space).flatMap((c) => c.items.map((dir) => JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8")).slug)));

if (!values.public) {
  console.log("\nThen, as their owner or a superadmin, open them to every account (SPEC §26), or run again with --public:");
  for (const { noun, id } of made) console.log(`  bikeshed visibility folder ${id} public      # ${noun} ▸ Built in`);
  console.log("and make each item public on its own, so anyone signed in can comment on it:");
  for (const id of itemIds) console.log(`  bikeshed visibility ${id} public`);
} else {
  // Through the deployment, as its owner or a superadmin would: the server fans a
  // folder's visibility out to everything in it, which no direct write here should copy.
  const targets = [...made.map(({ noun, id }) => ({ label: `${noun} ▸ Built in`, body: { folderId: id } })), ...itemIds.map((id) => ({ label: id, body: { docId: id } }))];
  if (dry) {
    console.log(`\nWith --public, would make public through the deployment: ${targets.length} (${made.length} Built in folders and ${itemIds.length} items).`);
  } else {
    const origin = (values.origin ?? "").replace(/\/+$/, "");
    if (!/^https?:\/\//.test(origin)) fail("--public needs --origin <url>, the deployment to make them public on");
    const token = values["token-file"] ? readFileSync(values["token-file"], "utf8").trim() : (process.env.BIKESHED_TOKEN ?? "").trim();
    if (!token) fail("--public needs a maintainer's token: BIKESHED_TOKEN, or --token-file <path>");
    const refused = [];
    for (const t of targets) {
      const res = await fetch(`${origin}/visibility`, {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify({ ...t.body, visibility: "public" }),
      });
      if (!res.ok) refused.push(`${t.label} (${res.status})`);
    }
    console.log(`\nMade public: ${targets.length - refused.length} of ${targets.length}.`);
    if (refused.length) {
      console.error(`publish-catalogue: not made public: ${refused.join(", ")}`);
      process.exit(1);
    }
  }
}
