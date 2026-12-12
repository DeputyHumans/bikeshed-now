// SPDX-License-Identifier: Apache-2.0
// What a draft save reads of its base version: found in either layout, kept within a size, and an error told from absence (SPEC §11).

const test = require("node:test");
const assert = require("node:assert/strict");
const admin = require("firebase-admin");

const {
  readVersionText,
  readVersionEnds,
  clearVersionTexts,
  VERSION_TEXT_CACHE_CHARS,
  VERSION_TEXT_MAX_CHARS,
  PAGE_END_BYTES,
} = require("../lib/lib/draft.js");

const SHA = (c) => c.repeat(64);

/** A bucket of named objects that records every call made to it. */
function stubBucket(objects) {
  const calls = [];
  const missing = () => Object.assign(new Error("No such object"), { code: 404 });
  const bucket = {
    file: (name) => ({
      download: async (options) => {
        calls.push({ op: "download", name, options });
        const object = objects.get(name);
        if (object instanceof Error) throw object;
        if (object === undefined) throw missing();
        if (!options || options.start === undefined) return [object];
        return [object.subarray(options.start, options.end + 1)];
      },
      getMetadata: async () => {
        calls.push({ op: "getMetadata", name });
        const object = objects.get(name);
        if (object === undefined) throw missing();
        return [{ size: String(object.length) }];
      },
    }),
  };
  return { bucket, calls };
}

/** Run `fn` with admin.storage() answering from `objects`. */
async function withBucket(objects, fn) {
  const { bucket, calls } = stubBucket(objects);
  const descriptor = Object.getOwnPropertyDescriptor(admin, "storage");
  const env = process.env.BIKESHED_BUCKET;
  process.env.BIKESHED_BUCKET = "test-bucket";
  Object.defineProperty(admin, "storage", { configurable: true, value: () => ({ bucket: () => bucket }) });
  clearVersionTexts();
  try {
    return await fn(calls);
  } finally {
    if (descriptor) Object.defineProperty(admin, "storage", descriptor);
    else delete admin.storage;
    if (env === undefined) delete process.env.BIKESHED_BUCKET;
    else process.env.BIKESHED_BUCKET = env;
  }
}

/** A version in the older layout: its files under its own prefix. */
const legacy = (versionId) => ({ entry: "index.html", format: "markdown", sourceEntry: "index.md", versionId, record: { entry: "index.html" } });

/** A version in the stored layout: its record names each file's digest and size. */
const stored = (versionId, files) => ({
  entry: "index.html",
  format: "html",
  versionId,
  record: { layout: "blobs", files: files.map((f) => f.rel), hashes: files.map((f) => f.sha), sizes: files.map((f) => f.size) },
});

const downloads = (calls) => calls.filter((c) => c.op === "download").length;

test("a file is read from either layout", async () => {
  const objects = new Map([
    ["docs/d/v1/index.md", Buffer.from("# Legacy\n")],
    [`docs/d/blobs/${SHA("a")}`, Buffer.from("<html>stored</html>")],
  ]);
  await withBucket(objects, async (calls) => {
    assert.equal(await readVersionText("d", legacy("v1"), "index.md"), "# Legacy\n");
    assert.equal(await readVersionText("d", stored("v2", [{ rel: "index.html", sha: SHA("a"), size: 19 }]), "index.html"), "<html>stored</html>");
    assert.deepEqual(calls.map((c) => c.name), ["docs/d/v1/index.md", `docs/d/blobs/${SHA("a")}`]);
    // A file the record does not name is not looked for.
    assert.equal(await readVersionText("d", stored("v2", []), "index.html"), null);
    assert.equal(calls.length, 2);
  });
});

test("a second read of the same file is answered from the cache", async () => {
  await withBucket(new Map([["docs/d/v1/index.md", Buffer.from("cached")]]), async (calls) => {
    assert.equal(await readVersionText("d", legacy("v1"), "index.md"), "cached");
    assert.equal(await readVersionText("d", legacy("v1"), "index.md"), "cached");
    assert.equal(downloads(calls), 1);
  });
});

test("the cache is bounded by the characters it holds, the least recently used going first", async () => {
  const piece = VERSION_TEXT_MAX_CHARS; // the largest text it keeps
  const count = VERSION_TEXT_CACHE_CHARS / piece; // as many as fit exactly
  const objects = new Map(Array.from({ length: count + 1 }, (_, i) => [`docs/d/v${i}/index.md`, Buffer.from(String(i % 10).repeat(piece))]));
  await withBucket(objects, async (calls) => {
    for (let i = 0; i < count; i++) await readVersionText("d", legacy(`v${i}`), "index.md");
    // v0 is read again, so v1 is now the least recently used.
    await readVersionText("d", legacy("v0"), "index.md");
    assert.equal(downloads(calls), count, "the first count reads all fit, and v0 was a hit");
    await readVersionText("d", legacy(`v${count}`), "index.md");
    assert.equal(downloads(calls), count + 1);
    await readVersionText("d", legacy("v0"), "index.md");
    assert.equal(downloads(calls), count + 1, "v0, used recently, is still held");
    await readVersionText("d", legacy("v1"), "index.md");
    assert.equal(downloads(calls), count + 2, "v1, the least recently used, went to make room");
  });
});

test("a text over the per-entry limit is read but not kept", async () => {
  const big = Buffer.from("x".repeat(VERSION_TEXT_MAX_CHARS + 1));
  await withBucket(new Map([["docs/d/v1/index.md", big]]), async (calls) => {
    assert.equal((await readVersionText("d", legacy("v1"), "index.md")).length, VERSION_TEXT_MAX_CHARS + 1);
    await readVersionText("d", legacy("v1"), "index.md");
    assert.equal(downloads(calls), 2);
  });
});

test("a missing object is null and is not kept; any other failure is thrown", async () => {
  const objects = new Map([["docs/d/v2/index.md", Object.assign(new Error("service unavailable"), { code: 503 })]]);
  await withBucket(objects, async (calls) => {
    assert.equal(await readVersionText("d", legacy("v1"), "index.md"), null);
    objects.set("docs/d/v1/index.md", Buffer.from("arrived"));
    assert.equal(await readVersionText("d", legacy("v1"), "index.md"), "arrived", "a null was not cached");
    await assert.rejects(readVersionText("d", legacy("v2"), "index.md"), /service unavailable/);
    assert.equal(downloads(calls), 3);
  });
});

test("a page no larger than both ends is read whole, once", async () => {
  const page = "<!doctype html>\n<html><body>small</body></html>\n";
  const size = 2 * PAGE_END_BYTES;
  const exact = "a".repeat(size);
  const objects = new Map([[`docs/d/blobs/${SHA("b")}`, Buffer.from(page)], [`docs/d/blobs/${SHA("c")}`, Buffer.from(exact)]]);
  await withBucket(objects, async (calls) => {
    const v = stored("v1", [{ rel: "index.html", sha: SHA("b"), size: page.length }]);
    assert.deepEqual(await readVersionEnds("d", v, "index.html"), { head: page, tail: page, whole: true });
    assert.deepEqual(await readVersionEnds("d", v, "index.html"), { head: page, tail: page, whole: true });
    const w = stored("v2", [{ rel: "index.html", sha: SHA("c"), size }]);
    assert.equal((await readVersionEnds("d", w, "index.html")).whole, true, `${size} bytes is still read whole`);
    assert.deepEqual(calls.map((c) => [c.op, c.options]), [["download", undefined], ["download", undefined]]);
  });
});

test("a larger page is read as its first and last bytes, sized by its record or by Storage", async () => {
  const page = `<!doctype html>\n<html><body>${"x".repeat(3 * PAGE_END_BYTES)}</body></html>\n`;
  const bytes = Buffer.from(page);
  const objects = new Map([[`docs/d/blobs/${SHA("d")}`, bytes], ["docs/d/v1/index.html", bytes]]);
  await withBucket(objects, async (calls) => {
    const want = { head: page.slice(0, PAGE_END_BYTES), tail: page.slice(-PAGE_END_BYTES), whole: false };
    const ranges = [
      { start: 0, end: PAGE_END_BYTES - 1, validation: false },
      { start: bytes.length - PAGE_END_BYTES, end: bytes.length - 1, validation: false },
    ];
    // The stored layout's record carries the size: no metadata read.
    assert.deepEqual(await readVersionEnds("d", stored("v2", [{ rel: "index.html", sha: SHA("d"), size: bytes.length }]), "index.html"), want);
    assert.deepEqual(calls.map((c) => c.options), ranges);
    // The older layout asks Storage first.
    calls.length = 0;
    assert.deepEqual(await readVersionEnds("d", { ...legacy("v1"), format: "html" }, "index.html"), want);
    assert.deepEqual(calls.map((c) => c.op), ["getMetadata", "download", "download"]);
    assert.deepEqual(calls.slice(1).map((c) => c.options), ranges);
    // Both are kept.
    calls.length = 0;
    await readVersionEnds("d", { ...legacy("v1"), format: "html" }, "index.html");
    assert.equal(calls.length, 0);
  });
});

test("a missing page is null; a failing one is thrown", async () => {
  const objects = new Map([["docs/d/v2/index.html", Object.assign(new Error("forbidden"), { code: 403 })]]);
  await withBucket(objects, async () => {
    assert.equal(await readVersionEnds("d", { ...legacy("v1"), format: "html" }, "index.html"), null);
    assert.equal(await readVersionEnds("d", stored("v3", [{ rel: "index.html", sha: SHA("e"), size: 10 }]), "index.html"), null);
    await assert.rejects(readVersionEnds("d", { ...legacy("v2"), format: "html" }, "index.html"), /forbidden/);
  });
});
