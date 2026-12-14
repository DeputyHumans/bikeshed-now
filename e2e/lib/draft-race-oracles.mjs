// SPDX-License-Identifier: Apache-2.0
// Distinguish a preserved snapshot-CAS refusal from a successful publisher in the late-save race (SPEC §2, §6a).
import assert from "node:assert/strict";

export const DRAFT_SNAPSHOT_REFUSAL = "The draft changed while this request was running. Retry with the current draft.";

/**
 * Whether two texts or buffers are the same, said by their sizes. The late save is 4 MB, and a failing assert.equal
 * would write out a line by line difference of the two: the process took 600 GB and was killed before it said a word.
 */
function same(actual, expected, message) {
  const [a, b] = [actual, expected].map((v) => (v === null || v === undefined ? null : Buffer.from(v)));
  const at = a && b ? a.findIndex((byte, i) => byte !== b[i]) : -1;
  assert.ok(a !== null && b !== null && a.equals(b), `${message} (${a?.length ?? "no"} bytes, expected ${b?.length ?? "no"}; first difference at ${at < 0 ? "the end" : at})`);
}

/** Only a fully preserved winning save makes this exact refusal a safe non-witness. */
export function assertDraftRaceRefusal({ commit, late, beforeVersion, beforeBytes, record, versions, versionBytes, draftBytes, served, lateHtml }) {
  // A version names its bytes by its own prefix, or by the list of stored files it records (SPEC §4).
  const named = beforeVersion?.storagePrefix || (beforeVersion?.layout === "blobs" && Array.isArray(beforeVersion.hashes) && beforeVersion.hashes.length > 0);
  assert.ok(named && Buffer.isBuffer(beforeBytes) && beforeBytes.length > 0, "A12 race refusal: preservation starts from an actual published snapshot");
  assert.deepEqual({ status: commit.status, body: commit.json }, { status: 409, body: { error: DRAFT_SNAPSHOT_REFUSAL, draftChanged: true } }, "A12 race refusal: only the documented snapshot conflict permits another attempt");
  assert.equal(late.status, 200, "A12 race refusal: the competing late save succeeded");
  const saved = late.json?.draft;
  assert.ok(saved?.storagePrefix && saved.entry && saved.baseVersion === "v1" && Number.isSafeInteger(saved.bytes) && saved.liveEpoch, "A12 race refusal: the successful late response identifies its actual snapshot");
  assert.equal(record.currentVersion, "v1", "A12 race refusal: the refused publisher preserves the head");
  assert.deepEqual(versions, [{ id: "v1", data: beforeVersion }], "A12 race refusal: the refused publisher preserves exact version metadata and mints nothing");
  same(versionBytes, beforeBytes, "A12 race refusal: the refused publisher preserves exact published bytes");
  assert.deepEqual(Object.fromEntries(["baseVersion", "storagePrefix", "entry", "bytes"].map(key => [key, record.draft?.[key]])), Object.fromEntries(["baseVersion", "storagePrefix", "entry", "bytes"].map(key => [key, saved[key]])), "A12 race refusal: the late draft remains selected exactly");
  assert.equal(record.liveEpoch, saved.liveEpoch, "A12 race refusal: the late save keeps its session epoch");
  same(draftBytes, lateHtml, "A12 race refusal: the late draft's stored bytes survive exactly");
  assert.equal(served.status, 200, "A12 race refusal: the editor still receives the exact late draft");
  same(served.text, lateHtml, "A12 race refusal: the editor still receives the exact late draft");
}
