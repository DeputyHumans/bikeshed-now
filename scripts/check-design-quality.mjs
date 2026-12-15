#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Hold every built-in design and template to the design rules a check can verify (SPEC §25, §26).

/**
 * Reads every built-in design and template bundle, at any depth of category (lib/catalogue-tree.mjs)
 * and reports, per item, each rule of claude-plugin/skills/bs-design/references/design-rules.md
 * it breaks without a waiver (scripts/lib/design-quality.mjs). Exits 1 on any finding.
 *
 *   node scripts/check-design-quality.mjs [--only designs/<family>/<slug>] [--json]
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { checkCopy, checkDesign, checkDistinct, checkPoster, checkTemplate, readerText } from "./lib/design-quality.mjs";
import { catalogueCategories } from "./lib/catalogue-tree.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const RULES = join(ROOT, "claude-plugin", "skills", "bs-design", "references", "design-rules.md");

/** The rule ids the reference defines, from its `**D-NN · …**` headings. */
export function knownRules(text = readFileSync(RULES, "utf8")) {
  return new Set([...text.matchAll(/^\*\*(D-\d{2}) · /gm)].map((m) => m[1]));
}

const read = (p) => (existsSync(p) ? readFileSync(p, "utf8") : null);

/** Every file of a bundle by its path, as text, or null for one that is not. */
function bundleFiles(dir, at = "") {
  return Object.assign({}, ...readdirSync(join(dir, at), { withFileTypes: true }).map((e) => {
    const rel = at ? `${at}/${e.name}` : e.name;
    if (e.isDirectory()) return bundleFiles(dir, rel);
    return { [rel]: /\.(?:html?|css|js|md|svg|json|txt)$/i.test(e.name) ? readFileSync(join(dir, rel), "utf8") : null };
  }));
}

/** Every built-in of a space, at any depth: {name, dir, bundle}. */
function items(space) {
  return catalogueCategories(join(ROOT, "content"), space).flatMap((c) =>
    c.items.map((dir) => ({ name: relative(join(ROOT, "content"), dir).split("\\").join("/"), dir, bundle: join(dir, "bundle") })),
  );
}

/** `--only <path>`: report only items whose content path starts with it (designs/<family>/<slug>), distinctness included when it names one. */
export function run({ only = null } = {}) {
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
    if (existsSync(join(it.bundle, "poster.html"))) {
      for (const f of checkPoster({ design: files.design, agents: read(join(it.bundle, "AGENTS.md")), files: bundleFiles(it.bundle) })) findings.push({ item: it.name, ...f });
    }
  }
  for (const f of checkDistinct(designs)) findings.push({ item: "designs", ...f });
  for (const it of items("templates")) {
    const manifest = JSON.parse(read(join(it.dir, "manifest.json")) ?? "{}");
    const entry = join(it.bundle, manifest.entry ?? "index.html");
    const format = entry.endsWith(".md") ? "markdown" : "html";
    const source = read(entry);
    for (const f of checkCopy(readerText(source, format))) findings.push({ item: it.name, ...f });
    for (const f of checkTemplate(source, format)) findings.push({ item: it.name, ...f });
  }
  for (const f of findings) if (!rules.has(f.rule)) throw new Error(`check-design-quality cites ${f.rule}, which design-rules.md does not define`);
  if (!only) return findings;
  const want = only.replace(/^content\//, "").replace(/\/+$/, "");
  return findings.filter((f) => f.item.startsWith(want) || (f.item === "designs" && f.message.includes(want)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const at = process.argv.indexOf("--only");
  const findings = run({ only: at > 0 ? process.argv[at + 1] : null });
  if (process.argv.includes("--json")) process.stdout.write(JSON.stringify(findings, null, 2) + "\n");
  else if (findings.length === 0) console.log("design quality: every built-in keeps the design rules");
  else {
    console.error(`design quality: ${findings.length} finding(s) (rules: ${relative(ROOT, RULES)})`);
    for (const f of findings) console.error(`  ${f.item}: ${f.rule} ${f.message}`);
  }
  process.exit(findings.length ? 1 : 0);
}
