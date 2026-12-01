// SPDX-License-Identifier: Apache-2.0
// Changing a document's address, checking one, and reaching a document by any it has had (SPEC §4, ADR 0048).

const test = require("node:test");
const assert = require("node:assert/strict");
const admin = require("firebase-admin");
const { Readable } = require("node:stream");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { Timestamp } = require("firebase-admin/firestore");

process.env.BIKESHED_PUBLIC_ORIGIN = "https://bikeshed.example";
const { fakeFirestore, withFakeAdmin, invoke } = require("./fakes.js");
const presence = require("../lib/lib/presence.js");
const {
  ADDRESS_CHECKS_PER_DAY,
  MAX_ADDRESSES,
  changeAddress,
  retireAddress,
  resolveDoc,
} = require("../lib/lib/address.js");
const { claimDocument, placeNewDocument } = require("../lib/lib/publish.js");
const { resetShellCacheForTests } = require("../lib/lib/shell.js");
const { sitemapXml } = require("../lib/lib/sitemap.js");
const { toolByName } = require("../lib/mcp/tools.js");
const {
  docMarkdown,
  docShell,
  forkDoc,
  organize,
  session,
  setVisibility,
  sitemap,
  unlockDoc,
} = require("../lib/index.js");

const ROOT = join(__dirname, "..", "..");
const OWNER = { uid: "u-owner", email: "owner@example.com" };
const EDITOR = { uid: "u-editor", email: "editor@example.com" };
const STRANGER = { uid: "u-stranger", email: "stranger@example.com" };
const SESSIONS = Object.fromEntries(
  [OWNER, EDITOR, STRANGER].map((p) => [`s-${p.uid}`, { uid: p.uid, email: p.email, email_verified: true }]),
);
const KEY = "LinkKey0123456789abcdef";
const PAGE = "<!doctype html><html><head><title>Plan</title></head><body><h1>Plan</h1><p>Cut over in two weekends.</p></body></html>";
const grants = { viewers: [], suggesters: [], editors: [], approvers: [] };

let savedPresence;
test.beforeEach(() => {
  savedPresence = presence.syncPresenceAccess;
  presence.syncPresenceAccess = async () => {};
});
test.afterEach(() => {
  presence.syncPresenceAccess = savedPresence;
});

/** A stored document owned by `owner`, private unless `extra` says otherwise. */
function record(owner, extra = {}) {
  return {
    ownerUid: owner.uid,
    ownerEmail: owner.email,
    ...grants,
    members: [owner.email],
    suggesterMembers: [owner.email],
    editorMembers: [owner.email],
    approverMembers: [owner.email],
    visibility: "private",
    publicEdit: false,
    trusted: false,
    currentVersion: "v1",
    folderId: null,
    createdAt: Timestamp.fromMillis(1),
    ...extra,
  };
}

const V1 = { versionId: "v1", entry: "index.html", format: "html", files: ["index.html"] };

/**
 * `plan` is the owner's, with an editor; `theirs` is a stranger's with an old
 * address of its own; `gone` is a tombstone.
 */
function world(extra = {}) {
  return fakeFirestore({
    "docs/plan": record(OWNER, {
      docId: "plan",
      title: "Plan",
      editors: [EDITOR.email],
      members: [OWNER.email, EDITOR.email],
      suggesterMembers: [OWNER.email, EDITOR.email],
      editorMembers: [OWNER.email, EDITOR.email],
    }),
    "docs/plan/versions/v1": V1,
    "docs/theirs": record(STRANGER, { docId: "theirs", title: "Theirs", address: "their-new" }),
    "docs/theirs/versions/v1": V1,
    "addresses/their-old": { docId: "theirs", at: Timestamp.fromMillis(1), by: STRANGER.uid },
    "addresses/their-new": { docId: "theirs", at: Timestamp.fromMillis(2), by: STRANGER.uid },
    "docs/gone": { purgedAt: Timestamp.fromMillis(1) },
    ...extra,
  });
}

/**
 * Storage as far as an address's claim and a version's bytes: a create-only
 * save refused with 412 when the object is there, custom metadata kept and
 * read back, a listing, a copy, a download and a read stream.
 */
function fakeBucket(objects = {}) {
  const store = new Map(Object.entries(objects).map(([name, v]) => [name, typeof v === "string" ? { data: Buffer.from(v), metadata: null } : v]));
  const saves = [];
  const taken = (name, opts) => opts?.preconditionOpts?.ifGenerationMatch === 0 && store.has(name);
  const refuse = () => Object.assign(new Error("412 Precondition Failed"), { code: 412 });
  const file = (name) => ({
    name,
    metadata: { size: String(store.get(name)?.data.length ?? 0) },
    async save(data, opts = {}) {
      saves.push({ name, opts });
      if (taken(name, opts)) throw refuse();
      store.set(name, { data: Buffer.from(data), metadata: opts.metadata?.metadata ?? null });
    },
    async getMetadata() {
      if (!store.has(name)) throw Object.assign(new Error("No such object"), { code: 404 });
      return [{ size: String(store.get(name).data.length), metadata: store.get(name).metadata }];
    },
    async copy(dest, opts) {
      if (taken(dest, opts)) throw refuse();
      store.set(dest, { ...store.get(name) });
    },
    async download() {
      if (!store.has(name)) throw Object.assign(new Error("No such object"), { code: 404 });
      return [store.get(name).data];
    },
    createReadStream() {
      return Readable.from([store.get(name)?.data ?? Buffer.alloc(0)]);
    },
  });
  return {
    store,
    saves,
    file,
    async getFiles({ prefix }) {
      return [[...store.keys()].filter((n) => n.startsWith(prefix)).map(file)];
    },
    deleteFiles: async () => {},
  };
}

/** A claim, as an address change of `docId` writes it, or as a create writes one (no metadata). */
const claimOf = (docId) => ({ data: Buffer.alloc(0), metadata: docId ? { docId } : null });

const principal = (p) => ({ uid: p.uid, emailLower: p.email, channel: "web" });
const actor = (p) => ({ uid: p.uid, email: p.email, channel: "web" });

/** Change `id`'s address as `who`, as `POST /organize` does: found by whatever names it. */
async function move(w, bucket, who, named, to) {
  const found = await resolveDoc(w.db, named);
  assert.ok(found, `${named} names no document`);
  return changeAddress({ db: w.db, bucket, caller: principal(who), actor: actor(who), found, address: to });
}

async function retire(w, who, named, old) {
  const found = await resolveDoc(w.db, named);
  return retireAddress({ db: w.db, caller: principal(who), found, retire: old });
}

const events = (w, docId) =>
  [...w.store.entries()].filter(([p]) => p.startsWith(`docs/${docId}/events/`)).map(([, e]) => e);

// --- Changing it ---------------------------------------------------------------------

test("its owner moves a document to a free address: claimed, recorded, current, logged and reachable", async () => {
  const w = world();
  const bucket = fakeBucket();
  const state = await move(w, bucket, OWNER, "plan", "q3-plan");
  assert.deepEqual(state, { address: "q3-plan", aliases: [] });
  assert.equal(w.store.get("docs/plan").address, "q3-plan");
  assert.equal(w.store.get("docs/plan").docId, "plan", "the id never changes");
  const entry = w.store.get("addresses/q3-plan");
  assert.deepEqual([entry.docId, entry.by, entry.retired], ["plan", OWNER.uid, undefined]);
  // Held in Storage first, as a create holds its id, naming the document.
  const claim = bucket.saves.find((s) => s.name === "docs/q3-plan/claim");
  assert.deepEqual(claim.opts.preconditionOpts, { ifGenerationMatch: 0 });
  assert.deepEqual(claim.opts.metadata, { metadata: { docId: "plan" } });
  assert.equal(bucket.saves.indexOf(claim), 0, "the claim comes before anything else");
  // Reached by the new address, and still by its id.
  assert.equal((await resolveDoc(w.db, "q3-plan")).id, "plan");
  assert.equal((await resolveDoc(w.db, "plan")).id, "plan");
  // No record for the id itself: the id always reaches it first.
  assert.equal(w.store.has("addresses/plan"), false);
});

test("the move is logged as doc.addressed for the people who see sharing change, never as a folder move", async () => {
  const w = world();
  await move(w, fakeBucket(), OWNER, "plan", "q3-plan");
  const logged = events(w, "plan");
  assert.equal(logged.length, 1);
  assert.equal(logged[0].type, "doc.addressed");
  assert.notEqual(logged[0].type, "doc.moved");
  assert.equal(logged[0].audience, "editors");
  assert.deepEqual(logged[0].data, { from: "plan", to: "q3-plan" });
  assert.deepEqual([logged[0].actor.uid, logged[0].actor.channel], [OWNER.uid, "web"]);
});

test("only the owner changes an address: a reader who may not is told so, anyone else gets the absent id's answer", async () => {
  const w = world();
  const bucket = fakeBucket();
  const editor = await move(w, bucket, EDITOR, "plan", "q3-plan");
  assert.deepEqual([editor.ok, editor.status, editor.unreadable], [false, 403, undefined]);
  const stranger = await move(w, bucket, STRANGER, "plan", "q3-plan");
  assert.deepEqual([stranger.ok, stranger.status, stranger.unreadable], [false, 404, true]);
  // Nothing was held or written for either.
  assert.deepEqual(bucket.saves, []);
  assert.equal(w.store.has("addresses/q3-plan"), false);
  assert.equal(w.store.get("docs/plan").address, undefined);
  assert.deepEqual(events(w, "plan"), []);
});

test("a built-in keeps its catalogue address, and a frozen document keeps its own", async () => {
  const platform = {
    "folders/built-in": { folderId: "built-in", name: "Built in", platform: true, parentId: null, ancestors: [], ownerEmail: OWNER.email, members: [OWNER.email] },
  };
  const w = world({ ...platform, "docs/catalogued": record(OWNER, { docId: "catalogued", folderId: "built-in" }) });
  const builtIn = await move(w, fakeBucket(), OWNER, "catalogued", "my-catalogue");
  assert.deepEqual([builtIn.status, builtIn.error], [409, "a built-in keeps its catalogue address"]);

  const trashed = world({ "docs/plan": record(OWNER, { docId: "plan", trashed: { at: Timestamp.fromMillis(1), by: OWNER.uid, batch: "b1" } }) });
  const t = await move(trashed, fakeBucket(), OWNER, "plan", "q3-plan");
  assert.equal(t.status, 409);
  assert.deepEqual(t.detail, { trashed: true, error: t.error });
  const expired = world({ "docs/plan": record(OWNER, { docId: "plan", expiresAt: Timestamp.fromMillis(Date.now() - 1000) }) });
  const e = await move(expired, fakeBucket(), OWNER, "plan", "q3-plan");
  assert.deepEqual([e.status, e.detail.expired], [409, true]);
});

test("reserved names and malformed ones are refused before anything is held", async () => {
  const w = world();
  const bucket = fakeBucket();
  for (const name of ["docs", "docs-developers", "design-letterpress"]) {
    const r = await move(w, bucket, OWNER, "plan", name);
    assert.deepEqual([r.status, r.error], [400, "that address is reserved for the deployment's own pages"], name);
  }
  for (const name of ["Q3 Plan", "-plan", "plan-", "pl--an", "a".repeat(61), "", 7, null]) {
    const r = await move(w, bucket, OWNER, "plan", name);
    assert.equal(r.status, 400, String(name));
    assert.match(r.error, /lowercase letters, digits and hyphens/);
  }
  assert.deepEqual(bucket.saves, []);
});

test("a name somebody holds is a 409, with nothing changed: a docId, an address, a tombstone, a claim", async () => {
  const w = world();
  const bucket = fakeBucket({
    "docs/claimed-by-theirs/claim": claimOf("theirs"),
    "docs/being-created/claim": claimOf(null),
  });
  for (const name of ["theirs", "their-old", "their-new", "gone", "claimed-by-theirs", "being-created"]) {
    const r = await move(w, bucket, OWNER, "plan", name);
    assert.deepEqual([r.status, r.error], [409, "taken"], name);
  }
  assert.equal(w.store.get("docs/plan").address, undefined);
  assert.equal(w.store.get("addresses/their-old").docId, "theirs");
  assert.ok(![...w.store.keys()].some((p) => p.startsWith("addresses/") && w.store.get(p).docId === "plan"));
  assert.deepEqual(events(w, "plan"), []);
  // Only the two claim-only names got as far as Storage: the rest were refused on the records.
  assert.deepEqual(bucket.saves.map((s) => s.name), ["docs/claimed-by-theirs/claim", "docs/being-created/claim"]);
});

test("its own claim, left by an attempt that stopped before its transaction, is a retry, not a taken name", async () => {
  const w = world();
  const bucket = fakeBucket({ "docs/q3-plan/claim": claimOf("plan") });
  const state = await move(w, bucket, OWNER, "plan", "q3-plan");
  assert.equal(state.address, "q3-plan");
  assert.equal(w.store.get("addresses/q3-plan").docId, "plan");
});

test("moving back to an old address, and to the id itself, keeps every address reaching it", async () => {
  const w = world();
  const bucket = fakeBucket();
  await move(w, bucket, OWNER, "plan", "first");
  assert.deepEqual(await move(w, bucket, OWNER, "first", "second"), { address: "second", aliases: [{ address: "first", retired: false }] });
  // Named by the address it is leaving, it moves back to it.
  assert.deepEqual(await move(w, bucket, OWNER, "first", "first"), { address: "first", aliases: [{ address: "second", retired: false }] });
  // Back among its own holds nothing new: the claim it wrote the first time is read back as its own.
  const firstClaims = bucket.saves.filter((s) => s.name === "docs/first/claim");
  assert.equal(firstClaims.length, 2);
  assert.equal(bucket.store.get("docs/first/claim").metadata.docId, "plan");
  const home = await move(w, bucket, OWNER, "plan", "plan");
  assert.deepEqual(home, { address: "plan", aliases: [{ address: "first", retired: false }, { address: "second", retired: false }] });
  assert.equal("address" in w.store.get("docs/plan"), false, "back at its id, the field goes");
  assert.equal(w.store.has("addresses/plan"), false);
  for (const name of ["plan", "first", "second"]) assert.equal((await resolveDoc(w.db, name)).id, "plan", name);
  assert.deepEqual(events(w, "plan").map((e) => e.data), [
    { from: "plan", to: "first" },
    { from: "first", to: "second" },
    { from: "second", to: "first" },
    { from: "first", to: "plan" },
  ]);
});

test("asking for the address it already has changes nothing and logs nothing", async () => {
  const w = world();
  const bucket = fakeBucket();
  await move(w, bucket, OWNER, "plan", "q3-plan");
  const saves = bucket.saves.length;
  const again = await move(w, bucket, OWNER, "q3-plan", "q3-plan");
  assert.deepEqual(again, { address: "q3-plan", aliases: [] });
  assert.equal(bucket.saves.length, saves, "no second claim");
  assert.equal(events(w, "plan").length, 1, "no second event");
  // Its id, when it has none other, is the same case.
  const fresh = world();
  assert.deepEqual(await move(fresh, fakeBucket(), OWNER, "plan", "plan"), { address: "plan", aliases: [] });
  assert.deepEqual(events(fresh, "plan"), []);
});

test(`a document holds at most ${MAX_ADDRESSES} addresses besides its id; moving among its own stays free`, async () => {
  const held = Object.fromEntries(
    Array.from({ length: MAX_ADDRESSES }, (_, i) => [`addresses/old-${i}`, { docId: "plan", at: Timestamp.fromMillis(10 + i), by: OWNER.uid }]),
  );
  const w = world(held);
  const bucket = fakeBucket();
  const full = await move(w, bucket, OWNER, "plan", "one-more");
  assert.equal(full.status, 400);
  assert.match(full.error, /10 addresses besides its id/);
  assert.deepEqual(bucket.saves, [], "refused before the claim, so the name is not held for nothing");
  const own = await move(w, bucket, OWNER, "plan", "old-3");
  assert.equal(own.address, "old-3");
  assert.equal(own.aliases.length, MAX_ADDRESSES - 1);
  // One fewer, and the next new one fits.
  const roomy = world(Object.fromEntries(Object.entries(held).slice(1)));
  assert.equal((await move(roomy, fakeBucket(), OWNER, "plan", "one-more")).address, "one-more");
});

test("a retired address stays the document's and reaches nothing; the current one and the id cannot be retired", async () => {
  const w = world();
  const bucket = fakeBucket();
  await move(w, bucket, OWNER, "plan", "acme-layoffs-draft");
  await move(w, bucket, OWNER, "plan", "q3-plan");
  const retired = await retire(w, OWNER, "q3-plan", "acme-layoffs-draft");
  assert.deepEqual(retired, { address: "q3-plan", aliases: [{ address: "acme-layoffs-draft", retired: true }] });
  assert.equal(await resolveDoc(w.db, "acme-layoffs-draft"), null, "it answers like an absent id");
  assert.equal((await resolveDoc(w.db, "q3-plan")).id, "plan");
  // Still the document's: nobody else can take it.
  assert.deepEqual([(await move(w, bucket, STRANGER, "theirs", "acme-layoffs-draft")).status], [409]);
  // Retiring it again changes nothing.
  assert.deepEqual(await retire(w, OWNER, "plan", "acme-layoffs-draft"), retired);
  assert.equal((await retire(w, OWNER, "plan", "q3-plan")).status, 400, "the current address");
  assert.equal((await retire(w, OWNER, "plan", "plan")).status, 400, "the id");
  assert.equal((await retire(w, OWNER, "plan", "their-old")).status, 400, "somebody else's");
  assert.equal((await retire(w, EDITOR, "plan", "acme-layoffs-draft")).status, 403);
  assert.equal((await retire(w, STRANGER, "plan", "acme-layoffs-draft")).unreadable, true);
  // Moving back to it makes it reach the document again.
  await move(w, bucket, OWNER, "plan", "acme-layoffs-draft");
  assert.equal((await resolveDoc(w.db, "acme-layoffs-draft")).id, "plan");
  assert.equal(w.store.get("addresses/acme-layoffs-draft").retired, undefined);
});

test("a public document's mirror names its current address, and every reader is told it", async () => {
  const w = world({ "docs/plan": record(OWNER, { docId: "plan", title: "Plan", visibility: "public" }), "docs/plan/versions/v1": V1 });
  await move(w, fakeBucket(), OWNER, "plan", "q3-plan");
  assert.equal(w.store.get("public/plan").address, "q3-plan");
  assert.equal(w.store.get("public/plan").docId, "plan");
  assert.equal(w.store.has("public/q3-plan"), false, "the mirror is keyed by the id, as everything is");
  await move(w, fakeBucket(), OWNER, "plan", "plan");
  assert.equal(w.store.get("public/plan").address, "plan");
});

// --- Reaching it -----------------------------------------------------------------------

/** Run an endpoint as `who`, with `bucket` as Storage and no Realtime Database. */
async function call(w, bucket, handler, who, opts) {
  const before = ["storage", "database"].map((k) => [k, Object.getOwnPropertyDescriptor(admin, k)]);
  const env = process.env.BIKESHED_BUCKET;
  process.env.BIKESHED_BUCKET = "test-bucket";
  Object.defineProperty(admin, "storage", { configurable: true, value: () => ({ bucket: () => bucket }) });
  Object.defineProperty(admin, "database", { configurable: true, value: () => { throw new Error("no RTDB"); } });
  try {
    const headers = { ...(who ? { cookie: `__session=s-${who.uid}` } : {}), ...(opts.headers ?? {}) };
    return await withFakeAdmin({ db: w.db, sessions: SESSIONS }, () => invoke(handler, { ...opts, headers }));
  } finally {
    for (const [k, d] of before) if (d) Object.defineProperty(admin, k, d);
    if (env === undefined) delete process.env.BIKESHED_BUCKET;
    else process.env.BIKESHED_BUCKET = env;
  }
}
const post = (w, bucket, handler, who, body, path = "/") => call(w, bucket, handler, who, { method: "POST", body, path });

/** `plan` at `q3-plan`, having been at `old-plan`, and `stale` retired. */
function moved(extra = {}, planExtra = {}) {
  return world({
    "docs/plan": record(OWNER, {
      docId: "plan", title: "Plan", address: "q3-plan",
      members: [OWNER.email, EDITOR.email], editors: [EDITOR.email], editorMembers: [OWNER.email, EDITOR.email],
      ...planExtra,
    }),
    "docs/plan/versions/v1": V1,
    "addresses/old-plan": { docId: "plan", at: Timestamp.fromMillis(1), by: OWNER.uid },
    "addresses/q3-plan": { docId: "plan", at: Timestamp.fromMillis(2), by: OWNER.uid },
    "addresses/stale": { docId: "plan", at: Timestamp.fromMillis(3), by: OWNER.uid, retired: Timestamp.fromMillis(4) },
    ...extra,
  });
}

test("the leak the review found: making a document private by an old address deletes its public mirror", async () => {
  const w = moved({}, { visibility: "public" });
  await post(w, fakeBucket(), setVisibility, OWNER, { docId: "plan", visibility: "public" });
  assert.ok(w.store.has("public/plan"), "the mirror exists to begin with");
  const r = await post(w, fakeBucket(), setVisibility, OWNER, { docId: "old-plan", visibility: "private" });
  assert.equal(r.status, 200);
  assert.equal(w.store.get("docs/plan").visibility, "private");
  assert.equal(w.store.has("public/plan"), false, "the world-readable mirror must go");
  assert.equal(w.store.has("public/old-plan"), false);
});

test("/unlock tells a member who came by an address which document it is, and nothing else", async () => {
  const w = moved();
  const absent = await post(w, fakeBucket(), unlockDoc, OWNER, { docId: "no-such-doc" });
  for (const name of ["q3-plan", "old-plan"]) {
    const r = await post(w, fakeBucket(), unlockDoc, OWNER, { docId: name });
    assert.equal(r.status, 200, name);
    assert.deepEqual(r.body, { docId: "plan", address: "q3-plan" }, name);
    assert.equal(r.headers["cache-control"], "private, no-store");
    // An editor member is a member too.
    assert.deepEqual((await post(w, fakeBucket(), unlockDoc, EDITOR, { docId: name })).body, { docId: "plan", address: "q3-plan" });
  }
  // By its id, the member reads the record directly: the same 404 as an absent id.
  const byId = await post(w, fakeBucket(), unlockDoc, OWNER, { docId: "plan" });
  assert.deepEqual([byId.status, byId.body], [absent.status, absent.body]);
  assert.equal(byId.status, 404);
  // Anyone else, by any address, and anyone at a retired one: the absent id's answer.
  for (const [who, name] of [[STRANGER, "q3-plan"], [STRANGER, "old-plan"], [null, "q3-plan"], [OWNER, "stale"], [STRANGER, "stale"]]) {
    const r = await post(w, fakeBucket(), unlockDoc, who, { docId: name });
    assert.deepEqual([r.status, r.body, r.headers["cache-control"]], [404, undefined, "private, no-store"], `${who?.uid} ${name}`);
  }
});

test("/unlock answers a public document by any address with its id and current address", async () => {
  const w = moved({}, { visibility: "public" });
  for (const name of ["plan", "q3-plan", "old-plan"]) {
    const r = await post(w, fakeBucket(), unlockDoc, null, { docId: name });
    assert.equal(r.status, 200, name);
    assert.deepEqual([r.body.docId, r.body.address, r.body.title], ["plan", "q3-plan", "Plan"], name);
  }
  assert.equal((await post(w, fakeBucket(), unlockDoc, null, { docId: "stale" })).status, 404, "retired");
});

test("/unlock opens an unlisted document by an old address with its key, and grants under its id", async () => {
  const w = moved({}, { visibility: "unlisted", linkToken: KEY });
  const keyed = await post(w, fakeBucket(), unlockDoc, STRANGER, { docId: "old-plan", k: KEY });
  assert.equal(keyed.status, 200);
  assert.deepEqual([keyed.body.docId, keyed.body.address], ["plan", "q3-plan"]);
  assert.equal(w.store.get(`docs/plan/linkGrants/${STRANGER.uid}`).token, KEY, "the grant is the document's");
  assert.equal(w.store.has(`docs/old-plan/linkGrants/${STRANGER.uid}`), false);
  // Granted now, the same account needs no key, at either address.
  assert.equal((await post(w, fakeBucket(), unlockDoc, STRANGER, { docId: "q3-plan" })).status, 200);
  // Without the key: the absent id's 404.
  const absent = await post(w, fakeBucket(), unlockDoc, null, { docId: "no-such-doc" });
  const bare = await post(w, fakeBucket(), unlockDoc, null, { docId: "old-plan" });
  assert.deepEqual([bare.status, bare.body], [absent.status, absent.body]);
});

// --- POST /address and POST /organize ----------------------------------------------------

const check = (w, bucket, who, body) => post(w, bucket, session, who, body, "/address");

test("/address says what an address is to its owner, with a free one close by", async () => {
  const w = moved({ "addresses/their-old": { docId: "theirs", at: Timestamp.fromMillis(1), by: STRANGER.uid } });
  const bucket = fakeBucket({ "docs/claimed/claim": claimOf("theirs") });
  const ask = async (candidate, id) => (await check(w, bucket, OWNER, { candidate, ...(id ? { id } : {}) })).body;
  assert.deepEqual(await ask("fresh-name"), { status: "available" });
  for (const name of ["theirs", "their-old", "gone", "claimed"]) {
    const answer = await ask(name);
    assert.equal(answer.status, "taken", name);
    assert.match(answer.suggestion, new RegExp(`^${name}-[a-z0-9]{6}$`), name);
  }
  assert.deepEqual((await ask("docs")).status, "reserved");
  const invalid = await ask("Q3 Review");
  assert.deepEqual(invalid, { status: "invalid", suggestion: "q3-review" });
  // One of the document's own, with whether it is retired; and its id.
  assert.deepEqual(await ask("old-plan", "plan"), { status: "yours", retired: false });
  assert.deepEqual(await ask("stale", "plan"), { status: "yours", retired: true });
  assert.deepEqual(await ask("q3-plan", "q3-plan"), { status: "yours", retired: false });
  assert.deepEqual(await ask("plan", "plan"), { status: "yours", retired: false });
  // Without the document, its own addresses are as taken as anybody's.
  assert.equal((await ask("old-plan")).status, "taken");
  // `{ id }` alone: the document's addresses, to its owner.
  assert.deepEqual((await check(w, bucket, OWNER, { id: "old-plan" })).body, {
    address: "q3-plan",
    aliases: [{ address: "old-plan", retired: false }, { address: "stale", retired: true }],
  });
});

test("/address answers only the owner about a document, and nobody signed out, never cached", async () => {
  const w = moved();
  const bucket = fakeBucket();
  const editor = await check(w, bucket, EDITOR, { id: "plan", candidate: "x-plan" });
  assert.equal(editor.status, 403);
  const stranger = await check(w, bucket, STRANGER, { id: "q3-plan", candidate: "x-plan" });
  const absent = await check(w, bucket, STRANGER, { id: "no-such-doc", candidate: "x-plan" });
  assert.deepEqual([stranger.status, stranger.body], [404, undefined]);
  assert.deepEqual([absent.status, absent.body], [404, undefined]);
  const anonymous = await check(w, bucket, null, { candidate: "x-plan" });
  assert.equal(anonymous.status, 401);
  assert.equal((await check(w, bucket, OWNER, {})).status, 400);
  for (const r of [editor, stranger, absent, anonymous]) assert.equal(r.headers["cache-control"], "private, no-store");
  // And the refusals spent nothing.
  assert.equal(w.store.get(`users/${EDITOR.uid}`)?.addressChecks, undefined);
});

test(`/address counts each check against a budget of ${ADDRESS_CHECKS_PER_DAY} a day, kept on the account`, async () => {
  const today = new Date().toISOString().slice(0, 10);
  const w = moved({ [`users/${OWNER.uid}`]: { uid: OWNER.uid, email: OWNER.email, addressChecks: { day: today, n: ADDRESS_CHECKS_PER_DAY - 1 } } });
  const bucket = fakeBucket();
  assert.equal((await check(w, bucket, OWNER, { candidate: "fresh-name" })).status, 200);
  assert.deepEqual(w.store.get(`users/${OWNER.uid}`).addressChecks, { day: today, n: ADDRESS_CHECKS_PER_DAY });
  const spent = await check(w, bucket, OWNER, { candidate: "fresh-name" });
  assert.equal(spent.status, 429);
  assert.match(spent.body.error, /300 addresses today/);
  assert.equal(spent.headers["cache-control"], "private, no-store");
  // A document's own addresses are not a check, and stay answered.
  assert.equal((await check(w, bucket, OWNER, { id: "plan" })).status, 200);
  // Another account has its own budget; yesterday's count is gone today.
  assert.equal((await check(w, bucket, EDITOR, { candidate: "fresh-name" })).status, 200);
  const later = moved({ [`users/${OWNER.uid}`]: { addressChecks: { day: "2000-01-01", n: ADDRESS_CHECKS_PER_DAY } } });
  assert.equal((await check(later, bucket, OWNER, { candidate: "fresh-name" })).status, 200);
  assert.deepEqual(later.store.get(`users/${OWNER.uid}`).addressChecks, { day: today, n: 1 });
});

test("a move and a fork that name an address spend from the same budget, so a refusal teaches nothing for free", async () => {
  const today = new Date().toISOString().slice(0, 10);
  const spentFor = (who) => ({ [`users/${who.uid}`]: { uid: who.uid, email: who.email, addressChecks: { day: today, n: ADDRESS_CHECKS_PER_DAY } } });
  // A move: refused before anything is held, read or changed.
  const w = world(spentFor(OWNER));
  const bucket = fakeBucket();
  const refused = await move(w, bucket, OWNER, "plan", "someone-elses-plan");
  assert.equal(refused.status, 429);
  assert.match(refused.error, /300 addresses today/);
  assert.deepEqual(bucket.saves, [], "no claim was written");
  assert.equal(w.store.get("docs/plan").address, undefined);
  // Its own id is no check: moving back to it is never refused for the budget.
  const back = moved(spentFor(OWNER));
  assert.deepEqual((await move(back, fakeBucket(), OWNER, "plan", "plan")).address, "plan");
  // One under the limit, a move spends one, found free or taken alike.
  const once = world({ [`users/${OWNER.uid}`]: { uid: OWNER.uid, email: OWNER.email, addressChecks: { day: today, n: 0 } } });
  await move(once, fakeBucket(), OWNER, "plan", "q3-plan");
  assert.deepEqual(once.store.get(`users/${OWNER.uid}`).addressChecks, { day: today, n: 1 });
  // A fork born at a named address: refused, and nothing made.
  const f = world({ ...spentFor(EDITOR), "docs/plan": record(OWNER, { docId: "plan", title: "Plan", visibility: "public" }), "docs/plan/versions/v1": V1 });
  const fb = fakeBucket({ "docs/plan/v1/index.html": PAGE });
  const forked = await post(f, fb, forkDoc, EDITOR, { op: "create", docId: "plan", title: "Plan (fork)", address: "my-plan" });
  assert.equal(forked.status, 429);
  assert.equal(f.store.has("docs/my-plan"), false);
  // Without an address a fork asks nothing of the budget.
  assert.equal((await post(f, fb, forkDoc, EDITOR, { op: "create", docId: "plan", title: "Plan (fork)" })).status, 200);
});

test("POST /organize changes an address for its owner and answers every refusal as the contract says", async () => {
  const w = world({ "docs/frozen": record(OWNER, { docId: "frozen", trashed: { at: Timestamp.fromMillis(1), by: OWNER.uid, batch: "b" } }) });
  const bucket = fakeBucket();
  const org = (who, body) => post(w, bucket, organize, who, body);
  const ok = await org(OWNER, { op: "address", id: "plan", address: "q3-plan" });
  assert.deepEqual([ok.status, ok.body], [200, { address: "q3-plan", aliases: [] }]);
  assert.equal(ok.headers["cache-control"], "private, no-store");
  assert.deepEqual((await org(OWNER, { op: "address", id: "q3-plan", address: "theirs" })).body, { error: "taken" });
  assert.equal((await org(OWNER, { op: "address", id: "q3-plan", address: "theirs" })).status, 409);
  assert.equal((await org(OWNER, { op: "address", id: "plan", address: "Not One" })).status, 400);
  assert.equal((await org(OWNER, { op: "address", id: "plan", address: "docs" })).status, 400);
  const editor = await org(EDITOR, { op: "address", id: "plan", address: "mine" });
  assert.deepEqual([editor.status, editor.body.error], [403, "only its owner can change a document's address"]);
  const stranger = await org(STRANGER, { op: "address", id: "q3-plan", address: "mine" });
  const absent = await org(STRANGER, { op: "address", id: "no-such-doc", address: "mine" });
  assert.deepEqual([stranger.status, stranger.body], [404, undefined]);
  assert.deepEqual([absent.status, absent.body], [404, undefined]);
  const frozen = await org(OWNER, { op: "address", id: "frozen", address: "thawed" });
  assert.deepEqual([frozen.status, frozen.body.trashed], [409, true]);
  assert.match(frozen.body.error, /Trash/);
  // Retiring, and the requests that are malformed.
  await org(OWNER, { op: "address", id: "plan", address: "q4-plan" });
  const retired = await org(OWNER, { op: "address", id: "q4-plan", retire: "q3-plan" });
  assert.deepEqual(retired.body, { address: "q4-plan", aliases: [{ address: "q3-plan", retired: true }] });
  assert.equal((await org(OWNER, { op: "address", id: "plan", retire: "q4-plan" })).status, 400, "the current one");
  assert.equal((await org(OWNER, { op: "address", id: "plan", address: "x-plan", retire: "q3-plan" })).status, 400);
  assert.equal((await org(OWNER, { op: "address", id: "plan" })).status, 400);
  assert.equal((await org(OWNER, { op: "address", kind: "folder", id: "plan", address: "x" })).status, 400);
  assert.equal((await org(null, { op: "address", id: "plan", address: "x" })).status, 401);
});

// --- Create against address change, at the one arbiter ---------------------------------

test("a create and an address change racing for one name: whichever claims first has it, the other never does", async () => {
  // The move claims first and has not committed: no record and no registry
  // entry says so yet, only the claim. The create is refused by Storage and
  // takes a suffixed id; the move completes.
  {
    const w = world();
    const bucket = fakeBucket({ "docs/launch/claim": claimOf("plan") });
    const created = await placeNewDocument(w.db, "launch", async (id) => { await claimDocument(id, bucket); });
    assert.match(created.docId, /^launch-[a-z0-9]{6}$/);
    assert.equal((await move(w, bucket, OWNER, "plan", "launch")).address, "launch");
  }
  // The create claims first and has not written its record: the move is refused, and changes nothing.
  {
    const w = world();
    const bucket = fakeBucket();
    await claimDocument("launch", bucket);
    const refused = await move(w, bucket, OWNER, "plan", "launch");
    assert.deepEqual([refused.status, refused.error], [409, "taken"]);
    assert.equal(w.store.get("docs/plan").address, undefined);
    assert.equal(w.store.has("addresses/launch"), false);
  }
  // Both at once, many times: exactly one of them ends up named "launch".
  for (let i = 0; i < 25; i++) {
    const w = world();
    const bucket = fakeBucket();
    const [created, changed] = await Promise.all([
      placeNewDocument(w.db, "launch", async (id) => { await claimDocument(id, bucket); }),
      move(w, bucket, OWNER, "plan", "launch"),
    ]);
    const createdIt = created.docId === "launch";
    const movedIt = changed.address === "launch";
    assert.equal(createdIt !== movedIt, true, `run ${i}: created ${created.docId}, moved ${JSON.stringify(changed)}`);
  }
});

test("two documents moving to one name at once: one has it, the other is told it is taken", async () => {
  for (let i = 0; i < 25; i++) {
    const w = world();
    const bucket = fakeBucket();
    const [a, b] = await Promise.all([move(w, bucket, OWNER, "plan", "launch"), move(w, bucket, STRANGER, "theirs", "launch")]);
    const won = [a, b].filter((r) => r.address === "launch");
    const lost = [a, b].filter((r) => r.status === 409);
    assert.deepEqual([won.length, lost.length], [1, 1], `run ${i}`);
    assert.equal(w.store.get("addresses/launch").docId, won[0] === a ? "plan" : "theirs");
  }
});

test("a new document's id is never a name another document is reached at", async () => {
  const w = moved();
  const { docId } = await placeNewDocument(w.db, "old-plan", async () => {});
  assert.match(docId, /^old-plan-[a-z0-9]{6}$/);
  const current = await placeNewDocument(w.db, "q3-plan", async () => {});
  assert.notEqual(current.docId, "q3-plan");
});

// --- POST /fork with an address ----------------------------------------------------------

test("a fork is born at the address asked for, or not at all", async () => {
  const w = world({ "docs/plan": record(OWNER, { docId: "plan", title: "Plan", visibility: "public" }), "docs/plan/versions/v1": V1 });
  const bucket = fakeBucket({ "docs/plan/v1/index.html": PAGE, "docs/claimed/claim": claimOf("theirs") });
  const fork = (body) => post(w, bucket, forkDoc, EDITOR, { op: "create", docId: "plan", ...body });
  const made = await fork({ title: "Plan (fork)", address: "my-plan" });
  assert.equal(made.status, 200);
  assert.deepEqual([made.body.docId, made.body.title], ["my-plan", "Plan (fork)"]);
  assert.equal(w.store.get("docs/my-plan").ownerEmail, EDITOR.email);
  assert.equal(w.store.get("docs/my-plan").address, undefined, "born at its id, which is the address");
  assert.ok(bucket.saves.some((s) => s.name === "docs/my-plan/claim"));
  const docsBefore = [...w.store.keys()].filter((p) => /^docs\/[^/]+$/.test(p)).length;
  for (const address of ["theirs", "their-old", "gone", "claimed", "my-plan"]) {
    const taken = await fork({ address });
    assert.deepEqual([taken.status, taken.body], [409, { error: "taken" }], address);
  }
  assert.equal([...w.store.keys()].filter((p) => /^docs\/[^/]+$/.test(p)).length, docsBefore, "nothing was made");
  assert.equal([...w.store.keys()].filter((p) => p.startsWith("forks/")).length, 1);
  assert.equal((await fork({ address: "Bad Name" })).status, 400);
  assert.equal((await fork({ address: "docs-developers" })).status, 400);
  // Without one, it is named from its title as any new document is.
  assert.equal((await fork({ title: "Second fork" })).body.docId, "second-fork");
});

// --- What strangers and crawlers are told -----------------------------------------------

const TEMPLATE = readFileSync(join(ROOT, "app", "index.html"), "utf8").replace(
  "</head>",
  '<script type="module" src="/assets/index-test.js"></script></head>',
);

async function shell(w, path, query = {}) {
  const saved = globalThis.fetch;
  resetShellCacheForTests();
  globalThis.fetch = async () => new Response(TEMPLATE, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
  try {
    return await call(w, fakeBucket({ "docs/plan/v1/index.html": PAGE }), docShell, null, { method: "GET", path, query });
  } finally {
    globalThis.fetch = saved;
    resetShellCacheForTests();
  }
}

test("a page anybody may read names its current address as og:url and canonical, and gives the app its id", async () => {
  const w = moved({}, { visibility: "public" });
  for (const path of ["/d/plan", "/d/q3-plan", "/d/old-plan"]) {
    const page = await shell(w, path);
    assert.equal(page.status, 200, path);
    assert.ok(page.body.includes('<meta property="og:url" content="https://bikeshed.example/d/q3-plan" />'), path);
    assert.ok(page.body.includes('<link rel="canonical" href="https://bikeshed.example/d/q3-plan" />'), path);
    assert.ok(page.body.includes('<link rel="alternate" type="text/markdown" href="https://bikeshed.example/d/q3-plan.md" />'), path);
    assert.ok(page.body.includes('<meta name="bikeshed:doc-id" content="plan" />'), path);
    assert.match(page.headers["cache-control"], /^public, max-age=\d+$/);
  }
  // A pinned version keeps its place under the current address.
  assert.ok((await shell(w, "/d/old-plan/v1")).body.includes('<link rel="canonical" href="https://bikeshed.example/d/q3-plan/v1" />'));
});

test("a page a key opened keeps the address it was asked at, and asks no crawler to cite it", async () => {
  const w = moved({}, { visibility: "unlisted", linkToken: KEY });
  const page = await shell(w, "/d/old-plan", { k: KEY });
  assert.equal(page.status, 200);
  assert.ok(page.body.includes(`<meta property="og:url" content="https://bikeshed.example/d/old-plan?k=${KEY}" />`));
  assert.ok(!page.body.includes('rel="canonical"'));
  assert.ok(!page.body.includes("q3-plan"), "the current address is not the keyed page's to say");
  assert.ok(page.body.includes('<meta name="bikeshed:doc-id" content="plan" />'));
});

test("a private document and an absent one are the same bytes at every address, and so is a retired one", async () => {
  const priv = moved();
  const absent = await shell(priv, "/d/no-such-doc");
  assert.equal(absent.body, TEMPLATE);
  for (const path of ["/d/plan", "/d/q3-plan", "/d/old-plan", "/d/stale"]) {
    const page = await shell(priv, path);
    assert.deepEqual([page.status, page.body, page.headers], [absent.status, absent.body, absent.headers], path);
  }
  const pub = moved({}, { visibility: "public" });
  const retired = await shell(pub, "/d/stale");
  assert.deepEqual([retired.body, retired.headers], [absent.body, absent.headers], "a retired address answers like an absent id");
});

async function markdown(w, path, { who = null, query = {} } = {}) {
  return call(w, fakeBucket({ "docs/plan/v1/index.html": PAGE }), docMarkdown, who, { method: "GET", path, query });
}

test("a reading's canonical is the current address for a reader with no account or key, and the asked one otherwise", async () => {
  const pub = moved({}, { visibility: "public" });
  for (const path of ["/d/plan.md", "/d/old-plan.md"]) {
    const r = await markdown(pub, path);
    assert.equal(r.status, 200, path);
    assert.match(r.headers.link, /^<https:\/\/bikeshed\.example\/d\/q3-plan>; rel="canonical"/, path);
    assert.match(r.body, /https:\/\/bikeshed\.example\/d\/q3-plan\b/);
  }
  const unl = moved({}, { visibility: "unlisted", linkToken: KEY });
  const keyed = await markdown(unl, "/d/old-plan.md", { query: { k: KEY } });
  assert.match(keyed.headers.link, new RegExp(`^<https://bikeshed\\.example/d/old-plan\\?k=${KEY}>; rel="canonical"`));
  // A member reads a private document by an old address: it keeps the address asked at.
  const priv = moved();
  const member = await markdown(priv, "/d/old-plan.md", { who: OWNER });
  assert.equal(member.status, 200);
  assert.match(member.headers.link, /^<https:\/\/bikeshed\.example\/d\/old-plan>; rel="canonical"/);
  // Private to a stranger, retired and absent: one 404.
  for (const path of ["/d/old-plan.md", "/d/stale.md", "/d/no-such-doc.md"]) {
    const r = await markdown(priv, path);
    assert.deepEqual([r.status, r.body, r.headers.link], [404, undefined, undefined], path);
  }
});

const EMBED_TEMPLATE = readFileSync(join(ROOT, "app", "embed.html"), "utf8").replace(
  '<script type="module" src="/src/embed/main.ts"></script>',
  '<script type="module" crossorigin src="/assets/embed-test.js"></script>',
);

async function embed(w, path, query = {}) {
  const saved = globalThis.fetch;
  resetShellCacheForTests();
  globalThis.fetch = async () => new Response(EMBED_TEMPLATE, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
  try {
    return await call(w, fakeBucket(), docShell, null, { method: "GET", path, query });
  } finally {
    globalThis.fetch = saved;
    resetShellCacheForTests();
  }
}

test("an embed's link names the current address when anybody may read it, and the asked one when a key opened it", async () => {
  const pub = moved({}, { visibility: "public" });
  const page = await embed(pub, "/embed/old-plan");
  assert.equal(page.status, 200);
  assert.ok(page.body.includes('href="/d/q3-plan"'), "Open in Bikeshed names the current address");
  assert.ok(page.body.includes('src="/content/plan/v1/index.html"'), "the frame keeps the id");
  const unl = moved({}, { visibility: "unlisted", linkToken: KEY });
  const keyed = await embed(unl, "/embed/old-plan", { k: KEY });
  assert.equal(keyed.status, 200);
  assert.ok(keyed.body.includes(`href="/d/old-plan?k=${KEY}"`));
  assert.ok(!keyed.body.includes("q3-plan"));
});

test("the sitemap lists a document at its current address only", async () => {
  assert.equal(
    sitemapXml("https://b.example", [{ id: "plan", address: "q3-plan", lastmod: "" }, { id: "other", lastmod: "" }]).match(/<loc>[^<]*\/d\/[^<]*<\/loc>/g).join(""),
    "<loc>https://b.example/d/q3-plan</loc><loc>https://b.example/d/other</loc>",
  );
  const w = moved({}, { visibility: "public" });
  await post(w, fakeBucket(), setVisibility, OWNER, { docId: "plan", visibility: "public" });
  const r = await call(w, fakeBucket(), sitemap, null, { method: "GET", path: "/sitemap.xml" });
  assert.equal(r.status, 200);
  assert.ok(r.body.includes("<loc>https://bikeshed.example/d/q3-plan</loc>"));
  assert.ok(!r.body.includes("/d/old-plan") && !r.body.includes("/d/plan<"), "neither an old address nor the id");
});

// --- Agents ------------------------------------------------------------------------------

function mcpCtx(w, who) {
  return {
    db: w.db,
    caller: { uid: who.uid, emailLower: who.email, channel: "mcp", tokenId: "t1" },
    actor: { uid: who.uid, email: who.email, channel: "mcp", tokenId: "t1" },
  };
}

async function withStorage(bucket, fn) {
  const saved = Object.getOwnPropertyDescriptor(admin, "storage");
  const env = process.env.BIKESHED_BUCKET;
  process.env.BIKESHED_BUCKET = "test-bucket";
  Object.defineProperty(admin, "storage", { configurable: true, value: () => ({ bucket: () => bucket }) });
  try {
    return await fn();
  } finally {
    if (saved) Object.defineProperty(admin, "storage", saved);
    if (env === undefined) delete process.env.BIKESHED_BUCKET;
    else process.env.BIKESHED_BUCKET = env;
  }
}

test("rename_document changes the title, the address or both, and is named by any address", async () => {
  const tool = toolByName("rename_document");
  assert.deepEqual(tool.inputSchema.required, ["id"]);
  assert.match(tool.description, /id never changes/);
  assert.doesNotMatch(tool.description, /never changes,? *\n?.*\/d\/<id>/, "no promise that the address never moves");
  const w = moved();
  const bucket = fakeBucket();
  const both = await withStorage(bucket, () => tool.run(mcpCtx(w, OWNER), { id: "old-plan", title: "Q4 plan", address: "q4-plan" }));
  assert.deepEqual(both, {
    id: "plan",
    title: "Q4 plan",
    aliases: [{ address: "old-plan", retired: false }, { address: "q3-plan", retired: false }, { address: "stale", retired: true }],
    address: "q4-plan",
    url: "https://bikeshed.example/d/q4-plan",
  });
  assert.equal(w.store.get("docs/plan").title, "Q4 plan");
  const titleOnly = await withStorage(bucket, () => tool.run(mcpCtx(w, EDITOR), { id: "q4-plan", title: "Q4 plan, second pass" }));
  assert.deepEqual([titleOnly.id, titleOnly.address, titleOnly.url], ["plan", "q4-plan", "https://bikeshed.example/d/q4-plan"]);
});

test("rename_document changes nothing when either half is refused", async () => {
  const tool = toolByName("rename_document");
  const w = moved();
  const bucket = fakeBucket();
  await assert.rejects(withStorage(bucket, () => tool.run(mcpCtx(w, EDITOR), { id: "plan", title: "Mine", address: "mine" })), {
    message: "only its owner can change a document's address",
  });
  await assert.rejects(withStorage(bucket, () => tool.run(mcpCtx(w, OWNER), { id: "plan", title: " ", address: "fine-name" })), /title is required/);
  await assert.rejects(withStorage(bucket, () => tool.run(mcpCtx(w, OWNER), { id: "plan", address: "theirs" })), /the address theirs is taken/);
  await assert.rejects(withStorage(bucket, () => tool.run(mcpCtx(w, OWNER), { id: "plan" })), /send title, address or both/);
  assert.deepEqual([w.store.get("docs/plan").title, w.store.get("docs/plan").address], ["Plan", "q3-plan"]);
  assert.equal(w.store.has("addresses/fine-name"), false);
  assert.equal(w.store.has("addresses/mine"), false);
});

test("an agent's results name the current address beside the id that never changes", async () => {
  const w = moved({}, { visibility: "public" });
  const out = await withStorage(fakeBucket({ "docs/plan/v1/index.html": PAGE }), () =>
    toolByName("get_document").run(mcpCtx(w, STRANGER), { id: "old-plan", as: "source" }),
  );
  assert.deepEqual([out.id, out.address, out.url], ["plan", "q3-plan", "https://bikeshed.example/d/q3-plan"]);
  const listed = await toolByName("list_documents").run(mcpCtx(w, OWNER), {});
  assert.deepEqual(listed.documents.map((d) => [d.id, d.address]), [["plan", "q3-plan"]]);
});

// --- What holds the rest together ----------------------------------------------------------

test("the reserved names are the /docs shortcuts and every built-in catalogue item in content/", async () => {
  const reserved = JSON.parse(readFileSync(join(__dirname, "..", "src", "reserved-addresses.json"), "utf8"));
  const firebase = JSON.parse(readFileSync(join(ROOT, "firebase.json"), "utf8"));
  const shortcuts = [...new Set(firebase.hosting.redirects.map((r) => r.destination.replace(/^\/d\//, "")))].sort();
  assert.deepEqual([...reserved.shortcuts].sort(), shortcuts);
  const { catalogueCategories } = await import("../../scripts/lib/catalogue-tree.mjs");
  const ids = [];
  for (const space of ["templates", "designs"]) {
    for (const c of catalogueCategories(join(ROOT, "content"), space)) {
      for (const dir of c.items) ids.push(JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8")).slug);
    }
  }
  assert.ok(ids.length > 100, "content/ was read");
  assert.deepEqual(
    [...reserved.catalogue].sort(),
    [...new Set(ids)].sort(),
    "functions/src/reserved-addresses.json is out of step with content/: write every catalogue manifest's slug into it",
  );
});

test("teardown deletes the registry, and the operator's publish refuses a name it holds", () => {
  const teardown = readFileSync(join(ROOT, "scripts", "teardown.mjs"), "utf8");
  const collections = JSON.parse(teardown.match(/const COLLECTIONS = (\[[^\]]*\]);/)[1]);
  assert.ok(collections.includes("addresses"));
  const publish = readFileSync(join(ROOT, "scripts", "publish.mjs"), "utf8");
  const refusal = publish.indexOf('db.collection("addresses").doc(docId).get()');
  assert.ok(refusal > 0, "publish.mjs reads the registry");
  assert.ok(refusal < publish.indexOf("storeOperatorFiles(bucket, docId"), "before it writes a byte");
  assert.match(publish.slice(refusal - 200, refusal + 200), /!before\.exists && \(await db\.collection\("addresses"\)\.doc\(docId\)\.get\(\)\)\.exists[\s\S]*fail\(/);
});

test("the registry holds the current address too, so that one resolves for anybody", async () => {
  // The plan wrote a record only for the address being left, which leaves the
  // current one reaching nothing for a stranger or a crawler: resolution reads
  // docs/{x} and addresses/{x}, and the current address is neither an id nor
  // left. So it is recorded when it is taken.
  const w = world();
  await move(w, fakeBucket(), OWNER, "plan", "q3-plan");
  assert.equal(w.store.get("addresses/q3-plan").docId, "plan");
  assert.equal((await resolveDoc(w.db, "q3-plan")).alias, "q3-plan");
});
