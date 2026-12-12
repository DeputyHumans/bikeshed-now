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
 *
 * Anyone who can push writes the file, and every pattern may be asked of
 * every path, so one reading of a branch's tree has a budget
 * (`IGNORE_MAX_STEPS`), counted in steps of the matching and never in time:
 * the same file and the same tree get the same answer on any machine. Past
 * it nothing is answered: `ignoring` throws the caller's own error, the one
 * it has for a file over `IGNORE_MAX_BYTES`.
 */

/** The file, at the repository's root. */
export const IGNORE_FILE = ".bikeshedignore";
/** The most of it read: over this, Bikeshed can't tell what to leave alone, and the connection pauses `ignore-too-large`. */
export const IGNORE_MAX_BYTES = 1_048_576;
/**
 * The most steps of matching one reading of a tree may take. A step is about
 * a character compared: a pattern opened, a set asked or a path looked up
 * costs several, and two patterns passed over at a glance cost one. Chosen by
 * measuring. What a repository takes grows with its paths, their length and
 * how many of the patterns hold a wildcard. Under 300 ordinary patterns,
 * 100,000 paths of about 30 characters took a fifth of it, and of about 70
 * characters a third to nine tenths; 20,000 of those took under a fifth. With
 * a wildcard in every one of the 300, 100,000 paths of 70 characters go over
 * it. A file written to spend it all holds the process for a second or so.
 */
export const IGNORE_MAX_STEPS = 300_000_000;
/** The same for every path asked that isn't in the tree: what records name, and where documents go. */
export const IGNORE_BESIDE_STEPS = 100_000_000;

/** One character a pattern names: itself, any but a slash, or one of a set, whose members each cost a step to ask. */
type Token = { kind: "char"; c: string } | { kind: "any" } | { kind: "set"; negated: boolean; test: (c: string) => boolean; cost: number } | { kind: "star" };
/** One path segment by its tokens: `literal` when every one is a character, else the characters it must start and end with. */
interface Glob {
  kind: "glob";
  tokens: Token[];
  literal: string | null;
  head: string;
  tail: string;
}
/** A segment: one path segment, or any number of them. */
type Segment = Glob | { kind: "globstar" };

interface Pattern {
  negated: boolean;
  dirOnly: boolean;
  /** No slash but a trailing one: it matches a name at any depth. */
  basename: boolean;
  segments: Segment[];
}

/** The last pattern, by its place in the file, that names one exact thing: whatever it is, and as a directory only. -1 for none. */
interface Exact {
  any: number;
  dir: number;
}

/**
 * What a parsed file says, in its order: the last pattern that matches a path
 * decides. One with no wildcard names one exact name or path, so it is looked
 * up (`names`, `paths`); the rest are `tried`.
 */
export interface IgnoreRules {
  readonly patterns: readonly Pattern[];
  readonly names: ReadonlyMap<string, Exact>;
  readonly paths: ReadonlyMap<string, Exact>;
  readonly tried: Tried;
}

/**
 * The patterns with a wildcard, in the file's order: the place of each, and
 * the first and last characters a name must have for it to match, 0 for any.
 * Kept flat, side by side, so most are passed over at a glance.
 */
interface Tried {
  at: Uint32Array;
  first: Uint16Array;
  last: Uint16Array;
}

/** What opening a pattern costs beside passing it over, in steps. */
const OPEN_COST = 8;

/** What is left of a budget of steps, and the error to throw once it is gone. */
class Meter {
  constructor(
    public left: number,
    private readonly over: () => Error,
  ) {}
  spend(steps: number): void {
    this.left -= steps;
    if (this.left < 0) throw this.over();
  }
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

/** What asking a class costs beside a character, in steps: it is a regular expression over one character. */
const CLASS_COST = 4;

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
  let cost = 3;
  let first = true;
  for (; j < chars.length; j++) {
    let c = chars[j];
    if (c === "]" && !first) return { token: { kind: "set", negated, test: (x) => tests.some((t) => t(x)), cost }, next: j + 1 };
    first = false;
    cost++;
    if (c === "[" && chars[j + 1] === ":") {
      const end = chars.indexOf(":", j + 2);
      if (end < 0 || chars[end + 1] !== "]") {
        tests.push((x) => x === "[");
        continue;
      }
      const name = chars.slice(j + 2, end).join("");
      if (!Object.hasOwn(CLASSES, name)) return null;
      tests.push(CLASSES[name]);
      cost += CLASS_COST;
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

/** A path segment's tokens, with what can be told of them before any character is compared. */
function globOf(tokens: Token[]): Glob {
  let head = "";
  let tail = "";
  let from = 0;
  for (let t = tokens[from]; t?.kind === "char"; t = tokens[++from]) head += t.c;
  if (from === tokens.length) return { kind: "glob", tokens, literal: head, head, tail };
  let to = tokens.length;
  for (let t = tokens[to - 1]; t?.kind === "char"; t = tokens[--to - 1]);
  for (const t of tokens.slice(to)) if (t.kind === "char") tail += t.c;
  return { kind: "glob", tokens, literal: null, head, tail };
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
    return stars && !basename ? { kind: "globstar" as const } : globOf(collapsed);
  });
  // A trailing `/**` matches what is inside, at least one segment more, never the directory itself.
  if (segments.length > 1 && segments[segments.length - 1].kind === "globstar") segments.push(globOf([{ kind: "star" }]));
  return { negated, dirOnly, basename, segments };
}

/** The one name or path a pattern with no wildcard matches, or null for any other. */
function exactOf(p: Pattern): string | null {
  const parts: string[] = [];
  for (const s of p.segments) {
    if (s.kind !== "glob" || s.literal === null) return null;
    parts.push(s.literal);
  }
  return parts.join("/");
}

/** Parse a .bikeshedignore. */
export function parseIgnore(text: string): IgnoreRules {
  const body = text.startsWith("\uFEFF") ? text.slice(1) : text;
  const patterns: Pattern[] = [];
  const names = new Map<string, Exact>();
  const paths = new Map<string, Exact>();
  const wild: number[] = [];
  for (const line of body.split("\n")) {
    const p = patternOf(line);
    if (!p) continue;
    const at = patterns.push(p) - 1;
    const exact = exactOf(p);
    if (exact === null) {
      wild.push(at);
      continue;
    }
    const by = p.basename ? names : paths;
    let found = by.get(exact);
    if (!found) by.set(exact, (found = { any: -1, dir: -1 }));
    found[p.dirOnly ? "dir" : "any"] = at;
  }
  const tried: Tried = { at: Uint32Array.from(wild), first: new Uint16Array(wild.length), last: new Uint16Array(wild.length) };
  for (const [i, at] of wild.entries()) {
    const { segments } = patterns[at];
    const name = segments[segments.length - 1];
    if (name.kind !== "glob") continue;
    const tail = name.literal ?? name.tail;
    if (name.head !== "") tried.first[i] = name.head.charCodeAt(0);
    if (tail !== "") tried.last[i] = tail.charCodeAt(tail.length - 1);
  }
  return { patterns, names, paths, tried };
}

/** A path segment as the matching reads it: its characters, split once however many patterns ask. */
interface Name {
  text: string;
  chars: string[] | null;
}
const nameOf = (text: string): Name => ({ text, chars: null });

const tokenMatches = (t: Token, c: string): boolean => (t.kind === "char" ? t.c === c : t.kind === "any" ? true : t.kind === "set" ? t.test(c) !== t.negated : false);

/** One path segment against one pattern segment, going back only to the last asterisk. */
function segmentMatches(glob: Glob, name: Name, meter: Meter): boolean {
  const { tokens, literal, head, tail } = glob;
  const { text } = name;
  if (literal !== null) {
    if (literal.length !== text.length) return false;
    meter.spend(text.length);
    return literal === text;
  }
  // What it must start and end with, before any character is compared one by one: most patterns stop here.
  if (head.length + tail.length > text.length) return false;
  meter.spend(head.length + tail.length);
  if (!text.startsWith(head) || !text.endsWith(tail)) return false;
  const chars = (name.chars ??= [...text]);
  let ti = 0;
  let ci = 0;
  let starAt = -1;
  let starFrom = 0;
  // Counted here and spent at the end, or once it is all that is left: a long name could cost more than the whole budget.
  let steps = 0;
  const { left } = meter;
  let matched = true;
  while (ci < chars.length) {
    const t = tokens[ti];
    steps += t !== undefined && t.kind === "set" ? t.cost : 1;
    if (steps > left) break;
    if (t !== undefined && t.kind === "star") {
      starAt = ti++;
      starFrom = ci;
      // Nothing after it: it takes the rest.
      if (ti === tokens.length) break;
    } else if (t !== undefined && tokenMatches(t, chars[ci])) {
      ti++;
      ci++;
    } else if (starAt >= 0) {
      ti = starAt + 1;
      ci = ++starFrom;
    } else {
      matched = false;
      break;
    }
  }
  meter.spend(steps);
  if (!matched) return false;
  while (tokens[ti]?.kind === "star") ti++;
  return ti === tokens.length;
}

/** A path's segments against a pattern's, `**` taking any number of them, going back only to the last `**`. */
function pathMatches(segments: Segment[], parts: Name[], meter: Meter): boolean {
  // Its last segment must match the path's last, and its first the first: most patterns stop here, whatever is between them.
  const last = segments[segments.length - 1];
  if (last.kind === "glob" && !segmentMatches(last, parts[parts.length - 1], meter)) return false;
  const first = segments[0];
  if (first.kind === "glob" && !segmentMatches(first, parts[0], meter)) return false;
  let si = 0;
  let pi = 0;
  let starAt = -1;
  let starFrom = 0;
  while (pi < parts.length) {
    meter.spend(1);
    const s = segments[si];
    if (s !== undefined && s.kind === "globstar") {
      starAt = si++;
      starFrom = pi;
    } else if (s !== undefined && segmentMatches(s, parts[pi], meter)) {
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

/** The last pattern that matches this one path by its exact name or path, by its place; -1 for none. */
function exactly(rules: IgnoreRules, path: string, name: string, dir: boolean): number {
  let last = -1;
  for (const found of [rules.names.get(name), rules.paths.get(path)]) {
    if (found) last = Math.max(last, found.any, dir ? found.dir : -1);
  }
  return last;
}

/** What the last pattern matching this one path says, ignoring the directories above it: excluded, re-included, or nothing. */
function verdict(rules: IgnoreRules, path: string, dir: boolean, meter: Meter): boolean | undefined {
  // The path is looked up whole, however few patterns there are: a directory of many levels is asked level by level.
  meter.spend(1 + path.length);
  const name = nameOf(path.slice(path.lastIndexOf("/") + 1));
  let parts: Name[] | null = null;
  const known = exactly(rules, path, name.text, dir);
  const { at, first, last } = rules.tried;
  const starts = name.text.charCodeAt(0);
  const ends = name.text.charCodeAt(name.text.length - 1);
  /** Patterns passed over since the last one opened, spent with it, two to a step. */
  let passed = 0;
  for (let i = at.length - 1; i >= 0 && at[i] > known; i--) {
    passed++;
    if ((first[i] !== 0 && first[i] !== starts) || (last[i] !== 0 && last[i] !== ends)) continue;
    meter.spend((passed >> 1) + OPEN_COST);
    passed = 0;
    const p = rules.patterns[at[i]];
    if (p.dirOnly && !dir) continue;
    if (p.basename) {
      const only = p.segments[0];
      if (only.kind === "glob" && segmentMatches(only, name, meter)) return !p.negated;
      continue;
    }
    // Split once, when the first pattern that reads the whole path asks.
    if (parts === null) {
      meter.spend(path.length * 2);
      parts = path.split("/").map(nameOf);
    }
    if (pathMatches(p.segments, parts, meter)) return !p.negated;
  }
  meter.spend(passed >> 1);
  return known < 0 ? undefined : !rules.patterns[known].negated;
}

/**
 * Whether the rules leave a repository path alone: it, or any directory above
 * it, is excluded by the last pattern that matches it. `dir` says the path is
 * a directory. The root is never excluded.
 */
export function ignores(rules: IgnoreRules, path: string, dir: boolean): boolean {
  return ignoring(rules)(path, dir);
}

/** What one reading of a branch asks, for `ignoring`. */
export interface Reading {
  /** Every path of the tree that is not a directory. All of them, and each directory above one, are asked at once, within one budget. */
  tree?: Iterable<string>;
  /** Other paths known by then to be asked: what records name, where documents go. They spend the second budget, as a path asked later does. */
  beside?: Iterable<string>;
  /** The error for a budget spent. */
  over?: () => Error;
  /** The tree's budget, and the one for what isn't in it, unless a test says otherwise. */
  steps?: number;
  besideSteps?: number;
}

/**
 * The rules as one question about any path, each answer kept, so a branch's
 * many paths under a few directories ask each directory once, and a path
 * asked again costs nothing.
 *
 * The whole tree is asked here, before anything is answered, so what it costs
 * depends on the file and the tree alone, never on the order a caller asks
 * in, and a caller that gets its answer back has every answer about the tree.
 * A path that isn't in the tree spends a budget of its own. Either budget
 * spent, `over`'s error is thrown, never an answer: nothing may read it as a
 * path left alone, or as one that isn't.
 */
export function ignoring(rules: IgnoreRules, reading: Reading = {}): (path: string, dir: boolean) => boolean {
  if (rules.patterns.length === 0) return () => false;
  const { tree = [], beside = [], steps = IGNORE_MAX_STEPS, besideSteps = IGNORE_BESIDE_STEPS, over = () => new Error(`${IGNORE_FILE} takes too many steps to match`) } = reading;
  let meter = new Meter(steps, over);
  const dirs = new Map<string, boolean>();
  const files = new Map<string, boolean>();
  /** Whether a directory is left alone, asked from the highest above it not asked yet, and not further down than the first that is. */
  const excludedDir = (d: string): boolean => {
    const asked = dirs.get(d);
    if (asked !== undefined) return asked;
    const waiting = [d];
    let up = d.lastIndexOf("/");
    let above: boolean | undefined;
    for (; up > 0; up = d.lastIndexOf("/", up - 1)) {
      const parent = d.slice(0, up);
      above = dirs.get(parent);
      if (above !== undefined) break;
      waiting.push(parent);
    }
    let known = above ?? false;
    for (let i = waiting.length - 1; i >= 0; i--) {
      known = known || verdict(rules, waiting[i], true, meter) === true;
      dirs.set(waiting[i], known);
    }
    return known;
  };
  const ask = (path: string, dir: boolean): boolean => {
    if (path === "") return false;
    if (dir) return excludedDir(path);
    const asked = files.get(path);
    if (asked !== undefined) return asked;
    const up = path.lastIndexOf("/");
    const known = (up > 0 && excludedDir(path.slice(0, up))) || verdict(rules, path, false, meter) === true;
    files.set(path, known);
    return known;
  };
  for (const path of tree) ask(path, false);
  meter = new Meter(besideSteps, over);
  for (const path of beside) ask(path, false);
  return ask;
}
