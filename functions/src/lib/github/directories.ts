// SPDX-License-Identifier: Apache-2.0
// Reading many repository paths by the directories they are in, at a cost that grows with the paths and not with how deep they go (SPEC §27).

/**
 * A leaf: pure, and imports nothing.
 *
 * Anybody who can push decides how deep a path goes and how many files one
 * directory holds. Asking something of every directory above every file, by
 * slicing each one's path out again, costs the files times the depth times
 * the length of a path, so a listing GitHub gives in a second took a pass
 * minutes. What is asked of a directory is asked here once, from what was
 * made of the one above it.
 */

/** Code-unit order, never the locale's, so an answer is the same on every machine. */
const byString = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** The directory a path is in, `""` at the top. */
const dirOf = (p: string) => p.slice(0, Math.max(p.lastIndexOf("/"), 0));

/**
 * What `of` makes of each directory beneath `root` from what it made of the
 * one above it, `top` being `root`'s own: worked out once for each, when
 * first asked, however many paths run through it. Asked only of `root` and
 * of what is beneath it.
 */
export function perDirectory<T>(root: string, top: T, of: (above: T, dir: string) => T): (dir: string) => T {
  const known = new Map<string, { made: T }>([[root, { made: top }]]);
  return (dir) => {
    const waiting: string[] = [];
    let at = known.get(dir);
    for (let d = dir; at === undefined; at = known.get(d)) {
      waiting.push(d);
      d = dirOf(d);
    }
    for (const d of waiting.reverse()) {
      at = { made: of(at.made, d) };
      known.set(d, at);
    }
    return at.made;
  };
}

/** Paths in order, so what lies beneath a directory is one contiguous run of them. */
export class SortedPaths {
  private sorted: string[];
  constructor(paths: Iterable<string>) {
    this.sorted = [...paths].sort(byString);
  }
  /** Where the run beneath `prefix` starts. */
  private from(prefix: string): number {
    let lo = 0;
    let hi = this.sorted.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (this.sorted[mid] < prefix) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }
  /** Every path strictly beneath `dir`, by its exact spelling, in order; all of them beneath `""`. */
  beneath(dir: string): string[] {
    const prefix = dir === "" ? "" : dir + "/";
    const start = this.from(prefix);
    let end = start;
    while (end < this.sorted.length && this.sorted[end].startsWith(prefix)) end++;
    return this.sorted.slice(start, end);
  }
  /** Whether any path is. */
  any(dir: string): boolean {
    const prefix = dir === "" ? "" : dir + "/";
    const at = this.from(prefix);
    return at < this.sorted.length && this.sorted[at].startsWith(prefix);
  }
}

interface Place<T> {
  above: Place<T> | null;
  inside: Place<T>[];
  here: T[];
}

/** An index of entries by path, each path a place in one tree, which answers what is at, beneath and above one. */
export class PathIndex<T extends { key: string }> {
  private top: Place<T> = { above: null, inside: [], here: [] };
  private place = perDirectory<Place<T>>("", this.top, (above) => {
    const made: Place<T> = { above, inside: [], here: [] };
    above.inside.push(made);
    return made;
  });
  add(entry: T) {
    this.place(entry.key).here.push(entry);
  }
  /** Whether an entry at `key`, or at a path beneath it, is one `test` takes, stopping at the first. */
  someFrom(key: string, test: (entry: T) => boolean): boolean {
    const todo = [this.place(key)];
    for (let p = todo.pop(); p; p = todo.pop()) {
      if (p.here.some(test)) return true;
      for (const q of p.inside) todo.push(q);
    }
    return false;
  }
  /** Whether an entry at a directory `key` is in is one `test` takes. */
  someAbove(key: string, test: (entry: T) => boolean): boolean {
    for (let p = this.place(key).above; p; p = p.above) if (p.here.some(test)) return true;
    return false;
  }
  /** Entries of the same key, entries inside it, and entries where it needs a directory. */
  against(key: string): T[] {
    const out: T[] = [];
    const take = (entry: T) => {
      out.push(entry);
      return false;
    };
    this.someFrom(key, take);
    this.someAbove(key, take);
    return out;
  }
  /**
   * Joins every two entries that clash, in time linear in the entries: all
   * of one key clash with each other, and each entry inside a key clashes
   * with every entry at it, so one stands for the rest, and the nearest key
   * above an entry, joined to the ones above it, for them all.
   */
  joinClashing(join: (a: T, b: T) => void) {
    const todo: { place: Place<T>; over: T | undefined }[] = [{ place: this.top, over: undefined }];
    for (let at = todo.pop(); at; at = todo.pop()) {
      const over = at.over ?? at.place.here[0];
      for (const entry of at.place.here) if (entry !== over) join(over!, entry);
      const next = at.place.here[0] ?? over;
      for (const q of at.place.inside) todo.push({ place: q, over: next });
    }
  }
}
