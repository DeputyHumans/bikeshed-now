// SPDX-License-Identifier: Apache-2.0
// GitHub sync's short-lived records expire on their own: a TTL policy on `expireAt` for kicks and connect states (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

test("kicks and connect states have a TTL policy on expireAt, and the field is kept out of every index", () => {
  // The emulator ignores TTL, so nothing local would notice it gone: kicks
  // would pile up for good. The deploy's firestore:indexes step ships these.
  const { fieldOverrides } = JSON.parse(readFileSync(join(__dirname, "..", "..", "firestore.indexes.json"), "utf8"));
  for (const collectionGroup of ["githubKicks", "githubLinks"]) {
    const override = fieldOverrides.find((o) => o.collectionGroup === collectionGroup && o.fieldPath === "expireAt");
    assert.ok(override, `firestore.indexes.json has no expireAt override for ${collectionGroup}`);
    assert.equal(override.ttl, true, `${collectionGroup}.expireAt is not a TTL field`);
    // Nothing queries it, and an indexed timestamp that only grows writes to one hot range.
    assert.deepEqual(override.indexes, [], `${collectionGroup}.expireAt is indexed`);
  }
});
