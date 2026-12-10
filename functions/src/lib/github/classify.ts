// SPDX-License-Identifier: Apache-2.0
// What a mapping's files on GitHub are to Bikeshed, by the layout table: units, folders, pages that don't sync and why, and files left alone (SPEC §27).

import { isLeftOut, safeBundleRelPath } from "../bundle";
import { IMPORTED_MODES, leftOut, type InboundEntry } from "./inbound";
import { DESIGN_WRITTEN } from "./layout";
import { fileKeys, nameKey } from "./names";

/**
 * The layout table read from GitHub's side: the inverse of `layoutOf`, which
 * says where Bikeshed puts an item, and held to it by a round-trip property.
 * It is pure: no read, no clock, the same answer however the entries are
 * ordered.
 *
 * The mapping's own directory is a folder. Every directory beneath it is
 * read by one rule per row, in order, for the mapping's space:
 *
 * | The directory                                    | Documents      | Templates  | Design systems |
 * |--------------------------------------------------|----------------|------------|----------------|
 * | `index.html` or `index.htm` at its root          | an HTML bundle | a template | (next row)     |
 * | its only Markdown pages, at any depth, are       | a Markdown     | a template | (next row)     |
 * | `index.md` and a root `AGENTS.md` or `VOICE.md`  | bundle         |            |                |
 * | `DESIGN.md` at its root, in any case             | (next row)     | (next row) | a design       |
 * | anything else                                    | a folder       | a folder   | a folder       |
 *
 * A page directly in a folder is a document in Documents; in Templates a
 * single-page template, but a README (`README.md`, in any case, `.markdown`
 * included: N4), which is `not-a-template`; in Design systems always
 * `not-a-design`. The Markdown-bundle row is narrow on purpose: `index.md`
 * beside other pages is how MkDocs and Docusaurus lay out a section, so it
 * is a folder and each page its own document.
 *
 * A unit holds every file of mode 100644 or 100755 beneath its directory but
 * what every folder leaves out (`isLeftOut`), a path a version can't hold
 * (`safeBundleRelPath`), `_design/**`, and for a design what its build
 * writes (`DESIGN_WRITTEN`). Only such files decide a row, so a link named
 * `index.html` makes no bundle.
 *
 * Left alone: what every folder leaves out (a dot-path, `node_modules/`,
 * `__MACOSX/`, `Thumbs.db`), what .bikeshedignore matches, a submodule, any
 * file that is not a page and that no unit holds, and what a unit leaves
 * out. A page that is a link is not synced, `link-on-github`, wherever it is.
 *
 * What Bikeshed already has keeps its identity (ruling 4b-R20). A claimed
 * path (`known.claimed`) is no part of anything here, never made again. One
 * with anything beneath it on the branch is a directory a record accounts
 * for, a directory document's main path, and everything beneath it is that
 * record's, as everything beneath a directory refused as a twin is its: no
 * unit, folder, page that won't sync or twin, and nothing left alone. A
 * directory that is a Bikeshed folder (`known.folders`), or that holds one
 * or a claimed path, stays a folder.
 *
 * Names beside each other in a folder are judged by the keys the item each
 * would be holds in Bikeshed (N5, ruling 4b-R17): a page's or a unit's file
 * name and its directory form (`fileKeys`), a folder's name alone
 * (`nameKey`), each in any case and normal form. Only what will sync takes a
 * name (ruling 4b-R21): a page that never will, a link, a README in
 * Templates or Design systems, or any page directly in a folder in Design
 * systems, keeps its own reason and stands in nobody's way. Of the rest,
 * pages and directories holding a page, a directory Bikeshed already has
 * comes first, so that it stays a folder (ruling 4b-R18), then the others in
 * code-unit order; each is kept unless its keys meet those of one kept
 * before it. `Plan.md` beside
 * `plan.md`, `guide.md` beside `guide.html`, and `guide.md` beside a
 * directory `guide/`, folder or bundle, are such twins. Each one not kept is
 * not synced, `name-clash-on-github`, naming the first kept one its keys
 * meet, and a directory so reported accounts for everything beneath it. A
 * directory with no page at or beneath it is no folder and no twin: its
 * files are left alone.
 */

export type Space = "document" | "template" | "design";
export type UnitKind = "markdown" | "html" | "markdown-bundle" | "html-bundle" | "template" | "design";

export interface Unit {
  kind: UnitKind;
  /** The repository directory it sits in. */
  dir: string;
  /** Its file or directory name, exactly as GitHub has it. */
  name: string;
  /** Its main path: the file, or the directory. */
  path: string;
  /** The page's repository path. */
  page: string;
  /** Every file it holds, the page included, sorted. */
  files: string[];
}

export type PageReason = "not-a-template" | "not-a-design" | "name-clash-on-github" | "link-on-github";

export interface ClassifyInput {
  /** The mapping's directory on the branch, `""` for the repository's root. */
  root: string;
  space: Space;
  /** The mapping's entries, by repository path. Any outside `root`, a case twin of it included, is no part of it. */
  entries: Map<string, InboundEntry>;
  /** What .bikeshedignore leaves alone (`BranchRead.ignored`). */
  ignored: (path: string, dir: boolean) => boolean;
  /**
   * Directories that are Bikeshed folders, and paths records account for: each file of a record's footprint, and a directory-shaped
   * record's main path, at its place, at `moved` and at a rename's target. A claimed path with anything beneath it on the branch is
   * read as a directory its record accounts for whole (ruling 4b-R20). A claimed directory is no folder here and takes no name, so a
   * page or unit beside it that shares its name comes out all the same: weighing it against the name the record's document holds
   * in Bikeshed is the arrivals plan's (lib/github/arrivals.ts).
   */
  known: { folders: Set<string>; claimed: Set<string> };
}

export interface Classified {
  /** In path order. */
  units: Unit[];
  /** The folders beneath the mapping's directory that units sit in, in path order. */
  folders: string[];
  /** In path order. */
  notSynced: { path: string; reason: PageReason; detail?: string[] }[];
  /** In path order. */
  leftAlone: string[];
}

const PAGE = /\.(md|markdown|html|htm)$/i;
const MARKDOWN = /\.(md|markdown)$/i;

/** Whether a file is a page, by its name: what every page under a mapping is accounted for as, and what no page ever shows (lib/github/shown.ts). */
export const isPage = (name: string): boolean => PAGE.test(name);
/** Whether a page is Markdown, by its name. */
export const isMarkdown = (name: string): boolean => MARKDOWN.test(name);
const README = /^readme\.(md|markdown)$/i;
/** Whether a file is a README, by its name: `README.md` in any case, `.markdown` too (N4). */
export const isReadme = (name: string): boolean => README.test(name);
const LINK = "120000";
/** A Markdown bundle's own Markdown pages, by their paths in it. */
const BUNDLE_MARKDOWN = new Set(["index.md", "AGENTS.md", "VOICE.md"]);

/** Code-unit order, never the locale's, so a classification is the same on every machine. */
const byString = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const join = (...parts: string[]) => parts.filter((p) => p !== "").join("/");
const dirOf = (p: string) => p.slice(0, Math.max(p.lastIndexOf("/"), 0));
const imported = (e: InboundEntry) => e.type === "blob" && IMPORTED_MODES.includes(e.mode);
const isLink = (e: InboundEntry) => e.type === "blob" && e.mode === LINK;

/** A directory beneath the mapping's, as the branch holds it, less what is left alone everywhere and what records account for. */
interface Dir {
  path: string;
  name: string;
  dirs: Map<string, Dir>;
  files: Map<string, InboundEntry>;
  /** Pages at any depth beneath it, links included. */
  pages: number;
  /** A Bikeshed folder, or holding one, or a path a record accounts for: never a unit. */
  held: boolean;
}

const dirAt = (path: string, name: string): Dir => ({ path, name, dirs: new Map(), files: new Map(), pages: 0, held: false });

/** Every file beneath a directory, by its path relative to it, in path order. */
function filesBeneath(d: Dir, prefix = ""): [string, string, InboundEntry][] {
  const out: [string, string, InboundEntry][] = [];
  for (const [name, e] of d.files) out.push([join(d.path, name), prefix + name, e]);
  for (const sub of d.dirs.values()) out.push(...filesBeneath(sub, `${prefix}${sub.name}/`));
  return out.sort((a, b) => byString(a[0], b[0]));
}

export function classify(input: ClassifyInput): Classified {
  const { root, space, known } = input;
  const prefix = root === "" ? "" : root + "/";
  const units: Unit[] = [];
  const notSynced: Classified["notSynced"] = [];
  const leftAlone: string[] = [];

  // What .bikeshedignore matches: a file, or any directory above it beneath the mapping's, each directory asked once, so a plain
  // function reads as BranchRead's does.
  const ignoredDirs = new Map<string, boolean>();
  const ignoredDir = (d: string): boolean => {
    let hit = ignoredDirs.get(d);
    if (hit === undefined) {
      hit = (dirOf(d) !== root && ignoredDir(dirOf(d))) || input.ignored(d, true);
      ignoredDirs.set(d, hit);
    }
    return hit;
  };
  const ignoredFile = (p: string) => (dirOf(p) !== root && ignoredDir(dirOf(p))) || input.ignored(p, false);

  const top = dirAt(root, "");
  for (const [path, e] of input.entries) {
    if (!path.startsWith(prefix) || known.claimed.has(path)) continue;
    const rel = path.slice(prefix.length);
    const parts = rel.split("/");
    // Beneath a claimed directory, a directory document's, it is that record's, whatever it is.
    if (parts.slice(0, -1).some((_, i) => known.claimed.has(prefix + parts.slice(0, i + 1).join("/")))) continue;
    if (isLeftOut(rel) || !(imported(e) || isLink(e)) || ignoredFile(path)) {
      leftAlone.push(path);
      continue;
    }
    let d = top;
    for (const part of parts.slice(0, -1)) {
      let sub = d.dirs.get(part);
      if (!sub) d.dirs.set(part, (sub = dirAt(join(d.path, part), part)));
      d = sub;
    }
    d.files.set(parts[parts.length - 1], e);
  }
  // What Bikeshed has: each known folder or claimed path, and every directory above it.
  for (const p of [...known.folders, ...known.claimed]) {
    if (!p.startsWith(prefix)) continue;
    let d: Dir | undefined = top;
    for (const part of p.slice(prefix.length).split("/")) {
      d = d.dirs.get(part);
      if (!d) break;
      d.held = true;
    }
  }
  const count = (d: Dir): number => (d.pages = [...d.files.keys()].filter((n) => PAGE.test(n)).length + [...d.dirs.values()].reduce((n, sub) => n + count(sub), 0));
  count(top);

  /** Everything beneath a directory no unit takes, left alone. */
  const leave = (d: Dir) => {
    for (const [path] of filesBeneath(d)) leftAlone.push(path);
  };

  /** Whether a unit of `kind` takes the file at `rel` beneath its directory. */
  const holds = (rel: string, kind: UnitKind) => safeBundleRelPath(rel) !== null && !rel.startsWith("_design/") && !(kind === "design" && DESIGN_WRITTEN(rel));

  /** Which row a directory is, and its page, or null for a folder. */
  const rowOf = (d: Dir): { kind: UnitKind; page: string } | null => {
    if (d.held) return null;
    const has = (name: string) => {
      const e = d.files.get(name);
      return e !== undefined && imported(e);
    };
    if (space !== "design") {
      const index = has("index.html") ? "index.html" : has("index.htm") ? "index.htm" : null;
      if (index) return { kind: space === "document" ? "html-bundle" : "template", page: index };
      const markdown = filesBeneath(d).filter(([, rel, e]) => imported(e) && MARKDOWN.test(rel) && holds(rel, "markdown-bundle"));
      if (has("index.md") && markdown.every(([, rel]) => BUNDLE_MARKDOWN.has(rel))) return { kind: space === "document" ? "markdown-bundle" : "template", page: "index.md" };
      return null;
    }
    const design = [...d.files].filter(([name, e]) => name.toLowerCase() === "design.md" && imported(e)).map(([name]) => name).sort(byString)[0];
    return design ? { kind: "design", page: design } : null;
  };

  const unitOf = (d: Dir, kind: UnitKind, page: string) => {
    const files: string[] = [];
    for (const [path, rel, e] of filesBeneath(d)) {
      if (!holds(rel, kind)) leftAlone.push(path);
      else if (imported(e)) files.push(path);
      else if (PAGE.test(rel)) notSynced.push({ path, reason: "link-on-github" });
      else leftAlone.push(path);
    }
    units.push({ kind, dir: dirOf(d.path), name: d.name, path: d.path, page: join(d.path, page), files: files.sort(byString) });
  };

  /** Why a page directly in a folder will never sync, or null for one that comes in. */
  const neverSyncs = (name: string, e: InboundEntry): PageReason | null =>
    !imported(e) ? "link-on-github" : space === "design" ? "not-a-design" : space === "template" && README.test(name) ? "not-a-template" : null;

  const pageIn = (path: string, name: string, e: InboundEntry) => {
    const reason = neverSyncs(name, e);
    if (reason) notSynced.push({ path, reason });
    else {
      const kind: UnitKind = space === "template" ? "template" : MARKDOWN.test(name) ? "markdown" : "html";
      units.push({ kind, dir: dirOf(path), name, path, page: path, files: [path] });
    }
  };

  const folder = (d: Dir) => {
    /** A page or a directory holding one, with the keys the item it would be holds in Bikeshed, and how it is taken if kept. */
    type Named = { name: string; path: string; held: boolean; keys: Set<string>; take: () => void };
    const named: Named[] = [];
    for (const [name, e] of d.files) {
      const path = join(d.path, name);
      if (!PAGE.test(name)) leftAlone.push(path);
      // A page that will never sync takes no name, so it stands in the way of nothing that will (ruling 4b-R21).
      else if (neverSyncs(name, e)) pageIn(path, name, e);
      else named.push({ name, path, held: false, keys: fileKeys(name), take: () => pageIn(path, name, e) });
    }
    for (const sub of d.dirs.values()) {
      if (sub.pages === 0) {
        leave(sub);
        continue;
      }
      const row = rowOf(sub);
      const keys = row ? fileKeys(fileNameFor(row.kind, sub.name)) : new Set([nameKey(sub.name)]);
      named.push({ name: sub.name, path: sub.path, held: sub.held, keys, take: () => (row ? unitOf(sub, row.kind, row.page) : folder(sub)) });
    }
    named.sort((a, b) => Number(b.held) - Number(a.held) || byString(a.name, b.name));
    // Each key to the first kept item holding it: kept items never share one, so a key names one item at most.
    const holder = new Map<string, { at: number; path: string }>();
    named.forEach((n, at) => {
      const met = [...n.keys].map((k) => holder.get(k)).filter((h) => h !== undefined).sort((a, b) => a.at - b.at)[0];
      if (met) {
        notSynced.push({ path: n.path, reason: "name-clash-on-github", detail: [met.path] });
        return;
      }
      for (const k of n.keys) holder.set(k, { at, path: n.path });
      n.take();
    });
  };
  folder(top);

  const folders = new Set<string>();
  for (const u of units) for (let d = u.dir; d.length > root.length && d.startsWith(prefix); d = dirOf(d)) folders.add(d);
  return {
    units: units.sort((a, b) => byString(a.path, b.path)),
    folders: [...folders].sort(byString),
    notSynced: notSynced.sort((a, b) => byString(a.path, b.path)),
    leftAlone: leftAlone.sort(byString),
  };
}

/** How what GitHub holds beneath a never-sent document's directory stands to it (`directoryReading`, rulings 5a-R37, 5a-R39). */
export type DirectoryReading =
  | { as: "clash"; pages: string[] }
  | { as: "case"; pairs: { mine: string; theirs: string }[] }
  | { as: "own"; more: string[] }
  | { as: "beside" };

/**
 * What GitHub holds beneath the directory a document never sent is laid out
 * at, read against that document: by path first, since the send writes each
 * file at its version's path and some layouts read back as a folder of pages
 * or a loose page (ruling 5a-R37), and by the classifier's reading only where
 * that finds a page it doesn't write (ruling 5a-R39). `writes` are the paths
 * its layout writes there (lib/github/laidout.ts `layoutOfVersion`, as the
 * send lays it out), and `unit` the unit it comes back from GitHub as, its
 * kind and its page (lib/github/laidout.ts `asUnit`). Of GitHub's files
 * there only what a unit could hold counts: a file of mode 100644 or 100755,
 * not left out (lib/github/inbound.ts `leftOut`), not matched by
 * .bikeshedignore, and not where a record has its files (`owned`). A file
 * meets a path it writes only at exactly that path.
 *
 * - `clash`: a file there that another record waits at (`claimed`: where
 *   GitHub renamed or moved it, or a mapping remembers it went, or its pull
 *   request carries), which is that record's and nothing moves, so it is
 *   in the way, never GitHub's file more; or else a page there it doesn't
 *   write, and GitHub's directory, read as the classifier reads it, is not
 *   the unit it comes back as: the other kind, a folder of pages or a unit
 *   of another kind, format or page (ruling 5a-R36). Its `pages` are those
 *   files, or those pages.
 * - `case`: otherwise, a file there at a path it writes in another letter
 *   case or Unicode form only, beside that path or instead of it: a clone
 *   holds one of the two, so neither is taken for the other, and it waits as
 *   any letter case does. Its `pairs` are its path and GitHub's spelling.
 * - `own`: otherwise, a page there: GitHub's directory is the document's,
 *   every page there one it writes, or the unit it comes back as holding
 *   pages more, an AGENTS.md in a Markdown bundle say, or a README beside a
 *   template's page (ruling 5a-R39). What is the same at its paths is
 *   adopted, and a difference at one, or `more`, a file there it doesn't
 *   write, is a pull request's to carry (ruling 5a-R33).
 * - `beside`: no page there: no difference, and the document goes beside
 *   what GitHub holds (ruling 5a-R35).
 *
 * The arrivals plan (through lib/github/ingest.ts), the send and connecting's
 * compare all read a directory by this one test, so they never disagree.
 * Pure.
 */
export function directoryReading(input: {
  dir: string;
  kind: Space;
  unit: { kind: UnitKind; page: string };
  writes: Iterable<string>;
  /** GitHub's entries beneath `dir`, by repository path; any elsewhere is no part of it. */
  github: Iterable<readonly [string, InboundEntry | undefined]>;
  ignored: (path: string, dir: boolean) => boolean;
  owned?: (path: string) => boolean;
  claimed?: (path: string) => boolean;
}): DirectoryReading {
  const { dir } = input;
  const prefix = `${dir}/`;
  const mine = new Set(input.writes);
  const byKey = new Map([...mine].map((p) => [nameKey(p), p]));
  const held = new Map<string, InboundEntry>();
  const pages: string[] = [];
  const more: string[] = [];
  const pairs: { mine: string; theirs: string }[] = [];
  const elsewhere: string[] = [];
  let paged = false;
  for (const [path, e] of input.github) {
    if (!path.startsWith(prefix) || e === undefined || !imported(e) || leftOut(path.slice(prefix.length), input.kind) || input.ignored(path, false)) continue;
    if (input.claimed?.(path)) {
      elsewhere.push(path);
      continue;
    }
    if (input.owned?.(path)) continue;
    held.set(path, e);
    const page = PAGE.test(path);
    paged ||= page;
    if (mine.has(path)) continue;
    const twin = byKey.get(nameKey(path));
    if (twin !== undefined) pairs.push({ mine: twin, theirs: path });
    else {
      more.push(path);
      if (page) pages.push(path);
    }
  }
  // Another record's, waiting there for GitHub's copy of it, which nothing moves: in the way, whatever else is there.
  if (elsewhere.length > 0) return { as: "clash", pages: elsewhere.sort(byString) };
  if (pages.length > 0) {
    // The classifier's reading of exactly what GitHub holds there: one unit at the directory, of the kind and with the page it comes
    // back as, holds its pages more as its own, as `unitOf` holds them.
    const read = classify({ root: dirOf(dir), space: input.kind, entries: held, ignored: () => false, known: { folders: new Set(), claimed: new Set() } });
    const [u] = read.units;
    const same = read.units.length === 1 && u.path === dir && u.kind === input.unit.kind && (u.kind === "design" || u.page === `${prefix}${input.unit.page}`);
    if (!same) return { as: "clash", pages: pages.sort(byString) };
  }
  if (pairs.length > 0) return { as: "case", pairs: pairs.sort((a, b) => byString(a.theirs, b.theirs)) };
  return paged ? { as: "own", more: more.sort(byString) } : { as: "beside" };
}

/**
 * The file name a unit comes into Bikeshed with: a page's own name; a
 * bundle's directory with the extension its format gives (`<dir>.md`,
 * `<dir>.html`), which its directory form drops again on the way out; a
 * template's or a design's directory name, exactly.
 */
export function fileNameOf(unit: Unit): string {
  return fileNameFor(unit.kind, unit.name);
}

function fileNameFor(kind: UnitKind, name: string): string {
  if (kind === "markdown-bundle") return `${name}.md`;
  if (kind === "html-bundle") return `${name}.html`;
  return name;
}
