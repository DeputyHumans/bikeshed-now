// SPDX-License-Identifier: Apache-2.0
// The ids of GitHub sync's records: a hash of their parts, so a slash in a branch or a path cannot break one (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");

/** Required when a test runs, so a missing module fails the tests that use it and not the whole file. */
const ids = () => require("../lib/lib/github/ids.js");

/** What Firestore takes as one document id: no slash, not `.` or `..`, not `__x__`, at most 1,500 bytes. */
const validDocId = (id) =>
  typeof id === "string" && id.length > 0 && !id.includes("/") && id !== "." && id !== ".." && !/^__.*__$/.test(id) && Buffer.byteLength(id) <= 1500;

test("a slashed branch and a nested path give valid document ids", () => {
  const { connectionId, pathId, kickId } = ids();
  const conn = connectionId(123, "release/1.0");
  for (const id of [conn, pathId(123, "release/1.0", "docs/handbook/onboarding"), kickId("ev1", conn)]) {
    assert.ok(validDocId(id), `not a document id: ${id}`);
    assert.match(id, /^[0-9a-f]{64}$/);
  }
});

test("each id is the SHA-256 of its parts, one to a line", () => {
  // Pinned by value, never by recomputing it here: every marker holds a connection id, so the encoding is stored.
  const { connectionId, pathId, kickId } = ids();
  assert.equal(connectionId(123, "main"), "ff6eed509c44aa1cc4b910e1742146cb476b7ee11df0a46bfbd72cdb639aff54");
  assert.equal(pathId(123, "main", "docs/handbook"), "ea9a6abe70e25492f05f9d7e43dff221c77b1087a76a323f4da89b3fe0860ee3");
  assert.equal(kickId("ev1", connectionId(123, "main")), "15d22f33c2d782b2b02443eb21600d1c1f74cb568a90f5c9826d0e0f8f24cf0c");
});

test("the ids are deterministic, whatever type the repository id arrives as, and distinct for distinct parts", () => {
  const { connectionId, pathId, kickId } = ids();
  assert.equal(connectionId(123, "main"), connectionId(123, "main"));
  assert.equal(connectionId(123, "main"), connectionId("123", "main"));
  assert.equal(pathId(123, "main", "docs"), pathId("123", "main", "docs"));
  assert.equal(kickId("ev1", "c"), kickId("ev1", "c"));
  const all = [
    connectionId(123, "main"),
    connectionId(124, "main"),
    connectionId(12, "3main"),
    connectionId(123, "release/1.0"),
    connectionId(123, "release"),
    pathId(123, "main", ""),
    pathId(123, "main", "docs"),
    pathId(123, "main", "docs/handbook"),
    // A slash-joined encoding would make these two one id.
    pathId(123, "a", "b/c"),
    pathId(123, "a/b", "c"),
    kickId("ev1", connectionId(123, "main")),
    kickId("ev2", connectionId(123, "main")),
    kickId("ev1", connectionId(124, "main")),
  ];
  assert.equal(new Set(all).size, all.length, "two different tuples share an id");
});
