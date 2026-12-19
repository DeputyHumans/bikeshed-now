// SPDX-License-Identifier: Apache-2.0
// An in-memory Firestore and Auth for driving real endpoints in tests (SPEC §12).

const { createHash, randomBytes } = require("node:crypto");
const admin = require("firebase-admin");
const { FieldValue: DefaultFieldValue } = require("firebase-admin/firestore");

/**
 * Enough of Firestore to run an endpoint end to end: document refs, dotted
 * updates, field sentinels (delete, server timestamp, increment, arrayUnion), chained
 * equality and range `where` with `limit` and `count`, batches, transactions
 * that read before they write, and `listCollections` with `recursiveDelete`.
 *
 * It is deliberately strict where Firestore is: a `create` over an existing
 * document fails, an `update` of a missing one fails, and a transaction that
 * reads after it has written throws, as the real one does. A fake looser than
 * the real thing is how a test passes while the bug is live.
 *
 * A transaction runs again when a document it read, or the result of a query
 * it ran, has changed by the time it commits. `trackQueries: false` drops the
 * second half, so a test can prove that two transactions are kept apart by the
 * documents they both read and write, whatever a store does for a query.
 */
function fakeFirestore(initial = {}, { FieldValue = DefaultFieldValue, trackQueries = true } = {}) {
  const store = new Map();
  for (const [path, data] of Object.entries(initial)) store.set(path, clone(data));
  const revisions = new Map();
  let autoId = 0;

  const isSentinel = (v, kind) => v instanceof FieldValue && v.isEqual(kind);
  /** `FieldValue.increment(n)`, which adds to whatever number is there, or to 0. */
  const isIncrement = (v) => v instanceof FieldValue && typeof v.operand === "number";
  /** `FieldValue.arrayUnion(...)`, which adds each element not already there, in order. */
  const isArrayUnion = (v) => v instanceof FieldValue && v.methodName === "FieldValue.arrayUnion" && Array.isArray(v.elements);
  const union = (had, add) => {
    const out = Array.isArray(had) ? [...had] : [];
    for (const e of add) if (!out.some((x) => JSON.stringify(x) === JSON.stringify(e))) out.push(e);
    return out;
  };
  const DELETE = FieldValue.delete();
  const STAMP = FieldValue.serverTimestamp();

  /** Resolve sentinels against what is there, writing `value` at a dotted path. */
  function put(target, dotted, value) {
    const parts = dotted.split(".");
    let node = target;
    for (const p of parts.slice(0, -1)) {
      if (node[p] == null || typeof node[p] !== "object") node[p] = {};
      node = node[p];
    }
    const last = parts[parts.length - 1];
    if (isSentinel(value, DELETE)) delete node[last];
    else if (isIncrement(value)) node[last] = (typeof node[last] === "number" ? node[last] : 0) + value.operand;
    else if (isArrayUnion(value)) node[last] = union(node[last], value.elements);
    else node[last] = resolve(value);
  }
  /**
   * The server's clock, strictly increasing: Firestore gives one document's
   * sequential commits increasing times, and a millisecond clock would tie a
   * burst of writes and order them by id instead.
   */
  let lastStamp = 0;
  function stamp() {
    const now = Date.now() * 1e6;
    lastStamp = Math.max(now, lastStamp + 1000);
    return new admin.firestore.Timestamp(Math.floor(lastStamp / 1e9), lastStamp % 1e9);
  }
  function resolve(value) {
    if (isSentinel(value, STAMP)) return stamp();
    if (isIncrement(value)) return value.operand;
    if (isArrayUnion(value)) return union([], value.elements);
    if (value instanceof FieldValue) throw new Error("fake: unsupported sentinel");
    if (Array.isArray(value)) return value.map(inArray);
    if (value && typeof value === "object" && value.constructor === Object) {
      const out = {};
      for (const [k, v] of Object.entries(value)) if (!isSentinel(v, DELETE)) out[k] = resolve(v);
      return out;
    }
    return value;
  }
  /** Firestore refuses every sentinel inside an array, however deep. */
  function inArray(value) {
    if (value instanceof FieldValue) throw new Error("fake: a FieldValue cannot be used inside an array");
    if (Array.isArray(value)) return value.map(inArray);
    if (value && typeof value === "object" && value.constructor === Object) {
      const out = {};
      for (const [k, v] of Object.entries(value)) out[k] = inArray(v);
      return out;
    }
    return value;
  }
  function merge(base, data) {
    const out = clone(base ?? {});
    for (const [k, v] of Object.entries(data)) {
      if (v && typeof v === "object" && v.constructor === Object && out[k] && typeof out[k] === "object") {
        out[k] = merge(out[k], v);
      } else put(out, k, v);
    }
    return out;
  }

  function apply(w) {
    const exists = store.has(w.path);
    if (w.precondition?.lastUpdateTime && (!exists || !w.precondition.lastUpdateTime.isEqual(new admin.firestore.Timestamp(0, revisions.get(w.path) ?? 0)))) {
      throw Object.assign(new Error(`fake: stale update time at ${w.path}`), { code: 9 });
    }
    switch (w.op) {
      case "create":
        if (exists) throw new Error(`fake: ${w.path} already exists`);
        store.set(w.path, resolve(w.data));
        break;
      case "set":
        store.set(w.path, w.opts?.merge ? merge(store.get(w.path), w.data) : resolve(w.data));
        break;
      case "update": {
        if (!exists) throw new Error(`fake: no document to update at ${w.path}`);
        const next = clone(store.get(w.path));
        for (const [k, v] of Object.entries(w.data)) put(next, k, v);
        store.set(w.path, next);
        break;
      }
      case "delete":
        store.delete(w.path);
        break;
    }
    revisions.set(w.path, (revisions.get(w.path) ?? 0) + 1);
  }

  /** Validate/apply the whole write set synchronously, restoring it on any refusal. */
  function commit(writes) {
    // `apply` puts a new document in an old one's place and never writes into one, so holding the old ones is enough.
    const before = new Map(store);
    const versions = new Map(revisions);
    try {
      for (const w of writes) apply(w);
    } catch (error) {
      store.clear();
      for (const [p, d] of before) store.set(p, d);
      revisions.clear();
      for (const [p, n] of versions) revisions.set(p, n);
      throw error;
    }
  }

  function snap(path, mask) {
    const all = store.get(path);
    const data = all === undefined || mask === undefined ? all : Object.fromEntries(mask.filter((f) => Object.hasOwn(all, f)).map((f) => [f, all[f]]));
    return {
      id: path.split("/").pop(),
      exists: data !== undefined,
      updateTime: data === undefined ? undefined : new admin.firestore.Timestamp(0, revisions.get(path) ?? 0),
      ref: ref(path),
      data: () => (data === undefined ? undefined : clone(data)),
      get: (field) => (data === undefined ? undefined : field.split(".").reduce((n, k) => n?.[k], data)),
    };
  }

  function ref(path) {
    return {
      id: path.split("/").pop(),
      path,
      get: async () => snap(path),
      set: async (data, opts) => apply({ op: "set", path, data, opts }),
      update: async (data, precondition) => apply({ op: "update", path, data, precondition }),
      create: async (data) => apply({ op: "create", path, data }),
      delete: async () => apply({ op: "delete", path }),
      collection: (name) => collection(`${path}/${name}`),
      /** Its subcollections that hold anything, as Firestore lists them: by name, once each. */
      listCollections: async () => {
        const names = new Set();
        for (const p of store.keys()) {
          if (!p.startsWith(`${path}/`)) continue;
          names.add(p.slice(path.length + 1).split("/")[0]);
        }
        return [...names].map((name) => collection(`${path}/${name}`));
      },
      /** The collection holding it, whose own `parent` is the document above, as Firestore's is. */
      get parent() {
        const parts = path.split("/");
        const above = parts.slice(0, -2).join("/");
        return { id: parts[parts.length - 2], path: parts.slice(0, -1).join("/"), parent: above ? ref(above) : null };
      },
    };
  }

  /** One field of a stored document, for a query to weigh: a snapshot of every document a query passes over is what made a crowded store slow. */
  const field = (p, f) => f.split(".").reduce((n, k) => n?.[k], store.get(p));

  function query(path, filters = [], max = Infinity, orders = [], after = null) {
    const depth = path.split("/").length + 1;
    /** Timestamps by their full precision, so two in one millisecond still order. */
    const key = (v) =>
      v instanceof admin.firestore.Timestamp ? v.seconds * 1e9 + v.nanoseconds : v && typeof v.toMillis === "function" ? v.toMillis() : v;
    /** A field, or the document's own id for `FieldPath.documentId()`, as Firestore orders by it. */
    const value = (p, field) => (field instanceof admin.firestore.FieldPath ? p.split("/").pop() : key(snap(p).get(field)));
    const compare = (a, b) => {
      for (const [field, dir] of orders) {
        const x = value(a, field);
        const y = value(b, field);
        if (x !== y) return (x < y ? -1 : 1) * (dir === "desc" ? -1 : 1);
      }
      return 0;
    };
    const matches = () => {
      let paths = [...store.keys()]
        .filter((p) => p.startsWith(`${path}/`) && p.split("/").length === depth)
        .filter((p) =>
          filters.every(([f, op, v]) => {
            const got = field(p, f);
            if (op === "array-contains") return Array.isArray(got) && got.includes(v);
            if (op === "==") return got === v;
            if (op === "in") return Array.isArray(v) && v.includes(got);
            // A range matches only a value of the same type, as Firestore's does:
            // a missing field, or a number against a timestamp, is no match.
            const sameType = v instanceof admin.firestore.Timestamp ? got instanceof admin.firestore.Timestamp : typeof got === typeof v;
            if (got === undefined || got === null || !sameType) return false;
            const [x, y] = [key(got), key(v)];
            return op === "<" ? x < y : op === "<=" ? x <= y : op === ">" ? x > y : x >= y;
          }),
        );
      if (orders.length) paths.sort(compare);
      if (after) {
        // Strictly after the given values, in the query's own order.
        paths = paths.filter((p) => {
          for (let i = 0; i < orders.length && i < after.length; i++) {
            const [field, dir] = orders[i];
            const x = value(p, field);
            const y = after[i] instanceof admin.firestore.Timestamp ? key(after[i]) : after[i];
            if (x !== y) return (x > y) === (dir !== "desc");
          }
          return false;
        });
      }
      return paths.slice(0, max).map((p) => snap(p));
    };
    const q = {
      where: (field, op, value) => {
        if (!["==", "in", "array-contains", "<", "<=", ">", ">="].includes(op)) {
          throw new Error(`fake: only ==, in, array-contains and ranges are supported, not ${op}`);
        }
        if (op === "in" && (!Array.isArray(value) || value.length === 0 || value.length > 30)) {
          throw new Error("fake: in takes 1 to 30 values, as Firestore does");
        }
        // Firestore indexes at most 1,500 bytes of a string, and a filter on a longer one can fail the whole query.
        const tooLong = (v) => typeof v === "string" && Buffer.byteLength(v, "utf8") > 1500;
        if ((op === "==" || op === "in") && (op === "in" ? value.some(tooLong) : tooLong(value))) {
          throw new Error("fake: a filter value over 1,500 bytes, which Firestore can't index");
        }
        return query(path, [...filters, [field, op, value]], max, orders, after);
      },
      limit: (n) => query(path, filters, n, orders, after),
      orderBy: (field, dir = "asc") => query(path, filters, max, [...orders, [field, dir]], after),
      startAfter: (...values) => query(path, filters, max, orders, values),
      count: () => ({ get: async () => ({ data: () => ({ count: matches().length }) }) }),
      // A projection: each document with only the fields named, as Firestore answers one.
      select: (...fields) => ({
        get: async () => {
          const docs = matches().map((d) => {
            const data = d.data() ?? {};
            return { ...d, data: () => Object.fromEntries(fields.filter((f) => f in data).map((f) => [f, data[f]])) };
          });
          return { docs, size: docs.length, empty: docs.length === 0 };
        },
      }),
      get: async () => {
        const docs = matches();
        return { docs, size: docs.length, empty: docs.length === 0 };
      },
      _matches: matches,
    };
    return q;
  }

  function collection(path) {
    return {
      ...query(path),
      id: path.split("/").pop(),
      path,
      doc: (id) => ref(`${path}/${id ?? `auto${++autoId}`}`),
      async add(data) {
        const document = ref(`${path}/auto${++autoId}`);
        await document.create(data);
        return document;
      },
    };
  }

  /** Queue writes on `target`, each method returning it so calls chain as Firestore's do. */
  function writer(target) {
    const writes = [];
    Object.assign(target, {
      create: (r, data) => (writes.push({ op: "create", path: r.path, data }), target),
      set: (r, data, opts) => (writes.push({ op: "set", path: r.path, data, opts }), target),
      update: (r, data) => (writes.push({ op: "update", path: r.path, data }), target),
      delete: (r) => (writes.push({ op: "delete", path: r.path }), target),
    });
    return writes;
  }

  const db = {
    collection,
    doc: (path) => ref(path),
    /** A document or a collection, and everything beneath it. */
    async recursiveDelete(target) {
      for (const p of [...store.keys()]) {
        if (p === target.path || p.startsWith(`${target.path}/`)) apply({ op: "delete", path: p });
      }
    },
    /** The last argument may be `{ fieldMask }`, top-level fields alone, as Firestore takes it. */
    getAll: async (...args) => {
      const mask = args.length > 0 && typeof args[args.length - 1].path !== "string" ? args.pop().fieldMask : undefined;
      return args.map((r) => snap(r.path, mask));
    },
    batch() {
      const batch = {};
      const writes = writer(batch);
      batch.commit = async () => commit(writes);
      return batch;
    },
    async runTransaction(fn, { maxAttempts = 5 } = {}) {
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        const tx = {};
        const writes = writer(tx);
        const reads = new Map();
        const queries = [];
        const version = (p) => revisions.get(p) ?? 0;
        // Include membership and revisions: an inserted/deleted matching row
        // conflicts too, including a query that was empty when read.
        const queryVersion = (q) => JSON.stringify(q._matches().map((s) => [s.ref.path, version(s.ref.path)]));
        Object.assign(tx, {
          async get(target) {
            if (writes.length > 0) throw new Error("fake: a transaction must read before it writes");
            if (target._matches) {
              const docs = target._matches();
              if (trackQueries) queries.push([target, queryVersion(target)]);
              return { docs, empty: docs.length === 0 };
            }
            if (!reads.has(target.path)) reads.set(target.path, version(target.path));
            return snap(target.path);
          },
        });
        const result = await fn(tx);
        if ([...reads].some(([p, v]) => version(p) !== v) || queries.some(([q, v]) => queryVersion(q) !== v)) continue;
        commit(writes);
        return result;
      }
      throw Object.assign(new Error("fake: transaction contention exhausted retries"), { code: 10 });
    },
  };
  return { db, store };
}

function clone(v) {
  if (v instanceof admin.firestore.Timestamp) return v;
  if (Array.isArray(v)) return v.map(clone);
  if (v && typeof v === "object") {
    const out = {};
    for (const [k, x] of Object.entries(v)) out[k] = clone(x);
    return out;
  }
  return v;
}

/**
 * Replace `admin.firestore()` and `admin.auth()` for the length of `fn`.
 *
 * `firebase-admin` sets `__esModule`, so compiled code reaches the module
 * object itself and a property defined here is what it calls.
 */
async function withFakeAdmin({ db, sessions = {}, idTokens = {}, users = {} }, fn) {
  const saved = ["firestore", "auth"].map((k) => [k, Object.getOwnPropertyDescriptor(admin, k)]);
  const firestore = Object.assign(() => db, admin.firestore);
  Object.defineProperty(admin, "firestore", { configurable: true, value: firestore });
  Object.defineProperty(admin, "auth", {
    configurable: true,
    value: () => ({
      verifySessionCookie: async (cookie) => {
        if (!sessions[cookie]) throw new Error("invalid session");
        return sessions[cookie];
      },
      verifyIdToken: async (token) => {
        if (!idTokens[token]) throw new Error("invalid id token");
        return idTokens[token];
      },
      createSessionCookie: async (token) => `cookie-for-${token}`,
      // A user record, as the gate re-check at refresh reads it. An Error in
      // the map is thrown, so a failing Auth backend can be staged.
      getUser: async (uid) => {
        const user = typeof users === "function" ? users(uid) : users[uid];
        if (user instanceof Error) throw user;
        if (!user) throw Object.assign(new Error("no user"), { code: "auth/user-not-found" });
        return user;
      },
      // The account-changing calls an address move makes (SPEC §14). They
      // edit the `users` map in place, so a test reads the result from it.
      // An Error in the map that carries an `email` is thrown for that
      // address, so a failing lookup can be staged too.
      getUserByEmail: async (email) => {
        const found = Object.values(users).find(
          (u) => u && String(u.email ?? "").toLowerCase() === String(email).toLowerCase(),
        );
        if (found instanceof Error) throw found;
        if (!found) throw Object.assign(new Error("no user"), { code: "auth/user-not-found" });
        return found;
      },
      updateUser: async (uid, patch) => {
        if (!users[uid]) throw Object.assign(new Error("no user"), { code: "auth/user-not-found" });
        users[uid] = { ...users[uid], ...patch };
        return users[uid];
      },
      deleteUser: async (uid) => {
        delete users[uid];
      },
      revokeRefreshTokens: async (uid) => {
        users[uid] = { ...users[uid], tokensValidAfterTime: new Date().toUTCString() };
      },
    }),
  });
  try {
    return await fn();
  } finally {
    for (const [k, d] of saved) if (d) Object.defineProperty(admin, k, d);
  }
}

/** A personal access token: the bearer string, and the record to seed for it. */
function fakeToken({ uid, email, channel }) {
  const tokenId = randomBytes(16).toString("hex");
  const secret = randomBytes(24).toString("base64url");
  return {
    bearer: `bsk_${tokenId}.${secret}`,
    path: `tokens/${tokenId}`,
    record: {
      tokenId,
      uid,
      email,
      name: "test",
      channel,
      hash: createHash("sha256").update(secret).digest("hex"),
      revokedAt: null,
    },
  };
}

/**
 * Call an onRequest function with a JSON body; resolve to what it sent.
 *
 * `rawBody` is the bytes as they arrived, which is what a handler that must
 * not trust the framework's own body parsing reads.
 */
async function invoke(handler, { method = "POST", body = {}, headers = {}, path = "/", query = {}, rawBody } = {}) {
  const req = {
    method,
    headers,
    body,
    rawBody,
    query,
    path,
    get: (h) => headers[h.toLowerCase()],
    header: (h) => headers[h.toLowerCase()],
  };
  return new Promise((resolveSent, reject) => {
    const res = {
      statusCode: 200,
      headers: {},
      setHeader(k, v) {
        this.headers[k.toLowerCase()] = v;
        return this;
      },
      set(k, v) {
        return this.setHeader(k, v);
      },
      getHeader(k) {
        return this.headers[k.toLowerCase()];
      },
      removeHeader(k) {
        delete this.headers[k.toLowerCase()];
        return this;
      },
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(b) {
        resolveSent({ status: this.statusCode, body: b, headers: this.headers });
        return this;
      },
      send(b) {
        resolveSent({ status: this.statusCode, body: b, headers: this.headers });
        return this;
      },
      end() {
        resolveSent({ status: this.statusCode, body: undefined, headers: this.headers });
        return this;
      },
      on() {
        return this;
      },
    };
    Promise.resolve(handler(req, res)).catch(reject);
  });
}

module.exports = { fakeFirestore, withFakeAdmin, fakeToken, invoke };
