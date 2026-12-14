// SPDX-License-Identifier: Apache-2.0
// A caught error a handler answers 500 for still reaches Sentry, sent before the answer, and never changes it (SPEC §15, ADR 0059).

const test = require("node:test");
const assert = require("node:assert/strict");

delete process.env.SENTRY_DSN;
const Sentry = require("@sentry/node");
const { reportError } = require("../lib/lib/report.js");

test("with no client, a report does nothing and never throws", async () => {
  await assert.doesNotReject(reportError(new Error("x"), "create"));
});

test("a report is sent, with where it came from, before the caller goes on", async () => {
  const sent = [];
  Sentry.init({
    dsn: "https://k@sentry.example/1",
    defaultIntegrations: false,
    // Sentry's own transport, so flush waits as it does in production; only
    // the request is faked, and it is slower than the caller's next line.
    transport: (options) =>
      Sentry.createTransport(options, async (request) => {
        await new Promise((resolve) => setTimeout(resolve, 50));
        sent.push(String(request.body));
        return { statusCode: 200 };
      }),
  });
  await reportError(new Error("could not publish"), "update");
  assert.equal(sent.length, 1, "the report had left by the time reportError resolved");
  const event = JSON.parse(sent[0].split("\n")[2]);
  assert.equal(event.exception.values[0].value, "could not publish");
  assert.equal(event.tags.where, "update");
  await Sentry.close(100);
});
