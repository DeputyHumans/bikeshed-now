// SPDX-License-Identifier: Apache-2.0
// Two rows with one title: what tells them apart in a list (SPEC §13).

/** How a row is told apart from another in its list with the same title. */
export interface TwinMark {
  /** It is a fork: its fork mark says so. */
  fork: boolean;
  /** Its id, muted after the title: its address today. */
  id: boolean;
}

/** Titles as a reader tells them apart: case and runs of spaces do not count. */
const sameness = (title: string) => title.trim().replace(/\s+/g, " ").toLocaleLowerCase();

/**
 * For each document in `list` that shares its title with another in it, how
 * to tell it apart; a title nobody else in the list has gets nothing.
 *
 * A fork is told apart by its fork mark, where it is the only fork among
 * them. Anything else shows its id, a fork too when two forks share the title,
 * because two fork marks tell nothing apart. Computed over the whole list, not
 * the rows drawn so far, so a row does not change as more of its list is
 * drawn.
 */
export function twinMarks<T extends { docId: string; title: string; forked?: boolean }>(
  list: readonly T[],
): ReadonlyMap<string, TwinMark> {
  const groups = new Map<string, T[]>();
  const seen = new Set<string>();
  for (const item of list) {
    // One document listed twice is not two documents.
    if (seen.has(item.docId)) continue;
    seen.add(item.docId);
    const key = sameness(item.title);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  const marks = new Map<string, TwinMark>();
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const forks = group.filter((item) => item.forked === true).length;
    for (const item of group) {
      const fork = item.forked === true;
      marks.set(item.docId, { fork, id: !(fork && forks === 1) });
    }
  }
  return marks;
}
