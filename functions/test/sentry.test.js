// SPDX-License-Identifier: Apache-2.0
// What the functions send Sentry: scrubbed by the browser's rules, collecting nothing about a person, never from the emulator (SPEC §15, ADR 0059).

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

delete process.env.SENTRY_DSN;
const { scrubDeep, scrubEventInPlace, scrubText } = require("../lib/lib/scrub.js");
const { DATA_COLLECTION, sentryDsn, sentryOptions } = require("../lib/instrument.js");

/**
 * The same vectors app/src/scrub.test.ts reads. The two scrubbers are built
 * apart and held together only by these, never by comparing one with the
 * other, which would let them drift together.
 */
const vectors = JSON.parse(readFileSync(join(__dirname, "fixtures", "scrub-vectors.json"), "utf8"));

test("the functions' scrubber gives every shared text vector its expected output", () => {
  for (const [input, expected] of vectors.text) assert.equal(scrubText(input), expected, input);
});

test("the functions' scrubber gives every shared payload vector its expected output", () => {
  for (const vector of vectors.deep) assert.deepEqual(scrubDeep(structuredClone(vector.in)), vector.out);
});

test("scrubbing a payload never changes the caller's own objects", () => {
  // The console integration hands Sentry the arguments a console.info was
  // given. Scrubbed in place, the operator's own log line lost its ids.
  const logged = { doc: "/d/q3-memo/v3", list: ["/d/q3-memo"] };
  const log = { body: "opened /d/q3-memo", attributes: { "sentry.message.parameter.0": logged } };
  const out = scrubDeep(log);
  assert.deepEqual(logged, { doc: "/d/q3-memo/v3", list: ["/d/q3-memo"] });
  assert.equal(log.body, "opened /d/q3-memo");
  assert.equal(out.attributes["sentry.message.parameter.0"].doc, "/d/:id/:id");
});

test("an event the SDK keeps is scrubbed where it is, for the hook whose return is ignored", () => {
  const event = { transaction: "/d/q3-memo", user: { email: "a@example.com" }, urls: ["https://x.example/d/q3-memo"] };
  scrubEventInPlace(event);
  assert.deepEqual(event, { transaction: "/d/:id", urls: ["https://x.example/d/:id"] });
});

test("nothing reports from the emulator, or without a DSN", () => {
  assert.equal(sentryDsn({}), "");
  assert.equal(sentryDsn({ SENTRY_DSN: "  " }), "");
  assert.equal(sentryDsn({ SENTRY_DSN: "https://k@sentry.example/1", FUNCTIONS_EMULATOR: "true" }), "");
  assert.equal(sentryDsn({ SENTRY_DSN: " https://k@sentry.example/1 " }), "https://k@sentry.example/1");
});

test("the SDK is told to collect nothing about a person, a request's body or query, or a frame's variables", () => {
  assert.deepEqual(DATA_COLLECTION, {
    userInfo: false,
    cookies: false,
    httpHeaders: { request: { allow: ["user-agent", "content-type"] }, response: { allow: ["content-type"] } },
    httpBodies: [],
    urlQueryParams: false,
    graphQL: { document: false, variables: false },
    genAI: { inputs: false, outputs: false },
    mcp: { inputs: false, outputs: false },
    databaseQueryData: false,
    queues: false,
    stackFrameVariables: false,
    frameContextLines: 5,
  });
});

test("the release is the server's version, and production is a deployed function", () => {
  const { version } = JSON.parse(readFileSync(join(__dirname, "..", "package.json"), "utf8"));
  const deployed = sentryOptions("https://k@sentry.example/1", { K_SERVICE: "docshell" });
  assert.equal(deployed.release, `bikeshed@${version}`);
  assert.equal(deployed.environment, "production");
  assert.equal(sentryOptions("https://k@sentry.example/1", {}).environment, "local");
  assert.equal(deployed.dataCollection, DATA_COLLECTION);
  assert.equal(deployed.tracesSampleRate, 1);
  assert.equal(deployed.strictTraceContinuation, true);
});

test("every hook that sees a payload scrubs it", () => {
  const options = sentryOptions("https://k@sentry.example/1", {});
  const event = options.beforeSend({ message: "failed /d/q3-memo", user: { id: "u1" } }, {});
  assert.deepEqual(event, { message: "failed /d/:id" });
  assert.equal(options.beforeSendSpan({ name: "GET /d/q3-memo" }).name, "GET /d/:id");
  assert.equal(options.beforeSendLog({ message: "read /d/q3-memo" }).message, "read /d/:id");
  assert.equal(options.beforeBreadcrumb({ message: "to /d/q3-memo" }).message, "to /d/:id");
  // A metric names the person in flat attributes, never a `user` object.
  const metric = options.beforeSendMetric({
    name: "bikeshed.publish",
    value: 1,
    type: "counter",
    attributes: { outcome: "refused", note: "at /d/q3-memo for jane.doe@example.com", "user.id": "u1", "user.email": "jane.doe@example.com" },
  });
  assert.deepEqual(metric, { name: "bikeshed.publish", value: 1, type: "counter", attributes: { outcome: "refused", note: "at /d/:id for [email]" } });
  // Ignored while spans stream, and Sentry warns at start if it is set.
  assert.equal(options.beforeSendTransaction, undefined);
});

test("the built functions carry a debug id in every file and its map, and name their sources from the repository", () => {
  // The id is what Sentry finds a map by; the predeploy rebuild must give the
  // same one, and a frame should read functions/src/…, which one code mapping
  // links to GitHub (ADR 0059).
  const js = readFileSync(join(__dirname, "..", "lib", "lib", "scrub.js"), "utf8");
  const map = JSON.parse(readFileSync(join(__dirname, "..", "lib", "lib", "scrub.js.map"), "utf8"));
  const id = js.match(/\/\/# debugId=([0-9a-f-]{36})/)?.[1];
  assert.ok(id, "the build injected no debug id");
  assert.equal(map.debug_id, id);
  assert.equal(map.sourceRoot, "functions/src/");
  assert.deepEqual(map.sources, ["lib/scrub.ts"]);
  assert.ok(map.sourcesContent?.[0]?.includes("export function scrubDeep"), "the map carries its source");
});

