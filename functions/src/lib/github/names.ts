// SPDX-License-Identifier: Apache-2.0
// A synced item's name in its folder: a document's file name, seeded once, and the names that work on every computer (SPEC §27).

/**
 * A document's file name is its name in its folder, the same in Bikeshed and
 * on GitHub (ADR 0053). It is seeded once, from the title, when the document
 * first goes out, and only an explicit rename changes it after that. A
 * folder's name is its directory's name, exactly, so inside a synced tree a
 * folder's name has to be one every computer that clones the repository can
 * hold: `portabilityProblem` says why one cannot, in words a person reads.
 *
 * Seeded names are always portable: a stem holds only letters, marks and
 * numbers of any script and inner hyphens, at most 100 characters and 200
 * bytes, so a suffix and an extension still fit in 255 bytes; and a reserved
 * stem always takes a suffix.
 */

import type { Kind } from "../folders";

export type SeedFormat = "markdown" | "html";

const STEM_CHARACTERS = 100;
const STEM_BYTES = 200;
const MAX_BYTES = 255;
const FALLBACK = "untitled";
/** The extensions a page's file has, which its directory form drops. */
const PAGE_EXTENSION = /\.(md|markdown|html|htm)$/i;
/** Windows refuses these as a name's stem, whatever its case or extension. */
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
const FORBIDDEN = ["/", "\\", ":", "*", "?", '"', "<", ">", "|"];
const CONTROL = /[\u0000-\u001f\u007f]/;
const README = /^readme(\.md)?$/i;

const bytes = (s: string) => Buffer.byteLength(s, "utf8");

/** How names are compared within a folder: one normal form, one case, as a clone on macOS or Windows compares them. */
export function nameKey(name: string): string {
  return name.normalize("NFC").toLowerCase();
}

/** A file name without its page extension: what its directory is called when its document holds more than its page. */
export function directoryForm(fileName: string): string {
  const stripped = fileName.replace(PAGE_EXTENSION, "");
  return stripped === "" ? fileName : stripped;
}

/** The stem a title gives: lower case, every run of anything but a letter, mark or number one hyphen, none at either end, then cut to fit. */
function stemOf(title: string): string {
  const slug = String(title ?? "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
  // By code point, so a character beyond the Basic Multilingual Plane is never cut in half.
  const kept: string[] = [];
  let size = 0;
  for (const c of slug) {
    if (kept.length === STEM_CHARACTERS || size + bytes(c) > STEM_BYTES) break;
    kept.push(c);
    size += bytes(c);
  }
  return kept.join("").replace(/-+$/, "") || FALLBACK;
}

/** The part of a name Windows judges: up to its first dot, spaces before it dropped. */
const windowsStem = (name: string) => name.split(".")[0].replace(/ +$/, "");

/**
 * A document's file name, seeded from its title the one time it first goes
 * out. `taken` holds the names already used in its folder, lower-cased: the
 * other documents' file names, their directory forms, and the subfolders'
 * names. A name collides when it, or its directory form, is any of those or
 * any of their directory forms, because a one-page document can become a
 * directory later; folders keep their names and documents yield. A collision
 * takes `-2`, `-3` and so on.
 *
 * A document gets `.md` or `.html` by its format; a template or a design is a
 * directory, and gets no extension. A Markdown document titled `README`, in
 * any case and with or without `.md`, is `README.md`, its folder's README.
 */
export function seedFileName(title: string, kind: Kind, format: SeedFormat, taken: Set<string>): string {
  const extension = kind === "document" ? (format === "markdown" ? ".md" : ".html") : "";
  const stem = kind === "document" && format === "markdown" && README.test(String(title ?? "").trim()) ? "README" : stemOf(title);
  const used = new Set<string>();
  for (const name of taken) {
    const key = nameKey(name);
    used.add(key);
    used.add(directoryForm(key));
  }
  const free = (name: string) => !used.has(nameKey(name)) && !used.has(nameKey(directoryForm(name)));
  if (!RESERVED.test(stem) && free(stem + extension)) return stem + extension;
  for (let n = 2; ; n++) {
    const name = `${stem}-${n}${extension}`;
    if (free(name)) return name;
  }
}

/**
 * Why a name won't work on every computer, in plain words, or null when it
 * will: none of `/ \ : * ? " < > |`, no control character, no leading dot, no
 * trailing dot or space, no stem Windows keeps for itself, and at most 255
 * bytes of UTF-8. The first problem found is the one said.
 */
export function portabilityProblem(name: string): string | null {
  if (name === "") return "A name can't be empty.";
  const forbidden = [...name].find((c) => FORBIDDEN.includes(c));
  if (forbidden !== undefined) return `A name can't contain “${forbidden}”.`;
  if (CONTROL.test(name)) return "A name can't contain control characters, such as a tab or a line break.";
  if (name.startsWith(".")) return "A name can't start with “.”.";
  if (name.endsWith(".")) return "A name can't end with “.”.";
  if (name.endsWith(" ")) return "A name can't end with a space.";
  const stem = windowsStem(name);
  if (RESERVED.test(stem)) return `A name can't be “${stem}”, with or without an extension, because Windows keeps it for itself.`;
  if (bytes(name) > MAX_BYTES) return "A name can't be longer than 255 bytes, which some scripts reach in under 100 characters.";
  return null;
}

/** Will this name work on every computer that clones the repository. */
export function isPortableName(name: string): boolean {
  return portabilityProblem(name) === null;
}

/** A folder for `folderNameProblems`: its id, its name and its parent's id. */
export interface NamedFolder {
  id: string;
  name: string;
  parentId: string | null;
}

/**
 * Every folder beneath `root` whose name won't work on every computer, and
 * every set of folders beside each other whose names differ only in case,
 * each written as its path from `root`, whose own name heads it: `Handbook/
 * Reports/Q1:Q2`, or `Handbook/Notes and Handbook/notes` for a set. `root`'s
 * own name is never judged, since a mapped folder's path is the mapping's.
 * A folder whose parent is not among them is left out. In path order.
 */
export function folderNameProblems(root: { id: string; name: string }, beneath: NamedFolder[]): string[] {
  const byId = new Map(beneath.map((f) => [f.id, f]));
  const paths = new Map<string, string | null>();
  const pathOf = (id: string, seen = new Set<string>()): string | null => {
    if (id === root.id) return root.name;
    if (paths.has(id)) return paths.get(id) ?? null;
    const f = byId.get(id);
    const parent = f && f.parentId !== null && !seen.has(id) ? pathOf(f.parentId, seen.add(id)) : null;
    const path = f && parent !== null ? `${parent}/${f.name}` : null;
    paths.set(id, path);
    return path;
  };
  const problems: { path: string; text: string }[] = [];
  const siblings = new Map<string, NamedFolder[]>();
  for (const f of beneath) {
    const path = pathOf(f.id);
    if (path === null) continue;
    if (!isPortableName(f.name)) problems.push({ path, text: path });
    const key = `${f.parentId}\n${nameKey(f.name)}`;
    siblings.set(key, [...(siblings.get(key) ?? []), f]);
  }
  for (const group of siblings.values()) {
    if (group.length < 2) continue;
    const named = group.map((f) => pathOf(f.id) as string).sort();
    problems.push({ path: named[0], text: `${named.slice(0, -1).join(", ")} and ${named[named.length - 1]}` });
  }
  return problems.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : a.text < b.text ? -1 : 1)).map((p) => p.text);
}

/** At most this many are listed in a refusal. */
export const MAX_LISTED = 10;

/** The words a refusal over `folderNameProblems` says, and the names it lists, at most ten. */
export function renameFirst(problems: string[]): { error: string; names: string[] } {
  const names = problems.slice(0, MAX_LISTED);
  const more = problems.length - names.length;
  const list = `${names.join(", ")}${more > 0 ? `, and ${more} more` : ""}`;
  return { error: `Some folder names won't work on every computer that clones the repository. Rename these first: ${list}.`, names };
}
