// SPDX-License-Identifier: Apache-2.0
// A withdrawn version takes how it was read with it, because its id is minted again (SPEC §4, ADR 0062).

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * `scripts/delete-version.mjs` is an operator's command with Admin credentials,
 * and nothing runs it against a fake. Versions mint as v{max(N)+1}, so a
 * withdrawn id comes back with the next commit: if its engagement stayed, the
 * new version would open with a stranger's readers. This holds the line that
 * prevents that, and the dry run that says so.
 */
const text = readFileSync(new URL("../scripts/delete-version.mjs", import.meta.url), "utf8");

test("delete-version deletes the withdrawn version's engagement, recursively", () => {
  assert.match(text, /await db\.recursiveDelete\(docRef\.collection\("engagement"\)\.doc\(doomed\)\)/);
});

test("its dry run says it will", () => {
  assert.match(text, /delete Firestore: docs\/\$\{docId\}\/engagement\/\$\{doomed\} \(recursive\)/);
});
