// SPDX-License-Identifier: Apache-2.0
// What a page that came from GitHub loose shows, where each of its files sits in its version, and which page writes a file several show (SPEC §27).

import { isLeftOut, safeBundleRelPath } from "../bundle";
import { referencesIn } from "../design/fetches";
import { isMarkdown, isPage, type Classified } from "./classify";
import { perDirectory } from "./directories";
import { IMPORTED_MODES } from "./inbound";

/**
 * A page that came from GitHub alone in its folder, one file at its path,
 * carries what it shows: its stylesheets, scripts, pictures and fonts, found
 * by the scanner behind the template's external-load refusal
 * (lib/design/fetches.ts), never by a parser of its own. Its own references
 * first, then what the stylesheets it shows load, and no further: two levels,
 * at most `SHOWN_MAX` files. A file shown is one the branch holds under the
 * mapping, resolved from the file that names it (`resolveShown`), and may be
 * shown (`eligibility`): an ordinary file, no page, nothing every folder
 * leaves out or .bikeshedignore matches, nothing a build writes, and nothing
 * inside another document's directory, a bundle's, a template's or a
 * design's.
 *
 * Its version sits at the lowest directory the page and what it shows share
 * (`versionRoot`), each file at its path from there, so no byte is rewritten
 * and every reference still resolves; the page is at its own path there, or
 * `index.md` or `index.html` at the root itself (`pageRelIn`). A page at its
 * version's root takes the root with it wherever Bikeshed moves it
 * (`rootOf`), so a file added after the move lands beside it.
 *
 * A file several pages show has **one writer**: the page whose record writes
 * it now, else the first page, in code-unit order of its path, that shows it
 * (`assignWriters`). Every other page holds a **copy**, which follows GitHub
 * and is never sent: a change Bikeshed makes to it stays in Bikeshed
 * (`copyStates`). When no record writes it any more, the first page holding
 * it as a copy takes over, from that copy's agreed hash (`handOver`), so the
 * send's own comparison decides whether anything goes. Nothing a loose page
 * shows or Bikeshed added to it is ever deleted on GitHub: another page, or
 * a person's own link, may use it (lib/github/outbound.ts `keeps`).
 */

export const SHOWN_MAX = 200;

const SCHEME = /^[a-z][a-z0-9+.-]*:/i;

const byString = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const dirOf = (p: string) => p.slice(0, Math.max(p.lastIndexOf("/"), 0));
/** Strictly beneath a directory, the repository root `""` included. */
const beneath = (dir: string, p: string) => (dir === "" ? p !== "" : p.startsWith(`${dir}/`));

export type TextKind = "html" | "markdown" | "css";

/** How a file is read for what it shows: a page as HTML or Markdown, a stylesheet as CSS; null for anything that shows nothing. */
export function textKindOf(path: string): TextKind | null {
  if (isMarkdown(path)) return "markdown";
  if (/\.html?$/i.test(path)) return "html";
  if (/\.css$/i.test(path)) return "css";
  return null;
}

/**
 * The repository path an address in the file at `from` names: its query and
 * fragment dropped, each segment's escapes read, `.` and `..` followed. Null
 * for another site or any scheme (`data:` among them), an address from the
 * site's or the repository's root, a bad escape or an escaped `/`, and
 * anything outside `root`, the mapping's directory, `""` for the whole
 * repository.
 */
export function resolveShown(url: string, from: string, root: string): string | null {
  let u = url.trim();
  const cut = u.search(/[?#]/);
  if (cut !== -1) u = u.slice(0, cut);
  if (u === "" || SCHEME.test(u) || u.startsWith("/") || u.startsWith("\\")) return null;
  const parts = dirOf(from).split("/").filter((s) => s !== "");
  for (const raw of u.split("/")) {
    let seg: string;
    try {
      seg = decodeURIComponent(raw);
    } catch {
      return null;
    }
    if (seg.includes("/") || seg.includes("\0")) return null;
    if (seg === "" || seg === ".") continue;
    if (seg === "..") {
      if (parts.length === 0) return null;
      parts.pop();
      continue;
    }
    parts.push(seg);
  }
  const path = parts.join("/");
  if (path === "" || (root !== "" && !beneath(root, path))) return null;
  return path;
}

/**
 * Whether a file may be shown: one the branch holds as an ordinary file under
 * the mapping, not a page, nothing every folder leaves out, beneath no
 * `_design/`, nothing .bikeshedignore matches, and inside none of
 * `directories`, the units' and the directory documents' own.
 */
export function eligibility(input: {
  root: string;
  entries: ReadonlyMap<string, { type: string; mode: string }>;
  ignored: (path: string, dir: boolean) => boolean;
  directories: Iterable<string>;
}): (path: string) => boolean {
  const { root, entries, ignored } = input;
  const directories = new Set(input.directories);
  /** Whether a directory is one of those, or inside one. */
  const inside = perDirectory("", false, (above, d) => above || directories.has(d));
  return (path) => {
    if (root !== "" && !beneath(root, path)) return false;
    const e = entries.get(path);
    if (!e || e.type !== "blob" || !IMPORTED_MODES.includes(e.mode)) return false;
    const rel = root === "" ? path : path.slice(root.length + 1);
    if (isPage(path) || isLeftOut(rel) || safeBundleRelPath(rel) === null || path.split("/").includes("_design")) return false;
    return !ignored(path, false) && !inside(dirOf(path));
  };
}

/**
 * The directories `eligibility` shows nothing inside, from the classifier's
 * reading of a mapping: each unit's own directory, each page's that doesn't
 * sync, and each path a record accounts for, those that are directories on
 * the branch. What a pass's loose pages may show, and what connecting's
 * preview counts as coming in only with a page that shows it.
 */
export function shownDirectories(classified: Classified, claimed: Iterable<string>, isDirectory: (path: string) => boolean): string[] {
  return [...classified.units.filter((u) => u.path !== u.page).map((u) => u.path), ...classified.notSynced.map((n) => n.path), ...claimed].filter(isDirectory);
}

/** What a page or a stylesheet shows directly: each file it loads that the branch holds and may be shown, once, in the order it shows them. */
export function shownFrom(
  text: string,
  kind: TextKind,
  from: string,
  entries: { has(path: string): boolean },
  root: string,
  eligible: (path: string) => boolean,
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const { url } of referencesIn(text, kind)) {
    const path = resolveShown(url, from, root);
    if (path === null || path === from || seen.has(path) || !entries.has(path) || !eligible(path)) continue;
    seen.add(path);
    out.push(path);
  }
  return out;
}

/**
 * Everything a page shows: its own, then what each stylesheet among them
 * shows, and no further, at most `SHOWN_MAX` in that order. `admit` is asked
 * of each in that order, once, and one it refuses, a file too large to carry
 * say, is left out, and never read. `read` gives an admitted stylesheet's
 * text, or null for one that can't be read, which shows nothing.
 */
export async function scanShown(
  page: string,
  text: string,
  read: (path: string) => Promise<string | null>,
  entries: { has(path: string): boolean },
  root: string,
  eligible: (path: string) => boolean,
  admit: (path: string) => boolean = () => true,
): Promise<string[]> {
  const kind = textKindOf(page) === "markdown" ? "markdown" : "html";
  const out: string[] = [];
  const seen = new Set([page]);
  const take = (p: string) => {
    if (out.length >= SHOWN_MAX || seen.has(p)) return;
    seen.add(p);
    if (admit(p)) out.push(p);
  };
  for (const p of shownFrom(text, kind, page, entries, root, eligible)) take(p);
  for (const sheet of [...out]) {
    if (out.length >= SHOWN_MAX) break;
    if (textKindOf(sheet) !== "css") continue;
    const css = await read(sheet);
    if (css === null) continue;
    for (const p of shownFrom(css, "css", sheet, entries, root, eligible)) take(p);
  }
  return out;
}

/**
 * What a version may still take, by the sizes GitHub lists, starting from
 * `count` files and `bytes`: each file asked, in order, comes in only within
 * its own cap, a picture, film or recording's or any other file's
 * (`fileCap`), and within what a version holds, files and bytes; a file that
 * doesn't fit is left out and takes nothing, and the next is asked on its own.
 */
export function versionRoom(
  count: number,
  bytes: number,
  caps: { files: number; bytes: number; fileCap: (path: string) => number },
  sizeOf: (path: string) => number,
): { admit: (path: string) => boolean; bytes: () => number } {
  return {
    admit: (path) => {
      const size = sizeOf(path);
      if (size > caps.fileCap(path) || count + 1 > caps.files || bytes + size > caps.bytes) return false;
      count += 1;
      bytes += size;
      return true;
    },
    bytes: () => bytes,
  };
}

/**
 * Each shown file's writer: the docId whose record writes it now
 * (`writing`, repository path to docId), else the docId whose `page` comes
 * first in code-unit order among those showing it, then the lower docId.
 * `shows` is keyed by docId, a reservation's on arrival.
 */
export function assignWriters(shows: Record<string, { page: string; shown: string[] }>, writing: Record<string, string>): Record<string, string> {
  const first = new Map<string, { page: string; docId: string }>();
  for (const docId of Object.keys(shows).sort(byString)) {
    const { page, shown } = shows[docId];
    for (const p of shown) {
      const had = first.get(p);
      if (!had || page < had.page) first.set(p, { page, docId });
    }
  }
  return Object.fromEntries([...first].sort(([a], [b]) => byString(a, b)).map(([p, f]) => [p, Object.hasOwn(writing, p) ? writing[p] : f.docId]));
}

/** The lowest directory a page and the files it shows share: where its version's root sits. */
export function versionRoot(page: string, shown: readonly string[]): string {
  let common = dirOf(page).split("/").filter((s) => s !== "");
  for (const p of shown) {
    const parts = dirOf(p).split("/").filter((s) => s !== "");
    let i = 0;
    while (i < common.length && i < parts.length && common[i] === parts[i]) i++;
    common = common.slice(0, i);
  }
  return common.join("/");
}

/** A file's path in a version whose root sits at `base`. */
export function relIn(base: string, path: string): string {
  return base === "" ? path : path.slice(base.length + 1);
}

/** A page's path in a version whose root sits at `base`: its own path from there, or `index.md` or `index.html` at the root itself. */
export function pageRelIn(page: string, base: string): string {
  if (dirOf(page) === base) return isMarkdown(page) ? "index.md" : "index.html";
  return relIn(base, page);
}

/** Where a loose page's version root sits now: beside the page, wherever it is, when the page is at that root; `base` otherwise. */
export function rootOf(base: string, pageRel: string, pagePath: string): string {
  return pageRel.includes("/") ? base : dirOf(pagePath);
}

/**
 * Where each recorded file of a loose page is in its version, `rels` its
 * files there: a path beneath one of `bases`, in that order, at its path from
 * there; any other at the longest of `rels` it ends with, as a file laid out
 * from a root the page has since left. Each of `rels` places one path at most,
 * and a path none fits is in no version file's place.
 */
export function placedAt(paths: readonly string[], rels: readonly string[], bases: readonly string[]): Map<string, string> {
  const free = new Set(rels);
  const out = new Map<string, string>();
  const ordered = [...paths].sort(byString);
  for (const base of bases) {
    for (const p of ordered) {
      if (out.has(p) || (base !== "" && !beneath(base, p))) continue;
      const rel = relIn(base, p);
      if (!free.has(rel)) continue;
      out.set(p, rel);
      free.delete(rel);
    }
  }
  for (const p of ordered) {
    if (out.has(p)) continue;
    const rel = [...free].filter((r) => p === r || p.endsWith(`/${r}`)).sort((a, b) => b.length - a.length || byString(a, b))[0];
    if (rel === undefined) continue;
    out.set(p, rel);
    free.delete(rel);
  }
  return out;
}

/**
 * What a loose page's version loses and gains once it shows `shown`, its
 * version's root sitting at `root`: `drop`, each copy it no longer shows,
 * with its path in the version; `add`, each file it newly shows beneath that
 * root, at its path from there, a copy unless `writers` gives it to this
 * page. What it writes stays, shown or not. A file outside the root can't be
 * held where the page finds it, and one at a path its version already holds
 * (`held`) for something else would replace it: neither comes in.
 */
export function shownAgain(input: {
  docId: string;
  shown: readonly string[];
  root: string;
  writes: ReadonlyMap<string, string>;
  copies: ReadonlyMap<string, string>;
  held: ReadonlySet<string>;
  writers: Record<string, string>;
}): { drop: [string, string][]; add: { path: string; rel: string; copy: boolean }[] } {
  const showing = new Set(input.shown);
  const drop = [...input.copies].filter(([p]) => !showing.has(p));
  const held = new Set(input.held);
  const add: { path: string; rel: string; copy: boolean }[] = [];
  for (const p of input.shown) {
    if (input.writes.has(p) || input.copies.has(p) || (input.root !== "" && !beneath(input.root, p))) continue;
    const rel = relIn(input.root, p);
    if (held.has(rel)) continue;
    held.add(rel);
    add.push({ path: p, rel, copy: input.writers[p] !== input.docId });
  }
  return { drop, add };
}

/** What `handOver` and the plans read of a record. */
export interface ShownRecord {
  path?: string;
  paths: Record<string, string>;
  shown?: { base: string; copies: Record<string, string> };
}

const sorted = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => byString(a, b)));

/**
 * What a loose page's version writes that its record doesn't name: each file
 * but its page and its copies (`rels`, its version's files, the rendering
 * left out), at its path from its version's root as its layout puts it
 * (`rootOf`, `placedAt`), but one its record writes already. All of them for
 * a page Put back let go of its files (lib/github/breaker.ts `letGo`), which
 * sends them again as it wrote them; they stay its claim until its record
 * names them again (ruling 4b-R46).
 */
export function writesOf(rec: ShownRecord, rels: readonly string[], page: string, pagePath: string): string[] {
  const shown = rec.shown;
  if (!shown) return [];
  const root = rootOf(shown.base, page, pagePath);
  const recordedPage = rec.path ?? "";
  const others = rels.filter((r) => r !== page);
  const placed = placedAt([...Object.keys(rec.paths).filter((p) => p !== recordedPage), ...Object.keys(shown.copies)], others, [shown.base, root]);
  const taken = new Set(placed.values());
  return others
    .filter((r) => !taken.has(r))
    .map((r) => (root === "" ? r : `${root}/${r}`))
    .filter((p) => !Object.hasOwn(rec.paths, p))
    .sort(byString);
}

/**
 * The records a hand-over changes: each file no record writes any more goes
 * from the `shown.copies` of the first page by path that holds it as a copy,
 * among those `holds` says are here to take it, into that record's `paths`
 * with the copy's agreed hash. Only that page's record changes, so exactly
 * one writes it. A file a page's version still writes (`also.writing`, its
 * path to that page, `writesOf`) is written, and one .bikeshedignore leaves
 * out (`also.skip`) goes to nobody, since nothing writes it while the line
 * stands (ruling 4b-R46).
 */
export function handOver(
  records: ReadonlyMap<string, ShownRecord>,
  holds: (docId: string) => boolean,
  also: { writing?: ReadonlyMap<string, string>; skip?: (path: string) => boolean } = {},
): Map<string, { paths: Record<string, string>; copies: Record<string, string> }> {
  const writing = new Map<string, string>();
  for (const docId of [...records.keys()].sort(byString)) for (const p of Object.keys(records.get(docId)!.paths)) if (!writing.has(p)) writing.set(p, docId);
  for (const [p, docId] of also.writing ?? []) if (!writing.has(p)) writing.set(p, docId);
  const skip = also.skip ?? (() => false);
  const holders = [...records].filter(([docId, r]) => r.shown !== undefined && holds(docId));
  const shows = Object.fromEntries(
    holders.map(([docId, r]) => [docId, { page: r.path ?? "", shown: [...Object.keys(r.paths).filter((p) => p !== r.path), ...Object.keys(r.shown!.copies)] }]),
  );
  const writers = assignWriters(shows, Object.fromEntries(writing));
  const out = new Map<string, { paths: Record<string, string>; copies: Record<string, string> }>();
  for (const [docId, r] of holders.sort(([a], [b]) => byString(a, b))) {
    const copies = r.shown!.copies;
    const taken = Object.keys(copies).filter((c) => !writing.has(c) && !skip(c) && writers[c] === docId);
    if (taken.length === 0) continue;
    out.set(docId, {
      paths: sorted({ ...r.paths, ...Object.fromEntries(taken.map((c) => [c, copies[c]])) }),
      copies: sorted(Object.fromEntries(Object.entries(copies).filter(([c]) => !taken.includes(c)))),
    });
  }
  return out;
}

/**
 * How a loose page's copies stand, by the git SHAs of its version's files
 * (`bikeshed`, null for one too large to compare, and so for GitHub to hold)
 * and the branch's (`github`): `shared`, the copies Bikeshed changed while
 * GitHub still has the agreed bytes, which stay in Bikeshed; `changed`, those
 * GitHub changed to something Bikeshed doesn't hold, which wait as 4a's
 * both-changed rule says. A copy too large to compare is always Bikeshed's
 * change (ruling 4b-R52). A copy its version no longer holds, or that .bikeshedignore leaves
 * alone, is neither. `copies` is what its record keeps once the pass agrees
 * them: a copy both sides hold the same new bytes of at those bytes, none
 * its version no longer holds, and the rest as they were.
 */
export function copyStates(
  copies: Record<string, string>,
  bikeshed: ReadonlyMap<string, string | null>,
  github: ReadonlyMap<string, string>,
  ignored: (path: string, dir: boolean) => boolean,
): { shared: string[]; changed: string[]; copies: Record<string, string> } {
  const shared: string[] = [];
  const changed: string[] = [];
  const kept: [string, string][] = [];
  for (const [p, agreed] of Object.entries(copies)) {
    if (ignored(p, false)) {
      kept.push([p, agreed]);
      continue;
    }
    if (!bikeshed.has(p)) continue;
    const mine = bikeshed.get(p)!;
    const theirs = github.get(p);
    kept.push([p, mine !== null && theirs !== undefined && mine === theirs ? theirs : agreed]);
    // One too large to compare is too large for GitHub to hold, so never the bytes agreed, nor GitHub's (ruling 4b-R52).
    if (theirs === agreed) {
      if (mine !== agreed) shared.push(p);
    } else if (mine !== theirs) changed.push(p);
  }
  return { shared: shared.sort(byString), changed: changed.sort(byString), copies: Object.fromEntries(kept.sort(([a], [b]) => byString(a, b))) };
}
