// SPDX-License-Identifier: Apache-2.0
// A DESIGN.md read, linted and compiled into the files a document wears: _design/design.css, its fonts and its graphics (SPEC §25).

import { facetsOf, purposeOf, type DesignFacets } from "./facets";
import { posix } from "node:path";
import type { NextFile } from "../blobs";
import { DESIGN_LIB_VERSION, loadDesignLib } from "./load";
import { FONT_SHEETS, fontFaceCss, readFontSheet, type ShippedFont } from "./fonts";
import { looksLikeAddress } from "./fetches";
import { bikeshedRules, EXTERNAL_URL, FONT_NOT_SHIPPED } from "./rules";
import { readVoice, type Voice } from "./voice";
import { POSTER_RULE, POSTER_SOURCE, readPoster } from "./poster";
import { readSpecimen, SPECIMEN_SOURCE, type Specimen } from "./specimen";
import {
  COLOR_ROLES,
  deriveVocabulary,
  EFFECT_KINDS,
  NONE_IN_PRINT,
  NONE_REDUCED,
  printTypeDeclarations,
  swatchOf,
  URL_EFFECTS,
  vocabularyDeclarations,
  type DesignSwatch,
  type EffectProperty,
  type Vocabulary,
} from "./vocabulary";
import { EFFECTS_RULE, EFFECTS_SOURCE, GRAPHICS_HREF, keyframesCss, parseEffects, type DeclaredEffect } from "./effects";
import { GRAPHIC_MAX_BYTES, GRAPHICS_DIR, GRAPHICS_RULE, graphicProblem, logoCandidate } from "./graphics";
import type { DesignSystemState, Finding } from "./types";

/** Bumped when the bytes compiled from the same DESIGN.md change; recorded on every design version. */
export const DESIGN_COMPILER_VERSION = 2;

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
  /** The files a document wearing this design carries: `_design/design.css`, `_design/fonts/*` and `_design/graphics/*`. */
  output: NextFile[];
  /** Five colours and a family, kept on the version so a picker draws the design without loading it. */
  swatch: DesignSwatch | null;
  /** Ground, hue, type and energy, derived from its tokens, so a picker filters by them (facets.ts). */
  facets: DesignFacets | null;
  /** What its Purpose block says it is for, for a search to match. */
  purpose: string | null;
  /** Downloads beside the design's own page, through the library's emitters: DTCG and Tailwind. */
  exports: Array<{ rel: string; data: Buffer }>;
  voice: Voice | null;
  /** The sample words its page shows documents saying (specimen.json), neutral where it gives none. */
  specimen: Specimen;
  /** Whether it brings a poster of its own (poster.html) that its page opens on. */
  poster: boolean;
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

/** The design's own tokens, as the library's emitter names them, that may sit beside the vocabulary. */
function ownDeclarations(libDeclarations: ReadonlyArray<{ name: string; value: string }>, taken: ReadonlySet<string>): Array<[string, string]> {
  return libDeclarations
    .filter((d) => LIB_NAME.test(d.name) && !taken.has(`--${d.name}`) && !UNSAFE.test(d.value) && !looksLikeAddress(d.value))
    .map((d): [string, string] => [`--${d.name}`, d.value]);
}

/** An effect's value as the effects layer wrote it, where the only address is one the compiler wrote, to a graphic it copied. */
const COPIED = /url\("graphics\/[A-Za-z0-9_][A-Za-z0-9._/-]*"\)/g;
const isEffect = (name: string) => name in EFFECT_KINDS;
const safeEffect = (value: string) => !UNSAFE.test(value) && !/url\(|["'@\\]|\/\/|expression|attr\(|env\(/i.test(value.replace(COPIED, ""));
const safe = ([name, value]: [string, string]) => (isEffect(name) ? safeEffect(value) : !UNSAFE.test(value));

/** The stylesheet. Every value in it was validated against its type; the guard below is the second lock. */
export function designCss(
  vocabulary: Vocabulary,
  fonts: readonly ShippedFont[],
  libDeclarations: ReadonlyArray<{ name: string; value: string }>,
): string {
  const light = vocabularyDeclarations(vocabulary, "light");
  const own = ownDeclarations(libDeclarations, new Set(light.map(([n]) => n)));
  const all = [...light, ...own].filter(safe);
  const parts = [
    "/* Compiled by Bikeshed from a DESIGN.md. Change the design and restyle, rather than this file. */",
  ];
  if (fonts.length) parts.push(fontFaceCss(fonts));
  // Registered as addresses, so each resolves beside this stylesheet, not beside the page that reads it (URL_EFFECTS).
  parts.push(URL_EFFECTS.map((p) => block(`@property ${p}`, [["syntax", '"<url> | none"'], ["inherits", "true"], ["initial-value", "none"]])).join("\n"));
  parts.push(block(":root", [["color-scheme", vocabulary.colors.dark ? "light dark" : "light"], ...all]));
  if (vocabulary.effects.keyframes.length) parts.push(keyframesCss(vocabulary.effects.keyframes));
  // A colour of the author's own beside the vocabulary, `--color-X`, has its dark
  // value as `--color-dark-X`: the dark scheme puts that in its place, as it does
  // for the vocabulary's, and print puts the light one back.
  const ownColors = own.filter(([n]) => n.startsWith("--color-") && !n.startsWith("--color-dark-"));
  const ownDark = new Map(own.filter(([n]) => n.startsWith("--color-dark-")).map(([n, v]) => [`--color-${n.slice("--color-dark-".length)}`, v]));
  const scheme: Array<[string, string]> = [];
  const printLight: Array<[string, string]> = [];
  if (vocabulary.colors.dark) {
    const dark = [
      ...vocabularyDeclarations(vocabulary, "dark"),
      ...ownColors.flatMap(([n]): Array<[string, string]> => (ownDark.has(n) ? [[n, ownDark.get(n) as string]] : [])),
    ].filter(safe);
    parts.push(`@media (prefers-color-scheme: dark) {\n${block(":root", [["color-scheme", "dark"], ...dark], "  ")}\n}`);
    // Paper is light: what the dark scheme changed goes back, but what paper has no use for stays off.
    const darkened = new Set(Object.keys(vocabulary.effects.dark));
    scheme.push(["color-scheme", "light"]);
    printLight.push(
      ...light.filter(([n]) => n.startsWith("--color-") || (darkened.has(n) && !NONE_IN_PRINT.includes(n as EffectProperty))),
      ...ownColors.filter(([n]) => ownDark.has(n)),
    );
  }
  // Every design prints: exactly the colours it shows, no depth or motion, and type in points from its own sizes.
  const exact: Array<[string, string]> = [["-webkit-print-color-adjust", "exact"], ["print-color-adjust", "exact"]];
  const flat = NONE_IN_PRINT.map((p): [string, string] => [p, "none"]);
  const print = [...scheme, ...exact, ...printLight, ...flat, ...printTypeDeclarations(vocabulary)].filter(safe);
  parts.push(`@media print {\n${block(":root", print, "  ")}\n}`);
  const still: Array<[string, string]> = [["--duration-fast", "0ms"], ["--duration-normal", "0ms"], ...NONE_REDUCED.map((p): [string, string] => [p, "none"])];
  parts.push(`@media (prefers-reduced-motion: reduce) {\n${block(":root", still, "  ")}\n}`);
  // Figures that read as figures in a face whose default is old-style: lining in headings and captions, lining and
  // tabular in tables, so a 0 is never an O and a column of totals lines up (D-28). No specificity, so a page's own rule wins.
  parts.push(":where(h1, h2, h3, h4, h5, h6, caption) {\n  font-variant-numeric: lining-nums;\n}\n:where(table) {\n  font-variant-numeric: lining-nums;\n}\n:where(td, th)[style*=\"text-align:right\"], :where(td, th)[align=\"right\"] {\n  font-variant-numeric: lining-nums tabular-nums;\n}");
  return `${parts.join("\n\n")}\n`;
}

/**
 * The effects layer laid over the vocabulary's flat defaults, and the
 * graphics it and the logo bring, each checked, as the files a document
 * carries. A graphic that fails its check is an error, is not copied, and
 * takes the declarations that name it with it.
 */
function applyEffects(
  vocabulary: Vocabulary,
  text: string | undefined,
  files: DesignInput["files"],
  colors: ReadonlySet<string>,
  findings: Finding[],
): NextFile[] {
  const fileSet = new Set(files.keys());
  const parsed = text === undefined ? null : parseEffects(text, { files: fileSet, colors });
  if (parsed) findings.push(...parsed.findings);
  const wanted = new Set(parsed?.images ?? []);
  const logo = parsed?.namedLight.has("--logo") ? null : logoCandidate(fileSet);
  if (logo) wanted.add(logo);

  const failed = new Set<string>();
  const output: NextFile[] = [];
  for (const rel of [...wanted].sort()) {
    const f = files.get(rel);
    const problem = Buffer.isBuffer(f)
      ? graphicProblem(rel, f)
      : f && f.size > GRAPHIC_MAX_BYTES
        ? `${rel} is ${Math.ceil(f.size / 1024)} KB; a design's graphic is at most ${GRAPHIC_MAX_BYTES / 1024} KB`
        : `${rel} could not be read, so it could not be checked`;
    if (problem || !Buffer.isBuffer(f)) {
      failed.add(rel);
      findings.push({ severity: "error", rule: GRAPHICS_RULE, path: rel, message: `${problem}. A design's graphics reach other people's documents, so each is checked before it does.` });
      continue;
    }
    output.push({ rel: `${GRAPHICS_DIR}/${rel}`, data: f });
  }

  const kept = (d: DeclaredEffect) => d.images.every((i) => !failed.has(i));
  for (const [p, d] of parsed?.light ?? []) if (kept(d)) vocabulary.effects.light[p] = d.value;
  if (logo && !failed.has(logo)) vocabulary.effects.light["--logo"] = `url("${GRAPHICS_HREF}${logo}")`;
  // A design that names no logo for dark grounds shows its logo there. The
  // property is registered with a default of none, so a template's
  // var(--logo-dark, var(--logo)) never falls back by itself, and the logo
  // would vanish in the dark scheme. On a coloured ground there is no such
  // default: a logo drawn in the primary colour would vanish there instead.
  if (vocabulary.effects.light["--logo-dark"] === "none" && vocabulary.effects.light["--logo"] !== "none") {
    vocabulary.effects.light["--logo-dark"] = vocabulary.effects.light["--logo"];
  }
  if (parsed?.dark.size) {
    if (vocabulary.colors.dark) {
      for (const [p, d] of parsed.dark) if (kept(d)) vocabulary.effects.dark[p] = d.value;
    } else {
      findings.push({ severity: "warning", rule: EFFECTS_RULE, path: EFFECTS_SOURCE, message: `${EFFECTS_SOURCE} has a dark block, but the DESIGN.md has no dark colours (colors.dark), so the design has no dark scheme to use it in.` });
    }
  }
  vocabulary.effects.keyframes = parsed?.keyframes ?? [];
  return output;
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
  for (const rel of [VOICE_SOURCE, AGENTS_SOURCE, POSTER_SOURCE]) {
    const t = textOf(rel);
    if (t !== undefined) texts.set(rel, t);
  }
  const voiceText = textOf(VOICE_SOURCE);
  const voice = voiceText === undefined ? null : readVoice(voiceText);
  for (const p of voice?.problems ?? []) findings.push({ severity: "warning", rule: "bikeshed/voice", path: VOICE_SOURCE, message: p });
  const specimen = readSpecimen(textOf(SPECIMEN_SOURCE));
  for (const p of specimen.problems) findings.push({ severity: "warning", rule: "bikeshed/specimen", path: SPECIMEN_SOURCE, message: p });

  const base = {
    fonts,
    voice,
    specimen: specimen.specimen,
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
    return { ...base, name: "", description: null, findings, summary: summarize(findings), blocking: true, hasTokens: false, system: null, vocabulary: null, css: "", output: [], swatch: null, facets: null, purpose: null, exports: [], poster: false, documentSections: [] };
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
  const libDeclarations = emitted.success ? emitted.data.declarations : [];
  // The colours a value in effects.css may name: the vocabulary's, and the design's own beside it.
  const colors = new Set([
    ...COLOR_ROLES.map((r) => `--color-${r}`),
    ...ownDeclarations(libDeclarations, new Set()).map(([n]) => n).filter((n) => n.startsWith("--color-") && !n.startsWith("--color-dark-")),
  ]);
  const graphics = applyEffects(vocabulary, textOf(EFFECTS_SOURCE), input.files, colors, findings);
  const css = designCss(vocabulary, fonts, libDeclarations);
  const output = [
    { rel: DESIGN_CSS, data: Buffer.from(css, "utf8") },
    // Two faces may share one file, which is written once: a version that lists a path twice is refused whole when it is read.
    ...fonts.filter((f, i) => fonts.findIndex((g) => g.file === f.file) === i).map((f): NextFile => {
      const file = input.files.get(f.source);
      const rel = `${DESIGN_DIR}/fonts/${f.file}`;
      return Buffer.isBuffer(file) ? { rel, data: file } : { rel, size: file?.size ?? 0, sha256: file?.sha256 ?? "" };
    }),
    ...graphics,
  ];
  // Last, because a poster may use what was compiled as well as what the author wrote.
  const posterFile = input.files.get(POSTER_SOURCE);
  const written = new Set(output.map((f) => f.rel));
  const poster = Buffer.isBuffer(posterFile) ? readPoster(posterFile, (path) => fileSet.has(path) || written.has(path)) : null;
  for (const p of poster?.problems ?? []) findings.push({ severity: "warning", rule: POSTER_RULE, path: POSTER_SOURCE, message: p });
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
    swatch: swatchOf(vocabulary),
    facets: facetsOf(vocabulary, input.source),
    purpose: purposeOf(input.source),
    poster: poster?.shown ?? false,
    documentSections: report.documentSections,
  };
}
