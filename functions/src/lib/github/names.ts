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
 * Seeded names are always portable, and a person can see every character in
 * one: a stem holds only letters, numbers and the marks written on them, of
 * any script, and inner hyphens, at most 100 characters and 200 bytes, so a
 * suffix and an extension still fit in 255 bytes; and a reserved stem always
 * takes a suffix.
 */

import type { Kind } from "../folders";

export type SeedFormat = "markdown" | "html";

const STEM_CHARACTERS = 100;
const STEM_BYTES = 200;
const MAX_BYTES = 255;
const FALLBACK = "untitled";
/** The extensions a page's file has, which its directory form drops. */
const PAGE_EXTENSION = /\.(md|markdown|html|htm)$/i;
/** Windows refuses these as a name's stem, whatever its case or extension: Microsoft's list, superscript digits and the console's two included. */
const RESERVED = /^(con|prn|aux|nul|conin\$|conout\$|com[0-9¹²³]|lpt[0-9¹²³])$/i;
const FORBIDDEN = ["/", "\\", ":", "*", "?", '"', "<", ">", "|"];
const CONTROL = /[\u0000-\u001f\u007f]/;
const README = /^readme(\.md)?$/i;

const bytes = (s: string) => Buffer.byteLength(s, "utf8");
/** What a reader takes for one character: a letter and the marks on it are one, and are never cut apart. */
const GRAPHEMES = new Intl.Segmenter("en", { granularity: "grapheme" });

/** How names are compared within a folder: one normal form, one case, as a clone on macOS or Windows compares them. */
export function nameKey(name: string): string {
  return name.normalize("NFC").toLowerCase();
}

/** A file name without its page extension: what its directory is called when its document holds more than its page. */
export function directoryForm(fileName: string): string {
  const stripped = fileName.replace(PAGE_EXTENSION, "");
  return stripped === "" ? fileName : stripped;
}

/**
 * The keys a document's file name holds in its folder (N5): the name and its
 * directory form, each as `nameKey` compares them, since a one-page document
 * can become a directory. A folder holds only its name's `nameKey`. Two items
 * beside each other whose keys meet can't both be there, in Bikeshed or in a
 * clone, whichever side they come from.
 */
export function fileKeys(fileName: string): Set<string> {
  return new Set([nameKey(fileName), nameKey(directoryForm(fileName))]);
}

/**
 * The stem a title gives. What nobody can see goes first: a character that
 * draws nothing (a variation selector, a joiner, a Hangul filler), an
 * enclosing mark, and a mark with no letter or number to sit on. Then lower
 * case, every run of anything but a letter, mark or number one hyphen, none
 * at either end, and a cut to 100 characters and 200 bytes, a character
 * being what a reader takes for one.
 */
function stemOf(title: string): string {
  const slug = String(title ?? "")
    .replace(/[\p{Default_Ignorable_Code_Point}\p{Me}]/gu, "")
    .replace(/(^|[^\p{L}\p{N}\p{M}])\p{M}+/gu, "$1")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
  const kept: string[] = [];
  let size = 0;
  for (const { segment } of GRAPHEMES.segment(slug)) {
    if (kept.length === STEM_CHARACTERS || size + bytes(segment) > STEM_BYTES) break;
    kept.push(segment);
    size += bytes(segment);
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
 * Why a name won't work on every computer, as what follows "A name": "can't
 * contain “:”", or null when it will. None of `/ \ : * ? " < > |`, no
 * control character, no leading dot, no trailing dot or space, no stem
 * Windows keeps for itself, and at most 255 bytes of UTF-8. The first problem
 * found is the one said.
 */
export function whyNotPortable(name: string): string | null {
  if (name === "") return "can't be empty";
  const forbidden = [...name].find((c) => FORBIDDEN.includes(c));
  if (forbidden !== undefined) return `can't contain “${forbidden}”`;
  if (CONTROL.test(name)) return "can't contain control characters, such as a tab or a line break";
  if (name.startsWith(".")) return "can't start with “.”";
  if (name.endsWith(".")) return "can't end with “.”";
  if (name.endsWith(" ")) return "can't end with a space";
  const stem = windowsStem(name);
  if (RESERVED.test(stem)) return `can't be “${stem}”, with or without an extension, because Windows keeps it for itself`;
  if (bytes(name) > MAX_BYTES) return "can't be longer than 255 bytes, which some scripts reach in under 100 characters";
  return null;
}

/** Why a name won't work on every computer, as a sentence a person reads, or null when it will. */
export function portabilityProblem(name: string): string | null {
  const why = whyNotPortable(name);
  return why === null ? null : `A name ${why}.`;
}

const MARKDOWN_PAGE = /\.(md|markdown)$/i;
const HTML_PAGE = /\.(html|htm)$/i;

/**
 * Why a document's typed file name doesn't fit its format (N6), as a sentence
 * a person reads, or null when it does: a Markdown document's ends in `.md` or
 * `.markdown`, an HTML document's in `.html` or `.htm`, in any case, as the
 * classifier reads a page from GitHub. Only a document's: a template or a
 * design is a directory, and takes any name that works on every computer.
 */
export function extensionProblem(name: string, format: SeedFormat): string | null {
  if (format === "markdown") return MARKDOWN_PAGE.test(name) ? null : "A Markdown document's file name ends in .md or .markdown.";
  return HTML_PAGE.test(name) ? null : "An HTML document's file name ends in .html or .htm.";
}

/** What renaming a file outside every connected tree is refused with: only a synced document has a file name to change. */
export const NO_FILE_NAME = "Only a document in a folder synced with GitHub has a file name.";

/** What a reader, or somebody open editing lets in, is told when they rename a document's file: its editors' alone (`renameFile`). */
export const FILE_NAME_EDITORS = "Only the document's editors can change its file name.";

/** Will this name work on every computer that clones the repository. */
export function isPortableName(name: string): boolean {
  return whyNotPortable(name) === null;
}

/** A name or path as words show it: each control character written as `\u{…}`, so nothing in it is invisible. */
export function shownName(name: string): string {
  return name.replace(/[\u0000-\u001f\u007f]/g, (c) => `\\u{${c.codePointAt(0)!.toString(16).toUpperCase()}}`);
}

/** A folder for `folderNameProblems`: its id, its name and its parent's id. */
export interface NamedFolder {
  id: string;
  name: string;
  parentId: string | null;
}

/** One thing to rename: `entry`, its path or the paths of a set, raw, and `why`, what is wrong, as what follows it in a sentence. */
export interface NameProblem {
  entry: string;
  why: string;
  /** What is wrong with one of `folders` alone, where `why` speaks of the set. */
  whyEach?: string;
  /** The folders to rename to clear it, each with its own name, when they are known: a set lists every member. */
  folders?: { id: string; name: string }[];
}

/**
 * Every folder beneath `root` whose name won't work on every computer, and
 * every set of folders beside each other that share a name in any case, each
 * as its path from `root`, whose own name heads it: `Handbook/Reports/Q1:Q2`,
 * or `Handbook/Notes and Handbook/notes` for a set. `root`'s own name is
 * never judged, since a mapped folder's path is the mapping's. A folder whose
 * parent is not among them is left out. In path order.
 */
export function folderNameProblems(root: { id: string; name: string }, beneath: NamedFolder[]): NameProblem[] {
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
  const problems: (NameProblem & { at: string })[] = [];
  const siblings = new Map<string, NamedFolder[]>();
  for (const f of beneath) {
    const path = pathOf(f.id);
    if (path === null) continue;
    const why = whyNotPortable(f.name);
    if (why !== null) problems.push({ at: path, entry: path, why, folders: [{ id: f.id, name: f.name }] });
    const key = `${f.parentId}\n${nameKey(f.name)}`;
    siblings.set(key, [...(siblings.get(key) ?? []), f]);
  }
  for (const group of siblings.values()) {
    if (group.length < 2) continue;
    const named = group.map((f) => pathOf(f.id) as string).sort();
    const members = group.map((f) => ({ f, path: pathOf(f.id) as string })).sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
    problems.push({
      at: named[0],
      entry: `${named.slice(0, -1).join(", ")} and ${named[named.length - 1]}`,
      why: "have the same name, ignoring capital letters",
      whyEach: "has the same name as a folder beside it, ignoring capital letters",
      folders: members.map(({ f }) => ({ id: f.id, name: f.name })),
    });
  }
  return problems
    .sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.entry < b.entry ? -1 : a.entry > b.entry ? 1 : 0))
    .map(({ at: _at, ...problem }) => problem);
}

/** At most this many are listed in a refusal. */
export const MAX_LISTED = 10;

/** The folders a refusal's listed problems name, each with its id and what is wrong with it alone, at most `MAX_LISTED`, so a dialog can rename each where it stands. */
function renamable(listed: NameProblem[]): { id: string; name: string; why: string }[] {
  const seen = new Set<string>();
  const out: { id: string; name: string; why: string }[] = [];
  for (const p of listed) {
    for (const f of p.folders ?? []) {
      if (seen.has(f.id) || out.length >= MAX_LISTED) continue;
      seen.add(f.id);
      out.push({ id: f.id, name: f.name, why: p.whyEach ?? p.why });
    }
  }
  return out;
}

/**
 * The words a refusal over name problems says, each as `entry — why` with its
 * control characters shown, and the entries it lists, raw, at most ten.
 */
export function renameFirst(problems: NameProblem[]): { error: string; names: string[]; folders: { id: string; name: string; why: string }[] } {
  const listed = problems.slice(0, MAX_LISTED);
  const more = problems.length - listed.length;
  const list = `${listed.map((p) => `${shownName(p.entry)} — ${p.why}`).join("; ")}${more > 0 ? `; and ${more} more` : ""}`;
  return { error: `Some folder names won't work on every computer that clones the repository. Rename these first: ${list}.`, names: listed.map((p) => p.entry), folders: renamable(listed) };
}
