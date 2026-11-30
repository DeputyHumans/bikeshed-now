// SPDX-License-Identifier: Apache-2.0
// A container query styles what is inside its container, never the container itself (SPEC §10).

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const STYLES = __dirname;
const sheets = readdirSync(STYLES)
  .filter((f) => f.endsWith(".css"))
  .map((f) => ({ file: f, css: readFileSync(join(STYLES, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "") }));

/** The body of every `@container … { … }` block, braces balanced. */
function containerBlocks(css: string): string[] {
  const out: string[] = [];
  for (const m of css.matchAll(/@container[^{]*\{/g)) {
    let depth = 1;
    let i = (m.index ?? 0) + m[0].length;
    const start = i;
    while (i < css.length && depth > 0) {
      if (css[i] === "{") depth++;
      else if (css[i] === "}") depth--;
      i++;
    }
    out.push(css.slice(start, i - 1));
  }
  return out;
}

const selectorsOf = (rules: string) => [...rules.matchAll(/([^{}]+)\{[^{}]*\}/g)].flatMap((r) => r[1].split(",").map((s) => s.trim()));

describe("container queries", () => {
  it("never restyle the element that is their container, which a browser ignores", () => {
    const containers = new Set(
      sheets.flatMap(({ css }) => [...css.matchAll(/([^{}]+)\{[^{}]*container-type\s*:[^{}]*\}/g)].flatMap((r) => r[1].split(",").map((s) => s.trim()))),
    );
    expect(containers.size).toBeGreaterThan(0);
    const offending = sheets.flatMap(({ file, css }) =>
      containerBlocks(css)
        .flatMap(selectorsOf)
        .filter((sel) => containers.has(sel))
        .map((sel) => `${file}: ${sel}`),
    );
    expect(offending).toEqual([]);
  });
});
