// SPDX-License-Identifier: Apache-2.0
// Every page Hosting serves allows the JS Self-Profiling API that Sentry's browser profiles need (SPEC §15, ADR 0059).

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

/**
 * A browser lets a page profile its own scripts only when the page's response
 * says `Document-Policy: js-profiling`. The app shell, the pages `docShell`
 * renders for /d/, /folder/ and /embed/, and everything else Hosting answers
 * take headers from firebase.json, and the emulator cannot show what real
 * Hosting sends, so the rule is pinned here and checked on a real deployment.
 */
test('Hosting sends Document-Policy: js-profiling on every path', () => {
  const config = JSON.parse(readFileSync(join(__dirname, '../../firebase.json'), 'utf8'));
  const rule = config.hosting.headers.find((entry) => entry.source === '**');
  assert.ok(rule, 'one rule covers every path, including the ones rewritten to docShell');
  const headers = Object.fromEntries(rule.headers.map((header) => [header.key, header.value]));
  assert.equal(headers['Document-Policy'], 'js-profiling');
});
