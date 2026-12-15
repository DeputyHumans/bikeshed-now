// SPDX-License-Identifier: Apache-2.0
// A design system's version: its sources, compiled files, downloads and the page Bikeshed writes for it (SPEC §25).

import type { DesignFacets } from "./facets";
import * as admin from "firebase-admin";
import { bucketName } from "../../config";
import { inHand, type NextFile } from "../blobs";
import type { ListedFile } from "../hash";
import { compileBundle, type CompiledBundle } from "../publish";
import { blobKey } from "../storage";
import type { DocId } from "../address";
import { resolveEntry, type ExtractedBundle } from "../bundle";
import { AGENTS_SOURCE, compileDesign, DESIGN_DIR, DESIGN_SOURCE, VOICE_SOURCE, type CompiledDesign } from "./compile";
import { EFFECTS_SOURCE } from "./effects";
import { FONT_SHEETS } from "./fonts";
import { GRAPHIC_MAX_BYTES, wantedGraphics } from "./graphics";
import { POSTER_SOURCE } from "./poster";
import { renderDesignPreview } from "./preview";
import { SPECIMEN_SOURCE } from "./specimen";
import type { DesignSwatch } from "./vocabulary";
import { splitFrontMatter } from "./voice";

/**
 * What a design's version records about itself: the source it was compiled
 * from, by which library and compiler, and how its checks came out. The
 * document's `kind` says it is a design; this says how this version was made.
 * Its swatch is what a picker draws for it, carried to the document's summary
 * (`latest.swatch`), so a list draws a design and reads none of its bytes.
 */
export interface DesignVersion {
  source: string;
  lib: string;
  compiler: number;
  name: string;
  errors: number;
  warnings: number;
  swatch?: DesignSwatch;
  facets?: DesignFacets;
  purpose?: string;
}

/** The files Bikeshed writes into a design's version, never the author's. */
const WRITTEN = (rel: string) => rel === "index.html" || rel.toLowerCase() === "index.html" || rel.startsWith(`${DESIGN_DIR}/`) || rel.startsWith("exports/");

/** The text files the compiler reads, so a revision fetches only these from the store, and the graphics it checks. */
const READ = new Set([DESIGN_SOURCE, VOICE_SOURCE, AGENTS_SOURCE, EFFECTS_SOURCE, SPECIMEN_SOURCE, POSTER_SOURCE, ...FONT_SHEETS]);

export interface ReadBlob {
  file(name: string): { download(): Promise<[Buffer]> };
}

export type DesignBundle = CompiledBundle & { design: DesignVersion; compiled: CompiledDesign };

export async function compileDesignBundle(input: {
  files: readonly NextFile[];
  fallbackTitle: string;
  /** The document whose stored files a revision's carried files name. */
  docId?: DocId;
  bucket?: ReadBlob;
}): Promise<DesignBundle | { error: string; findings?: CompiledDesign["findings"] }> {
  const byRel = new Map<string, NextFile>();
  for (const f of input.files) {
    // One spelling of the source, whatever case it arrived in.
    const rel = f.rel.toLowerCase() === "design.md" ? DESIGN_SOURCE : f.rel;
    if (!WRITTEN(rel)) byRel.set(rel, { ...f, rel });
  }
  if (!byRel.has(DESIGN_SOURCE)) return { error: "a design system needs a DESIGN.md at its root" };

  // Only a revision, whose carried files are stored, reads the bucket.
  let bucket = input.bucket;
  const given = new Map<string, Buffer | { size: number; sha256: string }>();
  const fetch = async (rel: string, f: ListedFile) => {
    bucket ??= admin.storage().bucket(bucketName()) as unknown as ReadBlob;
    const [data] = await bucket.file(blobKey(input.docId as DocId, f.sha256)).download();
    given.set(rel, data);
  };
  for (const [rel, f] of byRel) {
    if (inHand(f)) given.set(rel, f.data);
    else if (READ.has(rel) && input.docId) await fetch(rel, f);
    else given.set(rel, { size: f.size, sha256: f.sha256 });
  }
  // A graphic is checked byte by byte before it reaches a document, so a carried one is read too.
  const effects = given.get(EFFECTS_SOURCE);
  for (const rel of wantedGraphics(Buffer.isBuffer(effects) ? effects.toString("utf8") : undefined, byRel.keys())) {
    const f = byRel.get(rel);
    if (f && !inHand(f) && f.size <= GRAPHIC_MAX_BYTES && input.docId) await fetch(rel, f);
  }
  const sourceBytes = given.get(DESIGN_SOURCE);
  if (!Buffer.isBuffer(sourceBytes)) return { error: "the DESIGN.md could not be read" };
  const source = sourceBytes.toString("utf8");

  const compiled = await compileDesign({ source, files: given });
  if (!compiled.hasTokens) {
    return { error: compiled.findings.find((f) => f.rule === "bikeshed/no-tokens")?.message ?? "this DESIGN.md defines no tokens", findings: compiled.findings };
  }
  const page = renderDesignPreview({ compiled, source, files: [...given.keys()] });
  const files: NextFile[] = [...byRel.values(), ...compiled.output, ...compiled.exports, { rel: "index.html", data: Buffer.from(page, "utf8") }];
  return {
    files,
    entry: "index.html",
    sourceEntry: DESIGN_SOURCE,
    format: "html",
    title: compiled.name || input.fallbackTitle,
    ...(compiled.description ? { description: compiled.description.slice(0, 300) } : {}),
    design: {
      source: DESIGN_SOURCE,
      lib: compiled.lib,
      compiler: compiled.compiler,
      name: compiled.name,
      errors: compiled.summary.errors,
      warnings: compiled.summary.warnings,
      ...(compiled.swatch ? { swatch: compiled.swatch } : {}),
      ...(compiled.facets ? { facets: compiled.facets } : {}),
      ...(compiled.purpose ? { purpose: compiled.purpose } : {}),
    },
    compiled,
  };
}

/** True when a DESIGN.md tries to be a design: it opens with front matter, or the caller said so. */
function meansDesign(source: string): boolean {
  return splitFrontMatter(source).frontMatter !== null;
}

/**
 * An upload compiled for its first version: a design system when it is one,
 * a page otherwise. A root DESIGN.md with front matter is a design, and one
 * whose front matter defines no tokens is refused with the reason; one with
 * none is prose, and the bundle is read again as if it were not there.
 *
 * `entry` is the page, given rather than found, as a sync pass knows it from
 * where GitHub has it (SPEC §27): one of the files, an HTML or Markdown page,
 * or with `asDesign` the DESIGN.md at the root. Nothing else is guessed.
 */
export async function compileUpload(
  extracted: ExtractedBundle,
  fallbackTitle: string,
  opts: { asDesign?: boolean; entry?: string } = {},
): Promise<CompiledBundle | { error: string }> {
  if (opts.entry !== undefined) {
    const given = opts.entry;
    if (!extracted.files.some((f) => f.rel === given)) return { error: `${given} is not one of its files` };
    const format = opts.asDesign ? (given.toLowerCase() === "design.md" ? "design" : null) : pageFormat(given);
    if (!format) return { error: opts.asDesign ? `a design system's page is its DESIGN.md, not ${given}` : `${given} is not an HTML or Markdown page` };
    extracted = { ...extracted, entry: given, format };
  }
  if (extracted.format !== "design") {
    if (opts.asDesign) return { error: "a design system is published from a DESIGN.md with tokens in its front matter" };
    return compileBundle({ ...extracted, format: extracted.format }, fallbackTitle);
  }
  const entry = extracted.files.find((f) => f.rel === extracted.entry);
  const text = entry?.data.toString("utf8") ?? "";
  if (!opts.asDesign && !meansDesign(text)) {
    const again = resolveEntry(extracted.files, { design: false });
    if (!again || again.format === "design") return { error: "no index.html, index.md, or single source file found in the bundle" };
    return compileBundle({ files: extracted.files, entry: again.entry, format: again.format }, fallbackTitle);
  }
  const made = await compileDesignBundle({ files: extracted.files, fallbackTitle });
  if ("error" in made) return { error: made.error };
  return made;
}

/** The format of a page by its name, or null for a file that is no page. */
function pageFormat(rel: string): "html" | "markdown" | null {
  return /\.html?$/i.test(rel) ? "html" : /\.(md|markdown)$/i.test(rel) ? "markdown" : null;
}

/** What an agent is told about a design it published: its checks, so it can fix and publish again. */
export function designResult(bundle: CompiledBundle): {
  checks?: { name: string; errors: number; warnings: number; findings: Array<{ severity: string; rule?: string; path?: string; message: string }> };
} {
  const compiled = (bundle as Partial<DesignBundle>).compiled;
  if (!bundle.design || !compiled) return {};
  return {
    checks: {
      name: bundle.design.name,
      errors: bundle.design.errors,
      warnings: bundle.design.warnings,
      findings: compiled.findings
        .filter((f) => f.severity !== "info")
        .map((f) => ({ severity: f.severity, ...(f.rule ? { rule: f.rule } : {}), ...(f.path ? { path: f.path } : {}), message: f.message })),
    },
  };
}

export function isDesignVersion(v: { design?: unknown } | null | undefined): boolean {
  return !!v && typeof v.design === "object" && v.design !== null;
}
