// SPDX-License-Identifier: Apache-2.0
// The licence allowlist and its exceptions, decided one package at a time (SPEC §12).

import assert from "node:assert/strict";
import { test } from "node:test";
import { accepted } from "./check-licenses.mjs";

test("a permissive licence passes, and either half of an OR may be taken", () => {
  assert.equal(accepted("left-pad", "MIT"), true);
  assert.equal(accepted("node-forge", "(BSD-3-Clause OR GPL-2.0)"), true);
});

test("a copyleft licence fails", () => {
  assert.equal(accepted("some-gpl-lib", "GPL-2.0"), false);
});

test("Sentry's own FSL packages pass", () => {
  assert.equal(accepted("sentry", "FSL-1.1-Apache-2.0"), true);
  assert.equal(accepted("@sentry/cli", "FSL-1.1-Apache-2.0"), true);
  assert.equal(accepted("@sentry-internal/anything", "FSL-1.1-Apache-2.0"), true);
});

test("the same FSL licence on anybody else's package still fails", () => {
  assert.equal(accepted("other-cli", "FSL-1.1-Apache-2.0"), false);
  assert.equal(accepted("sentry-lookalike", "FSL-1.1-Apache-2.0"), false);
  assert.equal(accepted("@sentryx/cli", "FSL-1.1-Apache-2.0"), false);
  assert.equal(accepted("@sentry/cli/nested", "FSL-1.1-Apache-2.0"), false);
});

test("a Sentry package under any other non-permissive licence still fails", () => {
  assert.equal(accepted("@sentry/cli", "GPL-3.0"), false);
  assert.equal(accepted("sentry", "FSL-1.1-MIT"), false);
});
