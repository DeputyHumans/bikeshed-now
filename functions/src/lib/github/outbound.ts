// SPDX-License-Identifier: Apache-2.0
// What a pass sends to GitHub, decided without ever overwriting a file there, and how each synced item stands (SPEC §27).

import { nameKey } from "./names";

/**
 * The plan compares three states and decides the rest. What Bikeshed holds
 * now is each item's layout; what was last agreed is its record; what GitHub
 * holds now is the branch's files under the mappings. It is pure: no read, no
 * clock, the same answer for the same input, so a pass can plan again after
 * any interruption and a second plan over the first one's result writes
 * nothing.
 *
 * Per item, in order:
 * - **The same on both sides** (every file it keeps is on GitHub as it holds
 *   it, and every file it gives up is gone): synced, with no write. This
 *   covers nothing having changed, both sides having made the same change,
 *   and adopting a file nobody owns that already holds what it would write.
 * - **GitHub changed** (a recorded file differs or is missing): held
 *   `changed-on-github`, and nothing of it is written, not even the files
 *   GitHub left alone. It waits for importing.
 * - **A file nobody's record names is in the way** (at a path it would add or
 *   overwrite, in any letter case, or as a file where it needs a directory or
 *   the other way round): held `taken-on-github`.
 * - **Otherwise** it writes what changed, and deletes the recorded files it
 *   gave up, never a file its record doesn't name.
 *
 * A refused item writes and deletes nothing, and so does a held one: what
 * their records name stays theirs on GitHub, untouched. A file named as left
 * out of a partial item that was sent before stays as it was, neither updated
 * nor deleted. Two items wanting one path, in any letter case, or a file
 * where the other needs a directory, clash: the one whose record holds the
 * path keeps it, else the lower id, and the other is refused `name-clash`.
 * An item that holds or keeps its record holds those paths in a clash too.
 */

/** Why an item isn't synced. */
export type Reason = "changed-on-github" | "taken-on-github" | "credential" | "folder-name" | "name-clash" | "too-large" | "name";

export type ItemState = "synced" | "held" | "refused" | "partial";

/** One file Bikeshed would send. `size` and `text` are for sending it, and the plan never reads them. */
export interface PlanFile {
  repoPath: string;
  gitSha: string;
  size?: number;
  text?: boolean;
}

export interface PlanItem {
  docId: string;
  /** The mapping's root folder the item is in, for its attention list. */
  root: string;
  /** `gone` when it is no longer in a synced tree: trashed, deleted, or moved out. */
  state: "live" | "gone";
  /** A live item's files, by repository path, without any it leaves out. */
  layout?: { paths: PlanFile[] };
  /** Its main repository path: the page's file, or the directory of a directory item. Worked out from its files when absent. */
  path?: string;
  version?: string | null;
  /** Nothing of it goes, and what it sent before stays on GitHub untouched. */
  refuse?: { reason: "credential" | "folder-name"; detail?: string };
  /** The rest goes. `files` are the repository paths left out, which are never written or deleted. */
  partial?: { reason: "too-large" | "name"; files: string[] };
}

/** What was last agreed for an item: its files on GitHub, by repository path, and the version they are. */
export interface PlanRecord {
  paths: Record<string, string>;
  version?: string | null;
}

export interface PlanInput {
  items: PlanItem[];
  records: Record<string, PlanRecord>;
  /** The branch's blobs under the mappings, by repository path. */
  github: Record<string, string>;
}

/** A file to write, or with `gitSha: null` to delete; an add that moves a deleted file says where it came `from`. */
export interface PlanWrite {
  repoPath: string;
  gitSha: string | null;
  from?: string;
}

/** How an item stands once the plan's writes land, and what its record becomes: no paths and no version is no record. */
export interface PlannedItem {
  root: string;
  state: ItemState;
  reason?: Reason;
  /** What the reason names: the files changed, taken or left out, the other document, or the refusal's own detail. */
  detail?: string[];
  path: string;
  paths: Record<string, string>;
  version: string | null;
}

export interface Attention {
  root: string;
  docId: string;
  state: ItemState;
  reason: Reason;
  path: string;
}

export interface Plan {
  writes: PlanWrite[];
  items: Record<string, PlannedItem>;
  /** The items that aren't synced, in path order, at most `ATTENTION_CAP` per mapping. */
  attention: Attention[];
}

/** How many items a mapping's attention list holds. */
export const ATTENTION_CAP = 50;

type Paths = Map<string, string>;

interface Entry {
  docId: string;
  /** Absent for a record no item names, whose paths stay as they are. */
  item?: PlanItem;
  recorded: Paths;
  recordedKeys: Set<string>;
  /** What it would send: a live, unrefused item's layout; nothing for any other. */
  wanted: Paths;
  /** Recorded files it leaves out, which stay as they were. */
  kept: Paths;
}

interface Standing {
  state: "held" | "refused";
  reason: Reason;
  detail: string[];
}

/** Code-unit order, never the locale's, so a plan is the same on every machine. */
const byString = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** How paths are compared: segment by segment, as a clone on macOS or Windows compares names. */
const keyOf = (path: string) => path.split("/").map(nameKey).join("/");

/** The directories a key sits in, outermost first. */
function parentsOf(key: string): string[] {
  const parts = key.split("/");
  return parts.slice(0, -1).map((_, i) => parts.slice(0, i + 1).join("/"));
}

/** Own keys only, so a path called `__proto__` or `constructor` is a path like any other. */
const mapOf = (paths: Record<string, string> | undefined): Paths => new Map(Object.entries(paths ?? {}));

const objectOf = (paths: Paths): Record<string, string> => Object.fromEntries([...paths].sort(([a], [b]) => byString(a, b)));

function push<V>(map: Map<string, V[]>, key: string, value: V) {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}

/** A single path, or the directory several share. */
function mainPathOf(paths: string[]): string {
  if (paths.length <= 1) return paths[0] ?? "";
  const dirs = paths.map((p) => p.split("/").slice(0, -1));
  const common: string[] = [];
  for (let i = 0; i < dirs[0].length && dirs.every((d) => d[i] === dirs[0][i]); i++) common.push(dirs[0][i]);
  return common.join("/");
}

/** How many trailing segments two paths share: a moved file keeps its place inside what moved. */
function sharedTail(a: string, b: string): number {
  const x = a.split("/").reverse();
  const y = b.split("/").reverse();
  let n = 0;
  while (n < x.length && n < y.length && x[n] === y[n]) n++;
  return n;
}

export function planOutbound(input: PlanInput): Plan {
  const github = mapOf(input.github);
  const records = new Map(Object.entries(input.records ?? {}));
  const entries = new Map<string, Entry>();
  const standing = new Map<string, Standing>();

  const entry = (docId: string, item: PlanItem | undefined, wanted: Paths, left: Set<string>): Entry => {
    const recorded = mapOf(records.get(docId)?.paths);
    const kept = new Map([...recorded].filter(([p]) => left.has(p) && !wanted.has(p)));
    return { docId, item, recorded, recordedKeys: new Set([...recorded.keys()].map(keyOf)), wanted, kept };
  };
  for (const item of input.items) {
    if (item.state === "live" && !item.layout) throw new Error(`a live item needs its layout: ${item.docId}`);
    const sending = item.state === "live" && !item.refuse;
    const wanted: Paths = sending ? new Map(item.layout!.paths.map((f) => [f.repoPath, f.gitSha])) : new Map();
    entries.set(item.docId, entry(item.docId, item, wanted, new Set(sending ? item.partial?.files ?? [] : [])));
    if (item.refuse) standing.set(item.docId, { state: "refused", reason: item.refuse.reason, detail: item.refuse.detail ? [item.refuse.detail] : [] });
  }
  for (const docId of records.keys()) if (!entries.has(docId)) entries.set(docId, entry(docId, undefined, new Map(), new Set()));

  const order = [...entries.keys()].sort(byString);
  const fixed = (docId: string) => !entries.get(docId)!.item || standing.has(docId);
  /** What an item holds once the plan lands: its record if it is held, refused or unnamed, else what it sends and keeps. */
  const keepOf = (docId: string): Paths => {
    const e = entries.get(docId)!;
    return fixed(docId) ? e.recorded : new Map([...e.kept, ...e.wanted]);
  };

  // The files nobody's record names, by key and by every directory they sit in.
  const owned = new Set<string>();
  for (const e of entries.values()) for (const p of e.recorded.keys()) owned.add(p);
  const unownedAt = new Map<string, string[]>();
  const unownedUnder = new Map<string, string[]>();
  for (const g of github.keys()) {
    if (owned.has(g)) continue;
    const k = keyOf(g);
    push(unownedAt, k, g);
    for (const d of parentsOf(k)) push(unownedUnder, d, g);
  }
  /** The unowned files a new name would meet: one of the same name in any case, one inside it, or one where it needs a directory. */
  const unownedAgainst = (path: string): string[] => {
    const k = keyOf(path);
    return [...(unownedAt.get(k) ?? []), ...(unownedUnder.get(k) ?? []), ...parentsOf(k).flatMap((d) => unownedAt.get(d) ?? [])];
  };

  /** The first clash between two items' paths that can be settled, as the item that keeps the path and the one refused. */
  const firstClash = (keeps: Map<string, Paths>): { winner: string; loser: string } | null => {
    const files = new Map<string, { docId: string; path: string }[]>();
    const dirs = new Map<string, { docId: string; path: string }[]>();
    const sorted = (docId: string) => [...keeps.get(docId)!.keys()].sort(byString);
    for (const docId of order) {
      for (const path of sorted(docId)) {
        const k = keyOf(path);
        push(files, k, { docId, path });
        for (const d of parentsOf(k)) push(dirs, d, { docId, path });
      }
    }
    for (const docId of order) {
      for (const path of sorted(docId)) {
        const k = keyOf(path);
        const against = [...(files.get(k) ?? []), ...(dirs.get(k) ?? []), ...parentsOf(k).flatMap((d) => files.get(d) ?? [])];
        for (const other of against) {
          if (other.docId === docId) continue;
          const [a, b] = [docId, other.docId];
          if (fixed(a) && fixed(b)) continue;
          if (fixed(a) || fixed(b)) return fixed(a) ? { winner: a, loser: b } : { winner: b, loser: a };
          const holdsA = entries.get(a)!.recordedKeys.has(k);
          const holdsB = entries.get(b)!.recordedKeys.has(keyOf(other.path));
          const aWins = holdsA !== holdsB ? holdsA : a < b;
          return aWins ? { winner: a, loser: b } : { winner: b, loser: a };
        }
      }
    }
    return null;
  };

  /** Who holds each path at the end, among the items that write: a path one item gives up and another takes is handed over, never deleted. */
  const holdersOf = (keeps: Map<string, Paths>): Map<string, string> => {
    const holders = new Map<string, string>();
    for (const docId of order) if (!fixed(docId)) for (const p of keeps.get(docId)!.keys()) holders.set(p, docId);
    return holders;
  };

  /** Why an item that would write must wait instead, or null when it may go. */
  const heldFor = (e: Entry, keep: Paths, holders: Map<string, string>): Standing | null => {
    const givenUp = [...e.recorded].filter(([p]) => !keep.has(p));
    const same =
      [...keep].every(([p, sha]) => github.get(p) === sha) &&
      givenUp.every(([p, sha]) => (holders.has(p) ? github.get(p) === sha : !github.has(p)));
    if (same) return null;
    const changed = [...e.recorded].filter(([p, sha]) => github.get(p) !== sha).map(([p]) => p);
    if (changed.length > 0) return { state: "held", reason: "changed-on-github", detail: changed.sort(byString) };
    const taken = new Set<string>();
    for (const [p, sha] of e.wanted) {
      const there = github.get(p);
      if (there === sha) continue;
      if (there !== undefined) {
        // Overwriting: a file of its own is as agreed, and one handed over is too, or its holder would be held.
        if (!owned.has(p)) taken.add(p);
      } else {
        for (const g of unownedAgainst(p)) taken.add(g);
      }
    }
    if (taken.size > 0) return { state: "held", reason: "taken-on-github", detail: [...taken].sort(byString) };
    return null;
  };

  // Settle who stands where. Each round refuses one clash's loser or holds the items that must wait,
  // and a refused or held item never writes again, so there are at most as many rounds as items.
  // A plan that goes past that is a bug, which stops the pass rather than spin it to its deadline.
  let keeps: Map<string, Paths>;
  let holders: Map<string, string>;
  for (let round = 0; ; round++) {
    if (round > entries.size) throw new Error("the outbound plan did not settle");
    keeps = new Map(order.map((docId) => [docId, keepOf(docId)]));
    const clash = firstClash(keeps);
    if (clash) {
      standing.set(clash.loser, { state: "refused", reason: "name-clash", detail: [clash.winner] });
      continue;
    }
    holders = holdersOf(keeps);
    let moved = false;
    for (const docId of order) {
      if (fixed(docId)) continue;
      const held = heldFor(entries.get(docId)!, keeps.get(docId)!, holders);
      if (held) {
        standing.set(docId, held);
        moved = true;
      }
    }
    if (!moved) break;
  }

  const writes = new Map<string, PlanWrite>();
  for (const docId of order) {
    if (fixed(docId)) continue;
    const e = entries.get(docId)!;
    const keep = keeps.get(docId)!;
    const added: string[] = [];
    const removed: string[] = [];
    for (const [p, sha] of e.wanted) {
      if (github.get(p) === sha) continue;
      if (!github.has(p)) added.push(p);
      writes.set(p, { repoPath: p, gitSha: sha });
    }
    for (const p of e.recorded.keys()) {
      if (keep.has(p) || holders.has(p) || !github.has(p) || writes.has(p)) continue;
      removed.push(p);
      writes.set(p, { repoPath: p, gitSha: null });
    }
    pairMoves(e, added, removed, writes);
  }

  const items: Record<string, PlannedItem> = {};
  for (const docId of order) {
    const e = entries.get(docId)!;
    const item = e.item;
    if (!item) continue;
    const files = item.state === "live" ? item.layout!.paths.map((f) => f.repoPath) : [...e.recorded.keys()];
    const base = { root: item.root, path: item.path ?? mainPathOf(files) };
    const stands = standing.get(docId);
    if (stands) {
      const detail = stands.detail.length > 0 ? { detail: stands.detail } : {};
      items[docId] = { ...base, state: stands.state, reason: stands.reason, ...detail, paths: objectOf(e.recorded), version: records.get(docId)?.version ?? null };
    } else if (item.state === "gone") {
      items[docId] = { ...base, state: "synced", paths: {}, version: null };
    } else if (item.partial) {
      const detail = [...item.partial.files].sort(byString);
      items[docId] = { ...base, state: "partial", reason: item.partial.reason, detail, paths: objectOf(keeps.get(docId)!), version: item.version ?? null };
    } else {
      items[docId] = { ...base, state: "synced", paths: objectOf(keeps.get(docId)!), version: item.version ?? null };
    }
  }

  const byRoot = new Map<string, Attention[]>();
  for (const [docId, it] of Object.entries(items)) {
    if (it.state !== "synced") push(byRoot, it.root, { root: it.root, docId, state: it.state, reason: it.reason!, path: it.path });
  }
  const attention: Attention[] = [];
  for (const root of [...byRoot.keys()].sort(byString)) {
    const list = byRoot.get(root)!.sort((a, b) => byString(a.path, b.path) || byString(a.docId, b.docId));
    attention.push(...list.slice(0, ATTENTION_CAP));
  }

  return { writes: [...writes.values()].sort((a, b) => byString(a.repoPath, b.repoPath)), items, attention };
}

/**
 * Says which of an item's adds move a file it deleted, for the commit's
 * words; git needs only the delete and the add. A file of the same content
 * pairs with the deleted one nearest its place, so a directory that moved
 * pairs file by file; a page that was alone before and after pairs whatever
 * it holds, so a move and an edit in one pass still read as a move.
 */
function pairMoves(e: Entry, added: string[], removed: string[], writes: Map<string, PlanWrite>) {
  if (added.length === 0 || removed.length === 0) return;
  const candidates: { add: string; del: string; tail: number }[] = [];
  for (const add of added) {
    for (const del of removed) {
      if (e.wanted.get(add) === e.recorded.get(del)) candidates.push({ add, del, tail: sharedTail(add, del) });
    }
  }
  candidates.sort((a, b) => b.tail - a.tail || byString(a.add, b.add) || byString(a.del, b.del));
  const paired = new Set<string>();
  for (const { add, del } of candidates) {
    if (paired.has(add) || paired.has(del)) continue;
    writes.get(add)!.from = del;
    paired.add(add);
    paired.add(del);
  }
  if (e.wanted.size === 1 && e.recorded.size === 1 && added.length === 1 && removed.length === 1 && !paired.has(added[0])) {
    writes.get(added[0])!.from = removed[0];
  }
}
