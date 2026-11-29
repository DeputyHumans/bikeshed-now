// SPDX-License-Identifier: Apache-2.0
// A DESIGN.md read, linted and compiled into the files a document wears: _design/design.css and its fonts (SPEC §25).

import { posix } from "node:path";
import type { NextFile } from "../blobs";
import { DESIGN_LIB_VERSION, loadDesignLib } from "./load";
import { FONT_SHEETS, fontFaceCss, readFontSheet, type ShippedFont } from "./fonts";
import { looksLikeAddress } from "./fetches";
import { bikeshedRules, EXTERNAL_URL, FONT_NOT_SHIPPED } from "./rules";
import { readVoice, type Voice } from "./voice";
import { deriveVocabulary, vocabularyDeclarations, type Vocabulary } from "./vocabulary";
import type { DesignSystemState, Finding } from "./types";

/** Bumped when the bytes compiled from the same DESIGN.md change; recorded on every design version. */
export const DESIGN_COMPILER_VERSION = 1;

export const DESIGN_SOURCE = "DESIGN.md";
export { DESIGN_DIR } from "../markdown/theme";
import { DESIGN_DIR } from "../markdown/theme";
export const DESIGN_CSS = "_design/design.css";
export const VOICE_SOURCE = "VOICE.md";
export const AGENTS_SOURCE = "AGENTS.md";

export interface DesignInput {
  /** The DESIGN.md as written. */
  source: string;
  /**
   * Every file of the design, by its path from DESIGN.md's folder: its bytes,
   * or for a file already stored and not read here (a font, a logo), its size
   * and hash, which is all a compiled copy of it needs.
   */
  files: ReadonlyMap<string, Buffer | { size: number; sha256: string }>;
}

export interface CompiledDesign {
  name: string;
  description: string | null;
  findings: Finding[];
  summary: { errors: number; warnings: number; infos: number };
  /** An error stands between this design and any document: it cannot be applied until fixed. */
  blocking: boolean;
  /** Whether the DESIGN.md defines any token. Without one it is an ordinary Markdown page. */
  hasTokens: boolean;
  system: DesignSystemState | null;
  vocabulary: Vocabulary | null;
  fonts: ShippedFont[];
  css: string;
  /** The files a document wearing this design carries: `_design/design.css` and `_design/fonts/*`. */
  output: NextFile[];
  /** Downloads beside the design's own page, through the library's emitters: DTCG and Tailwind. */
  exports: Array<{ rel: string; data: Buffer }>;
  voice: Voice | null;
  documentSections: Array<{ heading: string; content: string }>;
  lib: string;
  compiler: number;
}

const UNSAFE = /[;{}<>\\]|\/\*|\*\/|[\u0000-\u001f]/;
const LIB_NAME = /^[a-z0-9][a-z0-9-]{0,127}$/;

function summarize(findings: readonly Finding[]) {
  const s = { errors: 0, warnings: 0, infos: 0 };
  for (const f of findings) {
    if (f.severity === "error") s.errors++;
    else if (f.severity === "warning") s.warnings++;
    else s.infos++;
  }
  return s;
}

function block(selector: string, declarations: ReadonlyArray<[string, string]>, indent = ""): string {
  const body = declarations.map(([n, v]) => `${indent}  ${n}: ${v};`).join("\n");
  return `${indent}${selector} {\n${body}\n${indent}}`;
}

/** The stylesheet. Every value in it was validated against its type; the guard below is the second lock. */
export function designCss(
  vocabulary: Vocabulary,
  fonts: readonly ShippedFont[],
  libDeclarations: ReadonlyArray<{ name: string; value: string }>,
): string {
  const light = vocabularyDeclarations(vocabulary, "light");
  const taken = new Set(light.map(([n]) => n));
  const own = libDeclarations
    .filter((d) => LIB_NAME.test(d.name) && !taken.has(`--${d.name}`) && !UNSAFE.test(d.value) && !looksLikeAddress(d.value))
    .map((d): [string, string] => [`--${d.name}`, d.value]);
  const all = [...light, ...own].filter(([, v]) => !UNSAFE.test(v));
  const parts = [
    "/* Compiled by Bikeshed from a DESIGN.md. Change the design and restyle, rather than this file. */",
  ];
  if (fonts.length) parts.push(fontFaceCss(fonts));
  parts.push(block(":root", [["color-scheme", vocabulary.colors.dark ? "light dark" : "light"], ...all]));
  // A colour of the author's own beside the vocabulary, `--color-X`, has its dark
  // value as `--color-dark-X`: the dark scheme puts that in its place, as it does
  // for the vocabulary's, and print puts the light one back.
  const ownColors = own.filter(([n]) => n.startsWith("--color-") && !n.startsWith("--color-dark-"));
  const ownDark = new Map(own.filter(([n]) => n.startsWith("--color-dark-")).map(([n, v]) => [`--color-${n.slice("--color-dark-".length)}`, v]));
  if (vocabulary.colors.dark) {
    const dark = [
      ...vocabularyDeclarations(vocabulary, "dark"),
      ...ownColors.flatMap(([n]): Array<[string, string]> => (ownDark.has(n) ? [[n, ownDark.get(n) as string]] : [])),
    ].filter(([, v]) => !UNSAFE.test(v));
    parts.push(`@media (prefers-color-scheme: dark) {\n${block(":root", [["color-scheme", "dark"], ...dark], "  ")}\n}`);
    const printLight = [...light.filter(([n]) => n.startsWith("--color-")), ...ownColors.filter(([n]) => ownDark.has(n))];
    parts.push(`@media print {\n${block(":root", [["color-scheme", "light"], ...printLight], "  ")}\n}`);
  }
  parts.push(`@media (prefers-reduced-motion: reduce) {\n${block(":root", [["--duration-fast", "0ms"], ["--duration-normal", "0ms"]], "  ")}\n}`);
  return `${parts.join("\n\n")}\n`;
}

function hasAnyToken(ds: DesignSystemState): boolean {
  return ds.colors.size + ds.typography.size + ds.rounded.size + ds.spacing.size + (ds.motion?.size ?? 0) + ds.components.size > 0;
}

export async function compileDesign(input: DesignInput): Promise<CompiledDesign> {
  const lib = await loadDesignLib();
  const fileSet = new Set(input.files.keys());
  const textOf = (rel: string) => {
    const f = input.files.get(rel);
    return Buffer.isBuffer(f) ? f.toString("utf8") : undefined;
  };
  const findings: Finding[] = [];

  const fonts: ShippedFont[] = [];
  const texts = new Map<string, string>();
  for (const sheet of FONT_SHEETS) {
    const css = textOf(sheet);
    if (css === undefined) continue;
    texts.set(sheet, css);
    const read = readFontSheet(sheet, css, fileSet);
    fonts.push(...read.fonts.filter((f) => !fonts.some((g) => g.file === f.file)));
    for (const p of read.problems) findings.push({ severity: p.severity, rule: p.severity === "error" ? EXTERNAL_URL : FONT_NOT_SHIPPED, path: sheet, message: p.message });
  }
  for (const rel of [VOICE_SOURCE, AGENTS_SOURCE]) {
    const t = textOf(rel);
    if (t !== undefined) texts.set(rel, t);
  }
  const voiceText = textOf(VOICE_SOURCE);
  const voice = voiceText === undefined ? null : readVoice(voiceText);
  for (const p of voice?.problems ?? []) findings.push({ severity: "warning", rule: "bikeshed/voice", path: VOICE_SOURCE, message: p });

  const base = {
    fonts,
    voice,
    lib: DESIGN_LIB_VERSION,
    compiler: DESIGN_COMPILER_VERSION,
  };

  let report;
  try {
    report = lib.lint(input.source, {
      rules: [...lib.DEFAULT_RULES, ...bikeshedRules({ source: input.source, texts, shipped: new Set(fonts.map((f) => f.family.toLowerCase())), contrast: lib.contrastRatio })],
    });
  } catch (e) {
    findings.unshift({ severity: "error", rule: "bikeshed/unreadable", path: DESIGN_SOURCE, message: `This DESIGN.md could not be read: ${(e as Error).message.split("\n")[0].slice(0, 300)}` });
    return { ...base, name: "", description: null, findings, summary: summarize(findings), blocking: true, hasTokens: false, system: null, vocabulary: null, css: "", output: [], exports: [], documentSections: [] };
  }
  const ds = report.designSystem;
  const vocabulary = deriveVocabulary(ds, lib.contrastRatio);
  // A colour the vocabulary reads is used, even when no component names it, so the
  // library's orphaned-token warning about it would send an author after nothing.
  const consumed = new Set(vocabulary.used);
  // So is an author's own dark colour whose light one exists: the dark scheme puts it in that one's place.
  const colorNames = new Set([...(ds.colors?.keys?.() ?? [])].map(String));
  for (const name of colorNames) if (name.startsWith("dark.") && colorNames.has(name.slice("dark.".length))) consumed.add(`colors.${name}`);
  findings.unshift(...report.findings.filter((f) => !(f.rule === "orphaned-tokens" && f.path && consumed.has(f.path))));

  // The library checks a reference's shape; whether its target exists is a question about this
  // design's files, never about the server's disk, so it is answered here (ADR 0044).
  for (const ref of ds.externalReferences ?? []) {
    const path = posix.normalize(ref.path);
    if (path.startsWith("../") || path === ".." || posix.isAbsolute(path)) continue;
    if (!fileSet.has(path)) {
      findings.push({ severity: "warning", rule: "broken-ref", path: ref.section ?? DESIGN_SOURCE, message: `External reference \`${ref.raw}\` does not exist.` });
    }
  }

  const hasTokens = hasAnyToken(ds);
  if (!hasTokens) {
    // The library reads front matter it cannot parse as a warning and no tokens. A design is
    // nothing without them, so here that is the error, carrying the library's own words.
    const why = report.findings.find((f) => f.severity === "warning" && !f.rule)?.message.split("\n")[0];
    findings.unshift({ severity: "error", rule: "bikeshed/no-tokens", path: DESIGN_SOURCE, message: `This DESIGN.md defines no tokens, so it is not a design system yet.${why ? ` Its front matter could not be read: ${why}` : ""}` });
  }
  const emitted = new lib.CssVarsEmitterHandler().execute(ds);
  const css = designCss(vocabulary, fonts, emitted.success ? emitted.data.declarations : []);
  const output = [
    { rel: DESIGN_CSS, data: Buffer.from(css, "utf8") },
    ...fonts.map((f): NextFile => {
      const file = input.files.get(f.source);
      const rel = `${DESIGN_DIR}/fonts/${f.file}`;
      return Buffer.isBuffer(file) ? { rel, data: file } : { rel, size: file?.size ?? 0, sha256: file?.sha256 ?? "" };
    }),
  ];
  const downloads: Array<{ rel: string; data: Buffer }> = [];
  if (hasTokens) {
    const json = (v: unknown) => Buffer.from(`${JSON.stringify(v, null, 2)}\n`, "utf8");
    const dtcg = new lib.DtcgEmitterHandler().execute(ds);
    if (dtcg.success) downloads.push({ rel: "exports/tokens.json", data: json(dtcg.data) });
    const v4 = new lib.TailwindV4EmitterHandler().execute(ds);
    if (v4.success) downloads.push({ rel: "exports/tailwind.css", data: Buffer.from(lib.serializeTailwindV4((v4.data as { theme: unknown }).theme), "utf8") });
    const v3 = new lib.TailwindEmitterHandler().execute(ds);
    if (v3.success) downloads.push({ rel: "exports/tailwind.config.json", data: json(v3.data) });
  }
  return {
    ...base,
    exports: downloads,
    name: ds.name?.trim().slice(0, 200) ?? "",
    description: ds.description?.trim().slice(0, 1000) || null,
    findings,
    summary: summarize(findings),
    blocking: findings.some((f) => f.severity === "error"),
    hasTokens,
    system: ds,
    vocabulary,
    css,
    output,
    documentSections: report.documentSections,
  };
}
