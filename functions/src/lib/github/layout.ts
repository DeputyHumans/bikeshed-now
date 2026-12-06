// SPDX-License-Identifier: Apache-2.0
// Where a synced item's files go in a repository, and which of its files are never sent (SPEC §27).

import { isLeftOut, safeBundleRelPath } from "../bundle";
import { directoryForm, isPortableName, nameKey } from "./names";

/**
 * A document is one file in its folder, until it holds more than its page or
 * an AGENTS.md at its root, and then it is a directory of that name with the
 * version's own paths inside (ADR 0053). Templates and designs are always
 * directories, and so is a document whose `shape` says it is one: once a
 * directory on GitHub, it stays one, so a version that shrinks to its page
 * never moves its file. The function is pure: the caller says where the
 * folder is, and gets back the paths, and every file it is not sending with
 * the reason.
 *
 * A document's directory is its name less its page's extension, which its
 * format gives back when GitHub's directory comes home: `plan.md` is
 * `plan/`. A template's or a design's is its name exactly, since it has no
 * page's extension to drop: one named `notes.md` is `notes.md/`, and comes
 * home by that name (`directoryOf`; `classify.ts` reads it back).
 *
 * A page that came from GitHub loose, one file in its folder, stays one file
 * at its path whatever its version holds, a template's included
 * (`loose`, ruling 4b-R19): its page goes where Bikeshed has it, a file its
 * record already writes stays where it is, any other file goes beneath the
 * directory the version's root sits at (`base`), and a copy another page
 * writes is never sent.
 */

export interface LayoutFile {
  rel: string;
  size: number;
  sha256?: string;
}

export interface LayoutInput {
  kind: "document" | "template" | "design";
  format: string;
  /** The document's name in its folder; a template's or design's has no extension. */
  fileName: string;
  /** The document's folder, relative to the repository root, `""` for the root itself. */
  dir: string;
  files: LayoutFile[];
  entry: string | null | undefined;
  sourceEntry: string | null | undefined;
  /** How its record has it on GitHub (`inbound.ts`'s `shapeOf`): a directory stays one whatever its version holds. */
  shape?: "file" | "directory";
  /**
   * A page that came from GitHub loose (its record's `shown`): never a directory. `base` is the repository directory the
   * version's root sits at; `copies` are version paths another page writes, left `copy`; `at` maps a version path to the
   * repository path its record already has.
   */
  loose?: { base: string; copies: string[]; at: Record<string, string> };
}

/** Why a version's file is not sent: its rendering, something generated, something every folder leaves out, a name that would break a clone, or a loose page's copy of a file another page writes. */
export type LeftReason = "rendered" | "generated" | "left-out" | "name" | "copy";

export interface LayoutOutput {
  paths: { repoPath: string; rel: string }[];
  directory: boolean;
  left: { rel: string; why: LeftReason }[];
}

/** What a design's build writes itself (SPEC §25): never authored, so never sent, and never taken from GitHub as its own. */
export const DESIGN_WRITTEN = (rel: string) => rel === "index.html" || rel.startsWith("_design/") || rel.startsWith("exports/");

/** An item's directory on GitHub when it is one: a template's or a design's is its name, verbatim; a document's, its name less its page's extension. */
export function directoryOf(kind: string | undefined, fileName: string): string {
  return kind === "template" || kind === "design" ? fileName : directoryForm(fileName);
}

/** Joins path parts with single slashes, so an empty part, a trailing slash or a doubled one never makes `//` or a leading `/`. */
const join = (...parts: string[]) => parts.flatMap((p) => p.split("/")).filter((p) => p !== "").join("/");

const portablePath = (rel: string) => rel.split("/").every(isPortableName);

export function layoutOf(input: LayoutInput): LayoutOutput {
  const { kind, format, fileName, dir, entry, sourceEntry } = input;
  const left: LayoutOutput["left"] = [];
  const kept: LayoutFile[] = [];
  // The page a person reads and edits: the Markdown source if there is one, else the entry.
  const page = sourceEntry ?? (format === "markdown" ? "index.md" : entry ?? "index.html");
  const copies = new Set(input.loose?.copies ?? []);
  for (const file of input.files) {
    const { rel } = file;
    if (safeBundleRelPath(rel) === null || isLeftOut(rel)) left.push({ rel, why: "left-out" });
    else if (copies.has(rel)) left.push({ rel, why: "copy" });
    else if (rel.startsWith("_design/") || (kind === "design" && DESIGN_WRITTEN(rel))) left.push({ rel, why: "generated" });
    else if (rel !== page && rel === entry && (sourceEntry != null || format === "markdown")) left.push({ rel, why: "rendered" });
    else kept.push(file);
  }
  // A clone has to hold every path: the page first, which is never given up for another file,
  // then the rest in order. One whose segment is not portable, or whose name only differs in
  // case or composition from one already taken, or sits where a directory or file of that name is, is left.
  const pageFile = kept.find((file) => file.rel === page);
  if (pageFile && !portablePath(pageFile.rel)) {
    for (const file of kept) left.push({ rel: file.rel, why: "name" });
    return { paths: [], directory: !input.loose && input.shape === "directory", left };
  }
  const files: LayoutFile[] = [];
  const taken = new Set<string>();
  const dirs = new Set<string>();
  const place = (file: LayoutFile): boolean => {
    const parts = file.rel.split("/").map(nameKey);
    const prefixes = parts.slice(0, -1).map((_, i) => parts.slice(0, i + 1).join("/"));
    const key = parts.join("/");
    if (taken.has(key) || dirs.has(key) || prefixes.some((p) => taken.has(p))) return false;
    taken.add(key);
    for (const p of prefixes) dirs.add(p);
    return true;
  };
  const ordered = pageFile ? [pageFile, ...kept.filter((file) => file !== pageFile)] : kept;
  const placed = new Set<LayoutFile>();
  for (const file of ordered) {
    if (portablePath(file.rel) && place(file)) placed.add(file);
  }
  for (const file of kept) {
    if (placed.has(file)) files.push(file);
    else left.push({ rel: file.rel, why: "name" });
  }
  const { loose } = input;
  if (loose) {
    // One file at its path, whatever its version holds: the page where Bikeshed has it, the rest where its record has them or beside
    // the page. Two that would land at one path, in any letter case, can't both go: the page first, then the order they came in.
    const at = (rel: string) => (Object.hasOwn(loose.at, rel) ? loose.at[rel] : join(loose.base, rel));
    const where = new Map(files.map((file) => [file, file.rel === page ? join(dir, fileName) : at(file.rel)]));
    const landed = new Set<string>();
    const sent = new Set<LayoutFile>();
    for (const file of pageFile ? [pageFile, ...files.filter((x) => x !== pageFile)] : files) {
      const key = where.get(file)!.split("/").map(nameKey).join("/");
      if (landed.has(key)) left.push({ rel: file.rel, why: "name" });
      else {
        landed.add(key);
        sent.add(file);
      }
    }
    return { paths: files.filter((file) => sent.has(file)).map((file) => ({ repoPath: where.get(file)!, rel: file.rel })), directory: false, left };
  }
  const directory =
    input.shape === "directory" ||
    kind !== "document" ||
    files.length > 1 ||
    files.some((file) => file.rel === "AGENTS.md") ||
    (files.length === 1 && files[0].rel !== page);
  const paths = directory
    ? files.map((file) => ({ repoPath: join(dir, directoryOf(kind, fileName), file.rel), rel: file.rel }))
    : files.map((file) => ({ repoPath: join(dir, fileName), rel: file.rel }));
  return { paths, directory, left };
}
