#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Compile a design from a folder, print its checks, and write its page, or a template in it, to look at (SPEC §25, §26).

/**
 * Usage:
 *   node tools/design-preview.mjs <design-folder> [--out <dir>] [--template <template-folder>] [--json]
 *
 * Reads a design's bundle folder (DESIGN.md at its root) the way the server
 * does, through the compiled functions (run `npm --prefix functions run build`
 * first), and prints every finding. With --out it writes the design's own page
 * and files there, so a browser can open <dir>/index.html. With --template it
 * writes that template (its folder, or its bundle) wearing the design instead: its files, the design's
 * `_design/` files, and a Markdown page rendered as the server would render it.
 * Exits 1 when the design has an error, so a script can gate on it.
 */

import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LIB = join(ROOT, "functions", "lib", "lib");

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (name.startsWith(".")) continue;
    const abs = join(dir, name);
    if (statSync(abs).isDirectory()) out.push(...walk(abs));
    else out.push(abs);
  }
  return out;
}

const read = (dir) => walk(dir).map((abs) => ({ rel: relative(dir, abs).split("\\").join("/"), data: readFileSync(abs) }));

function write(dir, files) {
  for (const f of files) {
    if (!f.data) continue;
    const abs = join(dir, f.rel);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, f.data);
  }
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { out: { type: "string" }, template: { type: "string" }, json: { type: "boolean" } },
  });
  const [designDir] = positionals;
  if (!designDir) {
    console.error("usage: node tools/design-preview.mjs <design-folder> [--out <dir>] [--template <template-folder>] [--json]");
    process.exit(2);
  }
  if (!existsSync(join(LIB, "design", "bundle.js"))) {
    console.error("functions/lib is missing: run `npm --prefix functions run build` first");
    process.exit(2);
  }
  const { compileDesignBundle } = await import(join(LIB, "design", "bundle.js"));
  const made = await compileDesignBundle({ files: read(designDir), fallbackTitle: "Design" });
  if ("error" in made) {
    console.error(`not a design: ${made.error}`);
    process.exit(1);
  }
  const findings = made.compiled.findings.filter((f) => f.severity !== "info");
  if (values.json) console.log(JSON.stringify({ name: made.design.name, errors: made.design.errors, warnings: made.design.warnings, findings }, null, 2));
  else {
    console.log(`${made.design.name}: ${made.design.errors} errors, ${made.design.warnings} warnings`);
    for (const f of findings) console.log(`  ${f.severity.padEnd(7)} ${f.rule ?? ""} ${f.path ?? ""}: ${f.message}`);
  }

  if (values.out && !values.template) {
    write(values.out, made.files);
    console.log(`wrote ${join(values.out, "index.html")}`);
  }
  if (values.out && values.template) {
    const { renderMarkdown } = await import(join(LIB, "markdown", "render.js"));
    const { designHref } = await import(join(LIB, "markdown", "theme.js"));
    // A template's folder (manifest.json beside bundle/) or its bundle itself.
    const bundleDir = existsSync(join(values.template, "manifest.json")) && existsSync(join(values.template, "bundle")) ? join(values.template, "bundle") : values.template;
    const template = read(bundleDir).filter((f) => !f.rel.startsWith("_design/"));
    const page = template.find((f) => /^index\.(md|markdown)$/i.test(f.rel));
    const files = [...template, ...made.compiled.output];
    if (page) {
      const md = page.data.toString("utf8");
      files.push({ rel: "index.html", data: Buffer.from(renderMarkdown(md, { designHref: designHref("index.html") }).html) });
    }
    write(values.out, files);
    console.log(`wrote ${join(values.out, "index.html")}`);
  }
  process.exit(made.design.errors > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
