// SPDX-License-Identifier: Apache-2.0
// Counts the Firestore operations a fake database sees, and every key a write carries (SPEC §27).

const WRITES = ["set", "update", "create", "delete"];

/** Every key name in a written payload, at every depth; a dotted key is also its parts, so `a.b` cannot hide `a`. */
function keysOf(value, into = new Set()) {
  if (Array.isArray(value)) for (const v of value) keysOf(v, into);
  else if (value && typeof value === "object" && value.constructor === Object) {
    for (const [k, v] of Object.entries(value)) {
      into.add(k);
      for (const part of k.split(".")) into.add(part);
      keysOf(v, into);
    }
  }
  return into;
}

/**
 * Wrap a `fakeFirestore` db so that each read, write, transaction and batch
 * made through it is counted at the Firestore boundary: on documents,
 * collections and queries, inside transactions and batches, and by `getAll`.
 * Hand `db` to the code under test and to `withFakeAdmin`.
 *
 * A `get`, a query `get`, a count query and a `getAll` are one read each (a
 * `getAll` is one round trip however many documents it names). A transaction
 * is one however many times its callback is retried, and the reads and writes
 * inside it count when they are made. A batch counts at `commit`, its writes
 * as they are queued.
 *
 * `counts()` is `{ reads, writes, transactions, batches }`. `writtenKeys()`
 * lists every field name written. `writtenPaths()` lists the document paths
 * written. `log()` lists each operation, `"read docs/a"` or `"write set docs/a"`.
 * `reset()` forgets everything counted so far.
 */
function countOps(db) {
  let c, keys, paths, log;
  const reset = () => {
    c = { reads: 0, writes: 0, transactions: 0, batches: 0 };
    keys = new Set();
    paths = [];
    log = [];
  };
  reset();
  const read = (what) => { c.reads += 1; log.push(`read ${what}`); };
  const wrote = (op, path, data) => {
    c.writes += 1;
    paths.push(path);
    log.push(`write ${op} ${path}`);
    if (op === "set" || op === "update" || op === "create") keysOf(data, keys);
  };
  /** Methods named in `over` replace the target's; everything else, getters included, passes through. */
  const over = (target, handlers) => new Proxy(target, {
    get(t, prop) {
      if (Object.hasOwn(handlers, prop)) return handlers[prop];
      const v = Reflect.get(t, prop);
      return typeof v === "function" ? v.bind(t) : v;
    },
  });
  /** The writes a document ref, a transaction or a batch makes, each counted. */
  const writers = (target, pathOf) => Object.fromEntries(WRITES.map((op) => [op, (...a) => {
    const path = pathOf(a);
    wrote(op, path, a[1]);
    return target[op](...a);
  }]));

  /** A snapshot whose `ref` counts too, so `snap.ref.update()` cannot slip past. */
  const wrapSnap = (s) => over(s, { ref: wrapDoc(s.ref) });
  const wrapSnaps = (r) => (r.docs ? { ...r, docs: r.docs.map(wrapSnap) } : r);
  function wrapDoc(r) {
    return over(r, {
      get: async () => { read(r.path); return wrapSnap(await r.get()); },
      ...Object.fromEntries(WRITES.map((op) => [op, (...a) => { wrote(op, r.path, a[0]); return r[op](...a); }])),
      collection: (name) => wrapQuery(r.collection(name), true),
    });
  }
  function wrapQuery(q, isCollection = false) {
    const chain = (name) => (...a) => wrapQuery(q[name](...a));
    return over(q, {
      where: chain("where"), limit: chain("limit"), orderBy: chain("orderBy"), startAfter: chain("startAfter"),
      get: async () => { read(`${q.path ?? "query"}?`); return wrapSnaps(await q.get()); },
      count: () => over(q.count(), { get: () => { read(`${q.path ?? "query"}?count`); return q.count().get(); } }),
      ...(isCollection ? {
        doc: (id) => wrapDoc(q.doc(id)),
        add: (data) => { const ref = q.doc(); wrote("create", ref.path, data); return ref.create(data).then(() => ref); },
      } : {}),
    });
  }
  const wrapTx = (tx) => over(tx, {
    get: async (target) => { read(`${target.path ?? "query"}${target.set ? "" : "?"}`); const r = await tx.get(target); return r.ref ? wrapSnap(r) : wrapSnaps(r); },
    ...writers(tx, (a) => a[0].path),
  });

  return {
    db: over(db, {
      collection: (name) => wrapQuery(db.collection(name), true),
      doc: (path) => wrapDoc(db.doc(path)),
      getAll: async (...refs) => { read(`getAll ${refs.map((r) => r.path).join(",")}`); return (await db.getAll(...refs)).map(wrapSnap); },
      runTransaction: (fn, opts) => { c.transactions += 1; return db.runTransaction((tx) => fn(wrapTx(tx)), opts); },
      batch: () => {
        const b = db.batch();
        return over(b, { ...writers(b, (a) => a[0].path), commit: () => { c.batches += 1; return b.commit(); } });
      },
      recursiveDelete: (target) => { wrote("delete", target.path); return db.recursiveDelete(target); },
    }),
    counts: () => ({ ...c }),
    writtenKeys: () => [...keys].sort(),
    writtenPaths: () => [...paths],
    log: () => [...log],
    reset,
  };
}

module.exports = { countOps };
