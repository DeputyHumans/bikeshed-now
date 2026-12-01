// SPDX-License-Identifier: Apache-2.0
// The vendored @google/design.md does what Bikeshed relies on (SPEC §25, ADR 0044).

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync, writeFileSync, mkdtempSync, rmSync } = require("node:fs");
const { join } = require("node:path");
const { tmpdir } = require("node:os");

const { loadDesignLib, DESIGN_LIB_VERSION } = require("../lib/lib/design/load.js");

const VENDOR = join(__dirname, "..", "vendor", "design-md");

test("the recorded library version is the vendored package's", () => {
  const pkg = JSON.parse(readFileSync(join(VENDOR, "package.json"), "utf8"));
  assert.equal(DESIGN_LIB_VERSION, `${pkg.name}@${pkg.version}`);
});

test("the vendored package declares no dependencies, because its bundle carries them", () => {
  // A dependency listed here would be installed beside the bundle and never
  // read, and check:licenses would audit the wrong thing.
  const pkg = JSON.parse(readFileSync(join(VENDOR, "package.json"), "utf8"));
  assert.equal(pkg.dependencies, undefined);
  const bundle = readFileSync(join(VENDOR, "dist", "linter", "index.js"), "utf8");
  const bare = [...bundle.matchAll(/^import .* from "([^".][^"]*)";$/gm)].map((m) => m[1]).filter((s) => !s.startsWith("node:"));
  assert.deepEqual(bare, [], "the bundle imports a package it does not carry");
});

test("the bundle is in the repository, not only on the machine that vendored it", () => {
  // The root .gitignore ignores every dist/, so this one is re-included by
  // name. Without that, every check passes where the bundle was built and a
  // clean checkout cannot load it: CI failed and 0.44.0 never deployed.
  const { execFileSync } = require("node:child_process");
  const root = join(__dirname, "..", "..");
  const files = ["package.json", "dist/linter/index.js", "dist/linter/spec-config.yaml"].map((f) => `functions/vendor/design-md/${f}`);
  const tracked = execFileSync("git", ["ls-files", "--", ...files], { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean);
  assert.deepEqual(tracked.sort(), [...files].sort(), "a file the functions load is not tracked by git");
});

test("the bundle names no directory of the machine that built it", () => {
  // bun writes each module's path, relative to where it ran, into a comment.
  // Built from anywhere but the package's own folder, that path climbs out
  // into the builder's home directory, which this public tree must not carry.
  const bundle = readFileSync(join(VENDOR, "dist", "linter", "index.js"), "utf8");
  const paths = [...bundle.matchAll(/^\/\/ (\S+\.[cm]?[jt]s)$/gm)].map((m) => m[1]);
  assert.ok(paths.length > 100, `${paths.length} module comments found, so this test checks nothing`);
  const escaping = paths.filter((p) => !/^(\.\.\/\.\.\/node_modules\/|src\/)/.test(p));
  assert.deepEqual(escaping.slice(0, 5), [], "the bundle names paths outside upstream's own tree");
  assert.doesNotMatch(bundle, /\/(Users|home|private\/tmp)\//);
});

test("loading twice returns the same module", async () => {
  const a = await loadDesignLib();
  const b = await loadDesignLib();
  assert.equal(a, b);
  assert.equal(typeof a.lint, "function");
});

const SAMPLE = `---
version: alpha
name: Acme
colors:
  primary: "#1A4D8F"
  on-primary: "#FFFFFF"
  dark:
    primary: "#9DC1FF"
typography:
  body-md:
    fontFamily: Inter
    fontSize: 16px
    lineHeight: 1.5
motion:
  quick:
    duration: 120ms
    timingFunction: ease-out
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
---

## Overview

Calm. See \`@components/button.html\` and \`@../secret.txt\`.

\`\`\`yaml
spacing:
  md: 16px
\`\`\`
`;

test("grouped tokens flatten to dot paths, and interleaved blocks merge", async () => {
  const { lint } = await loadDesignLib();
  const { designSystem: ds } = lint(SAMPLE);
  assert.deepEqual([...ds.colors.keys()], ["primary", "on-primary", "dark.primary"]);
  assert.equal(ds.colors.get("dark.primary").hex, "#9dc1ff");
  assert.equal(ds.spacing.get("md").value, 16, "the spacing in the yaml block was merged");
});

test("motion tokens resolve with their timing", async () => {
  const { lint } = await loadDesignLib();
  const { designSystem: ds } = lint(SAMPLE);
  assert.deepEqual(ds.motion.get("quick"), { type: "motion", duration: "120ms", timingFunction: "ease-out" });
});

test("a key defined twice is a finding, not a silent merge", async () => {
  const { lint } = await loadDesignLib();
  const twice = SAMPLE.replace("spacing:\n  md: 16px", "colors:\n  error: \"#B00020\"");
  const { findings } = lint(twice);
  assert.ok(findings.some((f) => /defined in both frontmatter and code block/.test(f.message)), JSON.stringify(findings));
});

test("@-references are found, and never read from disk without a base directory", async () => {
  // The library resolves @-references against the filesystem when it is given
  // a file path or a base directory. A server that passed one would let a
  // DESIGN.md probe the function's own disk, so Bikeshed never does: it checks
  // references against the bundle instead (lib/design/lint.ts).
  const { lint } = await loadDesignLib();
  const dir = mkdtempSync(join(tmpdir(), "design-ref-"));
  try {
    writeFileSync(join(dir, "present.txt"), "x");
    const source = "---\nname: A\ncolors:\n  primary: \"#000000\"\n---\n\n## Overview\n\nSee `@present.txt` and `@absent.txt`.\n";
    const cwd = process.cwd();
    process.chdir(dir);
    try {
      const bare = lint(source);
      assert.deepEqual(bare.designSystem.externalReferences.map((r) => r.path), ["present.txt", "absent.txt"]);
      assert.equal(bare.designSystem.baseDir, undefined);
      assert.ok(!bare.findings.some((f) => /does not exist/.test(f.message)), "it looked on disk with no base directory");
      // Negative control: given a base directory, it does read the disk.
      const based = lint(source, { baseDir: dir });
      assert.ok(based.findings.some((f) => /absent\.txt.*does not exist/.test(f.message)), JSON.stringify(based.findings));
    } finally {
      process.chdir(cwd);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("its own rules run, and Bikeshed's run beside them in one pass", async () => {
  const { lint, DEFAULT_RULES } = await loadDesignLib();
  assert.ok(DEFAULT_RULES.length >= 10, `${DEFAULT_RULES.length} default rules`);
  const ours = () => [{ severity: "warning", message: "ours", rule: "bikeshed/test" }];
  const { findings } = lint(SAMPLE, { rules: [...DEFAULT_RULES, ours] });
  assert.ok(findings.some((f) => f.rule === "bikeshed/test"));
  assert.ok(findings.some((f) => /Design system defines/.test(f.message)), "the library's token summary still ran");
});

test("the CSS-variables emitter names a token as the library does", async () => {
  const { lint, CssVarsEmitterHandler, serializeCssVars } = await loadDesignLib();
  const { designSystem } = lint(SAMPLE);
  const out = new CssVarsEmitterHandler().execute(designSystem);
  assert.equal(out.success, true);
  const css = serializeCssVars(out.data.declarations);
  assert.match(css, /--color-primary: #1a4d8f;/);
  assert.match(css, /--color-dark-primary: #9dc1ff;/);
  assert.match(css, /--spacing-md: 16px;/);
});
