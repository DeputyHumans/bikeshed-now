// SPDX-License-Identifier: Apache-2.0
// Where a synced item's files go in a repository, and which of its files are never sent (SPEC §27).

import { isLeftOut, safeBundleRelPath } from "../bundle";
import { directoryForm } from "./names";

/**
 * A document is one file in its folder, until it holds more than its page or
 * an AGENTS.md at its root, and then it is a directory of that name with the
 * version's own paths inside (ADR 0053). Templates and designs are always
 * directories. The function is pure: the caller says where the folder is, and
 * gets back the paths, and every file it is not sending with the reason.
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
}

/** Why a version's file is not sent: its rendering, something generated, or something every folder leaves out. */
export type LeftReason = "rendered" | "generated" | "left-out";

export interface LayoutOutput {
  paths: { repoPath: string; rel: string }[];
  directory: boolean;
  left: { rel: string; why: LeftReason }[];
}

/** What a design's build writes itself (SPEC §25): never authored, so never sent. */
const DESIGN_WRITTEN = (rel: string) => rel === "index.html" || rel.startsWith("_design/") || rel.startsWith("exports/");

const join = (...parts: string[]) => parts.filter((p) => p !== "").join("/");

export function layoutOf(input: LayoutInput): LayoutOutput {
  const { kind, format, fileName, dir, entry, sourceEntry } = input;
  const left: LayoutOutput["left"] = [];
  const kept: LayoutFile[] = [];
  // The page a person reads and edits: the Markdown source if there is one, else the entry.
  const page = sourceEntry ?? (format === "markdown" ? "index.md" : entry ?? "index.html");
  for (const file of input.files) {
    const { rel } = file;
    if (safeBundleRelPath(rel) === null || isLeftOut(rel)) left.push({ rel, why: "left-out" });
    else if (rel.startsWith("_design/") || (kind === "design" && DESIGN_WRITTEN(rel))) left.push({ rel, why: "generated" });
    else if (rel !== page && rel === entry && (sourceEntry != null || format === "markdown")) left.push({ rel, why: "rendered" });
    else kept.push(file);
  }
  const directory =
    kind !== "document" ||
    kept.length > 1 ||
    kept.some((file) => file.rel === "AGENTS.md") ||
    (kept.length === 1 && kept[0].rel !== page);
  const paths = directory
    ? kept.map((file) => ({ repoPath: join(dir, directoryForm(fileName), file.rel), rel: file.rel }))
    : kept.map((file) => ({ repoPath: join(dir, fileName), rel: file.rel }));
  return { paths, directory, left };
}
