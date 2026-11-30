// SPDX-License-Identifier: Apache-2.0
// The fonts a design ships: its @font-face rules, read strictly and written again (SPEC §25).

import { posix } from "node:path";
import { familyList } from "./vocabulary";

/**
 * A design ships a font as a file in its own bundle and an `@font-face` rule
 * naming it, in `fonts.css` at its root or in `fonts/`. Only `@font-face`
 * blocks are read, and only the descriptors below; everything else in the
 * file is ignored. Each rule is written out again from its parsed parts, so
 * nothing the author typed reaches a document's stylesheet except a family
 * name, a weight, a style, a range and a scale, each checked, and a font file
 * of ours. The scale, `size-adjust`, lets a wide face set at the size its
 * neighbours do without shrinking every token that names it.
 */

export const FONT_SHEETS = ["fonts.css", "fonts/fonts.css"];
const FONT_FILE = /\.(woff2|woff)$/i;

export interface ShippedFont {
  family: string;
  /** The font file's path in the design's bundle. */
  source: string;
  /** Its name under `_design/fonts/`. */
  file: string;
  format: "woff2" | "woff";
  weight: string;
  style: "normal" | "italic";
  unicodeRange?: string;
  /** `size-adjust`, a percentage from 50% to 200%. */
  sizeAdjust?: string;
}

export interface FontProblem {
  severity: "error" | "warning";
  message: string;
}

const WEIGHT = /^(?:[1-9]\d{0,2}|1000)(?:\s+(?:[1-9]\d{0,2}|1000))?$/;
const SCALE = /^(?:[5-9]\d|1\d\d|200)(?:\.\d{1,2})?%$/;
const RANGE = /^U\+[0-9A-Fa-f?]{1,6}(?:-[0-9A-Fa-f]{1,6})?(?:\s*,\s*U\+[0-9A-Fa-f?]{1,6}(?:-[0-9A-Fa-f]{1,6})?)*$/;

export function readFontSheet(sheetPath: string, css: string, files: ReadonlySet<string>): { fonts: ShippedFont[]; problems: FontProblem[] } {
  const fonts: ShippedFont[] = [];
  const problems: FontProblem[] = [];
  const dir = posix.dirname(sheetPath);
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const block of text.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
    const decl = new Map<string, string>();
    for (const part of block[1].split(";")) {
      const i = part.indexOf(":");
      if (i > 0) decl.set(part.slice(0, i).trim().toLowerCase(), part.slice(i + 1).trim());
    }
    const family = familyList(decl.get("font-family"))[0];
    const src = decl.get("src") ?? "";
    const urls = [...src.matchAll(/url\(\s*(["']?)([^"')]+)\1\s*\)/g)].map((m) => m[2].trim());
    if (!family) {
      problems.push({ severity: "warning", message: `${sheetPath}: an @font-face rule names no usable font-family, so it is left out.` });
      continue;
    }
    const local = urls.find((u) => !/^[a-z][a-z0-9+.-]*:|^\/\//i.test(u) && FONT_FILE.test(u));
    if (urls.some((u) => /^[a-z][a-z0-9+.-]*:|^\/\//i.test(u))) {
      problems.push({ severity: "error", message: `${sheetPath}: the @font-face rule for ${family} loads a font from another site. A design ships its fonts as files of its own.` });
    }
    if (!local) {
      problems.push({ severity: "warning", message: `${sheetPath}: the @font-face rule for ${family} names no .woff2 or .woff file of this design, so it is left out.` });
      continue;
    }
    const source = posix.normalize(posix.join(dir, local));
    if (source.startsWith("../") || source === ".." || posix.isAbsolute(source)) {
      problems.push({ severity: "error", message: `${sheetPath}: ${local} is outside the design.` });
      continue;
    }
    if (!files.has(source)) {
      problems.push({ severity: "warning", message: `${sheetPath}: ${source} is not a file of this design, so ${family} is left out.` });
      continue;
    }
    const weight = (decl.get("font-weight") ?? "400").replace(/\s+/g, " ").trim();
    const style = (decl.get("font-style") ?? "normal").trim().toLowerCase();
    const range = decl.get("unicode-range")?.trim();
    const scale = decl.get("size-adjust")?.trim();
    const file = posix.basename(source);
    if (fonts.some((f) => f.file === file && f.source !== source)) {
      problems.push({ severity: "warning", message: `${sheetPath}: two font files are named ${file}; the second is left out.` });
      continue;
    }
    fonts.push({
      family,
      source,
      file,
      format: /\.woff2$/i.test(file) ? "woff2" : "woff",
      weight: WEIGHT.test(weight) ? weight : "400",
      style: style === "italic" ? "italic" : "normal",
      ...(range && RANGE.test(range) ? { unicodeRange: range } : {}),
      ...(scale && SCALE.test(scale) && parseFloat(scale) <= 200 ? { sizeAdjust: scale } : {}),
    });
  }
  return { fonts, problems };
}

export function fontFaceCss(fonts: readonly ShippedFont[]): string {
  return fonts
    .map((f) =>
      [
        "@font-face {",
        `  font-family: "${f.family}";`,
        `  src: url("fonts/${encodeURI(f.file)}") format("${f.format}");`,
        `  font-weight: ${f.weight};`,
        `  font-style: ${f.style};`,
        "  font-display: swap;",
        ...(f.unicodeRange ? [`  unicode-range: ${f.unicodeRange};`] : []),
        ...(f.sizeAdjust ? [`  size-adjust: ${f.sizeAdjust};`] : []),
        "}",
      ].join("\n"),
    )
    .join("\n");
}
