// SPDX-License-Identifier: Apache-2.0
// What the send, ingest and connecting all work out of a document before anything goes: the file name seeding gives it, and where its version's files go (SPEC §27).

/**
 * A leaf: it reads nothing and writes nothing, and imports none of the
 * modules that use it, so the send (lib/github/send.ts), ingest
 * (lib/github/ingest.ts) and connecting's compare (lib/github/compare.ts)
 * share one reading of a document, never copies of it. That one reading is
 * what lets connecting compare a folder with a branch at exactly the paths
 * the send will write.
 */

import type { DocumentData } from "firebase-admin/firestore";
import { isPurged, isTrashed } from "../acl";
import { kindOf, type Kind } from "../folders";
import type { VersionFile } from "../storage";
import type { UnitKind } from "./classify";
import { layoutOf, type LayoutInput, type LayoutOutput } from "./layout";
import { nameKey, seedFileName, type SeedFormat } from "./names";

/**
 * The largest file Bikeshed sends to GitHub or reads from it, of any kind.
 * GitHub's API makes no blob over about 42 MB: it took one of 41.5 MB and
 * refused 42 MB with 422, "your input was too large to process", though a
 * branch holds files up to 100 MiB. Half of that keeps clear of a limit
 * GitHub doesn't document, and of a pass's time and memory: one of 39 MB took
 * 23 s to send. One over it is never sent, read, hashed or agreed, so both
 * sides leave out the same files, and it never pauses a connection.
 */
export const MAX_FILE_BYTES = 20 * 1000 * 1000;
/** How many documents one transaction of seeding names (lib/github/send.ts `seedFolder`). */
export const SEED_CHUNK = 200;

const byString = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** A document's file name, when it has one. */
export const fileNameIn = (data: DocumentData): string | null => (typeof data.fileName === "string" && data.fileName !== "" ? data.fileName : null);

/** A version's format as a seeded name's extension follows it. */
export const formatOf = (v: DocumentData): SeedFormat => (v.format === "markdown" ? "markdown" : "html");

/** A version's page, as the layout names it: the Markdown source if there is one, else the entry. */
export const pageOfVersion = (version: DocumentData) =>
  typeof version.sourceEntry === "string" ? version.sourceEntry : version.format === "markdown" ? "index.md" : typeof version.entry === "string" ? version.entry : "index.html";

/**
 * The unit a document laid out as a directory comes back from GitHub as
 * (lib/github/classify.ts), and its page there: a Markdown or an HTML
 * bundle for a document by its format, a template, or a design. Where the
 * directory holds a page the document doesn't write, GitHub's directory is
 * its own only when the classifier reads it as this unit
 * (`directoryReading`, ruling 5a-R39).
 */
export function asUnit(kind: Kind, version: DocumentData): { kind: UnitKind; page: string } {
  const page = pageOfVersion(version);
  if (kind === "template" || kind === "design") return { kind, page };
  return { kind: formatOf(version) === "markdown" ? "markdown-bundle" : "html-bundle", page };
}

/** What a folder holds that its documents' names are weighed against, as seeding reads it: its subfolders, and the documents at home or listed in it. */
export interface NamingFolder {
  folders: DocumentData[];
  docs: { id: string; data: DocumentData }[];
}

/**
 * The names one transaction of seeding gives `chunk` in a folder holding
 * `holds`, in id order: one already named keeps its name, and each other
 * is named from its title against every name the folder holds and those
 * given before it (lib/github/names.ts), a document yielding to a
 * subfolder. One in the Trash that reached GitHub keeps its name taken,
 * since its record may stay there (ruling 4b-R54). Pure.
 */
export function chunkNames(holds: NamingFolder, chunk: { id: string; format: SeedFormat }[]): Map<string, string> {
  const taken = new Set<string>();
  for (const d of holds.folders) if (!isTrashed(d) && !isPurged(d) && typeof d.name === "string") taken.add(nameKey(d.name));
  const byId = new Map(holds.docs.map((d) => [d.id, d.data]));
  for (const { data: x } of holds.docs) {
    // One in the Trash that reached GitHub may keep its record at its name, a change of GitHub's to it waiting (rulings R69,
    // R72): a document named there would wait on a name nobody chose, so its name stays taken (ruling 4b-R54).
    const kept = isTrashed(x) && x.sync?.sent === true;
    const name = fileNameIn(x);
    if ((!isTrashed(x) || kept) && !isPurged(x) && name !== null) taken.add(nameKey(name));
  }
  const made = new Map<string, string>();
  for (const w of [...chunk].sort((a, b) => byString(a.id, b.id))) {
    const x = byId.get(w.id);
    if (!x || isTrashed(x) || isPurged(x)) continue;
    const had = fileNameIn(x);
    const name = had ?? seedFileName(String(x.title ?? ""), kindOf(x), w.format, taken);
    if (had === null) taken.add(nameKey(name));
    made.set(w.id, name);
  }
  return made;
}

/**
 * The names seeding gives `wanted` in a folder holding `holds`, a
 * transaction's worth at a time, in the order given, as `seedFolder` gives
 * them, each transaction seeing the names the ones before it gave. Pure, so
 * connecting lays a document out under exactly the name its first pass then
 * gives it (lib/github/compare.ts).
 */
export function seededNames(holds: NamingFolder, wanted: { id: string; format: SeedFormat }[]): Map<string, string> {
  const out = new Map<string, string>();
  let docs = holds.docs;
  for (let i = 0; i < wanted.length; i += SEED_CHUNK) {
    const named = chunkNames({ folders: holds.folders, docs }, wanted.slice(i, i + SEED_CHUNK));
    for (const [k, v] of named) out.set(k, v);
    docs = docs.map((d) => (named.has(d.id) && fileNameIn(d.data) === null ? { id: d.id, data: { ...d.data, fileName: named.get(d.id) } } : d));
  }
  return out;
}

/**
 * Where a document's current version's files go (lib/github/layout.ts), from
 * the version's record and its files as `versionFiles` lists them: the
 * layout, and each file it sends by repository path. `shape` and `loose` are
 * what a record says of a document GitHub already has; one entering a tree
 * has neither. Null for a version that names no entry, which no document can
 * be laid out from.
 */
export function layoutOfVersion(input: {
  kind: Kind;
  version: DocumentData;
  fileName: string;
  dir: string;
  files: VersionFile[];
  shape?: LayoutInput["shape"];
  loose?: LayoutInput["loose"];
}): { layout: LayoutOutput; files: Map<string, VersionFile> } | null {
  const { version } = input;
  if (typeof version.entry !== "string") return null;
  const layout = layoutOf({
    ...(input.shape ? { shape: input.shape } : {}),
    ...(input.loose ? { loose: input.loose } : {}),
    kind: input.kind,
    format: version.format === "markdown" ? "markdown" : "html",
    fileName: input.fileName,
    dir: input.dir,
    files: input.files.map((f) => ({ rel: f.rel, size: f.size ?? 0, ...(f.sha256 ? { sha256: f.sha256 } : {}) })),
    entry: version.entry,
    sourceEntry: typeof version.sourceEntry === "string" ? version.sourceEntry : null,
  });
  const byRel = new Map(input.files.map((f) => [f.rel, f]));
  return { layout, files: new Map(layout.paths.map((p) => [p.repoPath, byRel.get(p.rel)!])) };
}
