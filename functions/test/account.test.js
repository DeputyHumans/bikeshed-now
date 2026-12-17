// SPDX-License-Identifier: Apache-2.0
// get_account: whose account a credential acts for, and what that account holds (SPEC §19).

const test = require("node:test");
const assert = require("node:assert/strict");
const { Timestamp } = require("firebase-admin/firestore");

const { fakeFirestore } = require("./fakes.js");
const { toolByName } = require("../lib/mcp/tools.js");
const { usageOf, LARGEST_SHOWN } = require("../lib/lib/usage.js");

const ME = { uid: "u-me", emailLower: "me@example.com", channel: "cli", tokenId: "0123456789abcdef0123456789abcdef" };
const CY = "cy@example.com";
const KB = 1024;
const sha = (n) => String(n).padStart(64, "0");

/** A document of mine as a publish writes it; `over` is laid over it. */
function doc(over = {}) {
  return {
    title: "A document",
    ownerUid: ME.uid,
    ownerEmail: ME.emailLower,
    members: [ME.emailLower],
    visibility: "private",
    folderId: null,
    currentVersion: "v1",
    ...over,
  };
}

/** A version whose files the document stores once each: `[path, hash number, size]`. */
function version(...files) {
  return { layout: "blobs", files: files.map((f) => f[0]), hashes: files.map((f) => sha(f[1])), sizes: files.map((f) => f[2]) };
}

/**
 * The bucket as `getFiles` answers when it is asked for certain fields: the
 * raw items, `name` and a `size` in decimal digits, and not File objects. A
 * fake that returned File objects would pass code that reads `metadata.size`,
 * which is undefined there, and every document would measure nothing.
 */
function bucketOf(objects, onList = () => {}) {
  return {
    async getFiles({ prefix, fields }) {
      assert.match(fields, /nextPageToken/, "without it the library stops after the first thousand objects");
      onList(prefix);
      return [Object.entries(objects).filter(([name]) => name.startsWith(prefix)).map(([name, size]) => ({ name, size: String(size) }))];
    },
  };
}

const usage = (seed, objects = {}, options = {}) =>
  usageOf(fakeFirestore(seed).db, ME, { bucket: bucketOf(objects, options.onList), ...options });

// --- What counts as mine ----------------------------------------------------

test("what an account owns is counted by kind, an operator-published document included", async () => {
  // A document published by an operator script records `ownerUid: null`, so a
  // count by uid would leave it out; its owner is the address it names.
  const u = await usage({
    "docs/a": doc(),
    "docs/operator": doc({ ownerUid: null }),
    "docs/t": doc({ kind: "template" }),
    "docs/d": doc({ kind: "design" }),
    "docs/a/versions/v1": version(["index.html", 1, 1]),
    "docs/a/versions/v2": version(["index.html", 2, 1]),
    "docs/t/versions/v1": version(["index.html", 1, 1]),
    "folders/f": { name: "F", ownerEmail: ME.emailLower, members: [ME.emailLower] },
  });
  assert.deepEqual(u.owned, { documents: 2, templates: 1, designs: 1, folders: 1, versions: 3 });
});

test("somebody else's document adds to what is shared and to nothing else", async () => {
  const listed = [];
  const u = await usage(
    {
      "docs/mine": doc(),
      "docs/theirs": doc({ ownerUid: "u-cy", ownerEmail: CY, members: [CY, ME.emailLower], visibility: "public", stats: { views: 50, totalMs: 9, apiReads: 9 } }),
      // Past its date it is its owner's alone, so it is shared with nobody.
      "docs/ended": doc({ ownerUid: "u-cy", ownerEmail: CY, members: [CY, ME.emailLower], expiresAt: Timestamp.fromMillis(1) }),
      "docs/stranger": doc({ ownerUid: "u-cy", ownerEmail: CY, members: [CY] }),
      "folders/theirs": { name: "T", ownerEmail: CY, members: [CY, ME.emailLower] },
    },
    { "docs/theirs/blobs/x": 999 },
    { onList: (prefix) => listed.push(prefix) },
  );
  assert.deepEqual(u.sharedWithYou, { documents: 1, folders: 1 });
  assert.equal(u.owned.documents, 1);
  assert.equal(u.sizes.stored, 0);
  assert.equal(u.readableBy.public, 0);
  assert.equal(u.reading.views, 0);
  assert.deepEqual(listed, ["docs/mine/"], "nobody else's files are listed");
});

// --- Size --------------------------------------------------------------------

test("a file two versions share is stored once, and everything kept for a document counts", async () => {
  const u = await usage(
    {
      "docs/a": doc({ currentVersion: "v2" }),
      "docs/a/versions/v1": version(["index.html", 1, 10], ["big.png", 9, 1000]),
      "docs/a/versions/v2": version(["index.html", 2, 20], ["big.png", 9, 1000]),
    },
    {
      [`docs/a/blobs/${sha(1)}`]: 10,
      [`docs/a/blobs/${sha(2)}`]: 20,
      [`docs/a/blobs/${sha(9)}`]: 1000,
      "docs/a/claim": 0,
      "docs/a/thumbs/v2/k/cover.jpg": 5,
      // Another document whose id starts the same way is not this one.
      "docs/ab/blobs/zz": 7777,
    },
  );
  assert.equal(u.sizes.stored, 1035);
  assert.equal(u.sizes.current, 1020);
  assert.equal(u.owned.versions, 2);
});

test("a version from before its files were listed is measured from its own prefix", async () => {
  const u = await usage(
    {
      "docs/old": doc({ currentVersion: "v2" }),
      "docs/old/versions/v1": {},
      "docs/old/versions/v2": { storagePrefix: "docs/old/bundles/b2" },
    },
    { "docs/old/v1/index.html": 100, "docs/old/bundles/b2/index.html": 30, "docs/old/bundles/b2/a.css": 3, "docs/old/bundles/b22/x": 500 },
  );
  assert.equal(u.sizes.stored, 633);
  assert.equal(u.sizes.current, 33);
});

test("a document with no version yet measures what is there, with nothing current", async () => {
  const u = await usage({ "docs/copy": doc({ currentVersion: null, unpublished: { from: "t" } }) }, { "docs/copy/drafts/x/index.html": 8 });
  assert.deepEqual([u.sizes.stored, u.sizes.current, u.owned.versions], [8, 0, 0]);
});

test("the largest come first, ten at most, each with its versions and where to open it", async () => {
  const seed = {};
  const objects = {};
  for (let n = 1; n <= 12; n += 1) {
    seed[`docs/d${n}`] = doc({ title: `Doc ${n}` });
    seed[`docs/d${n}/versions/v1`] = version(["index.html", n, n * KB]);
    objects[`docs/d${n}/blobs/${sha(n)}`] = n * KB;
  }
  seed["docs/d12"].address = "the-big-one";
  const previous = process.env.BIKESHED_PUBLIC_ORIGIN;
  process.env.BIKESHED_PUBLIC_ORIGIN = "https://example.test";
  try {
    const u = await usage(seed, objects);
    assert.equal(u.largest.length, LARGEST_SHOWN);
    assert.equal(LARGEST_SHOWN, 10);
    assert.deepEqual(u.largest[0], {
      id: "d12", title: "Doc 12", space: "Documents", bytes: 12 * KB, versions: 1, address: "the-big-one", url: "https://example.test/d/the-big-one",
    });
    assert.deepEqual(u.largest.map((d) => d.id), ["d12", "d11", "d10", "d9", "d8", "d7", "d6", "d5", "d4", "d3"]);
  } finally {
    if (previous === undefined) delete process.env.BIKESHED_PUBLIC_ORIGIN;
    else process.env.BIKESHED_PUBLIC_ORIGIN = previous;
  }
});

// --- Who can read it ----------------------------------------------------------

test("each item is in one group, by the widest audience it has, its folder's reach included", async () => {
  const reach = (visibility, expiresAt = null) => [{ folderId: "x", visibility, expiresAt, ...(visibility === "unlisted" ? { keyHash: "h" } : {}) }];
  const past = Timestamp.fromMillis(1);
  const ahead = Timestamp.fromMillis(Date.now() + 86_400_000);
  const u = await usage({
    "docs/alone": doc(),
    "docs/people": doc({ members: [ME.emailLower, CY] }),
    "docs/link": doc({ visibility: "unlisted", expiresAt: ahead }),
    "docs/public": doc({ visibility: "public" }),
    // Private on its own, and open to anyone through the folder it is in.
    "docs/throughPublic": doc({ folderId: "open" }),
    "docs/throughLink": doc({ folderId: "linked" }),
    // In a folder of somebody else's that its owner is no longer a member of.
    "docs/throughTheirs": doc({ folderId: "theirs" }),
    "docs/reachEnded": doc({ folderId: "ended" }),
    // Passed its date, and waiting for the hourly job: its owner's alone already.
    "docs/ended": doc({ visibility: "public", members: [ME.emailLower, CY], expiresAt: past }),
    "docs/unpublished": doc({ visibility: "public", unpublished: { from: "t" } }),
    "folders/open": { name: "Open", ownerEmail: ME.emailLower, members: [ME.emailLower], reach: reach("public") },
    "folders/linked": { name: "Linked", ownerEmail: ME.emailLower, members: [ME.emailLower], reach: reach("unlisted") },
    "folders/theirs": { name: "Theirs", ownerEmail: CY, members: [CY], reach: reach("public") },
    "folders/ended": { name: "Ended", ownerEmail: ME.emailLower, members: [ME.emailLower], reach: reach("public", 1) },
  });
  assert.deepEqual(u.readableBy, { onlyYou: 4, people: 1, unlisted: 2, public: 3, withEndDate: 1 });
  const { onlyYou, people, unlisted, public: open } = u.readableBy;
  assert.equal(onlyYou + people + unlisted + open, u.owned.documents, "every item once");
});

test("reading totals add up what each record keeps, and a record that keeps none adds nothing", async () => {
  const u = await usage({
    "docs/a": doc({ stats: { views: 3, totalMs: 1000, apiReads: 7 } }),
    "docs/b": doc({ stats: { views: 2, totalMs: 500 } }),
    "docs/c": doc(),
  });
  assert.deepEqual(u.reading, { views: 5, ms: 1500, agentReads: 7 });
});

// --- The Trash -----------------------------------------------------------------

test("the Trash is counted apart, and is in none of the other numbers", async () => {
  const gone = { at: Timestamp.fromMillis(5), byUid: ME.uid, batch: "b" };
  const u = await usage(
    {
      "docs/live": doc(),
      "docs/live/versions/v1": version(["index.html", 1, 10]),
      "docs/gone": doc({ trashed: gone, visibility: "public", stats: { views: 9, totalMs: 9, apiReads: 9 } }),
      "docs/gone/versions/v1": version(["index.html", 2, 5000]),
      "folders/gone": { name: "G", ownerEmail: ME.emailLower, members: [ME.emailLower], trashed: gone },
    },
    { [`docs/live/blobs/${sha(1)}`]: 10, [`docs/gone/blobs/${sha(2)}`]: 5000 },
  );
  assert.deepEqual(u.owned, { documents: 1, templates: 0, designs: 0, folders: 0, versions: 1 });
  assert.deepEqual(u.trash, { items: 1, folders: 1, bytes: 5000 });
  assert.equal(u.sizes.stored, 10);
  assert.equal(u.sizes.current, 10);
  assert.equal(u.readableBy.public, 0);
  assert.equal(u.reading.views, 0);
  assert.deepEqual(u.largest.map((d) => d.id), ["live"]);
});

// --- When it cannot finish -----------------------------------------------------

test("out of time, it says how many it measured rather than pass a part off as the whole", async () => {
  const seed = {};
  const objects = {};
  for (let n = 0; n < 60; n += 1) {
    seed[`docs/d${n}`] = doc();
    objects[`docs/d${n}/blobs/${sha(n)}`] = 10;
  }
  let clock = 0;
  const u = await usage(seed, objects, { now: () => clock, budgetMs: 30, onList: () => { clock += 1; } });
  assert.equal(u.sizes.complete, false);
  assert.equal(u.sizes.of, 60);
  assert.ok(u.sizes.measured > 0 && u.sizes.measured < 60, `${u.sizes.measured} measured`);
  assert.equal(u.sizes.stored, u.sizes.measured * 10, "exactly what it measured");
  assert.equal(u.owned.documents, 60, "a count needs no measuring");

  const whole = await usage(seed, objects);
  assert.deepEqual(whole.sizes, { stored: 600, current: 0, complete: true, measured: 60, of: 60 });
});

test("a listing that fails, or a size it cannot read, fails the whole answer and names no bucket", async () => {
  const db = () => fakeFirestore({ "docs/a": doc() }).db;
  const warn = console.error;
  console.error = () => {};
  try {
    const refused = { getFiles: async () => { throw new Error("no storage.objects.list access to the bucket secret-bucket"); } };
    const odd = { getFiles: async () => [[{ name: "docs/a/blobs/x" }]] };
    for (const bucket of [refused, odd]) {
      await assert.rejects(() => usageOf(db(), ME, { bucket }), (e) => /could not be measured/.test(e.message) && !/bucket/.test(e.message));
    }
  } finally {
    console.error = warn;
  }
});

// --- The tool ------------------------------------------------------------------

function ask(seed, args = {}, caller = ME, actor = { uid: ME.uid, email: ME.emailLower, channel: "cli", via: "CLI on mbp", tokenId: ME.tokenId }) {
  return toolByName("get_account").run({ db: fakeFirestore(seed).db, caller, actor }, args);
}

test("get_account says whose credential this is, and neither its id nor anything secret", async () => {
  const out = await ask({
    [`tokens/${ME.tokenId}`]: { uid: ME.uid, email: ME.emailLower, hash: "stored-hash", name: "CLI on mbp", createdAt: Timestamp.fromMillis(Date.UTC(2026, 11, 3)) },
  });
  assert.deepEqual(out, {
    email: ME.emailLower,
    credential: { channel: "cli", via: "CLI on mbp", createdAt: "2026-12-03T00:00:00.000Z" },
  });
});

test("a connected app is told it is one, and a record that has no date says so", async () => {
  const out = await ask({}, {}, { ...ME, channel: "app" }, { channel: "app", via: "“Claude” (connected app)", tokenId: ME.tokenId });
  assert.deepEqual(out.credential, { channel: "app", via: "“Claude” (connected app)", createdAt: null });
});

test("get_account measures only when asked", () => {
  const tool = toolByName("get_account");
  assert.deepEqual(Object.keys(tool.inputSchema.properties), ["usage"]);
  assert.equal(tool.inputSchema.required, undefined);
  assert.match(tool.description, /whose account/i);
});

test("what it holds names no reader and carries no token id", async () => {
  const u = await usage({
    "docs/a": doc({ members: [ME.emailLower, CY], viewers: [CY], linkToken: "link-secret", visibility: "unlisted" }),
    "docs/a/viewers/u-cy": { uid: "u-cy", email: CY },
  });
  const text = JSON.stringify(u);
  for (const secret of [CY, "u-cy", "link-secret", ME.tokenId]) assert.ok(!text.includes(secret), `it says ${secret}`);
});
