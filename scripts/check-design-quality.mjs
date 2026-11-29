#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Hold every built-in design and template to the design rules a check can verify (SPEC §25, §26).

/**
 * Reads content/designs/<family>/<slug>/bundle and content/templates/<category>/<slug>/bundle
 * and reports, per item, each rule of claude-plugin/skills/bs-design/references/design-rules.md
 * it breaks without a waiver (scripts/lib/design-quality.mjs). Exits 1 on any finding.
 *
 *   node scripts/check-design-quality.mjs [--json]
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { checkCopy, checkDesign, checkDistinct, readerText } from "./lib/design-quality.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const RULES = join(ROOT, "claude-plugin", "skills", "bs-design", "references", "design-rules.md");

/** The rule ids the reference defines, from its `**D-NN · …**` headings. */
export function knownRules(text = readFileSync(RULES, "utf8")) {
  return new Set([...text.matchAll(/^\*\*(D-\d{2}) · /gm)].map((m) => m[1]));
}

const dirs = (p) => (existsSync(p) ? readdirSync(p).filter((n) => statSync(join(p, n)).isDirectory()).sort() : []);
const read = (p) => (existsSync(p) ? readFileSync(p, "utf8") : null);

/** Every built-in of a space: {name, dir, bundle}. */
function items(space) {
  const base = join(ROOT, "content", space);
  return dirs(base).flatMap((cat) => dirs(join(base, cat)).map((slug) => ({ name: `${space}/${cat}/${slug}`, dir: join(base, cat, slug), bundle: join(base, cat, slug, "bundle") })));
}

export function run() {
  const rules = knownRules();
  const findings = [];
  const designs = [];
  for (const it of items("designs")) {
    const fontsDir = join(it.bundle, "fonts");
    const fontBytes = existsSync(fontsDir) ? readdirSync(fontsDir).filter((f) => f.endsWith(".woff2")).reduce((n, f) => n + statSync(join(fontsDir, f)).size, 0) : 0;
    const specimenText = read(join(it.bundle, "specimen.json"));
    const files = {
      design: read(join(it.bundle, "DESIGN.md")) ?? "",
      effects: read(join(it.bundle, "effects.css")),
      ofl: read(join(fontsDir, "OFL.txt")),
      fontsCss: read(join(fontsDir, "fonts.css")),
      fontBytes,
      specimen: specimenText ? JSON.parse(specimenText) : null,
      knownRules: rules,
    };
    designs.push({ name: it.name, design: files.design, ofl: files.ofl });
    for (const f of checkDesign(files)) findings.push({ item: it.name, ...f });
  }
  for (const f of checkDistinct(designs)) findings.push({ item: "designs", ...f });
  for (const it of items("templates")) {
    const manifest = JSON.parse(read(join(it.dir, "manifest.json")) ?? "{}");
    const entry = join(it.bundle, manifest.entry ?? "index.html");
    const format = entry.endsWith(".md") ? "markdown" : "html";
    for (const f of checkCopy(readerText(read(entry), format))) findings.push({ item: it.name, ...f });
  }
  for (const f of findings) if (!rules.has(f.rule)) throw new Error(`check-design-quality cites ${f.rule}, which design-rules.md does not define`);
  return findings;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const findings = run();
  if (process.argv.includes("--json")) process.stdout.write(JSON.stringify(findings, null, 2) + "\n");
  else if (findings.length === 0) console.log("design quality: every built-in keeps the design rules");
  else {
    console.error(`design quality: ${findings.length} finding(s) (rules: ${relative(ROOT, RULES)})`);
    for (const f of findings) console.error(`  ${f.item}: ${f.rule} ${f.message}`);
  }
  process.exit(findings.length ? 1 : 0);
}
