// SPDX-License-Identifier: Apache-2.0
// The git blob SHA, pinned to what `git hash-object` says, and what counts as text (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { gitBlobSha, isUtf8Text, formatOf, isBlob, formatOfConnection } = require("../lib/lib/github/gitsha.js");

// Each vector is the bytes and the output of `git hash-object <file>` on a file holding exactly those bytes: `sha` in a repository
// made with git's default format, `sha256` in one made with `git init --object-format=sha256`.
// They are written out, never computed here, so this test cannot agree with a wrong implementation.
const VECTORS = [
  { name: "the empty file", bytes: [], sha: "e69de29bb2d1d6434b8b29ae775ad8c2e48c5391", sha256: "473a0f4c3be8a93681a267e3b1e9a7dcda1185436fe141f7749120a303721813" },
  { name: "ASCII text", bytes: [0x68, 0x65, 0x6c, 0x6c, 0x6f, 0x0a], sha: "ce013625030ba8dba906f756967f9e9ca394464a", sha256: "2cf8d83d9ee29543b34a87727421fdecb7e3f3a183d337639025de576db9ebb4" },
  // "héllo wörld ✓\n": 14 characters, 18 bytes.
  { name: "multi-byte UTF-8", bytes: [0x68, 0xc3, 0xa9, 0x6c, 0x6c, 0x6f, 0x20, 0x77, 0xc3, 0xb6, 0x72, 0x6c, 0x64, 0x20, 0xe2, 0x9c, 0x93, 0x0a], sha: "2b03fb79bec73ce6b02bf976ef7c9f9ff36ec1ff", sha256: "27f285ef90099dbb4ea7073ed86daa2574f0eb10014edcbf59b15ecc40e4c88c" },
  { name: "binary with NULs", bytes: [0x00, 0x01, 0x02, 0xff, 0x00, 0xfe], sha: "fa4b76aff4afc799de394af8d2c9a38a935b7341", sha256: "4dab870122a942d5c860ea96c33f35fd382c895d05072eaa6159e005aed99bc5" },
];

for (const v of VECTORS) {
  test(`gitBlobSha of ${v.name} is what git hash-object says`, () => {
    assert.equal(gitBlobSha(Uint8Array.from(v.bytes), "sha1"), v.sha);
    assert.equal(gitBlobSha(Uint8Array.from(v.bytes), "sha256"), v.sha256);
    assert.equal(isBlob(Uint8Array.from(v.bytes), v.sha), true);
    assert.equal(isBlob(Uint8Array.from(v.bytes), v.sha256), true);
  });
}

test("gitBlobSha takes a Buffer and a view into a larger buffer alike, counting bytes and not characters", () => {
  const whole = Buffer.from([9, 9, 0x68, 0x65, 0x6c, 0x6c, 0x6f, 0x0a, 9]);
  assert.equal(gitBlobSha(whole.subarray(2, 8), "sha1"), "ce013625030ba8dba906f756967f9e9ca394464a");
  assert.equal(gitBlobSha(Buffer.from("héllo wörld ✓\n", "utf8"), "sha1"), "2b03fb79bec73ce6b02bf976ef7c9f9ff36ec1ff");
});

test("a name's length says its format, and a blob is checked in the format its name is in", () => {
  assert.equal(formatOf("ce013625030ba8dba906f756967f9e9ca394464a"), "sha1");
  assert.equal(formatOf("2cf8d83d9ee29543b34a87727421fdecb7e3f3a183d337639025de576db9ebb4"), "sha256");
  for (const bad of ["", "ce01362", "CE013625030BA8DBA906F756967F9E9CA394464A", "g".repeat(40), "a".repeat(41), "a".repeat(63), null, 40]) assert.equal(formatOf(bad), null);
  const hello = Buffer.from("hello\n");
  // The other file's name, in either format, is not this file.
  assert.equal(isBlob(hello, "2b03fb79bec73ce6b02bf976ef7c9f9ff36ec1ff"), false);
  assert.equal(isBlob(hello, "27f285ef90099dbb4ea7073ed86daa2574f0eb10014edcbf59b15ecc40e4c88c"), false);
  assert.equal(isBlob(hello, "not a sha"), false);
});

test("a connection is SHA-1 unless its record says SHA-256", () => {
  assert.equal(formatOfConnection(undefined), "sha1");
  assert.equal(formatOfConnection({}), "sha1");
  assert.equal(formatOfConnection({ objectFormat: "sha1" }), "sha1");
  assert.equal(formatOfConnection({ objectFormat: "SHA256" }), "sha1");
  assert.equal(formatOfConnection({ objectFormat: "sha256" }), "sha256");
});

test("isUtf8Text: valid UTF-8 is text, invalid sequences are not, and a NUL byte is binary as git sees it", () => {
  assert.equal(isUtf8Text(new Uint8Array()), true);
  assert.equal(isUtf8Text(Buffer.from("héllo ✓\n")), true);
  assert.equal(isUtf8Text(Uint8Array.from([0x68, 0xff, 0x69])), false);
  assert.equal(isUtf8Text(Uint8Array.from([0xc3])), false);
  assert.equal(isUtf8Text(Uint8Array.from([0x61, 0x00, 0x62])), false);
  assert.equal(isUtf8Text(Uint8Array.from([0x00])), false);
});

test("isUtf8Text does not decode a view's neighbours", () => {
  const whole = Buffer.from([0xff, 0x61, 0x62, 0xff]);
  assert.equal(isUtf8Text(whole.subarray(1, 3)), true);
});

test("isUtf8Text: a byte order mark makes a file bytes, since a string would drop it and the SHA would never match", () => {
  assert.equal(isUtf8Text(Uint8Array.from([0xef, 0xbb, 0xbf, 0x68, 0x69])), false);
  assert.equal(isUtf8Text(Uint8Array.from([0xef, 0xbb, 0xbf])), false);
  // The same characters elsewhere in the file are ordinary text.
  assert.equal(isUtf8Text(Uint8Array.from([0x68, 0xef, 0xbb, 0xbf])), true);
  assert.equal(isUtf8Text(Uint8Array.from([0xef, 0xbb])), false);
});
