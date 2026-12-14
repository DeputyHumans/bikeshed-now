// SPDX-License-Identifier: Apache-2.0
// The composite indexes GitHub sync's queries need in production, read from the queries themselves (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { FieldPath } = require("firebase-admin/firestore");

const INDEXES = JSON.parse(readFileSync(join(__dirname, "..", "..", "firestore.indexes.json"), "utf8")).indexes;

/**
 * A database that answers every read with nothing and records each query a
 * collection is asked: its collection, its filters and its order. The
 * emulator and the unit fake answer any query without an index; production
 * refuses one that needs a composite index the project lacks.
 */
function recording() {
  const queries = [];
  const fieldOf = (f) => (f instanceof FieldPath ? (FieldPath.documentId().isEqual(f) ? "__name__" : f.toString()) : String(f));
  const query = (collection, filters = [], orders = []) => ({
    where: (f, op, v) => query(collection, [...filters, { field: fieldOf(f), op, value: v }], orders),
    orderBy: (f, dir = "asc") => query(collection, filters, [...orders, { field: fieldOf(f), dir }]),
    limit: () => query(collection, filters, orders),
    startAfter: () => query(collection, filters, orders),
    get: async () => {
      queries.push({ collection, filters, orders });
      return { docs: [], size: 0, empty: true };
    },
  });
  const doc = (path) => ({
    path,
    id: path.split("/").pop(),
    collection: (name) => collectionAt(`${path}/${name}`),
    get: async () => ({ exists: false, data: () => undefined }),
  });
  const collectionAt = (path) => ({ ...query(path.split("/").pop()), doc: (id) => doc(`${path}/${id}`) });
  const db = {
    collection: (name) => collectionAt(name),
    getAll: async (...refs) => refs.map(() => ({ exists: false, data: () => undefined })),
    runTransaction: async () => {
      throw new Error("recording: no transaction expected");
    },
  };
  return { db, queries };
}

/**
 * The composite index a query needs, as Firestore builds one: its equality
 * fields in any order, then its inequality field and its order, ascending
 * unless asked otherwise. The document's name, last, is implicit. Null when
 * a single-field index serves it.
 */
function needed(q) {
  const equal = q.filters.filter((f) => f.op === "==").map((f) => f.field).sort();
  const ranged = [...new Set([...q.filters.filter((f) => f.op !== "==").map((f) => f.field), ...q.orders.map((o) => o.field)])].filter((f) => f !== "__name__");
  if (equal.length + ranged.length < 2) return null;
  const dirOf = (field) => (q.orders.find((o) => o.field === field)?.dir === "desc" ? "DESCENDING" : "ASCENDING");
  return { collectionGroup: q.collection, equal, ranged: ranged.map((field) => ({ fieldPath: field, order: dirOf(field) })) };
}

/** Whether an index in firestore.indexes.json serves `need`. */
const served = (need) =>
  INDEXES.some((i) => {
    if (i.collectionGroup !== need.collectionGroup || i.queryScope !== "COLLECTION") return false;
    const fields = i.fields.filter((f) => f.fieldPath !== "__name__");
    if (fields.length !== need.equal.length + need.ranged.length) return false;
    const head = fields.slice(0, need.equal.length);
    const tail = fields.slice(need.equal.length);
    return JSON.stringify(head.map((f) => f.fieldPath).sort()) === JSON.stringify(need.equal) && head.every((f) => f.order === "ASCENDING") && JSON.stringify(tail.map((f) => ({ fieldPath: f.fieldPath, order: f.order }))) === JSON.stringify(need.ranged);
  });

test("the paused-folder read asks only for listing records, by root and by who listed them, and production has its index", async () => {
  const { holdPausedWithheld } = require("../lib/lib/github/send.js");
  const { db, queries } = recording();
  const p = { db, connId: "c1", holder: "h", run: "r", worked: false, deadline: Number.MAX_SAFE_INTEGER, now: () => 0, restarts: 0, hardStop: Number.MAX_SAFE_INTEGER, gatherStop: Number.MAX_SAFE_INTEGER };
  assert.equal(await holdPausedWithheld(p, { visibility: "public" }, [["hb", { path: "docs", state: "paused", reason: "by-owner" }]]), "done");
  assert.equal(queries.length, 1);
  const [q] = queries;
  assert.deepEqual(q.filters.map(({ field, op, value }) => [field, op, value]), [["root", "==", "hb"], ["by", ">", ""]], "the folder's records that name who listed them: a record at home there names nobody");
  const need = needed(q);
  assert.deepEqual(need, { collectionGroup: "items", equal: ["root"], ranged: [{ fieldPath: "by", order: "ASCENDING" }] });
  assert.ok(served(need), `firestore.indexes.json has no index for ${JSON.stringify(need)}`);
  assert.ok(
    INDEXES.some((i) => i.collectionGroup === "items" && i.queryScope === "COLLECTION" && JSON.stringify(i.fields) === JSON.stringify([{ fieldPath: "root", order: "ASCENDING" }, { fieldPath: "by", order: "ASCENDING" }])),
    "the index, as firestore.indexes.json states it",
  );
});
