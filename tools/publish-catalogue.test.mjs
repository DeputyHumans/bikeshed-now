// SPDX-License-Identifier: Apache-2.0
// publish-catalogue.mjs --public: what it would open to every account, said by a dry run that needs no credentials (SPEC §26).

import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { catalogueCategories } from "../scripts/lib/catalogue-tree.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

test("a dry run with --public counts every Built in folder and every item it would open, and asks for no token", () => {
  const run = spawnSync(process.execPath, [join(ROOT, "scripts/publish-catalogue.mjs"), "--owner", "owner@example.com", "--project", "demo-bikeshed", "--dry-run", "--public"], {
    cwd: ROOT,
    encoding: "utf8",
    env: { ...process.env, BIKESHED_TOKEN: "" },
  });
  assert.equal(run.status, 0, run.stderr);
  const items = ["designs", "templates"].reduce((n, space) => n + catalogueCategories(join(ROOT, "content"), space).reduce((m, c) => m + c.items.length, 0), 0);
  assert.match(run.stdout, new RegExp(`With --public, would make public through the deployment: ${items + 2} \\(2 Built in folders and ${items} items\\)\\.`));
  assert.doesNotMatch(run.stdout, /bikeshed visibility/, "with --public it does the work instead of printing it");
});
