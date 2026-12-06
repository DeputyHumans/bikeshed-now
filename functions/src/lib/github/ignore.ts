// SPDX-License-Identifier: Apache-2.0
// What .bikeshedignore at a repository's root leaves alone, read as git reads a .gitignore there, with no dependency (SPEC §27).

/**
 * The syntax is git's, for a file at the root, and every path is a
 * repository path, relative to it:
 *
 * - A blank line matches nothing, and one starting with `#` is a comment.
 *   `\#` and `\!` start a pattern with a `#` or a `!`.
 * - Trailing spaces are trimmed unless quoted with a backslash. A line may
 *   end in CRLF, and the file may start with a byte order mark.
 * - `!` re-includes what an earlier pattern excluded, and the last pattern
 *   that matches decides; but nothing beneath an excluded directory can be
 *   re-included, since git never looks inside one.
 * - A `/` at the start or in the middle anchors a pattern to the root;
 *   otherwise it matches a name at any depth. A trailing `/` matches
 *   directories only.
 * - `*`, `?` and `[…]` never match a `/`. A whole segment of two asterisks
 *   or more matches any number of directories: leading, it finds what
 *   follows at any depth; between two segments, it matches none between
 *   them too; trailing, it matches everything inside, never the directory
 *   itself. Any other run of asterisks is one asterisk.
 *
 * Matching walks a pattern segment by segment, and a segment character by
 * character, going back only to the last asterisk: never a regular
 * expression, so no pattern, however written, costs more than the lengths
 * of the pattern and the path multiplied. Characters are code points, and
 * case counts, as it does on GitHub.
 */

/** The file, at the repository's root. */
export const IGNORE_FILE = ".bikeshedignore";
/** The most of it read: over this, Bikeshed can't tell what to leave alone, and the connection pauses `ignore-too-large`. */
export const IGNORE_MAX_BYTES = 1_048_576;

/** One character a pattern names: itself, any but a slash, or one of a set. */
type Token = { kind: "char"; c: string } | { kind: "any" } | { kind: "set"; negated: boolean; test: (c: string) => boolean } | { kind: "star" };
/** A segment: one path segment by its tokens, or any number of them. */
type Segment = { kind: "glob"; tokens: Token[] } | { kind: "globstar" };

interface Pattern {
  negated: boolean;
  dirOnly: boolean;
  /** No slash but a trailing one: it matches a name at any depth. */
  basename: boolean;
  segments: Segment[];
}

/** What a parsed file says, in its order: the last pattern that matches a path decides. */
export interface IgnoreRules {
  readonly patterns: readonly Pattern[];
}

const CLASSES: Record<string, (c: string) => boolean> = {
  alnum: (c) => /^[A-Za-z0-9]$/.test(c),
  alpha: (c) => /^[A-Za-z]$/.test(c),
  blank: (c) => c === " " || c === "\t",
  cntrl: (c) => /^[\x00-\x1f\x7f]$/.test(c),
  digit: (c) => /^[0-9]$/.test(c),
  graph: (c) => /^[\x21-\x7e]$/.test(c),
  lower: (c) => /^[a-z]$/.test(c),
  print: (c) => /^[\x20-\x7e]$/.test(c),
  punct: (c) => /^[!-/:-@[-`{-~]$/.test(c),
  space: (c) => /^[ \t\n\v\f\r]$/.test(c),
  upper: (c) => /^[A-Z]$/.test(c),
  xdigit: (c) => /^[0-9A-Fa-f]$/.test(c),
};

/**
 * A set from `[` at `chars[i]`: its token and where it ends, or null when it
 * never closes or names a class git doesn't know, which git takes as a
 * pattern that matches nothing.
 */
function setAt(chars: string[], i: number): { token: Token; next: number } | null {
  let j = i + 1;
  let negated = false;
  if (chars[j] === "!" || chars[j] === "^") {
    negated = true;
    j++;
  }
  const tests: ((c: string) => boolean)[] = [];
  let first = true;
  for (; j < chars.length; j++) {
    let c = chars[j];
    if (c === "]" && !first) return { token: { kind: "set", negated, test: (x) => tests.some((t) => t(x)) }, next: j + 1 };
    first = false;
    if (c === "[" && chars[j + 1] === ":") {
      const end = chars.indexOf(":", j + 2);
      if (end < 0 || chars[end + 1] !== "]") {
        tests.push((x) => x === "[");
        continue;
      }
      const name = chars.slice(j + 2, end).join("");
      if (!Object.hasOwn(CLASSES, name)) return null;
      tests.push(CLASSES[name]);
      j = end + 1;
      continue;
    }
    if (c === "\\") {
      j++;
      if (j >= chars.length) return null;
      c = chars[j];
    }
    if (chars[j + 1] === "-" && j + 2 < chars.length && chars[j + 2] !== "]") {
      let hi = chars[j + 2];
      j += 2;
      if (hi === "\\") {
        j++;
        if (j >= chars.length) return null;
        hi = chars[j];
      }
      const lo = c.codePointAt(0)!;
      const top = hi.codePointAt(0)!;
      tests.push((x) => {
        const at = x.codePointAt(0)!;
        return at >= lo && at <= top;
      });
      continue;
    }
    const literal = c;
    tests.push((x) => x === literal);
  }
  return null;
}

/** A pattern's tokens split at its slashes into segments, or null when it can match nothing at all. */
function segmentsOf(body: string): Token[][] | null {
  const chars = [...body];
  const segments: Token[][] = [[]];
  for (let i = 0; i < chars.length; ) {
    const c = chars[i];
    const here = segments[segments.length - 1];
    if (c === "\\") {
      // A trailing backslash escapes nothing: git matches nothing with it.
      if (i + 1 >= chars.length) return null;
      const next = chars[i + 1];
      if (next === "/") segments.push([]);
      else here.push({ kind: "char", c: next });
      i += 2;
    } else if (c === "/") {
      segments.push([]);
      i++;
    } else if (c === "*") {
      here.push({ kind: "star" });
      i++;
    } else if (c === "?") {
      here.push({ kind: "any" });
      i++;
    } else if (c === "[") {
      const set = setAt(chars, i);
      if (!set) return null;
      here.push(set.token);
      i = set.next;
    } else {
      here.push({ kind: "char", c });
      i++;
    }
  }
  return segments;
}

/** Trailing spaces trimmed, but one quoted with a backslash, and any before it, kept: as git trims a line. */
function trimTrailing(line: string): string {
  let end = line.length;
  let lastSpace = -1;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === " ") {
      if (lastSpace < 0) lastSpace = i;
    } else if (c === "\\") {
      lastSpace = -1;
      i++;
    } else {
      lastSpace = -1;
    }
  }
  if (lastSpace >= 0) end = lastSpace;
  return line.slice(0, end);
}

/** One line as a pattern, or null for one that matches nothing. */
function patternOf(raw: string): Pattern | null {
  let line = trimTrailing(raw.endsWith("\r") ? raw.slice(0, -1) : raw);
  if (line === "" || line.startsWith("#")) return null;
  let negated = false;
  if (line.startsWith("!")) {
    negated = true;
    line = line.slice(1);
  }
  let dirOnly = false;
  if (line.endsWith("/")) {
    dirOnly = true;
    line = line.slice(0, -1);
  }
  if (line === "") return null;
  const basename = !line.includes("/");
  if (line.startsWith("/")) line = line.slice(1);
  const split = segmentsOf(line);
  if (!split) return null;
  const segments: Segment[] = split.map((tokens) => {
    const stars = tokens.length >= 2 && tokens.every((t) => t.kind === "star");
    // Any other run of asterisks is one.
    const collapsed = tokens.filter((t, i) => !(t.kind === "star" && tokens[i - 1]?.kind === "star"));
    return stars && !basename ? { kind: "globstar" as const } : { kind: "glob" as const, tokens: collapsed };
  });
  // A trailing `/**` matches what is inside, at least one segment more, never the directory itself.
  if (segments.length > 1 && segments[segments.length - 1].kind === "globstar") segments.push({ kind: "glob", tokens: [{ kind: "star" }] });
  return { negated, dirOnly, basename, segments };
}

/** Parse a .bikeshedignore. */
export function parseIgnore(text: string): IgnoreRules {
  const body = text.startsWith("﻿") ? text.slice(1) : text;
  const patterns: Pattern[] = [];
  for (const line of body.split("\n")) {
    const p = patternOf(line);
    if (p) patterns.push(p);
  }
  return { patterns };
}

const tokenMatches = (t: Token, c: string): boolean => (t.kind === "char" ? t.c === c : t.kind === "any" ? true : t.kind === "set" ? t.test(c) !== t.negated : false);

/** One path segment against one pattern segment's tokens, going back only to the last asterisk. */
function segmentMatches(tokens: Token[], name: string): boolean {
  const chars = [...name];
  let ti = 0;
  let ci = 0;
  let starAt = -1;
  let starFrom = 0;
  while (ci < chars.length) {
    const t = tokens[ti];
    if (t !== undefined && t.kind === "star") {
      starAt = ti++;
      starFrom = ci;
    } else if (t !== undefined && tokenMatches(t, chars[ci])) {
      ti++;
      ci++;
    } else if (starAt >= 0) {
      ti = starAt + 1;
      ci = ++starFrom;
    } else {
      return false;
    }
  }
  while (tokens[ti]?.kind === "star") ti++;
  return ti === tokens.length;
}

/** A path's segments against a pattern's, `**` taking any number of them, going back only to the last `**`. */
function pathMatches(segments: Segment[], parts: string[]): boolean {
  let si = 0;
  let pi = 0;
  let starAt = -1;
  let starFrom = 0;
  while (pi < parts.length) {
    const s = segments[si];
    if (s !== undefined && s.kind === "globstar") {
      starAt = si++;
      starFrom = pi;
    } else if (s !== undefined && segmentMatches(s.tokens, parts[pi])) {
      si++;
      pi++;
    } else if (starAt >= 0) {
      si = starAt + 1;
      pi = ++starFrom;
    } else {
      return false;
    }
  }
  while (segments[si]?.kind === "globstar") si++;
  return si === segments.length;
}

function matches(p: Pattern, path: string, dir: boolean): boolean {
  if (p.dirOnly && !dir) return false;
  if (p.basename) {
    const name = path.slice(path.lastIndexOf("/") + 1);
    const only = p.segments[0];
    return only.kind === "glob" && segmentMatches(only.tokens, name);
  }
  return pathMatches(p.segments, path.split("/"));
}

/** What the last pattern matching this one path says, ignoring the directories above it: excluded, re-included, or nothing. */
function verdict(rules: IgnoreRules, path: string, dir: boolean): boolean | undefined {
  for (let i = rules.patterns.length - 1; i >= 0; i--) {
    const p = rules.patterns[i];
    if (matches(p, path, dir)) return !p.negated;
  }
  return undefined;
}

/**
 * Whether the rules leave a repository path alone: it, or any directory above
 * it, is excluded by the last pattern that matches it. `dir` says the path is
 * a directory. The root is never excluded.
 */
export function ignores(rules: IgnoreRules, path: string, dir: boolean): boolean {
  if (path === "" || rules.patterns.length === 0) return false;
  const parts = path.split("/");
  for (let i = 1; i < parts.length; i++) if (verdict(rules, parts.slice(0, i).join("/"), true) === true) return true;
  return verdict(rules, path, dir) === true;
}

/**
 * The rules as one question about any path, each directory's answer kept, so
 * a branch's many paths under a few directories ask each directory once.
 */
export function ignoring(rules: IgnoreRules): (path: string, dir: boolean) => boolean {
  if (rules.patterns.length === 0) return () => false;
  const dirs = new Map<string, boolean>();
  const excludedDir = (d: string): boolean => {
    let known = dirs.get(d);
    if (known === undefined) {
      const up = d.lastIndexOf("/");
      known = (up > 0 && excludedDir(d.slice(0, up))) || verdict(rules, d, true) === true;
      dirs.set(d, known);
    }
    return known;
  };
  return (path, dir) => {
    if (path === "") return false;
    const up = path.lastIndexOf("/");
    if (up > 0 && excludedDir(path.slice(0, up))) return true;
    return dir ? excludedDir(path) : verdict(rules, path, false) === true;
  };
}
