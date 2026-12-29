// SPDX-License-Identifier: Apache-2.0
// An email is rendered to HTML only, so the email renderer's plain-text path, and the HTML parser behind it, is never reached (SPEC §14).

/**
 * domutils, under htmlparser2 under html-to-text, has advisories with no fixed
 * release reachable from the email renderer. They are dismissed as not used,
 * and this test is what makes that true: html-to-text runs only when a caller
 * asks the renderer for plain text, and nothing here does. If this fails,
 * the dismissal no longer holds, so reopen it before changing the test.
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const SRC = path.join(__dirname, "..", "src");

function sources(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const at = path.join(dir, e.name);
    if (e.isDirectory()) return sources(at);
    return /\.(ts|tsx|js|mjs|cjs)$/.test(e.name) ? [at] : [];
  });
}

const FILES = sources(SRC).map((file) => ({ file: path.relative(SRC, file), text: fs.readFileSync(file, "utf8") }));

/** Every module a file names in an import, a dynamic import or a require. */
const importsOf = (text) => [...text.matchAll(/(?:from\s+|import\s*\(\s*|require\s*\(\s*)["']([^"']+)["']/g)].map((m) => m[1]);

/** The arguments of each call to the renderer's `render`, in a file that imports it. */
function renderCalls(text) {
  if (!importsOf(text).some((m) => m.startsWith("@react-email/"))) return [];
  return [...text.matchAll(/\brender\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g)].map((m) => m[1]);
}

test("nothing in the functions imports html-to-text or the parser beneath it", () => {
  const found = FILES.flatMap(({ file, text }) =>
    importsOf(text)
      .filter((m) => /^(html-to-text|htmlparser2|domutils|domhandler)(\/|$)/.test(m))
      .map((m) => `${file}: ${m}`),
  );
  assert.deepEqual(found, []);
});

test("nothing takes the renderer's plain-text helpers", () => {
  const found = FILES.filter(({ text }) => importsOf(text).some((m) => m.startsWith("@react-email/")) && /\b(toPlainText|plainTextSelectors|htmlToTextOptions)\b/.test(text)).map(({ file }) => file);
  assert.deepEqual(found, []);
});

test("every render of an email passes the element alone, so it is never asked for plain text", () => {
  const calls = FILES.flatMap(({ file, text }) => renderCalls(text).map((args) => ({ file, args: args.trim() })));
  // The guard must see the one render there is, or it guards nothing.
  assert.ok(calls.some((c) => c.file === path.join("email", "send.ts")), `the sender's render is found: ${JSON.stringify(calls)}`);
  assert.deepEqual(
    calls.filter((c) => c.args.includes(",") || /plainText/.test(c.args)),
    [],
    "a second argument to render could ask for plain text",
  );
});

test("the installed renderer reaches html-to-text only through plain text", () => {
  // The very file the sender loads, as Node resolves it.
  const dist = require.resolve("@react-email/render", { paths: [path.join(__dirname, "..")] });
  const code = fs.readFileSync(dist, "utf8");
  // One conversion, inside toPlainText, and toPlainText called by render only under `plainText`.
  const converts = [...code.matchAll(/html_to_text\.convert/g)].length;
  const inHelper = /function toPlainText\([^)]*\)\s*\{\s*return \(0, html_to_text\.convert\)/.test(code);
  const calls = [...code.matchAll(/\btoPlainText\(/g)].length;
  const gated = /if \(options\?\.plainText\) return toPlainText\(/.test(code);
  assert.deepEqual({ converts, inHelper, calls, gated }, { converts: 1, inHelper: true, calls: 2, gated: true }, `${dist} changed how it reaches html-to-text: read it again before keeping the domutils alerts dismissed`);
});
